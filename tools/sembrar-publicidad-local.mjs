// Carga avisos y MÉTRICAS DE MUESTRA en el stack LOCAL de Supabase (nunca en producción).
// Uso: node tools/sembrar-publicidad-local.mjs
//
// - Campañas pasadas (vencidas), activas y programadas, para ver el calendario de ocupación.
// - 90 días de vistas y clics con un patrón creíble: picos al mediodía y a la noche,
//   ~72 % celular, fin de semana algo más alto y crecimiento sostenido.
// Todo lo que se carga es inventado y cada imagen dice "AVISO DE MUESTRA".
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import sharp from "sharp";

const env = Object.fromEntries(
  execSync("supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
    .split("\n").filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);
const URL_ = env.API_URL, KEY = env.SERVICE_ROLE_KEY;
if (!URL_?.startsWith("http://127.0.0.1")) throw new Error("Sólo corre contra el stack local.");
const projectId = readFileSync(new URL("../supabase/config.toml", import.meta.url), "utf8").match(/project_id\s*=\s*"([^"]+)"/)[1];
const DB = `supabase_db_${projectId}`;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}` };
const day = 86400000;
const iso = (d) => new Date(Date.now() + d * day).toISOString();

const F = "font-family=\"Sora, 'Helvetica Neue', Arial, sans-serif\"";
const B = "font-family=\"Inter, 'Helvetica Neue', Arial, sans-serif\"";
/** Banner genérico para anunciantes sin SVG propio. */
function genericSvg(w, h, { bg1, bg2, fg, title, sub, cta }) {
  const wide = w / h > 2.5, tall = h > w * 1.5;
  const ts = wide ? (h > 95 ? 22 : 28) : tall ? 40 : w > 900 ? 64 : 30;
  const tx = wide ? 24 : w / 2, anchor = wide ? "start" : "middle";
  const ty = wide ? h * 0.48 : tall ? h * 0.42 : h * 0.45;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  <text x="${tx}" y="${ty}" ${F} font-size="${ts}" font-weight="800" fill="${fg}" text-anchor="${anchor}">${title}</text>
  <text x="${tx}" y="${ty + ts * 0.9}" ${B} font-size="${Math.max(11, ts * 0.45)}" fill="${fg}" fill-opacity="0.8" text-anchor="${anchor}">${sub}</text>
  ${cta && !wide ? `<rect x="${w / 2 - 80}" y="${h - 60}" width="160" height="36" rx="18" fill="${fg}"/><text x="${w / 2}" y="${h - 37}" ${F} font-size="14" font-weight="700" fill="${bg1}" text-anchor="middle">${cta}</text>` : ""}
  <text x="${w - 8}" y="${h - 6}" font-family="monospace" font-size="${w > 900 ? 16 : 8}" fill="${fg}" fill-opacity="0.45" text-anchor="end">AVISO DE MUESTRA</text>
</svg>`;
}

async function up(slot, source, width, height) {
  const svg = typeof source === "string" ? readFileSync(new URL(`./publicidad-muestra/${source}`, import.meta.url)) : Buffer.from(genericSvg(width / 2, height / 2, source));
  const out = await sharp(svg, { density: 192 }).resize({ width }).webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
  const path = `${slot}/${randomUUID()}.webp`;
  const r = await fetch(`${URL_}/storage/v1/object/killa-comercial/${path}`, {
    method: "POST", headers: { ...H, "Content-Type": "image/webp", "cache-control": "max-age=31536000" }, body: out.data,
  });
  if (!r.ok) throw new Error(`subida: ${r.status} ${await r.text()}`);
  return { path, w: out.info.width, h: out.info.height };
}

const super_ = { bg1: "#b3121b", bg2: "#e8412b", fg: "#fff7e6", title: "Súper Don Pepe", sub: "Ofertas de la semana · Cafayate", cta: "Ver ofertas" };
const gym = { bg1: "#111827", bg2: "#374151", fg: "#a3e635", title: "Cerro Fit", sub: "Gimnasio · San Carlos", cta: "Primera clase gratis" };
const festi = { bg1: "#4c1d95", bg2: "#db2777", fg: "#fff", title: "Festi San Carlos 2027", sub: "Enero · Entradas anticipadas", cta: "Comprar" };
const cachi = { bg1: "#065f46", bg2: "#10b981", fg: "#ecfdf5", title: "Descubrí Cachi", sub: "Turismo rural · Valles Calchaquíes", cta: "" };
const farmacia = { bg1: "#0b6b3a", bg2: "#14a35a", fg: "#ffffff", title: "Farmacia del Valle", sub: "Abierta 24 h · Cafayate", cta: "Llamar ahora" };

const ads = [
  { slot: "A", adv: "Hostería Valle Alto", d: ["hosteria-970x90.svg", 1940, 180], m: ["hosteria-320x100.svg", 640, 200], alt: "Hostería Valle Alto, Cafayate: habitaciones con vista a los cerros.", url: "https://example.com/hosteria", s: -85, e: 20 },
  { slot: "A", adv: "Súper Don Pepe", d: [super_, 1940, 180], m: [super_, 640, 200], alt: "Súper Don Pepe: ofertas de la semana en Cafayate.", url: "https://example.com/super", s: 21, e: 55 },
  { slot: "B", adv: "Killa Fibra", d: ["killa-fibra-300x250.svg", 600, 500], alt: "Killa Fibra: internet para todo el Valle.", url: "https://killa.com.ar", s: -85, e: 30 },
  { slot: "B", adv: "Farmacia del Valle", d: [farmacia, 600, 500], alt: "Farmacia del Valle: abierta las 24 horas en Cafayate.", url: "https://example.com/farmacia", s: -40, e: 45 },
  { slot: "C", adv: "Cerro Fit", d: [gym, 1940, 180], m: [gym, 640, 200], alt: "Cerro Fit: primera clase gratis.", url: "https://example.com/gym", s: -90, e: -61 },
  { slot: "C", adv: "Ferretería Los Cardones", d: ["ferreteria-970x90.svg", 1940, 180], m: ["ferreteria-320x100.svg", 640, 200], alt: "Ferretería Los Cardones: 20 % de descuento en pinturas.", url: "https://example.com/ferreteria", s: -60, e: 4 },
  { slot: "C", adv: "Bodega Piedra Lunar", d: ["bodega-970x90.svg", 1940, 180], m: ["bodega-320x100.svg", 640, 200], alt: "Bodega Piedra Lunar: torrontés de altura.", url: "https://example.com/bodega", s: -30, e: 40 },
  { slot: "C", adv: "Festi San Carlos", d: [festi, 1940, 180], m: [festi, 640, 200], alt: "Festi San Carlos 2027: entradas anticipadas.", url: "https://example.com/festi", s: 10, e: 35 },
  { slot: "D", adv: "Turismo Cachi", d: [cachi, 1200, 675], alt: "Paisaje de Cachi.", url: "https://example.com/cachi", s: -80, e: -25, title: "Tres caminatas para conocer Cachi en un fin de semana", excerpt: "Rutas cortas, miradores y dónde comer." },
  { slot: "D", adv: "Hostería Valle Alto", d: ["nota-hosteria-1200x675.svg", 1200, 675], alt: "Atardecer sobre los cerros de Cafayate.", url: "https://example.com/hosteria", s: -20, e: 28, title: "Cinco atardeceres para ver desde Cafayate este verano", excerpt: "Miradores, horarios y cómo llegar: una guía para aprovechar la mejor hora del Valle." },
  { slot: "E", adv: "Killa Fibra", d: ["killa-fibra-300x600.svg", 600, 1200], m: ["killa-fibra-300x250.svg", 600, 500], alt: "Killa Fibra: 600 Mb para Cafayate, San Carlos, Cachi y Santa María.", url: "https://killa.com.ar", s: -85, e: 30 },
];

const del = await fetch(`${URL_}/rest/v1/ad_banners?advertiser_name=neq.__`, { method: "DELETE", headers: H });
if (!del.ok) throw new Error(`limpiar: ${await del.text()}`);

for (const a of ads) {
  const d = await up(a.slot, ...a.d);
  const m = a.m ? await up(a.slot, ...a.m) : null;
  const row = {
    slot: a.slot, advertiser_name: a.adv, kind: "static",
    image_path: d.path, image_width: d.w, image_height: d.h,
    image_path_mobile: m?.path ?? null, mobile_width: m?.w ?? null, mobile_height: m?.h ?? null,
    alt: a.alt, destination_url: a.url, starts_at: iso(a.s), ends_at: iso(a.e),
    title: a.title ?? null, excerpt: a.excerpt ?? null,
  };
  const r = await fetch(`${URL_}/rest/v1/ad_banners`, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify(row) });
  if (!r.ok) throw new Error(`${a.adv}: ${await r.text()}`);
  console.log(`✓ ${a.slot} · ${a.adv}`);
}

// ---- 90 días de métricas, generadas en la base (rápido y sin miles de requests).
const sql = `
delete from public.ad_stats_hourly;
with
  slot_cfg(slot, base, ctr, page) as (values
    ('A', 950, 0.0095, 'home'), ('B', 620, 0.0140, 'home'), ('C', 560, 0.0060, 'home'),
    ('D', 480, 0.0210, 'home'), ('E', 1150, 0.0080, 'article')),
  hours(h, w) as (select h, (array[.010,.006,.004,.003,.003,.006,.016,.034,.048,.050,.046,.048,
                                     .060,.064,.050,.040,.038,.042,.050,.060,.072,.080,.066,.034])[h+1] from generate_series(0,23) h),
  devices(device, share, ctr_mult) as (values ('mobile', 0.72, 1.15), ('desktop', 0.28, 0.8)),
  days as (select (current_date - g)::date as day, g from generate_series(0, 89) g),
  active as (
    select b.id, b.slot, d.day, d.g
    from public.ad_banners b join days d
      on d.day between (b.starts_at at time zone 'America/Argentina/Salta')::date
                   and least((b.ends_at at time zone 'America/Argentina/Salta')::date, current_date)),
  shared as (select slot, day, count(*) n from active group by 1, 2),
  rows as (
    select a.id, a.day, h.h, dv.device, c.page,
      c.base
        * (0.62 + 0.38 * (89 - a.g) / 89.0)                                   -- crecimiento
        * (case extract(isodow from a.day) when 6 then 1.18 when 7 then 1.25 when 1 then 0.9 else 1 end)
        * h.w * dv.share / s.n
        * (0.8 + random() * 0.4) as v,
      c.ctr * dv.ctr_mult as ctr
    from active a
    join slot_cfg c on c.slot = a.slot
    join shared s on s.slot = a.slot and s.day = a.day
    cross join hours h cross join devices dv
    where not (a.day = current_date and h.h > extract(hour from now() at time zone 'America/Argentina/Salta'))
  )
insert into public.ad_stats_hourly (banner_id, day, hour, device, page, views, clicks)
select id, day, h, device, page, round(v)::int,
       greatest(0, round(v * ctr * (0.5 + random()) + (case when random() < v * ctr - floor(v * ctr) then 1 else 0 end) - 0.5))::int
from rows where round(v) > 0;
select count(*) as filas, sum(views) as vistas, sum(clicks) as clics from public.ad_stats_hourly;
`;
const out = execSync(`docker exec -i ${DB} psql -U postgres -d postgres -At -v ON_ERROR_STOP=1`, { input: sql, encoding: "utf8" });
console.log(`métricas: ${out.trim().split("\n").pop()}`);
