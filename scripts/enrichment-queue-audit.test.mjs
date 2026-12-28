import { test } from "node:test";
import assert from "node:assert/strict";
import { auditQueue } from "./enrichment-queue-audit.mjs";
const now = "2026-12-18T10:00:00Z";
const isbn = i => {
  const p = "978000" + String(i).padStart(6,"0");
  return p + (10 - [...p].reduce((s,d,j) => s + Number(d)*(j%2?3:1),0)%10)%10;
};
const row = (i, overrides={}) => ({isbn13:isbn(i),status:"pending",attempts:0,next_attempt_at:now,lease:null,lease_expires_at:null,...overrides});
const lease = "00000000-0000-4000-8000-000000000001";
const counts = rows => auditQueue(rows,now).counts;
test("due boundary and future with explicit offset", () => {
  const c=counts([row(1),row(2,{next_attempt_at:"2026-12-18T12:00:01+02:00"})]);
  assert.equal(c.due,1); assert.equal(c.future,1);
});
test("terminal never eligible; unknown status fails closed", () => {
  const c=counts([row(1,{status:"done"}),row(2,{status:"failed",attempts:3}),row(3,{status:"processing"})]);
  assert.equal(c.done,1);assert.equal(c.failed,1);assert.equal(c.unknown_status,1);assert.equal(c.due,0);
});
test("leases never qualify, including expired and partial", () => {
  const c=counts([row(1,{lease,lease_expires_at:now}),row(2,{lease,lease_expires_at:"2026-12-19T00:00:00Z"}),row(3,{lease}),row(4,{lease_expires_at:now})]);
  assert.equal(c.expired_lease,1);assert.equal(c.leased,1);assert.equal(c.lease_inconsistent,2);assert.equal(c.due,0);
});
test("duplicate quarantines valid rows even if coincident row malformed", () => {
  const c=counts([row(1),row(1,{attempts:-1}),row(2),row(2)]);
  assert.equal(c.invalid,1);assert.equal(c.duplicate,3);assert.equal(c.due,0);
});
test("ISBN checksum, integer attempts, strict dates and extra fields", () => {
  const c=counts([row(1,{isbn13:isbn(1).slice(0,12)+((Number(isbn(1).at(-1))+1)%10)}),row(2,{attempts:1.5}),row(3,{next_attempt_at:"2026-02-30T00:00:00Z"}),row(4,{next_attempt_at:null}),row(5,{next_attempt_at:"2026-12-18T10:00:00"}),row(6,{unexpected:"synthetic"})]);
  assert.equal(c.invalid,6);
});
test("reject malformed snapshot, timezone and input too large", () => {
  assert.throws(()=>auditQueue({},now));assert.throws(()=>auditQueue([],"today"));assert.throws(()=>auditQueue(new Array(100001),now));
});
test("no mutation; output contains neither ISBN nor lease nor commands", () => {
  const r=Object.freeze(row(1,{lease,lease_expires_at:now}));const result=auditQueue(Object.freeze([r]),now);
  assert.equal(result.dispatch_authorized,false);assert.equal(result.diagnostic_only,true);assert.ok(!JSON.stringify(result).includes(r.isbn13));assert.ok(!JSON.stringify(result).includes(lease));
});
test("fifty thousand synthetic rows reconcile exactly", () => {
  const rows=Array.from({length:50000},(_,i)=>row(i,{status:i%5===0?"done":"pending"}));
  const start=performance.now();const result=auditQueue(rows,now);
  assert.equal(result.counts.due,40000);assert.equal(result.counts.done,10000);
  assert.equal(Object.values(result.counts).reduce((a,b)=>a+b,0),rows.length);
  console.log("synthetic 50000 rows elapsed_ms="+Math.round(performance.now()-start));
});
