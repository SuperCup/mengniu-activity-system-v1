/* =============================================================================
 * pages/dashboard.js — 数据看板
 * 标黄项 17：指标口径沿用呼市 / 河南已对齐版本，模块与拆分维度直接平移。
 * ========================================================================== */

/* ---------- 逻辑 ---------- */
function renderDbKpis(){
  var box=document.getElementById('dbKpis'); if(!box) return;
  /* 核心 KPI 与 AI 问答 / 自定义报表 / 数据大屏同源：组织演示数据，
     随当前筛选范围重算。一期业务范围限订单相关指标。
     同比 / 环比为演示基期固定值，不参与筛选重算。 */
  var scope = (typeof DB_ORG !== 'undefined') ? DB_ORG : {};
  var r = orgRoll(orgRowsOf(scope));
  var ord=r.ord, disc=r.fee, gmv=r.gmv, roi=r.roi, avg=r.aov;

  var cards=[
    {l:'核销订单数', q:'核销回调去重后的订单笔数', v:Math.round(ord).toLocaleString('en-US'), d:[['同比','+33.82%','up'],['环比','+17.62%','up']]},
    {l:'销售额', q:'订单实付金额合计', v:dbMoney(gmv), d:[['同比','+41.26%','up'],['环比','+12.05%','up']]},
    {l:'优惠金额', q:'券成本合计', v:dbMoney(disc), d:[['同比','+18.40%','up'],['环比','+6.32%','up']]},
    {l:'笔单价', q:'销售额 / 订单数', v:dbMoney(avg||0), d:[['同比','+12.40%','up'],['环比','+3.18%','up']]},
    {l:'ROI', q:'销售额 / 优惠金额', v:(roi||0).toFixed(1), d:[['同比','+19.35%','up'],['环比','+5.42%','up']]}
  ];

  var h='';
  cards.forEach(function(c){
    h+='<div class="kpi">'
      +'<div class="kl">'+c.l+'<i class="q">?</i></div>'
      +'<div class="kv2">'+c.v+'</div>'
      +'<div class="kd">';
    c.d.forEach(function(x){ h+='<span class="'+x[2]+'">'+x[0]+' '+x[1]+'</span>'; });
    h+='</div></div>';
  });
  box.innerHTML=h;

  var cap=document.getElementById('dbKpiScope');
  if(cap){
    var who=[];
    if(scope.act) who.push('活动「'+scope.act+'」');
    if(scope.rg){ var g=orgRegion(scope.rg); if(g) who.push('大区「'+g.name+'」'); }
    if(scope.sy){ var y=orgSys(scope.sy); if(y) who.push('系统「'+y.name+'」'); }
    cap.innerHTML='核心 KPI 与 AI 问答 / 报表同源 · 当前范围 '+(who.length?who.join(' · '):'全平台')
      +' · '+r.n+' 条组合<span class="mut">（同比/环比为演示基期固定值）</span>';
  }
}

/* ---------- ② 趋势折线 ---------- */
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

function renderDbTrend(){
  var box=document.getElementById('dbTrend'); if(!box) return;

  /* 28 天序列（12-20 ~ 01-16）。趋势基线取自当前筛选范围的销售体量，
     28 天单调上行（客户要求「一路看涨、积极一点」），日间允许 1~2% 波动。
     这样切换组织/活动筛选后，趋势的纵轴量级会随之变化，保证「筛选对趋势生效」。 */
  var scope = (typeof DB_ORG !== 'undefined') ? DB_ORG : {};
  var roll = orgRoll(orgRowsOf(scope));
  var base = roll.gmv || 128000;      /* 全平台默认约 12.8 万（与演示口径一致） */

  var N=28, sales=[], disc=[], ord=[];
  var shape=[0.40,0.43,0.46,0.50,0.53,0.57,0.60,0.63,0.66,0.70,0.73,0.75,
             0.77,0.80,0.83,0.85,0.87,0.90,0.92,0.94,0.95,0.96,0.97,0.98,
             0.99,1.00,1.01,1.04];
  var discScale = roll.fee > 0 ? roll.fee / (roll.gmv || 1) : 0.1;   /* 优惠金额按费用/销售比例缩放 */
  var ordScale = roll.ord > 0 ? roll.ord / (roll.gmv || 1) : 0.025;  /* 订单数按订单/销售比例缩放 */
  for(var i=0;i<N;i++){
    var s=shape[i];
    sales.push(Math.round(base*s*100)/100);
    disc.push(Math.round(base*discScale*s*100)/100);
    ord.push(Math.round(base*ordScale*s*100)/100);
  }

  var W=1000, H=250, PL=44, PR=10, PT=14, PB=26;
  var iw=W-PL-PR, ih=H-PT-PB;
  var maxV=Math.max.apply(null,sales.concat(disc)) || 1;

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

  var s1=path(sales,1.0);
  var s2=path(disc,1.0);
  var s3=path(ord,3.2);

  /* 面积 */
  var area=s1.d+' L'+s1.pts[s1.pts.length-1][0].toFixed(1)+','+(PT+ih)+' L'+s1.pts[0][0].toFixed(1)+','+(PT+ih)+' Z';

  /* Y 轴刻度 */
  var ticks=[], TN=5;
  for(var t=0;t<=TN;t++){
    var yv=maxV*(1-t/TN);
    var yy=PT+ih*(t/TN);
    ticks.push('<line x1="'+PL+'" y1="'+yy.toFixed(1)+'" x2="'+(W-PR)+'" y2="'+yy.toFixed(1)+'" stroke="#E1E8E5" stroke-width="1"/>'
      +'<text x="'+(PL-6)+'" y="'+(yy+3).toFixed(1)+'" font-size="10" fill="#9CC4B9" text-anchor="end">'+dbFmt(Math.round(yv))+'</text>');
  }

  /* X 轴标签（每 5 天一个） */
  var xlab='', dates=[];
  var d0=new Date(2026,11,20);
  for(var q=0;q<N;q++){
    var dd=new Date(d0.getTime()+q*86400000);
    dates.push((dd.getMonth()+1)+'-'+('0'+dd.getDate()).slice(-2));
  }
  for(var r=0;r<N;r+=5){
    var xx=PL+iw*(r/(N-1));
    xlab+='<text x="'+xx.toFixed(1)+'" y="'+(H-8)+'" font-size="10" fill="#9CC4B9" text-anchor="middle">'+dates[r]+'</text>';
  }

  /* 主指标突出：主指标线加粗全透，其余降透明度 */
  var op = { gmv: DB_TREND_METRIC === 'gmv' ? 1 : 0.35,
             fee: DB_TREND_METRIC === 'fee' ? 1 : 0.35,
             ord: DB_TREND_METRIC === 'ord' ? 1 : 0.35 };
  var sw = { gmv: DB_TREND_METRIC === 'gmv' ? 2.6 : 1.6,
             fee: DB_TREND_METRIC === 'fee' ? 2.6 : 1.6,
             ord: DB_TREND_METRIC === 'ord' ? 2.6 : 1.4 };

  var svg='<svg class="svgline" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMid meet" role="img" aria-label="销售额趋势">'
    +'<defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1">'
    +'<stop offset="0%" stop-color="#096C52" stop-opacity="0.22"/>'
    +'<stop offset="100%" stop-color="#096C52" stop-opacity="0"/>'
    +'</linearGradient></defs>'
    +ticks.join('')
    +'<path d="'+area+'" fill="url(#gArea)" opacity="'+op.gmv+'"/>'
    +'<path d="'+s2.d+'" fill="none" stroke="#609C0C" stroke-width="'+sw.fee+'" stroke-linejoin="round" opacity="'+op.fee+'"/>'
    +'<path d="'+s3.d+'" fill="none" stroke="#9CC4B9" stroke-width="'+sw.ord+'" stroke-dasharray="4 3" opacity="'+op.ord+'"/>'
    +'<path d="'+s1.d+'" fill="none" stroke="#096C52" stroke-width="'+sw.gmv+'" stroke-linejoin="round" opacity="'+op.gmv+'"/>'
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

/* ---------- ③ 发券渠道环形 + 明细 ---------- */

function renderDbChannel(){
  var box=document.getElementById('dbDonut');
  var body=document.getElementById('dbChanBody');

  var total=PLANS.filter(function(p){ return !!p.bat; })
                 .reduce(function(a,p){ return a+(p.bqty||0); },0);
  var gmv=0;
  PLANS.forEach(function(p){ gmv += (p.usedAmt||0); });
  gmv=Math.round(gmv*10.7);

  /* 环形图 */
  if(box){
    var R=62, r=40, C=75;
    var colors=['#096C52','#609C0C','#3A8975','#9F8E5D'];
    var acc=0;
    var segs='';
    DB_CHAN.forEach(function(c,i){
      var a0=acc*Math.PI*2-Math.PI/2;
      acc+=c.share;
      var a1=acc*Math.PI*2-Math.PI/2;
      var large=(a1-a0)>Math.PI?1:0;
      var x0=C+R*Math.cos(a0), y0=C+R*Math.sin(a0);
      var x1=C+R*Math.cos(a1), y1=C+R*Math.sin(a1);
      var x2=C+r*Math.cos(a1), y2=C+r*Math.sin(a1);
      var x3=C+r*Math.cos(a0), y3=C+r*Math.sin(a0);
      segs+='<path d="M'+x0.toFixed(2)+','+y0.toFixed(2)
        +' A'+R+','+R+' 0 '+large+' 1 '+x1.toFixed(2)+','+y1.toFixed(2)
        +' L'+x2.toFixed(2)+','+y2.toFixed(2)
        +' A'+r+','+r+' 0 '+large+' 0 '+x3.toFixed(2)+','+y3.toFixed(2)+' Z" fill="'+colors[i]+'"/>';
    });
    var legend='';
    DB_CHAN.forEach(function(c,i){
      legend+='<div style="display:flex;align-items:center;gap:6px;font-size:11.6px;color:var(--ink2)">'
        +'<i style="width:9px;height:9px;border-radius:2px;background:'+colors[i]+';display:inline-block"></i>'
        +'<span>'+c.n.replace('微信（','').replace('）','')+'</span></div>';
    });
    box.innerHTML='<svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="发券渠道构成">'+segs+'</svg>'
      +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;margin-top:6px">'+legend+'</div>';
  }

  /* 明细表 */
  if(body){
    var h='';
    DB_CHAN.forEach(function(c){
      var issued=Math.round(total*c.share);
      var used=Math.round(issued*c.rate);
      var amt=Math.round(gmv*c.share);
      h+='<tr>'
        +'<td>'+c.n+'</td>'
        +'<td class="num" style="text-align:right">'+issued.toLocaleString('en-US')+'</td>'
        +'<td class="num" style="text-align:right">'+used.toLocaleString('en-US')+'</td>'
        +'<td class="num" style="text-align:right">'+amt.toLocaleString('en-US')+'</td>'
        +'<td class="num" style="text-align:right">'+(c.rate*100).toFixed(2)+'%</td>'
        +'<td class="num" style="text-align:right">'+(c.share*100).toFixed(2)+'%</td>'
        +'</tr>';
    });
    body.innerHTML=h;
  }
}

/* ---------- ④ 零售商 TOP10 ---------- */

function renderDbRet(){
  var box=document.getElementById('dbRetList');
  var ticks=document.getElementById('dbRetTicks');
  if(!box) return;

  var max=DB_RET.reduce(function(a,b){ return Math.max(a,b.v); },0)||1;
  var h='';
  DB_RET.forEach(function(r){
    var w=(r.v/max*100).toFixed(1);
    /* 最大值条只画到 88%，给数值标签留出空间 */
    var wv=(r.v/max*88).toFixed(1);
    h+='<div class="hbar-row">'
      +'<div class="nm" title="'+r.n+'">'+r.n+'</div>'
      +'<div class="track"><div class="fill" style="width:'+wv+'%"></div>'
      +'<span class="val" style="position:absolute;left:calc('+wv+'% + 8px);top:0;line-height:19px">'
      +r.v.toLocaleString('en-US')+'</span></div>'
      +'</div>';
  });
  box.innerHTML=h;

  if(ticks){
    var tk='';
    for(var i=0;i<=5;i++){
      tk+='<span>'+dbFmt(Math.round(max*i/5))+'</span>';
    }
    ticks.innerHTML=tk;
  }
}

/* ---------- ⑤ 商品 TOP10 ---------- */

function renderDbSku(){
  var body=document.getElementById('dbSkuBody'); if(!body) return;
  var total=DB_SKU.reduce(function(a,b){ return a+b.v; },0)||1;
  var h='';
  DB_SKU.forEach(function(s,i){
    var pct=(s.v/total*100);
    h+='<tr>'
      +'<td class="dim">'+(i+1)+'</td>'
      +'<td>'+s.n+'</td>'
      +'<td class="num" style="text-align:right">'+s.v.toLocaleString('en-US')+'</td>'
      +'<td class="num" style="text-align:right">'+pct.toFixed(2)+'%<span class="sqbar"><i style="width:'+pct.toFixed(0)+'%"></i></span></td>'
      +'<td class="num" style="text-align:right">'+s.qty.toLocaleString('en-US')+'</td>'
      +'<td class="num" style="text-align:right">'+s.disc.toLocaleString('en-US')+'</td>'
      +'</tr>';
  });
  body.innerHTML=h;
}

/* ---------- ⑥ 时段热力 + 周内占比 ---------- */

function renderDbTime(){
  var box=document.getElementById('dbHeat');
  if(box){
    var h='<div class="heat">';
    /* 周一在最下、周日在上（与参考图一致） */
    for(var d=6;d>=0;d--){
      h+='<div class="hl">'+DB_WEEK[(d+1)%7]+'</div>';
      for(var hh=0;hh<24;hh++){
        var v=DB_HEAT[d][hh];
        var a=(0.08+v*0.92).toFixed(2);
        h+='<div class="cell" title="'+DB_WEEK[(d+1)%7]+' '+hh+':00 · 相对热度 '+(v*100).toFixed(0)+'" '
          +'style="background:rgba(9,108,82,'+a+')"></div>';
      }
    }
    h+='</div>';
    /* 时间轴：绝对定位，刻度落在对应小时列的中心 */
    var marks=[0,6,12,18];
    h+='<div class="hx"><div class="hx-in">';
    for(var t2=0;t2<marks.length;t2++){
      var pctT=((marks[t2]+0.5)/24*100).toFixed(2);
      h+='<span style="left:'+pctT+'%">'+marks[t2]+'</span>';
    }
    h+='</div></div>';
    box.innerHTML=h;
  }

  var wl=document.getElementById('dbWeekList');
  if(wl){
    var max=Math.max.apply(null,DB_WEEK_V);
    var h2='';
    DB_WEEK.forEach(function(nm,i){
      var w=(DB_WEEK_V[i]/max*82).toFixed(1);
      h2+='<div class="hbar-row" style="grid-template-columns:48px 1fr">'
        +'<div class="nm" style="text-align:right">'+nm+'</div>'
        +'<div class="track"><div class="fill" style="width:'+w+'%"></div>'
        +'<span class="val" style="position:absolute;left:calc('+w+'% + 8px);top:0;line-height:19px">'
        +(DB_WEEK_V[i]*100).toFixed(1)+'%</span></div>'
        +'</div>';
    });
    wl.innerHTML=h2;
  }
}

/* =============================================================================
 * 组织维度筛选（事业部 → 大区 → 分子公司 / UBA → 系统 → 活动）
 *   客户 2026-12-11 面聊：现在看板只有「这几个系统」的维度，逻辑上要能按
 *   事业部 → 大区 → 分子公司 / UBA → 系统 → 活动 逐级看。
 * ========================================================================== */
var DB_ORG = { bu:'', rg:'', un:'', sy:'', act:'' };
var DB_DATE = { from:'2026-12-20', to:'2027-01-05' };   /* 核销日期筛选，默认与演示口径一致 */

function dbOrgInit(){
  var bu = document.getElementById('dbBu');
  if(bu && !bu.options.length){
    bu.innerHTML = '<option value="">全部事业部</option>'
      + ORG_BU.map(function(b){ return '<option value="' + b.id + '">' + pnEsc(b.name) + '</option>'; }).join('');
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
  orgRowsOf(dbOrgScope(true)).forEach(function(r){ used[r.sy] = 1; });
  var list = ORG_SYS.filter(function(s){ return used[s.id]; });
  if(!list.length) list = ORG_SYS;
  el.innerHTML = '<option value="">全部系统</option>'
    + list.map(function(s){ return '<option value="' + s.id + '"' + (s.id === DB_ORG.sy ? ' selected' : '') + '>' + pnEsc(s.name) + '</option>'; }).join('');
}

function dbOrgRenderAct(){
  var el = document.getElementById('dbAct'); if(!el) return;
  var seen = {}, list = [];
  orgRowsOf(dbOrgScope(true)).forEach(function(r){
    if(!seen[r.act]){ seen[r.act] = 1; list.push(r.act); }
  });
  if(!list.length) list = orgActs();
  el.innerHTML = '<option value="">全部活动</option>'
    + list.map(function(a){ return '<option value="' + pnEsc(a) + '"' + (a === DB_ORG.act ? ' selected' : '') + '>' + pnEsc(a) + '</option>'; }).join('');
}

/** 当前筛选范围（ignoreSelf 用于渲染下级下拉时忽略自身这一级） */
function dbOrgScope(ignoreSelf){
  return {
    bu:  DB_ORG.bu,
    rg:  DB_ORG.rg,
    un:  ignoreSelf ? '' : DB_ORG.un,
    sy:  DB_ORG.sy,
    act: DB_ORG.act
  };
}

function dbOrgHint(){
  var el = document.getElementById('dbOrgHint'); if(!el) return;
  var r = orgRoll(orgRowsOf(dbOrgScope()));
  el.innerHTML = '当前范围：<b>' + r.n + '</b> 条组合 · GMV <b>'
    + (r.gmv / 10000).toFixed(1) + ' 万</b>';
}

function dbOrgChange(level, v){
  if(level === 'reset'){
    DB_ORG = { bu:'', rg:'', un:'', sy:'', act:'' };
    ['dbBu','dbRg','dbUn','dbSy','dbAct'].forEach(function(id){
      var el = document.getElementById(id); if(el) el.value = '';
    });
  } else {
    DB_ORG[level] = v || '';
    /* 上级变了就清空下级，保证级联一致 */
    if(level === 'bu'){ DB_ORG.rg = ''; DB_ORG.un = ''; if(document.getElementById('dbRg')) document.getElementById('dbRg').value = ''; if(document.getElementById('dbUn')) document.getElementById('dbUn').value = ''; }
    if(level === 'rg'){ DB_ORG.un = ''; if(document.getElementById('dbUn')) document.getElementById('dbUn').value = ''; }
  }
  dbOrgRenderRg(); dbOrgRenderUn(); dbOrgRenderSy(); dbOrgRenderAct();
  dbOrgHint();
  dbRefreshFiltered();
  MT.toast('筛选已应用');
}

/** 日期变更：实际触发 KPI / 趋势 / 明细重算 */
function dbDateChange(){
  var f = document.getElementById('dbDateFrom');
  var t = document.getElementById('dbDateTo');
  if(f) DB_DATE.from = f.value || '';
  if(t) DB_DATE.to = t.value || '';
  var hint = document.getElementById('dbDateHint');
  if(hint){
    /* 演示数据为整段聚合，按日筛选只改变展示口径与趋势窗口，不改变 KPI 总量 */
    hint.innerHTML = '演示数据为整段聚合（' + AI_DATE_RANGE.label + '），按日筛选仅影响趋势窗口，KPI 按整段口径展示';
  }
  dbRefreshFiltered();
  MT.toast('日期已应用');
}

/** 筛选变更后的统一重算入口：KPI + 趋势 + 明细 + 提示 */
function dbRefreshFiltered(){
  try{ renderDbKpis(); }catch(e){}
  try{ renderDbTrend(); }catch(e){}
  try{ renderDbChannel(); }catch(e){}
  try{ renderDbRet(); }catch(e){}
  try{ renderDbSku(); }catch(e){}
}

/* =============================================================================
 * AI 问答：把自然语言问题落到当前看板数据上直接回答
 *   客户 2026-12-11 面聊：老板没时间看下面的数据，直接问他想知道的问题，
 *   AI 判断是哪个活动，直接给流量 / 销量 / 费用数据。
 * ========================================================================== */

/** 承接 AI 问答带来的范围：同步下拉、KPI 与提示；无法承接的条件要显式说明 */
function dbApplyAiScope(scope){
  scope = scope || {};
  DB_ORG = { bu:'', rg:'', un:'', sy:'', act: scope.act || '' };
  var missing = [];
  if(scope.rg){
    var g = ORG_REGION.filter(function(x){ return x.name === scope.rg; })[0];
    if(g) DB_ORG.rg = g.id; else missing.push('大区「' + scope.rg + '」');
  }
  if(scope.sy){
    var y = ORG_SYS.filter(function(x){ return x.name === scope.sy; })[0];
    if(y) DB_ORG.sy = y.id; else missing.push('系统「' + scope.sy + '」');
  }
  dbOrgInit();
  ['dbBu','dbRg','dbUn','dbSy','dbAct'].forEach(function(id){
    var el = document.getElementById(id); if(!el) return;
    var k = id.replace('db','').toLowerCase();
    el.value = DB_ORG[k] || '';
  });
  dbOrgHint();
  try{ renderDbKpis(); }catch(e){}

  var banner = document.getElementById('dbAiScopeNote');
  if(banner){
    var txt = '来自 AI 问答的范围：' + (scope.act ? '活动「' + scope.act + '」' : '全平台')
      + (scope.rg ? ' · 大区「' + scope.rg + '」' : '')
      + (scope.sy ? ' · 系统「' + scope.sy + '」' : '');
    if(scope.date) txt += ' · 日期 ' + scope.date + '（看板核销日期控件未接 AI，仅作提示）';
    if(missing.length) txt += '；<b>看板无法承接 ' + missing.join('、') + '，已按可承接条件展示</b>';
    banner.innerHTML = txt;
    banner.style.display = '';
  }
  return missing.length === 0;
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
  var out = {}, list = [];

  function put(name, sub, v, extra){
    if(!out[name]){ out[name] = { name:name, sub:sub, v:0, ord:0, fee:0, newM:0, gmv:0 }; list.push(out[name]); }
    out[name].v += v;
    if(extra) Object.keys(extra).forEach(function(k){ out[name][k] = (out[name][k] || 0) + extra[k]; });
  }

  if(dim === 'act'){
    orgRowsOf(dbOrgScope()).forEach(function(r){
      put(r.act, (orgBu(orgRegion(orgUnit(r.un).rg).bu) || {}).short || '', r[metric] || 0, r);
    });
  } else if(dim === 'rg'){
    orgRowsOf(dbOrgScope()).forEach(function(r){
      var rg = orgRegion(orgUnit(r.un).rg);
      put(rg ? rg.name : '—', '', r[metric] || 0, r);
    });
  } else if(dim === 'sy'){
    orgRowsOf(dbOrgScope()).forEach(function(r){
      var sy = orgSys(r.sy);
      put(sy ? sy.name : r.sy, sy ? sy.type : '', r[metric] || 0, r);
    });
  } else if(dim === 'city'){
    /* 城市与上层范围关联：只取当前筛选范围内单元的城市；样例缺关联时显示暂无 */
    var unSet = {};
    orgRowsOf(dbOrgScope()).forEach(function(r){ unSet[r.un] = 1; });
    ORG_CITY.forEach(function(c){
      if(Object.keys(unSet).length && !unSet[c.un]) return;   /* 不在当前范围则跳过 */
      var v = metric === 'gmv' ? c.gmv : (metric === 'ord' ? c.ord : (metric === 'newM' ? Math.round(c.user * 0.12) : Math.round(c.gmv / 9)));
      put(c.name, c.stores + ' 家门店', v, {});
    });
  } else if(dim === 'store'){
    var unSet2 = {};
    orgRowsOf(dbOrgScope()).forEach(function(r){ unSet2[r.un] = 1; });
    ORG_STORE.forEach(function(x){
      if(Object.keys(unSet2).length && !unSet2[x.un]) return;
      var v = metric === 'gmv' ? x.gmv : (metric === 'ord' ? x.ord : (metric === 'newM' ? Math.round(x.ord * 0.18) : Math.round(x.gmv / 9)));
      put(x.name, x.sys, v, {});
    });
  } else if(dim === 'guide'){
    var unSet3 = {};
    orgRowsOf(dbOrgScope()).forEach(function(r){ unSet3[r.un] = 1; });
    ORG_GUIDE.forEach(function(x){
      if(Object.keys(unSet3).length && !unSet3[x.un]) return;
      var v = metric === 'gmv' ? x.gmv : (metric === 'ord' ? x.ord : (metric === 'newM' ? x.newM : Math.round(x.gmv / 9)));
      put(x.name, x.store, v, {});
    });
  }

  return list.sort(function(a, b){ return b.v - a.v; });
}

function dbRptMetricName(m){
  return { gmv:'销售额', fee:'已用费用', ord:'核销订单', newM:'会员拉新' }[m] || '数值';
}
function dbRptMetricUnit(m){
  return { gmv:'元', fee:'元', ord:'笔', newM:'人' }[m] || '';
}

function rptGen(){
  var dim = (document.getElementById('rptDim') || {}).value || 'act';
  var metric = (document.getElementById('rptMetric') || {}).value || 'gmv';
  var chart = (document.getElementById('rptChart') || {}).value || 'bar';
  var rows = dbRptAgg(dim, metric).slice(0, 10);
  RPT_DATA = { dim:dim, metric:metric, chart:chart, rows:rows };

  var box = document.getElementById('rptPreview'); if(!box) return;
  if(!rows.length){
    var dimName2 = { act:'活动', rg:'大区', sy:'系统', city:'城市', store:'门店', guide:'导购' }[dim];
    box.innerHTML = '<div class="db-rpt-empty">当前筛选范围内，「按' + dimName2 + '」维度暂无明细（演示数据未覆盖该组合），可换个维度或清除筛选后再试</div>';
    return;
  }

  var unit = dbRptMetricUnit(metric);
  var mName = dbRptMetricName(metric);
  var max = rows[0].v || 1;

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
    var colors = ['#096C52','#3A8975','#6BA697','#9CC4B9','#609C0C','#9F8E5D','#2C6FC4','#6B4FA8','#C0392B','#727886'];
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
    var who = [];
    if(DB_ORG.act) who.push('活动「' + DB_ORG.act + '」');
    if(DB_ORG.rg){ var g = orgRegion(DB_ORG.rg); if(g) who.push('大区「' + g.name + '」'); }
    if(DB_ORG.sy){ var y = orgSys(DB_ORG.sy); if(y) who.push('系统「' + y.name + '」'); }
    scopeLine.innerHTML = '<span class="rpt-scope-badge">本次报表范围</span>'
      + (who.length ? who.join(' · ') : '全平台')
      + ' · 核销日期 ' + (DB_DATE.from || '—') + ' ~ ' + (DB_DATE.to || '—')
      + ' · 生成 ' + (typeof wfNow === 'function' ? wfNow() : '');
  }

  box.innerHTML = '<div class="rpt-hd">'
    + '<div class="t">' + mName + ' · 按' + ({ act:'活动', rg:'大区', sy:'系统', city:'城市', store:'门店', guide:'导购' }[dim]) + '</div>'
    + '<div class="s">共 ' + rows.length + ' 项 · 合计 ' + rptFmt(totalV, metric) + ' ' + unit + '</div>'
    + '</div>'
    + '<div class="rpt-chart">' + chartHtml + '</div>'
    + '<div class="rpt-tb"><table class="bt mini"><thead><tr>'
    + '<th style="width:52px">排名</th><th>' + ({ act:'活动', rg:'大区', sy:'系统', city:'城市', store:'门店', guide:'导购' }[dim]) + '</th>'
    + '<th class="num" style="width:130px">' + mName + '（' + unit + '）</th>'
    + '<th class="num" style="width:96px">占比</th></tr></thead><tbody>'
    + rows.map(function(r, i){
        return '<tr><td class="dim">' + (i + 1) + '</td><td>' + pnEsc(r.name)
          + (r.sub ? '<div class="muted" style="font-size:11px">' + pnEsc(r.sub) + '</div>' : '') + '</td>'
          + '<td class="num" style="text-align:right">' + rptFmt(r.v, metric) + '</td>'
          + '<td class="num" style="text-align:right">' + (totalV > 0 ? (r.v / totalV * 100).toFixed(1) : '0.0') + '%</td></tr>';
      }).join('')
    + '</tbody></table></div>';

  MT.toast('报表已生成');
}

/* ---------- 自然语言 → 报表参数解析 ----------
 * 示例「按门店看核销订单，给我柱状图」→ dim=store, metric=ord, chart=bar */
function rptNlApply(){
  var el = document.getElementById('rptNl');
  var s = String((el ? el.value : '') || '').trim();
  if(!s){ MT.toast('先输入一句描述', 'err'); return; }

  var dimMap = { 活动:'act', 大区:'rg', 系统:'sy', 城市:'city', 门店:'store', 导购:'guide' };
  var metricMap = { 核销订单:'ord', 订单:'ord', 销售额:'gmv', 销售:'gmv', GMV:'gmv', 费用:'fee', 已用费用:'fee', 拉新:'newM', 会员:'newM' };
  var chartMap = { 柱状图:'bar', 柱:'bar', 条形:'bar', 饼状图:'pie', 饼:'pie', 折线图:'line', 折线:'line', 趋势:'line' };

  var dim = '', metric = '', chart = '';
  Object.keys(dimMap).forEach(function(k){ if(s.indexOf(k) >= 0) dim = dimMap[k]; });
  Object.keys(metricMap).forEach(function(k){ if(s.indexOf(k) >= 0) metric = metricMap[k]; });
  Object.keys(chartMap).forEach(function(k){ if(s.indexOf(k) >= 0) chart = chartMap[k]; });

  if(!dim){ MT.toast('没识别到分析维度（活动/大区/系统/城市/门店/导购）', 'err'); return; }
  if(!metric){ MT.toast('没识别到指标（销售额/核销订单/费用/拉新）', 'err'); return; }
  if(!chart){ chart = 'bar'; }

  var dEl = document.getElementById('rptDim');
  var mEl = document.getElementById('rptMetric');
  var cEl = document.getElementById('rptChart');
  if(dEl) dEl.value = dim;
  if(mEl) mEl.value = metric;
  if(cEl) cEl.value = chart;

  MT.toast('已解析：按' + { act:'活动', rg:'大区', sy:'系统', city:'城市', store:'门店', guide:'导购' }[dim]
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

/* ---------- 下载 Excel（真 .xlsx：数据 / 口径说明 / 图表 三个工作表） ----------
 * 生成器是 js/core/xlsx.js 的零依赖极简实现（内网可用，Excel / WPS 直接打开）。
 * 图表页嵌入的是当前报表 SVG 转出的 PNG；转图失败时降级为纯数据两表。
 * ------------------------------------------------------------------------- */
function rptExportXls(){
  if(!RPT_DATA || !RPT_DATA.rows.length){ MT.toast('请先生成报表', 'err'); return; }
  var d = RPT_DATA;
  var dimName = { act:'活动', rg:'大区', sy:'系统', city:'城市', store:'门店', guide:'导购' }[d.dim];
  var mName = dbRptMetricName(d.metric);
  var unit = dbRptMetricUnit(d.metric);
  var total = d.rows.reduce(function(a, x){ return a + x.v; }, 0);
  var stamp = (typeof wfNow === 'function' ? wfNow() : '') || '';

  /* ① 数据表 */
  var dataRows = [
    [{ v:mName + ' · 按' + dimName }],
    [{ v:'排名' }, { v:dimName }, { v:mName + '（' + unit + '）' }, { v:'占比' }]
  ];
  d.rows.forEach(function(r, i){
    dataRows.push([
      { v:i + 1, t:'n' },
      { v:r.name + (r.sub ? '（' + r.sub + '）' : '') },
      { v:Math.round(r.v), t:'n' },
      { v:(total > 0 ? (r.v / total * 100).toFixed(2) : '0.00') + '%' }
    ]);
  });
  dataRows.push([{ v:'合计' }, { v:'' }, { v:Math.round(total), t:'n' }, { v:'100.00%' }]);

  /* ② 口径说明表 */
  var scopeWho = [];
  if(DB_ORG.act) scopeWho.push('活动「' + DB_ORG.act + '」');
  if(DB_ORG.rg){ var _g = orgRegion(DB_ORG.rg); if(_g) scopeWho.push('大区「' + _g.name + '」'); }
  if(DB_ORG.sy){ var _y = orgSys(DB_ORG.sy); if(_y) scopeWho.push('系统「' + _y.name + '」'); }
  var scopeTxt = scopeWho.length ? scopeWho.join(' · ') : '全平台';
  var specRows = [
    [{ v:'指标口径说明' }],
    [{ v:'指标' }, { v:mName + '（' + unit + '）' }],
    [{ v:'拆分维度' }, { v:'按' + dimName }],
    [{ v:'筛选范围' }, { v:scopeTxt }],
    [{ v:'数据日期' }, { v:DB_DATE.from + ' ~ ' + DB_DATE.to }],
    [{ v:'数据范围' }, { v:'当前看板筛选范围内已回传 T+1 明细的活动数据，共 ' + d.rows.length + ' 项' }],
    [{ v:'合计' }, { v:rptFmt(total, d.metric) + ' ' + unit }],
    [{ v:'数据来源' }, { v:'微信支付 T+1 回传的发券 / 核销 / 订单明细，按 事业部 → 大区 → 分子公司 / UBA → 系统 → 活动 五级穿透' }],
    [{ v:'生成时间' }, { v:stamp }],
    [{ v:'说明' }, { v:'本文件由蒙牛活动管理平台（总部端）AI 自定义报表生成，导出人可在 Excel 中二次加工' }]
  ];

  function finish(png){
    var sheets = [
      { name:'数据', widths:[8, 34, 18, 10], rows:dataRows },
      { name:'口径说明', widths:[14, 72], rows:specRows }
    ];
    if(png){
      sheets.push({ name:'图表', rows:[[{ v:mName + ' · 按' + dimName }]], image:{ png:png, w:900, h:460 } });
    }
    XLSX.download(
      mName + '_按' + dimName + '_' + (stamp.replace(/[^0-9]/g, '').slice(0, 12) || 'export') + '.xlsx',
      { sheets:sheets }
    );
    MT.toast('已下载 .xlsx（数据 / 口径说明' + (png ? ' / 图表' : '') + '）');
    sysLog('数据看板', '导出报表', mName + '·按' + dimName, '', 'xlsx 共 ' + d.rows.length + ' 行' + (png ? '，含图表' : ''));
  }

  /* ③ 图表 PNG：柱状图在页面上是 div 实现，不能走 SVG 序列化；
   *    统一改为按 RPT_DATA 用 canvas 重绘（三种图型都覆盖），失败时降级为纯数据导出 */
  rptChartPng(d, mName, unit, finish);
}

/* ---------- 报表图表 → canvas → PNG 字节（供 xlsx 图表页嵌入） ---------- */
function rptChartPng(d, mName, unit, cb){
  try{
    var W = 1800, H = 920;   /* 2x，嵌入 xlsx 后按 900×460 显示 */
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    var F = function(px, w){ return (w || '') + px + 'px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'; };
    var PALETTE = ['#096C52','#3A8975','#6BA697','#9CC4B9','#609C0C','#9F8E5D','#2C6FC4','#6B4FA8','#C0392B','#727886'];

    /* 标题 */
    ctx.fillStyle = '#1A1D26';
    ctx.font = F(40, '600 ');
    var dimName = { act:'活动', rg:'大区', sy:'系统', city:'城市', store:'门店', guide:'导购' }[d.dim];
    ctx.fillText(mName + ' · 按' + dimName, 60, 76);

    var rows = d.rows, max = rows.length ? rows[0].v : 1;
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
        ctx.fillStyle = '#1A1D26';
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
        ctx.fillStyle = '#1A1D26'; ctx.font = F(26);
        var nm = r.name.length > 12 ? r.name.slice(0, 12) + '…' : r.name;
        ctx.fillText(nm, 60, y + bh / 2 + 9);
        ctx.fillStyle = '#EDF2F0';
        ctx.fillRect(60 + nameW, y, barW, bh);
        ctx.fillStyle = '#096C52';
        ctx.fillRect(60 + nameW, y, Math.max(4, barW * r.v / (max || 1)), bh);
        ctx.fillStyle = '#1A1D26'; ctx.font = F(26, '600 ');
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
  try{ renderDbKpis(); }catch(e){}
  try{ renderDbTrend(); }catch(e){}
  try{ renderDbChannel(); }catch(e){}
  try{ renderDbRet(); }catch(e){}
  try{ renderDbSku(); }catch(e){}
  try{ renderDbTime(); }catch(e){}
  try{ dbOrgInit(); }catch(e){}
  try{ if(typeof aiAskRender === 'function') aiAskRender('boardAi', { stateKey:'board', chips:'board' }); }catch(e){}
}

/* 批次列表：由 PLANS 派生，保证与计划严格 1:1、全站只有一份批次数据 */

/* ---------- 模板：v-board ---------- */
function tplPageboard(){
  return `<div class="view" id="v-board">
  <div class="flex" style="justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:10px">
    <div class="st" style="margin:0">数据看板 <span class="sub">核销订单与费用分析 · 微信支付 T+1 回传</span></div>
    <div class="flex" style="gap:8px">
      <button class="btn btn-o btn-xs" onclick="glTab('compare');go('v-goal')">活动目标对比</button>
      <button class="btn btn-o btn-xs" onclick="go('v-screen')">数据大屏 →</button>
    </div>
  </div>
  <div class="note b" style="margin-top:0">
    <b>一期业务范围：订单相关指标</b>（核销订单 / 销售额 / 优惠金额 / 笔单价 / ROI）。
    会员与用户资产属后续规划，只在 AI 问答与目标管理中演示。
    数据源为微信支付 T+1 回传的发券 / 核销 / 订单明细；<b>全部为演示假数</b>。
  </div>
  <div class="db-ai-scope" id="dbAiScopeNote" style="display:none"></div>

  <div class="st" style="margin-top:28px">核销订单分析 <span class="sub">数据源：微信支付核销回调 + T+1 订单拉取</span></div>

  <!-- 组织维度筛选：事业部 → 大区 → 分子公司/UBA → 系统 → 活动 -->
  <div class="panel" style="margin-bottom:14px">
    <div class="panel-b" style="padding:12px 16px">
      <div class="flex" style="gap:10px;flex-wrap:wrap;align-items:center">
        <span class="muted">核销时间</span>
        <input class="inp" id="dbDateFrom" value="2026-12-20" style="max-width:128px" onchange="dbDateChange()"><span class="muted">至</span>
        <input class="inp" id="dbDateTo" value="2027-01-05" style="max-width:128px" onchange="dbDateChange()">
        <span class="mut" id="dbDateHint"></span>
      </div>
      <div class="flex" style="gap:10px;flex-wrap:wrap;align-items:center;margin-top:10px;padding-top:10px;border-top:1px dashed var(--line)">
        <span class="muted">组织维度</span>
        <select class="inp" style="max-width:150px" id="dbBu" onchange="dbOrgChange('bu',this.value)"></select>
        <select class="inp" style="max-width:150px" id="dbRg" onchange="dbOrgChange('rg',this.value)"></select>
        <select class="inp" style="max-width:180px" id="dbUn" onchange="dbOrgChange('un',this.value)"></select>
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
    <div class="db-kpi-scope" id="dbKpiScope"></div>
    <div class="kpis" id="dbKpis"><div class="kpi"><div class="kl">核销订单数<i class="q">?</i></div><div class="kv2">12,428</div><div class="kd"><span class="up">同比 +33.82%</span><span class="up">环比 +177.62%</span></div></div><div class="kpi"><div class="kl">销售额<i class="q">?</i></div><div class="kv2">¥2,128,337</div><div class="kd"><span class="up">同比 +41.26%</span><span class="up">环比 +12.05%</span></div></div><div class="kpi"><div class="kl">优惠金额<i class="q">?</i></div><div class="kv2">¥198,910</div><div class="kd"><span class="up">同比 +18.40%</span><span class="up">环比 +6.32%</span></div></div><div class="kpi"><div class="kl">笔单价<i class="q">?</i></div><div class="kv2">¥171</div><div class="kd"><span class="up">同比 +12.40%</span><span class="up">环比 +3.18%</span></div></div><div class="kpi"><div class="kl">ROI<i class="q">?</i></div><div class="kv2">10.7</div><div class="kd"><span class="up">同比 +19.35%</span><span class="up">环比 +5.42%</span></div></div></div>

    <!-- ② 趋势 -->
    <div class="chart-box">
      <div class="chart-hd">
        <div class="legend" id="dbTrendLegend">
          <span class="on" data-m="gmv" style="cursor:pointer"><i style="background:#096C52"></i>销售额（元）</span>
          <span data-m="fee" style="cursor:pointer"><i style="background:#609C0C"></i>优惠金额（元）</span>
          <span data-m="ord" style="cursor:pointer"><i style="background:#9CC4B9"></i>订单数（笔）</span>
        </div>
        <div class="dim" style="font-size:11.8px">默认突出销售额 · 点击图例切换主指标</div>
      </div>
      <div id="dbTrend"><svg class="svgline" viewBox="0 0 1000 250" preserveAspectRatio="xMidYMid meet" role="img" aria-label="销售额趋势"><defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#096C52" stop-opacity="0.22"></stop><stop offset="100%" stop-color="#096C52" stop-opacity="0"></stop></linearGradient></defs><line x1="44" y1="14.0" x2="990" y2="14.0" stroke="#E1E8E5" stroke-width="1"></line><text x="38" y="17.0" font-size="10" fill="#9CC4B9" text-anchor="end">128k</text><line x1="44" y1="56.0" x2="990" y2="56.0" stroke="#E1E8E5" stroke-width="1"></line><text x="38" y="59.0" font-size="10" fill="#9CC4B9" text-anchor="end">102k</text><line x1="44" y1="98.0" x2="990" y2="98.0" stroke="#E1E8E5" stroke-width="1"></line><text x="38" y="101.0" font-size="10" fill="#9CC4B9" text-anchor="end">77k</text><line x1="44" y1="140.0" x2="990" y2="140.0" stroke="#E1E8E5" stroke-width="1"></line><text x="38" y="143.0" font-size="10" fill="#9CC4B9" text-anchor="end">51k</text><line x1="44" y1="182.0" x2="990" y2="182.0" stroke="#E1E8E5" stroke-width="1"></line><text x="38" y="185.0" font-size="10" fill="#9CC4B9" text-anchor="end">26k</text><line x1="44" y1="224.0" x2="990" y2="224.0" stroke="#E1E8E5" stroke-width="1"></line><text x="38" y="227.0" font-size="10" fill="#9CC4B9" text-anchor="end">0</text><path d="M44.0,135.8 C61.5,135.8 61.5,108.5 79.0,108.5 C96.6,108.5 96.6,81.2 114.1,81.2 C131.6,81.2 131.6,43.4 149.1,43.4 C166.6,43.4 166.6,14.0 184.1,14.0 C201.7,14.0 201.7,30.8 219.2,30.8 C236.7,30.8 236.7,68.6 254.2,68.6 C271.7,68.6 271.7,93.8 289.3,93.8 C306.8,93.8 306.8,102.2 324.3,102.2 C341.8,102.2 341.8,85.4 359.3,85.4 C376.9,85.4 376.9,56.0 394.4,56.0 C411.9,56.0 411.9,24.5 429.4,24.5 C446.9,24.5 446.9,39.2 464.4,39.2 C482.0,39.2 482.0,72.8 499.5,72.8 C517.0,72.8 517.0,98.0 534.5,98.0 C552.0,98.0 552.0,110.6 569.6,110.6 C587.1,110.6 587.1,93.8 604.6,93.8 C622.1,93.8 622.1,60.2 639.6,60.2 C657.1,60.2 657.1,35.0 674.7,35.0 C692.2,35.0 692.2,22.4 709.7,22.4 C727.2,22.4 727.2,47.6 744.7,47.6 C762.3,47.6 762.3,77.0 779.8,77.0 C797.3,77.0 797.3,102.2 814.8,102.2 C832.3,102.2 832.3,119.0 849.9,119.0 C867.4,119.0 867.4,127.4 884.9,127.4 C902.4,127.4 902.4,114.8 919.9,114.8 C937.4,114.8 937.4,98.0 955.0,98.0 C972.5,98.0 972.5,108.5 990.0,108.5 L990.0,224 L44.0,224 Z" fill="url(#gArea)"></path><path d="M44.0,215.2 C61.5,215.2 61.5,212.4 79.0,212.4 C96.6,212.4 96.6,209.7 114.1,209.7 C131.6,209.7 131.6,205.9 149.1,205.9 C166.6,205.9 166.6,203.0 184.1,203.0 C201.7,203.0 201.7,204.7 219.2,204.7 C236.7,204.7 236.7,208.5 254.2,208.5 C271.7,208.5 271.7,211.0 289.3,211.0 C306.8,211.0 306.8,211.8 324.3,211.8 C341.8,211.8 341.8,210.1 359.3,210.1 C376.9,210.1 376.9,207.2 394.4,207.2 C411.9,207.2 411.9,204.1 429.4,204.1 C446.9,204.1 446.9,205.5 464.4,205.5 C482.0,205.5 482.0,208.9 499.5,208.9 C517.0,208.9 517.0,211.4 534.5,211.4 C552.0,211.4 552.0,212.7 569.6,212.7 C587.1,212.7 587.1,211.0 604.6,211.0 C622.1,211.0 622.1,207.6 639.6,207.6 C657.1,207.6 657.1,205.1 674.7,205.1 C692.2,205.1 692.2,203.8 709.7,203.8 C727.2,203.8 727.2,206.4 744.7,206.4 C762.3,206.4 762.3,209.3 779.8,209.3 C797.3,209.3 797.3,211.8 814.8,211.8 C832.3,211.8 832.3,213.5 849.9,213.5 C867.4,213.5 867.4,214.3 884.9,214.3 C902.4,214.3 902.4,213.1 919.9,213.1 C937.4,213.1 937.4,211.4 955.0,211.4 C972.5,211.4 972.5,212.4 990.0,212.4" fill="none" stroke="#609C0C" stroke-width="1.6" stroke-linejoin="round"></path><path d="M44.0,223.3 C61.5,223.3 61.5,223.1 79.0,223.1 C96.6,223.1 96.6,222.9 114.1,222.9 C131.6,222.9 131.6,222.6 149.1,222.6 C166.6,222.6 166.6,222.4 184.1,222.4 C201.7,222.4 201.7,222.5 219.2,222.5 C236.7,222.5 236.7,222.8 254.2,222.8 C271.7,222.8 271.7,223.0 289.3,223.0 C306.8,223.0 306.8,223.0 324.3,223.0 C341.8,223.0 341.8,222.9 359.3,222.9 C376.9,222.9 376.9,222.7 394.4,222.7 C411.9,222.7 411.9,222.4 429.4,222.4 C446.9,222.4 446.9,222.6 464.4,222.6 C482.0,222.6 482.0,222.8 499.5,222.8 C517.0,222.8 517.0,223.0 534.5,223.0 C552.0,223.0 552.0,223.1 569.6,223.1 C587.1,223.1 587.1,223.0 604.6,223.0 C622.1,223.0 622.1,222.7 639.6,222.7 C657.1,222.7 657.1,222.5 674.7,222.5 C692.2,222.5 692.2,222.4 709.7,222.4 C727.2,222.4 727.2,222.6 744.7,222.6 C762.3,222.6 762.3,222.9 779.8,222.9 C797.3,222.9 797.3,223.0 814.8,223.0 C832.3,223.0 832.3,223.2 849.9,223.2 C867.4,223.2 867.4,223.2 884.9,223.2 C902.4,223.2 902.4,223.1 919.9,223.1 C937.4,223.1 937.4,223.0 955.0,223.0 C972.5,223.0 972.5,223.1 990.0,223.1" fill="none" stroke="#9CC4B9" stroke-width="1.4" stroke-dasharray="4 3"></path><path d="M44.0,135.8 C61.5,135.8 61.5,108.5 79.0,108.5 C96.6,108.5 96.6,81.2 114.1,81.2 C131.6,81.2 131.6,43.4 149.1,43.4 C166.6,43.4 166.6,14.0 184.1,14.0 C201.7,14.0 201.7,30.8 219.2,30.8 C236.7,30.8 236.7,68.6 254.2,68.6 C271.7,68.6 271.7,93.8 289.3,93.8 C306.8,93.8 306.8,102.2 324.3,102.2 C341.8,102.2 341.8,85.4 359.3,85.4 C376.9,85.4 376.9,56.0 394.4,56.0 C411.9,56.0 411.9,24.5 429.4,24.5 C446.9,24.5 446.9,39.2 464.4,39.2 C482.0,39.2 482.0,72.8 499.5,72.8 C517.0,72.8 517.0,98.0 534.5,98.0 C552.0,98.0 552.0,110.6 569.6,110.6 C587.1,110.6 587.1,93.8 604.6,93.8 C622.1,93.8 622.1,60.2 639.6,60.2 C657.1,60.2 657.1,35.0 674.7,35.0 C692.2,35.0 692.2,22.4 709.7,22.4 C727.2,22.4 727.2,47.6 744.7,47.6 C762.3,47.6 762.3,77.0 779.8,77.0 C797.3,77.0 797.3,102.2 814.8,102.2 C832.3,102.2 832.3,119.0 849.9,119.0 C867.4,119.0 867.4,127.4 884.9,127.4 C902.4,127.4 902.4,114.8 919.9,114.8 C937.4,114.8 937.4,98.0 955.0,98.0 C972.5,98.0 972.5,108.5 990.0,108.5" fill="none" stroke="#096C52" stroke-width="1.9" stroke-linejoin="round"></path><text x="44.0" y="242" font-size="10" fill="#9CC4B9" text-anchor="middle">12-20</text><text x="219.2" y="242" font-size="10" fill="#9CC4B9" text-anchor="middle">12-25</text><text x="394.4" y="242" font-size="10" fill="#9CC4B9" text-anchor="middle">12-30</text><text x="569.6" y="242" font-size="10" fill="#9CC4B9" text-anchor="middle">1-04</text><text x="744.7" y="242" font-size="10" fill="#9CC4B9" text-anchor="middle">1-09</text><text x="919.9" y="242" font-size="10" fill="#9CC4B9" text-anchor="middle">1-14</text></svg></div>
    </div>

    </section>

    <!-- ② AI 问答 / AI 自定义报表：可切换，默认只展示问答 -->
    <div class="panel db-ai">
      <div class="db-ai-tabs">
        <button class="db-ai-tab on" id="dbAiTabQa" onclick="dbAiTab('qa')">AI 问答</button>
        <button class="db-ai-tab" id="dbAiTabRpt" onclick="dbAiTab('rpt')">AI 自定义报表</button>
        <span class="db-ai-note">切换保留当前筛选条件与已生成结果</span>
      </div>
      <div id="dbAiPaneQa"><div id="boardAi"></div></div>
      <div id="dbAiPaneRpt" style="display:none">
        <div class="panel-b">
          <div class="db-rpt-nl" style="margin-bottom:14px">
            <div class="nl-label">自然语言描述 <span class="mut">（示例：按门店看核销订单，给我柱状图）</span></div>
            <div class="flex" style="gap:8px">
              <input class="inp" id="rptNl" placeholder="按门店看核销订单，给我柱状图" style="flex:1" onkeydown="if(event.key==='Enter')rptNlApply()">
              <button class="btn btn-p" onclick="rptNlApply()">解析生成</button>
            </div>
          </div>
          <div class="flex" style="gap:14px;flex-wrap:wrap;align-items:flex-end">
            <div class="db-rpt-f">
              <label>分析维度</label>
              <select class="inp" id="rptDim">
                <option value="act">按活动</option>
                <option value="rg">按大区</option>
                <option value="sy">按系统</option>
                <option value="city">按城市</option>
                <option value="store">按门店</option>
                <option value="guide">按导购</option>
              </select>
            </div>
            <div class="db-rpt-f">
              <label>指标</label>
              <select class="inp" id="rptMetric">
                <option value="gmv">销售额</option>
                <option value="fee">已用费用</option>
                <option value="ord">核销订单</option>
                <option value="newM">会员拉新（后续规划）</option>
              </select>
            </div>
            <div class="db-rpt-f">
              <label>图形</label>
              <select class="inp" id="rptChart">
                <option value="bar">柱状图</option>
                <option value="pie">饼状图</option>
                <option value="line">折线图</option>
              </select>
            </div>
            <button class="btn btn-p" onclick="rptGen()">生成报表</button>
            <button class="btn btn-o" onclick="rptExportXls()">下载 Excel（含图表与口径）</button>
            <button class="btn btn-o" onclick="rptExportPng()">下载图片</button>
          </div>
          <div class="db-rpt-scope" id="rptScopeLine"></div>
          <div id="rptPreview" class="db-rpt-pv"><div class="db-rpt-empty">选好维度与指标后点「生成报表」，图表与明细表会出现在这里</div></div>
        </div>
      </div>
    </div>

    </div>

    <!-- ③ 发券渠道 -->
    <div class="st" style="margin:4px 0 0">发券渠道</div>
    <div class="duo">
      <div class="donut-box">
        <div id="dbDonut"><svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="发券渠道构成"><path d="M75.00,13.00 A62,62 0 1 1 23.72,109.85 L41.92,97.48 A40,40 0 1 0 75.00,35.00 Z" fill="#096C52"></path><path d="M23.72,109.85 A62,62 0 0 1 29.01,33.42 L45.33,48.17 A40,40 0 0 0 41.92,97.48 Z" fill="#609C0C"></path><path d="M29.01,33.42 A62,62 0 0 1 59.58,14.95 L65.05,36.26 A40,40 0 0 0 45.33,48.17 Z" fill="#3A8975"></path><path d="M59.58,14.95 A62,62 0 0 1 75.00,13.00 L75.00,35.00 A40,40 0 0 0 65.05,36.26 Z" fill="#9F8E5D"></path></svg><div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 14px;margin-top:6px"><div style="display:flex;align-items:center;gap:6px;font-size:11.6px;color:var(--ink2)"><i style="width:9px;height:9px;border-radius:2px;background:#096C52;display:inline-block"></i><span>品牌小程序</span></div><div style="display:flex;align-items:center;gap:6px;font-size:11.6px;color:var(--ink2)"><i style="width:9px;height:9px;border-radius:2px;background:#609C0C;display:inline-block"></i><span>线下扫码</span></div><div style="display:flex;align-items:center;gap:6px;font-size:11.6px;color:var(--ink2)"><i style="width:9px;height:9px;border-radius:2px;background:#3A8975;display:inline-block"></i><span>公众号</span></div><div style="display:flex;align-items:center;gap:6px;font-size:11.6px;color:var(--ink2)"><i style="width:9px;height:9px;border-radius:2px;background:#9F8E5D;display:inline-block"></i><span>社群分享</span></div></div></div>
        <div class="cap">发券渠道构成</div>
      </div>
      <div class="tw scroll" style="box-shadow:none">
        <table class="bt db-table" style="min-width:640px">
          <thead><tr>
            <th style="width:150px">发券渠道</th>
            <th class="num">发券数</th>
            <th class="num">核销数</th>
            <th class="num">销售额（元）</th>
            <th class="num">核销率</th>
            <th class="num">销售额占比</th>
          </tr></thead>
          <tbody id="dbChanBody"><tr><td>微信（品牌小程序）</td><td class="num" style="text-align:right">13,755</td><td class="num" style="text-align:right">7,125</td><td class="num" style="text-align:right">1,394,061</td><td class="num" style="text-align:right">51.80%</td><td class="num" style="text-align:right">65.50%</td></tr><tr><td>微信（线下扫码）</td><td class="num" style="text-align:right">4,452</td><td class="num" style="text-align:right">2,141</td><td class="num" style="text-align:right">451,207</td><td class="num" style="text-align:right">48.10%</td><td class="num" style="text-align:right">21.20%</td></tr><tr><td>微信（公众号）</td><td class="num" style="text-align:right">1,953</td><td class="num" style="text-align:right">863</td><td class="num" style="text-align:right">197,935</td><td class="num" style="text-align:right">44.20%</td><td class="num" style="text-align:right">9.30%</td></tr><tr><td>微信（社群分享）</td><td class="num" style="text-align:right">840</td><td class="num" style="text-align:right">333</td><td class="num" style="text-align:right">85,133</td><td class="num" style="text-align:right">39.60%</td><td class="num" style="text-align:right">4.00%</td></tr></tbody>
        </table>
      </div>
    </div>

    <!-- ④ 零售商 TOP10 -->
    <div class="st" style="margin:4px 0 0">零售商 TOP10</div>
    <div class="chart-box">
      <div class="legend" style="margin-bottom:10px"><span><i style="background:#096C52"></i>销售额（元）</span></div>
      <div class="hbar-list" id="dbRetList"><div class="hbar-row"><div class="nm" title="重庆永辉超市有限公司">重庆永辉超市有限公司</div><div class="track"><div class="fill" style="width:88.0%"></div><span class="val" style="position:absolute;left:calc(88.0% + 8px);top:0;line-height:19px">2,184,000</span></div></div><div class="hbar-row"><div class="nm" title="广东特易购商业有限公司">广东特易购商业有限公司</div><div class="track"><div class="fill" style="width:66.2%"></div><span class="val" style="position:absolute;left:calc(66.2% + 8px);top:0;line-height:19px">1,642,000</span></div></div><div class="hbar-row"><div class="nm" title="华润万家生活超市（中山）有限公司">华润万家生活超市（中山）有限公司</div><div class="track"><div class="fill" style="width:47.8%"></div><span class="val" style="position:absolute;left:calc(47.8% + 8px);top:0;line-height:19px">1,186,000</span></div></div><div class="hbar-row"><div class="nm" title="上海福满家便利有限公司">上海福满家便利有限公司</div><div class="track"><div class="fill" style="width:38.8%"></div><span class="val" style="position:absolute;left:calc(38.8% + 8px);top:0;line-height:19px">962,000</span></div></div><div class="hbar-row"><div class="nm" title="苏果超市有限公司南京分公司">苏果超市有限公司南京分公司</div><div class="track"><div class="fill" style="width:30.1%"></div><span class="val" style="position:absolute;left:calc(30.1% + 8px);top:0;line-height:19px">748,000</span></div></div><div class="hbar-row"><div class="nm" title="北京物美商业集团股份有限公司">北京物美商业集团股份有限公司</div><div class="track"><div class="fill" style="width:25.5%"></div><span class="val" style="position:absolute;left:calc(25.5% + 8px);top:0;line-height:19px">634,000</span></div></div><div class="hbar-row"><div class="nm" title="天津物美便利超市有限公司">天津物美便利超市有限公司</div><div class="track"><div class="fill" style="width:20.6%"></div><span class="val" style="position:absolute;left:calc(20.6% + 8px);top:0;line-height:19px">512,000</span></div></div><div class="hbar-row"><div class="nm" title="杭州盒马网络科技有限公司">杭州盒马网络科技有限公司</div><div class="track"><div class="fill" style="width:17.2%"></div><span class="val" style="position:absolute;left:calc(17.2% + 8px);top:0;line-height:19px">428,000</span></div></div><div class="hbar-row"><div class="nm" title="广西华润万家生活超市有限公司">广西华润万家生活超市有限公司</div><div class="track"><div class="fill" style="width:12.7%"></div><span class="val" style="position:absolute;left:calc(12.7% + 8px);top:0;line-height:19px">316,000</span></div></div><div class="hbar-row"><div class="nm" title="四川舞东风超市连锁股份有限公司">四川舞东风超市连锁股份有限公司</div><div class="track"><div class="fill" style="width:8.6%"></div><span class="val" style="position:absolute;left:calc(8.6% + 8px);top:0;line-height:19px">214,000</span></div></div></div>
      <div class="hbar-axis"><div></div><div class="ticks" id="dbRetTicks"><span>0</span><span>437k</span><span>874k</span><span>1.31M</span><span>1.75M</span><span>2.18M</span></div></div>
    </div>

    <!-- ⑤ 商品 TOP10 -->
    <div class="st" style="margin:4px 0 0">商品 TOP10</div>
    <div class="tw">
      <table class="bt db-table">
        <thead><tr>
          <th style="width:60px">排名</th>
          <th>商品名称</th>
          <th class="num" style="width:130px">销售额（元）</th>
          <th class="num" style="width:130px">销售额占比（%）</th>
          <th class="num" style="width:120px">销售件数（件）</th>
          <th class="num" style="width:120px">优惠金额（元）</th>
        </tr></thead>
        <tbody id="dbSkuBody"><tr><td class="dim">1</td><td>特仑苏纯牛奶 250ml×12</td><td class="num" style="text-align:right">2,860,000</td><td class="num" style="text-align:right">27.25%<span class="sqbar"><i style="width:27%"></i></span></td><td class="num" style="text-align:right">16,400</td><td class="num" style="text-align:right">642,000</td></tr><tr><td class="dim">2</td><td>蒙牛纯甄酸奶 200g×12</td><td class="num" style="text-align:right">1,980,000</td><td class="num" style="text-align:right">18.87%<span class="sqbar"><i style="width:19%"></i></span></td><td class="num" style="text-align:right">13,800</td><td class="num" style="text-align:right">412,000</td></tr><tr><td class="dim">3</td><td>未来星儿童奶 190ml×12</td><td class="num" style="text-align:right">1,520,000</td><td class="num" style="text-align:right">14.48%<span class="sqbar"><i style="width:14%"></i></span></td><td class="num" style="text-align:right">9,600</td><td class="num" style="text-align:right">288,000</td></tr><tr><td class="dim">4</td><td>特仑苏 / 精选礼盒</td><td class="num" style="text-align:right">1,180,000</td><td class="num" style="text-align:right">11.24%<span class="sqbar"><i style="width:11%"></i></span></td><td class="num" style="text-align:right">4,200</td><td class="num" style="text-align:right">196,000</td></tr><tr><td class="dim">5</td><td>纯甄果粒礼盒装</td><td class="num" style="text-align:right">940,000</td><td class="num" style="text-align:right">8.96%<span class="sqbar"><i style="width:9%"></i></span></td><td class="num" style="text-align:right">3,800</td><td class="num" style="text-align:right">152,000</td></tr><tr><td class="dim">6</td><td>随变 / 蒂兰圣雪冰品</td><td class="num" style="text-align:right">638,000</td><td class="num" style="text-align:right">6.08%<span class="sqbar"><i style="width:6%"></i></span></td><td class="num" style="text-align:right">7,200</td><td class="num" style="text-align:right">86,000</td></tr><tr><td class="dim">7</td><td>蒙牛真果粒 250g×12</td><td class="num" style="text-align:right">482,000</td><td class="num" style="text-align:right">4.59%<span class="sqbar"><i style="width:5%"></i></span></td><td class="num" style="text-align:right">5,100</td><td class="num" style="text-align:right">64,000</td></tr><tr><td class="dim">8</td><td>蒙牛早餐奶 250ml×16</td><td class="num" style="text-align:right">396,000</td><td class="num" style="text-align:right">3.77%<span class="sqbar"><i style="width:4%"></i></span></td><td class="num" style="text-align:right">4,600</td><td class="num" style="text-align:right">52,000</td></tr><tr><td class="dim">9</td><td>冠益乳原味 100g×8</td><td class="num" style="text-align:right">284,000</td><td class="num" style="text-align:right">2.71%<span class="sqbar"><i style="width:3%"></i></span></td><td class="num" style="text-align:right">3,800</td><td class="num" style="text-align:right">38,000</td></tr><tr><td class="dim">10</td><td>优益C 活菌型 340ml</td><td class="num" style="text-align:right">214,000</td><td class="num" style="text-align:right">2.04%<span class="sqbar"><i style="width:2%"></i></span></td><td class="num" style="text-align:right">2,600</td><td class="num" style="text-align:right">29,000</td></tr></tbody>
      </table>
    </div>

    <!-- ⑥ 时段分析 -->
    <div class="st" style="margin:4px 0 0">时段分析</div>
    <div class="duo2">
      <div class="chart-box">
        <div class="chart-hd"><div class="t">销售额时段分布</div><div class="dim" style="font-size:11.4px">颜色越深表示该时段销售额越高</div></div>
        <div class="heat-wrap" id="dbHeat"><div class="heat"><div class="hl">周一</div><div class="cell" title="周一 0:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周一 1:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周一 2:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周一 3:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周一 4:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周一 5:00 · 相对热度 6" style="background:rgba(9,108,82,0.13)"></div><div class="cell" title="周一 6:00 · 相对热度 13" style="background:rgba(9,108,82,0.20)"></div><div class="cell" title="周一 7:00 · 相对热度 29" style="background:rgba(9,108,82,0.34)"></div><div class="cell" title="周一 8:00 · 相对热度 42" style="background:rgba(9,108,82,0.46)"></div><div class="cell" title="周一 9:00 · 相对热度 51" style="background:rgba(9,108,82,0.55)"></div><div class="cell" title="周一 10:00 · 相对热度 68" style="background:rgba(9,108,82,0.71)"></div><div class="cell" title="周一 11:00 · 相对热度 99" style="background:rgba(9,108,82,0.99)"></div><div class="cell" title="周一 12:00 · 相对热度 100" style="background:rgba(9,108,82,1.00)"></div><div class="cell" title="周一 13:00 · 相对热度 100" style="background:rgba(9,108,82,1.00)"></div><div class="cell" title="周一 14:00 · 相对热度 73" style="background:rgba(9,108,82,0.75)"></div><div class="cell" title="周一 15:00 · 相对热度 59" style="background:rgba(9,108,82,0.63)"></div><div class="cell" title="周一 16:00 · 相对热度 64" style="background:rgba(9,108,82,0.67)"></div><div class="cell" title="周一 17:00 · 相对热度 79" style="background:rgba(9,108,82,0.81)"></div><div class="cell" title="周一 18:00 · 相对热度 100" style="background:rgba(9,108,82,1.00)"></div><div class="cell" title="周一 19:00 · 相对热度 100" style="background:rgba(9,108,82,1.00)"></div><div class="cell" title="周一 20:00 · 相对热度 100" style="background:rgba(9,108,82,1.00)"></div><div class="cell" title="周一 21:00 · 相对热度 68" style="background:rgba(9,108,82,0.71)"></div><div class="cell" title="周一 22:00 · 相对热度 37" style="background:rgba(9,108,82,0.42)"></div><div class="cell" title="周一 23:00 · 相对热度 15" style="background:rgba(9,108,82,0.22)"></div><div class="hl">周日</div><div class="cell" title="周日 0:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周日 1:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周日 2:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周日 3:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周日 4:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周日 5:00 · 相对热度 6" style="background:rgba(9,108,82,0.13)"></div><div class="cell" title="周日 6:00 · 相对热度 14" style="background:rgba(9,108,82,0.21)"></div><div class="cell" title="周日 7:00 · 相对热度 31" style="background:rgba(9,108,82,0.36)"></div><div class="cell" title="周日 8:00 · 相对热度 45" style="background:rgba(9,108,82,0.49)"></div><div class="cell" title="周日 9:00 · 相对热度 54" style="background:rgba(9,108,82,0.58)"></div><div class="cell" title="周日 10:00 · 相对热度 73" style="background:rgba(9,108,82,0.75)"></div><div class="cell" title="周日 11:00 · 相对热度 100" style="background:rgba(9,108,82,1.00)"></div><div class="cell" title="周日 12:00 · 相对热度 100" style="background:rgba(9,108,82,1.00)"></div><div class="cell" title="周日 13:00 · 相对热度 100" style="background:rgba(9,108,82,1.00)"></div><div class="cell" title="周日 14:00 · 相对热度 78" style="background:rgba(9,108,82,0.80)"></div><div class="cell" title="周日 15:00 · 相对热度 64" style="background:rgba(9,108,82,0.67)"></div><div class="cell" title="周日 16:00 · 相对热度 68" style="background:rgba(9,108,82,0.71)"></div><div class="cell" title="周日 17:00 · 相对热度 85" style="background:rgba(9,108,82,0.86)"></div><div class="cell" title="周日 18:00 · 相对热度 100" style="background:rgba(9,108,82,1.00)"></div><div class="cell" title="周日 19:00 · 相对热度 100" style="background:rgba(9,108,82,1.00)"></div><div class="cell" title="周日 20:00 · 相对热度 100" style="background:rgba(9,108,82,1.00)"></div><div class="cell" title="周日 21:00 · 相对热度 73" style="background:rgba(9,108,82,0.75)"></div><div class="cell" title="周日 22:00 · 相对热度 40" style="background:rgba(9,108,82,0.45)"></div><div class="cell" title="周日 23:00 · 相对热度 17" style="background:rgba(9,108,82,0.23)"></div><div class="hl">周六</div><div class="cell" title="周六 0:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周六 1:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周六 2:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周六 3:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周六 4:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周六 5:00 · 相对热度 5" style="background:rgba(9,108,82,0.13)"></div><div class="cell" title="周六 6:00 · 相对热度 12" style="background:rgba(9,108,82,0.19)"></div><div class="cell" title="周六 7:00 · 相对热度 26" style="background:rgba(9,108,82,0.32)"></div><div class="cell" title="周六 8:00 · 相对热度 38" style="background:rgba(9,108,82,0.43)"></div><div class="cell" title="周六 9:00 · 相对热度 46" style="background:rgba(9,108,82,0.50)"></div><div class="cell" title="周六 10:00 · 相对热度 62" style="background:rgba(9,108,82,0.65)"></div><div class="cell" title="周六 11:00 · 相对热度 78" style="background:rgba(9,108,82,0.80)"></div><div class="cell" title="周六 12:00 · 相对热度 92" style="background:rgba(9,108,82,0.93)"></div><div class="cell" title="周六 13:00 · 相对热度 84" style="background:rgba(9,108,82,0.85)"></div><div class="cell" title="周六 14:00 · 相对热度 66" style="background:rgba(9,108,82,0.69)"></div><div class="cell" title="周六 15:00 · 相对热度 54" style="background:rgba(9,108,82,0.58)"></div><div class="cell" title="周六 16:00 · 相对热度 58" style="background:rgba(9,108,82,0.61)"></div><div class="cell" title="周六 17:00 · 相对热度 72" style="background:rgba(9,108,82,0.74)"></div><div class="cell" title="周六 18:00 · 相对热度 88" style="background:rgba(9,108,82,0.89)"></div><div class="cell" title="周六 19:00 · 相对热度 95" style="background:rgba(9,108,82,0.95)"></div><div class="cell" title="周六 20:00 · 相对热度 86" style="background:rgba(9,108,82,0.87)"></div><div class="cell" title="周六 21:00 · 相对热度 62" style="background:rgba(9,108,82,0.65)"></div><div class="cell" title="周六 22:00 · 相对热度 34" style="background:rgba(9,108,82,0.39)"></div><div class="cell" title="周六 23:00 · 相对热度 14" style="background:rgba(9,108,82,0.21)"></div><div class="hl">周五</div><div class="cell" title="周五 0:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周五 1:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周五 2:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周五 3:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周五 4:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周五 5:00 · 相对热度 4" style="background:rgba(9,108,82,0.12)"></div><div class="cell" title="周五 6:00 · 相对热度 11" style="background:rgba(9,108,82,0.18)"></div><div class="cell" title="周五 7:00 · 相对热度 23" style="background:rgba(9,108,82,0.29)"></div><div class="cell" title="周五 8:00 · 相对热度 33" style="background:rgba(9,108,82,0.39)"></div><div class="cell" title="周五 9:00 · 相对热度 40" style="background:rgba(9,108,82,0.45)"></div><div class="cell" title="周五 10:00 · 相对热度 55" style="background:rgba(9,108,82,0.58)"></div><div class="cell" title="周五 11:00 · 相对热度 69" style="background:rgba(9,108,82,0.71)"></div><div class="cell" title="周五 12:00 · 相对热度 81" style="background:rgba(9,108,82,0.82)"></div><div class="cell" title="周五 13:00 · 相对热度 74" style="background:rgba(9,108,82,0.76)"></div><div class="cell" title="周五 14:00 · 相对热度 58" style="background:rgba(9,108,82,0.61)"></div><div class="cell" title="周五 15:00 · 相对热度 48" style="background:rgba(9,108,82,0.52)"></div><div class="cell" title="周五 16:00 · 相对热度 51" style="background:rgba(9,108,82,0.55)"></div><div class="cell" title="周五 17:00 · 相对热度 63" style="background:rgba(9,108,82,0.66)"></div><div class="cell" title="周五 18:00 · 相对热度 77" style="background:rgba(9,108,82,0.79)"></div><div class="cell" title="周五 19:00 · 相对热度 84" style="background:rgba(9,108,82,0.85)"></div><div class="cell" title="周五 20:00 · 相对热度 76" style="background:rgba(9,108,82,0.78)"></div><div class="cell" title="周五 21:00 · 相对热度 55" style="background:rgba(9,108,82,0.58)"></div><div class="cell" title="周五 22:00 · 相对热度 30" style="background:rgba(9,108,82,0.36)"></div><div class="cell" title="周五 23:00 · 相对热度 12" style="background:rgba(9,108,82,0.19)"></div><div class="hl">周四</div><div class="cell" title="周四 0:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周四 1:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周四 2:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周四 3:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周四 4:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周四 5:00 · 相对热度 4" style="background:rgba(9,108,82,0.12)"></div><div class="cell" title="周四 6:00 · 相对热度 10" style="background:rgba(9,108,82,0.17)"></div><div class="cell" title="周四 7:00 · 相对热度 22" style="background:rgba(9,108,82,0.28)"></div><div class="cell" title="周四 8:00 · 相对热度 32" style="background:rgba(9,108,82,0.37)"></div><div class="cell" title="周四 9:00 · 相对热度 39" style="background:rgba(9,108,82,0.44)"></div><div class="cell" title="周四 10:00 · 相对热度 52" style="background:rgba(9,108,82,0.56)"></div><div class="cell" title="周四 11:00 · 相对热度 66" style="background:rgba(9,108,82,0.68)"></div><div class="cell" title="周四 12:00 · 相对热度 77" style="background:rgba(9,108,82,0.79)"></div><div class="cell" title="周四 13:00 · 相对热度 71" style="background:rgba(9,108,82,0.73)"></div><div class="cell" title="周四 14:00 · 相对热度 55" style="background:rgba(9,108,82,0.59)"></div><div class="cell" title="周四 15:00 · 相对热度 45" style="background:rgba(9,108,82,0.50)"></div><div class="cell" title="周四 16:00 · 相对热度 49" style="background:rgba(9,108,82,0.53)"></div><div class="cell" title="周四 17:00 · 相对热度 60" style="background:rgba(9,108,82,0.64)"></div><div class="cell" title="周四 18:00 · 相对热度 74" style="background:rgba(9,108,82,0.76)"></div><div class="cell" title="周四 19:00 · 相对热度 80" style="background:rgba(9,108,82,0.81)"></div><div class="cell" title="周四 20:00 · 相对热度 72" style="background:rgba(9,108,82,0.74)"></div><div class="cell" title="周四 21:00 · 相对热度 52" style="background:rgba(9,108,82,0.56)"></div><div class="cell" title="周四 22:00 · 相对热度 29" style="background:rgba(9,108,82,0.34)"></div><div class="cell" title="周四 23:00 · 相对热度 12" style="background:rgba(9,108,82,0.19)"></div><div class="hl">周三</div><div class="cell" title="周三 0:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周三 1:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周三 2:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周三 3:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周三 4:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周三 5:00 · 相对热度 4" style="background:rgba(9,108,82,0.12)"></div><div class="cell" title="周三 6:00 · 相对热度 10" style="background:rgba(9,108,82,0.17)"></div><div class="cell" title="周三 7:00 · 相对热度 21" style="background:rgba(9,108,82,0.28)"></div><div class="cell" title="周三 8:00 · 相对热度 31" style="background:rgba(9,108,82,0.37)"></div><div class="cell" title="周三 9:00 · 相对热度 38" style="background:rgba(9,108,82,0.43)"></div><div class="cell" title="周三 10:00 · 相对热度 51" style="background:rgba(9,108,82,0.55)"></div><div class="cell" title="周三 11:00 · 相对热度 64" style="background:rgba(9,108,82,0.67)"></div><div class="cell" title="周三 12:00 · 相对热度 75" style="background:rgba(9,108,82,0.77)"></div><div class="cell" title="周三 13:00 · 相对热度 69" style="background:rgba(9,108,82,0.71)"></div><div class="cell" title="周三 14:00 · 相对热度 54" style="background:rgba(9,108,82,0.58)"></div><div class="cell" title="周三 15:00 · 相对热度 44" style="background:rgba(9,108,82,0.49)"></div><div class="cell" title="周三 16:00 · 相对热度 48" style="background:rgba(9,108,82,0.52)"></div><div class="cell" title="周三 17:00 · 相对热度 59" style="background:rgba(9,108,82,0.62)"></div><div class="cell" title="周三 18:00 · 相对热度 72" style="background:rgba(9,108,82,0.74)"></div><div class="cell" title="周三 19:00 · 相对热度 78" style="background:rgba(9,108,82,0.80)"></div><div class="cell" title="周三 20:00 · 相对热度 71" style="background:rgba(9,108,82,0.73)"></div><div class="cell" title="周三 21:00 · 相对热度 51" style="background:rgba(9,108,82,0.55)"></div><div class="cell" title="周三 22:00 · 相对热度 28" style="background:rgba(9,108,82,0.34)"></div><div class="cell" title="周三 23:00 · 相对热度 11" style="background:rgba(9,108,82,0.19)"></div><div class="hl">周二</div><div class="cell" title="周二 0:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周二 1:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周二 2:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周二 3:00 · 相对热度 1" style="background:rgba(9,108,82,0.09)"></div><div class="cell" title="周二 4:00 · 相对热度 2" style="background:rgba(9,108,82,0.10)"></div><div class="cell" title="周二 5:00 · 相对热度 4" style="background:rgba(9,108,82,0.12)"></div><div class="cell" title="周二 6:00 · 相对热度 10" style="background:rgba(9,108,82,0.17)"></div><div class="cell" title="周二 7:00 · 相对热度 22" style="background:rgba(9,108,82,0.29)"></div><div class="cell" title="周二 8:00 · 相对热度 33" style="background:rgba(9,108,82,0.38)"></div><div class="cell" title="周二 9:00 · 相对热度 40" style="background:rgba(9,108,82,0.44)"></div><div class="cell" title="周二 10:00 · 相对热度 53" style="background:rgba(9,108,82,0.57)"></div><div class="cell" title="周二 11:00 · 相对热度 67" style="background:rgba(9,108,82,0.70)"></div><div class="cell" title="周二 12:00 · 相对热度 79" style="background:rgba(9,108,82,0.81)"></div><div class="cell" title="周二 13:00 · 相对热度 72" style="background:rgba(9,108,82,0.74)"></div><div class="cell" title="周二 14:00 · 相对热度 57" style="background:rgba(9,108,82,0.60)"></div><div class="cell" title="周二 15:00 · 相对热度 46" style="background:rgba(9,108,82,0.51)"></div><div class="cell" title="周二 16:00 · 相对热度 50" style="background:rgba(9,108,82,0.54)"></div><div class="cell" title="周二 17:00 · 相对热度 62" style="background:rgba(9,108,82,0.65)"></div><div class="cell" title="周二 18:00 · 相对热度 76" style="background:rgba(9,108,82,0.78)"></div><div class="cell" title="周二 19:00 · 相对热度 82" style="background:rgba(9,108,82,0.83)"></div><div class="cell" title="周二 20:00 · 相对热度 74" style="background:rgba(9,108,82,0.76)"></div><div class="cell" title="周二 21:00 · 相对热度 53" style="background:rgba(9,108,82,0.57)"></div><div class="cell" title="周二 22:00 · 相对热度 29" style="background:rgba(9,108,82,0.35)"></div><div class="cell" title="周二 23:00 · 相对热度 12" style="background:rgba(9,108,82,0.19)"></div></div><div class="hx"><div class="hx-in"><span style="left:2.08%">0</span><span style="left:27.08%">6</span><span style="left:52.08%">12</span><span style="left:77.08%">18</span></div></div></div>
      </div>
      <div class="chart-box">
        <div class="chart-hd"><div class="t">销售额周内占比</div></div>
        <div class="hbar-list" id="dbWeekList"><div class="hbar-row" style="grid-template-columns:48px 1fr"><div class="nm" style="text-align:right">周一</div><div class="track"><div class="fill" style="width:38.2%"></div><span class="val" style="position:absolute;left:calc(38.2% + 8px);top:0;line-height:19px">10.8%</span></div></div><div class="hbar-row" style="grid-template-columns:48px 1fr"><div class="nm" style="text-align:right">周二</div><div class="track"><div class="fill" style="width:33.2%"></div><span class="val" style="position:absolute;left:calc(33.2% + 8px);top:0;line-height:19px">9.4%</span></div></div><div class="hbar-row" style="grid-template-columns:48px 1fr"><div class="nm" style="text-align:right">周三</div><div class="track"><div class="fill" style="width:34.6%"></div><span class="val" style="position:absolute;left:calc(34.6% + 8px);top:0;line-height:19px">9.8%</span></div></div><div class="hbar-row" style="grid-template-columns:48px 1fr"><div class="nm" style="text-align:right">周四</div><div class="track"><div class="fill" style="width:39.6%"></div><span class="val" style="position:absolute;left:calc(39.6% + 8px);top:0;line-height:19px">11.2%</span></div></div><div class="hbar-row" style="grid-template-columns:48px 1fr"><div class="nm" style="text-align:right">周五</div><div class="track"><div class="fill" style="width:52.3%"></div><span class="val" style="position:absolute;left:calc(52.3% + 8px);top:0;line-height:19px">14.8%</span></div></div><div class="hbar-row" style="grid-template-columns:48px 1fr"><div class="nm" style="text-align:right">周六</div><div class="track"><div class="fill" style="width:82.0%"></div><span class="val" style="position:absolute;left:calc(82.0% + 8px);top:0;line-height:19px">23.2%</span></div></div><div class="hbar-row" style="grid-template-columns:48px 1fr"><div class="nm" style="text-align:right">周日</div><div class="track"><div class="fill" style="width:73.5%"></div><span class="val" style="position:absolute;left:calc(73.5% + 8px);top:0;line-height:19px">20.8%</span></div></div></div>
      </div>
    </div>

  </div>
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
