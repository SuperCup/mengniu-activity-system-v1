/* =============================================================================
 * components/ai-ask.js — AI 问答（工作台 + 数据看板共用）
 *
 * 客户 2026-12-11 面聊诉求：
 *   「未来可能我们的老板上了这个平台之后，他不太确定，没有时间去看下面具体的
 *     数据，可能他可以通过 AI 问答这个工具，直接问他想知道的问题，比如哪个
 *     活动销售怎么样了。然后 AI 可能基于他说的直接去判断这个活动是哪个活动，
 *     之后直接给他推送对应的，比如他想看的流量，或者对应的销量，或者费用
 *     的数据。」
 *   → 所以这个入口要放在**首页**，老板一进来就能问，不用先找报表。
 *
 * 实现：`aiAskRender(hostId, opts)` 渲染一次，`aiAsk(id, hostId)` 提问。
 *   工作台与看板各有一份独立状态（AI_STATE[id]），互不干扰。
 * ========================================================================== */

var AI_STATE = {};

/* ---------- 演示：热点问题（不同宿主可以给不同建议） ---------- */
var AI_CHIPS = {
  home: ['本月费用用到多少了', '各活动销售额排名', '哪个大区拉新最好', '双节常温奶满减的效果'],
  board: ['各活动销售额排名', '本月费用使用进度', '哪个大区拉新最好', '双节常温奶满减的效果']
};

/** 渲染问答块 */
function aiAskRender(hostId, opts){
  var host = document.getElementById(hostId);
  if(!host) return;

  opts = opts || {};
  var stateKey = opts.stateKey || hostId;
  AI_STATE[stateKey] = AI_STATE[stateKey] || { q:'', ans:null };
  var chips = AI_CHIPS[opts.chips || 'board'] || AI_CHIPS.board;

  host.innerHTML = '<div class="aia">'
    + '<div class="aia-hd">'
    +   '<div class="aia-t"><span class="aia-badge">AI</span>问一句，直接看数</div>'
    +   '<div class="aia-q">不用一层层翻报表</div>'
    + '</div>'
    + '<div class="aia-inp">'
    +   '<input class="inp" id="' + hostId + '_q" placeholder="例如：双节常温奶满减这档活动，费用用到多少了？带动多少销售？"'
    +     ' onkeydown="if(event.key===\'Enter\')aiAsk(\'' + stateKey + '\',\'' + hostId + '\')">'
    +   '<button class="btn btn-p" onclick="aiAsk(\'' + stateKey + '\',\'' + hostId + '\')">提问</button>'
    + '</div>'
    + '<div class="aia-chips">'
    +   '<span class="aia-lb">试试</span>'
    +   chips.map(function(c){
          return '<button class="aia-chip" onclick="aiAskPick(this,\'' + stateKey + '\',\'' + hostId + '\')">' + pnEsc(c) + '</button>';
        }).join('')
    + '</div>'
    + '<div class="aia-ans" id="' + hostId + '_ans" style="display:none"></div>'
    + '</div>';

  /* 恢复上一次的回答 */
  var st = AI_STATE[stateKey];
  if(st.ans){
    var box = document.getElementById(hostId + '_ans');
    if(box){ box.style.display = ''; box.innerHTML = st.ans; }
    var inp = document.getElementById(hostId + '_q');
    if(inp) inp.value = st.q || '';
  }
}

/** 点示例问题 */
function aiAskPick(el, stateKey, hostId){
  var inp = document.getElementById(hostId + '_q');
  if(inp) inp.value = el.textContent.trim();
  aiAsk(stateKey, hostId);
}

/** 提问 */
function aiAsk(stateKey, hostId){
  var inp = document.getElementById(hostId + '_q');
  var box = document.getElementById(hostId + '_ans');
  if(!inp || !box) return;

  var q = String(inp.value || '').trim();
  if(!q){ MT.toast('先输入一个问题', 'err'); return; }

  AI_STATE[stateKey] = { q:q, ans:null, thinking:true };

  box.style.display = '';
  box.innerHTML = '<div class="aia-thinking"><i></i>正在理解问题并取数…</div>';

  setTimeout(function(){
    var a = null;
    try{ a = aiAskAnswer(q); }catch(e){}

    var html;
    if(!a){
      html = '<div class="aia-t">没太理解这个问题</div>'
        + '<div class="aia-note">可以换个说法试试，比如「双节常温奶满减的费用用到多少了」'
        + '「各活动销售额排名」「哪个大区拉新最好」</div>';
    } else {
      html = a.html
        + '<div class="aia-acts">'
        +   '<button class="btn btn-o btn-xs" onclick="aiAskToBoard()">去数据看板看明细</button>'
        + '</div>';
    }

    AI_STATE[stateKey] = { q:q, ans:html };
    box.innerHTML = html;
  }, 420);
}

function aiAskToBoard(){
  if(typeof go === 'function') go('v-board');
}

/* =============================================================================
 * 回答生成：把自然语言落到组织数据上
 * ========================================================================== */
function aiAskAnswer(q){
  var s = String(q || '').trim();
  if(!s) return null;

  var acts = (typeof orgActs === 'function') ? orgActs() : [];
  var hitAct = acts.filter(function(a){ return s.indexOf(a) >= 0; })[0];

  /* 活动名可能只说了一段，按最长公共片段兜底 */
  if(!hitAct){
    var best = '', bestScore = 0;
    acts.forEach(function(a){
      var sc = 0, n = Math.min(a.length, s.length);
      for(var i = 0; i < n; i++){ if(a.charAt(i) === s.charAt(i)) sc++; }
      if(sc > bestScore){ bestScore = sc; best = a; }
    });
    if(bestScore >= 3) hitAct = best;
  }

  /* 无筛选范围：按全平台汇总。与大屏「集团视角」同源（orgRowsOf({}) 即全部行） */
  var scope = hitAct ? { act: hitAct } : {};
  var r = (typeof orgRoll === 'function') ? orgRoll(orgRowsOf(scope)) : { fee:0, feeT:0, gmv:0, ord:0, user:0, newM:0, mem:0, roi:0, aov:0, feeP:0 };
  var who = hitAct ? '「' + hitAct + '」' : '全平台';

  /* ---- 排名类 ---- */
  var wantsRank = /排名|最好|哪个|哪家|排|top|前几/i.test(s);
  if(wantsRank && !hitAct){
    var dim = /大区/.test(s) ? 'rg' : (/系统/.test(s) ? 'sy' : (/门店/.test(s) ? 'store' : (/导购/.test(s) ? 'guide' : 'act')));
    var metric = /费用/.test(s) ? 'fee' : (/拉新|会员/.test(s) ? 'newM' : (/订单|核销/.test(s) ? 'ord' : 'gmv'));
    var rows = (typeof dbRptAgg === 'function') ? dbRptAgg(dim, metric) : [];
    var top = rows.slice(0, 5);
    var dimName = { act:'活动', rg:'大区', sy:'系统', store:'门店', guide:'导购' }[dim] || '活动';
    var mName = { gmv:'销售额', fee:'已用费用', newM:'会员拉新', ord:'核销订单' }[metric] || '数值';

    if(top.length){
      return {
        html: '<div class="aia-t">按' + mName + '排，前 ' + top.length + ' 名' + dimName + '：</div>'
          + '<div class="aia-rank">' + top.map(function(x, i){
              return '<div class="aia-rank-i"><span class="no">' + (i + 1) + '</span>'
                + '<span class="nm">' + pnEsc(x.name) + '</span>'
                + '<span class="vv">' + aiFmt(x.v, metric) + '</span></div>';
            }).join('') + '</div>'
          + '<div class="aia-note">数据源：微信支付 T+1 回传的核销与订单明细</div>'
      };
    }
  }

  /* ---- 指标类 ---- */
  var wantsFee  = /费用|花了|预算|用掉|进度/.test(s);
  var wantsGmv  = /销售|gmv|卖|营收|业绩|效果/i.test(s);
  var wantsMem  = /拉新|会员|新客/.test(s);
  var wantsOrd  = /订单|核销|笔数/.test(s);
  var wantsUser = /用户|可运营|能触达/.test(s);

  var parts = [];
  var askAll = !wantsFee && !wantsGmv && !wantsMem && !wantsOrd && !wantsUser;

  if(askAll || wantsFee){
    parts.push({ k:'已用费用', v:aiFmt(r.fee, 'fee'),
                 sub:'目标 ' + aiFmt(r.feeT, 'fee') + ' · <b>' + (r.feeP * 100).toFixed(0) + '%</b>' });
  }
  if(askAll || wantsGmv){
    parts.push({ k:'带动销售额', v:aiFmt(r.gmv, 'gmv'), sub:'' });
  }
  if(wantsMem){
    parts.push({ k:'会员拉新', v:aiFmt(r.newM, 'newM'), sub:'' });
  }
  if(wantsOrd){
    parts.push({ k:'核销订单', v:aiFmt(r.ord, 'ord'), sub:'' });
  }
  if(wantsUser){
    parts.push({ k:'可运营用户', v:aiFmt(r.user, 'ord'), sub:'' });
  }
  if(askAll || wantsGmv){
    parts.push({ k:'投放 ROI', v:(r.roi || 0).toFixed(1) + ' 倍', sub:'' });
  }

  return {
    html: '<div class="aia-t">' + pnEsc(who) + ' 的经营情况</div>'
      + '<div class="aia-kv">' + parts.map(function(p){
          return '<div class="aia-kv-i"><span class="k">' + p.k + '</span>'
            + '<span class="v">' + p.v + '</span>'
            + (p.sub ? '<span class="sb">' + p.sub + '</span>' : '') + '</div>';
        }).join('') + '</div>'
      + '<div class="aia-note">笔单价 <b>¥' + Math.round(r.aov || 0) + '</b> · 核销订单 <b>'
      + (r.ord || 0).toLocaleString('en-US') + '</b> 笔'
      + (hitAct ? '' : ' · 想看单档活动，直接说活动名') + '</div>'
  };
}

/** 数字格式化：大屏口径（万 / 亿） */
function aiFmt(v, kind){
  var n = Number(v) || 0;
  if(kind === 'fee' || kind === 'gmv'){
    if(n >= 100000000) return '¥' + (n / 100000000).toFixed(2) + ' 亿';
    if(n >= 10000)     return '¥' + (n / 10000).toFixed(1) + ' 万';
    return '¥' + n.toLocaleString('en-US');
  }
  if(n >= 10000) return (n / 10000).toFixed(1) + ' 万';
  return n.toLocaleString('en-US');
}
