import "server-only";

import { unstable_cache } from "next/cache";

import { getRecentArticles } from "@/lib/editorial/queries";

import { demoAudience } from "./demo";
import { fetchGaAudience, gaCredentials } from "./ga";
import type { AudiencePeriod, AudienceReport } from "./types";

export type AudienceResult =
  | { status: "ok"; report: AudienceReport }
  /** Producción sin credenciales: se explica qué falta; nunca datos inventados. */
  | { status: "not-configured" }
  | { status: "error"; message: string };

/**
 * Los datos reales se piden a Google como mucho una vez por hora y por período:
 * GA procesa con demora (los informes del día cierran al otro día) y la API
 * tiene cuota. Todo el staff ve la misma copia.
 */
const cachedGa = unstable_cache(
  async (days: AudiencePeriod) => {
    const credentials = gaCredentials();
    if (!credentials) throw new Error("sin credenciales");
    return fetchGaAudience(credentials, days);
  },
  ["audience-ga-v1"],
  { revalidate: 3600, tags: ["audience"] },
);

/** Datos de ejemplo: sólo fuera de producción, o forzados con `AUDIENCE_DEMO=1` en local. */
function demoAllowed() {
  return process.env.NODE_ENV !== "production" || process.env.AUDIENCE_DEMO === "1";
}

export async function getAudience(days: AudiencePeriod): Promise<AudienceResult> {
  if (gaCredentials()) {
    try {
      return { status: "ok", report: await cachedGa(days) };
    } catch (error) {
      console.error("getAudience", error);
      return { status: "error", message: "Google Analytics no respondió. Se vuelve a intentar en la próxima carga." };
    }
  }
  if (!demoAllowed() || process.env.VERCEL_ENV === "production") return { status: "not-configured" };

  const articles = await getRecentArticles(8);
  return {
    status: "ok",
    report: demoAudience(
      days,
      articles.map((a) => ({ path: `/tv/noticias/${a.slug}`, title: a.title })),
    ),
  };
}
