/**
 * Filtro de clics que NO cuentan (spec §7). Función pura para poder testearla.
 */

const BOT_PATTERN =
  /bot|crawl|spider|slurp|facebookexternalhit|facebot|whatsapp|telegram|discord|preview|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|axios|node-fetch|go-http-client|httpclient|scrapy|semrush|ahrefs|bingpreview|gptbot|claudebot|perplexity|bytespider/i;

type HeaderLike = { get(name: string): string | null };

export function isBotUserAgent(userAgent: string | null): boolean {
  if (!userAgent || userAgent.trim().length < 10) return true;
  return BOT_PATTERN.test(userAgent);
}

export function isPrefetch(headers: HeaderLike): boolean {
  const purpose = `${headers.get("purpose") ?? ""} ${headers.get("sec-purpose") ?? ""} ${headers.get("x-purpose") ?? ""}`;
  return /prefetch|prerender|preview/i.test(purpose) || headers.get("next-router-prefetch") !== null;
}

export function isCountableClick(method: string, headers: HeaderLike): boolean {
  if (method !== "GET") return false;
  if (isPrefetch(headers)) return false;
  return !isBotUserAgent(headers.get("user-agent"));
}

/** Celular o computadora, a partir del user-agent (tablets cuentan como celular). */
export function deviceFromUserAgent(userAgent: string | null): "mobile" | "desktop" {
  return /Mobi|Android|iPhone|iPad|iPod|Opera Mini|IEMobile/i.test(userAgent ?? "") ? "mobile" : "desktop";
}

export type AdPage = "home" | "article" | "other";

export function normalizePage(value: string | null): AdPage {
  return value === "home" || value === "article" ? value : "other";
}
