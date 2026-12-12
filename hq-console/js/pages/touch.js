/* =============================================================================
 * pages/touch.js — 触达（CDP / 企微 / CRM 统一跳转）+ CDP 演示
 *
 * 产品流程（2026-12-12 完整版提示词）：
 *   平台准备券与可用链接 → 进入蒙牛现有触达系统 → 在目标系统圈人、选渠道、发送
 *
 * 触达抽屉首屏：
 *   ① 本次项目 / 可用批次 / 券名称 / 有效期 / 已生成的领券页链接
 *   ② 已配置的发券场景与描述随批次带出
 *   ③ 主动作 = 选择并打开 CDP / 企微 / CRM
 *   ④ 投放包 = 辅助操作（复制券链接 + 批次信息）
 *
 * CDP 演示（无真实地址时走「预览 CDP 流程」）：
 *   主案例 = 唤醒近一个月在大张买过蒙牛纯牛奶、近 14 天未复购的用户
 *   副案例 = 新品推广（品牌未购 vs 指定商品未购的差别）
 * ========================================================================== */

/* ---------- 触达系统清单 ----------
 * 短信是当前落地的主通道（1069 通道已通），企微 / AI 外呼为并行补充；
 * 小程序 OpenID 派券是后续演进方向，此处不作为可选通道，只在说明里点出。 */
var TOUCH_SYS = [
  { id:'cdp',  name:'CDP 客户数据平台', short:'CDP',
    icon:'CDP', color:'#096C52', hasDemo:true,
    desc:'按用户标签圈人，短信为主通道下发；企微与 AI 外呼按需叠加',
    feats:['标签圈选','人群包导出','人群规模预估'],
    channels:['短信','AI 外呼','企微'], main:'短信' },
  { id:'wecom', name:'企业微信', short:'企微',
    icon:'企微', color:'#609C0C', hasDemo:false,
    desc:'导购 1v1、朋友圈、群聊触达；券以画面形式发出去，引导消费者再次进店',
    feats:['导购 1v1','朋友圈','群聊'],
    channels:['企微'], main:'企微' },
  { id:'crm',  name:'CRM 会员系统', short:'CRM',
    icon:'CRM', color:'#2C6FC4', hasDemo:false,
    desc:'按会员等级、消费频次、沉睡天数筛选会员，配合会员权益发放',
    feats:['会员等级','消费频次','沉睡天数'],
    channels:['短信','企微','AI 外呼'], main:'短信' }
];

function touchSys(id){ return TOUCH_SYS.filter(function(x){ return x.id === id; })[0] || null; }

/* ---------- 触达目标地址配置（演示：CDP 未配真实地址 → 走预览流程） ---------- */
var TOUCH_TARGET = {
  cdp:   { url:'',         label:'预览 CDP 流程' },   /* 无真实地址 */
  wecom: { url:'',         label:'预览企微流程' },
  crm:   { url:'',         label:'预览 CRM 流程' }
};

/* ---------- 弹层状态 ---------- */
var TOUCH_CUR = { proj:'', sys:'', batch:'' };

function openTouch(projId){
  var p = (window.PROJECTS || []).filter(function(x){ return x.id === projId; })[0];
  if(!p){ MT.toast('未找到该项目', 'err'); return; }
  if(p.state !== 'running'){
    MT.toast('只有执行中的项目才能触达', 'err'); return;
  }
  TOUCH_CUR = { proj:p.id, sys:'', batch:'' };
  touchRender();
  openDrawer('dw-touch');
}

function touchPickSys(id){
  TOUCH_CUR.sys = id;
  touchRender();
}

function touchPickBatch(batch){ TOUCH_CUR.batch = batch; touchRender(); }

function touchBatchScene(batch){
  return (typeof MINI_PUSH === 'undefined' ? [] : MINI_PUSH).find(function(task){
    return task.bat === batch.bat && task.scene;
  }) || batch;
}

/** 当前项目可用的券（已推送到渠道的批次）；无批次时退回计划，且不标可投放 */
function touchBatches(projId){
  var list = (window.PLANS || []).filter(function(x){
    return (x.projectId || x.proj) === projId && x.bat;
  });
  /* 无批次号时退回计划本身，但要明确标「待回传」，不能当可投放 */
  if(!list.length){
    list = (window.PLANS || []).filter(function(x){ return (x.projectId || x.proj) === projId; });
  }
  return list;
}

/** 生成领券页链接（演示：用项目 + 批次号拼一个可展示的链接） */
function touchLink(b){
  var code = (b && b.bat) || '';
  if(!code) return '';
  return b.link || b.pageUrl || 'https://coupon.mengniu.example.com/r/' + encodeURIComponent(code);
}

function touchRender(){
  var box = document.getElementById('touchBody'); if(!box) return;
  var p = (window.PROJECTS || []).filter(function(x){ return x.id === TOUCH_CUR.proj; })[0] || {};
  var batches = touchBatches(TOUCH_CUR.proj);
  var hasRealBatch = batches.some(function(b){ return !!b.bat; });

  var h = '';

  /* ========== 首屏：本次项目 + 可用批次 / 券 / 链接 / 场景 ========== */
  h += '<div class="tc-proj">'
    + '<div class="l"><h4>' + pnEsc(p.name || '—') + '</h4>'
    +   '<span class="mut">' + pnEsc(p.bu || '') + ' · ' + pnEsc(p.period || '') + '</span></div>'
    + '<div class="r"><span class="tg tg-s">执行中</span></div>'
    + '</div>';

  /* 批次 + 券 + 链接 + 场景 一览（可勾选批次，随所选批次显示场景） */
  h += '<div class="st" style="margin-top:6px">可用批次与券 <span class="mut" style="font-weight:400;font-size:11.6px">（投放包可整体复制）</span></div>';
  if(!batches.length){
    h += '<div class="tc-empty">该项目还没有可用批次，先在「计划与批次」里补充批次号；待回传计划不标为可投放</div>';
  } else if(!hasRealBatch){
    h += '<div class="tc-empty">以下计划均<b>待回传批次</b>，暂不能投放；请先在「计划与批次」补齐批次号</div>';
    h += '<div class="tw scroll" style="border:1px solid var(--line2);border-radius:7px;max-height:180px">'
      + '<table class="bt mini" style="table-layout:fixed"><thead><tr>'
      + '<th style="width:120px">计划</th><th>券名称</th><th style="width:80px">状态</th></tr></thead><tbody>'
      + batches.map(function(b){ return '<tr><td>' + pnEsc(b.name || '—') + '</td>'
          + '<td class="muted">' + pnEsc(b.couponName || b.mech || '—') + '</td>'
          + '<td><span class="tg tg-n">待回传</span></td></tr>'; }).join('')
      + '</tbody></table></div>';
  } else {
    h += '<div class="tc-batch-list">';
    batches.forEach(function(b){
      var link = touchLink(b);
      var on = TOUCH_CUR.batch === b.bat;
      var scene = touchBatchScene(b).scene || '';
      h += '<button type="button" class="tc-batch-i' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-batch="' + pnEsc(b.bat) + '" onclick="touchPickBatch(this.dataset.batch)">'
        + '<div class="hd"><span class="sx-mono" style="font-size:11.6px"><b>' + pnEsc(b.bat) + '</b></span>'
        +   '<span class="tg tg-g" style="margin-left:6px">已回传</span>'
        +   (b.valid || b.be ? '<span class="mut" style="margin-left:6px;font-size:11px">有效期 ' + pnEsc(b.valid || (b.bs + ' ~ ' + b.be)) + '</span>' : '') + '</div>'
        + '<div class="nm">' + pnEsc(b.btitle || b.couponName || b.coupon || b.name || '—') + '</div>'
        + '<div class="meta">' + (b.thr ? '满 ' + b.thr + ' 减 ' + b.face : '立减 ' + b.face)
        +   (b.grant ? ' · ' + pnEsc(b.grant) : '') + '</div>'
        + (link ? '<div class="link">领券页链接：' + pnEsc(link) + '</div>' : '')
        + (scene ? '<div class="scene"><span class="tg tg-n">场景：' + pnEsc(scene) + '</span></div>' : '')
        + '</button>';
    });
    h += '</div>';
  }

  /* ========== ① 选择触达系统（主动作） ========== */
  h += '<div class="st" style="margin-top:18px">① 选择触达系统</div>'
    + '<div class="tc-sys">';
  TOUCH_SYS.forEach(function(s){
    var on = TOUCH_CUR.sys === s.id;
    h += '<button type="button" class="tc-sys-i' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-system="' + s.id + '" onclick="touchPickSys(this.dataset.system)">'
      + '<div class="hd"><span class="badge" style="background:' + s.color + '">' + s.icon + '</span>'
      +   '<b>' + pnEsc(s.name) + '</b></div>'
      + '<div class="ds">' + pnEsc(s.desc) + '</div>'
      + '<div class="ft">' + s.feats.map(function(f){ return '<span>' + f + '</span>'; }).join('')
      +   '<span class="ch">' + s.channels.map(function(c){
            /* 主通道单独描边强调，其余保持普通文字，避免三条通道看起来同等重要 */
            return c === s.main
              ? '<b class="ch-main" title="当前落地的主通道">' + c + '（主）</b>'
              : c;
          }).join(' / ') + '</span></div>'
      + '</button>';
  });
  h += '</div>';

  /* ========== ④ 跳转动作 ========== */
  if(TOUCH_CUR.sys){
    var sys2 = touchSys(TOUCH_CUR.sys);
    var target = TOUCH_TARGET[TOUCH_CUR.sys] || { url:'', label:'预览' };
    var isDemo = !target.url;
    var selBatch = TOUCH_CUR.batch ? batches.filter(function(b){ return b.bat === TOUCH_CUR.batch; })[0] : null;

    h += '<div class="tc-jump">'
      + '<div class="ic" style="background:' + sys2.color + '">' + sys2.icon + '</div>'
      + '<div class="tx"><b>' + (sys2.id === 'cdp' ? '进入 ' : (isDemo ? '预览 ' : '打开 ')) + '「' + pnEsc(sys2.name) + '」</b>'
      + '<span>' + (selBatch ? '所选批次 ' + pnEsc(selBatch.bat) : '请先选定券批次')
      + '</span></div>'
      + (isDemo && sys2.id !== 'cdp' ? '<span class="mut">待配置地址</span>'
        : '<button class="btn btn-p btn-xs" onclick="touchGo()"' + (selBatch ? '' : ' disabled') + '>' + (sys2.id === 'cdp' ? '进入 人群触达' : (isDemo ? '预览流程' : '打开' + pnEsc(sys2.short))) + '</button>')
      + '</div>'
      + '<div class="fld-hint" style="margin-top:10px">'
      + (isDemo
          ? (sys2.id === 'cdp' ? '使用当前项目与券批次进入 人群触达。' : '目标地址待配置，可先复制投放包。')
          : '跳转后在 ' + pnEsc(sys2.short) + ' 里完成人群筛选与发送；券内容通过「复制投放包」带过去')
      + '</div>';
  }

  box.innerHTML = h;
}

/** 复制投放包：把券信息 + 领券页链接整理成可粘贴文本 */
function touchCopyPack(){
  var p = (window.PROJECTS || []).filter(function(x){ return x.id === TOUCH_CUR.proj; })[0] || {};
  var batches = touchBatches(TOUCH_CUR.proj).filter(function(batch){
    return batch.bat && (!TOUCH_CUR.batch || batch.bat === TOUCH_CUR.batch);
  });
  if(!batches.length){ MT.toast('暂无已回传的券批次', 'err'); return; }
  var lines = [];
  lines.push('【券投放包】' + (p.name || '') + '（' + (p.code || p.id) + '）');
  lines.push('项目周期：' + (p.period || ''));
  lines.push('归属：' + (p.bu || ''));
  lines.push('券张数：' + batches.length);
  batches.forEach(function(b){
    var link = touchLink(b);
    lines.push('- 批次 ' + (b.bat || '待回传') + '｜' + (b.btitle || b.coupon || b.name || '')
      + '｜' + (b.thr ? '满 ' + b.thr + ' 减 ' + b.face : '立减 ' + b.face)
      + (link ? '｜领券页链接 ' + link : ''));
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

function touchGo(){
  var sys = touchSys(TOUCH_CUR.sys);
  if(!sys) return;
  var project = PROJECTS.find(function(p){ return p.id === TOUCH_CUR.proj && p.state === 'running'; });
  if(!project){ MT.toast('只有执行中的项目才能触达', 'err'); return; }
  var batch = touchBatches(project.id).find(function(b){ return b.bat && b.bat === TOUCH_CUR.batch; });
  if(!batch){ MT.toast('请先选择已回传的券批次', 'err'); return; }
  var target = TOUCH_TARGET[sys.id] || {};
  if(target.url){ window.open(target.url, '_blank', 'noopener,noreferrer'); return; }
  if(sys.id === 'cdp'){
    if(typeof cdpOpenProject === 'function'){ closeDrawer(); cdpOpenProject(project.id,batch.bat); }
    else MT.toast('人群触达未加载');
    return;
  }
  MT.toast(sys.short + '尚未配置目标地址，可先复制投放包');
}

/* 人群预估基于本地演示分组。时间以同一模拟观察日回溯。 */
function cdpResult(state){
  return CDP_SEGMENTS.filter(function(segment){
    if(segment.system !== state.system || segment.days > state.window || segment.days <= state.exclude) return false;
    if(state.mode === 'wake') return segment.product === state.product && segment.days > state.exclude;
    if(state.unpurchased === 'brand') return segment.outsideBrand === true;
    return !segment.outsideBrand && segment.product !== state.product;
  }).reduce(function(result, segment){
    result.count += segment.count;
    result.amount += segment.count * segment.aov;
    result.weekend += segment.count * segment.weekend;
    return result;
  }, {count:0, amount:0, weekend:0});
}

function tplDrawertouch(){
  return `<div class="drawer" id="dw-touch" style="width:800px">
  <div class="dw-h"><h3>触达 <span class="sub">平台准备券与链接 → 进入触达系统圈人、选渠道、发送</span></h3><span class="dw-x" onclick="closeDrawer()">×</span></div>
  <div class="dw-b">
    <div class="note b" style="margin-top:0">
      平台管券，触达交给集团现有工具。选好券和目标系统后，在
      <b>CDP / 企微 / CRM</b> 里完成人群筛选与发送。
    </div>
    <div style="margin-top:14px" id="touchBody"></div>
  </div>
  <div class="dw-f">
    <div class="lft">只有执行中的项目才能触达</div>
    <div class="rgt"><button class="btn btn-g" onclick="closeDrawer()">关闭</button>
      <button class="btn btn-o" onclick="touchCopyPack()">复制投放包</button></div>
  </div>
</div>`;
}

MT.defineDrawer('dw-touch', tplDrawertouch);
