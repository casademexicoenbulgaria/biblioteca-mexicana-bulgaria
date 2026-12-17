import "server-only";
import { createClient } from "@supabase/supabase-js";

export type PreferredBook = { isbn13: string; title: string };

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
  return book ? { isbn13: isbn, title: book.title } : null;
}
