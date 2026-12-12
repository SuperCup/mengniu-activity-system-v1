/* =============================================================================
 * pages/home.js — 工作台
 * 经营概览 + AI 智能分析 + 我的待办 + 执行中活动 + 消息提醒
 * 数据全部来自 data/* 与 PLANS/PROJECTS，和列表、看板同源。
 * ========================================================================== */

function todoDefs(){
  var noPlan = PROJECTS.filter(function(p){ return p.state === 'running' && p.progress && p.progress.plan === 0; }).length;
  var noBat = PLANS.filter(function(p){ return !p.bat; }).length;
  var myCfg = PROJECTS.filter(function(p){ return p.state === 'passed'; })
    .reduce(function(s, p){ return s + (projConfigStat(p.id).todo ? 1 : 0); }, 0);

  return [
    { n: projCount('to_push'),    l: '待推送服务商',      r: '已通过待推送',          cls: 'warn', act: "gotoProjState('to_push')" },
    { n: myCfg,                  l: '待我补充执行配置',  r: '已通过未完成配置',      cls: myCfg ? 'warn' : '', act: "wfGoFirstConfig()" },
    { n: projCount('to_confirm'), l: '待服务商确认',      r: '推送后等待确认',        cls: 'warn', act: "gotoProjState('to_confirm')" },
    { n: noPlan,                 l: '待补充计划明细',    r: '执行中但计划为 0',      act: "gotoProjState('running')" },
    { n: noBat,                  l: '待补充批次',        r: '计划缺对应批次',        cls: noBat ? 'err' : '', act: "go('v-plan')" },
    { n: projCount('running'),   l: '执行中活动',        r: '本月进行中',            act: "gotoProjState('running')" },
    { n: projCount('finished'),  l: '已结束项目',        r: '预算已释放',            act: "gotoProjState('finished')" }
  ];
}

/** 工作台 AI 问答：老板一进来就能直接问，不用先找报表 */
function renderHomeAi(){
  if(typeof aiAskRender !== 'function') return;
  aiAskRender('homeAi', { stateKey:'home', chips:'home' });
}

/** 经营概览：与数据看板同源的演示体量 */
function renderHomeKpis(){
  var box = document.getElementById('homeKpis'); if(!box) return;
  var roll = orgRoll(orgRowsOf({}));
  var running = PROJECTS.filter(function(p){ return p.state === 'running' && (typeof projVisible !== 'function' || projVisible(p)); }).length;
  var todo = todoDefs().reduce(function(s, t){ return s + (Number(t.n) || 0); }, 0);
  var greet = document.getElementById('homeGreet');
  if(greet && window.MN_USER) greet.textContent = MN_USER.name;
  var cards = [
    ['带动销售额', '¥' + (roll.gmv / 10000).toFixed(1) + ' 万', '同比 +22.6%'],
    ['核销订单', roll.ord.toLocaleString('zh-CN') + ' 笔', '同比 +18.4%'],
    ['已用费用', '¥' + (roll.fee / 10000).toFixed(1) + ' 万', '预算执行正常'],
    ['执行中项目', running + ' 个', '本月进行中'],
    ['我的待办', todo + ' 项', '待处理事项']
  ];
  box.innerHTML = cards.map(function(c){
    return '<div class="kpi"><div class="kl">' + c[0] + '</div>'
      + '<div class="kv2">' + c[1] + '</div>'
      + '<div class="kd"><span class="up">' + c[2] + '</span></div></div>';
  }).join('');
}

function renderTodos(){
  var box = document.getElementById('homeTodos'); if(!box) return;
  box.innerHTML = todoDefs().map(function(t){
    return '<div class="todo ' + (t.cls || '') + '" style="cursor:pointer" onclick="' + t.act + '">'
      + '<div class="n">' + t.n + '</div><div class="l">' + t.l + '</div><div class="r">' + t.r + '</div></div>';
  }).join('');
  if(typeof renderHomeKpis === 'function') renderHomeKpis();
  if(typeof renderHomeRunning === 'function') renderHomeRunning();
}

/** 执行中活动：直接给出目标、挂券、CDP、触达入口 */
function renderHomeRunning(){
  var box = document.getElementById('homeRunningBody'); if(!box) return;
  var running = PROJECTS.filter(function(p){ return p.state === 'running' && (typeof projVisible !== 'function' || projVisible(p)); });
  if(!running.length){
    box.innerHTML = '<tr><td colspan="6" class="dim" style="text-align:center;padding:22px">暂无执行中的活动</td></tr>';
    return;
  }
  box.innerHTML = running.map(function(p){
    var st = (typeof projDisplay === 'function') ? projDisplay(p) : (PROJ_STATES[p.state] || { label:p.state, cls:'tg-n' });
    var prog = p.progress || {};
    var q = JSON.stringify(p.id).replace(/"/g, '&quot;');
    return '<tr>'
      + '<td><b>' + pnEsc(p.name) + '</b><div class="dim" style="font-size:11.5px;margin-top:2px">' + pnEsc(p.id) + '</div></td>'
      + '<td class="nowrap">' + pnEsc(p.period || '—') + '</td>'
      + '<td class="num nowrap">' + pnEsc(p.budget || '—') + '</td>'
      + '<td class="nowrap">计划 ' + (prog.plan == null ? '—' : prog.plan) + ' · 批次 ' + (prog.batch == null ? '—' : prog.batch) + '</td>'
      + '<td><span class="tg ' + (st.cls || 'tg-n') + '">' + pnEsc(st.label) + '</span></td>'
      + '<td class="nowrap">'
      +   '<button class="btn btn-o btn-xs" onclick="homeOpenGoal(' + q + ')">调整目标</button> '
      +   '<button class="btn btn-o btn-xs" onclick="go(\'v-h5\')">挂券与配置</button> '
      +   '<button class="btn btn-o btn-xs" onclick="homeOpenCdp(' + q + ')">CDP 圈选</button> '
      +   '<button class="btn btn-touch btn-xs" onclick="openTouch(' + q + ')">触达</button>'
      + '</td></tr>';
  }).join('');
}

function homeOpenGoal(projectId){
  var project = PROJECTS.find(function(p){ return p.id === projectId; });
  if(!project) return;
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
  <div class="st" style="margin-top:0">工作台
    <span class="sub">你好，<span id="homeGreet">张明</span> · 今天先看经营概览，再处理待办</span>
  </div>

  <div class="kpis" id="homeKpis"></div>

  <div class="st" style="margin-top:22px">AI 智能分析
    <span class="sub">直接用自然语言问数，也可以生成分析报表</span>
  </div>
  <div id="homeAi"></div>

  <div class="st" style="margin-top:22px">我的待办</div>
  <div class="todos" id="homeTodos"></div>

  <div class="st" style="margin-top:22px">执行中的活动
    <span class="sub">目标、挂券、CDP 圈选、触达都在这里直接进入</span>
  </div>
  <div class="tw">
    <table class="bt">
      <thead><tr>
        <th style="width:26%">项目名称</th>
        <th style="width:15%">活动周期</th>
        <th style="width:12%">核销预算</th>
        <th style="width:13%">计划 / 批次</th>
        <th style="width:9%">状态</th>
        <th>操作</th>
      </tr></thead>
      <tbody id="homeRunningBody"></tbody>
    </table>
  </div>

  <div class="st" style="margin-top:22px">消息与提醒</div>
  <div class="panel"><div class="panel-b" style="padding:6px 20px">
    <div class="msg"><span class="dot b"></span><span class="t"><b>【审批中】</b>BU01 提交「年货节乳品礼盒」，核销预算 ¥125,000.00，已在 BPM 发起审批，待审批人处理</span><span class="tm">12 分钟前</span></div>
    <div class="msg"><span class="dot"></span><span class="t"><b>【审批通过】</b>「元旦乳品满减」终审通过，项目编号 <b>2026101910000003</b> 已签发，项目状态更新为「已通过」，待创建人补充计划明细后进入待推送</span><span class="tm">1 小时前</span></div>
    <div class="msg"><span class="dot"></span><span class="t"><b>【已推送】</b>活动链接邮件已发送至 上海智士网络科技 · huwz@zhishi.com，等待服务商确认</span><span class="tm">1 小时前</span></div>
    <div class="msg"><span class="dot a"></span><span class="t"><b>【计划校验失败】</b>「双节常温奶满减」计划金额合计 ¥420,000 超出核销预算 ¥400,000，已拒绝；差异清单已下载，等待服务商重新上传</span><span class="tm">2 小时前</span></div>
    <div class="msg"><span class="dot"></span><span class="t"><b>【批次已配置】</b>「双节常温奶满减」3 个计划各回传 1 个批次（共 3 个），均已一一对应并可推送领券小程序批次</span><span class="tm">今天 10:22</span></div>
    <div class="msg"><span class="dot r"></span><span class="t"><b>【待推送】</b>「跨年暖冬饮品券」审批已通过、批次配置齐全，等待推送服务商</span><span class="tm">昨天 18:20</span></div>
  </div></div>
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
