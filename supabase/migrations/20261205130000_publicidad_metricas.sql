-- =====================================================================
-- Publicidad de Killa TV — métricas: vistas y clics por hora, dispositivo
-- y página. Reemplaza a `ad_click_daily` (que sólo contaba clics por día).
--
-- Revisada para producción el 2026-12-05 (PR #14), junto con 20261205120000.
--
-- Qué se guarda: CONTADORES agregados por banner × día × hora × dispositivo ×
-- página. Ni IP, ni identificador de visitante, ni cookies: no hay datos
-- personales, así que no hace falta aviso de cookies por esto.
--
-- "Vista" = el banner estuvo al menos 50 % visible durante 1 segundo
-- (criterio estándar de la industria, IAB/MRC). Se cuenta en el navegador.
-- =====================================================================

create table if not exists public.ad_stats_hourly (
  banner_id  uuid not null references public.ad_banners (id) on delete cascade,
  day        date not null,
  hour       smallint not null check (hour between 0 and 23),
  device     text not null check (device in ('mobile', 'desktop')),
  page       text not null check (page in ('home', 'article', 'other')),
  views      integer not null default 0 check (views >= 0),
  clicks     integer not null default 0 check (clicks >= 0),
  primary key (banner_id, day, hour, device, page)
);

create index if not exists ad_stats_hourly_day_idx on public.ad_stats_hourly (day);

-- Si existía la tabla vieja, se migra lo que tenga y se descarta.
do $$
begin
  if to_regclass('public.ad_click_daily') is not null then
    insert into public.ad_stats_hourly (banner_id, day, hour, device, page, clicks)
    select banner_id, day, 12, 'mobile', 'home', clicks from public.ad_click_daily
    on conflict do nothing;
    drop table public.ad_click_daily;
  end if;
end $$;

drop function if exists public.register_ad_click(uuid, boolean);

create or replace function public.ad_local_now()
returns timestamp language sql stable as $$
  select now() at time zone 'America/Argentina/Salta'
$$;

-- Clic: suma 1 sólo si el banner está vigente; devuelve el destino (o null).
create or replace function public.register_ad_click(
  p_banner uuid,
  p_count  boolean default true,
  p_device text default 'mobile',
  p_page   text default 'other'
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url text;
  v_now timestamp := public.ad_local_now();
begin
  select destination_url into v_url
  from public.ad_banners
  where id = p_banner and status = 'active' and starts_at <= now() and now() < ends_at;

  if v_url is null then return null; end if;

  if p_count then
    insert into public.ad_stats_hourly (banner_id, day, hour, device, page, clicks)
    values (
      p_banner, v_now::date, extract(hour from v_now)::smallint,
      case when p_device = 'desktop' then 'desktop' else 'mobile' end,
      case when p_page in ('home', 'article') then p_page else 'other' end,
      1
    )
    on conflict (banner_id, day, hour, device, page)
    do update set clicks = public.ad_stats_hourly.clicks + 1;
  end if;

  return v_url;
end;
$$;

-- Vistas en lote (el navegador junta varias y las manda juntas).
-- p_items: [{"b": "<uuid>", "p": "home"}, …] — máximo 20 por llamada.
create or replace function public.register_ad_views(p_items jsonb, p_device text default 'mobile')
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamp := public.ad_local_now();
  v_count integer := 0;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 20 then
    return 0;
  end if;

  with items as (
    select (i->>'b')::uuid as banner_id,
           case when i->>'p' in ('home', 'article') then i->>'p' else 'other' end as page
    from jsonb_array_elements(p_items) i
    where (i->>'b') ~* '^[0-9a-f-]{36}$'
  ),
  valid as (
    select it.banner_id, it.page, count(*)::int as n
    from items it
    join public.ad_banners b on b.id = it.banner_id
    where b.status = 'active' and b.starts_at <= now() and now() < b.ends_at
    group by 1, 2
  ),
  ins as (
    insert into public.ad_stats_hourly (banner_id, day, hour, device, page, views)
    select banner_id, v_now::date, extract(hour from v_now)::smallint,
           case when p_device = 'desktop' then 'desktop' else 'mobile' end, page, n
    from valid
    on conflict (banner_id, day, hour, device, page)
    do update set views = public.ad_stats_hourly.views + excluded.views
    returning 1
  )
  select count(*) into v_count from ins;
  return v_count;
end;
$$;

-- ---------- lecturas agregadas para el panel (security invoker: RLS) ----

create or replace function public.ad_stats_daily(p_from date, p_to date)
returns table (day date, banner_id uuid, views bigint, clicks bigint)
language sql stable security invoker set search_path = public as $$
  select s.day, s.banner_id, sum(s.views), sum(s.clicks)
  from public.ad_stats_hourly s
  where s.day between p_from and p_to
  group by 1, 2
$$;

create or replace function public.ad_stats_heatmap(p_from date, p_to date)
returns table (dow smallint, hour smallint, views bigint, clicks bigint)
language sql stable security invoker set search_path = public as $$
  select extract(isodow from s.day)::smallint, s.hour, sum(s.views), sum(s.clicks)
  from public.ad_stats_hourly s
  where s.day between p_from and p_to
  group by 1, 2
$$;

create or replace function public.ad_stats_breakdown(p_from date, p_to date)
returns table (banner_id uuid, device text, page text, views bigint, clicks bigint)
language sql stable security invoker set search_path = public as $$
  select s.banner_id, s.device, s.page, sum(s.views), sum(s.clicks)
  from public.ad_stats_hourly s
  where s.day between p_from and p_to
  group by 1, 2, 3
$$;

-- ---------- privilegios y RLS ----------------------------------------

revoke all on public.ad_stats_hourly from anon, authenticated;
grant select on public.ad_stats_hourly to authenticated;
grant all on public.ad_stats_hourly to service_role;

alter table public.ad_stats_hourly enable row level security;
drop policy if exists ad_stats_hourly_staff_read on public.ad_stats_hourly;
create policy ad_stats_hourly_staff_read on public.ad_stats_hourly
  for select to authenticated using (public.is_editorial_staff());

revoke all on function public.register_ad_click(uuid, boolean, text, text) from public;
revoke all on function public.register_ad_views(jsonb, text) from public;
grant execute on function public.register_ad_click(uuid, boolean, text, text) to anon, authenticated, service_role;
grant execute on function public.register_ad_views(jsonb, text) to anon, authenticated, service_role;

revoke all on function public.ad_stats_daily(date, date)     from public, anon;
revoke all on function public.ad_stats_heatmap(date, date)   from public, anon;
revoke all on function public.ad_stats_breakdown(date, date) from public, anon;
grant execute on function public.ad_stats_daily(date, date)     to authenticated, service_role;
grant execute on function public.ad_stats_heatmap(date, date)   to authenticated, service_role;
grant execute on function public.ad_stats_breakdown(date, date) to authenticated, service_role;
