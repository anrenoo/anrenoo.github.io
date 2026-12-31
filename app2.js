/* EHD 猫红店铺经营分析 · 直接读取真实数据 */
'use strict';
const D = window.__EHD_DATA__ || {shop:{},prod_daily:{},period_data:{},ch_daily:{},targets:{months:{}},realtime:{shop:{fields:[],dates:{},today:{}},products:{},meta:{dateRange:[],records:0,sections:0}}};

/* 首屏性能优化：data-core.js 只带最近7天商品明细与31天单品日报；完整历史按需异步加载 */
let fullDataPromise=null;
const SCRIPT_VERSION=(function(){
  try{
    const s=document.querySelector('script[src*="app2-"]');
    const m=s&&String(s.src||'').match(/[?&]v=([^&]+)/);
    return m?m[1]:'';
  }catch(e){ return ''; }
})();
function fullDataUrl(){ return 'data-full.js'+(SCRIPT_VERSION?'?v='+SCRIPT_VERSION:''); }
function mergePromoDims(src){
  if(!src||!D.promo||!D.promo.dims) return false;
  Object.keys(src).forEach(k=>{
    if(D.promo.dims[k]) D.promo.dims[k].byDate=src[k];
  });
  return true;
}
mergePromoDims(window.__EHD_PROMO_DIMS__);
function mergeFullData(){
  const f=window.__EHD_FULL_DATA__;
  if(!f) return false;
  if(f.products) D.products=f.products;
  if(f.targets) D.targets=f.targets;
  if(f.prod_report) D.prod_report=f.prod_report;
  if(f.prod_daily) D.prod_daily=f.prod_daily;
  mergePromoDims(f.promo_dims_bydate);
  return true;
}
function loadFullData(){
  if(window.__EHD_FULL_DATA__&&mergeFullData()) return Promise.resolve(true);
  if(fullDataPromise) return fullDataPromise;
  // DOM stub / 非浏览器环境不加载外部脚本，保持测试数据完整
  if(!document.createElement||!document.head||!document.head.appendChild) return Promise.resolve(false);
  fullDataPromise=new Promise(resolve=>{
    const s=document.createElement('script');
    s.src=fullDataUrl();
    s.onload=()=>resolve(mergeFullData());
    s.onerror=()=>resolve(false);
    document.head.appendChild(s);
  });
  return fullDataPromise;
}
function renderAllKeepFocus(){
  const ae=document.activeElement, id=ae&&ae.id;
  const pos=(ae&&ae.selectionStart!=null)?[ae.selectionStart,ae.selectionEnd]:null;
  const val=(id&&ae.value!=null)?ae.value:null;
  renderAll();
  if(id){
    const el=$( '#'+id );
    if(el){
      if(val!=null&&el.value!==val) el.value=val;
      try{ if(pos&&el.focus){el.focus();el.setSelectionRange(pos[0],pos[1]);} else if(el.focus) el.focus(); }catch(err){}
    }
  }
}
function maybeLoadFullData(){
  if(window.__EHD_FULL_DATA__||fullDataPromise) return;
  loadFullData().then(ok=>{ if(ok) renderAllKeepFocus(); });
}
/* 首屏渲染完成后空闲预加载完整历史，避免切换板块或查看历史日期时等待 */
function scheduleIdleFullData(){
  if(typeof window==='undefined'||!window.addEventListener) return;
  window.addEventListener('load',()=>setTimeout(()=>maybeLoadFullData(),4000));
}

/* ===== 访问密码：前端简单保护，仅防普通访问；改密码只改这一行 ===== */
const SITE_PASSWORD='ehd888';
function initLock(){
  const screen=$('#lockScreen'); if(!screen) return;
  const pwd=$('#lockPwd'), btn=$('#lockBtn'), err=$('#lockErr');
  let unlocked=false;
  try{ unlocked=!!(window.sessionStorage&&window.sessionStorage.getItem('ehd_unlock')==='1'); }catch(e){}
  if(unlocked){ screen.style.display='none'; if(document.body)document.body.classList.remove('locked'); return; }
  if(document.body)document.body.classList.add('locked');
  const unlock=()=>{
    if(pwd&&pwd.value===SITE_PASSWORD){
      try{ if(window.sessionStorage)window.sessionStorage.setItem('ehd_unlock','1'); }catch(e){}
      screen.style.display='none';
      if(document.body)document.body.classList.remove('locked');
      if(err)err.textContent='';
    }else{
      if(err)err.textContent='密码不正确，请重试';
      if(pwd){ pwd.value=''; if(pwd.focus)pwd.focus(); }
    }
  };
  if(btn)btn.addEventListener('click',unlock);
  if(pwd)pwd.addEventListener('keydown',e=>{if(e.key==='Enter')unlock();});
}
const $ = s=>document.querySelector(s);
const $$ = s=>Array.from(document.querySelectorAll(s));
const num = v=>{const n=parseFloat(String(v??'').replace(/[,¥%\s]/g,''));return isFinite(n)?n:0;};
const r2 = n=>Math.round(num(n)*100)/100;
const fmt0 = n=>Math.round(num(n)).toLocaleString('zh-CN');
const fmtW = n=>{const v=num(n);return Math.abs(v)>=10000?(v/10000).toFixed(1)+'万':fmt0(v);};
const pct = v=>isFinite(v)?(num(v)*100).toFixed(1)+'%':'—';
const esc = s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sortedDates = obj=>Object.keys(obj||{}).sort();
let curPage='overview', curReport='daily', collabKind='weekly', collabText='', curProduct='', productSearch='', prodDaySel='', prodDaySearch='', prodDayDate='', prodDayText='', reportText='', aiText='', keywordText='', keywordDate='', keywordSearch='', keywordLayer='', keywordStatus='', udText='', udSearch='', promoText='', promoScene='', promoDimTab='plans', promoDimSearch='', focusAlertId='', sopSelDate='';
let alertIndex={};
const DEFAULT_ALERT_RULES={stationWatch:2.2,stationUrgent:1.9,outWatch:1.9,outUrgent:1.6,salesWatch:10,salesUrgent:15,prodSlideDays:2};
function loadAlertRules(){
  const out={...DEFAULT_ALERT_RULES};
  try{
    const raw=window.localStorage&&window.localStorage.getItem('ehd_alert_rules');
    if(raw){const obj=JSON.parse(raw);Object.keys(out).forEach(k=>{if(obj[k]!=null&&isFinite(+obj[k])) out[k]=+obj[k];});}
  }catch(err){}
  return out;
}
let alertRules=loadAlertRules();
function saveAlertRules(){
  try{if(window.localStorage) window.localStorage.setItem('ehd_alert_rules',JSON.stringify(alertRules));}catch(err){}
}
let curGran='day';              // realtime | day | week | month
let curAnchor='';               // 锚点日期 YYYY-MM-DD
let rangeStart='', rangeEnd=''; // 当前范围
let rangeDates=[];              // 当前范围内的有数据日期

/* 三个分析板块各自独立的时间范围状态 */
const BOARDS=['overview','products','ads'];
const GRAN_NAME={realtime:'实时累计',day:'日',week:'周',month:'月'};
const R={};
BOARDS.forEach(b=>R[b]={gran:'day',anchor:'',start:'',end:'',dates:[],custom:false,popOpen:false});
let dpYear=0, dpMonth=0, dpDay=0, dpStart='', dpEnd='', dpPicking=false, dpRangeMode=false, dpTrigger=null, dpGran='day';
function latestDate(){const a=allDates();return a.length?a[a.length-1]:'';}

/* 可选日期 = 四份表里所有出现过业务的日期（店铺日报/单品监控/站外渠道） */
function allDates(){
  const s=new Set();
  Object.keys(D.shop||{}).forEach(d=>s.add(d));
  Object.keys(D.ch_daily||{}).forEach(d=>s.add(d));
  Object.values(D.prod_daily||{}).forEach(o=>Object.keys(o||{}).forEach(d=>s.add(d)));
  return [...s].sort();
}
/* 当前范围内：店铺日级有数据的日期 / 单品监控有数据的日期 */
function shopDates(dates){ return (dates||[]).filter(d=>D.shop&&D.shop[d]); }
function prodDates(dates){ return (dates||[]).filter(d=>productNames().some(p=>D.prod_daily[p][d])); }
function months(){
  const s=new Set();
  Object.keys(D.shop||{}).forEach(d=>s.add(d.slice(0,7)));
  Object.keys(D.period_data||{}).forEach(m=>s.add(m));
  return [...s].sort();
}
function fmtDate(dt){ return dt.getFullYear()+'-'+pad2(dt.getMonth()+1)+'-'+pad2(dt.getDate()); }
function pad2(n){ return String(n).padStart(2,'0'); }
function todayStr(){ return fmtDate(new Date()); }   // 当天日期：日期选择器以此为上界，未来日期不可选
/* 实时累计：金山「每日数据（实时）」源表 -> D.realtime，日期键统一 YYYY-MM-DD */
function realtimeData(){ return D.realtime||{shop:{fields:[],dates:{},today:{}},products:{},meta:{dateRange:[],records:0}}; }
function realtimeSections(){
  const rt=realtimeData();
  return [rt.shop].concat(Object.values(rt.products||{})).filter(Boolean);
}
function realtimeDates(){
  const s=new Set();
  realtimeSections().forEach(sec=>Object.keys(sec.dates||{}).forEach(d=>s.add(d)));
  return [...s].sort();
}
function latestRealtimeDate(){ const a=realtimeDates(); return a.length?a[a.length-1]:latestDate(); }
function rtIsRate(field){ return /率|占比|客单价|时长|ROI/i.test(String(field||'')); }
function rtVal(v,field){
  if(v===undefined||v===null||v==='') return '—';
  if(typeof v==='string') return v;
  if(/率|占比/.test(String(field||''))) return num(v).toFixed(2)+'%';
  if(/ROI/i.test(String(field||''))) return num(v).toFixed(2);
  return fmt0(v);
}
function rtAgg(sec,dates,field){
  if(!sec||!(sec.dates)) return undefined;
  const vals=(dates||[]).map(d=>sec.dates[d]&&sec.dates[d][field]).filter(v=>v!==undefined&&v!==null&&v!=='');
  if(!vals.length) return undefined;
  if(rtIsRate(field)) return vals[vals.length-1];
  return vals.reduce((a,v)=>a+num(v),0);
}
function addDays(ds,n){ const d=new Date(ds+'T00:00:00'); d.setDate(d.getDate()+n); return fmtDate(d); }
function weekStart(ds){ const d=new Date(ds+'T00:00:00'); const w=(d.getDay()+6)%7; return addDays(ds,-w); }
/* 周报专用：周六~周五为一周（模板周报 26年11.28-12.4 = 周六~周五） */
function satWeekStart(ds){ const d=new Date(ds+'T00:00:00'); const off=(d.getDay()+1)%7; return addDays(ds,-off); }
function satWeekEnd(ds){ return addDays(satWeekStart(ds),6); }
function clampDate(ds){
  const all=allDates(); if(!all.length) return ds;
  return ds<all[0]?all[0]:(ds>all[all.length-1]?all[all.length-1]:ds);
}
/* 根据粒度/锚点或自定义起止日计算某个板块的范围 */
function calcRangeFor(st){
  if(!st) return;
  if(st.gran==='realtime'){
    st.anchor=st.anchor||latestRealtimeDate();
    if(st.custom&&st.start&&st.end){
      const s=st.start<=st.end?st.start:st.end;
      const e=st.start<=st.end?st.end:st.start;
      st.start=s; st.end=e; st.anchor=e;
    }else{
      if(!st.anchor){ st.dates=[]; st.start=st.end=''; return; }
      st.start=st.anchor.slice(0,7)+'-01'; st.end=st.anchor;
    }
    st.dates=realtimeDates().filter(d=>d>=st.start&&d<=st.end);
    return;
  }
  const all=allDates();
  if(!all.length){ st.dates=[]; st.start=st.end=''; return; }
  if(st.custom && st.start && st.end){
    const s=st.start<=st.end?st.start:st.end;
    const e=st.start<=st.end?st.end:st.start;
    st.start=s; st.end=e; st.anchor=e;
  }else{
    st.anchor=st.anchor||latestDate();
    if(st.gran==='day'){
      st.start=st.end=st.anchor;
    }else if(st.gran==='week'){
      st.start=weekStart(st.anchor); st.end=addDays(st.start,6);
    }else{
      st.start=st.anchor.slice(0,7)+'-01';
      const y=+st.anchor.slice(0,4), m=+st.anchor.slice(5,7);
      st.end=fmtDate(new Date(y,m,0));
    }
  }
  st.dates=all.filter(d=>d>=st.start&&d<=st.end);
}
function syncGlobalFrom(st){
  if(!st) return;
  curGran=st.gran; curAnchor=st.anchor||st.end||'';
  rangeStart=st.start; rangeEnd=st.end; rangeDates=st.dates;
}
function calcRange(){ calcRangeFor(R.overview); syncGlobalFrom(R.overview); }
function rangeLabel(st){
  const gran=st?st.gran:curGran;
  const s=st?st.start:rangeStart, e=st?st.end:rangeEnd;
  if(!s) return '无数据';
  if(st&&st.custom) return s===e?`${s} 单日（自定义）`:`${s} ~ ${e}（自定义）`;
  if(gran==='realtime') return `${s.slice(0,4)}年${+s.slice(5,7)}月 · 截至 ${e.slice(5).replace('-','/')}（实时累计）`;
  if(gran==='day') return `${s} 单日`;
  if(gran==='week') return `${s} ~ ${e}（自然周）`;
  return `${s.slice(0,4)}年${+s.slice(5,7)}月`;
}
function sum(dates,key){ return dates.reduce((a,d)=>a+num(D.shop[d]?.[key]),0); }
function sumSrc(src,dates,key){ return dates.reduce((a,d)=>a+num(src[d]?.[key]),0); }

/* 单品日汇总：合并三个产品分表 */
function productNames(){ return Object.keys(D.prod_daily||{}); }
function psum(dates,key){
  const out={};
  productNames().forEach(p=>{ out[p]=dates.reduce((a,d)=>a+num(D.prod_daily[p][d]?.[key]),0); });
  return out;
}
/* 单品月度目标：来自「11月目标进度.ksheet / 12月目标 / 合计成交」行 */
const PROD_TARGET_ALIAS={
  '防脱防断洗发水':'防脱防断洗发水','滚珠精华':'滚珠精华','蓬松防脱洗发水':'蓬松防脱洗发水',
  '去屑防脱洗发水':'去屑防脱洗发水','牙粉':'牙粉','祛痘沐浴露':'祛痘沐浴露','二硫化硒洗发水':'二硫化硒洗发水',
  '控油去屑洗发水':'控油去屑洗发水','蛋白修复发膜':'蛋白修护发膜','生姜洗发水':'生姜洗发水',
  '蓬松洗发水':'多维蓬松洗发水','蛋白免洗喷雾发膜':'EHD免洗喷雾发膜','免洗洗发水':'免洗洗发水'
};
function productMonthlyTarget(name,ym){
  const m=(D.product_targets?.months||{})[ym]||{};
  const key=PROD_TARGET_ALIAS[name]||name;
  return num(m[key]!==undefined?m[key]:m[name]);
}
/* 单品业绩：猫红单品日报（带数字序号产品 sheet）日级数据，按所选范围自动合计 */
function prodReportCap(){
  let cap='';
  Object.values(D.prod_report||{}).forEach(p=>Object.keys(p.daily||{}).forEach(d=>{if(d>cap)cap=d;}));
  return cap;
}
function productTopAgg(dates,limit,end){
  const out=[], month=end?end.slice(0,7):'';
  Object.entries(D.prod_report||{}).forEach(([name,p])=>{
    const daily=p.daily||{}, days=dates.filter(d=>daily[d]);
    if(!days.length) return;
    const sum=k=>days.reduce((a,d)=>a+num(daily[d][k]),0);
    const gsv=sum('gsv'); if(gsv<=0) return;
    const mtd=month?Object.keys(daily).filter(d=>d.slice(0,7)===month&&d<=end).sort():[];
    const mtdGsv=mtd.reduce((a,d)=>a+num(daily[d].gsv),0);
    const target=productMonthlyTarget(name,month);
    // 单品推广费率直接取猫红单品日报「推广费率」行（行170），按 GSV 加权汇总；
    // 若某日缺该字段，回退用「推广费合计」（行169）/ 总成交GSV。
    const promoFee=sum('promoFee');
    const weightedRate=days.reduce((a,d)=>a+num(daily[d].promoRate)*num(daily[d].gsv),0);
    const promoRate=gsv?((weightedRate||promoFee)/gsv):0;
    out.push({pid:p.pid||'',name,gsv,gmv:sum('tmall'),refund:0,tmall:sum('tmall'),red:sum('red'),station:sum('station'),offstation:sum('offstation'),
      promoFee,promoRate,days:days.length,
      ym:month,target,mtdGsv,mtdDays:mtd.length,progress:target?mtdGsv/target*100:0});
  });
  out.sort((a,b)=>b.gsv-a.gsv);
  return out.slice(0,limit||10);
}
/* 目标：月目标按当前范围天数折算；done 用范围内 GSV */
function targetsOf(dates, st){
  const gran=st?st.gran:curGran;
  const anchor=(st?st.anchor:curAnchor)||dates.slice(-1)[0]||'';
  const ym=anchor.slice(0,7);
  const m=(D.targets?.targets?.months||{})[ym]||{};
  let monthTarget=0;
  Object.values(m.products||{}).forEach(v=>{ monthTarget+=num(v.target); });
  if(!monthTarget) return {groups:[],target:0,done:0,rate:0,ym};
  const dim=new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate();
  const factor = gran==='month' && !(st&&st.custom) ? 1 : dates.length/dim;
  const target=monthTarget*factor;
  const done=sum(dates,'GSV');
  const groups=Object.entries(m.products||{}).filter(([,v])=>num(v.target)>0).map(([name,v])=>({
    name,target:num(v.target)*factor,net:num(v.done)*factor,rate:num(v.target)?num(v.done)/num(v.target):0
  }));
  return {groups,target,done,rate:target?done/target:0,ym,factor};
}

/* 核心指标（基于任意日期范围） */
function metrics(dates){
  const S=['GMV','退款金额','商品访客','支付买家数','加购人数','直通车费用','直通车总成交','引力费用','引力成交','站内总费用','站内总成交','站内总ROI','品牌词成交','品类成交'];
  const m={}; S.forEach(k=>m[k]=sum(dates,k));
  m.gsv = m['GMV'] - m['退款金额'];
  m.roi = m['直通车费用']+m['引力费用'] ? (m['直通车总成交']+m['引力成交'])/(m['直通车费用']+m['引力费用']) : 0;
  m.cvr = m['商品访客'] ? m['支付买家数']/m['商品访客'] : 0;
  m.aov = m['支付买家数'] ? m['GMV']/m['支付买家数'] : 0;
  m.refundRate = m['GMV'] ? m['退款金额']/m['GMV'] : 0;
  m.days=dates.length;
  return m;
}
/* 推广分析：店铺日报站内推广数据 */
function promoDatesFor(dates){
  const all=sortedDates(D.shop_promo||{});
  let ds=all.filter(d=>d>=dates[0]&&d<=dates[dates.length-1]), fallback=false;
  if(!ds.length&&all.length){
    const last=all[all.length-1];
    if(curGran==='day'||curGran==='realtime') ds=[last];
    else if(curGran==='week'){const k=weekStart(last);ds=all.filter(d=>weekStart(d)===k);}
    else{const k=last.slice(0,7);ds=all.filter(d=>d.slice(0,7)===k);}
    fallback=true;
  }
  return {dates:ds,all,fallback};
}
function promoMetrics(dates){
  const pd=D.shop_promo||{}, m={};
  ['直通车费用','直通车成交','引力费用','引力成交','全站费用','全站成交','短视频费用','短视频成交','站内总费用','站内总成交'].forEach(k=>{
    m[k]=dates.reduce((a,d)=>a+num(pd[d]&&pd[d][k]),0);
  });
  m.roi=m['站内总费用']?m['站内总成交']/m['站内总费用']:0;
  m.days=dates.length;
  return m;
}
function alertsOf(dates, st){
  const ds=dates||[], list=[];
  if(!ds.length) return list;
  // 推广分析：站内投放渠道 ROI（逐日直通车 / 引力魔方 / 全站推广 / 超级短视频，来自店铺日报）
  const pr=promoDatesFor(ds), pds=pr.dates;
  pds.forEach(d=>{
    const r=D.shop_promo[d]||{};
    [['直通车','直通车费用','直通车成交'],['引力魔方','引力费用','引力成交'],['全站推广','全站费用','全站成交'],['超级短视频','短视频费用','短视频成交']].forEach(([name,ck,gk])=>{
      const cost=num(r[ck]); if(cost<=0) return;
      const roi=num(r[gk])/cost;
      if(roi<num(alertRules.stationWatch)) list.push({lv:roi<num(alertRules.stationUrgent)?'red':'amber',t:`站内投放 ${name} ROI ${roi.toFixed(2)} 偏低`,d:`${d} · 成交 ¥${fmt0(r[gk])} / 花费 ¥${fmt0(cost)}`,tip:`查该日${name}计划与转化`});
    });
  });
  // 推广分析：站外投放渠道 ROI
  const sp=D.ch_spend||{}, spAll=sortedDates(sp);
  let spDs=spAll.filter(d=>d>=ds[0]&&d<=ds[ds.length-1]);
  if(!spDs.length&&spAll.length) spDs=spAll;
  ['小红书','B站','抖音CID','抖音UD','微博','腾讯','快手'].forEach(ch=>{
    let cost=0,gsv=0;
    spDs.forEach(d=>{const r=sp[d]&&sp[d][ch];if(r){cost+=num(r.cost);gsv+=num(r.gsv);}});
    if(cost>0){
      const roi=gsv/cost;
      if(roi<num(alertRules.outWatch)) list.push({lv:roi<num(alertRules.outUrgent)?'red':'amber',t:`站外投放 ${ch} ROI ${roi.toFixed(2)} 偏低`,d:`成交 ¥${fmtW(gsv)} / 折后消耗 ¥${fmtW(cost)}`,tip:'先查该渠道投放计划与转化'});
    }
  });
  // 全店销售额日环比（店铺日级 GMV）
  const sales=ds.filter(d=>num(D.shop[d]&&D.shop[d].GMV)>0);
  if(sales.length>=2){
    const d0=sales[sales.length-2], d1=sales[sales.length-1];
    const g0=num(D.shop[d0].GMV), g1=num(D.shop[d1].GMV), chg=(g1-g0)/g0;
    if(chg<=-num(alertRules.salesWatch)/100) list.push({lv:chg<=-num(alertRules.salesUrgent)/100?'red':'amber',t:`全店销售额日环比 ${(chg*100).toFixed(1)}%`,d:`${d1} ¥${fmt0(g1)} ← ${d0} ¥${fmt0(g0)}`,tip:'查流量、转化与价格活动'});
  }
  // 单品数据连续下滑：单品监控 GMV，按同名单品汇总；要求自然日连续且逐日递减
  const slideDays=Math.max(2,Math.floor(num(alertRules.prodSlideDays)||2));
  const pAgg={};
  Object.values(D.products||{}).forEach(p=>{
    const name=String(p.name||'').trim()||'未命名单品';
    const daily=p.daily||{};
    ds.forEach(d=>{
      const rec=daily[d]; if(!rec) return;
      const v=num(rec.GMV)||num(rec.GSV);
      if(v>0){pAgg[name]=pAgg[name]||{};pAgg[name][d]=(pAgg[name][d]||0)+v;}
    });
  });
  const slideHits=[];
  Object.entries(pAgg).forEach(([name,m])=>{
    const ks=sortedDates(m); if(ks.length<slideDays+1) return;
    const tail=ks.slice(-(slideDays+1));
    let ok=true;
    for(let i=1;i<tail.length;i++){
      if(!(m[tail[i]]<m[tail[i-1]])||addDays(tail[i-1],1)!==tail[i]){ok=false;break;}
    }
    if(ok) slideHits.push({name,chain:tail.map(d=>`${d.slice(5)} ¥${fmtW(m[d])}`).join(' → '),drop:m[tail[0]]-m[tail[tail.length-1]]});
  });
  if(slideHits.length){
    slideHits.sort((a,b)=>b.drop-a.drop);
    const top=slideHits.slice(0,4).map(x=>`${x.name} ${x.chain}`).join('；');
    const more=slideHits.length>4?`；另有 ${slideHits.length-4} 个单品`:'';
    list.push({lv:'amber',t:`单品销售额连续${slideDays}天下滑 ${slideHits.length}个`,d:top+more,tip:'查对应单品流量、转化、价格与推广计划'});
  }
  const lv={red:0,amber:1,blue:2};
  list.sort((a,b)=>lv[a.lv]-lv[b.lv]);
  let seq=0;
  list.forEach(a=>{a.id='al-'+(a.t.replace(/[^\w\u4e00-\u9fa5]/g,'').slice(0,16))+'-'+(seq++);});
  return list;
}

/* 单品经营明细：指标列分组与格式化（含付费流量全指标） */
const METRIC_GROUPS=[
  ['销售数据',['商品访客','停留时间','支付转化率','转化率','跳出率','加购人数','收藏人数','加购率','收藏率','加购转化','支付买家数','GMV','退款金额','退款率','GSV','客单价','UV价值']],
  ['免费流量',['手淘推荐访客','手淘推荐成交','手淘推荐支付金额','手淘推荐支付人数','手淘推荐转化','搜索访客','搜索成交','搜索支付人数','搜索转化','搜索支付转化率','手淘搜索加购人数','手套搜索加购人数','手搜GSV','手搜加购','品牌词访客','品牌词成交','品牌词支付人数','品牌支付人数','品牌词转化','品类词访客','品类词成交','品类词支付人数','品类支付人数','品类词转化','品类转化']],
  ['直通车',['直通车费用','直通车成交','直通车直接成交','直通车总成交','直通车ROI','直通车总ROI','直通车直接ROI','直通车CPC','直通车CPC-平均点击花费','直通车CTR','直通车CVR-点击转化率','直通车费比']],
  ['引力魔方',['引力费用','引力成交','引力魔方消耗','引力魔方成交','引力直接成交','引力ROI','引力总ROI','引力CPC','引力CTR','引力CVR','引力费比']],
  ['全站',['全站费用','全站成交','全站ROI','全站CPC','全站CTR','全站CVR','全站费比']],
  ['超级短视频',['超级短视频费用','超级短视频成交','超级短视频ROI','超级短视频CPC','超级短视频CTR','超级短视频CVR','超级短视频费比']],
  ['店铺直达',['店铺直达费用','店铺直达成交','店铺直达ROI','店铺直达CPC','店铺直达CTR','店铺直达CVR','店铺直达费比']],
  ['站内汇总',['站内付费费比','站外费比','站内外总费比','站内总费用','站内总ROI','站内总费比']]
];
function fmtMetric(k,v){
  if(v==null||v==='')return '—';
  if(/费比|费率|转化率|退款率|转化$|率$|CTR|CVR/.test(k))return pct(v);
  if(/ROI|CPC|UV价值|停留时间/.test(k))return num(v).toFixed(2);
  if(/费用|成交|金额|GMV|GSV/.test(k))return '¥'+fmt0(v);
  return fmt0(v);
}
function metricCols(daily,pds,metrics){
  const all=new Set(metrics||[]);
  pds.forEach(d=>Object.keys(daily[d]||{}).forEach(k=>all.add(k)));
  const out=[];
  METRIC_GROUPS.forEach(([g,keys])=>keys.forEach(k=>{if(all.has(k)){out.push([g,k]);all.delete(k);}}));
  [...all].forEach(k=>out.push(['其他',k]));
  return out;
}
/* 统一数据来源标注 */
function objRange(o){const k=sortedDates(o);return k.length?k[0]+' ~ '+k[k.length-1]:'—';}
function prodRange(){
  const s=new Set();
  Object.values(D.prod_daily||{}).forEach(o=>Object.keys(o||{}).forEach(d=>s.add(d)));
  const k=[...s].sort(); return k.length?k[0]+' ~ '+k[k.length-1]:'—';
}
function sourceBar(items){
  const cs=['var(--brand)','var(--down)','var(--warn)','#8b5cf6'];
  return `<div class="srcbar"><span class="st">数据来源</span><div class="sl">`+
    items.map((x,i)=>`<div class="si"><span class="dot" style="background:${cs[i%cs.length]}"></span><span><b>${esc(x[0])}</b> → ${x[1]}${x[2]?` <span class="cov">（${x[2]}）</span>`:''}</span></div>`).join('')+
    '</div></div>';
}
/* 每个板块独立的浮窗时间选择器 */
function rangeWidget(board){
  const st=R[board], label=rangeLabel(st);
  const pop=st.popOpen?`<div class="range-pop">
    <div class="rp-head"><b>独立选择时间范围</b><button type="button" class="rp-x" data-range-close="${board}">×</button></div>
    <div class="rp-seg">${['realtime','day','week','month'].map(g=>`<button type="button" data-range-gran="${board}" data-gran="${g}" class="${st.gran===g&&!st.custom?'on':''}">${GRAN_NAME[g]}</button>`).join('')}</div>
    <div class="rp-row"><span>开始日期</span><input type="date" data-range-start="${board}" value="${esc(st.start||'')}"></div>
    <div class="rp-row"><span>截止日期</span><input type="date" data-range-end="${board}" value="${esc(st.end||'')}"></div>
    <div class="rp-hint">选开始日期后截止日期自动同步；改成不同日期即可自定义起止范围。</div>
    <div class="rp-actions"><button type="button" class="rp-apply" data-range-apply="${board}">应用范围</button><button type="button" data-range-latest="${board}">最新</button><button type="button" data-range-reset="${board}">按周期</button></div>
  </div>`:'';
  return `<div class="board-range" data-board-range="${board}">
    <button type="button" class="br-btn" data-range-open="${board}" title="打开时间范围浮窗"><span class="br-gran">${GRAN_NAME[st.gran]}</span><b>${esc(label)}</b><span class="br-caret">⌄</span></button>
    ${pop}
  </div>`;
}
function warnVal(s){
  return esc(s).replace(/(ROI\s+)(\d+(?:\.\d+)?)|(¥[\d,]+(?:\.\d+)?(?:万|亿)?|-?\d+(?:\.\d+)?%|\b\d+(?:\.\d+)?\b(?=\s*个点))/g,
    (m,p1,p2,p3)=>p1?`${p1}<span class="alert-val">${p2}</span>`:`<span class="alert-val">${p3}</span>`);
}
function alertHTML(a,clickable){
  const attr=a.id?` data-alert-id="${esc(a.id)}"`:'';
  const cls='alert-item '+a.lv+(clickable?' alert-click':'')+(focusAlertId&&focusAlertId===a.id?' alert-focus':'');
  const arrow=clickable?'<span class="alert-go">详情 ›</span>':'';
  return `<div class="${cls}"${attr}><div class="alert-ic">${a.lv==='red'?'!':'~'}</div><div class="alert-main"><div class="alert-t">${warnVal(a.t)}</div><div class="alert-d">${warnVal(a.d)}</div><div class="alert-tip">建议：${esc(a.tip)}</div></div>${arrow}</div>`;
}
/* 预警详情弹层：展示判断依据、当前值、建议动作 */
function openAlertDetail(a){
  if(!a) return;
  const lvName=a.lv==='red'?'紧急':a.lv==='amber'?'关注':'提示';
  const lvCls=a.lv==='red'?'bad':a.lv==='amber'?'warn':'';
  const box=$('#alertDetailModal');
  if(!box) return;
  box.innerHTML=`<div class="ad-mask" data-alert-close></div><div class="ad-panel">
    <div class="ad-head"><span class="ad-lv ${lvCls}">${lvName}</span><span class="spacer"></span><button type="button" class="ad-x" data-alert-close>×</button></div>
    <div class="ad-title">${warnVal(a.t)}</div>
    <div class="ad-sec"><div class="ad-label">当前情况</div><div class="ad-body">${warnVal(a.d)}</div></div>
    <div class="ad-sec"><div class="ad-label">建议动作</div><div class="ad-body">${esc(a.tip||'结合业务实际排查处理')}</div></div>
    <div class="ad-foot"><button type="button" class="btn sm" data-alert-close>关闭</button></div>
  </div>`;
  box.classList.add('show');
}
function closeAlertDetail(){
  const box=$('#alertDetailModal');
  if(box){box.classList.remove('show');box.innerHTML='';}
}
function alertRuleSummary(){
  return `站内ROI <${num(alertRules.stationWatch).toFixed(2)} 关注 / <${num(alertRules.stationUrgent).toFixed(2)} 紧急 · 站外ROI <${num(alertRules.outWatch).toFixed(2)} 关注 / <${num(alertRules.outUrgent).toFixed(2)} 紧急 · 销售额下滑 ≥${num(alertRules.salesWatch)}% 关注 / ≥${num(alertRules.salesUrgent)}% 紧急 · 单品连续下滑 ≥${Math.max(2,Math.floor(num(alertRules.prodSlideDays)||2))}天提示`;
}
function ruleField(key,label,suffix,step){
  return `<label class="rule-row"><span>${esc(label)}</span><span class="rule-input"><input type="number" step="${step}" data-rule-key="${key}" value="${esc(alertRules[key])}"><em>${suffix}</em></span></label>`;
}
function openAlertRules(){
  const box=$('#alertRuleModal');
  if(!box) return;
  box.innerHTML=`<div class="ad-mask" data-alert-rule-close></div><div class="ad-panel">
    <div class="ad-head"><span class="ad-lv">可编辑</span><span class="spacer"></span><button type="button" class="ad-x" data-alert-rule-close>×</button></div>
    <div class="ad-title">预警规则</div>
    <div class="ad-sec"><div class="ad-label">当前规则</div><div class="ad-body">${esc(alertRuleSummary())}</div></div>
    <div class="rule-grid">
      ${ruleField('stationWatch','站内ROI 关注阈值','ROI','0.01')}
      ${ruleField('stationUrgent','站内ROI 紧急阈值','ROI','0.01')}
      ${ruleField('outWatch','站外ROI 关注阈值','ROI','0.01')}
      ${ruleField('outUrgent','站外ROI 紧急阈值','ROI','0.01')}
      ${ruleField('salesWatch','销售额下滑 关注','%','1')}
      ${ruleField('salesUrgent','销售额下滑 紧急','%','1')}
      ${ruleField('prodSlideDays','单品连续下滑天数','天','1')}
    </div>
    <div class="rule-note">修改后点击保存，预警中心与店铺总览的工作预警会立即重新计算；规则保存在当前浏览器。</div>
    <div class="ad-foot"><button type="button" class="btn sm" data-alert-rule-close>取消</button><button type="button" class="btn sm primary" data-alert-rule-save>保存并应用</button></div>
  </div>`;
  box.classList.add('show');
}
function closeAlertRules(){
  const box=$('#alertRuleModal');
  if(box){box.classList.remove('show');box.innerHTML='';}
}
function saveAlertRulesFromModal(){
  const box=$('#alertRuleModal');
  if(!box) return;
  const inputs=box.querySelectorAll('[data-rule-key]');
  if(!inputs||!inputs.length) return;
  const next={...alertRules};
  inputs.forEach(inp=>{const v=num(inp.value);if(inp.dataset.ruleKey&&isFinite(v)) next[inp.dataset.ruleKey]=v;});
  ['stationWatch','stationUrgent','outWatch','outUrgent'].forEach(k=>{next[k]=Math.max(0.01,next[k]);});
  if(next.stationUrgent>=next.stationWatch) next.stationUrgent=Math.max(0.01,next.stationWatch-0.1);
  if(next.outUrgent>=next.outWatch) next.outUrgent=Math.max(0.01,next.outWatch-0.1);
  next.salesWatch=Math.max(0.1,next.salesWatch);
  if(next.salesUrgent<=next.salesWatch) next.salesUrgent=next.salesWatch+1;
  next.prodSlideDays=Math.max(2,Math.floor(next.prodSlideDays||2));
  alertRules=next; saveAlertRules(); closeAlertRules(); renderAll(); toast('预警规则已保存并应用');
}
function dailyGsvChart(dates, sr){
  const pts=(dates||[]).map(d=>({d,v:num(sr[d]&&sr[d].GSV)})).filter(x=>x.v>0);
  if(pts.length<2) return '<div class="goal-chart-empty">当前范围暂无连续两天的总成交GSV数据</div>';
  const W=1000,H=240,PL=48,PR=18,PT=18,PB=30;
  const iw=W-PL-PR, ih=H-PT-PB;
  const vs=pts.map(x=>x.v), max=Math.max(...vs), min=Math.min(...vs);
  const top=max*1.08, base=Math.max(0,min*0.82), span=top-base||1;
  const px=i=>PL+(pts.length===1?iw/2:i*iw/(pts.length-1));
  const py=v=>PT+ih-(v-base)/span*ih;
  const c=pts.map((p,i)=>[px(i),py(p.v)]);
  const line=c.map((p,i)=>`${i?'L':'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area=`${line} L${c[c.length-1][0].toFixed(1)},${PT+ih} L${c[0][0].toFixed(1)},${PT+ih} Z`;
  const grid=[0,.5,1].map(r=>{const y=PT+ih*r,val=top-span*r;return `<line x1="${PL}" y1="${y}" x2="${W-PR}" y2="${y}" stroke="rgba(255,255,255,.16)" stroke-dasharray="4 5"/><text x="${PL-8}" y="${y+4}" text-anchor="end" fill="rgba(255,255,255,.62)" font-size="10">${fmtW(val)}</text>`;}).join('');
  const step=pts.length>12?Math.ceil(pts.length/8):1;
  const dots=pts.map((p,i)=>{
    const show=pts.length<=10||i%step===0||i===pts.length-1;
    return `<g><circle cx="${c[i][0].toFixed(1)}" cy="${c[i][1].toFixed(1)}" r="3.4" fill="#fff" stroke="rgba(47,92,255,.85)" stroke-width="2"><title>${esc(p.d)} 总成交GSV ¥${fmtW(p.v)}</title></circle>${pts.length<=10?`<text x="${c[i][0].toFixed(1)}" y="${(c[i][1]-9).toFixed(1)}" text-anchor="middle" fill="rgba(255,255,255,.92)" font-size="10">${fmtW(p.v)}</text>`:''}${show?`<text x="${c[i][0].toFixed(1)}" y="${H-8}" text-anchor="middle" fill="rgba(255,255,255,.68)" font-size="10">${esc(p.d.slice(5).replace('-','/'))}</text>`:''}</g>`;
  }).join('');
  return `<svg class="gsv-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="总成交GSV每日趋势"><defs><linearGradient id="gsvArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="rgba(255,255,255,.38)"/><stop offset="100%" stop-color="rgba(255,255,255,0)"/></linearGradient></defs>${grid}<path d="${area}" fill="url(#gsvArea)"/><path d="${line}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg>`;
}
/* 实时累计：金山源表 -> D.realtime -> 三个分析板块 */
function rtFindField(fields,list){
  const arr=list instanceof Array?list:[list];
  for(const f of arr){ if((fields||[]).includes(f)) return f; }
  return '';
}
function rtSourceNote(){
  const rt=realtimeData(), m=rt.meta||{};
  return `<div class="hint">取数源表：<a href="${esc(m.url||'https://www.kdocs.cn/l/crRry1BQID9K')}" target="_blank" rel="noopener">${esc(m.source||'每日数据（实时）.xlsx')}</a> · 已解析 <b>${num(m.records)}</b> 条数值、<b>${num(m.sections)}</b> 个区块 · 当前累计至 <b>${esc((m.dateRange||[])[1]||'—')}</b></div>`;
}
function rtShopMetricTable(st){
  const sec=realtimeData().shop||{}, fields=(sec.fields||[]).filter(f=>f);
  const dates=(st&&st.dates)||realtimeDates(), latest=dates[dates.length-1]||'';
  if(!fields.length) return '<div class="empty">源表暂未填写指标行</div>';
  return `<div class="table-wrap"><table class="wide-table rt-table"><thead><tr><th>指标</th><th>今日实时</th><th>本月累计</th><th>${esc(latest||'最新日')}</th></tr></thead><tbody>`+
    fields.map(f=>`<tr><td class="rt-metric">${esc(f)}</td><td>${rtVal((sec.today||{})[f],f)}</td><td>${rtVal(rtAgg(sec,dates,f),f)}</td><td>${rtVal(latest&&(sec.dates[latest]||{})[f],f)}</td></tr>`).join('')+
    '</tbody></table></div>';
}
function rtProductTable(st){
  const rt=realtimeData(), dates=(st&&st.dates)||realtimeDates();
  const list=Object.values(rt.products||{});
  if(!list.length) return '<div class="empty">源表暂未填写商品区块</div>';
  const fPay=rtFindField(list[0].fields,['支付金额']);
  const fVisit=rtFindField(list[0].fields,['访客数总数','访客数']);
  const fBuyer=rtFindField(list[0].fields,['支付买家数']);
  const fConv=rtFindField(list[0].fields,['支付转化率']);
  const fKey=rtFindField(list[0].fields,['关键词推广花费']);
  const fAll=rtFindField(list[0].fields,['全站推广花费']);
  const cols=[['商品',sec=>sec.name||sec.id||'—',false],
    ['今日实时支付金额',sec=>sec.today&&fPay?sec.today[fPay]:undefined,false],
    ['本月支付金额',sec=>fPay?rtAgg(sec,dates,fPay):undefined,false],
    ['本月访客',sec=>fVisit?rtAgg(sec,dates,fVisit):undefined,false],
    ['本月支付买家',sec=>fBuyer?rtAgg(sec,dates,fBuyer):undefined,false],
    ['支付转化率',sec=>fConv?rtAgg(sec,dates,fConv):undefined,true],
    ['关键词花费',sec=>fKey?rtAgg(sec,dates,fKey):undefined,false],
    ['全站花费',sec=>fAll?rtAgg(sec,dates,fAll):undefined,false]];
  return `<div class="table-wrap"><table class="wide-table rt-table"><thead><tr>${cols.map(c=>`<th>${esc(c[0])}</th>`).join('')}</tr></thead><tbody>`+
    list.map(sec=>`<tr>${cols.map((c,i)=>`<td${i===0?' class="rt-metric"':''}>${i===0?esc(c[1](sec)):rtVal(c[1](sec),c[0])}</td>`).join('')}</tr>`).join('')+
    '</tbody></table></div>';
}
function rtTrafficTable(st){
  const sec=realtimeData().shop||{}, dates=(st&&st.dates)||realtimeDates(), latest=dates[dates.length-1]||'';
  const fields=(sec.fields||[]).filter(f=>/花费|访客|ROI|UD/i.test(f));
  if(!fields.length) return '<div class="empty">源表暂未填写流量/推广指标行</div>';
  return `<div class="table-wrap"><table class="wide-table rt-table"><thead><tr><th>指标</th><th>今日实时</th><th>本月累计</th><th>${esc(latest||'最新日')}</th></tr></thead><tbody>`+
    fields.map(f=>`<tr><td class="rt-metric">${esc(f)}</td><td>${rtVal((sec.today||{})[f],f)}</td><td>${rtVal(rtAgg(sec,dates,f),f)}</td><td>${rtVal(latest&&(sec.dates[latest]||{})[f],f)}</td></tr>`).join('')+
    '</tbody></table></div>';
}
function realtimeInterfaceCard(board){
  if(curGran!=='realtime') return '';
  const title=board==='products'?'单品实时累计':(board==='traffic'?'推流实时累计':'店铺实时累计');
  const st=R[board]||R.overview, rt=realtimeData();
  const records=num(rt.meta&&rt.meta.records);
  const body=board==='products'?rtProductTable(st):(board==='traffic'?rtTrafficTable(st):rtShopMetricTable(st));
  const hint=!records?'<div class="hint">接口已就绪 · 等待源表填数。源表结构已按店铺与商品区块接入，填数后重新拉取即可自动展示。</div>':'';
  return `<div class="card rt-card"><div class="card-head"><h2>${title}</h2><span class="hint">${esc(rangeLabel(st))}</span></div>${hint}${rtSourceNote()}${body}</div>`;
}

function renderOverview(){
  const st=R.overview, ds=st.dates, sds=shopDates(ds), pds=prodDates(ds), m=metrics(sds), tg=targetsOf(ds,st);
  const sr=D.shop_report||{};
  const end=st.end||ds.slice(-1)[0]||'';
  const ym=end.slice(0,7);
  // 整月目标（不按天数折算）：优先月度目标进度表；12月该表无数据，回退运营模板12月目标(1000万)
  const mm=(D.targets?.targets?.months||{})[ym]||{};
  let monTarget=0; Object.values(mm.products||{}).forEach(v=>{monTarget+=num(v.target);});
  if(!monTarget&&ym==='2026-12') monTarget=num((OPS_TARGETS['2026-12']||{}).gsv);
  // GSV 用店铺日报第8行「天猫-GSV」；站内ROI 用第19行「淘内ROI」（按GSV加权）
  const tmall=d=>num(sr[d]&&sr[d].tmallGsv);
  const shopGsv=sds.reduce((a,d)=>a+tmall(d),0);
  const gsvBase=shopGsv||m.gsv;
  const roiNum=sds.reduce((a,d)=>a+tmall(d)*num(sr[d]&&sr[d].stationRoi),0);
  const stationRoi=shopGsv?roiNum/shopGsv:0;
  // 目标完成进度：自动汇总当月1号 ~ 所选日期末（如选12/6 则汇总12/1-12/6）
  const mtdDates=Object.keys(sr).filter(d=>d.slice(0,7)===ym&&d<=end).sort();
  // 目标完成值统一用店铺日报「总成交GSV」，不再用天猫GSV
  const mtdGsv=mtdDates.reduce((a,d)=>a+num(sr[d]&&sr[d].GSV),0);
  const rate=monTarget?mtdGsv/monTarget:0;
  const gap=rate?(1-rate)*100:0;
  // 全店费比：店铺日报总成交GSV 为分母；站内总费用 + 站外各渠道折后消耗为分子
  const feeGsv=mtdDates.reduce((a,d)=>a+num(sr[d]&&sr[d].GSV),0);
  const feeCost=mtdDates.reduce((a,d)=>{
    const pr=D.shop_promo[d]||{}, out=D.ch_spend[d]||{};
    return a+num(pr['站内总费用'])+Object.values(out).reduce((x,y)=>x+num(y.cost),0);
  },0);
  const feeTarget=num((OPS_TARGETS[ym]||{}).feeRate);
  const feeActual=feeGsv?feeCost/feeGsv:0;
  // 费比越低越好：目标 40%，实际低于目标=超额完成，高于目标=未完成
  const feeDiff=feeTarget-feeActual;
  const gsvTrend=mtdDates.map(d=>({d,v:num(sr[d]&&sr[d].GSV)})).filter(x=>x.v>0);
  const gsvPeak=gsvTrend.reduce((a,x)=>Math.max(a,x.v),0);
  const k=[
    ['GSV','¥'+fmtW(gsvBase),'店铺日报 · 天猫GSV（第8行）','','店铺日报'],
    ['目标完成率',monTarget?pct(rate):'—',monTarget?`${+ym.slice(5,7)}月目标 ¥${fmtW(monTarget)} · 1-${mtdDates.length?+mtdDates.slice(-1)[0].slice(8,10):+end.slice(8,10)}日累计 ¥${fmtW(mtdGsv)}`:'该月未设目标',gap>0?'bad':'good','月度目标进度'],
    ['商品访客',fmtW(m['商品访客']),`支付买家 ${fmtW(m['支付买家数'])} · 转化 ${pct(m.cvr)} · 加购 ${fmtW(m['加购人数'])}`,'','打品监控·店铺总体'],
    ['站内推广 ROI',stationRoi.toFixed(2),'店铺日报 · 淘内ROI（第19行）',stationRoi>=1.5?'good':stationRoi<1?'bad':'warn','店铺日报']
  ];
  const label=rangeLabel(st);
  let h=realtimeInterfaceCard('overview')+`<div class="note"><b>${label}</b> · 范围 ${st.start||'—'} ~ ${st.end||'—'} · 店铺日级 <b>${sds.length}</b> 天 · 单品监控 <b>${pds.length}</b> 天${monTarget?` · 目标完成 <b>${pct(rate)}</b> · <b class="${gap>0?'up':'down'}">缺口 ${Math.abs(gap).toFixed(1)}pt</b>`:''}</div>`;
  h+=sourceBar([
    ['EHD猫红店铺日报','GSV（第8行 天猫GSV）/ 站内ROI（淘内ROI）/ 站外ROI（淘外ROI-折后）',(D.meta.shop_report_range||[]).join(' ~ ')+' · 日级'],
    ['EHD打品监控表 · 店铺总体','商品访客 / 支付买家数 / 支付转化率 / 加购人数',objRange(D.shop)+' · 日级'],
    ['EHD月度目标进度','目标完成率与目标缺口（12月目标取运营口径）',Object.keys(D.targets?.targets?.months||{}).join('、')||'—'],
    ['系统预警规则','工作预警（站内ROI / 站外ROI / 销售额环比）','规则阈值可点击「预警规则」修改']
  ]);
  // A+B 混合：大目标进度卡 + 站外渠道进度卡
  if(monTarget){
    const opsOut=(OPS_TARGETS[ym]||{}).out||{}, chKey={'小红书':'小红书','B站':'B站','微博':'微博','腾讯UD':'腾讯'};
    const chDates=Object.keys(D.ch_spend||{}).filter(d=>d.slice(0,7)===ym&&d<=end).sort();
    // 整月时间进度：截至最新有消耗数据的日期已过天数 / 当月自然天数（如 12/8 → 8/31）
    // 月视图 end 可能是 12/31，不能用它算时间进度，否则永远 100%
    const monthDays=new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate();
    const asOf=chDates.length?chDates[chDates.length-1]:end;
    const elapsed=Math.min(monthDays,Math.max(1,+asOf.slice(8,10)||monthDays));
    const timePct=monthDays?elapsed/monthDays*100:0;
    const remainDays=Math.max(0,monthDays-elapsed);
    // GSV 目标同样按整月时间进度判断是否跟上
    const projectedGsv=timePct?mtdGsv/(timePct/100):0;
    const gsvPace=monTarget?projectedGsv/monTarget:0;
    const gsvPaceState=gsvPace>=1?'ok':(gsvPace>=0.9?'warn':'bad');
    const gsvPaceLabel=gsvPaceState==='ok'?'预计可达成':(gsvPaceState==='warn'?'接近目标':'进度偏慢');
    const chCards=Object.entries(opsOut).map(([name,cfg])=>{
      const key=chKey[name]||name;
      let cost=0,gsv=0;
      chDates.forEach(d=>{const r=(D.ch_spend[d]||{})[key];if(r){cost+=num(r.cost);gsv+=num(r.gsv);}});
      const targetCost=num(cfg.cost), targetRoi=num(cfg.roi);
      const roi=cost?gsv/cost:0;
      const costPct=targetCost?cost/targetCost*100:0, low=roi<targetRoi;
      const costBar=Math.max(0,Math.min(100,costPct)).toFixed(1);
      const remain=Math.max(0,targetCost-cost), remainPct=Math.max(0,100-costPct);
      // 按当前日均消耗推算月底消耗，判断是否能在整月内达成目标
      const projected=timePct?cost/(timePct/100):0;
      const pace=targetCost?projected/targetCost:0;
      const paceState=pace>=1?'ok':(pace>=0.9?'warn':'bad');
      const paceLabel=paceState==='ok'?'预计可达成':(paceState==='warn'?'接近目标':'进度偏慢');
      return `<div class="channel-item">
        <div class="channel-top">
          <div class="channel-name">${esc(name)}</div>
          <span class="channel-status ${paceState}">${paceLabel}</span>
        </div>
        <div class="channel-value-row">
          <div class="channel-value"><span>当前折后消耗</span><b>¥${fmtW(cost)}</b></div>
          <div class="channel-value right"><span>当前折后 ROI</span><b class="${low?'up':'down'}">${roi.toFixed(2)}</b></div>
        </div>
        <div class="channel-metrics">
          <div><span>消耗目标</span><b>¥${fmtW(targetCost)}</b></div>
          <div><span>消耗进度</span><b>${costPct.toFixed(0)}%</b></div>
          <div><span>月度时间进度</span><b>${timePct.toFixed(0)}%</b></div>
          <div><span>月底预计消耗</span><b>¥${fmtW(projected)}</b></div>
          <div><span>ROI目标</span><b>${targetRoi.toFixed(2)}</b></div>
          <div><span>ROI达成</span><b class="${low?'up':'down'}">${low?'未达成':'达成'}</b></div>
        </div>
        <div class="channel-progress">
          <div class="channel-progress-row"><div class="channel-bar pace ${paceState}"><i style="width:${costBar}%"></i><em style="left:${Math.max(0,Math.min(100,timePct)).toFixed(1)}%" title="时间进度 ${timePct.toFixed(0)}%"></em></div><span>消耗 ${costPct.toFixed(0)}%</span></div>
        </div>
        <div class="channel-foot"><span>剩余 ¥${fmtW(remain)}（${remainPct.toFixed(0)}%）</span><span class="pace-${paceState}">时间已过 ${timePct.toFixed(0)}% · ${paceLabel}</span></div>
      </div>`;
    }).join('');
    h+=`<div class="hero-grid">
      <div class="goal-card">
        <div class="goal-top"><div><div class="goal-label">本月 GSV 目标</div><div class="goal-value">¥${fmtW(mtdGsv)}<small>/ ¥${fmtW(monTarget)}</small></div></div><span class="goal-chip">截至 ${esc(end.slice(5).replace('-','/'))}</span></div>
        <div class="goal-bar"><i style="width:${Math.min(100,rate*100)}%"></i><em style="left:${Math.max(0,Math.min(100,timePct)).toFixed(1)}%" title="时间进度 ${timePct.toFixed(0)}%"></em></div>
        <div class="goal-meta"><span>完成 ${pct(rate)}</span><span>时间进度 ${timePct.toFixed(0)}%</span><span>差值 ¥${fmtW(Math.max(0,monTarget-mtdGsv))}</span></div>
        <div class="goal-pace"><span>剩余 ${remainDays} 天 · 按当前进度月底预计 ¥${fmtW(projectedGsv)}</span><b class="${gsvPaceState}">${gsvPaceLabel}</b></div>
        ${feeTarget?`<div class="goal-fee">
          <div class="goal-fee-head"><span>全店费比</span><span class="goal-fee-vals"><b>目标 ${pct(feeTarget)}</b><b class="${feeDiff>=0?'ok':'over'}">完成 ${pct(feeActual)}</b></span></div>
          <div class="goal-fee-track"><i class="${feeDiff<0?'over':''}" style="width:${Math.min(100,feeTarget?feeActual/feeTarget*100:0).toFixed(1)}%"></i></div>
          <div class="goal-fee-note"><span class="${feeDiff>=0?'ok':'over'}">${feeDiff>0?'超额完成':feeDiff<0?'未完成':'达标'} ${Math.abs(feeDiff*100).toFixed(1)}pt · 达成 ${pct(feeActual?feeTarget/feeActual:1)}</span><span>推广费 ¥${fmtW(feeCost)} / GSV ¥${fmtW(feeGsv)}</span></div>
        </div>`:''}
        <div class="goal-chart">
          <div class="goal-chart-head"><span>${+ym.slice(5,7)}月总成交GSV每日趋势</span><span>${gsvTrend.length}天 · 日均 ¥${fmtW(gsvTrend.reduce((a,x)=>a+x.v,0)/(gsvTrend.length||1))} · 峰值 ¥${fmtW(gsvPeak)}</span></div>
          ${dailyGsvChart(mtdDates,sr)}
        </div>
      </div>
      <div class="channel-card"><div class="channel-head"><h2>站外渠道进度</h2><span class="hint">折后消耗 · 整月时间进度达成</span></div><div class="channel-grid">${chCards||'<div class="empty">当前月未配置站外目标</div>'}</div></div>
    </div>`;
  }
  h+='<div class="grid grid-4">'+k.map(x=>`<div class="kpi ${x[3]}">${x[4]?`<span class="kpi-src">${x[4]}</span>`:''}<div class="kpi-label">${x[0]}</div><div class="kpi-value">${x[1]}</div><div class="kpi-foot">${x[2]}</div></div>`).join('')+'</div>';
  // 所选范围超出店铺日级数据时，用单品监控汇总兜底，避免整页空白
  if(!sds.length && pds.length){
    const pg=psum(pds,'GSV'), pgmv=psum(pds,'GMV'), puv=psum(pds,'商品访客'), pnames=productNames();
    const tot=pnames.reduce((a,p)=>a+pg[p],0);
    h+=`<div class="card" style="margin-top:16px"><div class="card-head"><h2>单品监控汇总（该范围）</h2><span class="hint">店铺日级数据未覆盖该范围，以下为单品监控考核组汇总，非店铺全量</span></div>`;
    h+=`<div class="grid grid-4"><div class="kpi"><div class="kpi-label">单品净GSV合计</div><div class="kpi-value">¥${fmtW(tot)}</div><div class="kpi-foot">${pds.length} 天 · ${pnames.length} 个考核组</div></div>`;
    h+=`<div class="kpi"><div class="kpi-label">单品GMV合计</div><div class="kpi-value">¥${fmtW(pnames.reduce((a,p)=>a+pgmv[p],0))}</div><div class="kpi-foot">单品监控口径</div></div>`;
    h+=`<div class="kpi"><div class="kpi-label">商品访客合计</div><div class="kpi-value">${fmtW(pnames.reduce((a,p)=>a+puv[p],0))}</div><div class="kpi-foot">单品监控口径</div></div>`;
    h+=`<div class="kpi"><div class="kpi-label">数据覆盖</div><div class="kpi-value" style="font-size:15px">至 ${(D.meta.shop_range||[])[1]||'—'}</div><div class="kpi-foot">店铺日级数据截止日</div></div></div>`;
    h+='<div style="margin-top:10px"><button class="btn sm" data-go="products">查看单品分析 →</button></div></div>';
  }
  // 范围内每日走势（最多14天）
  const recent=sds.slice(-14);
  h+=`<div class="card" style="margin-top:16px"><div class="card-head"><h2>单日数据</h2><span class="hint">GSV/站内ROI/站外ROI 来自「店铺日报」· 访客/买家/转化/加购来自「打品监控表·店铺总体」${sds.length>14?' · 显示最近 14 天':''}</span></div>`;
  if(recent.length){
    h+='<div class="table-wrap"><table><thead><tr><th>日期</th><th>GSV（天猫GSV·第8行）</th><th>访客</th><th>支付买家</th><th>转化率</th><th>加购人数</th><th>站内ROI</th><th>站外ROI</th></tr></thead><tbody>';
    recent.slice().reverse().forEach(d=>{const r=D.shop[d]||{},s=sr[d]||{};
      h+=`<tr><td>${d}</td><td><b>¥${fmt0(num(s.tmallGsv)||s.GSV||r.GSV)}</b></td><td>${fmt0(r['商品访客'])}</td><td>${fmt0(r['支付买家数'])}</td><td>${pct(r['支付转化率'])}</td><td>${fmt0(r['加购人数'])}</td><td>${num(s.stationRoi)?num(s.stationRoi).toFixed(2):'—'}</td><td>${num(s.offstationRoi)?num(s.offstationRoi).toFixed(2):'—'}</td></tr>`;});
    h+='</tbody></table></div>';
  }else h+=`<div class="empty">该时间范围没有店铺日级数据${pds.length?'（单品监控有 '+pds.length+' 天数据，见上方汇总或「单品分析」）':''}</div>`;
  h+='</div>';
  // 每日明细下方直接展示猫红单品日报 Top10（跟随顶部日期范围）
  const ovTop=productTopAgg(ds,10), ovTopTot=ovTop.reduce((a,x)=>a+x.gsv,0);
  h+=`<div class="card" style="margin-top:16px"><div class="card-head"><h2>单品业绩 Top10</h2><span class="hint">猫红单品日报 · ${label} · 总成交GSV 降序 · 推广费率取原表「推广费率」行${ovTop.length?'':' · ⚠ 单品日报 GSV 最新回填至 '+prodReportCap()+'，所选范围暂无单品业绩'}</span><button class="btn sm" data-go="products">查看单品分析 →</button></div>`;
  if(ovTop.length){
    h+='<div class="table-wrap"><table class="top-table"><thead><tr><th>序号</th><th>产品</th><th>总成交GSV</th><th>天猫GSV</th><th>小红书GSV</th><th>单品推广费率</th><th>占比</th><th>有数天数</th></tr></thead><tbody>';
    ovTop.forEach((x,i)=>{h+=`<tr><td>${i+1}</td><td>${esc(x.name)}</td><td><b>¥${fmt0(x.gsv)}</b></td><td>¥${fmt0(x.tmall)}</td><td>¥${fmt0(x.red)}</td><td>${pct(x.promoRate)}</td><td><span class="bar"><i style="width:${ovTopTot?Math.min(100,x.gsv/ovTopTot*100):0}%"></i></span>${pct(ovTopTot?x.gsv/ovTopTot:0)}</td><td>${x.days}</td></tr>`;});
    const ovFee=ovTop.reduce((a,x)=>a+x.promoFee,0);
    h+=`</tbody><tfoot><tr><td colspan="2">Top10 合计</td><td>¥${fmt0(ovTopTot)}</td><td>¥${fmt0(ovTop.reduce((a,x)=>a+x.tmall,0))}</td><td>¥${fmt0(ovTop.reduce((a,x)=>a+x.red,0))}</td><td>${pct(ovTopTot?ovFee/ovTopTot:0)}</td><td>100%</td><td>—</td></tr></tfoot></table></div>`;
  }else h+='<div class="empty">该时间范围没有猫红单品日报数据</div>';
  h+='</div>';
  h+=aiOverviewAdviceCard(end);
  h+=sopDailyCard(end,{brief:true});
  const al=alertsOf(ds,st);
  al.forEach(a=>{alertIndex[a.id]=a;});
  h+=`<div class="card"><div class="card-head"><h2>工作预警</h2><button type="button" class="btn sm" data-alert-rules>⚙ 预警规则</button><span class="hint">点击任一条查看详情 · 当前规则：${esc(alertRuleSummary())}</span><button class="btn sm" data-go="alerts">查看全部 ${al.length} 条 →</button></div>${al.length?al.slice(0,5).map(a=>alertHTML(a,true)).join(''):'<div class="empty">没有发现异常</div>'}</div>`;
  $('#page-overview').innerHTML=h;
}
/* 运营日报：按用户提供的 12/5 日报模板生成 */
const OPS_TARGETS={
  '2026-12':{gsv:10000000,l2:0.213,stationRoi:2.3,feeRate:0.40,out:{
    '小红书':{cost:368000,roi:1.90},'B站':{cost:400000,roi:2.00},
    '微博':{cost:550000,roi:1.80},'腾讯UD':{cost:780000,roi:1.85}
  }}
};
function opsDelta(cur,prev,unit='',digits=2){
  const d=num(cur)-num(prev), sign=d>=0?'增加':'减少';
  return `${sign} ${Math.abs(d).toFixed(digits)}${unit}`;
}
function opsPp(cur,prev){
  const d=(num(cur)-num(prev))*100;
  return `${d>=0?'上升':'下降'} ${Math.abs(d).toFixed(2)}%`;
}
function opsDeltaW(cur,prev){
  const d=(num(cur)-num(prev))/10000;
  return `${d>=0?'增加':'减少'} ${Math.abs(d).toFixed(2)}万`;
}
function opsDailyRoi(d){
  const r=(D.shop_report&&D.shop_report[d])||{}, pr=D.shop_promo[d]||{}, out=D.ch_spend[d]||{};
  const gsv=num(r.GSV)||num((D.shop[d]||{}).GSV);
  const cost=num(pr['站内总费用'])+Object.values(out).reduce((a,x)=>a+num(x.cost),0);
  return cost?gsv/cost:0;
}
/* 运营报表统一模板：日报 / 周报 / 月报共用同一套段落与口径。
   kind='daily'|'weekly'|'monthly'；end=周期结束日期（数据日）。 */
function opsReportDoc(kind,end){
  if(!end||!D.shop[end]) return null;
  const ym=end.slice(0,7), day=+end.slice(8,10);
  const t=OPS_TARGETS[ym]||{gsv:0,l2:0,stationRoi:0,out:{}};
  // 周期：日=当日；周=所在自然周；月=所在自然月(截至 end)。累计区间 mds 一律本月1号~end
  let curDays, prevDays, label, lastLabel, prevLabel, ws='';
  if(kind==='weekly'){
    // 周报口径：上周六 ~ 本周五，对比上一个周六~周五；与长期周报模板一致
    ws=satWeekStart(end);
    curDays=Object.keys(D.shop).filter(d=>d>=ws&&d<=end).sort();
    const pws=addDays(ws,-7), pwe=addDays(ws,-1);
    prevDays=Object.keys(D.shop).filter(d=>d>=pws&&d<=pwe).sort();
    label=`${ws} ~ ${end}`; lastLabel=`本周（${ws.slice(5)}~${end.slice(5)}）`; prevLabel='上周';
  }else if(kind==='monthly'){
    curDays=Object.keys(D.shop).filter(d=>d.slice(0,7)===ym&&d<=end).sort();
    const pym=prevMonth(ym);
    prevDays=Object.keys(D.shop).filter(d=>d.slice(0,7)===pym).sort();
    label=`${ym}（截至${end.slice(5)}）`; lastLabel=`本月（${+ym.slice(5,7)}月截至${day}日）`; prevLabel='上月';
  }else{
    curDays=[end];
    prevDays=[addDays(end,-1)].filter(d=>D.shop[d]);
    label=end; lastLabel=`${day}日`; prevLabel='昨日';
  }
  const mds=Object.keys(D.shop).filter(d=>d.slice(0,7)===ym&&d<=end).sort();
  const sr=D.shop_report||{};
  const sumD=(fn,ds=mds)=>ds.reduce((a,d)=>a+num(fn(d)),0);
  // GSV 用店铺日报口径（总成交GSV），非单品监控；与运营模板 12/5=27.09万一致
  const gsvOf=d=>{const r=sr[d];return r&&num(r.GSV)?num(r.GSV):num((D.shop[d]||{}).GSV);};
  const mtdGsv=sumD(gsvOf);
  // 周期值 / 对比周期值（用于环比）
  const curGsv=sumD(gsvOf,curDays), preGsv=sumD(gsvOf,prevDays);
  const sumField=(ds,k)=>ds.reduce((a,d)=>a+num((D.shop[d]||{})[k]),0);
  // L2 利润率：店铺日报日级毛利率按 GSV 加权（月累计）；周期 L2 按周期自身加权
  const l2Of=d=>{const r=sr[d];return r?num(r.l2Rate):0;};
  const l2Rate=mtdGsv?sumD(d=>gsvOf(d)*l2Of(d))/mtdGsv:0;
  const profit=mtdGsv*l2Rate;
  const curL2=curGsv?(curDays.reduce((a,d)=>a+gsvOf(d)*l2Of(d),0)/curGsv):0;
  const preL2=preGsv?(prevDays.reduce((a,d)=>a+gsvOf(d)*l2Of(d),0)/preGsv):0;
  const outMap={'小红书':'小红书','B站':'B站','微博':'微博','腾讯UD':'腾讯'};
  const outCost={},outGsv={};
  Object.keys(outMap).forEach(name=>{outCost[name]=0;outGsv[name]=0;});
  mds.forEach(d=>{const r=D.ch_spend[d]||{};Object.entries(outMap).forEach(([name,ch])=>{const x=r[ch];if(x){outCost[name]+=num(x.cost);outGsv[name]+=num(x.gsv);}});});
  const outTotalCost=Object.values(outCost).reduce((a,b)=>a+b,0);
  const outTotalGsv=Object.values(outGsv).reduce((a,b)=>a+b,0);
  const promo=D.shop_promo||{};
  const spCost=k=>mds.reduce((a,d)=>a+num(promo[d]&&promo[d][k]),0);
  const stCost=spCost('站内总费用'), stDeal=spCost('站内总成交');
  const totalCost=stCost+outTotalCost, totalGsv=mtdGsv;
  const freeOf=d=>{const r=sr[d];if(r&&num(r.freeGsv))return num(r.freeGsv);
    return gsvOf(d)-num((D.shop[d]||{})['直通车总成交'])-num((D.shop[d]||{})['引力成交'])-num((D.shop[d]||{})['全站成交']);};
  const curFree=sumD(freeOf,curDays), preFree=sumD(freeOf,prevDays);
  const roiOf=ds=>{const c=ds.reduce((a,d)=>a+num((D.shop_promo[d]||{})['站内总费用'])+Object.values(D.ch_spend[d]||{}).reduce((x,y)=>x+num(y.cost),0),0);
    return c?sumD(gsvOf,ds)/c:0;};
  const lines=[];
  const b=(v)=>`<b class="hl">${v}</b>`;
  lines.push(`本月猫红总GSV目标：${b(fmtW(t.gsv))}，截至${day}号实际完成：${b(fmtW(mtdGsv))}，完成率：${b(pct(t.gsv?mtdGsv/t.gsv:0))}，距离目标差值 ${b(fmtW(Math.max(0,t.gsv-mtdGsv)))}`);
  lines.push(`猫红L2利润目标：${b(pct(t.l2))}，截至${day}号实际完成 ${b(pct(l2Rate))}，完成率：${b(pct(t.l2?l2Rate/t.l2:0))}，距离目标差值：${b(pct(Math.max(0,t.l2-l2Rate)))}（L2毛利 ¥${fmt0(profit)} / GSV ¥${fmt0(mtdGsv)}）`);
  lines.push(`${lastLabel}猫红总GSV ${b(fmtW(curGsv))}，对比${prevLabel} ${b(opsDeltaW(curGsv,preGsv))}`);
  lines.push(`L2净利润 ${b(fmtW(curGsv*curL2))}（按店铺日报日级L2毛利率×GSV加权估算）；L2净利润率 ${b(pct(curL2))}，对比${prevLabel} ${b(opsPp(curL2,preL2))}【仓库物流费率按5%统计】`);
  lines.push(`红书+站内+免费GSV ${b(fmtW(curFree))}，对比${prevLabel} ${b(opsDeltaW(curFree,preFree))}`);
  lines.push(`推广费比 ${b(pct(totalGsv?totalCost/totalGsv:0))}；ROI ${b((totalGsv/(totalCost||1)).toFixed(2))}，${lastLabel}ROI ${b(roiOf(curDays).toFixed(2))}，对比${prevLabel} ${b(opsDelta(roiOf(curDays),roiOf(prevDays),'',2))}`);
  lines.push(`品牌词访客 ${b(fmt0(sumField(curDays,'品牌词访客')))}，对比${prevLabel} ${b(opsDelta(sumField(curDays,'品牌词访客'),sumField(prevDays,'品牌词访客'),'个',0))}；成交额 ${b(fmtW(sumField(curDays,'品牌词成交')))}，对比${prevLabel} ${b(opsDeltaW(sumField(curDays,'品牌词成交'),sumField(prevDays,'品牌词成交')))}`);
  lines.push(`品类词访客 ${b(fmt0(sumField(curDays,'品类词访客')))}，对比${prevLabel} ${b(opsDelta(sumField(curDays,'品类词访客'),sumField(prevDays,'品类词访客'),'个',0))}；成交额 ${b(fmtW(sumField(curDays,'品类成交')))}，对比${prevLabel} ${b(opsDeltaW(sumField(curDays,'品类成交'),sumField(prevDays,'品类成交')))}`);
  lines.push('<b>优化动作：</b>');
  lines.push(`1、搜索整体访客由 ${fmt0(sumField(prevDays,'品牌词访客')+sumField(prevDays,'品类词访客'))} 变为 ${fmt0(sumField(curDays,'品牌词访客')+sumField(curDays,'品类词访客'))}，成交由 ${fmtW(sumField(prevDays,'品牌词成交')+sumField(prevDays,'品类成交'))} 变为 ${fmtW(sumField(curDays,'品牌词成交')+sumField(curDays,'品类成交'))}。后续巩固品牌词转化，重点优化品类词转化效率。`);
  const outTgt=Object.values(t.out).reduce((a,x)=>a+x.cost,0);
  const low=Object.keys(outMap).filter(name=>t.out[name]&&outCost[name]&&outGsv[name]/outCost[name]<t.out[name].roi);
  lines.push(`2、站外目标消耗 ${fmtW(outTgt)}，截至${day}号累计 ${fmtW(outTotalCost)}，进度 ${pct(outTgt?outTotalCost/outTgt:0)}；整体 ROI ${(outTotalGsv/(outTotalCost||1)).toFixed(2)}。${low.length?`${low.join('、')}低于目标 ROI，优先优化素材与人群定向。`:'各渠道 ROI 达到目标。'}`);
  lines.push(`3、站内本月累计消耗 ${fmtW(stCost)}、累计投产 ${(stDeal/(stCost||1)).toFixed(2)}，目标 ROI ${t.stationRoi||'—'}。${t.stationRoi&&stDeal/(stCost||1)<t.stationRoi?'当前仍低于目标，稳定后逐步放大主推产品消耗。':'当前达到目标区间，可稳步放量。'}`);
  lines.push('<b>站外各渠道消耗</b>');
  Object.keys(outMap).forEach(name=>{
    const tt=t.out[name]||{cost:0,roi:0};
    lines.push(`${name}本月目标消耗：${fmtW(tt.cost)}，目标ROI：${tt.roi.toFixed(2)}，截至${day}日折后总消耗：${fmtW(outCost[name])}；折后总ROI：${(outGsv[name]/(outCost[name]||1)).toFixed(2)}`);
  });
  lines.push(`站外合计本月目标消耗：${fmtW(outTgt)}，目标ROI：${outTgt?(Object.values(t.out).reduce((a,x)=>a+x.cost*x.roi,0)/outTgt).toFixed(2):'—'}，截至${day}日折后总消耗：${fmtW(outTotalCost)}；折后总ROI：${(outTotalGsv/(outTotalCost||1)).toFixed(2)}`);
  lines.push('<b>站内各工具消耗：</b>');
  [['直通车','直通车费用','直通车成交'],['魔方','引力费用','引力成交'],['全站标准计划','全站费用','全站成交'],['超级短视频','短视频费用','短视频成交']].forEach(([name,ck,gk])=>{
    const cc=spCost(ck), gg=spCost(gk);
    lines.push(`${name}：本月总消耗：${fmtW(cc)}；折后总ROI：${(gg/(cc||1)).toFixed(2)}`);
  });
  lines.push(`站内本月总消耗 ${fmtW(stCost)}；总投产 ${(stDeal/(stCost||1)).toFixed(2)}`);
  lines.push(`${lastLabel}汇总推广费率：${pct(totalGsv?totalCost/totalGsv:0)}`);
  const kindName={daily:'日报',weekly:'周报',monthly:'月报'}[kind]||'日报';
  const title=`【${kind==='daily'?`${+ym.slice(5,7)}月${day}日`:kind==='weekly'?`${ws}~${end}`:`${+ym.slice(0,4)}年${+ym.slice(5,7)}月`}】猫红运营${kindName}`;
  const sub=`${label} · 数据截至 ${end} · 来源：店铺日报（GSV/L2/站内站外）/ 单品监控（搜索词）`;
  const html=`<div class="rp-doc-h">${esc(title)}</div><div class="rp-doc-sub">${esc(sub)}</div>`+lines.map(x=>`<p>${x}</p>`).join('');
  return {title,sub,html,text:[title,sub].concat(lines.map(x=>String(x).replace(/<[^>]+>/g,''))).join('\n')};
}
/* 长期协作周报模板：按本地《EHD猫红周报（26年11.28-12.4）》结构自动取数。
   周周期固定为周六~周五，对比上一个周六~周五；源表缺失字段保留“—”，不臆造。 */
function weeklyTemplateDoc(end){
  if(!end||!D.shop[end]) return null;
  const ym=end.slice(0,7), day=+end.slice(8,10);
  const monthDays=new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate();
  const timePct=Math.min(1,day/monthDays);
  const ws=satWeekStart(end), we=satWeekEnd(end), pws=addDays(ws,-7), pwe=addDays(ws,-1);
  const daysBetween=(a,b)=>Object.keys(D.shop).filter(d=>d>=a&&d<=b).sort();
  const cur=daysBetween(ws,end), prev=daysBetween(pws,pwe), mtd=daysBetween(ym+'-01',end);
  const sh=D.shop||{}, sr=D.shop_report||{}, sp=D.shop_promo||{}, cs=D.ch_spend||{};
  const gsvOf=d=>{const r=sr[d];return r&&num(r.GSV)?num(r.GSV):num((sh[d]||{}).GSV);};
  const sum=(ds,fn)=>ds.reduce((a,d)=>a+num(fn(d)),0);
  const sf=(ds,k)=>sum(ds,d=>(sh[d]||{})[k]);
  const div=(a,b)=>b?a/b:0;
  const wRate=(ds,vk,rk)=>div(sum(ds,d=>num((sh[d]||{})[vk])*num((sh[d]||{})[rk])),sum(ds,d=>num((sh[d]||{})[vk])));
  const offDealOf=d=>Object.values((cs[d]||{})).reduce((a,x)=>a+num(x&&x.gsv),0);
  const freeOf=d=>{const r=sr[d];if(r&&num(r.freeGsv))return num(r.freeGsv);const x=sh[d]||{};return Math.max(0,gsvOf(d)-num(x['直通车总成交'])-num(x['引力成交'])-num(x['全站成交'])-offDealOf(d));};
  const shopAgg=(ds)=>{
    const gsv=sum(ds,gsvOf), visitors=sf(ds,'商品访客'), payers=sf(ds,'支付买家数'), gmv=sf(ds,'GMV');
    const brandV=sf(ds,'品牌词访客'), brandG=sf(ds,'品牌词成交'), catV=sf(ds,'品类词访客'), catG=sf(ds,'品类成交');
    const free=sum(ds,freeOf), refund=sf(ds,'退款金额');
    const l2=gsv?sum(ds,d=>gsvOf(d)*num((sr[d]||{}).l2Rate))/gsv:0;
    return {gsv,visitors,payers,gmv,cvr:div(payers,visitors),aov:div(gmv,payers),brandV,brandG,
      brandCvr:wRate(ds,'品牌词访客','品牌词转化'),catV,catG,catCvr:wRate(ds,'品类词访客','品类转化'),
      freeRate:div(free,gsv),refundRate:div(refund,gmv),l2};
  };
  const c=shopAgg(cur), p=shopAgg(prev);
  const stAgg=ds=>{let cost=0,deal=0;ds.forEach(d=>{cost+=num((sp[d]||{})['站内总费用']);deal+=num((sp[d]||{})['站内总成交']);});return {cost,deal,roi:div(deal,cost)};};
  const stC=stAgg(cur), stP=stAgg(prev), stM=stAgg(mtd);
  const chKey={'小红书':'小红书','腾讯UD':'腾讯','微博':'微博','B站':'B站','抖音UD':'抖音UD'};
  const chAgg=(ds,name)=>{let cost=0,deal=0;ds.forEach(d=>{const x=(cs[d]||{})[chKey[name]]||{};cost+=num(x.cost);deal+=num(x.gsv);});return {cost,deal,roi:div(deal,cost)};};
  const t=OPS_TARGETS[ym]||{gsv:0,l2:0,stationRoi:2.3,out:{}};
  const outNames=['小红书','腾讯UD','微博','B站'], mtdGsv=sum(mtd,gsvOf);
  const outM={},outC={},outP={};
  outNames.forEach(n=>{outM[n]=chAgg(mtd,n);outC[n]=chAgg(cur,n);outP[n]=chAgg(prev,n);});
  const dyM=chAgg(mtd,'抖音UD'), dyTarget={cost:30000,roi:2.17}; // 抖音UD目标沿用长期周报表
  const outCostMtd=outNames.reduce((a,n)=>a+outM[n].cost,0)+dyM.cost;
  const outGsvMtd=outNames.reduce((a,n)=>a+outM[n].deal,0)+dyM.deal;
  const totalCostMtd=stM.cost+outCostMtd, feeMtd=div(totalCostMtd,mtdGsv);
  const remain=Math.max(0,monthDays-day), dailyNeed=remain?Math.max(0,t.gsv-mtdGsv)/remain:0;
  const freeTarget=0.21;
  const lines=[],plain=[],strategy=[];
  const strip=x=>String(x||'').replace(/<[^>]+>/g,'');
  const add=(html,text)=>{lines.push(html);plain.push(text===undefined?strip(html):text);};
  const addP=(text)=>add('<p>'+text+'</p>',strip(text));
  const addAction=(text)=>{strategy.push(text);addP('<b>优化动作：</b>'+text);};
  const md=s=>{const a=s.slice(5).split('-');return `${+a[0]}.${+a[1]}`;};
  const title=`EHD猫红周报（${ym.slice(2,4)}年${md(ws)}-${md(end)}）`;
  const sub=`周期 ${ws} ~ ${end}（周六~周五）· 对比 ${pws} ~ ${pwe} · 数据截至 ${end} · 结构参考《EHD猫红周报（26年11.28-12.4）》`;
  add(`<div class="rp-doc-h">${esc(title)}</div>`,title);
  add(`<div class="rp-doc-sub">${esc(sub)}</div>`,sub);

  add('<h3>12月猫红目标进度</h3>');
  // 插入长期周报中的「渠道目标进度表」：目标 / 截止完成 / 完成进度三行，可复制到飞书/表格
  const freeMtd=sum(mtd,freeOf);
  const outTgtSum=Object.values(t.out||{}).reduce((a,x)=>a+num(x&&x.cost),0);
  const totalCostTgt=Math.max(0,num(t.gsv)*num(t.feeRate));
  const stationCostTgt=Math.max(0,totalCostTgt-outTgtSum-num(dyTarget.cost));
  const stationDealTgt=stationCostTgt*num(t.stationRoi);
  const formatROI=v=>num(v).toFixed(2);
  const mkCol=(g,s,tv,av,fmt,inv)=>({g,s,tv,av,fmt,inv:!!inv});
  const redT=(t.out||{})['小红书']||{cost:0,roi:0}, bT=(t.out||{})['B站']||{cost:0,roi:0};
  const wbT=(t.out||{})['微博']||{cost:0,roi:0}, txT=(t.out||{})['腾讯UD']||{cost:0,roi:0};
  const cols=[
    mkCol('合计费用','合计费用',totalCostTgt,totalCostMtd,fmtW),
    mkCol('合计成交','合计成交',num(t.gsv),mtdGsv,fmtW),
    mkCol('整体费比','整体费比',num(t.feeRate),feeMtd,pct,true),
    mkCol('免费','免费成交',num(t.gsv)*freeTarget,freeMtd,fmtW),
    mkCol('免费','免费成交占比',freeTarget,div(freeMtd,mtdGsv),pct),
    mkCol('站内付费','天猫-总消耗',stationCostTgt,stM.cost,fmtW),
    mkCol('站内付费','天猫付费-总成交',stationDealTgt,stM.deal,fmtW),
    mkCol('站内付费','天猫-总投产',num(t.stationRoi),stM.roi,formatROI),
    mkCol('小红书渠道','商销消耗',num(redT.cost),outM['小红书'].cost,fmtW),
    mkCol('小红书渠道','商销成交',num(redT.cost)*num(redT.roi),outM['小红书'].deal,fmtW),
    mkCol('小红书渠道','商销ROI',num(redT.roi),outM['小红书'].roi,formatROI),
    mkCol('小红书渠道','小红书种草',150000,null,fmtW),
    mkCol('小红书渠道','小红书-总成交',num(redT.cost)*num(redT.roi),outM['小红书'].deal,fmtW),
    mkCol('B站','B站-总消耗',num(bT.cost),outM['B站'].cost,fmtW),
    mkCol('B站','B站-总成交',num(bT.cost)*num(bT.roi),outM['B站'].deal,fmtW),
    mkCol('B站','B站-总投产',num(bT.roi),outM['B站'].roi,formatROI),
    mkCol('抖音UD','UD-【总费用-折后】',num(dyTarget.cost),dyM.cost,fmtW),
    mkCol('抖音UD','UD-【总成交】',num(dyTarget.cost)*num(dyTarget.roi),dyM.deal,fmtW),
    mkCol('抖音UD','UD-【总ROI-折后】',num(dyTarget.roi),dyM.roi,formatROI),
    mkCol('微博','微博总消耗',num(wbT.cost),outM['微博'].cost,fmtW),
    mkCol('微博','微博总成交',num(wbT.cost)*num(wbT.roi),outM['微博'].deal,fmtW),
    mkCol('微博','微博-【总ROI】',num(wbT.roi),outM['微博'].roi,formatROI),
    mkCol('腾讯','腾讯UD-【总费用-折后】',num(txT.cost),outM['腾讯UD'].cost,fmtW),
    mkCol('腾讯','腾讯UD-【总成交】',num(txT.cost)*num(txT.roi),outM['腾讯UD'].deal,fmtW),
    mkCol('腾讯','腾讯UD-【总ROI-折后】',num(txT.roi),outM['腾讯UD'].roi,formatROI)
  ];
  const groups=[];
  cols.forEach((x,i)=>{const last=groups[groups.length-1];if(last&&last.g===x.g)last.n++;else groups.push({g:x.g,start:i,n:1});});
  const cellTarget=x=>x.fmt(x.tv), cellActual=x=>x.av===null||x.av===undefined?'—':x.fmt(x.av);
  const cellProgress=x=>!x.tv?'—':(x.inv?(x.av?pct(div(x.tv,x.av)):'—'):pct(div(x.av||0,x.tv)));
  let tw='<table class="wide-table flow-table weekly-channel-table"><thead>';
  tw+='<tr><th rowspan="2">渠道</th>'+groups.map(g=>`<th colspan="${g.n}">${esc(g.g)}</th>`).join('')+'</tr><tr>'+cols.map(x=>`<th>${esc(x.s)}</th>`).join('')+'</tr></thead><tbody>';
  tw+=`<tr><td rowspan="3">全店</td><td>12月目标</td>${cols.map(x=>`<td>${esc(x.fmt(x.tv))}</td>`).join('')}</tr>`;
  tw+=`<tr><td>截止${day}号完成</td>${cols.map(x=>`<td>${esc(x.av==null?'—':x.fmt(x.av))}</td>`).join('')}</tr>`;
  tw+=`<tr><td>完成进度</td>${cols.map(x=>`<td>${esc(cellProgress(x))}</td>`).join('')}</tr></tbody></table>`;
  const txtHead=['渠道','时间'].concat(cols.map(x=>x.s)).join('\t');
  const txtRows=[
    ['全店','12月目标'].concat(cols.map(x=>x.fmt(x.tv))).join('\t'),
    ['全店',`截止${day}号完成`].concat(cols.map(x=>x.av==null?'—':x.fmt(x.av))).join('\t'),
    ['全店','完成进度'].concat(cols.map(cellProgress)).join('\t')
  ];
  add(tw,[txtHead].concat(txtRows).join('\n'));
  const gsvPace=t.gsv?div(mtdGsv,t.gsv):0, gapPp=(gsvPace-timePct)*100;
  addP(`截至${day}号，猫红总成交GSV ${fmtW(mtdGsv)}，目标 ${fmtW(t.gsv)}，完成 ${pct(gsvPace)}，时间进度 ${pct(timePct)}；总消耗 ${fmtW(totalCostMtd)}，整体费比 ${pct(feeMtd)}；剩余 ${remain} 天，日均需 ${fmtW(dailyNeed)}。`);
  addP(`总结：GSV进度${gapPp>=0?'领先':'落后'}时间进度 ${Math.abs(gapPp).toFixed(1)} 个百分点；站外累计消耗 ${fmtW(outCostMtd)}、成交 ${fmtW(outGsvMtd)}、整体ROI ${(outGsvMtd/(outCostMtd||1)).toFixed(2)}；站内本月投产 ${(stM.deal/(stM.cost||1)).toFixed(2)}。`);
  const freeGap=(c.freeRate-freeTarget)*100, stGap=stC.roi-(t.stationRoi||0);
  const lowOut=outNames.filter(n=>t.out[n]&&outC[n].roi<t.out[n].roi);
  addP(`分渠道：免费GSV占比 ${pct(c.freeRate)}（目标 ${pct(freeTarget)}，${freeGap>=0?'高于':'低于'}目标 ${Math.abs(freeGap).toFixed(1)} 个点）；站内本周投产 ${stC.roi.toFixed(2)}（目标 ${(t.stationRoi||0).toFixed(2)}，${stGap>=0?'达标':'未达'}）；${lowOut.length?`${lowOut.join('、')}低于目标ROI，优先优化素材与人群定向。`:'各站外渠道ROI达到目标。'}`);

  add('<h3>1.1 天猫</h3>');
  add('<h4>1.1.1 店铺情况</h4>');
  addP(`本周GSV ${fmtW(c.gsv)}，对比上周 ${opsDeltaW(c.gsv,p.gsv)}；访客 ${fmt0(c.visitors)}（${opsDelta(c.visitors,p.visitors,'',0)}），客单价 ¥${c.aov.toFixed(2)}（${opsDelta(c.aov,p.aov,'',2)}），支付转化率 ${pct(c.cvr)}（${opsPp(c.cvr,p.cvr)}），退款率 ${pct(c.refundRate)}。`);
  addP(`搜索端：品牌词访客 ${fmt0(c.brandV)}（${opsDelta(c.brandV,p.brandV,'个',0)}）、成交 ${fmtW(c.brandG)}、转化率 ${pct(c.brandCvr)}（${opsPp(c.brandCvr,p.brandCvr)}）；品类词访客 ${fmt0(c.catV)}（${opsDelta(c.catV,p.catV,'个',0)}）、成交 ${fmtW(c.catG)}、转化率 ${pct(c.catCvr)}（${opsPp(c.catCvr,p.catCvr)}）。`);
  addP(`利润与结构：L2利润率 ${pct(c.l2)}（${opsPp(c.l2,p.l2)}），免费GSV占比 ${pct(c.freeRate)}（${opsPp(c.freeRate,p.freeRate)}），主链接类目排名 —（源表未提供自动字段）。`);
  addAction(`搜索整体访客 ${fmt0(p.brandV+p.catV)}→${fmt0(c.brandV+c.catV)}、成交 ${fmtW(p.brandG+p.catG)}→${fmtW(c.brandG+c.catG)}；${c.cvr>=p.cvr?'转化率改善，继续用搜索端免费流量做增量防守':'转化率下滑，优先补评价/问大家并优化主图卖点'}；${c.freeRate>=p.freeRate?'免费占比提升，维持当前流量结构':'免费占比下降，检查推荐流量与搜索词承接'}。`);

  add('<h4>1.1.2 核心单品分析</h4>');
  const featured=['防脱防断洗发水','蓬松防脱洗发水','滚珠精华','去屑防脱洗发水','牙粉','二硫化硒洗发水'];
  const productEntry=(name)=>{
    const list=Object.values(D.products||{}).filter(x=>x&&x.name);
    const keys=name==='滚珠精华'?['滚珠精华','防脱滚珠精华']:[name];
    let cand=list.filter(x=>keys.some(k=>x.name.indexOf(k)>=0));
    if(!cand.length) return null;
    const score=x=>(x.name===name?100:0)+(x.name.indexOf('汇总')>=0?30:0)+((x.name.indexOf('主链接')>=0||x.name.indexOf('-主链')>=0)?20:0)-(x.name.indexOf('副')>=0?20:0);
    cand.sort((a,b)=>score(b)-score(a));
    return cand[0];
  };
  const prodAgg=(name,ds)=>{
    const pr=(D.prod_report||{})[name]||{}, prd=pr.daily||{};
    const prSum=k=>sum(ds,d=>num((prd[d]||{})[k]));
    const pe=productEntry(name), pd=(pe&&pe.daily)||{};
    let vis=0,payers=0,gmv=0,refund=0,brandV=0,brandG=0,catV=0,catG=0,brandW=0,catW=0,stCost=0,stDeal=0;
    ds.forEach(d=>{
      const r=pd[d]||{};
      vis+=num(r['商品访客']);payers+=num(r['支付买家数']);gmv+=num(r['GMV']);refund+=num(r['退款金额']);
      brandV+=num(r['品牌词访客']);brandG+=num(r['品牌词成交']);brandW+=num(r['品牌词访客'])*num(r['品牌词转化']);
      catV+=num(r['品类词访客']);catG+=num(r['品类成交']);catW+=num(r['品类词访客'])*num(r['品类转化']);
      stCost+=num(r['直通车费用'])+num(r['引力费用'])+num(r['全站费用']);
      stDeal+=num(r['直通车成交'])+num(r['引力成交'])+num(r['全站成交']);
    });
    const gsv=prSum('gsv'), station=prSum('station'), offstation=prSum('offstation'), promoFee=prSum('promoFee');
    return {gsv,station,offstation,promoFee,feeRate:div(promoFee,gsv),freeRate:div(Math.max(0,gsv-station-offstation),gsv),
      offRate:div(offstation,gsv),vis,payers,aov:div(gmv,payers),cvr:div(payers,vis),refundRate:div(refund,gmv),
      brandV,brandG,brandCvr:div(brandW,brandV),catV,catG,catCvr:div(catW,catV),stCost,stDeal,stRoi:div(stDeal,stCost),stFee:div(stCost,gsv)};
  };
  const prodActions=(a,b,target,progress)=>{
    const out=[];
    if(target&&progress<timePct-0.03) out.push(`月进度 ${pct(progress)} 落后时间进度 ${pct(timePct)}，优先把预算集中到ROI达标的投放计划`);
    else out.push(`月进度 ${pct(progress)} 基本跟上时间进度，维持主推计划稳定放量`);
    out.push(a.gsv<b.gsv?`本周GSV环比${opsDeltaW(a.gsv,b.gsv)}，先复盘访客与转化率下滑渠道`:`本周GSV环比${opsDeltaW(a.gsv,b.gsv)}，复制本周高转化素材继续放量`);
    if(a.brandCvr<b.brandCvr||a.catCvr<b.catCvr) out.push(`搜索词转化走弱（品牌词${opsPp(a.brandCvr,b.brandCvr)}、品类词${opsPp(a.catCvr,b.catCvr)}），补充五化评价与问大家并优化主图卖点`);
    if(a.feeRate>0.4) out.push(`整体推广费率 ${pct(a.feeRate)} 高于40%目标，压降低投产计划，保ROI后再放量`);
    else if(a.stRoi&&a.stRoi<2.3) out.push(`站内ROI ${a.stRoi.toFixed(2)} 低于2.3，先调人群与出价，暂缓加预算`);
    return out.slice(0,3);
  };
  featured.forEach(name=>{
    const targetT=(((D.product_targets||{}).months||{})[ym]||{})[name]||0;
    const prDaily=(((D.prod_report||{})[name]||{}).daily)||{};
    const mtdG=sum(mtd,d=>num((prDaily[d]||{}).gsv));
    const a=prodAgg(name,cur), b=prodAgg(name,prev), progress=div(mtdG,targetT);
    const detail=`猫红总目标 ${targetT?fmtW(targetT):'—'}，截至${day}号GSV ${fmtW(mtdG)}，完成 ${targetT?pct(progress):'—'}，时间进度 ${pct(timePct)}；本周GSV ${fmtW(a.gsv)}（${opsDeltaW(a.gsv,b.gsv)}），访客 ${fmt0(a.vis)}，客单 ¥${a.aov.toFixed(2)}，支付转化 ${pct(a.cvr)}，退款率 ${pct(a.refundRate)}；品牌词访客 ${fmt0(a.brandV)}/转化 ${pct(a.brandCvr)}，品类词访客 ${fmt0(a.catV)}/转化 ${pct(a.catCvr)}；站内费比 ${pct(a.stFee)}，站外付费GSV占比 ${pct(a.offRate)}，整体推广费率 ${pct(a.feeRate)}；类目排名 —。`;
    add(`<p><b>${esc(name)}</b>：${esc(detail)}</p>`,`${name}：${detail}`);
    prodActions(a,b,targetT,progress).forEach(addAction);
  });

  const chTitle={'小红书':'1.2 小红书','腾讯UD':'1.3 腾讯UD','微博':'1.4 微博','B站':'1.5 B站'};
  outNames.forEach(n=>{
    const cc=outC[n], pp=outP[n], mm=outM[n], tt=(t.out||{})[n]||{cost:0,roi:0};
    const prog=tt.cost?div(mm.cost,tt.cost):0, notes=[];
    if(tt.roi&&cc.roi<tt.roi) notes.push(`ROI ${cc.roi.toFixed(2)}低于目标 ${tt.roi.toFixed(2)}，清理低效素材与人群`);
    if(tt.cost&&prog<timePct-0.05) notes.push(`消耗进度 ${pct(prog)}落后时间进度 ${pct(timePct)}，素材审核恢复后按日递增`);
    if(!notes.length) notes.push('保持高ROI计划预算稳定，复制跑量素材继续放量');
    add(`<h4>${chTitle[n]}</h4>`);
    addP(`${n}：本周消耗 ${fmtW(cc.cost)}、成交 ${fmtW(cc.deal)}、ROI ${cc.roi.toFixed(2)}（上周 ${pp.roi.toFixed(2)}）；本月消耗 ${fmtW(mm.cost)}，进度 ${pct(prog)}，目标ROI ${tt.roi?tt.roi.toFixed(2):'—'}。${notes.join('；')}。`);
    addAction(notes.join('；')+'。');
  });
  add('<h3>2. 内容 / 3. 活动CRM / 4. 直播 / 5. 客服</h3>');
  addP('以上模块沿用长期周报原结构，源表暂未提供自动字段，保留在飞书周报中手工补充；本模板已自动覆盖目标进度、天猫店铺、核心单品、站外渠道、优化动作与策略。');
  const html=lines.join('');
  return {title,sub,html,text:plain.join('\n'),strategy};
}
function prevMonth(ym){const y=+ym.slice(0,4),m=+ym.slice(5,7);const py=m===1?y-1:y,pm=m===1?12:m-1;return `${py}-${String(pm).padStart(2,'0')}`;}
function opsDailyDoc(date){ return opsReportDoc('daily',date); }
/* 单品日报：文案版，参考 ecom-data-app 报表看板 */
function prodDayMove(cur,prev){
  if(!prev) return {html:'（前一日无数据）',text:'（前一日无数据）'};
  const d=(cur-prev)/prev, up=d>=0, t=(up?'上涨 ':'下滑 ')+(Math.abs(d)*100).toFixed(1)+'%';
  return {html:`<b class="${up?'up':'down'}">${t}</b>`,text:t};
}
function prodDayDoc(pid,date){
  const p=(D.products||{})[pid]; if(!p||!date) return null;
  const daily=p.daily||{}, prev=addDays(date,-1), c=daily[date], q=daily[prev]||{};
  if(!c) return null;
  const paras=[], texts=[];
  const push=(html,text)=>{paras.push(html);texts.push(text);};
  const g=prodDayMove(num(c.GSV),num(q.GSV));
  push(`猫红单品GSV <b class="hl">¥${fmt0(c.GSV)}</b>，环比前一日 ${g.html}。`,`猫红单品GSV ¥${fmt0(c.GSV)}，环比前一日 ${g.text}。`);
  const cCost=num(c['直通车费用'])+num(c['引力费用'])+num(c['全站费用']);
  const pCost=num(q['直通车费用'])+num(q['引力费用'])+num(q['全站费用']);
  const cDeal=num(c['直通车成交'])+num(c['引力成交'])+num(c['全站成交']);
  const pDeal=num(q['直通车成交'])+num(q['引力成交'])+num(q['全站成交']);
  if(cCost||pCost||cDeal||pDeal){
    const tc=prodDayMove(cCost,pCost), roiC=cCost?cDeal/cCost:0, roiP=pCost?pDeal/pCost:0, up=roiC>=roiP;
    push(`站内推广消耗 <b class="hl">¥${fmt0(cCost)}</b>，环比 ${tc.html}；ROI 由 <b>${roiP.toFixed(2)}</b> ${up?'增至':'降至'} <b class="${up?'up':'down'}">${roiC.toFixed(2)}</b>。`,
      `站内推广消耗 ¥${fmt0(cCost)}，环比 ${tc.text}；ROI 由 ${roiP.toFixed(2)} ${up?'增至':'降至'} ${roiC.toFixed(2)}。`);
  }
  if(num(c['品牌词访客'])||num(c['品牌词成交'])||num(c['品类词访客'])||num(c['品类成交'])){
    push(`品牌词：访客 <b>${fmt0(c['品牌词访客'])}</b>、成交额 <b>¥${fmt0(c['品牌词成交'])}</b>；品类词：访客 <b>${fmt0(c['品类词访客'])}</b>、成交额 <b>¥${fmt0(c['品类成交'])}</b>。`,
      `品牌词：访客 ${fmt0(c['品牌词访客'])}、成交额 ¥${fmt0(c['品牌词成交'])}；品类词：访客 ${fmt0(c['品类词访客'])}、成交额 ¥${fmt0(c['品类成交'])}。`);
  }
  const chans=[['直通车','直通车费用','直通车成交'],['引力魔方','引力费用','引力成交'],['全站推广','全站费用','全站成交']];
  const parts=[];
  chans.forEach(([name,ck,gk])=>{
    const cc=num(c[ck]), cg=num(c[gk]), pc=num(q[ck]), pg=num(q[gk]);
    if(!cc&&!cg&&!pc&&!pg) return;
    const dc=prodDayMove(cc,pc), roiC=cc?cg/cc:0, roiP=pc?pg/pc:0, up=roiC>=roiP;
    parts.push(`${name} 消耗 <b>${fmt0(cc)}</b>（${dc.html}）· 成交 <b>¥${fmt0(cg)}</b> · ROI ${roiP.toFixed(2)} → <b class="${up?'up':'down'}">${roiC.toFixed(2)}</b>`);
  });
  if(parts.length) push(`各渠道消耗 &amp; ROI：${parts.join('；')}。`,`各渠道消耗 & ROI：${parts.map(x=>x.replace(/<[^>]+>/g,'')).join('；')}。`);
  const title=`【${+date.slice(5,7)}月${+date.slice(8,10)}日 · ${p.name}】销售概况`;
  const sub=`${date} · 前一日 ${prev}`;
  return {title,sub,html:`<div class="rp-doc-h">${esc(title)}</div><div class="rp-doc-sub">${esc(sub)}</div>`+paras.map(x=>`<p>${x}</p>`).join(''),text:[title,sub].concat(texts).join('\n')};
}
function renderProducts(){
  maybeLoadFullData();
  const st=R.products, ds=st.dates;
  const end=st.end||ds.slice(-1)[0]||'';
  const top=productTopAgg(ds,10,end);
  const topTot=top.reduce((a,x)=>a+x.gsv,0);
  const allCnt=(D.meta&&D.meta.prod_report_products)||Object.keys(D.prod_report||{}).length;
  let h=realtimeInterfaceCard('products')+`<div class="note"><b>${rangeLabel(st)}</b> · ${st.start} ~ ${st.end} · 猫红单品日报已合计 <b>${top.length}</b> 个商品（销售前十） · 当前范围 ${ds.length} 天</div>`;
  const targetMonth=(D.product_targets?.months||{})[end.slice(0,7)]||{};
  h+=sourceBar([
    ['猫红单品日报 · 数字序号产品 sheet','单品业绩 Top10（总成交GSV / 天猫GSV / 小红书GSV / 推广费率，按所选范围自动合计）',allCnt+' 个产品 · 日级'],
    ['目标进度表 · 合计成交行',`${+end.slice(5,7)}月单品月度目标与完成进度（当月1号至所选日期累计）`,Object.keys(targetMonth).length+' 个产品 · 月度目标'],
    ['EHD单品监控 · 单品分表','单品经营明细（按商品ID选择，逐日数据 + 范围汇总）',(D.meta.product_count||0)+' 个商品 · 不汇总']
  ]);
  h+=`<div class="card"><div class="card-head"><h2>单品业绩 Top10</h2><span class="hint">取数猫红单品日报 · 总成交GSV降序 · 推广费率取原表「推广费率」行；月度目标取「${+end.slice(5,7)}月目标进度表」合计成交行 · 进度按当月1-${+end.slice(8,10)}日累计${top.length?'':' · ⚠ 单品日报 GSV 最新回填至 '+prodReportCap()+'，所选范围暂无单品业绩'}</span></div>`;
  if(top.length){
    const targetSum=top.reduce((a,x)=>a+num(x.target),0), mtdSum=top.reduce((a,x)=>a+num(x.mtdGsv),0);
    h+='<div class="table-wrap"><table class="wide-table top-table"><thead><tr><th>序号</th><th>产品</th><th>总成交GSV</th><th>天猫GSV</th><th>小红书GSV</th><th>单品推广费率</th><th>月度目标</th><th>月累计GSV</th><th>完成进度</th><th>占比</th><th>有数天数</th></tr></thead><tbody>';
    top.forEach((x,i)=>{
      const pr=num(x.target)?num(x.progress):0;
      const cls=pr>=100?'over':(pr>=40?'':(pr>=20?'low':'gap'));
      h+=`<tr><td>${i+1}</td><td>${esc(x.name)}</td><td><b>¥${fmt0(x.gsv)}</b></td><td>¥${fmt0(x.tmall)}</td><td>¥${fmt0(x.red)}</td><td>${pct(x.promoRate)}</td><td>${x.target?`¥${fmtW(x.target)}`:'—'}</td><td>${x.target?`¥${fmt0(x.mtdGsv)}`:'—'}</td><td>${x.target?`<div class="target-bar"><div class="target-track"><i class="${cls}" style="width:${Math.max(2,Math.min(100,pr))}%"></i></div><span class="${cls}">${pr.toFixed(1)}%</span></div>`:'—'}</td><td><span class="bar"><i style="width:${topTot?Math.min(100,x.gsv/topTot*100):0}%"></i></span>${pct(topTot?x.gsv/topTot:0)}</td><td>${x.days}</td></tr>`;
    });
    const totalPr=targetSum?mtdSum/targetSum*100:0;
    const totalFee=top.reduce((a,x)=>a+x.promoFee,0);
    h+=`</tbody><tfoot><tr><td colspan="2">Top10 合计</td><td>¥${fmt0(topTot)}</td><td>¥${fmt0(top.reduce((a,x)=>a+x.tmall,0))}</td><td>¥${fmt0(top.reduce((a,x)=>a+x.red,0))}</td><td>${pct(topTot?totalFee/topTot:0)}</td><td>${targetSum?`¥${fmtW(targetSum)}`:'—'}</td><td>${targetSum?`¥${fmt0(mtdSum)}`:'—'}</td><td>${targetSum?totalPr.toFixed(1)+'%':'—'}</td><td>100%</td><td>—</td></tr></tfoot></table></div>`;
  }else h+='<div class="empty">该时间范围没有猫红单品日报数据</div>';
  h+='</div>';
  // 单品经营明细：来自「EHD单品监控」各单品分表（不汇总），按商品ID选择，跟随时间范围
  const prods=D.products||{};
  const pids=Object.keys(prods);
  const sq=String(productSearch||'').trim().toLowerCase();
  const matchPid=pid=>{const p=prods[pid]||{};return !sq||String(p.name||'').toLowerCase().includes(sq)||String(p.id||pid).toLowerCase().includes(sq);};
  const shownPids=pids.filter(matchPid);
  if(!pids.includes(curProduct)) curProduct=pids[0]||'';
  if(sq&&shownPids.length&&!shownPids.includes(curProduct)) curProduct=shownPids[0];
  const sel=prods[curProduct]||{name:'—',id:''};
  // 单品站内推广费统一口径：直通车费用 + 引力费用 + 全站费用；覆盖源表「站内总费用」（源表该字段常为 0）
  const rawDaily=sel.daily||{};
  const daily={};
  Object.keys(rawDaily).forEach(d=>{
    const r=Object.assign({},rawDaily[d]);
    r['站内总费用']=num(r['直通车费用'])+num(r['引力费用'])+num(r['全站费用']);
    daily[d]=r;
  });
  const pds2=ds.filter(d=>daily[d]);
  h+=`<div class="card"><div class="card-head"><h2>单品经营明细</h2><span class="hint">数据来自「EHD单品监控」单品分表（不汇总）· 站内推广费=直通车费用+引力费用+全站费用 · ${st.start} ~ ${st.end}</span></div>`;
  h+=`<div class="toolbar" style="margin-bottom:12px"><span class="hint">选择商品</span>`;
  h+=`<input id="productSearch" class="input product-search" type="text" value="${esc(productSearch||'')}" placeholder="搜索商品名称或 ID…" autocomplete="off">`;
  h+=`<select id="productPick" class="select">`;
  pids.forEach(pid=>{const p=prods[pid];h+=`<option value="${pid}" data-name="${esc(p.name||'')}" data-id="${esc(p.id||pid)}" ${matchPid(pid)?'':'hidden disabled'} ${pid===curProduct?'selected':''}>${esc(p.name)} · ID ${esc(pid)}</option>`;});
  h+=`</select><span class="spacer"></span><span class="hint" id="productSearchInfo">${sq?`匹配 ${shownPids.length} 个商品 · `:''}${pds2.length} 天有数据${sel.id?' · 商品ID '+esc(sel.id):''}</span></div>`;
  if(pds2.length){
    // 付费渠道对比：渠道为行、指标为列，避免横向滚动才能比较花费/ROI
    const rangeGsv=pds2.reduce((a,d)=>a+num(daily[d]&&daily[d].GSV),0);
    const defs=[
      ['直通车','直通车费用','直通车成交','直通车CPC'],
      ['引力魔方','引力费用','引力成交','引力CPC'],
      ['全站推广','全站费用','全站成交','全站CPC'],
      ['超级短视频','超级短视频费用','超级短视频成交','超级短视频CPC'],
      ['店铺直达','店铺直达费用','店铺直达成交','店铺直达CPC']
    ];
    const chRows=defs.map(([name,ck,dk,cpck])=>{
      let cost=0,deal=0,clicks=0,days=0;
      pds2.forEach(d=>{const r=daily[d]||{};const c=num(r[ck]);
        if(c>0)days++;cost+=c;deal+=num(r[dk]);
        const cpc=cpck?num(r[cpck]):0;if(c>0&&cpc>0)clicks+=c/cpc;});
      return {name,cost,deal,roi:cost?deal/cost:0,cpc:clicks?cost/clicks:0,days};
    });
    const allCost=chRows.reduce((a,r)=>a+r.cost,0);
    const stCost=chRows.slice(0,3).reduce((a,r)=>a+r.cost,0);
    const stDeal=chRows.slice(0,3).reduce((a,r)=>a+r.deal,0);
    chRows.push({name:'站内汇总',cost:stCost,deal:stDeal,roi:stCost?stDeal/stCost:0,cpc:0,
      days:pds2.filter(d=>['直通车费用','引力费用','全站费用'].reduce((a,k)=>a+num(daily[d][k]),0)>0).length});
    h+=`<div class="card" style="margin-top:12px"><div class="card-head"><h3>付费渠道对比</h3><span class="hint">当前范围汇总 · 渠道为行，纵向比较花费/成交/ROI/CPC/费比</span></div><div class="table-wrap"><table class="wide-table top-table"><thead><tr><th>渠道</th><th>花费</th><th>成交</th><th>ROI</th><th>CPC</th><th>花费/GSV</th><th>花费占比</th><th>有数天数</th></tr></thead><tbody>`;
    chRows.forEach(r=>{
      const feeRate=rangeGsv?r.cost/rangeGsv:0, share=allCost?r.cost/allCost:0;
      h+=`<tr><td><b>${esc(r.name)}</b></td><td>${r.cost?'¥'+fmt0(r.cost):'—'}</td><td>${r.deal?'¥'+fmt0(r.deal):'—'}</td><td>${r.cost?r.roi.toFixed(2):'—'}</td><td>${r.cpc?'¥'+r.cpc.toFixed(2):'—'}</td><td>${pct(feeRate)}</td><td>${pct(share)}</td><td>${r.days}</td></tr>`;
    });
    h+='</tbody></table></div></div>';
    // 逐日全指标明细：保留横向滚动，用于查看全部字段
    const cols=metricCols(daily,pds2,sel.metrics);
    h+='<div class="card" style="margin-top:12px"><div class="card-head"><h3>逐日全指标明细</h3><span class="hint">分组表头、横向滚动 · 上方「付费渠道对比」已竖排展示渠道数据</span></div></div>';
    h+='<div class="table-wrap"><table class="wide-table"><thead>';
    // 分组行
    h+='<tr><th rowspan="2">日期</th>';
    let grp='',cnt=0;
    cols.forEach(([g,k])=>{if(g!==grp){if(grp)h+=`<th colspan="${cnt}">${esc(grp)}</th>`;grp=g;cnt=1;}else cnt++;});
    if(grp)h+=`<th colspan="${cnt}">${esc(grp)}</th>`;
    h+='</tr><tr>'+cols.map(([g,k])=>`<th>${esc(k)}</th>`).join('')+'</tr></thead><tbody>';
    pds2.slice().reverse().slice(0,31).forEach(d=>{const r=daily[d];
      h+=`<tr><td>${d}</td>`+cols.map(([g,k])=>`<td>${fmtMetric(k,r[k])}</td>`).join('')+'</tr>';});
    h+='</tbody></table></div>';
    if(pds2.length>31) h+=`<div class="hint" style="margin-top:6px">仅显示最近 31 天，共 ${pds2.length} 天 · 共 ${cols.length} 项指标（含付费流量全部字段）</div>`;
    else h+=`<div class="hint" style="margin-top:6px">共 ${cols.length} 项指标（含付费流量全部字段）</div>`;
    // 范围汇总
    const sum=k=>pds2.reduce((a,d)=>a+num(daily[d][k]),0);
    const g=sum('GMV'), rf=sum('退款金额'), gsv=sum('GSV'), uv=sum('商品访客'), adf=sum('站内总费用');
    h+=`<div class="card" style="margin-top:12px;box-shadow:none"><h3>当前范围汇总（${rangeLabel(st)}）</h3><div class="grid grid-4">`;
    h+=`<div class="kpi"><div class="kpi-label">GMV</div><div class="kpi-value">¥${fmtW(g)}</div><div class="kpi-foot">${pds2.length} 天</div></div>`;
    h+=`<div class="kpi"><div class="kpi-label">净GSV</div><div class="kpi-value">¥${fmtW(gsv)}</div><div class="kpi-foot">退款 ¥${fmtW(rf)}</div></div>`;
    h+=`<div class="kpi"><div class="kpi-label">商品访客</div><div class="kpi-value">${fmtW(uv)}</div><div class="kpi-foot">支付买家 ${fmtW(sum('支付买家数'))}</div></div>`;
    h+=`<div class="kpi"><div class="kpi-label">站内推广费</div><div class="kpi-value">¥${fmtW(adf)}</div><div class="kpi-foot">费率 ${pct(g?adf/g:0)}</div></div>`;
    h+='</div></div>';
  }else h+=`<div class="empty">该商品在 ${st.start} ~ ${st.end} 没有数据（该商品数据覆盖 ${Object.keys(daily).sort()[0]||'—'} ~ ${Object.keys(daily).sort().slice(-1)[0]||'—'}）</div>`;
  h+='</div>';
  // 单品日报：文案版，按单品 + 日期查看
  const dayPids=pids.filter(pid=>Object.keys((prods[pid]||{}).daily||{}).length);
  const dsq=String(prodDaySearch||'').trim().toLowerCase();
  const dayMatch=pid=>{const p=prods[pid]||{};return !dsq||String(p.name||'').toLowerCase().includes(dsq)||String(p.id||pid).toLowerCase().includes(dsq);};
  const shownDayPids=dayPids.filter(dayMatch);
  if(!dayPids.includes(prodDaySel)) prodDaySel=dayPids[0]||'';
  if(dsq&&shownDayPids.length&&!shownDayPids.includes(prodDaySel)) prodDaySel=shownDayPids[0];
  const dayProd=prods[prodDaySel], dayDates=sortedDates((dayProd||{}).daily||{});
  if(!dayDates.includes(prodDayDate)) prodDayDate=dayDates.includes(curAnchor)?curAnchor:(dayDates[dayDates.length-1]||curAnchor);
  const dayDoc=prodDayDoc(prodDaySel,prodDayDate);
  prodDayText=dayDoc?dayDoc.text:'';
  h+='<div class="card" style="margin-top:16px"><div class="card-head"><h2>单品日报</h2><span class="hint">文案版 · 最新数据日 vs 前一天 · 数值取自「EHD单品监控」单品分表</span><span class="spacer"></span><button class="btn sm" id="prodDayCopy">⧉ 复制日报文案</button></div>';
  h+=`<div class="toolbar" style="margin-bottom:12px"><span class="hint">选择单品</span>`;
  h+=`<input id="prodDaySearch" class="input product-search" type="text" value="${esc(prodDaySearch||'')}" placeholder="搜索商品名称或 ID…" autocomplete="off">`;
  h+=`<select id="prodDaySel" class="select">`;
  dayPids.forEach(pid=>{const p=prods[pid];h+=`<option value="${pid}" data-name="${esc(p.name||'')}" data-id="${esc(p.id||pid)}" ${dayMatch(pid)?'':'hidden disabled'} ${pid===prodDaySel?'selected':''}>${esc(p.name)} · ID ${esc(pid)}</option>`;});
  h+=`</select><span class="hint">日期</span><input type="date" id="prodDayDate" class="input" value="${esc(prodDayDate)}"><span class="spacer"></span><span class="hint" id="prodDaySearchInfo">${dsq?`匹配 ${shownDayPids.length} 个商品 · `:''}${dayDates.length} 天有数据</span></div>`;
  h+=`<div class="rp-doc" id="prodDayDoc">${dayDoc?dayDoc.html:'<div class="empty">该单品该日暂无数据，换一个日期或单品试试。</div>'}</div></div>`;
  $('#page-products').innerHTML=h;
}
/* 商品搜索：只过滤下拉选项，不整页重渲染，保持输入框焦点。which='prodDay' 作用于单品日报，否则单品经营明细 */
function applyProductFilter(value,which){
  const isDay=which==='prodDay';
  if(isDay) prodDaySearch=String(value||''); else productSearch=String(value||'');
  const sq=(isDay?prodDaySearch:productSearch).trim().toLowerCase();
  const sel=$(isDay?'#prodDaySel':'#productPick');
  let shown=0, firstMatch=null;
  if(sel&&sel.options){
    Array.from(sel.options).forEach(o=>{
      const name=String(o.dataset&&o.dataset.name||'').toLowerCase();
      const id=String(o.dataset&&o.dataset.id||'').toLowerCase();
      const hit=!sq||name.includes(sq)||id.includes(sq);
      o.hidden=!hit; o.disabled=!hit;
      if(o.style) o.style.display=hit?'':'none';
      if(hit){shown++;if(!firstMatch)firstMatch=o;}
    });
  }
  const info=$(isDay?'#prodDaySearchInfo':'#productSearchInfo');
  if(info){
    const base=info.dataset.base||(()=>{const t=info.textContent||'';info.dataset.base=t.replace(/^匹配 \d+ 个商品 · /,'');return info.dataset.base;})();
    info.textContent=(sq?`匹配 ${shown} 个商品 · `: '')+base;
  }
}
function renderTraffic(){
  const st=R.overview||{}, ds=shopDates(st.dates);
  const s=k=>sum(ds,k);
  const visitors=s('商品访客'), buyers=s('支付买家数'), adds=s('加购人数'), gmv=s('GMV'), gsv=s('GSV');
  const brandV=s('品牌词访客'), catV=s('品类词访客'), searchV=s('搜索访客');
  const cvr=visitors?buyers/visitors:0, addRate=visitors?adds/visitors:0;
  // 直通车访客：原表无直接字段，按「直通车费用 / 直通车CPC-平均点击花费」折算点击访客。
  const ztVisits=d=>{const r=D.shop[d]||{},cpc=num(r['直通车CPC-平均点击花费']);return cpc?num(r['直通车费用'])/cpc:0;};
  const ztV=ds.reduce((a,d)=>a+ztVisits(d),0);
  const searchCvr=searchV?ds.reduce((a,d)=>{const r=D.shop[d]||{};return a+num(r['搜索转化'])*num(r['搜索访客']);},0)/searchV:0;
  const ztCvr=ztV?ds.reduce((a,d)=>a+num((D.shop[d]||{})['直通车CVR-点击转化率'])*ztVisits(d),0)/ztV:0;
  const rateW=(rk,bk)=>{const base=s(bk);return base?ds.reduce((a,d)=>a+num((D.shop[d]||{})[rk])*num((D.shop[d]||{})[bk]),0)/base:0;};
  const paidClicks=(fk,ck)=>ds.reduce((a,d)=>{const r=D.shop[d]||{},cpc=num(r[ck]);return a+(cpc?num(r[fk])/cpc:0);},0);
  const paidCvr=(fk,ck,vk)=>{const clk=paidClicks(fk,ck);return clk?ds.reduce((a,d)=>{const r=D.shop[d]||{},cpc=num(r[ck]);return a+num(r[vk])*(cpc?num(r[fk])/cpc:0);},0)/clk:0;};
  const kpi=(label,value,foot)=>`<div class="kpi"><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div><div class="kpi-foot">${foot}</div></div>`;
  let h=realtimeInterfaceCard('traffic')+`<div class="note"><b>${rangeLabel(st)}</b> · ${st.start||'—'} ~ ${st.end||'—'} · 数据取自「EHD打品监控表」第一张表「店铺总体」 · 当前范围 ${ds.length} 天</div>`;
  h+=sourceBar([
    ['EHD打品监控表 · 店铺总体','流量分析（访客 / 买家 / 转化 / 加购 / 搜索词）',Object.keys(D.shop||{}).length+' 天 · 日级']
  ]);
  h+='<div class="card"><div class="card-head"><h2>范围汇总</h2><span class="hint">访客 / 买家 / 成交 / 加购按日累加；转化率、UV价值、客单价按汇总口径重算</span></div><div class="grid grid-4">';
  h+=kpi('商品访客',fmt0(visitors),`${ds.length} 天累计`);
  h+=kpi('支付买家',fmt0(buyers),`支付转化率 ${pct(cvr)}`);
  h+=kpi('加购人数',fmt0(adds),`加购率 ${pct(addRate)}`);
  h+=kpi('搜索访客',fmt0(searchV),`占访客 ${pct(visitors?searchV/visitors:0)}`);
  h+=kpi('品牌词访客',fmt0(brandV),`成交 ¥${fmt0(s('品牌词成交'))}`);
  h+=kpi('品类词访客',fmt0(catV),`成交 ¥${fmt0(s('品类成交'))}`);
  h+=kpi('搜索成交',`¥${fmtW(s('搜索成交'))}`,`UV价值 ${visitors?(gsv/visitors).toFixed(2):'—'}`);
  h+=kpi('客单价',buyers?(gmv/buyers).toFixed(2):'—',`GSV ¥${fmtW(gsv)}`);
  h+='</div></div>';
  h+='<div class="card" style="margin-top:16px"><div class="card-head"><h2>重点流量转化</h2><span class="hint">搜索支付转化率取店铺总体「搜索转化」；直通车访客按「直通车费用 / 直通车CPC」折算，点击转化率取原表「直通车CVR-点击转化率」</span></div><div class="grid grid-4">';
  h+=kpi('搜索访客',fmt0(searchV),`支付转化率 ${pct(searchCvr)}`);
  h+=kpi('搜索支付转化率',pct(searchCvr),`搜索访客 ${fmt0(searchV)}`);
  h+=kpi('直通车访客',fmt0(ztV),`点击转化率 ${pct(ztCvr)}`);
  h+=kpi('直通车点击转化率',pct(ztCvr),`折算访客 ${fmt0(ztV)}`);
  h+='</div></div>';
  // 支付人数：原表有值就用原表；没有（空 / 0）则用访客(点击) × 转化率推算
  const payersOf=(explicit,visits,cvr)=>{const v=num(explicit);return v>0?v:visits*cvr;};
  const channels=[
    ['手淘推荐',s('手淘推荐访客'),s('手淘推荐成交'),payersOf(s('手淘推荐支付人数'),s('手淘推荐访客'),rateW('手淘推荐转化','手淘推荐访客')),rateW('手淘推荐转化','手淘推荐访客'),'原表「手淘推荐转化」'],
    ['搜索',searchV,s('搜索成交'),payersOf(s('搜索支付人数'),searchV,rateW('搜索转化','搜索访客')),rateW('搜索转化','搜索访客'),'原表「搜索转化」'],
    ['品牌词',brandV,s('品牌词成交'),payersOf(s('品牌词支付人数'),brandV,rateW('品牌词转化','品牌词访客')),rateW('品牌词转化','品牌词访客'),'原表「品牌词转化」'],
    ['品类词',catV,s('品类成交'),payersOf(s('品类词支付人数'),catV,rateW('品类转化','品类词访客')),rateW('品类转化','品类词访客'),'原表「品类转化」'],
    ['直通车',ztV,s('直通车总成交'),payersOf(0,ztV,ztCvr),ztCvr,'费用÷CPC折算访客；原表「CVR-点击转化率」'],
    ['引力魔方',paidClicks('引力费用','引力CPC'),s('引力成交'),payersOf(0,paidClicks('引力费用','引力CPC'),paidCvr('引力费用','引力CPC','引力CVR')),paidCvr('引力费用','引力CPC','引力CVR'),'费用÷CPC折算访客；原表「引力CVR」'],
    ['全站',paidClicks('全站费用','全站CPC'),s('全站成交'),payersOf(0,paidClicks('全站费用','全站CPC'),paidCvr('全站费用','全站CPC','全站CVR')),paidCvr('全站费用','全站CPC','全站CVR'),'费用÷CPC折算访客；原表「全站CVR」'],
    ['超级短视频',paidClicks('超级短视频费用','超级短视频CPC'),s('超级短视频成交'),payersOf(0,paidClicks('超级短视频费用','超级短视频CPC'),paidCvr('超级短视频费用','超级短视频CPC','超级短视频CVR')),paidCvr('超级短视频费用','超级短视频CPC','超级短视频CVR'),'费用÷CPC折算访客；原表「CVR」'],
    ['店铺直达',paidClicks('店铺直达费用','店铺直达CPC'),s('店铺直达成交'),payersOf(0,paidClicks('店铺直达费用','店铺直达CPC'),paidCvr('店铺直达费用','店铺直达CPC','店铺直达CVR')),paidCvr('店铺直达费用','店铺直达CPC','店铺直达CVR'),'费用÷CPC折算访客；原表「CVR」']
  ];
  h+='<div class="card" style="margin-top:16px"><div class="card-head"><h2>各流量转化汇总</h2><span class="hint">全部渠道访客 / 成交 / 转化率取店铺总体原表；付费渠道访客按费用÷CPC折算；支付人数优先取原表，缺失时按访客(点击)×转化率推算</span></div>';
  h+='<div class="table-wrap"><table class="wide-table flow-table"><thead><tr><th>渠道</th><th>访客 / 点击</th><th>成交</th><th>支付人数</th><th>转化率 / CVR</th><th>口径</th></tr></thead><tbody>';
  channels.forEach(c=>{h+=`<tr><td><b>${esc(c[0])}</b></td><td>${fmt0(c[1])}</td><td>${fmtMetric('成交',c[2])}</td><td>${fmt0(c[3])}</td><td><b>${pct(c[4])}</b></td><td>${esc(c[5])}</td></tr>`;});
  h+='</tbody></table></div></div>';
  const cols=['商品访客','支付买家数','支付转化率','加购人数','加购率','收藏人数','收藏率','跳出率','停留时间','手淘推荐访客','手淘推荐成交','手淘推荐支付人数','手淘推荐转化','搜索访客','搜索成交','搜索支付人数','搜索转化','搜索支付转化率','手淘搜索加购人数','品牌词访客','品牌词成交','品牌词支付人数','品牌词转化','品类词访客','品类成交','品类词支付人数','品类转化','直通车访客','直通车费用','直通车总成交','直通车CPC-平均点击花费','直通车CVR-点击转化率','直通车点击转化率','直通车ROI','引力费用','引力成交','引力ROI','引力CPC','引力CVR','全站费用','全站成交','全站ROI','全站CPC','全站CVR','超级短视频费用','超级短视频成交','超级短视频ROI','超级短视频CPC','超级短视频CVR','店铺直达费用','店铺直达成交','店铺直达ROI','店铺直达CPC','店铺直达CVR','UV价值','客单价'];
  h+='<div class="card" style="margin-top:16px"><div class="card-head"><h2>流量日明细</h2><span class="hint">店铺总体日级数据 · 含全部流量指标与各渠道转化率 · 跟随顶部时间范围'+(ds.length>31?' · 显示最近 31 天':'')+'</span></div>';
  const rateTotals={'支付转化率':cvr,'加购率':rateW('加购率','商品访客'),'收藏率':rateW('收藏率','商品访客'),'跳出率':rateW('跳出率','商品访客'),
    '手淘推荐转化':rateW('手淘推荐转化','手淘推荐访客'),'搜索转化':rateW('搜索转化','搜索访客'),'搜索支付转化率':rateW('搜索支付转化率','搜索访客')||searchCvr,
    '品牌词转化':rateW('品牌词转化','品牌词访客'),'品类转化':rateW('品类转化','品类词访客'),
    '直通车CVR-点击转化率':ztCvr,'直通车点击转化率':ztCvr,
    '引力CVR':paidCvr('引力费用','引力CPC','引力CVR'),'全站CVR':paidCvr('全站费用','全站CPC','全站CVR'),
    '超级短视频CVR':paidCvr('超级短视频费用','超级短视频CPC','超级短视频CVR'),'店铺直达CVR':paidCvr('店铺直达费用','店铺直达CPC','店铺直达CVR')};
  const roiTotals={'直通车ROI':s('直通车总成交')?s('直通车总成交')/s('直通车费用'):0,'引力ROI':s('引力成交')?s('引力成交')/s('引力费用'):0,
    '全站ROI':s('全站成交')?s('全站成交')/s('全站费用'):0,'超级短视频ROI':s('超级短视频成交')?s('超级短视频成交')/s('超级短视频费用'):0,
    '店铺直达ROI':s('店铺直达成交')?s('店铺直达成交')/s('店铺直达费用'):0,'站内总ROI':s('站内总费用')?s('GMV')/s('站内总费用'):0};
  const cpcTotals={'直通车CPC-平均点击花费':ztV?s('直通车费用')/ztV:0,'引力CPC':paidClicks('引力费用','引力CPC')?s('引力费用')/paidClicks('引力费用','引力CPC'):0,
    '全站CPC':paidClicks('全站费用','全站CPC')?s('全站费用')/paidClicks('全站费用','全站CPC'):0,
    '超级短视频CPC':paidClicks('超级短视频费用','超级短视频CPC')?s('超级短视频费用')/paidClicks('超级短视频费用','超级短视频CPC'):0,
    '店铺直达CPC':paidClicks('店铺直达费用','店铺直达CPC')?s('店铺直达费用')/paidClicks('店铺直达费用','店铺直达CPC'):0};
  if(ds.length){
    h+='<div class="table-wrap"><table class="wide-table"><thead><tr><th>日期</th>'+cols.map(k=>`<th>${esc(k)}</th>`).join('')+'</tr></thead><tbody>';
    ds.slice().reverse().slice(0,31).forEach(d=>{
      const r=D.shop[d]||{};
      h+=`<tr><td>${d}</td>`+cols.map(k=>{
        if(k==='搜索支付转化率') return `<td>${pct(num(r['搜索支付转化率'])||num(r['搜索转化']))}</td>`;
        if(k==='直通车访客') return `<td>${fmt0(ztVisits(d))}</td>`;
        if(k==='直通车点击转化率') return `<td>${pct(num(r['直通车CVR-点击转化率']))}</td>`;
        return `<td>${fmtMetric(k,r[k])}</td>`;
      }).join('')+'</tr>';
    });
    h+='</tbody><tfoot><tr><td>范围合计 / 均值</td>'+cols.map(k=>{
      if(k==='直通车访客') return `<td>${fmt0(ztV)}</td>`;
      if(Object.prototype.hasOwnProperty.call(rateTotals,k)) return `<td>${pct(rateTotals[k])}</td>`;
      if(Object.prototype.hasOwnProperty.call(roiTotals,k)) return `<td>${roiTotals[k].toFixed(2)}</td>`;
      if(Object.prototype.hasOwnProperty.call(cpcTotals,k)) return `<td>${cpcTotals[k].toFixed(2)}</td>`;
      if(k==='UV价值') return `<td>${visitors?(gsv/visitors).toFixed(2):'—'}</td>`;
      if(k==='客单价') return `<td>${buyers?(gmv/buyers).toFixed(2):'—'}</td>`;
      return `<td>${fmtMetric(k,s(k))}</td>`;
    }).join('')+'</tr></tfoot></table></div>';
  }else h+='<div class="empty">该时间范围没有店铺总体流量数据</div>';
  h+='</div>';
  // 推流分析：流量分析 + 推广分析合并到同一板块
  $('#page-traffic').innerHTML=h+renderAds();
}
function renderAds(){
  const st=R.ads, ds=st.dates;
  const pr=promoDatesFor(ds), pds=pr.dates, m=promoMetrics(pds);
  let h=`<div class="note"><b>${rangeLabel(st)}</b> · ${st.start} ~ ${st.end} · 店铺日报站内推广有数据 <b>${pds.length}</b> 天${pds.length<ds.length?` · 其余 ${ds.length-pds.length} 天无站内推广数据`:''}</div>`;
  if(pr.fallback) h+=`<div class="note">⚠ 当前选择 ${st.start===st.end?st.start:st.start+' ~ '+st.end} 无站内推广数据，以下展示最近可用周期 ${pds[0]} ~ ${pds[pds.length-1]}（非所选日期数据）</div>`;
  h+=sourceBar([
    ['EHD猫红店铺日报 · 站内投放','直通车 / 引力魔方 / 全站推广 / 超级短视频（消耗 / 成交 / ROI）',(D.meta.shop_promo_range||[]).join(' ~ ')+' · 日级'],
    ['EHD猫红店铺日报 · 站外投放','小红书 / B站 / 抖音CID / 抖音UD / 微博 / 腾讯 / 快手（折后消耗 / 成交 / ROI）',(D.meta.ch_spend_range||[]).join(' ~ ')+' · 日级']
  ]);
  h+=`<div class="grid grid-6" style="margin-top:14px">
    <div class="kpi"><span class="kpi-src">店铺日报</span><div class="kpi-label">站内总费用</div><div class="kpi-value">¥${fmtW(m['站内总费用'])}</div><div class="kpi-foot">天猫总-消耗</div></div>
    <div class="kpi"><span class="kpi-src">店铺日报</span><div class="kpi-label">直通车</div><div class="kpi-value">¥${fmtW(m['直通车费用'])}</div><div class="kpi-foot">成交 ¥${fmtW(m['直通车成交'])} · ROI ${m['直通车费用']?(m['直通车成交']/m['直通车费用']).toFixed(2):'—'}</div></div>
    <div class="kpi"><span class="kpi-src">店铺日报</span><div class="kpi-label">引力魔方</div><div class="kpi-value">¥${fmtW(m['引力费用'])}</div><div class="kpi-foot">成交 ¥${fmtW(m['引力成交'])} · ROI ${m['引力费用']?(m['引力成交']/m['引力费用']).toFixed(2):'—'}</div></div>
    <div class="kpi"><span class="kpi-src">店铺日报</span><div class="kpi-label">全站推广</div><div class="kpi-value">¥${fmtW(m['全站费用'])}</div><div class="kpi-foot">成交 ¥${fmtW(m['全站成交'])} · ROI ${m['全站费用']?(m['全站成交']/m['全站费用']).toFixed(2):'—'}</div></div>
    <div class="kpi"><span class="kpi-src">店铺日报</span><div class="kpi-label">超级短视频</div><div class="kpi-value">¥${fmtW(m['短视频费用'])}</div><div class="kpi-foot">成交 ¥${fmtW(m['短视频成交'])} · ROI ${m['短视频费用']?(m['短视频成交']/m['短视频费用']).toFixed(2):'—'}</div></div>
    <div class="kpi ${m.roi>=1.5?'good':m.roi<1.8?'bad':'warn'}"><span class="kpi-src">店铺日报</span><div class="kpi-label">站内整体 ROI</div><div class="kpi-value">${m.roi.toFixed(2)}</div><div class="kpi-foot">站内总成交 ÷ 站内总费用</div></div></div>`;
  // 站外投放渠道（店铺日报）：折后口径
  const sp=D.ch_spend||{}, allSp=sortedDates(sp);
  let spds=allSp.filter(d=>d>=st.start&&d<=st.end), spFallback=false;
  if(!spds.length&&allSp.length){
    const last=allSp[allSp.length-1];
    if(curGran==='day') spds=[last];
    else if(curGran==='week'){const k=weekStart(last);spds=allSp.filter(d=>weekStart(d)===k);}
    else{const k=last.slice(0,7);spds=allSp.filter(d=>d.slice(0,7)===k);}
    spFallback=true;
  }
  const spPeriods=alertPeriods(spds), gname=curGran==='day'?'日':(curGran==='week'?'周':'月');
  const spHint=!allSp.length?'暂无站外投放数据':(spFallback?`⚠ 当前选择 ${st.start===st.end?st.start:st.start+' ~ '+st.end} 无站外投放数据，以下展示最近可用${gname} ${alertPeriodLabel(spPeriods[0])}（非所选日期数据）`:`按当前${gname}范围 ${st.start} ~ ${st.end} 展示`);
  const channels=['小红书','B站','抖音CID','抖音UD','微博','腾讯','快手'];
  let spRows=0;
  h+=`<div class="card" style="margin-top:16px"><div class="card-head"><h2>站外投放</h2><span class="hint">${esc(spHint)} · 折后消耗 / 成交 GSV / ROI</span></div><div class="table-wrap"><table><thead><tr><th>日期/周期</th><th>渠道</th><th>折后消耗</th><th>成交GSV</th><th>ROI</th></tr></thead><tbody>`;
  spPeriods.forEach(p=>{
    channels.forEach(ch=>{
      let cost=0,gsv=0;
      p.dates.forEach(d=>{const r=sp[d]&&sp[d][ch];if(r){cost+=num(r.cost);gsv+=num(r.gsv);}});
      if(!cost&&!gsv) return;
      spRows++;
      const roi=cost?gsv/cost:0;
      h+=`<tr><td>${esc(alertPeriodLabel(p))}</td><td>${esc(ch)}</td><td>¥${fmt0(cost)}</td><td>¥${fmt0(gsv)}</td><td class="${roi&&roi<1.8?'up':'down'}">${cost?roi.toFixed(2):'—'}</td></tr>`;
    });
  });
  h+='</tbody></table></div>';
  if(!spRows) h+='<div class="empty">该日期/周期没有站外投放数据</div>';
  h+='</div>';
  const pPeriods=alertPeriods(pds);
  const pHint=!Object.keys(D.shop_promo||{}).length?'暂无站内投放数据':(pr.fallback?`⚠ 当前选择 ${st.start===st.end?st.start:st.start+' ~ '+st.end} 无站内投放数据，以下展示最近可用${gname} ${alertPeriodLabel(pPeriods[0])}（非所选日期数据）`:`按当前${gname}范围 ${st.start} ~ ${st.end} 展示`);
  const pmap=[['直通车','直通车费用','直通车成交'],['引力魔方','引力费用','引力成交'],['全站推广','全站费用','全站成交'],['超级短视频','短视频费用','短视频成交']];
  let pRows=0;
  h+=`<div class="card" style="margin-top:16px"><div class="card-head"><h2>站内投放</h2><span class="hint">${esc(pHint)} · 消耗 / 成交 GSV / ROI</span></div><div class="table-wrap"><table><thead><tr><th>日期/周期</th><th>渠道</th><th>消耗</th><th>成交GSV</th><th>ROI</th></tr></thead><tbody>`;
  pPeriods.forEach(p=>{
    pmap.forEach(([name,ck,gk])=>{
      let cost=0,gsv=0;
      p.dates.forEach(d=>{const r=D.shop_promo[d]||{};cost+=num(r[ck]);gsv+=num(r[gk]);});
      if(!cost&&!gsv) return;
      pRows++;
      const roi=cost?gsv/cost:0;
      h+=`<tr><td>${esc(alertPeriodLabel(p))}</td><td>${esc(name)}</td><td>¥${fmt0(cost)}</td><td>¥${fmt0(gsv)}</td><td class="${roi&&roi<1.8?'up':'down'}">${cost?roi.toFixed(2):'—'}</td></tr>`;
    });
  });
  h+='</tbody></table></div>';
  if(!pRows) h+='<div class="empty">该日期/周期没有站内投放数据</div>';
  h+='</div>';
  return h;
}
function alertPeriods(dates){
  const map=new Map();
  dates.forEach(d=>{
    const key=curGran==='day'?d:(curGran==='week'?weekStart(d):d.slice(0,7));
    if(!map.has(key)) map.set(key,[]);
    map.get(key).push(d);
  });
  return Array.from(map,([key,ds])=>({key,dates:ds.sort()}));
}
function alertPeriodLabel(p){
  if(curGran==='day') return p.key+'（日）';
  if(curGran==='week') return p.key+' ~ '+addDays(p.key,6)+'（第'+weekNo(p.key)+'周）';
  return p.key.slice(0,4)+'年'+(+p.key.slice(5))+'月（自然月）';
}
function renderAlerts(){
  const periods=alertPeriods(rangeDates);
  let h=`<div class="card"><div class="card-head"><h2>预警中心</h2><button type="button" class="btn sm" data-alert-rules>⚙ 预警规则</button><span class="hint">当前规则：${esc(alertRuleSummary())}</span></div><div class="hint">按日 / 周 / 月分段展示，规则修改后即时重算。</div></div>`,total=0;
  const sop=sopDailyGet(rangeDates.slice(-1)[0]||latestDate());
  if(sop&&sop.items){
    const sopAlerts=sop.items.filter(x=>x.cat==='预警');
    if(sopAlerts.length){
      h+=`<div class="card ai-card" style="margin-top:14px"><div class="card-head"><h2>知识库预警 · ${esc(sop.date)}</h2><span class="hint">《天猫运营SOP知识库 v1.0》规则 · 每日固定写入</span><button class="btn sm" data-go="ai">查看完整策略 →</button></div><div class="ai-list">`+
        sopAlerts.map(x=>`<div class="ai-item ${x.level}"><div class="ai-head"><span class="ai-tag ${x.level}">${x.level}</span><b>${esc(x.title)}</b></div><div class="ai-evidence"><b>证据</b>${esc(x.evidence)}</div><div class="ai-basis"><b>知识库依据</b>${esc(x.basis)}</div><div class="ai-action"><b>处理动作</b>${esc(x.action)}</div></div>`).join('')+
        '</div></div>';
    }
  }
  periods.forEach(p=>{
    const st={gran:curGran,custom:false,anchor:p.dates[p.dates.length-1],start:p.dates[0],end:p.dates[p.dates.length-1]};
    const al=alertsOf(p.dates,st);
    al.forEach(a=>{alertIndex[a.id]=a;});
    total+=al.length;
    h+=`<div class="card" style="margin-top:14px"><div class="card-head"><h2>${esc(alertPeriodLabel(p))}</h2><span class="hint">${al.length?al.length+' 条预警 · 点击查看':'✓ 无异常'}</span></div>`;
    h+=al.length?al.map(a=>alertHTML(a,true)).join(''):'<div class="empty">✓ 没有发现异常</div>';
    h+='</div>';
  });
  if(!periods.length) h='<div class="card"><div class="empty">当前时间范围没有可查看的日期</div></div>';
  $('#page-alerts').innerHTML=h; $('#navAlertBadge').textContent=total;
}
function renderReports(){
  const tabs=[['daily','日报'],['weekly','周报'],['monthly','月报']];
  // 时间统一取页面顶部时间范围的末日，本模块不再单独选择日期
  const end=rangeDates.slice(-1)[0]||curAnchor;
  const doc=opsReportDoc(curReport,end);
  reportText=doc?doc.text:'';
  const kindName=(tabs.find(t=>t[0]===curReport)||[])[1]||'日报';
  let h='<div class="card"><div class="card-head"><h2>运营'+kindName+'</h2><span class="hint">目标进度 / GSV环比 / L2 / 搜索词 / 站内站外消耗</span><span class="spacer"></span><button class="btn sm" id="copyReport">⧉ 复制'+kindName+'</button></div>';
  h+='<div class="tabs" style="margin-bottom:12px">'+tabs.map(([k,n])=>`<button class="tab ${curReport===k?'active':''}" data-report="${k}">${n}</button>`).join('')+'</div>';
  h+=`<div class="toolbar" style="margin-bottom:12px"><span class="hint">时间以页面顶部「时间范围」为准 · 日报=对比昨日 · 周报=周六~周五对比上周六~周五 · 月报=本月累计对比上月</span></div>`;
  h+=`<div class="rp-doc" id="reportOut">${doc?doc.html:'<div class="empty">该日期暂无店铺日报数据</div>'}</div></div>`;
  $('#page-reports').innerHTML=h;
}
function renderCollab(){
  const end=rangeDates.slice(-1)[0]||curAnchor;
  const kind=collabKind==='monthly'?'monthly':'weekly';
  // 周报按长期周报模板（周六~周五）自动取数；月报沿用统一运营月报口径
  const doc=kind==='weekly'?weeklyTemplateDoc(end):opsReportDoc(kind,end);
  collabText=doc?doc.text:'';
  const kindName=kind==='monthly'?'月报':'周报';
  let strategy=doc&&doc.strategy?doc.strategy.slice():[];
  if(!strategy.length&&doc){
    const ls=doc.text.split('\n');
    const s=ls.findIndex(x=>x.indexOf('优化动作')>=0);
    if(s>=0){
      const e=ls.findIndex((x,i)=>i>s&&(x.indexOf('站外各渠道消耗')>=0||x.indexOf('站外合计')>=0));
      strategy=ls.slice(s,e<0?undefined:e).filter(Boolean).map(x=>x.replace(/^优化动作：/,''));
    }
  }
  let h=`<div class="note">自动拉取看板数据生成${kindName}协作初稿（周=周六~周五对比上周六~周五，月=本月累计对比上月）· 按长期周报模板自动分析各品维度并写优化动作与策略 · 可一键复制粘贴到飞书/金山文档继续协作。</div>`;
  h+=`<div class="card"><div class="card-head"><h2>协作${kindName}（自动拉取）</h2><span class="hint">时间取顶部范围末日 ${end||'—'} · 数据源：店铺日报 / 单品日报 / 单品监控 / 目标表</span><span class="spacer"></span><button class="btn sm" id="copyCollab">⧉ 复制${kindName}</button></div>`;
  h+=`<div class="tabs" style="margin-bottom:12px">${[['weekly','周报'],['monthly','月报']].map(([k,n])=>`<button class="tab ${kind===k?'active':''}" data-collab="${k}">${n}</button>`).join('')}</div>`;
  h+=`<div class="rp-doc" id="collabOut">${doc?doc.html:'<div class="empty">该日期暂无可用数据</div>'}</div></div>`;
  h+='<div class="card" style="margin-top:14px"><h3>优化动作与策略（自动摘要）</h3>';
  h+=strategy.length?strategy.map(x=>`<p>${esc(x)}</p>`).join(''):'<div class="empty">暂无策略摘要</div>';
  h+='</div>';
  const links=[['长期周报（飞书）','团队长期使用的周报文档 · 复制上方初稿后粘贴到此文档','https://anrenoo8.feishu.cn/docx/Eh72dyoDMoRUUrxk7NSc1qWRnDh'],
    ['周报模板（金山）','本周 vs 上周、涨跌榜、推广 ROI','https://www.kdocs.cn/l/calRSgUiLvMq'],
    ['月报模板（金山）','目标达成、利润拆解、下月策略','https://www.kdocs.cn/l/copNme1maMPX']];
  h+='<div class="card" style="margin-top:14px"><h3>协作文档入口</h3>';
  links.forEach(([n,d,u])=>{h+=`<div class="link-card"><div class="lc-ic">▦</div><div><b>${n}</b><p>${d}</p></div><span class="spacer"></span><a href="${u}" target="_blank" rel="noopener">打开模板 →</a></div>`;});
  h+='</div>';
  h+='<div class="card" style="margin-top:14px"><h3>数据来源</h3><div class="hint">EHD猫红店铺日报 · EHD猫红单品日报 · EHD单品监控 · EHD月度目标进度（四份金山文档，已解析为本地数据集）</div></div>';
  $('#page-collab').innerHTML=h;
}
/* AI 策略建议端口：汇总全部数据源，输出可执行的策略方向。
   口径：规则归因 + 全量源表证据，不臆造未提供的字段；每条建议都带来源与证据。 */
function aiDataSources(){
  const rt=realtimeData(), m=rt.meta||{};
  return [
    ['EHD猫红店铺日报',objRange(D.shop_report),'GSV / L2 / 站内ROI / 站外ROI / 站内站外消耗'],
    ['猫红单品日报',objRange((((D.prod_report||{})['防脱防断洗发水']||{}).daily)||{}),'单品GSV / 推广费率 / 目标进度'],
    ['EHD打品监控表',objRange(D.shop),'店铺总体流量 / 转化 / 搜索词 / 商品明细'],
    ['站内投放（店铺日报）',objRange(D.shop_promo),'直通车 / 引力 / 全站 / 短视频'],
    ['天猫万相台多维报表',((D.promo&&D.promo.meta)||{}).range?D.promo.meta.range.join(' ~ '):'—','计划 / 关键词 / 内容 / 人群 / 创意 / 地域 · 场景花费 / 成交 / 账面ROI / 点击 / 加购 / 成交漏斗'],
    ['站外投放（店铺日报）',objRange(D.ch_spend),'小红书 / B站 / 抖音UD / 微博 / 腾讯'],
    ['实时累计源表',(m.dateRange||[]).join(' ~ ')||'—',`${num(m.records)} 条数值 · ${num(m.sections)} 个区块`],
    ['月度目标进度表',Object.keys(D.targets?.targets?.months||{}).join('、')||'—','GSV / L2 / 费比 / 站外目标'],
    ['预警规则',Object.keys(alertRules).length+' 项','站内 / 站外ROI · 销售下滑 · 单品连续下滑']
  ];
}
/* 知识库每日策略：读取 gen_sop_daily.py 生成的 sop_daily，按日期展示。
   规则来源《天猫运营SOP知识库 v1.0》，每天数据更新时固定写入。 */
const SOP_CAT={'预警':'预警','调整方向':'调整方向','数据缺口':'数据缺口'};
function sopDailyDates(){return Object.keys(D.sop_daily||{}).sort();}
function sopDailyGet(date){
  const all=D.sop_daily||{};
  if(date&&all[date]) return all[date];
  const ds=sopDailyDates();
  return ds.length?all[ds[ds.length-1]]:null;
}
function sopDailyText(rec){
  if(!rec||!rec.items) return '';
  const head=`EHD店铺经营分析 · 知识库每日策略（${rec.date}）\n规则来源：${rec.source||'天猫运营SOP知识库 v1.0'} · 生成 ${rec.generatedAt||''}\n`;
  const body=rec.items.map((x,i)=>`${i+1}. [${x.level}][${x.cat||'策略'}] ${x.title}\n证据：${x.evidence}\n知识库依据：${x.basis}\n${x.cat==='预警'?'处理动作':'调整方向'}：${x.action}\n数据缺口：${x.gap||'—'}`).join('\n\n');
  return head+'\n'+body;
}
function sopDailyCard(end,opt){
  opt=opt||{};
  const rec=sopDailyGet(end);
  if(!rec||!rec.items||!rec.items.length) return '';
  const ds=sopDailyDates(), cur=rec.date;
  const picks=opt.brief?rec.items.filter(x=>x.level==='P0'||x.level==='P1').slice(0,4):rec.items;
  const sel=ds.map(d=>`<option value="${d}"${d===cur?' selected':''}>${d}</option>`).join('');
  let h=`<div class="card ai-card sop-card" style="margin-top:16px"><div class="card-head"><h2>知识库策略 · ${esc(cur)}</h2>`;
  if(!opt.brief) h+=`<span class="hint">《天猫运营SOP知识库 v1.0》规则 · 每日固定写入 · ${esc(rec.source||'')}</span><select id="sopDateSel" class="sop-sel">${sel}</select><button type="button" class="btn sm" id="copySop">复制当日策略</button>`;
  else h+=`<span class="hint">知识库规则 · ${esc(cur)}</span><button class="btn sm" data-go="ai">查看完整策略 →</button>`;
  h+='</div>';
  if(!opt.brief){
    const st=rec.stats||{};
    h+=`<div class="ai-hero">`+
      [['总成交GSV','¥'+fmtW(st.gsv||0)],['L2利润率',pct(st.l2||0)],['站内ROI',num(st.stRoi).toFixed(2)],['站外ROI',num(st.outRoi).toFixed(2)],['退款率',pct(st.refundRate||0)],['全店费比',pct(st.feeRate||0)]].map(([l,v])=>`<div class="ai-stat"><div class="v">${esc(v)}</div><div class="l">${esc(l)}</div></div>`).join('')+`</div>`;
    h+=`<div class="hint" style="margin-bottom:10px">生成时间 ${esc(rec.generatedAt||'')} · 当日 ${rec.items.length} 条策略 / 预警 / 调整方向</div>`;
  }
  h+='<div class="ai-list">'+picks.map(x=>{
    const cat=x.cat||'策略';
    return `<div class="ai-item ${x.level}"><div class="ai-head"><span class="ai-tag ${x.level}">${x.level}</span><span class="sop-cat">${esc(cat)}</span><b>${esc(x.title)}</b></div>`+
      `<div class="ai-evidence"><b>证据</b>${esc(x.evidence)}</div>`+
      `<div class="ai-basis"><b>知识库依据</b>${esc(x.basis)}</div>`+
      `<div class="ai-action"><b>${x.cat==='预警'?'处理动作':'调整方向'}</b>${esc(x.action)}</div>`+
      (x.gap&&x.gap!=='—'?`<div class="ai-src">数据缺口：${esc(x.gap)}</div>`:'')+`</div>`;
  }).join('')+'</div></div>';
  return h;
}
function aiAdviceDoc(end){
  end=end||rangeDates.slice(-1)[0]||latestDate();
  if(!end) return null;
  const ym=end.slice(0,7), day=+end.slice(8,10);
  const monthDays=new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate();
  const mds=Object.keys(D.shop||{}).filter(d=>d.slice(0,7)===ym&&d<=end).sort();
  if(!mds.length) return null;
  const t=OPS_TARGETS[ym]||{gsv:0,l2:0,stationRoi:0,feeRate:0.4,out:{}};
  const sr=D.shop_report||{};
  const gsvOf=d=>num(sr[d]&&sr[d].GSV)||num(D.shop[d]&&D.shop[d].GSV);
  const mtdGsv=mds.reduce((a,d)=>a+gsvOf(d),0);
  const timePct=Math.min(1,day/monthDays), pace=t.gsv?mtdGsv/t.gsv:0;
  const remain=Math.max(0,monthDays-day), dailyNeed=remain?Math.max(0,t.gsv-mtdGsv)/remain:0;
  const l2=mtdGsv?mds.reduce((a,d)=>a+gsvOf(d)*num(sr[d]&&sr[d].l2Rate),0)/mtdGsv:0;
  const promo=promoMetrics(mds), stRoi=promo.roi;
  const outMap={'小红书':'小红书','B站':'B站','微博':'微博','腾讯UD':'腾讯'};
  const outStats=Object.keys(outMap).map(name=>{
    const ch=outMap[name], tg=(t.out||{})[name]||{cost:0,roi:0};
    let cost=0,deal=0;
    mds.forEach(d=>{const r=D.ch_spend[d]&&D.ch_spend[d][ch];if(r){cost+=num(r.cost);deal+=num(r.gsv);}});
    return {name,cost,deal,roi:cost?deal/cost:0,target:num(tg.roi),budget:num(tg.cost),progress:num(tg.cost)?cost/num(tg.cost):0};
  });
  const outCost=outStats.reduce((a,x)=>a+x.cost,0), outDeal=outStats.reduce((a,x)=>a+x.deal,0);
  const totalCost=num(promo['站内总费用'])+outCost, feeRate=mtdGsv?totalCost/mtdGsv:0;
  const sumField=(ds,k)=>ds.reduce((a,d)=>a+num(D.shop[d]&&D.shop[d][k]),0);
  const c7=mds.slice(-7), p7=mds.slice(-14,-7);
  const brandV=sumField(c7,'品牌词访客'), brandG=sumField(c7,'品牌词成交');
  const catV=sumField(c7,'品类词访客'), catG=sumField(c7,'品类成交');
  const pBrandV=sumField(p7,'品牌词访客'), pCatV=sumField(p7,'品类词访客');
  const m=metrics(mds), top=productTopAgg(mds,10,end);
  const alerts=alertsOf(mds,{gran:'month',anchor:end,custom:false,start:mds[0],end,dates:mds});
  const rt=realtimeData(), rtShop=rt.shop||{}, rtMeta=rt.meta||{};
  const rtToday=rtShop.today||{}, rtDates=(rtMeta.columns||[]).filter(d=>d>=mds[0]&&d<=end);
  const rtLast=rtDates.length?(rtShop.dates||{})[rtDates[rtDates.length-1]]||{}:{};
  const rtCumField=f=>rtDates.reduce((a,d)=>a+num((rtShop.dates||{})[d]&&rtShop.dates[d][f]),0);
  const rtPick=(o,keys)=>{const k=keys.find(x=>o[x]!==undefined&&o[x]!==null&&o[x]!=='');return k?o[k]:undefined;};
  const rtLive=(keys,todayKeys)=>{
    const tv=rtPick(rtToday,todayKeys||keys);
    return (tv!==undefined&&num(tv)>0)?tv:rtPick(rtLast,keys);
  };
  const rtTodayGsv=rtLive(['猫红总GSV','支付金额']);
  const rtLiveLabel=(rtPick(rtToday,['猫红总GSV','支付金额'])!==undefined&&num(rtPick(rtToday,['猫红总GSV','支付金额']))>0)
    ?'今日实时':(rtDates.length?`最新日（${rtDates[rtDates.length-1]}）`:'最新日');
  const rtCumGsv=rtCumField('猫红总GSV')||rtCumField('支付金额');
  const rtVisit=rtLive(['访客数']);
  const rtKeyCost=rtLive(['关键词推广花费']);
  const rtKeyRoi=rtLive(['关键词ROI']);
  const items=[];
  const add=(level,title,evidence,action,sources,impact)=>items.push({level,title,evidence,action,sources,impact});
  const paceGap=(pace-timePct)*100;
  add(paceGap<-3?'P0':'P1','目标节奏：'+(paceGap<-3?'落后时间进度，需集中资源补缺口':'基本跟上时间进度，维持节奏并放大优势'),
    `截至${day}号总成交GSV ${fmtW(mtdGsv)} / 目标 ${fmtW(t.gsv)}，完成 ${pct(pace)}，时间进度 ${pct(timePct)}（${paceGap>=0?'领先':'落后'} ${Math.abs(paceGap).toFixed(1)}pt）；缺口 ${fmtW(Math.max(0,t.gsv-mtdGsv))}，剩余 ${remain} 天日均需 ${fmtW(dailyNeed)}。`,
    paceGap<-3
      ? `把新增预算与主图/关键词资源集中到 Top3 高ROI单品；冻结 ROI < ${num(alertRules.stationWatch).toFixed(2)} 的站内长尾计划，优先补齐日均 ${fmtW(dailyNeed)} 的缺口。`
      : `保持当前主推计划稳定放量，按 ROI 达标优先级追加预算；每周复核日均缺口是否扩大。`,
    ['店铺日报','月度目标进度表'],`预计月底 GSV ${fmtW(pace?mtdGsv/timePct:mtdGsv)}`);
  const l2Gap=(num(t.l2)-l2)*100, feeGap=(feeRate-num(t.feeRate))*100;
  add((l2Gap>1||feeGap>0.2)?'P0':'P1','利润结构：'+(l2Gap>1?'L2低于目标，先保利润再放量':'利润基本达标，继续优化结构'),
    `L2利润率 ${pct(l2)}（目标 ${pct(t.l2)}，差 ${l2Gap.toFixed(1)}pt）；全店费比 ${pct(feeRate)}（目标 ${pct(t.feeRate)}，${feeGap>0?'高':'低'} ${Math.abs(feeGap).toFixed(1)}pt）；推广费 ${fmtW(totalCost)} / GSV ${fmtW(mtdGsv)}。`,
    `优先提升高毛利主推品成交占比；压降低投产长尾计划，把推广费率控制在 ${pct(t.feeRate)} 以内。L2 未达标前不盲目全面加预算。`,
    ['店铺日报','站外投放','目标表'],`L2 每提升 1pt ≈ 月利润 +${fmtW(mtdGsv*0.01)}`);
  const tools=[['直通车','直通车费用','直通车成交'],['引力魔方','引力费用','引力成交'],['全站推广','全站费用','全站成交'],['超级短视频','短视频费用','短视频成交']]
    .map(([name,ck,gk])=>({name,cost:num(promo[ck]),deal:num(promo[gk]),roi:num(promo[ck])?num(promo[gk])/num(promo[ck]):0}));
  const lowTools=tools.filter(x=>x.cost>0&&x.roi<num(t.stationRoi));
  const bestTool=tools.filter(x=>x.cost>0).sort((a,b)=>b.roi-a.roi)[0];
  add(lowTools.length?'P0':'P1','站内投放：'+(lowTools.length?'低效计划先调人群与出价':'整体达标，可稳步放量'),
    `站内投产 ${stRoi.toFixed(2)}（目标 ${num(t.stationRoi).toFixed(2)}）；${tools.map(x=>`${x.name} ROI ${x.roi.toFixed(2)}`).join(' · ')}。`,
    `${lowTools.length?`${lowTools.map(x=>x.name).join('、')}ROI低于目标，先调人群/出价并暂缓加预算。`:'达到目标区间，按周递增 10%~15% 预算。'}${bestTool?`${bestTool.name} ROI ${bestTool.roi.toFixed(2)} 最高，作为增量预算首选池。`:''}`,
    ['店铺日报·站内投放'],`站内目标 ROI ${num(t.stationRoi).toFixed(2)}`);
  const lowOut=outStats.filter(x=>x.target&&x.roi<x.target);
  const slowOut=outStats.filter(x=>x.budget&&x.progress<timePct-0.05);
  add(lowOut.length?'P0':'P1','站外渠道：'+(lowOut.length?'ROI未达标的渠道先优化素材与人群':'ROI达标，按进度稳放'),
    outStats.map(x=>`${x.name} 消耗 ${fmtW(x.cost)} / 进度 ${pct(x.progress)} / ROI ${x.roi.toFixed(2)}（目标 ${x.target.toFixed(2)}）`).join('；')+`；站外整体 ROI ${(outDeal/(outCost||1)).toFixed(2)}。`,
    `${lowOut.length?`${lowOut.map(x=>x.name).join('、')}ROI未达标，先做素材与人群A/B测试，不盲目追消耗进度。`:'维持高ROI计划预算稳定，复制跑量素材继续放量。'}${slowOut.length?`${slowOut.map(x=>x.name).join('、')}消耗进度落后时间进度，素材恢复后按日递增。`:''}`,
    ['店铺日报·站外投放','站外目标表'],`站外目标消耗 ${fmtW(outStats.reduce((a,x)=>a+x.budget,0))}`);
  const top1=top[0], second=top.filter(x=>x.progress>=timePct*100&&x.promoRate<0.3).slice(0,2);
  const risk=top.filter(x=>x.promoRate>0.45&&x.progress<timePct*100).slice(0,2);
  add('P1','单品打法：头部保量 + 第二曲线加码',
    `Top10 合计 ${fmtW(top.reduce((a,x)=>a+x.gsv,0))}；${top1?`${top1.name} 占 ${pct(top1.gsv/(top.reduce((a,x)=>a+x.gsv,0)||1))}、推广费率 ${pct(top1.promoRate)}、月进度 ${pct(top1.progress/100)}`:'暂无Top10数据'}。${second.length?`${second.map(x=>`${x.name} 进度 ${pct(x.progress/100)}/费率 ${pct(x.promoRate)}`).join('；')} 可作为第二增长曲线。`:''}`,
    `${top1?`${top1.name}先保ROI再放量，不当成无差别加预算对象。`:''}${second.length?`${second.map(x=>x.name).join('、')}进度超前且费率低，追加预算与主图资源。`:''}${risk.length?`${risk.map(x=>x.name).join('、')}高费率且进度落后，先优化转化与评价再放量。`:''}`,
    ['猫红单品日报','商品目标表'],`Top10 目标合计 ${fmtW(top.reduce((a,x)=>a+x.target,0))}`);
  const brandCvr=brandV?brandG/brandV:0, catCvr=catV?catG/catV:0;
  const brandTrend=brandV&&pBrandV?(brandV-pBrandV)/pBrandV:0, catTrend=catV&&pCatV?(catV-pCatV)/pCatV:0;
  add(catCvr<brandCvr?'P1':'P2','搜索流量：品牌词稳盘，品类词提效',
    `近7天品牌词访客 ${fmt0(brandV)}（较前7天 ${(brandTrend*100).toFixed(1)}%）/ 访客成交比 ${brandCvr.toFixed(2)}；品类词访客 ${fmt0(catV)}（${(catTrend*100).toFixed(1)}%）/ 访客成交比 ${catCvr.toFixed(2)}；整体支付转化 ${pct(m.cvr)}。`,
    `品牌词维持现有出价与承接；品类词${catCvr<brandCvr?'访客成交比偏低，优先补评价/问大家并优化主图卖点，再考虑加访问量':'表现健康，可复制高转化词根扩量'}。免费GSV占比同步监控，避免付费流量挤占免费承接。`,
    ['EHD打品监控·店铺总体'],`搜索成交 ${fmtW(brandG+catG)}`);
  const rtHas=num(rtMeta.records)>0;
  add(rtHas?'P1':'P2','实时累计：'+(rtHas?'用今日实时校验当日投放节奏':'源表已接入，等待填数'),
    rtHas
      ? `${rtLiveLabel}：猫红GSV ${rtTodayGsv!==undefined?fmtW(rtTodayGsv):'—'}、访客 ${rtVisit!==undefined?fmt0(rtVisit):'—'}、关键词推广花费 ${rtKeyCost!==undefined?fmtW(rtKeyCost):'—'}、关键词ROI ${rtKeyRoi!==undefined?num(rtKeyRoi).toFixed(2):'—'}；截至${day}号累计猫红GSV ${fmtW(rtCumGsv)}。`
      : `实时累计源表已解析 ${num(rtMeta.sections)} 个区块，当前 ${num(rtMeta.records)} 条数值；填数后自动进入策略归因。`,
    rtHas
      ? `若今日实时GSV低于近7日均值，先检查关键词/精准人群/全站的花费与ROI是否同步下滑；哪一处 ROI 低于目标，就先调该计划，不用全店一刀切。`
      : `保持源表按日填写「今日实时」与历史日期列，填数后重新拉取即可自动更新策略。`,
    ['每日数据（实时）'],`实时记录 ${num(rtMeta.records)} 条`);
  const red=alerts.filter(a=>a.lv==='red').length, amber=alerts.filter(a=>a.lv==='amber').length;
  add(red?'P0':(amber?'P1':'P2'),'风险处理：'+(red?'存在紧急预警，先处理再放量':(amber?'存在关注级预警，边处理边推进':'风险可控')),
    alerts.length?alerts.slice(0,4).map(a=>`${a.lv==='red'?'紧急':'关注'}：${a.t}`).join('；'):'当前范围无紧急/关注级预警。',
    red?`优先处理红色预警项，处理完成前暂停对应渠道/单品加预算。`:`按预警中心逐条查计划与转化，处理后再追加预算。`,
    ['预警中心'],`红 ${red} / 黄 ${amber}`);
  add('P2','数据链路：保持全量日更，避免伪列混入',
    `所有日级源表末日 ${mds[mds.length-1]}；单品分表 ${num(D.meta&&D.meta.product_count)} 个；实时累计 ${num(rtMeta.records)} 条；12/21 起的 0 / #DIV/0! 公式伪列已按 DATA_CAP 截断。`,
    `每日按 SOP 全量拉取店铺日报、猫红单品日报、打品监控、实时累计源表；不要只补截图中的单个商品。`,
    ['数据管理','数据更新流程'],`覆盖 ${mds.length} 天`);
  const stats=[['目标完成',pct(pace)],['时间进度',pct(timePct)],['站内ROI',stRoi.toFixed(2)],['站外ROI',(outDeal/(outCost||1)).toFixed(2)],['实时记录',fmt0(rtMeta.records)],['预警',red+amber+' 项']];
  const sourceRows=aiDataSources().map(([n,r,u])=>`<tr><td>${esc(n)}</td><td>${esc(r)}</td><td>${esc(u)}</td></tr>`).join('');
  const html=`<div class="note">AI 策略端口基于 <b>店铺日报 / 猫红单品日报 / EHD打品监控 / 站内站外投放 / 实时累计源表 / 目标表 / 预警规则</b> 自动归因，每条建议均附证据与来源；不臆造源表未提供的字段。</div>`+
    `<div class="ai-hero">${stats.map(([l,v])=>`<div class="ai-stat"><div class="v">${esc(v)}</div><div class="l">${esc(l)}</div></div>`).join('')}</div>`+
    `<div class="card ai-card"><div class="card-head"><h2>策略方向（自动生成 · 按优先级排序）</h2><button type="button" class="btn sm" id="copyAi">复制策略简报</button></div><div class="ai-list">`+
    items.map(x=>`<div class="ai-item ${x.level}"><div class="ai-head"><span class="ai-tag ${x.level}">${x.level}</span><b>${esc(x.title)}</b><span class="ai-impact">${esc(x.impact)}</span></div><div class="ai-evidence"><b>证据</b>${esc(x.evidence)}</div><div class="ai-action"><b>策略方向</b>${esc(x.action)}</div><div class="ai-src">来源：${x.sources.map(esc).join(' · ')}</div></div>`).join('')+
    '</div></div>'+
    `<div class="card"><h3>数据源接入状态</h3><div class="table-wrap"><table><thead><tr><th>数据源</th><th>覆盖范围</th><th>进入策略的字段</th></tr></thead><tbody>${sourceRows}</tbody></table></div></div>`+
    `<div class="card"><h3>策略生成口径</h3><div class="hint">目标完成=店铺日报总成交GSV月累计/目标；时间进度=自然日进度；站内ROI=站内成交合计/站内费用合计；站外ROI=成交合计/折后消耗合计，均非日率平均。单品推广费率取猫红单品日报「推广费率」行按GSV加权；实时累计金额按日期求和，比率/ROI/客单价取最新日值。预警沿用可编辑规则。</div></div>`;
  const text=[`EHD店铺经营分析 · AI策略简报（数据截至 ${end}）`,
    ...stats.map(([l,v])=>`${l}：${v}`),'',
    ...items.map((x,i)=>`${i+1}. [${x.level}] ${x.title}\n证据：${x.evidence}\n策略方向：${x.action}\n来源：${x.sources.join(' · ')}\n影响：${x.impact}`)
  ].join('\n');
  return {html,text,items,stats};
}
/* 店铺总览精简版：复用 AI 策略端口，放在单品业绩 Top10 下方 */
function aiOverviewAdviceCard(end){
  const doc=aiAdviceDoc(end);
  if(!doc||!doc.items||!doc.items.length) return '';
  const priority=doc.items.filter(x=>x.level==='P0').concat(doc.items.filter(x=>x.level==='P1')).slice(0,4);
  const picks=priority.length?priority:doc.items.slice(0,4);
  return `<div class="card ai-card" style="margin-top:16px"><div class="card-head"><h2>AI 策略建议</h2><span class="hint">全量数据源自动归因 · 当前展示 ${picks.length} 条高优先级策略 · 跟随顶部时间范围</span><button type="button" class="btn sm" data-go="ai">查看完整 AI 策略建议 →</button></div><div class="ai-list">`+
    picks.map(x=>`<div class="ai-item ${x.level}"><div class="ai-head"><span class="ai-tag ${x.level}">${x.level}</span><b>${esc(x.title)}</b><span class="ai-impact">${esc(x.impact)}</span></div><div class="ai-evidence"><b>证据</b>${esc(x.evidence)}</div><div class="ai-action"><b>策略方向</b>${esc(x.action)}</div><div class="ai-src">来源：${x.sources.map(esc).join(' · ')}</div></div>`).join('')+
    '</div></div>';
}
function renderAI(){
  const end=rangeDates.slice(-1)[0]||latestDate();
  const doc=aiAdviceDoc(end);
  const date=(sopSelDate&&D.sop_daily&&D.sop_daily[sopSelDate])?sopSelDate:end;
  aiText=doc?doc.text:'';
  const body=doc?doc.html:'<div class="empty">当前范围暂无可用数据，无法生成策略建议。</div>';
  $('#page-ai').innerHTML=sopDailyCard(date)+body;
}
/* ===== 直通车关键词板块：金山关键词源表 + 天猫运营SOP知识库策略 ===== */
function kwRows(){
  const kw=D.keyword||{}, d=keywordDate||(kw.meta||{}).date;
  const block=(kw.byDate||{})[d]||kw;
  return Array.isArray(block.rows)?block.rows:[];
}
function kwStatusPill(s){
  const cls=s==='高访客零成交'?'red':s==='高效词'?'green':s==='潜力词'?'amber':'';
  return '<span class="pill '+cls+'">'+esc(s||'—')+'</span>';
}
function kwFilteredRows(){
  const q=String(keywordSearch||'').trim().toLowerCase();
  return kwRows().filter(r=>{
    if(keywordLayer&&r.layer!==keywordLayer) return false;
    if(keywordStatus&&r.status!==keywordStatus) return false;
    if(!q) return true;
    return [r.name,r.layer,r.status].some(v=>String(v||'').toLowerCase().includes(q));
  }).sort((a,b)=>num(b.payAmt)-num(a.payAmt));
}
function kwTableBody(rows){
  if(!rows||!rows.length) return '<tr><td colspan="9" class="muted" style="text-align:center">没有匹配的关键词</td></tr>';
  return rows.map(r=>'<tr>'+
    '<td>'+esc(r.name)+'</td>'+
    '<td>'+esc(r.layer||'—')+'</td>'+
    '<td>'+kwStatusPill(r.status)+'</td>'+
    '<td>'+fmt0(r.visitors)+'</td>'+
    '<td>'+pct(r.cvr)+'</td>'+
    '<td>¥'+fmt0(r.payAmt)+'</td>'+
    '<td>'+fmt0(r.payBuyers)+'</td>'+
    '<td>'+fmt0(r.cart)+'</td>'+
    '<td>¥'+num(r.uvValue).toFixed(2)+'</td>'+
  '</tr>').join('');
}
function kwUpdateTable(){
  const body=$('#keywordRows'); if(body) body.innerHTML=kwTableBody(kwFilteredRows());
  const cnt=$('#keywordCount'); if(cnt) cnt.textContent=kwFilteredRows().length+' / '+kwRows().length;
}
function keywordDoc(){
  const kw=D.keyword||{}, meta=kw.meta||{}, byDate=kw.byDate||{};
  const dates=Object.keys(byDate).sort().reverse();
  const selDate=dates.includes(keywordDate)?keywordDate:(meta.date||dates[0]||'');
  const asc=dates.slice().reverse(), prevDate=asc[asc.indexOf(selDate)-1]||'';
  const cur=byDate[selDate]||kw, sm=cur.summary||{}, rows=kwRows();
  const prev=prevDate?((byDate[prevDate]||{}).summary||null):null;
  const dateOptions=dates.map(d=>'<option value="'+esc(d)+'"'+(d===selDate?' selected':'')+'>'+esc(d)+'（'+fmt0((byDate[d].summary||{}).keywordCount)+' 词）</option>').join('');
  const hist=d=>Object.assign({},((byDate[d]||{}).summary||{}),(meta.history||{})[d]||{});
  const historyRows=dates.slice().reverse().map((d,i,arr)=>{
    const h=hist(d), prev=i?hist(arr[i-1]):null;
    const dd=v=>prev&&prev.visitors?((v-prev.visitors)/prev.visitors):null;
    const dm=v=>prev&&prev.payAmt?((v-prev.payAmt)/prev.payAmt):null;
    const sign=x=>x==null?'—':(num(x)>=0?'+':'')+pct(x);
    const cnt=h.keywordCount!=null?h.keywordCount:h.rows;
    const cvr=h.cvr!=null?h.cvr:(h.visitors?(h.payBuyers||0)/h.visitors:null);
    return '<tr'+(d===selDate?' class="kw-cur-row"':'')+'><td>'+esc(d)+(d===selDate?' <span class="pill green">当前查看</span>':'')+'</td><td>'+fmt0(cnt)+'</td><td>'+fmt0(h.visitors)+' ('+sign(dd(h.visitors))+')</td><td>¥'+fmt0(h.payAmt)+' ('+sign(dm(h.payAmt))+')</td><td>'+(cvr!=null?pct(cvr):'—')+'</td><td>'+(d===selDate?'<button type="button" class="btn sm" data-kw-date="'+esc(d)+'">查看当日明细</button>':'<button type="button" class="btn sm ghost" data-kw-date="'+esc(d)+'">切换当日</button>')+'</td></tr>';
  }).join('');
  const delta=(v,p,unit)=>{
    if(p==null||p===''||isNaN(num(p))) return '';
    const x=num(v)-num(p);
    if(Math.abs(x)<0.0001) return '<div class="delta flat">较前日 持平</div>';
    const s=x>0?'+':'−';
    const txt=unit==='pp'?(s+Math.abs(x*100).toFixed(1)+'pp'):unit==='money'?(s+'¥'+fmt0(Math.abs(x))):(s+fmt0(Math.abs(x)));
    return '<div class="delta '+(x>0?'up':'down')+'">较前日 '+txt+'</div>';
  };
  const stats=[
    ['关键词数',fmt0(sm.keywordCount||rows.length),delta(sm.keywordCount||rows.length,prev?prev.keywordCount:null,'')],
    ['访客数',fmt0(sm.visitors),delta(sm.visitors,prev?prev.visitors:null,'')],
    ['支付金额','¥'+fmt0(sm.payAmt),delta(sm.payAmt,prev?prev.payAmt:null,'money')],
    ['支付转化率',pct(sm.cvr),delta(sm.cvr,prev?prev.cvr:null,'pp')],
    ['加购率',pct(sm.cartRate),delta(sm.cartRate,prev?prev.cartRate:null,'pp')],
    ['零支付词',fmt0(sm.zeroPayCount)+' 个',delta(sm.zeroPayCount,prev?prev.zeroPayCount:null,'')]
  ];
  const layerOrder=Object.keys(cur.layers||{}).sort((a,b)=>num(cur.layers[b])-num(cur.layers[a]));
  const layerRows=layerOrder.map(k=>'<tr><td>'+esc(k)+'</td><td>'+fmt0(cur.layers[k])+'</td><td>'+pct(num(cur.layers[k])/(rows.length||1))+'</td></tr>').join('');
  const statusNote={'高效词':'提价10%，单独建精准计划承接','潜力词':'补半标题长尾词，保持观察','观察词':'保留观察，不盲目加价','高访客零成交':'降价20%或暂停，先查搜索词','零成交低量':'不追加，纳入否定词候选','低量词':'仅保留测试，不进入放量池'};
  const statusOrder=['高效词','潜力词','观察词','高访客零成交','零成交低量','低量词'].filter(k=>cur.statuses&&cur.statuses[k]!=null);
  const statusRows=statusOrder.map(k=>'<tr><td>'+kwStatusPill(k)+'</td><td>'+fmt0(cur.statuses[k])+'</td><td style="text-align:left">'+esc(statusNote[k]||'—')+'</td></tr>').join('');
  const layerOptions='<option value="">全部分层</option>'+layerOrder.map(k=>'<option value="'+esc(k)+'"'+(keywordLayer===k?' selected':'')+'>'+esc(k)+'</option>').join('');
  const statusOptions='<option value="">全部状态</option>'+statusOrder.map(k=>'<option value="'+esc(k)+'"'+(keywordStatus===k?' selected':'')+'>'+esc(k)+'</option>').join('');
  const highRows=(cur.highZero||[]).map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+fmt0(r.visitors)+'</td><td>'+fmt0(r.payBuyers)+'</td><td>降价20% / 暂停</td></tr>').join('')||'<tr><td colspan="4" class="muted">当前无高访客零成交词</td></tr>';
  const negRows=(cur.negatives||[]).map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+fmt0(r.visitors)+'</td><td style="text-align:left">'+esc(r.reason||'—')+'</td></tr>').join('')||'<tr><td colspan="3" class="muted">当前无否定词候选</td></tr>';
  const advice=(cur.advice||[]).map(a=>'<div class="ai-item '+esc(a.level)+'"><div class="ai-head"><span class="ai-tag '+esc(a.level)+'">'+esc(a.level)+'</span><span class="sop-cat">'+esc(a.cat||'策略')+'</span><b>'+esc(a.title)+'</b></div>'+
    '<div class="ai-evidence"><b>证据</b>'+esc(a.evidence)+'</div>'+
    '<div class="ai-basis"><b>知识库依据</b>'+esc(a.basis)+'</div>'+
    '<div class="ai-action"><b>执行动作</b>'+esc(a.action)+'</div>'+
    (a.gap?'<div class="ai-src">口径缺口：'+esc(a.gap)+'</div>':'')+'</div>').join('');
  const sheetList=(meta.sheets||[]).map(s=>esc(s.label)+' '+fmt0(s.rows)+'词').join(' / ');
  const dayBadge='<span class="kw-day-badge">数据日 '+esc(selDate)+(prevDate?' · 较 '+esc(prevDate):'')+'</span>';
  const bar='<div class="kw-tb-inner"><span class="kw-tb-label">关键词数据日</span><select id="keywordDateSel" class="select kw-date-select">'+dateOptions+'</select><span id="keywordDateBadge" class="kw-date-badge">当前查看 <b>'+esc(selDate)+'</b> · '+fmt0(sm.keywordCount||rows.length)+' 词</span><button type="button" class="btn sm" id="copyKeyword">复制 '+esc(selDate)+' 策略简报</button><span class="kw-tb-tip">按源表工作表逐日存档 · 各日独立统计不叠加 · 切换后下方全部联动</span></div>';
  const html='<div class="card"><div class="card-head"><h2>直通车关键词总览 '+dayBadge+'</h2><span class="hint">'+esc(meta.source||'直通车关键词数据')+' · 共 '+dates.length+' 张工作表 · 生成于 '+esc(meta.generatedAt||'—')+'</span></div>'+
    '<div class="ai-hero">'+stats.map(x=>'<div class="ai-stat"><div class="v">'+x[1]+'</div><div class="l">'+x[0]+'</div>'+(x[2]||'')+'</div>').join('')+'</div>'+
    '<div class="hint">口径：源表每天新增一个日期 Sheet，按 Sheet 逐日存档并保留全部历史日浏览，默认展示最新日；各 Sheet 独立统计不叠加'+(sheetList?'（'+sheetList+'）':'')+'；源表仅含流量/成交结果指标，无展现、点击、消耗、出价、质量分和投产比。关键词状态按访客/支付/转化做代理判断，<b>不计算保本投产比</b>，不把「支付金额/访客」当 ROI。源表：'+(meta.url?'<a href="'+esc(meta.url)+'" target="_blank" rel="noopener">直通车关键词数据.xls</a>':'直通车关键词数据.xls')+'</div></div>'+
    '<div class="card"><div class="card-head"><h2>关键词逐日对比</h2><span class="hint">各工作表独立统计不叠加 · 点击「切换当日」查看该日完整明细与策略</span></div><div class="table-wrap"><table><thead><tr><th>数据日</th><th>关键词数</th><th>访客数（环比）</th><th>支付金额（环比）</th><th>支付转化率</th><th>操作</th></tr></thead><tbody>'+historyRows+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>词库分层与五类状态 '+dayBadge+'</h2><span class="hint">知识库§5.4 四层词库 · §5.5 关键词五类状态</span></div><div class="kw-two-col">'+
      '<div><h3>词库分层</h3><div class="table-wrap kw-scroll"><table><thead><tr><th>分层</th><th>词数</th><th>占比</th></tr></thead><tbody>'+layerRows+'</tbody></table></div></div>'+
      '<div><h3>关键词状态</h3><div class="table-wrap kw-scroll"><table><thead><tr><th>状态</th><th>词数</th><th style="text-align:left">处理方向</th></tr></thead><tbody>'+statusRows+'</tbody></table></div></div>'+
    '</div></div>'+
    '<div class="card"><div class="card-head"><h2>关键词明细 '+dayBadge+'</h2><span class="hint">按支付金额降序 · 当前显示 <b id="keywordCount">'+rows.length+' / '+rows.length+'</b> 条</span></div>'+
      '<div class="kw-tools"><input type="search" id="keywordSearch" class="input" placeholder="搜索关键词 / 分层 / 状态" value="'+esc(keywordSearch)+'"><select id="keywordLayer" class="select">'+layerOptions+'</select><select id="keywordStatus" class="select">'+statusOptions+'</select></div>'+
      '<div class="table-wrap kw-scroll"><table><thead><tr><th>关键词</th><th>分层</th><th>状态</th><th>访客</th><th>支付转化率</th><th>支付金额</th><th>支付买家</th><th>加购人数</th><th>UV价值</th></tr></thead><tbody id="keywordRows">'+kwTableBody(kwFilteredRows())+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>高访客零成交词 '+dayBadge+'</h2><span class="hint">访客≥20 且支付买家=0 · 先降价或暂停，不直接放量</span></div><div class="table-wrap kw-scroll"><table><thead><tr><th>关键词</th><th>访客</th><th>支付买家</th><th style="text-align:left">建议动作</th></tr></thead><tbody>'+highRows+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>否定词候选 '+dayBadge+'</h2><span class="hint">每 3–5 天清理一次 · 保留 EHD 自有品牌词</span></div><div class="table-wrap kw-scroll"><table><thead><tr><th>关键词</th><th>访客</th><th style="text-align:left">判定原因</th></tr></thead><tbody>'+negRows+'</tbody></table></div></div>'+
    '<div class="card ai-card"><div class="card-head"><h2>知识库策略建议 '+dayBadge+'</h2><span class="hint">《天猫运营SOP知识库》规则自动归因 · 共 '+((cur.advice||[]).length)+' 条 · 证据按 '+esc(selDate)+' 当日明细生成</span></div><div class="ai-list">'+advice+'</div></div>';
  const text=['EHD店铺经营分析 · 直通车关键词策略简报（数据日 '+esc(selDate)+'，'+esc(meta.generatedAt||'')+'）',
    ...stats.map(x=>x[0]+'：'+x[1]),'',
    ...(cur.advice||[]).map((a,i)=>(i+1)+'. ['+a.level+'/'+a.cat+'] '+a.title+'\n证据：'+a.evidence+'\n知识库依据：'+a.basis+'\n执行动作：'+a.action+(a.gap?'\n口径缺口：'+a.gap:''))
  ].join('\n');
  return {bar,html,text,stats,advice:cur.advice||[]};
}
function switchKeywordDate(v){
  keywordDate=String(v||'');
  keywordSearch='';keywordLayer='';keywordStatus='';
  renderKeyword();
  return true;
}
function renderKeyword(){
  const doc=keywordDoc();
  keywordText=doc.text;
  const box=$('#tbKeyword');
  if(box){box.innerHTML=doc.bar;box.hidden=false;}
  $('#page-keyword').innerHTML=doc.html;
  const sel=$('#keywordDateSel');
  if(sel){sel._kwBound=true;sel.onchange=function(){switchKeywordDate(this.value);};}
  kwUpdateTable();
}
/* ===== 站外推广分析板块：飞书UDS/UDP/腾讯/全媒体在线表 + 天猫运营SOP知识库策略（跟随顶部时间条按日/周/月联动） ===== */
function udData(){ return D.ud||{}; }
function udStatusPill(s){
  const cls=s==='投放中'||s==='放量中'?'green':s==='已停投'?'red':s==='尾量/小量'||s==='尾量/间歇'||s==='尾量/归因'||s==='区间快照'||s==='按日联动'?'amber':'';
  return '<span class="pill '+cls+'">'+esc(s||'—')+'</span>';
}
const UD_ADD_KEYS=['cost','gmv','orders','clicks','imp','conv','fav','cart','noLiveGmv','liveGmv','preOrders','preAmt','directGmv','indirectGmv'];
function udAgg(rows){
  const o={}; UD_ADD_KEYS.forEach(k=>o[k]=0);
  (rows||[]).forEach(r=>UD_ADD_KEYS.forEach(k=>o[k]+=num(r&&r[k])));
  const d=(a,b)=>num(b)?num(a)/num(b):null;
  o.roi=d(o.gmv,o.cost)||0; o.ctr=d(o.clicks,o.imp)||0; o.cvr=d(o.orders,o.clicks)||0;
  o.cpa=d(o.cost,o.orders)||0; o.cpc=d(o.cost,o.clicks)||0; o.cpm=(d(o.cost,o.imp)||0)*1000;
  o.aov=d(o.gmv,o.orders)||0; o.noLiveRate=d(o.noLiveGmv,o.gmv)||0;
  return o;
}
function udSelectedDates(){
  const all=(udData().daily||[]).map(x=>x.date).filter(Boolean);
  if(!all.length) return [];
  const s=rangeStart||all[0], e=rangeEnd||all[all.length-1];
  const f=all.filter(d=>d>=s&&d<=e);
  return f.length?f:[all[all.length-1]];
}
function udPeriodLabel(dates){
  const ds=dates||udSelectedDates(), s=ds[0]||'', e=ds[ds.length-1]||'';
  if(curGran==='day') return s+' 单日';
  if(curGran==='week') return s+' ~ '+e+'（本周）';
  if(curGran==='month'){
    const m=String(s).slice(0,7);
    return m?(m.replace('-','年')+'月'):'本月';
  }
  return s+' ~ '+e;
}
function udPrefix(){ return curGran==='day'?'当日':curGran==='week'?'本周':curGran==='month'?'本月':'当期'; }
function udPeriod(){
  const ud=udData(), dates=udSelectedDates(), bd=ud.byDate||{}, all=(ud.daily||[]).map(x=>x.date);
  const byDate={}; (ud.daily||[]).forEach(r=>byDate[r.date]=r);
  const totalOf=d=>bd[d]&&bd[d].total?bd[d].total:byDate[d];
  const cur=udAgg(dates.map(totalOf)); cur.dates=dates;
  const prevDates=dates.length?all.filter(d=>d<dates[0]).slice(-dates.length):[];
  const prev=prevDates.length?udAgg(prevDates.map(totalOf)):null;
  const roiDelta=prev&&prev.roi?(cur.roi-prev.roi)/prev.roi:null;
  const channels=(ud.channels||[]).filter(c=>c.key!=='total').map(c=>{
    const rows=[];
    dates.forEach(d=>{((bd[d]||{}).channels||[]).forEach(x=>{if(x.key===c.key)rows.push(x);});});
    const a=udAgg(rows);
    const activeDays=rows.filter(x=>num(x.cost)>1).length;
    const lastRow=[...rows].reverse().find(x=>x) || {};
    return {key:c.key,name:c.name,cost:a.cost,gmv:a.gmv,roi:a.cost>=1?a.roi:0,
      orders:a.orders,clicks:a.clicks,imp:a.imp,cpa:a.cost>=1?a.cpa:0,aov:a.aov,
      share:cur.cost?a.cost/cur.cost:0,lastCost:num(lastRow.cost),activeDays,
      status:activeDays>=5?'投放中':activeDays===0?'已停投':'尾量/间歇'};
  }).sort((a,b)=>b.cost-a.cost);
  const products=(ud.products||[]).map(p=>{
    const rows=[];
    dates.forEach(d=>{((bd[d]||{}).products||[]).forEach(x=>{if(x.sheetId===p.sheetId)rows.push(x);});});
    const a=udAgg(rows);
    const activeDays=rows.filter(x=>num(x.cost)>1).length;
    const lastRow=[...rows].reverse().find(x=>x) || {};
    return {sheetId:p.sheetId,name:p.name,platform:p.platform,cost:a.cost,gmv:a.gmv,
      roi:a.cost>=1?a.roi:0,orders:a.orders,clicks:a.clicks,imp:a.imp,
      cpa:a.cost>=1?a.cpa:0,aov:a.aov,share:cur.cost?a.cost/cur.cost:0,
      lastCost:num(lastRow.cost),activeDays,
      status:activeDays>=Math.max(1,Math.ceil(dates.length*0.5))?'放量中':activeDays===0?'已停投':'尾量/小量'};
  }).sort((a,b)=>b.cost-a.cost);
  const daily=(ud.daily||[]).filter(r=>dates.includes(r.date));
  const advice=udAdvice(cur,prev,roiDelta,channels,products,dates);
  return {dates,cur,prev,roiDelta,channels,products,daily,advice};
}
function udAdvice(cur,prev,roiDelta,channels,products,dates){
  const meta=udData().meta||{}, label=dates.length===1?dates[0]:dates[0]+' ~ '+dates[dates.length-1];
  const moneyV=v=>'¥'+fmt0(v);
  const out=[];
  const bad=products.filter(p=>p.cost>=100&&p.roi<1).sort((a,b)=>a.roi-b.roi);
  bad.forEach(p=>out.push({
    level:'P0',cat:'止损信号',
    title:p.name+'站外推广分析投产低于1，先暂停放量并修承接',
    evidence:label+'消耗'+moneyV(p.cost)+'、成交'+moneyV(p.gmv)+'、ROI '+p.roi.toFixed(2)+'、订单'+fmt0(p.orders)+'，低于当期全渠道ROI '+cur.roi.toFixed(2)+'。',
    basis:'知识库§5.5「有点击无成交出价−20%/检查精准度」、§5.6「投产跌破利润线先修承接不加预算」。',
    action:'先停止该品加预算，核对价格/评价/SKU/优惠门槛与投放人群；承接修复前不恢复放量，也不与主力计划抢同一批人群。',
    gap:'源表缺成本、物流、佣金与退款摊销，无法计算§5.1真实保本线；此处用同周期同渠道ROI横向对比而非保本线判定。'
  }));
  const highCpa=products.filter(p=>p.cost>=100&&cur.cpa>0&&p.cpa>cur.cpa*1.3).sort((a,b)=>b.cpa-a.cpa);
  if(highCpa.length) out.push({
    level:'P1',cat:'漏斗诊断',
    title:highCpa[0].name+'转化成本偏高，先查加购/支付层再决定预算',
    evidence:label+'消耗'+moneyV(highCpa[0].cost)+'、成交'+moneyV(highCpa[0].gmv)+'、ROI '+highCpa[0].roi.toFixed(2)+'、CPA '+moneyV(highCpa[0].cpa)+'；当期全渠道CPA '+moneyV(cur.cpa)+'、ROI '+cur.roi.toFixed(2)+'。',
    basis:'知识库§5.5「加购层弱查价格/详情/评价/SKU，支付层弱查优惠门槛/评价信任/客服」、§5.2承接七项。',
    action:'拆开素材点击率与落地页承接：先做≥3套差异素材测点击率，再核对主推规格库存与评价顾虑；前一层未跑通不加预算。',
    gap:'产品表未提供收藏加购与退款分层的连续记录，无法进一步定位到具体漏斗层。'
  });
  if(roiDelta!=null&&roiDelta<=-0.10){
    out.push({level:'P1',cat:'日度波动与退款',
      title:label+' ROI环比回落'+pct(Math.abs(roiDelta))+'，先核承接再放量',
      evidence:label+'消耗'+moneyV(cur.cost)+'、成交'+moneyV(cur.gmv)+'、ROI '+cur.roi.toFixed(2)+'（前一等长周期'+(prev?prev.roi.toFixed(2):'—')+'）；订单'+fmt0(cur.orders)+'、CPA '+moneyV(cur.cpa)+'。',
      basis:'知识库§8.1「任一指标比昨天同期掉超20%先报主管」、§5.2「退款预期已知、原因已归类」、§8.3每日看数口径。',
      action:roiDelta<=-0.20?'跌幅已达20%汇报线，先报主管并暂停加预算；核对退款原因与SKU/详情承诺一致性。':'回落未达20%汇报线，但需盯下一周期是否继续下探；核对退款原因与SKU/详情承诺一致性。',
      gap:'源表退款率(t+1/t+7/t+30)在12月多为空白，站外ROI为账面口径，未扣退款。'});
  }
  const tencent=channels.find(c=>c.key==='tencent'), tails=channels.filter(c=>c.key!=='tencent'&&c.gmv>0);
  if(tencent&&cur.cost>0&&tencent.share>=0.95&&tails.length){
    out.push({level:'P1',cat:'渠道结构',
      title:'当期有效消耗集中在腾讯UDS，确认其他渠道停投原因',
      evidence:label+'腾讯UDS消耗'+moneyV(tencent.cost)+'（占'+pct(tencent.share)+'）、ROI '+tencent.roi.toFixed(2)+'；'+tails.map(c=>c.name+'消耗'+moneyV(c.cost)+'但有'+moneyV(c.gmv)+'尾量成交').join('，')+'。',
      basis:'知识库§5.3四大工具分工与预算占比、§8.3每日计划核对、§5.6「计划衰退静置2–3天不删除，修短板后新建独立计划小额冷启动；严禁新旧计划同时开启」。',
      action:'先核对其他渠道是主动停投还是账户/预算异常；若需重启，旧计划静置2–3天，修素材与承接后新建独立小额计划重新学习。',
      gap:'源表未记录停投原因与匹配/人群设置，需后台计划报表复核。'});
  }
  if(roiDelta!=null&&roiDelta>=0.05&&cur.roi>=2){
    out.push({level:'P2',cat:'预算递增',
      title:'当期ROI回升至'+cur.roi.toFixed(2)+'，主力计划按+30%阶梯小步试探放量',
      evidence:label+'消耗'+moneyV(cur.cost)+'、成交'+moneyV(cur.gmv)+'、ROI '+cur.roi.toFixed(2)+'，较前一等长周期'+(num(roiDelta)>=0?'+':'')+pct(roiDelta)+'；订单'+fmt0(cur.orders)+'、CPA '+moneyV(cur.cpa)+'。',
      basis:'知识库§5.6「基准日预算观察1个完整购买周期→+30%→+30%，边际投产衰减则停止加预算」；§3.1整体目标投产2（口径未定，仅作参考）。',
      action:'仅对已验证的主力计划按+30%试探加预算，观察1个完整购买周期；不同时改预算、目标投产与素材；库存或退款异常立即停加。',
      gap:'真实保本投产比需要货品成本/物流/佣金/退款摊销，当前不可据此判定是否高于利润线。'});
  }
  out.push({level:'P2',cat:'口径与数据缺口',
    title:'UD汇总为站外效果口径，缺成本与退款字段，不能算保本投产比',
    evidence:label+'曝光'+fmt0(cur.imp)+'、点击'+fmt0(cur.clicks)+'、CTR '+pct(cur.ctr)+'、CVR '+pct(cur.cvr)+'；源表缺货品成本、物流包装、平台佣金、优惠让利与退款摊销。已按'+esc(meta.cap||'')+'截断0占位。',
    basis:'知识库§5.1保本投产比=1÷可支配推广费率、§5.5参考线（搜索CTR/CVR）仅作快速定位，站外信息流CTR不可机械套用搜索阈值。',
    action:'补齐成本与退款分摊后再设保本线；站外CTR按自身历史横向比较，优先看ROI、CPA、CVR与退款率趋势，不直接套用搜索CTR 2%警戒线。',
    gap:'源表'+(meta.cap?addDays(meta.cap,1)+'起':'后续')+'全0与#DIV/0!为预填占位；抖音UDS/全媒体0消耗仍有成交属归因尾量，不据此计算ROI。'});
  return out;
}
let udCurPeriod=null;
function udFilteredProducts(){
  const q=String(udSearch||'').trim().toLowerCase();
  const list=(udCurPeriod&&udCurPeriod.products)||(udData().products||[]);
  return list.filter(p=>{
    if(!q) return true;
    return [p.name,p.platform,p.status].some(v=>String(v||'').toLowerCase().includes(q));
  }).sort((a,b)=>num(b.cost)-num(a.cost));
}
function udProductBody(rows){
  if(!rows||!rows.length) return '<tr><td colspan="10" class="muted" style="text-align:center">没有匹配的投放对象</td></tr>';
  return rows.map(p=>'<tr>'+
    '<td>'+esc(p.name)+'</td><td>'+esc(p.platform||'—')+'</td><td>'+udStatusPill(p.status)+'</td>'+
    '<td>¥'+fmt0(p.cost)+'</td><td>'+pct(p.share)+'</td><td>¥'+fmt0(p.gmv)+'</td>'+
    '<td>'+(num(p.cost)>=1?num(p.roi).toFixed(2):'—')+'</td><td>'+fmt0(p.orders)+'</td>'+
    '<td>'+(num(p.cpa)>0?'¥'+fmt0(p.cpa):'—')+'</td><td>¥'+fmt0(p.lastCost)+'</td>'+
  '</tr>').join('');
}
function udUpdateProducts(){
  const body=$('#udProductRows'); if(body) body.innerHTML=udProductBody(udFilteredProducts());
  const cnt=$('#udProductCount'); if(cnt) cnt.textContent=udFilteredProducts().length+' / '+((udCurPeriod&&udCurPeriod.products)||(udData().products||[])).length;
}
function udDoc(){
  const ud=udData(), meta=ud.meta||{}, per=udPeriod();
  udCurPeriod=per;
  const cur=per.cur, prev=per.prev, dates=per.dates, prefix=udPrefix(), label=udPeriodLabel(dates);
  const signPct=v=>(num(v)>=0?'+':'')+pct(v);
  const roiDelta=per.roiDelta;
  const stats=[
    [prefix+'消耗','¥'+fmtW(cur.cost)],
    [prefix+'成交','¥'+fmtW(cur.gmv)],
    [prefix+'ROI',cur.roi.toFixed(2)+(roiDelta==null?'':' ('+signPct(roiDelta)+')')],
    [prefix+'订单数',fmt0(cur.orders)],
    [prefix+'转化成本 CPA',cur.cost>=1?'¥'+fmt0(cur.cpa):'—'],
    [prefix+'点击 / 转化率',fmt0(cur.clicks)+' / '+pct(cur.cvr)],
    [prev?'前一等长周期ROI':'环比参考',prev?prev.roi.toFixed(2):'—'],
    ['有数天数',dates.length+' 天']
  ];
  const dailyAll=ud.daily||[];
  const dailyRows=per.daily.map((r,i)=>{
    const idx=dailyAll.indexOf(r);
    const p=dailyAll[idx-1], dod=p&&p.roi?((r.roi-p.roi)/p.roi):null;
    const roiCls=r.roi>=2?'down':r.roi<1.5?'up':'';
    return '<tr><td>'+esc(r.date)+'</td><td>¥'+fmt0(r.cost)+'</td><td>¥'+fmt0(r.gmv)+'</td>'+
      '<td class="'+roiCls+'"><b>'+num(r.roi).toFixed(2)+'</b></td>'+
      '<td>'+(dod==null?'—':(num(dod)>=0?'+':'')+pct(dod))+'</td>'+
      '<td>'+fmt0(r.orders)+'</td><td>'+(num(r.cpa)>0?'¥'+fmt0(r.cpa):'—')+'</td>'+
      '<td>'+fmt0(r.clicks)+'</td><td>'+pct(r.cvr)+'</td></tr>';
  }).join('')||'<tr><td colspan="9" class="muted" style="text-align:center">所选范围无逐日数据</td></tr>';
  const xp=xhsPeriod(), xm=(xhsData().meta||{}), xdaily=!!(xhsData().byDate);
  const wb=weiboData(), wt=wb.total||{}, wm=wb.meta||{};
  // 跨口径全渠道总汇总：UDS（按所选周期）+ 小红书（按所选周期）+ 微博广告后台（月度快照）
  const allCost=cur.cost+xp.cost+num(wt.cost);
  const allGmv=cur.gmv+xp.gmv+num(wt.gmv);
  const allOrders=cur.orders+num(wt.orders);
  const allStats=[
    ['跨口径总消耗','¥'+fmtW(allCost)],
    ['跨口径总成交','¥'+fmtW(allGmv)],
    ['综合ROI',allCost>=1?(allGmv/allCost).toFixed(2):'—'],
    ['合计订单（小红书无订单列）',fmt0(allOrders)],
    ['三源构成','UDS ¥'+fmtW(cur.cost)+' + 小红书 ¥'+fmtW(xp.cost)+' + 微博 ¥'+fmtW(num(wt.cost))]
  ];
  const channelRows=per.channels.map(c=>'<tr>'+
    '<td>'+esc(c.name)+'</td><td>'+udStatusPill(c.status)+'</td>'+
    '<td>¥'+fmt0(c.cost)+'</td><td>'+pct(c.share)+'</td><td>¥'+fmt0(c.gmv)+'</td>'+
    '<td>'+(num(c.cost)>=1?'<b>'+num(c.roi).toFixed(2)+'</b>':'—')+'</td>'+
    '<td>'+fmt0(c.orders)+'</td><td>¥'+fmt0(c.lastCost)+'</td><td>'+fmt0(c.activeDays)+' / '+dates.length+'</td>'+
  '</tr>').join('')+(num(xp.cost)>0?'<tr class="ud-xhs-row">'+
    '<td>小红书</td><td>'+udStatusPill(xdaily?'按日联动':'区间快照')+'</td>'+
    '<td>¥'+fmt0(xp.cost)+'</td><td title="小红书为独立口径，不并入飞书UDS日级合计与占比">—</td>'+
    '<td>¥'+fmt0(xp.gmv)+'</td><td><b>'+num(xp.roi).toFixed(2)+'</b></td>'+
    '<td title="源表无付款订单列">—</td><td>—</td>'+
    '<td title="'+esc(xm.range||'')+'">'+(xdaily?fmt0(xp.dates.length)+' / '+dates.length:'区间汇总')+'</td>'+
  '</tr>':'')+(num(wt.cost)>0?'<tr class="ud-weibo-row">'+
    '<td>微博（广告后台）</td><td>'+udStatusPill('区间快照')+'</td>'+
    '<td>¥'+fmt0(wt.cost)+'</td><td title="微博广告后台为独立口径，不并入飞书UDS日级合计与占比">—</td>'+
    '<td>¥'+fmt0(wt.gmv)+'</td><td><b>'+num(wt.roi).toFixed(2)+'</b></td>'+
    '<td>'+fmt0(wt.orders)+'</td><td>—</td>'+
    '<td title="'+esc(wm.range||'')+'">区间汇总</td>'+
  '</tr>':'');
  const monthRows=(ud.months||[]).map(m=>'<tr><td>'+esc(m.month)+(m.partial?'（截至'+esc((meta.cap||'').slice(5))+'）':'')+'</td>'+
    '<td>¥'+fmtW(m.cost)+'</td><td>¥'+fmtW(m.gmv)+'</td><td>'+num(m.roi).toFixed(2)+'</td><td>'+fmt0(m.orders)+'</td></tr>').join('');
  const adviceHtml=per.advice.map(a=>'<div class="ai-item '+esc(a.level)+'"><div class="ai-head"><span class="ai-tag '+esc(a.level)+'">'+esc(a.level)+'</span>'+
    '<span class="sop-cat">'+esc(a.cat||'策略')+'</span><b>'+esc(a.title)+'</b></div>'+
    '<div class="ai-evidence"><b>证据</b>'+esc(a.evidence)+'</div>'+
    '<div class="ai-basis"><b>知识库依据</b>'+esc(a.basis)+'</div>'+
    '<div class="ai-action"><b>执行动作</b>'+esc(a.action)+'</div>'+
    (a.gap?'<div class="ai-src">口径缺口：'+esc(a.gap)+'</div>':'')+'</div>').join('');
  const noDataNote=(rangeStart&&rangeEnd&&dates.length&&(rangeStart>dates[dates.length-1]||rangeEnd<dates[0]))
    ?'<div class="note">⚠ 所选范围无站外推广分析数据，展示最近可用日期 '+esc(dates[0])+'（非所选日期数据）</div>':'';
  const html=noDataNote+'<div class="card"><div class="card-head"><h2>站外推广分析 · '+esc(label)+'</h2><span class="hint">'+esc(meta.source||'EHD数据在线表-UDS、UDP、腾讯-2026年')+' · 按所选日期联动 · '+esc(dates[0]||'—')+' ~ '+esc(dates[dates.length-1]||'—')+'</span><button type="button" class="btn sm" id="copyUd">复制站外推广分析策略简报</button></div>'+
    '<div class="ai-hero">'+stats.map(x=>'<div class="ai-stat"><div class="v">'+x[1]+'</div><div class="l">'+x[0]+'</div></div>').join('')+'</div>'+
    '<div class="hint">上方 8 项为飞书 UDS 口径：'+prefix+'ROI = '+prefix+'成交金额 ÷ '+prefix+'花费，按所选周期先汇总再计算，不取日率平均；订单取「总成交量」；全渠道 = 腾讯UDS + 抖音UDS + 全媒体智汇投。源表自 '+esc(meta.cap?addDays(meta.cap,1):'—')+' 起为 0 / #DIV/0! 占位，已截断；'+esc(meta.dateAlignNote||'')+' 源表：<a href="'+esc(meta.url||'https://my.feishu.cn/wiki/TgwdwVhb4iONTMkPMK5cUe56ncb')+'" target="_blank" rel="noopener">飞书站外推广分析在线表</a></div>'+
    '<div class="all-channel-hero"><div class="all-channel-title">跨口径全渠道总汇总（UDS + 小红书 + 微博广告后台 · 仅作全盘总览，不并入各平台内部ROI与渠道占比）</div>'+
    '<div class="ai-hero">'+allStats.map(x=>'<div class="ai-stat"><div class="v">'+x[1]+'</div><div class="l">'+x[0]+'</div></div>').join('')+'</div></div></div>'+
    '<div class="card"><div class="card-head"><h2>渠道结构</h2><span class="hint">按所选范围拆分 · 腾讯UDS渠道日期已按全渠道汇总校正对齐 · 小红书按所选日期联动、微博广告后台为区间快照，均为独立口径不并入UDS占比</span></div><div class="table-wrap ud-scroll"><table><thead><tr><th>渠道</th><th>状态</th><th>'+prefix+'消耗</th><th>消耗占比</th><th>'+prefix+'成交</th><th>ROI</th><th>订单</th><th>最新日消耗</th><th>有效投放天数</th></tr></thead><tbody>'+channelRows+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>商品 / 投放对象拆分</h2><span class="hint">当前显示 <b id="udProductCount">'+per.products.length+' / '+per.products.length+'</b> 条 · 按'+prefix+'消耗降序</span></div>'+
      '<div class="kw-tools"><input type="search" id="udSearch" class="input" placeholder="搜索商品 / 平台 / 状态" value="'+esc(udSearch)+'"></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>商品</th><th>平台</th><th>状态</th><th>'+prefix+'消耗</th><th>占比</th><th>'+prefix+'成交</th><th>ROI</th><th>订单</th><th>CPA</th><th>最新日消耗</th></tr></thead><tbody id="udProductRows">'+udProductBody(per.products)+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>'+(dates.length&&dates[0].startsWith('2026-12')?'12月逐日表现':'逐日表现')+'</h2><span class="hint">'+esc(dates[0]||'—')+' ~ '+esc(dates[dates.length-1]||'—')+' · 共 '+dates.length+' 天 · 最新日消耗 ¥'+fmt0(per.daily.length?per.daily[per.daily.length-1].cost:0)+'</span></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>日期</th><th>消耗</th><th>成交</th><th>ROI</th><th>ROI环比</th><th>订单</th><th>CPA</th><th>点击</th><th>转化率</th></tr></thead><tbody>'+dailyRows+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>月度趋势</h2><span class="hint">全年参考（不随选日变化） · 1–11月为整月，12月为截至 '+esc((meta.cap||'').slice(5))+' 累计</span></div><div class="table-wrap"><table><thead><tr><th>月份</th><th>消耗</th><th>成交</th><th>ROI</th><th>订单</th></tr></thead><tbody>'+monthRows+'</tbody></table></div></div>'+
    '<div class="card ai-card"><div class="card-head"><h2>推荐调整策略</h2><span class="hint">《天猫运营SOP知识库》规则自动归因 · 当前范围 '+esc(label)+' · 共 '+per.advice.length+' 条</span></div><div class="ai-list">'+adviceHtml+'</div></div>'+
    '<div class="card"><h3>口径与红线</h3><div class="hint">站外推广分析为站外效果口径，源表缺货品成本、物流包装、平台佣金、优惠让利与退款摊销，<b>不能计算保本投产比</b>，不把账面ROI当利润线；信息流CTR不机械套用搜索CTR参考线。抖音UDS与全媒体智汇投12/9后零消耗仍有成交，属归因尾量，不据此算ROI。退款率(t+1/t+7/t+30)在12月多为空白，放量前须结合店铺退款率核实承接。</div></div>';
  const text=['EHD店铺经营分析 · 站外推广分析策略简报（'+label+'）',
    ...stats.map(x=>x[0]+'：'+x[1]),
    '【跨口径全渠道总汇总（UDS+小红书+微博，仅作总览）】'+allStats.map(x=>x[0]+'：'+x[1]).join('；'),'',
    ...per.advice.map((a,i)=>(i+1)+'. ['+a.level+'/'+a.cat+'] '+a.title+'\n证据：'+a.evidence+'\n知识库依据：'+a.basis+'\n执行动作：'+a.action+(a.gap?'\n口径缺口：'+a.gap:''))
  ].join('\n');
  return {html,text,advice:per.advice};
}
/* ===== 腾讯UD推广计划分析与调整（麦斯真实成交口径 · 静态快照 2026-12-01~12-24） ===== */
let udPlanAction='';
function udPlanData(){ return D.ud_plan||{}; }
function udPlanFilter(v){ udPlanAction=v||''; renderUD(); }
function udPlanBadge(a){
  const cls=a==='加量'||a==='加量测试'?'down':(a==='收缩'||a==='关停'?'up':'');
  return '<span class="'+cls+'"><b>'+esc(a)+'</b></span>';
}
function udPlanText(){
  const p=udPlanData();
  if(!p||!p.rows||!p.rows.length) return '';
  const m=p.meta||{}, rc=p.reconciliation||{}, t=p.total||{}, cnt=p.counts||{};
  const out=['EHD店铺经营分析 · 腾讯UD推广计划分析与调整（'+esc(m.range||'')+' · 麦斯真实成交口径）',
    '样本：'+(m.sample||'')+'，共 '+p.rows.length+' 条；合计消耗 ¥'+fmt0(t.cost)+'、成交 ¥'+fmt0(t.gmv)+'、成交ROI '+num(t.roi).toFixed(2),
    '口径对照：真实成交ROI '+num(rc.realDealRoi).toFixed(2)+' / 下单ROI '+num(rc.realOrderRoi).toFixed(2)+'；腾讯广告后台回传ROI '+num(rc.adqRoi).toFixed(2)+'（仅回传约37%下单、42%成交，后端成交以麦斯为准）',
    '调整分档：加量 '+(cnt['加量']||0)+' / 加量测试 '+(cnt['加量测试']||0)+' / 维持 '+(cnt['维持']||0)+' / 收缩 '+(cnt['收缩']||0)+' / 关停 '+(cnt['关停']||0),''];
  (p.advice||[]).forEach((a,i)=>out.push((i+1)+'. '+a));
  out.push('','【加量执行清单】');
  (p.scaleUp||[]).forEach(s=>out.push('['+s.priority+'] '+s.name+'（ID '+s.adId+' / 账户 '+s.accountId+'）消耗¥'+fmt0(s.cost)+' ROI '+num(s.roi).toFixed(2)+' → '+s.method+'：'+s.do));
  out.push('','【全部计划调整明细】');
  (p.rows||[]).forEach(r=>out.push(r.action+' | '+r.name+' | 消耗¥'+fmt0(r.cost)+' | 转化'+r.conv+' | 下单'+r.orders+' | 成交'+r.deals+' | 成交¥'+fmt0(r.gmv)+' | 成交ROI '+num(r.roi).toFixed(2)+' | 下单ROI '+num(r.orderRoi).toFixed(2)+' | '+r.reason));
  out.push('','【加量方式】');
  ((p.rules||{}).scaleMethods||[]).forEach(x=>out.push(x.name+'：适用 '+x.when+'；'+x.how));
  out.push('','【三条铁律】');
  ((p.rules||{}).ironRules||[]).forEach((x,i)=>out.push((i+1)+'. '+x));
  out.push('','【数值拉齐三步】');
  ((p.rules||{}).fixSteps||[]).forEach((x,i)=>out.push((i+1)+'. '+x));
  const ca=udCreativeAdvice();
  if(ca.length){
    out.push('','【素材创意级 AI 策略建议（版位/定向/批次/落地页拆解）】');
    ca.forEach((a,i)=>out.push((i+1)+'. ['+a.level+'] '+a.cat+' · '+a.title+'｜证据：'+a.evidence+'｜执行动作：'+a.action+(a.gap?'｜口径缺口：'+a.gap:'')));
  }
  const actionRows=udCreativeActionRows();
  if(actionRows.length){
    out.push('','【腾讯UD投放分析 · 素材创意行动方向（加量执行清单 '+actionRows.length+' 条）】');
    actionRows.forEach((r,i)=>out.push((i+1)+'. ['+r.priority+'] '+r.name+'（广告ID '+r.adId+' / 账户 '+r.accountId+'）｜'+r.method+'｜'+r.slot+' × '+r.target+' × 批次 '+r.batch+' × '+r.page+'｜'+r.creativeAction+'｜'+r.watch));
  }
  const mat=p.material||{}, ms=mat.summary||{};
  if(mat.top&&mat.top.length){
    out.push('','【麦斯素材数据汇总（Top'+mat.top.length+' · 区间汇总）】',
      '素材 '+fmt0(mat.count)+' 条、消耗 ¥'+fmt0(ms.cost)+'（覆盖广告表 '+num(ms.coverage).toFixed(1)+'%）、点击 '+fmt0(ms.clicks)+'、转化 '+fmt0(ms.conv)+'、转化成本 ¥'+fmt0(ms.convCost)+'；'+String(mat.caliber||''));
    mat.top.slice(0,10).forEach((r,i)=>out.push((i+1)+'. '+r.name+'（ID '+r.id+'）消耗¥'+fmt0(r.cost)+' / CTR '+num(r.ctr).toFixed(2)+'% / 转化 '+fmt0(r.conv)+' / 转化成本 ¥'+fmt0(r.convCost)));
  }
  out.push('','口径红线：知识库§5.1保本投产比需扣货品成本/物流/佣金/让利/退款摊销，本表缺成本字段，不计算保本线，不臆造利润线。');
  return out.join('\n');
}
function udPlanHtml(){
  const p=udPlanData();
  if(!p||!p.rows||!p.rows.length) return '';
  const m=p.meta||{}, rc=p.reconciliation||{}, t=p.total||{}, cnt=p.counts||{}, rules=p.rules||{};
  const acts=['加量','加量测试','维持','收缩','关停'];
  const rows=udPlanAction?p.rows.filter(r=>r.action===udPlanAction):p.rows;
  const statHtml=[
    ['有效广告样本',p.rows.length+' 条'],
    ['样本合计消耗','¥'+fmtW(t.cost)],
    ['样本合计成交','¥'+fmtW(t.gmv)],
    ['真实成交ROI',num(t.roi).toFixed(2)],
    ['后台回传ROI',num(rc.adqRoi).toFixed(2)],
    ['真实下单ROI',num(rc.realOrderRoi).toFixed(2)]
  ].map(x=>'<div class="ai-stat"><div class="v">'+x[1]+'</div><div class="l">'+x[0]+'</div></div>').join('');
  const filterOpts='<option value="">全部调整建议（'+p.rows.length+'）</option>'+acts.map(a=>'<option value="'+esc(a)+'"'+(udPlanAction===a?' selected':'')+'>'+esc(a)+'（'+(cnt[a]||0)+'）</option>').join('');
  const planRows=rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>¥'+fmt0(r.cost)+'</td><td>'+fmt0(r.conv)+'</td><td>'+fmt0(r.orders)+'</td><td>'+fmt0(r.deals)+'</td><td>¥'+fmt0(r.gmv)+'</td>'+
    '<td class="'+(r.roi>=2?'down':r.roi<1?'up':'')+'"><b>'+num(r.roi).toFixed(2)+'</b></td><td>'+num(r.orderRoi).toFixed(2)+'</td><td>'+udPlanBadge(r.action)+'</td><td>'+esc(r.reason)+'</td></tr>').join('')||
    '<tr><td colspan="10" class="muted" style="text-align:center">该档位无计划</td></tr>';
  const scaleRows=(p.scaleUp||[]).map(s=>'<tr><td class="'+(s.priority==='高'?'up':'')+'"><b>'+esc(s.priority)+'</b></td><td>'+esc(s.name)+'</td><td>'+esc(s.adId)+'</td><td>'+esc(s.accountId)+'</td><td>¥'+fmt0(s.cost)+'</td>'+
    '<td><b>'+num(s.roi).toFixed(2)+'</b></td><td>'+esc(s.method)+'</td><td>'+esc(s.do)+'</td></tr>').join('');
  const adviceHtml=(p.advice||[]).map(a=>{
    const lv=(String(a).match(/^P[012]/)||['P2'])[0];
    return '<div class="ai-item '+lv.toLowerCase()+'"><div class="ai-head"><span class="ai-tag '+lv.toLowerCase()+'">'+lv+'</span><b>'+esc(a.replace(/^P[012]\s*/,''))+'</b></div></div>';
  }).join('');
  const methodHtml=(rules.scaleMethods||[]).map(x=>'<div class="ai-item"><div class="ai-head"><b>'+esc(x.name)+'</b></div><div class="ai-evidence"><b>适用</b>'+esc(x.when)+'</div><div class="ai-action"><b>操作</b>'+esc(x.how)+'</div></div>').join('');
  const ruleRows=(rules.threshold||[]).map(r=>'<tr><td>'+udPlanBadge(r.action)+'</td><td>'+esc(r.rule)+'</td><td>'+(cnt[r.action]||0)+' 条</td></tr>').join('');
  return '<div class="card ai-card"><div class="card-head"><h2>腾讯UD推广计划分析与调整</h2><span class="hint">分析快照 · '+esc(m.range||'')+' · '+esc(m.source||'麦斯真实成交数据')+' · 不随顶部时间条变化</span><button type="button" class="btn sm" id="copyUdPlan">复制计划与素材创意执行简报</button></div>'+
    '<div class="ai-hero">'+statHtml+'</div>'+
    '<div class="note">口径拉齐：'+esc(rc.note||'')+' 全盘消耗 ¥'+fmtW(rc.costMaiSi)+'、下单 '+fmt0(rc.orders)+'、成交 '+fmt0(rc.deals)+'、成交 ¥'+fmtW(rc.gmv)+'；真实成交ROI '+num(rc.realDealRoi).toFixed(2)+' / 下单ROI '+num(rc.realOrderRoi).toFixed(2)+'，而非后台回传ROI '+num(rc.adqRoi).toFixed(2)+'。</div>'+
    '<div class="hint">样本口径：'+esc(m.sample||'')+'，按真实成交ROI降序；样本合计消耗 ¥'+fmt0(t.cost)+'、成交 ¥'+fmt0(t.gmv)+'、ROI '+num(t.roi).toFixed(2)+'。</div></div>'+
    '<div class="card"><div class="card-head"><h2>计划调整明细（'+p.rows.length+' 条）</h2><span class="hint">当前显示 '+rows.length+' / '+p.rows.length+' 条 · 按成交ROI降序</span></div>'+
      '<div class="kw-tools"><select id="udPlanActionSel" class="input" onchange="udPlanFilter(this.value)">'+filterOpts+'</select></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>广告名称</th><th>消耗</th><th>转化数</th><th>下单量</th><th>成交量</th><th>成交金额</th><th>成交ROI</th><th>下单ROI</th><th>调整建议</th><th>理由</th></tr></thead><tbody>'+planRows+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>加量执行清单（含广告ID，后台可直接搜索）</h2><span class="hint">共 '+(p.scaleUp||[]).length+' 条高ROI广告 · 阶梯加量，不翻倍</span></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>优先级</th><th>广告名称</th><th>广告ID</th><th>账户ID</th><th>消耗</th><th>成交ROI</th><th>加量方式</th><th>具体动作</th></tr></thead><tbody>'+scaleRows+'</tbody></table></div></div>'+
    '<div class="card ai-card"><div class="card-head"><h2>怎么调整 · 分档规则与加量方式</h2><span class="hint">基于麦斯真实成交ROI · 知识库§5.1保本线口径红线</span></div>'+
      '<div class="table-wrap"><table><thead><tr><th>调整建议</th><th>判定规则</th><th>条数</th></tr></thead><tbody>'+ruleRows+'</tbody></table></div>'+
      '<div class="ai-list">'+methodHtml+'</div>'+
      '<h3>加量三条铁律</h3><div class="hint">'+(rules.ironRules||[]).map((x,i)=>(i+1)+'. '+esc(x)).join('<br>')+'</div>'+
      '<h3>数值拉齐三步（治本）</h3><div class="hint">'+(rules.fixSteps||[]).map((x,i)=>(i+1)+'. '+esc(x)).join('<br>')+'</div></div>'+
    '<div class="card ai-card"><div class="card-head"><h2>计划分析结论与执行优先级</h2><span class="hint">P0 先止血 → P1 调结构 → P2 口径红线</span></div><div class="ai-list">'+adviceHtml+'</div></div>';
}
/* ===== 站外推广分析 · 素材创意级拆解与策略（腾讯UD 麦斯真实成交口径） ===== */
let udCreativeSlot='';
function udCreativeParse(name){
  const s=String(name||'');
  const slot=(s.match(/视频号\+公众号\+PCAD|视频号\+公众号|视频号\+小程序|多版位|仅视频号|公众号|视频号|智投/)||['其他版位'])[0];
  const target=(s.match(/女25以上|不限25以上|女25-59|女1939|女不限|通投|不限/)||['未标注'])[0];
  const m4=s.match(/(\d{4})素材\d?[-]?(\d{4})?/)||s.match(/(\d{4})-(\d{4})/)||s.match(/-(\d{4})$/);
  const batch=m4?(m4[1]+(m4[2]?'-'+m4[2]:'')):'—';
  const page=(s.match(/官页\+H5|官页|H5|落地页测试/)||['默认页'])[0];
  const sku=(s.match(/蓬松防脱|免洗喷雾发膜|防脱洗发水/)||['主推防脱'])[0];
  return {slot,target,batch,page,sku};
}
function udCreativeRows(){
  const p=udPlanData(), rows=(p.rows||[]).map(r=>Object.assign({},r,udCreativeParse(r.name)));
  return rows.sort((a,b)=>num(b.roi)-num(a.roi));
}
function udCreativeGroups(rows){
  const g={};
  rows.forEach(r=>{ if(r.batch&&r.batch!=='—') (g[r.batch]=g[r.batch]||[]).push(r); });
  return Object.keys(g).map(k=>({batch:k,items:g[k].slice().sort((a,b)=>num(b.roi)-num(a.roi))}))
    .filter(x=>x.items.length>=2&&num(x.items[0].roi)-num(x.items[x.items.length-1].roi)>=0.25)
    .sort((a,b)=>(num(b.items[0].roi)-num(b.items[b.items.length-1].roi))-(num(a.items[0].roi)-num(a.items[a.items.length-1].roi)));
}
function udCreativeAdvice(){
  const out=[], rows=udCreativeRows(), groups=udCreativeGroups(rows);
  if(!rows.length) return out;
  const brief=r=>'「'+r.name+'」消耗 ¥'+fmt0(r.cost)+'、成交 ¥'+fmt0(r.gmv)+'、真实成交ROI '+num(r.roi).toFixed(2)+'、下单ROI '+num(r.orderRoi).toFixed(2)+'、下单 '+fmt0(r.orders)+'、成交 '+fmt0(r.deals)+'（版位 '+r.slot+' / 定向 '+r.target+' / 素材批次 '+r.batch+' / 落地页 '+r.page+' / 规格 '+r.sku+'）';
  // P0：关停或 ROI<1 素材，逐条点名（按消耗降序前 3）
  const stop=rows.filter(r=>r.action==='关停'||num(r.roi)<1).sort((a,b)=>num(b.cost)-num(a.cost)).slice(0,3);
  stop.forEach(r=>{
    const reuse=groups.find(g=>g.items.some(x=>x.name===r.name)&&num(g.items[0].roi)>num(r.roi)+0.3);
    out.push({level:'P0',cat:'素材止损',obj:r.name,
      title:'素材关停 · '+r.name.slice(0,36)+'（ROI '+num(r.roi).toFixed(2)+'）',
      evidence:brief(r)+'。'+(reuse?'同批次素材在「'+reuse.items[0].name+'」ROI '+num(reuse.items[0].roi).toFixed(2)+'，可直接迁移预算。':''),
      basis:'麦斯真实成交口径（后端成交以麦斯为准，后台回传仅约 37% 下单）；知识库 §5.6 边际投产衰减即停止加预算、§8.3 每日核对消耗/产出/ROI。',
      action:'暂停该素材计划，先核前 3 秒钩子、卖点表达与落地页一致性；'+(reuse?'预算迁至同素材高 ROI 版位「'+reuse.items[0].slot+'」并观察 T+2 真实成交 ROI；':'另开 ≥3 套新脚本/新素材小预算测，不一次大幅关停主力计划。'),
      gap:'缺货品成本/物流/佣金/退款摊销，不计算保本投产比'});
  });
  // P1：同素材跨版位复用差异（真实素材级对照）
  groups.slice(0,3).forEach(g=>{
    const best=g.items[0], worst=g.items[g.items.length-1], diff=num(best.roi)-num(worst.roi);
    out.push({level:'P1',cat:'素材跨版位复用',obj:g.batch,
      title:'同素材「'+g.batch+'」跨版位 ROI 相差 '+diff.toFixed(2)+'：优选 '+best.slot,
      evidence:g.items.map(x=>x.slot+'「'+x.name+'」消耗 ¥'+fmt0(x.cost)+'、真实成交ROI '+num(x.roi).toFixed(2)+'、下单ROI '+num(x.orderRoi).toFixed(2)).join('；')+'。',
      basis:'同一素材在不同版位/定向的承接效率差异反映版位与人群匹配度，不靠盲目加预算解决；知识库 §5.5 分层诊断与 §5.6 预算阶梯。',
      action:'优先把「'+worst.slot+'」该素材预算按 ≤20% 收缩，迁至「'+best.slot+'」对应计划并按 +30% 阶梯加量；保留低效版位小预算观察 1 个完整购买周期，验证是否需换定向或落地页。',
      gap:''});
  });
  // P1：高效素材加量复制（逐条点名前 3）
  rows.filter(r=>r.action==='加量'||r.action==='加量测试').slice(0,3).forEach(r=>{
    out.push({level:'P1',cat:'素材加量复制',obj:r.name,
      title:'素材加量 · '+r.name.slice(0,36)+'（ROI '+num(r.roi).toFixed(2)+'）',
      evidence:brief(r)+'。',
      basis:'麦斯真实成交口径；知识库 §5.6 基准→+30%→+30% 阶梯递增、单次不超过 +50%，边际投产衰减即停止加预算。',
      action:'日预算阶梯 +30%（约 ¥'+fmt0(num(r.cost)*0.3)+'），同步复制该素材到相近定向/版位做小预算 A/B 测试；不同时改素材、出价与落地页，盯 T+1/T+2 真实成交 ROI 与主推规格库存。',
      gap:''});
  });
  // P1：收缩素材做创意迭代（按消耗前 3）
  rows.filter(r=>r.action==='收缩'&&num(r.cost)>=3000).sort((a,b)=>num(b.cost)-num(a.cost)).slice(0,3).forEach(r=>{
    out.push({level:'P1',cat:'素材迭代',obj:r.name,
      title:'素材迭代 · '+r.name.slice(0,36)+'（消耗 ¥'+fmt0(r.cost)+' / ROI '+num(r.roi).toFixed(2)+'）',
      evidence:brief(r)+'。',
      basis:'知识库 §5.5 点击层弱先换主图/素材、支付层弱先修价格/评价/优惠门槛；§5.6 单次调整不超过 −20%。',
      action:'预算先收缩 20%（约 ¥'+fmt0(num(r.cost)*0.2)+'）而非直接关停；按该素材的版位「'+r.slot+'」与定向「'+r.target+'」换前 3 秒钩子/场景演示/优惠表达，落地页「'+r.page+'」同步核价格与评价顾虑，观察 T+2 真实成交 ROI 再决定恢复或停投。',
      gap:''});
  });
  // P2：版位 × 定向素材结构汇总
  const stat=(field)=>{
    const m={}; rows.forEach(r=>{const a=m[r[field]]=m[r[field]]||{c:0,g:0,n:0};a.c+=num(r.cost);a.g+=num(r.gmv);a.n++;});
    return Object.keys(m).map(k=>({k,cost:m[k].c,gmv:m[k].g,roi:m[k].c?m[k].g/m[k].c:0,n:m[k].n})).sort((a,b)=>b.roi-a.roi);
  };
  const slots=stat('slot'), targets=stat('target');
  const topSlot=slots[0], botSlot=slots[slots.length-1], topT=targets[0], botT=targets[targets.length-1];
  out.push({level:'P2',cat:'素材结构方向',
    title:'版位与定向素材效率：优选 '+topSlot.k+'（ROI '+topSlot.roi.toFixed(2)+'）/ '+topT.k+'（ROI '+topT.roi.toFixed(2)+'）',
    evidence:'版位：'+slots.map(x=>x.k+' '+x.n+'条 ¥'+fmt0(x.cost)+' ROI '+x.roi.toFixed(2)).join('；')+'。定向：'+targets.map(x=>x.k+' '+x.n+'条 ¥'+fmt0(x.cost)+' ROI '+x.roi.toFixed(2)).join('；')+'。',
    basis:'站外效果口径按麦斯真实成交归因；不同版位/定向承接不同人群，素材创意需按版位与定向分别迭代，不做跨版位 ROI 简单排名。',
    action:'新素材优先在「'+topSlot.k+' × '+topT.k+'」组合小预算测；低效组合「'+botSlot.k+' × '+botT.k+'」先换素材表达与落地页，连续 2 天 ROI 不改善再收缩；按素材批次沉淀高 ROI 脚本模板。',
    gap:'信息流 CTR 不套搜索 CTR 参考线；缺成本字段不计算保本投产比'});
  out.push({level:'P2',cat:'口径红线',
    title:'素材效果以麦斯真实成交为唯一归因，不臆造保本投产比',
    evidence:'腾讯广告后台回传仅约 '+num((udPlanData().reconciliation||{}).callbackOrderRate||37)+'% 下单、'+num((udPlanData().reconciliation||{}).callbackDealRate||42)+'% 成交；样本为消耗≥1000 元且转化≥5 的有效广告，覆盖 '+udCreativeRows().length+' 条，不代表账户全部素材。',
    basis:'知识库 §5.1 保本投产比 = 1 ÷ 可支配推广费率（需扣货品成本、物流、佣金、让利、退款摊销）；§8.3 每日核对消耗/产出/ROI。',
    action:'素材加减量一律按麦斯真实成交 ROI 与下单 ROI 判断，不用后台回传 ROI；补齐成本与退款分摊后再设素材利润线。',
    gap:'缺可支配推广费率/成本字段，禁止臆造保本投产比'});
  return out.sort((a,b)=>({P0:0,P1:1,P2:2}[a.level]??9)-({P0:0,P1:1,P2:2}[b.level]??9));
}
function udCreativeTableHtml(rows){
  return rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.slot)+'</td><td>'+esc(r.target)+'</td><td><b>'+esc(r.batch)+'</b></td><td>'+esc(r.page)+'</td><td>'+esc(r.sku)+'</td>'+
    '<td>¥'+fmt0(r.cost)+'</td><td>¥'+fmt0(r.gmv)+'</td><td class="'+(r.roi>=2?'down':r.roi<1?'up':'')+'"><b>'+num(r.roi).toFixed(2)+'</b></td><td>'+num(r.orderRoi).toFixed(2)+'</td><td>'+udPlanBadge(r.action)+'</td></tr>').join('')||
    '<tr><td colspan="11" class="muted" style="text-align:center">该版位无素材</td></tr>';
}
function udCreativeUpdateTable(){
  const tb=$('#udCreativeBody');
  if(tb) tb.innerHTML=udCreativeTableHtml(udCreativeRows().filter(r=>!udCreativeSlot||r.slot===udCreativeSlot));
}
function udCreativeFilter(v){ udCreativeSlot=v||''; udCreativeUpdateTable(); }
function udCreativeHtml(){
  const rows=udCreativeRows(), advice=udCreativeAdvice(), groups=udCreativeGroups(rows);
  if(!advice.length) return '';
  const items=advice.map(a=>'<div class="ai-item '+esc(a.level)+'"><div class="ai-head"><span class="ai-tag '+esc(a.level)+'">'+esc(a.level)+'</span>'+
    '<span class="sop-cat">'+esc(a.cat)+'</span><b>'+esc(a.title)+'</b></div>'+
    '<div class="ai-evidence"><b>证据</b>'+esc(a.evidence)+'</div>'+
    '<div class="ai-basis"><b>判断依据</b>'+esc(a.basis)+'</div>'+
    '<div class="ai-action"><b>执行动作</b>'+esc(a.action)+'</div>'+
    (a.gap?'<div class="ai-src">口径缺口：'+esc(a.gap)+'</div>':'')+'</div>').join('');
  const steps=advice.filter(a=>a.level==='P0'||a.level==='P1').map((a,i)=>
    '<li><b>['+esc(a.level)+'] '+esc((a.obj||a.cat).slice(0,30))+' · '+esc(a.cat)+'</b>：'+esc(a.action)+'</li>').join('');
  const reuseRows=groups.slice(0,6).map(g=>{
    const best=g.items[0], worst=g.items[g.items.length-1];
    const cell=x=>'<td>'+esc(x.slot)+' · '+esc(x.name.slice(0,26))+'<div class="muted" style="font-size:11px">¥'+fmt0(x.cost)+' / ROI '+num(x.roi).toFixed(2)+' / 下单ROI '+num(x.orderRoi).toFixed(2)+'</div></td>';
    return '<tr><td><b>'+esc(g.batch)+'</b></td>'+cell(best)+cell(worst)+'<td><b>+'+(num(best.roi)-num(worst.roi)).toFixed(2)+'</b></td></tr>';
  }).join('');
  const slotOpts=Array.from(new Set(rows.map(r=>r.slot))).map(s=>'<option value="'+esc(s)+'"'+(udCreativeSlot===s?' selected':'')+'>'+esc(s)+'</option>').join('');
  const detailRows=rows.filter(r=>!udCreativeSlot||r.slot===udCreativeSlot);
  return '<div class="card"><div class="card-head"><h2>素材创意拆解明细（版位 × 定向 × 素材批次 × 落地页）</h2>'+
    '<span class="hint">从 '+rows.length+' 条有效广告名称拆解创意要素 · 按真实成交ROI降序 · 麦斯真实成交口径</span>'+
    '<select id="udCreativeSlotSel" class="input" onchange="udCreativeFilter(this.value)"><option value="">全部版位（'+rows.length+'）</option>'+slotOpts+'</select></div>'+
    '<div class="table-wrap ud-scroll"><table><thead><tr><th>广告名称（素材）</th><th>版位</th><th>定向</th><th>素材批次</th><th>落地页</th><th>规格</th><th>消耗</th><th>成交</th><th>成交ROI</th><th>下单ROI</th><th>调整建议</th></tr></thead><tbody id="udCreativeBody">'+udCreativeTableHtml(detailRows)+'</tbody></table></div></div>'+
    '<div class="card ai-card"><div class="card-head"><h2>素材创意级 AI 策略建议 · 腾讯UD</h2>'+
    '<span class="hint">基于 '+rows.length+' 条有效广告素材名称拆解版位/定向/批次/落地页 · 共 '+advice.length+' 条 · 麦斯真实成交口径</span></div>'+
    (reuseRows?'<div class="table-wrap ud-scroll"><table><thead><tr><th>素材批次</th><th>最优版位 / 广告</th><th>其余版位 / 广告</th><th>ROI差</th></tr></thead><tbody>'+reuseRows+'</tbody></table></div>':'')+
    '<div class="ai-list">'+items+'</div>'+
    (steps?'<div class="note" style="margin-top:12px"><b>素材创意具体行动方向（按优先级执行）</b><ol style="margin:6px 0 0;padding-left:22px">'+steps+'</ol></div>':'')+'</div>';
}
/* ===== 腾讯UD投放分析 · 素材创意行动方向（基于 8 条加量执行清单，含广告ID/账户ID） ===== */
function udCreativeActionRows(){
  const p=udPlanData(), all=udCreativeRows(), groups=udCreativeGroups(all);
  const byName={}; all.forEach(r=>{byName[r.name]=r;});
  return (p.scaleUp||[]).map((s,i)=>{
    const r=byName[s.name]||Object.assign({name:s.name},udCreativeParse(s.name));
    const c=num(s.cost), roi=num(s.roi);
    const g=(r.batch&&r.batch!=='—')?groups.find(x=>x.batch===r.batch):null;
    const cross=g&&g.items.some(x=>x.name!==s.name)
      ?'同批次「'+r.batch+'」跨版位对照：'+g.items.map(x=>x.slot+' ROI '+num(x.roi).toFixed(2)).join(' / ')+'，优先把预算压在高ROI版位'
      :'';
    let act='';
    if(String(s.method||'').includes('智能放量')){
      act='保持「'+r.slot+' × '+r.target+' × 批次'+r.batch+'」素材不变，日预算阶梯 +30%（约 ¥'+fmt0(c*0.3)+'）并开智能放量（目标 ROI 2.0）；同步备 2 套同批次前3秒钩子不同切片，T+2 真实成交 ROI 稳后再轮换，避免触发重新学习';
    }else if(String(s.method||'').includes('加预算+复制')){
      act='先按阶梯 +30%（约 ¥'+fmt0(c*0.3)+'）加预算验证真实成交 ROI 稳定，再复制 1~2 条换素材批次（保留「'+r.slot+' × '+r.target+'」定向与落地页「'+r.page+'」，仅换前3秒钩子/口播卖点做 A/B 对照）；单条先测 ¥3,000~5,000，不一次改素材+出价+落地页';
    }else if(String(s.method||'').includes('复制')){
      act='复制 2~3 条计划，至少改一个素材变量：保留「'+r.slot+' × '+r.target+'」定向与落地页「'+r.page+'」，换前3秒钩子/首帧/口播卖点做批次 A/B/C（当前批次 '+r.batch+'），错开出价避免内部互抢；单条先测 ¥3,000~5,000 跑出真实成交 ROI 再放量';
    }else if(String(s.method||'').includes('主力')){
      act='主力稳量优先：日预算阶梯 +20%~30%（约 ¥'+fmt0(c*0.2)+'~¥'+fmt0(c*0.3)+'），不大幅改素材与定向；按批次储备 2~3 套同卖点新切片轮换防疲劳，核主推规格库存与落地页价格/评价，T+1 麦斯真实成交 ROI 跌破 1.8 回退上一档';
    }else if(c<2000){
      act='小预算高 ROI 验证：先不加新素材、不换定向，日预算提到 ¥3,000~5,000 验证素材承接（当前 ¥'+fmt0(c)+'）；T+1/T+2 麦斯真实成交 ROI 稳住 ≥2.0 再按 +30%（约 ¥'+fmt0(c*0.3)+'）加量或复制新批次';
    }else{
      act='保持当前素材批次与卖点表达，日预算阶梯 +30%（约 ¥'+fmt0(c*0.3)+'，单次≤+50%、不翻倍）；同时另开 1~2 条同定向新素材小预算对照，不同时改素材/出价/落地页，观察 T+1/T+2 真实成交 ROI';
    }
    if(r.sku&&r.sku!=='主推防脱') act+='；素材卖点聚焦「'+r.sku+'」场景演示与功效证据，落地页「'+r.page+'」核评价与优惠门槛';
    if(cross) act+='；'+cross;
    return Object.assign({},s,r,{
      creativeAction:act,
      watch:'盯 T+1/T+2 麦斯真实成交 ROI（当前 '+roi.toFixed(2)+'），跌破 1.8 或连续 2 天低于 2.0 暂停加量并回退上一档预算；单次预算调整 ≤+30%（不超过 +50%）'
    });
  }).sort((a,b)=>({高:0,中:1,低:2}[a.priority]??9)-({高:0,中:1,低:2}[b.priority]??9)||num(b.cost)-num(a.cost));
}
function udCreativeActionAdvice(){
  const rows=udCreativeActionRows();
  if(!rows.length) return [];
  const out=[], brief=r=>'「'+r.name+'」（广告ID '+r.adId+' / 账户 '+r.accountId+'）消耗 ¥'+fmt0(r.cost)+'、真实成交ROI '+num(r.roi).toFixed(2)+'、下单ROI '+num(r.orderRoi).toFixed(2)+'、版位 '+r.slot+' / 定向 '+r.target+' / 素材批次 '+r.batch+' / 落地页 '+r.page+' / 规格 '+r.sku;
  rows.forEach((r,i)=>{
    out.push({level:r.priority==='高'?'P0':'P1',cat:'加量素材行动 · '+r.priority,obj:r.name,
      title:'['+r.priority+'] '+r.name.slice(0,38)+'（'+r.method+' · ROI '+num(r.roi).toFixed(2)+'）',
      evidence:brief(r)+'。原加量动作：'+r.do+'。',
      basis:'腾讯UD投放分析加量执行清单（麦斯真实成交口径）；知识库 §5.6 预算阶梯基准→+30%→+30%、单次≤+50%、边际投产衰减即停止加预算；§8.3 每日核对消耗/产出/ROI。',
      action:r.creativeAction+'；'+r.watch,
      gap:'缺货品成本/物流/佣金/退款摊销，不计算保本投产比'});
  });
  const core=rows.filter(r=>r.slot==='智投'&&r.target==='女25以上');
  const cCost=core.reduce((a,r)=>a+num(r.cost),0), cGmv=core.reduce((a,r)=>a+num(r.gmv),0);
  out.push({level:'P1',cat:'素材模板沉淀',
    title:'沉淀「智投 × 女25以上」高 ROI 素材模板（'+core.length+' 条加量广告）',
    evidence:'加量清单中「智投 × 女25以上」共 '+core.length+' 条、消耗 ¥'+fmt0(cCost)+'、成交 ¥'+fmt0(cGmv)+'、加权真实成交ROI '+(cCost?(cGmv/cCost).toFixed(2):'0.00')+'；批次 '+core.map(r=>r.batch).filter(b=>b&&b!=='—').join('、')+'。',
    basis:'女25以上已验证优于通投（真实成交 ROI 1.97 vs 1.24~1.43，见「怎么调整」放宽定向规则）；同一高 ROI 组合可复用脚本结构，跨版位需小步验证。',
    action:'把上述批次的前3秒钩子、卖点顺序与落地页结构沉淀为标准模板；复制模板到「视频号+公众号」「视频号+小程序」版位各开 1 条小预算测试，仅改版位不改素材主体与定向，T+2 真实成交 ROI 达标再放大。',
    gap:''});
  const main=rows.find(r=>String(r.method||'').includes('主力'));
  if(main){
    out.push({level:'P1',cat:'主力素材命名与轮换',
      title:'主力广告「'+main.name+'」补素材批次命名并建轮换池',
      evidence:'「'+main.name+'」（广告ID '+main.adId+' / 账户 '+main.accountId+'）消耗 ¥'+fmt0(main.cost)+'、占 '+rows.length+' 条加量清单消耗主要份额、真实成交ROI '+num(main.roi).toFixed(2)+'，名称未标注素材批次，无法做批次级归因。',
      basis:'知识库 §5.6 边际投产衰减即停止加预算、§8.3 每日核对消耗/产出/ROI；素材疲劳需按批次轮换而非整计划重开。',
      action:'在腾讯广告后台为该主力广告补统一命名（版位-定向-素材批次-落地页），同时备 2~3 套同卖点新切片做 A/B 轮换；日预算阶梯 +20%~30%，不一次改素材+出价+定向，T+1 真实成交 ROI <1.8 回退上一档。',
      gap:''});
  }
  out.push({level:'P2',cat:'素材创意口径红线',
    title:'素材行动只认麦斯真实成交 ROI，不翻倍、不同时改三要素',
    evidence:'加量清单 '+rows.length+' 条合计消耗 ¥'+fmt0(rows.reduce((a,r)=>a+num(r.cost),0))+'、加权真实成交ROI '+(rows.reduce((a,r)=>a+num(r.cost),0)?(rows.reduce((a,r)=>a+num(r.gmv),0)/rows.reduce((a,r)=>a+num(r.cost),0)).toFixed(2):'0.00')+'；腾讯广告后台回传仅约 37% 下单、42% 成交。',
    basis:'知识库 §5.1 保本投产比 = 1 ÷ 可支配推广费率（需扣货品成本、物流、佣金、让利、退款摊销）；加量三铁律：阶梯加别翻倍、盯麦斯 T+1 真实成交 ROI、小预算先加到 3000~5000 验证。',
    action:'所有素材加量/复制/换批次均按麦斯真实成交 ROI 判断；单次预算调整 ≤+30%（不超过 +50%），同一轮不同时改素材、出价与落地页；补齐成本与退款摊销后再设素材利润线。',
    gap:'缺可支配推广费率/成本字段，禁止臆造保本投产比'});
  return out;
}
function udCreativeActionText(){
  const rows=udCreativeActionRows(), advice=udCreativeActionAdvice();
  if(!rows.length) return '';
  const m=udPlanData().meta||{};
  const out=['腾讯UD投放分析 · 素材创意行动方向（基于加量执行清单 '+rows.length+' 条 · '+esc(m.range||'')+' · 麦斯真实成交口径）',
    '行动原则：阶梯加预算（单次 ≤+30%、不超过+50%）、不同时改素材/出价/落地页、盯 T+1/T+2 麦斯真实成交 ROI（跌破1.8回退）。',''];
  rows.forEach((r,i)=>{
    out.push((i+1)+'. ['+r.priority+'] '+r.name+'（广告ID '+r.adId+' / 账户 '+r.accountId+'）');
    out.push('   创意拆解：版位 '+r.slot+' / 定向 '+r.target+' / 素材批次 '+r.batch+' / 落地页 '+r.page+' / 规格 '+r.sku+'；消耗 ¥'+fmt0(r.cost)+'、真实成交ROI '+num(r.roi).toFixed(2)+'、下单ROI '+num(r.orderRoi).toFixed(2)+'；加量方式：'+r.method+'（'+r.do+'）');
    out.push('   素材创意行动：'+r.creativeAction);
    out.push('   观察与止损：'+r.watch);
  });
  out.push('','【素材模板与全局方向】');
  advice.filter(a=>a.cat==='素材模板沉淀'||a.cat==='主力素材命名与轮换'||a.cat==='素材创意口径红线').forEach((a,i)=>
    out.push((i+1)+'. ['+a.level+'] '+a.title+'｜证据：'+a.evidence+'｜执行动作：'+a.action+(a.gap?'｜口径缺口：'+a.gap:'')));
  out.push('','口径红线：知识库§5.1保本投产比需扣货品成本/物流/佣金/让利/退款摊销，本表缺成本字段，不计算保本线，不臆造利润线。');
  return out.join('\n');
}
function udCreativeActionHtml(){
  const rows=udCreativeActionRows(), advice=udCreativeActionAdvice();
  if(!rows.length) return '';
  const m=udPlanData().meta||{};
  const actionRows=rows.map(r=>'<tr><td class="'+(r.priority==='高'?'up':'')+'"><b>'+esc(r.priority)+'</b></td><td><b>'+esc(r.name)+'</b><div class="muted" style="font-size:11px">广告ID '+esc(r.adId)+' / 账户 '+esc(r.accountId)+'</div></td>'+
    '<td>'+esc(r.slot)+' / '+esc(r.target)+'<div class="muted" style="font-size:11px">批次 '+esc(r.batch)+' · '+esc(r.page)+' · '+esc(r.sku)+'</div></td>'+
    '<td>¥'+fmt0(r.cost)+'</td><td><b>'+num(r.roi).toFixed(2)+'</b></td><td>'+esc(r.method)+'</td>'+
    '<td style="min-width:280px">'+esc(r.creativeAction)+'<div class="muted" style="font-size:11px;margin-top:4px">'+esc(r.watch)+'</div></td></tr>').join('');
  const summary=advice.filter(a=>a.cat==='素材模板沉淀'||a.cat==='主力素材命名与轮换'||a.cat==='素材创意口径红线').map(a=>
    '<div class="ai-item '+esc(a.level)+'"><div class="ai-head"><span class="ai-tag '+esc(a.level)+'">'+esc(a.level)+'</span><span class="sop-cat">'+esc(a.cat)+'</span><b>'+esc(a.title)+'</b></div>'+
    '<div class="ai-evidence"><b>证据</b>'+esc(a.evidence)+'</div><div class="ai-basis"><b>判断依据</b>'+esc(a.basis)+'</div>'+
    '<div class="ai-action"><b>执行动作</b>'+esc(a.action)+'</div>'+(a.gap?'<div class="ai-src">口径缺口：'+esc(a.gap)+'</div>':'')+'</div>').join('');
  const steps=rows.map((r,i)=>'<li><b>['+esc(r.priority)+'] '+esc(r.name)+'（'+esc(r.adId)+'）</b>：'+esc(r.creativeAction)+'</li>').join('');
  return '<div class="card ai-card"><div class="card-head"><h2>腾讯UD投放分析 · 素材创意行动方向（加量执行清单 '+rows.length+' 条）</h2>'+
    '<span class="hint">基于 '+esc(m.range||'')+' 加量执行清单 · 逐条拆解素材批次/版位/定向/落地页 · 麦斯真实成交口径</span>'+
    '<button type="button" class="btn sm" id="copyUdCreativeAction">复制素材创意行动方向</button></div>'+
    '<div class="table-wrap ud-scroll"><table class="ud-action-table"><thead><tr><th>优先级</th><th>广告名称 / 广告ID / 账户ID</th><th>版位 / 定向 / 素材要素</th><th>消耗</th><th>成交ROI</th><th>加量方式</th><th>素材创意具体行动与观察止损</th></tr></thead><tbody>'+actionRows+'</tbody></table></div>'+
    '<div class="ai-list" style="margin-top:12px">'+summary+'</div>'+
    '<div class="note" style="margin-top:12px"><b>素材创意行动方向（按优先级执行，后台可按广告ID直接搜索）</b><ol style="margin:6px 0 0;padding-left:22px">'+steps+'</ol></div></div>';
}
/* ===== 腾讯营销（原腾讯广告）API · 折前消耗/曝光/点击/目标转化 + 当日广告/创意明细 ===== */
let txAdSearch='', txCrSearch='';
function txData(){ return D.tencentads||{}; }
function txSelectedDates(){
  const all=(txData().daily||[]).map(x=>x.date).filter(Boolean);
  if(!all.length) return [];
  const f=all.filter(d=>d>=(rangeStart||all[0])&&d<=(rangeEnd||all[all.length-1]));
  return f.length?f:[all[all.length-1]];
}
function txPeriod(){
  const ds=txSelectedDates(), all=txData().daily||[];
  const sel=all.filter(r=>ds.indexOf(r.date)>=0);
  const cost=sel.reduce((a,r)=>a+num(r.cost),0), imp=sel.reduce((a,r)=>a+num(r.imp),0);
  const clicks=sel.reduce((a,r)=>a+num(r.clicks),0), conv=sel.reduce((a,r)=>a+num(r.conv),0);
  return {dates:ds,rows:sel,cost:cost,imp:imp,clicks:clicks,conv:conv,
    ctr:imp?clicks/imp*100:0,cvr:clicks?conv/clicks*100:0,
    cpm:imp?cost/imp*1000:0,convCost:conv?cost/conv:0};
}
function txAdvice(){
  const tx=txData(), s=tx.summary||{}, daily=tx.daily||[], ads=tx.adgroups||[], crs=tx.creatives||[];
  const cur=daily[daily.length-1]||{}, prev=daily[daily.length-2]||{};
  const convDod=num(prev.conv)?(num(cur.conv)/num(prev.conv)-1)*100:0;
  const costDod=num(prev.cost)?(num(cur.cost)/num(prev.cost)-1)*100:0;
  const convCostDod=num(prev.convCost)?(num(cur.convCost)/num(prev.convCost)-1)*100:0;
  const top=ads[0]||{}, topShare=num(s.lastCost)?num(top.cost)/num(s.lastCost)*100:0;
  const zero=crs.filter(c=>num(c.cost)>=100&&num(c.conv)===0);
  const zeroCost=zero.reduce((a,c)=>a+num(c.cost),0);
  const good=crs.filter(c=>num(c.cost)>=100&&num(c.conv)>=2&&num(c.convCost)<=200)
    .sort((a,b)=>num(b.conv)-num(a.conv)||num(a.convCost)-num(b.convCost));
  const out=[];
  if(Math.abs(convDod)>=20||Math.abs(convCostDod)>=20){
    const day=cur.date||'最新日';
    out.push({level:'P0',cat:'转化效率异常（§8.1 跌超20%先报主管）',
      title:day+'目标转化'+fmt0(cur.conv)+'（环比'+(convDod>=0?'+':'')+convDod.toFixed(1)+'%）、单转化成本¥'+fmt0(cur.convCost)+'（'+(convCostDod>=0?'+':'')+convCostDod.toFixed(1)+'%）',
      evidence:'折前消耗¥'+fmt0(cur.cost)+'（'+(costDod>=0?'+':'')+costDod.toFixed(1)+'%）、曝光'+fmt0(cur.imp)+'、点击'+fmt0(cur.clicks)+'、CTR '+num(cur.ctr).toFixed(2)+'%；前一日目标转化'+fmt0(prev.conv)+'、成本¥'+fmt0(prev.convCost)+'。转化量下滑而消耗微增，流量效率明显走弱。',
      basis:'《天猫运营SOP知识库》§8.1 核心指标跌超20%先报主管并查因；§8.3 每日核对消耗/产出/ROI；信息流CTR不套搜索CTR参考线。',
      action:'当日先向主管报备转化成本抬升；暂停下方零转化创意中的高消耗条目，检查腾讯广告回传事件与落地页承接；主力广告不直接关停，避免打断oCPX学习，T+1看目标转化成本是否回落至¥360以内。'});
  }
  if(top.name){
    out.push({level:'P0',cat:'主力广告集中度与素材轮换',
      title:'主力「'+top.name+'」占当日消耗'+topShare.toFixed(1)+'%，CTR '+num(top.ctr).toFixed(2)+'%低于全账户'+num(s.lastCtr).toFixed(2)+'%',
      evidence:'广告ID '+top.adgroupId+' / 账户 '+top.accountId+'，消耗¥'+fmt0(top.cost)+'、目标转化'+fmt0(top.conv)+'、单转化成本¥'+fmt0(top.convCost)+'；全账户当日CTR '+num(s.lastCtr).toFixed(2)+'%。',
      basis:'知识库 §5.6 预算阶梯+30%/单次≤+50%、边际投产衰减即停止加预算；§8.3 每日核对。',
      action:'主力日预算不翻倍，维持当前档位；补2~3套同卖点新切片做A/B轮换，创意CTR与转化成本连续2天不改善则降档20%，不一次改素材+出价+定向。'});
  }
  if(zero.length){
    const worst=zero[0]||{};
    out.push({level:'P1',cat:'零转化创意止损（创意级）',
      title:'当日'+zero.length+'条消耗≥¥100的创意目标转化为0，合计¥'+fmt0(zeroCost)+'（占当日'+(num(s.lastCost)?(zeroCost/num(s.lastCost)*100).toFixed(1):'0')+'%）',
      evidence:'最高消耗零转化创意「'+worst.name+'」¥'+fmt0(worst.cost)+'、CTR '+num(worst.ctr).toFixed(2)+'%；其余见创意明细表。',
      basis:'知识库 §8.3 每日核对消耗/产出/ROI；先止损无效创意，不直接关停整条广告以免丢失跑量结构。',
      action:'暂停零转化且消耗≥¥100的创意，保留广告主体与定向；同版位补入下方高效素材模板，T+1观察目标转化成本。'});
  }
  if(good.length){
    const g=good[0];
    out.push({level:'P1',cat:'高效素材复制与加量模板',
      title:'高效创意「'+g.name+'」目标转化'+fmt0(g.conv)+'、成本¥'+fmt0(g.convCost)+'、CTR '+num(g.ctr).toFixed(2)+'%，可复制扩量',
      evidence:'消耗¥'+fmt0(g.cost)+'、账户 '+g.accountId+' / 广告 '+g.adgroupId+'；'+(good.length>1?'另有'+Math.min(good.length-1,3)+'条同类高效创意达标。':'为本日唯一达标高效创意。'),
      basis:'知识库 §5.6 阶梯加预算、单次≤+50%；§5.3 四大工具预算结构用于控总量。',
      action:'按+20%~30%阶梯提高所属广告预算，并复制1~2条仅替换素材批次/切片的平行创意，不一次翻倍；T+1真实成交ROI与转化成本同时复核。'});
  }
  out.push({level:'P2',cat:'口径红线（不可混用）',
    title:'腾讯营销API为折前消耗+oCPX目标转化，与飞书UDS折后口径、麦斯真实成交口径三套并存',
    evidence:'API当日折前消耗¥'+fmt0(s.lastCost)+'、目标转化'+fmt0(s.lastConv)+'；飞书UDS同日折后消耗¥'+fmt0((D.ud&&D.ud.daily||[]).filter(r=>r.date===cur.date).reduce((a,r)=>a+num(r.cost),0))+'、成交订单'+fmt0((D.ud&&D.ud.daily||[]).filter(r=>r.date===cur.date).reduce((a,r)=>a+num(r.orders),0))+'；两者消耗接近但口径不同，目标转化非订单。',
    basis:'知识库 §5.1 保本投产比=1÷可支配推广费率需扣货品成本/物流/佣金/让利/退款摊销；腾讯广告后台仅回传约37%下单、42%成交。',
    action:'以API监控前端消耗/曝光/点击/CTR/目标转化成本，以麦斯真实成交判断放量或关停；不得把目标转化当真实订单、不得用API转化成本算保本线、不得混用折前与折后口径。'});
  return out;
}
function txAdBody(q){
  const rows=txData().adgroups||[], k=String(q||'').trim().toLowerCase();
  const f=k?rows.filter(r=>String(r.name||'').toLowerCase().indexOf(k)>=0||String(r.adgroupId||'').indexOf(k)>=0):rows;
  if(!f.length) return '<tr><td colspan="9" class="muted" style="text-align:center">无匹配广告</td></tr>';
  return f.map(r=>'<tr><td>'+esc(r.adgroupId)+'</td><td style="text-align:left;min-width:240px">'+esc(r.name)+'</td>'+
    '<td>'+esc(r.status)+'</td><td>¥'+fmt0(r.cost)+'</td><td>'+fmt0(r.imp)+'</td><td>'+fmt0(r.clicks)+'</td>'+
    '<td>'+num(r.ctr).toFixed(2)+'%</td><td>'+fmt0(r.conv)+'</td><td>'+(num(r.conv)?'¥'+fmt0(r.convCost):'—')+'</td></tr>').join('');
}
function txAdUpdate(){ const tb=$('#txAdBody'); if(tb) tb.innerHTML=txAdBody(txAdSearch); const c=$('#txAdCount'); if(c)c.textContent=String((txData().adgroups||[]).length); }
function txCrBody(q){
  const rows=txData().creatives||[], k=String(q||'').trim().toLowerCase();
  const f=k?rows.filter(r=>String(r.name||'').toLowerCase().indexOf(k)>=0||String(r.adgroupName||'').toLowerCase().indexOf(k)>=0||String(r.creativeId||'').indexOf(k)>=0):rows;
  if(!f.length) return '<tr><td colspan="9" class="muted" style="text-align:center">无匹配创意</td></tr>';
  return f.map(r=>'<tr><td>'+esc(r.creativeId)+'</td><td style="text-align:left;min-width:260px">'+esc(r.name)+'</td>'+
    '<td style="text-align:left;min-width:180px">'+esc(r.adgroupName)+'</td><td>¥'+fmt0(r.cost)+'</td>'+
    '<td>'+fmt0(r.imp)+'</td><td>'+fmt0(r.clicks)+'</td><td>'+num(r.ctr).toFixed(2)+'%</td>'+
    '<td>'+fmt0(r.conv)+'</td><td>'+(num(r.conv)?'¥'+fmt0(r.convCost):'—')+'</td></tr>').join('');
}
function txCrUpdate(){ const tb=$('#txCrBody'); if(tb) tb.innerHTML=txCrBody(txCrSearch); const c=$('#txCrCount'); if(c)c.textContent=String((txData().creatives||[]).length); }
function txHtml(){
  const tx=txData(), meta=tx.meta||{}, s=tx.summary||{}, per=txPeriod(), advice=txAdvice();
  if(!(tx.daily||[]).length) return '';
  const cur=tx.daily[tx.daily.length-1]||{}, prev=tx.daily[tx.daily.length-2]||{};
  const convDod=num(prev.conv)?(num(cur.conv)/num(prev.conv)-1)*100:0;
  const stats=[
    ['最新日折前消耗','¥'+fmtW(s.lastCost)+' ('+(num(s.costDod)>=0?'+':'')+num(s.costDod).toFixed(1)+'%)'],
    ['曝光量',fmt0(s.lastImp)],
    ['点击 / CTR',fmt0(s.lastClicks)+' / '+num(s.lastCtr).toFixed(2)+'%'],
    ['目标转化量',fmt0(s.lastConv)+' ('+(convDod>=0?'+':'')+convDod.toFixed(1)+'%)'],
    ['单转化成本','¥'+fmt0(s.lastConvCost)],
    ['CPM','¥'+num(s.lastCpm).toFixed(2)],
    ['12月累计折前消耗','¥'+fmtW(s.cost)+' / '+s.days+'天'],
    ['所选范围折前消耗','¥'+fmtW(per.cost)+' · 目标转化'+fmt0(per.conv)]
  ];
  const dailyRows=per.rows.map(r=>'<tr><td>'+esc(r.date)+'</td><td>¥'+fmt0(r.cost)+'</td><td>'+fmt0(r.imp)+'</td><td>'+fmt0(r.clicks)+'</td>'+
    '<td>'+num(r.ctr).toFixed(2)+'%</td><td>'+fmt0(r.conv)+'</td><td>'+(num(r.conv)?'¥'+fmt0(r.convCost):'—')+'</td>'+
    '<td>¥'+num(r.cpm).toFixed(2)+'</td><td>'+num(r.cvr).toFixed(2)+'%</td></tr>').join('')||
    '<tr><td colspan="9" class="muted" style="text-align:center">所选范围无数据</td></tr>';
  const adviceHtml=advice.map(a=>'<div class="ai-item '+esc(a.level)+'"><div class="ai-head"><span class="ai-tag '+esc(a.level)+'">'+esc(a.level)+'</span>'+
    '<span class="sop-cat">'+esc(a.cat)+'</span><b>'+esc(a.title)+'</b></div>'+
    '<div class="ai-evidence"><b>证据</b>'+esc(a.evidence)+'</div>'+
    '<div class="ai-basis"><b>知识库依据</b>'+esc(a.basis)+'</div>'+
    '<div class="ai-action"><b>执行动作</b>'+esc(a.action)+'</div></div>').join('');
  return '<div class="card"><div class="card-head"><h2>腾讯营销 API · 12月逐日与广告/创意明细</h2>'+
    '<span class="hint">'+esc(meta.source||'腾讯营销 API')+' · 截至 '+esc(cur.date||meta.cap||'')+' · 折前消耗口径 · 广告/创意为'+esc(meta.detailDate||cur.date||'')+'当日快照</span>'+
    '<button type="button" class="btn sm" id="copyTencentads">复制腾讯营销API策略简报</button></div>'+
    '<div class="ai-hero">'+stats.map(x=>'<div class="ai-stat"><div class="v">'+x[1]+'</div><div class="l">'+x[0]+'</div></div>').join('')+'</div>'+
    '<div class="hint">口径：'+esc(meta.costCaliber||'')+'；'+esc(meta.convCaliber||'')+'。覆盖 '+esc(meta.accountIds?meta.accountIds.length:8)+' 个广告主账户，逐日汇总跟随顶部时间条联动，广告/创意明细按'+esc(meta.detailDate||cur.date||'')+'当日展示。</div></div>'+
    '<div class="card"><div class="card-head"><h2>腾讯营销 · 12月逐日前端表现</h2><span class="hint">'+esc(per.dates[0]||'—')+' ~ '+esc(per.dates[per.dates.length-1]||'—')+' · 共 '+per.rows.length+' 天 · 折前消耗/曝光/点击/oCPX目标转化</span></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>日期</th><th>折前消耗</th><th>曝光</th><th>点击</th><th>CTR</th><th>目标转化量</th><th>单转化成本</th><th>CPM</th><th>转化率</th></tr></thead><tbody>'+dailyRows+'</tbody></table></div></div>'+
    '<div class="card ai-card"><div class="card-head"><h2>腾讯营销 API · 知识库策略建议</h2><span class="hint">按转化成本/主力集中度/零转化创意自动归因 · 共 '+advice.length+' 条</span></div><div class="ai-list">'+adviceHtml+'</div></div>'+
    '<div class="card"><div class="card-head"><h2>腾讯营销 · 当日广告明细（'+esc(meta.detailDate||cur.date||'')+'）</h2><span class="hint">有效投放 <b id="txAdCount">'+((tx.adgroups||[]).length)+'</b> 条 · 按折前消耗降序 · 后台可用广告ID定位</span></div>'+
      '<div class="kw-tools"><input type="search" id="txAdSearch" class="input" autocomplete="off" placeholder="搜索广告名称 / 广告ID" value="'+esc(txAdSearch)+'"></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>广告ID</th><th>广告名称</th><th>状态</th><th>折前消耗</th><th>曝光</th><th>点击</th><th>CTR</th><th>目标转化</th><th>单转化成本</th></tr></thead><tbody id="txAdBody">'+txAdBody(txAdSearch)+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>腾讯营销 · 当日素材创意明细（'+esc(meta.detailDate||cur.date||'')+'）</h2><span class="hint">消耗≥¥'+esc(meta.creativeMinCost||10)+' 共 <b id="txCrCount">'+((tx.creatives||[]).length)+'</b> 条 · API真实创意名称与创意ID · 按消耗降序</span></div>'+
      '<div class="kw-tools"><input type="search" id="txCrSearch" class="input" autocomplete="off" placeholder="搜索创意名称 / 广告名称 / 创意ID" value="'+esc(txCrSearch)+'"></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>创意ID</th><th>创意名称</th><th>所属广告</th><th>折前消耗</th><th>曝光</th><th>点击</th><th>CTR</th><th>目标转化</th><th>单转化成本</th></tr></thead><tbody id="txCrBody">'+txCrBody(txCrSearch)+'</tbody></table></div></div>';
}
function txText(){
  const tx=txData(), s=tx.summary||{}, cur=(tx.daily||[]).slice(-1)[0]||{}, advice=txAdvice();
  return ['腾讯营销（原腾讯广告）API 策略简报 · 截至 '+(cur.date||s.lastDate||''),
    '最新日折前消耗 ¥'+fmt0(s.lastCost)+'（环比 '+(num(s.costDod)>=0?'+':'')+num(s.costDod).toFixed(1)+'%）、曝光 '+fmt0(s.lastImp)+'、点击 '+fmt0(s.lastClicks)+'、CTR '+num(s.lastCtr).toFixed(2)+'%',
    '最新日目标转化 '+fmt0(s.lastConv)+'、单转化成本 ¥'+fmt0(s.lastConvCost)+'、CPM ¥'+num(s.lastCpm).toFixed(2),
    '12月累计折前消耗 ¥'+fmt0(s.cost)+' / '+s.days+'天、目标转化 '+fmt0(s.conv)+'、单转化成本 ¥'+fmt0(s.convCost),
    '',...advice.map((a,i)=>(i+1)+'. ['+a.level+'/'+a.cat+'] '+a.title+'\n证据：'+a.evidence+'\n知识库依据：'+a.basis+'\n执行动作：'+a.action)
  ].join('\n');
}
/* ===== 麦斯素材数据汇总（12/01~12/28 区间汇总，前端点击/转化效率参考） ===== */
let udMatSearch='';
function udMaterialRows(q){
  const m=(udPlanData().material||{}), rows=m.top||[], k=String(q||'').trim().toLowerCase();
  return k?rows.filter(r=>String(r.name||'').toLowerCase().indexOf(k)>=0||String(r.id||'').indexOf(k)>=0):rows;
}
function udMaterialBody(q){
  const f=udMaterialRows(q);
  if(!f.length) return '<tr><td colspan="9" class="muted" style="text-align:center">无匹配素材</td></tr>';
  return f.map(r=>'<tr><td>'+esc(r.id)+'</td><td style="text-align:left;min-width:280px">'+esc(r.name)+'</td>'+
    '<td>¥'+fmt0(r.cost)+'</td><td>'+fmt0(r.imp)+'</td><td>'+fmt0(r.clicks)+'</td>'+
    '<td>'+num(r.ctr).toFixed(2)+'%</td><td>'+fmt0(r.conv)+'</td><td>'+num(r.cvr).toFixed(2)+'%</td>'+
    '<td>'+(num(r.conv)?'¥'+fmt0(r.convCost):'—')+'</td></tr>').join('');
}
function udMaterialUpdate(){ const tb=$('#udMatBody'); if(tb) tb.innerHTML=udMaterialBody(udMatSearch); }
function udMaterialHtml(){
  const m=(udPlanData().material||{}), s=m.summary||{}, meta=udPlanData().meta||{};
  if(!(m.top||[]).length) return '';
  const stats=[
    ['素材条数',fmt0(m.count)],
    ['素材合计消耗','¥'+fmtW(s.cost)+'（覆盖广告表'+num(s.coverage).toFixed(1)+'%）'],
    ['曝光 / 点击',fmt0(s.imp)+' / '+fmt0(s.clicks)],
    ['CTR / 转化率',num(s.ctr).toFixed(2)+'% / '+num(s.cvr).toFixed(2)+'%'],
    ['转化数 / 转化成本',fmt0(s.conv)+' / ¥'+fmt0(s.convCost)],
    ['CPM / CPC','¥'+num(s.cpm).toFixed(2)+' / ¥'+num(s.cpc).toFixed(2)]
  ].map(x=>'<div class="ai-stat"><div class="v">'+x[1]+'</div><div class="l">'+x[0]+'</div></div>').join('');
  return '<div class="card"><div class="card-head"><h2>麦斯素材数据汇总 · Top'+m.top.length+'（'+esc(meta.range||'')+'）</h2>'+
    '<span class="hint">麦斯真实导出 · 区间汇总粒度 · '+esc(meta.source||'')+' · 点击/转化效率参考</span></div>'+
    '<div class="ai-hero">'+stats+'</div>'+
    '<div class="hint">'+esc(m.caliber||'')+'</div>'+
    '<div class="kw-tools"><input type="search" id="udMatSearch" class="input" autocomplete="off" placeholder="搜索素材名称 / 素材ID" value="'+esc(udMatSearch)+'"></div>'+
    '<div class="table-wrap ud-scroll"><table><thead><tr><th>素材ID</th><th>素材名称</th><th>消耗</th><th>曝光</th><th>点击</th><th>CTR</th><th>转化数</th><th>转化率</th><th>转化成本</th></tr></thead><tbody id="udMatBody">'+udMaterialBody(udMatSearch)+'</tbody></table></div></div>';
}
/* ===== 小红书效果数据（在线分日源表 · 按顶部时间条联动 · 标准推广计划 + 创意 + 全域推广快照） ===== */
function xhsData(){ return D.xhs||window.__EHD_XHS__||{}; }
function xhsPick(r){
  r=r||{};
  return {cost:num(r.cost),gmv:num(r.gmv),imp:num(r.imp),clicks:num(r.clicks),
    action:num(r.action),visitors:num(r.visitors),cart:num(r.cart),engage:num(r.engage),rows:num(r.rows)};
}
function xhsSum(rows){
  const o={cost:0,gmv:0,imp:0,clicks:0,action:0,visitors:0,cart:0,engage:0,rows:0};
  (rows||[]).forEach(r=>{for(const k in o) o[k]+=num(r&&r[k]);});
  o.roi=o.cost>=1?o.gmv/o.cost:0; o.ctr=o.imp?o.clicks/o.imp:0;
  o.cvr=o.clicks?o.action/o.clicks:0; o.cpc=o.clicks?o.cost/o.clicks:0;
  o.cpm=o.imp?o.cost/o.imp*1000:0; o.cpa=o.action?o.cost/o.action:0;
  o.engageRate=o.imp?o.engage/o.imp*100:0;
  o.orders=0; o.导流量=Math.round(o.action); o.落地页转化数=Math.round(o.cart);
  return o;
}
function xhsDates(){
  const by=xhsData().byDate||{}, all=Object.keys(by).sort();
  if(!all.length) return [];
  const s=rangeStart||all[0], e=rangeEnd||all[all.length-1];
  const f=all.filter(d=>d>=s&&d<=e);
  return f.length?f:[all[all.length-1]];
}
function xhsPeriod(){
  const x=xhsData(), by=x.byDate||{}, dates=xhsDates();
  if(!dates.length) return Object.assign(xhsSum([x.total||{}]),{dates:[],daily:false});
  return Object.assign(xhsSum(dates.map(d=>xhsPick(by[d]))),{dates,daily:true});
}
function xhsAcctPeriod(name){
  const x=xhsData(), by=x.byAccount||{}, dates=xhsDates();
  if(!dates.length) return Object.assign({},(x.accounts||[]).find(a=>a.name===name)||{});
  const o=xhsSum(dates.map(d=>xhsPick((by[name]||{})[d])));
  o.name=name; o.roi=o.cost>=1?o.gmv/o.cost:0;
  return o;
}
function xhsText(){
  const x=xhsData(), t=xhsPeriod(), m=x.meta||{}, adv=x.advice||[];
  if(!t.cost) return '';
  const badge=t.daily?'按日联动 · '+t.dates[0]+' ~ '+t.dates[t.dates.length-1]:(m.range||'')+' · 区间汇总快照';
  const out=['EHD店铺经营分析 · 小红书效果数据（'+badge+'）',
    '标准推广消耗 ¥'+fmt0(t.cost)+'、7日总支付金额 ¥'+fmt0(t.gmv)+'、7日支付ROI '+num(t.roi).toFixed(2),
    '曝光 '+fmt0(t.imp)+'、点击 '+fmt0(t.clicks)+'、点击率 '+pct(t.ctr)+'、行动按钮点击 '+fmt0(t.action)+'、访客 '+fmt0(t.visitors)+'、加购 '+fmt0(t.cart),
    'CPM ¥'+num(t.cpm).toFixed(2)+'、CPC ¥'+num(t.cpc).toFixed(2)+'、互动量 '+fmt0(t.engage)+'、互动率 '+num(t.engageRate).toFixed(2)+'%',
    '账户 '+(m.accounts||0)+' 张 / 计划 '+(m.plans||0)+' 条 / 创意 '+(m.creatives||0)+' 条；源表区间 '+esc(m.range||'')+'，Top10账户占比 '+num(m.top10Share).toFixed(1)+'%，Top5创意占比 '+num(m.top5CreaShare).toFixed(1)+'%',
    '',...adv.map((a,i)=>(i+1)+'. ['+a.level+'/'+a.cat+'] '+a.title+'\n证据：'+a.evidence+'\n知识库依据：'+a.basis+'\n执行动作：'+a.action+(a.gap?'\n口径缺口：'+a.gap:''))
  ];
  const qa=x.qa||{};
  if(qa.cost) out.push('','【全域推广主计划（合并）快照 · 不并入标准推广】消耗 ¥'+fmt0(qa.cost)+'、整体支付金额 ¥'+fmt0(qa.gmv)+'、ROI '+num(qa.roi).toFixed(2));
  out.push('','口径红线：'+String(m.caliber||''));
  return out.join('\n');
}
function xhsHtml(){
  const x=xhsData(), t=xhsPeriod(), m=x.meta||{}, adv=x.advice||[], qa=x.qa||{};
  if(!t.cost&&!x.total) return '';
  const badge=t.daily?'数据日 '+t.dates[0]+' ~ '+t.dates[t.dates.length-1]+' · 按日联动':esc(m.range||'')+' · 静态快照，不随顶部时间条联动';
  const stats=[
    ['当期消耗','¥'+fmtW(t.cost)],
    ['7日总支付金额','¥'+fmtW(t.gmv)],
    ['7日支付ROI',num(t.roi).toFixed(2)],
    ['曝光 / 点击率',fmt0(t.imp)+' / '+pct(t.ctr)],
    ['点击 / CPC',fmt0(t.clicks)+' / ¥'+num(t.cpc).toFixed(2)],
    ['行动按钮点击 / 转化率',fmt0(t.action)+' / '+pct(t.cvr)],
    ['访客 / 加购',fmt0(t.visitors)+' / '+fmt0(t.cart)],
    ['CPM / 互动率','¥'+num(t.cpm).toFixed(2)+' / '+num(t.engageRate).toFixed(2)+'%']
  ];
  const roiCls=v=>num(v)>=1.2?'down':num(v)<0.85?'up':'';
  const accRows=(x.accounts||[]).map(r=>{
    const a=xhsAcctPeriod(r.name);
    return '<tr><td style="text-align:left">'+esc(r.name)+'</td>'+
    '<td>¥'+fmt0(a.cost)+'</td><td>'+num(t.cost?a.cost/t.cost*100:0).toFixed(1)+'%</td><td>¥'+fmt0(a.gmv)+'</td>'+
    '<td class="'+roiCls(a.roi)+'"><b>'+num(a.roi).toFixed(2)+'</b></td><td>'+fmt0(a.imp)+'</td>'+
    '<td>'+fmt0(a.clicks)+'</td><td>'+fmt0(a.action)+'</td><td>'+fmt0(a.visitors)+'</td></tr>';
  }).join('');
  const planRows=(x.plans||[]).map(r=>'<tr><td style="text-align:left;min-width:220px">'+esc(r.name)+'</td><td>'+esc(r.account)+'</td>'+
    '<td>¥'+fmt0(r.cost)+'</td><td>¥'+fmt0(r.gmv)+'</td><td class="'+roiCls(r.roi)+'"><b>'+num(r.roi).toFixed(2)+'</b></td>'+
    '<td>'+fmt0(r.imp)+'</td><td>'+fmt0(r.clicks)+'</td><td>'+fmt0(r.visitors)+'</td><td>'+fmt0(r.days)+'</td></tr>').join('');
  const creaRows=(x.creatives||[]).map(r=>'<tr><td style="text-align:left;min-width:280px">'+esc(r.name)+'</td><td>'+esc(r.account)+'</td>'+
    '<td>¥'+fmt0(r.cost)+'</td><td>'+fmt0(r.imp)+'</td><td>'+fmt0(r.clicks)+'</td><td>'+pct(r.ctr)+'</td>'+
    '<td>'+fmt0(r.days)+'</td></tr>').join('');
  const qaRows=(qa.plans||[]).slice(0,12).map(r=>'<tr><td style="text-align:left;min-width:220px">'+esc(r.name)+'</td><td>'+esc(r.account)+'</td>'+
    '<td>'+esc(r.status||'—')+'</td><td>¥'+fmt0(r.cost)+'</td><td>¥'+fmt0(r.gmv)+'</td>'+
    '<td class="'+roiCls(r.roi)+'"><b>'+num(r.roi).toFixed(2)+'</b></td></tr>').join('');
  const adviceHtml=adv.map(a=>'<div class="ai-item '+esc(a.level)+'"><div class="ai-head"><span class="ai-tag '+esc(a.level)+'">'+esc(a.level)+'</span>'+
    '<span class="sop-cat">'+esc(a.cat)+'</span><b>'+esc(a.title)+'</b></div>'+
    '<div class="ai-evidence"><b>证据</b>'+esc(a.evidence)+'</div>'+
    '<div class="ai-basis"><b>知识库依据</b>'+esc(a.basis)+'</div>'+
    '<div class="ai-action"><b>执行动作</b>'+esc(a.action)+'</div>'+
    (a.gap?'<div class="ai-src">口径缺口：'+esc(a.gap)+'</div>':'')+'</div>').join('');
  return '<div class="card"><div class="card-head"><h2>小红书效果数据 · '+badge+'</h2>'+
    '<span class="hint">'+esc(m.source||'小红书在线分日源表')+' · '+(m.accounts||0)+' 账户 / '+(m.plans||0)+' 计划 / '+(m.creatives||0)+' 创意</span>'+
    '<button type="button" class="btn sm" id="copyXhs">复制小红书策略简报</button></div>'+
    '<div class="ai-hero">'+stats.map(s=>'<div class="ai-stat"><div class="v">'+s[1]+'</div><div class="l">'+s[0]+'</div></div>').join('')+'</div>'+
    '<div class="hint">口径：'+esc(m.caliber||'')+' 在线源表：<a href="'+esc(m.url||'')+'" target="_blank" rel="noopener">'+esc(m.name||'EHD账户计划+创意投放数据-分日.xlsx')+'</a></div></div>'+
    '<div class="card"><div class="card-head"><h2>小红书 · 账户级拆解（'+(x.accounts||[]).length+' 个账户 · '+badge+'）</h2><span class="hint">按消耗降序 · ROI&lt;0.85 标红 / ≥1.2 标绿 · 全周期 Top10 账户占 '+num(m.top10Share).toFixed(1)+'%</span></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>账户名称</th><th>消耗</th><th>占比</th><th>7日总支付金额</th><th>7日支付ROI</th><th>曝光量</th><th>点击量</th><th>行动按钮点击</th><th>商品访客量</th></tr></thead><tbody>'+accRows+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>小红书 · 计划 Top30</h2><span class="hint">全周期累计 · 静态榜单 · 按消耗降序 · 计划表为权威口径，与创意表不可相加 · 源表区间 '+esc(m.range||'')+'</span></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>广告计划</th><th>账户</th><th>消耗</th><th>7日总支付金额</th><th>ROI</th><th>曝光量</th><th>点击量</th><th>商品访客量</th><th>有数天数</th></tr></thead><tbody>'+planRows+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>小红书 · 创意素材 Top30</h2><span class="hint">全周期累计 · 静态榜单 · 按消耗降序 · Top5 创意占 '+num(m.top5CreaShare).toFixed(1)+'% · 零/尾量创意 '+(m.zeroCreatives||0)+' 条</span></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>创意名称</th><th>账户</th><th>消耗</th><th>曝光量</th><th>点击量</th><th>点击率</th><th>有数天数</th></tr></thead><tbody>'+creaRows+'</tbody></table></div></div>'+
    (qa.cost?'<div class="card"><div class="card-head"><h2>小红书 · 全域推广 Main Plan（合并）快照</h2><span class="hint">源表无日期列 · 单独列示 · 不与标准推广相加 · 消耗 ¥'+fmt0(qa.cost)+' / 整体支付 ¥'+fmt0(qa.gmv)+' / ROI '+num(qa.roi).toFixed(2)+'</span></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>主计划商品</th><th>账户</th><th>计划状态</th><th>消费</th><th>整体支付金额</th><th>整体投入产出比</th></tr></thead><tbody>'+qaRows+'</tbody></table></div></div>':'')+
    '<div class="card ai-card"><div class="card-head"><h2>小红书 · 知识库策略建议与执行方向</h2><span class="hint">按《天猫运营SOP知识库》自动归因 · 全周期 '+esc(m.range||'')+' · 共 '+adv.length+' 条</span></div><div class="ai-list">'+adviceHtml+'</div></div>';
}
/* ===== 微博广告后台 12 月快照（计划 / 账户 / 素材 · 静态区间汇总，不随顶部时间条联动） ===== */
function weiboData(){ return D.weibo||window.__EHD_WEIBO__||{}; }
function weiboText(){
  const w=weiboData(), t=w.total||{}, m=w.meta||{}, adv=w.advice||[];
  if(!t.cost) return '';
  const out=['EHD店铺经营分析 · 微博广告后台策略简报（'+esc(m.range||'')+' · 区间快照）',
    '消耗 ¥'+fmt0(t.cost)+'、商品订单GMV ¥'+fmt0(t.gmv)+'、商品订单ROI '+num(t.roi).toFixed(2),
    '付款订单 '+fmt0(t.orders)+'、CPA ¥'+num(t.cpa).toFixed(2)+'、导流量 '+fmt0(t['导流量'])+'、落地页转化 '+fmt0(t['落地页转化数'])+'、落地页转化成本 ¥'+num(t['落地页转化成本']).toFixed(2),
    '账户 '+(m.accounts||0)+' 个 / 计划 '+(m.plans||0)+' 条 / 素材 '+(m.materials||0)+' 条；Top10账户占 '+num(m.top10Share).toFixed(1)+'%，Top5素材占 '+num(m.top5MatShare).toFixed(1)+'%，素材覆盖消耗 '+num(t.matCostShare).toFixed(1)+'%',
    '',...adv.map((a,i)=>(i+1)+'. ['+a.level+'/'+a.cat+'] '+a.title+'\n证据：'+a.evidence+'\n知识库依据：'+a.basis+'\n执行动作：'+a.action+(a.gap?'\n口径缺口：'+a.gap:''))
  ];
  out.push('','口径红线：'+String(m.caliber||''));
  return out.join('\n');
}
function weiboHtml(){
  const w=weiboData(), t=w.total||{}, m=w.meta||{}, adv=w.advice||[];
  if(!t.cost&&!(w.plans||[]).length) return '';
  const badge=esc(m.range||'')+' · 静态快照，不随顶部时间条联动';
  const roiCls=v=>num(v)>=1.2?'down':num(v)<0.9?'up':'';
  const stats=[
    ['后台消耗','¥'+fmtW(t.cost)],
    ['商品订单GMV','¥'+fmtW(t.gmv)],
    ['商品订单ROI',num(t.roi).toFixed(2)],
    ['付款订单 / CPA',fmt0(t.orders)+' / ¥'+num(t.cpa).toFixed(2)],
    ['导流量',fmt0(t['导流量'])],
    ['落地页转化数',fmt0(t['落地页转化数'])],
    ['落地页转化成本','¥'+fmt0(t['落地页转化成本'])],
    ['素材覆盖消耗',num(t.matCostShare).toFixed(1)+'%']
  ];
  const accRows=(w.accounts||[]).map(r=>'<tr><td style="text-align:left">'+esc(r.name)+'</td><td>'+esc(r.uid||'—')+'</td>'+
    '<td>¥'+fmt0(r.cost)+'</td><td>'+num(t.cost?r.cost/t.cost*100:0).toFixed(1)+'%</td><td>¥'+fmt0(r.gmv)+'</td>'+
    '<td class="'+roiCls(r.roi)+'"><b>'+num(r.roi).toFixed(2)+'</b></td></tr>').join('');
  const planRows=(w.plans||[]).slice(0,30).map(r=>'<tr><td style="text-align:left;min-width:220px">'+esc(r.name)+'</td><td>'+esc(r.account)+'</td>'+
    '<td>¥'+fmt0(r.cost)+'</td><td>¥'+fmt0(r.gmv)+'</td><td class="'+roiCls(r.roi)+'"><b>'+num(r.roi).toFixed(2)+'</b></td>'+
    '<td>'+fmt0(r.orders)+'</td><td>¥'+num(r['付款订单成本']).toFixed(2)+'</td><td>'+fmt0(r['导流量'])+'</td></tr>').join('');
  const matRows=(w.materials||[]).slice(0,30).map(r=>'<tr><td style="text-align:left;min-width:280px">'+esc(r.name||r.id)+'</td><td>'+esc(r.account)+'</td><td>'+esc(r.type||'—')+'</td>'+
    '<td>¥'+fmt0(r.cost)+'</td><td>¥'+fmt0(r.gmv)+'</td><td class="'+roiCls(r.roi)+'"><b>'+num(r.roi).toFixed(2)+'</b></td>'+
    '<td>'+fmt0(r.imp)+'</td><td>¥'+num(r.cpm).toFixed(2)+'</td><td>'+num(r['互动率']).toFixed(2)+'%</td></tr>').join('');
  const adviceHtml=adv.map(a=>'<div class="ai-item '+esc(a.level)+'"><div class="ai-head"><span class="ai-tag '+esc(a.level)+'">'+esc(a.level)+'</span>'+
    '<span class="sop-cat">'+esc(a.cat||'策略')+'</span><b>'+esc(a.title)+'</b></div>'+
    '<div class="ai-evidence"><b>证据</b>'+esc(a.evidence)+'</div>'+
    '<div class="ai-basis"><b>知识库依据</b>'+esc(a.basis)+'</div>'+
    '<div class="ai-action"><b>执行动作</b>'+esc(a.action)+'</div>'+
    (a.gap?'<div class="ai-src">口径缺口：'+esc(a.gap)+'</div>':'')+'</div>').join('');
  return '<div class="card"><div class="card-head"><h2>微博广告后台 · '+badge+'</h2>'+
    '<span class="hint">'+(m.accounts||0)+' 账户 / '+(m.plans||0)+' 计划 / '+(m.materials||0)+' 素材 · 计划表为权威口径</span>'+
    '<button type="button" class="btn sm" id="copyWeibo">复制微博策略简报</button></div>'+
    '<div class="ai-hero">'+stats.map(s=>'<div class="ai-stat"><div class="v">'+s[1]+'</div><div class="l">'+s[0]+'</div></div>').join('')+'</div>'+
    '<div class="hint">口径：'+esc(m.caliber||'')+' 源表文件：'+esc(((m.files||{}).plan||'微博广告计划数据表'))+' / '+esc(((m.files||{}).account||'微博广告账户数据表'))+' / '+esc(((m.files||{}).material||'微博素材数据表'))+'</div></div>'+
    '<div class="card"><div class="card-head"><h2>微博 · 账户级拆解（'+(w.accounts||[]).length+' 个账户）</h2><span class="hint">按消耗降序 · ROI&lt;0.9 标红 / ≥1.2 标绿 · Top10账户占 '+num(m.top10Share).toFixed(1)+'%</span></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>账户名称</th><th>账户UID</th><th>消耗</th><th>占比</th><th>商品订单GMV</th><th>商品订单ROI</th></tr></thead><tbody>'+accRows+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>微博 · 广告计划 Top30</h2><span class="hint">共 '+(m.plans||0)+' 条 · 按消耗降序 · 与账户表合计一致，不可相加</span></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>广告计划</th><th>账户</th><th>消耗</th><th>商品订单GMV</th><th>ROI</th><th>付款订单数</th><th>付款订单成本</th><th>导流数</th></tr></thead><tbody>'+planRows+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>微博 · 素材 Top30</h2><span class="hint">共 '+(m.materials||0)+' 条 · 按消耗降序 · 子集拆解覆盖 '+num(t.matCostShare).toFixed(1)+'% 消耗，不可与计划表相加 · 零/尾量素材 '+(m.zeroMaterials||0)+' 条</span></div>'+
      '<div class="table-wrap ud-scroll"><table><thead><tr><th>素材名称</th><th>账户</th><th>类型</th><th>消耗</th><th>商品订单GMV</th><th>ROI</th><th>曝光量</th><th>CPM</th><th>互动率</th></tr></thead><tbody>'+matRows+'</tbody></table></div></div>'+
    '<div class="card ai-card"><div class="card-head"><h2>微博 · 知识库策略建议与执行方向</h2><span class="hint">按《天猫运营SOP知识库》自动归因 · '+badge+' · 共 '+adv.length+' 条</span></div><div class="ai-list">'+adviceHtml+'</div></div>';
}
function renderUD(){
  const doc=udDoc();
  const xt=xhsText(), wt=weiboText();
  udText=doc.text+(xt?'\n\n'+xt:'')+(wt?'\n\n'+wt:'');
  $('#page-ud').innerHTML=doc.html+txHtml()+xhsHtml()+weiboHtml()+udPlanHtml()+udCreativeActionHtml()+udCreativeHtml()+udMaterialHtml();
  udUpdateProducts();
}
/* ===== 站内推广分析板块：天猫万相台（阿里妈妈推广）六维报表 + 天猫运营SOP知识库策略（跟随顶部时间条按日/周/月联动） ===== */
function promoData(){ return D.promo||{}; }
const PROMO_REF={'关键词推广':'50–70%','人群推广':'10–20%','货品全站推广':'20–40%','超级短视频':'弹性配置'};
/* 万相台 AI 提供的同行同层级近 7 天参考基准（美发护发/假发 > 头发清洁，2026-12-18~12-24），仅作参照线，不作绝对门槛 */
const PROMO_BENCH={
  meta:{source:'万相台 AI · 同行同层级均值',category:'美发护发/假发 > 头发清洁',window:'2026-12-18 ~ 2026-12-24（近 7 天）',
    rule:'平台无固定数值门槛；用「自身毛利盈亏线 → 同行同层级均值 → 自身历史环比」三层参照，按展现→点击→加购→成交漏斗逐层定位，不做跨场景横向排名',
    layers:[
      '第一层 盈亏线：自身毛利与目标 ROI，硬性标准，ROI 至少覆盖毛利才算不亏（本表缺成本字段，不臆造保本投产比）',
      '第二层 同行同层级：同行业、同竞争层级商家均值（头发清洁类目近 7 天），判断比同层次好还是差，不是全行业平均或头部商家',
      '第三层 自身历史：同计划、同宝贝的周环比、月环比，排除大促与季节因素，判断在变好还是变差'
    ]},
  scenes:{
    '关键词推广':{ctr:0.055,cvr:0.0875,cpc:2.54,cartCost:17.29,roi:[2.5,3.0],focus:'ROI、PPC、CTR',
      logic:'PPC 高于市场均价说明质量分或出价结构有优化空间；CTR 低优先看创意与词的相关性'},
    '人群推广':{ctr:0.0238,cvr:0.029,cpc:1.15,cartCost:15.66,roi:[2.0,2.5],focus:'ROI、加购成本、CVR',
      logic:'人群推广按展现竞价，先看拿量成本是否合理，再看人群转化是否匹配'},
    '超级短视频':{ctr:0.0365,cvr:0.0561,cpc:1.53,cartCost:16.08,roi:[2.5,3.0],focus:'有效观看成本、点击率、收加成本',
      logic:'视频场景先看内容吸引力（前 3 秒），再看进店与收加承接'}
  },
  entries:[
    '关键词市场均价 / 点击指数 / 展现指数：洞察 → 关键词洞察 → 流量解析（可对比店铺整体、对比指定单元）',
    '行业趋势与竞争解析：洞察 → 关键词洞察 → 行业趋势、竞争解析',
    '行业转化率：关键词推广 → 计划 → 单元 → 竞争解析',
    '行业解析（流量趋势、高 CTR 机会）：洞察 → 行业解析'
  ],
  notes:[
    '盈亏线为硬性标准：用自身毛利率倒推最低可接受 ROI；本表缺成本字段，不臆造保本投产比',
    '同行同层级指同行业、同竞争层级商家均值，不是全行业平均或头部商家',
    '流量解析市场均价为实际扣费均值（含各项溢价）且为历史数据非实时；所选类目不同数据会有差异',
    '无界报表与洞察页不直接提供行业转化率、行业收藏加购率、行业点击率汇总值，需从竞争解析入口查看',
    '同行量级字段多为指数化展示不能当绝对值，ROI 仅提供区间而非精确值；不同目标场景不共用同一 ROI 横向比较'
  ]
};
function promoBench(sceneName){
  if(PROMO_BENCH.scenes[sceneName]) return PROMO_BENCH.scenes[sceneName];
  if(sceneName==='短视频'||sceneName==='短视频推广') return PROMO_BENCH.scenes['超级短视频'];
  return null;
}
function promoBenchDev(actual,base,higherBetter){
  if(actual==null||base==null||!num(base)) return {txt:'—',bad:false,delta:null};
  const delta=num(actual)-num(base), pctv=delta/num(base);
  const good=higherBetter?delta>=0:delta<=0;
  return {txt:(delta>=0?'+':'')+pct(pctv),bad:!good,delta,pctv};
}
function promoBenchStatus(actual,base,higherBetter){
  if(actual==null||base==null) return {label:'无基准',cls:''};
  if(higherBetter){
    const lo=Array.isArray(base)?base[0]:base, hi=Array.isArray(base)?base[1]:null;
    if(hi!=null&&num(actual)>=lo&&num(actual)<=hi) return {label:'同行区间内',cls:'ok'};
    return {label:num(actual)>=lo?'优于同行':'低于同行',cls:num(actual)>=lo?'ok':'bad'};
  }
  return {label:num(actual)<=num(base)?'优于/不高于同行':'高于同行',cls:num(actual)<=num(base)?'ok':'bad'};
}
function promoBenchHtml(per){
  const {scenes,label,dates}=per;
  const rows=scenes.filter(s=>promoBench(s.name)&&num(s.cost)>=1).map(s=>{
    const b=promoBench(s.name);
    const ctrD=promoBenchDev(s.ctr,b.ctr,true), cvrD=promoBenchDev(s.cvr,b.cvr,true);
    const cpcD=promoBenchDev(s.cpc,b.cpc,false), cartD=promoBenchDev(s.cartCost,b.cartCost,false);
    const roiSt=promoBenchStatus(s.roi,b.roi,true), roiTxt=b.roi[0].toFixed(1)+'~'+b.roi[1].toFixed(1);
    const cells=[
      ['点击率',pct(s.ctr),'同行 '+pct(b.ctr),ctrD.bad,'低 '+pct(Math.abs(ctrD.pctv||0))],
      ['点击转化率',pct(s.cvr),'同行 '+pct(b.cvr),cvrD.bad,'低 '+pct(Math.abs(cvrD.pctv||0))],
      ['CPC','¥'+num(s.cpc).toFixed(2),'市场均价 ¥'+num(b.cpc).toFixed(2),cpcD.bad,'高 '+pct(Math.abs(cpcD.pctv||0))],
      ['加购成本','¥'+num(s.cartCost).toFixed(2),'同行 ¥'+num(b.cartCost).toFixed(2),cartD.bad,'高 '+pct(Math.abs(cartD.pctv||0))],
      ['账面ROI',num(s.roi)?num(s.roi).toFixed(2):'—','同行区间 '+roiTxt,roiSt.cls==='bad',roiSt.label]
    ];
    const worst=cells.filter(c=>c[3]).sort((a,b)=>parseFloat(b[4].replace(/[^0-9.]/g,''))-parseFloat(a[4].replace(/[^0-9.]/g,'')))[0];
    return '<tr><td><b>'+esc(s.name)+'</b></td><td>'+esc(b.focus)+'</td>'+
      cells.map(c=>'<td>'+esc(c[1])+'<div class="muted" style="font-size:11px">'+esc(c[2])+(c[3]?' · <b>'+esc(c[4])+'</b>':'')+'</div></td>').join('')+
      '<td>'+(worst?'<span class="pill amber">'+esc(worst[0])+'偏离最多</span>':'<span class="pill">各项达标</span>')+'</td></tr>';
  }).join('');
  const layers=PROMO_BENCH.meta.layers.map((x,i)=>'<li>'+(i+1)+'. '+esc(x)+'</li>').join('');
  const notes=PROMO_BENCH.notes.map(x=>'<li>'+esc(x)+'</li>').join('');
  const entries=PROMO_BENCH.entries.map(x=>'<li>'+esc(x)+'</li>').join('');
  const warn=(dates&&dates.length<7)?'<div class="note" style="margin-top:10px"><b>时间窗提示</b>：当前所选为 '+esc(label)+'（'+fmt0(dates.length)+' 天），同行基准是近 7 天均值（'+esc(PROMO_BENCH.meta.window)+'），短周期对照会放大波动；建议切到「周」或「月」做三层对照。</div>':'';
  const map=['点击率 CTR：看板「点击率」= SOP「点击率」= 点击量 ÷ 展现量 = 源表「点击率」列（小数转百分比）',
    '点击转化率 CVR：看板「点击转化率」= SOP「点击转化率」= 总成交笔数 ÷ 点击量 = 源表「点击转化率」列',
    '点击单价：看板「CPC」= SOP「平均点击花费（PPC）」= 花费 ÷ 点击量 = 源表「平均点击花费」列',
    '账面 ROI：总成交金额 ÷ 花费 = 源表「投入产出比」，含直接与间接成交、不剔除退款，与 SOP 一致（缺成本字段，不臆造保本投产比）',
    '加购成本：花费 ÷ 总购物车数，与 SOP 同行「加购成本」同口径；同行基准为「场景级」均值，六维对象级证据中的同行参照为所属场景参照线，非对象级精确基准'
  ].map(x=>'<li>'+esc(x)+'</li>').join('');
  return '<div class="card"><div class="card-head"><h2>同行同层级基准对照 · 三层判断标准 · '+esc(label)+'</h2>'+
    '<span class="hint">'+esc(PROMO_BENCH.meta.source)+' · '+esc(PROMO_BENCH.meta.category)+' · '+esc(PROMO_BENCH.meta.window)+' · 参照线非绝对门槛</span></div>'+
    '<div class="table-wrap promo-scroll"><table><thead><tr><th>场景</th><th>第一优先看</th><th>点击率</th><th>点击转化率</th><th>CPC / 市场均价</th><th>加购成本</th><th>账面ROI / 同行区间</th><th>偏离定位</th></tr></thead><tbody>'+
    (rows||'<tr><td colspan="8" class="muted" style="text-align:center">所选周期无有效消耗场景</td></tr>')+'</tbody></table></div>'+
    warn+
    '<div class="note" style="margin-top:12px"><b>字段口径对应（与源表逐行核对 0 偏差）</b><ul style="margin:6px 0 0;padding-left:22px">'+map+'</ul>'+
    '<b style="display:block;margin-top:10px">三层判断参照（按优先级）</b><ol style="margin:6px 0 0;padding-left:22px">'+layers+'</ol>'+
    '<b style="display:block;margin-top:10px">同行与市场基准入口</b><ul style="margin:6px 0 0;padding-left:22px">'+entries+'</ul>'+
    '<b style="display:block;margin-top:10px">口径注意</b><ul style="margin:6px 0 0;padding-left:22px">'+notes+'</ul></div></div>';
}
const PROMO_SUM_KEYS=['cost','gmv','clicks','imp','carts','buyers','newBuyers','orders','placed','directGmv','indirectGmv','visits'];
function promoAgg(rows){
  const o={}; PROMO_SUM_KEYS.forEach(k=>o[k]=0);
  (rows||[]).forEach(r=>PROMO_SUM_KEYS.forEach(k=>o[k]+=num(r&&r[k])));
  const d=(a,b)=>num(b)?num(a)/num(b):null;
  o.roi=d(o.gmv,o.cost); o.ctr=d(o.clicks,o.imp); o.cpc=d(o.cost,o.clicks);
  o.cvr=d(o.orders,o.clicks); o.cartRate=d(o.carts,o.clicks); o.cartCost=d(o.cost,o.carts);
  o.cpa=d(o.cost,o.buyers); o.newBuyerRate=d(o.newBuyers,o.buyers);
  o.uvValue=d(o.gmv,o.visits); o.rows=(rows||[]).length;
  return o;
}
function promoAllDates(){ return (promoData().daily||[]).map(x=>x.date); }
function promoSelectedDates(){
  const all=promoAllDates(); if(!all.length) return [];
  const s=rangeStart||all[0], e=rangeEnd||all[all.length-1];
  const f=all.filter(d=>d>=s&&d<=e);
  return f.length?f:[all[all.length-1]];
}
function promoPeriod(){
  const p=promoData(), dates=promoSelectedDates(), byDate={};
  (p.daily||[]).forEach(r=>byDate[r.date]=r);
  const pickRows=ds=>{const out=[];ds.forEach(d=>Object.values((byDate[d]||{}).scenes||{}).forEach(r=>out.push(r)));return out;};
  const sm=promoAgg(pickRows(dates));
  const scenes=(p.scenes||[]).map(sc=>{
    const sr=dates.map(d=>((byDate[d]||{}).scenes||{})[sc.name]).filter(Boolean);
    const a=promoAgg(sr);
    a.id=sc.id; a.name=sc.name; a.costShare=sm.cost?a.cost/sm.cost:null;
    a.activeDays=sr.filter(x=>num(x.cost)>0).length; a.days=dates.length; a.curve=sr;
    return a;
  }).sort((a,b)=>b.cost-a.cost);
  const len=dates.length, all=promoAllDates();
  const prevEnd=addDays(dates[0],-1), prevStart=addDays(prevEnd,-(len-1));
  const prevDates=all.filter(d=>d>=prevStart&&d<=prevEnd);
  const psm=promoAgg(pickRows(prevDates));
  const prevScenes={};
  scenes.forEach(sc=>{prevScenes[sc.name]=promoAgg(prevDates.map(d=>((byDate[d]||{}).scenes||{})[sc.name]).filter(Boolean));});
  const granName={realtime:'实时累计',day:'日',week:'周',month:'月'}[curGran]||'日';
  const label=granName==='日'?(dates[0]||'')+' 单日'
    :granName==='周'?(dates[0]||'')+' ~ '+(dates[dates.length-1]||'')+'（自然周内）'
    :granName==='月'?(dates[0]||'').slice(0,7)+' 月'
    :(dates[0]||'')+' ~ '+(dates[dates.length-1]||'')+'（实时累计口径）';
  return {p,dates,byDate,sm,scenes,prevDates,psm,prevScenes,label,granName,len};
}
const promoMoney=n=>'¥'+fmt0(n);
function promoAdvice(per){
  /* 按万相台 AI 最终 SOP 重建：三层判断参照（自身毛利盈亏线 → 同行同层级均值 → 自身历史环比）
     + 三场景第一优先指标 + 漏斗逐层定位 + 预算阶梯 + 口径红线；不同目标场景不横向比较 ROI */
  const {p,dates,byDate,sm,scenes,psm,prevScenes,granName,label}=per;
  const advice=[], byName={}; scenes.forEach(s=>byName[s.name]=s);
  const signPct=v=>(v==null?'—':(num(v)>=0?'+':'')+pct(v));
  const chg=(a,b)=>num(b)?((num(a)-num(b))/num(b)):null;
  const roiOf=x=>num(x.cost)>=1?num(x.roi).toFixed(2):'—';
  const GAP_COST='源表缺货品成本/物流/佣金/让利/退款摊销，第一层盈亏线无法精算，不臆造保本投产比';
  const PRIORITY={
    '关键词推广':{first:'ROI / PPC / CTR',check:(s,b)=>{
      const ctrD=promoBenchDev(s.ctr,b.ctr,true), cvrD=promoBenchDev(s.cvr,b.cvr,true), cpcD=promoBenchDev(s.cpc,b.cpc,false);
      return {bad:ctrD.bad||cpcD.bad||cvrD.bad,ctrD,cvrD,cpcD};
    },act:'先按「直通车关键词」板块清理高访客零成交与否定词、补半标题长尾词；点击率低于同行先换主图/收窄匹配（广泛→短语/精确），PPC 高于市场均价 ¥'+promoBench('关键词推广').cpc.toFixed(2)+' 先查质量分与出价结构，不靠抬价硬推；单次预算调整不超过 ±30% 并观察 1 个完整购买周期。'},
    '人群推广':{first:'ROI / 加购成本 / CVR',check:(s,b)=>{
      const ctrD=promoBenchDev(s.ctr,b.ctr,true), cvrD=promoBenchDev(s.cvr,b.cvr,true), cartD=promoBenchDev(s.cartCost,b.cartCost,false);
      return {bad:cvrD.bad||cartD.bad,ctrD,cvrD,cartD};
    },act:'按展现竞价先看拿量成本再看人群转化：加购成本高于同行 ¥'+promoBench('人群推广').cartCost.toFixed(2)+' 先核人群精度与过滤条件、拆出高转化子人群单独跑，降溢价 10%~20%；拉新与竞品收割分计划核算新客占比，不单独用账面 ROI 放量。'},
    '超级短视频':{first:'有效观看成本 / 点击率 / 收加成本',check:(s,b)=>{
      const ctrD=promoBenchDev(s.ctr,b.ctr,true), cvrD=promoBenchDev(s.cvr,b.cvr,true), cartD=promoBenchDev(s.cartCost,b.cartCost,false);
      return {bad:ctrD.bad||cvrD.bad,ctrD,cvrD,cartD};
    },act:'先看内容前 3 秒吸引力，再看进店与收加承接：点击率低于同行先优化前 3 秒钩子/封面/脚本，收加成本高于同行先核卖点与挂车商品一致性；保留 ROI 达标且能放量的视频，删低效视频另开新计划测试，不挤占搜索预算。'}
  };
  // 1. 三层判断参照逐场景体检（第二层同行同层级 + 第三层自身历史 + 第一层盈亏线缺口）
  Object.keys(PRIORITY).forEach(name=>{
    const s=byName[name], b=promoBench(name), cfg=PRIORITY[name];
    if(!s||!b||num(s.cost)<1) return;
    const prev=prevScenes[name]||{}, c=cfg.check(s,b);
    const roiChg=chg(s.roi,prev.roi), ctrChg=chg(s.ctr,prev.ctr), cartChg=chg(s.cartCost,prev.cartCost);
    const roiSt=promoBenchStatus(s.roi,b.roi,true);
    const dev=[];
    if(c.ctrD) dev.push('点击率 '+pct(s.ctr)+' vs 同行 '+pct(b.ctr)+'（'+c.ctrD.txt+'）');
    if(c.cvrD) dev.push('点击转化率 '+pct(s.cvr)+' vs 同行 '+pct(b.cvr)+'（'+c.cvrD.txt+'）');
    if(c.cpcD) dev.push('CPC ¥'+num(s.cpc).toFixed(2)+' vs 市场均价 ¥'+num(b.cpc).toFixed(2)+'（'+c.cpcD.txt+'）');
    if(c.cartD) dev.push('加购成本 ¥'+num(s.cartCost).toFixed(2)+' vs 同行 ¥'+num(b.cartCost).toFixed(2)+'（'+c.cartD.txt+'）');
    dev.push('账面ROI '+roiOf(s)+' vs 同行区间 '+b.roi[0].toFixed(1)+'~'+b.roi[1].toFixed(1)+'（'+roiSt.label+'）');
    advice.push({level:c.bad?'P0':'P1',cat:'三层对照 · '+name,
      title:name+'三层体检（第一优先 '+cfg.first+'）：'+(c.bad?'存在同层级偏离，先修短板':'同层级与自身环比基本健康'),
      evidence:label+' 花费 '+promoMoney(s.cost)+'、成交 '+promoMoney(s.gmv)+'；第二层同行同层级（'+PROMO_BENCH.meta.category+' '+PROMO_BENCH.meta.window+'）：'+dev.join('；')+'；第三层自身环比（较前'+granName+'）：ROI '+signPct(roiChg)+'、点击率 '+signPct(ctrChg)+'、加购成本 '+signPct(cartChg)+'。',
      basis:'万相台 AI 三层判断参照（第一层自身毛利盈亏线为硬性标准、第二层同行同层级均值、第三层自身历史环比，三层都过才算健康）；'+name+'第一优先看 '+cfg.first+'；'+b.logic+'；不同目标场景不共用同一 ROI 横向比较。',
      action:cfg.act,gap:GAP_COST});
  });
  // 2. 漏斗逐层定位：展现 → 点击 → 加购 → 成交，按同层级偏离挑掉得最多的一层
  const layers=[], bn=promoBench('关键词推广'), bc=promoBench('人群推广'), bv=promoBench('超级短视频');
  const kw=byName['关键词推广'], crowd=byName['人群推广'], video=byName['超级短视频'];
  if(kw&&bn&&num(kw.cost)>=1){
    const dCtr=promoBenchDev(kw.ctr,bn.ctr,true), dCvr=promoBenchDev(kw.cvr,bn.cvr,true);
    if(dCtr.bad) layers.push({t:'点击层',who:'关键词推广',v:Math.abs(dCtr.pctv||0),msg:'点击率 '+pct(kw.ctr)+' 低于同行 '+pct(bn.ctr)+'（'+dCtr.txt+'）',fix:'先换主图/删弱相关词，不急降价（§5.5）'});
    if(dCvr.bad) layers.push({t:'成交层',who:'关键词推广',v:Math.abs(dCvr.pctv||0),msg:'点击转化率 '+pct(kw.cvr)+' 低于同行 '+pct(bn.cvr)+'（'+dCvr.txt+'）',fix:'先修价格/评价/优惠门槛与人群过滤（§5.5、§5.2）'});
  }
  if(crowd&&bc&&num(crowd.cost)>=1){
    const dCtr=promoBenchDev(crowd.ctr,bc.ctr,true), dCvr=promoBenchDev(crowd.cvr,bc.cvr,true), dCart=promoBenchDev(crowd.cartCost,bc.cartCost,false);
    if(dCtr.bad) layers.push({t:'点击层',who:'人群推广',v:Math.abs(dCtr.pctv||0),msg:'点击率 '+pct(crowd.ctr)+' 低于同行 '+pct(bc.ctr)+'（'+dCtr.txt+'）',fix:'先核人群精度与素材相关性（§5.5）'});
    if(dCart.bad) layers.push({t:'加购层',who:'人群推广',v:Math.abs(dCart.pctv||0),msg:'加购成本 ¥'+num(crowd.cartCost).toFixed(2)+' 高于同行 ¥'+num(bc.cartCost).toFixed(2)+'（'+dCart.txt+'）',fix:'先拆高转化子人群并降溢价，不靠抬价硬推（§5.3）'});
    if(dCvr.bad) layers.push({t:'成交层',who:'人群推广',v:Math.abs(dCvr.pctv||0),msg:'点击转化率 '+pct(crowd.cvr)+' 低于同行 '+pct(bc.cvr)+'（'+dCvr.txt+'）',fix:'先修价格/评价/优惠门槛（§5.5）'});
  }
  if(video&&bv&&num(video.cost)>=1){
    const dCtr=promoBenchDev(video.ctr,bv.ctr,true), dCart=promoBenchDev(video.cartCost,bv.cartCost,false);
    if(dCtr.bad) layers.push({t:'点击层',who:'超级短视频',v:Math.abs(dCtr.pctv||0),msg:'点击率 '+pct(video.ctr)+' 低于同行 '+pct(bv.ctr)+'（'+dCtr.txt+'）',fix:'先优化前 3 秒钩子与封面标题（§7）'});
    if(dCart.bad) layers.push({t:'加购层',who:'超级短视频',v:Math.abs(dCart.pctv||0),msg:'加购成本 ¥'+num(video.cartCost).toFixed(2)+' 高于同行 ¥'+num(bv.cartCost).toFixed(2)+'（'+dCart.txt+'）',fix:'先核视频卖点与挂车商品/价格一致性（§5.5）'});
  }
  if(sm.cartRate!=null&&sm.cvr!=null&&sm.cartRate>0.12&&sm.cvr<sm.cartRate*0.5)
    layers.push({t:'成交层',who:'全盘承接',v:1.2,msg:'加购率 '+pct(sm.cartRate)+' 显著强于点击转化率 '+pct(sm.cvr)+'（加购强于支付）',fix:'先修价格/评价/优惠门槛与客服（§5.5、§5.2）'});
  layers.sort((a,b)=>b.v-a.v);
  const worst=layers[0];
  advice.push({level:worst?'P0':'P1',cat:'漏斗分层诊断',
    title:label+' 漏斗逐层诊断（对照同行同层级基准）：'+(worst?'掉得最多的是'+worst.t+' · '+worst.who:'各层未见明显短板'),
    evidence:'展现 '+fmt0(sm.imp)+' → 点击 '+fmt0(sm.clicks)+'（CTR '+pct(sm.ctr)+'）→ 加购 '+fmt0(sm.carts)+'（加购率 '+pct(sm.cartRate)+'）→ 成交笔数 '+fmt0(sm.orders)+'（点击转化率 '+pct(sm.cvr)+'）→ 成交人数 '+fmt0(sm.buyers)+'；'+(worst?'偏离最大：'+worst.who+' '+worst.msg+'（偏离 '+pct(worst.v)+'）。':'三层对照均未见显著负偏离。'),
    basis:'万相台 AI 落地做法：按「展现 → 点击 → 加购 → 成交」漏斗逐层看哪一层掉得最多，回到对应 SOP 处理，不做跨层猜测；知识库 §5.5 五层漏斗诊断、§5.2 承接能力自检七项。',
    action:worst?'优先处理 '+worst.t+'（'+worst.who+'）：'+worst.fix+(layers.length>1?'；其次关注 '+layers.slice(1,3).map(x=>x.t+'·'+x.who+'：'+x.fix).join('；'):''):'维持当前承接与素材，按阶段微调预算结构与长尾词覆盖。',gap:''});
  // 3. 预算结构与阶梯（知识库 §5.3 / §5.6）
  const ref={'关键词推广':[0.50,0.70],'人群推广':[0.10,0.20],'货品全站推广':[0.20,0.40]};
  const parts=Object.keys(ref).map(k=>{
    const s=byName[k], sh=(s&&s.costShare)||0;
    return k+' '+pct(sh)+'（'+(sh>=ref[k][0]&&sh<=ref[k][1]?'达标':sh<ref[k][0]?'偏低':'偏高')+'，参考 '+Math.round(ref[k][0]*100)+'–'+Math.round(ref[k][1]*100)+'%）';
  });
  advice.push({level:'P1',cat:'预算结构',
    title:label+' 预算结构核对（§5.3 四大工具分工）',
    evidence:label+' 花费 '+promoMoney(sm.cost)+'、成交 '+promoMoney(sm.gmv)+'、账面 ROI '+roiOf(sm)+'；'+parts.join('；')+'。',
    basis:'知识库 §5.3：关键词推广 50–70%、人群推广 10–20%、全站推广 20–40%、超级短视频弹性配置；预算紧张宁可砍人群推广也要保住关键词推广；§5.6 预算按基准→+30%→+30% 阶梯递增、单次≤+50%，边际投产衰减即停止加预算。',
    action:'按当前阶段校准预算结构；冷启动/基础销量期以关键词推广为主，放量期再把验证过的卖点切入全站推广，单次调整不超过 +30% 并观察一个完整购买周期；不同目标场景（拉新 vs 成交）不共用同一 ROI 横向排名。',gap:''});
  // 4. 单日跌幅预警（§8.1）
  if(granName==='日'&&dates.length===1){
    const d=dates[0], prevD=addDays(d,-1), pr=(p.daily||[]).find(x=>x.date===prevD);
    if(pr){
      const drops=[['cost','花费'],['gmv','成交金额'],['clicks','点击量'],['orders','成交笔数']].map(([k,t])=>[t,chg(sm[k],pr[k])]).filter(x=>x[1]!=null&&x[1]<=-0.20);
      if(drops.length) advice.push({level:'P0',cat:'异常预警',
        title:d+' 站内推广核心指标较前日下滑超 20%，先报主管',
        evidence:'较 '+prevD+'：'+drops.map(([t,v])=>t+' '+signPct(v)).join('；')+'。当日账面 ROI '+roiOf(sm)+'。',
        basis:'知识库 §8.1 任一指标比昨天同期掉超 20% 先报主管，不擅自加预算或大幅改计划。',
        action:'当日先核对数据完整性与计划余额/审核状态，上报主管后再按「承接→素材→投产→人群→预算」顺序排查。',gap:''});
    }
  }
  // 5. 口径红线（§5.1 + 万相台 AI 基准注意点）
  advice.push({level:'P2',cat:'口径与数据缺口',
    title:'三层参照仅作效率归因，账面 ROI 不等于利润线',
    evidence:'本表提供花费、总成交金额（含直接与间接成交、不剔除退款）、投入产出比及点击/加购/成交漏斗；同行同层级 ROI 仅提供区间、量级字段为指数化展示、市场均价为历史实际扣费均值（含溢价）非实时；无界报表与洞察页不直接提供行业转化率/收加率/点击率汇总值，需从竞争解析入口查看。',
    basis:'万相台 AI 三层判断标准（第一层盈亏线为硬性标准，用自身毛利率倒推最低可接受 ROI）；知识库 §5.1 保本投产比 = 成交金额 ÷ 可支配推广费 = 1 ÷ 推广费率，可支配推广费需扣货品成本、物流包装、平台佣金与手续费、优惠让利、售后退款摊销、固定费用分摊（赠品小样必须计提）。',
    action:'每周固定做一次「自身环比 → 同层级均值 → 盈亏线」三层对照，三层都过才算健康；补齐成本与退款字段后再设真实利润线。',
    gap:GAP_COST});
  // 6. 本周执行清单（只汇总 P0/P1 具体动作）
  const todo=advice.filter(a=>a.level==='P0'||a.level==='P1');
  if(todo.length) advice.push({level:'P2',cat:'本周执行清单',
    title:label+' 按优先级执行的 '+todo.length+' 条动作（P0 先修短板 → P1 调结构与放量）',
    evidence:todo.map((a,i)=>(i+1)+'. ['+a.level+'] '+a.cat+'：'+a.title).join('；')+'。',
    basis:'万相台 AI 落地做法：先算盈亏线 → 每周三层对照 → 按漏斗掉得最多的层回对应 SOP 处理；知识库 §5.6 单次调整不超过 ±30%~50%、§8.3 每日核对消耗/产出/ROI。',
    action:todo.map((a,i)=>(i+1)+'. ['+a.level+'] '+a.cat+'：'+a.action).join(' '),gap:''});
  return advice;
}

function promoSceneRows(){
  const per=promoPeriod(), key=promoScene||'__total__';
  const list=key==='__total__'?per.dates.map(d=>Object.assign({date:d},per.byDate[d]||{})):
    (per.scenes.find(s=>s.name===key)||{}).curve||[];
  return list.slice().reverse();
}
const PROMO_DIM_LABELS={plans:'计划',keywords:'关键词',crowd:'人群',region:'地域',creatives:'创意',content:'内容'};
function promoDimRows(dates,noSearch,dimKey){
  const dim=(promoData().dims||{})[dimKey||promoDimTab]||{rows:[],byDate:{}};
  let src=null;
  if(dim.byDate&&dates&&dates.length){
    const merged={};
    dates.forEach(d=>(dim.byDate[d]||[]).forEach(r=>{
      const k=r[0]+'\u0001'+r[1];
      const a=merged[k]||(merged[k]=[r[0],r[1],0,0,0,0,0]);
      for(let i=2;i<7;i++) a[i]+=num(r[i]);
    }));
    if(Object.keys(merged).length) src=Object.values(merged);
  }
  if(!src) src=dim.rows||[];
  const q=noSearch?'':String(promoDimSearch||'').trim().toLowerCase();
  if(q) src=src.filter(r=>String(r[0]||'').toLowerCase().includes(q)||String(r[1]||'').toLowerCase().includes(q));
  return src.slice().sort((a,b)=>num(b[2])-num(a[2])).slice(0,30);
}
function promoDimBodyHtml(rows){
  return rows.length?rows.map(r=>'<tr><td><b>'+esc(r[0])+'</b></td><td>'+esc(r[1]||'—')+'</td>'+
    '<td>¥'+fmt0(r[2])+'</td><td>¥'+fmt0(r[3])+'</td><td><b>'+(num(r[2])>=1?num(r[3]/r[2]).toFixed(2):'—')+'</b></td>'+
    '<td>'+pct(num(r[5])?num(r[4])/num(r[5]):null)+'</td>'+
    '<td>'+pct(num(r[4])?num(r[6])/num(r[4]):null)+'</td>'+
    '<td>'+fmt0(r[4])+'</td><td>'+fmt0(r[5])+'</td><td>'+fmt0(r[6])+'</td></tr>').join(''):
    '<tr><td colspan="10" class="muted" style="text-align:center">没有匹配的'+esc(PROMO_DIM_LABELS[promoDimTab]||'')+'数据</td></tr>';
}
function promoDimUpdateTable(){
  const body=$('#promoDimBody');
  if(!body) return;
  body.innerHTML=promoDimBodyHtml(promoDimRows(promoPeriod().dates));
}
function promoDimHtml(dates,label){
  const dims=promoData().dims||{};
  const tabs=Object.keys(PROMO_DIM_LABELS).map(k=>'<button type="button" class="btn sm'+(promoDimTab===k?' primary':'')+'" data-promo-dim="'+k+'">'+PROMO_DIM_LABELS[k]+'</button>').join(' ');
  const hasByDate=!!(dims[promoDimTab]&&dims[promoDimTab].byDate&&Object.keys(dims[promoDimTab].byDate).length);
  const rows=promoDimRows(dates);
  return '<div class="card"><div class="card-head"><h2>天猫万相台多维拆解 · '+esc(PROMO_DIM_LABELS[promoDimTab]||'')+' · '+esc(label)+'</h2>'+
    '<span class="hint">'+(hasByDate?'按顶部时间条所选日期/周/月汇总（非全周期累计）':'全周期 Top 榜单（静态快照）')+' · 按花费降序 · 点击率=点击÷展现、点击转化率=成交笔数÷点击 · 各维度不可跨表相加</span></div>'+
    '<div class="kw-tools" style="margin:0 0 10px"><span>'+tabs+'</span><input type="search" id="promoDimSearch" class="input" placeholder="搜索'+esc(PROMO_DIM_LABELS[promoDimTab]||'')+'名称 / 场景" value="'+esc(promoDimSearch)+'" autocomplete="off"></div>'+
    '<div class="table-wrap promo-scroll"><table><thead><tr><th>'+esc(PROMO_DIM_LABELS[promoDimTab]||'主体')+'名称</th><th>场景 / 类型</th><th>花费</th><th>成交金额</th><th>账面ROI</th><th>点击率</th><th>点击转化率</th><th>点击</th><th>展现</th><th>成交笔数</th></tr></thead><tbody id="promoDimBody">'+promoDimBodyHtml(rows)+'</tbody></table></div></div>';
}
const PROMO_DIM_PROFILE={
  plans:{unit:'计划',minCost:20000,scaleCost:8000,lowRoi:2.4,highRoi:3.5,
    stop:'先查该计划「词包/人群/素材/承接页」四要素，按预算 −20% 收缩并观察 T+2 成交 ROI；连续 2 天 ROI <2.0 再暂停并另开新计划承接',
    scale:'仅对该计划按 +30% 阶梯加预算，不同时改出价、词包与素材；盯 T+1 真实成交 ROI、退款与主推规格库存',
    ctr:'先排查该计划关联主图/创意与人群匹配度，换 ≥3 套差异化主图测点击率，点击率跑通前不加预算',
    cvr:'核该计划落地页价格、评价顾虑、优惠门槛与客服响应，承接修好前不靠加预算硬推',
    watch:'维持当前预算静置观察 1 个完整购买周期，T+2 若 ROI 回到 3.0 以上再进加量清单',
    basis:'§5.3 四大工具分工、§5.6 预算阶梯 +30%、§8.3 每日核对消耗/产出/ROI'},
  keywords:{unit:'词/词包',minCost:15000,scaleCost:8000,lowRoi:2.4,highRoi:3.5,
    stop:'拆词性与搜索意图：弱相关/竞品大词降出价 10%~15% 或加否词，保留品牌词与高转化长尾词；补半标题长尾词另起小预算词包测试',
    scale:'对该词/词包单独 +30% 加预算或小幅提价（≤10%），不与改匹配方式同时进行；盯 T+1 成交 ROI 与转化成本',
    ctr:'核搜索意图相关性，收窄匹配方式（广泛→短语/精确），换更贴词的主图与标题卖点；点击率跑通前不加价',
    cvr:'核该词落地承接的价格、评价、优惠门槛与规格库存；若引流词与商品卖点不符，优先换词不改落地页',
    watch:'保留观察并按周记录转化稳定性，连续 3 天 ROI ≥3.5 再进加量清单',
    basis:'§5.5 点击层弱删弱相关词、§5.6 预算阶梯、§8.3 每日核对'},
  crowd:{unit:'人群包',minCost:15000,scaleCost:8000,lowRoi:2.4,highRoi:3.5,
    stop:'核人群精度与过滤条件，拆出高转化子人群单独跑，对该人群降溢价 10%~20% 或移出主力计划，不靠抬价硬推',
    scale:'对该人群按 +30% 阶梯提预算或溢价，同时核人群覆盖量与疲劳度；盯 T+1 成交 ROI、新客占比与退款',
    ctr:'核人群标签与创意卖点是否错位，换更贴合该人群利益点的主图/素材，不急降价',
    cvr:'核该人群承接页的价格带、评价顾虑与优惠门槛，必要时拆出独立落地页或专属券',
    watch:'保留观察 1 个完整购买周期，核对新客占比与复购，达 3.5 后再加溢价',
    basis:'§5.5 五层漏斗诊断、§5.6 预算阶梯、§6 新客 ROI 还原真实拉新效果'},
  region:{unit:'省份',minCost:15000,scaleCost:8000,lowRoi:2.4,highRoi:3.5,
    stop:'核该省物流时效、运费与地域溢价设置，先降地域溢价 10%~20% 或收缩地域包，不盲目放量',
    scale:'对该省按 +30% 阶梯加预算或适度提地域溢价，先确认仓配时效与库存；盯 T+1 成交 ROI 与退款率',
    ctr:'核该省消费偏好与主图卖点匹配，换更贴地域诉求的素材；点击率跑通前不加溢价',
    cvr:'核该省包邮门槛、物流时效承诺与评价顾虑，承接修好前不靠加预算硬推',
    watch:'维持地域溢价观察，结合大促与仓配时效按周复评，不因单日波动频繁开关地域',
    basis:'§5.5 承接层诊断、§5.6 预算阶梯、§8.3 每日核对'},
  creatives:{unit:'创意',minCost:10000,scaleCost:6000,lowRoi:2.4,highRoi:3.5,
    stop:'先核该创意点击率与转化率短板：点击弱换主图/文案，转化弱核卖点与承接；低效创意暂停并另开 ≥3 套新素材测试',
    scale:'对该创意按 +30% 阶梯加预算，同时备 2 套新素材防疲劳衰减；盯 T+1 点击率、成交 ROI 与素材疲劳曲线',
    ctr:'换主图构图、利益点文案与卖点排序做 A/B 测，保留点击率提升 ≥15% 的版本，点击率跑通前不加预算',
    cvr:'主图承诺与详情页/价格不一致时先统一卖点，核评价顾虑与优惠门槛；承接修好前不换更多流量',
    watch:'保留在测素材池观察，按点击率与转化成本周淘汰后 20%，不一次大幅关停',
    basis:'§5.5 点击层弱先换主图、§5.6 边际投产衰减即停止加预算'},
  content:{unit:'内容主体',minCost:5000,scaleCost:3000,lowRoi:2.4,highRoi:3.5,
    stop:'删低效视频或停投该内容主体，另开新脚本/新挂车组合测试；保留 ROI 达标且能放量的内容主体',
    scale:'对该内容主体按 +30% 阶梯加投，同步备新素材防内容衰减；盯 T+1 成交 ROI、挂车点击与退款',
    ctr:'优化前 3 秒钩子和封面标题，补真实使用场景与痛点开场；点击率跑通前不加投',
    cvr:'核视频卖点与挂车商品、价格、评价是否一致，补成分/资质/使用效果证据，承接修好前不靠加投硬推',
    watch:'保留小额自然与付费测试，按周复评完播与挂车转化，达标后再进加投清单',
    basis:'§5.5 点击层/支付层分层诊断、§5.6 预算阶梯'}
};
function promoDimBench(dimKey,r){
  const byScene=promoBench(r&&r.s);
  if(byScene) return byScene;
  const map={keywords:'关键词推广',crowd:'人群推广',content:'超级短视频'};
  return map[dimKey]?promoBench(map[dimKey]):null;
}
function promoDimBenchLine(r,b){
  if(!b) return '';
  const ctrD=promoBenchDev(r.ctr,b.ctr,true), cvrD=promoBenchDev(r.cvr,b.cvr,true), cpc=r.k?r.c/r.k:null;
  const cpcD=promoBenchDev(cpc,b.cpc,false);
  return '；同行同层级参照（'+PROMO_BENCH.meta.category+' 12/18~12/24）：点击率 '+pct(b.ctr)+'（'+ctrD.txt+'）、点击转化率 '+pct(b.cvr)+'（'+cvrD.txt+'）、市场均价 CPC ¥'+num(b.cpc).toFixed(2)+'（'+cpcD.txt+'）、加购成本 ¥'+num(b.cartCost).toFixed(2)+'、ROI 区间 '+b.roi[0].toFixed(1)+'~'+b.roi[1].toFixed(1);
}
function promoDimAdvice(rows,dimKey,label,days){
  const out=[], dname=PROMO_DIM_LABELS[dimKey]||'多维', pf=PROMO_DIM_PROFILE[dimKey]||PROMO_DIM_PROFILE.plans;
  if(!rows||!rows.length) return out;
  const dayScale=Math.max(0.1,Math.min(1,num(days||24)/24));
  const R=rows.map(r=>({n:r[0],s:r[1],c:num(r[2]),g:num(r[3]),k:num(r[4]),i:num(r[5]),o:num(r[6]),
    roi:num(r[2])>=1?num(r[3])/num(r[2]):0, ctr:num(r[5])?num(r[4])/num(r[5]):0, cvr:num(r[4])?num(r[6])/num(r[4]):0}));
  const tot=R.reduce((a,r)=>a+r.c,0)||1, totG=R.reduce((a,r)=>a+r.g,0), avgRoi=tot?totG/tot:0;
  const minCost=pf.minCost*dayScale, scaleCost=pf.scaleCost*dayScale;
  const moneyV=v=>'¥'+fmt0(v);
  const brief=r=>'「'+r.n+(r.s?'（'+r.s+'）':'')+'」花费 '+moneyV(r.c)+'、成交 '+moneyV(r.g)+'、账面ROI '+r.roi.toFixed(2)+
    '（维度均值 '+avgRoi.toFixed(2)+'）、点击率 '+pct(r.ctr)+'、点击转化率 '+pct(r.cvr)+'、点击 '+fmt0(r.k)+'、展现 '+fmt0(r.i)+'、成交笔数 '+fmt0(r.o)+'，占本维度榜单花费 '+pct(r.c/tot)+promoDimBenchLine(r,promoDimBench(dimKey,r));
  const push=(level,cat,r,title,action,basis,gap)=>out.push({level,cat,obj:r.n,title,
    evidence:label+' 范围 '+brief(r)+'。',basis,action,gap:gap||''});
  const STD_GAP='账面 ROI 未扣货品成本/物流/佣金/退款摊销，不能作为唯一止损线';
  // P0：高消耗低投产，逐一列前 3 个具体对象（按资金损失影响排序）
  R.filter(r=>r.c>=minCost&&r.roi<pf.lowRoi)
    .sort((a,b)=>(b.roi-pf.lowRoi)*b.c-(a.roi-pf.lowRoi)*a.c).slice(0,3)
    .forEach(r=>push('P0',dname+'止损',r,
      dname+'止损 · '+r.n.slice(0,30)+'（ROI '+r.roi.toFixed(2)+' < '+pf.lowRoi.toFixed(1)+'）',
      pf.stop+'；本次收缩预算约 '+moneyV(r.c*0.2)+'（当前花费 20%），单次调整不超过 −20%，不一次大幅关停导致重新学习。',
      '知识库 §5.5「点击层弱先换主图/删弱相关词，支付层弱先修价格/评价/优惠门槛」、§8.3 每日核对消耗/产出/ROI、'+pf.basis+'。',
      STD_GAP));
  // P1：高效可放量，逐一列前 3 个具体对象
  R.filter(r=>r.c>=scaleCost&&r.roi>=pf.highRoi)
    .sort((a,b)=>b.roi*b.c-a.roi*a.c).slice(0,3)
    .forEach(r=>push('P1',dname+'放量',r,
      dname+'放量 · '+r.n.slice(0,30)+'（ROI '+r.roi.toFixed(2)+' ≥ '+pf.highRoi.toFixed(1)+'）',
      pf.scale+'；按 +30% 试探增量约 '+moneyV(r.c*0.3)+'，单次调整不超过 +50%，边际投产衰减即停止加预算。',
      '知识库 §5.6「基准日预算观察 1 个完整购买周期 → +30% → +30%，单次不超过 +50%」、'+pf.basis+'。',
      '真实保本投产比需扣成本字段，当前仅按账面 ROI 与漏斗做效率归因'));
  // P1：点击层短板，逐一列前 2 个高展现低点击对象
  R.filter(r=>r.i>=100000*dayScale&&r.ctr<0.03).sort((a,b)=>b.i-a.i).slice(0,2)
    .forEach(r=>push('P1','点击层诊断',r,
      dname+'点击层 · '+r.n.slice(0,30)+'（点击率 '+pct(r.ctr)+'，展现 '+fmt0(r.i)+'）',
      pf.ctr+'；记录新版本点击率与展现比值再决策。',
      '知识库 §5.5 点击层弱先换主图/删弱相关词，不急降价；§5.2 承接能力自检七项。',''));
  // P1：支付层短板，逐一列前 2 个高点击低转化对象（不与点击层同对象重复）
  const ctrNames=R.filter(r=>r.i>=100000*dayScale&&r.ctr<0.03).sort((a,b)=>b.i-a.i).slice(0,2).map(r=>r.n);
  R.filter(r=>r.k>=5000*dayScale&&r.cvr<0.08&&ctrNames.indexOf(r.n)<0).sort((a,b)=>b.k-a.k).slice(0,2)
    .forEach(r=>push('P1','支付层诊断',r,
      dname+'支付层 · '+r.n.slice(0,30)+'（点击转化率 '+pct(r.cvr)+'，点击 '+fmt0(r.k)+'）',
      pf.cvr+'。',
      '知识库 §5.5 点击强、加购/支付弱属承接层问题，先修价格/评价/优惠门槛与客服；§5.2 承接七项。',''));
  // P2：高点击高转化但投产偏低 → 客单/退款/归因复核
  R.filter(r=>r.c>=minCost&&r.ctr>=0.10&&r.cvr>=0.15&&r.roi<pf.lowRoi).slice(0,2)
    .forEach(r=>push('P2','客单与归因复核',r,
      dname+'客单复核 · '+r.n.slice(0,30)+'（点击率 '+pct(r.ctr)+'、转化率 '+pct(r.cvr)+' 但 ROI '+r.roi.toFixed(2)+'）',
      '先核对关联成交客单价、退款率与归因口径是否一致，再决定保留或收缩；不据此直接判定亏损。',
      '知识库 §5.1 保本投产比 = 1 ÷ 可支配推广费率（需扣货品成本、物流、佣金、让利、退款摊销）；§6 新客 ROI 还原真实拉新效果。',
      '源表缺成本/退款/客单分摊字段，不计算保本投产比'));
  // P2：中效观察对象（点名具体对象，不笼统）
  const mid=R.filter(r=>r.c>=minCost&&r.roi>=pf.lowRoi&&r.roi<pf.highRoi).sort((a,b)=>b.c-a.c).slice(0,2);
  if(mid.length) push('P2',dname+'观察',mid[0],
    dname+'观察 · '+mid.map(r=>r.n.slice(0,20)+'（ROI '+r.roi.toFixed(2)+'）').join('、'),
    pf.watch+'；同时关注 '+mid.map(r=>r.n.slice(0,18)).join('、')+' 的 T+2 成交 ROI 变化。',
    '知识库 §5.6 预算阶梯与边际投产判断、'+pf.basis+'。','');
  // P1：集中度风险
  const top3Arr=R.slice().sort((a,b)=>b.c-a.c).slice(0,3), top3=top3Arr.reduce((a,r)=>a+r.c,0)/tot;
  if(top3>0.5){
    out.push({level:'P1',cat:'账户集中度',obj:'',
      title:dname+'前 3 项花费占 '+pct(top3)+'：'+top3Arr.map(r=>r.n.slice(0,18)).join(' / '),
      evidence:label+' 范围榜单 Top3 花费合计 '+moneyV(top3Arr.reduce((a,r)=>a+r.c,0))+' / 榜单合计 '+moneyV(tot)+'。',
      basis:'知识库 §5.3 四大工具分工、§7 小预算多计划搭账户，避免单计划/单素材过度集中。',
      action:'用小额计划分散测试新词、新人群与新素材，保持主力对象稳定；新对象静置观察 1 个完整购买周期后再决定是否加量。',
      gap:''});
  }
  const pm=(D.promo&&D.promo.meta)||{}, ps=(D.promo&&D.promo.summary)||{};
  const totalNote=num(ps.cost)>0?('；计划报表全盘口径 '+num(pm.days)+' 天花费 '+moneyV(ps.cost)+'、成交 '+moneyV(ps.gmv)+'、账面ROI '+num(ps.roi).toFixed(2)+'（源表 '+((pm.range||[]).join(' ~ '))+'）'):'';
  out.push({level:'P2',cat:'口径红线',
    title:dname+'仅作单维度下钻，不可与计划报表或其它维度相加',
    evidence:label+' 范围 '+dname+'榜单 '+R.length+' 项，花费合计 '+moneyV(tot)+totalNote+'。',
    basis:'知识库 §5.1 保本投产比需扣可支配推广费；关键词/内容报表可安全下钻，人群/地域/创意为跨场景或明细维度，彼此重叠。',
    action:'总盘与日趋势以「计划报表」为准，本维度仅用于定位具体对象；补齐成本与退款分摊后再设利润线。',
    gap:'缺可支配推广费率/成本字段，禁止臆造保本投产比'});
  return out.sort((a,b)=>({P0:0,P1:1,P2:2}[a.level]||9)-({P0:0,P1:1,P2:2}[b.level]||9));
}
function promoDimAdviceHtml(rows,dimKey,label,days){
  const advice=promoDimAdvice(rows,dimKey,label,days), dname=PROMO_DIM_LABELS[dimKey]||'多维';
  const items=advice.map(a=>'<div class="ai-item '+esc(a.level)+'"><div class="ai-head"><span class="ai-tag '+esc(a.level)+'">'+esc(a.level)+'</span>'+
    '<span class="sop-cat">'+esc(a.cat||dname)+'</span><b>'+esc(a.title)+'</b></div>'+
    '<div class="ai-evidence"><b>证据</b>'+esc(a.evidence)+'</div>'+
    '<div class="ai-basis"><b>知识库依据</b>'+esc(a.basis)+'</div>'+
    '<div class="ai-action"><b>执行动作</b>'+esc(a.action)+'</div>'+
    (a.gap?'<div class="ai-src">口径缺口：'+esc(a.gap)+'</div>':'')+'</div>').join('');
  const steps=advice.filter(a=>a.level!=='P2').map((a,i)=>'<li><b>['+esc(a.level)+'] '+esc((a.obj||a.cat||'').slice(0,26))+' · '+esc(a.cat)+'</b>：'+esc(a.action)+'</li>').join('');
  return '<div class="card ai-card"><div class="card-head"><h2>AI 策略建议 · '+esc(dname)+' · '+esc(label)+'</h2>'+
    '<span class="hint">逐对象精细归因 · 共 '+advice.length+' 条 · 随维度与顶部时间条联动</span></div>'+
    '<div class="ai-list">'+items+'</div>'+
    (steps?'<div class="note" style="margin-top:12px"><b>具体行动方向（按优先级执行）</b><ol style="margin:6px 0 0;padding-left:22px">'+steps+'</ol></div>':'')+'</div>';
}
function promoAllDimActions(dates,label){
  const out=[];
  Object.keys(PROMO_DIM_LABELS).forEach(k=>{
    const rows=promoDimRows(dates,true,k);
    promoDimAdvice(rows,k,label,dates.length).filter(a=>a.level==='P0'||a.level==='P1').slice(0,4).forEach(a=>{
      out.push({dim:PROMO_DIM_LABELS[k],dimKey:k,level:a.level,cat:a.cat,obj:a.obj||'—',title:a.title,action:a.action});
    });
  });
  return out;
}
function promoAllDimActionsHtml(dates,label){
  const rows=promoAllDimActions(dates,label);
  const body=rows.map(r=>'<tr><td><b>'+esc(r.dim)+'</b></td><td><span class="ai-tag '+esc(r.level)+'">'+esc(r.level)+'</span></td>'+
    '<td>'+esc(r.cat)+'</td><td><b>'+esc(r.obj)+'</b></td><td>'+esc(r.action)+'</td></tr>').join('');
  return '<div class="card"><div class="card-head"><h2>六维对象级执行清单 · '+esc(label)+'</h2>'+
    '<span class="hint">计划 / 关键词 / 人群 / 地域 / 创意 / 内容 · 每维 P0→P1 前 4 条 · 直接按对象执行</span></div>'+
    '<div class="table-wrap promo-scroll"><table><thead><tr><th>维度</th><th>级别</th><th>类型</th><th>具体对象</th><th>执行动作</th></tr></thead><tbody>'+body+'</tbody></table></div></div>';
}
function promoDoc(){
  const per=promoPeriod(), {p,dates,byDate,sm,scenes,psm,prevScenes,label,granName}=per;
  const meta=p.meta||{}, advice=promoAdvice(per);
  const chgSafe=(a,b)=>num(b)?((num(a)-num(b))/num(b)):null;
  const roiPrev=psm.roi, roiChg=chgSafe(sm.roi,roiPrev);
  const signPct=v=>(v==null?'—':(num(v)>=0?'+':'')+pct(v));
  const roiOf=x=>num(x.cost)>=1?num(x.roi).toFixed(2):'—';
  const costTag=granName==='日'?'当日花费':granName==='周'?'本周花费':granName==='月'?'本月花费':'区间花费';
  const gmvTag=granName==='日'?'当日成交':granName==='周'?'本周成交':granName==='月'?'本月成交':'区间成交';
  const roiTag=granName==='日'?'当日账面ROI':granName==='周'?'本周账面ROI':granName==='月'?'本月账面ROI':'区间账面ROI';
  const stats=[
    [costTag,'¥'+fmtW(sm.cost)],
    [gmvTag,'¥'+fmtW(sm.gmv)],
    [roiTag,roiOf(sm)],
    ['较前'+granName+' ROI',signPct(roiChg)],
    ['点击量',fmt0(sm.clicks)],
    ['点击率',pct(sm.ctr)],
    ['加购率',pct(sm.cartRate)],
    ['点击转化率',pct(sm.cvr)]
  ];
  const sceneRows=scenes.map(s=>{
    const active=num(s.cost)>=1;
    return '<tr'+(active?'':' class="muted"')+'>'+
      '<td><b>'+esc(s.name)+'</b> '+(active?'':'<span class="pill amber">零消耗尾量</span>')+'</td>'+
      '<td>¥'+fmt0(s.cost)+'</td><td>'+(active?pct(s.costShare):'—')+'</td>'+
      '<td>'+esc(PROMO_REF[s.name]||'—')+'</td>'+
      '<td>¥'+fmt0(s.gmv)+'</td><td><b>'+roiOf(s)+'</b></td>'+
      '<td>'+(active?pct(s.ctr):'—')+'</td><td>'+(active?'¥'+num(s.cpc).toFixed(2):'—')+'</td>'+
      '<td>'+(active?pct(s.cartRate):'—')+'</td><td>'+(active?'¥'+num(s.cartCost).toFixed(2):'—')+'</td>'+
      '<td>'+fmt0(s.activeDays)+' / '+fmt0(s.days)+'</td></tr>';
  }).join('');
  const d7Rows=scenes.filter(s=>num(s.cost)>=1).map(s=>{
    const prev=prevScenes[s.name]||{};
    return '<tr><td><b>'+esc(s.name)+'</b></td><td>¥'+fmt0(s.cost)+'</td><td>¥'+fmt0(s.gmv)+'</td>'+
      '<td><b>'+roiOf(s)+'</b></td><td>'+signPct(chgSafe(s.roi,prev.roi))+'</td>'+
      '<td>'+(num(s.cpc)?'¥'+num(s.cpc).toFixed(2):'—')+'</td><td>'+pct(s.ctr)+'</td>'+
      '<td>'+pct(s.cartRate)+'</td><td>'+(num(s.cartCost)?'¥'+num(s.cartCost).toFixed(2):'—')+'</td></tr>';
  }).join('');
  const dailyRows=dates.slice().reverse().map((d,i,arr)=>{
    const r=byDate[d]||{}, pr=arr[i+1]?byDate[arr[i+1]]:null;
    const dod=pr&&pr.roi?((num(r.roi)-num(pr.roi))/num(pr.roi)):null;
    return '<tr><td>'+esc(d)+'</td><td>¥'+fmt0(r.cost)+'</td><td>¥'+fmt0(r.gmv)+'</td>'+
      '<td><b>'+roiOf(r)+'</b></td><td>'+signPct(dod)+'</td>'+
      '<td>'+fmt0(r.clicks)+'</td><td>'+pct(r.ctr)+'</td><td>'+fmt0(r.carts)+'</td>'+
      '<td>'+fmt0(r.orders)+'</td><td>'+fmt0(r.imp)+'</td></tr>';
  }).join('');
  const activeNames=scenes.filter(s=>num(s.cost)>=1).map(s=>s.name);
  const sel=(promoScene==='__total__'||activeNames.includes(promoScene))?promoScene:'__total__';
  const sceneOptions='<option value="__total__"'+(sel==='__total__'?' selected':'')+'>全部场景合计</option>'+
    activeNames.map(n=>'<option value="'+esc(n)+'"'+(sel===n?' selected':'')+'>'+esc(n)+'</option>').join('');
  const sceneDetailRows=promoSceneRows().map(r=>'<tr><td>'+esc(r.date)+'</td><td>¥'+fmt0(r.cost)+'</td><td>¥'+fmt0(r.gmv)+'</td>'+
    '<td><b>'+roiOf(r)+'</b></td><td>'+fmt0(r.clicks)+'</td><td>'+pct(r.ctr)+'</td>'+
    '<td>'+(num(r.cpc)?'¥'+num(r.cpc).toFixed(2):'—')+'</td><td>'+pct(r.cvr)+'</td>'+
    '<td>'+pct(r.cartRate)+'</td><td>'+fmt0(r.orders)+'</td><td>'+fmt0(r.imp)+'</td></tr>').join('');
  const adviceHtml=advice.map(a=>'<div class="ai-item '+esc(a.level)+'"><div class="ai-head"><span class="ai-tag '+esc(a.level)+'">'+esc(a.level)+'</span>'+
    '<span class="sop-cat">'+esc(a.cat||'策略')+'</span><b>'+esc(a.title)+'</b></div>'+
    '<div class="ai-evidence"><b>证据</b>'+esc(a.evidence)+'</div>'+
    '<div class="ai-basis"><b>知识库依据</b>'+esc(a.basis)+'</div>'+
    '<div class="ai-action"><b>执行动作</b>'+esc(a.action)+'</div>'+
    (a.gap?'<div class="ai-src">口径缺口：'+esc(a.gap)+'</div>':'')+'</div>').join('');
  const prevLabel=per.prevDates.length?(per.prevDates[0]+' ~ '+per.prevDates[per.prevDates.length-1]):'无前'+granName+'数据';
  const html='<div class="card"><div class="card-head"><h2>站内推广分析 · '+esc(label)+'</h2><span class="hint">'+esc(meta.source||'天猫万相台（阿里妈妈推广）多维报表')+' · 当前范围 '+fmt0(dates.length)+' 天 · 源表 '+esc((meta.range||[]).join(' ~ '))+'</span><button type="button" class="btn sm" id="copyPromo">复制当前周期策略简报</button></div>'+
    '<div class="ai-hero">'+stats.map(x=>'<div class="ai-stat"><div class="v">'+x[1]+'</div><div class="l">'+x[0]+'</div></div>').join('')+'</div>'+
    '<div class="hint">口径：顶部时间条按「'+esc(granName)+'」联动本页，总盘以万相台「计划报表」为准、一行 = 一个日期 × 一个营销场景；ROI = 总成交金额 ÷ 花费；点击率 = 点击量 ÷ 展现量；点击转化率 = 总成交笔数 ÷ 点击量；加购率 = 总购物车数 ÷ 点击量；所有比率均按所选周期先汇总再计算，<b>不取日率平均</b>。源表：<a href="'+esc(meta.url||'https://one.alimama.com/index.html#!/report/data-center/index')+'" target="_blank" rel="noopener">阿里妈妈万相台数据中心（六维导出报表）</a></div></div>'+
    promoBenchHtml(per)+
    '<div class="card"><div class="card-head"><h2>营销场景结构与预算占比 · '+esc(label)+'</h2><span class="hint">知识库 §5.3 四大工具分工与预算占比 · 零消耗场景仅归因尾量不参与 ROI</span></div>'+
      '<div class="table-wrap"><table><thead><tr><th>场景</th><th>花费</th><th>花费占比</th><th>知识库参考</th><th>成交</th><th>账面ROI</th><th>点击率</th><th>CPC</th><th>加购率</th><th>加购成本</th><th>有效天数</th></tr></thead><tbody>'+sceneRows+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>场景环比对比</h2><span class="hint">当前 '+esc(label)+' vs 前一等长周期 '+esc(prevLabel)+'</span></div>'+
      '<div class="table-wrap"><table><thead><tr><th>场景</th><th>本周期花费</th><th>本周期成交</th><th>本周期ROI</th><th>较前周期</th><th>CPC</th><th>点击率</th><th>加购率</th><th>加购成本</th></tr></thead><tbody>'+d7Rows+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>逐日表现 · '+esc(label)+'</h2><span class="hint">按顶部时间条所选范围筛选 · 按日期倒序</span></div>'+
      '<div class="table-wrap promo-scroll"><table><thead><tr><th>日期</th><th>花费</th><th>成交</th><th>ROI</th><th>ROI环比</th><th>点击</th><th>点击率</th><th>加购</th><th>成交笔数</th><th>展现量</th></tr></thead><tbody>'+dailyRows+'</tbody></table></div></div>'+
    '<div class="card"><div class="card-head"><h2>场景逐日明细</h2><span class="hint">按场景筛选所选周期核心指标</span><div class="kw-tools" style="margin:0"><select id="promoSceneSel" class="select">'+sceneOptions+'</select></div></div>'+
      '<div class="table-wrap promo-scroll"><table><thead><tr><th>日期</th><th>花费</th><th>成交</th><th>ROI</th><th>点击</th><th>点击率</th><th>CPC</th><th>点击转化率</th><th>加购率</th><th>成交笔数</th><th>展现量</th></tr></thead><tbody>'+sceneDetailRows+'</tbody></table></div></div>'+
    promoDimHtml(dates,label)+
    promoDimAdviceHtml(promoDimRows(dates,true),promoDimTab,label,dates.length)+
    promoAllDimActionsHtml(dates,label)+
    '<div class="card ai-card"><div class="card-head"><h2>知识库策略建议 · '+esc(label)+'</h2><span class="hint">《天猫运营SOP知识库》规则自动归因 · 共 '+advice.length+' 条</span></div><div class="ai-list">'+adviceHtml+'</div></div>'+
    '<div class="card"><h3>口径与红线</h3><div class="hint">站内推广账面 ROI 不等于利润线。知识库 §5.1：保本投产比 = 成交金额 ÷ 可支配推广费 = 1 ÷ 推广费率，可支配推广费须扣货品成本、物流包装、平台佣金与手续费、优惠让利、售后退款摊销与固定费用分摊（赠品小样必须计提）；本表无上述字段，<b>不计算保本投产比、不臆造利润线</b>。§5.3 预算紧张宁砍人群推广也要保住关键词推广；§5.6 全站推广严禁 0 销量低权重新品与暴力烧钱，预算按基准→+30%→+30% 阶梯递增；§8.1 任一核心指标较昨日下滑超 20% 先报主管。关键词推广 ≈ 店铺日报「直通车费用」，人群推广 ≈ 引力，货品全站推广 ≈ 全站，跨表核对时按此映射，不与站外推广分析折后口径混用。总盘与日趋势取「计划报表」（近7天花费 ¥328,683.96 与后台账户核心数据一致）；关键词报表下钻关键词推广、内容报表下钻超级短视频；人群/地域/创意为跨场景或明细维度，各表花费互相重叠，<b>不可跨表相加</b>，创意已按「日期+场景+创意ID」去重。</div></div>';
  const dimAdvice=promoDimAdvice(promoDimRows(dates,true),promoDimTab,label,dates.length);
  const dm=PROMO_DIM_LABELS[promoDimTab]||'多维';
  const allActions=promoAllDimActions(dates,label);
  const text=['EHD店铺经营分析 · 站内推广分析策略简报（'+esc(label)+'，源表 '+esc((meta.range||[]).join(' ~ '))+'）',
    ...stats.map(x=>x[0]+'：'+x[1]),'',
    '【同行同层级基准对照（'+PROMO_BENCH.meta.window+' · '+PROMO_BENCH.meta.category+'）】',
    ...scenes.filter(s=>promoBench(s.name)&&num(s.cost)>=1).map(s=>{
      const b=promoBench(s.name), ctrD=promoBenchDev(s.ctr,b.ctr,true), cvrD=promoBenchDev(s.cvr,b.cvr,true), cpcD=promoBenchDev(s.cpc,b.cpc,false), cartD=promoBenchDev(s.cartCost,b.cartCost,false);
      return s.name+'（第一优先看 '+b.focus+'）：点击率 '+pct(s.ctr)+' vs 同行 '+pct(b.ctr)+'（'+ctrD.txt+'）、点击转化率 '+pct(s.cvr)+' vs 同行 '+pct(b.cvr)+'（'+cvrD.txt+'）、CPC ¥'+num(s.cpc).toFixed(2)+' vs 市场均价 ¥'+num(b.cpc).toFixed(2)+'（'+cpcD.txt+'）、加购成本 ¥'+num(s.cartCost).toFixed(2)+' vs 同行 ¥'+num(b.cartCost).toFixed(2)+'（'+cartD.txt+'）、账面ROI '+roiOf(s)+' vs 同行区间 '+b.roi[0].toFixed(1)+'~'+b.roi[1].toFixed(1)+'；判断逻辑：'+b.logic;
    }),
    '三层参照：'+PROMO_BENCH.meta.rule,'',
    '【AI 策略建议 · '+dm+'维度】',
    ...dimAdvice.map((a,i)=>(i+1)+'. ['+a.level+'/'+a.cat+'] '+a.title+'\n证据：'+a.evidence+'\n知识库依据：'+a.basis+'\n执行动作：'+a.action+(a.gap?'\n口径缺口：'+a.gap:'')),
    '【具体行动方向（按优先级执行）】',
    ...dimAdvice.filter(a=>a.level!=='P2').map((a,i)=>(i+1)+'. ['+a.level+'/'+a.cat+'] '+(a.obj||'')+'：'+a.action),
    '',
    '【六维对象级执行清单（计划/关键词/人群/地域/创意/内容）】',
    ...allActions.map((a,i)=>(i+1)+'. ['+a.dim+'/'+a.level+'/'+a.cat+'] '+a.obj+'：'+a.action),
    '',
    '【知识库全盘策略建议】',
    ...advice.map((a,i)=>(i+1)+'. ['+a.level+'/'+a.cat+'] '+a.title+'\n证据：'+a.evidence+'\n知识库依据：'+a.basis+'\n执行动作：'+a.action+(a.gap?'\n口径缺口：'+a.gap:''))
  ].join('\n');
  return {html,text,advice,label,dates};
}
function renderPromo(){
  const doc=promoDoc();
  promoText=doc.text;
  $('#page-promo').innerHTML=doc.html;
}
function renderData(){
  maybeLoadFullData();
  const rt=realtimeData(), rm=rt.meta||{}, rr=(rm.dateRange||[]).join(' ~ ');
  let h='<div class="card"><h3>已接入数据</h3><div class="table-wrap"><table><thead><tr><th>数据表</th><th>记录数</th><th>范围</th></tr></thead><tbody>';
  h+=`<tr><td>店铺总体（日级）</td><td>${Object.keys(D.shop).length} 天</td><td>${D.meta.shop_range.join(' ~ ')}</td></tr>`;
  h+=`<tr><td>猫红单品日报产品明细</td><td>${(D.meta&&D.meta.prod_report_products)||Object.keys(D.prod_report||{}).length} 个</td><td>${(D.meta&&D.meta.prod_report_range||[]).join(' ~ ')}</td></tr>`;
  h+=`<tr><td>单品汇总分表</td><td>${productNames().length} 个</td><td>${productNames().join('、')}</td></tr>`;
  h+=`<tr><td>单品明细加载模式</td><td>${window.__EHD_FULL_DATA__?'完整历史':'首屏轻量（最近 '+num((D.meta||{}).products_core_days||60)+' 天）'}</td><td>${window.__EHD_FULL_DATA__?'完整历史已加载':'打开「单品分析」或本页时自动按需加载完整历史'}</td></tr>`;
  h+=`<tr><td>单品日报（月）</td><td>${Object.keys(D.period_data).length} 个月</td><td>${Object.keys(D.period_data).sort().join('、')}</td></tr>`;
  h+=`<tr><td>站外渠道（日级）</td><td>${Object.keys(D.ch_daily).length} 天</td><td>${(D.meta.ch_range||[]).join(' ~ ')}</td></tr>`;
  h+=`<tr><td>实时累计（每日数据·实时）</td><td>${num(rm.records)} 条 / ${num(rm.sections)} 个区块</td><td>${rr||'等待源表填数'}</td></tr>`;
  h+=`<tr><td>直通车关键词</td><td>${num((D.keyword&&D.keyword.meta||{}).rowCount)} 条（默认最新日，各日明细均保留）</td><td>${esc((D.keyword&&D.keyword.meta||{}).source||'直通车关键词数据.xls')} · 工作表：${((D.keyword&&D.keyword.meta||{}).sheets||[]).map(s=>esc(s.label)+' '+fmt0(s.rows)+'词').join(' / ')||'—'}</td></tr>`;
  h+=`<tr><td>站外推广分析（腾讯/抖音/全媒体）</td><td>${num((D.ud&&D.ud.summary||{}).days)} 天 / ${num((D.ud&&D.ud.meta||{}).sheetsActive)} 张有效表</td><td>${esc((D.ud&&D.ud.summary||{}).firstDate||'')} ~ ${esc((D.ud&&D.ud.summary||{}).lastDate||'')}</td></tr>`;
  h+=`<tr><td>腾讯营销 API（折前消耗 / 广告 / 创意明细）</td><td>${num((D.tencentads&&D.tencentads.summary||{}).days)} 天 / ${num((D.tencentads&&D.tencentads.summary||{}).adgroupCount)} 广告 / ${num((D.tencentads&&D.tencentads.summary||{}).creativeCount)} 创意</td><td>${esc((D.tencentads&&D.tencentads.meta||{}).range||'')}</td></tr>`;
  const up=udPlanData();
  if(up&&up.rows&&up.rows.length) h+=`<tr><td>腾讯UD推广计划分析（麦斯真实成交口径）</td><td>${up.rows.length} 条计划 / ${(up.scaleUp||[]).length} 条加量清单 / ${num((up.material||{}).count)} 条素材</td><td>${esc((up.meta||{}).range||'')}</td></tr>`;
  const xs=xhsData(), xm=xs.meta||{};
  if(xm.accounts) h+=`<tr><td>小红书在线分日源表（标准推广计划 + 创意）</td><td>${xm.accounts} 账户 / ${xm.plans} 计划 / ${xm.creatives} 创意</td><td>${esc(xm.range||'')} · ${xm.daily?'按日联动':'静态快照'} · <a href="${esc(xm.url||'')}" target="_blank" rel="noopener">金山在线表</a></td></tr>`;
  const wm=(weiboData().meta||{});
  if(wm.accounts) h+=`<tr><td>微博广告后台（计划 / 账户 / 素材）</td><td>${wm.accounts} 账户 / ${wm.plans} 计划 / ${wm.materials} 素材</td><td>${esc(wm.range||'')} · 静态快照 · ${esc((wm.files||{}).plan||'微博广告计划数据表')}</td></tr>`;
  const pd=D.promo&&D.promo.dims||{};
  h+=`<tr><td>天猫万相台多维报表（阿里妈妈推广）</td><td>${num((D.promo&&D.promo.meta||{}).rowCount)} 行 / ${num((D.promo&&D.promo.meta||{}).days)} 天 / ${num((D.promo&&D.promo.scenes||[]).length)} 个场景 / 6 个维度</td><td>${esc((((D.promo&&D.promo.meta)||{}).range||[]).join(' ~ '))} · ${esc((D.promo&&D.promo.meta||{}).source||'天猫万相台多维报表')}（计划 ${num((pd.plans||{}).rows&&pd.plans.rows.length)} / 关键词 ${num((pd.keywords||{}).rows&&pd.keywords.rows.length)} / 人群 ${num((pd.crowd||{}).rows&&pd.crowd.rows.length)} / 地域 ${num((pd.region||{}).rows&&pd.region.rows.length)} / 创意 ${num((pd.creatives||{}).rows&&pd.creatives.rows.length)} / 内容 ${num((pd.content||{}).rows&&pd.content.rows.length)}）</td></tr>`;
  h+='</tbody></table></div></div>';
  h+='<div class="card"><h3>数据更新方式</h3><div class="hint">四份日级金山表 + 「每日数据（实时）」源表 + 金山「直通车关键词数据」+ 天猫万相台（阿里妈妈推广）六维导出报表（计划/关键词/内容/人群/创意/地域）+ 飞书「EHD数据在线表-UDS、UDP、腾讯-2026年」+ 腾讯营销 API / 麦斯真实成交报表 + 小红书多账户效果报表（计划/创意）+ 微博广告后台月报（计划/账户/素材）。更新后运行对应 fetch/parse/gen 脚本，再执行 parse2.py 与 gen_datajs.py 即可刷新数据集。</div></div>';
  h+=`<div class="card"><h3>实时累计导入接口</h3><div class="hint">店铺总览 / 单品分析 / 推流分析三块页面已接入 <b>每日数据（实时）</b> 源表：店铺数据区块进入店铺总览与推流分析，商品区块进入单品分析。列「今日实时」单独展示，历史日期列按所选月份累计；比率/ROI/客单价类指标取最新日值，不求和。</div><div class="hint">源表：<a href="${esc(rm.url||'https://www.kdocs.cn/l/crRry1BQID9K')}" target="_blank" rel="noopener">每日数据（实时）</a> · 工作簿 ID <b>${esc(rm.fileId||'PaUNDNNRKxMKWhXHAaUyxxjS7s7eEhWSr')}</b></div></div>`;
  $('#page-data').innerHTML=h;
}
const PAGE_META={overview:['店铺总览','净GSV · 目标进度 · 推广投产'],products:['单品分析','单品业绩 Top10 · 单品经营明细'],traffic:['推流分析','店铺总体 · 流量转化 · 站内投放 / 站外投放 · ROI'],alerts:['预警中心','分级待办清单'],ai:['AI 策略建议','全量数据源归因 · 可执行策略方向'],keyword:['直通车关键词','词库分层 · 五类状态 · 否定词 · 知识库策略'],ud:['站外推广分析','腾讯/抖音/全媒体 · 逐日趋势 · 商品拆分 · 知识库策略'],promo:['站内推广分析','万相台计划/关键词/人群/地域/创意/内容 · 场景结构 · 知识库策略'],reports:['日报 / 周报 / 月报','自动取数生成初稿'],collab:['协作模板','周/月数据自动拉取 · 优化动作与策略'],data:['数据管理','已接入数据表']};
/* 时间条控制 + 每个板块独立浮窗 */
function setBoardGran(board,g,noRender){
  const st=R[board];
  if(!st||!['realtime','day','week','month'].includes(g)) return;
  st.gran=g; st.custom=false;
  st.anchor=g==='realtime'?(st.anchor||st.end||latestRealtimeDate()):(st.anchor||st.end||latestDate());
  if(g==='month'&&st.anchor) st.anchor=st.anchor.slice(0,7)+'-01';
  calcRangeFor(st);
  if(!noRender) renderAll();
}
function applyBoardRange(board,s,e,custom,noRender){
  const st=R[board];
  if(!st||!s) return;
  st.custom=custom!==false;
  st.start=s; st.end=(e&&e>=s)?e:s; st.anchor=st.end;
  calcRangeFor(st); st.popOpen=false;
  if(!noRender) renderAll();
}
function resetBoardLatest(board,noRender){
  const st=R[board];
  if(!st) return;
  st.custom=false; st.anchor=st.gran==='realtime'?latestRealtimeDate():latestDate();
  calcRangeFor(st); st.popOpen=false;
  if(!noRender) renderAll();
}
function applyBoardAnchor(board,v){
  const st=R[board];
  if(!st||!v) return;
  st.custom=false; st.gran=curGran;
  st.anchor=curGran==='month'?v.slice(0,7)+'-01':v;
  calcRangeFor(st);
}
function toggleRangePop(board){
  const st=R[board]; if(!st) return;
  BOARDS.forEach(b=>R[b].popOpen=false);
  st.popOpen=!st.popOpen;
  renderAll();
}
function closeRangePops(noRender){
  let changed=false;
  BOARDS.forEach(b=>{if(R[b].popOpen){R[b].popOpen=false;changed=true;}});
  if(changed&&!noRender) renderAll();
}
/* 顶部日历浮窗 */
function ymdFrom(y,m,d){ return fmtDate(new Date(y,m-1,d)); }
function weekNo(ds){
  const d=new Date(ds+'T00:00:00');
  const t=new Date(d.getFullYear(),d.getMonth(),d.getDate());
  t.setDate(t.getDate()-((t.getDay()+6)%7)+3);
  const first=new Date(t.getFullYear(),0,4);
  return 1+Math.round((t-first)/(7*86400000));
}
function positionDatePop(){
  const pop=$('#datePop'), bar=$('#timebar');
  if(!pop||pop.hidden||!bar) return;
  const trigger=dpTrigger||$('#datePick');
  if(!trigger) return;
  let left=trigger.offsetLeft||0;
  if(trigger.offsetParent!==bar && trigger.getBoundingClientRect && bar.getBoundingClientRect){
    left=trigger.getBoundingClientRect().left-bar.getBoundingClientRect().left;
  }
  const width=pop.offsetWidth||420;
  const barWidth=bar.clientWidth||bar.offsetWidth||1000;
  const max=Math.max(8,barWidth-width-8);
  pop.style.left=Math.max(8,Math.min(left,max))+'px';
}
function openDatePop(trigger){
  dpTrigger=trigger||$('#datePick');
  const g=dpTrigger&&dpTrigger.dataset?dpTrigger.dataset.gran:'';
  dpGran=['realtime','day','week','month'].includes(g)?g:curGran;
  const base=curAnchor||latestDate()||'';
  dpYear=+(base.slice(0,4)||new Date().getFullYear());
  dpMonth=+(base.slice(5,7)||new Date().getMonth()+1);
  dpDay=0;
  dpStart=rangeStart||base; dpEnd=rangeEnd||base; dpPicking=false; dpRangeMode=false;
  renderDatePop();
  const pop=$('#datePop'); if(pop) pop.hidden=false;
  positionDatePop();
}
function closeDatePop(){
  const pop=$('#datePop'); if(pop) pop.hidden=true;
  $$('#granSeg button').forEach(b=>b.classList.toggle('on',b.dataset.gran===curGran));
}
function renderDatePop(){
  const title=$('#dpMonthTitle');
  if(title) title.textContent = dpGran==='week'
      ? (dpStart?dpStart.slice(0,4)+'年 第'+weekNo(dpStart)+'周':dpYear+'年')
      : dpYear+'年 '+pad2(dpMonth)+'月';
  const head=$('#dpHeadTitle'); if(head) head.textContent=dpGran==='realtime'?'选择实时累计截止日':(dpGran==='day'?'选择日期':(dpGran==='week'?'选择周':'选择月份'));
  $$('#granSeg button').forEach(b=>b.classList.toggle('on',b.dataset.gran===dpGran));
  const week=$('#dpWeek'), grid=$('#dpGrid'), months=$('#dpMonths');
  const isMonth=dpGran==='month';
  if(week) week.hidden=isMonth;
  if(grid) grid.hidden=isMonth;
  if(months) months.hidden=!isMonth;
  if(isMonth){
    const curYm=todayStr().slice(0,7);
    if(months) months.innerHTML=Array.from({length:12},(_,i)=>{
      const m=i+1, ym=dpYear+'-'+pad2(m);
      const active=!!dpStart&&dpStart.slice(0,7)===ymdFrom(dpYear,m,1).slice(0,7);
      const future=ym>curYm;
      return `<button type="button" class="dp-month${active?' active':''}${future?' future':''}" data-month="${m}"${future?' disabled':''}>${m}月</button>`;
    }).join('');
  }else{
    const firstDow=(new Date(dpYear,dpMonth-1,1).getDay()+6)%7;
    const days=new Date(dpYear,dpMonth,0).getDate();
    const prevDays=new Date(dpYear,dpMonth-1,0).getDate();
    const cells=[];
    for(let i=0;i<firstDow;i++) cells.push({ds:ymdFrom(dpYear,dpMonth-1,prevDays-firstDow+1+i),day:prevDays-firstDow+1+i,out:true});
    for(let d=1;d<=days;d++) cells.push({ds:ymdFrom(dpYear,dpMonth,d),day:d,out:false});
    let next=1;
    while(cells.length<42) cells.push({ds:ymdFrom(dpYear,dpMonth+1,next),day:next++,out:true});
    const today=todayStr();
    if(grid) grid.innerHTML=cells.map(c=>{
      const cls=['dp-cell'];
      if(c.out) cls.push('out');
      const future=c.ds>today;
      if(future) cls.push('future');
      if(dpStart&&dpEnd&&c.ds>dpStart&&c.ds<=dpEnd) cls.push('in-range');
      if(c.ds===dpStart) cls.push('active');
      return `<button type="button" class="${cls.join(' ')}" data-date="${c.ds}"${future?' disabled':''}>${c.day}</button>`;
    }).join('');
  }
  positionDatePop();
}
function pickMonth(m){
  if(!m) return;
  const ym=dpYear+'-'+pad2(m);
  if(ym>todayStr().slice(0,7)) return; // 未来月份不可选
  dpMonth=m; dpStart=ymdFrom(dpYear,m,1); dpEnd=fmtDate(new Date(dpYear,m,0)); dpPicking=false;
  applyDatePop(true,false);
  renderDatePop();
}
function pickDate(ds){
  if(!ds) return;
  if(ds>todayStr()) return; // 未来日期不可选（今天及之前可选）
  if(dpGran==='day'){
    if(!dpPicking){
      dpStart=ds; dpEnd=ds; dpPicking=true;
      renderDatePop(); return;
    }
    if(ds<dpStart){ dpEnd=dpStart; dpStart=ds; } else dpEnd=ds;
    dpPicking=false; applyDatePop(true,true);
  }else if(dpGran==='realtime'){
    dpStart=ds; dpEnd=ds; dpPicking=false;
    applyDatePop(true,false);
  }else if(dpGran==='week'){
    dpStart=weekStart(ds); dpEnd=addDays(dpStart,6); dpPicking=false;
    applyDatePop(true,false);
  }else{
    const y=+ds.slice(0,4), m=+ds.slice(5,7);
    dpStart=ds.slice(0,7)+'-01'; dpEnd=fmtDate(new Date(y,m,0)); dpPicking=false;
    applyDatePop(true,false);
  }
  renderDatePop();
}
function shiftDateMonth(delta){
  const d=new Date(dpYear,dpMonth-1+delta,1);
  dpYear=d.getFullYear(); dpMonth=d.getMonth()+1;
  renderDatePop();
}
function applyGlobalRange(s,e,custom){
  BOARDS.forEach(b=>{
    R[b].custom=custom; R[b].start=s; R[b].end=(e&&e>=s)?e:s; R[b].anchor=R[b].end;
    calcRangeFor(R[b]);
  });
  syncGlobalFrom(R.overview); renderAll();
}
function applyDatePop(keepOpen,forceCustom){
  if(!dpStart) return;
  curGran=dpGran; BOARDS.forEach(b=>R[b].gran=dpGran);
  const custom = forceCustom===undefined ? dpStart!==dpEnd : forceCustom;
  applyGlobalRange(dpStart,dpEnd,custom);
  dpPicking=false;
  if(!keepOpen){ dpRangeMode=false; closeDatePop(); }
}
function clearDatePop(){
  const latest=curGran==='realtime'?latestRealtimeDate():latestDate(); if(!latest) return;
  applyGlobalRange(latest,latest,false);
  dpStart=dpEnd=latest; dpPicking=false; dpRangeMode=false;
  closeDatePop();
}
function setGlobalAnchor(v){
  if(!v) return;
  BOARDS.forEach(b=>applyBoardAnchor(b,v));
  syncGlobalFrom(R.overview); renderAll();
}
function syncDateButton(){
  const txt=$('#datePickText'); if(!txt) return;
  const s=rangeStart||'', e=rangeEnd||'';
  if(curGran==='realtime'&&s) txt.textContent=(e||s).replace(/-/g,'/')+' 实时累计';
  else if(curGran==='week'&&s) txt.textContent=s.slice(0,4)+'年 第'+weekNo(s)+'周';
  else txt.textContent=(s&&e&&s!==e)?(s.replace(/-/g,'/')+' - '+e.replace(/-/g,'/')):((curAnchor||s||'').replace(/-/g,'/'));
}
function setGran(g){
  if(!['realtime','day','week','month'].includes(g)) return;
  dpGran=g;
  BOARDS.forEach(b=>setBoardGran(b,g,true));
  syncGlobalFrom(R.overview); renderAll();
  const pop=$('#datePop'); if(pop&&!pop.hidden) renderDatePop();
}
function shiftPeriod(dir){
  const st=R.overview;
  if(!st||!st.anchor) return;
  let anchor=st.anchor;
  if(curGran==='realtime'||curGran==='day') anchor=addDays(anchor,dir);
  else if(curGran==='week') anchor=addDays(anchor,dir*7);
  else{
    const y=+anchor.slice(0,4), m=+anchor.slice(5,7)+dir;
    anchor=fmtDate(new Date(y,m-1,1));
  }
  BOARDS.forEach(b=>{
    R[b].gran=curGran; R[b].custom=false; R[b].anchor=anchor;
    calcRangeFor(R[b]);
  });
  syncGlobalFrom(R.overview); renderAll();
}
function syncTimebar(){
  const isKw=curPage==='keyword';
  $$('#timebar .tb-global').forEach(el=>{el.hidden=isKw;});
  const box=$('#tbKeyword'); if(box) box.hidden=!isKw;
  const note=$('#timebar .tb-note');
  if(note) note.textContent=curPage==='promo'?'站内推广分析按此时间范围选日/周/月联动 · 点日期选日':curPage==='ud'?'站外推广分析按此时间范围选日/周/月联动 · 点日期选日':'三个板块共用此时间范围 · 点日期打开日历浮窗';
  if(isKw) return;
  $$('#granSeg button').forEach(b=>b.classList.toggle('on',b.dataset.gran===curGran));
  const pick=$('#datePick'); if(pick) pick.dataset.mode=curGran;
  syncDateButton();
}
function renderAll(){
  if(curPage!=='overview'&&curPage!=='keyword'&&curPage!=='ud') maybeLoadFullData();
  calcRangeFor(R.overview); syncGlobalFrom(R.overview); syncTimebar();
  $$('.page').forEach(p=>p.hidden=true); $('#page-'+curPage).hidden=false;
  const m=PAGE_META[curPage]; $('#pageTitle').textContent=m[0];$('#pageSub').textContent=m[1];
  $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===curPage));
  ({overview:renderOverview,products:renderProducts,traffic:renderTraffic,alerts:renderAlerts,ai:renderAI,keyword:renderKeyword,ud:renderUD,promo:renderPromo,reports:renderReports,collab:renderCollab,data:renderData})[curPage]();
}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('on'),2400);}
function bind(){
  $$('.nav-item').forEach(b=>b.onclick=()=>{curPage=b.dataset.page;closeRangePops(true);renderAll();});
  const seg=$('#granSeg'); if(seg) seg.addEventListener('click',e=>{const b=e.target.closest('[data-gran]');if(b)setGran(b.dataset.gran);});
  const prev=$('#datePrev'); if(prev) prev.addEventListener('click',()=>shiftPeriod(-1));
  const next=$('#dateNext'); if(next) next.addEventListener('click',()=>shiftPeriod(1));
  const latest=$('#dateLatest'); if(latest) latest.addEventListener('click',()=>{
    BOARDS.forEach(b=>resetBoardLatest(b,true));
    syncGlobalFrom(R.overview); renderAll();
  });
  const pick=$('#datePick'); if(pick){
    pick.addEventListener('click',()=>{
      const pop=$('#datePop'); if(pop&&!pop.hidden) closeDatePop(); else openDatePop(pick);
    });
    pick.addEventListener('mouseenter',()=>openDatePop(pick));
  }
  $$('#granSeg button').forEach(b=>b.addEventListener('mouseenter',()=>openDatePop(b)));
  const bindDp=(sel,fn)=>{const el=$(sel); if(el) el.addEventListener('click',e=>{e.stopPropagation();fn(e);});};
  bindDp('#dpClear',clearDatePop);
  bindDp('#dpPrevYear',()=>shiftDateMonth(-12));
  bindDp('#dpPrevMonth',()=>shiftDateMonth(-1));
  bindDp('#dpNextMonth',()=>shiftDateMonth(1));
  bindDp('#dpNextYear',()=>shiftDateMonth(12));
  const grid=$('#dpGrid'); if(grid) grid.addEventListener('click',e=>{
    e.stopPropagation();
    const b=e.target.closest('[data-date]'); if(b) pickDate(b.dataset.date);
  });
  const months=$('#dpMonths'); if(months) months.addEventListener('click',e=>{
    e.stopPropagation();
    const b=e.target.closest('[data-month]'); if(b) pickMonth(+b.dataset.month);
  });
  document.addEventListener('input',e=>{
    if(e.target.id==='udSearch'){udSearch=e.target.value;udUpdateProducts();return;}
    if(e.target.id==='keywordSearch'){keywordSearch=e.target.value;kwUpdateTable();return;}
    if(e.target.id==='productSearch'){applyProductFilter(e.target.value);return;}
    if(e.target.id==='prodDaySearch'){applyProductFilter(e.target.value,'prodDay');return;}
    if(e.target.id==='promoDimSearch'){promoDimSearch=e.target.value;promoDimUpdateTable();return;}
    if(e.target.id==='txAdSearch'){txAdSearch=e.target.value;txAdUpdate();return;}
    if(e.target.id==='txCrSearch'){txCrSearch=e.target.value;txCrUpdate();return;}
    if(e.target.id==='udMatSearch'){udMatSearch=e.target.value;udMaterialUpdate();return;}
  });
  document.addEventListener('keydown',e=>{
    if((e.target.id==='productSearch'||e.target.id==='prodDaySearch')&&e.key==='Enter'){
      const isDay=e.target.id==='prodDaySearch';
      const sel=$(isDay?'#prodDaySel':'#productPick');
      const first=sel&&Array.from(sel.options||[]).find(o=>!o.hidden&&!o.disabled);
      if(first){
        if(isDay){prodDaySel=first.value;prodDayDate='';}else curProduct=first.value;
        if(sel)sel.value=first.value;
        renderProducts();
      }
    }
  });
  document.addEventListener('change',e=>{
    if(e.target.id==='productPick'){curProduct=e.target.value;renderProducts();return;}
    if(e.target.id==='prodDaySel'){prodDaySel=e.target.value;prodDayDate='';renderProducts();return;}
    if(e.target.id==='prodDayDate'){prodDayDate=e.target.value;renderProducts();return;}
    if(e.target.id==='sopDateSel'){sopSelDate=e.target.value;renderAI();return;}
    if(e.target.id==='keywordDateSel'){if(e.target._kwBound)return;switchKeywordDate(e.target.value);return;}
    if(e.target.id==='keywordLayer'){keywordLayer=e.target.value;kwUpdateTable();return;}
    if(e.target.id==='keywordStatus'){keywordStatus=e.target.value;kwUpdateTable();return;}
    if(e.target.id==='promoSceneSel'){promoScene=e.target.value;renderPromo();return;}
    if(e.target.dataset.rangeStart){
      const wrap=e.target.closest('.board-range');
      const end=wrap?wrap.querySelector('[data-range-end]'):null;
      if(end) end.value=e.target.value;
    }
  });
  document.addEventListener('click',e=>{
    // 预警规则：展示并允许修改阈值
    if(e.target.closest('[data-alert-rules]')){openAlertRules();return;}
    if(e.target.closest('[data-alert-rule-close]')){closeAlertRules();return;}
    if(e.target.closest('[data-alert-rule-save]')){saveAlertRulesFromModal();return;}
    // 预警详情：点击预警条目打开；点遮罩/×/关闭收起
    const alertItem=e.target.closest('[data-alert-id]');
    const dimTab=e.target.closest('[data-promo-dim]');
    if(dimTab){promoDimTab=dimTab.dataset.promoDim;promoDimSearch='';renderPromo();return;}
    if(alertItem){
      const a=alertIndex[alertItem.dataset.alertId];
      focusAlertId=alertItem.dataset.alertId;
      if(a) openAlertDetail(a);
      return;
    }
    if(e.target.closest('[data-alert-close]')){closeAlertDetail();return;}
    if(e.target.id==='copyReport'){
      if(!reportText){toast('该周期暂无报表内容');return;}
      try{navigator.clipboard.writeText(reportText).then(()=>toast('已复制报表'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    if(e.target.id==='copyCollab'){
      if(!collabText){toast('该周期暂无协作内容');return;}
      try{navigator.clipboard.writeText(collabText).then(()=>toast('已复制协作初稿'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    if(e.target.id==='copyAi'){
      if(!aiText){toast('该周期暂无策略简报');return;}
      try{navigator.clipboard.writeText(aiText).then(()=>toast('已复制AI策略简报'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    const kwDateBtn=e.target.closest('[data-kw-date]');
    if(kwDateBtn){switchKeywordDate(kwDateBtn.dataset.kwDate);return;}
    if(e.target.id==='copyKeyword'){
      if(!keywordText){toast('该关键词表暂无策略简报');return;}
      try{navigator.clipboard.writeText(keywordText).then(()=>toast('已复制关键词策略简报'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    if(e.target.id==='copyUd'){
      if(!udText){toast('该周期暂无站外推广分析策略简报');return;}
      try{navigator.clipboard.writeText(udText).then(()=>toast('已复制站外推广分析策略简报'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    if(e.target.id==='copyXhs'){
      const t=xhsText();
      if(!t){toast('暂无小红书策略简报');return;}
      try{navigator.clipboard.writeText(t).then(()=>toast('已复制小红书策略简报'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    if(e.target.id==='copyWeibo'){
      const t=weiboText();
      if(!t){toast('暂无微博策略简报');return;}
      try{navigator.clipboard.writeText(t).then(()=>toast('已复制微博策略简报'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    if(e.target.id==='copyUdCreativeAction'){
      const t=udCreativeActionText();
      if(!t){toast('暂无腾讯UD素材创意行动方向');return;}
      try{navigator.clipboard.writeText(t).then(()=>toast('已复制腾讯UD素材创意行动方向'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    if(e.target.id==='copyTencentads'){
      const t=txText();
      if(!t){toast('暂无腾讯营销API策略简报');return;}
      try{navigator.clipboard.writeText(t).then(()=>toast('已复制腾讯营销API策略简报'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    if(e.target.id==='copyUdPlan'){
      const t=udPlanText();
      if(!t){toast('暂无腾讯UD推广计划分析简报');return;}
      try{navigator.clipboard.writeText(t).then(()=>toast('已复制腾讯UD推广计划执行简报'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    if(e.target.id==='copyPromo'){
      if(!promoText){toast('该周期暂无站内推广策略简报');return;}
      try{navigator.clipboard.writeText(promoText).then(()=>toast('已复制站内推广策略简报'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    if(e.target.id==='copySop'){
      const rec=sopDailyGet(sopSelDate||rangeDates.slice(-1)[0]||latestDate());
      const txt=sopDailyText(rec);
      if(!txt){toast('该日暂无知识库策略');return;}
      try{navigator.clipboard.writeText(txt).then(()=>toast('已复制知识库每日策略'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    if(e.target.id==='prodDayCopy'){
      if(!prodDayText){toast('该日暂无日报内容');return;}
      try{navigator.clipboard.writeText(prodDayText).then(()=>toast('已复制单品日报'),()=>toast('复制失败，请手动选择'));}catch(err){toast('复制失败，请手动选择');}
      return;
    }
    if(!e.target.closest('.timebar')) closeDatePop();
    const o=e.target.closest('[data-range-open]');if(o){toggleRangePop(o.dataset.rangeOpen);return;}
    const x=e.target.closest('[data-range-close]');if(x){closeRangePops();return;}
    const gg=e.target.closest('[data-range-gran]');if(gg){setBoardGran(gg.dataset.rangeGran,gg.dataset.gran);return;}
    const ap=e.target.closest('[data-range-apply]');if(ap){
      const b=ap.dataset.rangeApply, wrap=ap.closest('.board-range');
      const s=wrap&&wrap.querySelector('[data-range-start]')?wrap.querySelector('[data-range-start]').value:'';
      const en=wrap&&wrap.querySelector('[data-range-end]')?wrap.querySelector('[data-range-end]').value:'';
      if(s){applyBoardRange(b,s,en,true);}
      return;
    }
    const bl=e.target.closest('[data-range-latest]');if(bl){resetBoardLatest(bl.dataset.rangeLatest);return;}
    const br=e.target.closest('[data-range-reset]');if(br){setBoardGran(br.dataset.rangeReset,R[br.dataset.rangeReset].gran);return;}
    if(!e.target.closest('.board-range')) closeRangePops(true);

    const g=e.target.closest('[data-go]');if(g){curPage=g.dataset.go;renderAll();return;}
    const t=e.target.closest('[data-report]');if(t){curReport=t.dataset.report;renderReports();return;}
    const cb=e.target.closest('[data-collab]');if(cb){collabKind=cb.dataset.collab;renderCollab();return;}
  });
}
function init(){
  const all=allDates(), latest=all.length?all[all.length-1]:'';
  curAnchor=latest;
  BOARDS.forEach(b=>{R[b].gran='day';R[b].anchor=latest;R[b].custom=false;calcRangeFor(R[b]);});
  syncGlobalFrom(R.overview);
  initLock();
  bind(); renderAll();
  scheduleIdleFullData();
}
init();
