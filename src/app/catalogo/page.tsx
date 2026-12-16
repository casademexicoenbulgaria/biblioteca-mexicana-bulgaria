import type { Metadata } from "next";
import CatalogClient from "./CatalogClient";

export const metadata: Metadata = {
  title: "Catálogo | Biblioteca Mexicana en Bulgaria",
  description:
    "Descubre escritores y obras de la literatura mexicana y conoce los libros candidatos a incorporarse a la Biblioteca Mexicana en Bulgaria."
};

export default function CatalogPage() {
  return <CatalogClient />;
}
