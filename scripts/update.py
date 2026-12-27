"""Build the static USD snapshot from OpenRouter and public plan pages."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from html import unescape
from pathlib import Path
import json
import math
import re
import subprocess

DEST = Path(__file__).resolve().parents[1] / 'site/prices.json'
API = 'https://openrouter.ai/api/v1/models'
USD = r'\s*\$\s*(\d+(?:\.\d{1,2})?)'
# Restrict matches to monthly billing and the specific consumer plan.
PAGES = {
    'plus': ('https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus',
             'openai', 'ChatGPT', {'Plus': r'Price:' + USD + r'\s*/month'}),
    'pro': ('https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers',
            'openai', 'ChatGPT', {f'Pro {n}': f'Pro {n}' + USD + r'\s' for n in (100, 200, 500)}),
    'claude': ('https://claude.com/pricing?currency=USD', 'anthropic', 'Claude', {
        'Pro': r'\bPro\b[^$]{0,70}\$[^$]{0,120}\$[^$]{0,45}' + USD + r' if billed monthly',
        'Max': r'\bMax\b[^$]{0,60}' + USD + r' Per month',
        'Ultra': r'\bUltra\b[^$]{0,60}' + USD + r' Per month'}),
    'copilot': ('https://github.com/features/copilot/plans', 'github', 'GitHub Copilot', {
        tier: r'\b' + re.escape(tier) + USD + r' per month Get started' for tier in ('Pro','Pro+','Max')}),
    'vibe': ('https://mistral.ai/pricing', 'mistralai', 'Mistral Vibe', {
        'Pro': r'\bPro Full access to Vibe[^$]{0,90}' + USD + r'\s*/mo\b',
        'Max': r'\bMax For heavy[^$]{0,90}' + USD + r'\s*/mo\b'}),
}


def fetch(url):
    return subprocess.check_output([
        'curl', '--fail', '--silent', '--show-error', '--location', '--proto', '=https',
        '--max-time', '28', '--retry', '2', '--max-filesize', '12582912',
        '-H', 'Accept-Language: en-US,en;q=0.8', url]).decode()


def read_plans(page, key):
    url, provider, product, rules = PAGES[key]
    page = re.sub(r'<(script|style)\b.*?</\1>', ' ', page, flags=re.S | re.I)
    text = ' '.join(unescape(re.sub('<[^>]+>', ' ', page)).split())
    plans = []
    for name, pattern in rules.items():
        matches = set(re.findall(pattern, text, re.I))
        if len(matches) != 1 or not 0 < float(next(iter(matches))) <= 5000:
            raise ValueError(f'No unambiguous monthly USD rate for {product} {name}')
        plans.append(dict(name=name, monthly=float(matches.pop())))
    return dict(provider=provider, product=product, url=url, plans=plans)


def read_models(payload):
    result = {}
    for row in payload['data']:
        key = row['id']
        # Exclude aliases, variant routes, non-text models and variable-price routers.
        arch = row['architecture']
        if (not re.fullmatch(r'[a-zA-Z0-9._-]+/[a-zA-Z0-9._-]+', key)
                or 'text' not in arch['input_modalities'] or arch['output_modalities'] != ['text']
                or key.startswith('openrouter/')):
            continue
        rates = row['pricing']
        if not {'prompt','completion'} <= rates.keys() or float(rates.get('request', 0)):
            continue
        prices = [float(rates[k]) * 1e6 for k in ('prompt','completion')]
        if not all(math.isfinite(p) and p >= 0 for p in prices):
            continue
        result[key] = dict(id=key, name=row['name'].split(': ', 1)[-1],
                           input=round(prices[0], 8), output=round(prices[1], 8),
                           context=row.get('context_length') or 0)
    return list(result.values())


def refresh(key, previous):
    try:
        if key == 'api':
            rows = read_models(json.loads(fetch(API)))
            if len(rows) < max(50, len(previous.get('models', [])) * 0.65):
                raise ValueError('Incomplete API feed')
            data = dict(url=API, models=rows)
        else:
            data = read_plans(fetch(PAGES[key][0]), key)
        data['checked'] = datetime.now(timezone.utc).isoformat(timespec='seconds')
        print(key, len(data.get('models', data.get('plans', []))), 'rates verified')
        return data
    except (ValueError, KeyError, TypeError, subprocess.SubprocessError) as err:
        print(f'::warning::Keeping previous data for {key} ({type(err).__name__})')
        if not previous:
            raise
        return {**previous, 'retained': True}


def main():
    old = json.loads(DEST.read_text()) if DEST.exists() else {}
    keys = ['api', *PAGES]
    with ThreadPoolExecutor(5) as pool:
        result = dict(zip(keys, pool.map(lambda k: refresh(k, old.get(k, {})), keys)))
    if all(data.get('retained') for data in result.values()):
        raise RuntimeError('No price source was reachable')
    DEST.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    main()
