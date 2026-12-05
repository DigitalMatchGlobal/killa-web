"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { eventFromElement, gaConfig, isUntrackedPath } from "@/lib/analytics";

/**
 * Carga GA4 y escucha los clics que importan (avisos, compartir, WhatsApp).
 *
 * Las páginas vistas las cuenta GA solo, incluidas las navegaciones sin recarga
 * (es la "medición mejorada" que GA4 trae encendida por defecto).
 *
 * El panel no se mide: si la sesión ARRANCA en `/tv/panel`, GA no se carga en
 * toda la sesión (aunque el editor después abra una nota para revisarla). Y el
 * link "Administración" del pie recarga la página, así una sesión pública nunca
 * entra al panel con GA cargado.
 */
export function GoogleAnalytics({ id }: { id: string }) {
  const pathname = usePathname();
  const [startedInPanel] = useState(() => isUntrackedPath(pathname));

  useEffect(() => {
    if (startedInPanel) return;
    function onClick(e: MouseEvent) {
      if (!(e.target instanceof Element)) return;
      const event = eventFromElement(e.target, window.location.pathname);
      const gtag = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
      if (event && typeof gtag === "function") {
        // `transport_type: beacon` para que el evento salga aunque el clic
        // cambie de página (los avisos y WhatsApp abren otra ventana o redirigen).
        gtag("event", event.name, { ...event.params, transport_type: "beacon" });
      }
    }
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [startedInPanel]);

  if (startedInPanel) return null;

  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(id)},${JSON.stringify(gaConfig)});`}
      </Script>
    </>
  );
}
