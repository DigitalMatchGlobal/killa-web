"use client";

/**
 * Cola de vistas del navegador: junta las vistas de la página y las manda en
 * lote a `/tv/m` cada pocos segundos y al salir de la página (`pagehide`).
 * Una vista por banner por carga de página.
 */
type Item = { b: string; p: string };

const seen = new Set<string>();
const queue: Item[] = [];
let timer: number | null = null;
let listening = false;

function flush() {
  if (timer !== null) {
    window.clearTimeout(timer);
    timer = null;
  }
  if (queue.length === 0) return;
  const payload = JSON.stringify({ v: queue.splice(0, 20) });
  const blob = new Blob([payload], { type: "application/json" });
  if (!navigator.sendBeacon?.("/tv/m", blob)) {
    void fetch("/tv/m", { method: "POST", body: payload, keepalive: true, headers: { "Content-Type": "application/json" } });
  }
  if (queue.length > 0) flush();
}

export function recordAdView(bannerId: string, page: string) {
  const key = `${bannerId}|${page}`;
  if (seen.has(key)) return;
  seen.add(key);
  queue.push({ b: bannerId, p: page });
  if (!listening) {
    listening = true;
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
  }
  if (timer === null) timer = window.setTimeout(flush, 4000);
}
