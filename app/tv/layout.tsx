import type { Metadata } from "next";

/**
 * Sólo metadatos: todas las páginas de Killa TV llevan "· Killa TV" al final
 * del título (las del sitio institucional siguen con "· Killa").
 */
export const metadata: Metadata = {
  // `absolute`: el título por defecto no hereda el "· Killa" del sitio institucional.
  title: { absolute: "Killa TV – El Canal Oficial del Valle Calchaquí", template: "%s · Killa TV" },
};

export default function TvLayout({ children }: { children: React.ReactNode }) {
  return children;
}
