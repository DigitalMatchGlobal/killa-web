"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";
import { clsx } from "clsx";

import { GLOSSARY, type GlossaryTerm } from "@/lib/ads/glossary";

/**
 * Tooltip de ayuda (ⓘ). No invasivo: un ícono tenue que al pasar el mouse,
 * enfocar con teclado o tocar en el celular muestra la definición del glosario.
 *
 * - Mouse: aparece al pasar y se va al salir.
 * - Teclado: Tab lo enfoca y lo abre; Escape lo cierra.
 * - Touch: un toque abre; otro toque, tocar afuera o hacer scroll cierra.
 * - Se dibuja en un portal con posición fija: las tarjetas con
 *   `overflow: hidden` no lo cortan, y se corre para no salirse de la pantalla.
 * - No se imprime (`no-print`).
 */
const WIDTH = 256;
const MARGIN = 12;

export function InfoTip({ term, className }: { term: GlossaryTerm; className?: string }) {
  const entry = GLOSSARY[term];
  const id = useId();
  const [pos, setPos] = useState<{ top: number; left: number; above: boolean } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const hoverCapable = useRef(false);

  useEffect(() => {
    hoverCapable.current = window.matchMedia("(hover: hover)").matches;
  }, []);

  const show = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const center = r.left + r.width / 2;
    const left = Math.min(Math.max(center - WIDTH / 2, MARGIN), window.innerWidth - WIDTH - MARGIN);
    // Si no entra abajo (~140 px), va arriba.
    const above = r.bottom + 150 > window.innerHeight && r.top > 160;
    setPos({ top: above ? r.top - 8 : r.bottom + 8, left, above });
  }, []);
  const hide = useCallback(() => setPos(null), []);

  useEffect(() => {
    if (!pos) return;
    const onDown = (e: PointerEvent) => {
      if (!btnRef.current?.contains(e.target as Node)) hide();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && hide();
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", hide, { passive: true, capture: true });
    window.addEventListener("resize", hide);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", hide, { capture: true });
      window.removeEventListener("resize", hide);
    };
  }, [pos, hide]);

  return (
    <span className={clsx("no-print inline-flex align-middle", className)}>
      <button
        ref={btnRef}
        type="button"
        aria-label={`Qué es: ${entry.label}`}
        aria-describedby={pos ? id : undefined}
        aria-expanded={Boolean(pos)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (pos) hide();
          else show();
        }}
        onMouseEnter={() => hoverCapable.current && show()}
        onMouseLeave={() => hoverCapable.current && hide()}
        onFocus={show}
        onBlur={hide}
        className="grid size-5 place-items-center rounded-full text-fg-faint transition-colors hover:text-fg focus-visible:text-fg"
      >
        <Info size={13} aria-hidden />
      </button>
      {pos
        ? createPortal(
            <span
              role="tooltip"
              id={id}
              className="pointer-events-none fixed z-[100] rounded-xl border border-line-strong bg-midnight p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-fg-muted shadow-2xl backdrop-blur"
              style={{ top: pos.top, left: pos.left, width: WIDTH, transform: pos.above ? "translateY(-100%)" : undefined }}
            >
              <span className="mb-1 block font-display text-[0.8rem] font-semibold text-fg">{entry.label}</span>
              {entry.text}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
