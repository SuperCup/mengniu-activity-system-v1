/* =============================================================================
 * core/mechanism.js — 机制类型（券的工具）+ 项目场景（做项目的目的）
 *
 * 客户 2026-12-11 面聊的核心纠偏：
 *   高云峰：新人券、派样券、提客单、促复购、做唤醒 —— 这几个都是「场景」，
 *           是这次做项目的目的；多次立减、满额券 —— 这些是「做法」，是工具。
 *   赵露明：那你就按目的去做工具吧，做拉新可能包含新人券或派样券这种形式。
 *
 * 所以本文件把两件事分开：
 *   ① 机制类型（工具怎么算钱）：满减 / 减至 / 多次立减 / 立减
 *   ② 项目场景（这次为了什么）：拉新 / 新品推广 / 提客单 / 促复购 / 唤醒
 * 二者可以组合：如「拉新 × 新人券（满减）」或「促复购 × 多次立减」。
 * ========================================================================== */

/* ---------- ① 机制类型：券怎么算钱 ---------- */
var MECH_TYPES = ['满减', '减至', '多次立减', '立减'];

var MECH_META = {
  '满减':     { name:'满减',     short:'满额券',
                desc:'满 X 元减 Y 元，提客单最常用',
                wx:'微信支付满减券',
                needThr:true,  needFace:true },
  '减至':     { name:'减至',     short:'换购券',
                desc:'满 X 元减至 Y 元，即 Y 元换购指定商品',
                wx:'微信支付换购券',
                needThr:true,  needFace:true },
  '多次立减': { name:'多次立减', short:'多次立减',
                desc:'同一用户可享多次立减，促复购最有效',
                wx:'微信支付多次优惠',
                needThr:false, needFace:true },
  '立减':     { name:'立减',     short:'立减券',
                desc:'无门槛直接立减，做唤醒 / 尝鲜',
                wx:'微信支付立减券',
                needThr:false, needFace:true }
};

function mechMeta(t){ return MECH_META[t] || MECH_META['满减']; }

function mechTypeOf(o){
  var t = (o && o.mechType) || '满减';
  return MECH_TYPES.indexOf(t) >= 0 ? t : '满减';
}

/** 生成机制文案：满 99 减 15 / 减至 1 元 / 立减 5 元（可享 3 次） / 立减 3 元 */
function mechText(o){
  var t = mechTypeOf(o);
  var thr = Number(o && o.thr) || 0;
  var face = Number(o && o.face) || 0;
  var times = Number(o && o.times) || 0;

  if(t === '减至') return (thr > 0 ? '满 ' + thr + ' 元' : '') + '减至 ' + face + ' 元';
  if(t === '多次立减'){
    return '立减 ' + face + ' 元' + (times >= 2 ? ' · 可享 ' + times + ' 次' : ' · 可享多次');
  }
  if(t === '立减') return '立减 ' + face + ' 元';
  return '满 ' + (thr || 0) + ' 减 ' + (face || 0);
}

/** 机制校验：返回错误文案，空串表示通过 */
function mechCheck(o){
  var t = mechTypeOf(o);
  var m = mechMeta(t);
  var thr = Number(o && o.thr);
  var face = Number(o && o.face);

  if(!(face > 0)) return m.name + '的优惠金额需大于 0';
  if(t === '满减'){
    if(!(thr > 0)) return '满减门槛需大于 0';
    if(face >= thr) return '满减金额需小于门槛';
  }
  if(t === '减至'){
    if(thr > 0 && face >= thr) return '减至价需低于门槛';
  }
  if(t === '多次立减'){
    var times = Number(o && o.times);
    if(o && o.times !== '' && o.times != null && !(times >= 2)) return '多次立减的可用次数需不少于 2 次';
  }
  return '';
}

/* =============================================================================
 * ② 项目场景：这次做项目的目的（客户列的 5 个）
 *    场景决定「为什么要发这批券」，机制决定「这张券怎么算钱」。
 * ========================================================================== */
var SCENE_TYPES = ['拉新', '新品推广', '提客单', '促复购', '唤醒'];

var SCENE_META = {
  '拉新':     { name:'拉新',     desc:'首次入会 / 从未购买过该品牌的用户',
                defMech:'满减',
                hint:'如：新人券，只针对首次入会；派样券，针对从未购买过某品牌的用户' },
  '新品推广': { name:'新品推广', desc:'让目标用户第一次尝到新品',
                defMech:'减至',
                hint:'如：派样券，XX 品牌新客立享 XX 新品 1 元尝鲜' },
  '提客单':   { name:'提客单',   desc:'让一次购买买得更多',
                defMech:'满减',
                hint:'如：满额券，满 99 减 29，提升单笔金额' },
  '促复购':   { name:'促复购',   desc:'让买过的人再买一次',
                defMech:'多次立减',
                hint:'如：多次立减，第二单立减 XX 元，促进二次购买' },
  '唤醒':     { name:'唤醒',     desc:'把沉默用户叫回来',
                defMech:'立减',
                hint:'如：召回券，给您一张蒙牛会员 5 元优惠券，这个周末来大张购买立享优惠吧' }
};

function sceneMeta(s){ return SCENE_META[s] || null; }

/** 场景建议的机制类型（只做提示，不强制） */
function sceneSuggestMech(scene){
  var m = sceneMeta(scene);
  return m ? m.defMech : '满减';
}

/**
 * 场景 × 机制 的搭配说明（客户认可的组合）
 *   拉新 → 新人券 / 派样券；提客单 → 满额券；
 *   促复购 → 多次立减；唤醒 → 召回券。
 */
var SCENE_MECH_HINT = {
  '拉新':     '新人券（满减）或派样券（减至）',
  '新品推广': '派样券（减至 1 元 / 0.1 元尝鲜）',
  '提客单':   '满额券（满 X 减 Y）',
  '促复购':   '多次立减（第二单立减）',
  '唤醒':     '召回券（无门槛立减）'
};

/** 场景下拉的选项 HTML（供各处复用） */
function sceneOptionsHtml(cur){
  return '<option value="">请选择场景</option>'
    + SCENE_TYPES.map(function(s){
        return '<option value="' + s + '"' + (s === cur ? ' selected' : '') + '>' + s + ' · ' + SCENE_META[s].desc + '</option>';
      }).join('');
}
