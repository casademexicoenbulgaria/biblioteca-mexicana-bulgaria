// Isolated verified-copy uploader. No direct writes into main catalog.
const root=Deno.env.get("SUPABASE_URL")||"", key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const headers={apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"};
const bucket="library-covers-public";
async function rpc(name:string,body:unknown){const r=await fetch(root+"/rest/v1/rpc/"+name,{method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error("rpc_"+r.status);return r.json();}
async function digest(b:Uint8Array){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(x=>x.toString(16).padStart(2,"0")).join("");}
async function copy(row:any){
 if(!/^97[89]\d{10}$/.test(row.isbn)||!/^\w{64}$/.test(row.sha256)||row.path!=="independent-v1/"+row.isbn+"-"+row.sha256+".jpg"||typeof row.base64!=="string"||row.base64.length>1333336)return false;
 const bytes=Uint8Array.from(atob(row.base64),c=>c.charCodeAt(0));
 if(bytes.length<1024||bytes.length>1000000||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217||await digest(bytes)!==row.sha256)return false;
 // Always verify actual public bytes, including if this immutable file already exists.
 const upload=await fetch(root+"/storage/v1/object/"+bucket+"/"+row.path,{method:"POST",headers:{...headers,"Content-Type":"image/jpeg","x-upsert":"false","Cache-Control":"3600"},body:bytes,signal:AbortSignal.timeout(10000)});
 if(!upload.ok&&![400,409].includes(upload.status))return false;
 const r=await fetch(root+"/storage/v1/object/public/"+bucket+"/"+row.path,{signal:AbortSignal.timeout(10000),redirect:"error",cache:"no-store"});
 if(!r.ok||!r.headers.get("content-type")?.startsWith("image/jpeg"))return false;
 const output=new Uint8Array(await r.arrayBuffer());
 return output.length===bytes.length&&await digest(output)===row.sha256;
}
Deno.serve(async req=>{
 if(req.method!=="POST")return new Response(null,{status:405});
 if(!key||!root)return new Response(null,{status:503});
 let token="";try{const raw=await req.text();if(raw.length>150)throw Error();token=JSON.parse(raw).token;if(typeof token!=="string"||!/^[-0-9a-f]{72}$/.test(token))throw Error();}catch{return new Response(null,{status:401});}
 try{
 const rows=await rpc("cmb_cover_handoff_read_v1",{p_token:token});
 if(!Array.isArray(rows)||!rows.length||rows.length>20)return new Response(null,{status:401});
 const results=[];
 for(let i=0;i<rows.length;i+=3){
 const batch=await Promise.all(rows.slice(i,i+3).map(async row=>{let ok=false;try{ok=await copy(row);}catch{} const receipt=await rpc("cmb_cover_handoff_receipt_v1",{p_token:token,p_isbn:row.isbn,p_sha:row.sha256,p_ok:ok});return {isbn:row.isbn,ok:ok&&receipt===true};}));results.push(...batch);
 }
 return Response.json({ok:results.every(x=>x.ok),results});
 }catch{return Response.json({ok:false},{status:500});}
});
