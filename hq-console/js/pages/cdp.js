/* =============================================================================
 * pages/cdp.js — CDP 全域人群圈选与触达（项目级）
 * 与「挂券与配置」同级：先选执行中项目与已回传券批次，再圈选、确认、短信触达并留痕。
 * 人群计算复用 touch.js 的 CDP_SEGMENTS / cdpResult，保证与触达抽屉同一套口径。
 * ========================================================================== */

var CDP_TASKS = [];
var CDP_SAVED = {};
var CDP_ENTRY_PROJECT = '';
var CDP = { proj:'', batch:'', syst:'大张实业', product:'蒙牛纯牛奶', window:30, exclude:14, saved:false };

try{ CDP_TASKS = JSON.parse(localStorage.getItem('mn_cdp_tasks') || '[]') || []; }catch(e){ CDP_TASKS = []; }
try{ CDP_SAVED = JSON.parse(localStorage.getItem('mn_cdp_saved') || '{}') || {}; }catch(e){ CDP_SAVED = {}; }

function cdpPersist(){
  try{ localStorage.setItem('mn_cdp_tasks', JSON.stringify(CDP_TASKS)); }catch(e){}
  try{ localStorage.setItem('mn_cdp_saved', JSON.stringify(CDP_SAVED)); }catch(e){}
}
function cdpNow(){
  var d = new Date(), z = function(n){ return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + z(d.getMonth()+1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes());
}
function cdpProjects(){
  return (window.PROJECTS || []).filter(function(p){ return p.state === 'running' && (typeof projVisible !== 'function' || projVisible(p)); });
}
function cdpProjObj(id){
  return (window.PROJECTS || []).filter(function(p){ return p.id === id; })[0] || null;
}
function cdpBatchList(pid){
  if(typeof touchBatches !== 'function') return [];
  return touchBatches(pid).filter(function(b){ return b && b.bat; });
}
function cdpAllPlans(pid){
  return (window.PLANS || []).filter(function(x){ return (x.projectId || x.proj) === pid; });
}
function cdpCurrentBatch(){
  return cdpBatchList(CDP.proj).filter(function(b){ return b.bat === CDP.batch; })[0] || null;
}
function cdpScene(){
  var b = cdpCurrentBatch();
  if(!b) return '促复购';
  var s = (typeof touchBatchScene === 'function') ? touchBatchScene(b).scene : '';
  return s || '促复购';
}
function cdpMode(){ return /新品/.test(cdpScene()) ? 'launch' : 'wake'; }
function cdpCouponStatus(pid){
  var n = cdpBatchList(pid).length;
  return n ? { text:'挂券配置 · 已配置 ' + n + ' 个批次', cls:'tg-g' }
           : { text:'挂券配置 · 未配置', cls:'tg-a' };
}
function cdpStatus(pid){
  var sent = CDP_TASKS.some(function(t){ return t.projId === pid && t.status === '已发送'; });
  if(sent) return { text:'CDP 圈选 · 已触达', cls:'tg-g', key:'sent' };
  if(CDP_SAVED[pid]) return { text:'CDP 圈选 · 已圈选', cls:'tg-t', key:'saved' };
  return { text:'CDP 圈选 · 未圈选', cls:'tg-n', key:'none' };
}

function cdpCalc(){
  var state = {
    system:CDP.syst, product:CDP.product, window:CDP.window, exclude:CDP.exclude,
    mode:cdpMode(), unpurchased: CDP.product === '其他品牌乳品' ? 'brand' : 'product'
  };
  var r = (typeof cdpResult === 'function') ? cdpResult(state) : { count:0, amount:0, weekend:0 };
  var count = Math.round(r.count || 0);
  var aov = count ? Math.round((r.amount || 0) / count) : 0;
  var weekend = count ? Math.round((r.weekend || 0) / count * 100) : 0;
  return {
    count: count, aov: aov, weekend: weekend,
    reach: Math.round(count * 0.968),
    gmv: Math.round(count * 0.246 * (aov || 120))
  };
}

function cdpInit(){
  var q = (typeof MT !== 'undefined' && MT.parseHash) ? (MT.parseHash().q || {}) : {};
  var wanted = window.CDP_ENTRY_PROJECT || q.projectId || '';
  window.CDP_ENTRY_PROJECT = '';
  var list = cdpProjects();
  var sel = document.getElementById('cdpProj'); if(!sel) return;
  sel.innerHTML = list.length ? list.map(function(p){
    return '<option value="' + pnEsc(p.id) + '">' + pnEsc(p.name) + ' · ' + pnEsc(p.id) + '</option>';
  }).join('') : '<option value="">暂无可圈选的执行中项目</option>';
  var pid = list.some(function(p){ return p.id === wanted; }) ? wanted : (list[0] ? list[0].id : '');
  sel.value = pid;
  cdpLoadProject(pid);
}

function cdpPickProject(pid){ cdpLoadProject(pid); }

function cdpLoadProject(pid){
  CDP.proj = pid || '';
  var bs = cdpBatchList(pid);
  CDP.batch = bs[0] ? bs[0].bat : '';
  CDP.saved = !!CDP_SAVED[pid];
  cdpRenderAll();
}

function cdpPickBatch(bat){
  CDP.batch = bat;
  cdpRenderAll();
}

function cdpPickRule(field, val){
  if(field === 'window' || field === 'exclude') CDP[field] = Number(val);
  else CDP[field] = val;
  if(CDP.proj){ delete CDP_SAVED[CDP.proj]; CDP.saved = false; cdpPersist(); }
  cdpRenderAll();
}

function cdpRenderAll(){
  cdpRenderProject();
  cdpRenderBatch();
  cdpRenderRules();
  cdpRenderCalc();
  cdpRenderTasks();
  cdpRenderSteps();
}

function cdpRenderProject(){
  var box = document.getElementById('cdpProjBox'); if(!box) return;
  var p = cdpProjObj(CDP.proj);
  if(!p){ box.innerHTML = '<div class="cdp-empty">暂无可圈选的执行中项目。请先在「项目管理」把活动推进到执行中，并完成挂券配置。</div>'; return; }
  var coupon = cdpCouponStatus(p.id), cdpst = cdpStatus(p.id);
  box.innerHTML = '<div class="cdp-proj">'
    + '<div class="cdp-proj-main"><b>' + pnEsc(p.name) + '</b>'
    +   '<span>' + pnEsc(p.id) + ' · ' + pnEsc(p.period || '未设置周期') + ' · 核销预算 ' + pnEsc(p.budget || '—') + '</span></div>'
    + '<div class="cdp-status-row">'
    +   '<span class="tg ' + coupon.cls + '">' + coupon.text + '</span>'
    +   '<span class="tg ' + cdpst.cls + '">' + cdpst.text + '</span>'
    +   '<button class="btn btn-g btn-xs" onclick="openProjDetail(\'' + p.id + '\')">项目详情</button>'
    + '</div></div>';
}

function cdpRenderBatch(){
  var box = document.getElementById('cdpBatchBody'); if(!box) return;
  var bs = cdpBatchList(CDP.proj);
  if(!bs.length){
    var plans = cdpAllPlans(CDP.proj).length;
    box.innerHTML = '<div class="cdp-empty">该项目还没有已回传的券批次，无法挂载券做触达。'
      + '<div style="margin-top:8px">请先到「挂券与配置」完成批次推送与回传' + (plans ? '（当前有 ' + plans + ' 个计划待回传）' : '') + '。</div>'
      + '<button class="btn btn-o btn-xs" onclick="go(\'v-h5\')">去挂券与配置 →</button></div>';
    return;
  }
  var b = cdpCurrentBatch();
  box.innerHTML = '<div class="cdp-batch-line">'
    + '<span class="muted" style="white-space:nowrap">券批次</span>'
    + '<select class="inp" onchange="cdpPickBatch(this.value)">'
    + bs.map(function(x){ return '<option value="' + pnEsc(x.bat) + '"' + (x.bat === CDP.batch ? ' selected' : '') + '>'
        + pnEsc(x.bat) + ' · ' + pnEsc(x.btitle || x.name || x.coupon || '未命名券') + '</option>'; }).join('')
    + '</select></div>'
    + '<div class="cdp-batch-meta">'
    +   '<div>券名称<b>' + pnEsc(b.btitle || b.coupon || b.name || '—') + '</b></div>'
    +   '<div>机制<b>' + pnEsc(b.bmech || b.mech || '—') + '</b></div>'
    +   '<div>批次号<b>' + pnEsc(b.bat) + '</b></div>'
    +   '<div>面额<b>' + (b.face ? '¥' + b.face : '—') + '</b></div>'
    +   '<div>门槛<b>' + (b.thr ? '满 ¥' + b.thr : '—') + '</b></div>'
    +   '<div>有效期<b>' + pnEsc((b.bs || '—') + ' ~ ' + (b.be || '—')) + '</b></div>'
    + '</div>';
}

function cdpSystemOptions(){
  var arr = [];
  (window.CDP_SEGMENTS || []).forEach(function(s){ if(s.system && arr.indexOf(s.system) < 0) arr.push(s.system); });
  return arr.length ? arr : ['大张实业','丹尼斯','盒马鲜生'];
}
function cdpProductOptions(){
  var arr = [];
  (window.CDP_SEGMENTS || []).forEach(function(s){ if(s.product && arr.indexOf(s.product) < 0) arr.push(s.product); });
  return arr.length ? arr : ['蒙牛纯牛奶','纯甄酸奶','其他品牌乳品'];
}
function cdpOptions(arr, cur){
  return arr.map(function(x){ return '<option value="' + pnEsc(x) + '"' + (x === cur ? ' selected' : '') + '>' + pnEsc(x) + '</option>'; }).join('');
}

function cdpRenderRules(){
  var box = document.getElementById('cdpRuleBody'); if(!box) return;
  var calc = cdpCalc();
  box.innerHTML = '<div class="cdp-rules">'
    + '<div class="cdp-field"><label>历史购买时间</label>'
    +   '<select class="inp" onchange="cdpPickRule(\'window\',this.value)">'
    +   [['30','近 1 个月有购买'],['60','近 2 个月有购买'],['180','近 6 个月有购买'],['365','近 1 年有购买']].map(function(x){
          return '<option value="' + x[0] + '"' + (Number(CDP.window) === Number(x[0]) ? ' selected' : '') + '>' + x[1] + '</option>';
        }).join('')
    +   '</select></div>'
    + '<div class="cdp-field"><label>商超系统</label>'
    +   '<select class="inp" onchange="cdpPickRule(\'syst\',this.value)">' + cdpOptions(cdpSystemOptions(), CDP.syst) + '</select></div>'
    + '<div class="cdp-field"><label>目标商品</label>'
    +   '<select class="inp" onchange="cdpPickRule(\'product\',this.value)">' + cdpOptions(cdpProductOptions(), CDP.product) + '</select></div>'
    + '<div class="cdp-field"><label>防流失条件</label>'
    +   '<select class="inp" onchange="cdpPickRule(\'exclude\',this.value)">'
    +   '<option value="14"' + (CDP.exclude === 14 ? ' selected' : '') + '>近 14 天未购买</option>'
    +   '<option value="30"' + (CDP.exclude === 30 ? ' selected' : '') + '>近 30 天未购买</option>'
    +   '<option value="0"' + (CDP.exclude === 0 ? ' selected' : '') + '>不限流失状态</option>'
    +   '</select></div>'
    + '<div class="cdp-rule-note">场景：' + pnEsc(cdpScene()) + ' · 条件且关系 · 实时命中 <b id="cdpRuleCount">' + calc.count.toLocaleString('zh-CN') + '</b> 人</div>'
    + '</div>';
}

function cdpRenderCalc(){
  var calc = cdpCalc();
  var status = cdpStatus(CDP.proj);
  var aud = document.getElementById('cdpAudienceBody');
  if(aud){
    aud.innerHTML = '<div class="cdp-big"><span>' + calc.count.toLocaleString('zh-CN') + '</span><small>人 · 已排重</small></div>'
      + '<div class="cdp-aud-desc">' + pnEsc(cdpScene()) + ' 场景 · ' + pnEsc(CDP.syst) + ' · ' + pnEsc(CDP.product) + '</div>'
      + '<div class="cdp-mini-grid">'
      +   '<div class="cdp-metric"><div class="l">客单价</div><div class="n">¥' + calc.aov + '</div></div>'
      +   '<div class="cdp-metric"><div class="l">周末偏好</div><div class="n">' + calc.weekend + '%</div></div>'
      +   '<div class="cdp-metric"><div class="l">预计送达</div><div class="n">' + calc.reach.toLocaleString('zh-CN') + '</div></div>'
      +   '<div class="cdp-metric"><div class="l">预计带动 GMV</div><div class="n">¥' + (calc.gmv / 10000).toFixed(1) + ' 万</div></div>'
      + '</div>'
      + '<div class="cdp-aud-actions">'
      +   '<button class="btn btn-p btn-xs" onclick="cdpSaveAudience()">保存人群包</button>'
      +   '<span class="tg ' + status.cls + '" style="height:24px;display:inline-flex;align-items:center;">' + status.text.replace('CDP 圈选 · ','') + '</span>'
      + '</div>';
  }
  var send = document.getElementById('cdpSendBody');
  if(send){
    var b = cdpCurrentBatch();
    if(!b){
      send.innerHTML = '<div class="cdp-empty">请先选择项目并完成挂券配置，才能挂载券并发送。</div>';
    } else {
      var link = (typeof touchLink === 'function') ? touchLink(b) : '';
      var title = b.btitle || b.coupon || b.name || '专属券';
      var mech = b.bmech || b.mech || '';
      send.innerHTML = '<div class="cdp-sms">'
        + '<div class="cdp-sms-head"><b>短信 · 1069 021 8899</b><span>预计送达 96.8%</span></div>'
        + '<div class="cdp-sms-text">【蒙牛】您有一张「' + pnEsc(title) + '」待领取，' + pnEsc(mech) + '。点击 '
        +   (link ? '<span class="link">' + pnEsc(link) + '</span>' : '领取链接待生成') + ' 领取，回 T 退订。</div>'
        + '<div class="cdp-sms-coupon"><div><b>' + pnEsc(mech) + '</b><div>' + pnEsc(title) + ' · 批次 ' + pnEsc(b.bat) + '</div></div>'
        +   '<span class="tg tg-n">有效期 ' + pnEsc(b.be || '—') + '</span></div>'
        + '</div>'
        + '<div class="cdp-send-row">'
        +   '<button class="btn btn-p" id="cdpSendBtn" onclick="cdpSend()">立即发送短信触达</button>'
        +   '<button class="btn btn-o" onclick="cdpCopyPack()">复制人群包</button>'
        + '</div>'
        + '<div class="cdp-note">将向 <b>' + calc.count.toLocaleString('zh-CN') + '</b> 位命中用户下发，预计 3 分钟内完成 · 费用 0.045 元/条。'
        +   (status.key === 'sent' ? '<br><span style="color:var(--brand)">该项目已产生触达记录，可在下方记录表查看。</span>' : '') + '</div>';
    }
  }
}

function cdpRenderSteps(){
  var box = document.getElementById('cdpSteps'); if(!box) return;
  var hasProj = !!CDP.proj, hasBatch = !!cdpCurrentBatch();
  var status = cdpStatus(CDP.proj);
  var done1 = hasProj && hasBatch;
  var done2 = done1 && (!!CDP_SAVED[CDP.proj] || status.key === 'saved' || status.key === 'sent');
  var done3 = done2;
  var done4 = status.key === 'sent';
  var steps = [
    ['选择项目与券', done1], ['圈选条件', done2], ['人群确认', done3], ['触达发送', done4]
  ];
  box.innerHTML = steps.map(function(s, i){
    var cls = s[1] ? 'done' : (i === 0 || (i === 1 && done1) || (i === 2 && done2) || (i === 3 && done3) ? 'on' : '');
    return '<div class="cdp-step ' + cls + '"><i>' + (s[1] ? '✓' : (i+1)) + '</i><b>' + s[0] + '</b></div>';
  }).join('');
}

function cdpRenderTasks(){
  var box = document.getElementById('cdpTaskBody'); if(!box) return;
  var list = CDP_TASKS.filter(function(t){ return t.projId === CDP.proj; });
  if(!list.length){
    box.innerHTML = '<tr><td colspan="7" class="dim" style="text-align:center;padding:20px">当前项目还没有圈选 / 触达记录</td></tr>';
    return;
  }
  box.innerHTML = list.slice().reverse().map(function(t){
    return '<tr><td class="nowrap">' + pnEsc(t.time) + '</td><td>' + pnEsc(t.projName) + '</td>'
      + '<td class="nowrap">' + pnEsc(t.batch) + '</td><td class="num">' + Number(t.count).toLocaleString('zh-CN') + '</td>'
      + '<td>' + pnEsc(t.channel) + '</td><td><span class="tg tg-g">' + pnEsc(t.status) + '</span></td>'
      + '<td><button class="btn btn-g btn-xs" onclick="cdpCopyTask(\'' + t.id + '\')">复制摘要</button></td></tr>';
  }).join('');
}

function cdpSaveAudience(){
  var calc = cdpCalc();
  if(!CDP.proj){ MT.toast('请先选择项目', 'err'); return; }
  if(!calc.count){ MT.toast('当前条件没有命中人群', '请调整圈选条件'); return; }
  CDP_SAVED[CDP.proj] = { count:calc.count, time:cdpNow() };
  CDP.saved = true;
  cdpPersist(); cdpRenderAll();
  MT.toast('人群包已保存', '命中 ' + calc.count.toLocaleString('zh-CN') + ' 人 · 已绑定当前项目');
}

function cdpSend(){
  var calc = cdpCalc();
  if(!CDP.proj || !cdpCurrentBatch()){ MT.toast('请先选择项目与券批次', 'err'); return; }
  if(!calc.count){ MT.toast('当前条件没有命中人群', '请调整圈选条件'); return; }
  var btn = document.getElementById('cdpSendBtn');
  if(btn){ btn.disabled = true; btn.textContent = '发送中…'; }
  var p = cdpProjObj(CDP.proj);
  var b = cdpCurrentBatch();
  setTimeout(function(){
    CDP_SAVED[CDP.proj] = { count:calc.count, time:cdpNow() };
    CDP.saved = true;
    CDP_TASKS.push({
      id: 'CDP' + Date.now(), time:cdpNow(), projId:CDP.proj, projName:(p ? p.name : ''),
      batch:b.bat, count:calc.count, channel:'短信', status:'已发送', scene:cdpScene()
    });
    cdpPersist(); cdpRenderAll();
    MT.toast('短信触达任务已下发', calc.count.toLocaleString('zh-CN') + ' 条已进入发送队列 · 预计送达 96.8%');
  }, 800);
}

function cdpCopyPack(){
  var p = cdpProjObj(CDP.proj), b = cdpCurrentBatch(), calc = cdpCalc();
  if(!p || !b){ MT.toast('请先选择项目与券批次', 'err'); return; }
  var text = '【CDP 人群包】\n项目：' + p.name + '（' + p.id + '）\n券批次：' + b.bat + ' · ' + (b.btitle || b.bmech || '') + '\n人群：' + calc.count + ' 人 · ' + cdpScene() + '\n条件：' + CDP.syst + ' · ' + CDP.product + ' · 近' + CDP.window + '天购买 · 近' + CDP.exclude + '天未购买';
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(function(){ MT.toast('人群包已复制', '可直接粘贴到企微 / CRM / 短信平台'); }, function(){ MT.toast('复制失败', '请手动选择文本复制'); });
  } else { MT.toast('人群包已生成', text.replace(/\n/g, ' · ').slice(0, 80)); }
}

function cdpCopyTask(id){
  var t = CDP_TASKS.filter(function(x){ return x.id === id; })[0];
  if(!t) return;
  var text = '【CDP 触达记录】' + t.time + ' · ' + t.projName + ' · 批次 ' + t.batch + ' · ' + t.count + ' 人 · ' + t.channel + ' · ' + t.status;
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(function(){ MT.toast('记录摘要已复制', ''); }, function(){ MT.toast('复制失败', text); });
  } else { MT.toast('记录摘要', text); }
}

function cdpOpenProject(pid){
  window.CDP_ENTRY_PROJECT = pid || '';
  go('v-cdp');
}

/* ---------- 模板 ---------- */
function tplPagecdp(){
  return `<div class="view" id="v-cdp">
  <div class="cdp-head">
    <div class="st" style="margin:0">CDP 人群圈选
      <span class="sub">按项目圈选人群，挂载券后在 CDP 内完成触达</span>
    </div>
    <div class="cdp-head-r">
      <span class="muted">活动项目</span>
      <select class="inp" id="cdpProj" style="max-width:300px" onchange="cdpPickProject(this.value)"></select>
      <button class="btn btn-o btn-xs" onclick="cdpInit()">刷新</button>
    </div>
  </div>

  <div id="cdpProjBox"></div>
  <div class="cdp-steps" id="cdpSteps"></div>

  <div class="panel" style="margin-bottom:14px">
    <div class="panel-h"><h3>① 选择项目与券</h3><span class="mut">只有执行中的项目可以圈选触达；券批次来自挂券与配置</span></div>
    <div class="panel-b" id="cdpBatchBody"></div>
  </div>

  <div class="cdp-grid">
    <div class="panel">
      <div class="panel-h"><h3>② 圈选条件</h3><span class="mut">条件实时生效</span></div>
      <div class="panel-b" id="cdpRuleBody"></div>
    </div>
    <div class="panel">
      <div class="panel-h"><h3>③ 人群确认</h3><span class="mut">已排重并剔除黑名单</span></div>
      <div class="panel-b" id="cdpAudienceBody"></div>
    </div>
    <div class="panel">
      <div class="panel-h"><h3>④ 触达发送</h3><span class="mut">短信为主通道</span></div>
      <div class="panel-b" id="cdpSendBody"></div>
    </div>
  </div>

  <div class="st" style="margin-top:22px">圈选与触达记录
    <span class="sub">按项目留痕，状态与挂券配置同级</span>
  </div>
  <div class="tw">
    <table class="bt">
      <thead><tr><th style="width:130px">时间</th><th>项目</th><th style="width:110px">券批次</th><th style="width:90px">人群数</th><th style="width:70px">渠道</th><th style="width:80px">状态</th><th style="width:90px">操作</th></tr></thead>
      <tbody id="cdpTaskBody"></tbody>
    </table>
  </div>

  <div class="cdp-future"><b>后续演进：</b>打通会员小程序 OpenID 后，圈选人群无需导出，可直接在 CDP 内向微信卡包 / 小程序派券，核销结果实时回流人群资产。</div>
</div>`;
}

MT.definePage({
  id: "v-cdp",
  title: "CDP 人群圈选",
  crumb: "运营执行 / CDP 人群圈选",
  group: "运营执行",
  template: tplPagecdp
});
