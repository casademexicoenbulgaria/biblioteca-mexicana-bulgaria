import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export async function generateDiploma({
  name,
  folio,
  date,
}) {
  const pdf = await PDFDocument.create();

  pdf.registerFontkit(fontkit);

  const W = 841.89;
  const H = 595.28;

  const page = pdf.addPage([W, H]);

  const green = rgb(0, 0.318, 0.231);
  const gold = rgb(0.647, 0.549, 0.337);
  const ink = rgb(0.15, 0.17, 0.15);

  const fonts = [];

  for (const subset of [
    "latin",
    "latin-ext",
    "cyrillic",
    "cyrillic-ext",
  ]) {
    const path = require.resolve(
      `@fontsource/eb-garamond/files/eb-garamond-${subset}-400-normal.woff`
    );

    fonts.push(
      await pdf.embedFont(
        await readFile(path),
        { subset: true }
      )
    );
  }

  const glyphs = fonts.map(
    font => new Set(font.getCharacterSet())
  );

  function runs(text) {
    const result = [];

    for (const char of text.normalize("NFC")) {
      const index = glyphs.findIndex(
        set => set.has(char.codePointAt(0))
      );

      if (index < 0) {
        throw new Error(
          `Unsupported character: ${char}`
        );
      }

      const previous = result.at(-1);

      if (previous?.index === index) {
        previous.text += char;
      } else {
        result.push({ index, text: char });
      }
    }

    return result;
  }

  function width(text, size) {
    return runs(text).reduce(
      (sum, run) =>
        sum + fonts[run.index]
          .widthOfTextAtSize(run.text, size),
      0
    );
  }

  function centered(
    text,
    y,
    size,
    color = ink,
    center = W / 2,
    maxWidth = W - 112
  ) {
    while (width(text, size) > maxWidth && size > 9) {
      size -= 0.5;
    }

    if (width(text, size) > maxWidth) {
      throw new Error("Text exceeds available space");
    }

    let x = center - width(text, size) / 2;

    for (const run of runs(text)) {
      const font = fonts[run.index];

      page.drawText(run.text, {
        x, y, size, font, color,
      });

      x += font.widthOfTextAtSize(run.text, size);
    }
  }

  function rule(x1, x2, y, color, thickness = 0.6) {
    page.drawLine({
      start: { x: x1, y },
      end: { x: x2, y },
      color,
      thickness,
    });
  }


  // Marco ceremonial de inspiracion editorial.
  page.drawRectangle({
    x: 25, y: 25,
    width: W - 50,
    height: H - 50,
    borderColor: green,
    borderWidth: 0.85,
  });

  function line(x1, y1, x2, y2, color, thickness = 0.6) {
    page.drawLine({
      start: { x: x1, y: y1 },
      end: { x: x2, y: y2 },
      color,
      thickness,
    });
  }

  // Ornamentos geometricos originales en las esquinas.
  for (const [x, y, sx, sy] of [
    [35, 35, 1, 1],
    [W - 35, 35, -1, 1],
    [35, H - 35, 1, -1],
    [W - 35, H - 35, -1, -1],
  ]) {
    for (let i = 0; i < 3; i++) {
      const d = 7 + i * 7;

      line(
        x, y + sy * d,
        x + sx * d, y + sy * d,
        gold
      );

      line(
        x + sx * d, y + sy * d,
        x + sx * d, y,
        gold
      );
    }
  }

  // Logotipo oficial integro.
  const logo = await pdf.embedJpg(
    await readFile(
      "public/branding/fundacion-oficial.jpeg"
    )
  );

  const image = logo.scaleToFit(106, 106);

  page.drawImage(logo, {
    x: (W - image.width) / 2,
    y: 550 - image.height,
    width: image.width,
    height: image.height,
  });

  centered(
    "RECONOCIMIENTO DE GRATITUD",
    425, 25, green
  );

  centered(
    "ГРАМОТА ЗА БЛАГОДАРНОСТ",
    397, 25, green
  );

  rule(W / 2 - 60, W / 2 + 60, 381, gold);

  centered(
    "La Fundación Casa de México en Bulgaria",
    361, 14
  );

  centered(
    "Фондация „Каса де Мехико ен Булгария“",
    343, 14
  );

  centered(
    "Expresa su más sincero agradecimiento a",
    320, 13
  );

  centered(
    "Изразява своята най-искрена благодарност на",
    304, 13
  );

  // Tipografia ceremonial para el nombre.
  const italicFonts = [];

  for (const subset of [
    "latin", "latin-ext", "cyrillic", "cyrillic-ext",
  ]) {
    italicFonts.push(
      await pdf.embedFont(
        await readFile(require.resolve(
          `@fontsource/eb-garamond/files/eb-garamond-${subset}-400-italic.woff`
        )),
        { subset: true }
      )
    );
  }

  const originalFonts = [...fonts];
  const originalGlyphs = [...glyphs];

  italicFonts.forEach((font, i) => {
    fonts[i] = font;
    glyphs[i] = new Set(font.getCharacterSet());
  });

  centered(name, 263, 40, green, W / 2, W - 130);

  originalFonts.forEach((font, i) => {
    fonts[i] = font;
    glyphs[i] = originalGlyphs[i];
  });

  rule(W / 2 - 95, W / 2 + 95, 250, gold);

  const left = W / 4 + 8;
  const right = W * 3 / 4 - 8;

  const es = [
    "por su generosa contribución a la construcción de la",
    "",
    "BIBLIOTECA MEXICANA EN BULGARIA",
    "",
    "Un monumento vivo de la literatura mexicana.",
    "",
    "Gracias a su apoyo, las letras de México",
    "encontrarán un hogar permanente en Bulgaria,",
    "donde seguirán tendiendo puentes entre",
    "pueblos, culturas y generaciones.",
  ];

  const bg = [
    "за щедрия принос към създаването на",
    "",
    "МЕКСИКАНСКАТА БИБЛИОТЕКА В БЪЛГАРИЯ",
    "",
    "Жив паметник на мексиканската литература.",
    "",
    "Благодарение на Вашата подкрепа",
    "мексиканската литература ще намери постоянен",
    "дом в България и ще продължи да изгражда",
    "мостове между народи, култури и поколения.",
  ];

  for (const [lines, center] of [
    [es, left],
    [bg, right],
  ]) {
    lines.forEach((text, i) => {
      if (!text) return;

      centered(
        text,
        231 - i * 14.5,
        i === 2 ? 14 : 12.5,
        i === 2 || i === 4 ? green : ink,
        center,
        350
      );
    });
  }

  // Remate ornamental central.
  rule(W / 2 - 56, W / 2 - 9, 86, gold);
  rule(W / 2 + 9, W / 2 + 56, 86, gold);

  page.drawSvgPath("M 0 5 L 5 0 L 10 5 L 5 10 Z", {
    x: W / 2 - 5,
    y: 91,
    color: gold,
  });

  centered(
    "Con nuestra gratitud y estima · С благодарност и уважение",
    66, 13, green
  );

  centered(
    `Sofía, Bulgaria / София, България · ${date}`,
    48, 11
  );

  centered(folio, 37, 8, gold);

  pdf.setTitle("Reconocimiento de gratitud");
  pdf.setAuthor(
    "Fundación Casa de México en Bulgaria"
  );

  return pdf.save();
}
