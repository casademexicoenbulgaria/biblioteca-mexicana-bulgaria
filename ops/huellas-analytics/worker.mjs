const ORIGINS = new Set(["https://bibliotecamexicana.org","https://www.bibliotecamexicana.org"]);
const TEST_ID = "a580da2b-f183-4d85-8a7b-8b401f16d3ce";
const TEST_IDS = new Set([TEST_ID,"3f8d63c8-65e5-4e1f-b039-1b7c9f155087","3f8d63c8-65e5-4e1f-b039-1b7c9f155088"]); const SOURCES = new Set(["link","qr","unknown"]);
const CHANNELS=new Set(["biblioteca","galeria","rss","huellas_editorial","flipboard","feedspot","unknown"]);
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const OWNER_MSG={activate:"huellas-owner-activate-v1",qaActivate:"huellas-owner-qa-activate-v1",owner:"huellas-owner-ticket-v1",qa:"huellas-owner-qa-ticket-v1"};
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,"0")).join("");
const unhex=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s)?Uint8Array.from(s.match(/../g),n=>parseInt(n,16)):null;
const encoder=new TextEncoder();
async function ownerKey(env){
  if(typeof env.OWNER_SIGNING_KEY!=="string"||env.OWNER_SIGNING_KEY.length<32)return null;
  return crypto.subtle.importKey("raw",encoder.encode(env.OWNER_SIGNING_KEY),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
}
async function ownerRole(env,ticket){
  if(ticket===undefined)return "public";
  if(typeof ticket!=="string"||!/^([ot])\.[a-f0-9]{64}$/.test(ticket))return null;
  const key=await ownerKey(env);if(!key)return null;
  const role=ticket[0]==="o"?"owner":"qa";
  return await crypto.subtle.verify("HMAC",key,unhex(ticket.slice(2)),encoder.encode(OWNER_MSG[role]))?role:null;
}
async function activateOwner(env,activation){
  const supplied=unhex(activation),key=await ownerKey(env);
  if(!supplied||!key)return null;
  let role;
  if(await crypto.subtle.verify("HMAC",key,supplied,encoder.encode(OWNER_MSG.activate)))role="owner";
  else if(await crypto.subtle.verify("HMAC",key,supplied,encoder.encode(OWNER_MSG.qaActivate)))role="qa";
  else return null;
  const token=hex(await crypto.subtle.sign("HMAC",key,encoder.encode(OWNER_MSG[role])));
  return (role==="owner"?"o.":"t.")+token;
}
function response(origin, status, value) {
  const headers = {"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Vary":"Origin"};
  if (ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"]=origin;
  if (value) headers["Content-Type"]="application/json; charset=utf-8";
  return new Response(value?JSON.stringify(value):null,{status,headers});
}
async function smallBody(request) {
  if (!request.body || Number(request.headers.get("content-length")||0)>1024) return null;
  let reader=request.body.getReader(), chunks=[], total=0;
  try {
    for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>1024){await reader.cancel();return null;}chunks.push(value);}
  } finally {reader.releaseLock();}
  const b=new Uint8Array(total);let n=0;for(const c of chunks){b.set(c,n);n+=c.length;}
  try{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(b));}catch{return null;}
}
function safeGeo(value, max) {
  return typeof value==="string" ? value.replace(/[\u0000-\u001f\u007f]/g,"").trim().slice(0,max)||"—" : "—";
}
export default {
  async fetch(request,env) {
    const path=new URL(request.url).pathname,origin=request.headers.get("origin")||"";
    if(path==="/health" && request.method==="GET")return response(origin,200,{ok:true,version:"3"});
    if(!["/collect","/count","/owner/activate"].includes(path) || request.method!=="POST")return response(origin,404);
    if(!ORIGINS.has(origin))return response(origin,403);
    if(!(request.headers.get("content-type")||"").toLowerCase().startsWith("text/plain"))return response(origin,415);
    if(path==="/owner/activate"){
      if(env.RATE){
        const rate=await env.RATE.limit({key:"owner-activate:"+(request.headers.get("CF-Connecting-IP")||"unknown")});
        if(!rate.success)return response(origin,429);
      }
      const b=await smallBody(request);
      try{
        const ticket=await activateOwner(env,b?.activation);
        if(!ticket)return response(origin,403);
        return response(origin,200,{ok:true,ticket});
      }catch{ return response(origin,503); }
    }
    if(path==="/count"){
      // Aggregate only: no visitor identifier, IP, geography, timestamp or referrer stored.
      const b=await smallBody(request);
      if(!b||!SOURCES.has(b.source)||!["home","reader"].includes(b.page)||
         (b.test_id!==undefined&&!TEST_IDS.has(b.test_id)))return response(origin,400);
      const role=await ownerRole(env,b.owner_ticket);if(!role)return response(origin,403);
      const test=TEST_IDS.has(b.test_id)||role==="qa"?1:0;
      const table=role==="public"?"campaign_counts":"campaign_counts_owner";
      const ua=request.headers.get("user-agent")||"";
      if(!test && (request.cf?.botManagement?.verifiedBot || /bot\b|crawler|spider|preview|headless|curl\//i.test(ua)))return response(origin,204);
      if(env.RATE){
        const rate=await env.RATE.limit({key:"count:"+ (request.headers.get("CF-Connecting-IP")||"unknown")});
        if(!rate.success)return response(origin,429);
      }
      try {
        await env.VISITS.prepare(`INSERT INTO ${table}(day,source,page,is_test,views) VALUES(date('now'),?,?,?,1) ON CONFLICT(day,source,page,is_test) DO UPDATE SET views=views+1`).bind(b.source,b.page,test).run();
        return response(origin,204);
      } catch(e) {
        if(String(e).includes("HUELLAS_DAILY_CAP"))return response(origin,429);
        console.error("Huellas aggregate counter write failed");return response(origin,503);
      }
    }
    // Browser consent is explicit; don't accept arbitrary geography or timestamps from payload.
    const b=await smallBody(request);
    if(!b||typeof b!=="object"||b.consent!==true||typeof b.id!=="string"||!UUID.test(b.id)||
       !["ES","EN","BG"].includes(b.language)||!["home","reader"].includes(b.page)||
       !Number.isSafeInteger(b.home_seconds)||!Number.isSafeInteger(b.reader_seconds)||
       b.home_seconds<0||b.reader_seconds<0||b.home_seconds>21600||b.reader_seconds>21600||
       (b.reader_opened!==0&&b.reader_opened!==1))return response(origin,400);
    if(b.reader_opened===0 && (b.page==="reader"||b.reader_seconds!==0))return response(origin,400);
    if(env.RATE){
      const rate=await env.RATE.limit({key:b.id});
      if(!rate.success)return response(origin,429);
    }
    const now=Math.floor(Date.now()/1000);
    const role=await ownerRole(env,b.owner_ticket);if(!role)return response(origin,403);
    const test=TEST_IDS.has(b.id)||role==="qa";
    const table=role==="public"?(test?"visits_test":"visits"):(test?"visits_owner_test":"visits_owner");
    const source=SOURCES.has(b.source)?b.source:"unknown";
    const channel=CHANNELS.has(b.channel)?b.channel:"unknown";
    const country=safeGeo(request.cf?.country,2),city=safeGeo(request.cf?.city,100);
    // Absolute counters and monotonic MAX handle retries, cross-page transfer and out-of-order flushes.
    // Avoid writes when there is no new duration, reader state or language.
    const sql=`INSERT INTO ${table}(id,first_seen,last_seen,country,city,language,home_seconds,reader_seconds,reader_opened,source,acquisition_channel)
      VALUES(?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET
        last_seen=MAX(last_seen,excluded.last_seen),
        language=CASE WHEN excluded.last_seen>=last_seen THEN excluded.language ELSE language END,
        home_seconds=MAX(home_seconds,MIN(excluded.home_seconds,MAX(0,excluded.last_seen-first_seen+5))),
        reader_seconds=MAX(reader_seconds,MIN(excluded.reader_seconds,MAX(0,excluded.last_seen-first_seen+5))),
        reader_opened=MAX(reader_opened,excluded.reader_opened),
        source=CASE WHEN source='unknown' THEN excluded.source ELSE source END,
        acquisition_channel=CASE WHEN acquisition_channel='unknown' THEN excluded.acquisition_channel ELSE acquisition_channel END
      WHERE (acquisition_channel='unknown' AND excluded.acquisition_channel<>'unknown') OR (source='unknown' AND excluded.source<>'unknown') OR excluded.home_seconds>home_seconds OR excluded.reader_seconds>reader_seconds OR excluded.reader_opened>reader_opened OR (excluded.language<>language AND excluded.last_seen>=last_seen)`;
    try {
      // New arrivals always start with counters zero; resume is handled by the existing row.
      await env.VISITS.prepare(sql).bind(b.id,now,now,country,city,b.language,b.home_seconds,b.reader_seconds,b.reader_opened,source,channel).run();
      return response(origin,204);
    } catch (e) {
      // Preserve editorial access, don't expose database details or log identifiers.
      if (String(e).includes("HUELLAS_DAILY_CAP"))return response(origin,429);
      console.error("Huellas analytics write failed");
      return response(origin,503);
    }
  }
};
