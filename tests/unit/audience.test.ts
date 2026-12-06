import { describe, expect, it } from "vitest";

import { demoAudience } from "@/lib/audience/demo";
import { channelOf, parseAudiencePeriod } from "@/lib/audience/types";

describe("canales de llegada", () => {
  it("agrupa las fuentes de GA en los canales de la redacción", () => {
    expect(channelOf("l.facebook.com", "referral")).toBe("facebook");
    expect(channelOf("m.facebook.com", "referral")).toBe("facebook");
    expect(channelOf("l.instagram.com", "referral")).toBe("instagram");
    expect(channelOf("l.wl.co", "referral")).toBe("whatsapp");
    expect(channelOf("whatsapp", "social")).toBe("whatsapp");
    expect(channelOf("google", "organic")).toBe("google");
    expect(channelOf("(direct)", "(none)")).toBe("directo");
    expect(channelOf("bing", "organic")).toBe("otros");
  });
});

describe("período", () => {
  it("acepta 7, 28 y 90 días; cualquier otra cosa es 28", () => {
    expect(parseAudiencePeriod("7")).toBe(7);
    expect(parseAudiencePeriod("90")).toBe(90);
    expect(parseAudiencePeriod("30")).toBe(28);
    expect(parseAudiencePeriod(undefined)).toBe(28);
  });
});

describe("datos de ejemplo", () => {
  it("tienen un día por cada día del período y se marcan como demo", () => {
    const r = demoAudience(28, []);
    expect(r.source).toBe("demo");
    expect(r.daily).toHaveLength(28);
    expect(r.articles.length).toBeGreaterThan(0);
  });
});
