'use strict';
const $ = s => document.querySelector(s);
const paths = {
  chart:'M4 20V12M10 20V4M16 20V9M22 20V6',
  card:'M3 8h18M6 15h4 M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2',
  calc:'M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2M8 7h8M8 11h.2m3.8 0h.2m3.8 0h.2M8 15h.2m3.8 0h.2m3.8 0v3M8 18h.2m3.8 0h.2',
  sun:'M12 7a5 5 0 1 0 .01 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  moon:'M21 14A9 9 0 1 1 10 3a8 8 0 0 0 11 11Z',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  edit:'M3 21l1-5L17 3q1-1 2 0l2 2q1 1 0 2L8 20zM15 5l4 4',
  down:'M6 9l6 6 6-6', search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.2',
  sort:'M8 20V4L4 8M16 4v16l4-4',asc:'M12 20V4L6 10M12 4l6 6',desc:'M12 4v16l6-6m-6 6-6-6',
  close:'M6 6l12 12M6 18 18 6', external:'M6 18 18 6M7 6h11v11',
  left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6'
};
function icon(key) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
}
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const providers = {
  openai:['OpenAI','openai'], anthropic:['Anthropic','claude-color'], google:['Google','gemini-color'],
  'x-ai':['xAI','grok'], deepseek:['DeepSeek','deepseek-color'], mistralai:['Mistral AI','mistral-color'],
  moonshotai:['Moonshot AI','kimi'], qwen:['Qwen','qwen-color'], 'meta-llama':['Meta','meta-color'],
  meta:['Meta','meta-color'], github:['GitHub','github'], 'z-ai':['Z.ai','zai'],
  minimax:['MiniMax','minimax-color'], nvidia:['NVIDIA','nvidia-color'], cohere:['Cohere','cohere-color'],
  microsoft:['Microsoft','microsoft-color'], perplexity:['Perplexity','perplexity-color'], stepfun:['StepFun','stepfun-color'],
  'bytedance-seed':['ByteDance','bytedance-color'], baidu:['Baidu','baidu-color']
};
function company(key) {
  return Object.hasOwn(providers,key) ? providers[key][0] : key[0].toUpperCase()+key.slice(1);
}
function logo(key) {
  const file = Object.hasOwn(providers,key) && providers[key][1];
  return file ? `<img alt="" class="logo ${file.endsWith('color')?'':'mono'}" src="assets/${file}.svg">`
    : `<span class="logo initial">${esc(key[0].toUpperCase())}</span>`;
}
function money(n, min=2) {
  if (n && n < 1e-8) return '$'+n.toExponential(2);
  return '$'+Number(n.toPrecision(10)).toLocaleString('en-US',{minimumFractionDigits:min,maximumFractionDigits:10});
}
const context = n => !n ? '—' : n >= 1e6 ? +(n/1e6).toFixed(2)+'M' : n >= 1000 ? +(n/1000).toFixed(1)+'K' : n;
const main = $('#main'), modal = $('#modal');
let data, models, plans, defaults, selected, calcModel;
let scale=1, query='', provider='', sort='', direction=1, page=0;
let usage = [1000000,250000];
const size=20;
const price = n => money(n/scale);
const unit = () => scale===1?'1M':'1K';
const updated = d => new Date(d.checked).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const stale = d => d.retained || Date.now()-Date.parse(d.checked) > 48*3600000;
function status(d) {
  return `<button class="status text ${stale(d)?'old':''}" data-sources title="See sources and verification times"><span></span>${stale(d)?'Last verified':'Updated'} ${updated(d)}</button>`;
}
function setup(snapshot) {
  data=snapshot;
  models=data.api.models.map(m=>{
    const key=m.id.split('/')[0];
    return {...m,key,provider:company(key)};
  });
  plans=Object.values(data).slice(1).flatMap(source=>source.plans.map(p=>({...p,source})));
  const picks=['openai/gpt-6.2-sol','anthropic/claude-opus-5.6','google/gemini-4-neon','x-ai/grok-4.7','moonshotai/kimi-k3','mistralai/mistral-medium-3-5','qwen/qwen4-max'];
  defaults=picks.map(id=>models.find(m=>m.id===id) || models.find(m=>m.key===id.split('/')[0])).filter(Boolean);
  if(!defaults.length) defaults=models.slice(0,7);
  selected=[...defaults];
  models=[...defaults,...models.filter(m=>!defaults.includes(m))];
  calcModel=models[0];
  window.onhashchange=route;
  $('#sources').onclick=sources;
  route();
}
function route(){
  modal.close();
  const tab=['#subscriptions','#calculator'].includes(location.hash)?location.hash:'#api';
  document.querySelectorAll('nav a').forEach(a=>a.setAttribute('aria-current',a.hash===tab?'page':'false'));
  if(tab==='#api') api();
  else if(tab==='#subscriptions') subscriptions();
  else calculator();
  document.title=$('h1').textContent+' · Model Pricing';
  window.scrollTo(0,0);
}
function heading(title,sub,source,exportable=true){
  return `<div class="heading"><div><h1>${title}</h1><p>${sub}</p></div><div class="actions">${status(source)}
    ${exportable?`<button id="export">${icon('download')}Export CSV</button>`:''}</div></div>`;
}
const legend=`<div class="legend"><span>Input</span><span>Output</span></div>`;
const searchBox=(id,placeholder)=>`<div class="search">${icon('search')}<input id="${id}" type="search" aria-label="${placeholder}" placeholder="${placeholder}…"></div>`;
function api(){
  const companies=[...new Set(models.map(m=>m.provider))].sort();
  main.innerHTML=heading('API pricing',`Compare token costs across <strong>${models.length} models</strong> from <strong>${companies.length} providers</strong>.`,data.api)+`
  <section class="panel comparison">
    <div class="row"><div class="group"><h2>Price comparison</h2>${legend}</div>
      <div class="group controls">
        <label class="select"><select id="units" aria-label="Price unit"><option value="1">Per 1M tokens</option><option value="1000">Per 1K tokens</option></select>${icon('down')}</label>
        <button class="accent" id="edit">${icon('edit')}Edit models</button>
      </div></div>
    <div id="chart"></div>
  </section>
  <section class="panel directory"><div class="row">
    <h2>Model directory <span class="count" id="count"></span></h2>
    <div class="group controls">${searchBox('query','Search models')}
    <label class="select"><select id="provider" aria-label="Filter by provider"><option value="">All providers</option>${companies.map(c=>`<option>${esc(c)}</option>`).join('')}</select>${icon('down')}</label></div>
  </div><div id="results"></div></section>`;
  $('#query').value=query;
  $('#provider').value=provider;
  $('#units').value=scale;
  $('#query').oninput=e=>{query=e.target.value;page=0;directory()};
  $('#provider').onchange=e=>{provider=e.target.value;page=0;directory()};
  $('#units').onchange=e=>{scale=+e.target.value;chart();directory()};
  $('#edit').onclick=edit;
  $('#export').onclick=()=>csv('api-pricing',[['Model','Provider','ID','Input USD per 1M','Output USD per 1M','Context tokens','Verified UTC'],...filtered().map(m=>[m.name,m.provider,m.id,m.input,m.output,m.context,data.api.checked])]);
  chart();
  directory();
}
function chart(){
  const max=Math.max(...selected.flatMap(m=>[m.output,m.input]))/scale || 1;
  const base=10**Math.floor(Math.log10(max));
  const top=[1,1.25,1.5,2,2.5,3,4,5,6,8,10,12].find(v=>v*base>=max)*base;
  const bars=selected.map(m=>`<button class="column" data-model="${m.id}" aria-label="Estimate costs for ${esc(m.name)}. Input ${price(m.input)}, output ${price(m.output)} per ${unit()} tokens">
    <span class="bars" data-price="${price(m.input)} / ${price(m.output)}">${[m.input,m.output].map(n=>`<span class="stick" style="--length:${n/scale/top*100}%;height:var(--length)"></span>`).join('')}</span>
    <span class="caption">${logo(m.key)}<span>${esc(m.name)}</span></span>
    <span class="tooltip">${esc(m.name)}<br>Input ${price(m.input)}<br>Output ${price(m.output)}</span>
  </button>`).join('');
  $('#chart').innerHTML=`<div class="plot" style="--n:${selected.length}">${[0,1,2,3,4].map(i=>`<div class="tick" style="bottom:${i*25}%"><span>${money(i*top/4,0)}</span></div>`).join('')}${bars}</div>`;
}
function matches(m,q){
  return (m.name+' '+m.provider+' '+m.id).toLowerCase().includes(q.trim().toLowerCase());
}
function filtered(){
  const list=models.filter(m=>(!provider||m.provider===provider)&&matches(m,query));
  if(sort) list.sort((a,b)=>direction*(typeof a[sort]==='string'?a[sort].localeCompare(b[sort]):a[sort]-b[sort]));
  return list;
}
function directory(){
  const all=filtered(), start=page*size;
  $('#count').textContent=all.length;
  $('#export').disabled=!all.length;
  const cols={name:'Model',provider:'Provider',input:`Input / ${unit()}`,output:`Output / ${unit()}`,context:'Context'};
  $('#results').innerHTML=all.length?`<div class="scroller"><table><thead><tr>${Object.entries(cols).map(([key,label])=>`<th aria-sort="${sort===key?(direction===1?'ascending':'descending'):'none'}"><button class="text" data-sort="${key}">${label} ${icon(sort===key?(direction===1?'asc':'desc'):'sort')}</button></th>`).join('')}<th aria-label="Cost calculator"></th></tr></thead>
    <tbody>${all.slice(start,start+size).map(m=>`<tr>
    <td><a class="model" href="https://openrouter.ai/${m.id}" target="_blank" rel="noopener">${logo(m.key)}<span>${esc(m.name)}<small>${esc(m.provider)}</small></span></a></td>
    <td>${esc(m.provider)}</td><td>${price(m.input)}</td><td>${price(m.output)}</td><td title="${m.context.toLocaleString()} tokens">${context(m.context)}</td>
    <td><button class="icon" data-model="${m.id}" aria-label="Calculate ${esc(m.name)} cost" title="Calculate cost">${icon('calc')}</button></td>
    </tr>`).join('')}</tbody></table></div>
    <div class="pager">${start+1}–${Math.min(start+size,all.length)} of ${all.length} models
    <button aria-label="Previous page" id="prev" ${page===0?'disabled':''}>${icon('left')}</button>
    <button aria-label="Next page" id="next" ${start+size>=all.length?'disabled':''}>${icon('right')}</button></div>`:
    '<div class="empty">No matching models. <button class="text" id="clear">Clear filters</button></div>';
  $('#results').onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.sort){
      direction=sort===b.dataset.sort?-direction:1;
      sort=b.dataset.sort;
      page=0;
    } else if(b.id==='clear'){query=provider='';page=0;api();return}
    else if(['prev','next'].includes(b.id)){page+=b.id==='prev'?-1:1;$('.directory').scrollIntoView()}
    else return;
    directory();
  };
}
function openDialog(title,content){
  modal.innerHTML=`<div class="row"><h2 id="modalTitle">${title}</h2><button class="icon" aria-label="Close" id="close">${icon('close')}</button></div>${content}`;
  $('#close').onclick=()=>modal.close();
  modal.showModal();
}
function edit(){
  const draft=new Set(selected);
  openDialog('Edit comparison',`<p>Choose up to eight models. Clear a selection to make room.</p>
    ${searchBox('find','Search models')}<div id="choices"></div>
    <div class="row"><button class="text" id="reset">Reset to defaults</button><button class="primary" id="apply"></button></div>`);
  function render(){
    const q=$('#find').value;
    const list=[...draft,...models.filter(m=>!draft.has(m))].filter(m=>matches(m,q));
    $('#choices').innerHTML=list.map(m=>`<label><input type="checkbox" value="${m.id}" ${draft.has(m)?'checked':draft.size===8?'disabled':''}>${logo(m.key)}<span>${esc(m.name)}<small>${esc(m.provider)}</small></span></label>`).join('')||'<p>No matching models.</p>';
    $('#apply').disabled=!draft.size;
    $('#apply').textContent=`Compare (${draft.size}/8)`;
  }
  $('#find').oninput=render;
  $('#choices').onchange=e=>{
    const m=models.find(m=>m.id===e.target.value);
    if(e.target.checked) draft.add(m); else draft.delete(m);
    $('#apply').disabled=!draft.size;
    $('#apply').textContent=`Compare (${draft.size}/8)`;
    document.querySelectorAll('#choices input').forEach(el=>el.disabled=!el.checked&&draft.size===8);
  };
  $('#reset').onclick=()=>{draft.clear();defaults.forEach(m=>draft.add(m));$('#find').value='';render()};
  $('#apply').onclick=()=>{selected=[...draft];chart();modal.close()};
  render();
  $('#find').focus();
}
function subscriptions(){
  const oldest=plans.map(p=>p.source).sort((a,b)=>a.checked.localeCompare(b.checked))[0];
  main.innerHTML=heading('Subscriptions','Compare paid individual plans at monthly US prices.',oldest)+`
    <section class="panel"><div class="row"><h2>Plan comparison</h2>
    <label class="select"><select aria-label="Filter subscriptions" id="products"><option value="">All products</option>${[...new Set(plans.map(p=>p.source.product))].map(p=>`<option>${esc(p)}</option>`).join('')}</select>${icon('down')}</label></div>
    <div id="planList"></div></section>
    <p class="note">Monthly web prices in USD, before tax. Annual discounts and promotions are excluded. API usage may be billed separately. Open a plan to check its terms.</p>`;
  function refresh(){
    const visible=plans.filter(p=>!$('#products').value || p.source.product===$('#products').value).sort((a,b)=>a.monthly-b.monthly);
    const max=Math.max(...visible.map(p=>p.monthly));
    $('#planList').innerHTML=visible.map(({source:s,name,monthly})=>`<a class="plan" target="_blank" rel="noopener" href="${esc(s.url)}">
      ${logo(s.provider)}<span>${esc(s.product)} ${esc(name)}${stale(s)?`<small>Last verified ${updated(s)}</small>`:''}</span>
      <span class="track"><span style="width:${100*monthly/max}%"></span></span>
      <b>${money(monthly,0)}<small> / mo</small></b>${icon('external')}</a>`).join('');
    $('#export').onclick=()=>csv('subscriptions',[['Product','Plan','Monthly USD','Verified UTC','Source'],...visible.map(p=>[p.source.product,p.name,p.monthly,p.source.checked,p.source.url])]);
  }
  $('#products').onchange=refresh;
  refresh();
}
function calculator(){
  const list=[...models].sort((a,b)=>a.provider.localeCompare(b.provider)||a.name.localeCompare(b.name));
  main.innerHTML=heading('Cost calculator','Estimate monthly API costs for your token usage.',data.api,false)+`
    <div class="split"><section class="panel padded"><h2>Monthly usage</h2>
    <label>Model<select id="chosen">${list.map(m=>`<option value="${m.id}" ${m===calcModel?'selected':''}>${esc(m.provider)} · ${esc(m.name)}</option>`).join('')}</select></label>
    ${['Input','Output'].map((l,i)=>`<label>${l} tokens<input type="number" min="0" max="1000000000000000" step="1" required id="tokens${i}" value="${usage[i]}"></label>`).join('')}
    </section><section class="panel padded" id="estimate" aria-live="polite"></section></div>
    <section class="panel"><div class="row"><h2>Same usage across models</h2>${legend}</div><div id="alternatives"></div></section>
    <p class="note">Estimates use standard text rates. Caching, extra reasoning tokens, tools, media, tiered rates and fees can change your bill.</p>`;
  function compute(){
    calcModel=models.find(m=>m.id===$('#chosen').value);
    const fields=[$('#tokens0'),$('#tokens1')];
    if(fields.some(f=>!f.validity.valid)){
      $('#estimate').textContent='Enter nonnegative whole token counts up to 1 quadrillion.';
      $('#alternatives').innerHTML='';
      return;
    }
    usage=fields.map(f=>f.valueAsNumber);
    const costs=m=>[m.input*usage[0]/1e6,m.output*usage[1]/1e6];
    const [a,b]=costs(calcModel);
    $('#estimate').innerHTML=`<h2>Estimated cost</h2><div class="big">${money(a+b)}<small> / month</small></div>
      <div class="model">${logo(calcModel.key)}${esc(calcModel.name)}</div>
      ${['Input','Output'].map((l,i)=>`<div class="line">${l} at ${money(i?calcModel.output:calcModel.input)} / 1M <strong>${money(i?b:a)}</strong></div>`).join('')}`;
    const rows=[...new Set([calcModel,...selected])].map(m=>{
      const [input,output]=costs(m);
      return {m,input,output,total:input+output};
    }).sort((a,b)=>a.total-b.total);
    const max=rows.at(-1).total||1;
    $('#alternatives').innerHTML=rows.map(({m,input,output,total})=>`<button class="plan" data-id="${m.id}">${logo(m.key)}<span>${esc(m.name)}</span>
      <span class="track"><span style="width:${100*input/max}%"></span><span style="width:${100*output/max}%"></span></span><b>${money(total)}</b></button>`).join('');
  }
  $('#alternatives').onclick=e=>{
    const button=e.target.closest('button');
    if(button){$('#chosen').value=button.dataset.id;compute()}
  };
  $('.split').oninput=compute;
  compute();
}
function sources(){
  openDialog('Data sources',`<div class="details"><p>GitHub Actions checks prices daily. Dates below are in UTC. When a check fails, the previous verified prices stay visible.</p>
  <p>API prices use OpenRouter’s base text input and output rates, normalized to USD per million or thousand tokens. They can differ from direct provider rates. Context sizes are rounded. The initial comparison is a curated sample.</p>
  <p>Subscriptions cover selected individual plans at US monthly web rates. Check the provider for included usage and local pricing.</p>
  ${Object.entries(data).map(([key,s])=>`<a href="${esc(s.url)}" target="_blank" rel="noopener">${key==='api'?'OpenRouter API':esc(s.product)+(key==='plus'?' Plus':key==='pro'?' Pro':'')}<small>${stale(s)?'Last verified · ':''}${updated(s)} ${s.checked.slice(11,16)}</small>${icon('external')}</a>`).join('')}</div>`);
}
function csv(name,rows){
  const quote=v=>'"'+String(v).replace(/^\s*[=+\-@]/,"'$&").replaceAll('"','""')+'"';
  const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url;a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function theme(light){
  document.documentElement.classList.toggle('light',light);
  $('#theme').innerHTML=icon(light?'moon':'sun');
  $('#theme').title=light?'Dark mode':'Light mode';
}
document.querySelectorAll('i[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
try {theme(localStorage.getItem('theme')==='light')} catch {theme(false)}
$('#theme').onclick=()=>{
  const light=!document.documentElement.classList.contains('light');
  theme(light);try {localStorage.setItem('theme',light?'light':'dark')} catch {}
};
main.addEventListener('click',e=>{
  const b=e.target.closest('[data-model]');
  if(b){calcModel=models.find(m=>m.id===b.dataset.model);location.hash='calculator'}
  if(e.target.closest('[data-sources]'))sources();
});
fetch('prices.json',{cache:'no-cache'}).then(r=>{
  if(!r.ok)throw Error(r.status);
  return r.json();
}).then(setup).catch(err=>{
  console.error(err);
  main.innerHTML='<p role="alert">Could not load prices. <button onclick="location.reload()">Try again</button></p>';
});
