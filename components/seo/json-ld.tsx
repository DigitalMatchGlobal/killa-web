import { serializeJsonLd } from "@/lib/seo/structured-data";

/**
 * Datos estructurados en la página. Es un `<script>` nativo y no `next/script`:
 * no es código que se ejecute, es información para buscadores (guía de JSON-LD
 * de Next).
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
