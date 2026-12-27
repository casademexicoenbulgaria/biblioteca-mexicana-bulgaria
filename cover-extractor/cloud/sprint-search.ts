// Single-source indexed search acceleration. Fixed allowlist, no retailer visits.
const root=Deno.env.get("SUPABASE_URL")||"", service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const brave=(Deno.env.get("CMB_COVER_BRAVE_SEARCH_API_KEY")||Deno.env.get("BRAVE_SEARCH_API_KEY")||Deno.env.get("BRAVE_API_KEY")||"").trim();
const headers={apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"};
async function rpc(name:string,body:unknown){const r=await fetch(root+"/rest/v1/rpc/"+name,{method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error("rpc_"+r.status);return r.json();}
async function search(isbn:string){
 if(!brave)return {state:"credential_pending",url:null};
 if(!/^97[89]\d{10}$/.test(isbn))return {state:"invalid",url:null};
 try{
 const r=await fetch("https://api.search.brave.com/res/v1/web/search",{method:"POST",headers:{"X-Subscription-Token":brave,Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify({q:'site:porrua.mx "'+isbn+'"'}),redirect:"error",signal:AbortSignal.timeout(3000)});
 if(!r.ok)return {state:"provider_"+r.status,url:null};
 const raw=await r.text();if(raw.length>500000)return {state:"size",url:null};
 const data=JSON.parse(raw);
 const found=new Set<string>();
 for(const item of (data.web?.results||[]).slice(0,8)){try{const u=new URL(String(item.url||""));if(u.protocol==="https:"&&u.hostname==="porrua.mx"&&!u.username&&!u.password&&!u.port&&/^\/[a-z0-9-]+-[0-9]{13}\.html$/.test(u.pathname)&&u.pathname.endsWith("-"+isbn+".html"))found.add(u.origin+u.pathname);}catch{}}
 return {state:found.size===1?"candidate":found.size?"ambiguous":"no_match",url:found.size===1?[...found][0]:null};
 }catch{return {state:"network_error",url:null};}
}
Deno.serve(async req=>{
 if(req.method!=="POST")return new Response(null,{status:405});
 if(!root||!service)return new Response(null,{status:503});
 let token="";try{const raw=await req.text();if(raw.length>150)throw Error();token=JSON.parse(raw).token;if(typeof token!=="string"||!/^[-0-9a-f]{72}$/.test(token))throw Error();}catch{return new Response(null,{status:401});}
 try{
 const rows=await rpc("cmb_cover_sprint_search_claim_v1",{p_token:token});
 if(!Array.isArray(rows)||!rows.length||rows.length>8)return new Response(null,{status:401});
 let stop=false;let found=0;
 for(const isbn of rows){
 const result=stop?{state:"provider_deferred",url:null}:await search(isbn);
 if(["credential_pending","provider_401","provider_403","provider_429","provider_402"].includes(result.state))stop=true;
 const ok=await rpc("cmb_cover_sprint_search_finish_v1",{p_token:token,p_isbn:isbn,p_state:result.state,p_url:result.url});
 if(ok!==true)throw Error("receipt");if(result.state==="candidate")found++;
 await new Promise(r=>setTimeout(r,1100));
 }
 return Response.json({ok:true,found,attempts:rows.length});
 }catch{return Response.json({ok:false},{status:500});}
});
