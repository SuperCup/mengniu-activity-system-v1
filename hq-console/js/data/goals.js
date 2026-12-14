/* =============================================================================
 * data/goals.js — 目标管理（可后置设置，支持多目标、多项目横向对比）
 *
 * 客户 2026-12-11 面聊要求：
 *   · 目标不必在项目创建时设死，项目跑起来之后再补也能设；
 *   · 一个项目 / 项目可以同时设多个目标（费用、GMV、会员拉新……），
 *     目标名称自定义，看板里同时看达成情况；
 *   · 大区视角能把同期多个项目放在一起横向对比。
 *
 * 存储：挂在 localStorage（mn_goals），与 MT.store 同源持久化。
 * ========================================================================== */

/* 目标类型：决定取哪个指标算达成率，以及单位 / 格式 */
var GOAL_TYPES = {
  fee:   { key:'fee',   name:'费用使用',  unit:'元', metric:'fee',  fmt:'money', rev:false,
           desc:'已用费用 / 费用目标，看钱花到哪儿了' },
  gmv:   { key:'gmv',   name:'GMV',    unit:'元', metric:'gmv',  fmt:'money', rev:false,
           desc:'带动 GMV，对应「用户 × 客单 × 频次」' },
  mem:   { key:'mem',   name:'会员拉新',  unit:'人', metric:'newM', fmt:'int',   rev:false,
           desc:'新增会员数，看拉新效率' },
  order: { key:'order', name:'核销订单',  unit:'笔', metric:'ord',  fmt:'int',   rev:false,
           desc:'核销订单笔数，看动销' },
  user:  { key:'user',  name:'可运营用户', unit:'人', metric:'user', fmt:'int',   rev:false,
           desc:'沉淀下来的可触达用户池' },
  custom:{ key:'custom', name:'自定义',   unit:'',   metric:'custom', fmt:'num', rev:false,
           desc:'自己填一个数字，按比例看进度' }
};

var GOAL_TYPE_ORDER = ['fee','gmv','mem','order','user','custom'];

/* ---------- 演示：已设好的目标（真实场景由用户自己设，这里只是初始样例） ---------- */
var GOALS = [
  ...ORG_ROW.filter(r=>['大张系统周年庆','纯甄新品派样'].includes(r.act)).map((r,i)=>({
    id:'GL-HN'+i,proj:r.act,act:r.act,bu:'BU01',by:'李雪',at:'2026-12-20 09:00',items:[
      {type:'fee',name:'费用目标',target:r.feeT,note:''},
      {type:'gmv',name:'GMV目标',target:i?400000:5000000,note:''},
      {type:'mem',name:'会员拉新目标',target:i?8000:16000,note:''}
    ]})),
  { id:'GL-0001', proj:'双节常温奶满减', act:'双节常温奶满减', bu:'BU01',
    items:[
      { type:'fee',  name:'费用目标',    target:120000,  note:'事业部核定费用额度' },
      { type:'gmv',  name:'GMV目标',  target:2000000, note:'按 ROI 9 倍测算' },
      { type:'mem',  name:'会员拉新目标', target:8500,   note:'新会员首单占比 15%' }
    ],
    by:'李雪', at:'2026-11-20 10:12' },
  { id:'GL-0002', proj:'年货节乳品礼盒', act:'年货节乳品礼盒', bu:'BU01',
    items:[
      { type:'fee',  name:'费用目标',    target:38000,  note:'' },
      { type:'gmv',  name:'GMV目标',  target:480000, note:'' }
    ],
    by:'赵琳', at:'2026-11-22 16:40' },
  { id:'GL-0003', proj:'特仑苏新品派样', act:'特仑苏新品派样', bu:'BU03',
    items:[
      { type:'fee',  name:'费用目标',    target:90000,  note:'新品推广专项' },
      { type:'mem',  name:'会员拉新目标', target:7000,   note:'派样转化新客' },
      { type:'order',name:'核销订单目标', target:6800,   note:'' }
    ],
    by:'陈曦', at:'2026-11-25 09:20' }
];

/* ---------- 持久化 ---------- */
var GOAL_KEY = 'mn_goals';

function goalLoad(){
  try{
    const saved=JSON.parse(localStorage.getItem(GOAL_KEY)||'null');
    if(!Array.isArray(saved))return;
    const valid=saved.filter(g=>g && typeof (g.act||g.proj)==='string' && Array.isArray(g.items))
      .map(g=>({...g,items:g.items.filter(i=>i&&typeof i==='object')}));
    if(!localStorage.getItem('mn_goals_version')){
      GOALS=[...GOALS.filter(g=>!valid.some(v=>v.id===g.id||(v.act||v.proj)===g.act)),...valid];goalSave();
    }else GOALS=valid;
  }catch(e){}
}
function goalSave(){
  try{ localStorage.setItem(GOAL_KEY, JSON.stringify(GOALS));localStorage.setItem("mn_goals_version","2"); }catch(e){}
}
function goalId(){
  var n = 1, ids = GOALS.map(function(g){ return g.id; });
  while(ids.indexOf('GL-' + ('000' + n).slice(-4)) >= 0) n++;
  return 'GL-' + ('000' + n).slice(-4);
}

function visibleGoals(){
  if(!Object.keys(accountScope()).length)return GOALS;
  const names=new Set([...orgActs(),...projAll().map(p=>p.name)]);
  return GOALS.filter(g=>names.has(g.act||g.proj));
}
function goalOf(projName){
  return GOALS.filter(function(g){ return g.proj === projName || g.act === projName; })[0] || null;
}

/** 某个项目实际达成值（按组织行汇总；找不到就用演示兜底） */
function goalActual(actName, metric){
  var rows = orgRowsOf({act:actName});
  var sum = 0;
  rows.forEach(function(r){ sum += (r[metric] || 0); });
  return sum;
}

/** 单条目标的达成情况 */
function goalStat(g, item){
  var t = GOAL_TYPES[item.type] || GOAL_TYPES.custom;
  var target = Number(item.target) || 0;
  var actual = (item.type === 'custom') ? (Number(item.actual) || 0) : goalActual(g.act || g.proj, t.metric);
  var pct = target > 0 ? actual / target : 0;
  return {
    type: item.type,
    name: item.name || t.name,
    target: target,
    actual: actual,
    pct: pct,
    pctTxt: (pct * 100).toFixed(1) + '%',
    left: Math.max(0, target - actual),
    done: pct >= 1,
    tone: pct >= 1 ? 'ok' : (pct >= 0.7 ? 'mid' : (pct >= 0.35 ? 'low' : 'bad')),
    unit: t.unit,
    fmt: t.fmt
  };
}

/** 一个目标组的整体达成（取各项达成率的平均） */
function goalOverall(g){
  var items = (g && g.items) || [];
  if(!items.length) return { pct:0, pctTxt:'—', tone:'bad', n:0, done:0 };
  var sum = 0, done = 0;
  items.forEach(function(it){
    var s = goalStat(g, it);
    sum += s.pct;
    if(s.done) done++;
  });
  var pct = sum / items.length;
  return {
    pct: pct,
    pctTxt: (pct * 100).toFixed(1) + '%',
    tone: pct >= 1 ? 'ok' : (pct >= 0.7 ? 'mid' : (pct >= 0.35 ? 'low' : 'bad')),
    n: items.length,
    done: done
  };
}

/** 格式化目标数值 */
function goalFmt(v, fmt){
  var n = Number(v) || 0;
  if(fmt === 'money'){
    if(n >= 10000) return '¥' + (n / 10000).toFixed(n >= 1000000 ? 0 : 1) + '万';
    return '¥' + n.toLocaleString('en-US');
  }
  if(n >= 10000) return (n / 10000).toFixed(n >= 1000000 ? 0 : 1) + '万';
  return n.toLocaleString('en-US');
}
