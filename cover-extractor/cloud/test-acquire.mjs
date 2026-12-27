import assert from "node:assert/strict";
const isbn="9786070905384";
const product="https://porrua.mx/funcion-y-forma-de-la-biblioteca-universitaria-"+isbn+".html";
const image="https://porrua.mx/media/catalog/product/cache/l/9/l"+isbn+".jpg";
// Synthetic JPEG marker fixture for parser tests; no copyrighted image is stored.
const jpg=Buffer.concat([Buffer.from([255,216,255,192,0,17,8,2,13,1,94,3,1,17,0,2,17,0,3,17,0]),Buffer.alloc(1024),Buffer.from([255,217])]).toString("base64");
let handler,finish,mode="good",calls=[];
globalThis.Deno={env:{get:n=>({SUPABASE_URL:"https://test.invalid",SUPABASE_SERVICE_ROLE_KEY:"test",CMB_COVER_FIRECRAWL_API_KEY:"test"}[n])},serve:f=>handler=f};
globalThis.fetch=async (u,o)=>{
 calls.push([String(u),o.method]);
 const body=o.body?JSON.parse(o.body):{};
 if(String(u).endsWith("claim_v1"))return Response.json({isbn,product_url:product});
 if(String(u).endsWith("finish_v1")){finish=body;return Response.json(true);}
 if(String(u).endsWith("/scrape")){
 if(mode==="quota")return new Response(null,{status:429});
 return Response.json({success:true,data:{metadata:{statusCode:200,scrapeId:"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"},markdown:"![main product photo]("+image+")\n\n**ISBN**\n\n"+(mode==="mismatch"?"9786070905385":isbn)}});
 }
 if(String(u).endsWith("/interact")&&o.method==="POST")return Response.json({success:true,stdout:JSON.stringify({status:mode==="blocked"?403:200,base64:jpg})});
 if(o.method==="DELETE")return Response.json({success:true});
 throw Error("unexpected");
};
await import("./acquire.ts");
const req=()=>new Request("https://test.invalid",{method:"POST",body:JSON.stringify({token:"a".repeat(72)})});
for(const [m,expected] of [["good","staged"],["mismatch","exact_image_missing"],["quota","provider_hold_429"],["blocked","image_http_403"]]){
 mode=m;finish=null;calls=[];let r=await handler(req());assert.equal(r.status,200);assert.equal(finish.p_state,expected);
 if(m==="good"){assert.equal(finish.p_width,350);assert.equal(finish.p_height,525);assert.equal(finish.p_base64,jpg);}
 if(m==="blocked"||m==="good")assert(calls.some(([u,method])=>method==="DELETE"));
 if(m==="mismatch"||m==="quota")assert(!calls.some(([u])=>u.endsWith("/interact")));
}
assert.equal((await handler(new Request("https://test.invalid",{method:"POST",body:"{}"}))).status,401);
console.log("5 tests passed (synthetic JPEG header; mocked provider/RPC)");
