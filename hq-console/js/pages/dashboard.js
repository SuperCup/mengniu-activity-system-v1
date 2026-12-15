/* =============================================================================
 * pages/dashboard.js — 数据看板
 * 标黄项 17：指标口径沿用呼市 / 河南已对齐版本，模块与拆分维度直接平移。
 * ========================================================================== */

/* ---------- 逻辑 ---------- */
function renderDbKpis(){
  var box=document.getElementById('dbKpis'); if(!box) return;
  const rows=dbRows(),r=dbKpiTotals(rows),n=v=>v.toLocaleString('zh-CN');
  const raw=mnRows(DB_ORG),[year,previous]=dbKpiComparison(raw);
  const cards=[
    ['pv','PV',n(r.pv),'领券页浏览次数'],
    ['uv','UV',n(r.uv),'参与用户 · 按项目汇总'],
    ['added','新增可运营用户数',n(r.added),'期间首次可触达'],
    ['user','可运营用户总数',n(r.user),'项目汇总 · 跨项目未去重'],
    ['gmv','GMV',mnDecimal(r.gmv),'核销订单实付金额'],
    ['fee','费用花费',mnDecimal(r.fee),'已核销券优惠金额'],
    ['aov','客单价',r.ord?mnDecimal(r.aov):'暂无','GMV ÷ 核销订单数'],
    ['roi','ROI',r.fee?r.roi.toFixed(2):'暂无','GMV ÷ 费用花费']
  ];
  const change=(key,label,base)=>{
    const denominator=key==='aov'?'ord':key==='roi'?'fee':null;
    const available=r.n&&base?.[key]>0&&(!denominator||r[denominator]>0);
    const delta=available?((r[key]/base[key]-1)*100).toFixed(2):null;
    const amount=delta===null?'—':(Number(delta)>0?'+':'')+(Number(delta)===0?'0.00':delta)+'%';
    const color=delta===null||Number(delta)===0?'mut2':Number(delta)>0?'up':'dn';
    return `<span class="${color}">${label} ${amount}</span>`;
  };
  const units={pv:'次',uv:'人',added:'人',user:'人',gmv:'元',fee:'元',aov:'元',roi:'倍'};
  box.innerHTML=cards.map(([key,label,value,note])=>`<div class="kpi" data-featured="${key===(mnView==='region'?'fee':'pv')}">
    <div class="kl"><span>${label}（${units[key]}）</span><details class="dbKpiTerm"><summary class="q" aria-label="${label}口径定义">?</summary><div class="dbKpiDef"><span>${note}</span><small>同比对比去年同期；环比对比紧邻的等长上期。基数为零时显示“—”。</small></div></details></div>
    <div class="kv2">${rows.length?value:'暂无'}</div><div class="kd">${change(key,'同比',year)}${change(key,'环比',previous)}</div></div>`).join('');
}
function dbKpiTotals(rows){return {...orgRoll(rows),added:dbNewUsers(rows)}}
function dbKpiComparison(rows){return mnComparisonRows(rows).map(r=>r?dbKpiTotals(r):null)}
function mnComparisonRows(rows){
  const a=ORG_DAYS.indexOf(DB_DATE.from),b=ORG_DAYS.indexOf(DB_DATE.to);
  if(a<0||b<a||!rows.length)return [null,null];
  const asOf=(day)=>{
    const date=new Date(day+'T00:00:00Z');date.setUTCFullYear(date.getUTCFullYear()-1);
    return date.toISOString().slice(0,10);
  };
  const period=(from,to)=>ORG_DAYS.includes(from)&&ORG_DAYS.includes(to)?orgPeriod(rows,{from,to}):null;
  // 仅用于原型。历史日期不在样本区间时，按筛选后的逐行数据构造等长基期。
  const current=orgPeriod(rows,DB_DATE);
  function simulatedBase(factors){
    return current.map(row=>{
      const base={...row};
      for(const [key,factor] of Object.entries(factors))base[key]=Math.round(row[key]*factor);
      return base;
    });
  }
  return [
    period(asOf(DB_DATE.from),asOf(DB_DATE.to)) ??
      simulatedBase({pv:.82,uv:.86,user:.88,added:.84,gmv:.79,fee:.90,ord:.85}),
    period(ORG_DAYS[a-(b-a+1)],ORG_DAYS[a-1]) ??
      simulatedBase({pv:.94,uv:.96,user:.97,added:.95,gmv:.89,fee:.95,ord:.93})
  ];
}
// 看板样例的独立字段，不等同于新会员。
function dbNewUsers(rows){return rows.reduce((n,r)=>n+(r.added||0),0)}

var DB_TREND_METRIC = 'gmv';   /* 趋势主指标：gmv / fee / ord */

function dbTrendSwitch(m){
  DB_TREND_METRIC = m;
  var lg = document.getElementById('dbTrendLegend');
  if(lg){
    [].forEach.call(lg.children, function(sp){
      sp.className = (sp.getAttribute('data-m') === m) ? 'on' : '';
    });
  }
  renderDbTrend();
}

var dbHourly=false;
function dbTimeMode(hourly){
  dbHourly=hourly;
  document.querySelectorAll('#dbPeriod button').forEach((b,i)=>b.setAttribute('aria-pressed',i===+hourly));
  renderDbTrend();
}
// 按累计客流权重切分，舍入后仍与汇总一致
function dbSplit(value,weights){
  let last=0,sum=0,total=weights.reduce((a,b)=>a+b,0);
  return weights.map(w=>{sum+=w;const next=Math.round(value*sum/total),n=next-last;last=next;return n});
}
function renderDbTrend(){
  var box=document.getElementById('dbTrend'); if(!box) return;

  const raw=mnRows(DB_ORG),d0=new Date(DB_DATE.from+'T00:00:00');
  let datesInScope=ORG_DAYS.filter(d=>d>=DB_DATE.from&&d<=DB_DATE.to);
  let daily=datesInScope.map(day=>orgRoll(orgPeriod(raw,{from:day,to:day})));
  if(dbHourly){
    const weights=[2,1,1,1,2,4,11,24,36,32,30,42,56,46,32,35,48,69,83,76,63,41,20,8];
    const r=orgRoll(dbRows()),parts=['gmv','fee','ord'].map(k=>dbSplit(r[k],weights));
    datesInScope=weights.map((_,i)=>String(i).padStart(2,'0')+':00');
    daily=weights.map((_,i)=>({gmv:parts[0][i],fee:parts[1][i],ord:parts[2][i]}));
  }
  const N=daily.length,sales=daily.map(x=>x.gmv),disc=daily.map(x=>x.fee),ord=daily.map(x=>x.ord);
  if(!raw.length||N<=1){box.textContent=raw.length?'单日数据见上方核心指标':'该范围暂无核销订单';return;}

  var W=1000, H=250, PL=57, PR=20, PT=14, PB=26;
  var iw=W-PL-PR, ih=H-PT-PB;
  const selected={gmv:sales,fee:disc,ord:ord}[DB_TREND_METRIC];
  var maxV=Math.max(...selected)||1;

  function path(arr,scale){
    var pts=[];
    for(var k=0;k<arr.length;k++){
      var x=PL + iw*(k/(arr.length-1));
      var y=PT + ih*(1 - (arr[k]/(maxV*scale)));
      pts.push([x,y]);
    }
    var d='M'+pts[0][0].toFixed(1)+','+pts[0][1].toFixed(1);
    for(var m=1;m<pts.length;m++){
      var p0=pts[m-1], p1=pts[m];
      var cx=(p0[0]+p1[0])/2;
      d+=' C'+cx.toFixed(1)+','+p0[1].toFixed(1)+' '+cx.toFixed(1)+','+p1[1].toFixed(1)+' '+p1[0].toFixed(1)+','+p1[1].toFixed(1);
    }
    return {d:d, pts:pts};
  }

  var s1=path(selected,1);

  /* 面积 */
  var area=s1.d+' L'+s1.pts[s1.pts.length-1][0].toFixed(1)+','+(PT+ih)+' L'+s1.pts[0][0].toFixed(1)+','+(PT+ih)+' Z';

  /* Y 轴刻度 */
  var ticks=[], TN=5;
  for(var t=0;t<=TN;t++){
    var yv=maxV*(1-t/TN);
    var yy=PT+ih*(t/TN);
    ticks.push('<line x1="'+PL+'" y1="'+yy.toFixed(1)+'" x2="'+(W-PR)+'" y2="'+yy.toFixed(1)+'" stroke="#E1E8E5" stroke-width="1"/>'
      +'<text x="'+(PL-6)+'" y="'+(yy+3).toFixed(1)+'" font-size="10" fill="#727886" text-anchor="end">'+dbFmt(Math.round(yv))+'</text>');
  }

  /* X 轴标签（每 5 天一个） */
  var xlab='', dates=[];

  for(var q=0;q<N;q++){
    var dd=new Date(d0.getTime()+q*86400000);
    dates.push(dbHourly?datesInScope[q]:(dd.getMonth()+1)+'-'+('0'+dd.getDate()).slice(-2));
  }
  for(var r=0;r<N;r+=Math.max(1,Math.ceil(N/10))){
    var xx=PL+iw*(r/(N-1));
    xlab+='<text x="'+xx.toFixed(1)+'" y="'+(H-8)+'" font-size="10" fill="#727886" text-anchor="middle">'+dates[r]+'</text>';
  }

  const stroke={gmv:'#096C52',fee:'#609C0C',ord:'#3A8975'}[DB_TREND_METRIC];
  var svg='<svg class="svgline" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMid meet" role="img" aria-label="'+({gmv:'GMV',fee:'费用花费',ord:'核销订单'}[DB_TREND_METRIC])+'趋势">'
    +'<defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1">'
    +'<stop offset="0%" stop-color="#096C52" stop-opacity="0.22"/>'
    +'<stop offset="100%" stop-color="#096C52" stop-opacity="0"/>'
    +'</linearGradient></defs>'
    +ticks.join('')
    +'<path d="'+area+'" fill="url(#gArea)"/>'
    +'<path d="'+s1.d+'" fill="none" stroke="'+stroke+'" stroke-width="3"/>'
    +s1.pts.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="white" stroke="'+stroke+'" stroke-width="2"><title>'+datesInScope[i]+' · '+selected[i].toLocaleString()+'</title></circle>').join('')
    +xlab
    +'</svg>';

  box.innerHTML=svg;

  /* 绑定图例点击切换主指标 */
  var lg = document.getElementById('dbTrendLegend');
  if(lg && !lg.dataset.bound){
    lg.dataset.bound = '1';
    [].forEach.call(lg.children, function(sp){
      sp.onclick = function(){ dbTrendSwitch(sp.getAttribute('data-m')); };
    });
  }
}

function dbRows(){return orgPeriod(mnRows(DB_ORG),DB_DATE)}
function projectBoard(id){
  const p=projAll().find(x=>x.id===id);
  if(!p||!orgActs().includes(p.name))return MT.toast('当前项目暂无核销数据');
  DB_ORG={bu:'',rg:'',un:'',sy:'',act:p.name};
  go('v-board');
}
function reportGraphic(list,kind,amount=false){
  if(!list.length)return '<p class="dim">暂无数据</p>';
  const colors=['#096C52','#00A839','#609C0C','#9F8E5D','#3A8975','#6BA797','#9DC4BA','#CEE2DC','#477B50','#799F69'];
  const total=list.reduce((n,r)=>n+r.v,0)||1,max=list[0].v||1;
  let angle=0;
  const stops=list.map((r,i)=>{
    const start=angle;angle+=360*r.v/total;
    return colors[i%colors.length]+' '+start+'deg '+angle+'deg';
  });
  const pie=kind!=='bar';
  return '<div class="report-graphic">'+(pie?'<div class="plot-disc '+kind+'" style="background:conic-gradient('+stops.join(',')+')"></div>':'')+
    '<div class="plot-list">'+list.map((r,i)=>'<div class="plot-row">'+
      (pie?'<i style="background:'+colors[i%colors.length]+'"></i>':'')+
      '<span title="'+pnEsc(r.name)+'">'+pnEsc(r.name)+'</span>'+(pie?'':'<div><i style="width:'+100*r.v/max+'%"></i></div>')+
      '<b>'+(amount?mnDecimal(r.v):Number(r.v).toLocaleString('zh-CN',{maximumFractionDigits:2}))+(pie?' · '+(100*r.v/total).toFixed(2)+'%':'')+'</b></div>').join('')+'</div></div>';
}
function dbBreakdown(){
  const rows=dbRows();
  for(const [dim,kind] of [['channel','ring'],['sy','bar'],['rg','bar']]){
    if(dim==='rg'&&mnView==='direct')continue;
    const data=dim==='rg'&&mnView==='region'?mnRbuDistribution(rows):mnGroupRows(rows,dim,'gmv');
    document.getElementById('dist-'+dim).innerHTML=dim==='channel'&&data.length?channelSummary(data):reportGraphic(data,kind,true);
  }
  mnLinkRanks(rows);
  mnProjectRankPage=1;
  mnProjectRankRender(rows);
}

var mnProjectRankPage=1;
function mnProjectRankTurn(step){
  mnProjectRankPage+=step;
  mnProjectRankRender();
  mnFocusPager('#mnProjectRanks');
}
function mnProjectRankRender(rows=dbRows()){
  const groups=orgGroups(rows,'act','gmv');
  const pages=Math.max(1,Math.ceil(groups.length/MN_RANK_PAGE_SIZE));
  mnProjectRankPage=Math.max(1,Math.min(mnProjectRankPage,pages));
  const offset=(mnProjectRankPage-1)*MN_RANK_PAGE_SIZE;
  const budgets=mnProjectBudgets();
  document.getElementById('orderRanks').innerHTML=groups.slice(offset,offset+MN_RANK_PAGE_SIZE).map((r,i)=>
    `<tr><td>${offset+i+1}</td><td>${pnEsc(r.name)}</td><td>${mnDecimal(r.gmv)}</td><td>${r.ord.toLocaleString()}</td>
    <td>${mnDecimal(r.fee)}</td><td class="mnCostCell">${mnCostCell(budgets.get(r.name))}</td><td>${mnDecimal(r.aov)}</td><td>${r.roi.toFixed(2)}</td></tr>`
  ).join('')||'<tr><td colspan="8">暂无核销订单</td></tr>';
  document.getElementById('mnProjectRankNav').innerHTML=mnPager('项目明细排行分页',mnProjectRankPage,groups.length,'mnProjectRankTurn');
}

var DB_ORG = { bu:'', rg:'', un:'', sy:'', act:'' };
var DB_DATE = { from:'2026-12-01', to:'2027-01-16' };   /* 核销日期筛选，默认与演示口径一致 */

function dbOrgInit(){
  var bu = document.getElementById('dbBu');
  if(bu && !bu.options.length){
    bu.innerHTML = '<option value="">全部事业部</option>'
      + ORG_TREE.bu.map(function(b){ return '<option value="' + b.id + '">' + pnEsc(b.name) + '</option>'; }).join('');
  }
  if(bu) bu.value = DB_ORG.bu;
  dbOrgRenderRg();
  dbOrgRenderUn();
  dbOrgRenderSy();
  dbOrgRenderAct();
  dbOrgHint();
}

function dbOrgRenderRg(){
  var el = document.getElementById('dbRg'); if(!el) return;
  var list = DB_ORG.bu ? orgRegionsOf(DB_ORG.bu) : ORG_REGION;
  el.innerHTML = '<option value="">全部大区</option>'
    + list.map(function(g){ return '<option value="' + g.id + '"' + (g.id === DB_ORG.rg ? ' selected' : '') + '>' + pnEsc(g.name) + '</option>'; }).join('');
  el.disabled = false;
}

function dbOrgRenderUn(){
  var el = document.getElementById('dbUn'); if(!el) return;
  var list = DB_ORG.rg ? orgUnitsOf(DB_ORG.rg) : (
    DB_ORG.bu ? ORG_REGION.filter(function(g){ return g.bu === DB_ORG.bu; })
                       .reduce(function(a, g){ return a.concat(orgUnitsOf(g.id)); }, [])
              : ORG_UNIT);
  el.innerHTML = '<option value="">全部分子公司 / UBA</option>'
    + list.map(function(u){ return '<option value="' + u.id + '"' + (u.id === DB_ORG.un ? ' selected' : '') + '>' + pnEsc(u.name) + '</option>'; }).join('');
}

function dbOrgRenderSy(){
  var el = document.getElementById('dbSy'); if(!el) return;
  var used = {};
  mnRows({...DB_ORG,sy:"",act:""}).forEach(function(r){ used[r.sy] = 1; });
  var list=mnRetailPriority(Object.keys(used)).map(mnSys);

  el.innerHTML = '<option value="">全部系统</option>'
    + list.map(function(s){ return '<option value="' + s.id + '"' + (s.id === DB_ORG.sy ? ' selected' : '') + '>' + pnEsc(s.name) + '</option>'; }).join('');
}

function dbOrgRenderAct(){
  var el = document.getElementById('dbAct'); if(!el) return;
  var seen = {}, list = [];
  mnRows({...DB_ORG,act:""}).forEach(function(r){
    if(!seen[r.act]){ seen[r.act] = 1; list.push(r.act); }
  });

  el.innerHTML = '<option value="">全部项目</option>'
    + list.map(function(a){ return '<option value="' + pnEsc(a) + '"' + (a === DB_ORG.act ? ' selected' : '') + '>' + pnEsc(a) + '</option>'; }).join('');
}

function dbOrgHint(){
  var el = document.getElementById('dbOrgHint'); if(!el) return;
  var r = orgRoll(dbRows());
  if(mnView==='field'){el.textContent='';return}
  if(mnView==='direct'){
    el.innerHTML='当前范围：直营 RBU · GMV（元） <b>'+mnDecimal(r.gmv)+'</b>';
    return;
  }
  el.innerHTML = '当前范围：<b>' + r.n + '</b> 条组合 · GMV（元） <b>'
    + mnDecimal(r.gmv) + '</b>';
}

function dbOrgChange(level, v){
  if(level === 'reset'){
    DB_DATE={from:ORG_DAYS[0],to:ORG_DAYS.at(-1)};
    document.getElementById('dbDateFrom').value=DB_DATE.from;
    document.getElementById('dbDateTo').value=DB_DATE.to;
    DB_ORG = { bu:'', rg:'', un:'', sy:'', act:'' };
    ['dbBu','dbRg','dbUn','dbSy','dbAct'].forEach(function(id){
      var el = document.getElementById(id); if(el) el.value = '';
    });
  } else {
    DB_ORG[level] = v || '';
    const chain=['bu','rg','un','sy','act'];
    chain.slice(chain.indexOf(level)+1).forEach(k=>DB_ORG[k]='');
    /* 上级变了就清空下级，保证级联一致 */
    if(level === 'bu'){ DB_ORG.rg = ''; DB_ORG.un = ''; if(document.getElementById('dbRg')) document.getElementById('dbRg').value = ''; if(document.getElementById('dbUn')) document.getElementById('dbUn').value = ''; }
    if(level === 'rg'){ DB_ORG.un = ''; if(document.getElementById('dbUn')) document.getElementById('dbUn').value = ''; }
  }
  mnViewInit();dbOrgRenderRg(); dbOrgRenderUn(); dbOrgRenderSy(); dbOrgRenderAct();
  dbOrgHint();
  dbRefreshFiltered();
  mnSyncDirectUrl();
  MT.toast('筛选已应用');
}

/** 日期变更：实际触发 KPI / 趋势 / 明细重算 */
function dbDateChange(){
  const a=document.getElementById('dbDateFrom'),b=document.getElementById('dbDateTo');
  if(!ORG_DAYS.includes(a.value)||!ORG_DAYS.includes(b.value)||a.value>b.value){
    a.value=DB_DATE.from;b.value=DB_DATE.to;return MT.toast('请选择覆盖期内的有效日期');
  }
  DB_DATE={from:a.value,to:b.value};dbRefreshFiltered();mnSyncDirectUrl();
}
function dbRefreshFiltered(){
  dbOrgHint();renderDbKpis();renderDbTrend();dbBreakdown();
  const st=aiState('board'),revision=JSON.stringify([DB_ORG,DB_DATE]);
  if(st.revision!==revision){
    if(st.pending)st.log.splice(-2);
    Object.assign(st,{revision,scope:aiNewScope(),pending:false,q:''});
  }
  if(insightMode)aiAskRender('boardAi',{stateKey:'board',chips:'board'});
  if(RPT_DATA)rptGen(true);
}

function dbOpenReport(id){
  const report=AI_REPORTS[id];
  if(!report?.filter||!mnRows(report.filter).length)return MT.toast('该范围暂无明细');
  DB_ORG={bu:'',rg:'',un:'',sy:'',act:'',...report.filter};
  const [from,to]=report.date.split(' ~ ');
  DB_DATE={from,to};
  go('v-board');
}

/* 首屏可切换区：AI 问答 / AI 自定义报表（两者都保持挂载，切换不丢筛选与结果） */
function dbAiTab(which){
  var qa = document.getElementById('dbAiPaneQa');
  var rp = document.getElementById('dbAiPaneRpt');
  var tq = document.getElementById('dbAiTabQa');
  var tr = document.getElementById('dbAiTabRpt');
  if(!qa || !rp) return;
  var isQa = which !== 'rpt';
  qa.style.display = isQa ? '' : 'none';
  rp.style.display = isQa ? 'none' : '';
  if(tq) tq.className = 'db-ai-tab' + (isQa ? ' on' : '');
  if(tr) tr.className = 'db-ai-tab' + (isQa ? '' : ' on');
}

/* =============================================================================
 * AI 自定义报表：选维度 → 出图 → 下载 Excel / 图片
 *   客户 2026-12-11 面聊：业务员想要什么样的表头自己定，直接生成柱状图 /
 *   折线图 / 饼状图，一键下载到桌面，复制到 PPT 里再美化。
 * ========================================================================== */

var RPT_DATA = null;

/** 按维度聚合 */
function dbRptAgg(dim, metric){
  if(dim==='day'){
    const rows=mnRows(DB_ORG);
    return ORG_DAYS.filter(day=>day>=DB_DATE.from&&day<=DB_DATE.to).map(day=>({name:day,v:orgRoll(orgPeriod(rows,{from:day,to:day}))[metric]}));
  }
  if(dim==='store'&&DB_ORG.act==='大张系统周年庆'&&dbRows().length&&metric!=='fee'&&DB_DATE.from===ORG_DAYS[0]&&DB_DATE.to===ORG_DAYS.at(-1)){
    return ANNIVERSARY_STORES.map(x=>({name:x[0],v:x[{ord:2,gmv:3,newM:4}[metric]]})).sort((a,b)=>b.v-a.v);
  }
  if(accountScope().sy&&dim==='city')return [];
  if(['city','store','guide'].includes(dim)&&(DB_ORG.act||DB_ORG.sy||DB_DATE.from!==ORG_DAYS[0]||DB_DATE.to!==ORG_DAYS.at(-1)))return [];
  var out = {}, list = [];

  function put(name, sub, v, extra){
    if(!out[name]){ out[name] = { name:name, sub:sub, v:0, ord:0, fee:0, newM:0, gmv:0 }; list.push(out[name]); }
    out[name].v += v;
    if(extra) Object.keys(extra).forEach(function(k){ out[name][k] = (out[name][k] || 0) + extra[k]; });
  }

  if(dim === 'act'){
    dbRows().forEach(function(r){
      put(r.act, (orgBu(orgRegion(orgUnit(r.un).rg).bu) || {}).short || '', r[metric] || 0, r);
    });
  } else if(dim === 'rg'){
    dbRows().forEach(function(r){
      var rg = orgRegion(orgUnit(r.un).rg);
      put(rg ? rg.name : '—', '', r[metric] || 0, r);
    });
  } else if(dim === 'sy'){
    dbRows().forEach(function(r){
      var sy = mnSys(r.sy);
      put(sy ? sy.name : r.sy, sy ? sy.type : '', r[metric] || 0, r);
    });
  } else if(dim === 'city'){
    /* 城市与上层范围关联：只取当前筛选范围内单元的城市；样例缺关联时显示暂无 */
    var unSet = {};
    dbRows().forEach(function(r){ unSet[r.un] = 1; });
    ORG_CITY.forEach(function(c){
      if(!unSet[c.un]) return;   /* 不在当前范围则跳过 */
      var v = metric === 'gmv' ? c.gmv : (metric === 'ord' ? c.ord : (metric === 'newM' ? Math.round(c.user * 0.12) : Math.round(c.gmv / 9)));
      put(c.name, c.stores + ' 家门店', v, {});
    });
  } else if(dim === 'store'){
    var unSet2 = {};
    dbRows().forEach(function(r){ unSet2[r.un] = 1; });
    ORG_STORE.forEach(function(x){
      if(!unSet2[x.un]||accountScope().sy&&orgSys(accountScope().sy).name!==x.sys) return;
      var v = metric === 'gmv' ? x.gmv : (metric === 'ord' ? x.ord : (metric === 'newM' ? Math.round(x.ord * 0.18) : Math.round(x.gmv / 9)));
      const sy=ORG_SYS.find(s=>s.name===x.sys)?.id;
      if(mnSys(sy))put(x.name.replace(/^[^（]+（/,mnSys(sy).name+'（'),mnSys(sy).name,v,{});
    });
  } else if(dim === 'guide'){
    var unSet3 = {};
    dbRows().forEach(function(r){ unSet3[r.un] = 1; });
    ORG_GUIDE.forEach(function(x){
      if(!unSet3[x.un]||accountScope().sy&&orgSys(accountScope().sy).name!==x.sys) return;
      var v = metric === 'gmv' ? x.gmv : (metric === 'ord' ? x.ord : (metric === 'newM' ? x.newM : Math.round(x.gmv / 9)));
      const retailer=mnSys(ORG_SYS.find(s=>s.name===x.sys)?.id);
      if(retailer)put(x.name,x.store.replace(/^[^（]+（/,retailer.name+'（'),v,{});
    });
  }

  return list.sort(function(a, b){ return b.v - a.v; });
}

function dbRptMetricName(m){
  return { roi:'ROI',aov:'笔单价',user:'可运营用户',pv:'PV',uv:'UV',flow:'流量',gmv:'GMV', fee:'已用费用', ord:'核销订单', newM:'会员拉新' }[m] || '数值';
}
function dbRptMetricUnit(m){
  return {roi:'倍',aov:'元',user:'人',pv:'次',uv:'人',gmv:'元', fee:'元', ord:'笔', newM:'人' }[m] || '';
}

function rptGen(silent){
  var dim = (document.getElementById('rptDim') || {}).value || 'act';
  var metric = (document.getElementById('rptMetric') || {}).value || 'gmv';
  var chart = (document.getElementById('rptChart') || {}).value || 'bar';
  var rows = dbRptAgg(dim, metric);
  document.getElementById('rptScopeLine').textContent='';
  RPT_DATA = { dim:dim, metric:metric, chart:chart, rows:rows, scope:aiScopeText(aiEffective({},"board")), date:DB_DATE.from+" ~ "+DB_DATE.to };

  var box = document.getElementById('rptPreview'); if(!box) return;
  if(!rows.length){
    var dimName2 = { act:'项目', rg:'大区', sy:'系统', city:'城市', store:'门店', guide:'导购',day:'日期' }[dim];
    box.innerHTML = '<div class="db-rpt-empty">当前筛选范围内，「按' + dimName2 + '」维度暂无明细，可换个维度或清除筛选后再试</div>';
    return;
  }

  var unit = dbRptMetricUnit(metric);
  var mName = dbRptMetricName(metric);
  var max = Math.max(1,...rows.map(r=>r.v));

  var chartHtml = '';
  if(chart === 'bar'){
    chartHtml = '<div class="rpt-bars">';
    rows.forEach(function(r){
      var w = (r.v / max * 100).toFixed(1);
      chartHtml += '<div class="rpt-bar">'
        + '<div class="nm">' + pnEsc(r.name) + '</div>'
        + '<div class="tk"><div class="fl" style="width:' + w + '%"></div></div>'
        + '<div class="vv">' + rptFmt(r.v, metric) + '</div>'
        + '</div>';
    });
    chartHtml += '</div>';
  } else if(chart === 'pie'){
    var total = rows.reduce(function(a, x){ return a + x.v; }, 0) || 1;
    var colors = ['#096C52','#3A8975','#6BA697','#9CC4B9','#609C0C','#9F8E5D','#00A839','#6BA797','#3A8975','#727886'];
    var R = 70, CX = 90, CY = 90, C = 2 * Math.PI * R, acc = 0, segs = '';
    rows.forEach(function(r, i){
      var len = C * (r.v / total);
      segs += '<circle cx="' + CX + '" cy="' + CY + '" r="' + R + '" fill="none" stroke="' + colors[i % colors.length] + '"'
        + ' stroke-width="26" stroke-dasharray="' + Math.max(0, len - 2).toFixed(2) + ' ' + (C - len + 2).toFixed(2) + '"'
        + ' stroke-dashoffset="' + (-acc).toFixed(2) + '"/>';
      acc += len;
    });
    chartHtml = '<div class="rpt-pie">'
      + '<svg viewBox="0 0 180 180" role="img" aria-label="' + mName + '占比">' + segs + '</svg>'
      + '<div class="lg">' + rows.map(function(r, i){
          return '<div><i style="background:' + colors[i % colors.length] + '"></i>'
            + '<span>' + pnEsc(r.name) + '</span>'
            + '<em>' + (r.v / total * 100).toFixed(1) + '%</em></div>';
        }).join('') + '</div></div>';
  } else {
    /* 折线：按当前排序的序列画趋势 */
    var W = 720, H = 240, PL = 44, PR = 12, PT = 16, PB = 28;
    var iw = W - PL - PR, ih = H - PT - PB;
    var pts = rows.map(function(r, i){
      return [PL + iw * (i / Math.max(1, rows.length - 1)), PT + ih * (1 - r.v / max)];
    });
    var d = pts.map(function(p, i){ return (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
    var area = d + ' L' + pts[pts.length - 1][0].toFixed(1) + ',' + (PT + ih) + ' L' + pts[0][0].toFixed(1) + ',' + (PT + ih) + ' Z';
    chartHtml = '<svg class="rpt-line" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet">'
      + '<defs><linearGradient id="rptG" x1="0" y1="0" x2="0" y2="1">'
      + '<stop offset="0%" stop-color="#096C52" stop-opacity="0.2"/>'
      + '<stop offset="100%" stop-color="#096C52" stop-opacity="0"/></linearGradient></defs>'
      + '<path d="' + area + '" fill="url(#rptG)"/>'
      + '<path d="' + d + '" fill="none" stroke="#096C52" stroke-width="2.2" stroke-linejoin="round"/>'
      + pts.map(function(p){ return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.6" fill="#fff" stroke="#096C52" stroke-width="2"/>'; }).join('')
      + '</svg>';
  }

  var totalV = rows.reduce(function(a, x){ return a + x.v; }, 0);

  /* 记录本次报表的筛选范围，展示在报表卡上方，避免把旧结果当新结果 */
  var scopeLine = document.getElementById('rptScopeLine');
  if(scopeLine){
    var who=[];
    if(DB_ORG.act) who.push('项目「' + DB_ORG.act + '」');
    if(DB_ORG.rg){ var g = orgRegion(DB_ORG.rg); if(g) who.push('大区「' + g.name + '」'); }
    if(DB_ORG.sy){ var y = mnSys(DB_ORG.sy); if(y) who.push('系统「' + y.name + '」'); }
    scopeLine.innerHTML = '<span class="rpt-scope-badge">本次报表范围</span>'
      + (who.length ? pnEsc(who.join(' · ')) : '全部项目')
      + ' · 核销日期 ' + (DB_DATE.from || '—') + ' ~ ' + (DB_DATE.to || '—')
      + ' · 生成 ' + (typeof wfNow === 'function' ? wfNow() : '');
  }

  box.innerHTML = '<div class="rpt-hd">'
    + '<div class="t">' + mName + ' · 按' + ({ act:'项目', rg:'大区', sy:'系统', city:'城市', store:'门店', guide:'导购',day:'日期' }[dim]) + '</div>'
    + '<div class="s">共 ' + rows.length + ' 项 · 合计 ' + rptFmt(totalV, metric) + ' ' + unit + '</div>'
    + '</div>'
    + '<div class="rpt-chart">' + chartHtml + '</div>'
    + '<div class="rpt-tb"><table class="bt mini"><thead><tr>'
    + '<th style="width:52px">排名</th><th>' + ({ act:'项目', rg:'大区', sy:'系统', city:'城市', store:'门店', guide:'导购',day:'日期' }[dim]) + '</th>'
    + '<th class="num" style="width:130px">' + mName + '（' + unit + '）</th>'
    + '<th class="num" style="width:96px">占比</th></tr></thead><tbody>'
    + rows.map(function(r, i){
        return '<tr><td class="dim">' + (i + 1) + '</td><td>' + pnEsc(r.name)
          + (r.sub ? '<div class="muted" style="font-size:11px">' + pnEsc(r.sub) + '</div>' : '') + '</td>'
          + '<td class="num" style="text-align:right">' + rptFmt(r.v, metric) + '</td>'
          + '<td class="num" style="text-align:right">' + (totalV > 0 ? (r.v / totalV * 100).toFixed(1) : '0.0') + '%</td></tr>';
      }).join('')
    + '</tbody></table></div>';

  if(!silent)MT.toast('报表已生成');
}

/* ---------- 自然语言 → 报表参数解析 ----------
 * 示例「按门店看核销订单，给我柱状图」→ dim=store, metric=ord, chart=bar */
function rptNlApply(){
  var el = document.getElementById('rptNl');
  var s = String((el ? el.value : '') || '').trim();
  s=s.replace(/带动销售额|销售额|gmv/gi,'GMV').replace(/活动/g,'项目').replace(/零售商/g,'系统');
  if(!s){ MT.toast('先输入一句描述', 'err'); return; }

  var dimMap = { 项目:'act', 大区:'rg', 系统:'sy', 城市:'city', 门店:'store', 导购:'guide',日期:'day',时间:'day' };
  var metricMap = { 核销订单:'ord', 订单:'ord', GMV:'gmv', 销售:'gmv', 费用:'fee', 已用费用:'fee', 拉新:'newM', 会员:'newM' };
  var chartMap = { 柱状图:'bar', 柱:'bar', 条形:'bar', 饼状图:'pie', 饼:'pie', 折线图:'line', 折线:'line', 趋势:'line' };

  var dim = '', metric = '', chart = '';
  Object.keys(dimMap).forEach(function(k){ if(s.indexOf(k) >= 0) dim = dimMap[k]; });
  Object.keys(metricMap).forEach(function(k){ if(s.indexOf(k) >= 0) metric = metricMap[k]; });
  Object.keys(chartMap).forEach(function(k){ if(s.indexOf(k) >= 0) chart = chartMap[k]; });

  if(s.replace(/按|项目|大区|系统|城市|门店|导购|时间|日期|核销订单|订单|GMV|销售|GMV|已用费用|费用|会员拉新|拉新|会员|给我|看|生成|一个|柱状图|条形图|饼状图|饼图|折线图|趋势|[的，。,\s]/gi,'')){
    return MT.toast('请先在数据看板筛选范围，再选择维度和指标');
  }
  if(!dim){ MT.toast('没识别到分析维度（项目/大区/系统/城市/门店/导购）', 'err'); return; }
  if(!metric){ MT.toast('没识别到指标（GMV/核销订单/费用/拉新）', 'err'); return; }
  if(!chart){ chart = 'bar'; }

  var dEl = document.getElementById('rptDim');
  var mEl = document.getElementById('rptMetric');
  var cEl = document.getElementById('rptChart');
  if(dEl) dEl.value = dim;
  if(mEl) mEl.value = metric;
  if(cEl) cEl.value = chart;

  MT.toast('已解析：按' + { act:'项目', rg:'大区', sy:'系统', city:'城市', store:'门店', guide:'导购',day:'日期' }[dim]
    + '看' + dbRptMetricName(metric) + '，图形 ' + { bar:'柱状图', pie:'饼状图', line:'折线图' }[chart]);
  rptGen();
}

function rptFmt(v, metric){
  var n = Number(v) || 0;
  if(metric === 'gmv' || metric === 'fee'){
    if(n >= 10000) return (n / 10000).toFixed(1) + '万';
    return n.toLocaleString('en-US');
  }
  return Math.round(n).toLocaleString('en-US');
}

function rptExportXls(d=RPT_DATA){
  if(!d?.rows.length)return MT.toast('请先生成报表');
  const dim=aiDimName(d.dim)||{city:'城市',store:'门店',guide:'导购',day:'日期'}[d.dim];
  const title=dbRptMetricName(d.metric)+' · 按'+dim,unit=dbRptMetricUnit(d.metric);
  const ratio=['roi','aov'].includes(d.metric);
  const sum=ratio?d.summary[d.metric]:d.rows.reduce((n,r)=>n+r.v,0);
  const cells=row=>row.map(v=>({v}));
  const rows=[[title],['排名',dim,dbRptMetricName(d.metric)+'（'+unit+'）','占比'],
    ...d.rows.map((x,i)=>[i+1,x.name,x.v,ratio||!sum?'—':(x.v/sum*100).toFixed(2)+'%']),
    ['汇总','',sum,ratio||!sum?'—':'100%']].map(cells);
  XLSX.download(title+'.xlsx',{sheets:[
    {name:'数据',widths:[16,38,24,14],rows},
    {name:'口径说明',widths:[18,100],rows:[['指标',title],['筛选范围',d.scope],['核销日期',d.date],['数据来源','核销订单，按统计周期分日'],['生成时间',logNow()]].map(cells)},
    {name:'图表',rows:[cells([title])],chart:{...d,title}}
  ]});
  sysLog('数据看板','导出报表',title,'',d.scope);
  MT.toast('已生成 Excel','包含汇总数据、口径说明和可编辑图表');
}

function rptChartPng(d, mName, unit, cb){
  try{
    var W = 1800, H = 920;   /* 2x，嵌入 xlsx 后按 900×460 显示 */
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    var F = function(px, w){ return (w || '') + px + 'px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'; };
    var PALETTE = ['#096C52','#3A8975','#6BA697','#9CC4B9','#609C0C','#9F8E5D','#00A839','#6BA797','#3A8975','#727886'];

    /* 标题 */
    ctx.fillStyle = '#141E35';
    ctx.font = F(40, '600 ');
    var dimName = { member:'会员类型',act:'项目', rg:'大区', sy:'系统', city:'城市', store:'门店', guide:'导购',day:'日期' }[d.dim];
    ctx.fillText(mName + ' · 按' + dimName, 60, 76);

    var rows = d.rows, max = Math.max(1,...rows.map(r=>r.v));
    if(d.chart === 'pie'){
      var total = rows.reduce(function(a, x){ return a + x.v; }, 0) || 1;
      var CX = 460, CY = 520, R = 300, acc = -Math.PI / 2;
      rows.forEach(function(r, i){
        var ang = Math.PI * 2 * (r.v / total);
        ctx.beginPath();
        ctx.moveTo(CX, CY);
        ctx.arc(CX, CY, R, acc, acc + ang);
        ctx.closePath();
        ctx.fillStyle = PALETTE[i % PALETTE.length];
        ctx.fill();
        acc += ang;
      });
      ctx.font = F(26);
      rows.forEach(function(r, i){
        var y = 220 + i * 62;
        ctx.fillStyle = PALETTE[i % PALETTE.length];
        ctx.fillRect(920, y - 20, 28, 28);
        ctx.fillStyle = '#141E35';
        ctx.fillText(r.name + '  ' + (r.v / total * 100).toFixed(1) + '%', 966, y + 2);
      });
    } else if(d.chart === 'line'){
      var PL = 120, PR = 60, PT = 140, PB = 90;
      var iw = W - PL - PR, ih = H - PT - PB;
      ctx.strokeStyle = '#E3E6EA'; ctx.lineWidth = 2;
      for(var g = 0; g <= 4; g++){
        var gy = PT + ih * g / 4;
        ctx.beginPath(); ctx.moveTo(PL, gy); ctx.lineTo(W - PR, gy); ctx.stroke();
      }
      var pts = rows.map(function(r, i){
        return [PL + iw * (rows.length > 1 ? i / (rows.length - 1) : 0.5), PT + ih * (1 - r.v / (max || 1))];
      });
      ctx.strokeStyle = '#096C52'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(function(p, i){ i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); });
      ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#096C52'; ctx.lineWidth = 4;
      pts.forEach(function(p){ ctx.beginPath(); ctx.arc(p[0], p[1], 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); });
      ctx.fillStyle = '#727886'; ctx.font = F(24);
      rows.forEach(function(r, i){
        var x = pts[i][0];
        ctx.fillText(rptFmt(r.v, d.metric), x - 30, pts[i][1] - 20);
      });
    } else {
      /* 横向条形（与页面 .rpt-bars 一致） */
      var top = 140, rowH = Math.min(72, (H - top - 50) / Math.max(1, rows.length));
      var nameW = 340, valW = 220, barW = W - 60 - nameW - valW - 60;
      rows.forEach(function(r, i){
        var y = top + i * rowH, bh = Math.min(36, rowH - 14);
        ctx.fillStyle = '#141E35'; ctx.font = F(26);
        var nm = r.name.length > 12 ? r.name.slice(0, 12) + '…' : r.name;
        ctx.fillText(nm, 60, y + bh / 2 + 9);
        ctx.fillStyle = '#EDF2F0';
        ctx.fillRect(60 + nameW, y, barW, bh);
        ctx.fillStyle = '#096C52';
        ctx.fillRect(60 + nameW, y, Math.max(4, barW * r.v / (max || 1)), bh);
        ctx.fillStyle = '#141E35'; ctx.font = F(26, '600 ');
        ctx.fillText(rptFmt(r.v, d.metric), 60 + nameW + barW + 24, y + bh / 2 + 9);
      });
    }

    /* 脚注口径 */
    ctx.fillStyle = '#727886'; ctx.font = F(22);
    ctx.fillText('数据源：微信支付 T+1 回传明细 · 蒙牛活动管理平台（总部端）AI 自定义报表', 60, H - 28);

    cv.toBlob(function(blob){
      if(!blob){ cb(null); return; }
      blob.arrayBuffer().then(function(ab){ cb(new Uint8Array(ab)); }).catch(function(){ cb(null); });
    }, 'image/png');
  }catch(e){ cb(null); }
}

/* ---------- 下载图片（SVG 转 PNG） ---------- */
function rptExportPng(){
  var report = RPT_DATA;
  if(!report || !report.rows.length){ MT.toast('请先生成报表', 'err'); return; }
  var name = dbRptMetricName(report.metric);
  rptChartPng(report, name, dbRptMetricUnit(report.metric), function(bytes){
    if(!bytes){ MT.toast('图片生成失败，请重试', 'err'); return; }
    var href = URL.createObjectURL(new Blob([bytes], {type:'image/png'}));
    var link = document.createElement('a');
    link.href = href;
    link.download = name + '_图表.png';
    link.click();
    setTimeout(function(){ URL.revokeObjectURL(href); }, 2000);
    MT.toast('图表图片已下载');
    sysLog('数据看板', '导出图片', name, '', '导出图表 PNG');
  });
}

function renderDbAll(){
  bindInsightDrag();
  document.getElementById('dbDateFrom').value=DB_DATE.from;
  document.getElementById('dbDateTo').value=DB_DATE.to;
  mnViewInit();dbOrgInit();dbRefreshFiltered();
}

/* 批次列表：由 PLANS 派生，保证与计划严格 1:1、全站只有一份批次数据 */

/* ---------- 模板：v-board ---------- */
function tplPageboard(){
  return `<div class="view" id="v-board"><section class="db-normal">
  <div class="flex" style="justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:10px">
    <div class="st" style="margin:0">数据看板 <span class="sub">流量、用户与核销表现</span></div><div id="mnViews" class="mnSwitch"></div>
  </div>
  <div class="panel" style="margin-bottom:14px">
    <div class="panel-b" style="padding:12px 16px">
      <div class="flex" style="gap:10px;flex-wrap:wrap;align-items:center">
        <span id="mnArea"></span><span class="muted">核销时间</span>
        <input class="inp" type="date" min="2026-12-01" max="2027-01-16" id="dbDateFrom" value="2026-12-01" style="max-width:152px" onchange="dbDateChange()"><span class="muted">至</span>
        <input class="inp" type="date" min="2026-12-01" max="2027-01-16" id="dbDateTo" value="2027-01-16" style="max-width:152px" onchange="dbDateChange()">
        <span class="muted mnRetailLabel">零售商与项目</span><span class="mnFieldLabel">大张 · 项目</span>
        <select class="inp" style="max-width:150px" id="dbSy" onchange="dbOrgChange('sy',this.value)"></select>
        <select class="inp" style="max-width:190px" id="dbAct" onchange="dbOrgChange('act',this.value)"></select>
        <button class="btn btn-g btn-xs" onclick="dbOrgChange('reset','')">重置</button>
        <span class="mut" id="dbOrgHint" style="margin-left:4px"></span>
      </div>
    </div>
  </div>

  <div class="db-wrap">
    <div class="fw-board-grid"><section class="fw-board-analysis">

    <!-- ① 核心指标 -->
    <div class="st" style="margin:0">核心指标</div>

    <div class="kpis" id="dbKpis"></div>

    <!-- ② 趋势 -->
    <div class="chart-box">
      <div class="chart-hd">
        <div class="legend" id="dbTrendLegend">
          <span class="on" data-m="gmv" style="cursor:pointer"><i style="background:#096C52"></i>GMV（元）</span>
          <span data-m="fee" style="cursor:pointer"><i style="background:#609C0C"></i>费用花费（元）</span>
          <span data-m="ord" style="cursor:pointer"><i style="background:#9CC4B9"></i>订单数（笔）</span>
        </div>
        <div class="dim" style="font-size:11.8px"><div id="dbPeriod" class="mnSwitch"><button aria-pressed="true" onclick="dbTimeMode(false)">分天</button><button aria-pressed="false" onclick="dbTimeMode(true)">分时</button></div></div>
      </div>
      <div id="dbTrend"></div>
    </div>

    </section>

    </div>
    <div class="st">GMV分布（元）</div>
    <div class="breakdowns">
      <section class="panel"><h3>渠道分布</h3><div id="dist-channel"></div></section>
      <section class="panel"><h3>大区</h3><div id="dist-rg"></div></section>
      <section class="panel"><h3>零售商 <small class="mut">点击联动下方排名</small><button class="retail-more" onclick="mnRetailOpen()">查看更多 ›</button></h3><div id="dist-sy"></div></section>
    </div>
    <div class="st">终端表现</div><div id="mnRanks"></div>
    <div class="st" id="mnProjectRankTitle">项目明细排行</div>
    <div id="mnProjectRanks"><div class="tw"><table class="bt" aria-labelledby="mnProjectRankTitle"><thead><tr><th>排名</th><th>项目</th><th>GMV（元）</th><th>核销订单（笔）</th><th>费用花费（元）</th><th class="mnCostCol" title="从统计起点累计至筛选截止日，累计费用除以项目预算；与计划偏差超过 5 个百分点标记过快或过慢。">费用进度／状态</th><th>客单价（元）</th><th>ROI（倍）</th></tr></thead><tbody id="orderRanks"></tbody></table></div><div id="mnProjectRankNav"></div></div>
    <button class="mnAskEntry btn btn-p" onclick="openInsight(true,true)">✦　AI 问答</button>
    <button class="cow-launch" aria-label="AI报表助手" onclick="openInsight()"><img src="assets/niu-mengmeng-idle_192.webp" draggable="false" alt=""><span class="cow-speech">帮你做报表</span></button>
  </div></section>
  <section class="ai-desk">
    <aside><h2>AI报表助手</h2>
    <button class="btn btn-p" onclick="newInsight()">＋ 新对话</button>
    <button class="btn btn-o insight-history-toggle" type="button" aria-expanded="false" aria-controls="insightList" onclick="toggleInsightHistory(this.getAttribute('aria-expanded')!=='true')">历史对话</button>
    <h4>历史对话</h4><nav id="insightList" aria-label="历史对话"></nav>
    <button class="btn btn-o" onclick="openInsight(false)">返回数据看板</button></aside>
    <div class="panel db-ai">
      <div id="dbAiPaneQa"><div id="boardAi"></div></div>
      <div id="dbAiPaneRpt" style="display:none">
        <div class="panel-b">
          <div class="db-rpt-nl" style="margin-bottom:14px">
            <div class="nl-label">自然语言描述</div>
            <div class="flex" style="gap:8px">
              <input class="inp" id="rptNl" placeholder="按门店看核销订单，给我柱状图" style="flex:1" onkeydown="if(event.key==='Enter')rptNlApply()">
              <button class="btn btn-p" onclick="rptNlApply()">解析生成</button>
            </div>
          </div>
          <div class="flex" style="gap:14px;flex-wrap:wrap;align-items:flex-end">
            <div class="db-rpt-f">
              <label>分析维度</label>
              <select class="inp" id="rptDim" onchange="if(RPT_DATA)rptGen(true)">
                <option value="act">按项目</option>
                <option value="rg">按大区</option>
                <option value="sy">按系统</option>
                <option value="city">按城市</option>
                <option value="store">按门店</option>
                <option value="guide">按导购</option><option value="day">按日期</option>
              </select>
            </div>
            <div class="db-rpt-f">
              <label>指标</label>
              <select class="inp" id="rptMetric" onchange="if(RPT_DATA)rptGen(true)">
                <option value="gmv">GMV</option>
                <option value="fee">已用费用</option>
                <option value="ord">核销订单</option>
                <option value="newM">会员拉新</option>
              </select>
            </div>
            <div class="db-rpt-f">
              <label>图形</label>
              <select class="inp" id="rptChart" onchange="if(RPT_DATA)rptGen(true)">
                <option value="bar">柱状图</option>
                <option value="pie">饼状图</option>
                <option value="line">折线图</option>
              </select>
            </div>
            <button class="btn btn-p" onclick="rptGen()">生成报表</button>
            <button class="btn btn-o" onclick="rptExportXls()">下载 Excel（含图表与口径）</button>
            <button class="btn btn-o" onclick="reportDing(RPT_DATA)">推送钉钉</button><button class="btn btn-o" onclick="rptExportPng()">下载图片</button>
          </div>
          <div class="db-rpt-scope" id="rptScopeLine"></div>
          <div id="rptPreview" class="db-rpt-pv"><div class="db-rpt-empty">选好维度与指标后点「生成报表」，图表与明细表会出现在这里</div></div>
        </div>
      </div>
    </div>

    </section>
</div>`;
}

/* ---------- 注册模块 ---------- */
MT.definePage({
  id: "v-board",
  title: "数据看板",
  crumb: "数据分析 / 数据看板",
  group: "数据分析",
  template: tplPageboard
});

function channelSummary(data){
  const total=data.reduce((n,r)=>n+r.gmv,0),colors=['#096c52','#18b37c','#9aca46','#2e97aa'];
  let start=0;
  const shares=data.map((r,i)=>{
    const pct=total?r.gmv*100/total:0,from=start;
    start+=pct;
    return {...r,pct,from,to:start,color:colors[i%colors.length]};
  });
  const arc=shares.map(r=>r.color+' '+r.from+'% '+r.to+'%').join(',');
  return `<div class="mix-head"><div class="mix-wheel" style="background:conic-gradient(${total?arc:'#e7efec 0% 100%'})"><div>GMV（元）<strong>${mnDecimal(total)}</strong></div></div>
  <div>${pnEsc(shares[0].name)}占比<strong>${shares[0].pct.toFixed(2)}%</strong>${shares[0].ord.toLocaleString()} 笔核销</div></div>
  <div class="mix-row"><span>渠道</span><span>GMV（元）</span><span>占比</span><span>ROI（倍）</span></div>
  ${shares.map(r=>`<div class="mix-row"><span><i style="background:${r.color}"></i>${pnEsc(r.name)}</span><b>${mnDecimal(r.gmv)}</b><span>${r.pct.toFixed(2)}%</span><span>${r.fee?r.roi.toFixed(2):'—'}</span></div>`).join('')}`;
}

// 终端演示明细按筛选后的项目拆分，各指标分配前后总量守恒。
var mnRankType=0,mnSystem='',mnSort='gmv',mnRankPage=1;
const MN_RANK_PAGE_SIZE=10;
function mnTerminal(rows,type,shift=0){
  const grouped=new Map();
  if(type===1){
    const items=MN_BOARD_PRODUCTS.map(name=>({name,qty:0,gmv:0}));
    rows.forEach(r=>{
      const seed=Number(r.sy.slice(2))+Number(r.un.slice(2));
      const excluded=mnSys(r.sy).exclude;
      const weights=items.map(({name},i)=>excluded.includes(name)?0:MN_BOARD_PRODUCTS.length+16-i+(seed*(i+3))%7);
      const quantities=dbSplit(r.qty,weights);
      const amounts=dbSplit(r.gmv,weights.map((w,i)=>w*[1,.95,.9,1.3,.82,.98,1.28,.85,.72,.57,.69,.42,1.1,1.05,.79][i%15]));
      items.forEach((item,i)=>{item.qty+=quantities[i];item.gmv+=amounts[i]});
    });
    return items.filter(x=>x.qty||x.gmv).sort((a,b)=>b[mnSort]-a[mnSort]);
  }
  const stores=['中心广场店','万象城店','人民路店','大学路店','新城店','滨江店'];
  const names=['刘敏','王芳','陈强','李静','马丽','张伟','孙楠','郑欣','吴倩','徐杰','周芸','杨洋'];
  rows.forEach(r=>{
    const sy=mnSys(r.sy).name,city=orgUnit(r.un).city,seed=Number(r.sy.slice(2))+Number(r.un.slice(2));
    const isDazhang=r.sy==='SY01';
    const places=r.boardStores||(isDazhang?DAZHANG_STORES:stores.map(name=>city+name));
    const w=places.map((_,i)=>{
      if(isDazhang){
        // 每六家一组做基期名次交换，尾组保持顺序，避免重复套用六档权重导致大量并列。
        const base=i-i%6;
        const pos=base+6>places.length?i:base+[[0,1,2,3,4,5],[2,1,0,3,5,4],[1,0,3,2,4,5]][shift][i%6];
        return 2*places.length-pos;
      }
      const slot=(i+seed)%6;
      // 上期部分门店互换位置，保留稳定名次。按项目总量拆分，不改变汇总。
      return [[22,20,18,16,13,11],[18,20,22,13,16,11],[20,18,16,22,11,13]][shift][slot];
    });
    const cols={};
    for(const k of ['pv','uv','ord','gmv','added','qty']){
      const v=r[k]||0;
      cols[k]=dbSplit(v,w);
    }
    places.forEach((store,i)=>{
      const branch=isDazhang?store:sy+' · '+store;
      const name=type===2?names[((isDazhang?2:seed)+i)%names.length]+' · '+branch:branch;
      const item=grouped.get(name)||{name};
      for(const k in cols)item[k]=(item[k]||0)+cols[k][i];
      grouped.set(name,item);
    });
  });
  return [...grouped.values()].sort((a,b)=>b[mnSort]-a[mnSort]);
}
function mnPager(label,page,total,turn){
  const pages=Math.max(1,Math.ceil(total/MN_RANK_PAGE_SIZE));
  const start=Math.max(2,Math.min(page-1,pages-3));
  const numbers=pages<=7?Array.from({length:pages},(_,i)=>i+1):
    [1,...(start>2?[null]:[]),start,start+1,start+2,...(start+3<pages?[null]:[]),pages];
  return `<nav class="pager mnRankPager" aria-label="${label}">
    <div class="pg-info" aria-live="polite">共 ${total} 条，每页 ${MN_RANK_PAGE_SIZE} 条</div>
    <div class="pg-btns">
      <button type="button" class="btn btn-g btn-xs" onclick="${turn}(-1)" ${page===1?'disabled':''}>上一页</button>
      ${numbers.map(n=>n===null?'<small aria-hidden="true">…</small>':`<button type="button" class="btn btn-xs ${n===page?'btn-p':'btn-g'}" aria-current="${n===page?'page':'false'}" onclick="${turn}(${n-page})">${n}</button>`).join('')}
      <button type="button" class="btn btn-g btn-xs" onclick="${turn}(1)" ${page===pages?'disabled':''}>下一页</button>
    </div></nav>`;
}
function mnRankTurn(step){
  mnRankPage+=step;
  mnRankRender();
  mnFocusPager('#mnRanks');
}
function mnFocusPager(container){
  document.querySelector(container+' .mnRankPager [aria-current="page"]')?.focus?.({preventScroll:true});
}
function mnGuideLabel(name,delta){
  const [person,...store]=name.split(' · ');
  const tone=delta>0?'gain':delta<0?'loss':'flat';
  const text=delta==null?'暂无对比':delta===0?'持平':(delta>0?'↑ 上升':'↓ 下降')+Math.abs(delta)+'名';
  return `<td><span class="mnGuideName">${pnEsc(person)}<span class="mnMove ${tone}" title="GMV 排名与上一等长周期相比">${text}</span></span></td><td class="mnGuideStore">${pnEsc(store.join(' · '))}</td>`;
}
function mnRankRender(){
  const box=document.getElementById('mnRanks');if(!box)return;
  const raw=mnRows(DB_ORG).filter(r=>!mnSystem||r.sy===mnSystem),rows=orgPeriod(raw,DB_DATE);
  const list=mnTerminal(rows,mnRankType),guide=mnRankType===2;
  const orderByGmv=entries=>entries.slice().sort((a,b)=>b.gmv-a.gmv||a.name.localeCompare(b.name,'zh-CN'));
  const nowRank=new Map(orderByGmv(list).map((x,i)=>[x.name,i]));
  const [yearRows,lastRows]=guide?mnComparisonRows(raw):[null,null];
  // 各基期采用不同的门店模拟权重，汇总仍取同一周期指标。
  const previous=new Map(orderByGmv(lastRows?mnTerminal(lastRows,2,1):[]).map((x,i)=>[x.name,{gmv:x.gmv,i}]));
  const yearly=new Map((yearRows?mnTerminal(yearRows,2,2):[]).map(x=>[x.name,x.gmv]));
  const pages=Math.max(1,Math.ceil(list.length/MN_RANK_PAGE_SIZE));
  mnRankPage=Math.max(1,Math.min(mnRankPage,pages));
  const offset=(mnRankPage-1)*MN_RANK_PAGE_SIZE;
  const keys=mnRankType?['qty','gmv']:['pv','uv','added','ord','gmv'];
  const labels={qty:'核销件数（件）',gmv:'GMV（元）',pv:'PV（次）',uv:'UV（人）',added:'新增可运营用户数（人）',ord:'核销订单（笔）'};
  const growth=(v,base)=>base?((v>=base?'+':'')+((v/base-1)*100).toFixed(2)+'%'):'暂无';
  box.innerHTML=`<div class="mnHead"><div class="mnSwitch">${['门店排名','产品明细排名','导购排名'].map((t,i)=>mnView==='field'&&i===1?'':`<button aria-pressed="${i===mnRankType}" onclick="mnRankType=${i};mnSort='gmv';mnRankPage=1;mnRankRender()">${t}</button>`).join('')}</div>
  <span>${mnSystem?pnEsc(mnSys(mnSystem).name)+' <button class="mnLink" onclick="mnPick()">取消联动 ×</button>':'当前范围'} · 共 ${list.length} 项</span></div>
  <div class="tw mnTable"><table class="bt"><thead><tr><th>${guide?'GMV 排名':'排名'}</th><th>${['门店','产品','导购'][mnRankType]}</th>${guide?'<th class="mnGuideStore">门店</th>':''}${keys.map(k=>`<th><button class="mnLink" onclick="mnSort='${k}';mnRankPage=1;mnRankRender()">${labels[k]}${mnSort===k?' ↓':''}</button></th>`).join('')}${guide?'<th>GMV 同比</th><th>GMV 环比</th>':''}</tr></thead>
  <tbody>${list.slice(offset,offset+MN_RANK_PAGE_SIZE).map((x,i)=>{const before=previous.get(x.name),delta=before?before.i-nowRank.get(x.name):null;const position=guide?nowRank.get(x.name)+1:offset+i+1;return `<tr><td><b class="${position<=3?'mnTopRank':''}">${position}</b></td>${guide?mnGuideLabel(x.name,delta):'<td>'+pnEsc(x.name)+'</td>'}${keys.map(k=>'<td class="mnNumeric">'+(k==='gmv'?mnDecimal(x[k]):dbFmt(x[k]))+'</td>').join('')}${guide?`<td>${growth(x.gmv,yearly.get(x.name))}</td><td>${growth(x.gmv,before?.gmv)}</td>`:''}</tr>`}).join('')||`<tr><td colspan="${2+keys.length+(guide?3:0)}">该范围暂无终端数据</td></tr>`}</tbody></table></div>
  ${mnPager('终端表现分页',mnRankPage,list.length,'mnRankTurn')}`;
}
function mnPick(id=''){
  mnSystem=mnSystem===id?'':id;mnRankPage=1;
  document.querySelectorAll('#dist-sy .plot-row').forEach(x=>x.setAttribute('aria-pressed',x.dataset.sy===mnSystem));
  mnRankRender();
}
function mnLinkRanks(rows){
  mnSystem='';mnRankPage=1;
  document.querySelectorAll('#dist-sy .plot-row').forEach(x=>{
    const row=rows.find(r=>mnSys(r.sy).name===x.querySelector('span').textContent);
    if(!row)return;
    x.dataset.sy=row.sy;x.tabIndex=0;x.setAttribute('role','button');x.setAttribute('aria-pressed','false');
    x.onclick=()=>mnPick(row.sy);
    x.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();x.click()}};
  });
  mnRankRender();
}

function mnProjectBudgets(){
  // 当前范围的全期预算固定，费用进度按起点到筛选截止日的累计费用计算。
  const base=mnRows(DB_ORG),from=ORG_DAYS[0],to=DB_DATE.to;
  const through=new Map(orgGroups(orgPeriod(base,{from,to}),'act','fee').map(r=>[r.name,r.fee]));
  const expected=(ORG_DAYS.indexOf(to)+1)/ORG_DAYS.length;
  return new Map(orgGroups(base,'act','fee').map(r=>{
    const target=r.feeT;if(!target)return [r.name,null];
    const fee=through.get(r.name)||0,pct=100*fee/target,planned=100*expected*mnTargetPace(r.name);
    const [state,tone]=pct>planned+5?['过快','fast']:pct<planned-5?['过慢','slow']:['正常','normal'];
    return [r.name,{fee,target,pct,planned,state,tone}];
  }));
}
function mnCostCell(b){
  if(!b)return '<span class="mut">暂无预算</span>';
  const pct=b.pct.toFixed(2)+'%',planned=b.planned.toFixed(2)+'%',width=Math.max(0,Math.min(100,b.pct));
  const help=`截至 ${DB_DATE.to}：累计 ${mnAmount(b.fee)} / 预算 ${mnAmount(b.target)}，计划进度 ${planned}`;
  return `<div class="mnCost" data-tone="${b.tone}" title="${help}"><div class="mnCostTop"><b>${pct}</b><span class="mnCostState">${b.state}</span></div>
    <div class="mnCostBar" role="progressbar" aria-label="累计费用使用率" aria-valuetext="${pct}，${b.state}，计划 ${planned}" aria-valuenow="${width}"><i style="width:${width}%"></i></div>
    <small>${mnAmount(b.fee)} / ${mnAmount(b.target)}</small></div>`;
}
// 样例排期按项目设置截止日计划使用比例
function mnTargetPace(name){return {'大张系统周年庆':.4,'纯甄新品派样':.35,'特仑苏新品派样':.22}[name]||.25}

// 视角只在数据看板内生效，不修改其他模块的组织主数据
var mnViews={hq:'总部',region:'大区',direct:'直营',field:'督导与导购'};
var mnView=new URLSearchParams(location.search).get('view')||'hq';
function mnSyncDirectUrl(){
  if(mnView!=='direct')return;
  const url=new URL(location.href);
  for(const [key,value] of Object.entries({...DB_ORG,...DB_DATE})){
    value?url.searchParams.set(key,value):url.searchParams.delete(key);
  }
  history.replaceState(null,'',url);
}
function mnRows(filter){
  if(mnView==='field')filter={...filter,sy:'SY01'};
  const bound=accountScope(),direct=mnView==='direct';
  const source=direct?MN_DIRECT_ROWS:MN_REGION_RETAIL_ROWS;
  const extra=source.filter(r=>{
    const rg=orgUnit(r.un).rg,bu=orgRegion(rg).bu;
    return (!bound.un||r.un===bound.un)&&(!bound.rg||rg===bound.rg)&&(!bound.sy||r.sy===bound.sy)&&
      Object.entries({un:r.un,rg,bu,sy:r.sy,act:r.act}).every(([k,v])=>!filter[k]||filter[k]===v);
  });
  return direct?extra:orgRowsOf(filter).map(mnMakeBoardRow).concat(extra);
}
function mnSys(id){
  const retailer=MN_RETAILERS[id];
  return retailer?{id,...retailer}:undefined;
}
function mnRetailPriority(ids){
  const primary=Object.keys(MN_DIRECT_RETAILERS),all=new Set(ids);
  return [...primary.filter(id=>all.has(id)),...ids.filter(id=>!primary.includes(id))];
}
function mnGroupRows(rows,dim,metric){
  if(dim!=='sy'&&dim!=='channel')return orgGroups(rows,dim,metric);
  const totals=new Map();
  for(const r of rows){
    const s=mnSys(r.sy),name=dim==='sy'?s.name:s.type;
    if(!totals.has(name))totals.set(name,[]);totals.get(name).push(r);
  }
  return [...totals].map(([name,items])=>{const r=orgRoll(items);return {...r,name,v:r[metric]}}).sort((a,b)=>b.v-a.v);
}
function mnViewInit(){
  if(!Object.hasOwn(mnViews,mnView))mnView='hq';
  const root=document.querySelector('#v-board .db-normal');
  root.dataset.view=mnView;
  if(mnView==='field')DB_ORG.sy='SY01';
  root.querySelector('.st .sub').textContent=mnView==='field'?'大张 · 门店与导购表现':mnView==='direct'?'直营 RBU':'流量、用户与核销表现';
  const regions=ORG_REGION.filter(g=>orgRowsOf({rg:g.id}).length);
  if(mnView==='region'&&!regions.some(g=>g.id===DB_ORG.rg))DB_ORG.rg=regions[0]?.id||'';
  document.getElementById('mnViews').innerHTML=Object.entries(mnViews).map(([id,label])=>`<button aria-pressed="${id===mnView}" onclick="mnSwitchView('${id}')">${label}</button>`).join('');
  document.getElementById('mnArea').innerHTML=mnView==='region'?`<select class="inp" aria-label="选择大区" onchange="dbOrgChange('rg',this.value)">${regions.map(g=>`<option value="${g.id}" ${g.id===DB_ORG.rg?'selected':''}>${g.name}</option>`).join('')}</select>`:'';
  if(mnView==='direct'){
    const url=new URL(location.href);
    if(url.searchParams.has('uba')){
      url.searchParams.delete('uba');
      history.replaceState(null,'',url);
    }
  }
  document.querySelector('#dist-rg').previousElementSibling.textContent=mnView==='region'?'RBU':'大区';
}
function mnSwitchView(view){
  mnView=view;mnRankType=0;mnSort='gmv';
  const url=new URL(location.href);
  url.searchParams.set('view',view);
  for(const k of [...Object.keys(DB_ORG),'from','to'])url.searchParams.delete(k);
  history.replaceState(null,'',url);
  dbOrgChange('reset','');
}
function mnRbuDistribution(rows){
  const totals=new Map();
  if(DB_ORG.rg==='RG01'&&rows.length){
    // 按当前筛选的河南原型总量分配七个顶层 RBU 样例。独立部门与下级专项 RBU 不计为顶层行。
    const roots=MN_HENAN_ORG.filter(n=>n.kind==='rbu');
    const weights=roots.map(n=>n.weight);
    for(const r of rows){
      const shares=dbSplit(r.gmv,weights);
      roots.forEach((n,i)=>totals.set(n.name,(totals.get(n.name)||0)+shares[i]));
    }
  }else{
    for(const r of rows){
      const name=MN_BOARD_AREAS[r.un]?.[0];
      if(name)totals.set(name,(totals.get(name)||0)+r.gmv);
    }
  }
  return [...totals].map(([name,v])=>({name,v})).sort((a,b)=>b.v-a.v);
}

/* 总部与大区零售商核销明细，沿用看板数据范围和终端拆分口径。 */
MT.definePage({
  id:'v-retail-detail',parent:'v-board',nav:false,group:'数据分析',
  title:'零售商核销明细',crumb:'数据分析 / 数据看板 / 零售商核销明细',
  template:()=>`<div class="view" id="v-retail-detail">
    <section class="panel">
      <div class="panel-h"><h3>零售商核销明细 <span id="retailCount" class="tg tg-n"></span></h3>
        <button class="btn btn-o btn-xs" onclick="mnRetailBack()">返回数据看板</button></div>
      <form class="panel-b flex" onsubmit="event.preventDefault();mnRetailQuery()">
        <label for="retailSearch" class="mut">零售商</label>
        <input class="inp" id="retailSearch" type="search" placeholder="请输入零售商名称" oninput="mnRetailQuery()">
        <button class="btn btn-p btn-xs">查询</button>
        <button class="btn btn-g btn-xs" type="button" onclick="mnRetailInit()">重置</button>
        <span class="mut" id="retailScope"></span>
      </form>
    </section>
    <section class="panel" id="retailResults" aria-live="polite">
    </section></div>`
});
var mnRetailPage=1,mnRetailScroll=null;
function mnRetailAvailable(){return mnView==='hq'||mnView==='region'}
function mnRetailOpen(){
  if(!mnRetailAvailable())return;
  mnRetailScroll=window.scrollY;
  const url=new URL(location.href);
  for(const [k,v] of Object.entries({...DB_ORG,...DB_DATE,view:mnView}))
    v?url.searchParams.set(k,v):url.searchParams.delete(k);
  url.hash='v-board';
  if(url.protocol!=='file:')history.replaceState(history.state,'',url);
  location.hash='v-retail-detail';
}
function mnRetailBack(){
  if(mnRetailScroll!==null)history.back();
  else go('v-board');
}
var mnRetailSortKey='gmv',mnRetailDirection=-1;
function mnRetailInit(){
  mnRetailSortKey='gmv';mnRetailDirection=-1;
  mnRetailPage=1;
  document.getElementById('retailSearch').value='';
  document.getElementById('retailScope').textContent=['核销时间 '+DB_DATE.from+' 至 '+DB_DATE.to,
    mnView==='region'?orgRegion(DB_ORG.rg)?.name:null,
    mnSys(DB_ORG.sy)?.name||'全部零售商',DB_ORG.act||'全部项目'].filter(Boolean).join('　·　');
  mnRetailRender();
}
function mnRetailQuery(){mnRetailPage=1;mnRetailRender()}
function mnRetailTurn(delta){mnRetailPage+=delta;mnRetailRender();mnFocusPager('#retailResults')}
function mnRetailSort(key){
  mnRetailDirection=mnRetailSortKey===key?-mnRetailDirection:key==='name'?1:-1;
  mnRetailSortKey=key;
  mnRetailQuery();
}
function mnRetailShare(value,total,maximum){
  // 数字展示实际贡献，底色以同一筛选范围内最高贡献为满格。
  const width=maximum>0?100*value/maximum:0;
  return `<div class="retail-share"><i aria-hidden="true" style="width:${width}%"></i><span>${total>0?(100*value/total).toFixed(1)+'%':'—'}</span></div>`;
}
function mnRetailRender(){
  const term=document.getElementById('retailSearch').value.trim().toLowerCase();
  const rows=dbRows(),total=orgRoll(rows);
  const groups=mnGroupRows(rows,'sy','gmv'),maximum=groups[0]?.gmv||0;
  const list=groups.filter(r=>r.name.toLowerCase().includes(term)).map(r=>{
    const items=rows.filter(x=>mnSys(x.sy).name===r.name);
    return {...r,share:r.gmv,qty:items.reduce((n,x)=>n+(x.qty||0),0),
      sku:mnTerminal(items,1).filter(t=>t.qty>0).length};
  });
  const key=mnRetailSortKey;
  list.sort((a,b)=>mnRetailDirection*(key==='name'?a.name.localeCompare(b.name,'zh-CN'):a[key]-b[key]));
  const size=MN_RANK_PAGE_SIZE,pages=Math.max(1,Math.ceil(list.length/size));
  mnRetailPage=Math.max(1,Math.min(pages,mnRetailPage));
  const start=(mnRetailPage-1)*size;
  const headers=[['name','核销零售商'],['ord','核销张数'],['gmv','GMV（元）'],['fee','优惠（元）'],['aov','客单价（元）'],['qty','件数'],['sku','SKU数'],['share','GMV占比']];
  const head=headers.map(([id,label])=>{
    const active=key===id,ascending=mnRetailDirection===1;
    return `<th scope="col" aria-sort="${active?(ascending?'ascending':'descending'):'none'}"><button onclick="mnRetailSort('${id}')">${label}<span aria-hidden="true">${active?(ascending?'▲':'▼'):'⇅'}</span></button></th>`;
  }).join('');
  document.getElementById('retailCount').textContent=list.length+' 家零售商';
  document.getElementById('retailResults').innerHTML=`
    <div class="retail-scroll" tabindex="0" role="region" aria-label="零售商核销列表"><table class="bt mini"><thead><tr>${head}</tr></thead>
    <tbody>${list.slice(start,start+size).map(r=>{
      const cells=[pnEsc(r.name),dbFmt(r.ord),mnDecimal(r.gmv),mnDecimal(r.fee),r.ord?mnDecimal(r.aov):'—',
        dbFmt(r.qty),dbFmt(r.sku),mnRetailShare(r.gmv,total.gmv,maximum)];
      return '<tr>'+cells.map(x=>'<td>'+x+'</td>').join('')+'</tr>';
    }).join('')||`<tr><td colspan="${headers.length}" class="empty-row">暂无匹配的零售商核销记录</td></tr>`}</tbody></table></div>
    ${mnPager('零售商核销明细分页',mnRetailPage,list.length,'mnRetailTurn')}`;
}
