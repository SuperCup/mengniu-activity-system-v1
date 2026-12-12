/* =============================================================================
 * core/identity.js — 演示身份（数据边界）
 *   创建人 / 审批人 / 项目负责人 各自只能看到对应项目；管理员看全量。
 *   真机上这些身份来自钉钉扫码登录，这里用于原型演示切换。
 * ========================================================================== */
window.MT = window.MT || {};

var MN_USERS = [
  { id:'U-02', name:'张明', role:'admin',  dept:'数字化中心', label:'管理员 · 看全量', view:'center' },
  { id:'U-01', name:'李雪', role:'biz',   dept:'数字化中心', label:'创建人', view:'uba' },
  { id:'U-03', name:'赵琳', role:'biz',   dept:'华北事业部', label:'项目负责人', view:'region' },
  { id:'U-04', name:'王磊', role:'biz',   dept:'华北事业部', label:'项目负责人', view:'store' },
  { id:'U-05', name:'陈晨', role:'biz',   dept:'华东事业部', label:'创建人', view:'region' },
  { id:'U-09', name:'马超', role:'biz',   dept:'数字化中心', label:'项目审批人', view:'center' },
  { id:'U-08', name:'孙悦', role:'biz',   dept:'财务共享中心', label:'项目审批人', view:'store' }
];

function mnSetUser(id){
  var u = MN_USERS.filter(function(x){ return x.id === id; })[0];
  if(!u) return;
  window.MN_USER = { id:u.id, name:u.name, role:u.role, dept:u.dept, view:u.view };
  try{ sessionStorage.setItem('mn_demo_user', id); }catch(e){}
  renderIdentityBar();
  if(typeof AI_STATE!=='undefined'){
    DB_ORG={bu:"",rg:"",un:"",sy:"",act:""}; RPT_DATA=null;
    AI_STATE={};AI_REPORTS=[];
    renderHomeAi();renderHomeKpis();renderGoalPage();
  }
  if(MT.currentView==='v-cdp')cdpInit();
  if(typeof renderProjCards === 'function') renderProjCards();
  if(typeof renderTodos === 'function') renderTodos();
  if(typeof renderPlans === 'function') renderPlans();
  if(typeof renderPlanScope === 'function') renderPlanScope();
  if(typeof renderDbAll === 'function'){ try{ renderDbAll(); }catch(e){} }
  if(typeof scrApplyRole === 'function'){ try{ scrApplyRole(); }catch(e){} }
  MT.toast('已切换为「' + u.name + ' · ' + u.label + '」，项目列表按可见范围过滤');
}

function renderIdentityBar(){
  var sel = document.getElementById('mnUserSel');
  if(sel){
    sel.innerHTML = MN_USERS.map(function(u){
      return '<option value="' + u.id + '"' + (mnCurrentUser().id === u.id ? ' selected' : '') + '>'
        + u.name + ' · ' + u.label + '</option>';
    }).join('');
  }
  var av = document.getElementById('mnUserAv');
  var nm = document.getElementById('mnUserName');
  var dp = document.getElementById('mnUserDept');
  var u = mnCurrentUser();
  if(av) av.textContent = (u.name || '张').slice(0, 1);
  if(nm) nm.textContent = u.name || '张明';
  if(dp) dp.textContent = (u.dept || '数字化中心') + (u.role === 'admin' ? ' · 管理员' : '');
}

/** 启动时恢复身份（会话内），默认管理员 */
function mnInitIdentity(){
  var id = '';
  try{ id = sessionStorage.getItem('mn_demo_user') || ''; }catch(e){}
  var u = MN_USERS.filter(function(x){ return x.id === id; })[0] || MN_USERS[0];
  window.MN_USER = { id:u.id, name:u.name, role:u.role, dept:u.dept, view:u.view };
  renderIdentityBar();
}

/** 当前成员角色 → 数据视角（只在内部使用，不在页面上显示「视角」标签） */
function mnViewRole(){
  var u = window.MN_USER || {};
  if(u.view) return u.view;
  var dept = u.dept || '';
  if(/事业部/.test(dept)) return 'region';
  if(/区域|经销商/.test(dept)) return 'uba';
  if(/门店|终端|督导/.test(dept)) return 'store';
  return 'center';
}
function mnViewRoleLabel(){
  return ({ center:'中心总', region:'大区总', uba:'直营 / UBA 经理', store:'终端督导 / 导购' })[mnViewRole()] || '中心总';
}

// 账号绑定的组织范围，切换页面时不允许用筛选条件扩大。
function accountScope(){
  const user=window.MN_USER||{};
  if(user.view==='region')return {rg:user.id==='U-05'?'RG03':'RG04'};
  if(user.view==='uba')return {un:'UN01'};
  if(user.view==='store')return {un:user.id==='U-04'?'UN06':'UN01',sy:user.id==='U-04'?'SY05':'SY01'};
  return {};
}
