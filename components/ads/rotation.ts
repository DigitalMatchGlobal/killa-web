import { useEffect, useMemo, useState } from "react";

import type { AdBanner } from "@/lib/ads/types";

/**
 * Lo que comparten todos los espacios que rotan (AdSlot y la nota patrocinada):
 * qué avisos están vigentes AHORA y cuál toca mostrar.
 *
 * La vigencia se decide en el navegador porque la página puede estar en caché:
 * el servidor manda también los programados para que empiecen solos a su hora.
 */

export const ROTATE_MS = 10_000;

export function isLive(b: Pick<AdBanner, "startsAt" | "endsAt">, now: number) {
  return Date.parse(b.startsAt) <= now && now < Date.parse(b.endsAt);
}

/**
 * Los vigentes. Antes de hidratar (`now` nulo) devuelve la lista tal cual, para
 * que el HTML del servidor y el primer render del cliente coincidan.
 */
export function useLiveBanners(banners: AdBanner[]): AdBanner[] {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setNow(Date.now()));
    return () => cancelAnimationFrame(frame);
  }, []);
  return useMemo(() => (now === null ? banners : banners.filter((b) => isLive(b, now))), [banners, now]);
}

/**
 * Índice del aviso activo: uno al azar por carga de página (parejo entre los
 * vigentes) y después rota cada 10 s, salvo pausa, pestaña oculta o
 * "reducir movimiento".
 */
export function useRotation(count: number, paused: boolean): number {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (count < 2) return;
    const frame = requestAnimationFrame(() => setIndex(Math.floor(Math.random() * count)));
    return () => cancelAnimationFrame(frame);
  }, [count]);

  useEffect(() => {
    if (count < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setIndex((i) => (i + 1) % count);
    }, ROTATE_MS);
    return () => window.clearInterval(id);
  }, [count, paused]);

  return count > 0 ? index % count : 0;
}
