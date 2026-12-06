import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

import { AD_SLOT_IDS, AD_SLOT_SPECS, type AdSlotId } from "./types";

/**
 * "Hoja de medidas" en PDF para el diseñador de los anunciantes (spec §10).
 * Sale de `AD_SLOT_SPECS`, la misma fuente que usa la validación de la subida:
 * si cambia una medida, el PDF cambia solo.
 *
 * A4 vertical, en "papel" (fondo blanco) y con la marca de Killa TV. Fuentes
 * estándar del PDF (Helvetica): no hay que embeber archivos y pesa poco
 * (~60 KB con el logo), ideal para mandar por WhatsApp.
 */

const W = 595.28, H = 841.89, M = 40;
const C = {
  ink: rgb(0.03, 0.1, 0.17),
  muted: rgb(0.25, 0.34, 0.44),
  faint: rgb(0.45, 0.52, 0.6),
  line: rgb(0.8, 0.85, 0.9),
  paper: rgb(0.96, 0.97, 0.99),
  cyan: rgb(0.0, 0.51, 0.64),
  sand: rgb(0.91, 0.82, 0.63),
  sandInk: rgb(0.59, 0.45, 0.21),
  block: rgb(0.84, 0.88, 0.93),
};

function wrap(text: string, font: PDFFont, size: number, maxWidth: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(test, size) > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function text(page: PDFPage, s: string, x: number, y: number, font: PDFFont, size: number, color = C.ink) {
  page.drawText(s, { x, y, size, font, color });
}

/** Esquema de la página con el espacio resaltado (igual que el del panel). */
function diagram(page: PDFPage, slot: AdSlotId, x: number, y: number, w: number) {
  const h = w * 0.75;
  const sx = (v: number) => x + (v / 120) * w;
  const sy = (v: number) => y + h - (v / 90) * h; // y del PDF crece hacia arriba
  const r = (vx: number, vy: number, vw: number, vh: number, on = false) =>
    page.drawRectangle({ x: sx(vx), y: sy(vy + vh), width: (vw / 120) * w, height: (vh / 90) * h, color: on ? C.sand : C.block });
  page.drawRectangle({ x, y, width: w, height: h, color: C.paper, borderColor: C.line, borderWidth: 0.8 });
  if (slot === "F") {
    r(8, 6, 104, 5); r(8, 16, 70, 7);
    for (const yy of [28, 33, 38, 72, 77, 82]) r(8, yy, 66, 2.5);
    r(27, 44, 28, 23, true); r(86, 27, 26, 6);
    return h;
  }
  if (slot === "E") {
    r(8, 6, 104, 5); r(8, 16, 70, 7); r(8, 27, 70, 20);
    for (const yy of [52, 57, 62, 67, 72, 77]) r(8, yy, 66, 2.5);
    r(86, 27, 26, 6); r(86, 37, 26, 46, true);
    return h;
  }
  r(8, 5, 104, 4); r(14, 12, 92, 7, slot === "A"); r(8, 23, 70, 30); r(82, 23, 30, 5); r(82, 30, 30, 7);
  r(82, 40, 30, 13, slot === "B"); r(14, 57, 92, 7, slot === "C");
  r(8, 68, 32, 18); r(44, 68, 32, 18, slot === "D"); r(80, 68, 32, 18);
  return h;
}

export async function buildSpecsPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle("Killa TV — Especificaciones de avisos");
  doc.setAuthor("Killa TV");
  doc.setSubject("Especificaciones técnicas de los espacios publicitarios de Killa TV");
  const page = doc.addPage([W, H]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  // ---- cabecera
  // Lockup oficial: símbolo (luna) + wordmark, como en el sitio.
  const logoH = 30;
  try {
    const [symPng, wordPng] = await Promise.all([
      readFile(path.join(process.cwd(), "public/brand/killatv-symbol.png")),
      readFile(path.join(process.cwd(), "public/brand/killatv-wordmark-light.png")),
    ]);
    const sym = await doc.embedPng(symPng);
    const word = await doc.embedPng(wordPng);
    const symW = logoH * (sym.width / sym.height);
    const wordH = logoH * 0.78;
    const wordW = wordH * (word.width / word.height);
    page.drawImage(sym, { x: M, y: H - M - logoH, width: symW, height: logoH });
    page.drawImage(word, { x: M + symW + 8, y: H - M - logoH + (logoH - wordH) / 2, width: wordW, height: wordH });
  } catch {
    text(page, "Killa TV", M, H - M - 22, bold, 22);
  }
  const date = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Argentina/Salta" }).format(new Date());
  const right = (s: string, y: number, font: PDFFont, size: number, color = C.faint) =>
    text(page, s, W - M - font.widthOfTextAtSize(s, size), y, font, size, color);
  right("FICHA TÉCNICA", H - M - 10, bold, 7.5, C.sandInk);
  right(`Versión ${date}`, H - M - 24, regular, 8.5);

  let y = H - M - logoH - 40;
  text(page, "Especificaciones de avisos", M, y, bold, 26);
  y -= 18;
  text(page, "Espacios publicitarios de Killa TV", M, y, regular, 10, C.muted);

  // ---- reglas generales
  y -= 22;
  const boxH = 96;
  page.drawRectangle({ x: M, y: y - boxH, width: W - 2 * M, height: boxH, color: C.paper, borderColor: C.line, borderWidth: 0.8 });
  text(page, "Requisitos generales", M + 14, y - 18, bold, 10.5);
  const rules = [
    ["Formatos:", "JPG, PNG, WebP o GIF animado"],
    ["Resolución:", "El doble de la medida (ej. 1940 × 180)"],
    ["Peso máximo:", "2 MB · GIF animado 500 KB"],
    ["Texto:", "Legible a 320 px de ancho"],
    ["Zona segura:", "10 px libres por borde"],
    ["Video:", "Sólo como enlace de destino (YouTube)"],
  ];
  const colW = (W - 2 * M - 28) / 2;
  const labelW = 74; // columna fija de rótulos: los valores arrancan todos a la misma altura
  rules.forEach(([k, v], i) => {
    const cx = M + 14 + (i % 2) * (colW + 10);
    const cy = y - 36 - Math.floor(i / 2) * 20;
    text(page, k.replace(/:$/, ""), cx, cy, bold, 8.5);
    wrap(v, regular, 8.5, colW - labelW).slice(0, 1).forEach((ln) => text(page, ln, cx + labelW, cy, regular, 8.5, C.muted));
  });
  y -= boxH + 18;

  // ---- espacios (grilla 2 columnas)
  const gap = 10;
  const cardW = (W - 2 * M - gap) / 2;
  const cardH = 150;
  AD_SLOT_IDS.forEach((slot, i) => {
    const spec = AD_SLOT_SPECS[slot];
    const cx = M + (i % 2) * (cardW + gap);
    const cy = y - Math.floor(i / 2) * (cardH + gap);
    page.drawRectangle({ x: cx, y: cy - cardH, width: cardW, height: cardH, borderColor: C.line, borderWidth: 0.8, color: rgb(1, 1, 1) });

    const dW = 80;
    diagram(page, slot, cx + 12, cy - 12 - dW * 0.75, dW);
    const tx = cx + 12 + dW + 12;
    const tw = cardW - (tx - cx) - 12;
    text(page, `${slot} · ${spec.name}`, tx, cy - 24, bold, 12.5);
    // "Portada · encabezado" → página en el rótulo, lugar en cada línea.
    const [pageName, desktopPlace] = spec.where.split(" · ");
    const mobilePlace = spec.mobileWhere.split(" · ").slice(1).join(" · ") || spec.mobileWhere;
    text(page, `UBICACIÓN · ${pageName.toUpperCase()}`, tx, cy - 44, bold, 6.5, C.faint);
    const prefW = 40;
    [["Desktop", desktopPlace ?? spec.where], ["Mobile", mobilePlace]].forEach(([k, v], j) => {
      const ly = cy - 57 - j * 13;
      text(page, k, tx, ly, regular, 8, C.faint);
      wrap(v.charAt(0).toUpperCase() + v.slice(1), regular, 8, tw - prefW).slice(0, 1).forEach((ln) => text(page, ln, tx + prefW, ly, regular, 8, C.ink));
    });

    // medidas
    const my = cy - 12 - dW * 0.75 - 22;
    page.drawLine({ start: { x: cx + 12, y: my + 12 }, end: { x: cx + cardW - 12, y: my + 12 }, color: C.line, thickness: 0.6 });
    const half = (cardW - 24) / 2;
    const size = (label: string, w: number | null, h: number | null, x: number, sameNote?: string) => {
      text(page, label.toUpperCase(), x, my - 2, bold, 7, C.faint);
      if (w && h) {
        text(page, `${w} × ${h} px`, x, my - 18, bold, 14, C.cyan);
        // Por encima de 1000 px de ancho la pieza ya viene en alta: no se pide el doble.
        text(page, w < 1000 ? `recomendado ${w * 2} × ${h * 2}` : "alta resolución", x, my - 30, regular, 8, C.muted);
      } else {
        text(page, sameNote ?? "—", x, my - 18, bold, 11, C.muted);
      }
    };
    size("Desktop", spec.desktop.width, spec.desktop.height, cx + 12);
    if (spec.mobile) size("Mobile", spec.mobile.width, spec.mobile.height, cx + 12 + half);
    else size("Mobile", null, null, cx + 12 + half, "ídem desktop");

    const note = spec.isSponsored
      ? "Incluye título (máx. 140 caracteres) y bajada."
      : spec.mobile
        ? "Sin versión mobile no se muestra en mobile."
        : "Misma pieza en desktop y mobile.";
    wrap(note, regular, 7.5, cardW - 24).slice(0, 1).forEach((ln) => text(page, ln, cx + 12, cy - cardH + 14, regular, 7.5, C.faint));
  });

  // debajo de la grilla: checklist de entrega en una franja
  {
    const rows = Math.ceil(AD_SLOT_IDS.length / 2);
    const top = y - rows * (cardH + gap);
    const stripH = 38;
    page.drawRectangle({ x: M, y: top - stripH, width: W - 2 * M, height: stripH, color: C.paper, borderColor: C.line, borderWidth: 0.8 });
    text(page, "MATERIAL A ENTREGAR", M + 14, top - 14, bold, 7, C.faint);
    const items = ["Anunciante", "URL de destino", "Vigencia (desde / hasta)", "Creatividades desktop y mobile", "Texto alternativo"];
    let ix = M + 14;
    items.forEach((it) => {
      const iy = top - 29;
      page.drawRectangle({ x: ix, y: iy - 1.5, width: 8, height: 8, borderColor: C.cyan, borderWidth: 1 });
      text(page, it, ix + 12, iy, regular, 8, C.ink);
      ix += 12 + regular.widthOfTextAtSize(it, 8) + 16;
    });
  }

  // ---- pie
  page.drawLine({ start: { x: M, y: M + 14 }, end: { x: W - M, y: M + 14 }, color: C.line, thickness: 0.6 });
  text(page, "Killa TV · El Canal Oficial del Valle Calchaquí", M, M, regular, 8, C.faint);
  right("killa.com.ar/tv", M, regular, 8);

  return doc.save();
}
