/**
 * Google Analytics 4. Está APAGADO hasta que exista `NEXT_PUBLIC_GA_ID`
 * (el código "G-…" de la propiedad de Killa) en las variables de Vercel.
 * Como es `NEXT_PUBLIC_`, se fija al compilar: después de cargarla hay que
 * redesplegar.
 *
 * Lo que NO se mide: el panel (`/tv/panel`), para que las visitas del equipo
 * editando no inflen los números. Tampoco se usan las señales de Google para
 * publicidad (ver `gaConfig`): lo que dice el aviso del pie tiene que ser cierto.
 */

const ID_PATTERN = /^G-[A-Z0-9]{4,16}$/;

export function gaId(): string | null {
  const id = process.env.NEXT_PUBLIC_GA_ID?.trim();
  return id && ID_PATTERN.test(id) ? id : null;
}

export const gaConfig = {
  allow_google_signals: false,
  allow_ad_personalization_signals: false,
} as const;

/** Rutas que no se miden. */
export function isUntrackedPath(pathname: string): boolean {
  return pathname === "/tv/panel" || pathname.startsWith("/tv/panel/");
}

/**
 * Eventos propios. Los nombres siguen la convención de GA4 (minúsculas y
 * guiones bajos) y `share` es uno de los eventos recomendados por Google.
 */
export type GaEvent =
  | { name: "ad_click"; params: { slot: string; advertiser: string } }
  | { name: "share"; params: { method: string; content_type: "article"; item_id: string } }
  | { name: "whatsapp_click"; params: { location: string } };

/**
 * Traduce un clic a un evento, a partir del elemento clickeado. Se usa con un
 * único listener en el documento, así cada link no necesita su propio código:
 *
 * - `data-ga-event="ad_click"` + `data-ga-slot` + `data-ga-advertiser` (avisos)
 * - `data-ga-event="share"` + `data-ga-method` + `data-ga-item` (compartir nota)
 * - cualquier link a `wa.me/<número>` → contacto por WhatsApp. Los links de
 *   compartir (`wa.me/?text=`) no tienen número y quedan afuera.
 */
export function eventFromElement(el: Element, pathname: string): GaEvent | null {
  const tagged = el.closest<HTMLElement>("[data-ga-event]");
  if (tagged) {
    const d = tagged.dataset;
    if (d.gaEvent === "ad_click" && d.gaSlot && d.gaAdvertiser) {
      return { name: "ad_click", params: { slot: d.gaSlot, advertiser: d.gaAdvertiser } };
    }
    if (d.gaEvent === "share" && d.gaMethod && d.gaItem) {
      return { name: "share", params: { method: d.gaMethod, content_type: "article", item_id: d.gaItem } };
    }
  }
  const link = el.closest<HTMLAnchorElement>("a[href]");
  if (link && isWhatsappContact(link.getAttribute("href") ?? "")) {
    return { name: "whatsapp_click", params: { location: pathname } };
  }
  return null;
}

export function isWhatsappContact(href: string): boolean {
  return /^https?:\/\/wa\.me\/\d{8,}/i.test(href) || /^https?:\/\/api\.whatsapp\.com\/send\/?\?phone=\d{8,}/i.test(href);
}
