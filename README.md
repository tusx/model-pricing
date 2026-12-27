# Model Pricing

[Open Model Pricing](https://tusx.github.io/model-pricing/) · [Refresh history](https://github.com/tusx/model-pricing/actions/workflows/pricing.yml)

Compare AI model prices, export filtered results and estimate monthly API spending. The site runs in plain HTML, CSS and JavaScript. It uses local assets and a versioned JSON snapshot. No API keys or build tools are required.

## How it works

GitHub Actions fetches current prices at 06:23 UTC daily, on pushes to main and on manual runs. After validation, the workflow commits the snapshot and deploys the site directory to GitHub Pages. The built-in Actions token handles authentication. Bot commits do not start another workflow.

- [OpenRouter](https://openrouter.ai/api/v1/models) supplies standard text rates. Per-token prices are multiplied by one million. The estimate is input tokens times the input rate plus output tokens times the output rate, divided by one million. Provider-specific pricing, context tiers, media, tool calls, caching, routing and surcharges may change the final bill.
- Individual US monthly subscriptions come from [ChatGPT Plus](https://help.openai.com/en/articles/6950777-what-is-chatgpt-plus), [ChatGPT Pro](https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers), [Claude](https://claude.com/pricing?currency=USD), [GitHub Copilot](https://github.com/features/copilot/plans) and [Mistral Vibe](https://mistral.ai/pricing). The parser tracks specific plan names. Add new tiers in scripts/update.py.
- If a source fails validation, the workflow warns and keeps that source’s previous prices and timestamp. The site flags retained prices and checks older than 48 hours. If all sources fail, the current deployment stays online.

## Local preview

Run these commands from the repository root with Python 3.10+ and curl. The first two commands are optional for previewing the committed snapshot.

```sh
python3 -m unittest discover -s scripts
python3 scripts/update.py
python3 -m http.server 8000 --directory site
```

Visit http://localhost:8000/.

## Credits

[Inter](https://rsms.me/inter/) via Fontsource ([OFL](site/assets/inter-license.txt)) and [Lobe Icons](https://github.com/lobehub/lobe-icons) ([MIT](site/assets/icons-license.txt)). Product marks belong to their respective owners.
