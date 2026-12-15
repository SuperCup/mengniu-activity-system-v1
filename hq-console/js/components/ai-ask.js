/* =============================================================================
 * components/ai-ask.js — AI 问答（工作台 + 数据看板共用同一套组件与口径）
 *
 * 客户诉求（2026-12-11 面聊）：老板没时间翻报表，直接问「哪个项目销售怎么样」，
 * 系统识别项目后直接给数。本轮按 UI-01 复核补齐：
 *   ① 识别到的项目 / 组织 / 日期 = 可见的「范围标签」，不是隐含状态；
 *   ② 追问默认沿用上一轮已确认的范围，只有用户明确换范围才更新；
 *   ③ 未匹配到组织、或日期超出演示覆盖范围时先澄清，**禁止静默放大到全平台**；
 *   ④ 同一会话保留用户问题与历史回答，不覆盖上一条；
 *   ⑤ 回答结构 = 结论与关键数字 → 统计范围与数据来源 → 明细或继续追问；
 *   ⑥ 按宿主区分推荐问题。
 * ========================================================================== */

var AI_STATE = {};
// 完成素材只播一轮（1350ms），留一帧余量，再回待机。
const AI_MASCOT_DONE_MS = 1400;
function aiMascotSrc(state){
  return 'assets/niu-mengmeng-'+state+'_192.webp'+(state==='done'?'?v=once':'');
}
function aiMascotSuccess(st,key,hostId){
  const until=Date.now()+AI_MASCOT_DONE_MS;
  st.mascotDoneUntil=until;
  setTimeout(()=>{
    if(AI_STATE[key]!==st||st.pending||st.mascotDoneUntil!==until)return;
    st.mascotDoneUntil=0;
    const host=document.getElementById(hostId);
    const image=host?.dataset.aiKey===key?host.querySelector('.cow-chat'):null;
    if(image)image.src=aiMascotSrc('idle');
  },AI_MASCOT_DONE_MS);
}

/* 每个宿主最多 3 条真实业务示例 */
var AI_CHIPS = {
  home:  ['双节常温奶满减费用用了多少', '各项目GMV排名', '哪个大区拉新最好'],
  board: ['按系统看核销订单', '再按大区拆一下', '各项目GMV排名']
};

/* 演示数据覆盖的核销日期范围（与 data/org.js、看板口径一致） */
var AI_DATE_RANGE = { from:'2026-12-01', to:'2027-01-16', label:'2026-12-01 ~ 2027-01-16' };

/* 查询条件六元组：项目 / 组织（大区·系统）/ 日期 / 指标 / 拆分维度
 *   追问时只改「用户本轮明确提及」的项，其余沿用上一轮（项目与指标都继承）。 */
function aiNewScope(){
  return { act:'', rg:'', sy:'', date:'', metric:'', dim:'', dateGranularity:'' };
}

function aiStorageKey(key){
  const suffix=key==='board'?(mnView==='direct'?'_direct6_':'_')+JSON.stringify([DB_ORG,DB_DATE])+'_'+insightThread:'';
  return 'mn_qa_v2_'+(mnCurrentUser()?.id||'demo')+'_'+key+suffix;
}
function aiStore(key){return key==='board'?localStorage:sessionStorage}
function aiSaveHistory(key){
  const st=AI_STATE[key];
  if(!st||st.pending)return;
  // 只存纯文本和结构化报表，恢复时重新生成交互控件。
  try{
    const log=st.log.slice(-80).map(item=>{
      if(item.role==='user')return {role:'user',text:item.text};
      if(item.reportId!=null)return {role:'ai',report:AI_REPORTS[item.reportId]};
      const t=document.createElement('div');t.innerHTML=item.html;
      return {role:'ai',text:t.textContent};
    });
    aiStore(key).setItem(aiStorageKey(key),JSON.stringify({log,scope:st.scope,revision:st.revision}));
  }catch(e){/* 浏览器禁用存储时仍保留当前页面会话 */}
}
function aiState(key){
  if(!AI_STATE[key]){
    const st=AI_STATE[key]={q:'',scope:aiNewScope(),log:[],pending:false};
    try{
      const saved=JSON.parse(aiStore(key).getItem(aiStorageKey(key))||'null');
      if(saved){
        st.scope=saved.scope;st.revision=saved.revision;
        st.log=saved.log.map(item=>{
          if(item.role==='user')return {role:'user',text:item.text};
          if(!item.report)return {role:'ai',html:'<div class="aia-note">'+pnEsc(item.text)+'</div>'};
          const reportId=AI_REPORTS.push(item.report)-1;
          return {role:'ai',reportId,html:aiReportHtml(reportId,key)};
        });
      }
    }catch(e){st.scope=aiNewScope();st.log=[]}
  }
  return AI_STATE[key];
}

/* ---------------------------------------------------------------- 渲染 */
function aiAskRender(hostId, opts){
  var host = document.getElementById(hostId);
  if(!host) return;
  opts = opts || {};
  host.dataset.aiKey = opts.stateKey || hostId;
  host.dataset.aiChips = opts.chips || 'board';
  aiPaint(hostId);
}

function aiPaint(hostId){
  var host = document.getElementById(hostId);
  if(!host) return;
  var key = host.dataset.aiKey || hostId;
  var st = aiState(key);
  var chips = insightChips(key,st);
  var boardPrompts = key==='board';
  var secondPrompt = chips.find(c=>c.includes('两次派样活动的对比报表')) || chips[1];
  var promptCount = Math.min(2,chips.length);
  var scopeChips = aiScopeChips(aiEffective(st.scope,key));

  var h = '<div class="aia">'
    + '<div class="aia-hd">'
    + '<div class="aia-t"><img class="cow-chat" src="'+aiMascotSrc(st.pending?'working':st.mascotDoneUntil>Date.now()?'done':'idle')+'" alt="">'+(key==='board'?'AI报表助手':'AI数据参谋')+'</div>'
    + '</div>'
    + (scopeChips
        ? '<div class="aia-scope"><span class="aia-lb">当前范围</span>' + scopeChips
          + '<a class="aia-clear" onclick="aiAskClearScope(\'' + key + '\',\'' + hostId + '\')">清除范围</a></div>'
        : '')
    + `<div class="aia-inp"><textarea class="inp" rows="2" id="${hostId}_q" placeholder="输入项目名称、指标或继续追问…" onkeydown="if(!event.isComposing&&!event.shiftKey&&event.key==='Enter'){event.preventDefault();aiAsk('${key}','${hostId}')}"></textarea>
       <div><span>Enter 发送　Shift + Enter 换行</span>
       <button class="btn btn-p" onclick="${st.pending?'aiCancel':'aiAsk'}('${key}','${hostId}')">${st.pending?'■ 停止':'发送 ↑'}</button></div></div>`
    + '<div class="aia-chips'+(boardPrompts?' aia-board-prompts':'')+'"><span class="aia-lb">试试</span>'
    + (boardPrompts?`<div class="aia-prompt-head">
        <button type="button" class="aia-prompt-toggle" aria-expanded="${!st.log.length&&!st.pending}" aria-controls="${hostId}_prompts" onclick="aiTogglePrompts(this)">引导问题</button>
        ${chips.length>promptCount?`<button type="button" class="aia-prompt-more" aria-expanded="false" aria-controls="${hostId}_prompts" onclick="aiTogglePrompts(this)">更多问题</button>`:''}</div>`:'')
    + (boardPrompts?'<div class="aia-prompt-list" id="'+hostId+'_prompts">':'')
    +   chips.map(function(c,i){
          const position=boardPrompts&&(i===0?'first':c===secondPrompt?'second':'');
          return `<button type="button" class="aia-chip${position?' aia-prompt-'+position:''}" ${st.pending?'disabled':''} onclick="aiAskPick(this,'${key}','${hostId}')">${pnEsc(c)}</button>`;
        }).join('')
    + (boardPrompts?'</div>':'')
    + '</div>'
    + '<div class="aia-log" id="' + hostId + '_log">'
    +   st.log.map(function(item){
          return item.role === 'user'
            ? '<div class="aia-u"><span>' + pnEsc(item.text) + '</span></div>'
            : '<div class="aia-a">' + item.html + '</div>';
        }).join('')
    + '</div>'
    + '</div>';

  host.innerHTML = h;
  if(!st.log.length)host.querySelector('.aia-log').innerHTML=insightWelcome(key)+(key==='home'?homeQuestions():'');
  if(st.log.length&&key==='home')host.querySelector('.aia-hd').insertAdjacentHTML('beforeend',`<button class="btn btn-g btn-xs" onclick="aiExamples()">常用问题</button>`);
  host.querySelectorAll('.aia-a').forEach((node,i)=>{
    const item=st.log.filter(x=>x.role==='ai')[i];
    if(item.reportId==null)return;
    node.insertAdjacentHTML('afterbegin',`<div class="ai-result-head">✓ 分析完成 <button onclick="aiCopy(this)">复制结果</button><button onclick="aiRetryQuestion('${key}','${hostId}',${st.log.indexOf(item)})">重新生成</button></div>`);
  });

  var inp = document.getElementById(hostId + '_q');
  if(inp){inp.value = st.pending?'':st.q || '';inp.disabled=st.pending;}
  var log = document.getElementById(hostId + '_log');
  if(log&&st.log.length)log.scrollTop=log.lastElementChild.offsetTop-8;
  aiSaveHistory(key);
  if(key==='board')insightHistory();
}

/* Narrow-screen quick starts sit outside the scrolling conversation. */
function aiTogglePrompts(button){
  const expanded=button.getAttribute('aria-expanded')==='true';
  button.setAttribute('aria-expanded',String(!expanded));
  if(button.classList.contains('aia-prompt-more'))button.textContent=expanded?'更多问题':'收起更多';
}

function aiScopeChips(scope){
  var out = [];
  if(scope.act) out.push('<span class="aia-sc">项目：' + pnEsc(scope.act) + '</span>');
  if(scope.rg)  out.push('<span class="aia-sc">大区：' + pnEsc(scope.rg) + '</span>');
  if(scope.sy)  out.push('<span class="aia-sc">系统：' + pnEsc(scope.sy) + '</span>');
  if(scope.date) out.push('<span class="aia-sc">日期：' + pnEsc(scope.date) + '</span>');
  if(scope.metric) out.push('<span class="aia-sc">指标：' + pnEsc(aiMetricName(scope.metric)) + '</span>');
  if(scope.dim) out.push('<span class="aia-sc">拆分：按' + pnEsc(aiDimName(scope.dim)) + '</span>');
  return out.join('');
}

function aiAskClearScope(key, hostId){
  var st = aiState(key);
  if(st.pending)return;
  st.scope = aiNewScope();
  st.log.push({ role:'ai', html:'<div class="aia-t">已清除范围</div><div class="aia-note">已恢复页面当前筛选范围。</div>' });
  aiPaint(hostId);
}

function aiAskPick(el, key, hostId){
  if(aiState(key).pending)return;
  document.getElementById(hostId+'_q').value=el.textContent.trim();
  aiAsk(key, hostId);
}

function aiAskRetry(key, hostId){ aiAsk(key, hostId); }

/* 快捷追问：沿用当前范围，不重新解析项目名 */
function aiAskFollow(key, hostId, text){
  document.getElementById(hostId+'_q').value=text;
  aiAsk(key, hostId);
}

/* ---------------------------------------------------------------- 提问主流程 */
function aiAsk(key, hostId){
  var st = aiState(key);
  var inp = document.getElementById(hostId + '_q');
  var q = String((inp ? inp.value : st.q) || '').trim();
  if(!q){ MT.toast('先输入一个问题', 'err'); return; }
  if(st.pending) return;

  const revision=st.revision;
  st.q = q;
  st.pending = true;
  st.mascotDoneUntil = 0;
  st.log.push({ role:'user', text:q });
  const turn=Symbol();st.turn=turn;
  const steps=['识别项目与时间范围','汇总指标与明细','生成图表与分析报告'];
  const block={role:'ai',html:''};
  st.log.push(block);
  const active=()=>AI_STATE[key]===st&&st.turn===turn&&revision===st.revision;
  function stage(i){
    if(!active())return;
    block.html=`<div class="ai-process" role="status"><b>正在分析</b>${steps.map((v,j)=>`<div class="${j===i?'working':j<i?'done':''}"><i>${j<i?'✓':j+1}</i>${v}</div>`).join('')}<progress max="3" value="${i+1}"></progress></div>`;
    if(i===0)aiPaint(hostId);
    else document.getElementById(hostId+'_log').lastElementChild.innerHTML=block.html;
  }
  stage(0);
  let res;
  setTimeout(()=>{
    if(!active())return;
    try{res=aiAskAnswer(q,st,key,hostId)}
    catch{res={html:'<div class="aia-note">暂时无法生成结果，请调整查询条件后重试。</div>'}}
    if(!res.scope)return finish();
    stage(1);
    setTimeout(()=>stage(2),580);setTimeout(finish,1220);
  },540);
  function finish(){
    if(!active())return;
    Object.assign(block,{html:res.html,reportId:res.id});
    if(res.scope){st.scope=res.scope;st.q=''}
    st.pending=false;st.turn=null;
    if(res.id!=null)aiMascotSuccess(st,key,hostId);
    aiPaint(hostId);
  }
}
function aiCancel(key,hostId){
  const st=aiState(key);
  if(!st.pending)return;
  st.turn=null;st.pending=false;st.log.pop();
  st.log.push({role:'ai',html:'已停止分析，可修改问题后重新发送。'});aiPaint(hostId);
}
function aiRetryQuestion(key,id,index){
  const st=aiState(key),item=st.log[index-1];
  if(item?.role==='user'&&!st.pending)aiAskFollow(key,id,item.text);
}
async function aiCopy(btn){
  const copy=btn.closest('.aia-a').cloneNode(true);
  copy.querySelectorAll('button,.ai-result-head,details').forEach(n=>n.remove());
  try{await navigator.clipboard.writeText(copy.textContent.trim());btn.textContent='已复制'}
  catch{MT.toast('请选中结果后复制')}
}
function aiExamples(){
  const log=document.getElementById('homeAi_log'),examples=log.querySelector('.home-queries');
  if(examples)return examples.remove();
  log.insertAdjacentHTML('beforeend',homeQuestions());log.scrollTop=log.scrollHeight;
}
/* ---------------------------------------------------------------- 范围识别 */
/* 指标识别：流量(PV/UV)、销量(GMV)、费用(已用费用) 三类，一一映射到可解释指标 */
var AI_METRIC_WORDS = {
  roi:{re:/roi|投入产出/i,name:'ROI'}, aov:{re:/笔单价|客单价/,name:'客单价'},
  fee:  { re: /费用|花了|预算|用掉|花掉|优惠|券成本/, name:'费用花费' },
  gmv:  { re: /销售|gmv|卖|营收|业绩|效果|销量|流水|成交/i, name:'GMV' },
  ord:  { re: /订单|核销|笔数|成交笔/, name:'核销订单' },
  newM: { re: /拉新|新客|会员新增/, name:'会员拉新' },
  user: { re: /可运营|能触达|用户规模|运营用户/, name:'可运营用户' },
  uv:   { re: /uv|访客|独立访客/, name:'UV' },
  pv:   { re: /pv|浏览量|曝光/, name:'PV' },
  flow: { re: /流量/, name:'流量' }
};

/** 从问题文本识别指标；返回 metric key，'flow' 表示需要 PV/UV 双口径 */
function aiDetectMetric(s){
  s = String(s || '');
  if(/流量/.test(s)) return 'flow';
  /* 显式 PV/UV 优先于泛流量 */
  if(/uv|独立访客|访客/.test(s)) return 'uv';
  if(/pv|浏览量|曝光/.test(s)) return 'pv';
  var keys = ['roi','aov','fee','gmv','ord','newM','user'];
  for(var i = 0; i < keys.length; i++){
    if(AI_METRIC_WORDS[keys[i]].re.test(s)) return keys[i];
  }
  return '';
}

function aiDetectDim(s){
  s = String(s || '');
  if(/大区/.test(s)) return 'rg';
  if(/系统/.test(s)) return 'sy';
  if(/门店/.test(s)) return 'store';
  if(/导购/.test(s)) return 'guide';
  if(/城市|市/.test(s)) return 'city';
  if(/项目/.test(s)) return 'act';
  return '';
}

/** 识别问题里的日期：返回 { date:'2026-12'|'2027-01'|'2026年'|..., granularity:'month'|'day', problem:'' } */
function aiDetectDate(s){
  s = String(s || '');
  var out = { date:'', granularity:'', problem:'' };

  /* 具体到某月的范围：2026年12月 / 12月 / 2026-12 */
  var ym = s.match(/(20\d{2})\s*年\s*(\d{1,2})\s*月/);
  var mOnly = !ym ? s.match(/(\d{1,2})\s*月/) : null;
  var yOnly = !ym && !mOnly ? s.match(/(20\d{2})\s*年/) : null;

  if(ym){
    var y = ym[1], mo = parseInt(ym[2], 10);
    if(y === '2026' && mo === 12) out.date = '2026 年 12 月';
    else if(y === '2027' && mo === 1) out.date = '2027 年 1 月';
    else out.problem = '数据只覆盖 ' + AI_DATE_RANGE.label + '，没有 ' + y + ' 年 ' + mo + ' 月的明细';
    out.granularity = 'month';
  } else if(mOnly){
    var mo2 = parseInt(mOnly[1], 10);
    if(mo2 === 12) out.date = '2026 年 12 月';
    else if(mo2 === 1) out.date = '2027 年 1 月';
    else out.problem = '数据只覆盖 ' + AI_DATE_RANGE.label + '，没有 ' + mo2 + ' 月的明细';
    out.granularity = 'month';
  } else if(yOnly){
    var y2 = yOnly[1];
    if(y2 === '2026' || y2 === '2027') out.date = y2 + ' 年';
    else out.problem = '数据只覆盖 ' + AI_DATE_RANGE.label + '，没有 ' + y2 + ' 年的数据';
    out.granularity = 'year';
  }

  const day=s.match(/(20\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})日?/);
  if(day){
    out.date=[day[1],day[2].padStart(2,'0'),day[3].padStart(2,'0')].join('-');
    out.problem=ORG_DAYS.includes(out.date)?'':'该日期超出可查询范围';
    out.granularity='day';
  }
  return out;
}

function aiFmt(v, kind){
  var n = Number(v) || 0;
  if(kind === 'fee' || kind === 'gmv'){
    if(n >= 100000000) return mnDecimal(n / 100000000) + ' 亿元';
    if(n >= 10000)     return mnAmountShort(n);
    return mnAmount(n);
  }
  if(n >= 10000) return (n / 10000).toFixed(1) + ' 万';
  return n.toLocaleString('en-US');
}

var AI_REPORTS=[];
function aiMetricName(k){return dbRptMetricName(k)}
function aiDimName(k){return {act:'项目',rg:'大区',sy:'系统'}[k]}
function aiEffective(s,key){
  const b=key==='board'?DB_ORG:{},range=key==='board'?DB_DATE:AI_DATE_RANGE;
  return {...s,bu:s.bu||orgBu(b.bu)?.name,un:s.un||orgUnit(b.un)?.name,act:s.act||b.act||'全部',
    sy:s.sy||mnSys(b.sy)?.name||'全部',rg:s.rg||orgRegion(b.rg)?.name||'全部',
    date:s.date||range.from+' ~ '+range.to};
}
function aiScopeText(s){
  return [s.bu,s.un,'项目 '+s.act,'大区 '+s.rg,'系统 '+s.sy,s.date].filter(Boolean).join(' · ');
}
function aiAskAnswer(q,st,key,hostId){
  q=q.replace(/带动销售额|销售额|gmv/gi,'GMV').replace(/活动/g,'项目').replace(/零售商/g,'系统');
  const direct=key==='board'&&mnView==='direct';
  q=q.replace(/大张实业/g,'大张').replace(/\b7-?11\b/g,direct?'711':'7-11');
  const special=insightAnswer(q,st,key);
  if(special)return special;
  const fail=msg=>({html:'<div class="aia-t">'+pnEsc(msg)+'</div><div class="aia-note">请确认项目、大区、零售商或日期，再试一次。可查询 '+AI_DATE_RANGE.label+'。</div>'});
  const b=key==='board'?DB_ORG:{},range=key==='board'?DB_DATE:AI_DATE_RANGE;
  const s=/全平台/.test(q)?aiNewScope():{...st.scope},filter={...b};
  if(/全平台/.test(q)&&Object.values(b).some(Boolean))return fail("请先重置看板筛选，再查询全平台。");
  if(/各项目|全部项目/.test(q))s.act='';
  if(/各大区|全部大区/.test(q))s.rg='';
  if(/各系统|全部系统/.test(q))s.sy='';
  let rest=q;
  const board=key==='board';
  const retailers=board?mnRetailPriority(Object.keys(direct?MN_DIRECT_RETAILERS:MN_RETAILERS)).map(mnSys):ORG_SYS;
  const acts=board?[...new Set(mnRows({}).map(r=>r.act))]:orgActs();
  for(const [k,list] of [['act',acts.map(name=>({name}))],['rg',ORG_REGION],['sy',retailers],['bu',ORG_BU],['un',ORG_UNIT]]){
    const hits=list.filter(x=>rest.includes(x.name));
    if(hits.length>1)return fail('请一次选择一个范围，或按维度查看排名。');
    const hit=hits[0];
    if(hit){
      rest=rest.replace(hit.name,'');
      if(b[k]&&b[k]!==(hit.id||hit.name))return fail('该条件超出看板筛选范围，请先调整筛选。');
      s[k]=hit.name;
    }
    if(s[k])filter[k]=list.find(x=>x.name===s[k])?.id||s[k];
  }
  const metric=aiDetectMetric(rest.toLowerCase());
  if(/这些|该项目|这个项目|这个系统|该系统/.test(rest)&&!s.act&&!b.act&&!s.sy&&!b.sy)return fail('请先说明具体项目或零售商。');
  const dim=aiDetectDim(rest);
  if(dim&&!['act','rg','sy'].includes(dim))return fail('当前支持按项目、大区和系统拆分。');
  if((rest.match(/\d+月/g)||[]).length>1)return fail('请一次选择一个月份。');
  if(!metric&&!dim&&!/饼图|饼状图|柱状图|柱形图|概览|情况|怎么样|多少|排名/.test(rest)&&rest===q)return fail('还没有识别出要查询的指标。');
  const date=aiDetectDate(rest);
  if(date.granularity==="day")rest=rest.replace(/20\d{2}[-/.年]\d{1,2}[-/.月]\d{1,2}日?/,"");
  if(date.problem||/昨天|今天|上周|本周|去年|今年|上月|本月|季度|近\d+|\d+日|\d+号|\d+[-/.]\d+/.test(rest))return fail(date.problem||'请使用覆盖期内的年份或月份。');
  const unknown=rest.replace(/20\d\d年|\d+月|[\s，。？?、！:：]/g,'').replace(/当前范围|给我一个|帮我把|按各个|滚动|该项目|该系统|这个系统|换个|换为|换成|拆开|请问|请帮我|具体|总计|共计|总共|一共|目前|现在|表现|最高|明细|查询一下|拆一下|再给我|请|总|还|比重|占多少|做一个|用掉|展示一下|拆成|各自|分别|帮我|我想|查询|查看|分析|统计|展示|生成|给我|一下|再|改看|换成|看看|看|这个|当前|全部|所有|全平台|整体|零售商|项目|大区|系统|各|按|分布|GMV|销售|业绩|销量|效果|成交|费用花费|费用|已用|优惠金额|花了|用了|用掉|核销订单数?|订单数?|核销|会员拉新|拉新|新客|可运营用户|笔单价|客单价|流量|访客|浏览量|roi|gmv|pv|uv|排名|排行|最好|哪个|哪家|多少|如何|怎么样|情况|概览|占比|饼状图|饼图|柱状图|柱形图|拆解|拆分|拆|细分|对比|的|呢|是|有|了|用|和|为|吗|吧|那|金额|数据|根据|显示|元|笔|几|人|次|量|图表|报表|中|在|把|了/gi,'');
  if(unknown)return fail('未识别「'+unknown+'」，请使用完整名称或更换问法。');
  if(date.date)s.date=date.date;
  const days=ORG_DAYS.filter(d=>d>=range.from&&d<=range.to&&(!s.date||d.startsWith(s.date.replace(/\s/g,'').replace(/年(\d+)月/,(_,m)=>'-'+m.padStart(2,'0')).replace('年',''))));
  if(!days.length)return fail('该日期超出当前范围。');
  const rows=orgPeriod(board?mnRows(filter):orgRowsOf(filter),{from:days[0],to:days.at(-1)});
  if(!rows.length)return fail('当前条件没有匹配的核销数据。');
  s.metric=metric||s.metric||'gmv';s.dim=dim||s.dim||(s.act||b.act?'sy':'act');
  const m=s.metric==='flow'?'pv':s.metric,summary=orgRoll(rows);
  const effective=aiEffective(s,key);
  effective.bu=s.bu||effective.bu;effective.un=s.un||effective.un;
  effective.date=days[0]+' ~ '+days.at(-1);
  const chart=/饼|占比/.test(q)&&!['roi','aov'].includes(m)?'pie':'bar';
  const report={board,effective,filter,metric:m,dim:s.dim,rows:board?mnGroupRows(rows,s.dim,m):orgGroups(rows,s.dim,m),chart,scope:aiScopeText(effective),date:effective.date,summary};
  const id=AI_REPORTS.push(report)-1;
  return {scope:s,html:aiReportHtml(id,key),id};
}
function aiBoardNotes(report){
  const rows=report.rows,first=rows[0],last=rows.at(-1);
  if(rows.length<2||!['ord','gmv','pv'].includes(report.metric))return '';
  const describe=r=>report.metric==='pv'
    ?'人均浏览 '+(r.uv?(r.pv/r.uv).toFixed(2)+' 次':'暂无')
    :'客单价 '+(r.ord?mnAmount(r.gmv/r.ord):'暂无')+'，每笔费用 '+(r.ord?mnAmount(r.fee/r.ord):'暂无');
  const tip=report.metric==='pv'?'优先检查高浏览、低访客的项目，按首次访问和重复访问拆分领券率，再决定是否追加引流。':'建议按营业门店数和投放天数折算日均单店订单，再对比费用效率，避免把覆盖规模误当成转化优势。';
  return `<p><b>首尾差距</b>　相差 ${report.metric==='gmv'?mnDecimal(first.v-last.v):dbFmt(first.v-last.v)} ${dbRptMetricUnit(report.metric)}。${pnEsc(first.name)}${describe(first)}。${pnEsc(last.name)}${describe(last)}。</p><p>${tip}</p>`;
}
function aiReportHtml(id,key){
  const report=AI_REPORTS[id],{effective,metric:m,summary}=report;
  if(report.kind)return insightCard(id);
  const leader=report.rows[0];
  const insight=report.rows.length>1?'<div class="aia-note">'+pnEsc(leader.name)+'的'+aiMetricName(m)+'最高，为 '+Number(leader.v).toLocaleString('zh-CN',{maximumFractionDigits:2})+dbRptMetricUnit(m)+(!['roi','aov'].includes(m)&&summary[m]?'，占 '+(100*leader.v/summary[m]).toFixed(1)+'%':'')+'。</div>':'';
  const html='<div class="aia-t">'+aiMetricName(m)+'　'+Number(summary[m]).toLocaleString('zh-CN',{maximumFractionDigits:2})+' '+dbRptMetricUnit(m)+(effective.metric==='flow'?' · UV '+Number(summary.uv):'')+'</div>'+
    insight+(key==='board'?aiBoardNotes(report):'')+'<div class="aia-scope">'+aiScopeChips(effective)+'</div><div id="analysis'+id+'">'+aiChart(id)+'</div>'+
    '<div class="aia-acts">'+(key==='home'?'<button class="btn btn-o btn-xs" onclick="dbOpenReport('+id+')">数据看板</button>':'')+'<button class="btn btn-p btn-xs" onclick="rptExportXls(AI_REPORTS['+id+'])">导出分析报告</button><button class="btn btn-o btn-xs" onclick="reportDing(AI_REPORTS['+id+'])">推送钉钉</button></div>';
  return html;
}
function aiChart(id){
  const d=AI_REPORTS[id],ratio=['roi','aov'].includes(d.metric);
  if(d.board&&d.rows.length>1&&d.rows[0].v>2*d.rows.at(-1).v){
    return '<div class="tw"><table class="bt"><thead><tr><th>'+aiDimName(d.dim)+'</th><th class="mnNumeric">'+aiMetricName(d.metric)+'（'+dbRptMetricUnit(d.metric)+'）</th></tr></thead><tbody>'+d.rows.map(r=>'<tr><td>'+pnEsc(r.name)+'</td><td class="mnNumeric">'+(['gmv','aov','fee','roi'].includes(d.metric)?mnDecimal(r.v):dbFmt(r.v))+'</td></tr>').join('')+'</tbody></table></div>';
  }
  return '<div class="ai-switch">按'+aiDimName(d.dim)+' · '+(d.chart==='bar'?'柱状图':'饼状图')+(ratio?'':' <button class="btn btn-g btn-xs" onclick="aiToggle('+id+')">切换为'+(d.chart==='bar'?'饼状图':'柱状图')+'</button>')+'</div>'+reportGraphic(d.rows,d.chart);
}
function aiToggle(id){
  const d=AI_REPORTS[id];d.chart=d.chart==='bar'?'pie':'bar';
  const el=document.getElementById('analysis'+id);
  el.innerHTML=aiChart(id);
  for(const [key,st] of Object.entries(AI_STATE)){
    const item=st.log.find(x=>x.reportId===id);
    if(item){item.html=aiReportHtml(id,key);aiSaveHistory(key)}
  }
}
function reportDing(d){
  if(!d?.rows.length)return MT.toast('请先生成报表');
  const title=d.title||dbRptMetricName(d.metric)+' · 按'+(aiDimName(d.dim)||d.dim);
  if(!confirm('确认推送至钉钉？\n'+title+'\n'+d.scope))return MT.toast('已取消推送');
  sysLog('数据看板','推送钉钉',title,'',d.scope+'');
  MT.toast('已保存推送记录','可在操作日志中查看');
}
