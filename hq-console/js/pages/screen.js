/* 数据大屏 A：经营总览 → 范围内贡献 → 项目费用与用户 → 终端表现。
 * 组织、零售系统、项目共用 ORG_ROW。终端样例分开呈现，不回卷到总览。 */
var SA_SCOPE_KEYS=['bu','rg','un','sy','act'];
var SA_NAMES={bu:'事业部',rg:'大区',un:'分子公司 / UBA',sy:'零售系统',act:'项目',channel:'渠道'};
var SA_METRICS={gmv:['GMV','万元',10000],ord:['核销订单','笔',1],fee:['费用花费','万元',10000]};
var SA={filter:{},account:'',trend:'gmv',dim:'channel',fee:'act',terminal:'city'};
const saInt=n=>Number(n).toLocaleString('zh-CN',{maximumFractionDigits:0});
const saWan=n=>(Number(n)/10000).toLocaleString('zh-CN',{minimumFractionDigits:1,maximumFractionDigits:1});
const saPct=n=>Number.isFinite(n)?(n*100).toFixed(2)+'%':'—';
const saRange=()=>({from:ORG_DAYS[0],to:ORG_DAYS.at(-1)});
const saText=id=>document.getElementById(id);
function saAccount(){
  const bound=accountScope(),key=JSON.stringify([window.MN_USER?.id,bound]);
  if(key!==SA.account){SA.account=key;SA.filter={};}
  return bound;
}
function scrScope(){const bound=saAccount();return {...SA.filter,...bound};}
function scrRows(){return orgRowsOf(scrScope());}
function saKey(r,k){
  const u=orgUnit(r.un),g=u&&orgRegion(u.rg);
  return k==='bu'?g?.bu:k==='rg'?g?.id:k==='channel'?orgSys(r.sy)?.type:r[k];
}
function saName(k,value){
  const fn={bu:orgBu,rg:orgRegion,un:orgUnit,sy:orgSys}[k];
  return (fn?fn(value)?.name:value)||'—';
}
function saGroups(rows,k){
  const m=new Map();
  rows.forEach(r=>{const v=saKey(r,k); if(v==null||v==='')return; if(!m.has(v))m.set(v,[]);m.get(v).push(r);});
  return [...m].map(([v,rs])=>({key:v,name:saName(k,v),...orgRoll(rs)}));
}
function saFilters(){
  const bound=saAccount(),prefix={...bound};
  for(const k of SA_SCOPE_KEYS){
    const sel=saText('scrScope-'+k),selected=bound[k]||SA.filter[k]||'';
    const options=saGroups(orgRowsOf(prefix),k).sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
    sel.innerHTML=(bound[k]?'':'<option value="">全部</option>')+options.map(x=>`<option value="${pnEsc(x.key)}">${pnEsc(x.name)}</option>`).join('');
    sel.disabled=Boolean(bound[k]);
    if(options.some(x=>x.key===selected)){sel.value=selected;prefix[k]=selected;}
    else if(!bound[k])delete SA.filter[k];
  }
  saText('scrReset').disabled=!Object.keys(SA.filter).length;
}
function saSetScope(key,value){
  if(!SA_SCOPE_KEYS.includes(key)||saAccount()[key])return;
  for(const k of SA_SCOPE_KEYS.slice(SA_SCOPE_KEYS.indexOf(key)))delete SA.filter[k];
  if(value&&[...saText('scrScope-'+key).options].some(o=>o.value===value))SA.filter[key]=value;
  renderScrAll();
}
function saTabs(id,selected){
  saText(id).querySelectorAll('button[data-value]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.value===selected)));
}
function saSwitch(type,value){
  if(type==='trend'&&Object.hasOwn(SA_METRICS,value)){SA.trend=value;saTrend(scrRows());}
  if(type==='fee'&&['sy','act'].includes(value)){SA.fee=value;saFees(scrRows());}
  if(type==='terminal'&&['city','store','guide'].includes(value)){SA.terminal=value;saTerminal(scrRows());}
}
function saKpi(label,n,u,sub=''){
  return `<article class="sa-metric"><span>${label}</span><strong>${n}<small>${u}</small></strong>${sub?`<span class="sa-sub">${sub}</span>`:''}</article>`;
}
function saHero(rows){
  const t=orgRoll(rows);
  saText('scrHero').innerHTML=`<article class="sa-hero">
    <span>GMV</span><strong>${rows.length?saWan(t.gmv):'—'}<small>万元</small></strong>
    <p>${rows.length?'日均 '+saWan(t.gmv/ORG_DAYS.length)+' 万元':'当前范围暂无核销数据'}</p>
    </article><div class="sa-four">${[
    saKpi('核销订单',rows.length?saInt(t.ord):'—','笔',t.ord?'客单价 '+mnDecimal(t.aov)+' 元':''),
    saKpi('费用花费',rows.length?saWan(t.fee):'—','万元',t.feeT?'费用进度 '+saPct(t.fee/t.feeT):''),
    saKpi('投放 ROI',t.fee?t.roi.toFixed(2):'—','倍','GMV ÷ 费用花费'),
    saKpi('会员拉新',rows.length?saInt(t.newM):'—','人','当前统计周期')
  ].join('')}</div>`;
}
function saTrend(rows){
  saTabs('scrTrendTabs',SA.trend);
  const [title,unit,div]=SA_METRICS[SA.trend];
  if(!rows.length){saText('scrChart').innerHTML='<p class="sa-empty">当前范围暂无趋势数据</p>';return;}
  const values=ORG_DAYS.map(day=>orgRoll(orgPeriod(rows,{from:day,to:day}))[SA.trend]/div);
  const scale=Math.max(...values,1)/3,pow=10**Math.floor(Math.log10(scale));
  const step=([1,2,2.5,5,10].find(a=>a>=scale/pow)||10)*pow;
  const ys=v=>152-118*v/(3*step),xs=i=>54+570*i/(values.length-1);
  const points=values.map((v,i)=>xs(i).toFixed(2)+','+ys(v).toFixed(2)).join(' ');
  const axis=[0,1,2,3].map(i=>`<path d="M54 ${ys(i*step)} H624"/><text x="43" y="${ys(i*step)+4}" text-anchor="end">${(i*step).toLocaleString('zh-CN',{maximumFractionDigits:2})}</text>`).join('');
  const pos=[0,Math.floor((values.length-1)/2),values.length-1];
  const labels=pos.map((i,j)=>`<text x="${xs(i)}" y="177" text-anchor="${['start','middle','end'][j]}">${ORG_DAYS[i].slice(5)}</text>`).join('');
  saText('scrChart').innerHTML=`<svg viewBox="0 0 641 190" role="img" aria-label="每日${title}（按日分摊）"><text class="sa-axis-unit" x="54" y="16">${unit}</text><g class="sa-grid">${axis}</g><polygon class="sa-area" points="54,152 ${points} 624,152"/><polyline class="sa-line" points="${points}" vector-effect="non-scaling-stroke"/>
    <g class="sa-dates">${labels}</g></svg><p class="sa-note">趋势按周期汇总分摊至每日，非逐日回传值。</p>`;
}
function saBar(proportion){return `<span class="sa-track" aria-hidden="true"><i style="width:${Math.max(0,Math.min(1,proportion||0))*100}%"></i></span>`;}
function saContrib(rows){
  const total=orgRoll(rows).gmv, list=saGroups(rows,SA.dim).sort((a,b)=>b.gmv-a.gmv);
  saText('scrContributionTitle').textContent=SA_NAMES[SA.dim]+'贡献';
  const line=x=>`<li><div class="sa-line-label"><b>${pnEsc(x.name)}</b><span>${saWan(x.gmv)} 万元 <strong>${saPct(total?x.gmv/total:NaN)}</strong></span></div>${saBar(total?x.gmv/total:0)}</li>`;
  saText('scrContrib').innerHTML=list.length?`<ul class="sa-bars">${list.slice(0,5).map(line).join('')}</ul>${list.length>5?`<details><summary>查看其余 ${list.length-5} 项</summary><ul class="sa-bars">${list.slice(5).map(line).join('')}</ul></details>`:''}`:'<p class="sa-empty">当前范围暂无贡献数据</p>';
}
function saFees(rows){
  saTabs('scrFeeTabs',SA.fee);
  const sum=orgRoll(rows),left=sum.feeT-sum.fee,list=saGroups(rows,SA.fee).sort((a,b)=>b.fee-a.fee);
  if(!list.length){saText('scrFee').innerHTML='<p class="sa-empty">当前范围暂无费用数据</p>';return;}
  const row=x=>`<tr><th scope="row">${pnEsc(x.name)}</th><td>${saWan(x.fee)}</td><td>${x.feeT?saWan(x.feeT):'—'}</td><td>${x.feeT?saPct(x.fee/x.feeT):'—'}${x.feeT?saBar(x.fee/x.feeT):''}</td><td>${saWan(x.gmv)}</td><td>${saInt(x.user)}</td></tr>`;
  const table=xs=>`<div class="sa-table-wrap" role="region" aria-label="费用使用明细" tabindex="0"><table><thead><tr><th scope="col">${SA_NAMES[SA.fee]}</th><th scope="col">费用花费（万元）</th><th scope="col">费用目标（万元）</th><th scope="col">使用进度</th><th scope="col">GMV（万元）</th><th scope="col">可运营用户（人）</th></tr></thead><tbody>${xs.map(row).join('')}</tbody></table></div>`;
  saText('scrFee').innerHTML=`<div class="sa-fee-summary">${[['费用目标',sum.feeT],['费用花费',sum.fee],[left<0?'超出目标':'剩余可用',Math.abs(left)]].map(([l,v])=>`<div><span>${l}</span><strong>${saWan(v)} <small>万元</small></strong></div>`).join('')}</div>
  ${table(list.slice(0,5))}${list.length>5?`<details><summary>查看其余 ${list.length-5} 项</summary>${table(list.slice(5))}</details>`:''}`;
}
function saUsers(rows){
  const r=orgRoll(rows);
  saText('scrUser').innerHTML=rows.length?`<div class="sa-users">${[
    ['本期拉新',r.newM,'人'],['可运营用户',r.user,'人'],['会员总数',r.mem,'人'],['参与 PV',r.pv,'次'],['参与 UV',r.uv,'人']
  ].map(([k,v,u])=>saKpi(k,saInt(v),u)).join('')}</div>
  <p class="sa-note">按现有项目汇总，跨项目用户未去重；不从这些汇总数推算新老客占比。</p>`:'<p class="sa-empty">当前范围暂无用户数据</p>';
}
function saTerminal(rows){
  saTabs('scrTerminalTabs',SA.terminal);
  const mode=SA.terminal,sc=scrScope(),units=new Set(rows.map(r=>r.un)),sys=orgSys(sc.sy)?.name;
  let list=[];
  if(sc.act==='大张系统周年庆'&&mode==='store'&&rows.length){
    list=ANNIVERSARY_STORES.map(([name,,ord,gmv,newM])=>({name,ord,gmv,sub:'本期拉新 '+saInt(newM)+' 人'}));
  }else if(!sc.act&&!(mode==='city'&&sc.sy)){
    const source={city:ORG_CITY,store:ORG_STORE,guide:ORG_GUIDE}[mode];
    list=source.filter(x=>units.has(x.un)&&(!sys||(x.sy?x.sy===sc.sy:x.sys===sys))).map(x=>({...x,sub:mode==='city'?'可运营用户 '+saInt(x.user)+' 人':mode==='store'?x.sys:'本期拉新 '+saInt(x.newM)+' 人'}));
  }
  list.sort((a,b)=>b.gmv-a.gmv);
  const item=(x,i)=>`<li><span class="sa-rank-index">${String(i+1).padStart(2,'0')}</span><div><div class="sa-line-label"><b>${pnEsc(x.name)}</b><strong>${saWan(x.gmv)} 万元</strong></div><div class="sa-line-label sa-sub"><span>${pnEsc(x.sub)}</span><span>${saInt(x.ord)} 笔</span></div>${saBar(x.gmv/(list[0]?.gmv||1))}</div></li>`;
  saText('scrTerminal').innerHTML=list.length?`<ol class="sa-terminal-list">${list.slice(0,6).map(item).join('')}</ol><p class="sa-note">按 GMV 排序。终端数据为专项样本，不与上方经营总览直接相加。</p>`:'<p class="sa-empty">当前范围暂无可关联的'+({city:'城市',store:'门店',guide:'导购'}[mode])+'记录。</p>';
}
function scrApplyRole(){if(saText('scrHead'))renderScrAll();}
function scrOpenBoard(){
  DB_ORG=Object.assign({bu:'',rg:'',un:'',sy:'',act:''},scrScope());
  DB_DATE=saRange();
  go('v-board');
}
function renderScrAll(){
  if(!saText('scrHead'))return;
  saFilters();
  const s=scrScope(), scope=SA_SCOPE_KEYS.filter(k=>s[k]).map(k=>saName(k,s[k]));
  saText('scrScopeLabel').textContent=scope.length?scope.join(' / '):'蒙牛集团';
  const {from,to}=saRange();
  saText('scrDate').textContent=from+' 至 '+to;
  const rows=scrRows();
  saHero(rows);saTrend(rows);saContrib(rows);saFees(rows);saUsers(rows);saTerminal(rows);
}
function saToggleScope(btn){
  const panel=saText('scrScopePanel');
  const open=panel.hidden;
  panel.hidden=!open;
  btn.setAttribute('aria-expanded',String(open));
  if(open)panel.querySelector('select:not(:disabled)')?.focus();
}
function tplPagescreen(){
  const switches=(id,type,label,choices)=>`<div id="${id}" class="sa-switch" role="group" aria-label="${label}">${choices.map(([k,v])=>`<button type="button" data-value="${k}" aria-pressed="false" onclick="saSwitch('${type}',this.dataset.value)">${v}</button>`).join('')}</div>`;
  return `<div class="view sa" id="v-screen">
    <header id="scrHead" class="sa-head"><div><h2>数据大屏</h2><p><span id="scrScopeLabel"></span><span id="scrDate"></span></p></div><div class="sa-head-actions"><button class="btn btn-o" id="scrScopeToggle" aria-expanded="false" aria-controls="scrScopePanel" onclick="saToggleScope(this)">筛选</button><button class="btn btn-o" onclick="scrOpenBoard()">查看明细</button></div></header>
    <div class="sa-scope" id="scrScopePanel" aria-label="组织与项目筛选" hidden>
      ${SA_SCOPE_KEYS.map(k=>`<label><span>${SA_NAMES[k]}</span><select id="scrScope-${k}" onchange="saSetScope('${k}',this.value)"></select></label>`).join('')}
      <button type="button" id="scrReset" onclick="SA.filter={};renderScrAll()">重置</button>
    </div>
    <div id="scrHero" class="sa-summary" aria-label="核心经营指标"></div>
    <div class="sa-primary">
      <section class="sa-panel"><header><h3>每日经营趋势</h3>${switches('scrTrendTabs','trend','趋势指标',Object.entries(SA_METRICS).map(([k,v])=>[k,v[0]]))}</header><div id="scrChart"></div></section>
      <section class="sa-panel"><header><h3 id="scrContributionTitle">渠道贡献</h3><label class="sa-dim">按 <select id="scrContribDim" aria-label="贡献维度" onchange="SA.dim=this.value;saContrib(scrRows())">${Object.entries({channel:'渠道',bu:'事业部',rg:'大区',un:'分子公司 / UBA',sy:'零售系统',act:'项目'}).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label></header><div id="scrContrib"></div></section>
    </div>
    <section class="sa-panel"><header><h3>费用使用进度</h3>${switches('scrFeeTabs','fee','费用拆解维度',[['act','按项目'],['sy','按零售系统']])}</header><div id="scrFee"></div></section>
    <section class="sa-panel"><header><h3>会员与可运营用户</h3></header><div id="scrUser"></div></section>
    <section class="sa-panel"><header><h3>终端表现</h3>${switches('scrTerminalTabs','terminal','终端维度',[['city','城市'],['store','门店'],['guide','导购']])}</header><div id="scrTerminal"></div></section>
  </div>`;
}
MT.definePage({id:'v-screen',title:'数据大屏',crumb:'数据分析 / 数据大屏',group:'数据分析',template:tplPagescreen});
