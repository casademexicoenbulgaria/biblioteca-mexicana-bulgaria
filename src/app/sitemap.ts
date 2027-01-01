import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";
import { publicBooks, bookPath, SITE } from "@/lib/public-book-seo";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  const books = await publicBooks();
  return [
    {url:SITE}, {url:SITE+"/catalogo"}, {url:SITE+"/huellas"},
    ...books.map(b=>({url:SITE+bookPath(b.isbn13)}))
  ];
}
