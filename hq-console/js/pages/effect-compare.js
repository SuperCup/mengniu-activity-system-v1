/* 已有订单项目补齐计划及批次，按固定主键增量加入，保留用户保存过的记录。 */
function ensureRetailProjects(){
  const base=PROJECTS.find(p=>p.id==='MN-WX-202612-0041');
  if(!base)return;
  ['大张系统周年庆','纯甄新品派样'].forEach((name,i)=>{
    const row=ORG_ROW.find(r=>r.act===name),id='MN-WX-202612-006'+i;
    if(!row||PROJECTS.some(p=>p.name===name||p.id===id))return;
    const start='2026-12-01',end='2027-01-16';
    const names=i?['新品尝鲜','纯甄会员派样','周末尝鲜']:['周年庆满减','周末会员券','常温奶复购'];
    const ratio=i?[.5,.3,.2]:[.42,.33,.25];
    const plans=names.map((n,j)=>{
      const bat=String(23020201+i*10+j),face=(i?[9,10,8]:[30,25,20])[j],thr=(i?[10,19,15]:[129,99,79])[j];
      const budget=Math.round(row.feeT*ratio[j]),qty=Math.floor(budget/face);
      const mech=i&&j===0?'满10元减至1元':'满'+thr+'元减'+face+'元';
      const type=i&&j===0?'减至':'满减';
      const share=key=>Math.round(row[key]*ratio.slice(0,j+1).reduce((a,b)=>a+b,0))-Math.round(row[key]*ratio.slice(0,j).reduce((a,b)=>a+b,0));
      return {id:'PL-HN-'+i+j,pid:(i?'CZ':'DZ')+'-HN-202612-'+String.fromCharCode(65+j),name:n,projectId:id,proj:id,bat,
        coupon:n+'券',btitle:n+'券',mech,bmech:mech,type,face,thr,s:start,bs:start,e:end,be:end,valid:start+' ~ '+end,
        budget,qty,bqty:qty,used:share('ord'),usedAmt:share('fee'),sales:share('gmv'),newM:share('newM'),
        ret:['大张实业'],sku:[i?'纯甄酸奶':'蒙牛纯牛奶'],retRows:[],skuRows:[],version:1,grant:'领券',limit:'每人限领 1 张',
        bstat:'已审核',configState:'done',bchannel:'扫码领券',batchForm:{name:n+'券',start,end,face,thr,cap:qty,user:1,batNo:bat},
        exec:{name:n+'券',face,thr,start,end,cap:qty,user:1,batNo:bat}};
    });
    if(plans.some(b=>PLANS.some(x=>x.bat===b.bat||x.id===b.id)))return;
    const p={id,code:'202611251000006'+i,orderNo:'SO20261125006'+i,name,state:'running',goal:i?'新品推广':'促复购',
      platform:'微信支付',bu:'BU01 常温事业部',bearer:'BU01 常温事业部',source:'集团统投',budget:money(row.feeT),
      period:start+' ~ '+end,po:'POCN68-00000149'+i,mech:plans[0].mech,subject:base.subject,
      saved:'2026-11-25 09:00',submitted:'2026-11-25 09:30',approvedAt:'2026-11-26 10:00',confirmedAt:'2026-11-28 10:00',
      planBrief:plans.map(b=>({name:b.name,coupon:b.coupon,mech:b.mech,grant:b.grant,ret:[],sku:[]})),
      progress:{plan:3,batch:3,todo:'已回传批次'},version:1,rejectLog:[],snapshot:null};
    for(const key of ['vendor','vendorMail','vendorContact','vendorMch','creator','owner','ownerUser','approvers'])p[key]=base[key];
    PROJECTS.push(p);PLANS.push(...plans);
  });
}
/* 按项目展开可用券。两个入口分别保存自己的选择。 */
function batchProjects(compare){
  return projAll().filter(p=>(p.state==='running'||compare&&p.state==='finished')&&cdpBatchList(p.id).length);
}
function pickedPlans(keys,compare=false){
  const allowed=new Set(batchProjects(compare).map(p=>p.id));
  return keys.map(key=>PLANS.find(b=>b.id===key&&b.bat&&allowed.has(b.projectId||b.proj))).filter(Boolean);
}
function planOwner(b){return projAll().find(p=>p.id===(b.projectId||b.proj))}
function batchPicker(mode,ids,keys){
  const cmp=mode==='compare',ps=cmp?batchProjects(true):cdpProjects();
  return `<div class="fr"><label>选择项目<em>*</em></label><div class="pick-projects">${ps.map(p=>`<label class="pick-project ${ids.includes(p.id)?'checked':''}">
    <input type="checkbox" value="${pnEsc(p.id)}" ${ids.includes(p.id)?'checked':''} onchange="pickProject('${mode}',this.value,this.checked)"><span><b>${pnEsc(p.name)}</b><small>${pnEsc(p.code)} · ${cdpBatchList(p.id).length} 个批次</small></span></label>`).join('')||'暂无可选项目'}</div></div>
    <div class="st">${cmp?'':'二、'}计划与批次 <span class="tg tg-n">已选 ${keys.length}${cmp?' / 6':''} 个批次</span></div>
    <div class="pick-groups">${ps.filter(p=>ids.includes(p.id)).map(p=>{
      const bs=cdpBatchList(p.id);
      return `<section><div class="pick-group-head"><b>${pnEsc(p.name)}</b><span>${pnEsc(p.code)}</span>
        ${bs.length?`<label><input type="checkbox" value="${pnEsc(p.id)}" onchange="pickPlans('${mode}',this.value,this.checked,true)" ${bs.every(b=>keys.includes(b.id))?'checked':''}> 全选本项目</label>`:''}</div>
        ${!bs.length?`<div class="cdp-empty">暂无已回传批次 <button class="btn btn-o" value="${pnEsc(p.id)}" onclick="projectCoupon(this.value)">前往挂券与配置</button></div>`:`<div class="tw"><table class="bt"><thead><tr><th></th><th>计划名称 / 计划 ID</th><th>券名称 / 批次号</th><th>机制</th><th>面额（元）</th><th>门槛（元）</th><th>有效期</th>${cmp?'':'<th>领券页链接</th>'}</tr></thead><tbody>
        ${bs.map(b=>`<tr class="${keys.includes(b.id)?'chosen':''}"><td><input type="checkbox" aria-label="${pnEsc(b.bat)}" value="${pnEsc(b.id)}" onchange="pickPlans('${mode}',this.value,this.checked)" ${keys.includes(b.id)?'checked':''}></td><td>${pnEsc(b.name)}<small>${pnEsc(b.pid)}</small></td><td>${pnEsc(b.btitle)}<small>${pnEsc(b.bat)}</small></td><td>${pnEsc(b.bmech||b.mech)}</td><td>${b.face?mnDecimal(b.face):'—'}</td><td>${b.thr?mnDecimal(b.thr):'无门槛'}</td><td>${pnEsc(b.bs)}<small>至 ${pnEsc(b.be)}</small></td>${cmp?'':`<td><details><summary>查看链接</summary>${pnEsc(touchLink(b))}</details></td>`}</tr>`).join('')}</tbody></table></div>`}</section>`;
    }).join('')||'<div class="cdp-empty">请选择项目，再勾选需要的批次</div>'}</div>`;
}
var batchCompare={projects:[],batches:[],diff:false};
function pickProject(mode,id,on){
  const s=mode==='compare'?batchCompare:CDP;
  s.projects=on?[...new Set([...s.projects,id])]:s.projects.filter(p=>p!==id);
  if(!on)s.batches=s.batches.filter(k=>!cdpBatchList(id).some(b=>b.id===k));
  updatePicker(mode);
}
function pickPlans(mode,id,on,all=false){
  const s=mode==='compare'?batchCompare:CDP;
  const keys=all?cdpBatchList(id).map(b=>b.id):[id];
  const next=on?[...new Set([...s.batches,...keys])]:s.batches.filter(k=>!keys.includes(k));
  if(mode==='compare'&&next.length>6)MT.toast('最多选择 6 个批次');
  else s.batches=next;
  updatePicker(mode);
}
function updatePicker(mode){
  if(mode==='compare')return refreshBatchCompare();
  CDP.proj=CDP.projects[0]||'';CDP.lock=null;
  cdpRender();
}
function openBatchCompare(){
  const ps=batchProjects(true).slice(0,2);
  batchCompare={projects:ps.map(p=>p.id),batches:ps.map(p=>cdpBatchList(p.id)[0].id),diff:false};
  document.getElementById('v-manage').classList.add('comparing');
  setCrumb('活动运营 / 项目管理 / 效果对比');
  renderBatchCompare();window.scrollTo(0,0);
}
function closeBatchCompare(){
  document.getElementById('v-manage').classList.remove('comparing');
  setCrumb('活动运营 / 项目管理');window.scrollTo(0,0);
}
function compareProjectTree(){
  return batchProjects(true).map(p=>{
    const batches=cdpBatchList(p.id);
    const count=batches.filter(b=>batchCompare.batches.includes(b.id)).length;
    return `<details class="compare-branch" ${count?'open':''}>
      <summary><b>${pnEsc(p.name)}</b><span class="compare-code">${pnEsc(p.code)}</span><small class="compare-branch-count">${count} / ${batches.length} 已选</small></summary>
      <ul>${batches.map(b=>`<li><label class="compare-leaf">
        <input type="checkbox" value="${pnEsc(b.id)}" ${batchCompare.batches.includes(b.id)?'checked':''} onchange="pickPlans('compare',this.value,this.checked)">
        <span><b>${pnEsc(b.btitle||b.name)}</b><small>批次号 ${pnEsc(b.bat)} · ${pnEsc(b.bmech||b.mech||'—')}</small></span>
      </label></li>`).join('')}</ul></details>`;
  }).join('')||'<div class="cdp-empty">暂无可对比的批次</div>';
}
function renderBatchCompare(){
  document.getElementById('comparePanel').innerHTML=`<div class="reach-head"><div class="st">效果对比</div><button class="btn btn-o" onclick="closeBatchCompare()">返回项目管理</button></div>
  <section class="panel panel-b" aria-labelledby="comparePickHeading"><div class="compare-heading"><b id="comparePickHeading">选择项目与批次</b><small id="comparePickCount" role="status"></small></div>
    <p class="compare-guide">展开项目后勾选批次，至少选择 2 个，最多选择 6 个。</p><div id="comparePicker">${compareProjectTree()}</div>
  </section>
  <section class="panel panel-b" aria-labelledby="compareResultHeading"><div class="compare-heading"><b id="compareResultHeading">批次效果</b><label><input id="compareDiff" type="checkbox" onchange="batchCompare.diff=this.checked;refreshBatchCompare()"> 仅看差异</label></div>
    <div id="compareResult"></div>
  </section>`;
  refreshBatchCompare();
}
function refreshBatchCompare(){
  const s=batchCompare, groups=new Map();
  for(const b of pickedPlans(s.batches,true)){
    const p=planOwner(b);
    if(!p)continue;
    if(!groups.has(p.id))groups.set(p.id,{name:p.name,batches:[]});
    groups.get(p.id).batches.push(b);
  }
  const bs=[...groups.values()].flatMap(g=>g.batches);
  const selected=new Set(bs.map(b=>b.id));
  document.getElementById('comparePickCount').textContent='已选 '+bs.length+' / 6 个批次';
  document.querySelectorAll('#comparePicker .compare-branch').forEach(branch=>{
    const children=[...branch.querySelectorAll('input[type=checkbox]')];
    children.forEach(input=>{input.checked=selected.has(input.value)});
    branch.querySelector('.compare-branch-count').textContent=children.filter(input=>input.checked).length+' / '+children.length+' 已选';
  });
  const diff=document.getElementById('compareDiff');
  diff.disabled=bs.length<2;diff.checked=s.diff;
  const box=document.getElementById('compareResult');
  if(bs.length<2){box.innerHTML='<div class="cdp-empty">请至少选择 2 个批次</div>';return;}
  const fmt=n=>n==null||n===''||!Number.isFinite(Number(n))?'—':Number(n).toLocaleString('zh-CN',{maximumFractionDigits:2});
  const currency=mnDecimal;
  const metrics=[
    ['计划名称',b=>b.name],['机制',b=>b.bmech||b.mech],
    ['有效期',b=>b.bs+' ~ '+b.be],['计划预算（元）',b=>currency(b.budget)],
    ['发放数量（张）',b=>fmt(b.bqty??b.qty)],['核销订单（笔）',b=>fmt(b.used)],['费用花费（元）',b=>currency(b.usedAmt)],
    ['费用进度',b=>b.budget>0&&b.usedAmt!=null?mnDecimal(100*b.usedAmt/b.budget)+'%':'—'],
    ['GMV（元）',b=>currency(b.sales)],['ROI（倍）',b=>b.sales!=null&&b.usedAmt>0?mnDecimal(b.sales/b.usedAmt):'—'],
    ['会员拉新（人）',b=>b.newM!=null?fmt(b.newM):'—']
  ];
  const rows=metrics.map(([k,f])=>[k,...bs.map(b=>f(b)??'—')]).filter(r=>!s.diff||new Set(r.slice(1)).size>1);
  box.innerHTML=`<div class="tw" tabindex="0" role="region" aria-label="批次效果对比表"><table class="bt compare-table"><thead>
    <tr><th rowspan="2" class="compare-axis" scope="col">对比项目</th>${[...groups.values()].map(g=>`<th class="compare-project" colspan="${g.batches.length}" scope="colgroup">${pnEsc(g.name)}</th>`).join('')}</tr>
    <tr>${bs.map(b=>`<th scope="col">批次号 ${pnEsc(b.bat)}</th>`).join('')}</tr>
    </thead><tbody>${rows.length?rows.map(([k,...vs])=>`<tr><th scope="row">${pnEsc(k)}</th>${vs.map(v=>`<td class="${/（|进度/.test(k)?'mnNumeric':''}">${pnEsc(v)}</td>`).join('')}</tr>`).join(''):`<tr><td colspan="${bs.length+1}">所选批次的对比指标暂无差异</td></tr>`}</tbody></table></div><small>按各批次有效期汇总，未回传的指标显示为「—」。</small>`;
}
