// Independent bounded Supabase edge pilot; no AI, paid providers, public catalog writes.
const ROUTES: Record<string,string> = {
 porrua:"https://porrua.mx/catalogsearch/result/?q=ISBN",
 pendulo:"https://pendulo.com/busqueda/listaLibros.php?tipoBus=full&palabrasBusqueda=ISBN",
 buscalibre:"https://www.buscalibre.com.mx/libros/search/?q=ISBN",
 gandhi:"https://www.gandhi.com.mx/ISBN?map=ft",
 sanborns:"https://www.sanborns.com.mx/resultados?query=ISBN",
 sotano:"https://elsotano.com/buscar?SotK=ISBN",
 planeta:"https://www.planetadelibros.com.mx/buscar?textoBuscador=ISBN",
 fce:"https://www.fondodeculturaeconomica.com/Busqueda/basica?txtbuscar=ISBN",
 "carlos-fuentes":"https://www.libreriacarlosfuentes.mx/es/catalogo?keywords=ISBN",
 palacio:"https://www.elpalaciodehierro.com/buscar?q=ISBN&searchbox=google",
 trillas:"https://etrillas.mx/busqueda/listaLibros.php?tipoBus=full&palabrasBusqueda=ISBN"
};
const INDEX_DOMAINS: Record<string,string> = {
 "amazon-mx":"amazon.com.mx",educal:"educal.com.mx",liverpool:"liverpool.com.mx",mercadolibre:"mercadolibre.com.mx",
 porrua:"porrua.mx",pendulo:"pendulo.com",buscalibre:"buscalibre.com.mx",sotano:"elsotano.com",
 planeta:"planetadelibros.com.mx",palacio:"elpalaciodehierro.com",trillas:"etrillas.mx"
};
const braveKey=(Deno.env.get("CMB_COVER_BRAVE_SEARCH_API_KEY")||Deno.env.get("BRAVE_SEARCH_API_KEY")||Deno.env.get("BRAVE_API_KEY")||"").trim();
const UA="CMB-CoverExtractor/1.0";
const root=Deno.env.get("SUPABASE_URL")||"";
const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const hdr={apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"};
async function rpc(name:string,body:unknown) {
 const r=await fetch(root+"/rest/v1/rpc/"+name,{method:"POST",headers:hdr,body:JSON.stringify(body),signal:AbortSignal.timeout(6000)});
 if(!r.ok) throw new Error("rpc_"+r.status);
 return r.json();
}
class State extends Error {constructor(public state:string){super(state)}}
async function bounded(url:string,host:string,max:number) {
 const u=new URL(url);
 if(u.protocol!=="https:"||u.hostname!==host||u.username||u.password||u.port) throw new State("foreign_host");
 const r=await fetch(u,{headers:{"User-Agent":UA},redirect:"manual",signal:AbortSignal.timeout(6500)});
 if(r.status===401||r.status===403) throw new State("blocked");
 if(r.status===429) throw new State("rate_limited");
 if(!r.ok) throw new State("http_"+r.status);
 const reader=r.body?.getReader(); if(!reader) throw new State("empty_body");
 const chunks:Uint8Array[]=[];let total=0;
 try {while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>max)throw new State("size_limit");chunks.push(value)}}
 finally{await reader.cancel().catch(()=>{});}
 const bytes=new Uint8Array(total);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length;}
 return {bytes,mime:r.headers.get("content-type")||""};
}
// Conservative robots parser; unsupported directives cause a hold rather than bypass.
function allowed(text:string,path:string){
 let groups:{agents:string[],rules:{allow:boolean,pattern:string}[]}[]=[];
 let g={agents:[] as string[],rules:[] as {allow:boolean,pattern:string}[]};
 for(const raw of text.split(/\r?\n/)){
   const line=raw.split("#")[0].trim();if(!line)continue;
   const m=line.match(/^([^:]+):\s*(.*)$/);if(!m)continue;
   const k=m[1].toLowerCase(),v=m[2];
   if(k==="user-agent"){if(g.rules.length){groups.push(g);g={agents:[],rules:[]};}g.agents.push(v.toLowerCase());}
   else if((k==="allow"||k==="disallow")&&v&&g.agents.length)g.rules.push({allow:k==="allow",pattern:v});
 }
 if(g.agents.length)groups.push(g);
 const specific=groups.filter(x=>x.agents.some(a=>a!=="*"&&UA.toLowerCase().includes(a)));
 const applicable=specific.length?specific:groups.filter(x=>x.agents.includes("*"));
 let strongest=-1,ok=true;
 for(const x of applicable)for(const r of x.rules){
   const end=r.pattern.endsWith("$");const base=end?r.pattern.slice(0,-1):r.pattern;
   const expr="^"+base.split("*").map(v=>v.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join(".*")+(end?"$":"");
   if(new RegExp(expr).test(path)&&(base.length>strongest||base.length===strongest&&r.allow)){strongest=base.length;ok=r.allow;}
 }
 return ok;
}
async function getWeb(url:string,host:string,robots:string,max=1_500_000){
 const u=new URL(url);if(!allowed(robots,u.pathname+u.search))throw new State("robots_denied");
 return bounded(url,host,max);
}
function links(html:string,base:string,isbn:string){
 const src=new URL(base);const found=new Set<string>();
 for(const m of html.matchAll(/\b(?:href|content)=["']([^"'<>]{1,700})["']/gi)){
  try{const u=new URL(m[1].replace(/&amp;/g,"&"),base);
   if(u.hostname!==src.hostname||u.protocol!=="https:"||u.username||u.password||u.port||!u.pathname.includes(isbn))continue;
   if(/search|buscar|busqueda|resultados|catalogo|\.(?:jpg|jpeg|png|gif|webp|svg)$/i.test(u.pathname))continue;
   if(src.hostname==="porrua.mx"&&!u.pathname.endsWith("-"+isbn+".html"))continue;
   u.search="";u.hash="";found.add(u.href);
  }catch{}
 }
 return [...found].slice(0,3);
}
// Extract only a product record explicitly identifying this ISBN and one same-host image.
function exactImage(html:string,isbn:string,base:string){
 let found=new Set<string>();
 for(const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
  try{const data=JSON.parse(m[1]);const all=Array.isArray(data)?data:[data,...(data["@graph"]||[])];
  for(const z of all){const type=[z["@type"]].flat();if(!type.some(x=>x==="Book"||x==="Product"))continue;
   if(![z.isbn,z.gtin13,z.gtin,z.gtin14].some(v=>String(v||"").replace(/[-\s]/g,"")===isbn))continue;
   let im=z.image;if(Array.isArray(im)){if(im.length!==1)continue;im=im[0];}
   if(typeof im==="object"&&im)im=im.url||im.contentUrl;
   if(typeof im==="string"){const u=new URL(im,base);if(u.hostname==="porrua.mx"&&u.protocol==="https:"&&u.pathname.startsWith("/media/catalog/product/")&&u.pathname.includes(isbn))found.add(u.href);}
  }}catch{}
 }
 return found.size===1?[...found][0]:null;
}
function jpegSize(b:Uint8Array):[number,number]|null{
 if(b.length<4||b[0]!==255||b[1]!==216||b[b.length-2]!==255||b[b.length-1]!==217)return null;
 let i=2;while(i+9<b.length){if(b[i++]!==255)return null;while(b[i]===255)i++;const m=b[i++];if(m===218||m===217)break;if(i+2>b.length)return null;const n=b[i]*256+b[i+1];if(n<2||i+n>b.length)return null;
 if([192,193,194].includes(m)&&n>=7)return [b[i+5]*256+b[i+6],b[i+3]*256+b[i+4]];i+=n;}
 return null;
}
async function process(source:string,isbn:string,rights:boolean){
 const url=ROUTES[source].replace("ISBN",isbn),host=new URL(url).hostname;
 const out:Record<string,unknown>={source,url,state:"pending",candidates:[]};
 try {
  const robots=new TextDecoder().decode((await bounded("https://"+host+"/robots.txt",host,180000)).bytes);
  if(/<html|<!doctype/i.test(robots))throw new State("robots_denied");
  const h=new TextDecoder().decode((await getWeb(url,host,robots)).bytes);
  const candidates=links(h,url,isbn);out.candidates=candidates;out.state=candidates.length?"candidate_links":"no_exact_link";
  if(source!=="porrua"||!rights||candidates.length!==1)return out;
  const page=candidates[0];if(!new URL(page).pathname.endsWith("-"+isbn+".html"))return out;
  const product=new TextDecoder().decode((await getWeb(page,host,robots)).bytes);
  const image=exactImage(product,isbn,page);if(!image){out.state="image_evidence_pending";return out;}
  const img=await getWeb(image,host,robots,1_000_000);
  const dim=jpegSize(img.bytes);
  if(!img.mime.startsWith("image/jpeg")||!dim||dim[0]<240||dim[1]<320||dim[0]/dim[1]<.42||dim[0]/dim[1]>.9||dim[0]*dim[1]>20_000_000){out.state="image_review_required";return out;}
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",img.bytes))).map(x=>x.toString(16).padStart(2,"0")).join("");
  const path="independent-pilot-v1/"+hash+".jpg";
  const resp=await fetch(root+"/storage/v1/object/library-covers/"+path,{method:"POST",headers:{...hdr,"Content-Type":"image/jpeg","x-upsert":"false"},body:img.bytes,signal:AbortSignal.timeout(6000)});
  if(!resp.ok){out.state="storage_"+resp.status;return out;}
  out.state="staged_review_required";out.storage_path=path;out.sha256=hash;out.bytes=img.bytes.length;out.dimensions=dim;out.image_url=image;return out;
 }catch(e){out.state=e instanceof State?e.state:"network_error";return out;}
}
// Eleven separately indexed sources; fixed finite pilot, at most eleven calls per leased ISBN.
// No automatic download, no retailer access control bypass, never reveal provider keys.
async function indexedSources(isbn:string,paused:Set<string>){
 const out:Record<string,unknown>[]=[];let stop="";
 for(const [source,domain] of Object.entries(INDEX_DOMAINS)){
   // An index lookup is distinct from visiting a retailer; never lift the retailer's own hold.
   const receiptSource=source in ROUTES?"brave:"+source:source;
   const row:Record<string,unknown>={source:receiptSource,retailer:source,route:"brave_index",state:"pending",candidates:[],attempted:false};
   if(paused.has(receiptSource)){row.state="paused";out.push(row);continue;}
   if(stop){row.state=stop;out.push(row);continue;}
   if(!braveKey){row.state="credential_pending";out.push(row);continue;}
   try{
    const query='site:'+domain+' "'+isbn+'"';
    row.attempted=true;
    const r=await fetch("https://api.search.brave.com/res/v1/web/search",{method:"POST",headers:{"X-Subscription-Token":braveKey,Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify({q:query}),redirect:"error",signal:AbortSignal.timeout(2500)});
    row.http_status=r.status;
    if(r.status===401||r.status===403){row.state=stop="blocked";out.push(row);continue;}
    if(r.status===429){row.state=stop="rate_limited";out.push(row);continue;}
    if(r.status===422||r.status===400){
      // Record only known field names, never the API response or secret.
      try{const x=await r.json();const code=String(x?.error?.code||"");if(/^[A-Z_]{1,48}$/.test(code))row.provider_error_code=code;const detail=String(x?.error?.detail||"");row.error_category=/token|api.key|subscription|authorization/i.test(detail)?"authentication_or_subscription":/quota|rate.limit/i.test(detail)?"quota":/query|parameter|validation/i.test(detail)?"request_validation":"other";const details=x?.error?.meta?.errors||x?.detail||[];if(Array.isArray(details))row.validation_fields=details.flatMap((v: any)=>Array.isArray(v.loc)?v.loc:[]).filter((v:unknown)=>["q","count","country","search_lang","ui_lang","query","headers","x-subscription-token"].includes(String(v))).slice(0,8);}catch{}
      row.state=stop="blocked";out.push(row);continue;
    }
    if(!r.ok){row.state="provider_http_"+r.status;out.push(row);continue;}
    const rd=r.body?.getReader();let total=0;const chunks:Uint8Array[]=[];
    if(!rd)throw new Error("empty");
    try{while(true){const {done,value}=await rd.read();if(done)break;total+=value.length;if(total>500000)throw new Error("size");chunks.push(value)}}
    finally{await rd.cancel().catch(()=>{});}
    const bytes=new Uint8Array(total);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length;}
    const data=JSON.parse(new TextDecoder().decode(bytes));const candidates=new Set<string>();
    for(const item of (data.web?.results||[]).slice(0,5)){
      try{const u=new URL(String(item.url||""));if(u.protocol!=="https:"||!(u.hostname===domain||u.hostname.endsWith("."+domain))||u.username||u.password||u.port)continue;
      if(u.pathname==="/"||/\/(?:search|buscar|busqueda|resultados)(?:\/|$)/i.test(u.pathname))continue;
      if(![u.pathname,item.title,item.description].some(v=>String(v||"").replace(/[-\s]/g,"").includes(isbn)))continue;
      if(source==="amazon-mx"&&!/\/(?:dp|gp\/product)\/[A-Z0-9]{10}(?:\/|$)/i.test(u.pathname))continue;
      u.search="";u.hash="";candidates.add(u.href);
      }catch{}
    }
    row.candidates=[...candidates].slice(0,3);row.state=candidates.size?"indexed_candidates_unverified":"indexed_no_match";
   }catch{row.state="provider_network_error";stop="provider_deferred";}
   out.push(row);
 }
 return out;
}
Deno.serve(async req=>{
 if(req.method!=="POST")return new Response(null,{status:405});
 if(!key||!root)return Response.json({ok:false},{status:503});
 let token="";try{const raw=await req.text();if(raw.length>150)return new Response(null,{status:401});token=JSON.parse(raw).token;if(typeof token!=="string"||!/^[-0-9a-f]{72}$/.test(token))return new Response(null,{status:401});}catch{return new Response(null,{status:401});}
 try{
 const claim=await rpc("cmb_cover_extractor_claim_v1",{p_token:token});if(!claim?.isbn)return new Response(null,{status:401});
 const isbn=String(claim.isbn);if(!/^97[89]\d{10}$/.test(isbn))throw new Error("bad_isbn");
 const paused=new Set(claim.paused||[]);
 // Direct and indexed lookups remain independent; do not download data from blocked retailers.
 const [direct,indexed]=await Promise.all([Promise.all(Object.keys(ROUTES).map(s=>paused.has(s)?Promise.resolve({source:s,state:"paused"}):process(s,isbn,Boolean(claim.porrua_rights)))),indexedSources(isbn,paused)]);
 const results=[...direct,...indexed];
 const record={isbn,sources:results,unique_retailers:15,indexed_attempts:indexed.filter(r=>r.attempted).length,publication:false};
 const done=await rpc("cmb_cover_extractor_finish_v1",{p_token:token,p_result:record});
 return Response.json({ok:done===true,source_count:results.length},{status:done===true?200:500});
 }catch{return Response.json({ok:false},{status:500});}
});
