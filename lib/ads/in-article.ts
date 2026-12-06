/**
 * Espacio F «Dentro de la nota»: en qué lugar del cuerpo va.
 *
 * Menos denso que un diario nacional a propósito: el tiempo de lectura es parte
 * de lo que se le vende al anunciante, y un medio chico que corta cada dos
 * párrafos lo pierde.
 *
 * - Después del 3.er párrafo, si quedan al menos 2 más debajo (nota de 5+).
 * - En notas largas (10+ párrafos), otro después del 8.º.
 * - En notas cortas, ninguno.
 */
export function adBreakAfter(paragraphs: number): number[] {
  const breaks: number[] = [];
  if (paragraphs >= 5) breaks.push(3);
  if (paragraphs >= 10) breaks.push(8);
  return breaks;
}

/** Atributo que marca el hueco en el HTML que arma el Markdown. */
export const AD_BREAK_ATTR = "data-ad-break";

type MdNode = { type: string; children?: MdNode[]; data?: Record<string, unknown> };

/**
 * Plugin de remark: inserta un marcador después de los párrafos que indique
 * `adBreakAfter`. Sólo cuenta párrafos del primer nivel (no los de una lista o
 * una cita), así el aviso nunca cae dentro de otro bloque.
 *
 * El marcador sale como `<div data-ad-break="1">`; `MarkdownContent` lo cambia
 * por el aviso. Es un nodo vacío: no lleva texto del editor.
 */
export function remarkAdBreaks() {
  return (tree: MdNode) => {
    const children = tree.children ?? [];
    const total = children.filter((n) => n.type === "paragraph").length;
    const breaks = new Set(adBreakAfter(total));
    if (breaks.size === 0) return;

    const out: MdNode[] = [];
    let seen = 0;
    let index = 0;
    for (const node of children) {
      out.push(node);
      if (node.type !== "paragraph") continue;
      seen += 1;
      if (breaks.has(seen)) {
        index += 1;
        out.push({ type: "adBreak", children: [], data: { hName: "div", hProperties: { dataAdBreak: String(index) } } });
      }
    }
    tree.children = out;
  };
}
