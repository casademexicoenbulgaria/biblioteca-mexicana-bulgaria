import assert from "node:assert/strict";
let handler,calls=[];
globalThis.Deno={env:{get:n=>({"SUPABASE_URL":"https://mock-db.invalid","SUPABASE_SERVICE_ROLE_KEY":"test-service-role","BRAVE_SEARCH_API_KEY":"fixture-key"}[n]||"")},serve:fn=>handler=fn};
const isbn="9789680862832";
globalThis.fetch=async (url,opts)=>{
 const u=String(url);calls.push(u);
 if(u.includes("rest/v1/rpc/cmb_cover_extractor_claim_v1"))return Response.json({isbn,porrua_rights:false,paused:[]});
 if(u.includes("rest/v1/rpc/cmb_cover_extractor_finish_v1")){
  const x=JSON.parse(opts.body).p_result;assert.equal(x.sources.length,22);assert.equal(x.unique_retailers,15);assert.equal(x.publication,false);
  assert.equal(x.indexed_attempts,2);assert.equal(x.sources.find(r=>r.source==="amazon-mx").state,"indexed_candidates_unverified");
  assert.equal(x.sources.find(r=>r.source==="liverpool").state,"rate_limited");return Response.json(true);
 }
 if(u.includes("api.search.brave.com")){
  assert.equal(opts.headers["X-Subscription-Token"],"fixture-key");
  if(JSON.parse(opts.body).q.includes("amazon.com.mx"))return Response.json({web:{results:[{url:"https://www.amazon.com.mx/dp/1234567890",title:"ISBN "+isbn},{url:"https://evil.example/x",title:isbn}]}});
  return new Response("",{status:429});
 }
 if(u.endsWith("/robots.txt"))return new Response("User-agent: *\nAllow: /");
 return new Response("<html>No results</html>");
};
await import("./index.ts");
const result=await handler(new Request("https://pilot.example",{method:"POST",body:JSON.stringify({token:"a".repeat(72)})}));
assert.equal(result.status,200);assert.equal(calls.filter(s=>s.includes("api.search.brave.com")).length,2);
assert.equal(calls.filter(s=>s.includes("storage/v1")).length,0);
console.log("Indexed result, domain filtering, shared quota backoff, no download: passed");
