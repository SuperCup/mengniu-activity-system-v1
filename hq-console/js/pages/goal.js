/* =============================================================================
 * pages/goal.js — 目标管理（含多活动横向对比）
 *
 * 客户 2026-12-11 面聊要点：
 *   · 目标不必在创建时设死，"他可以在后期的时候把这些目标加进去"；
 *   · 一个活动可同时设多个目标（费用、销售额、会员拉新……），"当然也可以
 *     设置多个目标，同时看它们的达成情况"；
 *   · 大区视角要能把同期多档活动放在一个画面里横向对比，
 *     "有点像你在网上购物时选一些电子产品，告诉你两个做对比"。
 *
 * 入口：左侧「活动运营 → 目标管理」。
 * ========================================================================== */

var GL_TAB = 'goal';     /* goal | compare */
var GL_CMP = {};         /* 对比勾选：{ 活动名: 1 } */
var GL_DIFF = false;     /* 仅看差异 */
var GL_CMP_MAX = 4;      /* 一屏最多并列 4 档（对齐懂车帝/京东参数对比） */
var GL_EDIT = null;      /* 当前编辑中的目标组 */

/* ---------- 顶部页签 ---------- */
function glTab(t){
  GL_TAB = t;
  renderGoalPage();
}

function renderGoalPage(){
  var list = document.getElementById('glListPanel');
  var cmp  = document.getElementById('glCmpPanel');
  if(!list || !cmp) return;

  var tabs = document.getElementById('glTabs');
  if(tabs){
    tabs.innerHTML = '<button class="gl-tab' + (GL_TAB === 'goal' ? ' on' : '') + '" onclick="glTab(\'goal\')">目标达成</button>'
      + '<button class="gl-tab' + (GL_TAB === 'compare' ? ' on' : '') + '" onclick="glTab(\'compare\')">多活动对比</button>';
  }

  if(GL_TAB === 'goal'){
    list.style.display = ''; cmp.style.display = 'none';
    renderGoalList();
  } else {
    list.style.display = 'none'; cmp.style.display = '';
    renderGoalCompare();
  }
}

/* =============================================================================
 * 一、目标达成
 * ========================================================================== */

function renderGoalList(){
  var box = document.getElementById('glList'); if(!box) return;

  if(!GOALS.length){
    box.innerHTML = '<div class="panel"><div class="gl-empty">'
      + '<div class="big">还没有设置任何目标</div>'
      + '<div>目标可以在活动开始之后再补，不必在创建项目时就定死</div>'
      + '<div style="margin-top:16px"><button class="btn btn-p btn-xs" onclick="glNew()">＋ 新建目标</button></div>'
      + '</div></div>';
    return;
  }

  var h = '<div class="gl-list">';
  GOALS.forEach(function(g){
    var ov = goalOverall(g);
    h += '<div class="gl-card">'
      + '<div class="gl-card-h">'
      +   '<div class="l">'
      +     '<h4>' + pnEsc(g.proj || g.act) + '</h4>'
      +     '<span class="gl-badge ' + ov.tone + '"><i></i>' + ov.pctTxt + '</span>'
      +     '<span class="meta">'
      +       (g.bu ? '<span>' + pnEsc((orgBu(g.bu) || {}).short || g.bu) + '</span>' : '')
      +       '<span>' + ov.done + ' / ' + ov.n + ' 项达成</span>'
      +       '<span>由 ' + pnEsc(g.by || '—') + ' 于 ' + pnEsc(g.at || '—') + ' 设置</span>'
      +     '</span>'
      +   '</div>'
      +   '<div class="flex" style="gap:6px">'
      +     '<button class="btn btn-o btn-xs" onclick="glEdit(\'' + g.id + '\')">编辑</button>'
      +     '<button class="btn btn-o btn-xs" onclick="glDel(\'' + g.id + '\')">删除</button>'
      +   '</div>'
      + '</div>'
      + '<div class="gl-items">';

    (g.items || []).forEach(function(it, i){
      var s = goalStat(g, it);
      h += '<div class="gl-item">'
        + '<div class="nm">' + pnEsc(s.name) + '<small>' + pnEsc(it.note || '') + '</small></div>'
        + '<div class="gl-prog">'
        +   '<div class="gl-track"><div class="gl-fill ' + s.tone + '" style="width:' + Math.min(100, s.pct * 100).toFixed(1) + '%"></div></div>'
        +   '<div class="cap">'
        +     '<span>已完成 <b>' + goalFmt(s.actual, s.fmt) + '</b></span>'
        +     '<span>目标 <b>' + goalFmt(s.target, s.fmt) + '</b>' + (s.left > 0 ? ' · 还差 ' + goalFmt(s.left, s.fmt) : '') + '</span>'
        +   '</div>'
        + '</div>'
        + '<div class="vv">'
        +   '<div class="big">' + s.pctTxt + '</div>'
        +   '<div class="pct ' + s.tone + '">' + (s.done ? '✓ 已达成' : '进行中') + '</div>'
        + '</div>'
        + '</div>';
    });

    h += '</div></div>';
  });
  h += '</div>';
  box.innerHTML = h;
}

/* ---------- 新建 / 编辑 ---------- */
function glNew(){
  GL_EDIT = { id:'', proj:'', act:'', bu:'BU01', items:[ { type:'fee', name:'费用目标', target:'', note:'' } ] };
  glOpenDrawer();
}

function glEdit(id){
  var g = GOALS.filter(function(x){ return x.id === id; })[0];
  if(!g) return;
  GL_EDIT = JSON.parse(JSON.stringify(g));
  glOpenDrawer();
}

function glDel(id){
  if(!confirm('确认删除这条目标设置？')) return;
  GOALS = GOALS.filter(function(x){ return x.id !== id; });
  goalSave();
  renderGoalList();
  MT.toast('已删除');
  sysLog('目标管理', '删除目标', id, '', '删除目标设置');
}

function glOpenDrawer(){
  glRenderDrawer();
  openDrawer('dw-goal');
}

function glActOptions(){
  /* 可设目标的活动：进行中 / 已结束的项目（客户要求后期也能补设） */
  var names = (window.PROJECTS || [])
    .filter(function(p){ return p.state === 'running' || p.state === 'finished' || p.state === 'configured'; })
    .map(function(p){ return p.name; });
  orgActs().forEach(function(a){ if(names.indexOf(a) < 0) names.push(a); });
  return names;
}

function glRenderDrawer(){
  var box = document.getElementById('glForm'); if(!box) return;
  var g = GL_EDIT || { items:[] };

  var acts = glActOptions();
  var h = '<div class="fr"><label>活动 / 项目<em>*</em></label>'
    + '<select class="inp" id="glAct" onchange="glPickAct(this.value)">'
    + '<option value="">请选择活动</option>'
    + acts.map(function(a){ return '<option value="' + pnEsc(a) + '"' + (a === (g.act || g.proj) ? ' selected' : '') + '>' + pnEsc(a) + '</option>'; }).join('')
    + '</select>'
    + '<div class="fld-hint">活动开始后再补目标也可以，不必在创建项目时设死</div></div>';

  h += '<div class="fr"><label>归属事业部</label>'
    + '<select class="inp" id="glBu">'
    + ORG_BU.map(function(b){ return '<option value="' + b.id + '"' + (b.id === (g.bu || 'BU01') ? ' selected' : '') + '>' + pnEsc(b.name) + '</option>'; }).join('')
    + '</select></div>';

  h += '<div class="st" style="margin-top:18px;display:flex;align-items:center;justify-content:space-between">'
    + '<span>目标项（可设多个）</span>'
    + '<button class="btn btn-o btn-xs" type="button" onclick="glAddItem()">＋ 添加目标</button>'
    + '</div>';

  h += '<div id="glItemList" style="margin-top:10px">';
  (g.items || []).forEach(function(it, i){
    h += glItemHtml(it, i);
  });
  h += '</div>';

  box.innerHTML = h;
}

function glItemHtml(it, i){
  var types = GOAL_TYPE_ORDER.map(function(k){
    return '<option value="' + k + '"' + (k === it.type ? ' selected' : '') + '>' + GOAL_TYPES[k].name + '</option>';
  }).join('');
  var t = GOAL_TYPES[it.type] || GOAL_TYPES.custom;

  return '<div class="panel" style="margin-bottom:10px;box-shadow:none" data-gi="' + i + '">'
    + '<div class="panel-b" style="padding:14px 16px">'
    + '<div class="fg c2" style="gap:12px">'
    +   '<div class="fr"><label style="font-size:12px">目标类型</label>'
    +     '<select class="inp" onchange="glSetItem(' + i + ',\'type\',this.value)">' + types + '</select></div>'
    +   '<div class="fr"><label style="font-size:12px">目标名称</label>'
    +     '<input class="inp" value="' + pnEsc(it.name || '') + '" placeholder="如：会员拉新目标" oninput="glSetItem(' + i + ',\'name\',this.value)"></div>'
    + '</div>'
    + '<div class="fg c2" style="gap:12px;margin-top:10px">'
    +   '<div class="fr"><label style="font-size:12px">目标值' + (t.unit ? '（' + t.unit + '）' : '') + '<em>*</em></label>'
    +     '<input class="inp" type="number" min="0" value="' + (it.target === '' || it.target == null ? '' : it.target) + '" placeholder="如 400000" oninput="glSetItem(' + i + ',\'target\',this.value)"></div>'
    +   '<div class="fr"><label style="font-size:12px">备注</label>'
    +     '<input class="inp" value="' + pnEsc(it.note || '') + '" placeholder="选填" oninput="glSetItem(' + i + ',\'note\',this.value)"></div>'
    + '</div>'
    + (it.type === 'custom'
        ? '<div class="fr" style="margin-top:10px"><label style="font-size:12px">当前实际值</label>'
          + '<input class="inp" type="number" min="0" value="' + (it.actual == null ? '' : it.actual) + '" oninput="glSetItem(' + i + ',\'actual\',this.value)">'
          + '<div class="fld-hint">自定义目标不取系统指标，需手工填当前值</div></div>'
        : '')
    + '<div class="flex" style="margin-top:10px">'
    +   '<span class="fld-hint" style="margin:0">' + pnEsc(t.desc) + '</span>'
    +   '<button class="btn btn-d btn-xs" style="margin-left:auto" type="button" onclick="glDelItem(' + i + ')">删除此目标</button>'
    + '</div>'
    + '</div></div>';
}

function glPickAct(v){
  if(!GL_EDIT) return;
  GL_EDIT.act = v; GL_EDIT.proj = v;
}

function glSetItem(i, k, v){
  if(!GL_EDIT || !GL_EDIT.items[i]) return;
  GL_EDIT.items[i][k] = v;
  /* 切换类型时自动补默认名称 */
  if(k === 'type' && !GL_EDIT.items[i].name){
    GL_EDIT.items[i].name = (GOAL_TYPES[v] || {}).name || '';
  }
}

function glAddItem(){
  if(!GL_EDIT) return;
  GL_EDIT.items.push({ type:'gmv', name:'销售额目标', target:'', note:'' });
  glRenderDrawer();
}

function glDelItem(i){
  if(!GL_EDIT) return;
  GL_EDIT.items.splice(i, 1);
  glRenderDrawer();
}

function glSave(){
  if(!GL_EDIT) return;
  var act = (document.getElementById('glAct') || {}).value || '';
  var bu = (document.getElementById('glBu') || {}).value || 'BU01';
  if(!act){ MT.toast('请选择活动', 'err'); return; }
  if(!GL_EDIT.items.length){ MT.toast('至少要设一个目标', 'err'); return; }

  var bad = GL_EDIT.items.filter(function(it){ return !(Number(it.target) > 0); });
  if(bad.length){ MT.toast('请填写目标值', 'err'); return; }

  var now = (typeof wfNow === 'function') ? wfNow() : '';
  var u = (typeof mnCurrentUser === 'function') ? mnCurrentUser() : { name:'张明' };

  if(GL_EDIT.id){
    var hit = GOALS.filter(function(x){ return x.id === GL_EDIT.id; })[0];
    if(hit){
      hit.proj = act; hit.act = act; hit.bu = bu; hit.items = GL_EDIT.items;
      hit.by = u.name; hit.at = now;
    }
  } else {
    GOALS.unshift({ id:goalId(), proj:act, act:act, bu:bu, items:GL_EDIT.items, by:u.name, at:now });
  }

  goalSave();
  closeDrawer();
  renderGoalList();
  if(typeof renderDbAll === 'function'){ try{ renderDbAll(); }catch(e){} }
  if(typeof renderScrAll === 'function'){ try{ renderScrAll(); }catch(e){} }
  sysLog('目标管理', GL_EDIT.id ? '修改目标' : '新建目标', act, '', '共 ' + GL_EDIT.items.length + ' 项目标');
  MT.toast(GL_EDIT.id ? '目标已更新' : '目标已设置');
  GL_EDIT = null;
}

function tplDrawergoal(){
  return `<div class="drawer" id="dw-goal" style="width:760px">
  <div class="dw-h"><h3>设置活动目标 <span class="sub">可设多个目标，同时看达成情况</span></h3><span class="dw-x" onclick="closeDrawer()">×</span></div>
  <div class="dw-b">
    <div class="note b" style="margin-top:0">目标不必在创建项目时就定死，活动开始后再补也能设；一个活动可以同时设费用、销售额、会员拉新等多个目标。</div>
    <div style="margin-top:14px" id="glForm"></div>
  </div>
  <div class="dw-f">
    <div class="lft">看板与数据大屏会同步显示达成进度</div>
    <div class="rgt"><button class="btn btn-g" onclick="closeDrawer()">取消</button><button class="btn btn-p" onclick="glSave()">保存目标</button></div>
  </div>
</div>`;
}

MT.defineDrawer('dw-goal', tplDrawergoal);

/* =============================================================================
 * 二、多活动对比
 * ========================================================================== */

function glCmpToggle(name){
  if(GL_CMP[name]){ delete GL_CMP[name]; }
  else{
    if(Object.keys(GL_CMP).length >= GL_CMP_MAX){
      MT.toast('最多同时对比 ' + GL_CMP_MAX + ' 档活动', 'err');
      renderGoalCompare();   /* 重绘以复位被点亮的复选框 */
      return;
    }
    GL_CMP[name] = 1;
  }
  renderGoalCompare();
}

function glDiffToggle(){
  GL_DIFF = !GL_DIFF;
  var b = document.getElementById('glDiffBtn');
  if(b) b.className = 'gl-chip' + (GL_DIFF ? ' on' : '');
  renderGoalCompare();
}

function renderGoalCompare(){
  var pick = document.getElementById('glCmpPick');
  var body = document.getElementById('glCmpBody');
  if(!pick || !body) return;

  /* 候选：所有设了目标的活动 + 所有有组织数据的活动 */
  var names = [];
  GOALS.forEach(function(g){ var n = g.act || g.proj; if(n && names.indexOf(n) < 0) names.push(n); });
  orgActs().forEach(function(a){ if(names.indexOf(a) < 0) names.push(a); });

  var sel = Object.keys(GL_CMP);
  if(!sel.length){
    /* 默认对比前两档，并写入状态：否则用户勾第三档时会把默认两档挤掉 */
    names.slice(0, 2).forEach(function(n){ GL_CMP[n] = 1; });
    sel = Object.keys(GL_CMP);
  }

  /* 头部「已选 X/4」动态计数（对齐懂车帝/京东参数对比的档位提示） */
  var cnt = document.getElementById('glCmpCnt');
  if(cnt) cnt.textContent = '已选 ' + sel.length + '/' + GL_CMP_MAX;

  pick.innerHTML = names.map(function(n){
    var g = goalOf(n);
    var r = orgRoll(ORG_ROW.filter(function(x){ return x.act === n; }));
    var on = sel.indexOf(n) >= 0;
    return '<label class="gl-pick' + (on ? ' on' : '') + '">'
      + '<input type="checkbox"' + (on ? ' checked' : '') + ' onchange="glCmpToggle(\'' + pnEsc(n).replace(/'/g, "\\'") + '\')">'
      + '<span class="txt"><b>' + pnEsc(n) + '</b>'
      + '<span>' + (g ? '已设 ' + (g.items || []).length + ' 项目标' : '未设目标') + ' · GMV <em>' + scrNum(r.gmv, 'money').pre + scrNum(r.gmv, 'money').main + scrNum(r.gmv, 'money').suf + '</em></span></span>'
      + '</label>';
  }).join('');

  if(sel.length < 1){
    body.innerHTML = '<div class="gl-empty">请在上方勾选至少一个活动</div>';
    return;
  }

  /* 指标按「规模 / 费用效率 / 用户资产」分组，参照懂车帝参数表的分段对比 */
  var GROUPS = [
    { t:'规模', items:[
      { k:'gmv',  n:'带动销售额', u:'元', fmt:'money', best:'max' },
      { k:'ord',  n:'核销订单',   u:'笔', fmt:'int',   best:'max' },
      { k:'aov',  n:'笔单价',     u:'元', fmt:'money1', best:'max' },
      { k:'user', n:'可运营用户', u:'人', fmt:'int',   best:'max' }
    ]},
    { t:'费用效率', items:[
      { k:'fee',  n:'已用费用',   u:'元', fmt:'money', best:'none' },
      { k:'roi',  n:'投放 ROI',   u:'倍', fmt:'num1',  best:'max' }
    ]},
    { t:'用户资产', items:[
      { k:'newM', n:'会员拉新',   u:'人', fmt:'int',   best:'max' },
      { k:'mem',  n:'会员总数',   u:'人', fmt:'int',   best:'none' }
    ]}
  ];
  var metrics = [];
  GROUPS.forEach(function(g){ metrics = metrics.concat(g.items); });

  function fmtVal(m, v){
    if(m.fmt === 'money')     return v >= 10000 ? (v / 10000).toFixed(1) + '万' : v.toLocaleString('en-US');
    if(m.fmt === 'money1')    return v >= 10000 ? (v / 10000).toFixed(1) + '万' : v.toFixed(1);
    if(m.fmt === 'num1')      return v.toFixed(1);
    return Math.round(v).toLocaleString('en-US');
  }

  var data = sel.map(function(n){
    var rows = ORG_ROW.filter(function(x){ return x.act === n; });
    var r = orgRoll(rows);
    var g = goalOf(n);
    /* 活动周期：从项目主数据按活动名匹配（对比表列头要显示共同统计时间窗） */
    var proj = (window.PROJECTS || []).filter(function(p){ return p.name === n; })[0];
    return { n:n, r:r, g:g, period: proj ? proj.period : '' };
  });

  /* 共同统计时间窗：取各活动周期的公共交集（有多个时求并集范围作说明） */
  var periods = data.map(function(d){ return d.period; }).filter(Boolean);
  var winText = '';
  if(periods.length){
    var uniq = {};
    periods.forEach(function(p){ uniq[p] = 1; });
    var ks = Object.keys(uniq);
    winText = ks.length === 1 ? ks[0] : (ks.length + ' 档活动周期（' + ks.join(' / ') + '）');
  } else {
    winText = '—';
  }

  /* 找出每行最优 */
  var bestIdx = {};
  metrics.forEach(function(m){
    if(m.best === 'none') return;
    var bi = -1, bv = -Infinity;
    data.forEach(function(d, i){
      var v = d.r[m.k] || 0;
      if(v > bv){ bv = v; bi = i; }
    });
    if(bi >= 0 && bv > 0) bestIdx[m.k] = bi;
  });

  /* 表头：指标列冻结，活动列可横向滚动；列头显示活动周期 */
  var h = '<div class="gl-cmp-win">共同统计时间窗：<b>' + pnEsc(winText) + '</b>'
    + '<span class="mut">（列头显示各活动周期，费用/销售/拉新按各自目标口径分开展示）</span></div>';
  h += '<table class="gl-cmp"><thead><tr><th class="gl-col-lb">指标</th>';
  data.forEach(function(d){
    h += '<th class="gl-col-act"><span class="act">' + pnEsc(d.n) + '</span>'
      + (d.period ? '<span class="sub">' + pnEsc(d.period) + '</span>' : '')
      + '<span class="sub">' + (d.g ? '目标 ' + (d.g.items || []).length + ' 项 · 综合 ' + goalOverall(d.g).pctTxt : '未设目标') + '</span></th>';
  });
  h += '</tr></thead><tbody>';

  /* 分组数据行；「仅看差异」时跳过各活动取值完全相同的行 */
  var hidden = 0;
  GROUPS.forEach(function(grp){
    var rowsHtml = '';
    grp.items.forEach(function(m){
      var vals = data.map(function(d){ return fmtVal(m, d.r[m.k] || 0); });
      var same = vals.every(function(x){ return x === vals[0]; });
      if(GL_DIFF && same){ hidden++; return; }
      rowsHtml += '<tr><td class="row-lb">' + m.n + '<small>' + m.u + '</small></td>';
      data.forEach(function(d, i){
        var cls = (bestIdx[m.k] === i) ? ' class="best"' : '';
        rowsHtml += '<td' + cls + '><span class="v">' + fmtVal(m, d.r[m.k] || 0) + '</span>'
          + '<span class="unit">' + m.u + '</span>'
          + (bestIdx[m.k] === i ? '<span class="gl-best">本项最高</span>' : '') + '</td>';
      });
      rowsHtml += '</tr>';
    });
    if(rowsHtml){
      h += '<tr class="grp"><td class="row-lb" colspan="' + (data.length + 1) + '">' + grp.t + '</td></tr>' + rowsHtml;
    }
  });

  if(!h.split('<tbody>')[1] || h.split('<tbody>')[1].indexOf('<tr') < 0){
    h += '<tr><td class="row-lb">—</td><td colspan="' + data.length + '" class="gl-empty-cell">所选活动的指标取值一致，切换「仅看差异」可看到全部行</td></tr>';
  }

  /* 目标达成行：逐项展示目标值 / 实际值 / 达成率（费用进度与销售/拉新达成分开表达） */
  h += '<tr class="grp"><td class="row-lb" colspan="' + (data.length + 1) + '">目标达成（目标值 / 实际值 / 达成率）</td></tr>';
  var goalRows = [
    { key:'fee',  n:'费用目标',   get:function(d){ return d.g ? (d.g.items.filter(function(i){ return i.type === 'fee'; })[0]) : null; }, actual:function(d){ return d.r.fee; } },
    { key:'gmv',  n:'销售额目标', get:function(d){ return d.g ? (d.g.items.filter(function(i){ return i.type === 'gmv'; })[0]) : null; }, actual:function(d){ return d.r.gmv; } },
    { key:'mem',  n:'会员拉新目标', get:function(d){ return d.g ? (d.g.items.filter(function(i){ return i.type === 'mem'; })[0]) : null; }, actual:function(d){ return d.r.newM; } },
    { key:'order',n:'核销订单目标', get:function(d){ return d.g ? (d.g.items.filter(function(i){ return i.type === 'order'; })[0]) : null; }, actual:function(d){ return d.r.ord; } }
  ];
  goalRows.forEach(function(gr){
    h += '<tr><td class="row-lb">' + gr.n + '<small>元/人/笔</small></td>';
    data.forEach(function(d){
      var item = gr.get(d);
      if(item && item.target){
        var act = gr.actual(d);
        var pct = item.target > 0 ? (act / item.target * 100) : 0;
        h += '<td><span class="v">目标 ' + (item.target >= 10000 ? (item.target / 10000).toFixed(1) + '万' : item.target.toLocaleString('en-US')) + '</span>'
          + '<span class="v">实际 ' + (act >= 10000 ? (act / 10000).toFixed(1) + '万' : act.toLocaleString('en-US')) + '</span>'
          + '<span class="unit">达成 <b class="gl-ov">' + pct.toFixed(0) + '%</b></span></td>';
      } else {
        h += '<td><span class="v mut">未设目标</span></td>';
      }
    });
    h += '</tr>';
  });
  /* 综合达成率 */
  h += '<tr><td class="row-lb">综合达成率<small>各项平均</small></td>';
  data.forEach(function(d){
    if(d.g){
      var ov = goalOverall(d.g);
      h += '<td><span class="v gl-ov">' + ov.pctTxt + '</span></td>';
    } else {
      h += '<td><span class="v mut">—</span></td>';
    }
  });
  h += '</tr>';

  h += '</tbody></table>';
  body.innerHTML = h;
}

/* =============================================================================
 * 模板 + 注册
 * ========================================================================== */
function tplPagegoal(){
  return `<div class="view" id="v-goal">
  <div class="note b" style="margin-top:0">
    <b>目标管理：</b>目标不必在创建项目时就定死，活动跑起来之后再补也能设。一个活动可以同时设费用、销售额、会员拉新等多个目标，
    看板与数据大屏会同步显示各自的达成进度；同一大区下的多档活动也能放在一起横向对比。
  </div>

  <div class="flex" style="justify-content:space-between;margin:18px 0 14px">
    <div class="gl-tabs" id="glTabs"></div>
    <button class="btn btn-p btn-xs" onclick="glNew()">＋ 新建目标</button>
  </div>

  <div id="glListPanel"><div id="glList"></div></div>

  <div id="glCmpPanel" style="display:none">
    <div class="panel">
      <div class="panel-h"><h3>选择要对比的活动 <span class="tg tg-n" id="glCmpCnt">已选 0/4</span></h3>
        <span class="mut">同一时间维度下，看哪档活动效果更好</span></div>
      <div class="panel-b"><div class="gl-cmp-pick" id="glCmpPick"></div></div>
    </div>
    <div class="panel">
      <div class="panel-h"><h3>指标横向对比</h3>
        <div class="flex" style="gap:8px">
          <span class="mut">标「本项最高」的是该指标下表现最好的活动</span>
          <span class="gl-chip" id="glDiffBtn" onclick="glDiffToggle()">仅看差异</span>
        </div></div>
      <div class="panel-b" style="padding:0"><div class="gl-cmp-wrap" id="glCmpBody"></div></div>
    </div>
  </div>
</div>`;
}

MT.definePage({
  id: "v-goal",
  title: "目标管理",
  crumb: "活动运营 / 目标管理",
  group: "活动运营",
  template: tplPagegoal
});
