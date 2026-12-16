import { createClient } from "@supabase/supabase-js";


export async function GET() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL;

  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY;

  if (!url || !key) {
    return Response.json(
      { error: "Catálogo temporalmente no disponible." },
      { status: 503 }
    );
  }

  try {
    const supabase = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false
      }
    });

    const { data, error } = await supabase.rpc(
      "cmb_library_public_catalog"
    );

    if (error || !Array.isArray(data)) {
      return Response.json(
        { error: "No fue posible consultar el catálogo." },
        { status: 503 }
      );
    }

    return Response.json(
      { editions: data },
      {
        headers: {
          "Cache-Control":
            "public, max-age=60, s-maxage=300"
        }
      }
    );
  } catch {
    return Response.json(
      { error: "Catálogo temporalmente no disponible." },
      { status: 503 }
    );
  }
}
