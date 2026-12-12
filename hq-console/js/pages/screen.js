/* =============================================================================
 * pages/screen.js — 数据大屏（宣传展示 / 录屏素材）
 *
 * 客户 2026-12-11 面聊的核心诉求（原话）：
 *   「一定要做成大字大图，抢占视觉的注意力，让人一眼就看出这个地儿真的
 *     有我要展示的东西」「不用考虑到底是不是好用，就纯为了宣传展示」
 *
 * 三个视角对应客户说的三类看数据的人：
 *   ① 中心总    全局统揽、AI 问答、钉钉推送          → 集团视角
 *   ② 大区总    分系统、分活动费用进度、可运营用户数   → 大区视角
 *   ③ 直营/UBA  分市、分系统、分门店、分导购          → 单元视角
 *
 * 数据全部来自 data/org.js 的演示体量，可随视角切换重算。
 * ========================================================================== */

var SCR_VIEW = 'grp';      /* grp | bu | rg | un */
var SCR_BU   = 'BU01';     /* 当前事业部 */
var SCR_RG   = 'RG01';     /* 当前大区 */
var SCR_UN   = 'UN01';     /* 当前单元 */

/* ---------- 当前视角对应的数据范围 ---------- */
function scrScope(){
  if(SCR_VIEW === 'un') return { bu:orgRegion(orgUnit(SCR_UN).rg).bu, rg:orgUnit(SCR_UN).rg, un:SCR_UN };
  if(SCR_VIEW === 'rg') return { bu:SCR_BU, rg:SCR_RG };
  if(SCR_VIEW === 'bu') return { bu:SCR_BU };
  return {};   /* grp：全平台，不做任何过滤 */
}

function scrRows(){ return orgRowsOf(scrScope()); }

function scrTitle(){
  if(SCR_VIEW === 'grp') return { main:'蒙牛集团', sub:'全局统揽 · 全事业部' };
  if(SCR_VIEW === 'un'){
    var un = orgUnit(SCR_UN);
    return { main: un ? un.name : '—', sub: un ? (un.type + ' · ' + un.city) : '' };
  }
  if(SCR_VIEW === 'rg'){
    var rg = orgRegion(SCR_RG);
    var bu = rg ? orgBu(rg.bu) : null;
    return { main: rg ? rg.name : '—', sub: bu ? bu.name : '' };
  }
  var b = orgBu(SCR_BU);
  return { main: b ? b.name : '—', sub: '全区域 · 全系统' };
}

/* ---------- 数字格式化（大屏专用：万 / 亿 缩写，保留视觉冲击） ---------- */
function scrNum(v, kind){
  var n = Number(v) || 0;
  if(kind === 'money'){
    if(n >= 100000000) return { pre:'¥', main:(n / 100000000).toFixed(2), suf:'亿' };
    if(n >= 10000)     return { pre:'¥', main:(n / 10000).toFixed(1), suf:'万' };
    return { pre:'¥', main:n.toLocaleString('en-US'), suf:'' };
  }
  if(n >= 10000) return { pre:'', main:(n / 10000).toFixed(1), suf:'万' };
  return { pre:'', main:n.toLocaleString('en-US'), suf:'' };
}

/* ---------- ① 核心指标：1 主角 + 4 次级 ----------
 * 大厂驾驶舱的通行做法是不五等分：留一个绝对主指标撑住画面重心，
 * 其余降级。数字与单位拆成两个行内块，靠 flex 基线对齐。
 * ------------------------------------------------------------------- */
function scrKpis(){
  var r = orgRoll(scrRows());
  var g = scrNum(r.gmv, 'money');
  var f = scrNum(r.fee, 'money');
  var m = scrNum(r.newM);

  return [
    { hero:true, lb:'带动销售额', tag:'GMV', cur:g.pre, main:g.main, suf:g.suf,
      d:'32.8%', m:'同比  每 1 元券成本带来 ' + (r.roi || 0).toFixed(1) + ' 元' },

    { lb:'已用费用', tag:'费用', cur:f.pre, main:f.main, suf:f.suf,
      d:'18.4%', m:'较上周期' },

    { lb:'核销订单', tag:'笔', cur:'', main:(r.ord || 0).toLocaleString('en-US'), suf:'',
      d:'27.1%', m:'同比增长' },

    { lb:'会员拉新', tag:'人', cur:'', main:m.main, suf:m.suf,
      d:'41.6%', m:'新客占比 24.3%' },

    { lb:'投放 ROI', tag:'倍', cur:'', main:(r.roi || 0).toFixed(1), suf:'',
      d:'2.3', m:'每 1 元券成本' }
  ];
}

function renderScrKpis(){
  var box = document.getElementById('scrHero'); if(!box) return;
  box.innerHTML = scrKpis().map(function(k){
    return '<div class="kpi-c' + (k.hero ? ' hero' : '') + '">'
      + '<div class="kpi-l">' + pnEsc(k.lb) + (k.tag ? '<span class="tag">' + pnEsc(k.tag) + '</span>' : '') + '</div>'
      + '<div class="kpi-num">'
      +   (k.cur ? '<span class="kpi-cur">' + pnEsc(k.cur) + '</span>' : '')
      +   '<span class="kpi-n">' + k.main + '</span>'
      +   (k.suf ? '<span class="kpi-u">' + pnEsc(k.suf) + '</span>' : '')
      + '</div>'
      + '<div class="kpi-d"><i></i>' + pnEsc(k.d) + '</div>'
      + (k.m ? '<div class="kpi-m">' + pnEsc(k.m) + '</div>' : '')
      + '</div>';
  }).join('');
}

/* ---------- ② 费用在线：环形进度 + 三项数字 ---------- */
function renderScrFee(){
  var box = document.getElementById('scrFee'); if(!box) return;
  var r = orgRoll(scrRows());
  var pct = r.feeP || 0;
  var C = 2 * Math.PI * 78;

  var ring = '<div class="scr-ring">'
    + '<svg viewBox="0 0 176 176" role="img" aria-label="费用使用进度">'
    + '<circle cx="88" cy="88" r="78" fill="none" stroke="#EDF4F1" stroke-width="16"/>'
    + '<circle cx="88" cy="88" r="78" fill="none" stroke="#096C52" stroke-width="16"'
    + ' stroke-linecap="round" stroke-dasharray="' + (C * pct).toFixed(1) + ' ' + C.toFixed(1) + '"/>'
    + '</svg>'
    + '<div class="ctr"><b>' + (pct * 100).toFixed(0) + '<small>%</small></b><span>费用使用进度</span></div>'
    + '</div>';

  var f = scrNum(r.fee, 'money');
  var t = scrNum(r.feeT, 'money');
  var left = scrNum(Math.max(0, r.feeT - r.fee), 'money');

  /* 货币符号与「万」分开放，各自有自己的字号，不挤在数字里 */
  function row(label, o){
    return '<div class="scr-feerow"><span class="k">' + label + '</span>'
      + '<span class="v">'
      +   (o.pre ? '<span class="cur">' + o.pre + '</span>' : '')
      +   '<span class="num">' + o.main + '</span>'
      +   (o.suf ? '<span class="u">' + o.suf + '</span>' : '')
      + '</span></div>';
  }

  var list = '<div class="scr-feelist">'
    + row('费用目标', t)
    + row('已使用', f)
    + row('剩余可用', left)
    + '</div>';

  box.innerHTML = '<div class="scr-fee">' + ring + list + '</div>';
}

/* ---------- ③ 用户在线 ---------- */
function renderScrUser(){
  var box = document.getElementById('scrUser'); if(!box) return;
  var r = orgRoll(scrRows());

  var u1 = scrNum(r.mem);
  var u2 = scrNum(r.user);
  var u3 = scrNum(r.newM);
  /* 新老会员占比以「会员总数」为分母，拉新量大时容易失真，这里按实际拆 */
  var realNew = Math.min(r.newM || 0, r.mem || 0);

  var h = '<div class="scr-user">'
    + '<div class="u-i"><div class="k">会员总数</div><div class="v">' + u1.main + (u1.suf ? '<small>' + u1.suf + '</small>' : '') + '</div></div>'
    + '<div class="u-i"><div class="k">可运营用户</div><div class="v">' + u2.main + (u2.suf ? '<small>' + u2.suf + '</small>' : '') + '</div></div>'
    + '<div class="u-i"><div class="k">本期拉新</div><div class="v">' + u3.main + (u3.suf ? '<small>' + u3.suf + '</small>' : '') + '</div></div>'
    + '</div>';

  /* 新老会员：条不写字，数值一律走下方图例，避免小比例时文字被压扁 */
  var newPct = r.mem > 0 ? Math.min(100, realNew / r.mem * 100) : 7.6;
  var oldPct = 100 - newPct;
  h += '<div class="scr-split">'
    + '<div class="bar">'
    +   '<i class="b1" style="flex:0 0 ' + Math.max(1.5, newPct).toFixed(1) + '%"></i>'
    +   '<i class="b2" style="flex:1"></i>'
    + '</div>'
    + '<div class="lg">'
    +   '<span><i style="background:#096C52"></i>本期新会员 <b>' + (realNew || 0).toLocaleString('en-US') + '</b> 人 · <b>' + newPct.toFixed(1) + '%</b></span>'
    +   '<span><i style="background:#CDE1DC"></i>存量会员 <b>' + Math.max(0, (r.mem || 0) - realNew).toLocaleString('en-US') + '</b> 人 · <b>' + oldPct.toFixed(1) + '%</b></span>'
    + '</div>'
    + '</div>';

  box.innerHTML = h;
}

/* ---------- ④ 组织透视：五级链路 + 下级排行 ---------- */
function renderScrOrg(){
  var box = document.getElementById('scrOrg'); if(!box) return;
  var scope = scrScope();
  var bu = orgBu(scope.bu);
  var rg = scope.rg ? orgRegion(scope.rg) : null;
  var un = scope.un ? orgUnit(scope.un) : null;

  var regions = orgRegionsOf(scope.bu);
  var units = scope.rg ? orgUnitsOf(scope.rg) : [];
  var sysUsed = {};
  scrRows().forEach(function(r){ sysUsed[r.sy] = (sysUsed[r.sy] || 0) + r.gmv; });
  var sysN = Object.keys(sysUsed).length;
  var actN = orgActs().length;

  /* 五级链路：已定位的层级显示名称（实心），未定位的显示该范围的汇总
   * 注意：不能简单显示「0 个」——事业部视角下没选大区时，下级单元要按
   * 整个事业部统计，而不是空。 */
  function nodeCell(label, curName, cnt, unit){
    var body;
    if(curName){
      body = '<div class="n">' + pnEsc(curName) + '</div>';
    } else if(cnt > 0){
      body = '<div class="n">' + cnt + '<small>' + unit + '</small></div>';
    } else {
      body = '<div class="n" style="color:var(--ink-20)">—</div>';
    }
    return '<div class="scr-flow-n' + (curName ? ' cur' : '') + '">'
      + '<div class="t">' + label + '</div>' + body + '</div>';
  }

  /* 按当前范围算出「下级大区 / 单元 / 系统 / 活动」的实际数量 */
  var scopeRegions = scope.bu ? orgRegionsOf(scope.bu) : ORG_REGION;
  var scopeUnits = scope.rg
    ? orgUnitsOf(scope.rg)
    : scopeRegions.reduce(function(a, g){ return a.concat(orgUnitsOf(g.id)); }, []);
  var scopedActs = {};
  scrRows().forEach(function(r){ scopedActs[r.act] = 1; });
  var scopedActN = Object.keys(scopedActs).length;

  var flow = '<div class="scr-orgflow">'
    + nodeCell('事业部', bu ? bu.short : '(全部)', 0, '')
    + '<div class="scr-flow-arrow"></div>'
    + nodeCell('大区', rg ? rg.name : '', rg ? 0 : scopeRegions.length, '个')
    + '<div class="scr-flow-arrow"></div>'
    + nodeCell('分子公司 / UBA', un ? un.name : '', un ? 0 : scopeUnits.length, '个')
    + '<div class="scr-flow-arrow"></div>'
    + nodeCell('零售系统', '', sysN, '个')
    + '<div class="scr-flow-arrow"></div>'
    + nodeCell('活动', '', scopedActN, '档')
    + '</div>';

  /* 下级排行：按当前视角决定排的是「大区」还是「单元」还是「系统」 */
  var items = [];
  if(SCR_VIEW === 'grp'){
    /* 集团视角：排各大区贡献（跨事业部） */
    ORG_REGION.forEach(function(g){
      var s = orgRoll(orgRowsOf({ rg:g.id }));
      items.push({ n:g.name, v:s.gmv, fee:s.fee, roi:s.roi, tag:(orgBu(g.bu) || {}).short });
    });
  } else if(SCR_VIEW === 'bu'){
    regions.forEach(function(g){
      var s = orgRoll(orgRowsOf({ bu:scope.bu, rg:g.id }));
      items.push({ n:g.name, v:s.gmv, fee:s.fee, roi:s.roi });
    });
  } else if(SCR_VIEW === 'rg'){
    units.forEach(function(u){
      var s = orgRoll(orgRowsOf({ rg:scope.rg, un:u.id }));
      items.push({ n:u.name, v:s.gmv, fee:s.fee, roi:s.roi, tag:u.type });
    });
  } else {
    var bySys = {};
    scrRows().forEach(function(r){
      if(!bySys[r.sy]) bySys[r.sy] = { name:(orgSys(r.sy) || {}).name || r.sy, gmv:0, fee:0 };
      bySys[r.sy].gmv += r.gmv; bySys[r.sy].fee += r.fee;
    });
    Object.keys(bySys).forEach(function(k){
      var s = bySys[k];
      items.push({ n:s.name, v:s.gmv, fee:s.fee, roi:s.fee > 0 ? s.gmv / s.fee : 0 });
    });
  }
  items.sort(function(a, b){ return b.v - a.v; });
  var maxV = items.length ? items[0].v || 1 : 1;

  var bars = '<div class="scr-bars">';
  (SCR_REC ? items.slice(0, 3) : items).forEach(function(it, i){
    var w = (it.v / maxV * 100).toFixed(1);
    bars += '<div class="scr-bar">'
      + '<div class="nm">' + pnEsc(it.n) + '</div>'
      + '<div class="tk"><div class="fl' + (i > 0 ? ' alt' : '') + '" style="width:' + w + '%"></div></div>'
      + '<div class="vv">' + (function(o){ return o.pre + o.main + (o.suf ? '<small>' + o.suf + '</small>' : ''); })(scrNum(it.v, 'money')) + '</div>'
      + '</div>';
  });
  bars += '</div>';

  var label = SCR_VIEW === 'grp' ? '各大区带动销售额' : (SCR_VIEW === 'bu' ? '各大区带动销售额' : (SCR_VIEW === 'rg' ? '各业务单元带动销售额' : '各零售系统带动销售额'));

  box.innerHTML = '<div class="scr-card">'
    + '<div class="scr-card-hd"><h3>组织透视</h3>'
    + '<span class="tip">' + label + '</span></div>'
    + flow + bars
    + '</div>';
}

/* ---------- ⑤ 发券渠道构成 ---------- */
function renderScrChan(){
  var box = document.getElementById('scrChan'); if(!box) return;
  var r = orgRoll(scrRows());

  /* 演示占比：以当前范围总量为基数，按固定结构拆 */
  var parts = [
    { n:'品牌小程序', p:0.58, c:'#096C52' },
    { n:'线下扫码',   p:0.24, c:'#3A8975' },
    { n:'公众号',     p:0.12, c:'#609C0C' },
    { n:'社群分享',   p:0.06, c:'#9F8E5D' }
  ];

  var sG = scrNum(r.gmv, 'money');
  var R = 62, CX = 84, CY = 84, C = 2 * Math.PI * R;
  var acc = 0;
  var segs = '';
  parts.forEach(function(x){
    var len = C * x.p;
    segs += '<circle cx="' + CX + '" cy="' + CY + '" r="' + R + '" fill="none"'
      + ' stroke="' + x.c + '" stroke-width="22"'
      + ' stroke-dasharray="' + (len - 2.5).toFixed(2) + ' ' + (C - len + 2.5).toFixed(2) + '"'
      + ' stroke-dashoffset="' + (-acc).toFixed(2) + '"/>';
    acc += len;
  });

  var h = '<div class="scr-chan">'
    + '<div class="ringbox">'
    + '<svg viewBox="0 0 168 168" role="img" aria-label="发券渠道构成">' + segs + '</svg>'
    + '<div class="ctr"><b>' + sG.main + (sG.suf ? '<small>' + sG.suf + '</small>' : '') + '</b><span>带动销售额</span></div>'
    + '</div>'
    + '<div class="lg">';
  parts.forEach(function(x){
    h += '<div><i style="background:' + x.c + '"></i><span>' + x.n + '</span>'
      + '<em>' + (x.p * 100).toFixed(0) + '%</em></div>';
  });
  h += '</div></div>';

  box.innerHTML = '<div class="scr-card">'
    + '<div class="scr-card-hd"><h3>发券渠道</h3><span class="tip">微信生态全域</span></div>'
    + h + '</div>';
}

/* ---------- ⑥ 门店 TOP / 导购 TOP ---------- */
function scrRankHtml(list, unitTxt){
  var h = '<div class="scr-rank">';
  list.slice(0, SCR_REC ? 3 : 6).forEach(function(x, i){
    var sR = scrNum(x.v, 'money');
    h += '<div class="scr-rank-i">'
      + '<div class="no">' + (i + 1) + '</div>'
      + '<div class="nm">' + pnEsc(x.name) + '<small>' + pnEsc(x.sub || '') + '</small></div>'
      + '<div class="vv">' + sR.pre + sR.main + (sR.suf ? '<small>' + sR.suf + '</small>' : '') + '</div>'
      + '</div>';
  });
  h += '</div>';
  return h;
}

/** 按当前视角过滤门店 / 导购 / 城市：视角越小，榜单越聚焦 */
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
  var storeBox = document.getElementById('scrStore');
  if(storeBox){
    var stores = ORG_STORE.filter(function(s){ return scrMatchUn(s.un); }).map(function(s){
      return { name:s.name, sub:s.sys + ' · ' + s.ord.toLocaleString('en-US') + ' 笔', v:s.gmv };
    }).sort(function(a, b){ return b.v - a.v; });
    storeBox.innerHTML = '<div class="scr-card">'
      + '<div class="scr-card-hd"><h3>门店 TOP</h3><span class="tip">分门店销售</span></div>'
      + (stores.length ? scrRankHtml(stores) : '<div class="scr-empty" style="padding:36px 10px">当前范围暂无门店数据</div>')
      + '</div>';
  }

  var guideBox = document.getElementById('scrGuide');
  if(guideBox){
    var guides = ORG_GUIDE.filter(function(g){ return scrMatchUn(g.un); }).map(function(g){
      return { name:g.name, sub:g.store + ' · 拉新 ' + g.newM, v:g.gmv };
    }).sort(function(a, b){ return b.v - a.v; });
    guideBox.innerHTML = '<div class="scr-card">'
      + '<div class="scr-card-hd"><h3>导购 TOP</h3><span class="tip">横向通晒</span></div>'
      + (guides.length ? scrRankHtml(guides) : '<div class="scr-empty" style="padding:36px 10px">当前范围暂无导购数据</div>')
      + '</div>';
  }
}

/* ---------- 头部（视角由成员角色决定，不做页签切换） ---------- */
var SCR_ROLE_SET = false;
function scrApplyRole(){
  var r = (typeof mnViewRole === 'function') ? mnViewRole() : 'center';
  SCR_VIEW = r === 'center' ? 'grp' : (r === 'region' ? 'rg' : 'un');
  SCR_ROLE_SET = true;
  if(typeof renderScrAll === 'function') renderScrAll();
}
function scrSwitch(v){ SCR_VIEW = v; renderScrAll(); }

function scrPickBu(id){ SCR_BU = id; var rs = orgRegionsOf(id); if(rs[0]) SCR_RG = rs[0].id; var us = orgUnitsOf(SCR_RG); if(us[0]) SCR_UN = us[0].id; renderScrAll(); }
function scrPickRg(id){ SCR_RG = id; var us = orgUnitsOf(id); if(us[0]) SCR_UN = us[0].id; renderScrAll(); }
function scrPickUn(id){ SCR_UN = id; renderScrAll(); }

function renderScrHead(){
  var box = document.getElementById('scrHead'); if(!box) return;
  var t = scrTitle();



  var sel = '';
  if(SCR_VIEW === 'grp'){
    sel = '<span class="mut" style="font-size:11.8px">全事业部 · 全大区 · 全系统</span>';
  } else if(SCR_VIEW === 'bu'){
    sel = '<select class="inp" style="max-width:190px" onchange="scrPickBu(this.value)">'
      + ORG_BU.map(function(b){ return '<option value="' + b.id + '"' + (b.id === SCR_BU ? ' selected' : '') + '>' + pnEsc(b.name) + '</option>'; }).join('')
      + '</select>';
  } else if(SCR_VIEW === 'rg'){
    sel = '<select class="inp" style="max-width:150px" onchange="scrPickBu(this.value)">'
      + ORG_BU.map(function(b){ return '<option value="' + b.id + '"' + (b.id === SCR_BU ? ' selected' : '') + '>' + pnEsc(b.short) + '</option>'; }).join('')
      + '</select>'
      + '<select class="inp" style="max-width:170px" onchange="scrPickRg(this.value)">'
      + orgRegionsOf(SCR_BU).map(function(g){ return '<option value="' + g.id + '"' + (g.id === SCR_RG ? ' selected' : '') + '>' + pnEsc(g.name) + '</option>'; }).join('')
      + '</select>';
  } else {
    sel = '<select class="inp" style="max-width:150px" onchange="scrPickRg(this.value)">'
      + ORG_REGION.map(function(g){ return '<option value="' + g.id + '"' + (g.id === SCR_RG ? ' selected' : '') + '>' + pnEsc(g.name) + '</option>'; }).join('')
      + '</select>'
      + '<select class="inp" style="max-width:180px" onchange="scrPickUn(this.value)">'
      + orgUnitsOf(SCR_RG).map(function(u){ return '<option value="' + u.id + '"' + (u.id === SCR_UN ? ' selected' : '') + '>' + pnEsc(u.name) + '</option>'; }).join('')
      + '</select>';
  }

  box.innerHTML = '<div class="scr-head">'
    + '<div class="scr-title"><h2>' + pnEsc(t.main) + '</h2><span class="sub">' + pnEsc(t.sub) + ' · 活动数据大屏</span></div>'
    + '<div class="scr-head-r">'
    +   '<span class="scr-live"><i></i>演示全期 · T+1 口径</span>'
    +   sel
    +   '<button class="btn btn-o btn-xs scr-detail-btn" onclick="scrOpenBoard()">查看明细</button>'
    + '</div>'
    + '</div>';
}

function scrOpenBoard(){
  var scope = scrScope();
  DB_ORG = Object.assign({bu:'', rg:'', un:'', sy:'', act:''}, scope);
  go('v-board');
}

/* 独立录屏布局，使用视口网格容纳现有指标。 */
var SCR_REC = false;

function scrRecEnter(){
  if(SCR_REC) return;
  SCR_REC = true;
  document.body.classList.add('scr-rec');
  renderScrOrg();
  renderScrRank();
  var exit = document.createElement('button');
  exit.id = 'scrRecExit';
  exit.className = 'scr-rec-exit';
  exit.textContent = '退出录屏 · Esc';
  exit.onclick = scrRecExit;
  document.body.appendChild(exit);
  document.addEventListener('keydown', scrRecKey);
}

function scrRecExit(){
  if(!SCR_REC) return;
  SCR_REC = false;
  document.body.classList.remove('scr-rec');
  document.removeEventListener('keydown', scrRecKey);
  document.getElementById('scrRecExit')?.remove();
  renderScrOrg();
  renderScrRank();
}

function scrRecKey(e){
  if(e.key === 'Escape') scrRecExit();
}

/* ---------- 汇总渲染 ---------- */
function renderScrAll(){
  if(!SCR_ROLE_SET && typeof mnViewRole === 'function'){
    var r = mnViewRole();
    SCR_VIEW = r === 'center' ? 'grp' : (r === 'region' ? 'rg' : 'un');
    SCR_ROLE_SET = true;
  }
  try{ renderScrHead(); }catch(e){}
  try{ renderScrKpis(); }catch(e){}
  try{ renderScrFee(); }catch(e){}
  try{ renderScrUser(); }catch(e){}
  try{ renderScrOrg(); }catch(e){}
  try{ renderScrChan(); }catch(e){}
  try{ renderScrRank(); }catch(e){}
}

/* ---------- 模板 ---------- */
function tplPagescreen(){
  return `<div class="view" id="v-screen">
  <div id="scrHead"></div>
  <div class="scr-kpi" id="scrHero"></div>
  <div class="scr-duo">
    <div class="scr-card">
      <div class="scr-card-hd"><h3>费用在线</h3><span class="tip">费用直达终端用户</span></div>
      <div id="scrFee"></div>
    </div>
    <div class="scr-card">
      <div class="scr-card-hd"><h3>用户在线</h3><span class="tip">终端用户来自终端并作用于终端</span></div>
      <div id="scrUser"></div>
    </div>
  </div>
  <div class="scr-org" id="scrOrg"></div>
  <div class="scr-tri">
    <div id="scrChan"></div>
    <div id="scrStore"></div>
    <div id="scrGuide"></div>
  </div>
  <div class="scr-foot">
    <span>数据源：微信支付 T+1 回传的发券 / 核销 / 订单明细，按<b>事业部 → 大区 → 分子公司 / UBA → 系统 → 活动</b>五级穿透</span>
    <span>促销优惠仅基于个人展示，<b>终端不破价</b>，维护品牌形象及价格定位</span>
  </div>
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
