/* =============================================================================
 * pages/screen.js — 数据大屏（宣传展示 / 录屏素材）
 *
 * 客户 2026-12-11 面聊的核心诉求（原话）：
 *   「一定要做成大字大图，抢占视觉的注意力，让人一眼就看出这个地儿真的
 *     有我要展示的东西」「不用考虑到底是不是好用，就纯为了宣传展示」
 *
 * 三个视角对应客户说的三类看数据的人：
 *   ① 中心总    全局统揽、AI 问答、钉钉推送          → 集团视角
 *   ② 大区总    分系统、分项目费用进度、可运营用户数   → 大区视角
 *   ③ 直营/UBA  分市、分系统、分门店、分导购          → 单元视角
 *
 * 数据全部来自 data/org.js 的演示体量，可随视角切换重算。
 * ========================================================================== */

function scrScope(){return accountScope()}
function scrRows(){ return orgRowsOf(scrScope()); }

function scrNum(v, kind){
  var n = Number(v) || 0;
  if(kind === 'money'){
    if(n >= 100000000) return { pre:'¥', main:(n / 100000000).toFixed(2), suf:'亿' };
    if(n >= 10000)     return { pre:'¥', main:(n / 10000).toFixed(1), suf:'万' };
    return { pre:'¥', main:Math.round(n).toLocaleString('en-US'), suf:'' };
  }
  if(n >= 10000) return { pre:'', main:(n / 10000).toFixed(1), suf:'万' };
  return { pre:'', main:Math.round(n).toLocaleString('en-US'), suf:'' };
}

/* 计数动画用的「按最终量级定除数」版本：动画过程中不跨万/亿档，
   否则中途数字会跳档、单位与数字对不上，比不动画更难看。 */
function scrDivOf(v, kind){
  var n = Number(v) || 0;
  if(kind === 'money') return n >= 100000000 ? 100000000 : (n >= 10000 ? 10000 : 1);
  return n >= 10000 ? 10000 : 1;
}
function scrFmtByDiv(v, div){
  if(div === 1) return Math.round(v).toLocaleString('en-US');
  return (v / div).toFixed(div === 100000000 ? 2 : 1);
}

var SCR_LAST = {};
function scrRollNum(el, raw, kind, key){
  var div = scrDivOf(raw, kind);
  var dec = (kind === 'roi') ? 1 : (div === 1 ? 0 : (div === 100000000 ? 2 : 1));
  var to = kind === 'roi' ? Number(raw) || 0 : Number(raw) || 0;
  var from = SCR_LAST[key];
  if(!document.getElementById('v-screen').classList.contains('on'))return;
  if(scrDivOf(from,kind)!==div)from=0;
  if(from === undefined || from === null || !isFinite(from)) from = 0;
  SCR_LAST[key] = to;

  if(typeof requestAnimationFrame !== 'function' || window.matchMedia
     && window.matchMedia('(prefers-reduced-motion: reduce)').matches){
    el.textContent = kind === 'roi' ? to.toFixed(1) : scrFmtByDiv(to, div);
    return;
  }
  var t0 = null, dur = 560;
  function tick(ts){
    if(t0 === null) t0 = ts;
    var p = Math.min(1, (ts - t0) / dur);
    var e = 1 - Math.pow(1 - p, 3);           /* easeOutCubic */
    var v = from + (to - from) * e;
    el.textContent = kind === 'roi'
      ? v.toFixed(1)
      : (dec === 0 ? Math.round(v).toLocaleString('en-US') : (v / div).toFixed(dec));
    if(p < 1 && el.isConnected !== false) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}


function screenValue(v,kind='money',unit=''){
  const n=scrNum(v,kind);
  return `${n.pre}${n.main}<small>${n.suf}${unit}</small>`;
}
function screenPct(a,b){return b?(a*100/b).toFixed(1)+'%':'—'}
function screenBar(pct,color='#0b8867'){
  return `<span class="sc-track"><i style="width:${Math.max(0,Math.min(100,pct*100))}%;background:${color}"></i></span>`;
}
function screenTrend(rows){
  const days=ORG_DAYS.map(day=>orgRoll(orgPeriod(rows,{from:day,to:day})).gmv);
  const max=Math.max(...days,1);
  const path=days.map((v,i)=>`${i?'L':'M'}${(400*i/(days.length-1)).toFixed(1)} ${(98-90*v/max).toFixed(1)}`).join(' ');
  return `<svg class="sc-trend" viewBox="0 0 400 100" preserveAspectRatio="none" role="img" aria-label="每日 GMV 趋势"><defs><linearGradient id="scWash" x2="0" y2="1"><stop stop-color="#99ffcb" stop-opacity=".54"/><stop offset="1" stop-color="#99ffcb" stop-opacity="0"/></linearGradient></defs><path fill="url(#scWash)" d="${path} L400 100 H0Z"/><path d="${path}" fill="none" stroke="#aeffdb" stroke-width="3" stroke-linejoin="round" pathLength="1"/></svg>`;
}
function renderScrKpis(){
  const box=document.getElementById('scrHero'),rows=scrRows(),r=orgRoll(rows);
  const metrics=[
    ['GMV',r.gmv,'money','元','日均 '+screenValue(r.gmv/ORG_DAYS.length,'money','元')],
    ['已用费用',r.fee,'money','元','费用进度 '+screenPct(r.fee,r.feeT)],
    ['核销订单',r.ord,'count','笔','笔单价 ¥'+r.aov.toFixed(1)],
    ['会员拉新',r.newM,'count','人','新会员占比 '+screenPct(r.newM,r.mem)],
    ['投放 ROI',r.roi,'roi','倍',r.fee?'每 1 元投入产出 '+r.roi.toFixed(1)+' 元':'暂无费用']
  ];
  box.innerHTML=metrics.map(([title,v,kind,u,note],i)=>{
    const n=kind==='roi'?{main:v.toFixed(1),suf:''}:scrNum(v,kind);
    return `<article class="sc-metric"><div>${title}</div><strong><span>${n.main}</span><small>${n.suf}${u}</small></strong><footer>${note}</footer>${i?'':screenTrend(rows)}</article>`;
  }).join('');
  box.querySelectorAll('strong span').forEach((el,i)=>scrRollNum(el,metrics[i][1],metrics[i][2],metrics[i][0]));
}
function renderScrFee(){
  const rows=scrRows(),r=orgRoll(rows),fees=orgGroups(rows,'sy','fee').sort((a,b)=>b.feeP-a.feeP);
  const left=r.feeT-r.fee;
  document.getElementById('scrFee').innerHTML=`<div class="sc-budget"><div class="sc-wheel" style="--portion:${r.feeP*100}%"><div><b>${screenPct(r.fee,r.feeT)}</b>费用进度</div></div>
    <div class="sc-money">${[['费用目标',r.feeT],['已用费用',r.fee],[left<0?'超出目标':'剩余可用',Math.abs(left)]].map(([k,v])=>`<div>${k}<strong>${screenValue(v)}</strong></div>`).join('')}</div></div>
    <div class="sc-systems">${fees.map(x=>`<div title="${pnEsc(x.name)} · ${money(x.fee)} / ${money(x.feeT)}"><span>${pnEsc(x.name)}</span>${screenBar(x.feeP)}<b>${screenPct(x.fee,x.feeT)}</b></div>`).join('')}</div>`;
}
function renderScrUser(){
  const r=orgRoll(scrRows()),old=Math.max(0,r.mem-r.newM);
  const line=(label,v,color,detail)=>`<div class="sc-segment"><div><b>${label}</b><span>${detail}</span><strong>${screenPct(v,r.mem)}</strong></div>${screenBar(v/(r.mem||1),color)}</div>`;
  document.getElementById('scrUser').innerHTML=`<div class="sc-counts">${[['会员总数',r.mem],['可运营用户',r.user],['本期拉新',r.newM]].map(([k,v])=>`<div>${k}<strong>${screenValue(v,'count','人')}</strong></div>`).join('')}</div>
    ${line('可运营用户占比',r.user,'linear-gradient(90deg,#096c52,#27b78a)',r.user.toLocaleString()+' 人')}
    ${line('新会员占比',r.newM,'#78ad23','新会员 '+r.newM.toLocaleString()+' 人 · 存量 '+old.toLocaleString()+' 人')}`;
}
function renderScrChan(){
  const rows=scrRows(),r=orgRoll(rows),groups=orgGroups(rows,'channel','gmv');
  document.getElementById('scrChan').innerHTML=groups.map((x,i)=>`<div class="sc-channel"><div><b>${pnEsc(x.name)}</b><span>${screenValue(x.gmv)}</span><strong>${screenPct(x.gmv,r.gmv)}</strong></div>${screenBar(x.gmv/(r.gmv||1),['#096c52','#18af89','#82af30'][i%3])}</div>`).join('')||'当前范围暂无渠道数据';
}
function scrRankHtml(list){
  const max=list[0]?.v||1;
  return list.slice(0,SCR_REC?4:6).map((x,i)=>`<div class="sc-rank"><i>${i+1}</i><div><b>${pnEsc(x.name)}</b><span>${pnEsc(x.sub)}</span></div><strong>${screenValue(x.v)}</strong>${screenBar(x.v/max)}</div>`).join('')||'当前范围暂无排行数据';
}

function scrMatchUn(itemUn){
  var sc = scrScope();
  if(sc.un) return itemUn === sc.un;
  if(sc.rg){
    var us = orgUnitsOf(sc.rg).map(function(u){ return u.id; });
    return us.indexOf(itemUn) >= 0;
  }
  if(sc.bu){
    var ids = orgRegionsOf(sc.bu).reduce(function(a, g){
      return a.concat(orgUnitsOf(g.id).map(function(u){ return u.id; }));
    }, []);
    return ids.indexOf(itemUn) >= 0;
  }
  return true;
}


function renderScrRank(){
  const visible=x=>scrMatchUn(x.un)&&(!scrScope().sy||orgSys(scrScope().sy)?.name===x.sys);
  const rank=(id,list,sub)=>{
    const rows=list.filter(visible).map(x=>({name:x.name,sub:sub(x),v:x.gmv})).sort((a,b)=>b.v-a.v);
    document.getElementById(id).innerHTML=scrRankHtml(rows);
  };
  rank('scrStore',ORG_STORE,x=>x.sys+' · '+x.ord.toLocaleString()+' 笔');
  rank('scrGuide',ORG_GUIDE,x=>x.store+' · 拉新 '+x.newM+' 人');
}
var SCR_REC=false;
function scrApplyRole(){if(document.getElementById('scrHead'))renderScrAll()}
function scrOpenBoard(){
  scrRecExit();
  DB_ORG=Object.assign({bu:'',rg:'',un:'',sy:'',act:''},scrScope());
  go('v-board');
}
function scrRecKey(e){
  if(e.key==='Escape')scrRecExit();
}
function scrRecEnter(){
  if(SCR_REC)return;
  SCR_REC=true;
  document.body.classList.add('scr-rec');
  document.addEventListener('keydown',scrRecKey);
  window.scrollTo(0,0);
  SCR_LAST={};renderScrAll();
}
function scrRecExit(){
  if(!SCR_REC)return;
  SCR_REC=false;
  document.body.classList.remove('scr-rec');
  document.removeEventListener('keydown',scrRecKey);
  renderScrAll();
}
function renderScrAll(){
  const scope=scrScope(),org=orgSys(scope.sy)||orgUnit(scope.un)||orgRegion(scope.rg)||orgBu(scope.bu);
  const head=document.getElementById('scrHead');
  head.innerHTML=`<div><h2>数据大屏</h2><span>${pnEsc(org?.name||'蒙牛集团')}　·　微信支付</span></div>
   <div><span class="sc-date">${ORG_DAYS[0]} 至 ${ORG_DAYS.at(-1)}</span>
   ${SCR_REC?'<button class="btn btn-o" onclick="scrRecExit()">退出演示 · Esc</button>':'<button class="btn btn-o" onclick="scrOpenBoard()">查看明细</button><button class="btn btn-p" onclick="scrRecEnter()">全屏演示</button>'}</div>`;
  renderScrKpis();renderScrFee();renderScrUser();renderScrChan();renderScrRank();
}
function tplPagescreen(){
  const panel=(id,name,tip)=>`<section class="sc-panel"><header><h3>${name}</h3><span>${tip}</span></header><div id="${id}"></div></section>`;
  return `<div class="view" id="v-screen">
    <div id="scrHead"></div><div id="scrHero"></div>
    <div class="sc-duo">${panel('scrFee','费用使用进度','按零售商拆分') + panel('scrUser','会员与可运营用户','按会员总数计算占比')}</div>
    <div class="sc-tri">${panel('scrChan','渠道分布','GMV 占比')+panel('scrStore','门店排行','按 GMV 排序')+panel('scrGuide','导购排行','按 GMV 排序')}</div>
  </div>`;
}

/* ---------- 注册 ---------- */
MT.definePage({
  id: "v-screen",
  title: "数据大屏",
  crumb: "数据分析 / 数据大屏",
  group: "数据分析",
  template: tplPagescreen
});
