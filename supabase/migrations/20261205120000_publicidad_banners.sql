-- =====================================================================
-- Publicidad de Killa TV — espacios, banners y clics por día
-- Spec: docs/PUBLICIDAD-ANALITICA-SEO.md (§3–§7, §12)
--
-- ⚠ Aplicada SOLO en el stack local mientras se diseña. NO aplicar en
--   producción sin revisión: el sitio público tolera que estas tablas no
--   existan (sin tablas = sin publicidad).
--
-- Idempotente, como el resto de las migraciones del repo.
-- =====================================================================

-- ---------- espacios ---------------------------------------------------

create table if not exists public.ad_slot_settings (
  slot        text primary key check (slot in ('A', 'B', 'C', 'D', 'E')),
  mode        text not null default 'shared' check (mode in ('exclusive', 'shared')),
  max_items   smallint not null default 3 check (max_items between 1 and 6),
  updated_at  timestamptz not null default now()
);

insert into public.ad_slot_settings (slot, mode, max_items) values
  ('A', 'exclusive', 1),
  ('B', 'shared',    3),
  ('C', 'shared',    3),
  ('D', 'shared',    3),
  ('E', 'exclusive', 1)
on conflict (slot) do nothing;

-- ---------- banners ----------------------------------------------------

create table if not exists public.ad_banners (
  id                 uuid primary key default gen_random_uuid(),
  slot               text not null references public.ad_slot_settings (slot),
  advertiser_name    text not null check (char_length(btrim(advertiser_name)) between 2 and 80),
  kind               text not null default 'static' check (kind in ('static', 'gif')),
  image_path         text not null,
  image_width        integer not null check (image_width > 0),
  image_height       integer not null check (image_height > 0),
  image_path_mobile  text,
  mobile_width       integer check (mobile_width > 0),
  mobile_height      integer check (mobile_height > 0),
  alt                text not null check (char_length(btrim(alt)) >= 5),
  destination_url    text not null check (destination_url ~* '^https?://[^\s]+$'),
  -- Sólo nota patrocinada (D)
  title              text check (title is null or char_length(btrim(title)) between 5 and 140),
  excerpt            text check (excerpt is null or char_length(excerpt) <= 280),
  starts_at          timestamptz not null,
  ends_at            timestamptz not null,
  status             text not null default 'active' check (status in ('active', 'paused')),
  created_by         uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint ad_banners_dates check (ends_at > starts_at),
  constraint ad_banners_mobile_pair check (
    (image_path_mobile is null and mobile_width is null and mobile_height is null)
    or (image_path_mobile is not null and mobile_width is not null and mobile_height is not null)
  ),
  constraint ad_banners_sponsored_title check (slot <> 'D' or title is not null)
);

create index if not exists ad_banners_slot_window_idx
  on public.ad_banners (slot, ends_at) where status = 'active';

drop trigger if exists ad_banners_touch_updated_at on public.ad_banners;
create trigger ad_banners_touch_updated_at
  before update on public.ad_banners
  for each row execute function public.touch_updated_at();

-- Cupo del espacio: exclusivo = 1 banner activo a la vez; compartido = hasta
-- max_items con vigencias que se solapan. Pausados no cuentan.
create or replace function public.ad_banners_enforce_capacity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mode text;
  v_max  smallint;
  v_overlap integer;
begin
  if new.status <> 'active' then
    return new;
  end if;

  select mode, max_items into v_mode, v_max
  from public.ad_slot_settings where slot = new.slot;

  -- Bloquea el espacio para que dos altas simultáneas no pasen las dos.
  perform 1 from public.ad_slot_settings where slot = new.slot for update;

  select count(*) into v_overlap
  from public.ad_banners b
  where b.slot = new.slot
    and b.status = 'active'
    and b.id <> new.id
    and b.starts_at < new.ends_at
    and new.starts_at < b.ends_at;

  if v_mode = 'exclusive' and v_overlap > 0 then
    raise exception 'El espacio % es exclusivo y ya tiene un banner activo en esas fechas.', new.slot
      using errcode = 'P0001', hint = 'ad_slot_exclusive';
  end if;

  if v_mode = 'shared' and v_overlap >= v_max then
    raise exception 'El espacio % ya tiene % banners activos en esas fechas (máximo %).', new.slot, v_overlap, v_max
      using errcode = 'P0001', hint = 'ad_slot_full';
  end if;

  return new;
end;
$$;

drop trigger if exists ad_banners_capacity_trg on public.ad_banners;
create trigger ad_banners_capacity_trg
  before insert or update of slot, status, starts_at, ends_at on public.ad_banners
  for each row execute function public.ad_banners_enforce_capacity();

-- ---------- clics por día ---------------------------------------------

create table if not exists public.ad_click_daily (
  banner_id  uuid not null references public.ad_banners (id) on delete cascade,
  day        date not null,
  clicks     integer not null default 0 check (clicks >= 0),
  primary key (banner_id, day)
);

-- Suma un clic SÓLO si el banner está vigente y devuelve el destino.
-- Si no está vigente devuelve null (la ruta redirige a /tv sin contar).
-- security definer: el público no tiene permiso de escritura sobre la tabla.
create or replace function public.register_ad_click(p_banner uuid, p_count boolean default true)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url text;
begin
  select destination_url into v_url
  from public.ad_banners
  where id = p_banner
    and status = 'active'
    and starts_at <= now()
    and now() < ends_at;

  if v_url is null then
    return null;
  end if;

  if p_count then
    insert into public.ad_click_daily (banner_id, day, clicks)
    values (p_banner, (now() at time zone 'America/Argentina/Salta')::date, 1)
    on conflict (banner_id, day) do update set clicks = public.ad_click_daily.clicks + 1;
  end if;

  return v_url;
end;
$$;

-- ---------- privilegios (declarar Y revocar: ver supabase-privilegios) --

revoke all on public.ad_slot_settings, public.ad_banners, public.ad_click_daily from anon, authenticated;

grant select on public.ad_slot_settings to anon, authenticated;
grant select on public.ad_banners       to anon, authenticated;
grant update (mode, max_items, updated_at) on public.ad_slot_settings to authenticated;
grant insert, update, delete on public.ad_banners to authenticated;
grant select on public.ad_click_daily to authenticated;
grant all on public.ad_slot_settings, public.ad_banners, public.ad_click_daily to service_role;

revoke all on function public.register_ad_click(uuid, boolean) from public;
grant execute on function public.register_ad_click(uuid, boolean) to anon, authenticated, service_role;
revoke all on function public.ad_banners_enforce_capacity() from public, anon, authenticated;

-- ---------- RLS --------------------------------------------------------

alter table public.ad_slot_settings enable row level security;
alter table public.ad_banners       enable row level security;
alter table public.ad_click_daily   enable row level security;

drop policy if exists ad_slot_settings_read on public.ad_slot_settings;
create policy ad_slot_settings_read on public.ad_slot_settings
  for select to anon, authenticated using (true);

drop policy if exists ad_slot_settings_staff_update on public.ad_slot_settings;
create policy ad_slot_settings_staff_update on public.ad_slot_settings
  for update to authenticated
  using (public.is_editorial_staff()) with check (public.is_editorial_staff());

-- El público sólo ve banners activos que no vencieron (los programados
-- también, para que aparezcan solos aunque la página esté en caché; el
-- navegador descarta los que todavía no empezaron).
drop policy if exists ad_banners_public_read on public.ad_banners;
create policy ad_banners_public_read on public.ad_banners
  for select to anon, authenticated
  using (status = 'active' and ends_at > now());

drop policy if exists ad_banners_staff_read on public.ad_banners;
create policy ad_banners_staff_read on public.ad_banners
  for select to authenticated using (public.is_editorial_staff());

drop policy if exists ad_banners_staff_insert on public.ad_banners;
create policy ad_banners_staff_insert on public.ad_banners
  for insert to authenticated with check (public.is_editorial_staff());

drop policy if exists ad_banners_staff_update on public.ad_banners;
create policy ad_banners_staff_update on public.ad_banners
  for update to authenticated
  using (public.is_editorial_staff()) with check (public.is_editorial_staff());

drop policy if exists ad_banners_staff_delete on public.ad_banners;
create policy ad_banners_staff_delete on public.ad_banners
  for delete to authenticated using (public.is_editorial_staff());

drop policy if exists ad_click_daily_staff_read on public.ad_click_daily;
create policy ad_click_daily_staff_read on public.ad_click_daily
  for select to authenticated using (public.is_editorial_staff());

-- ---------- Storage: bucket propio para banners -----------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('killa-comercial', 'killa-comercial', true, 1048576,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists killa_comercial_read on storage.objects;
create policy killa_comercial_read on storage.objects
  for select to anon, authenticated using (bucket_id = 'killa-comercial');

drop policy if exists killa_comercial_insert on storage.objects;
create policy killa_comercial_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'killa-comercial' and public.is_editorial_staff());

drop policy if exists killa_comercial_delete on storage.objects;
create policy killa_comercial_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'killa-comercial' and public.is_editorial_staff());
