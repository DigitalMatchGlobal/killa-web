"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { clsx } from "clsx";

import { AD_SLOT_SPECS, type AdBanner, type AdSlotId } from "@/lib/ads/types";
import { recordAdView } from "@/lib/ads/view-queue";

/**
 * Espacio publicitario público (A, B, C, E). Spec §4.
 *
 * - Rótulo "Publicidad" siempre visible.
 * - Vigencia resuelta en el navegador: la página queda 5 min en caché, así que
 *   un banner que vence o que todavía no empezó se descarta acá con la hora real.
 * - Varios banners = espacio compartido: uno al azar por carga y crossfade cada
 *   10 s; se pausa con el cursor, el foco, la pestaña oculta o
 *   `prefers-reduced-motion`.
 * - Si el espacio pide versión celular (A, C, E), en celular rotan sólo los que
 *   la tienen; si ninguno la tiene, el espacio no aparece en celular.
 * - Sin banners vigentes → no se renderiza nada (no reserva hueco).
 *
 * `<img>` y no `next/image`: los banners ya se guardan optimizados (WebP a 2×
 * el tamaño del espacio, caché de 1 año) y los animados no pasan por el
 * optimizador de Next. Es la excepción deliberada de la spec §6.
 */

const ROTATE_MS = 10_000;

const SHOW = {
  md: { desktop: "hidden md:block", mobile: "md:hidden" },
  lg: { desktop: "hidden lg:block", mobile: "lg:hidden" },
} as const;

function isLive(b: AdBanner, now: number) {
  return Date.parse(b.startsAt) <= now && now < Date.parse(b.endsAt);
}

export function AdSlot({
  slot,
  banners,
  only,
  breakpoint = "md",
  align = "start",
  guide = false,
  band = false,
  page = "home",
  className,
}: {
  slot: AdSlotId;
  banners: AdBanner[];
  /** Para las métricas: en qué página se mostró. */
  page?: "home" | "article";
  /**
   * Franja de lado a lado (A y C), como en los diarios: el aviso tiene su
   * propia banda con fondo y bordes en vez de flotar suelto en la grilla. Va
   * acá adentro (y no en la página) para que la banda desaparezca junto con el
   * aviso si en el navegador resulta que ya venció.
   */
  band?: boolean;
  /** Renderiza sólo una de las dos versiones (el padre decide cuándo se ve). */
  only?: "desktop" | "mobile";
  breakpoint?: "md" | "lg";
  /** `center` para las franjas (A y C). */
  align?: "start" | "center";
  guide?: boolean;
  className?: string;
}) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setNow(Date.now()));
    return () => cancelAnimationFrame(frame);
  }, []);

  const live = useMemo(() => (now === null ? banners : banners.filter((b) => isLive(b, now))), [banners, now]);
  const spec = AD_SLOT_SPECS[slot];
  const withMobile = useMemo(() => live.filter((b) => b.srcMobile), [live]);

  if (live.length === 0) return null;

  const common = { slot, align: band ? ("center" as const) : align, guide, page };
  // Si en celular no hay nada que mostrar, la banda tampoco aparece en celular.
  const bandHiddenOnMobile = Boolean(spec.mobile) && withMobile.length === 0 && only !== "desktop";
  const wrap = (node: React.ReactNode) =>
    band ? (
      <div className={clsx("border-y border-line bg-night/60", bandHiddenOnMobile && SHOW[breakpoint].desktop)}>
        <div className="shell py-4 sm:py-5">{node}</div>
      </div>
    ) : (
      node
    );

  if (only) {
    const list = only === "mobile" && spec.mobile ? withMobile : live;
    if (list.length === 0) return null;
    return wrap(<Rotator {...common} banners={list} mode={only} className={className} />);
  }

  if (!spec.mobile) {
    return wrap(<Rotator {...common} banners={live} mode="desktop" className={className} />);
  }

  return wrap(
    <>
      <Rotator {...common} banners={live} mode="desktop" className={clsx(SHOW[breakpoint].desktop, className)} />
      {withMobile.length > 0 ? (
        <Rotator {...common} banners={withMobile} mode="mobile" className={clsx(SHOW[breakpoint].mobile, className)} />
      ) : null}
    </>,
  );
}

function Rotator({
  slot,
  banners,
  mode,
  align,
  guide,
  page,
  className,
}: {
  slot: AdSlotId;
  banners: AdBanner[];
  mode: "desktop" | "mobile";
  align: "start" | "center";
  guide: boolean;
  page: "home" | "article";
  className?: string;
}) {
  const spec = AD_SLOT_SPECS[slot];
  const size = mode === "mobile" && spec.mobile ? spec.mobile : spec.desktop;

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const rootRef = useRef<HTMLElement>(null);

  // Uno al azar por carga de página, parejo entre los vigentes.
  useEffect(() => {
    if (banners.length < 2) return;
    const frame = requestAnimationFrame(() => setIndex(Math.floor(Math.random() * banners.length)));
    return () => cancelAnimationFrame(frame);
  }, [banners.length]);

  useEffect(() => {
    if (banners.length < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") setIndex((i) => (i + 1) % banners.length);
    }, ROTATE_MS);
    return () => window.clearInterval(id);
  }, [banners.length, paused]);

  const current = index % banners.length;
  const active = banners[current];

  // Vista = el banner activo estuvo ≥ 50 % visible durante 1 s (criterio IAB).
  // Si rota, el siguiente cuenta su propia vista cuando cumple lo mismo.
  const activeId = active?.id;
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !activeId || typeof IntersectionObserver === "undefined") return;
    let timer: number | null = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          if (timer === null) timer = window.setTimeout(() => recordAdView(activeId, page), 1000);
        } else if (timer !== null) {
          window.clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: [0, 0.5, 1] },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [activeId, page]);

  return (
    <aside
      ref={rootRef}
      aria-label="Publicidad"
      data-ad-slot={slot}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!rootRef.current?.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
      className={clsx("w-full", align === "center" && "mx-auto", className)}
      style={{ maxWidth: size.width }}
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="font-mono text-[0.58rem] uppercase tracking-[0.2em] text-fg-faint">Publicidad</span>
        {banners.length > 1 ? (
          <span className="flex items-center gap-1.5" aria-hidden>
            {banners.map((b, i) => (
              <span
                key={b.id}
                className={clsx(
                  "h-1 rounded-full transition-all duration-500",
                  i === current ? "w-5 bg-sand" : "w-1.5 bg-line-strong",
                )}
              />
            ))}
          </span>
        ) : null}
      </div>

      <div
        className="relative overflow-hidden rounded-lg bg-surface/60 shadow-[0_18px_40px_-28px_rgb(0_0_0/0.8)] ring-1 ring-line"
        style={{ aspectRatio: `${size.width} / ${size.height}` }}
      >
        {banners.map((banner, i) => {
          const isActive = i === current;
          const src = mode === "mobile" ? (banner.srcMobile ?? banner.src) : banner.src;
          return (
            <a
              key={banner.id}
              href={`${banner.href}?p=${page}`}
              data-ga-event="ad_click"
              data-ga-slot={slot}
              data-ga-advertiser={banner.advertiser}
              target="_blank"
              rel="sponsored noopener noreferrer"
              tabIndex={isActive ? 0 : -1}
              aria-hidden={!isActive}
              title={banner.advertiser}
              className={clsx(
                "absolute inset-0 block transition-opacity duration-700 ease-out focus-visible:outline-offset-[-3px]",
                isActive ? "opacity-100" : "pointer-events-none opacity-0",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- ver comentario del archivo */}
              <img
                src={src}
                alt={banner.alt}
                width={size.width}
                height={size.height}
                loading={slot === "A" ? "eager" : "lazy"}
                decoding="async"
                className="size-full object-cover"
              />
            </a>
          );
        })}
      </div>

      {guide ? (
        <p className="mt-1.5 font-mono text-[0.6rem] text-cyan">
          {spec.id} · {spec.name} · {size.width}×{size.height} · {active.advertiser}
          {banners.length > 1 ? ` · rotan ${banners.length}` : ""}
        </p>
      ) : null}
    </aside>
  );
}
