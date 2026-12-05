import { describe, expect, it } from "vitest";

import { isBotUserAgent, isCountableClick } from "@/lib/ads/clicks";
import { AD_SLOT_SPECS, adLifecycle, ratioMatches } from "@/lib/ads/types";

const h = (o: Record<string, string>) => ({ get: (k: string) => o[k.toLowerCase()] ?? null });
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1";

describe("clics de publicidad", () => {
  it("cuenta un navegador real", () => {
    expect(isCountableClick("GET", h({ "user-agent": IPHONE }))).toBe(true);
  });
  it("no cuenta bots, vistas previas ni agentes vacíos", () => {
    for (const ua of ["WhatsApp/2.23.20", "facebookexternalhit/1.1", "Googlebot/2.1", "curl/8.4", ""]) {
      expect(isBotUserAgent(ua)).toBe(true);
    }
  });
  it("no cuenta HEAD ni precargas", () => {
    expect(isCountableClick("HEAD", h({ "user-agent": IPHONE }))).toBe(false);
    expect(isCountableClick("GET", h({ "user-agent": IPHONE, "sec-purpose": "prefetch" }))).toBe(false);
  });
});

describe("medidas y estado de los banners", () => {
  it("acepta el doble de la medida y rechaza otra proporción", () => {
    expect(ratioMatches({ width: 1940, height: 180 }, AD_SLOT_SPECS.A.desktop)).toBe(true);
    expect(ratioMatches({ width: 970, height: 250 }, AD_SLOT_SPECS.A.desktop)).toBe(false);
  });
  it("deriva activo / programado / vencido / pausado", () => {
    const now = Date.parse("2026-12-05T12:00:00Z");
    expect(adLifecycle("active", "2026-12-01T00:00:00Z", "2026-12-10T00:00:00Z", now)).toBe("active");
    expect(adLifecycle("active", "2026-12-06T00:00:00Z", "2026-12-10T00:00:00Z", now)).toBe("scheduled");
    expect(adLifecycle("active", "2026-11-01T00:00:00Z", "2026-12-01T00:00:00Z", now)).toBe("expired");
    expect(adLifecycle("paused", "2026-12-01T00:00:00Z", "2026-12-10T00:00:00Z", now)).toBe("paused");
  });
});

import { deviceFromUserAgent, normalizePage } from "@/lib/ads/clicks";
import { fmtCompact, fmtPct } from "@/lib/ads/format";

describe("métricas", () => {
  it("distingue celular de computadora", () => {
    expect(deviceFromUserAgent(IPHONE)).toBe("mobile");
    expect(deviceFromUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605")).toBe("desktop");
  });
  it("normaliza la página", () => {
    expect(normalizePage("home")).toBe("home");
    expect(normalizePage("cualquiera")).toBe("other");
  });
  it("formatea en castellano", () => {
    expect(fmtCompact(97_477)).toBe("97,5 mil");
    expect(fmtPct(0.0115, 2)).toBe("1,15 %");
  });
});

describe("vigencia en el navegador (nota patrocinada y espacios rotativos)", () => {
  it("muestra sólo las que ya empezaron y todavía no vencieron", async () => {
    const { isLive } = await import("@/components/ads/rotation");
    const now = Date.parse("2026-12-05T12:00:00Z");
    expect(isLive({ startsAt: "2026-12-01T00:00:00Z", endsAt: "2026-12-31T00:00:00Z" }, now)).toBe(true);
    expect(isLive({ startsAt: "2026-12-10T00:00:00Z", endsAt: "2026-12-31T00:00:00Z" }, now)).toBe(false);
    expect(isLive({ startsAt: "2026-11-01T00:00:00Z", endsAt: "2026-12-05T12:00:00Z" }, now)).toBe(false);
  });
});
