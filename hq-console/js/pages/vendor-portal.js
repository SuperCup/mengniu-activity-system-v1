/* =============================================================================
 * pages/vendor-portal.js — 服务商操作页
 * 服务商端与总部端分离，此处展示邮件链接进入后的确认 / 提报动作。
 * ========================================================================== */

/* ---------- 模板：v-vendor ---------- */
function tplPagevendor(){
  return `<div class="view" id="v-vendor">
  <div class="panel">
    <div class="panel-h">
      <h3>服务商操作页 <span class="tg tg-a">免登录 · 邮件链接进入</span></h3>
      <span class="muted">按执行步骤推进，当前步骤完成后进入下一步</span>
    </div>
    <div class="panel-b">
      <div class="cbox"><b>服务商没有系统账号。</b>打开邮件中的专属链接即可进入本页，令牌与项目编号绑定，项目终止即回收。页面只展示该项目，不暴露预算总额与内部审批意见。</div>

      <!-- 项目摘要 -->
      <div class="vsum"></div>
      <!-- 执行步骤导航：仅显示当前步骤内容 -->
      <div class="vstepbar" id="venStepBar">
        <button class="vstep-tab on" type="button" data-step="1" onclick="vendorGoStep(1)"><span class="vn">1</span><span class="vt"><b>确认执行</b><small id="venStepTab1">已完成</small></span></button>
        <button class="vstep-tab" type="button" data-step="2" onclick="vendorGoStep(2)"><span class="vn">2</span><span class="vt"><b>下载批次计划</b><small id="venStepTab2">待下载</small></span></button>
        <button class="vstep-tab" type="button" data-step="3" onclick="vendorGoStep(3)"><span class="vn">3</span><span class="vt"><b>回传批次</b><small id="venStepTab3">待提交</small></span></button>
        <button class="vstep-tab" type="button" data-step="4" onclick="vendorGoStep(4)"><span class="vn">4</span><span class="vt"><b>上传订单数据</b><small id="venStepTab4">待上传</small></span></button>
      </div>

      <!-- ① 确认执行 -->
      <div class="vstep-panel on" data-step="1">
        <div class="vsec"></div>
        <div class="vmail-entry">
          <div class="vmail-entry-ic">✉</div>
          <div class="vmail-entry-tx"><b>邮件通知示例</b><small>服务商邮箱收到的专属链接邮件；无需登录，点击即可进入</small></div>
          <button class="btn btn-o btn-xs" type="button" onclick="go('v-vendor-mail')">查看邮件示例 →</button>
        </div>

        <div class="vstep-nav"><span class="mut">步骤 1 / 4</span><div><button class="btn btn-p" type="button" onclick="vendorGoStep(2)">下一步：下载批次计划 →</button></div></div>
      </div>

      <!-- ② 下载批次计划 -->
      <div class="vstep-panel" data-step="2">
        <div class="vsec">
          <div class="vsec-h"><b>下载批次计划与券图</b><span class="tg tg-a" id="venStepState2">待下载</span></div>
          <div class="file"><span class="ic">XLS</span><span class="nm">双节常温奶满减_批次计划.xlsx<small>总部下发 · 以当前已保存的批次配置为准</small></span><button class="btn btn-o btn-xs" type="button" onclick="vendorDownloadPlans()">下载</button>
            <button class="btn btn-o btn-xs" type="button" onclick="vendorDownloadPlanImages()">下载券图</button></div>
          <div class="note b">文件含「批次计划」「项目零售商」「项目商品」「可发券商户号」「填写说明」五个 Sheet，明细按项目与计划 ID 关联。按已保存的配置在微信支付后台建券，批次号由商户平台生成。</div>
        </div>
        <div id="venPlanPreview"></div>
        <div class="vstep-nav"><span class="mut">步骤 2 / 4</span><div><button class="btn btn-g" type="button" onclick="vendorGoStep(1)">← 上一步</button> <button class="btn btn-p" type="button" onclick="vendorSimulateStep(2)">完成下载，进入下一步 →</button></div></div>
      </div>

      <!-- ③ 回传批次 -->
      <div class="vstep-panel" data-step="3">
        <div class="vsec">
          <div class="vsec-h"><b>回传已配置批次（批次号）</b><span class="tg tg-a" id="venStepState3">待提交</span></div>
          <div class="note b" style="margin-top:0">在微信支付商户平台配置批次后，按计划逐条回传<b>批次号</b>即可；计划 ID 使用「计划与批次」中的计划 ID（如 ZS-HD-202612-A），不需要回传微信商户号，商户号由总部维护。</div>

          <div class="vimp-bar">
            <div class="vimp-ico">XLS</div>
            <div class="vimp-tx"><b>批量导入批次号</b><small>支持 .xlsx / .csv；按「计划ID、批次号」批量填充，计划ID 与「计划与批次」保持一致，导入后仍需提交回传</small></div>
            <div class="vimp-btns">
              <button class="btn btn-o btn-xs" type="button" onclick="vendorDownloadReturnTemplate()">下载回传模板</button>
              <button class="btn btn-p btn-xs" type="button" onclick="vendorOpenImport()">批量导入</button>
            </div>
          </div>

          <div class="tw scroll" style="margin-top:10px">
            <table class="bt mini" style="table-layout:fixed">
              <thead><tr>
                <th style="width:30%">计划名称</th><th style="width:28%">计划 ID</th>
                <th style="width:26%">批次号<em style="color:var(--red)">*</em></th>
                <th>校验</th>
              </tr></thead>
              <tbody id="venUpBody"><tr><td colspan="5" class="empty-row">加载中…</td></tr></tbody>
            </table>
          </div>
          <div class="vsec-act">
            <button class="btn btn-p" type="button" onclick="vendorSubmit()">提交回传</button>
            <button class="btn btn-o" type="button" onclick="vendorFillDemo()">填入示例</button>
            <span class="mut">批量导入只填充表格；提交后总部端「计划与批次」可见</span>
          </div>
        </div>
        <div class="vstep-nav"><span class="mut">步骤 3 / 4</span><div><button class="btn btn-g" type="button" onclick="vendorGoStep(2)">← 上一步</button> <button class="btn btn-p" type="button" onclick="vendorSimulateStep(3)">完成回传，进入下一步 →</button></div></div>
      </div>

      <!-- ④ 上传订单数据 -->
      <div class="vstep-panel" data-step="4">
        <div class="vsec">
          <div class="vsec-h"><b>上传订单数据</b><span class="tg tg-a" id="venStepState4">待上传</span></div>
          <div id="venOrderPending">
            <div class="drop"><b>点击或拖拽上传订单数据</b>支持 xlsx / csv，单文件 ≤20MB<span class="sm">须含「批次编码」，一条订单只归属一个批次</span></div>
            <div class="vsec-act"><button class="btn btn-p" type="button" onclick="vendorSimulateStep(4)">校验订单并完成</button><span class="mut">查看批次归属校验结果</span></div>
          </div>
          <div id="venOrderDone" style="display:none">
            <div class="file"><span class="ic">XLS</span><span class="nm">双节常温奶满减_订单_20261021.xlsx<small>12,428 条订单 · 3 个批次均已归属 · 2026-10-21 10:25</small></span><button class="btn btn-o btn-xs" type="button" onclick="MT.toast('订单明细为原型预览数据')">查看</button></div>
            <div class="vres ok"><span class="ic">✓</span><span class="bd"><b>批次归属校验通过</b>全部订单都能对上已回传的 3 个批次，无孤儿订单、无重复归属。</span></div>
          </div>
        </div>
        <div class="vstep-nav"><span class="mut">步骤 4 / 4</span><div><button class="btn btn-g" type="button" onclick="vendorGoStep(3)">← 上一步</button> <button class="btn btn-p" type="button" onclick="vendorSimulateStep(4)">完成上传</button></div></div>
      </div>

      <div class="note"><b>服务商可见范围：</b>项目名称与 ID、周期、核销预算（用于配券）、机制附件、计划与批次数据、校验结果。<b>不可见：</b>内部审批意见与审批人、其他服务商的项目、其他 BU 的数据。</div>
    </div>
  </div>
</div>`;
}

/* =============================================================================
 * 服务商回传：批次号（一个计划 = 一个批次；计划 ID 与「计划与批次」一致）
 * ========================================================================== */
var VEN_ROWS = [];
var VEN_STEP = 1;
var VEN_DONE = { 1:true, 2:false, 3:false, 4:false };
var VEN_IMP = { rows:[], good:0, bad:0, fileName:'' };

function vendorProject(){
  const route=MT.parseHash();
  const id=route.page==='v-vendor'&&route.q.projectId;
  return PROJECTS.find(p=>(id?p.id===id:p.state==='running')&&['pushed','to_confirm','confirmed','configured','running'].includes(p.state));
}
function vendorPlans(){
  const p=vendorProject();
  return p?PLANS.filter(x=>(x.projectId||x.proj)===p.id):[];
}
function vendorAccept(){
  const p=vendorProject();
  if(!p||!['pushed','to_confirm'].includes(p.state))return;
  p.state='confirmed';p.confirmedAt=p.saved=wfNow();
  sysLog('服务商协作','确认执行',p.name,p.code,'服务商确认执行');
  wfRefresh();renderVendorUpload();MT.toast('已确认');
}
var VEN_ACTIVE='';
function renderVendorUpload(){
  const p=vendorProject(),root=document.getElementById('v-vendor');
  const summary=root.querySelector('.vsum');
  root.querySelectorAll('.vstep-panel,.vstepbar').forEach(el=>el.style.display=p?'':'none');
  if(!p){summary.textContent='该项目不存在或确认链接已失效';return}
  if(VEN_ACTIVE!==p.id){
    VEN_ACTIVE=p.id;VEN_DONE={1:false,2:false,3:false,4:false};
    VEN_IMP={rows:[],good:0,bad:0,fileName:''};
    vendorGoStep(1,true);
  }
  VEN_DONE[1]=!['pushed','to_confirm'].includes(p.state);
  const stats=projectCounts(p.id);
  summary.innerHTML='<div class="vsum-h"><b>'+pnEsc(p.name)+'</b><span class="sx-mono">'+pnEsc(p.code)+'</span><span class="tg tg-g">'+projDisplay(p).label+'</span></div>'+
    '<div class="vsum-kv"><div><span>项目周期</span><b>'+pnEsc(p.period)+'</b></div><div><span>投放平台</span><b>'+pnEsc(p.platform)+'</b></div><div><span>服务商</span><b>'+pnEsc(p.vendor)+'</b></div><div><span>计划 / 批次</span><b>'+stats.plan+' 个计划 · '+stats.batch+' 个批次</b></div></div>';
  root.querySelector('.vstep-panel .vsec').innerHTML='<div class="vsec-h"><b>确认执行</b></div>'+(VEN_DONE[1]?'<div class="vres ok">已确认执行 · '+pnEsc(p.name)+'</div>':'<button class="btn btn-p" onclick="vendorAccept()">确认执行</button>');
  root.querySelector('.vmail-entry').hidden=!!MT.parseHash().q.projectId;
  root.querySelectorAll('.file .nm').forEach((el,i)=>{if(el.firstChild?.nodeType===3)el.firstChild.textContent=p.name+(i?'_订单.xlsx':'_批次计划.xlsx')});
  var body = document.getElementById("venUpBody"); if(!body) return;
  VEN_ROWS = vendorPlans().map(function(p){
    return { uid:p.id, pid:p.pid || p.id, plan:p.name, bat:p.bat || "", err:"", done:p.bstat === "已回传" };
  });
  VEN_DONE[3] = VEN_ROWS.length > 0 && VEN_ROWS.every(function(r){ return !!r.done; });
  venUpRender();
  vendorRenderPlanPreview();
  vendorStepSync();
}

function venUpRender(){
  var body = document.getElementById("venUpBody"); if(!body) return;
  var h = "";
  VEN_ROWS.forEach(function(r, i){
    h += "<tr><td><b>" + pnEsc(r.plan) + "</b></td>"
      + "<td class=\"sx-mono\" style=\"font-size:11.4px\">" + pnEsc(r.pid) + "</td>"
      + "<td><input class=\"inp\" style=\"width:100%\" value=\"" + vsEsc(r.bat) + "\" placeholder=\"如 23020105\" oninput=\"venUpSet(" + i + ",'bat',this.value)\"></td>"
      + "<td>" + (r.err ? "<span class=\"tg tg-r\">" + pnEsc(r.err) + "</span>" : (r.done ? "<span class=\"tg tg-g\">✓ 已回传</span>" : "<span class=\"mut\">待校验</span>")) + "</td></tr>";
  });
  body.innerHTML = h || "<tr><td colspan=\"4\" class=\"empty-row\">本项目暂无待回传计划</td></tr>";
}

function venUpSet(i, f, v){
  if(!VEN_ROWS[i]) return;
  VEN_ROWS[i][f] = v;
  VEN_ROWS[i].err = "";
  VEN_ROWS[i].done = false;
  VEN_DONE[3] = false; VEN_DONE[4] = false;
  if(typeof vendorStepSync === 'function') vendorStepSync();
}

function vendorFillDemo(){
  var seq = [23020101, 23020102, 23020103];
  VEN_ROWS.forEach(function(r, i){
    if(!r.bat) r.bat = String(seq[i] || (23020110 + i));
    r.err = "";
  });
  VEN_DONE[3] = false; VEN_DONE[4] = false;
  venUpRender();
  if(typeof vendorStepSync === 'function') vendorStepSync();
}

function vendorSubmit(){
  if(!VEN_ROWS.length){ MT.toast("本项目暂无待回传计划", "err"); return; }
  var errs = 0;
  VEN_ROWS.forEach(function(r){
    var bat = String(r.bat || "").trim();
    r.err = "";
    if(!bat){ r.err = "批次号必填"; errs++; }
    else if(!/^\d{6,20}$/.test(bat)){ r.err = "批次号须为 6~20 位数字"; errs++; }
    else {
      var clash = (window.PLANS || []).filter(function(p){ return p.id !== r.uid && String(p.bat || "") === bat; })[0];
      if(clash){ r.err = "已被「" + clash.name + "」占用"; errs++; }
    }
  });
  if(errs){ venUpRender(); MT.toast("有 " + errs + " 条回传信息未通过校验", "err"); return; }

  VEN_ROWS.forEach(function(r){
    var p = (window.PLANS || []).filter(function(x){ return x.id === r.uid || x.pid === r.pid; })[0];
    if(!p) return;
    p.bat = String(r.bat).trim();
    p.bstat = "已回传";
    p.batchedAt = (typeof wfNow === "function") ? wfNow() : "";
    if(p.batchForm){ p.batchForm.batNo = p.bat; }
    r.done = true;
  });
  VEN_DONE[3] = true; VEN_DONE[4] = false;
  mnPersist();
  renderVendorUpload();
  sysLog("服务商协作", "回传批次号", vendorProject().name,vendorProject().code,
    VEN_ROWS.map(function(r){ return r.pid + " → " + r.bat; }).join("；"));
  MT.toast("已回传 " + VEN_ROWS.length + " 个批次，批次号已写回计划");
}

MT.defineDrawer && 0;


/* 下载数据与完善批次同源；不读取尚未保存的抽屉草稿。 */
function vendorValue(){
  for(var i=0;i<arguments.length;i++) if(arguments[i] !== undefined && arguments[i] !== null && arguments[i] !== '') return arguments[i];
  return '';
}
function vendorPlanFields(p){
  var b=p.batchForm || {}, pr=(window.PROJECTS || []).filter(function(x){return x.id === (p.projectId || p.proj);})[0] || {};
  var type=vendorValue(b.mechType,p.mechType,'满减'), exchange=type === '减至';
  return [
    ['项目编号',projCodeText(p.projectId || p.proj)],['项目名称',pr.name || ''],
    ['项目周期',pr.period || ''],['投放平台',pr.platform || '微信支付'],
    ['计划ID',p.pid || p.id],['计划名称',p.name || ''],
    ['计划预算（元）',vendorValue(p.budget)],['机制',p.mech || p.bmech || ''],
    ['券名称',vendorValue(b.name,p.btitle,p.coupon)],['批次号',vendorValue(p.bat,b.batNo)],
    ['机制类型',type],['券面额（元）',exchange ? '' : vendorValue(b.face,p.face)],
    ['减至价（元）',exchange ? vendorValue(b.face,p.face) : ''],
    ['优惠门槛方式',exchange ? (b.thrMode === 'amt' ? '订单金额满' : '不限制订单优惠门槛') : '满减门槛'],
    ['使用门槛／订单金额（元）',exchange && b.thrMode !== 'amt' ? '' : vendorValue(b.thr,p.thr)],
    ['商品最高单价（元）',exchange ? vendorValue(b.maxPrice,p.maxPrice) : ''],
    ['可用开始时间',vendorValue(b.start,p.bs,p.s)],['可用结束时间',vendorValue(b.end,p.be,p.e)],
    ['可用时间方式',b.validMode === 'after' ? '有效期内领券后指定天数可用' : '有效期内任意时间可用'],
    ['领券后可用天数',b.validMode === 'after' ? vendorValue(b.validDays) : ''],
    ['发放总上限（张）',vendorValue(b.cap,p.bqty,p.qty)],
    ['单人可领个数',vendorValue(b.user)],['使用说明（消费者可见）',vendorValue(b.desc)],
    ['超预算处理',b.overBudget === 'stop' ? '停止发放' : vendorValue(b.overBudget)],
    ['批次状态',p.bstat || ''],['零售商明细条数',(p.retRows || []).length],['商品明细条数',(p.skuRows || []).length]
  ];
}
function vendorPlanWorkbook(){
  var omitted=['项目编号','项目名称','项目周期','计划名称','超预算处理','批次状态','零售商明细条数','商品明细条数'];
  function downloadFields(p){return vendorPlanFields(p).filter(function(f){return omitted.indexOf(f[0]) < 0;}).map(function(f){return [f[0],f[0] === '批次号' ? '' : f[1]];});}
  var plans=vendorPlans(), fields=downloadFields({});
  var main=[fields.map(function(x){return x[0];})];
  var ret=[['计划ID','门店编码','零售商名称','门店名称','省份','城市','微信商户号','经度','纬度']];
  var sku=[['计划ID','69码','商品名称','店内码','店内码所属零售商']];
  plans.forEach(function(p){
    main.push(downloadFields(p).map(function(x){return x[1];}));
    var ids=[p.projectId || p.proj || '',p.id,p.pid || '',p.name || ''];
    (p.retRows || []).forEach(function(r){ret.push([p.pid || p.id].concat([r.sid || '',r.ret || '',r.store || r.n || '',r.prov || '',r.city || '',r.mch || '',vendorValue(r.lng),vendorValue(r.lat)]));});
    (p.skuRows || []).forEach(function(r){
      var inCode=String(r.inCode || '').trim();
      var owners=[];
      if(inCode){
        var source=vendorValue(r.owner,r.rets,[]);
        (Array.isArray(source) ? source : [source]).forEach(function(value){
          String(value).split(/[、,，;；\/\r\n]+/).forEach(function(owner){
            owner=owner.trim(); if(owner && owners.indexOf(owner) < 0) owners.push(owner);
          });
        });
      }
      if(!owners.length) owners=[''];
      owners.forEach(function(owner){sku.push([p.pid || p.id,r.code || '',r.name || r.n || '',inCode,owner]);});
    });
  });
  var mchs = [['微信商户号']], mchSeen = {};
  (window.MINI_APPS || []).forEach(function(a){
    (a.mchs || []).forEach(function(m){
      if(!mchSeen[m]){ mchSeen[m] = 1; mchs.push([m]); }
    });
  });
  if(mchs.length === 1) mchs.push(['尚未提供可发券商户号']);
  return [{name:'批次计划',rows:main},{name:'项目零售商',rows:ret},{name:'项目商品',rows:sku},{name:'可发券商户号',rows:mchs},{name:'填写说明',rows:[
    ['事项','说明'],['数据来源','下载时当前项目已保存的完善批次配置；空白表示尚未填写，不编造配置。'],
    ['明细关联','项目零售商、项目商品均以计划ID关联批次计划。'],
    ['编码格式','项目编号、计划ID、门店编码、批次号、微信商户号、69码及店内码均为文本，请勿转为数值。'],
    ['可发券商户号','见「可发券商户号」Sheet：配券时只能使用清单内的商户号；清单由总部在小程序详情维护，推送后锁定。'],
    ['批次号','此列留空，等待服务商在微信支付后台建券后上传补充。'],
    ['商品零售商','无店内码时所属零售商留空；有店内码且关联多个零售商时，每个零售商单独一行。'],
    ['机制','满减填写券面额与门槛；减至填写减至价、优惠门槛方式及商品最高单价。'],
    ['可用时间','领券后指定天数仍受可用开始、结束时间约束；项目结束后不可用。'],
    ['回传','在微信支付后台建券后，使用批次回传模板保留项目编号、计划ID，填写实际批次号；商户号无需回传。']
  ]}];
}
function vendorReturnWorkbook(){
  var rows=[['项目编号','计划ID','计划名称','券名称','批次号']];
  vendorPlans().forEach(function(p){rows.push([projCodeText(p.projectId || p.proj),p.pid || p.id,p.name || '',vendorValue((p.batchForm || {}).name,p.btitle,p.coupon),'']);});
  return [{name:'批次回传',rows:rows},{name:'填写说明',rows:[
    ['字段／事项','填写规则'],['项目编号、计划ID','系统预填，不得修改；计划ID 与「计划与批次」页面一致（如 ZS-HD-202612-A）；一个计划对应一个批次，不得跨项目绑定。'],
    ['计划名称、券名称','预填参考信息，用于核对配置；系统以计划ID关联。'],
    ['批次号','必填，微信支付后台实际生成的批次号；按文本填写，当前页面校验6～20位数字且全局唯一。'],
    ['微信商户号','本期批次回传不需要填写微信商户号。'],
    ['提交方式','此文件为填写模板；填妥后将批次号按计划 ID 录入服务商操作页，点击提交回传。'],
    ['空白与重复','批次号留空供填写，不提供可误提交的示例值；请勿重复绑定其他计划的批次。']
  ]}];
}
function vendorRenderPlanPreview(){
  var el=document.getElementById('venPlanPreview'); if(!el) return;
  el.innerHTML=vendorPlans().map(function(p){
    var h='<details class="vsec"><summary><b>'+pnEsc(p.name || p.id)+'</b> · 查看下发批次配置与明细</summary><div class="dkv">';
    vendorPlanFields(p).forEach(function(f){h+='<div class="r"><span class="k">'+pnEsc(f[0])+'</span><span class="v">'+pnEsc(String(vendorValue(f[1],'未填写')))+'</span></div>';});
    h+='</div>';
    vendorPlanWorkbook().slice(1,3).forEach(function(sheet){
      var start=1, planColumn=sheet.rows[0].indexOf('计划ID');
      h+='<h4>'+sheet.name+'</h4><div class="tw scroll"><table class="bt mini"><thead><tr>'+sheet.rows[0].slice(start).map(function(v){return '<th>'+pnEsc(v)+'</th>';}).join('')+'</tr></thead><tbody>';
      sheet.rows.slice(1).filter(function(row){return row[planColumn] === (p.pid || p.id);}).forEach(function(row){h+='<tr>'+row.slice(start).map(function(v){return '<td>'+pnEsc(String(vendorValue(v,'—')))+'</td>';}).join('')+'</tr>';});
      h+='</tbody></table></div>';
    });
    return h+'</details>';
  }).join('');
}

/* 原型保持离线可用：生成标准 OOXML 工作簿，不依赖 CDN 或构建工具。
 * 所有单元格显式为文本，保留编码前导零，并避免内容被解释为公式。 */
function vendorWorkbookBytes(sheets){
  function xml(v){return String(v == null ? '' : v).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
  function col(i){var s=''; for(i++;i;i=Math.floor((i-1)/26)) s=String.fromCharCode(65+(i-1)%26)+s; return s;}
  var ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  var files=[], enc=new TextEncoder();
  var types='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>';
  var book='<workbook xmlns="'+ns+'" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>',rels='<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
  sheets.forEach(function(s,i){
    types+='<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    book+='<sheet name="'+xml(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>';
    rels+='<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>';
    var rows=s.rows.map(function(row,r){return '<row r="'+(r+1)+'">'+row.map(function(v,c){return '<c r="'+col(c)+(r+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';}).join('')+'</row>';}).join('');
    files.push(['xl/worksheets/sheet'+(i+1)+'.xml','<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultColWidth="24"/><sheetData>'+rows+'</sheetData></worksheet>']);
  });
  files.push(['[Content_Types].xml',types+'</Types>'],['xl/workbook.xml',book+'</sheets></workbook>'],['xl/_rels/workbook.xml.rels',rels+'</Relationships>'],['_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>']);
  function crc(a){var c=0xffffffff; for(var i=0;i<a.length;i++){c^=a[i];for(var j=0;j<8;j++) c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
  function header(size){return new Uint8Array(size);}
  function put(a,at,v,n){for(var i=0;i<n;i++) a[at+i]=(v>>>(8*i))&255;}
  var chunks=[],central=[],offset=0,centralSize=0;
  files.forEach(function(f){
    var name=enc.encode(f[0]),data=enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+f[1]),sum=crc(data);
    var local=header(30);put(local,0,0x04034b50,4);put(local,4,20,2);put(local,10,0,2);put(local,12,33,2);put(local,14,sum,4);put(local,18,data.length,4);put(local,22,data.length,4);put(local,26,name.length,2);
    var cd=header(46);put(cd,0,0x02014b50,4);put(cd,4,20,2);put(cd,6,20,2);put(cd,14,33,2);put(cd,16,sum,4);put(cd,20,data.length,4);put(cd,24,data.length,4);put(cd,28,name.length,2);put(cd,42,offset,4);
    chunks.push(local,name,data);central.push(cd,name);offset+=local.length+name.length+data.length;centralSize+=cd.length+name.length;
  });
  var end=header(22);put(end,0,0x06054b50,4);put(end,8,files.length,2);put(end,10,files.length,2);put(end,12,centralSize,4);put(end,16,offset,4);
  var all=chunks.concat(central,[end]),result=new Uint8Array(offset+centralSize+22),pos=0;
  all.forEach(function(a){result.set(a,pos);pos+=a.length;}); return result;
}
function vendorDownloadWorkbook(sheets,suffix){
  if(!vendorPlans().length){MT.toast('本项目暂无计划可下载','err');return;}
  var p=vendorPlans()[0],pr=(window.PROJECTS || []).filter(function(x){return x.id === (p.projectId || p.proj);})[0] || {};
  var blob=new Blob([vendorWorkbookBytes(sheets)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  var url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;
  a.download=String(pr.name || p.projectId || p.proj).replace(/[\\/:*?"<>|]/g,'_')+'_'+suffix+'.xlsx';
  document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(url);a.remove();},1000);
  MT.toast(suffix+'已下载');
}
function vendorDownloadPlans(){vendorDownloadWorkbook(vendorPlanWorkbook(),'批次计划'); if(vendorPlans().length){ VEN_DONE[2] = true; if(typeof vendorStepSync === 'function') vendorStepSync(); }}

/* ---------- 下载券图：按计划 ID 命名，多张时打包为 ZIP ---------- */
function vendorCrc32(u8){
  var c, crc = 0xFFFFFFFF;
  for(var i=0;i<u8.length;i++){
    c = (crc ^ u8[i]) & 0xFF;
    for(var k=0;k<8;k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function vendorZip(files){
  function le16(n){ return [n & 255, (n >>> 8) & 255]; }
  function le32(n){ n = n >>> 0; return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
  var enc = new TextEncoder();
  var now = new Date();
  var dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF;
  var dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;
  var locals = [], centrals = [], offset = 0;
  files.forEach(function(f){
    var name = enc.encode(f.name);
    var crc = vendorCrc32(f.data);
    var head = [].concat(
      le32(0x04034b50), le16(20), le16(0x0800), le16(0), le16(dosTime), le16(dosDate),
      le32(crc), le32(f.data.length), le32(f.data.length), le16(name.length), le16(0)
    );
    locals.push(new Uint8Array(head), name, f.data);
    var cen = [].concat(
      le32(0x02014b50), le16(20), le16(20), le16(0x0800), le16(0), le16(dosTime), le16(dosDate),
      le32(crc), le32(f.data.length), le32(f.data.length), le16(name.length), le16(0), le16(0),
      le16(0), le16(0), le32(0), le32(offset)
    );
    centrals.push(new Uint8Array(cen), name);
    offset += head.length + name.length + f.data.length;
  });
  var cenSize = centrals.reduce(function(n, x){ return n + x.length; }, 0);
  var eocd = new Uint8Array([].concat(
    le32(0x06054b50), le16(0), le16(0), le16(files.length), le16(files.length),
    le32(cenSize), le32(offset), le16(0)
  ));
  return new Blob(locals.concat(centrals, [eocd]), { type:'application/zip' });
}
function vendorDownloadPlanImages(){
  var plans = vendorPlans().filter(function(p){ return p.img; });
  if(!plans.length){ MT.toast('本项目还没有上传券详情图', 'err'); return; }
  var files = [], missing = 0;
  plans.forEach(function(p){
    var data = (window.PLAN_IMG_DATA || {})[p.id];
    if(!data){ missing++; return; }
    try{
      var m = /^data:([^;]+);base64,(.*)$/.exec(data);
      if(!m){ missing++; return; }
      var bin = atob(m[2]);
      var u8 = new Uint8Array(bin.length);
      for(var i=0;i<bin.length;i++) u8[i] = bin.charCodeAt(i);
      var ext = /png/i.test(m[1]) ? '.png' : '.jpg';
      files.push({ name: String(p.id || p.pid || 'plan') + ext, data: u8 });
    }catch(e){ missing++; }
  });
  if(!files.length){
    MT.toast('券图文件不在当前会话中（刷新后需重新上传），暂无可打包的图片', 'err');
    return;
  }
  var blob = vendorZip(files);
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = vendorProject().name+'_券详情图_' + files.length + '张.zip';
  document.body.appendChild(a);
  a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 900);
  MT.toast('已打包下载 ' + files.length + ' 张券图' + (missing ? '（另有 ' + missing + ' 张需重新上传后下载）' : ''));
}
function vendorDownloadReturnTemplate(){vendorDownloadWorkbook(vendorReturnWorkbook(),'批次回传模板');}

/* =============================================================================
 * 步骤切换：只渲染当前步骤，避免四步内容堆在同一页
 * ========================================================================== */
function vendorStepUnlocked(n){ return n === 1 || !!VEN_DONE[n-1]; }
function vendorGoStep(n, silent){
  VEN_STEP = Math.max(1, Math.min(4, Number(n) || 1));
  if(!silent && !vendorStepUnlocked(VEN_STEP)){
    MT.toast('请先完成第 ' + (VEN_STEP - 1) + ' 步', 'err');
    return;
  }
  var tabs = document.querySelectorAll('#venStepBar .vstep-tab');
  for(var i=0;i<tabs.length;i++){
    var st = Number(tabs[i].getAttribute('data-step'));
    tabs[i].classList.toggle('on', st === VEN_STEP);
  }
  var panels = document.querySelectorAll('#v-vendor .vstep-panel');
  for(var j=0;j<panels.length;j++){
    panels[j].classList.toggle('on', Number(panels[j].getAttribute('data-step')) === VEN_STEP);
  }
  if(!silent) window.scrollTo({ top:0, behavior:'smooth' });
}
function vendorStepSync(){
  var labels = {
    1:VEN_DONE[1]?'已完成':'待确认',
    2:VEN_DONE[2] ? '已完成' : '待下载',
    3:VEN_DONE[3] ? '已回传' : '待提交',
    4:VEN_DONE[4] ? '已完成' : '待上传'
  };
  var tabs = document.querySelectorAll('#venStepBar .vstep-tab');
  for(var i=0;i<tabs.length;i++){
    var n = Number(tabs[i].getAttribute('data-step'));
    var unlocked = vendorStepUnlocked(n);
    tabs[i].disabled = !unlocked;
    tabs[i].classList.toggle('done', !!VEN_DONE[n]);
    tabs[i].classList.toggle('locked', !unlocked);
  }
  ['1','2','3','4'].forEach(function(n){
    var t = document.getElementById('venStepTab' + n); if(t) t.textContent = labels[n];
  });
  [2,3,4].forEach(function(n){
    var el = document.getElementById('venStepState' + n);
    if(el){
      el.textContent = labels[n];
      el.classList.toggle('tg-g', !!VEN_DONE[n]);
      el.classList.toggle('tg-a', !VEN_DONE[n]);
    }
  });
  var pending = document.getElementById('venOrderPending');
  var done = document.getElementById('venOrderDone');
  if(pending) pending.style.display = VEN_DONE[4] ? 'none' : '';
  if(done) done.style.display = VEN_DONE[4] ? '' : 'none';
  vendorGoStep(VEN_STEP, true);
}
function vendorSimulateStep(n){
  n = Number(n);
  if(n < 1 || n > 4) return;
  VEN_DONE[n] = true;
  vendorStepSync();
  if(n < 4){
    vendorGoStep(n + 1);
    MT.toast('已完成第 ' + n + ' 步，进入第 ' + (n + 1) + ' 步');
  } else {
    MT.toast('已完成第 4 步，流程结束');
  }
}

/* =============================================================================
 * 批次批量导入：xlsx / csv → 预览校验 → 填充第③步表格，仍需手动提交
 * ========================================================================== */
function vendorOpenImport(){
  VEN_IMP = { rows:[], good:0, bad:0, fileName:'' };
  var f = document.getElementById('venImpFile'); if(f) f.value = '';
  var nm = document.getElementById('venImpName'); if(nm) nm.textContent = '未选择文件';
  vendorImpRender();
  openDrawer('dw-ven-imp');
}
function vendorImpClose(){ closeDrawer(); }
function vendorImpTemplate(){ vendorDownloadReturnTemplate(); }

function vendorCsvRows(text){
  var raw = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  var rows = [];
  raw.forEach(function(line){
    if(!line.trim()) return;
    var out = [], cur = '', quote = false;
    for(var i=0;i<line.length;i++){
      var ch = line.charAt(i);
      if(ch === '"'){
        if(quote && line.charAt(i+1) === '"'){ cur += '"'; i++; }
        else quote = !quote;
      } else if(!quote && (ch === ',' || ch === '，' || ch === '\t')){
        out.push(cur.trim()); cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    rows.push(out);
  });
  return rows;
}

async function vendorInflateRaw(bytes){
  if(typeof DecompressionStream === 'undefined'){
    throw new Error('当前浏览器不支持 xlsx 解析，请将文件另存为 CSV 后导入');
  }
  var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function vendorXlsxRows(buf){
  var u8 = new Uint8Array(buf), dv = new DataView(buf), eocd = -1;
  for(var i=u8.length-22; i>=Math.max(0,u8.length-65557); i--){
    if(dv.getUint32(i,true) === 0x06054b50){ eocd = i; break; }
  }
  if(eocd < 0) throw new Error('不是有效的 xlsx 文件');
  var count = dv.getUint16(eocd+10,true), pos = dv.getUint32(eocd+16,true);
  var files = {}, dec = new TextDecoder('utf-8');
  for(var k=0;k<count;k++){
    if(dv.getUint32(pos,true) !== 0x02014b50) break;
    var method = dv.getUint16(pos+10,true);
    var csize = dv.getUint32(pos+20,true);
    var nl = dv.getUint16(pos+28,true), el = dv.getUint16(pos+30,true), cl = dv.getUint16(pos+32,true);
    var name = dec.decode(u8.subarray(pos+46,pos+46+nl));
    var local = dv.getUint32(pos+42,true);
    files[name] = { method:method, csize:csize, local:local };
    pos += 46 + nl + el + cl;
  }
  async function read(name){
    var f = files[name]; if(!f) return null;
    if(dv.getUint32(f.local,true) !== 0x04034b50) throw new Error('xlsx 内部结构异常');
    var nl = dv.getUint16(f.local+26,true), el = dv.getUint16(f.local+28,true);
    var start = f.local + 30 + nl + el;
    var data = u8.subarray(start, start + f.csize);
    if(f.method === 8) data = await vendorInflateRaw(data);
    else if(f.method !== 0) throw new Error('xlsx 使用了不支持的压缩方式');
    return dec.decode(data);
  }
  function xmlDoc(text){
    var doc = new DOMParser().parseFromString(text, 'application/xml');
    if(doc.getElementsByTagName('parsererror').length) throw new Error('xlsx XML 解析失败');
    return doc;
  }
  var shared = [];
  var sharedXml = await read('xl/sharedStrings.xml');
  if(sharedXml){
    var sd = xmlDoc(sharedXml);
    var sis = sd.getElementsByTagName('si');
    for(var si=0; si<sis.length; si++){
      var t = sis[si].getElementsByTagName('t'), txt = '';
      for(var ti=0; ti<t.length; ti++) txt += t[ti].textContent;
      shared.push(txt);
    }
  }
  var sheetXml = await read('xl/worksheets/sheet1.xml');
  if(!sheetXml) throw new Error('xlsx 中未找到第一个工作表');
  var sh = xmlDoc(sheetXml);
  var rowEls = sh.getElementsByTagName('row');
  var out = [];
  for(var r=0; r<rowEls.length; r++){
    var cells = rowEls[r].getElementsByTagName('c');
    var arr = [];
    for(var c=0; c<cells.length; c++){
      var cell = cells[c];
      var ref = cell.getAttribute('r') || '';
      var col = 0;
      for(var ci=0; ci<ref.length; ci++){
        var ch = ref.charAt(ci).toUpperCase();
        if(ch < 'A' || ch > 'Z') break;
        col = col * 26 + (ch.charCodeAt(0) - 64);
      }
      col = Math.max(0, col - 1);
      var type = cell.getAttribute('t');
      var val = '';
      if(type === 's'){
        var v = cell.getElementsByTagName('v')[0];
        val = v ? (shared[Number(v.textContent)] || '') : '';
      } else if(type === 'inlineStr'){
        var ts = cell.getElementsByTagName('t');
        for(var tt=0; tt<ts.length; tt++) val += ts[tt].textContent;
      } else {
        var vv = cell.getElementsByTagName('v')[0];
        val = vv ? vv.textContent : '';
      }
      arr[col] = val;
    }
    out.push(arr);
  }
  return out;
}

function vendorImpFile(input){
  var f = input.files && input.files[0]; if(!f) return;
  if(!/\.(xlsx|csv|txt)$/i.test(f.name)){
    MT.toast('请上传 .xlsx / .csv 文件', 'err'); input.value = ''; return;
  }
  VEN_IMP.fileName = f.name;
  var nm = document.getElementById('venImpName'); if(nm) nm.textContent = f.name;
  if(/\.xlsx$/i.test(f.name)){
    MT.toast('正在解析 ' + f.name + '…');
    f.arrayBuffer().then(function(buf){ return vendorXlsxRows(buf); }).then(function(rows){
      vendorImpParseRows(rows, f.name);
    }).catch(function(e){
      MT.toast('Excel 解析失败：' + (e.message || e), 'err');
    });
  } else {
    var rd = new FileReader();
    rd.onload = function(){ vendorImpParseRows(vendorCsvRows(String(rd.result || '')), f.name); };
    rd.readAsText(f, 'utf-8');
  }
}

function vendorImpParseRows(rows, fileName){
  var norm = function(v){ return String(v == null ? '' : v).replace(/[\s*＊]/g, '').replace(/^\uFEFF/, ''); };
  var headerAt = -1, idx = {};
  for(var i=0;i<Math.min(rows.length,8);i++){
    var r = rows[i] || [];
    var map = {};
    for(var c=0;c<r.length;c++) map[norm(r[c])] = c;
    if(map['计划ID'] != null || map['批次号'] != null){
      headerAt = i; idx = map; break;
    }
  }
  if(headerAt < 0){
    VEN_IMP.rows = []; VEN_IMP.good = 0; VEN_IMP.bad = 0; VEN_IMP.fileName = fileName || '';
    vendorImpRender('文件缺少表头「计划ID / 批次号」');
    return;
  }
  var col = function(row, names){
    for(var i=0;i<names.length;i++){ var k = norm(names[i]); if(idx[k] != null) return String(row[idx[k]] == null ? '' : row[idx[k]]).trim(); }
    return '';
  };
  var plans = vendorPlans(), seen = {}, out = [];
  for(var r=headerAt+1; r<rows.length; r++){
    var row = rows[r] || [];
    var pid = col(row, ['计划ID','计划编码']);
    var bat = col(row, ['批次号']);
    if(!pid && !bat) continue;
    var plan = plans.filter(function(p){ return p.pid === pid; })[0];
    var err = '';
    if(!pid) err = '计划ID必填';
    else if(!plan) err = '计划ID不属于本项目';
    else if(seen[plan.id]) err = '计划重复，仅保留一条';
    if(!err){
      if(!bat) err = '批次号必填';
      else if(!/^\d{6,20}$/.test(bat)) err = '批次号须为 6~20 位数字';
      else {
        var clash = (window.PLANS || []).filter(function(p){ return p.id !== plan.id && String(p.bat || '') === bat; })[0];
        if(clash) err = '批次号已被「' + clash.name + '」占用';
      }
    }
    if(!err && plan) seen[plan.id] = true;
    out.push({ plan:plan, pid:pid, bat:bat, err:err });
  }
  VEN_IMP.rows = out;
  VEN_IMP.good = out.filter(function(x){ return !x.err; }).length;
  VEN_IMP.bad = out.length - VEN_IMP.good;
  VEN_IMP.fileName = fileName || '';
  vendorImpRender();
}

function vendorImpRender(message){
  var cnt = document.getElementById('venImpCnt');
  if(cnt){
    cnt.innerHTML = message ? '<span class="err">' + pnEsc(message) + '</span>'
      : (VEN_IMP.rows.length
        ? ('共解析 <b>' + VEN_IMP.rows.length + '</b> 行 · 可导入 <b>' + VEN_IMP.good + '</b> 行' + (VEN_IMP.bad ? ' · <span class="err">异常 ' + VEN_IMP.bad + ' 行</span>' : ''))
        : '尚未选择文件');
  }
  var box = document.getElementById('venImpPreview');
  if(box){
    if(!VEN_IMP.rows.length){
      box.innerHTML = '<div class="empty-row" style="padding:26px 12px">选择 .xlsx / .csv 文件，或点「填入示例数据」先看格式</div>';
    } else {
      var h = '<table class="bt mini imp-tbl"><thead><tr><th style="width:70px">行号</th><th style="width:190px">计划ID</th><th>计划名称</th><th style="width:180px">批次号</th><th style="width:170px">校验</th></tr></thead><tbody>';
      VEN_IMP.rows.forEach(function(r,i){
        h += '<tr class="' + (r.err ? 'imp-bad' : '') + '"><td class="idx">' + (i+2) + '</td><td class="sx-mono">' + pnEsc(r.pid || '—') + '</td><td>' + pnEsc(r.plan ? r.plan.name : '—') + '</td><td>' + pnEsc(r.bat || '—') + '</td><td>' + (r.err ? '<span class="tg tg-r">' + pnEsc(r.err) + '</span>' : '<span class="tg tg-g">通过</span>') + '</td></tr>';
      });
      box.innerHTML = h + '</tbody></table>';
    }
  }
  var btn = document.getElementById('venImpOkBtn');
  if(btn) btn.disabled = !VEN_IMP.good;
}

function vendorImpDemo(){
  var rows = [['计划ID','批次号']];
  vendorPlans().forEach(function(p,i){
    rows.push([p.pid || p.id, p.bat || String(23020110 + i)]);
  });
  vendorImpParseRows(rows, '示例数据');
}

function vendorImpApply(){
  var good = VEN_IMP.rows.filter(function(r){ return !r.err && r.plan; });
  if(!good.length){ MT.toast('没有可导入的有效行', 'err'); return; }
  good.forEach(function(r){
    var target = VEN_ROWS.filter(function(v){ return v.uid === r.plan.id; })[0];
    if(target){
      target.bat = r.bat;
      target.err = '';
      target.done = false;
    }
  });
  VEN_DONE[3] = false; VEN_DONE[4] = false;
  venUpRender();
  vendorStepSync();
  closeDrawer();
  MT.toast('已导入 ' + good.length + ' 行，提交前请核对批次号');
}

/* ---------- 批量导入抽屉：dw-ven-imp ---------- */
function tplDrawerVenImp(){
  return `<div class="drawer" id="dw-ven-imp" style="width:920px">
  <div class="dw-h">
    <h3>批量导入批次号 <span class="sub">服务商操作页 · 第③步</span></h3>
    <span class="dw-x" onclick="vendorImpClose()">×</span>
  </div>
  <div class="dw-b">
    <div class="note b" style="margin-top:0">按「计划ID、批次号」批量导入。计划ID 必须与「计划与批次」页面一致且属于本项目；批次号 6~20 位数字且全局唯一。本期不需要回传微信商户号。</div>
    <div class="imp-drop">
      <div class="imp-drop-l"><b>选择批次回传文件</b><small>支持 .xlsx / .csv（UTF-8），单次建议不超过 500 行</small></div>
      <div class="imp-drop-r">
        <input type="file" id="venImpFile" accept=".xlsx,.csv,text/csv" onchange="vendorImpFile(this)" style="display:none">
        <label class="btn btn-o btn-xs" for="venImpFile">选择文件</label>
        <span class="mut" id="venImpName">未选择文件</span>
        <button class="btn btn-o btn-xs" type="button" onclick="vendorImpTemplate()">下载模板</button>
        <button class="btn btn-g btn-xs" type="button" onclick="vendorImpDemo()">填入示例数据</button>
      </div>
    </div>
    <div class="psec"><h4>导入预览</h4><span class="psec-r" id="venImpCnt">尚未选择文件</span></div>
    <div id="venImpPreview" class="imp-preview"></div>
  </div>
  <div class="dw-f">
    <div class="lft">异常行不会写入表格，可修正文件后重新导入</div>
    <div class="rgt">
      <button class="btn btn-g" type="button" onclick="vendorImpClose()">取消</button>
      <button class="btn btn-p" id="venImpOkBtn" type="button" onclick="vendorImpApply()" disabled>导入到回传表</button>
    </div>
  </div>
</div>`;
}
MT.defineDrawer('dw-ven-imp', tplDrawerVenImp);

/* ---------- 注册模块 ---------- */
MT.definePage({
  id: "v-vendor",
  title: "服务商操作页",
  crumb: "服务商协作 / 服务商操作页",
  group: "服务商协作",
  template: tplPagevendor
});

/* =============================================================================
 * 邮件示例页：服务商邮箱收件与阅读界面
 * ========================================================================== */
function tplPageVendorMail(){
  return `<div class="view" id="v-vendor-mail">
  <div class="panel">
    <div class="panel-h">
      <h3>邮件示例 <span class="tg tg-a">服务商邮箱</span></h3>
      <button class="btn btn-o btn-xs" type="button" onclick="go('v-vendor')">← 返回服务商操作页</button>
    </div>
    <div class="panel-b">
      <div class="mailapp">
        <div class="mailapp-top">
          <div class="mailapp-brand"><span class="mb">M</span>企业邮箱</div>
          <div class="mailapp-search">搜索邮件、联系人或附件</div>
          <div class="mailapp-user"><span class="mu">张</span>张明<span class="mc">▾</span></div>
        </div>
        <div class="mailapp-main">
          <div class="mailapp-nav">
            <div class="mnav on"><span>收件箱</span><b>1</b></div>
            <div class="mnav"><span>星标邮件</span></div>
            <div class="mnav"><span>已发送</span></div>
            <div class="mnav"><span>草稿箱</span></div>
            <div class="mnav"><span>垃圾邮件</span></div>
            <div class="mnav-sep"></div>
            <div class="mnav"><span>标签</span></div>
            <div class="mtag"><i></i>服务商协作</div>
          </div>
          <div class="mailapp-list">
            <div class="mlist-h"><b>收件箱</b><span>1 封未读</span></div>
            <div class="mitem on">
              <div class="mi-top"><b>蒙牛活动管理平台</b><span>10:02</span></div>
              <div class="mi-sub">【项目执行通知】双节常温奶满减 · 项目编号 2026101810000005 待您确认</div>
              <div class="mi-pre">您好，有一项项目待确认执行。项目名称：双节常温奶满减…</div>
              <span class="mi-dot"></span>
            </div>
            <div class="mitem dim">
              <div class="mi-top"><b>系统通知</b><span>昨天</span></div>
              <div class="mi-sub">平台例行维护通知</div>
              <div class="mi-pre">系统将于本周六 22:00 进行例行维护，请提前安排。</div>
            </div>
          </div>
          <div class="mailapp-read">
            <div class="mread-tool">
              <button class="btn btn-o btn-xs" type="button" onclick="MT.toast('邮件仅供查看')">回复</button>
              <button class="btn btn-o btn-xs" type="button" onclick="MT.toast('邮件仅供查看')">转发</button>
              <span class="mread-sp"></span>
              <button class="btn btn-o btn-xs" type="button" onclick="MT.toast('邮件仅供查看')">···</button>
            </div>
            <div class="mread-subject">【项目执行通知】双节常温奶满减 · 项目编号 2026101810000005 待您确认</div>
            <div class="mread-meta">
              <div class="mavatar">蒙</div>
              <div><b>蒙牛活动管理平台</b> <span>&lt;no-reply@mengniu.com.cn&gt;</span><small>收件人：huwz@zhishi.com　·　2026-10-19 10:02</small></div>
            </div>
            <div class="mread-body">
              <p>您好，有一项项目待确认执行：</p>
              <div class="mread-kv">
                <div><span>项目名称</span><b>双节常温奶满减</b></div>
                <div><span>项目编号</span><b>2026101810000005</b></div>
                <div><span>项目周期</span><b>2026-12-20 至 2027-01-05</b></div>
                <div><span>投放平台</span><b>微信支付</b></div>
                <div><span>机制附件</span><b>项目机制说明 / 零售商清单 / SKU 清单（3 个，可下载）</b></div>
                <div><span>核销预算</span><b>400,000.00 元</b></div>
              </div>
              <p>请确认是否承接本次项目。确认后即可进入服务商操作页，下载批次计划并回传已配置批次。</p>
              <a class="mail-link" href="javascript:void(0)" onclick="go('v-vendor')">确认执行</a>
              <div class="mail-tip">请在 2 个工作日内确认是否承接。确认后进入服务商操作页下载批次计划，再上传已配置批次与订单数据。<br>无需登录。请勿转发此邮件；如需协助请联系总部对接人。</div>
            </div>
          </div>
        </div>
      </div>
      <div class="note"><b>邮件示例说明：</b>邮件只放项目名称 / 编号、周期、投放平台、机制附件与核销预算；预算总额与内部审批意见不出现在邮件里；打开邮件中的链接即可进入服务商操作页，无需登录。</div>
    </div>
  </div>
</div>`;
}
MT.definePage({ id:"v-vendor-mail", title:"邮件示例", crumb:"服务商协作 / 邮件示例", group:"服务商协作", template:tplPageVendorMail });
