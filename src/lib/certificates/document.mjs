import { createHash } from "node:crypto";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { generateDiploma } from "./diploma.mjs";

export async function prepareCertificate({
  name,
  folio,
  date,
  environment,
}) {
  if (!["test", "live"].includes(environment)) {
    throw new Error("INVALID_CERTIFICATE_ENVIRONMENT");
  }

  const original = await generateDiploma({
    name,
    folio,
    date,
  });

  let bytes = Buffer.from(original);

  if (environment === "test") {
    const pdf = await PDFDocument.load(bytes);
    const font = await pdf.embedFont(
      StandardFonts.HelveticaBold
    );

    const label =
      "DOCUMENTO DE PRUEBA - TEST DOCUMENT";

    for (const page of pdf.getPages()) {
      const { width } = page.getSize();
      const size = 14;

      page.drawRectangle({
        x: 0,
        y: 0,
        width,
        height: 28,
        color: rgb(0.7, 0.05, 0.1),
      });

      page.drawText(label, {
        x: (width - font.widthOfTextAtSize(label, size)) / 2,
        y: 8,
        size,
        font,
        color: rgb(1, 1, 1),
      });
    }

    bytes = Buffer.from(await pdf.save());
  }

  return {
    bytes,
    sha256: createHash("sha256")
      .update(bytes)
      .digest("hex"),
    size: bytes.length,
    filename: `${folio}.pdf`,
  };
}
