import { afterEach, describe, expect, it, vi } from "vitest";

import { gaId, isUntrackedPath, isWhatsappContact, shareUrl } from "@/lib/analytics";
import type { Article } from "@/lib/editorial/types";
import { categoryDescription } from "@/lib/seo/sections";
import { breadcrumbs, newsArticle, serializeJsonLd } from "@/lib/seo/structured-data";

afterEach(() => vi.unstubAllEnvs());

describe("Google Analytics", () => {
  it("está apagado sin código y con un código mal formado", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "");
    expect(gaId()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "UA-1234-1");
    expect(gaId()).toBeNull();
  });
  it("se enciende con un código G- válido", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", " G-ABC123XYZ ");
    expect(gaId()).toBe("G-ABC123XYZ");
  });
  it("no mide el panel", () => {
    expect(isUntrackedPath("/tv/panel")).toBe(true);
    expect(isUntrackedPath("/tv/panel/comercial")).toBe(true);
    expect(isUntrackedPath("/tv/panelista")).toBe(false);
    expect(isUntrackedPath("/tv/noticias/algo")).toBe(false);
  });
  it("distingue contactar por WhatsApp de compartir una nota", () => {
    expect(isWhatsappContact("https://wa.me/5493868454000?text=Hola")).toBe(true);
    expect(isWhatsappContact("https://api.whatsapp.com/send?phone=5493868454000")).toBe(true);
    expect(isWhatsappContact("https://wa.me/?text=https%3A%2F%2Fkilla.com.ar")).toBe(false);
    expect(isWhatsappContact("https://instagram.com/killa")).toBe(false);
  });
  it("marca el origen en los enlaces de compartir", () => {
    const url = new URL(shareUrl("https://killa.com.ar/tv/noticias/una-nota", "whatsapp"));
    expect(url.pathname).toBe("/tv/noticias/una-nota");
    expect(url.searchParams.get("utm_source")).toBe("whatsapp");
    expect(url.searchParams.get("utm_medium")).toBe("social");
  });
});

const article: Article = {
  id: "1",
  title: "Cafayate: noche de vinos </script><script>alert(1)</script>",
  slug: "cafayate-noche-de-vinos",
  excerpt: "Una noche de arte y vinos.",
  body: "Texto",
  category: { name: "Cultura", slug: "cultura" },
  subsection: null,
  featuredImageUrl: "https://x.supabase.co/storage/v1/object/public/killa-news/a.jpg",
  imageAlt: "Foto",
  status: "published",
  priority: 3,
  isFeatured: false,
  byline: null,
  publishedAt: "2026-12-01T12:00:00Z",
  createdAt: "2026-11-30T12:00:00Z",
  updatedAt: "2026-12-02T12:00:00Z",
};

describe("datos estructurados", () => {
  it("arma la NewsArticle con fechas, imagen y el medio como editor", () => {
    const ld = newsArticle(article, null);
    expect(ld["@type"]).toBe("NewsArticle");
    expect(ld.datePublished).toBe("2026-12-01T12:00:00Z");
    expect(ld.dateModified).toBe("2026-12-02T12:00:00Z");
    expect(ld.image).toEqual([article.featuredImageUrl]);
    expect((ld.author as { name: string }[])[0].name).toBe("Killa TV");
  });
  it("una firma con nombre es una persona; la redacción, una organización", () => {
    expect((newsArticle(article, "María Pérez").author as { "@type": string }[])[0]["@type"]).toBe("Person");
    expect((newsArticle(article, "Redacción Killa TV").author as { "@type": string }[])[0]["@type"]).toBe("Organization");
  });
  it("recorta titulares de más de 110 caracteres", () => {
    const long = newsArticle({ ...article, title: "a ".repeat(80) }, null).headline as string;
    expect(long.length).toBeLessThanOrEqual(110);
  });
  it("no deja cerrar la etiqueta script desde un título", () => {
    const out = serializeJsonLd(newsArticle(article, null));
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out).headline).toContain("</script>");
  });
  it("numera las migas de pan desde 1 con URLs absolutas", () => {
    const ld = breadcrumbs([{ name: "Killa TV", path: "/tv" }, { name: "Cultura", path: "/tv/categoria/cultura" }]);
    const items = ld.itemListElement as { position: number; item: string }[];
    expect(items.map((i) => i.position)).toEqual([1, 2]);
    expect(items[1].item).toMatch(/^https?:\/\/.+\/tv\/categoria\/cultura$/);
  });
  it("cada sección tiene su descripción y hay una genérica de respaldo", () => {
    expect(categoryDescription("deportes", "Deportes")).toMatch(/fútbol/);
    expect(categoryDescription("nueva", "Nueva")).toMatch(/Nueva/);
  });
});
