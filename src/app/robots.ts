import type { MetadataRoute } from "next";
import { features } from "@/config/features";
import { SITE } from "@/lib/public-book-seo";
export default function robots(): MetadataRoute.Robots {
  return features.searchIndexing
    ? {rules:{userAgent:"*",allow:"/"},sitemap:[SITE+"/sitemap.xml",SITE+"/huellas/difusion/sitemap.xml"]}
    : {rules:{userAgent:"*",disallow:"/"}};
}
