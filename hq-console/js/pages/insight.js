/* 独立 AI报表助手与工作台共用问答组件、账号范围与指标。 */
const insightParams=new URLSearchParams(location.search);
var insightMode=insightParams.get('ai')==='1';
var insightThread='';
if(insightMode){
  document.body.classList.add('insight-mode');
  document.title='AI报表助手';
  // Use the visible height when the phone's software keyboard covers the layout viewport.
  const viewport=window.visualViewport;
  if(viewport){
    const syncHeight=()=>document.documentElement.style.setProperty('--insight-viewport-height',
      Math.abs(viewport.scale-1)<.02?viewport.height+'px':'100dvh');
    viewport.addEventListener('resize',syncHeight);
    syncHeight();
  }
}
for(const k of Object.keys(DB_ORG))DB_ORG[k]=insightParams.get(k)||'';
if(['from','to'].every(k=>ORG_DAYS.includes(insightParams.get(k)))){
  DB_DATE={from:insightParams.get('from'),to:insightParams.get('to')};
}
function openInsight(ai=true,sameTab=false){
  const u=new URL(location.href);
  u.hash='v-board';
  for(const [k,v] of Object.entries({...DB_ORG,...DB_DATE,ai:ai?'1':''}))
    v?u.searchParams.set(k,v):u.searchParams.delete(k);
  if(ai&&!sameTab)window.open(u.href,'_blank');
  else location.assign(u.href);
}
function insightHistory(){
  const nav=document.getElementById('insightList');
  if(!nav)return;
  const prefix=aiStorageKey('board').slice(0,aiStorageKey('board').length-insightThread.length);
  nav.innerHTML='';
  try{
    for(const k of Object.keys(aiStore('board')).filter(k=>k.startsWith(prefix)).sort().reverse()){
      const entry=JSON.parse(aiStore('board')[k]),q=entry.log.find(x=>x.role==='user');
      if(!q||entry.revision!==aiState('board').revision)continue;
      const button=document.createElement('button');
      button.textContent=q.text;button.title=q.text;
      button.classList.toggle('selected',k===aiStorageKey('board'));
      button.onclick=()=>newInsight(k.slice(prefix.length));
      nav.append(button);
    }
  }catch{}
}
function toggleInsightHistory(open){
  const toggle=document.querySelector('.insight-history-toggle');
  toggle?.setAttribute('aria-expanded',String(open));
}
function newInsight(thread='_'+Date.now()){
  if(aiState('board').pending)return MT.toast('请等待本次分析完成');
  toggleInsightHistory(false);
  insightThread=thread;delete AI_STATE.board;
  dbAiTab('qa');dbRefreshFiltered();
  if(!matchMedia('(max-width:760px)').matches)document.getElementById('boardAi_q').focus();
}
const festival='大张系统周年庆',launchAct='纯甄新品派样';
function insightChips(key,st){
  const names=(key==='board'?dbRows():orgRowsOf({})).map(r=>r.act);
  const chips=[];
  if(names.includes(festival)&&(key!=='board'||DB_DATE.from===ORG_DAYS[0]&&DB_DATE.to===ORG_DAYS.at(-1))){
    chips.push('河南大区周年庆的 GMV、核销率和费用进度', (st.scope.act===festival?'':'大张系统周年庆 · ')+'生成门店核销率柱状图与新老会员占比饼状图');
    if(names.includes(launchAct))chips.push('对比周年庆与纯甄新品派样的 ROI');
  }
  if(!chips.length)chips.push('按项目看GMV','各系统核销订单','按项目看流量');
  if(key==='board')chips.unshift('帮我看看特仑苏活动上线至今的活动效果','生成两次派样活动的对比报表');
  return chips;
}
function insightWelcome(key){
  if(key==='home'){
    const q=orgActs().includes(festival)?'河南大区周年庆的 GMV、核销率和费用进度':'各项目GMV排名';
    return `<div class="ai-welcome"><strong>今天想了解哪些项目？</strong><p>可以查GMV、看费用进度，也可以生成图表和分析报告。</p><button class="sample-ask" onclick="homeQuestion(this.textContent)">${q}</button></div>`;
  }
  if(key==='board'&&insightChips(key,aiState(key))[0].includes('周年庆')){
    const activities=dbRows().filter(r=>[festival,launchAct].includes(r.act));
    return `<div class="ai-welcome"><strong>想生成哪份项目报表？</strong><p>按项目、零售商或大区汇总指标，生成图表并导出明细。</p>
      <div class="ai-examples">${activities.map(r=>{
        const target=goalOf(r.act)?.items.find(i=>i.type==='fee')?.target||r.feeT;
        const percent=+(100*r.fee/target).toFixed(1);
        return `<button onclick="aiAskFollow('board','boardAi','${r.act}的费用进度')"><strong>${r.act}　↗</strong><span>费用进度 <b>${percent}%</b></span><progress max="100" value="${percent}"></progress><span>已用费用 ${r.fee/10000} 万元 / 目标 ${target/10000} 万元</span></button>`;
      }).join('')}</div></div>`;
  }
  const msg=key==='board'?'想生成哪份项目报表？':'可以问我项目流量、GMV和费用进度。';
  return `<div class="ai-welcome"><strong>${msg}</strong>${key==='board'?'<p>输入项目名称和指标，生成可编辑的分析报告。</p>':''}</div>`;
}
function insightAnswer(q,st,key){
  if(key==='board'&&/派样/.test(q)&&/对比|比较|对照|相比/.test(q)&&!/周年庆/.test(q))return mnSampling(st.scope);
  if(key==='board'){
    const last=st.log?.filter(item=>item.role==='ai'&&item.reportId!=null).at(-1);
    const follow=AI_REPORTS[last?.reportId]?.kind==='deluxe' && /^(再|看看|说说|那|有什么|有哪些|未来|复购券核销率|重点|项目|帮我看下|的|请|和|与|[，、 ]|同比|环比|亮点|建议|关注方向|呢|如何|怎么样|[？?])+$/.test(q);
    if((/特仑苏/.test(q)&&/推广|效果|表现|亮点|建议|同比|环比|上线/.test(q))||follow){
      const focus=follow?(/建议|关注|复购券/.test(q)?'next':/亮点/.test(q)?'peak':'growth'):'all';
      const id=AI_REPORTS.push({kind:'deluxe',title:'特仑苏推广',focus})-1;
      return {id,html:insightCard(id),scope:{...st.scope}};
    }
  }
  if(!/核销率|新老|两档|费用进度|费用直达|对比.*周年庆|周年庆.*对比/.test(q))return;
  const fail=html=>({html:'<div class="aia-note">'+html+'</div>'});
  const rest=q.replace(/帮我|看下|看一下|河南大区|这档|那档|大张实业|大张系统|大张|周年庆|销量|GMV|核销率|费用进度|流量|费用直达漏斗|能不能在中秋前再冲一波|生成|门店|柱状图|新老会员|新老客|占比|饼状图|饼图|对比|两档|项目|ROI|差异|纯甄新品派样|新品派样|诊断|会员拉新|订单|请|查看|按|拆分|和|与|的|[，、。？?·\s]/gi,'');
  if(rest||st.scope.date)return fail('请确认项目和日期。门店核销率及会员结构按完整项目周期统计。');
  const compare=/两档|对比/.test(q), charts=/门店|新老/.test(q);
  const board=key==='board'?DB_ORG:{};
  const available=key==='board'?dbRows():orgRowsOf({});
  const act=/周年庆/.test(q)?festival:/新品派样/.test(q)?launchAct:st.scope.act||board.act;
  if(!act&&!compare)return fail('请说明项目名称，例如「大张系统周年庆」。');
  if(compare&&!/两档/.test(q)&&!(/周年庆/.test(q)&&/新品派样/.test(q)))return fail('请指定需要对比的两个项目。');
  const targets=compare?[festival,launchAct]:[act||festival];
  const rows=targets.map(a=>available.find(r=>r.act===a));
  if(rows.some(r=>!r)||st.scope.sy&&st.scope.sy!==(key==='board'?'大张':'大张实业')||st.scope.rg&&st.scope.rg!=='河南大区'||st.scope.un&&st.scope.un!=='河南分公司'||st.scope.bu&&st.scope.bu!==orgBu('BU01').name)
    return fail('当前范围没有对应项目，请确认筛选条件。');
  if(key==='board'&&(DB_DATE.from!==ORG_DAYS[0]||DB_DATE.to!==ORG_DAYS.at(-1)))return fail('当前日期没有完整的项目画像，请选择完整周期或查询区间GMV。');
  if(charts&&targets[0]!==festival)return fail('当前项目暂无门店核销率明细，请指定大张系统周年庆。');
  const scope={...aiNewScope(),act:compare?'':targets[0],sy:key==='board'?'大张':'大张实业',rg:'河南大区'};
  const data=rows.map(r=>{
    const target=goalOf(r.act)?.items.find(i=>i.type==='fee')?.target||r.feeT;
    return {...r,target,progress:(r.fee/target*100).toFixed(2)+'%',roi:+(r.gmv/r.fee).toFixed(2)};
  });
  const title=compare?'效果对比':charts?'门店核销率与新老会员占比':targets[0]+' · 项目分析';
  const d={title,kind:compare?'compare':charts?'charts':'overview',rows:data,scope:aiScopeText({...aiEffective(scope,key),act:targets.join('、')}),date:AI_DATE_RANGE.label};
  const id=AI_REPORTS.push(d)-1;
  return {id,html:insightCard(id),scope};
}
function insightPlots(d){
  const r=d.rows[0];
  if(d.kind==='compare'||d.kind==='sampling')return ['roi','newM'].map((k,i)=>({title:i?'会员拉新':'ROI',dim:'act',sheet:i?'会员拉新':'ROI',chart:'bar',rows:d.rows.map(x=>({name:x.act,v:x[k]})).sort((a,b)=>b.v-a.v)}));
  const pie={title:'新老会员占比',dim:'member',chart:'pie',sheet:'会员',rows:[{name:'新会员',v:r.newM},{name:'老会员',v:r.mem-r.newM}]};
  if(r.act!==festival)return [pie];
  return [{title:'门店核销率（%）',dim:'store',chart:'bar',sheet:'门店',rows:ANNIVERSARY_STORES.map(([name,n,m])=>({name,v:+(100*m/n).toFixed(2)}))},pie];
}
const insightFields={act:'项目',target:'费用目标',fee:'已用费用',progress:'费用进度',gmv:'GMV',ord:'核销订单',roi:'ROI',pv:'PV',uv:'UV',newM:'会员拉新',mem:'会员人数'};
function insightTable(d){
  const fields=d.fields||Object.keys(insightFields);
  return [fields.map(k=>insightFields[k]),...d.rows.map(r=>fields.map(k=>r[k]))];
}
function deluxeCard(focus){
  // 特仑苏推广独立报告，不复用新品派样的费用目标。
  const spent=90000,budget=100000;
  const pct=spent*100/budget,progress=pct.toFixed(0)+'%';
  const planned=100; // 该独立报告覆盖活动全周期
  const [state,tone]=mnCostPace(pct,planned);
  const growth='<p><b>GMV 同比增长 26.0%，环比增长 12.5%。</b>同品同渠道去年同期为 1,000,000 元，前 14 天为 1,120,000 元。本期比前期多出 140,000 元，每元费用对应约 1.56 元的 GMV 增量。建议对比同期未参与活动的相似门店，判断自然增长的影响。</p>';
  const peak='<p><b>周末贡献四成 GMV。</b>4 个周末日合计成交 504,000 元，日均 126,000 元，比工作日的 75,600 元高 66.7%。建议周五核对门店库存，周末增加导购排班，并跟踪缺货时长和单店核销笔数。</p>';
  const next='<p><b>后续建议</b>　优先调整产品复购促销设置。消费者领取了 5,000 张复购券，已核销 930 张，复购券核销率为 18.6%，比同类活动的 25.3% 低 6.7 个百分点。按相同领券量计算，达到同类水平还需多核销 335 张。</p><p>先按首购客单价检查复购券门槛，再按两次购买的间隔检查有效期。下轮将首购用户随机分组，一组沿用原券，一组保持优惠金额不变、降低使用门槛。两组均在到期前两天提醒，比较核销率、每笔费用和复购 GMV，再决定是否扩大投放。</p>';
  const sections={growth,peak,next};
  return `<article class="insight-card deluxe"><header><strong>特仑苏推广 · 上线至今</strong>
    <small>2027.01.03 至 01.16 · 14 天 · 活动全周期</small>
    <div><span>费用花费（元）<b class="deluxe-spend">${mnDecimal(spent)} <em class="mnCost mnCostState" data-tone="${tone}" title="计划进度 ${planned}%" aria-label="费用进度 ${progress}，${state}">${progress} ${state}</em></b></span><span>新增可运营用户数（人）<b>5,568</b></span>
    <span>带动新品销售件数（件）<b>9,350</b></span><span>GMV（元）<b>1,260,000.00</b></span></div></header>
    <p><b>项目概况</b>　活动预算 ${dbFmt(budget)} 元，费用进度 ${progress}，计划进度 ${planned}%，费用使用${state}。累计核销 7,000 笔，客单价 180 元，ROI 为 14.00 倍。平均每笔核销带动 1.34 件新品销售，每笔分摊费用 12.86 元。</p>
    ${focus==='next'?next:'<p><b>项目亮点</b></p>'+(sections[focus]||growth+peak+next)}
    <div class="aia-acts">${['同比和环比','项目亮点','未来建议'].map(q=>`<button class="btn btn-o btn-xs" onclick="aiAskFollow('board','boardAi','${q}')">${q}</button>`).join('')}</div></article>`;
}
function insightAdvice(d){
  const [a,b]=d.rows;
  if(d.kind==='compare'){
    const cost=x=>x.newM?mnAmount(x.fee/x.newM):'暂无';
    return `<p><b>投放取舍</b>　${a.roi>=b.roi?a.act:b.act}的单位费用产出较高。按全部费用分摊，每名新会员对应费用分别为 ${cost(a)} 和 ${cost(b)}。若目标是拉新，建议结合 14 天复购再评价，避免把已有会员的消费计作拉新增量。</p>`;
  }
  if(a.act!==festival)return '<p><b>跟踪建议</b>　将领样人群按门店和首购日期分组，比较首周转化与第 14 天复购，优先复核高流量、低转化的门店。</p>';
  return `<p><b>门店差距</b>　五家门店领券量均为 5,000 张，${ANNIVERSARY_STORES.at(-1)[0]}核销率为 57.70%，低于整体 76.40%。若追到整体水平，可多核销 935 笔。建议先查缺货时段、可用商品和收银失败记录，再决定是否加大发券量。</p>
  <p><b>会员与费用</b>　新会员占 ${(100*a.newM/a.mem).toFixed(2)}%，每笔核销分摊 ${mnAmount(a.fee/a.ord)}。下一轮可在${ANNIVERSARY_STORES.at(-1)[0]}测试领券后提醒，以同周期未提醒人群为对照，同时跟踪核销率和新增核销成本。</p>`;
}
function insightCard(id){
  if(AI_REPORTS[id].kind==='deluxe')return deluxeCard(AI_REPORTS[id].focus);
  const d=AI_REPORTS[id],r=d.rows[0],n=x=>x.toLocaleString('zh-CN');
  const compare=d.kind==='compare',plots=insightPlots(d);
  const rate=r.act===festival?(100*r.ord/ANNIVERSARY_STORES.reduce((n,x)=>n+x[1],0)).toFixed(2)+'%':'';
  const metrics=compare?d.rows.map(x=>[x.act+' ROI',x.roi]):[['GMV',n(r.gmv)+' 元'],rate?['核销率',rate]:['会员拉新',n(r.newM)+' 人'],['费用进度',r.progress]];
  const copy=d.kind==='charts'?`${r.act}共领券 ${n(ANNIVERSARY_STORES.reduce((n,x)=>n+x[1],0))} 张，核销 ${n(r.ord)} 笔。${ANNIVERSARY_STORES[0][0]}与${ANNIVERSARY_STORES.at(-1)[0]}的核销率相差 ${(plots[0].rows[0].v-plots[0].rows.at(-1).v).toFixed(1)} 个百分点。参与会员 ${n(r.mem)} 人，其中新会员占 ${(r.newM/r.mem*100).toFixed(1)}%。`:compare?d.rows.map(x=>`${x.act}费用目标 ${x.target/10000} 万元，已用 ${x.progress}，GMV ${n(x.gmv)} 元，拉新 ${n(x.newM)} 人。`).join('<br>'):
    `领券页 PV ${n(r.pv)}，UV ${n(r.uv)}，核销订单 ${n(r.ord)} 笔。已用费用 ${n(r.fee)} 元，剩余 ${n(r.target-r.fee)} 元，ROI ${r.roi}。${rate?`${ANNIVERSARY_STORES[0][0]}核销率最高，建议优先核对${ANNIVERSARY_STORES.at(-1)[0]}领券后的使用情况。`:''}`;
  return `<article class="insight-card" id="insight${id}"><header><strong>${d.title}</strong><small>${d.date}</small><div>${d.kind==='sampling'?'':metrics.map(([k,v])=>`<span>${k}<b>${v}</b></span>`).join('')}</div></header>
  ${d.kind==='sampling'?mnSamplingCard(d):`<p>${copy}</p>${insightAdvice(d)}${d.kind==='overview'?`<div class="ai-budget">费用进度　${n(r.fee)} / ${n(r.target)} 元<progress max="${r.target}" value="${r.fee}"></progress></div>`:'' }<div class="insight-charts">${plots.map((p,i)=>`<section><b>${p.title}</b><button onclick="insightPng(${id},${i})">下载 PNG</button>${p.chart==='pie'?reportGraphic(p.rows,'ring'):p.rows[0].v>2*p.rows.at(-1).v?p.rows.map(row=>`<p>${pnEsc(row.name)}　<b>${dbFmt(row.v)}${p.title==='会员拉新'?' 人':''}</b></p>`).join(''):`<div class="ai-bars">${p.rows.map(x=>`<span><b>${x.v}${p.dim==='store'?'%':''}</b><i style="height:${80*x.v/p.rows[0].v}px"></i><em>${pnEsc(x.name)}</em></span>`).join('')}</div>`}</section>`).join('')}</div>
  `}<details><summary>汇总数据 · 自定义表头</summary>${Object.entries(insightFields).map(([k,v])=>`<label><input type="checkbox" ${k==='act'?'disabled':''} ${!d.fields||d.fields.includes(k)?'checked':''} onchange="insightColumns(${id})" value="${k}">${v}</label>`).join('')}<div class="tw"><table class="bt">${insightRows(d)}</table></div></details>
  <div class="aia-acts"><button class="btn btn-p" onclick="insightExcel(${id})">导出分析报告</button><button class="btn btn-o" onclick="reportDing(AI_REPORTS[${id}])">推送钉钉</button></div></article>`;
}
function insightRows(d){
  const keys=d.fields||Object.keys(insightFields);
  const units={target:'元',fee:'元',gmv:'元',ord:'笔',roi:'倍',pv:'次',uv:'人',newM:'人',mem:'人'};
  return insightTable(d).map((row,i)=>'<tr>'+row.map((v,j)=>{
    const k=keys[j],tag=i?'td':'th';
    if(!i)v=(k==='fee'?'费用花费':v)+(units[k]?'（'+units[k]+'）':'');
    else if(units[k])v=v==null?'—':units[k]==='元'||k==='roi'?mnDecimal(v):dbFmt(v);
    else if(k==='progress'&&Number.isFinite(parseFloat(v)))v=parseFloat(v).toFixed(2)+'%';
    return '<'+tag+(k==='act'?'':' class="mnNumeric"')+'>'+pnEsc(v)+'</'+tag+'>';
  }).join('')+'</tr>').join('');
}
function insightColumns(id){
  const box=document.getElementById('insight'+id),d=AI_REPORTS[id];
  d.fields=Array.from(box.querySelectorAll('input:checked'),x=>x.value);
  box.querySelector('table').innerHTML=insightRows(d);
  aiSaveHistory(box.closest('[data-ai-key]').dataset.aiKey);
}
function insightExcel(id){
  const d=AI_REPORTS[id],cells=row=>row.map(v=>({v})),table=insightTable(d);
  const sheets=[{name:'汇总数据',widths:table[0].map(()=>20),rows:[[d.title],[d.scope],...table].map(cells)}];
  for(const chart of insightPlots(d)){
    const store=chart.dim==='store';
    const extra=store?['领券量','核销订单','GMV','会员拉新']:[];
    sheets.push({name:chart.sheet,widths:[12,28,24,16,16,18,16],rows:[[chart.title],['排名','名称',chart.chart==='pie'?'会员人数':chart.title,...extra],...chart.rows.map((r,i)=>[i+1,r.name,r.v,...(store?ANNIVERSARY_STORES[i].slice(1):[])])].map(cells)});
    sheets.push({name:chart.sheet+'图表',rows:[cells([chart.title])],chart});
  }
  XLSX.download(d.title+'.xlsx',{sheets});MT.toast('已生成 Excel','包含汇总数据与可编辑图表');
}
function insightPng(id,i){
  const p=insightPlots(AI_REPORTS[id])[i];
  rptChartPng(p,p.title,'',bytes=>{
    if(!bytes)return MT.toast('图表生成失败');
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));a.download=p.title+'.png';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  });
}

function homeQuestions(){
  const names=orgActs();
  const query=['各项目GMV排名','各系统核销订单','按项目看流量','各项目费用花费'];
  const analysis=['各项目 ROI 排名','各系统会员拉新占比','各项目客单价排名'];
  if(names.includes(festival)){
    analysis.unshift('河南大区周年庆的 GMV、核销率和费用进度','大张系统周年庆门店核销率与新老会员占比');
    if(names.includes(launchAct))analysis.push('对比周年庆与纯甄新品派样的 ROI');
  }
  return `<aside class="home-queries">${[['数据查询',query],['经营分析',analysis]].map(([label,items])=>`<h3>${label}</h3>${items.map(q=>`<button onclick="homeQuestion(this.textContent)">${q}</button>`).join('')}`).join('')}</aside>`;
}
function homeQuestion(q){
  const st=aiState('home');
  if(st.pending)return;
  st.scope=aiNewScope();
  aiAskFollow('home','homeAi',q);
}
function bindInsightDrag(){
  const el=document.querySelector('.cow-launch');
  if(!el||el.dataset.bound)return;
  el.dataset.bound='1';
  const words=['帮你做报表','帮你查核销','帮你看费用','生成分析报告'];
  let line=0;
  const bubble=el.querySelector('.cow-speech');
  bubble.addEventListener('animationiteration',()=>{line=(line+1)%words.length;bubble.textContent=words[line]});
  let drag=null;
  function moveTo(x,y){
    const left=Math.max(38,Math.min(innerWidth-el.offsetWidth-8,x));
    const top=Math.max(130,Math.min(innerHeight-el.offsetHeight-5,y));
    Object.assign(el.style,{left:left+'px',top:top+'px',right:'auto',bottom:'auto'});
  }
  el.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    const rect=el.getBoundingClientRect();
    drag={x:e.clientX,y:e.clientY,left:rect.left,top:rect.top};
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove',e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    drag.moved=true;el.classList.add('moving');moveTo(drag.left+dx,drag.top+dy);
  });
  el.addEventListener('lostpointercapture',()=>{
    el.classList.remove('moving');
    const moved=drag?.moved;
    drag=null;
    if(moved){
      el.dataset.dragged='1';
      setTimeout(()=>delete el.dataset.dragged,200);
    }
  });
  el.addEventListener('click',e=>{
    if(e.detail&&(el.dataset.dragged||drag?.moved)){e.stopImmediatePropagation();e.preventDefault()}
  },true);
  window.addEventListener('resize',()=>{if(el.style.left&&el.offsetWidth)moveTo(el.offsetLeft,el.offsetTop)});
}

// 两次派样使用完整周期的项目样本，保留原汇总表及 Excel 生成流程
function mnSampling(scope=aiNewScope()){
  const names=['纯甄新品派样','特仑苏新品派样'];
  // 固定跨项目示例，与筛选后的业务查询分开，不读取其他组织的明细。
  const groups=[
    [{act:names[0],pv:96500,uv:32600,added:5216,sampled:16200,repurchased:3013,gmv:120000,ord:8420,fee:80000,feeT:400000,user:38600,newM:6240,mem:9120}],
    [{act:names[1],pv:142600,uv:34800,added:5568,sampled:18400,repurchased:3938,gmv:660800,ord:6840,fee:91800,feeT:420000,user:41200,newM:6860,mem:118600}]
  ];
  const data=groups.map((project,i)=>{
    const r={...orgRoll(project),act:names[i]};
    const target=goalOf(r.act)?.items.find(x=>x.type==='fee')?.target||r.feeT;
    const sampled=project.reduce((n,x)=>n+(x.sampled||0),0),repurchased=project.reduce((n,x)=>n+(x.repurchased||0),0);
    return {...r,target,roi:+r.roi.toFixed(2),progress:(100*r.fee/target).toFixed(2)+'%',
      added:dbNewUsers(project),samples:sampled,sampled,repurchased,repeat:sampled?100*repurchased/sampled:0};
  });
  const d={kind:'sampling',title:'两次派样活动对比报表',rows:data,scope:names.join(' / '),date:AI_DATE_RANGE.label};
  const id=AI_REPORTS.push(d)-1;
  return {id,scope:{...scope},html:insightCard(id)};
}
function mnSamplingCard(d){
  const [a,b]=d.rows;
  const ceiling=Math.max(1,...[a,b].flatMap(x=>[x.pv,x.uv,x.added,x.samples]));
  const items=[['pv','PV（次）'],['uv','UV（人）'],['added','新增可运营用户数（人）'],['samples','派样数量（份）'],['repeat','复购率']];
  const pct=(v,n)=>n?(100*v/n).toFixed(2)+'%':'暂无';
  const growth=k=>pct(b[k]-a[k],a[k]);
  const ratio=(x,k)=>pct(x[k],x.uv);
  const repeat=x=>pct(x.repurchased,x.samples);
  return `<div class="mnSamples">
  <small>纯甄（河南大张）与特仑苏（华东盒马鲜生） · 完整项目周期，不随当前筛选变化</small>
  <p><b>特仑苏的派样和复购表现更好。</b>相比纯甄，多派出 ${dbFmt(b.samples-a.samples)} 份，14 天内多 ${dbFmt(b.repurchased-a.repurchased)} 人复购，复购率从 ${repeat(a)} 升至 ${repeat(b)}。</p>
  <p><b>复购增量从哪里来</b>　复购率提高 ${(b.repeat-a.repeat).toFixed(2)} 个百分点。按纯甄的复购率估算，多发的 ${dbFmt(b.samples-a.samples)} 份约能增加 ${dbFmt((b.samples-a.samples)*a.repeat/100)} 名复购用户，其余约 ${dbFmt(b.repurchased-b.samples*a.repeat/100)} 人来自复购率差异。该拆分假设每人领样一次，不能直接归因于产品。</p>
  <p><b>费用效率</b>　按项目费用除以派样份数，纯甄每份分摊 ${mnAmount(a.fee/a.samples)}，特仑苏为 ${mnAmount(b.fee/b.samples)}。每名复购用户分摊费用从 ${mnAmount(a.fee/a.repurchased)} 降至 ${mnAmount(b.fee/b.repurchased)}。建议先核实两边是否都包含赠品和执行费用，再决定是否追加预算。</p>
  <p><b>访问深度</b>　PV 增长 ${growth('pv')}，UV 增长 ${growth('uv')}，人均浏览从 ${(a.pv/a.uv).toFixed(2)} 次升至 ${(b.pv/b.uv).toFixed(2)} 次。浏览量的增长主要来自重复访问。</p>
  <p><b>用户沉淀</b>　新增可运营用户从 ${dbFmt(a.added)} 人增至 ${dbFmt(b.added)} 人，占 UV 的比例分别为 ${ratio(a,'added')} 和 ${ratio(b,'added')}。特仑苏覆盖了更多人，但新增用户占比没有明显提升。</p>
  <p><b>派样效率</b>　每百名访客对应的派样量从 ${(100*a.samples/a.uv).toFixed(2)} 份提高到 ${(100*b.samples/b.uv).toFixed(2)} 份。两项目覆盖的零售商不同，不能仅凭结果判断产品偏好。</p>
  <p><b>下一步</b>　在同一零售商选取客流相近的门店，分别测试首次访问领样提醒和第七天复购提醒，对比新增用户占比、14 天复购率及单个复购用户成本。</p>
  <div class="mnKeys"><span>● ${pnEsc(a.act)}</span><span>● ${pnEsc(b.act)}</span></div>
  ${items.map(([k,label])=>`<section><strong>${label}</strong><div>${[a,b].map(x=>`<div><i style="width:${100*x[k]/(k==='repeat'?100:ceiling)}%"></i><b>${k==='repeat'?Number(x[k]).toFixed(2)+'%':dbFmt(x[k])}</b></div>`).join('')}</div></section>`).join('')}
  <small>复购率按派样后 14 天内再次购买的用户占比计算。数量共用 0–${dbFmt(ceiling)} 刻度，复购率按 0–100% 绘制。</small></div>`;
}
