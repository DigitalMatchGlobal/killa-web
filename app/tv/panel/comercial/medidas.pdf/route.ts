import { getCurrentProfile } from "@/lib/editorial/auth";
import { buildSpecsPdf } from "@/lib/ads/specs-pdf";

/**
 * Descarga de la hoja de medidas en PDF (para mandarle al diseñador, también
 * por WhatsApp). Sólo para staff del panel: el link no es público, se comparte
 * el archivo.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return new Response("No autorizado", { status: 401 });

  const pdf = await buildSpecsPdf();
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="killa-tv-ficha-tecnica-avisos.pdf"',
      "Cache-Control": "private, no-store",
    },
  });
}
