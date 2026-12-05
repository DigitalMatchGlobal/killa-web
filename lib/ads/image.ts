import "server-only";

import sharp from "sharp";

import {
  AD_GIF_MAX_BYTES,
  AD_MAX_SCALE,
  AD_UPLOAD_MAX_BYTES,
  ratioMatches,
  type AdKind,
  type AdSize,
} from "./types";

/**
 * Procesa la imagen de un banner al subirla (regla de la casa: nunca se guarda
 * el original). NO usa `optimizeFeaturedImage`: esa convierte todo a JPEG y
 * mataría la animación de un GIF (spec §6).
 *
 * - Estático (JPEG/PNG/WebP): se valida la proporción, se achica a 2× el ancho
 *   del espacio y se guarda en WebP. WebP y no JPEG: los banners son casi
 *   siempre texto y logos, y el JPEG los ensucia alrededor de las letras.
 * - Animado (GIF o WebP animado): se conserva la animación. Se intenta WebP
 *   animado (pesa bastante menos); si no mejora, queda el GIF. Tope 500 KB.
 */

export type ProcessedAdImage = {
  bytes: Uint8Array;
  mime: "image/webp" | "image/gif";
  extension: "webp" | "gif";
  width: number;
  height: number;
  kind: AdKind;
};

export type AdImageResult = { ok: true; image: ProcessedAdImage } | { ok: false; error: string };

const fmtKb = (bytes: number) => `${Math.round(bytes / 1024)} KB`;

function sniff(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | "image/gif" | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if ([0x89, 0x50, 0x4e, 0x47].every((b, i) => bytes[i] === b)) return "image/png";
  const head = String.fromCharCode(...bytes.slice(0, 6));
  if (head === "GIF87a" || head === "GIF89a") return "image/gif";
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP")
    return "image/webp";
  return null;
}

export async function processAdImage(
  input: Uint8Array,
  expected: AdSize,
  label: string,
): Promise<AdImageResult> {
  if (input.byteLength > AD_UPLOAD_MAX_BYTES) {
    return { ok: false, error: `${label}: ${fmtKb(input.byteLength)} (máx. 2 MB).` };
  }
  const mime = sniff(input);
  if (!mime) return { ok: false, error: `${label}: formato no admitido (JPG, PNG, WebP o GIF).` };

  try {
    const meta = await sharp(input, { animated: true }).metadata();
    const pages = meta.pages ?? 1;
    const width = meta.width ?? 0;
    const height = meta.pageHeight ?? meta.height ?? 0;
    if (!width || !height) return { ok: false, error: `${label}: no se pudo leer la imagen.` };

    const actual = { width, height };
    if (!ratioMatches(actual, expected)) {
      return {
        ok: false,
        error: `${label}: ${width}×${height}, proporción incorrecta (se espera ${expected.width}×${expected.height}).`,
      };
    }
    if (width < expected.width * 0.95) {
      return {
        ok: false,
        error: `${label}: ${width}×${height}, resolución insuficiente (mín. ${expected.width}×${expected.height}).`,
      };
    }

    const targetWidth = Math.min(width, expected.width * AD_MAX_SCALE);
    const animated = pages > 1;

    if (!animated) {
      const out = await sharp(input)
        .resize({ width: targetWidth, withoutEnlargement: true })
        .webp({ quality: 86, effort: 5 })
        .toBuffer({ resolveWithObject: true });
      return {
        ok: true,
        image: {
          bytes: new Uint8Array(out.data),
          mime: "image/webp",
          extension: "webp",
          width: out.info.width,
          height: out.info.height,
          kind: "static",
        },
      };
    }

    const webp = await sharp(input, { animated: true })
      .resize({ width: targetWidth, withoutEnlargement: true })
      .webp({ quality: 80, effort: 4 })
      .toBuffer({ resolveWithObject: true });

    const useWebp = mime !== "image/gif" || webp.data.byteLength < input.byteLength;
    const bytes = useWebp ? new Uint8Array(webp.data) : input;
    if (bytes.byteLength > AD_GIF_MAX_BYTES) {
      return {
        ok: false,
        error: `${label}: animación de ${fmtKb(bytes.byteLength)} (máx. 500 KB).`,
      };
    }
    const outHeight = useWebp ? (webp.info.pageHeight ?? Math.round((height * targetWidth) / width)) : height;
    return {
      ok: true,
      image: {
        bytes,
        mime: useWebp ? "image/webp" : "image/gif",
        extension: useWebp ? "webp" : "gif",
        width: useWebp ? webp.info.width : width,
        height: outHeight,
        kind: "gif",
      },
    };
  } catch {
    return { ok: false, error: `${label}: error al procesar la imagen.` };
  }
}
