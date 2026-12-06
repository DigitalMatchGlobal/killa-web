"use client";

import { startTransition, useActionState, useEffect, useMemo, useState } from "react";
import { clsx } from "clsx";
import { AlertTriangle, CheckCircle2, ImagePlus, Laptop, Loader2, Smartphone, X } from "lucide-react";

import { saveAdBannerAction, type AdFormState } from "@/lib/ads/actions";
import {
  AD_SLOT_IDS,
  AD_SLOT_SPECS,
  AD_UPLOAD_MAX_BYTES,
  ratioMatches,
  type AdSize,
  type AdSlotId,
} from "@/lib/ads/types";
import { decideUtm } from "@/lib/ads/utm";

import { InfoTip } from "./info-tip";
import { SlotDiagram } from "./slot-diagram";

export type AdFormInitial = {
  id: string;
  slot: AdSlotId;
  advertiser: string;
  destination: string;
  alt: string;
  startsOn: string;
  endsOn: string;
  title: string;
  excerpt: string;
  imageUrl: string;
  mobileImageUrl: string | null;
};

const inputClass =
  "min-h-12 w-full min-w-0 max-w-full rounded-xl border border-line bg-midnight px-4 text-base text-fg outline-none focus:border-sand sm:text-sm";
const labelClass = "font-mono text-[0.58rem] uppercase tracking-[0.12em] text-fg-faint";

type Picked = { url: string; size: AdSize; bytes: number; animated: boolean } | null;

function isoDay(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Salta" }).format(d);
}

/** Lee la medida de la imagen elegida en el navegador, para avisar antes de subir. */
function usePickedImage() {
  const [picked, setPicked] = useState<Picked>(null);
  useEffect(() => () => (picked ? URL.revokeObjectURL(picked.url) : undefined), [picked]);
  const onChange = (file: File | undefined) => {
    if (!file) return setPicked(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () =>
      setPicked({ url, size: { width: img.naturalWidth, height: img.naturalHeight }, bytes: file.size, animated: file.type === "image/gif" });
    img.onerror = () => setPicked(null);
    img.src = url;
  };
  return [picked, onChange, () => setPicked(null)] as const;
}

function fileCheck(picked: Picked, expected: AdSize | null) {
  if (!picked || !expected) return null;
  const { width, height } = picked.size;
  if (picked.bytes > AD_UPLOAD_MAX_BYTES) return { ok: false, text: `${Math.round(picked.bytes / 1024)} KB · máximo 2 MB` };
  if (!ratioMatches(picked.size, expected))
    return { ok: false, text: `${width}×${height} · proporción incorrecta (se espera ${expected.width}×${expected.height} o ${expected.width * 2}×${expected.height * 2})` };
  if (width < expected.width * 0.95) return { ok: false, text: `${width}×${height} · resolución insuficiente (mín. ${expected.width}×${expected.height})` };
  if (width < expected.width * 1.8)
    return { ok: true, warn: true, text: `${width}×${height} · recomendado ${expected.width * 2}×${expected.height * 2} para pantallas retina` };
  return { ok: true, text: `${width}×${height}` };
}

function FileField({
  label,
  name,
  expected,
  currentUrl,
  picked,
  onPick,
  onClear,
  optional,
}: {
  label: string;
  name: string;
  expected: AdSize;
  currentUrl: string | null;
  picked: Picked;
  onPick: (f: File | undefined) => void;
  onClear: () => void;
  optional?: string;
}) {
  const check = fileCheck(picked, expected);
  const [inputKey, setInputKey] = useState(0);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <span className={labelClass}>{label}</span>
        <span className="font-mono text-[0.58rem] text-fg-faint">
          {expected.width}×{expected.height} · ideal {expected.width * 2}×{expected.height * 2}
        </span>
      </div>
      <label className="group flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line-strong bg-midnight/60 p-3 transition-colors hover:border-sand/60">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-sand/10 text-sand">
          <ImagePlus size={18} aria-hidden />
        </span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="block font-semibold text-fg">
            {picked ? "Archivo seleccionado" : currentUrl ? "Reemplazar" : "Seleccionar archivo"}
          </span>
          <span className="block text-xs text-fg-faint">
            {optional ?? "JPG, PNG, WebP, GIF · máx. 2 MB"}
          </span>
        </span>
        {picked ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onClear();
              setInputKey((k) => k + 1);
            }}
            className="grid size-8 place-items-center rounded-full text-fg-faint hover:text-fg"
            aria-label="Quitar archivo"
          >
            <X size={16} />
          </button>
        ) : null}
        <input
          key={inputKey}
          type="file"
          name={name}
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          onChange={(e) => onPick(e.target.files?.[0])}
        />
      </label>
      {check ? (
        <p
          className={clsx(
            "flex items-start gap-1.5 text-xs leading-relaxed",
            !check.ok ? "text-red-600 dark:text-red-300" : check.warn ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300",
          )}
        >
          {check.ok && !check.warn ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <AlertTriangle size={14} className="mt-0.5 shrink-0" />}
          {check.text}
        </p>
      ) : null}
    </div>
  );
}

/** Así se va a ver en el sitio: el mismo marco y rótulo que usa `AdSlot`. */
function Preview({ src, size, slot, title, advertiser, excerpt }: { src: string | null; size: AdSize; slot: AdSlotId; title?: string; advertiser?: string; excerpt?: string }) {
  if (slot === "D") {
    return (
      <div className="card mx-auto w-full max-w-[22rem] overflow-hidden">
        <div className="relative aspect-video border-b border-line bg-surface">
          {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local */}
          {src ? <img src={src} alt="" className="size-full object-cover" /> : null}
          <span className="absolute left-3 top-3 rounded-full bg-midnight/80 px-2.5 py-1 font-mono text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-sand">
            Publicidad
          </span>
        </div>
        <div className="p-4">
          <div className="flex justify-between gap-3 font-mono text-[0.55rem] uppercase tracking-[0.11em]">
            <span className="text-sand">Nota patrocinada</span>
            <span className="truncate text-fg-faint">{advertiser || "Anunciante"}</span>
          </div>
          <p className="mt-3 font-display text-base font-semibold leading-tight">{title || "Título de la nota patrocinada"}</p>
          {excerpt ? <p className="mt-2 line-clamp-2 text-xs text-fg-muted">{excerpt}</p> : null}
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto w-full" style={{ maxWidth: size.width }}>
      <p className="mb-2 font-mono text-[0.58rem] uppercase tracking-[0.2em] text-fg-faint">Publicidad</p>
      <div
        className="relative grid place-items-center overflow-hidden rounded-lg bg-surface/60 ring-1 ring-line"
        style={{ aspectRatio: `${size.width} / ${size.height}` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local */}
        {src ? <img src={src} alt="" className="size-full object-cover" /> : (
          <span className="font-mono text-[0.6rem] text-fg-faint">
            {size.width}×{size.height}
          </span>
        )}
      </div>
    </div>
  );
}

export function AdBannerForm({ initial }: { initial?: AdFormInitial }) {
  const [state, formAction, pending] = useActionState<AdFormState, FormData>(saveAdBannerAction, null);
  const [slot, setSlot] = useState<AdSlotId>(initial?.slot ?? "A");
  const [advertiser, setAdvertiser] = useState(initial?.advertiser ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [excerpt, setExcerpt] = useState(initial?.excerpt ?? "");
  const [destination, setDestination] = useState(initial?.destination ?? "");
  const [startsOn, setStartsOn] = useState(initial?.startsOn ?? isoDay(0));
  const [desktop, pickDesktop, clearDesktop] = usePickedImage();
  const [mobile, pickMobile, clearMobile] = usePickedImage();
  const [removeMobile, setRemoveMobile] = useState(false);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");

  const spec = AD_SLOT_SPECS[slot];
  const slotChanged = Boolean(initial && initial.slot !== slot);
  const currentDesktop = slotChanged ? null : (initial?.imageUrl ?? null);
  const currentMobile = slotChanged || removeMobile ? null : (initial?.mobileImageUrl ?? null);

  const desktopSrc = desktop?.url ?? currentDesktop;
  const mobileSrc = spec.mobile ? (mobile?.url ?? currentMobile) : desktopSrc;
  const previewSize = previewMode === "mobile" && spec.mobile ? spec.mobile : spec.desktop;
  const previewSrc = previewMode === "mobile" ? mobileSrc : desktopSrc;

  const blockers = useMemo(() => {
    const list: string[] = [];
    const d = fileCheck(desktop, spec.desktop);
    if (d && !d.ok) list.push(d.text);
    const m = fileCheck(mobile, spec.mobile);
    if (m && !m.ok) list.push(m.text);
    return list;
  }, [desktop, mobile, spec]);

  return (
    // `onSubmit` + `startTransition` en vez de `action={…}`: con `action`, React 19
    // vacía el formulario después de enviarlo, y si el servidor rechaza la imagen
    // se perderían los archivos elegidos y lo escrito.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]"
    >
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="slot" value={slot} />
      <input type="hidden" name="removeMobile" value={removeMobile ? "1" : ""} />

      <div className="min-w-0 space-y-8">
        {/* 1. Espacio */}
        <section>
          <h2 className="font-display text-lg font-semibold">Espacio</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {AD_SLOT_IDS.map((s) => {
              const sp = AD_SLOT_SPECS[s];
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSlot(s)}
                  aria-pressed={slot === s}
                  className={clsx(
                    "rounded-2xl border p-3 text-left transition-colors",
                    slot === s ? "border-sand bg-sand/10" : "border-line hover:border-line-strong",
                  )}
                >
                  <SlotDiagram slot={s} className="rounded-md" />
                  <p className="mt-2 text-sm font-semibold">
                    {s} · {sp.name}
                  </p>
                  <p className="font-mono text-[0.58rem] text-fg-faint">
                    {sp.desktop.width}×{sp.desktop.height}
                  </p>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-sm text-fg-muted">{spec.where}</p>
        </section>

        {/* 2. Anunciante */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold">Anunciante</h2>
          <label className="flex flex-col gap-2">
            <span className={labelClass}>Anunciante</span>
            <input name="advertiser" required value={advertiser} onChange={(e) => setAdvertiser(e.target.value)} placeholder="Ferretería Los Cardones" className={inputClass} />
          </label>
          <div className="flex flex-col gap-2">
            <label htmlFor="ad-destination" className={clsx(labelClass, "flex items-center gap-1")}>
              URL de destino <InfoTip term="urlDestino" />
            </label>
            <input
              id="ad-destination"
              name="destination"
              required
              type="url"
              inputMode="url"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="https://wa.me/5493875… · https://instagram.com/…"
              aria-describedby="ad-destination-utm"
              className={inputClass}
            />
            <UtmPreview id="ad-destination-utm" destination={destination} advertiser={advertiser} slot={slot} startsOn={startsOn} />
          </div>
          {slot === "D" ? (
            <>
              <label className="flex flex-col gap-2">
                <span className={labelClass}>Título</span>
                <input name="title" required value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} placeholder="Cinco atardeceres para ver desde Cafayate" className={inputClass} />
              </label>
              <label className="flex flex-col gap-2">
                <span className={labelClass}>Bajada · opcional</span>
                <textarea name="excerpt" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} maxLength={280} rows={3} className={clsx(inputClass, "py-3")} />
              </label>
            </>
          ) : null}
        </section>

        {/* 3. Imágenes */}
        <section className="space-y-5">
          <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold">Creatividad <InfoTip term="creatividad" /></h2>
          {slotChanged ? (
            <p className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
              Cambió el espacio: la creatividad debe volver a subirse con la medida nueva.
            </p>
          ) : null}
          <FileField
            label={spec.mobile ? "Desktop" : "Pieza"}
            name="image"
            expected={spec.desktop}
            currentUrl={currentDesktop}
            picked={desktop}
            onPick={pickDesktop}
            onClear={clearDesktop}
          />
          {spec.mobile ? (
            <div className="space-y-2">
              <FileField
                label="Mobile"
                name="imageMobile"
                expected={spec.mobile}
                currentUrl={currentMobile}
                picked={mobile}
                onPick={(f) => {
                  setRemoveMobile(false);
                  pickMobile(f);
                }}
                onClear={clearMobile}
                optional="Opcional · sin esta versión no se muestra en mobile"
              />
              {currentMobile && !mobile ? (
                <button type="button" onClick={() => setRemoveMobile(true)} className="text-xs text-fg-faint underline hover:text-fg">
                  Quitar versión mobile
                </button>
              ) : null}
            </div>
          ) : null}
          <label className="flex flex-col gap-2">
            <span className={clsx(labelClass, "flex items-center gap-1")}>Texto alternativo <InfoTip term="textoAlternativo" /></span>
            <input name="alt" required defaultValue={initial?.alt} placeholder="Ferretería Los Cardones: 20 % off en pinturas" className={inputClass} />
            
          </label>
        </section>

        {/* 4. Fechas */}
        <section className="space-y-4">
          <h2 className="flex items-center gap-1.5 font-display text-lg font-semibold">Vigencia <InfoTip term="vigencia" /></h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className={labelClass}>Desde</span>
              <input name="startsOn" type="date" required value={startsOn} onChange={(e) => setStartsOn(e.target.value)} className={inputClass} />
            </label>
            <label className="flex flex-col gap-2">
              <span className={labelClass}>Hasta</span>
              <input name="endsOn" type="date" required defaultValue={initial?.endsOn ?? isoDay(30)} className={inputClass} />
            </label>
          </div>
        </section>
      </div>

      {/* Vista previa */}
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="card p-5">
          <div className="flex items-center justify-between gap-3">
            <p className={labelClass}>Vista previa</p>
            {slot !== "D" && slot !== "B" ? (
              <div className="flex rounded-full border border-line p-0.5">
                {(["desktop", "mobile"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPreviewMode(m)}
                    aria-pressed={previewMode === m}
                    className={clsx(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold",
                      previewMode === m ? "bg-sand/15 text-sand" : "text-fg-muted",
                    )}
                  >
                    {m === "desktop" ? <Laptop size={13} /> : <Smartphone size={13} />}
                    {m === "desktop" ? "Desktop" : "Mobile"}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <div
            className={clsx(
              "mt-5 rounded-xl border border-line bg-midnight p-4",
              previewMode === "mobile" && spec.mobile && "mx-auto max-w-[22rem]",
            )}
          >
            {previewMode === "mobile" && spec.mobile && !mobileSrc ? (
              <p className="py-6 text-center text-sm text-fg-faint">Sin versión mobile.</p>
            ) : (
              <Preview src={previewSrc} size={previewSize} slot={slot} title={title} advertiser={advertiser} excerpt={excerpt} />
            )}
          </div>

          {state && !state.ok && state.error ? (
            <p role="alert" className="mt-5 rounded-xl border border-red-400/40 bg-red-400/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">
              {state.error}
            </p>
          ) : null}
          {blockers.length > 0 ? (
            <p className="mt-5 text-xs text-red-600 dark:text-red-300">Revisá la creatividad.</p>
          ) : null}

          <button type="submit" disabled={pending || blockers.length > 0} className="btn btn-primary mt-5 w-full disabled:opacity-50">
            {pending ? <Loader2 size={17} className="animate-spin" aria-hidden /> : null}
            {pending ? "Guardando…" : initial ? "Guardar cambios" : "Publicar campaña"}
          </button>
        </div>
      </aside>
    </form>
  );
}

/** Debajo de la URL: cómo sale el clic. Sin texto si todavía no es una URL válida. */
function UtmPreview({ id, destination, advertiser, slot, startsOn }: { id: string; destination: string; advertiser: string; slot: AdSlotId; startsOn: string }) {
  const d = decideUtm(destination, { advertiser, slot, startsAt: `${startsOn || isoDay(0)}T12:00:00-03:00` });
  if (d.kind === "invalid") return <p id={id} className="sr-only" />;
  if (d.kind === "kept") return <p id={id} className="text-xs text-fg-faint">Con UTM propias: sale tal cual.</p>;
  if (d.kind === "skipped") return <p id={id} className="text-xs text-fg-faint">Red social: sale sin UTM.</p>;
  const query = d.url.slice(d.url.indexOf("utm_source") - 1);
  return (
    <p id={id} className="truncate font-mono text-[0.68rem] text-fg-faint" title={d.url}>
      Sale con <span className="text-sand/80">{query}</span>
    </p>
  );
}
