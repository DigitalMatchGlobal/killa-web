"use client";

import { useEffect, useRef } from "react";
import { ArrowUpRight } from "lucide-react";

import type { AdBanner } from "@/lib/ads/types";
import { recordAdView } from "@/lib/ads/view-queue";

/**
 * Nota patrocinada (espacio D): misma forma que `ArticleCard`, con el rótulo
 * "Publicidad" y el anunciante en el lugar de la categoría y la fecha.
 * ⚠ Por ahora enlaza al destino del anunciante (vía `/tv/r/<id>`, que cuenta
 * el clic). La spec propone que sea una nota con página propia: a decidir.
 */
export function SponsoredCard({ banner }: { banner: AdBanner }) {
  const ref = useRef<HTMLElement>(null);

  // Misma regla de vista que AdSlot: ≥ 50 % visible durante 1 s.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let timer: number | null = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.5) {
          if (timer === null) timer = window.setTimeout(() => recordAdView(banner.id, "home"), 1000);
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
  }, [banner.id]);

  return (
    <article
      ref={ref}
      data-ad-slot="D"
      title={banner.advertiser}
      className="card group relative h-full overflow-hidden border-sand/30 active:scale-[0.985]"
    >
      <a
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
