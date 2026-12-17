import "server-only";
import { getBookExchangeRate, convertBookPrice, type BookExchangeRate } from "./book-exchange-rate";
import { createClient } from "@supabase/supabase-js";

export type PreferredBook = { isbn13: string; title: string; suggestedEurMinor: number | null; suggestedMxnMinor: number | null; exchange: BookExchangeRate | null };

// Only accept an edition already approved for display in the public catalogue.
export async function findPreferredBook(isbn: string): Promise<PreferredBook | null> {
  if (!/^[0-9]{13}$/.test(isbn)) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.rpc("cmb_library_public_catalog");
  if (error || !Array.isArray(data)) return null;
  const book = data.find((entry) => entry?.isbn13 === isbn && typeof entry.title === "string");
  const valid = (value: unknown, min: number, max: number): number | null =>
    typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max ? value : null;
  const mxn = book ? valid(book.suggested_donation_mxn_minor, 2000, 20000000) : null;
  const exchange = mxn === null ? null : await getBookExchangeRate();
  return book ? {
    isbn13: isbn,
    title: book.title,
    suggestedEurMinor: convertBookPrice(mxn, exchange),
    suggestedMxnMinor: mxn,
    exchange,
  } : null;
}
