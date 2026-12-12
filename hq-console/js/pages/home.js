/* =============================================================================
 * pages/home.js — 工作台
 * 经营概览 + AI 智能分析 + 我的待办 + 执行中项目 + 消息提醒
 * 数据全部来自 data/* 与 PLANS/PROJECTS，和列表、看板同源。
 * ========================================================================== */

function projectCounts(id){
  const plans=PLANS.filter(x=>(x.projectId||x.proj)===id);
  return {plan:plans.length,batch:plans.filter(x=>x.bat).length};
}
function todoDefs(){
  const ids=new Set(projAll().map(p=>p.id));
  return [
    ...['passed','to_push','to_confirm'].map(k=>({n:projCount(k),l:k==='passed'?'完善批次计划':PROJ_STATES[k].label,r:'项目管理',act:"gotoProjState('"+k+"')"})),
    {n:projAll().filter(p=>p.state==='running'&&!projectCounts(p.id).plan).length,l:'待补充计划明细',r:'执行中',act:"gotoProjState('running',true)"},
    {n:PLANS.filter(x=>ids.has(x.projectId||x.proj)&&!x.bat).length,l:'待补充批次',r:'计划与批次',act:'homeMissingBatch()'}
  ];
}
function homeMissingBatch(){
  go('v-plan');
  for(const id of ['planFProj','planFKw']) document.getElementById(id).value='';
  document.getElementById('planFStat').value='待补充批次';
  PLAN_PAGE=1;renderPlans();
}
function projectCoupon(id){
  go('v-h5');
  if(!MINI_APPS.length)return;
  miniEnter(MINI_APPS[0].id);
  openMiniNew();
  document.getElementById('mtProj').value=id;
  miniTaskProj(id);
}

/** 工作台 AI 问答：老板一进来就能直接问，不用先找报表 */
function renderHomeAi(){
  if(typeof aiAskRender !== 'function') return;
  aiAskRender('homeAi', { stateKey:'home', chips:'home' });
}

/** 经营概览：与数据看板同源的演示体量 */
function renderHomeKpis(){
  var box = document.getElementById('homeKpis'); if(!box) return;
  var from = ORG_DAYS[0], to = ORG_DAYS.at(-1);
  var period = document.getElementById('homePeriod');
  if(period) period.textContent = '核销统计周期　' + from + ' 至 ' + to;
  var roll = orgRoll(orgPeriod(orgRowsOf({}), {from:from, to:to}));
  var running = PROJECTS.filter(function(p){ return p.state === 'running' && (typeof projVisible !== 'function' || projVisible(p)); }).length;
  var todo = todoDefs().reduce(function(s, t){ return s + (Number(t.n) || 0); }, 0);
  var greet = document.getElementById('homeGreet');
  if(greet && window.MN_USER) greet.textContent = MN_USER.name;

  /* 主动指标（GMV）+ 四项次级指标，全部取自 org 同源汇总 */
  var feePct = roll.feeT > 0 ? Math.round(roll.fee / roll.feeT * 100) : 0;
  var hero = {
    k:'GMV', v:'¥' + (roll.gmv / 10000).toFixed(1) + ' 万',
    d:'同比 +22.6%', sub:'ROI ' + (roll.roi || 0).toFixed(2) + ' 倍 · 笔单价 ¥' + Math.round(roll.aov || 0)
  };
  var subs = [
    { k:'核销订单', v: roll.ord.toLocaleString('zh-CN') + ' 笔', d:'同比 +18.4%', ic:'ord' },
    { k:'已用费用', v: '¥' + (roll.fee / 10000).toFixed(1) + ' 万', d:'执行 ' + feePct + '%', ic:'fee', bar:feePct },
    { k:'执行中项目', v: running + ' 个', d:'查看项目管理 ›', ic:'act', action:"gotoProjState('running')" },
    { k:'我的待办', v: todo + ' 项', d:'查看待办 ›', ic:'user', action:"document.getElementById('homeTodos').scrollIntoView({behavior:'smooth'})" }
  ];

  var IC = {
    ord:'<path d="M4 6h16M4 12h16M4 18h10"/>',
    fee:'<rect x="2" y="6" width="20" height="13" rx="3"/><path d="M2 11h20"/>',
    user:'<circle cx="12" cy="8" r="3.4"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    act:'<path d="M3 17l6-6 4 4 7-7"/><path d="M15 8h5v5"/>'
  };
  function ic(n){ return '<span class="hk-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (IC[n] || '') + '</svg></span>'; }

  box.innerHTML = '<div class="hk-hero">'
      + '<div class="hk-hero-top"><span class="hk-hero-lab">GMV</span>'
      +   '<span class="hk-hero-tag">▲ 同比 +22.6%</span></div>'
      + '<div class="hk-hero-val num">¥' + (roll.gmv / 10000).toFixed(1) + '<small>万</small></div>'
      + '<div class="hk-hero-sub">' + hero.sub + '</div>'
      + '<div class="hk-hero-spark">' + [40,46,52,58,64,72,80,88,100].map(function(h){
            return '<i style="height:' + h + '%"></i>';
          }).join('') + '</div>'
      + '</div>'
    + '<div class="hk-subs">'
    + subs.map(function(s){
        return '<div class="hk-sub" '+(s.action?'style="cursor:pointer" onclick="'+s.action+'"':'')+'>'
          + '<div class="hk-sub-hd">' + ic(s.ic) + '<span>' + s.k + '</span></div>'
          + '<div class="hk-sub-val num">' + s.v + '</div>'
          + (s.bar != null
              ? '<div class="hk-sub-bar"><i style="width:' + Math.min(100, s.bar) + '%"></i></div>'
              : '<div class="hk-sub-d">' + s.d + '</div>')
          + '</div>';
      }).join('')
    + '</div>';
  /* 容器 class 已写在模板里（home-kpi-wrap），这里不再重复添加，
     避免与 dashboard.css 的 .kpis 五等分栅格互相覆盖 */
}

function renderTodos(){
  var box = document.getElementById('homeTodos'); if(!box) return;
  box.innerHTML = todoDefs().map(function(t){
    return '<div class="todo ' + (t.cls || '') + '" style="cursor:pointer" onclick="' + t.act + '">'
      + '<div class="n">' + t.n + '</div><div class="l">' + t.l + '</div><div class="r">' + t.r + '</div></div>';
  }).join('');
  if(typeof renderHomeKpis === 'function') renderHomeKpis();
  if(typeof renderHomeRunning === 'function') renderHomeRunning();
  document.getElementById('homeMsgs').innerHTML=projAll().slice().sort((a,b)=>String(b.saved).localeCompare(String(a.saved))).slice(0,5).map(p=>
    '<div class="msg"><span class="dot"></span><span class="t"><b>【'+projDisplay(p).label+'】</b>'+pnEsc(p.name)+' · '+pnEsc(p.vendor)+'</span><span class="tm">'+pnEsc(p.saved)+'</span></div>').join('');
}

/** 执行中项目：直接给出目标、挂券、CDP、触达入口 */
function renderHomeRunning(){
  var box = document.getElementById('homeRunningBody'); if(!box) return;
  var running = PROJECTS.filter(function(p){ return p.state === 'running' && (typeof projVisible !== 'function' || projVisible(p)); });
  if(!running.length){
    box.innerHTML = '<tr><td colspan="6" class="dim" style="text-align:center;padding:22px">暂无执行中的项目</td></tr>';
    return;
  }
  box.innerHTML = running.map(function(p){
    var st = (typeof projDisplay === 'function') ? projDisplay(p) : (PROJ_STATES[p.state] || { label:p.state, cls:'tg-n' });
    var prog = projectCounts(p.id);
    var q = JSON.stringify(p.id).replace(/"/g, '&quot;');
    return '<tr>'
      + '<td><b>' + pnEsc(p.name) + '</b><div class="dim" style="font-size:11.5px;margin-top:2px">' + pnEsc(p.code) + '</div></td>'
      + '<td class="nowrap">' + pnEsc(p.period || '—') + '</td>'
      + '<td class="num nowrap">' + pnEsc(p.budget || '—') + '</td>'
      + '<td class="nowrap">计划 ' + (prog.plan == null ? '—' : prog.plan) + ' · 批次 ' + (prog.batch == null ? '—' : prog.batch) + '</td>'
      + '<td><span class="tg ' + (st.cls || 'tg-n') + '">' + pnEsc(st.label) + '</span></td>'
      + '<td class="nowrap">'
      +   '<button class="btn btn-o btn-xs" onclick="homeOpenGoal(' + q + ')">调整目标</button> '
      +   '<button class="btn btn-o btn-xs" onclick="projectCoupon(' + q + ')">挂券与配置</button> '
      +   '<button class="btn btn-o btn-xs" onclick="homeOpenCdp(' + q + ')">人群触达</button> '
      +   '<button class="btn btn-touch btn-xs" onclick="openTouch(' + q + ')">触达</button>'
      + '</td></tr>';
  }).join('');
}

function homeOpenGoal(projectId){
  var project = PROJECTS.find(function(p){ return p.id === projectId; });
  if(!project) return;
  go('v-goal');
  var goal = goalOf(project.name);
  if(goal){ glEdit(goal.id); return; }
  glNew();
  glPickAct(project.name);
  glRenderDrawer();
}

function homeOpenCdp(projectId){
  if(typeof cdpOpenProject === 'function') cdpOpenProject(projectId);
  else go('v-cdp');
}

/* ---------- 模板：v-home ---------- */
function tplPagehome(){
  return `<div class="view" id="v-home">
  <header class="home-page-head">
    <div class="st" style="margin-top:0">工作台
      <span class="sub">你好，<span id="homeGreet">张明</span> · 经营概览</span>
    </div>
    <div class="home-period" aria-label="经营概览数据口径">
      <span id="homePeriod"></span>
      <small id="homeSnapshotNote">演示数据 · 执行中项目和我的待办按当前状态统计</small>
    </div>
  </header>

  <div class="desk-layout"><section class="desk-left"><div class="home-kpi-wrap" id="homeKpis"></div>



  <div class="st" style="margin-top:22px">我的待办</div>
  <div class="todos" id="homeTodos"></div>

  <div class="st" style="margin-top:22px">执行中的项目
    <span class="sub">计划与批次按当前项目汇总</span>
  </div>
  <div class="tw">
    <table class="bt">
      <thead><tr>
        <th style="width:26%">项目名称</th>
        <th style="width:15%">项目周期</th>
        <th style="width:12%">核销预算</th>
        <th style="width:13%">计划 / 批次</th>
        <th style="width:9%">状态</th>
        <th>操作</th>
      </tr></thead>
      <tbody id="homeRunningBody"></tbody>
    </table>
  </div>

  <div class="st" style="margin-top:22px">消息与提醒</div>
  <div class="panel"><div class="panel-b" id="homeMsgs"></div></div></section><section id="homeAi"></section></div>
</div>`;
}

/* ---------- 注册模块 ---------- */
MT.definePage({
  id: "v-home",
  title: "工作台",
  crumb: "概览 / 工作台",
  group: "概览",
  template: tplPagehome
});
