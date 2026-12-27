import { createClient } from "@supabase/supabase-js";
export async function GET(request: Request) {
  const isbn = new URL(request.url).searchParams.get("isbn");
  if (!isbn || !/^[0-9]{13}$/.test(isbn)) return Response.json({ description: null }, { status: 400 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return Response.json({ description: null }, { status: 503 });
  try {
    const supabase = createClient(url, key, {auth:{persistSession:false,autoRefreshToken:false}});
    const { data, error } = await supabase.rpc("cmb_library_public_description_v1",{p_isbn13:isbn});
    if(error) return Response.json({description:null},{status:503});
    return Response.json({description:typeof data==="string"&&data.length<=3000?data:null},{headers:{"Cache-Control":"no-store"}});
  } catch {
    return Response.json({description:null},{status:503});
  }
}
