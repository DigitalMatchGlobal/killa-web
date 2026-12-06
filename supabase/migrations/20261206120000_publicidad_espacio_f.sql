-- =====================================================================
-- Publicidad de Killa TV — espacio F «Dentro de la nota»
-- Spec: docs/PUBLICIDAD-ANALITICA-SEO.md §3
--
-- 300×250 entre los párrafos de la nota (después del 3.º y, en notas largas,
-- del 8.º). Compartido: hasta 3 anunciantes rotan.
--
-- Idempotente: se puede correr más de una vez.
-- =====================================================================

alter table public.ad_slot_settings
  drop constraint if exists ad_slot_settings_slot_check;

alter table public.ad_slot_settings
  add constraint ad_slot_settings_slot_check
  check (slot in ('A', 'B', 'C', 'D', 'E', 'F'));

insert into public.ad_slot_settings (slot, mode, max_items) values
  ('F', 'shared', 3)
on conflict (slot) do nothing;
