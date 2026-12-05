"use client";

/**
 * Script que fija el tema (claro/oscuro) ANTES del primer pintado, para que no
 * haya un destello del tema equivocado.
 *
 * Tiene que ser un `<script>` inline y síncrono en el `<head>`: `next/script`
 * con `beforeInteractive` lo encola y lo corre recién cuando arranca el código
 * de Next (probado: vuelve el destello).
 *
 * Sólo se escribe en el HTML del servidor. En el navegador devuelve `null`:
 * React 19 avisa en desarrollo ("Encountered a script tag while rendering React
 * component") cuando un componente renderiza un `<script>` en el cliente, porque
 * ahí nunca se ejecutaría. React 19 tolera nodos sobrantes en el `<head>` al
 * hidratar, así que no hay error de hidratación.
 */
export function ThemeScript({ code }: { code: string }) {
  if (typeof window !== "undefined") return null;
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
