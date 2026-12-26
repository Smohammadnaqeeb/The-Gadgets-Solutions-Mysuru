import "server-only";
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";

/**
 * Minimal, dependency-light PDF builder for quotations, invoices and
 * diagnosis reports. Standard fonts only (WinAnsi), so text is sanitised:
 * "₹" is written as "Rs." which the standard Helvetica font can encode.
 */

export type DocLine = { description: string; quantity?: number; amount?: string };

export type DocSpec = {
  title: string;
  number: string;
  businessName: string;
  businessLines: string[];
  meta: [string, string][];
  sections?: { heading: string; body: string }[];
  lines?: DocLine[];
  totals?: [string, string][];
  footer: string[];
  watermark?: string;
};

const A4 = { w: 595.28, h: 841.89 };
const M = 48;
const INK = rgb(0.07, 0.07, 0.08);
const MUTED = rgb(0.42, 0.44, 0.48);
const RULE = rgb(0.85, 0.86, 0.88);
const ACCENT = rgb(0.18, 0.49, 1);

export function sanitize(text: string): string {
  return text
    .replace(/₹/g, "Rs. ")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7E\n -ÿ]/g, "");
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const out: string[] = [];
  for (const para of sanitize(text).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, size) > maxWidth && line) {
        out.push(line);
        line = word;
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

export async function buildPdf(spec: DocSpec): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${spec.title} ${spec.number}`);
  doc.setProducer(spec.businessName);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  let page: PDFPage = doc.addPage([A4.w, A4.h]);
  let y = A4.h - M;

  const ensure = (needed: number) => {
    if (y - needed < M + 40) {
      page = doc.addPage([A4.w, A4.h]);
      y = A4.h - M;
    }
  };
  const text = (t: string, x: number, size: number, font = regular, color = INK) => {
    page.drawText(sanitize(t), { x, y, size, font, color });
  };

  // Header
  text(spec.businessName, M, 16, bold);
  text(spec.title.toUpperCase(), A4.w - M - bold.widthOfTextAtSize(spec.title.toUpperCase(), 16), 16, bold, ACCENT);
  y -= 18;
  for (const l of spec.businessLines) {
    for (const part of wrap(l, regular, 9, A4.w - M * 2 - 140)) {
      text(part, M, 9, regular, MUTED);
      y -= 12;
    }
  }
  y -= 8;
  page.drawLine({ start: { x: M, y }, end: { x: A4.w - M, y }, thickness: 1, color: RULE });
  y -= 22;

  // Meta table
  for (const [k, v] of [["Number", spec.number] as [string, string], ...spec.meta]) {
    ensure(16);
    text(k, M, 10, regular, MUTED);
    const lines = wrap(v, regular, 10, A4.w - M * 2 - 130);
    lines.forEach((l, i) => {
      page.drawText(l, { x: M + 130, y: y - i * 13, size: 10, font: regular, color: INK });
    });
    y -= 14 * Math.max(1, lines.length);
  }
  y -= 10;

  // Sections
  for (const s of spec.sections ?? []) {
    if (!s.body) continue;
    ensure(40);
    text(s.heading, M, 11, bold);
    y -= 15;
    for (const l of wrap(s.body, regular, 10, A4.w - M * 2)) {
      ensure(14);
      text(l, M, 10);
      y -= 13;
    }
    y -= 10;
  }

  // Line items
  if (spec.lines?.length) {
    ensure(40);
    page.drawRectangle({ x: M, y: y - 6, width: A4.w - M * 2, height: 20, color: rgb(0.95, 0.96, 0.97) });
    text("Description", M + 8, 9, bold, MUTED);
    text("Qty", A4.w - M - 150, 9, bold, MUTED);
    text("Amount", A4.w - M - 60, 9, bold, MUTED);
    y -= 24;
    for (const line of spec.lines) {
      const desc = wrap(line.description, regular, 10, A4.w - M * 2 - 190);
      ensure(14 * desc.length + 6);
      desc.forEach((l, i) => page.drawText(l, { x: M + 8, y: y - i * 13, size: 10, font: regular, color: INK }));
      if (line.quantity !== undefined) text(String(line.quantity), A4.w - M - 150, 10);
      if (line.amount) {
        const a = sanitize(line.amount);
        page.drawText(a, { x: A4.w - M - 8 - regular.widthOfTextAtSize(a, 10), y, size: 10, font: regular, color: INK });
      }
      y -= 14 * desc.length + 6;
      page.drawLine({ start: { x: M, y: y + 4 }, end: { x: A4.w - M, y: y + 4 }, thickness: 0.5, color: RULE });
    }
    y -= 6;
  }

  // Totals
  for (const [i, [k, v]] of (spec.totals ?? []).entries()) {
    ensure(18);
    const last = i === (spec.totals?.length ?? 0) - 1;
    const f = last ? bold : regular;
    const size = last ? 12 : 10;
    const val = sanitize(v);
    text(k, A4.w - M - 220, size, f, last ? INK : MUTED);
    page.drawText(val, { x: A4.w - M - 8 - f.widthOfTextAtSize(val, size), y, size, font: f, color: INK });
    y -= last ? 20 : 15;
  }

  // Footer on every page
  for (const p of doc.getPages()) {
    let fy = M;
    for (const l of [...spec.footer].reverse()) {
      p.drawText(sanitize(l), { x: M, y: fy, size: 8, font: regular, color: MUTED, maxWidth: A4.w - M * 2 });
      fy += 11;
    }
    if (spec.watermark) {
      p.drawText(sanitize(spec.watermark), { x: 120, y: 380, size: 54, font: bold, color: rgb(0.9, 0.55, 0.1), opacity: 0.12, rotate: degrees(30) });
    }
  }

  return doc.save();
}
