/* =============================================================================
 * pages/redemption.js — 核销数据看板
 *
 * 数据来自独立看板文件 board/redem.html（自带 ECharts + 内联数据集）。
 * 该看板有大量全局样式与脚本，直接并入主 SPA 会互相污染，
 * 因此用 iframe 隔离；本文件只负责宿主侧容器与加载态。
 *
 * 注意：不访问 iframe 内部 DOM（file:// 下会被同源策略拦），
 * 只依赖 load 事件，保证双击本地打开也能用。
 * ========================================================================== */
(function(){
  var BOARD_SRC = 'board/redem.html';
  var LOADED = false;

  function tplPageRedemption(){
    return '<div class="view" id="v-redemption">'
      +   '<div class="rd-shell">'
      +     '<div class="rd-loading" id="rdLoading">'
      +       '<span class="rd-spin" aria-hidden="true"></span>'
      +       '<span>正在加载核销数据看板…</span>'
      +     '</div>'
      +     '<iframe class="rd-frame" id="rdFrame" title="核销数据看板"'
      +       ' src="' + BOARD_SRC + '"'
      +       ' referrerpolicy="no-referrer"></iframe>'
      +   '</div>'
      + '</div>';
  }

  /* 载入完成：撤掉遮罩。看板首次解析 10MB 数据需要一点时间，故用 load 事件而非定时器 */
  function rdBindFrame(){
    var f = document.getElementById('rdFrame');
    var box = document.getElementById('rdLoading');
    if(!f || !box) return;

    function done(){
      LOADED = true;
      box.classList.add('is-hidden');
    }

    if(f.dataset.rdBound === '1') return;
    f.dataset.rdBound = '1';

    f.addEventListener('load', done);
    /* 已缓存时 load 可能早于绑定，这里补一次判断 */
    if(LOADED){ done(); return; }
    try{
      if(f.contentWindow && f.contentWindow.document
         && f.contentWindow.document.readyState === 'complete') done();
    }catch(e){ /* file:// 跨源，忽略 */ }
  }

  /* 页面切换时 view 被 display:none 隐藏，iframe 会重新布局；
     回到本页时通知看板重绘图表尺寸（ECharts 不监听容器尺寸时可兜底） */
  function rdResize(){
    var f = document.getElementById('rdFrame');
    if(!f) return;
    try{
      f.contentWindow.dispatchEvent(new Event('resize'));
    }catch(e){
      /* 跨源时退化为重新加载一次尺寸：重置 src 代价太大，跳过 */
    }
  }

  MT.definePage({
    id: 'v-redemption',
    title: '核销数据看板',
    crumb: '数据分析 / 核销数据看板',
    group: '数据分析',
    template: tplPageRedemption,
    init: rdBindFrame
  });

  /* 暴露给 router / 外部调用 */
  window.rdBindFrame = rdBindFrame;
  window.rdResize = rdResize;
})();
