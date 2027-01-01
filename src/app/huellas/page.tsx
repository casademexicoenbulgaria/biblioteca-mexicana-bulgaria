import { redirect } from "next/navigation";

type Params = Record<string, string | string[] | undefined>;

export default async function MagazineArchivePage({searchParams}: {searchParams: Promise<Params>}) {
  const values = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["src", "huellas_test", "lang"]) {
    const value = values[key];
    if (typeof value === "string" && value.length <= 100) query.set(key, value);
  }
  const suffix = query.toString();
  redirect("/huellas/index.html" + (suffix ? "?" + suffix : ""));
}
