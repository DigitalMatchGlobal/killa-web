import { AD_SLOT_SPECS, type AdSlotId } from "./types";

/**
 * Etiquetas UTM que Killa TV le agrega al destino de cada aviso en el momento
 * del clic (`/tv/r/<id>`). Sirven al ANUNCIANTE: si su web tiene Google
 * Analytics, ve las visitas que le mandó Killa TV (fuente `killatv`, medio
 * `display`). Los clics del panel se cuentan igual, con o sin UTM.
 *
 * - Se carga la URL limpia; las UTM no se guardan en la base.
 * - Si la URL ya trae alguna `utm_…`, se respeta tal cual.
 * - Redes y mensajería no las leen: ahí no se agregan.
 */

export const UTM_SOURCE = "killatv";
export const UTM_MEDIUM = "display";

/** Dominios que no muestran UTM al dueño de la cuenta (o se rompen con parámetros de más). */
const NO_UTM_HOSTS = [
  "instagram.com",
  "facebook.com",
  "fb.com",
  "fb.me",
  "m.me",
  "wa.me",
  "whatsapp.com",
  "tiktok.com",
  "x.com",
  "twitter.com",
  "youtube.com",
  "youtu.be",
  "linkedin.com",
  "t.me",
];

export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

const monthFmt = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: "America/Argentina/Salta" });

export type UtmInput = { advertiser: string; slot: AdSlotId; startsAt: string | Date };

export type UtmDecision =
  | { kind: "added"; url: string }
  | { kind: "kept"; url: string } // ya traía UTM propias
  | { kind: "skipped"; url: string } // red social o mensajería
  | { kind: "invalid"; url: string };

export function utmFor({ advertiser, slot, startsAt }: UtmInput) {
  const month = monthFmt.format(typeof startsAt === "string" ? new Date(startsAt) : startsAt); // 2026-12
  return {
    utm_source: UTM_SOURCE,
    utm_medium: UTM_MEDIUM,
    utm_campaign: [slugify(advertiser) || "campana", month].join("-"),
    utm_content: slugify(AD_SLOT_SPECS[slot].name),
  };
}

export function decideUtm(destination: string, input: UtmInput): UtmDecision {
  let url: URL;
  try {
    url = new URL(destination.trim());
  } catch {
    return { kind: "invalid", url: destination };
  }
  if (!/^https?:$/.test(url.protocol)) return { kind: "invalid", url: destination };

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (NO_UTM_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return { kind: "skipped", url: url.toString() };
  if ([...url.searchParams.keys()].some((k) => k.toLowerCase().startsWith("utm_"))) return { kind: "kept", url: url.toString() };

  for (const [k, v] of Object.entries(utmFor(input))) url.searchParams.set(k, v);
  return { kind: "added", url: url.toString() };
}

/** El destino tal como sale del clic. */
export function withUtm(destination: string, input: UtmInput) {
  const d = decideUtm(destination, input);
  return d.kind === "invalid" ? destination : d.url;
}
