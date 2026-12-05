import { getRecentArticles } from "@/lib/editorial/queries";
import { TV_SECTIONS } from "@/lib/editorial/sections";
import { publicSiteUrl } from "@/lib/public-url";
import { categoryDescription } from "@/lib/seo/sections";
import { site } from "@/lib/site";

/**
 * `/llms.txt` (formato de llmstxt.org): un resumen en texto plano para que los
 * asistentes de IA (ChatGPT, Gemini, Perplexity, Claude) entiendan qué es el
 * sitio y a qué páginas ir. Se regenera cada hora con las últimas notas.
 */
export const revalidate = 3600;

export async function GET() {
  const origin = publicSiteUrl();
  const articles = await getRecentArticles(20);

  const lines = [
    `# ${site.legalName}`,
    "",
    `> Killa es un proveedor de internet del norte argentino (Salta, Jujuy, Tucumán y Catamarca), con más de ${site.yearsInBusiness} años de trayectoria, y edita Killa TV, El Canal Oficial del Valle Calchaquí: noticias de Cafayate, Cachi, San Carlos, Santa María y la región.`,
    "",
    "## Killa TV (noticias)",
    "",
    `- [Portada de Killa TV](${origin}/tv): las noticias destacadas del día.`,
    `- [Todas las noticias](${origin}/tv/ultimas): todas las notas publicadas, de la más nueva a la más vieja.`,
    ...TV_SECTIONS.map((s) => `- [${s.name}](${origin}/tv/categoria/${s.slug}): ${categoryDescription(s.slug, s.name)}`),
    `- [Feed RSS](${origin}/tv/feed.xml): las últimas 30 notas.`,
    `- [Señal en vivo en YouTube](https://www.youtube.com/@killatvok/streams)`,
    "",
    "## Últimas notas",
    "",
    ...articles.map((a) => {
      const date = a.publishedAt ? ` (${a.publishedAt.slice(0, 10)})` : "";
      return `- [${a.title}](${origin}/tv/noticias/${a.slug})${date}${a.excerpt ? `: ${a.excerpt.replace(/\s+/g, " ")}` : ""}`;
    }),
    "",
    "## Killa Internet",
    "",
    `- [Sitio de Killa](${origin}/): planes de internet, cobertura, oficinas y contacto.`,
    `- Contacto: ${site.email} · ${site.phoneDisplay}`,
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
