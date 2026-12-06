"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { fmtCompact, fmtNum } from "@/lib/ads/format";

/**
 * Gráficos de la sección Audiencia, en SVG propio como los del panel comercial
 * (mismos tokens `--viz-*`, ya validados en los dos temas).
 *
 * Una sola serie por gráfico: lectores por día. Las páginas vistas tienen otra
 * escala y van en el tooltip, nunca en un segundo eje.
 */

const dayLabel = (iso: string, long = false) =>
  new Intl.DateTimeFormat("es-AR", long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" }).format(
    new Date(`${iso}T12:00:00-03:00`),
  );

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export function ReadersTrend({ data }: { data: { day: string; users: number; views: number }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const padL = 44, padR = 12, height = 230, axis = 24;
  const plotH = height - axis;
  const innerW = Math.max(0, width - padL - padR);
  const n = data.length;
  const x = (i: number) => padL + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const max = niceMax(Math.max(...data.map((d) => d.users), 1));
  const y = (v: number) => 8 + (1 - v / max) * (plotH - 8);

  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.users).toFixed(1)}`).join("");
  const area = `${line}L${x(n - 1)},${plotH}L${x(0)},${plotH}Z`;

  const ticks = useMemo(() => {
    const step = n > 60 ? 15 : n > 20 ? 7 : 1;
    return data.map((d, i) => ({ i, d })).filter(({ i }) => (n - 1 - i) % step === 0);
  }, [data, n]);

  const peak = data.reduce((best, d, i) => (d.users > data[best].users ? i : best), 0);
  const h = hover !== null ? data[hover] : null;

  const onMove = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || n === 0) return;
    setHover(Math.max(0, Math.min(n - 1, Math.round(((clientX - rect.left - padL) / innerW) * (n - 1)))));
  };

  return (
    <div
      ref={ref}
      className="relative touch-pan-y select-none"
      onPointerMove={(e) => onMove(e.clientX)}
      onPointerDown={(e) => onMove(e.clientX)}
      onPointerLeave={() => setHover(null)}
    >
      {width > 0 && n > 0 ? (
        <svg width={width} height={height} role="img" aria-label="Lectores por día">
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={y(max * t)} y2={y(max * t)} stroke="var(--viz-grid)" strokeWidth={1} />
              <text x={padL - 8} y={y(max * t) + 4} textAnchor="end" className="fill-fg-faint font-mono text-[10px] tabular-nums">
                {fmtCompact(max * t)}
              </text>
            </g>
          ))}
          <path d={area} fill="var(--viz-views)" fillOpacity={0.14} />
          <path d={line} fill="none" stroke="var(--viz-views)" strokeWidth={2} strokeLinejoin="round" />
          {/* pico del período, con etiqueta directa */}
          <circle cx={x(peak)} cy={y(data[peak].users)} r={4} fill="var(--viz-views)" stroke="rgb(var(--midnight))" strokeWidth={2} />
          <text
            x={Math.min(Math.max(x(peak), padL + 30), width - padR - 30)}
            y={Math.max(y(data[peak].users) - 10, 12)}
            textAnchor="middle"
            className="fill-fg font-mono text-[10px] tabular-nums"
          >
            {fmtNum(data[peak].users)}
          </text>
          {ticks.map(({ i, d }) => (
            <text key={d.day} x={x(i)} y={height - 6} textAnchor="middle" className="fill-fg-faint font-mono text-[10px]">
              {dayLabel(d.day)}
            </text>
          ))}
          {hover !== null ? (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={8} y2={plotH} stroke="rgb(var(--fg-faint))" strokeWidth={1} strokeDasharray="3 3" />
              <circle cx={x(hover)} cy={y(data[hover].users)} r={4.5} fill="var(--viz-views)" stroke="rgb(var(--midnight))" strokeWidth={2} />
            </g>
          ) : null}
        </svg>
      ) : (
        <div style={{ height }} />
      )}
      {h && hover !== null ? (
        <div
          role="status"
          className="pointer-events-none absolute top-2 z-10 w-[190px] rounded-xl border border-line-strong bg-midnight/95 px-3 py-2.5 text-xs shadow-xl backdrop-blur"
          style={{ left: Math.min(Math.max(x(hover) - 95, 0), Math.max(0, width - 190)) }}
        >
          <p className="font-semibold capitalize text-fg">{dayLabel(h.day, true)}</p>
          <p className="mt-1.5 flex items-center justify-between gap-3 text-fg-muted">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-[2px] w-3 rounded-full" style={{ background: "var(--viz-views)" }} />
              Lectores
            </span>
            <span className="tabular-nums text-fg">{fmtNum(h.users)}</span>
          </p>
          <p className="mt-1 flex items-center justify-between gap-3 text-fg-muted">
            <span className="pl-[18px]">Páginas vistas</span>
            <span className="tabular-nums text-fg">{fmtNum(h.views)}</span>
          </p>
        </div>
      ) : null}
    </div>
  );
}

/** Barras horizontales con porcentaje del total (canales, ciudades). */
/** `total`: base del porcentaje cuando la lista es sólo una parte (ciudades: el top 8 sobre todos los lectores). */
export function ShareBars({ rows, total: base }: { rows: { key: string; label: string; value: number; detail?: string }[]; total?: number }) {
  const total = base || rows.reduce((s, r) => s + r.value, 0) || 1;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} title={`${r.label}: ${fmtNum(r.value)}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-semibold">{r.label}</span>
            <span className="shrink-0 tabular-nums">
              <span className="font-display font-semibold">{Math.round((r.value / total) * 100)} %</span>
              <span className="ml-2 text-xs text-fg-faint">{r.detail ?? fmtNum(r.value)}</span>
            </span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-full bg-line/60">
            <div className="h-full rounded-full" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: "var(--viz-views)" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
