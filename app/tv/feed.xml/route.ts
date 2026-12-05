import { getRecentArticles } from "@/lib/editorial/queries";
import { bylineLabel } from "@/lib/editorial/types";
import { publicSiteUrl } from "@/lib/public-url";

/**
 * Feed RSS 2.0 con las últimas 30 notas. Lo leen agregadores de noticias,
 * lectores de RSS y algunos asistentes de IA. Se regenera cada 10 minutos.
 */
export const revalidate = 600;

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export async function GET() {
  const origin = publicSiteUrl();
  const articles = await getRecentArticles(30);
  const lastBuild = articles[0]?.publishedAt ?? new Date().toISOString();

  const items = articles
    .map((a) => {
      const url = `${origin}/tv/noticias/${a.slug}`;
      const byline = bylineLabel(a.byline);
      return [
        "    <item>",
        `      <title>${esc(a.title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="true">${url}</guid>`,
        a.publishedAt ? `      <pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>` : null,
        `      <category>${esc(a.category.name)}</category>`,
        byline ? `      <dc:creator>${esc(byline)}</dc:creator>` : null,
        a.excerpt ? `      <description>${esc(a.excerpt)}</description>` : null,
        a.featuredImageUrl ? `      <media:content url="${esc(a.featuredImageUrl)}" medium="image" />` : null,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Killa TV — El Canal Oficial del Valle Calchaquí</title>
    <link>${origin}/tv</link>
    <atom:link href="${origin}/tv/feed.xml" rel="self" type="application/rss+xml" />
    <description>Noticias de Cafayate, Cachi, San Carlos, Santa María y todo el Valle Calchaquí.</description>
    <language>es-AR</language>
    <lastBuildDate>${new Date(lastBuild).toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
