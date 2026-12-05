/** Feed RSS de Killa TV: lo enlazan las páginas públicas en su `<head>`. */
export const RSS_PATH = "/tv/feed.xml";

export const rssAlternate = {
  "application/rss+xml": [{ url: RSS_PATH, title: "Killa TV — Últimas noticias" }],
};
