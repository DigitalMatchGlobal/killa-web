import { describe, expect, it } from "vitest";

import { decideUtm, slugify, withUtm } from "@/lib/ads/utm";

const base = { advertiser: "Fundación Evolución Antoniana", slot: "F" as const, startsAt: "2026-12-06T03:00:00Z" };

describe("UTM automáticas", () => {
  it("agrega las cuatro etiquetas a una web propia", () => {
    const u = new URL(withUtm("https://www.evolucionantoniana.com/colaborar", base));
    expect(Object.fromEntries(u.searchParams)).toEqual({
      utm_source: "killatv",
      utm_medium: "display",
      utm_campaign: "fundacion-evolucion-antoniana-2026-12",
      utm_content: "dentro-de-la-nota",
    });
  });

  it("conserva los parámetros que ya tenía", () => {
    const u = new URL(withUtm("https://tienda.com/p?id=7#top", { ...base, slot: "A" }));
    expect(u.searchParams.get("id")).toBe("7");
    expect(u.hash).toBe("#top");
    expect(u.searchParams.get("utm_content")).toBe("cabecera");
  });

  it("respeta las UTM cargadas a mano", () => {
    const url = "https://www.evolucionantoniana.com/colaborar?utm_source=killatv&utm_campaign=x";
    expect(decideUtm(url, base)).toEqual({ kind: "kept", url });
  });

  it("no toca redes ni WhatsApp", () => {
    for (const url of ["https://www.instagram.com/evolucionantoniana/", "https://wa.me/5493875000000?text=hola", "https://m.facebook.com/x"]) {
      expect(decideUtm(url, base).kind).toBe("skipped");
      expect(withUtm(url, base)).toBe(new URL(url).toString());
    }
  });

  it("el mes sale en hora de Salta", () => {
    // 1 de enero 01:00 UTC = 31 de diciembre en Salta
    expect(new URL(withUtm("https://a.com", { ...base, startsAt: "2027-01-01T01:00:00Z" })).searchParams.get("utm_campaign")).toMatch(/-2026-12$/);
  });

  it("slugify", () => {
    expect(slugify("  Ferretería Los Cardones!! ")).toBe("ferreteria-los-cardones");
  });
});
