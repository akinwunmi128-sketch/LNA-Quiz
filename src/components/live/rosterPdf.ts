import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

// Generate locally. Never send the private roster to a conversion service.
export async function rosterPdf(
  rows: readonly { name: string; password: string }[],
) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const mono = await doc.embedFont(StandardFonts.CourierBold);
  const navy = rgb(0.05, 0.1, 0.32);
  const perPage = 20;
  for (let start = 0; start < rows.length; start += perPage) {
    const page = doc.addPage([595, 842]);
    page.drawText("Private   /   Quiz-day credentials", {
      x: 36,
      y: 790,
      size: 19,
      color: navy,
    });
    page.drawText(
      "Keep this sheet private. Give each participant only their own login.",
      { x: 36, y: 765, size: 11 },
    );
    page.drawRectangle({ x: 36, y: 711, width: 523, height: 30, color: navy });
    page.drawText("Full name", {
      x: 46,
      y: 721,
      size: 11,
      color: rgb(1, 1, 1),
    });
    page.drawText("Quiz-day password", {
      x: 365,
      y: 721,
      size: 11,
      color: rgb(1, 1, 1),
    });
    for (const [i, row] of rows.slice(start, start + perPage).entries()) {
      const y = 690 - i * 32;
      if (i % 2 === 0)
        page.drawRectangle({
          x: 36,
          y: y - 10,
          width: 523,
          height: 32,
          color: rgb(0.94, 0.96, 1),
        });
      const name = row.name.replace(/\s+/g, " ");
      if (/^[ -~]+$/.test(name) && font.widthOfTextAtSize(name, 11) <= 300) {
        page.drawText(name, { x: 46, y, size: 11, font });
      } else {
        // Browser fonts preserve names outside the standard PDF font encoding.
        const canvas = document.createElement("canvas");
        canvas.width = 1200;
        canvas.height = 120;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw Error("Use CSV on this device.");
        ctx.font = "40px sans-serif";
        const chars = Array.from(name);
        const split =
          ctx.measureText(name).width > 1190
            ? Math.ceil(chars.length / 2)
            : chars.length;
        ctx.fillText(
          chars.slice(0, split).join(""),
          0,
          split === chars.length ? 79 : 48,
          1190,
        );
        ctx.fillText(chars.slice(split).join(""), 0, 101, 1190);
        const image = await doc.embedPng(canvas.toDataURL());
        page.drawImage(image, { x: 46, y: y - 9, width: 300, height: 30 });
      }
      page.drawText(row.password, { x: 365, y, size: 12, font: mono });
    }
    page.drawText(
      `Page ${1 + start / perPage} of ${Math.ceil(rows.length / perPage)}`,
      { x: 36, y: 34, size: 10, color: navy },
    );
  }
  return new Blob([new Uint8Array(await doc.save())], {
    type: "application/pdf",
  });
}
