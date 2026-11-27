import { generateDiploma } from
  "../src/lib/certificates/diploma.mjs";

import { writeFile } from "node:fs/promises";

const bytes = await generateDiploma({
  name: "Benefactor de muestra",
  date: "27.11.2026",
  folio: "MUESTRA - SIN VALIDEZ",
});

await writeFile("/tmp/bmb-diploma-muestra.pdf", bytes);

console.log("PDF generado:", bytes.length, "bytes");
console.log("/tmp/bmb-diploma-muestra.pdf");
