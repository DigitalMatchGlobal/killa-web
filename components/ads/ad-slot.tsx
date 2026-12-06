"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { clsx } from "clsx";

import { AD_SLOT_SPECS, type AdBanner, type AdSlotId } from "@/lib/ads/types";
import { ROTATE_MS, useLiveBanners } from "./rotation";
import { recordAdView } from "@/lib/ads/view-queue";

/**
 * Espacio publicitario público (A, B, C, E). Spec §4.
 *
 * - Rótulo "Publicidad" siempre visible.
 * - Vigencia resuelta en el navegador: la página queda 5 min en caché, así que
 *   un banner que vence o que todavía no empezó se descarta acá con la hora real.
 * - Varios banners = espacio compartido: carrusel. Arranca en uno al azar y
 *   pasa solo cada 10 s; flechas a los costados, puntos que se tocan y, en el
 *   celular, se desliza con el dedo. Se pausa con el cursor, el foco, la
 *   pestaña oculta o `prefers-reduced-motion`.
 * - En celular siempre centrado (la pieza es más angosta que la pantalla).
 * - Si el espacio pide versión celular (A, C, E), en celular rotan sólo los que
 *   la tienen; si ninguno la tiene, el espacio no aparece en celular.
 * - Sin banners vigentes → no se renderiza nada (no reserva hueco).
 *
 * `<img>` y no `next/image`: los banners ya se guardan optimizados (WebP a 2×
 * el tamaño del espacio, caché de 1 año) y los animados no pasan por el
 * optimizador de Next. Es la excepción deliberada de la spec §6.
 */

const SHOW = {
  md: { desktop: "hidden md:block", mobile: "md:hidden" },
  lg: { desktop: "hidden lg:block", mobile: "lg:hidden" },
} as const;

export function AdSlot({
  slot,
  banners,
  only,
  breakpoint = "md",
  align = "start",
  guide = false,
  band = false,
  page = "home",
  offset = 0,
  className,
}: {
  slot: AdSlotId;
  banners: AdBanner[];
  /** Para las métricas: en qué página se mostró. */
  page?: "home" | "article";
  /** Corre el aviso de arranque: el 2.º hueco del mismo espacio empieza en otro. */
  offset?: number;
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
  const live = useLiveBanners(banners);
  const spec = AD_SLOT_SPECS[slot];
  const withMobile = useMemo(() => live.filter((b) => b.srcMobile), [live]);

  if (live.length === 0) return null;

  const common = { slot, align: band ? ("center" as const) : align, guide, page, offset };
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
  offset,
  className,
}: {
  slot: AdSlotId;
  banners: AdBanner[];
  mode: "desktop" | "mobile";
  align: "start" | "center";
  guide: boolean;
  page: "home" | "article";
  offset: number;
  className?: string;
}) {
  const spec = AD_SLOT_SPECS[slot];
  const size = mode === "mobile" && spec.mobile ? spec.mobile : spec.desktop;
  const count = banners.length;

  const [paused, setPaused] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const { current, goTo, onScroll } = useCarousel(trackRef, count, paused, offset);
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
      aria-roledescription={count > 1 ? "carrusel" : undefined}
      data-ad-slot={slot}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!rootRef.current?.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
      // En celular el aviso es más angosto que la pantalla: siempre centrado.
      className={clsx("group/ad w-full", (align === "center" || mode === "mobile") && "mx-auto", className)}
      style={{ maxWidth: size.width }}
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="font-mono text-[0.58rem] uppercase tracking-[0.2em] text-fg-faint">Publicidad</span>
        {count > 1 ? (
          <span className="-my-2 flex items-center">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Ver aviso ${i + 1} de ${count}`}
                aria-current={i === current ? "true" : undefined}
                // El punto es chico; el área para tocarlo no.
                className="group/dot flex h-6 items-center px-1"
              >
                <span
                  className={clsx(
                    "h-1 rounded-full transition-all duration-500",
                    i === current ? "w-5 bg-sand" : "w-1.5 bg-line-strong group-hover/dot:bg-fg-faint",
                  )}
                />
              </button>
            ))}
          </span>
        ) : null}
      </div>

      <div
        className="relative overflow-hidden rounded-lg bg-surface/60 shadow-[0_18px_40px_-28px_rgb(0_0_0/0.8)] ring-1 ring-line"
        style={{ aspectRatio: `${size.width} / ${size.height}` }}
      >
        {/*
          Carrusel con scroll nativo: en el celular se desliza con el dedo (con
          la inercia y el "imán" del sistema) y las flechas sólo mueven el
          scroll. El que queda a la vista es el activo.
        */}
        <div
          ref={trackRef}
          onScroll={onScroll}
          className="flex size-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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
                aria-roledescription={count > 1 ? "aviso" : undefined}
                title={banner.advertiser}
                draggable={false}
                className="relative block size-full shrink-0 snap-start snap-always focus-visible:outline-offset-[-3px]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- ver comentario del archivo */}
                <img
                  src={src}
                  alt={banner.alt}
                  width={size.width}
                  height={size.height}
                  loading={slot === "A" ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                  className="size-full object-cover"
                />
              </a>
            );
          })}
        </div>

        {count > 1 ? (
          <>
            <CarouselArrow side="prev" onClick={() => goTo((current - 1 + count) % count)} />
            <CarouselArrow side="next" onClick={() => goTo((current + 1) % count)} />
          </>
        ) : null}
      </div>

      {guide ? (
        <p className="mt-1.5 font-mono text-[0.6rem] text-cyan">
          {spec.id} · {spec.name} · {size.width}×{size.height} · {active.advertiser}
          {count > 1 ? ` · rotan ${count}` : ""}
        </p>
      ) : null}
    </aside>
  );
}

/**
 * Flechas: en computadora aparecen al pasar el cursor por el aviso (no tapan la
 * pieza todo el tiempo); en pantallas táctiles, que no tienen "pasar por
 * encima", quedan siempre visibles pero más discretas.
 */
function CarouselArrow({ side, onClick }: { side: "prev" | "next"; onClick: () => void }) {
  const Icon = side === "prev" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "prev" ? "Aviso anterior" : "Aviso siguiente"}
      className={clsx(
        "absolute top-1/2 z-10 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-midnight/70 text-fg shadow-md ring-1 ring-white/15 backdrop-blur transition",
        "opacity-0 group-hover/ad:opacity-100 focus-visible:opacity-100 hover:bg-midnight/90",
        "[@media(hover:none)]:opacity-70",
        side === "prev" ? "left-1.5" : "right-1.5",
      )}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}

/**
 * Un número al azar por carga de página, compartido por todos los espacios:
 * así el aviso de arranque es parejo entre anunciantes y, con `offset`, los dos
 * huecos de una misma nota no arrancan en el mismo.
 */
const PAGE_SEED = typeof window === "undefined" ? 0 : Math.floor(Math.random() * 720);

/**
 * Estado del carrusel sobre un contenedor con scroll horizontal.
 *
 * - Arranca en un aviso al azar (parejo entre los vigentes) + `offset`, para
 *   que dos huecos del mismo espacio en una página no muestren el mismo.
 * - Pasa solo cada 10 s; el reloj se reinicia con cada cambio, así que si el
 *   lector toca una flecha o desliza, tiene 10 s enteros con ese aviso.
 * - Se frena con el cursor o el foco encima, con la pestaña oculta y con
 *   "reducir movimiento" (ahí además los saltos son sin animación).
 */
function useCarousel(trackRef: React.RefObject<HTMLDivElement | null>, count: number, paused: boolean, offset: number) {
  const [current, setCurrent] = useState(0);

  const goTo = useCallback(
    (index: number, instant = false) => {
      const el = trackRef.current;
      if (!el) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollTo({ left: index * el.clientWidth, behavior: instant || reduce ? "instant" : "smooth" });
      // Si el carrusel está oculto (versión de la otra pantalla) no hay scroll
      // que avise: se actualiza igual para que el reloj siga.
      if (el.clientWidth === 0) setCurrent(index);
    },
    [trackRef],
  );

  const onScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el || el.clientWidth === 0) return;
    const index = Math.round(el.scrollLeft / el.clientWidth);
    setCurrent((prev) => (prev === index ? prev : Math.max(0, Math.min(count - 1, index))));
  }, [trackRef, count]);

  useEffect(() => {
    if (count < 2) return;
    const frame = requestAnimationFrame(() => goTo((PAGE_SEED + offset) % count, true));
    return () => cancelAnimationFrame(frame);
  }, [count, offset, goTo]);

  useEffect(() => {
    if (count < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => {
      if (document.visibilityState === "visible") goTo((current + 1) % count);
    }, ROTATE_MS);
    return () => window.clearTimeout(id);
  }, [count, paused, current, goTo]);

  // Si cambia el ancho (girar el teléfono), el scroll queda a mitad de camino:
  // se reacomoda al activo. Sólo ante un cambio real de ancho, nunca en medio
  // de un deslizamiento.
  const currentRef = useRef(current);
  useEffect(() => {
    currentRef.current = current;
  }, [current]);
  useEffect(() => {
    const el = trackRef.current;
    if (!el || count < 2 || typeof ResizeObserver === "undefined") return;
    let width = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (!el.clientWidth || el.clientWidth === width) return;
      width = el.clientWidth;
      el.scrollTo({ left: currentRef.current * width, behavior: "instant" });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [trackRef, count]);

  return { current: count > 0 ? Math.min(current, count - 1) : 0, goTo, onScroll };
}
