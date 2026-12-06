import { clsx } from "clsx";

import type { AdSlotId } from "@/lib/ads/types";

/**
 * Esquema de la página con el espacio resaltado, para que quien carga un aviso
 * vea DÓNDE va a salir sin tener que imaginarlo. Portada para A–D, nota para E y F.
 */
export function SlotDiagram({ slot, className }: { slot: AdSlotId; className?: string }) {
  const on = "fill-sand";
  const off = "fill-line";
  const text = "fill-fg-faint/40";

  if (slot === "F") {
    return (
      <svg viewBox="0 0 120 90" className={clsx("w-full", className)} aria-hidden>
        <rect x="0" y="0" width="120" height="90" rx="6" className="fill-midnight" />
        <rect x="8" y="6" width="104" height="5" rx="1.5" className={off} />
        <rect x="8" y="16" width="70" height="7" rx="1.5" className={text} />
        {[28, 33, 38].map((y) => (
          <rect key={y} x="8" y={y} width="66" height="2.5" rx="1" className={text} />
        ))}
        <rect x="27" y="44" width="28" height="23" rx="2" className={on} />
        {[72, 77, 82].map((y) => (
          <rect key={y} x="8" y={y} width="66" height="2.5" rx="1" className={text} />
        ))}
        <rect x="86" y="27" width="26" height="6" rx="1.5" className={off} />
      </svg>
    );
  }

  if (slot === "E") {
    return (
      <svg viewBox="0 0 120 90" className={clsx("w-full", className)} aria-hidden>
        <rect x="0" y="0" width="120" height="90" rx="6" className="fill-midnight" />
        <rect x="8" y="6" width="104" height="5" rx="1.5" className={off} />
        <rect x="8" y="16" width="70" height="7" rx="1.5" className={text} />
        <rect x="8" y="27" width="70" height="20" rx="2" className={off} />
        {[52, 57, 62, 67, 72, 77].map((y) => (
          <rect key={y} x="8" y={y} width="66" height="2.5" rx="1" className={text} />
        ))}
        <rect x="86" y="27" width="26" height="6" rx="1.5" className={off} />
        <rect x="86" y="37" width="26" height="46" rx="2" className={on} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 90" className={clsx("w-full", className)} aria-hidden>
      <rect x="0" y="0" width="120" height="90" rx="6" className="fill-midnight" />
      <rect x="8" y="5" width="104" height="4" rx="1.5" className={off} />
      <rect x="14" y="12" width="92" height="7" rx="1.5" className={slot === "A" ? on : off} />
      <rect x="8" y="23" width="70" height="30" rx="2" className={off} />
      <rect x="82" y="23" width="30" height="5" rx="1.5" className={off} />
      <rect x="82" y="30" width="30" height="7" rx="1.5" className={off} />
      <rect x="82" y="40" width="30" height="13" rx="2" className={slot === "B" ? on : off} />
      <rect x="14" y="57" width="92" height="7" rx="1.5" className={slot === "C" ? on : off} />
      <rect x="8" y="68" width="32" height="18" rx="2" className={off} />
      <rect x="44" y="68" width="32" height="18" rx="2" className={slot === "D" ? on : off} />
      <rect x="80" y="68" width="32" height="18" rx="2" className={off} />
    </svg>
  );
}
