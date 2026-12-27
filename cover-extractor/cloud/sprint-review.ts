// Deterministic cover quality review. No generative images, no external visual model.
import jpeg from "npm:jpeg-js@0.4.4";
const root=Deno.env.get("SUPABASE_URL")||"", service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const headers={apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"};
async function rpc(name:string,body:unknown){const r=await fetch(root+"/rest/v1/rpc/"+name,{method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error("rpc_"+r.status);return r.json();}
async function digest(b:Uint8Array){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b))).map(x=>x.toString(16).padStart(2,"0")).join("");}
async function inspect(row:any){
 try{
 if(typeof row.base64!=="string"||row.base64.length>1333336)return "size";
 const bytes=Uint8Array.from(atob(row.base64),c=>c.charCodeAt(0));
 if(bytes.length<4000||bytes.length>1000000||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)return "jpeg_invalid";
 if(await digest(bytes)!==row.sha256)return "hash_mismatch";
 const im=jpeg.decode(bytes,{useTArray:true,formatAsRGBA:true,maxResolutionInMP:8,maxMemoryUsageInMB:48,tolerantDecoding:false});
 if(im.width!==row.width||im.height!==row.height||im.width<240||im.height<320||im.width/im.height<.42||im.width/im.height>.9)return "dimensions";
 let n=0,sum=0,sq=0,lo=255,hi=0;const colors=new Set<number>();
 for(let i=0;i<im.data.length;i+=Math.max(4,4*Math.floor(im.data.length/4/12000))){
 const r=im.data[i],g=im.data[i+1],b=im.data[i+2];const lum=Math.round(.299*r+.587*g+.114*b);
 lo=Math.min(lo,lum);hi=Math.max(hi,lum);sum+=lum;sq+=lum*lum;n++;
 colors.add((r>>4)*256+(g>>4)*16+(b>>4));
 }
 if(n<1000||colors.size<24||hi-lo<48||sq/n-(sum/n)**2<120)return "low_visual_information";
 return "passed";
 }catch{return "decode_error";}
}
Deno.serve(async req=>{
 if(req.method!=="POST")return new Response(null,{status:405});
 if(!root||!service)return new Response(null,{status:503});
 let token="";try{const raw=await req.text();if(raw.length>150)throw Error();token=JSON.parse(raw).token;if(typeof token!=="string"||!/^[-0-9a-f]{72}$/.test(token))throw Error();}catch{return new Response(null,{status:401});}
 try{
 const rows=await rpc("cmb_cover_sprint_review_claim_v1",{p_token:token});
 if(!Array.isArray(rows)||!rows.length||rows.length>8)return new Response(null,{status:401});
 const results=[];
 for(const row of rows){const state=await inspect(row);const ok=await rpc("cmb_cover_sprint_review_finish_v1",{p_token:token,p_isbn:row.isbn,p_sha:row.sha256,p_result:state});results.push({isbn:row.isbn,state,ok});}
 return Response.json({ok:true,results});
 }catch{return Response.json({ok:false},{status:500});}
});
