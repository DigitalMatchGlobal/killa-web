/**
 * Audiencia del sitio (Google Analytics 4), tal como la muestra el panel.
 * Sirve en servidor y en cliente: sólo tipos y constantes.
 */

export const AUDIENCE_PERIODS = [7, 28, 90] as const;
export type AudiencePeriod = (typeof AUDIENCE_PERIODS)[number];

export function parseAudiencePeriod(value: string | undefined): AudiencePeriod {
  const n = Number(value);
  return (AUDIENCE_PERIODS as readonly number[]).includes(n) ? (n as AudiencePeriod) : 28;
}

export type AudienceTotals = {
  /** Personas distintas que entraron (usuarios activos de GA). */
  users: number;
  newUsers: number;
  sessions: number;
  /** Páginas vistas. */
  views: number;
  /** Segundos de lectura promedio por persona (tiempo con la pestaña al frente). */
  secondsPerUser: number;
};

export type ChannelKey = "whatsapp" | "facebook" | "google" | "instagram" | "directo" | "otros";

export const CHANNEL_LABEL: Record<ChannelKey, string> = {
  whatsapp: "WhatsApp",
  facebook: "Facebook",
  google: "Google",
  instagram: "Instagram",
  directo: "Directo",
  otros: "Otros sitios",
};

export type AudienceReport = {
  /** `ga`: datos reales. `demo`: inventados para mostrar la pantalla (sólo en local). */
  source: "ga" | "demo";
  days: AudiencePeriod;
  totals: AudienceTotals;
  previous: AudienceTotals | null;
  /** Hasta ayer: el día en curso todavía no está completo en GA. */
  daily: { day: string; users: number; views: number }[];
  articles: { path: string; title: string; views: number; users: number }[];
  channels: { key: ChannelKey; sessions: number }[];
  cities: { city: string; users: number }[];
  devices: { mobile: number; desktop: number };
  /** Personas en el sitio en los últimos 30 minutos (null si no se pudo consultar). */
  realtime: number | null;
  generatedAt: string;
};

/**
 * De dónde vino la visita, en el idioma de la redacción. GA4 da fuente y medio
 * ("l.facebook.com / referral"); acá se agrupa en los canales que importan.
 */
export function channelOf(source: string, medium: string): ChannelKey {
  const s = source.toLowerCase();
  const m = medium.toLowerCase();
  if (s.includes("whatsapp") || s === "wa.me" || s === "l.wl.co" || s.includes("com.whatsapp")) return "whatsapp";
  if (s.includes("instagram")) return "instagram";
  if (s.includes("facebook") || s === "fb" || s === "m.facebook.com" || s === "l.facebook.com" || s === "lm.facebook.com") return "facebook";
  if (s.includes("google") && (m === "organic" || m === "referral" || m === "(none)")) return "google";
  if (s === "(direct)" || (m === "(none)" && s === "(not set)")) return "directo";
  return "otros";
}
