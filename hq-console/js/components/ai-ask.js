/* =============================================================================
 * components/ai-ask.js — AI 问答（工作台 + 数据看板共用同一套组件与口径）
 *
 * 客户诉求（2026-12-11 面聊）：老板没时间翻报表，直接问「哪个活动销售怎么样」，
 * 系统识别活动后直接给数。本轮按 UI-01 复核补齐：
 *   ① 识别到的活动 / 组织 / 日期 = 可见的「范围标签」，不是隐含状态；
 *   ② 追问默认沿用上一轮已确认的范围，只有用户明确换范围才更新；
 *   ③ 未匹配到组织、或日期超出演示覆盖范围时先澄清，**禁止静默放大到全平台**；
 *   ④ 同一会话保留用户问题与历史回答，不覆盖上一条；
 *   ⑤ 回答结构 = 结论与关键数字 → 统计范围与数据来源 → 明细或继续追问；
 *   ⑥ 规则匹配、模拟等待、假数据都在界面上标为「演示」。
 * ========================================================================== */

var AI_STATE = {};

/* 每个宿主最多 3 条真实业务示例 */
var AI_CHIPS = {
  home:  ['双节常温奶满减费用用了多少', '各活动销售额排名', '哪个大区拉新最好'],
  board: ['双节常温奶满减费用用了多少', '再按大区拆一下', '各活动销售额排名']
};

/* 演示数据覆盖的核销日期范围（与 data/org.js、看板口径一致） */
var AI_DATE_RANGE = { from:'2026-12-20', to:'2027-01-16', label:'2026-12-20 ~ 2027-01-16' };

/* 查询条件六元组：活动 / 组织（大区·系统）/ 日期 / 指标 / 拆分维度
 *   追问时只改「用户本轮明确提及」的项，其余沿用上一轮（活动与指标都继承）。 */
function aiNewScope(){
  return { act:'', rg:'', sy:'', date:'', metric:'', dim:'', dateGranularity:'' };
}

function aiState(key){
  if(!AI_STATE[key]) AI_STATE[key] = { q:'', scope:aiNewScope(), log:[], pending:false };
  return AI_STATE[key];
}

/* ---------------------------------------------------------------- 渲染 */
function aiAskRender(hostId, opts){
  var host = document.getElementById(hostId);
  if(!host) return;
  opts = opts || {};
  host.dataset.aiKey = opts.stateKey || hostId;
  host.dataset.aiChips = opts.chips || 'board';
  aiPaint(hostId);
}

function aiPaint(hostId){
  var host = document.getElementById(hostId);
  if(!host) return;
  var key = host.dataset.aiKey || hostId;
  var st = aiState(key);
  var chips = AI_CHIPS[host.dataset.aiChips || 'board'] || AI_CHIPS.board;
  var scopeChips = aiScopeChips(st.scope);

  var h = '<div class="aia">'
    + '<div class="aia-hd">'
    +   '<div class="aia-t"><span class="aia-badge">AI</span>问一句，直接看数</div>'
    +   '<span class="aia-demo">演示：规则匹配 + 本地模拟检索，数据为演示假数</span>'
    + '</div>'
    + (scopeChips
        ? '<div class="aia-scope"><span class="aia-lb">当前范围</span>' + scopeChips
          + '<a class="aia-clear" onclick="aiAskClearScope(\'' + key + '\',\'' + hostId + '\')">清除范围</a></div>'
        : '')
    + '<div class="aia-inp">'
    +   '<input class="inp" id="' + hostId + '_q" placeholder="例如：双节常温奶满减费用用了多少？再按大区拆一下"'
    +     ' onkeydown="if(event.key===\'Enter\')aiAsk(\'' + key + '\',\'' + hostId + '\')">'
    +   '<button class="btn btn-p" onclick="aiAsk(\'' + key + '\',\'' + hostId + '\')"' + (st.pending ? ' disabled' : '') + '>提问</button>'
    + '</div>'
    + '<div class="aia-chips"><span class="aia-lb">试试</span>'
    +   chips.map(function(c){
          return '<button class="aia-chip" onclick="aiAskPick(this,\'' + key + '\',\'' + hostId + '\')">' + pnEsc(c) + '</button>';
        }).join('')
    + '</div>'
    + '<div class="aia-log" id="' + hostId + '_log">'
    +   st.log.map(function(item){
          return item.role === 'user'
            ? '<div class="aia-u"><span>' + pnEsc(item.text) + '</span></div>'
            : '<div class="aia-a">' + item.html + '</div>';
        }).join('')
    + '</div>'
    + '</div>';

  host.innerHTML = h;
  var inp = document.getElementById(hostId + '_q');
  if(inp) inp.value = st.q || '';
  var log = document.getElementById(hostId + '_log');
  if(log) log.scrollTop = log.scrollHeight;
}

function aiScopeChips(scope){
  var out = [];
  if(scope.act) out.push('<span class="aia-sc">活动：' + pnEsc(scope.act) + '</span>');
  if(scope.rg)  out.push('<span class="aia-sc">大区：' + pnEsc(scope.rg) + '</span>');
  if(scope.sy)  out.push('<span class="aia-sc">系统：' + pnEsc(scope.sy) + '</span>');
  if(scope.date) out.push('<span class="aia-sc">日期：' + pnEsc(scope.date) + '</span>');
  if(scope.metric) out.push('<span class="aia-sc">指标：' + pnEsc(aiMetricName(scope.metric)) + '</span>');
  if(scope.dim) out.push('<span class="aia-sc">拆分：按' + pnEsc(aiDimName(scope.dim)) + '</span>');
  return out.join('');
}

function aiAskClearScope(key, hostId){
  var st = aiState(key);
  st.scope = aiNewScope();
  st.log.push({ role:'ai', html:'<div class="aia-t">已清除范围</div><div class="aia-note">后续提问按全平台口径汇总；想看单档活动，直接说活动名。</div>' });
  aiPaint(hostId);
}

function aiAskPick(el, key, hostId){
  aiState(key).q = el.textContent.trim();
  aiAsk(key, hostId);
}

function aiAskRetry(key, hostId){ aiAsk(key, hostId); }

/* 快捷追问：沿用当前范围，不重新解析活动名 */
function aiAskFollow(key, hostId, text){
  aiState(key).q = text;
  aiAsk(key, hostId);
}

/* ---------------------------------------------------------------- 提问主流程 */
function aiAsk(key, hostId){
  var st = aiState(key);
  var inp = document.getElementById(hostId + '_q');
  var q = String((inp ? inp.value : st.q) || '').trim();
  if(!q){ MT.toast('先输入一个问题', 'err'); return; }
  if(st.pending) return;

  st.q = q;
  st.pending = true;
  st.log.push({ role:'user', text:q });
  st.log.push({ role:'ai', html:'<div class="aia-thinking"><i></i>正在理解问题并取数<span class="aia-demo-inline">（演示：模拟等待 0.5s）</span></div>' });
  aiPaint(hostId);

  setTimeout(function(){
    var res;
    try{
      res = aiAskAnswer(q, st, key, hostId);
    }catch(e){
      res = { type:'error', html:'<div class="aia-t">这次没算出来</div>'
        + '<div class="aia-note">本地计算出现异常：' + pnEsc(e.message || e) + '</div>'
        + '<div class="aia-acts"><button class="btn btn-o btn-xs" onclick="aiAskRetry(\'' + key + '\',\'' + hostId + '\')">重试</button></div>' };
    }

    st.log.pop();
    st.log.push({ role:'ai', html:res.html });
    if(res.type === 'answer' && res.scope){
      if(res.scope.act) st.scope.act = res.scope.act;
      if(res.scope.rg)  st.scope.rg = res.scope.rg;
      if(res.scope.sy)  st.scope.sy = res.scope.sy;
      if(res.scope.date) st.scope.date = res.scope.date;
      if(res.scope.metric) st.scope.metric = res.scope.metric;
      if(res.scope.dim) st.scope.dim = res.scope.dim;
    }
    st.pending = false;
    aiPaint(hostId);
  }, 500);
}

/* ---------------------------------------------------------------- 范围识别 */
/* 指标识别：流量(PV/UV)、销量(销售额/GMV)、费用(已用费用) 三类，一一映射到可解释指标 */
var AI_METRIC_WORDS = {
  fee:  { re: /费用|花了|预算|用掉|花掉|优惠|券成本/, name:'已用费用' },
  gmv:  { re: /销售|gmv|卖|营收|业绩|效果|销量|流水|成交/i, name:'销售额' },
  ord:  { re: /订单|核销|笔数|成交笔/, name:'核销订单' },
  newM: { re: /拉新|新客|会员新增/, name:'会员拉新' },
  user: { re: /可运营|能触达|用户规模|运营用户/, name:'可运营用户' },
  uv:   { re: /uv|访客|独立访客/, name:'UV' },
  pv:   { re: /pv|浏览量|曝光/, name:'PV' },
  flow: { re: /流量/, name:'流量' }
};

/** 从问题文本识别指标；返回 metric key，'flow' 表示需要 PV/UV 双口径 */
function aiDetectMetric(s){
  s = String(s || '');
  if(/流量/.test(s)) return 'flow';
  /* 显式 PV/UV 优先于泛流量 */
  if(/uv|独立访客|访客/.test(s)) return 'uv';
  if(/pv|浏览量|曝光/.test(s)) return 'pv';
  var keys = ['fee','gmv','ord','newM','user'];
  for(var i = 0; i < keys.length; i++){
    if(AI_METRIC_WORDS[keys[i]].re.test(s)) return keys[i];
  }
  return '';
}

function aiDetectDim(s){
  s = String(s || '');
  if(/大区/.test(s)) return 'rg';
  if(/系统/.test(s)) return 'sy';
  if(/门店/.test(s)) return 'store';
  if(/导购/.test(s)) return 'guide';
  if(/城市|市/.test(s)) return 'city';
  if(/活动/.test(s)) return 'act';
  return '';
}

/** 识别问题里的日期：返回 { date:'2026-12'|'2027-01'|'2026年'|..., granularity:'month'|'day', problem:'' } */
function aiDetectDate(s){
  s = String(s || '');
  var out = { date:'', granularity:'', problem:'' };

  /* 具体到某月的范围：2026年12月 / 12月 / 2026-12 */
  var ym = s.match(/(20\d{2})\s*年\s*(\d{1,2})\s*月/);
  var mOnly = !ym ? s.match(/(\d{1,2})\s*月/) : null;
  var yOnly = !ym && !mOnly ? s.match(/(20\d{2})\s*年/) : null;

  if(ym){
    var y = ym[1], mo = parseInt(ym[2], 10);
    if(y === '2026' && mo === 12) out.date = '2026 年 12 月';
    else if(y === '2027' && mo === 1) out.date = '2027 年 1 月';
    else out.problem = '演示数据只覆盖 ' + AI_DATE_RANGE.label + '，没有 ' + y + ' 年 ' + mo + ' 月的明细';
    out.granularity = 'month';
  } else if(mOnly){
    var mo2 = parseInt(mOnly[1], 10);
    if(mo2 === 12) out.date = '2026 年 12 月';
    else if(mo2 === 1) out.date = '2027 年 1 月';
    else out.problem = '演示数据只覆盖 ' + AI_DATE_RANGE.label + '，没有 ' + mo2 + ' 月的明细';
    out.granularity = 'month';
  } else if(yOnly){
    var y2 = yOnly[1];
    if(y2 === '2026' || y2 === '2027') out.date = y2 + ' 年';
    else out.problem = '演示数据只覆盖 ' + AI_DATE_RANGE.label + '，没有 ' + y2 + ' 年的数据';
    out.granularity = 'year';
  }

  /* 具体到日：底层 org 数据只有整段聚合，无法按日拆分 → 明确提示 */
  var dm = s.match(/(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if(dm && !out.problem){
    out.date = dm[0];
    out.granularity = 'day';
    out.problem = '日期 ' + dm[0] + ' 已解析，但当前演示数据为整段聚合（' + AI_DATE_RANGE.label + '），暂不支持按日筛选';
  }
  return out;
}

function aiDetectScope(q, st){
  var s = String(q || '');
  var out = aiNewScope();
  out.problems = [];

  /* --- 活动 --- */
  var acts = (typeof orgActs === 'function') ? orgActs() : [];
  var hitAct = acts.filter(function(a){ return s.indexOf(a) >= 0; })[0];
  if(!hitAct){
    var best = '', bestScore = 0;
    acts.forEach(function(a){
      var sc = 0, n = Math.min(a.length, s.length);
      for(var i = 0; i < n; i++){ if(a.charAt(i) === s.charAt(i)) sc++; }
      if(sc > bestScore){ bestScore = sc; best = a; }
    });
    if(bestScore >= 4) hitAct = best;
  }
  out.act = hitAct || '';

  /* --- 组织：大区 --- */
  var rgNames = (typeof ORG_REGION !== 'undefined' ? ORG_REGION : []).map(function(g){ return g.name; });
  var rgHit = rgNames.filter(function(n){ return s.indexOf(n) >= 0; })[0];
  if(rgHit) out.rg = rgHit;

  /* --- 组织：系统 --- */
  var sysNames = (typeof ORG_SYS !== 'undefined' ? ORG_SYS : []).map(function(x){ return x.name; });
  var syHit = sysNames.filter(function(n){ return n && s.indexOf(n) >= 0; })[0];
  if(syHit) out.sy = syHit;

  /* 显式组织名但不在名单里（如「火星大区」）→ 记为待澄清 */
  var m = s.match(/([一-龥A-Za-z]{2,8})(大区|事业部)/);
  if(m && !rgHit){
    var generic = /^(哪个|哪家|各|按|所有|每个|全|分|再按)/.test(m[1]);
    if(!generic && rgNames.indexOf(m[1] + m[2]) < 0 && rgNames.indexOf(m[1]) < 0){
      out.problems.push('没有找到组织「' + m[1] + m[2] + '」');
    }
  }

  /* --- 日期 --- */
  var dd = aiDetectDate(s);
  if(dd.problem) out.problems.push(dd.problem);
  else if(dd.date){ out.date = dd.date; out.dateGranularity = dd.granularity; }

  /* --- 指标（含流量 PV/UV） --- */
  var mt = aiDetectMetric(s);
  if(mt) out.metric = mt;

  /* --- 拆分维度 --- */
  var wantBreak = /拆|细分|分一下|按大区|按系统|按门店|按导购|按城市|排名|最好|哪个|哪家|前几|top/i.test(s);
  if(wantBreak){
    out.dim = aiDetectDim(s) || '';
  }

  /* --- 追问继承：只改本轮明确提及的项，其余沿用上一轮 --- */
  if(st && st.scope){
    var prev = st.scope;
    if(!out.act && prev.act) out.act = prev.act;
    if(!out.rg && prev.rg) out.rg = prev.rg;
    if(!out.sy && prev.sy) out.sy = prev.sy;
    if(!out.date && prev.date){ out.date = prev.date; out.dateGranularity = prev.dateGranularity; }
    if(!out.metric && prev.metric) out.metric = prev.metric;
    /* 拆分维度：仅当用户本轮仍明确要求拆分时保留；「改看销售额」这类切换指标的追问不清除拆分意图 */
    if(!out.dim && prev.dim && wantBreak) out.dim = prev.dim;
  }

  return out;
}

function aiScopeText(scope){
  var who = [];
  who.push(scope.act ? '活动「' + scope.act + '」' : '全平台');
  if(scope.rg) who.push('大区「' + scope.rg + '」');
  if(scope.sy) who.push('系统「' + scope.sy + '」');
  who.push('核销日期 ' + (scope.date || AI_DATE_RANGE.label));
  if(scope.metric) who.push('指标 ' + aiMetricName(scope.metric));
  return who.join(' · ');
}

function aiRowsOfScope(scope){
  var rows = (typeof orgRowsOf === 'function') ? orgRowsOf({ act: scope.act || '' }) : [];
  if(scope.rg){
    rows = rows.filter(function(r){
      var u = orgUnit(r.un), g = u ? orgRegion(u.rg) : null;
      return g && g.name === scope.rg;
    });
  }
  if(scope.sy) rows = rows.filter(function(r){ var sy = orgSys(r.sy); return sy && sy.name === scope.sy; });
  return rows;
}

/* ---------------------------------------------------------------- 回答生成 */
function aiAskAnswer(q, st, key, hostId){
  var s = String(q || '').trim();
  if(!s) return { type:'empty', html: aiEmptyHtml('先输入一个问题') };

  var scope = aiDetectScope(s, st);

  if(scope.problems.length){
    return { type:'clarify', html:
      '<div class="aia-t">这个问题我需要先跟你确认范围</div>'
      + '<div class="aia-note">' + scope.problems.map(pnEsc).join('<br>') + '</div>'
      + '<div class="aia-note">我没有用全平台汇总来凑数。可以换个问法，例如：'
      + '「双节常温奶满减费用用了多少」「哪个大区拉新最好」「各活动销售额排名」。</div>' };
  }

  var rows = aiRowsOfScope(scope);
  var r = orgRoll(rows);

  if(!rows.length && (scope.act || scope.rg || scope.sy)){
    return { type:'empty', html: aiEmptyHtml('当前范围没有数据：' + aiScopeText(scope)) };
  }

  var metric = scope.metric || '';
  var dim = scope.dim || '';

  /* ---- 流量口径：区分 PV / UV ---- */
  if(metric === 'flow'){
    var flowHtml = '<div class="aia-t">' + (scope.act ? '「' + scope.act + '」' : '当前范围') + ' · 流量</div>'
      + '<div class="aia-kv">'
      + '<div class="aia-kv-i"><span class="k">PV（浏览量）</span><span class="v">' + (r.pv || 0).toLocaleString('en-US') + '</span></div>'
      + '<div class="aia-kv-i"><span class="k">UV（独立访客）</span><span class="v">' + (r.uv || 0).toLocaleString('en-US') + '</span></div>'
      + '</div>'
      + '<div class="aia-note">流量分两个口径：<b>PV</b> 是浏览量（页面曝光次数），<b>UV</b> 是独立访客数（去重后的用户数）。</div>'
      + aiMetaHtml(scope)
      + aiActsHtml(key, hostId);
    return { type:'answer', scope:scope, html:flowHtml };
  }
  if(metric === 'uv' || metric === 'pv'){
    var one = metric === 'uv' ? 'UV（独立访客）' : 'PV（浏览量）';
    var oneV = metric === 'uv' ? (r.uv || 0) : (r.pv || 0);
    return { type:'answer', scope:scope, html:
      '<div class="aia-t">' + (scope.act ? '「' + scope.act + '」' : '当前范围') + ' · ' + one + '</div>'
      + '<div class="aia-kv"><div class="aia-kv-i"><span class="k">' + one + '</span><span class="v">' + oneV.toLocaleString('en-US') + '</span></div></div>'
      + '<div class="aia-note">' + (metric === 'uv' ? 'PV 为 ' + (r.pv || 0).toLocaleString('en-US') + '，此处按 UV 口径。' : 'UV 为 ' + (r.uv || 0).toLocaleString('en-US') + '，此处按 PV 口径。') + '</div>'
      + aiMetaHtml(scope)
      + aiActsHtml(key, hostId) };
  }

  /* ---- 拆分 / 排名 ---- */
  var wantsBreak = /拆|细分|分一下|按大区|按系统|按门店|按导购|按城市/.test(s);
  var wantsRank  = /排名|最好|哪个|哪家|前几|top/i.test(s);

  if(wantsBreak || (wantsRank && (scope.act || scope.rg))){
    var useDim = dim || 'rg';
    var mKey = metric || (/费用/.test(s) ? 'fee' : (/拉新|会员/.test(s) ? 'newM' : (/订单|核销/.test(s) ? 'ord' : 'gmv')));
    var list = aiGroupRows(rows, useDim, mKey);
    if(!list.length){
      return { type:'empty', html: aiEmptyHtml('当前范围没有可按「' + aiDimName(useDim) + '」拆分的明细，演示数据未覆盖该维度') };
    }
    var sum = list.reduce(function(a, x){ return a + x.v; }, 0);
    var base = r[mKey] || 0;
    var html = '<div class="aia-t">' + pnEsc(scope.act ? scope.act : '当前范围') + ' · 按' + aiDimName(useDim) + '拆 ' + aiMetricName(mKey) + '</div>'
      + '<div class="aia-rank">' + list.map(function(x, i){
          return '<div class="aia-rank-i"><span class="no">' + (i + 1) + '</span>'
            + '<span class="nm">' + pnEsc(x.name) + '</span>'
            + '<span class="vv">' + aiFmt(x.v, mKey) + '</span></div>';
        }).join('') + '</div>'
      + '<div class="aia-note">拆分合计 ' + aiFmt(sum, mKey) + '，汇总口径 ' + aiFmt(base, mKey)
      + (Math.abs(sum - base) < 1 ? '，<b>两边能对账</b>' : '，存在差额 ' + aiFmt(Math.abs(sum - base), mKey)) + '</div>'
      + aiMetaHtml(scope)
      + aiActsHtml(key, hostId);
    return { type:'answer', scope:scope, html:html };
  }

  /* ---- 排名（未限定活动时） ---- */
  if(wantsRank && !scope.act){
    var rdim = dim || 'act';
    var rmetric = metric || (/费用/.test(s) ? 'fee' : (/拉新|会员/.test(s) ? 'newM' : (/订单|核销/.test(s) ? 'ord' : 'gmv')));
    var all = (typeof orgRowsOf === 'function') ? orgRowsOf({}) : [];
    var top = aiGroupRows(all, rdim, rmetric).slice(0, 5);
    if(top.length){
      return { type:'answer', scope:scope, html:
        '<div class="aia-t">按' + aiMetricName(rmetric) + '排，前 ' + top.length + ' 名' + aiDimName(rdim) + '</div>'
        + '<div class="aia-rank">' + top.map(function(x, i){
            return '<div class="aia-rank-i"><span class="no">' + (i + 1) + '</span>'
              + '<span class="nm">' + pnEsc(x.name) + '</span>'
              + '<span class="vv">' + aiFmt(x.v, rmetric) + '</span></div>';
          }).join('') + '</div>'
        + aiMetaHtml(scope)
        + aiActsHtml(key, hostId) };
    }
  }

  /* ---- 指标结论 ---- */
  var mKey2 = metric || '';
  var wantsFee  = mKey2 === 'fee'  || /费用|花了|预算|用掉|花掉|进度/.test(s);
  var wantsGmv  = mKey2 === 'gmv'  || /销售|gmv|卖|营收|业绩|效果|销量/i.test(s);
  var wantsMem  = mKey2 === 'newM' || /拉新|会员|新客/.test(s);
  var wantsOrd  = mKey2 === 'ord'  || /订单|核销|笔数/.test(s);
  var wantsUser = mKey2 === 'user' || /用户|可运营|能触达/.test(s);
  var askAll = !wantsFee && !wantsGmv && !wantsMem && !wantsOrd && !wantsUser;

  var parts = [];
  if(askAll || wantsFee) parts.push({ k:'已用费用', v:aiFmt(r.fee, 'fee'), sub:'目标 ' + aiFmt(r.feeT, 'fee') + ' · 达成 <b>' + (r.feeP * 100).toFixed(0) + '%</b>' });
  if(askAll || wantsGmv) parts.push({ k:'带动销售额', v:aiFmt(r.gmv, 'gmv'), sub:'' });
  if(wantsMem) parts.push({ k:'会员拉新', v:aiFmt(r.newM, 'newM'), sub:'' });
  if(wantsOrd) parts.push({ k:'核销订单', v:aiFmt(r.ord, 'ord'), sub:'' });
  if(wantsUser) parts.push({ k:'可运营用户', v:aiFmt(r.user, 'ord'), sub:'' });
  if(askAll || wantsGmv) parts.push({ k:'投放 ROI', v:(r.roi || 0).toFixed(1) + ' 倍', sub:'' });

  var title = scope.act ? '「' + scope.act + '」' : (scope.rg || scope.sy ? '当前组织范围' : '全平台');
  var html = '<div class="aia-t">' + pnEsc(title) + '：' + (parts[0] ? parts[0].k + ' ' + parts[0].v : '经营概览') + '</div>'
    + '<div class="aia-kv">' + parts.map(function(p){
        return '<div class="aia-kv-i"><span class="k">' + p.k + '</span>'
          + '<span class="v">' + p.v + '</span>'
          + (p.sub ? '<span class="sb">' + p.sub + '</span>' : '') + '</div>';
      }).join('') + '</div>'
    + '<div class="aia-note">笔单价 <b>¥' + (r.aov || 0).toFixed(1) + '</b> · 核销订单 <b>' + (r.ord || 0).toLocaleString('en-US') + '</b> 笔</div>'
    + aiMetaHtml(scope)
    + aiActsHtml(key, hostId);

  return { type:'answer', scope:scope, html:html };
}

/* ---------------------------------------------------------------- 片段 */
function aiMetricName(m){ return { gmv:'销售额', fee:'已用费用', newM:'会员拉新', ord:'核销订单', user:'可运营用户', uv:'UV', pv:'PV', flow:'流量' }[m] || '数值'; }

function aiDimName(dim){ return { act:'活动', rg:'大区', sy:'系统', city:'城市', store:'门店', guide:'导购' }[dim] || '大区'; }

function aiMetaHtml(scope){
  return '<div class="aia-meta"><div class="aia-meta-t">统计范围与数据来源</div>'
    + '<div>' + pnEsc(aiScopeText(scope)) + '</div>'
    + '<div class="aia-note">数据源：微信支付 T+1 回传的发券 / 核销 / 订单明细（演示假数）；本回答由本地规则匹配生成，非大模型。</div></div>';
}

function aiActsHtml(key, hostId){
  return '<div class="aia-acts">'
    + '<button class="btn btn-o btn-xs" onclick="aiAskFollow(\'' + key + '\',\'' + hostId + '\',\'再按大区拆一下\')">再按大区拆一下</button>'
    + '<button class="btn btn-o btn-xs" onclick="aiAskToBoard(\'' + key + '\')">去数据看板看明细</button>'
    + '</div>';
}

function aiEmptyHtml(msg){
  return '<div class="aia-t">' + pnEsc(msg) + '</div>'
    + '<div class="aia-note">可以换个说法，例如「双节常温奶满减费用用了多少」「哪个大区拉新最好」。</div>';
}

/** 在给定行集合内按维度聚合（不借用看板筛选状态，避免两处口径不一致） */
function aiGroupRows(rows, dim, metric){
  var map = {}, list = [];
  (rows || []).forEach(function(r){
    var name = '';
    if(dim === 'act') name = r.act;
    else if(dim === 'rg'){ var u = orgUnit(r.un); var g = u ? orgRegion(u.rg) : null; name = g ? g.name : ''; }
    else if(dim === 'sy'){ var sy = orgSys(r.sy); name = sy ? sy.name : r.sy; }
    else if(dim === 'city'){ var u2 = orgUnit(r.un); name = u2 ? (u2.city || '') : ''; }
    else if(dim === 'store'){ name = r.store || ''; }
    else if(dim === 'guide'){ name = r.guide || ''; }
    if(!name) return;
    if(!map[name]){ map[name] = { name:name, v:0 }; list.push(map[name]); }
    map[name].v += (r[metric] || 0);
  });
  return list.sort(function(a, b){ return b.v - a.v; });
}

/* ---------------------------------------------------------------- 去看板 */
function aiAskToBoard(key){
  var st = aiState(key || 'home');
  var scope = st.scope || {};
  if(typeof dbApplyAiScope === 'function'){
    var ok = dbApplyAiScope(scope);
    if(ok === false) MT.toast('看板暂时无法承接该筛选条件，已在看板标注缺失项', 'err');
  }
  if(typeof go === 'function') go('v-board');
}

/** 数字格式化：大屏口径（万 / 亿） */
function aiFmt(v, kind){
  var n = Number(v) || 0;
  if(kind === 'fee' || kind === 'gmv'){
    if(n >= 100000000) return '¥' + (n / 100000000).toFixed(2) + ' 亿';
    if(n >= 10000)     return '¥' + (n / 10000).toFixed(1) + ' 万';
    return '¥' + n.toLocaleString('en-US');
  }
  if(n >= 10000) return (n / 10000).toFixed(1) + ' 万';
  return n.toLocaleString('en-US');
}
