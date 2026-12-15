/* 仅供蒙牛数据看板原型演示。以下为独立样例，不是客户真实交易/组织数据。 */
const MN_BOARD_METRICS = {
  '大张系统周年庆':[11230,23640], '纯甄新品派样':[5216,10860,16200,3013],
  '双节常温奶满减':{SY01:[4460,9250],SY02:[2710,5140]},
  '年货节乳品礼盒':[2290,4260], '山东华润满额券':[3780,7090],
  '胶东便利早餐券':[1870,5460], '特仑苏新品派样':[5568,9350,18400,3938],
  '北京常温提客单':[3180,6620], '湖北冰品复购券':[2040,6210],
  '华南会员召回':[2460,5950], '华南便利尝鲜':[1570,6770], '川渝派样拉新':[2790,5160]
};
/* 河南大区组织关系按 2026-12-14 补充示意图。权重仅用于分摊原型数据，不代表真实业绩。 */
const MN_HENAN_ORG = [
  {name:'宋城 RBU',kind:'rbu',area:'商丘',weight:16,child:{name:'洛阳子公司',kind:'company'}},
  {name:'重点客户部',kind:'department',area:'独立部门',weight:11,child:{name:'开封服务所',kind:'office'}},
  {name:'都城 RBU',kind:'rbu',area:'郑州',weight:16,child:{name:'机会品 RBU',kind:'rbu',note:'专项业务线'}},
  {name:'申城 RBU',kind:'rbu',area:'信阳',weight:11,child:{name:'三门峡服务所',kind:'office'}},
  {name:'崤函 RBU',kind:'rbu',area:'三门峡',weight:10,child:{name:'禹州服务所',kind:'office'}},
  {name:'宛城 RBU',kind:'rbu',area:'南阳',weight:14,child:{name:'安阳服务所',kind:'office'}},
  {name:'颍城 RBU',kind:'rbu',area:'漯河临颍 / 许昌颍川片区',weight:12,child:{name:'长垣服务所',kind:'office'}},
  {name:'驿城 RBU',kind:'rbu',area:'驻马店',weight:10}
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
// 保留既有系统编码。新增看板系统独立编号，避免旧链接指向另一家零售商。
const MN_BOARD_SYSTEMS={
  SY01:'大张',SY02:'丹尼斯',SY03:'华润万家',SY05:'物美',SY08:'全家',SY09:'美宜佳',
  SY13:'中百',SY14:'人人乐',SY15:'利群',SY16:'卜蜂莲花',SY17:'联合超市',
  SY18:'欧亚超市',SY19:'银座',SY20:'家家悦',SY21:'步步高',SY22:'京客隆',
  SY23:'永盛成',SY24:'一团货',SY25:'罗森',SY26:'7-11',SY27:'邻几',
  SY28:'悦来悦喜',SY29:'久久便利',SY30:'街友',SY31:'十足',SY32:'红旗连锁'
};
const MN_CONVENIENCE=new Set(['美宜佳','全家','罗森','7-11','邻几','悦来悦喜','久久便利','街友','十足','红旗连锁']);
const MN_RETAILERS=Object.fromEntries(Object.entries(MN_BOARD_SYSTEMS)
  .filter(([,name])=>MN_ALLOWED_RETAILERS.has(name))
  .map(([id,name])=>[id,{name,type:MN_CONVENIENCE.has(name)?'便利':'商超',exclude:[]}]));

// 固定经营样本，按同一行计算各维度的汇总。门店和导购仅关联原有门店目录。
function mnRetailSample(un,sy,act,gmv,ord,fee,boardOrigin='region-sample'){
  const seed=Number(sy.slice(2))+Number(un.slice(2));
  const added=Math.round(ord*(.32+seed%4*.035));
  return {un,sy,act,gmv,ord,fee,feeT:fee*4,added,qty:Math.round(ord*(1.21+seed%3*.08)),
    pv:ord*(5+seed%5),uv:ord*3,user:ord*4,newM:Math.round(added*.6),mem:ord*5,boardOrigin};
}
const MN_DIRECT_ROWS=[
  ['SY01','UN01','直营常温奶满减',54060,100000,491800,5631,17400,13950,48200,2660,7480],
  ['SY02','UN01','直营常温奶满减',42300,90000,451300,4620,14280,11680,39040,1980,5890],
  ['SY03','UN01','直营新品尝鲜',31750,68000,442900,2330,9010,7810,27450,1360,3150]
].map(([sy,un,act,fee,feeT,gmv,ord,user,uv,pv,added,qty])=>
  ({sy,un,act,fee,feeT,gmv,ord,user,uv,pv,added,qty,boardOrigin:'direct'})).concat([
  ['UN08','SY16','直营新品尝鲜',412300,3690,34200],
  ['UN08','SY09','直营便利早餐',393600,4280,33800],
  ['UN05','SY08','直营便利早餐',435200,5260,38700],
  ['UN05','SY25','直营便利早餐',379200,4390,31700],
  ['UN06','SY05','直营常温奶满减',426800,4820,41800]
].map(row=>mnRetailSample(...row,'direct'))).filter(row=>MN_RETAILERS[row.sy]);
const MN_DIRECT_RETAILERS=Object.fromEntries(MN_DIRECT_ROWS.map(r=>[r.sy,MN_RETAILERS[r.sy]]));
// 与联合促销共同组成看板的演示分布，不影响工作台和大屏的原始项目数据。
const MN_BOARD_GMV={
  '大张系统周年庆':380000,'双节常温奶满减':{SY01:170000,SY02:198000},'年货节乳品礼盒':40000,'纯甄新品派样':120000,
  '山东华润满额券':710000,'胶东便利早餐券':665000,'特仑苏新品派样':660800,
  '北京常温提客单':684800,'湖北冰品复购券':635000,'华南会员召回':585000,
  '华南便利尝鲜':774200,'川渝派样拉新':565000
};
function mnMakeBoardRow(r){
  const sample=MN_BOARD_GMV[r.act];
  const gmv=typeof sample==='number'?sample:sample?.[r.sy]??r.gmv;
  const metric=MN_BOARD_METRICS[r.act],picked=Array.isArray(metric)?metric:metric?.[r.sy];
  if(!picked)return r;
  const [added,qty,sampled,repurchased]=picked;
  return {...r,gmv,added,qty,...(sampled===undefined?{}:{sampled,repurchased})};
}

// 单元、系统、项目、GMV、订单数、费用。多区域系统按所属单元分别计入。
const MN_REGION_RETAIL_ROWS=[
  ['UN01','SY01','河南联合促销',610000,4030,46100],
  ['UN01','SY02','河南联合促销',1107000,7190,80900],
  ['UN01','SY28','河南联合促销',893600,6280,71500],
  ['UN02','SY29','河南联合促销',764300,5600,64800],
  ['UN07','SY24','华中联合促销',826500,4770,59800],
  ['UN03','SY19','山东联合促销',745600,4810,52300],
  ['UN04','SY15','山东联合促销',778200,5140,63700],
  ['UN04','SY20','山东联合促销',876400,5360,74500],
  ['UN05','SY05','华东联合促销',538400,3620,41900],
  ['UN05','SY17','华东联合促销',945600,5620,73500],
  ['UN05','SY25','华东联合促销',837200,6120,67800],
  ['UN05','SY27','华东联合促销',719600,5280,54800],
  ['UN05','SY31','华东联合促销',793300,5540,60900],
  ['UN06','SY22','华北联合促销',869200,5390,70200],
  ['UN06','SY23','华北联合促销',756800,4560,59800],
  ['UN06','SY18','华北联合促销',913500,5460,73700],
  ['UN07','SY13','华中联合促销',928600,5720,71400],
  ['UN07','SY21','华中联合促销',884500,5380,68200],
  ['UN07','SY26','华中联合促销',562700,4150,45900],
  ['UN08','SY16','华南联合促销',963200,5930,78600],
  ['UN08','SY30','华南联合促销',808400,5910,68400],
  ['UN09','SY32','西南联合促销',981600,6870,79300],
  ['UN09','SY14','西南联合促销',857300,5230,67800],
  ['UN09','SY26','西南联合促销',594500,4460,49500]
].filter(([,sy])=>MN_RETAILERS[sy]).map(row=>mnRetailSample(...row));

// 门店与所属活动大区绑定。只在该零售商缺少本区门店时补样本，不写入门店主档。
const MN_SAMPLE_BRANCHES={
  UN01:'金水路 花园路 紫荆山 农业路 经三路 商都路 建设路 文化路 郑东新区 二七广场 桐柏路 中原路',
  UN02:'平原路 牧野路 新中大道 宏力大道 胜利路 人民路 文化路 向阳路 金穗大道 劳动路 解放路 学院路',
  UN04:'香港中路 五四广场 台东路 宁夏路 辽宁路 中山路 延安路 山东路 东海路 福州路 南京路 江西路',
  UN05:'南京西路 静安寺 陆家嘴 徐家汇 淮海路 虹桥路 浦东大道 四川北路 人民广场 漕溪路 长寿路 五角场',
  UN06:'西直门 望京 中关村 朝阳门 东直门 国贸 双井 五道口 西单 学院路 三里屯 建国门',
  UN07:'光谷广场 江汉路 中南路 楚河汉街 武胜路 解放大道 徐东大街 珞喻路 汉口站 水果湖 街道口 王家湾',
  UN08:'天河路 体育西路 珠江新城 北京路 江南西 东山口 客村 环市东路 石牌桥 岗顶 番禺广场 海珠广场',
  UN09:'春熙路 天府广场 玉林路 人民南路 科华路 建设路 金融城 桐梓林 东大街 宽窄巷子 红星路 高新南区'
};
function mnBoardStores(row){
  const unit=orgUnit(row.un),retailer=MN_RETAILERS[row.sy].name;
  const matched=mnStoreScope(retailer,unit.rg);
  if(matched.length)return matched;
  const branches=MN_SAMPLE_BRANCHES[unit.id]||'中心广场 人民路 建设路';
  return branches.split(' ').map(street=>({name:retailer+'·'+unit.city+street+'店'}));
}

// 名称与规格保留 Excel 原文。仅使用商品范围，交易数值仍按原型口径分摊。
const MN_BOARD_PRODUCTS=[
  "蒙牛精选牧场纯牛奶250ml×12",
  "蒙牛低脂高钙奶250ml×12",
  "蒙牛早餐奶250ml×12",
  "蒙牛新养道零乳糖250ml×12",
  "蒙牛未来星妙妙儿童奶190ml×12",
  "蒙牛冠益乳原味酸奶250g×6",
  "蒙牛真果粒牛奶饮品250g×12",
  "蒙牛未来星儿童奶190ml×12",
  "蒙牛高钙奶250ml×24",
  "蒙牛优益C低糖乳酸菌340ml×6",
  "蒙牛酸酸乳草莓味250ml×24",
  "蒙牛优益C乳酸菌饮品340ml×6",
  "蒙牛真果粒菠萝味250g×12",
  "蒙牛酸酸乳乳饮料250ml×24",
  "蒙牛纯牛奶250ml×24",
  "蒙牛真果粒芒果味250g×12",
  "蒙牛纯甄常温酸奶200g×12",
  "蒙牛特仑苏纯牛奶250ml×12",
  "蒙牛原味酸奶1.8kg家庭装",
  "蒙牛新鲜工厂鲜牛奶950ml",
  "蒙牛酸奶工坊原味180g×6",
  "蒙牛现代牧场鲜牛奶450ml",
  "蒙牛优益C活菌型乳酸菌340ml",
  "蒙牛冠益乳原味酸奶100g×8",
  "蒙牛酸奶果粒杯黄桃味180g",
  "蒙牛每日鲜酪酸奶180g×4",
  "蒙牛特仑苏低温酸奶100g×8",
  "蒙牛冠益乳草莓味100g×8",
  "蒙牛每日鲜语高钙鲜牛奶450ml",
  "蒙牛每日鲜语鲜牛奶1.5L",
  "蒙牛现代牧场鲜牛奶1.5L",
  "蒙牛鲜牛奶巴氏杀菌950ml",
  "妙可蓝多奶酪棒原味500g",
  "妙可蓝多芝士片原味168g",
  "妙可蓝多儿童奶酪棒家庭装",
  "蒙牛每日鲜语娟姗鲜牛奶780ml",
  "蒙牛每日鲜语鲜牛奶450ml",
  "妙可蓝多马苏里拉奶酪200g",
  "妙可蓝多奶酪棒草莓味500g"
];
