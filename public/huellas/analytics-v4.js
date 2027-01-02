/* HUELLAS private campaign analytics — opt-in, no advertising or persistent visitor identity. */
(() => {
  "use strict";
  if(!["bibliotecamexicana.org","www.bibliotecamexicana.org"].includes(location.hostname))return;
  const endpoint="https://huellas-campaign-analytics.eb-ef7.workers.dev/collect";
  const allowedTests=new Set(["a580da2b-f183-4d85-8a7b-8b401f16d3ce","3f8d63c8-65e5-4e1f-b039-1b7c9f155087","3f8d63c8-65e5-4e1f-b039-1b7c9f155088"]);
  const query=new URLSearchParams(location.search);
  const page=location.pathname.endsWith("/reader.html")?"reader":"home";
  const consentKey="huellas-private-analytics-consent-v1",sessionKey="huellas-private-analytics-session-v1";
  
  const read=(storage,key)=>{try{return storage.getItem(key);}catch{return null;}};
  const write=(storage,key,value)=>{try{storage.setItem(key,value);}catch{}};
  const erase=(storage,key)=>{try{storage.removeItem(key);}catch{}};
  const ownerStorageKey="huellas-owner-ticket-v1";
  // A ticket requires server verification; invalid/expired tickets are rejected, never assigned to public traffic.
  const ownerTicket=read(localStorage,ownerStorageKey);
  const isOwner=typeof ownerTicket==="string"&&ownerTicket.length>0;
  addEventListener("storage",e=>{if(e.key===ownerStorageKey&&e.newValue!==ownerTicket)location.reload();});
  const source=["link","qr"].includes(query.get("src"))?query.get("src"):"unknown";
  const channels=new Set(["biblioteca","galeria","rss","huellas_editorial","flipboard","feedspot"]);
  const channel=channels.has(query.get("utm_source"))?query.get("utm_source"):"unknown";
  const testId=allowedTests.has(query.get("huellas_test"))?query.get("huellas_test"):null;
  const isTest=!!testId;
  // Anonymous page count: one visible document load, no browser storage, identifier or geo.
  // Never claim unique persons from these aggregate counts. No automatic retry of an ambiguous write.
  let aggregateSent=false,aggregateTimer=null;
  function countVisible(){
    if(aggregateSent||document.visibilityState!=="visible"||(page==="home"&&query.get("return")==="1")||(!isTest&&!isOwner&&navigator.webdriver))return;
    if(aggregateTimer!==null)return;
    aggregateTimer=setTimeout(()=>{
      aggregateTimer=null;
      if(aggregateSent||document.visibilityState!=="visible")return;
      aggregateSent=true;
      const payload={source,page};if(isTest)payload.test_id=testId;if(isOwner)payload.owner_ticket=ownerTicket;
      fetch(endpoint.replace("/collect","/count"),{method:"POST",mode:"cors",credentials:"omit",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:JSON.stringify(payload),keepalive:true}).catch(()=>{});
    },1000);
  }
  countVisible();document.addEventListener("visibilitychange",countVisible);
  const ownerSuffix=isOwner?"-owner":"";
  const cKey=consentKey+ownerSuffix+(isTest?"-test-"+testId:""), sKey=sessionKey+ownerSuffix+(isTest?"-test-"+testId:"");
  const texts={
    ES:{heading:"Privacidad y lectura",body:"Contamos aperturas de forma anónima, sin cookies ni identificadores. Con tu permiso medimos además país y ciudad aproximados, canal de llegada y tiempo de lectura. No guardamos tu IP ni usamos publicidad.",yes:"Aceptar",no:"Rechazar",settings:"Preferencias de privacidad"},
    EN:{heading:"Privacy and reading",body:"We count anonymous page opens without cookies or identifiers. With permission, we also measure approximate country and city, discovery channel and reading time. We do not store your IP or use advertising.",yes:"Accept",no:"Decline",settings:"Privacy preferences"},
    BG:{heading:"Поверителност и четене",body:"Броим анонимни отваряния без бисквитки или идентификатори. С Ваше съгласие измерваме и приблизителните държава и град, канал за посещение и времето за четене. Не съхраняваме IP адреса Ви и не използваме реклама.",yes:"Приемам",no:"Отказвам",settings:"Настройки за поверителност"}
  };
  const language=()=>{const l=(document.documentElement.lang||"ES").toUpperCase();return ["ES","EN","BG"].includes(l)?l:"ES";};
  let active=false, state=null, visibleAt=null, timer=null, lastPayload="", pending=false;
  const now=()=>performance.now();
  function persist(){if(state)write(sessionStorage,sKey,JSON.stringify(state));}
  function accrue(){if(!state||visibleAt===null)return;const ms=Math.max(0,Math.min(now()-visibleAt,360000));state[page+"_ms"]=Math.min(21600000,(state[page+"_ms"]||0)+ms);visibleAt=document.visibilityState==="visible"?now():null;state.touched=Date.now();persist();}
  function start(){
    if(active)return;active=true;
    try{state=JSON.parse(read(sessionStorage,sKey)||"null");}catch{state=null;}
    if(!state||typeof state.id!=="string"||Date.now()-Number(state.touched)>1800000){state={id:isTest?testId:crypto.randomUUID(),source,channel,home_ms:0,reader_ms:0,reader_opened:0,touched:Date.now()};}
    if(!state.source||state.source==="unknown")state.source=source;
    if(!state.channel||state.channel==="unknown")state.channel=channel;
    if(page==="reader")state.reader_opened=1;
    persist();visibleAt=document.visibilityState==="visible"?now():null;lastPayload="";
    send(false);timer=setInterval(()=>send(false),60000);
  }
  function stop(){
    active=false;visibleAt=null;if(timer!==null)clearInterval(timer);timer=null;
    state=null;lastPayload="";erase(sessionStorage,sKey);
  }
  function send(flush){
    if(!active||!state||read(localStorage,cKey)!=="accepted")return;
    accrue();
    const payload={id:state.id,consent:true,source:state.source||source,channel:state.channel||channel,page,language:language(),home_seconds:Math.floor(state.home_ms/1000),reader_seconds:Math.floor(state.reader_ms/1000),reader_opened:state.reader_opened};if(isOwner)payload.owner_ticket=ownerTicket;const body=JSON.stringify(payload);
    if(body===lastPayload||(!flush&&pending))return;
    if(flush&&navigator.sendBeacon){if(navigator.sendBeacon(endpoint,body)){lastPayload=body;return;}}
    pending=true;
    fetch(endpoint,{method:"POST",mode:"cors",credentials:"omit",headers:{"Content-Type":"text/plain;charset=UTF-8"},body,keepalive:true})
      .then(r=>{if(r.ok)lastPayload=body;}).catch(()=>{}).finally(()=>{pending=false;});
  }
  document.addEventListener("visibilitychange",()=>{if(!active)return;if(document.visibilityState==="hidden"){send(true);visibleAt=null;}else{visibleAt=now();}});
  window.addEventListener("pagehide",()=>send(true));
  window.addEventListener("pageshow",()=>{if(active&&document.visibilityState==="visible")visibleAt=now();});
  const style=document.createElement("style");
  style.textContent=".huellas-privacy{max-width:760px;margin:12px auto;padding:12px 18px;font:14px/1.45 system-ui,sans-serif;color:#171816;background:#fff;border:1px solid #d8d6cf;box-sizing:border-box}.huellas-privacy strong{font:600 16px Georgia,serif;color:#006341}.huellas-privacy p{margin:5px 0 8px}.huellas-privacy .choices{display:flex;gap:14px;flex-wrap:wrap}.huellas-privacy button,.huellas-privacy-settings{padding:3px 4px;min-height:32px;font:600 13px/1.2 system-ui,sans-serif;border:0;border-bottom:1px solid currentColor;border-radius:0;background:transparent;color:inherit;cursor:pointer}.huellas-privacy-settings{display:block;margin:10px auto 16px;opacity:.8;font-weight:400}.huellas-privacy button:first-child{color:#006341}.huellas-privacy[hidden]{display:none}@media(max-width:600px){.huellas-privacy{margin:10px 12px}}";
  document.head.append(style);
  const panel=document.createElement("aside");panel.className="huellas-privacy";panel.setAttribute("aria-label","Privacy and reading");
  const heading=document.createElement("strong"),body=document.createElement("p"),choices=document.createElement("div");choices.className="choices";
  const yes=document.createElement("button"),no=document.createElement("button");yes.type=no.type="button";choices.append(yes,no);panel.append(heading,body,choices);
  const settings=document.createElement("button");settings.type="button";settings.className="huellas-privacy-settings";
  (document.querySelector("header")||document.body.firstElementChild).after(panel);
  document.body.append(settings);
  if(isOwner){const status=document.createElement("a");status.href="/huellas/propietario.html";status.className="huellas-privacy-settings";status.style.textAlign="center";status.textContent="Modo propietario activo · excluido de las visitas externas";document.body.append(status);}
  function label(){const t=texts[language()];heading.textContent=t.heading;body.textContent=t.body;yes.textContent=t.yes;no.textContent=t.no;settings.textContent=t.settings;panel.setAttribute("aria-label",t.heading);}
  function choose(value){write(localStorage,cKey,value);if(read(localStorage,cKey)!==value){return;}panel.hidden=true;settings.hidden=false;if(value==="accepted"){start();}else{stop();}}
  yes.addEventListener("click",()=>choose("accepted"));no.addEventListener("click",()=>choose("rejected"));settings.addEventListener("click",()=>{panel.hidden=false;panel.scrollIntoView({block:"start"});yes.focus();});
  let previousLanguage=language();new MutationObserver(()=>{const l=language();if(l!==previousLanguage){previousLanguage=l;label();if(active)send(false);}}).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});
  label();const consent=read(localStorage,cKey);panel.hidden=consent==="accepted"||consent==="rejected";settings.hidden=!panel.hidden;if(consent==="accepted")start();
})();
