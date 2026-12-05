import type { MetadataRoute } from "next";

import { publicSiteUrl } from "@/lib/public-url";

/**
 * Rastreadores de asistentes de IA (GEO). Hoy ya estaban permitidos de hecho,
 * porque la regla general es "todo permitido"; nombrarlos lo deja explícito.
 *
 * Decisión de Nico: si prefiere que las IA NO lean el sitio, se carga
 * `BLOCK_AI_CRAWLERS=1` en Vercel y se redespliega. Ojo: bloquearlos también
 * saca a Killa TV de las respuestas de ChatGPT, Gemini o Perplexity.
 */
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
];

const PRIVATE = ["/tv/panel", "/tv/panel/", "/tv/r/"];

export default function robots(): MetadataRoute.Robots {
  const origin = publicSiteUrl();
  const blockAi = process.env.BLOCK_AI_CRAWLERS === "1";

  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      // Cada bot sigue sólo el grupo más específico que lo nombra, así que acá
      // se repiten las rutas privadas.
      blockAi ? { userAgent: AI_CRAWLERS, disallow: "/" } : { userAgent: AI_CRAWLERS, allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
