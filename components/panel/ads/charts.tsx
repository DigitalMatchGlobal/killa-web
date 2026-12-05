"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { clsx } from "clsx";

import { fmtCompact, fmtNum, fmtPct } from "@/lib/ads/format";

/**
 * Gráficos del panel comercial, en SVG propio (sin librerías).
 *
 * Colores: vistas = `--viz-views` (cian), clics = `--viz-clicks` (ámbar). El par
 * pasó el validador de la guía de visualización en los dos temas (contraste,
 * daltonismo y separación). Vistas y clics NUNCA comparten eje: tienen escalas
 * muy distintas, así que van en paneles separados que comparten la fecha.
 * El texto nunca usa el color de la serie: el color va en la marca de al lado.
 */



const dayLabel = (iso: string, long = false) =>
  new Intl.DateTimeFormat("es-AR", long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" })
    .format(new Date(`${iso}T12:00:00-03:00`));

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: React.ReactNode }) {
  const left = Math.min(Math.max(x - 90, 0), Math.max(0, width - 180));
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 w-[180px] rounded-xl border border-line-strong bg-midnight/95 px-3 py-2.5 text-xs shadow-xl backdrop-blur"
      style={{ left, top: y }}
    >
      {children}
    </div>
  );
}

function Key({ color, kind = "line" }: { color: string; kind?: "line" | "rect" }) {
  return kind === "line" ? (
    <span className="inline-block h-[2px] w-3 rounded-full" style={{ background: color }} />
  ) : (
    <span className="inline-block size-2.5 rounded-[3px]" style={{ background: color }} />
  );
}

// ---------------------------------------------------------------------------
// Tendencia: vistas (área) arriba, clics (columnas) abajo, misma fecha.
// ---------------------------------------------------------------------------

export function TrendChart({
  data,
  labels = { views: "Impresiones", clicks: "Clics" },
}: {
  data: { day: string; views: number; clicks: number }[];
  /** Nombres de las series (el informe al anunciante usa "Vistas"). */
  labels?: { views: string; clicks: string };
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const padL = 44, padR = 12;
  const hViews = 170, hClicks = 90, gap = 34, axis = 22;
  const height = hViews + gap + hClicks + axis;
  const innerW = Math.max(0, width - padL - padR);
  const n = data.length;
  const x = (i: number) => padL + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);

  const maxV = niceMax(Math.max(...data.map((d) => d.views), 1));
  const maxC = niceMax(Math.max(...data.map((d) => d.clicks), 1));
  const yV = (v: number) => 8 + (1 - v / maxV) * (hViews - 8);
  const cTop = hViews + gap;
  const yC = (v: number) => cTop + (1 - v / maxC) * hClicks;

  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${yV(d.views).toFixed(1)}`).join("");
  const area = `${line}L${x(n - 1)},${hViews}L${x(0)},${hViews}Z`;
  const barW = Math.max(2, Math.min(24, innerW / n - 2));

  const ticksX = useMemo(() => {
    const step = n > 60 ? 15 : n > 20 ? 7 : 1;
    return data.map((d, i) => ({ i, d })).filter(({ i }) => (n - 1 - i) % step === 0);
  }, [data, n]);

  const onMove = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || n === 0) return;
    const rel = clientX - rect.left - padL;
    setHover(Math.max(0, Math.min(n - 1, Math.round((rel / innerW) * (n - 1)))));
  };

  const h = hover !== null ? data[hover] : null;
  const peak = data.reduce((best, d, i) => (d.views > data[best].views ? i : best), 0);

  return (
    <div
      ref={ref}
      className="relative touch-pan-y select-none"
      onPointerMove={(e) => onMove(e.clientX)}
      onPointerDown={(e) => onMove(e.clientX)}
      onPointerLeave={() => setHover(null)}
    >
      {width > 0 ? (
        <svg width={width} height={height} role="img" aria-label="Impresiones y clics por día">
          {/* grilla y ejes de vistas */}
          {[0, 0.5, 1].map((t) => (
            <g key={`v${t}`}>
              <line x1={padL} x2={width - padR} y1={yV(maxV * t)} y2={yV(maxV * t)} stroke="var(--viz-grid)" strokeWidth={1} />
              <text x={padL - 8} y={yV(maxV * t) + 4} textAnchor="end" className="fill-fg-faint font-mono text-[10px] tabular-nums">
                {fmtCompact(maxV * t)}
              </text>
            </g>
          ))}
          <text x={padL} y={hViews + 18} className="fill-fg-faint font-mono text-[10px] uppercase tracking-[0.12em]">
            {labels.clicks}
          </text>
          {[0, 1].map((t) => (
            <g key={`c${t}`}>
              <line x1={padL} x2={width - padR} y1={yC(maxC * t)} y2={yC(maxC * t)} stroke="var(--viz-grid)" strokeWidth={1} />
              <text x={padL - 8} y={yC(maxC * t) + 4} textAnchor="end" className="fill-fg-faint font-mono text-[10px] tabular-nums">
                {fmtNum(maxC * t)}
              </text>
            </g>
          ))}

          <path d={area} fill="var(--viz-views)" fillOpacity={0.12} />
          <path d={line} fill="none" stroke="var(--viz-views)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

          {data.map((d, i) => {
            const top = yC(d.clicks);
            const hgt = cTop + hClicks - top;
            if (hgt <= 0) return null;
            const r = Math.min(4, barW / 2, hgt);
            const x0 = x(i) - barW / 2;
            return (
              <path
                key={d.day}
                d={`M${x0},${cTop + hClicks}V${top + r}Q${x0},${top} ${x0 + r},${top}H${x0 + barW - r}Q${x0 + barW},${top} ${x0 + barW},${top + r}V${cTop + hClicks}Z`}
                fill="var(--viz-clicks)"
                fillOpacity={hover === null || hover === i ? 1 : 0.45}
              />
            );
          })}

          {/* pico, etiquetado directo */}
          {hover === null && data[peak]?.views > 0 ? (
            <g>
              <circle cx={x(peak)} cy={yV(data[peak].views)} r={4.5} fill="var(--viz-views)" stroke="rgb(var(--surface))" strokeWidth={2} />
              <text
                x={x(peak)}
                y={yV(data[peak].views) - 10}
                textAnchor={peak > n * 0.8 ? "end" : peak < n * 0.2 ? "start" : "middle"}
                className="fill-fg text-[11px] font-semibold"
              >
                Pico: {fmtNum(data[peak].views)}
              </text>
            </g>
          ) : null}

          {ticksX.map(({ i, d }) => (
            <text key={d.day} x={x(i)} y={height - 4} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} className="fill-fg-faint font-mono text-[10px]">
              {dayLabel(d.day)}
            </text>
          ))}

          {hover !== null ? (
            <g>
              <line x1={x(hover)} x2={x(hover)} y1={4} y2={cTop + hClicks} stroke="rgb(var(--fg-muted))" strokeWidth={1} />
              <circle cx={x(hover)} cy={yV(data[hover].views)} r={4.5} fill="var(--viz-views)" stroke="rgb(var(--surface))" strokeWidth={2} />
            </g>
          ) : null}
        </svg>
      ) : (
        <div style={{ height }} />
      )}

      {h ? (
        <Tooltip x={x(hover!)} y={0} width={width}>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-fg-faint">{dayLabel(h.day, true)}</p>
          <p className="mt-1.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-fg-muted"><Key color="var(--viz-views)" />{labels.views}</span>
            <b className="text-sm tabular-nums text-fg">{fmtNum(h.views)}</b>
          </p>
          <p className="mt-1 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-fg-muted"><Key color="var(--viz-clicks)" kind="rect" />{labels.clicks}</span>
            <b className="text-sm tabular-nums text-fg">{fmtNum(h.clicks)}</b>
          </p>
          <p className="mt-1 flex items-center justify-between gap-2 border-t border-line pt-1">
            <span className="text-fg-muted">CTR</span>
            <b className="tabular-nums text-fg">{fmtPct(h.views ? h.clicks / h.views : 0, 2)}</b>
          </p>
        </Tooltip>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-4 text-xs text-fg-muted" aria-hidden>
        <span className="flex items-center gap-1.5"><Key color="var(--viz-views)" />{labels.views}</span>
        <span className="flex items-center gap-1.5"><Key color="var(--viz-clicks)" kind="rect" />{labels.clicks}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Mapa de calor día × hora (secuencial, un solo tono).
// ---------------------------------------------------------------------------

const DAYS_SHORT = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const DAYS_LONG = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

export function Heatmap({ views, clicks }: { views: number[][]; clicks: number[][] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null);
  const max = Math.max(1, ...views.flat());
  const labelW = 34;
  const cell = width > 0 ? (width - labelW) / 24 : 0;
  const cellH = Math.max(14, Math.min(26, cell));
  // 6 escalones del mismo tono: casi transparente → pleno.
  const level = (v: number) => (v <= 0 ? 0 : Math.min(5, Math.ceil((v / max) * 5)));
  const opacity = [0.05, 0.18, 0.34, 0.52, 0.74, 1];

  return (
    <div ref={ref} className="relative select-none" onPointerLeave={() => setHover(null)}>
      {width > 0 ? (
        <svg width={width} height={cellH * 7 + 20} role="img" aria-label="Impresiones por día de la semana y hora">
          {views.map((row, d) => (
            <g key={d}>
              <text x={0} y={d * cellH + cellH / 2 + 4} className="fill-fg-faint font-mono text-[10px]">{DAYS_SHORT[d]}</text>
              {row.map((v, h) => (
                <rect
                  key={h}
                  x={labelW + h * cell + 1}
                  y={d * cellH + 1}
                  width={Math.max(0, cell - 2)}
                  height={cellH - 2}
                  rx={3}
                  fill="var(--viz-views)"
                  fillOpacity={opacity[level(v)]}
                  stroke={hover?.d === d && hover?.h === h ? "rgb(var(--fg))" : "none"}
                  strokeWidth={1.5}
                  onPointerEnter={() => setHover({ d, h })}
                  onPointerDown={() => setHover({ d, h })}
                />
              ))}
            </g>
          ))}
          {[0, 6, 12, 18, 23].map((h) => (
            <text key={h} x={labelW + h * cell + cell / 2} y={cellH * 7 + 14} textAnchor="middle" className="fill-fg-faint font-mono text-[10px]">
              {h} h
            </text>
          ))}
        </svg>
      ) : (
        <div style={{ height: 7 * 22 + 20 }} />
      )}
      {hover ? (
        <Tooltip x={labelW + hover.h * cell + cell / 2} y={hover.d * cellH + cellH + 6} width={width}>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-fg-faint">
            {DAYS_LONG[hover.d]} · {hover.h}:00 a {hover.h}:59
          </p>
          <p className="mt-1.5 flex justify-between"><span className="text-fg-muted">Impresiones</span><b className="tabular-nums">{fmtNum(views[hover.d][hover.h])}</b></p>
          <p className="mt-1 flex justify-between"><span className="text-fg-muted">Clics</span><b className="tabular-nums">{fmtNum(clicks[hover.d][hover.h])}</b></p>
        </Tooltip>
      ) : null}
      <div className="mt-3 flex items-center gap-2 text-[11px] text-fg-faint" aria-hidden>
        Menos
        {opacity.slice(1).map((o) => (
          <span key={o} className="size-3 rounded-[3px]" style={{ background: "var(--viz-views)", opacity: o }} />
        ))}
        Más
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Barra segmentada (celular / computadora, portada / nota).
// ---------------------------------------------------------------------------

export function SplitBar({ parts }: { parts: { label: string; value: number; detail?: string }[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const fills = ["var(--viz-views)", "rgb(var(--fg-faint))"];
  return (
    <div>
      <div className="flex h-7 gap-[2px] overflow-hidden rounded-[4px]" role="img" aria-label={parts.map((p) => `${p.label} ${Math.round((p.value / total) * 100)} %`).join(", ")}>
        {parts.map((p, i) =>
          p.value > 0 ? (
            <div
              key={p.label}
              className="flex items-center rounded-[4px] px-2 text-xs font-semibold"
              style={{ width: `${(p.value / total) * 100}%`, background: fills[i], color: i === 0 ? "#fff" : "#0b1424" }}
              title={`${p.label}: ${fmtNum(p.value)}`}
            >
              {p.value / total > 0.12 ? `${Math.round((p.value / total) * 100)} %` : ""}
            </div>
          ) : null,
        )}
      </div>
      <ul className="mt-3 space-y-1.5 text-sm">
        {parts.map((p, i) => (
          <li key={p.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-fg-muted">
              <span className="size-2.5 rounded-[3px]" style={{ background: fills[i] }} />
              {p.label}
            </span>
            <span className="text-right tabular-nums text-fg">
              {fmtNum(p.value)}
              {p.detail ? <span className="ml-2 text-xs text-fg-faint">{p.detail}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Barras horizontales (tasa de clic por espacio).
// ---------------------------------------------------------------------------

export function RankBars({ rows }: { rows: { key: string; label: string; value: number; valueLabel: string; sub: string; dim?: boolean }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 0.0001);
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => (
        <li key={r.key} className={clsx(r.dim && "opacity-50")}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-semibold">{r.label}</span>
            <span className="shrink-0 font-display font-semibold tabular-nums">{r.valueLabel}</span>
          </div>
          <div className="mt-1.5 h-2.5 rounded-full bg-line/60">
            <div className="h-full rounded-full" style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: "var(--viz-clicks)" }} />
          </div>
          <p className="mt-1 text-xs text-fg-faint">{r.sub}</p>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------
// Mini tendencia para tiles y filas.
// ---------------------------------------------------------------------------

export function Spark({ values, color = "var(--viz-views)", height = 32 }: { values: number[]; color?: string; height?: number }) {
  const w = 120;
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => `${((i / Math.max(1, values.length - 1)) * w).toFixed(1)},${(height - 2 - (v / max) * (height - 6)).toFixed(1)}`);
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="h-8 w-full" preserveAspectRatio="none" aria-hidden>
      <polyline points={`0,${height} ${pts.join(" ")} ${w},${height}`} fill={color} fillOpacity={0.12} stroke="none" />
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
