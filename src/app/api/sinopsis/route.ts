import { createClient } from "@supabase/supabase-js";
export async function GET(request: Request) {
  const isbn = new URL(request.url).searchParams.get("isbn");
  if (!isbn || !/^[0-9]{13}$/.test(isbn)) return Response.json({ description: null }, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return Response.json({ description: null }, { status: 503 });
  try {
    const supabase = createClient(url, key, {auth:{persistSession:false,autoRefreshToken:false}});
    const [synopsis, related] = await Promise.allSettled([
      supabase.rpc("cmb_library_public_description_v1",{p_isbn13:isbn}),
      supabase.rpc("cmb_library_related_works_v1",{p_isbn13:isbn})
    ]);
    const data = synopsis.status==="fulfilled"&&!synopsis.value.error?synopsis.value.data:null;
    const works = related.status==="fulfilled"&&!related.value.error&&Array.isArray(related.value.data)?related.value.data:[];
    if(synopsis.status==="rejected" && related.status==="rejected") return Response.json({description:null,related:[]},{status:503});
    return Response.json({description:typeof data==="string"&&data.length<=3000?data:null,related:works},{headers:{"Cache-Control":"no-store"}});
  } catch {
    return Response.json({description:null},{status:503});
  }
}
