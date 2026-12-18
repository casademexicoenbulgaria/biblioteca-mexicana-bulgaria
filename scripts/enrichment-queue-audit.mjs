// Offline diagnostic for library.enrichment_queue snapshots. Never dispatches work.
const MAX_ROWS = 100_000;
const ROW_KEYS = new Set(["isbn13", "status", "attempts", "next_attempt_at", "lease", "lease_expires_at", "updated_at"]);
const REASONS = ["invalid", "duplicate", "done", "failed", "unknown_status", "lease_inconsistent", "leased", "expired_lease", "future", "due"];
function isbn13(value) {
  if (typeof value !== "string" || !/^97[89]\d{10}$/.test(value)) return false;
  return [...value].reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0) % 10 === 0;
}
function timestamp(value) {
  if (typeof value !== "string") return NaN;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!m) return NaN;
  const [,y,mo,d,h,min,s] = m.map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (y < 1000 || date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d || h > 23 || min > 59 || s > 59) return NaN;
  return Date.parse(value);
}
const isUuid = x => typeof x === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
function validRow(r) {
  return r && typeof r === "object" && !Array.isArray(r) &&
    Object.keys(r).every(k => ROW_KEYS.has(k)) &&
    ["isbn13","status","attempts","next_attempt_at","lease","lease_expires_at"].every(k => Object.hasOwn(r,k)) &&
    isbn13(r.isbn13) && typeof r.status === "string" &&
    Number.isSafeInteger(r.attempts) && r.attempts >= 0 &&
    (r.next_attempt_at === null || Number.isFinite(timestamp(r.next_attempt_at))) &&
    (r.lease === null || isUuid(r.lease)) &&
    (r.lease_expires_at === null || Number.isFinite(timestamp(r.lease_expires_at))) &&
    (!Object.hasOwn(r,"updated_at") || Number.isFinite(timestamp(r.updated_at)));
}
/**
 * Counts reasons, not instructions. An expired lease is never a due candidate.
 * A duplicate ISBN quarantines every otherwise valid row for that ISBN.
 * All timestamps require explicit timezone. No row content leaves this function.
 */
export function auditQueue(rows, asOf) {
  const now = timestamp(asOf);
  if (!Array.isArray(rows) || rows.length > MAX_ROWS || !Number.isFinite(now)) throw new TypeError("invalid_snapshot");
  const counts = Object.fromEntries(REASONS.map(reason => [reason, 0]));
  const isbnCounts = new Map();
  for (const r of rows) {
    if (r && isbn13(r.isbn13)) isbnCounts.set(r.isbn13, (isbnCounts.get(r.isbn13) ?? 0) + 1);
  }
  for (const r of rows) {
    let reason;
    if (!validRow(r)) reason = "invalid";
    else if (isbnCounts.get(r.isbn13) > 1) reason = "duplicate";
    else if ((r.lease === null) !== (r.lease_expires_at === null)) reason = "lease_inconsistent";
    else if (r.lease !== null) reason = timestamp(r.lease_expires_at) <= now ? "expired_lease" : "leased";
    else if (r.status === "done" || r.status === "failed") reason = r.status;
    else if (r.status !== "pending") reason = "unknown_status";
    else if (r.next_attempt_at === null) reason = "invalid";
    else reason = timestamp(r.next_attempt_at) <= now ? "due" : "future";
    counts[reason]++;
  }
  return { snapshot_rows: rows.length, counts, diagnostic_only: true, dispatch_authorized: false };
}
