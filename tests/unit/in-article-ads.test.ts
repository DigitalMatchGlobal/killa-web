import { describe, expect, it } from "vitest";
import { unified } from "unified";
import remarkParse from "remark-parse";

import { adBreakAfter, remarkAdBreaks } from "@/lib/ads/in-article";

type N = { type: string; children?: N[]; value?: string; data?: { hProperties?: Record<string, string> } };
const text = (n: N): string => n.value ?? (n.children ?? []).map(text).join("");

/** Bloques del primer nivel como texto corto: "p:Tres." o "ad:1". */
function html(md: string) {
  const processor = unified().use(remarkParse).use(remarkAdBreaks);
  const tree = processor.runSync(processor.parse(md)) as N;
  return (tree.children ?? [])
    .map((n) => (n.type === "adBreak" ? `ad:${n.data?.hProperties?.dataAdBreak}` : n.type === "paragraph" ? `p:${text(n)}` : n.type))
    .join("|");
}

const paras = (n: number) => Array.from({ length: n }, (_, i) => `Párrafo ${i + 1}.`).join("\n\n");

describe("espacio F dentro de la nota", () => {
  it("no corta notas cortas y suma un segundo hueco en las largas", () => {
    expect(adBreakAfter(4)).toEqual([]);
    expect(adBreakAfter(5)).toEqual([3]);
    expect(adBreakAfter(9)).toEqual([3]);
    expect(adBreakAfter(10)).toEqual([3, 8]);
  });

  it("pone el hueco después del 3.er párrafo", () => {
    const out = html(paras(6));
    expect(out).toContain("p:Párrafo 3.|ad:1|p:Párrafo 4.");
    expect(out.match(/ad:/g)).toHaveLength(1);
  });

  it("no cuenta párrafos de listas o citas ni mete el hueco adentro", () => {
    const md = "Uno.\n\n> Cita.\n\n- a\n- b\n\nDos.\n\nTres.\n\nCuatro.\n\nCinco.";
    const out = html(md);
    expect(out).toBe("p:Uno.|blockquote|list|p:Dos.|p:Tres.|ad:1|p:Cuatro.|p:Cinco.");
  });

  it("en notas largas son dos huecos", () => {
    const out = html(paras(12));
    expect(out).toContain("p:Párrafo 8.|ad:2|p:Párrafo 9.");
  });
});
