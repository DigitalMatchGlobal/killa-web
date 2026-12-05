"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireEditorialStaff } from "@/lib/editorial/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { processAdImage, type ProcessedAdImage } from "./image";
import { getPanelAd } from "./panel";
import { ADS_BUCKET } from "./queries";
import { AD_SLOT_IDS, AD_SLOT_SPECS, type AdSlotId } from "./types";

/**
 * Mutaciones del panel de Publicidad. Mismas reglas que las de noticias
 * (`lib/editorial/actions.ts`): exigen staff, re-validan con Zod, escriben con
 * la sesión del usuario (la RLS decide) y devuelven mensajes en castellano.
 */

export type AdFormState = { ok: boolean; error?: string; issues?: string[] } | null;

const ADS_PANEL_PATH = "/tv/panel/comercial";

function str(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function file(formData: FormData, key: string): File | null {
  const v = formData.get(key);
  return v instanceof File && v.size > 0 ? v : null;
}

/** `YYYY-MM-DD` del formulario → instante en hora de Salta (UTC-3). */
function dayStart(value: string) {
  return new Date(`${value}T00:00:00-03:00`).toISOString();
}
function dayEnd(value: string) {
  return new Date(`${value}T23:59:59-03:00`).toISOString();
}

const bannerSchema = z
  .object({
    slot: z.enum(AD_SLOT_IDS, { error: "Falta el espacio." }),
    advertiser: z.string().min(2, "Falta el anunciante.").max(80, "El nombre del anunciante es muy largo."),
    destination: z
      .string()
      .min(1, "Falta la URL de destino.")
      .refine((v) => {
        try {
          const u = new URL(v);
          return u.protocol === "https:" || u.protocol === "http:";
        } catch {
          return false;
        }
      }, "La URL debe empezar con https://."),
    alt: z.string().min(5, "Falta el texto alternativo."),
    startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Falta la fecha de inicio."),
    endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Falta la fecha de fin."),
    title: z.string().max(140, "El título es muy largo.").optional(),
    excerpt: z.string().max(280, "La bajada es muy larga.").optional(),
  })
  .refine((v) => v.endsOn >= v.startsOn, { message: "La fecha de fin es anterior a la de inicio.", path: ["endsOn"] })
  .refine((v) => v.slot !== "D" || (v.title && v.title.length >= 5), { message: "Falta el título.", path: ["title"] });

function readBanner(formData: FormData) {
  return bannerSchema.safeParse({
    slot: str(formData, "slot"),
    advertiser: str(formData, "advertiser"),
    destination: str(formData, "destination"),
    alt: str(formData, "alt"),
    startsOn: str(formData, "startsOn"),
    endsOn: str(formData, "endsOn"),
    title: str(formData, "title") || undefined,
    excerpt: str(formData, "excerpt") || undefined,
  });
}

async function upload(slot: AdSlotId, image: ProcessedAdImage) {
  const supabase = await createSupabaseServerClient();
  const path = `${slot}/${randomUUID()}.${image.extension}`;
  const { error } = await supabase.storage.from(ADS_BUCKET).upload(path, image.bytes, {
    contentType: image.mime,
    cacheControl: "31536000",
    upsert: false,
  });
  return error ? null : path;
}

async function removeFiles(paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => Boolean(p));
  if (list.length === 0) return;
  const supabase = await createSupabaseServerClient();
  await supabase.storage.from(ADS_BUCKET).remove(list);
}

function dbError(message: string | undefined): string {
  if (!message) return "No se pudo guardar la campaña.";
  // Mensajes del trigger de cupo (ya vienen en castellano).
  if (message.includes("exclusivo") || message.includes("máximo")) return message;
  if (message.includes("row-level security")) return "Sin permisos para gestionar publicidad.";
  return "No se pudo guardar la campaña.";
}

function revalidatePublic() {
  revalidatePath("/tv");
  revalidatePath("/tv/noticias/[slug]", "page");
  revalidatePath(ADS_PANEL_PATH);
}

export async function saveAdBannerAction(_prev: AdFormState, formData: FormData): Promise<AdFormState> {
  const profile = await requireEditorialStaff();
  const id = str(formData, "id") || null;

  const parsed = readBanner(formData);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message, issues: parsed.error.issues.map((i) => i.message) };
  }
  const v = parsed.data;
  const spec = AD_SLOT_SPECS[v.slot];
  const existing = id ? await getPanelAd(id) : null;
  if (id && !existing) return { ok: false, error: "La campaña no existe." };
  const slotChanged = existing && existing.slot !== v.slot;

  // --- imágenes: nuevas si vienen; si cambió el espacio, hay que volver a subirlas.
  const desktopFile = file(formData, "image");
  const mobileFile = file(formData, "imageMobile");
  const removeMobile = str(formData, "removeMobile") === "1";

  if (!existing && !desktopFile) return { ok: false, error: "Falta la creatividad." };
  if (slotChanged && !desktopFile) {
    return { ok: false, error: `Cambió el espacio: falta la creatividad para «${spec.name}».` };
  }

  let desktop: ProcessedAdImage | null = null;
  if (desktopFile) {
    const r = await processAdImage(new Uint8Array(await desktopFile.arrayBuffer()), spec.desktop, spec.mobile ? "Creatividad desktop" : "Creatividad");
    if (!r.ok) return { ok: false, error: r.error };
    desktop = r.image;
  }

  let mobile: ProcessedAdImage | null = null;
  if (mobileFile && spec.mobile) {
    const r = await processAdImage(new Uint8Array(await mobileFile.arrayBuffer()), spec.mobile, "Creatividad mobile");
    if (!r.ok) return { ok: false, error: r.error };
    mobile = r.image;
  }

  const newDesktopPath = desktop ? await upload(v.slot, desktop) : null;
  if (desktop && !newDesktopPath) return { ok: false, error: "Error al subir la creatividad." };
  const newMobilePath = mobile ? await upload(v.slot, mobile) : null;
  if (mobile && !newMobilePath) {
    await removeFiles([newDesktopPath]);
    return { ok: false, error: "Error al subir la creatividad mobile." };
  }

  const keepMobile = spec.mobile && !removeMobile && !slotChanged && existing?.image_path_mobile;
  const row = {
    slot: v.slot,
    advertiser_name: v.advertiser,
    destination_url: v.destination,
    alt: v.alt,
    starts_at: dayStart(v.startsOn),
    ends_at: dayEnd(v.endsOn),
    title: v.slot === "D" ? (v.title ?? null) : null,
    excerpt: v.slot === "D" ? (v.excerpt ?? null) : null,
    ...(desktop
      ? { image_path: newDesktopPath, image_width: desktop.width, image_height: desktop.height, kind: desktop.kind }
      : {}),
    ...(mobile
      ? { image_path_mobile: newMobilePath, mobile_width: mobile.width, mobile_height: mobile.height }
      : keepMobile
        ? {}
        : { image_path_mobile: null, mobile_width: null, mobile_height: null }),
  };

  const supabase = await createSupabaseServerClient();
  const { error } = existing
    ? await supabase.from("ad_banners").update(row).eq("id", existing.id)
    : await supabase.from("ad_banners").insert({ ...row, status: "active", created_by: profile.id });

  if (error) {
    await removeFiles([newDesktopPath, newMobilePath]);
    return { ok: false, error: dbError(error.message) };
  }

  // Las imágenes reemplazadas se borran (nombres inmutables: nunca se pisan).
  if (existing) {
    await removeFiles([
      desktop ? existing.image_path : null,
      mobile || !keepMobile ? existing.image_path_mobile : null,
    ]);
  }

  revalidatePublic();
  redirect(`${ADS_PANEL_PATH}?vista=avisos&guardado=1`);
}

export async function setAdStatusAction(formData: FormData) {
  await requireEditorialStaff();
  const id = str(formData, "id");
  const status = str(formData, "status") === "paused" ? "paused" : "active";
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("ad_banners").update({ status }).eq("id", id);
  revalidatePublic();
  redirect(error ? `${ADS_PANEL_PATH}?vista=avisos&error=${encodeURIComponent(dbError(error.message))}` : `${ADS_PANEL_PATH}?vista=avisos`);
}

export async function deleteAdBannerAction(formData: FormData) {
  await requireEditorialStaff();
  const id = str(formData, "id");
  const existing = await getPanelAd(id);
  if (existing) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("ad_banners").delete().eq("id", id);
    if (!error) await removeFiles([existing.image_path, existing.image_path_mobile]);
  }
  revalidatePublic();
  redirect(`${ADS_PANEL_PATH}?vista=avisos`);
}

export async function saveSlotSettingAction(formData: FormData) {
  await requireEditorialStaff();
  const slot = str(formData, "slot");
  if (!(AD_SLOT_IDS as readonly string[]).includes(slot)) redirect(ADS_PANEL_PATH);
  const mode = str(formData, "mode") === "exclusive" ? "exclusive" : "shared";
  const max = Math.min(6, Math.max(1, Number(str(formData, "max_items")) || 3));
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("ad_slot_settings")
    .update({ mode, max_items: mode === "exclusive" ? 1 : max, updated_at: new Date().toISOString() })
    .eq("slot", slot);
  redirect(`${ADS_PANEL_PATH}?vista=espacios`);
}
