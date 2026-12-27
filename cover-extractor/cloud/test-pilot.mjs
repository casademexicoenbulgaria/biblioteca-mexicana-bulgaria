import assert from "node:assert/strict";
let handler;
globalThis.Deno={env:{get:n=>n==="SUPABASE_URL"?"https://mock-db.invalid":n==="SUPABASE_SERVICE_ROLE_KEY"?"test-service-role":""},serve:fn=>handler=fn};
let calls=[];
globalThis.fetch=async (url,opts)=>{
 const u=String(url);calls.push(u);
 if(u.includes("rest/v1/rpc/cmb_cover_extractor_claim_v1"))return Response.json({isbn:"9789680862832",porrua_rights:true,paused:[]});
 if(u.includes("rest/v1/rpc/cmb_cover_extractor_finish_v1")){
  const x=JSON.parse(opts.body).p_result;assert.equal(x.sources.length,22);assert.equal(x.unique_retailers,15);assert.equal(x.indexed_attempts,0);assert.equal(x.sources.filter(r=>r.state==="credential_pending").length,11);assert.equal(x.publication,false);
  assert.equal(x.sources.find(r=>r.source==="porrua").state,"blocked");
  return Response.json(true);
 }
 if(u.includes("porrua.mx"))return new Response("",{status:403});
 if(u.endsWith("/robots.txt"))return new Response("User-agent: *\nAllow: /");
 return new Response("<html>No results</html>",{headers:{"Content-Type":"text/html"}});
};
await import("./index.ts");
const bad=await handler(new Request("https://pilot.example",{method:"POST",body:'{"token":"x"}'}));
assert.equal(bad.status,401);assert.equal(calls.length,0);
const good=await handler(new Request("https://pilot.example",{method:"POST",body:JSON.stringify({token:"a".repeat(72)})}));
assert.equal(good.status,200);assert.equal(calls.filter(x=>x.includes("storage/v1")).length,0);
console.log("Auth rejection and 15-retailer / 22-route isolated 403 and missing-key simulation passed");
