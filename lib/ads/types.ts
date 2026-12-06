/**
 * Publicidad de Killa TV — tipos y medidas de cada espacio.
 * Spec: `docs/PUBLICIDAD-ANALITICA-SEO.md` §3.
 *
 * `AD_SLOT_SPECS` es la ÚNICA fuente de las medidas: la usan la validación de
 * la subida, la vista previa del panel, la guía para el diseñador y el render
 * público. Si cambia un tamaño, cambia acá y en ningún otro lado.
 */

export const AD_SLOT_IDS = ["A", "B", "C", "D", "E", "F"] as const;
export type AdSlotId = (typeof AD_SLOT_IDS)[number];

export function isAdSlotId(value: unknown): value is AdSlotId {
  return typeof value === "string" && (AD_SLOT_IDS as readonly string[]).includes(value);
}

export type AdSize = { width: number; height: number };

export type AdSlotSpec = {
  id: AdSlotId;
  name: string;
  where: string;
  /** Dónde aparece en celular. */
  mobileWhere: string;
  /** Medida de computadora (obligatoria). */
  desktop: AdSize;
  /** Medida de celular. `null` = el mismo archivo sirve para los dos. */
  mobile: AdSize | null;
  /** Qué pasa en celular si no cargan la versión celular. */
  mobileNote: string;
  isSponsored?: boolean;
};

export const AD_SLOT_SPECS: Record<AdSlotId, AdSlotSpec> = {
  A: {
    id: "A",
    name: "Cabecera",
    where: "Portada · encabezado",
    mobileWhere: "Portada · encabezado",
    desktop: { width: 970, height: 90 },
    mobile: { width: 320, height: 100 },
    mobileNote: "Sin versión mobile no se muestra en mobile.",
  },
  B: {
    id: "B",
    name: "Lateral",
    where: "Portada · columna derecha",
    mobileWhere: "Portada · antes del listado",
    desktop: { width: 300, height: 250 },
    mobile: null,
    mobileNote: "Misma pieza en desktop y mobile.",
  },
  C: {
    id: "C",
    name: "Entre secciones",
    where: "Portada · entre secciones",
    mobileWhere: "Portada · entre las notas",
    desktop: { width: 970, height: 90 },
    mobile: { width: 320, height: 100 },
    mobileNote: "Sin versión mobile no se muestra en mobile.",
  },
  D: {
    id: "D",
    name: "Nota patrocinada",
    where: "Portada · listado de notas",
    mobileWhere: "Portada · listado de notas",
    desktop: { width: 1200, height: 675 },
    mobile: null,
    mobileNote: "Misma pieza en desktop y mobile.",
    isSponsored: true,
  },
  E: {
    id: "E",
    name: "Torre",
    where: "Notas · columna derecha, fija",
    mobileWhere: "Notas · al final del texto",
    desktop: { width: 300, height: 600 },
    mobile: { width: 300, height: 250 },
    mobileNote: "Sin versión mobile no se muestra en mobile.",
  },
  F: {
    id: "F",
    name: "Dentro de la nota",
    where: "Notas · entre los párrafos",
    mobileWhere: "Notas · entre los párrafos",
    desktop: { width: 300, height: 250 },
    mobile: null,
    mobileNote: "Misma pieza en desktop y mobile (la misma medida que el Lateral).",
  },
};

/** Tolerancia de proporción al subir (2 %). */
export const AD_RATIO_TOLERANCE = 0.02;
/** Se guarda como mucho al doble del ancho del espacio (pantallas retina). */
export const AD_MAX_SCALE = 2;
/** Peso máximo del archivo que se sube (antes de optimizar). */
export const AD_UPLOAD_MAX_BYTES = 2 * 1024 * 1024;
/** Peso máximo de un GIF ya optimizado. */
export const AD_GIF_MAX_BYTES = 500 * 1024;

export function ratioMatches(actual: AdSize, expected: AdSize) {
  const a = actual.width / actual.height;
  const e = expected.width / expected.height;
  return Math.abs(a - e) / e <= AD_RATIO_TOLERANCE;
}

export type AdKind = "static" | "gif";
export type AdStatus = "active" | "paused";
export type AdSlotMode = "exclusive" | "shared";

/** Banner tal como lo consume el sitio público. */
export type AdBanner = {
  id: string;
  slot: AdSlotId;
  advertiser: string;
  kind: AdKind;
  src: string;
  width: number;
  height: number;
  srcMobile: string | null;
  mobileWidth: number | null;
  mobileHeight: number | null;
  alt: string;
  /** Ruta de conteo (`/tv/r/<id>`), nunca el destino directo. */
  href: string;
  startsAt: string;
  endsAt: string;
  title: string | null;
  excerpt: string | null;
};

export type AdsBySlot = Record<AdSlotId, AdBanner[]>;

export const emptyAdsBySlot = (): AdsBySlot => ({ A: [], B: [], C: [], D: [], E: [], F: [] });

/** Estado que ve el panel (deriva de status + fechas). */
export type AdLifecycle = "active" | "scheduled" | "expired" | "paused";

export function adLifecycle(status: AdStatus, startsAt: string, endsAt: string, now = Date.now()): AdLifecycle {
  if (status === "paused") return "paused";
  if (now < Date.parse(startsAt)) return "scheduled";
  if (now >= Date.parse(endsAt)) return "expired";
  return "active";
}

export const LIFECYCLE_LABELS: Record<AdLifecycle, string> = {
  active: "Activa",
  scheduled: "Programada",
  expired: "Finalizada",
  paused: "Pausada",
};
