import { AD_SLOT_SPECS } from "./types";
import type { AdvertiserReport, Dashboard } from "./stats";

/**
 * Análisis de una campaña, con DOS audiencias distintas:
 *
 * - `sellerReading`: para Nico, dentro del panel. Semáforo contra el promedio
 *   del sitio y sugerencias de venta ("ofrecele…"). NUNCA va en el PDF.
 * - `clientIdeas`: para el anunciante, en positivo y sin comparar contra nadie.
 *
 * Por qué no se le muestra el semáforo al anunciante: se compara contra el
 * promedio, así que por aritmética ~la mitad de los anunciantes queda siempre
 * "por debajo". Mandarle eso a la mitad de los clientes cada mes no le sirve a
 * nadie; es una herramienta de venta, no un informe.
 *
 * Todo se compara contra el PROPIO sitio, no contra promedios de internet.
 */

export type Light = "green" | "yellow" | "red";
const MIN_VIEWS = 500;

/** Semáforo a partir del CTR contra el promedio del sitio (±15 %). */
export function lightFor(ctr: number, siteCtr: number, views: number): Light | null {
  if (views < MIN_VIEWS || siteCtr <= 0) return null;
  const r = ctr / siteCtr;
  return r >= 1.15 ? "green" : r >= 0.85 ? "yellow" : "red";
}

type Signals = {
  light: Light | null;
  mine: number; // clics cada 1.000 vistas
  site: number;
  trend: number; // variación del CTR, 2.ª mitad vs. 1.ª
  missingMobile: boolean;
  mobileWeak: boolean;
  mobileShare: number;
  bestSlot: { name: string; ratio: number } | null;
  shared: boolean;
  usesSponsored: boolean;
};

function analyze(report: AdvertiserReport, dash: Dashboard): Signals {
  const { totals } = report;
  const days = report.daily.slice(0, -1).filter((d) => d.views > 0);
  let trend = 0;
  if (days.length >= 10) {
    const half = Math.floor(days.length / 2);
    const ctr = (arr: typeof days) => {
      const v = arr.reduce((s, d) => s + d.views, 0);
      return v ? arr.reduce((s, d) => s + d.clicks, 0) / v : 0;
    };
    const a = ctr(days.slice(0, half));
    trend = a > 0 ? ctr(days.slice(half)) / a - 1 : 0;
  }
  const mobile = report.devices.find((d) => d.device === "mobile");
  const desktop = report.devices.find((d) => d.device === "desktop");
  const missingMobile = report.banners.some(({ banner }) => AD_SLOT_SPECS[banner.slot].mobile && !banner.image_path_mobile);
  const mySlots = new Set(report.banners.map((b) => b.banner.slot));
  const best = dash.slots.filter((s) => s.views > MIN_VIEWS).sort((x, y) => y.ctr - x.ctr)[0];
  return {
    light: lightFor(totals.ctr, dash.totals.ctr, totals.views),
    mine: totals.ctr * 1000,
    site: dash.totals.ctr * 1000,
    trend,
    missingMobile,
    mobileWeak: Boolean(!missingMobile && mobile && desktop && desktop.views > 200 && mobile.ctr < desktop.ctr * 0.7),
    mobileShare: totals.views ? (mobile?.views ?? 0) / totals.views : 0,
    bestSlot:
      best && !mySlots.has(best.slot) && best.ctr > totals.ctr * 1.5
        ? { name: best.name, ratio: best.ctr / Math.max(totals.ctr, 1e-6) }
        : null,
    shared: report.share > 0 && report.share < 0.45,
    usesSponsored: mySlots.has("D"),
  };
}

const times = (r: number) => (r >= 2.6 ? `${Math.round(r)} veces más` : r >= 1.8 ? "el doble de" : `${Math.round((r - 1) * 100)} % más`);

// ---------------------------------------------------------------------------
// Para Nico (interno)
// ---------------------------------------------------------------------------

export type SellerReading = {
  light: Light | null;
  headline: string;
  mine: number;
  site: number;
  tips: { kind: "good" | "sell" | "fix"; text: string }[];
};

export function sellerReading(report: AdvertiserReport, dash: Dashboard): SellerReading {
  const s = analyze(report, dash);
  const headline =
    s.light === null
      ? "Pocos datos todavía"
      : s.light === "green"
        ? "Rinde mejor que el promedio del sitio"
        : s.light === "yellow"
          ? "Rinde como el promedio del sitio"
          : "Rinde por debajo del promedio del sitio";

  const tips: SellerReading["tips"] = [];
  if (s.missingMobile) tips.push({ kind: "fix", text: "Pedile la versión mobile: hoy no se ve en celulares." });
  if (s.light === "red") tips.push({ kind: "fix", text: "Proponele una imagen nueva, con menos texto y un botón claro." });
  if (s.trend <= -0.2) tips.push({ kind: "fix", text: `El interés cayó ${Math.round(-s.trend * 100)} % en la segunda mitad: momento de renovar la pieza.` });
  if (s.mobileWeak) tips.push({ kind: "fix", text: "En celular rinde poco: sugerile letra más grande en la pieza mobile." });
  if (s.bestSlot) tips.push({ kind: "sell", text: `Ofrecele «${s.bestSlot.name}»: ahí los avisos reciben ${times(s.bestSlot.ratio)} clics.` });
  if (s.shared) tips.push({ kind: "sell", text: "Comparte el espacio: ofrecele la exclusiva para que aparezca siempre." });
  if (s.light === "green") tips.push({ kind: "sell", text: "Le está yendo bien: buen momento para proponerle renovar por más tiempo." });
  if (s.trend >= 0.2) tips.push({ kind: "good", text: `El interés subió ${Math.round(s.trend * 100)} % en la segunda mitad del período.` });

  return { light: s.light, headline, mine: s.mine, site: s.site, tips: tips.slice(0, 4) };
}

// ---------------------------------------------------------------------------
// Para el anunciante (va en el informe, si Nico lo activa)
// ---------------------------------------------------------------------------

export function clientIdeas(report: AdvertiserReport, dash: Dashboard): string[] {
  const s = analyze(report, dash);
  const ideas: string[] = [];
  // Sólo se afirma lo que dicen los datos del sitio.
  const siteMobile = dash.totals.views ? (dash.devices.find((d) => d.device === "mobile")?.views ?? 0) / dash.totals.views : 0;
  const sponsoredIsBest = [...dash.slots].filter((x) => x.views > MIN_VIEWS).sort((a, b) => b.ctr - a.ctr)[0]?.slot === "D";
  if (s.missingMobile)
    ideas.push(
      siteMobile > 0.5
        ? `Sumar la versión para celular: ${Math.round(siteMobile * 100)} de cada 100 lectores nos leen desde el teléfono.`
        : "Sumar la versión para celular, para llegar también a quienes leen desde el teléfono.",
    );
  if (s.light === "red" || s.trend <= -0.2) ideas.push("Renovar la imagen: una pieza nueva cada mes mantiene la atención de los lectores.");
  if (!s.usesSponsored && sponsoredIsBest) ideas.push("Probar la nota patrocinada: es el formato con más interacción del sitio.");
  if (s.shared) ideas.push("Tener el espacio en exclusiva, para aparecer en todas las visitas.");
  if (ideas.length === 0) ideas.push("Mantener la campaña: el mensaje está funcionando con nuestros lectores.");
  return ideas.slice(0, 3);
}

/** Qué llamar a los clics según a dónde lleva el aviso. */
export function destinationLabel(urls: string[]): string {
  const kinds = new Set(
    urls.map((u) => (/wa\.me|whatsapp/i.test(u) ? "whatsapp" : /instagram\.com/i.test(u) ? "instagram" : /facebook\.com/i.test(u) ? "facebook" : "web")),
  );
  if (kinds.size !== 1) return "Visitas a tus enlaces";
  const k = [...kinds][0];
  return k === "whatsapp" ? "Personas que fueron a tu WhatsApp" : k === "instagram" ? "Visitas a tu Instagram" : k === "facebook" ? "Visitas a tu Facebook" : "Visitas a tu sitio";
}
