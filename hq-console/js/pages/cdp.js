/* 人群触达：菜单进入记录页，业务入口按项目创建任务。 */
var CDP_TASKS=[], CDP_ENTRY_PROJECT='', CDP={proj:''},cdpPage=1,cdpFilter='',cdpSearch='';
var CDP_CHANNELS=['短信','企微','小程序'];
try{
  const list=JSON.parse(localStorage.getItem('mn_cdp_tasks'));
  if(Array.isArray(list))CDP_TASKS=list.filter(t=>t&&t.projId);
}catch{}
function cdpProjects(){return projAll().filter(p=>p.state==='running')}
function cdpProject(){return cdpProjects().find(p=>p.id===CDP.proj)}
function cdpBatchList(pid){return pid?touchBatches(pid).filter(b=>b.bat):[]}
function cdpSelected(){return pickedPlans(CDP.batches)}
function cdpOwners(){return [...new Set(cdpSelected().map(planOwner))]}
function cdpBack(){
  if(CDP.origin==='v-manage'||CDP.origin==='v-home')go(CDP.origin);
  else cdpList(cdpPage);
}
function cdpSystemOptions(){
  const allowed=new Set(orgRowsOf({}).map(r=>orgSys(r.sy)?.name));
  return [...new Set(CDP_SEGMENTS.map(r=>r.system).filter(s=>allowed.has(s)))];
}
function cdpProducts(){return [...new Set(CDP_SEGMENTS.map(x=>x.product).filter(x=>x!=='其他品牌乳品'))]}
function cdpNow(){
  const d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,16).replace('T',' ');
}
function cdpOptions(list,current){
  return list.map(x=>`<option ${x===current?'selected':''}>${pnEsc(x)}</option>`).join('');
}
function cdpInit(menu=false){
  const h=MT.parseHash();
  const pid=CDP_ENTRY_PROJECT||(!menu&&h.page==='v-cdp'&&h.q.projectId);
  const batch=window.cdpEntryBatch;
  CDP_ENTRY_PROJECT='';window.cdpEntryBatch='';
  if(pid&&cdpProjects().some(p=>p.id===pid))return cdpNew(pid,batch);
  if(pid)MT.toast('请选择可用的执行中项目');
  cdpList(1);
}
function cdpOpenProject(pid,batch){
  window.reachOrigin=MT.currentView;CDP_ENTRY_PROJECT=pid;window.cdpEntryBatch=batch;go('v-cdp');
}
function cdpNew(pid='',batch=''){
  const p=cdpProjects().find(x=>x.id===pid);
  CDP={origin:pid?(window.reachOrigin||'v-manage'):'v-cdp',projects:pid?[pid]:[],proj:pid,name:p?p.name+' · '+(projectScenes(p)[0]||'促复购'):'',step:1,batches:[],
    scene:p&&projectScenes(p)[0]||'促复购',syst:cdpSystemOptions()[0]||'',product:cdpProducts()[0],
    window:30,dormant:21,exclude:14,amount:150,channel:'小程序',auto:true,apps:[0],appView:0,lock:null};
  if(!['促复购','唤醒'].includes(CDP.scene))CDP.exclude=0;
  const first=cdpBatchList(pid).find(b=>b.bat===batch)||cdpBatchList(pid)[0];
  if(first)CDP.batches=[first.id];
  CDP.scenes=[CDP.scene];window.reachOrigin=null;
  MT.setHash('v-cdp',{projectId:pid});cdpRender();
}
function cdpRule(field,value){
  CDP.lock=null;CDP.estimate=null;
  if(field==='scene'){
    CDP.scenes=CDP.scenes.includes(value)?CDP.scenes.filter(v=>v!==value):[...CDP.scenes,value];
    CDP.scene=CDP.scenes.join('、');
  }else CDP[field]=value;
  cdpRender();
}
function cdpRules(){
  const {scene,syst,product,window,exclude,amount}=CDP;
  return {scene,scenes:[...CDP.scenes],dormant:CDP.dormant,syst,product,window,exclude,amount};
}
function cdpCalc(r=cdpRules()){
  const group=CDP_SEGMENTS.filter(x=>x.system===r.syst&&x.days<=r.window);
  const scenes=r.scenes||[r.scene];
  // 每个标签分组只遍历一次，同时满足多个场景也仅计一次。
  const match=group.filter(x=>scenes.some(scene=>{
    if(scene==='唤醒'&&r.dormant)return x.product===r.product&&x.days>r.dormant;
    if(scene==='拉新')return x.outsideBrand;
    if(scene==='新品推广')return !x.outsideBrand&&x.product!==r.product;
    return x.product===r.product&&(scene!=='提客单'||x.aov<(r.amount||150));
  }));
  const hit=match.filter(x=>x.days>r.exclude);
  const sum=(rows,k)=>rows.reduce((n,x)=>n+x.count*(k?x[k]:1),0);
  const count=sum(hit),aov=count?Math.round(sum(hit,'aov')/count):0;
  return {pool:sum(group),match:sum(match),count,aov,weekend:count?Math.round(100*sum(hit,'weekend')/count):0,gmv:Math.round(count*.246*aov)};
}
function cdpDescription(r){
  if(r.scenes?.length>1)return r.scenes.map(scene=>scene+' · '+cdpDescription({...r,scenes:null,scene})).join('；');
  const what={'拉新':'购买其他品牌乳品，未购蒙牛','新品推广':'购买其他蒙牛商品，未购'+r.product,'提客单':'购买'+r.product+'，历史笔单价低于 '+(Number(r.amount)||150)+' 元'}[r.scene]||'购买'+r.product;
  const gap=Math.max(r.exclude||0,r.scene==='唤醒'?r.dormant||0:0);
  return `近 ${r.window} 天在${r.syst}${what}${gap?'，近 '+gap+' 天未购买':''}`;
}
function cdpKey(){return JSON.stringify([CDP.proj,CDP.batches,cdpRules(),cdpCalc().count])}
function cdpGo(step){
  if(CDP.busy||CDP.calculating)return;
  if(step>1){
    if(!CDP.name.trim())return MT.toast('请填写任务名称');
    if(!cdpProject())return MT.toast('请选择执行中的项目');
    if(!cdpSelected().length||cdpSelected().length!==CDP.batches.length)return MT.toast('请选择可用的计划与批次');
  }
  if(step>2&&!CDP.scenes.length)return MT.toast('请至少选择一个场景');
  if(step>2&&!cdpCalc().count)return MT.toast('暂无命中人群，请调整圈选条件');
  if(step===3&&CDP.lock?.key!==cdpKey())return MT.toast('请先确认并锁定人群包');
  const state=CDP;
  const finish=()=>{
    state.busy=false;
    if(state!==CDP||MT.currentView!=='v-cdp')return;
    CDP.step=step;cdpRender();window.scrollTo(0,0);
  };
  if(step<=CDP.step)return finish();
  state.busy=true;
  const editor=document.querySelector('#v-cdp .reach-editor');
  editor.innerHTML=`<div class="reach-loading" role="status"><img src="assets/working_192.webp" alt=""><strong>${['','','正在加载人群标签','正在准备触达内容'][step]}</strong><i></i></div>`;
  window.scrollTo(0,0);setTimeout(finish,2300);
}
function cdpSaveAudience(){
  if(CDP.step!==2||!CDP.estimate?.count||CDP.calculating||!cdpProject())return;
  if(!CDP.lock){
    CDP.lock={id:'包'+Date.now(),key:cdpKey()};
    sysLog('人群触达','锁定人群包',CDP.name,cdpSelected().map(b=>b.bat).join('、'),CDP.scene+' · '+cdpCalc().count+' 人');
  }
  cdpGo(3);
}
function cdpMessage(channel,bs){
  const links=bs.map(b=>'「'+b.btitle+'」'+touchLink(b)).join('\n');
  if(channel==='企微')return '您好，您的蒙牛优惠券已备好，请点击下方卡片领取。\n'+links;
  if(channel==='小程序')return '蒙牛会员服务中心\n会员专享券\n'+links;
  return '【蒙牛】您有 '+bs.length+' 张优惠券待领取，点击领取：\n'+links+' 回 T 退订。';
}
function cdpSnapshot(bs){
  return bs.map(b=>({project:planOwner(b)?.name,code:planOwner(b)?.code,mech:b.bmech||b.mech,pid:b.pid,name:b.name,bat:b.bat,title:b.btitle,link:touchLink(b)}));
}
function cdpSend(){
  if(CDP.step!==3||CDP.lock?.key!==cdpKey())return;
  const p=cdpProject(),bs=cdpSelected(),count=cdpCalc().count;
  if(!p||bs.length!==CDP.batches.length||!count||!bs.every(touchLink))return MT.toast('请重新确认项目与批次');
  const delivery=cdpDistribution();
  if(!delivery.assigned)return MT.toast('暂无可分配人群');
  const messages=delivery.rows.filter(r=>r.sent).map(r=>r.name+' · '+r.sent.toLocaleString()+' 人\n'+(r.name==='小程序'?delivery.apps.filter(a=>a.sent).map(a=>a.name+' · '+a.sent.toLocaleString()+' 人').join('\n')+'\n我的卡包\n'+bs.map(b=>b.btitle).join('\n'):cdpMessage(r.name,bs)));
  if(!confirm(`确认提交「${CDP.name.trim()}」？\n${delivery.mode} · ${bs.length} 个批次 · 预计触达 ${delivery.assigned.toLocaleString()} 人\n${delivery.priority}`))return;
  const task={id:'CDP'+Date.now(),time:cdpNow(),name:CDP.name.trim(),projId:cdpOwners()[0].id,projectIds:cdpOwners().map(p=>p.id),projName:cdpOwners().map(p=>p.name).join('、'),code:cdpOwners().map(p=>p.code).join('、'),profile:cdpCalc(),
    batch:cdpSelected().map(b=>b.bat).join('、'),plans:cdpSnapshot(bs),pack:CDP.lock.id,rules:cdpRules(),count,delivery,channel:delivery.mode,
    status:'已提交',scene:CDP.scene,message:messages.join('\n\n')};
  try{
    const fresh=JSON.parse(localStorage.getItem('mn_cdp_tasks')||'null');
    if(Array.isArray(fresh))CDP_TASKS=fresh;
  }catch{}
  if(CDP_TASKS.some(t=>t.pack===task.pack))return;
  CDP_TASKS.push(task);
  let saved=true;
  try{localStorage.setItem('mn_cdp_tasks',JSON.stringify(CDP_TASKS))}catch{saved=false}
  sysLog('人群触达','提交触达任务',task.name,task.batch,task.channel+' · '+task.scene+' · '+count+' 人');
  cdpFilter=cdpSearch='';cdpList(1);
  MT.toast('触达任务已提交',saved?'已保存至触达任务与发送记录':'当前浏览器仅保留本次记录');
}
function cdpSamples(){
  const p=projAll().find(x=>x.id==='MN-WX-202612-0041');
  if(!p||!cdpSystemOptions().includes('大张实业'))return [];
  const batches=cdpBatchList(p.id);
  return ['促复购','提客单','拉新','唤醒','新品推广','促复购'].flatMap((scene,i)=>{
    const b=batches[i%3];if(!b)return [];
    const channel=CDP_CHANNELS[(i+Math.floor(i/3))%3];
    const rules={scene,syst:'大张实业',product:i===4?'纯甄酸奶':'蒙牛纯牛奶',window:i===3?60:30,exclude:i===3?30:i===0?14:0};
    return [{id:'CDP-HN-0'+i,name:b.name+' · '+scene,code:p.code,projId:p.id,projName:p.name,
      time:b.bs+' '+(10+i)+':00',status:'已提交',batch:b.bat,plans:cdpSnapshot([b]),scene,rules,channel,count:cdpCalc(rules).count,
      message:cdpMessage(channel,[b]),pack:'包'+b.bat+i}];
  }).sort((a,b)=>b.time.localeCompare(a.time));
}
function cdpRecords(){
  const ids=new Set(projAll().map(p=>p.id));
  return [...CDP_TASKS.slice().reverse(),...cdpSamples()].filter(t=>(t.projectIds||[t.projId]).every(id=>ids.has(id))&&(!t.rules?.syst||cdpSystemOptions().includes(t.rules.syst)));
}
function cdpList(page=1){
  CDP={proj:''};MT.setHash('v-cdp',{});
  setCrumb('运营执行 / 人群触达');
  document.getElementById('v-cdp').innerHTML=`<div class="reach-head"><div class="st">人群触达</div><button class="btn btn-p" onclick="cdpNew()">＋ 新建任务</button></div>
    <section class="panel reach-list"><div class="panel-h"><h3>触达任务与发送记录 <span class="tg tg-n" id="reachCount"></span></h3>
    <div class="flex"><select class="inp" aria-label="触达方式" onchange="cdpFilter=this.value;cdpRows(1)"><option value="">全部触达方式</option>${cdpOptions([...CDP_CHANNELS,'智能匹配'],cdpFilter)}</select>
    <input class="inp" placeholder="任务名称、项目或批次号" value="${pnEsc(cdpSearch)}" oninput="cdpSearch=this.value;cdpRows(1)"></div></div>
    <div class="tw"><table class="bt"><thead><tr>${['任务名称','项目名称 / 项目编号','计划 ID / 批次号','场景','触达方式','人群数','状态','提交时间','操作'].map(v=>'<th>'+v+'</th>').join('')}</tr></thead><tbody id="cdpTaskBody"></tbody></table></div>
    <div id="reachPager" class="reach-foot"></div></section>`;
  cdpRows(page);window.scrollTo(0,0);
}
function cdpRows(page){
  const list=cdpRecords().filter(t=>(!cdpFilter||t.channel===cdpFilter||t.delivery?.rows.some(r=>r.name===cdpFilter&&r.sent))&&[t.name,t.projName,t.code,t.batch].join(' ').includes(cdpSearch.trim()));
  const pages=Math.max(1,Math.ceil(list.length/5));
  cdpPage=Math.max(1,Math.min(page,pages));
  document.getElementById('reachCount').textContent=list.length+' 条';
  document.getElementById('cdpTaskBody').innerHTML=list.slice((cdpPage-1)*5,cdpPage*5).map(t=>{
    const proj=projAll().find(p=>p.id===t.projId);
    const plans=t.plans||cdpSnapshot(cdpBatchList(t.projId).filter(b=>b.bat===t.batch));
    return `<tr><td><b>${pnEsc(t.name||t.projName+' · '+t.channel)}</b></td><td>${pnEsc(t.projName)}<small>${pnEsc(t.code||proj.code)}</small></td>
      <td>${plans.map(b=>`${pnEsc(b.pid)}<small>${pnEsc(b.bat)}</small>`).join('')||pnEsc(t.batch)}</td>
      <td>${pnEsc(t.scene)}</td><td>${pnEsc(t.channel)}</td><td>${Number(t.count).toLocaleString()}</td><td><span class="tg tg-g">${pnEsc(t.status.split('（')[0])}</span></td>
      <td>${pnEsc(t.time)}</td><td><button class="btn btn-g btn-xs" data-task="${pnEsc(t.id)}" onclick="cdpDetail(this.dataset.task)">详情</button></td></tr>`;
  }).join('')||'<tr><td colspan="9">暂无匹配的触达任务</td></tr>';
  document.getElementById('reachPager').innerHTML=`<span>共 ${list.length} 条　每页 5 条</span><button class="btn btn-o btn-xs" onclick="cdpRows(cdpPage-1)" ${cdpPage===1?'disabled':''}>上一页</button>${cdpPage} / ${pages}<button class="btn btn-o btn-xs" onclick="cdpRows(cdpPage+1)" ${cdpPage===pages?'disabled':''}>下一页</button>`;
}
function cdpDetail(id){
  const t=cdpRecords().find(t=>t.id===id);if(!t)return;
  const rules=t.rules?{...t.rules,scene:t.scene}:null,m=t.profile||(rules?cdpCalc(rules):{});
  const plans=t.plans||cdpSnapshot(cdpBatchList(t.projId).filter(b=>b.bat===t.batch));
  const body=document.getElementById('reachDetail');
  body.innerHTML=`<h3>一、选择项目与券</h3><b>${pnEsc(t.name||t.projName)}</b>
   ${plans.map(b=>`<div class="reach-note"><b>${pnEsc(b.project||t.projName)}</b>　${pnEsc(b.code||t.code)}<br>${pnEsc(b.name)} · ${pnEsc(b.pid)}<br>${pnEsc(b.title)} · ${pnEsc(b.bat)}　${pnEsc(b.mech)}</div>`).join('')||pnEsc(t.batch)}
   <h3>二、圈选人群</h3><b>${pnEsc(t.scene)}</b><p>${pnEsc(rules?cdpDescription(rules):'—')}</p>
   <div class="reach-note">${pnEsc(t.pack)}　·　${Number(t.count).toLocaleString()} 人<br>历史笔单价 ¥${m.aov||0}　周末消费占比 ${m.weekend||0}%　预计 GMV ¥${Number(m.gmv||0).toLocaleString()}</div>
   <h3>三、触达发送</h3>${pnEsc(t.channel)} · ${pnEsc(t.time)} · ${pnEsc(t.status.split('（')[0])}
   ${t.delivery?`<p>${pnEsc(t.delivery.priority)}　预计触达 ${t.delivery.assigned.toLocaleString()} 人</p>${[...t.delivery.rows,...(t.delivery.rows[0].sent?t.delivery.apps:[])].map(r=>pnEsc(r.name)+'　匹配 '+r.match.toLocaleString()+' 人，分配 '+r.sent.toLocaleString()+' 人').join('<br>')}`:''}
   <div class="reach-note" style="white-space:pre-line">${pnEsc(t.message)}</div>`;
  openDrawer('dw-reach');body.scrollTop=0;
}
MT.defineDrawer('dw-reach',()=>`<div id="dw-reach" class="drawer" style="width:min(710px,94vw)"><div class="dw-h"><h3>触达任务详情</h3><button class="btn btn-g" onclick="closeDrawer()">×</button></div><div id="reachDetail" class="dw-b"></div><div class="dw-f"><button class="btn btn-o" onclick="closeDrawer()">关闭</button></div></div>`);
function cdpFirst(){
  return `<div class="st">一、基本信息</div><div class="fr"><label>任务名称<em>*</em></label><input id="cdpName" class="inp" placeholder="填写任务名称" maxlength="48" value="${pnEsc(CDP.name)}" oninput="CDP.name=this.value;CDP.lock=null"></div>
    ${batchPicker('reach',CDP.projects,CDP.batches)}`;
}
function cdpEstimate(){
  if(CDP.calculating||CDP.busy||!CDP.scenes.length)return;
  const state=CDP;
  state.calculating=true;state.estimate=null;state.lock=null;cdpRender();
  setTimeout(()=>{
    if(CDP!==state||MT.currentView!=='v-cdp')return;
    state.estimate=cdpCalc();state.calculating=false;cdpRender();
  },2100);
}
function cdpProfile(){
  const m=CDP.estimate,busy=CDP.calculating;
  return `<div class="reach-profile" aria-live="polite"><div class="cdp-orb"><span>预估命中人数</span><strong ${m?'id="reachNumber"':''}>${busy?'<i class="route-spin"></i>':m?m.count.toLocaleString():'0'}</strong><span>${busy?'正在合并人群并去重':m?m.count?pnEsc(CDP.scene):'暂无命中，请调整条件':'待计算 · 请点击下方计算'}</span></div>
    <button class="btn calc-btn" onclick="cdpEstimate()" ${busy||!CDP.scenes.length?'disabled':''}>${busy?'计算中…':m?'重新计算':'计算'}</button>
    <div class="aud-stats"><span>历史笔单价<b>${m?.count?'¥'+m.aov:'—'}</b></span><span>周末消费占比<b>${m?.count?m.weekend+'%':'—'}</b></span></div>
    <div class="aud-sales">预计 GMV<strong>${m?'¥ '+m.gmv.toLocaleString():'—'}</strong></div></div>`;
}
function cdpRulesPage(){
  const m=CDP.estimate;
  const select=(k,label,opts)=>`<label>${label}<select class="inp" onchange="cdpRule('${k}',this.value)">${cdpOptions(opts,CDP[k])}</select></label>`;
  const days=(k,label,opts)=>`<label>${label}<select class="inp" onchange="cdpRule('${k}',Number(this.value))">${opts.map(d=>`<option value="${d}" ${CDP[k]===d?'selected':''}>${d?'近 '+d+' 天'+(k==='exclude'?'未购买':''):'不限'}</option>`).join('')}</select></label>`;
  return `<div class="reach-split"><div><div class="st">圈选人群</div><fieldset class="rule-set" ${CDP.calculating?'disabled':''}>
    <h4>场景选择 <small>可多选，满足任一场景，重复人群只计一次</small></h4><div class="reach-tags">${SCENE_TYPES.map(s=>`<button class="btn ${CDP.scenes.includes(s)?'btn-p':'btn-o'}" aria-pressed="${CDP.scenes.includes(s)}" onclick="cdpRule('scene','${s}')">${s}</button>`).join('')}</div>
    <p class="reach-note">${pnEsc(CDP.scene||'请选择场景')}　·　${CDP.scenes.length&&CDP.syst?pnEsc(cdpDescription(CDP)):'当前范围暂无可用人群'}</p>
    <div class="reach-fields">${select('syst','零售商',cdpSystemOptions())}
    ${CDP.scene==='拉新'?'<label>商品范围<input class="inp" readonly value="其他品牌乳品"></label>':select('product',CDP.scene==='新品推广'?'未购商品':'商品范围',cdpProducts())}
    ${days('window','历史购买时间',[30,60,90])}${days('exclude','排除近期已购天数',[0,7,14,30])}
    ${CDP.scenes.includes('唤醒')?days('dormant','唤醒人群未购时长',[14,21,30,45]):''}
    ${CDP.scenes.includes('提客单')?`<label>历史笔单价（元）<select class="inp" onchange="cdpRule('amount',Number(this.value))">${[100,130,150,180].map(v=>`<option value="${v}" ${v===CDP.amount?'selected':''}>低于 ${v} 元</option>`).join('')}</select></label>`:''}</div>
    </fieldset><div class="cdp-funnel"><b>圈选漏斗</b>${!m?'<span>计算后显示各环节人数</span>':[['历史购买',m.pool],['场景与商品',m.match],['预估命中',m.count]].map(([k,n])=>`<div><i style="width:${100*n/(m.pool||1)}%"></i><span>${k}</span><b>${n.toLocaleString()}</b></div>`).join('')}</div></div>${cdpProfile()}</div>`;
}
const miniNames=['蒙牛会员服务中心','纯甄会员中心（示例）'];
// 互斥的演示分组。每一位分别表示两个小程序、企微、短信的可达性。
function cdpDistribution(){
  const total=CDP.estimate.count;
  const rows=['小程序','企微','短信'].map(name=>({name,match:0,sent:0}));
  const apps=miniNames.map(name=>({name,match:0,sent:0}));
  const order=CDP.auto?[0,...(CDP.smsFirst?[2,1]:[1,2])]:[rows.findIndex(r=>r.name===CDP.channel)];
  let assigned=0;
  for(let i=0;i<100;i++){
    const mask=(i%10<6?1:0)|(i%10===6||i%10===7||i%10===4?2:0)|(Math.floor(i/10)<5?4:0)|(i%5!==4?8:0);
    const n=Math.floor(total*(i+1)/100)-Math.floor(total*i/100);
    apps.forEach((a,j)=>{if(mask&(1<<j))a.match+=n});
    const app=apps.findIndex((a,j)=>CDP.apps.includes(j)&&(mask&(1<<j)));
    const hits=[app>=0,mask&4,mask&8];
    rows.forEach((r,j)=>{if(hits[j])r.match+=n});
    const j=order.find(k=>hits[k]);
    if(j==null)continue;
    rows[j].sent+=n;assigned+=n;
    if(j===0)apps[app].sent+=n;
  }
  return {rows,available:apps,apps:apps.filter((a,i)=>CDP.apps.includes(i)),assigned,total,mode:CDP.auto?'智能匹配':CDP.channel,
    priority:order.map(j=>rows[j].name).join(' → ')};
}
function cdpPreview(ch,bs,app){
  const sms=ch==='短信',mini=ch==='小程序';
  const title=mini?app:sms?'蒙牛官方短信':'蒙牛会员客服';
  const cards=bs.map(b=>`<div class="wallet-ticket"><strong>${b.type==='减至'?'减至 ¥'+(b.thr-b.face):'¥'+Number(b.face)}</strong><div><b>${pnEsc(b.btitle)}</b><small>${pnEsc(b.bmech||b.mech)}</small><small>有效期至 ${pnEsc(b.be)}</small></div><em>${mini?'待使用':'去领取'}</em></div>`).join('');
  const content=mini?`<div class="wallet-title">我的卡包</div><div class="wallet-tabs"><b>待使用 (${bs.length})</b> 已使用　 已过期</div>${cards}`:
    sms?`<center>今天　10:08</center><div class="txt-bubble">${pnEsc(cdpMessage(ch,bs)).replace(/https?:\/\/[^\s]+/g,'<u>$&</u>')}</div>`:
    `<center>今天　10:08</center><div class="wx-line"><img src="assets/idleB_192.webp" alt=""><div>蒙牛会员客服 <em>@蒙牛乳业</em><p>您好，您的蒙牛优惠券已备好，请点击下方卡片领取。</p>${cards}</div></div>`;
  return `<div class="receiver ${mini?'mini':sms?'sms':'workwx'}"><div class="mobile-status">10:08 <span>▮▮▮　5G　▰</span></div><header>‹ <b>${pnEsc(title)}</b> •••</header><div class="receive-body">${content}</div><footer>${mini?'首页　　　　我的卡包　　　　我的':sms?'＋　　短信 / 彩信':'◉　　发送消息　　　　　　　　　⊕'}</footer></div>`;
}
function cdpDelivery(){
  const d=cdpDistribution(),fmt=n=>n.toLocaleString(),mini=CDP.auto||CDP.channel==='小程序';
  const options=CDP.auto?d.rows.map(r=>r.name):[CDP.channel];
  const preview=options.includes(CDP.preview)?CDP.preview:options[0];
  return `<div class="reach-split"><div class="delivery-options"><div class="st">触达方式　<span class="tg tg-g">已锁定 ${fmt(d.total)} 人</span></div>
    <div class="route-toggle">${['智能匹配','指定方式'].map((name,i)=>`<button aria-pressed="${CDP.auto===!i}" onclick="CDP.auto=${!i};CDP.preview='';cdpRender()">${name}</button>`).join('')}</div>
    ${CDP.auto?`<div class="route-pref">小程序优先，未匹配时<select class="inp" aria-label="后续渠道优先级" onchange="CDP.smsFirst=this.selectedIndex===1;cdpRender()"><option>先企微，后短信</option><option ${CDP.smsFirst?'selected':''}>先短信，后企微</option></select></div>`:'<p>选择一个渠道，仅向该渠道可匹配的消费者发送。</p>'}
    <div class="route-line route-caption"><span>触达渠道</span><span>可匹配人数</span><span>分配人数</span></div>
    ${d.rows.map((r,i)=>`<button class="route-line" aria-pressed="${CDP.auto?preview===r.name:CDP.channel===r.name}" onclick="if(!CDP.auto)CDP.channel='${r.name}';CDP.preview='${r.name}';cdpRender()"><b>${CDP.auto?'0'+(d.priority.split(' → ').indexOf(r.name)+1):CDP.channel===r.name?'◉':'○'}　${r.name}</b><span>${fmt(r.match)}</span><strong>${fmt(r.sent)}</strong></button>${!i&&mini?`<div class="app-picks">${miniNames.map((name,j)=>`<label><input type="checkbox" ${CDP.apps.includes(j)?'checked':''} onchange="if(this.checked)CDP.apps.push(${j});else if(CDP.apps.length>1)CDP.apps=CDP.apps.filter(k=>k!==${j});else MT.toast('至少选择一个小程序');CDP.preview='小程序';CDP.appView=${j};cdpRender()"><span>${name}</span><span>${fmt(d.available[j].match)}</span><span>${fmt(d.available[j].sent)}</span></label>`).join('')}</div>`:''}`).join('')}
    <div class="route-total">预计触达 <b>${fmt(d.assigned)} 人</b>　未分配 ${fmt(d.total-d.assigned)} 人</div>
    <p class="route-help">渠道匹配人数可重叠，每人仅分配一次。${mini?'多个小程序同时命中时，按列表从上到下分配。':''}</p></div>
    <div class="receive-wrap"><div class="preview-tabs">接收预览 ${options.map(v=>`<button aria-pressed="${preview===v}" onclick="CDP.preview='${v}';cdpRender()">${v}</button>`).join('')}</div>
    ${preview==='小程序'&&d.apps.length>1?`<select aria-label="预览小程序" class="inp" onchange="CDP.appView=Number(this.value);cdpRender()">${miniNames.map((v,i)=>`<option value="${i}" ${CDP.appView===i?'selected':''}>${v}</option>`).join('')}</select>`:''}
    ${cdpPreview(preview,cdpSelected(),miniNames[CDP.apps.includes(CDP.appView)?CDP.appView:CDP.apps[0]])}</div></div>`;
}

function reachSelection(){
  const plans=cdpSelected();
  const row=b=>`<div class="chosen-batch"><b>${pnEsc(planOwner(b).name)}</b><span>${pnEsc(b.name)} · ${pnEsc(b.pid)}</span><span>${pnEsc(b.btitle)} · ${pnEsc(b.bat)}</span><strong>${pnEsc(b.bmech||b.mech)}</strong></div>`;
  return `<section class="chosen-summary"><div class="chosen-head"><div class="st">已选批次 <span class="tg tg-g">${cdpOwners().length} 个项目 · ${plans.length} 个批次</span></div><span>${pnEsc(CDP.name)}</span></div>
  ${row(plans[0])}${plans.length>1?`<details><summary>其余 ${plans.length-1} 个批次</summary>${plans.slice(1).map(row).join('')}</details>`:''}</section>`;
}
function cdpRender(){
  const s=CDP.step,steps=['选择项目与券','圈选人群','触达发送'];
  setCrumb('运营执行 / 人群触达 / 新建任务');
  document.getElementById('v-cdp').innerHTML=`<div class="reach-head"><div class="st">新建任务</div></div>
    <div id="cdpSteps" class="cdp-steps">${steps.map((v,i)=>`<button class="cdp-step ${i+1<s?'done':i+1===s?'on':''}" ${i+1>s?'disabled':''} onclick="cdpGo(${i+1})"><i>${i+1<s?'✓':i+1}</i><b>${v}</b></button>`).join('')}</div>
    <section class="panel reach-editor">${s>1?reachSelection():''}${[cdpFirst,cdpRulesPage,cdpDelivery][s-1]()}
    <div class="reach-foot"><button class="btn btn-g" style="margin-right:auto" onclick="cdpBack()">返回</button>${s>1?`<button class="btn btn-o" onclick="cdpGo(${s-1})">上一步</button>`:''}
    <button class="btn btn-p" ${s===3?'id="cdpSendBtn"':''} onclick="${s===3?'cdpSend()':s===2?'cdpSaveAudience()':'cdpGo(2)'}" ${s===2&&!CDP.estimate?.count?'disabled':''}>${['下一步 · 圈选人群','确认人群并锁定','提交触达任务'][s-1]}</button></div></section>`;
  const node=document.getElementById('reachNumber');
  if(node){
    const count=CDP.estimate.count,start=performance.now();
    requestAnimationFrame(function frame(t){
      if(!node.isConnected)return;
      const f=Math.min(1,Math.max(0,(t-start)/420));
      node.textContent=Math.round(count*(1-(1-f)**3)).toLocaleString();
      if(f<1)requestAnimationFrame(frame);
    });
  }
}
MT.definePage({id:'v-cdp',title:'人群触达',crumb:'运营执行 / 人群触达',group:'运营执行',template:()=>'<div class="view" id="v-cdp"></div>'});
