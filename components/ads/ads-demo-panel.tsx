"use client";

import { useEffect, useState } from "react";
import { Megaphone, X } from "lucide-react";

/**
 * Botonera flotante, SOLO en la maqueta (`ADS_DEMO`): permite ver la página
 * sin publicidad (AC-2: un espacio vacío no ocupa lugar) y prender o apagar
 * el contorno de cada espacio, para revisar el diseño en el celular.
 */
export function AdsDemoPanel() {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [outline, setOutline] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-ads-hidden", hidden);
    root.toggleAttribute("data-ads-outline", outline);
  }, [hidden, outline]);

  return (
    <div className="fixed bottom-4 right-4 z-50 font-sans text-sm">
      {open ? (
        <div className="w-64 rounded-2xl border border-line-strong bg-night/95 p-4 shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[0.62rem] uppercase tracking-[0.16em] text-cyan">Maqueta de publicidad</p>
            <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar" className="text-fg-faint hover:text-fg">
              <X size={16} />
            </button>
          </div>
          <label className="mt-3 flex items-center gap-2 text-fg-muted">
            <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
            Ver sin publicidad
          </label>
          <label className="mt-2 flex items-center gap-2 text-fg-muted">
            <input type="checkbox" checked={outline} onChange={(e) => setOutline(e.target.checked)} />
            Marcar los espacios
          </label>
          <p className="mt-3 text-xs leading-relaxed text-fg-faint">
            Banners inventados. «C» rota dos anunciantes cada 10 s (se pausa con el cursor).
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-cyan/40 bg-night/90 px-4 font-semibold text-cyan shadow-xl backdrop-blur"
        >
          <Megaphone size={16} aria-hidden />
          Maqueta
        </button>
      )}
    </div>
  );
}
