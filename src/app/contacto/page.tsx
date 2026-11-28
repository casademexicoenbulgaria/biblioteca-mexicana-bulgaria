import type { Metadata } from "next";
import ContactForm from "@/components/contact/ContactForm";

export const metadata: Metadata = {
  title: "Contacto | Biblioteca Mexicana en Bulgaria",
  description:
    "Correspondencia institucional de la Biblioteca Mexicana en Bulgaria.",
};

export default function ContactPage() {
  return <ContactForm />;
}
