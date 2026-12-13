/* =============================================================================
 * pages/redemption.js — 核销数据看板
 *
 * 看板是独立完整页面（自带 ECharts + 约 6.5MB 内联数据集，解压后 10.6MB）。
 * 它的全局样式与主站 tokens 同名异值（--ink/--bg/--card/--line），
 * 直接并入主 SPA 会污染全站，因此用 iframe 隔离。
 *
 * 地址来源（2026-12-13 13:07 用户要求）：
 *   默认指向外部托管地址，不再把 10.6MB 文件打进本项目 —— 否则包里 88% 的体积
 *   都是这一个文件，编译/上传/预览都会明显变慢。
 *   外部站点已部署同一份看板（同一标题、同 8 张 KPI 卡、无 X-Frame-Options
 *   与 CSP frame-ancestors，可正常被 iframe 嵌入）。
 *   如需回退本地副本，把 BOARD_SRC 改成 'board/redem.html' 即可
 *   （前提是该文件还在仓库里）。
 *
 * 同源策略：外部地址下 contentWindow 会被拦，所以下面所有内部访问都包了
 * try/catch，只依赖 iframe 的 load 事件；本地回退时也不受影响。
 * ========================================================================== */
(function(){
  var BOARD_SRC = 'https://mengniu-dashboard-demo.app.workbuddy.host/?sharecode=E4Y5YQSFZL';
  var LOADED = false;

  function tplPageRedemption(){
    return '<div class="view" id="v-redemption">'
      +   '<div class="rd-shell">'
      +     '<div class="rd-loading" id="rdLoading">'
      +       '<span class="rd-spin" aria-hidden="true"></span>'
      +       '<span>正在加载核销数据看板…</span>'
      +       '<small class="rd-loading-tip">该看板数据量较大，首次打开约需数秒</small>'
      +     '</div>'
      +     '<iframe class="rd-frame" id="rdFrame" title="核销数据看板"'
      +       ' src="' + BOARD_SRC + '"'
      +       ' allow="clipboard-write"'
      +       ' referrerpolicy="no-referrer"></iframe>'
      +   '</div>'
      + '</div>';
  }

  /* 载入完成：撤掉遮罩。
     看板首次解析 10MB 数据需要时间，故以 load 事件为准；
     另加一个兜底超时，避免外部站点慢/网络抖动时遮罩一直挡着页面。 */
  function rdBindFrame(){
    var f = document.getElementById('rdFrame');
    var box = document.getElementById('rdLoading');
    if(!f || !box) return;

    function done(){
      if(LOADED) return;
      LOADED = true;
      box.classList.add('is-hidden');
    }

    if(f.dataset.rdBound !== '1'){
      f.dataset.rdBound = '1';
      f.addEventListener('load', done);
      /* 外部地址跨域，无法查询 readyState，只靠 load；最多等 20s 就放行 */
      setTimeout(done, 20000);
    }
    if(LOADED) done();
  }

  /* 页面切换时 view 被 display:none 隐藏，iframe 会重新布局；
     回到本页时尽量让看板重算图表尺寸。
     外部地址下这行会被同源策略拦，catch 掉即可，属预期行为。 */
  function rdResize(){
    var f = document.getElementById('rdFrame');
    if(!f) return;
    try{
      f.contentWindow.dispatchEvent(new Event('resize'));
    }catch(e){
      /* 跨源不可访问：忽略，ECharts 自身监听 window resize 已够用 */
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

  window.rdBindFrame = rdBindFrame;
  window.rdResize = rdResize;
  window.rdBoardSrc = BOARD_SRC;
})();
