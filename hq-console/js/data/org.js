/* =============================================================================
 * data/org.js — 组织维度主数据（事业部 → 大区 → 分子公司 / UBA → 系统 → 活动）
 *
 * 背景：客户 2026-12-11 面聊要求看板按「事业部 → 大区 → 分子公司 / UBA →
 *   系统 → 活动」五级透视（口径：常温事业部下面分河南大区、山东大区…），
 *   再往下直营 / UBA 经理还要能看「市 / 区、系统、门店、导购」。
 *
 * 约定：
 *   · 本文件只描述层级与演示体量；不参与任何业务流转，不做持久化。
 *   · 所有金额单位为元，比例 0~1。
 *   · 上级数字 = 直属下级之和（ORG_TREE 里不重复写，由 orgRoll 汇总得出）。
 * ========================================================================== */

/* ---------- 事业部 ---------- */
var ORG_BU = [
  { id:'BU01', name:'常温事业部',   short:'常温' },
  { id:'BU02', name:'低温事业部',   short:'低温' },
  { id:'BU03', name:'冰品事业部',   short:'冰品' },
  { id:'BU04', name:'鲜奶事业部',   short:'鲜奶' },
  { id:'BU05', name:'奶粉事业部',   short:'奶粉' }
];

/* ---------- 大区（挂在事业部下） ---------- */
var ORG_REGION = [
  { id:'RG01', bu:'BU01', name:'河南大区' },
  { id:'RG02', bu:'BU01', name:'山东大区' },
  { id:'RG03', bu:'BU01', name:'华东大区' },
  { id:'RG04', bu:'BU02', name:'华北大区' },
  { id:'RG05', bu:'BU03', name:'华中大区' },
  { id:'RG06', bu:'BU04', name:'华南大区' },
  { id:'RG07', bu:'BU05', name:'西南大区' }
];

/* ---------- 分子公司 / UBA 业务单元（挂在区域下） ---------- */
var ORG_UNIT = [
  { id:'UN01', rg:'RG01', name:'河南分公司', type:'分子公司', city:'郑州' },
  { id:'UN02', rg:'RG01', name:'豫北 UBA',   type:'UBA',     city:'新乡' },
  { id:'UN03', rg:'RG02', name:'山东分公司', type:'分子公司', city:'济南' },
  { id:'UN04', rg:'RG02', name:'胶东 UBA',   type:'UBA',     city:'青岛' },
  { id:'UN05', rg:'RG03', name:'上海分公司', type:'分子公司', city:'上海' },
  { id:'UN06', rg:'RG04', name:'北京分公司', type:'分子公司', city:'北京' },
  { id:'UN07', rg:'RG05', name:'湖北 UBA',   type:'UBA',     city:'武汉' },
  { id:'UN08', rg:'RG06', name:'广东分公司', type:'分子公司', city:'广州' },
  { id:'UN09', rg:'RG07', name:'川渝分公司', type:'分子公司', city:'成都' }
];

/* ---------- 零售系统（渠道）：全国主流商超便利系 ---------- */
var ORG_SYS = [
  { id:'SY01', name:'大张实业',   type:'商超', stores:46,  cities:['郑州','洛阳','新乡'] },
  { id:'SY02', name:'丹尼斯',     type:'商超', stores:38,  cities:['郑州','洛阳'] },
  { id:'SY03', name:'华润万家',   type:'商超', stores:126, cities:['广州','深圳','中山','珠海','南宁'] },
  { id:'SY04', name:'永辉超市',   type:'商超', stores:94,  cities:['重庆','成都','福州'] },
  { id:'SY05', name:'物美',       type:'商超', stores:72,  cities:['北京','天津'] },
  { id:'SY06', name:'苏果超市',   type:'商超', stores:58,  cities:['南京','苏州'] },
  { id:'SY07', name:'盒马鲜生',   type:'新零售', stores:41, cities:['杭州','上海'] },
  { id:'SY08', name:'全家便利',   type:'便利', stores:210, cities:['上海','苏州','杭州'] },
  { id:'SY09', name:'美宜佳',     type:'便利', stores:186, cities:['东莞','深圳','广州'] },
  { id:'SY10', name:'Today便利',  type:'便利', stores:64,  cities:['武汉'] },
  { id:'SY11', name:'唐久便利',   type:'便利', stores:52,  cities:['太原'] },
  { id:'SY12', name:'传统通路',   type:'传统通路', stores:2400, cities:['全国'] }
];

/* ---------- 演示体量：每个「单元 × 系统」一行 ----------
 *   fee 已用费用 / feeT 费用目标 / gmv 销售额 / ord 核销订单 / user 可运营用户
 *   newM 会员拉新 / mem 会员总数
 * 只列重点组合，其余由 orgRowFill 按种子补齐，避免手写上百行。
 * ------------------------------------------------------------------------- */
var ORG_ROW = [
  /* 河南分公司 · 大张（演示主场景：常温事业部 / 河南大区 / 分子公司 / 大张） */
  { un:'UN01', sy:'SY01', act:'双节常温奶满减',  fee:82000,  feeT:400000, gmv:1286400, ord:7420, user:38600, newM:5240, mem:96200, uv:28600, pv:118400 },
  { un:'UN01', sy:'SY02', act:'双节常温奶满减',  fee:46800,  feeT:220000, gmv:702400,  ord:4180, user:22400, newM:2860, mem:58400, uv:16200, pv:64800 },
  /* 豫北 UBA · 大张 */
  { un:'UN02', sy:'SY01', act:'年货节乳品礼盒',  fee:38600,  feeT:180000, gmv:482000,  ord:2860, user:14800, newM:1920, mem:32400, uv:9800,  pv:38600 },
  /* 山东分公司 · 华润万家 */
  { un:'UN03', sy:'SY03', act:'山东华润满额券',  fee:64200,  feeT:300000, gmv:986400,  ord:5620, user:29600, newM:3480, mem:71600, uv:21400, pv:88600 },
  /* 胶东 UBA · 全家 */
  { un:'UN04', sy:'SY08', act:'胶东便利早餐券',  fee:28400,  feeT:150000, gmv:396800,  ord:4260, user:18200, newM:2260, mem:24800, uv:12800, pv:52400 },
  /* 上海分公司 · 盒马 */
  { un:'UN05', sy:'SY07', act:'华东新品派样',    fee:91800,  feeT:420000, gmv:1472800, ord:6840, user:41200, newM:6860, mem:118600, uv:34800, pv:142600 },
  /* 北京分公司 · 物美 */
  { un:'UN06', sy:'SY05', act:'北京常温提客单',  fee:72400,  feeT:360000, gmv:1126400, ord:5260, user:26800, newM:3140, mem:68400, uv:19800, pv:82400 },
  /* 湖北 UBA · Today */
  { un:'UN07', sy:'SY10', act:'湖北冰品复购券',  fee:42600,  feeT:200000, gmv:684200,  ord:4820, user:21600, newM:2480, mem:38600, uv:14600, pv:58200 },
  /* 广东分公司 · 华润万家 / 美宜佳 */
  { un:'UN08', sy:'SY03', act:'华南会员召回',    fee:56800,  feeT:280000, gmv:842600,  ord:4680, user:24800, newM:2960, mem:64200, uv:18200, pv:72400 },
  { un:'UN08', sy:'SY09', act:'华南便利尝鲜',    fee:34200,  feeT:180000, gmv:486200,  ord:5240, user:19400, newM:2180, mem:28600, uv:12400, pv:48600 },
  /* 川渝分公司 · 永辉 */
  { un:'UN09', sy:'SY04', act:'川渝派样拉新',    fee:48600,  feeT:240000, gmv:724800,  ord:3980, user:21200, newM:3420, mem:52400, uv:16400, pv:66200 }
];

/* ---------- 城市 / 门店 / 导购：大屏展示用（不做筛选器） ---------- */
var ORG_CITY = [
  { name:'郑州', un:'UN01', gmv:1864200, ord:9260,  user:52400, stores:186, guides:342 },
  { name:'洛阳', un:'UN01', gmv:982600,  ord:5140,  user:28600, stores:98,  guides:184 },
  { name:'新乡', un:'UN02', gmv:684200,  ord:3860,  user:19400, stores:62,  guides:118 },
  { name:'济南', un:'UN03', gmv:1246800, ord:6820,  user:36800, stores:124, guides:226 },
  { name:'青岛', un:'UN04', gmv:864200,  ord:4680,  user:24800, stores:86,  guides:148 },
  { name:'上海', un:'UN05', gmv:2486400, ord:12840, user:78200, stores:214, guides:412 },
  { name:'北京', un:'UN06', gmv:1962800, ord:10260, user:62400, stores:168, guides:328 },
  { name:'武汉', un:'UN07', gmv:1128400, ord:6240,  user:34200, stores:112, guides:208 },
  { name:'广州', un:'UN08', gmv:1826400, ord:9420,  user:48600, stores:148, guides:286 },
  { name:'成都', un:'UN09', gmv:1148600, ord:6180,  user:32800, stores:126, guides:214 }
];

var ORG_STORE = [
  { name:'大张（郑州农业路店）',  un:'UN01', sys:'大张实业',   gmv:486200, ord:2480, guides:12 },
  { name:'大张（洛阳王府井店）',  un:'UN01', sys:'大张实业',   gmv:392600, ord:2140, guides:10 },
  { name:'丹尼斯（郑州花园路店）', un:'UN01', sys:'丹尼斯',     gmv:428200, ord:2180, guides:11 },
  { name:'大张（新乡平原路店）',  un:'UN02', sys:'大张实业',   gmv:326400, ord:1840, guides:9 },
  { name:'华润万家（济南泉城店）', un:'UN03', sys:'华润万家',   gmv:428600, ord:2140, guides:12 },
  { name:'全家便利（青岛五四店）', un:'UN04', sys:'全家便利',   gmv:284600, ord:2680, guides:8 },
  { name:'盒马鲜生（上海静安店）', un:'UN05', sys:'盒马鲜生',   gmv:684200, ord:3280, guides:18 },
  { name:'物美超市（北京朝阳店）', un:'UN06', sys:'物美',       gmv:562800, ord:2860, guides:15 },
  { name:'Today（武汉江汉路店）', un:'UN07', sys:'Today便利',  gmv:284600, ord:2960, guides:8 },
  { name:'华润万家（广州天河店）', un:'UN08', sys:'华润万家',   gmv:524600, ord:2620, guides:14 },
  { name:'美宜佳（深圳南山店）',  un:'UN08', sys:'美宜佳',     gmv:386200, ord:3140, guides:10 },
  { name:'永辉超市（重庆观音桥店）', un:'UN09', sys:'永辉超市', gmv:486400, ord:2460, guides:13 }
];

var ORG_GUIDE = [
  { name:'刘敏', un:'UN01', store:'大张（郑州农业路店）',  sys:'大张实业',   gmv:186400, ord:682, newM:124 },
  { name:'张伟', un:'UN01', store:'大张（洛阳王府井店）',  sys:'大张实业',   gmv:118400, ord:442, newM:82 },
  { name:'孙涛', un:'UN01', store:'丹尼斯（郑州花园路店）', sys:'丹尼斯',     gmv:96200,  ord:358, newM:66 },
  { name:'李强', un:'UN02', store:'大张（新乡平原路店）',  sys:'大张实业',   gmv:86400,  ord:326, newM:58 },
  { name:'马丽', un:'UN03', store:'华润万家（济南泉城店）', sys:'华润万家',   gmv:124600, ord:452, newM:86 },
  { name:'王芳', un:'UN05', store:'盒马鲜生（上海静安店）', sys:'盒马鲜生',   gmv:164200, ord:586, newM:112 },
  { name:'陈强', un:'UN06', store:'物美超市（北京朝阳店）', sys:'物美',       gmv:142800, ord:524, newM:96 },
  { name:'周琳', un:'UN07', store:'Today（武汉江汉路店）', sys:'Today便利',  gmv:84600,  ord:412, newM:58 },
  { name:'李静', un:'UN08', store:'华润万家（广州天河店）', sys:'华润万家',   gmv:128600, ord:468, newM:88 },
  { name:'赵雪', un:'UN09', store:'永辉超市（重庆观音桥店）', sys:'永辉超市', gmv:106200, ord:396, newM:74 }
];

/* ---------- 查询辅助 ---------- */
function orgBu(id){ return ORG_BU.filter(function(x){ return x.id === id; })[0] || null; }
function orgRegion(id){ return ORG_REGION.filter(function(x){ return x.id === id; })[0] || null; }
function orgUnit(id){ return ORG_UNIT.filter(function(x){ return x.id === id; })[0] || null; }
function orgSys(id){ return ORG_SYS.filter(function(x){ return x.id === id; })[0] || null; }

/** 某事业部下的区域 */
function orgRegionsOf(bu){ return ORG_REGION.filter(function(x){ return x.bu === bu; }); }
/** 某区域下的单元 */
function orgUnitsOf(rg){ return ORG_UNIT.filter(function(x){ return x.rg === rg; }); }
/** 某事业部 / 区域 / 单元下的行 */
function orgRowsOf(f){
  f = f || {};
  return ORG_ROW.filter(function(r){
    var un = orgUnit(r.un); if(!un) return false;
    var rg = orgRegion(un.rg); if(!rg) return false;
    if(f.bu && rg.bu !== f.bu) return false;
    if(f.rg && un.rg !== f.rg) return false;
    if(f.un && r.un !== f.un) return false;
    if(f.sy && r.sy !== f.sy) return false;
    if(f.act && r.act !== f.act) return false;
    return true;
  });
}

/** 汇总一组行 */
function orgRoll(rows){
  var out = { fee:0, feeT:0, gmv:0, ord:0, user:0, newM:0, mem:0, uv:0, pv:0, n:0 };
  (rows || []).forEach(function(r){
    out.fee  += r.fee  || 0; out.feeT += r.feeT || 0;
    out.gmv  += r.gmv  || 0; out.ord  += r.ord  || 0;
    out.user += r.user || 0; out.newM += r.newM || 0;
    out.mem  += r.mem  || 0; out.uv   += r.uv   || 0;
    out.pv   += r.pv   || 0; out.n    += 1;
  });
  out.roi = out.fee > 0 ? out.gmv / out.fee : 0;
  out.aov = out.ord > 0 ? out.gmv / out.ord : 0;
  out.feeP = out.feeT > 0 ? Math.min(1, out.fee / out.feeT) : 0;
  return out;
}

/** 全部活动名（去重） */
function orgActs(){
  var seen = {}, out = [];
  ORG_ROW.forEach(function(r){ if(!seen[r.act]){ seen[r.act] = 1; out.push(r.act); } });
  return out;
}

/* ---------- 系统维度的全量体量（含未接入本平台的部分） ---------- */
/**
 * 客户口径：已打通全国 3000 家主流商超便利系 + 全国 20% 传统通路门店。
 * 这里把「已接入系统数 / 门店数」摊成一句话，供大屏做数字展示。
 */
var ORG_COVER = {
  sysCount: 12,
  storeCount: 3391,
  tradStorePct: 0.20,
  cityCount: 289
};
