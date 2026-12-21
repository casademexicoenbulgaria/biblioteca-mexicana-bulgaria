"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

type Language = "es" | "en" | "bg";
type Partner = { slug: string; name: string; website: string; logo_light: string; logo_dark: string; labels: Record<Language,string> };
const labels = { es: "Con el apoyo de", en: "Supported by", bg: "С подкрепата на" };
const centralUrl = "https://aexqgdklehdueqnztsnu.supabase.co";

export default function InstitutionalPartners({ platform, language = "es", dark = false }: { platform: string; language?: Language; dark?: boolean }) {
  const [partners, setPartners] = useState<Partner[]>([]);
  useEffect(() => {
    let cancelled = false;
    const key = process.env.NEXT_PUBLIC_CMB_PARTNERS_PUBLISHABLE_KEY;
    if (!key) return;
    const client = createClient(centralUrl, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    void client.from("cmb_institutional_partners").select("slug,name,website,logo_light,logo_dark,labels").contains("platforms", [platform]).order("sort_order").then(({data,error}) => {
      if (!cancelled && !error && data) setPartners(data as Partner[]);
    });
    return () => { cancelled = true; };
  }, [platform]);
  if (!partners.length) return null;
  return <section aria-label={labels[language]} style={{borderTop:"1px solid currentColor", padding:"24px 0", textAlign:"center"}}>
    <p style={{fontSize:12,letterSpacing:".08em",marginBottom:16}}>{labels[language]}</p>
    <div style={{display:"flex",flexWrap:"wrap",justifyContent:"center",alignItems:"center",gap:"24px 40px"}}>
      {partners.map(p => <a key={p.slug} href={p.website} target="_blank" rel="noopener noreferrer" aria-label={p.name}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={dark ? p.logo_dark : p.logo_light} alt={p.name} style={{width:144,height:36,objectFit:"contain"}} />
      </a>)}
    </div>
  </section>;
}
