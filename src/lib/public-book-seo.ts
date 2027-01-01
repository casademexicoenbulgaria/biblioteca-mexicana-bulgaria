import "server-only";
import { cacheLife } from "next/cache";
import { createClient } from "@supabase/supabase-js";

export const SITE = "https://bibliotecamexicana.org";
export type PublicBook = {
  isbn13: string; title: string; author: string | null;
  publisher: string | null; publication_year: number | null;
  page_count: number | null; cover_url?: string | null;
  edition_id: string; collection_status: string;
};

export function bookPath(isbn: string) { return "/libro/" + isbn; }
export function authorizedCover(value: unknown): string | undefined {
  return typeof value === "string" &&
    (value.startsWith("https://images.isbndb.com/covers/") ||
     value.startsWith("https://aexqgdklehdueqnztsnu.supabase.co/storage/v1/object/public/library-covers-public/"))
     ? value : undefined;
}
function publicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Public catalogue not configured");
  return createClient(url, key, {auth:{persistSession:false,autoRefreshToken:false}});
}
export async function publicBooks(): Promise<PublicBook[]> {
  "use cache";
  cacheLife("hours");
  const { data, error } = await publicClient().rpc("cmb_library_public_catalog");
  if (error || !Array.isArray(data)) throw new Error("Public catalogue unavailable");
  const unique = new Map<string, PublicBook>();
  for (const item of data) {
    if (item && typeof item.isbn13 === "string" && /^[0-9]{13}$/.test(item.isbn13) && typeof item.title === "string" && item.title.trim()) {
      if (!unique.has(item.isbn13)) unique.set(item.isbn13, item as PublicBook);
    }
  }
  return [...unique.values()];
}
export async function publicBookDescription(isbn: string): Promise<string | null> {
  "use cache";
  cacheLife("days");
  const {data,error} = await publicClient().rpc("cmb_library_public_description_v1",{p_isbn13:isbn});
  if (error) return null;
  return typeof data === "string" && data.trim() && data.length <= 3000 ? data : null;
}
