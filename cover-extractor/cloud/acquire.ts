// Autonomous bounded cover acquisition. Only authorized Porrúa ISBNs; no writes to library.
const root=Deno.env.get("SUPABASE_URL")||"", service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const fc=(Deno.env.get("CMB_COVER_FIRECRAWL_API_KEY")||"").trim();
const headers={apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"};
const fheaders={Authorization:"Bearer "+fc,"Content-Type":"application/json"};
class State extends Error {constructor(public state:string){super(state)}}
async function rpc(name:string,body:unknown){const r=await fetch(root+"/rest/v1/rpc/"+name,{method:"POST",headers,body:JSON.stringify(body),signal:AbortSignal.timeout(6000)});if(!r.ok)throw new State("rpc_"+r.status);return r.json();}
async function provider(path:string,body:unknown,timeout=25000,method="POST"){
 const r=await fetch("https://api.firecrawl.dev/v2"+path,{method,headers:fheaders,body:method==="DELETE"?undefined:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(timeout)});
 if([401,403,402,429].includes(r.status))throw new State("provider_hold_"+r.status);
 if(!r.ok)throw new State("provider_http_"+r.status);
 const reader=r.body?.getReader();if(!reader)throw new State("provider_empty");let chunks:Uint8Array[]=[],n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>1_800_000)throw new State("provider_size");chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
 const b=new Uint8Array(n);let off=0;for(const c of chunks){b.set(c,off);off+=c.length;}
 const j=JSON.parse(new TextDecoder().decode(b));if(j.success!==true)throw new State("provider_unsuccessful");return j;
}
function exactCover(markdown:string,isbn:string):string|null{
 if(!new RegExp("\\*\\*ISBN\\*\\*\\s+"+isbn+"(?![0-9])").test(markdown))return null;
 const matches=[...markdown.matchAll(/!\[main product photo\]\((https:\/\/porrua\.mx\/media\/catalog\/product\/[a-zA-Z0-9/_-]+\.jpg)\)/g)].map(x=>x[1]).filter(x=>new RegExp(isbn+"(?:-[0-9]+)?\\.jpg$").test(x));
 return new Set(matches).size===1?matches[0]:null;
}
function jpegSize(b:Uint8Array):[number,number]|null{
 if(b.length<1024||b.length>1_000_000||b[0]!==255||b[1]!==216||b[b.length-2]!==255||b[b.length-1]!==217)return null;
 let i=2;while(i+9<b.length){if(b[i++]!==255)return null;while(b[i]===255)i++;const m=b[i++];if(m===218||m===217)break;if(i+2>b.length)return null;const n=b[i]*256+b[i+1];if(n<2||i+n>b.length)return null;
 if([192,193,194].includes(m)&&n>=7)return [b[i+5]*256+b[i+6],b[i+3]*256+b[i+4]];i+=n;}
 return null;
}
async function acquire(product:string,isbn:string){
 if(!/^97[89]\d{10}$/.test(isbn)||!/^https:\/\/porrua\.mx\/[a-z0-9-]+-[0-9]{13}\.html$/.test(product)||!product.endsWith("-"+isbn+".html"))throw new State("invalid_candidate");
 if(!fc)throw new State("credential_pending");
 const page=await provider("/scrape",{url:product,formats:["markdown"],proxy:"basic",storeInCache:false,timeout:15000},20000);
 const markdown=page.data?.markdown;if(typeof markdown!=="string")throw new State("page_missing");
 if(page.data?.metadata?.statusCode!==200)throw new State("product_not_200");
 const image=exactCover(markdown,isbn);if(!image)throw new State("exact_image_missing");
 const id=String(page.data?.metadata?.scrapeId||"");if(!/^[a-f0-9-]{36}$/.test(id))throw new State("missing_scrape_id");
 const path="/scrape/"+id+"/interact";
 try{
  // Ordinary HTTPS request, no redirect, no retries or access control bypass.
  const code=`import urllib.request,base64,json
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs): return None
url=${JSON.stringify(image)}
try:
    with urllib.request.build_opener(NoRedirect()).open(urllib.request.Request(url,headers={'User-Agent':'CMB-CoverExtractor/1.0'}),timeout=10) as r:
        d=r.read(1000001)
        if r.status==200 and r.headers.get_content_type()=='image/jpeg' and 1024<=len(d)<=1000000:
            print(json.dumps({'status':200,'base64':base64.b64encode(d).decode()}))
        else: print(json.dumps({'status':r.status,'invalid':True}))
except Exception as e: print(json.dumps({'status':getattr(e,'code',0),'invalid':True}))`;
  const result=await provider(path,{code,language:"python",timeout:15},30000);
  const stdout=result.stdout;if(typeof stdout!=="string")throw new State("provider_no_stdout");
  const x=JSON.parse(stdout.trim());if(x.status!==200||typeof x.base64!=="string"||x.base64.length>1333336)throw new State("image_http_"+String(Number(x.status)||0));
  const b=Uint8Array.from(atob(x.base64),c=>c.charCodeAt(0)),dim=jpegSize(b);
  if(!dim||dim[0]<240||dim[1]<320||dim[0]>4000||dim[1]>6000||dim[0]/dim[1]<.42||dim[0]/dim[1]>.9||dim[0]*dim[1]>20_000_000)throw new State("image_review_required");
  return {p_image:image,p_base64:x.base64,p_width:dim[0],p_height:dim[1]};
 }finally{await provider(path,undefined,6000,"DELETE").catch(()=>{});}
}
Deno.serve(async req=>{
 if(req.method!=="POST")return new Response(null,{status:405});
 if(!root||!service)return new Response(null,{status:503});
 let token="";try{const raw=await req.text();if(raw.length>150)throw new Error();token=JSON.parse(raw).token;if(typeof token!=="string"||!/^[-0-9a-f]{72}$/.test(token))throw new Error();}catch{return new Response(null,{status:401});}
 try{
 const claim=await rpc("cmb_cover_acquire_claim_v1",{p_token:token});if(!claim?.isbn)return new Response(null,{status:401});
 let state="staged";let args={};
 try{args=await acquire(claim.product_url,claim.isbn);}catch(e){state=e instanceof State?e.state:"acquisition_error";}
 const ok=await rpc("cmb_cover_acquire_finish_v1",{p_token:token,p_state:state,...args});
 return Response.json({ok:ok===true,state},{status:ok===true?200:500});
 }catch{return Response.json({ok:false},{status:500});}
});
