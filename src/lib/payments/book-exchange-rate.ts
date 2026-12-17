import "server-only";

export type BookExchangeRate = { mxnPerEur: number; date: string; source: "Frankfurter" };

// Same endpoint and one-hour refresh as the AI AI AI MEXICO application.
export async function getBookExchangeRate(): Promise<BookExchangeRate | null> {
  try {
    const response = await fetch("https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD,MXN", {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (data.base !== "EUR" || typeof data.date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(data.date) ||
        typeof data.rates?.MXN !== "number" || !Number.isFinite(data.rates.MXN) ||
        data.rates.MXN <= 0) return null;
    const age = Date.now() - Date.parse(data.date + "T00:00:00Z");
    if (!Number.isFinite(age) || age < -86400000 || age > 7 * 86400000) return null;
    return { mxnPerEur: data.rates.MXN, date: data.date, source: "Frankfurter" };
  } catch {
    // Never use an invented or provisional EUR conversion when the source is unavailable.
    return null;
  }
}

export function convertBookPrice(mxnMinor: unknown, exchange: BookExchangeRate | null): number | null {
  if (!exchange || typeof mxnMinor !== "number" || !Number.isSafeInteger(mxnMinor) || mxnMinor < 2000) return null;
  const eurMinor = Math.ceil(mxnMinor / exchange.mxnPerEur);
  return Number.isSafeInteger(eurMinor) && eurMinor >= 100 && eurMinor <= 1000000 ? eurMinor : null;
}
