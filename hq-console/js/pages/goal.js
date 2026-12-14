/* =============================================================================
 * pages/goal.js — 目标管理（含多项目横向对比）
 *
 * 客户 2026-12-11 面聊要点：
 *   · 目标不必在创建时设死，"他可以在后期的时候把这些目标加进去"；
 *   · 一个项目可同时设多个目标（费用、GMV、会员拉新……），"当然也可以
 *     设置多个目标，同时看它们的达成情况"；
 *   · 大区视角要能把同期多档项目放在一个画面里横向对比，
 *     "有点像你在网上购物时选一些电子产品，告诉你两个做对比"。
 *
 * 入口：左侧「活动运营 → 目标管理」。
 * ========================================================================== */

var GL_EDIT = null;      /* 当前编辑中的目标组 */

function renderGoalPage(){renderGoalList()}

function renderGoalList(){
  var box = document.getElementById('glList'); if(!box) return;

  if(!visibleGoals().length){
    box.innerHTML = '<div class="panel"><div class="gl-empty">'
      + '<div class="big">还没有设置任何目标</div>'
      + ''
      + '<div style="margin-top:16px"><button class="btn btn-p btn-xs" onclick="glNew()">＋ 新建目标</button></div>'
      + '</div></div>';
    return;
  }

  var h = '<div class="gl-list">';
  visibleGoals().forEach(function(g){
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
        +     '<span>已完成 <b>' + goalFmt(s.actual, s.fmt, s.unit) + '</b></span>'
        +     '<span>目标 <b>' + goalFmt(s.target, s.fmt, s.unit) + '</b>' + (s.left > 0 ? ' · 还差 ' + goalFmt(s.left, s.fmt, s.unit) : '') + '</span>'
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
  /* 可设目标的项目：进行中 / 已结束的项目（客户要求后期也能补设） */
  var names = projAll()
    .filter(function(p){ return p.state === 'running' || p.state === 'finished' || p.state === 'configured'; })
    .map(function(p){ return p.name; });
  orgActs().forEach(function(a){ if(names.indexOf(a) < 0) names.push(a); });
  return names;
}

function glRenderDrawer(){
  var box = document.getElementById('glForm'); if(!box) return;
  var g = GL_EDIT || { items:[] };

  var acts = glActOptions();
  var h = '<div class="fr"><label>项目<em>*</em></label>'
    + '<select class="inp" id="glAct" onchange="glPickAct(this.value)">'
    + '<option value="">请选择项目</option>'
    + acts.map(function(a){ return '<option value="' + pnEsc(a) + '"' + (a === (g.act || g.proj) ? ' selected' : '') + '>' + pnEsc(a) + '</option>'; }).join('')
    + '</select>'
    + '</div>';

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
  GL_EDIT.items.push({ type:'gmv', name:'GMV目标', target:'', note:'' });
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
  if(!act){ MT.toast('请选择项目', 'err'); return; }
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
  <div class="dw-h"><h3>设置项目目标 <span class="sub">可设多个目标，同时看达成情况</span></h3><span class="dw-x" onclick="closeDrawer()">×</span></div>
  <div class="dw-b">
    <div style="margin-top:14px" id="glForm"></div>
  </div>
  <div class="dw-f">
    <div class="lft">看板与数据大屏会同步显示达成进度</div>
    <div class="rgt"><button class="btn btn-g" onclick="closeDrawer()">取消</button><button class="btn btn-p" onclick="glSave()">保存目标</button></div>
  </div>
</div>`;
}

MT.defineDrawer('dw-goal', tplDrawergoal);
function tplPagegoal(){
  return `<div class="view" id="v-goal">
    <div class="flex" style="justify-content:space-between;margin-bottom:16px"><div class="st" style="margin:0">目标达成</div>
    <button class="btn btn-p" onclick="glNew()">＋ 新建目标</button></div>
    <div id="glListPanel"><div id="glList"></div></div></div>`;
}
MT.definePage({
  id: "v-goal",
  title: "目标管理",
  crumb: "活动运营 / 目标管理",
  group: "活动运营",
  template: tplPagegoal
});
