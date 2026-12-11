/* =============================================================================
 * pages/touch.js — 触达（CDP / 企微 / CRM 统一跳转）
 *
 * 客户 2026-12-11 面聊的诉求（原话）：
 *   「这些 CDP、企微、CRM 在蒙牛内部是完全一套独立的系统，之前业务同学整不
 *     明白这么多系统，每个系统申请权限都要单独申请，操作也不太会。我们希望
 *     把券中台作为集团工具的一个集合性中台，通过统一入口直接跳转到 CDP、
 *     企微或 CRM 里面去。」
 *
 * 所以触达不是在本平台里再造一套人群运营，而是：
 *   ① 券中台管券：券规则、券内容、券链接都在这里生成好
 *   ② 触达时跳过去：选好要推给谁、走哪个渠道 → 带券信息跳到对应系统
 *   ③ 只有执行中的项目能触达（计划阶段不能设渠道）
 *
 * 一期为原型跳转，不打通真实接口；跳转前把券信息做成可复制的投放包。
 * ========================================================================== */

/* ---------- 触达系统清单 ---------- */
var TOUCH_SYS = [
  { id:'cdp',  name:'CDP 客户数据平台', short:'CDP',
    icon:'CDP', color:'#096C52',
    desc:'按用户标签圈人：近 1 个月在大张购买过蒙牛纯牛奶、但近 14 天未购买的用户',
    feats:['标签圈选','人群包导出','人群规模预估'],
    channels:['短信','AI 外呼','企微'] },
  { id:'wecom', name:'企业微信', short:'企微',
    icon:'企微', color:'#609C0C',
    desc:'导购 1v1、朋友圈、群聊触达；券以画面形式发出去，引导消费者再次进店',
    feats:['导购 1v1','朋友圈','群聊'],
    channels:['企微'] },
  { id:'crm',  name:'CRM 会员系统', short:'CRM',
    icon:'CRM', color:'#2C6FC4',
    desc:'按会员等级、消费频次、沉睡天数筛选会员，配合会员权益发放',
    feats:['会员等级','消费频次','沉睡天数'],
    channels:['短信','企微','AI 外呼'] }
];

function touchSys(id){ return TOUCH_SYS.filter(function(x){ return x.id === id; })[0] || null; }

/* ---------- 弹层：选择触达方式 ---------- */
var TOUCH_CUR = { proj:'', sys:'', channel:'', goal:'' };

function openTouch(projId){
  var p = (window.PROJECTS || []).filter(function(x){ return x.id === projId; })[0];
  if(!p){ MT.toast('未找到该活动', 'err'); return; }
  if(p.state !== 'running'){
    MT.toast('只有执行中的活动才能触达', 'err'); return;
  }
  TOUCH_CUR = { proj:p.id, sys:'', channel:'', goal:'' };
  touchRender();
  openDrawer('dw-touch');
}

function touchPickSys(id){
  TOUCH_CUR.sys = id;
  var s = touchSys(id);
  TOUCH_CUR.channel = (s && s.channels[0]) || '';
  touchRender();
}

function touchPickChannel(c){ TOUCH_CUR.channel = c; touchRender(); }

function touchPickGoal(g){ TOUCH_CUR.goal = g; touchRender(); }

/** 当前活动可用的券（已推送到渠道的批次） */
function touchBatches(projId){
  var p = (window.PROJECTS || []).filter(function(x){ return x.id === projId; })[0] || {};
  var list = (window.PLANS || []).filter(function(x){
    return (x.projectId || x.proj) === projId && x.bat;
  });
  /* 没批次就退回到计划本身，保证演示不空 */
  if(!list.length){
    list = (window.PLANS || []).filter(function(x){ return (x.projectId || x.proj) === projId; });
  }
  return list;
}

function touchRender(){
  var box = document.getElementById('touchBody'); if(!box) return;
  var p = (window.PROJECTS || []).filter(function(x){ return x.id === TOUCH_CUR.proj; })[0] || {};
  var batches = touchBatches(TOUCH_CUR.proj);

  var h = '';

  /* 活动摘要 */
  h += '<div class="tc-proj">'
    + '<div class="l"><h4>' + pnEsc(p.name || '—') + '</h4>'
    +   '<span class="mut">' + pnEsc(p.bu || '') + ' · ' + pnEsc(p.period || '') + '</span></div>'
    + '<div class="r"><span class="tg tg-s">执行中</span></div>'
    + '</div>';

  /* ① 选触达系统 */
  h += '<div class="st" style="margin-top:2px">① 选择触达系统</div>'
    + '<div class="tc-sys">';
  TOUCH_SYS.forEach(function(s){
    var on = TOUCH_CUR.sys === s.id;
    h += '<div class="tc-sys-i' + (on ? ' on' : '') + '" onclick="touchPickSys(\'' + s.id + '\')">'
      + '<div class="hd"><span class="badge" style="background:' + s.color + '">' + s.icon + '</span>'
      +   '<b>' + pnEsc(s.name) + '</b></div>'
      + '<div class="ds">' + pnEsc(s.desc) + '</div>'
      + '<div class="ft">' + s.feats.map(function(f){ return '<span>' + f + '</span>'; }).join('')
      +   '<span class="ch">' + s.channels.join(' / ') + '</span></div>'
      + '</div>';
  });
  h += '</div>';

  /* ② 选触达渠道 */
  if(TOUCH_CUR.sys){
    var sys = touchSys(TOUCH_CUR.sys);
    h += '<div class="st" style="margin-top:18px">② 选择触达渠道</div>'
      + '<div class="tc-ch">';
    (sys.channels || []).forEach(function(c){
      h += '<button class="tc-ch-i' + (TOUCH_CUR.channel === c ? ' on' : '') + '" onclick="touchPickChannel(\'' + c + '\')">' + c + '</button>';
    });
    h += '<span class="mut" style="margin-left:6px">渠道筛选在 ' + pnEsc(sys.short) + ' 里完成，本平台只提供入口</span></div>';
  }

  /* ③ 触达目的 */
  h += '<div class="st" style="margin-top:18px">③ 这批券用做什么</div>'
    + '<div class="tc-goal">';
  SCENE_TYPES.forEach(function(g){
    var m = sceneMeta(g);
    h += '<button class="tc-goal-i' + (TOUCH_CUR.goal === g ? ' on' : '') + '" onclick="touchPickGoal(\'' + g + '\')" title="' + pnEsc(m ? m.desc : '') + '">'
      + pnEsc(g) + '</button>';
  });
  h += '</div>';
  if(TOUCH_CUR.goal && sceneMeta(TOUCH_CUR.goal)){
    h += '<div class="fld-hint">' + pnEsc(sceneMeta(TOUCH_CUR.goal).hint) + '</div>';
  }

  /* ④ 带过去的券 */
  h += '<div class="st" style="margin-top:18px">④ 随行券信息 <span class="mut" style="font-weight:400;font-size:11.6px">（跳转后可直接取用）</span></div>';
  if(!batches.length){
    h += '<div class="tc-empty">该项目还没有可用批次，先在「计划与批次」里补充批次号</div>';
  } else {
    h += '<div class="tw scroll" style="border:1px solid var(--line2);border-radius:7px;max-height:200px">'
      + '<table class="bt mini" style="table-layout:fixed"><thead><tr>'
      + '<th style="width:110px">批次号</th><th style="width:150px">计划</th><th style="width:88px">面额</th>'
      + '<th style="width:96px">门槛</th><th>券名称</th></tr></thead><tbody>'
      + batches.map(function(b){
          return '<tr><td class="sx-mono" style="font-size:11.6px"><b>' + pnEsc(b.bat || '待回传') + '</b></td>'
            + '<td>' + pnEsc(b.name || '—') + '</td>'
            + '<td class="num">' + (b.face ? '¥' + b.face : '—') + '</td>'
            + '<td class="num">' + (b.thr ? '满 ' + b.thr : '无门槛') + '</td>'
            + '<td class="muted" style="font-size:11.6px">' + pnEsc(b.couponName || b.mech || '—') + '</td></tr>';
        }).join('')
      + '</tbody></table></div>';
  }

  /* ⑤ 跳转摘要 */
  if(TOUCH_CUR.sys){
    var sys2 = touchSys(TOUCH_CUR.sys);
    h += '<div class="tc-jump">'
      + '<div class="ic" style="background:' + sys2.color + '">' + sys2.icon + '</div>'
      + '<div class="tx"><b>即将跳转到「' + pnEsc(sys2.name) + '」</b>'
      + '<span>渠道：' + pnEsc(TOUCH_CUR.channel || '未选')
      + (TOUCH_CUR.goal ? ' · 用途：' + pnEsc(TOUCH_CUR.goal) : '')
      + ' · 随行 ' + batches.length + ' 张券</span></div>'
      + '<button class="btn btn-p btn-xs" onclick="touchGo()">打开' + pnEsc(sys2.short) + '</button>'
      + '</div>'
      + '<div class="fld-hint" style="margin-top:10px">'
      + '跳转后在 ' + pnEsc(sys2.short) + ' 里完成人群筛选与发送；券内容通过「复制投放包」带过去'
      + '</div>';
  }

  box.innerHTML = h;
}

/** 复制投放包：把券信息整理成一段可直接粘贴到 CDP/企微/CRM 的文本 */
function touchCopyPack(){
  var p = (window.PROJECTS || []).filter(function(x){ return x.id === TOUCH_CUR.proj; })[0] || {};
  var batches = touchBatches(TOUCH_CUR.proj);
  var lines = [];
  lines.push('【券投放包】' + (p.name || '') + '（' + (p.code || p.id) + '）');
  lines.push('活动周期：' + (p.period || ''));
  lines.push('归属：' + (p.bu || ''));
  if(TOUCH_CUR.goal) lines.push('用途：' + TOUCH_CUR.goal);
  lines.push('券张数：' + batches.length);
  batches.forEach(function(b){
    lines.push('- 批次 ' + (b.bat || '待回传') + '｜' + (b.name || '') + '｜'
      + (b.thr ? '满 ' + b.thr + ' 减 ' + b.face : '立减 ' + b.face));
  });

  var txt = lines.join('\n');
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(txt).then(function(){
      MT.toast('投放包已复制，可直接粘贴到 CDP / 企微 / CRM');
    }, function(){
      MT.toast('复制失败，请手动选择文本', 'err');
    });
  } else {
    MT.toast('当前浏览器不支持自动复制，请手动复制', 'err');
  }
  sysLog('触达', '复制投放包', p.name || '', TOUCH_CUR.proj, '共 ' + batches.length + ' 张券');
}

/** 实际跳转：原型阶段用提示代替，附上投放包复制入口 */
function touchGo(){
  var sys = touchSys(TOUCH_CUR.sys);
  if(!sys){ MT.toast('请先选择触达系统', 'err'); return; }
  if(!TOUCH_CUR.channel){ MT.toast('请选择触达渠道', 'err'); return; }
  if(!TOUCH_CUR.goal){ MT.toast('请选择这批券的用途', 'err'); return; }

  var p = (window.PROJECTS || []).filter(function(x){ return x.id === TOUCH_CUR.proj; })[0] || {};

  /* 原型阶段不接真实接口：记录日志 + 给出明确的下一步指引 */
  sysLog('触达', '跳转' + sys.short, p.name || '', TOUCH_CUR.proj,
    '系统 ' + sys.name + '；渠道 ' + TOUCH_CUR.channel + '；用途 ' + TOUCH_CUR.goal);

  MT.toast('已记录跳转：' + sys.name + ' · ' + TOUCH_CUR.channel);

  /* 显示完成态 */
  var box = document.getElementById('touchBody');
  if(box){
    var batches = touchBatches(TOUCH_CUR.proj);
    box.innerHTML = '<div class="tc-done">'
      + '<div class="ic" style="background:' + sys.color + '">' + sys.icon + '</div>'
      + '<h4>已跳转到「' + pnEsc(sys.name) + '」</h4>'
      + '<div class="meta">渠道：' + pnEsc(TOUCH_CUR.channel) + ' · 用途：' + pnEsc(TOUCH_CUR.goal)
      + ' · 随行 ' + batches.length + ' 张券</div>'
      + '<div class="note b" style="text-align:left;margin-top:18px">'
      +   '<b>原型说明：</b>一期不打通真实接口。生产环境点此会新窗口打开 ' + pnEsc(sys.name)
      +   '，券中台把券信息以投放包形式传过去，人群筛选与发送在那边完成。'
      + '</div>'
      + '<div class="flex" style="justify-content:center;margin-top:18px">'
      +   '<button class="btn btn-p btn-xs" onclick="touchCopyPack()">复制投放包</button>'
      +   '<button class="btn btn-o btn-xs" onclick="closeDrawer()">完成</button>'
      + '</div>'
      + '</div>';
  }
}

function tplDrawertouch(){
  return `<div class="drawer" id="dw-touch" style="width:780px">
  <div class="dw-h"><h3>触达 <span class="sub">选系统 → 选渠道 → 带券跳转</span></h3><span class="dw-x" onclick="closeDrawer()">×</span></div>
  <div class="dw-b">
    <div class="note b" style="margin-top:0">
      券中台管券，触达交给集团现有工具。选好系统和渠道后，把券信息带过去，在
      <b>CDP / 企微 / CRM</b> 里完成人群筛选与发送。
    </div>
    <div style="margin-top:14px" id="touchBody"></div>
  </div>
  <div class="dw-f">
    <div class="lft">只有执行中的活动才能触达</div>
    <div class="rgt"><button class="btn btn-g" onclick="closeDrawer()">关闭</button>
      <button class="btn btn-o" onclick="touchCopyPack()">复制投放包</button></div>
  </div>
</div>`;
}

MT.defineDrawer('dw-touch', tplDrawertouch);

/* =============================================================================
 * 挂券与配置页：把 CDP / 企微 / CRM 作为「触达系统」一并展示
 *   客户原话：「在挂券跟配置这个地方，现在设置了一个蒙牛会员服务中心，
 *   那我在这个地方再多设置几个，把 CDP、企微跟 CRM 系统展示出来。」
 * ========================================================================== */
function miniRenderTouchSys(){
  var box = document.getElementById('miniTouchSys'); if(!box) return;
  box.innerHTML = '<div class="panel"><div class="panel-h">'
    + '<h3>触达系统 <span class="tg tg-n">已打通 3 个</span></h3>'
    + '<span class="mut">券设置好之后，从这里一键跳转到对应系统做人群触达</span></div>'
    + '<div class="panel-b"><div class="mts">'
    + TOUCH_SYS.map(function(s){
        return '<div class="mts-i">'
          + '<div class="hd"><span class="badge" style="background:' + s.color + '">' + s.icon + '</span>'
          +   '<b>' + pnEsc(s.name) + '</b></div>'
          + '<div class="ds">' + pnEsc(s.desc) + '</div>'
          + '<div class="ft">' + s.channels.map(function(c){ return '<span class="tg tg-n">' + c + '</span>'; }).join('') + '</div>'
          + '</div>';
      }).join('')
    + '</div>'
    + '<div class="fld-hint" style="margin-top:12px">'
    + '以上系统在蒙牛内部各自独立，通过券中台统一入口跳转，业务同学不用再逐个申请权限</div>'
    + '</div></div>';
}
