/* 仅供蒙牛数据看板原型演示。以下为独立样例，不是客户真实交易/组织数据。 */
const MN_BOARD_METRICS = {
  '大张系统周年庆':[11230,23640], '纯甄新品派样':[5216,10860,16200,3013],
  '双节常温奶满减':{SY01:[4460,9250],SY02:[2710,5140]},
  '年货节乳品礼盒':[2290,4260], '山东华润满额券':[3780,7090],
  '胶东便利早餐券':[1870,5460], '华东新品派样':[5568,9350,18400,3938],
  '北京常温提客单':[3180,6620], '湖北冰品复购券':[2040,6210],
  '华南会员召回':[2460,5950], '华南便利尝鲜':[1570,6770], '川渝派样拉新':[2790,5160]
};
/* 河南大区组织关系按 2026-12-14 补充示意图。权重仅用于分摊原型数据，不代表真实业绩。 */
const MN_HENAN_ORG = [
  {name:'宋城 RBU',kind:'rbu',area:'商丘',weight:16,child:{name:'洛阳子公司',kind:'company'}},
  {name:'重点客户部',kind:'department',area:'独立部门',weight:9,child:{name:'开封服务所',kind:'office'}},
  {name:'都城 RBU',kind:'rbu',area:'郑州',weight:19,child:{name:'机会品 RBU',kind:'rbu',note:'专项业务线'}},
  {name:'申城 RBU',kind:'rbu',area:'信阳',weight:11,child:{name:'三门峡服务所',kind:'office'}},
  {name:'崤函 RBU',kind:'rbu',area:'三门峡',weight:10,child:{name:'禹州服务所',kind:'office'}},
  {name:'宛城 RBU',kind:'rbu',area:'南阳',weight:14,child:{name:'安阳服务所',kind:'office'}},
  {name:'颍城 RBU',kind:'rbu',area:'漯河临颍 / 许昌颍川片区',weight:12,child:{name:'长垣服务所',kind:'office'}},
  {name:'驿城 RBU',kind:'rbu',area:'驻马店',weight:9}
];
/* 其余大区沿用已有演示样例，不从河南示意图推断结构。 */
const MN_BOARD_AREAS = {
  UN03:['山东 RBU','山东分公司',[['济南服务所',5],['淄博服务所',2]]],
  UN04:['山东 RBU','胶东 UBA',[['青岛服务所',3],['烟台服务所',2]]],
  UN05:['华东 RBU','上海分公司',[['浦东服务所',6],['浦西服务所',5]]],
  UN06:['华北 RBU','北京分公司',[['朝阳服务所',5],['海淀服务所',4]]],
  UN07:['华中 RBU','湖北 UBA',[['武汉服务所',7],['襄阳服务所',2]]],
  UN08:['华南 RBU','广东分公司',[['广州服务所',4],['深圳服务所',3],['东莞服务所',3]]],
  UN09:['西南 RBU','川渝分公司',[['成都服务所',6],['重庆服务所',4]]]
};
const MN_DIRECT_RETAILERS={
  SY01:{name:'大张',type:'商超'},SY02:{name:'丹尼斯',type:'商超'},
  DR3:{name:'万德隆',type:'商超'},DR4:{name:'百姓',type:'商超'},DR5:{name:'711',type:'便利'},
  SY09:{name:'美宜佳',type:'便利'}
};
const MN_DIRECT_ROWS=[
  // 系统，账号范围单元，活动，费用，预算，GMV，核销订单，用户，UV，PV，首次可运营，核销件数，门店样例
  ['SY01','UN01','直营常温奶满减',54060,100000,684800,5631,17400,13950,48200,2660,7480,['郑州大学路店','洛阳涧西店','洛阳西工店']],
  ['SY02','UN01','直营常温奶满减',42300,90000,541300,4620,14280,11680,39040,1980,5890,['郑州花园路店','郑州人民路店','洛阳洛龙店']],
  ['DR3','UN01','直营新品尝鲜',21750,68000,285900,2330,9010,7810,27450,1360,3150,['南阳人民路店','南阳光武路店','南阳卧龙店']],
  ['DR4','UN01','直营新品尝鲜',16850,45000,215060,1740,7640,6210,22510,1060,2440,['许昌建设路店','许昌文峰店','许昌东站店']],
  ['DR5','UN08','直营便利早餐',30520,63000,295800,4210,12100,10130,31650,1580,5720,['广州体育西店','广州珠江新城店','深圳后海店']],
  ['SY09','UN08','直营便利早餐',39360,78000,385700,5960,16100,13440,40220,2160,8260,['广州番禺店','深圳龙华店','东莞南城店']]
].map(([sy,un,act,fee,feeT,gmv,ord,user,uv,pv,added,qty,boardStores])=>
  ({sy,un,act,fee,feeT,gmv,ord,user,uv,pv,added,qty,boardStores,boardOrigin:'direct'}));
function mnMakeBoardRow(r){
  const metric=MN_BOARD_METRICS[r.act],picked=Array.isArray(metric)?metric:metric?.[r.sy];
  if(!picked)return r;
  const [added,qty,sampled,repurchased]=picked;
  return {...r,added,qty,...(sampled===undefined?{}:{sampled,repurchased})};
}

/* 直营 UBA 归属用于交互验收。编号、归属和数据不是客户正式组织映射。 */
const MN_DIRECT_UBA_LABELS=Object.fromEntries(Array.from({length:8},(_,i)=>{
  const n=String(i+1).padStart(2,'0');return ['UBA'+n,'UBA '+n];
}));
const MN_DIRECT_STORE_UBA={
  SY01:['UBA01','UBA02','UBA02'],SY02:['UBA01','UBA03','UBA03'],
  DR3:['UBA04','UBA04','UBA04'],DR4:['UBA05','UBA05','UBA05'],
  DR5:['UBA06','UBA07','UBA07'],SY09:['UBA06','UBA07','UBA08']
};
