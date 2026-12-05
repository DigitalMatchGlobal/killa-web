"use client";

import { useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import { ArrowUpRight } from "lucide-react";

import type { AdBanner } from "@/lib/ads/types";
import { recordAdView } from "@/lib/ads/view-queue";
import { useLiveBanners, useRotation } from "./rotation";

/**
 * Nota patrocinada (espacio D): misma forma que `ArticleCard`, con el rótulo
 * "Publicidad" y el anunciante en el lugar de la categoría y la fecha.
 * ⚠ Por ahora enlaza al destino del anunciante (vía `/tv/r/<id>`, que cuenta
 * el clic). La spec propone que sea una nota con página propia: a decidir.
 *
 * Recibe TODAS las del espacio: muestra sólo las vigentes y, si hay varias,
 * rota igual que los demás espacios (una al azar por visita y cambia cada
 * 10 s; se detiene con el mouse o el foco encima).
 */
export function SponsoredCard({ banners }: { banners: AdBanner[] }) {
  const ref = useRef<HTMLElement>(null);
  const live = useLiveBanners(banners);
  const [paused, setPaused] = useState(false);
  const current = useRotation(live.length, paused);
  const banner: AdBanner | undefined = live[current];
  const bannerId = banner?.id;

  // Misma regla de vista que AdSlot: ≥ 50 % visible durante 1 s.
  useEffect(() => {
    const el = ref.current;
    if (!el || !bannerId || typeof IntersectionObserver === "undefined") return;
    let timer: number | null = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.5) {
          if (timer === null) timer = window.setTimeout(() => recordAdView(bannerId, "home"), 1000);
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
  }, [bannerId]);

  if (!banner) return null;

  return (
    <article
      ref={ref}
      data-ad-slot="D"
      title={banner.advertiser}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!ref.current?.contains(e.relatedTarget as Node | null)) setPaused(false);
      }}
      className="card group relative h-full overflow-hidden border-sand/30 active:scale-[0.985]"
    >
      <a
        key={banner.id}
        href={`${banner.href}?p=home`}
        data-ga-event="ad_click"
        data-ga-slot="D"
        data-ga-advertiser={banner.advertiser}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className="block h-full focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sand"
      >
        <div className="relative aspect-video overflow-hidden border-b border-line bg-surface">
          {/* eslint-disable-next-line @next/next/no-img-element -- ya optimizada al subir (ver AdSlot) */}
          <img
            src={banner.src}
            alt={banner.alt}
            width={banner.width}
            height={banner.height}
            loading="lazy"
            className="size-full object-cover"
          />
          <span className="absolute left-3 top-3 rounded-full bg-midnight/80 px-2.5 py-1 font-mono text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-sand backdrop-blur">
            Publicidad
          </span>
          {live.length > 1 ? (
            <span className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-midnight/70 px-2 py-1.5 backdrop-blur" aria-hidden>
              {live.map((b, i) => (
                <span
                  key={b.id}
                  className={clsx("h-1 rounded-full transition-all duration-500", i === current ? "w-4 bg-sand" : "w-1.5 bg-white/40")}
                />
              ))}
            </span>
          ) : null}
        </div>
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 font-mono text-[0.58rem] uppercase tracking-[0.11em]">
            <span className="text-sand">Nota patrocinada</span>
            <span className="truncate text-fg-faint">{banner.advertiser}</span>
          </div>
          <h3 className="mt-4 font-display text-xl font-semibold leading-tight tracking-tight">
            {banner.title}
          </h3>
          <p className="mt-3 text-sm leading-relaxed text-fg-muted">{banner.excerpt}</p>
          <span className="mt-6 inline-flex items-center gap-2 font-display text-sm font-semibold text-sand">
            Conocé más
            <ArrowUpRight size={15} aria-hidden />
          </span>
        </div>
      </a>
    </article>
  );
}
