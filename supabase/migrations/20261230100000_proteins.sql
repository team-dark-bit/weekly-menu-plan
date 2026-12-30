-- Proteínas con lista propia (RN-07, RN-64 a RN-66). Conserva los datos: crea la lista
-- con las proteínas que ya usan los platos y enlaza cada plato con la suya.
-- Va en una transacción: o se hace todo o nada.

begin;

create table public.wmp_proteins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  name_normalized text not null generated always as (public.wmp_normalize_name(name)) stored,
  created_at timestamptz not null default now(),
  constraint wmp_proteins_name_not_blank check (name_normalized <> ''),
  constraint wmp_proteins_name_unique unique (user_id, name_normalized), -- RN-64
  constraint wmp_proteins_user_id_id_key unique (user_id, id)
);

alter table public.wmp_dishes
  add column protein_id uuid,
  -- RN-65: sin cascada, una proteína en uso no se puede borrar.
  add constraint wmp_dishes_protein_fkey
    foreign key (user_id, protein_id) references public.wmp_proteins (user_id, id);

create index wmp_dishes_protein_idx on public.wmp_dishes (user_id, protein_id);

-- Si un nombre está escrito de varias formas («Pollo», «pollo»), queda la más usada.
insert into public.wmp_proteins (user_id, name)
select distinct on (user_id, public.wmp_normalize_name(protein)) user_id, btrim(protein)
from public.wmp_dishes
where protein is not null
group by user_id, btrim(protein), public.wmp_normalize_name(protein)
order by user_id, public.wmp_normalize_name(protein), count(*) desc, btrim(protein);

update public.wmp_dishes as dish
set protein_id = protein.id
from public.wmp_proteins as protein
where protein.user_id = dish.user_id
  and protein.name_normalized = public.wmp_normalize_name(dish.protein);

comment on column public.wmp_dishes.protein is
  'Sin uso desde que existe protein_id. Se conserva como respaldo; se borrará más adelante.';

-- RG-01: cada usuario solo accede a sus datos.
alter table public.wmp_proteins enable row level security;

create policy "Solo el propietario" on public.wmp_proteins for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.wmp_proteins from anon, authenticated;
grant select, insert, update, delete on public.wmp_proteins to authenticated;

alter publication supabase_realtime add table public.wmp_proteins;

-- La copia de seguridad pasa a la versión 2: incluye las proteínas y el enlace de cada plato.
create or replace function public.wmp_export_backup()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'app', 'menu-semanal',
    'version', 2,
    'fecha', now(),
    'tablas', jsonb_build_object(
      'wmp_ingredients', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' - 'name_normalized'), '[]')
        from public.wmp_ingredients as t where t.user_id = (select auth.uid())),
      'wmp_proteins', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' - 'name_normalized'), '[]')
        from public.wmp_proteins as t where t.user_id = (select auth.uid())),
      'wmp_dishes', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' - 'name_normalized' - 'protein'), '[]')
        from public.wmp_dishes as t where t.user_id = (select auth.uid())),
      'wmp_dish_ingredients', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]')
        from public.wmp_dish_ingredients as t where t.user_id = (select auth.uid())),
      'wmp_week_plans', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]')
        from public.wmp_week_plans as t where t.user_id = (select auth.uid())),
      'wmp_plan_days', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' - 'date'), '[]')
        from public.wmp_plan_days as t where t.user_id = (select auth.uid())),
      'wmp_user_settings', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]')
        from public.wmp_user_settings as t where t.user_id = (select auth.uid())),
      'wmp_categories', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' - 'name_normalized'), '[]')
        from public.wmp_categories as t where t.user_id = (select auth.uid())),
      'wmp_products', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' - 'name_normalized'), '[]')
        from public.wmp_products as t where t.user_id = (select auth.uid())),
      'wmp_week_marks', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]')
        from public.wmp_week_marks as t where t.user_id = (select auth.uid())),
      'wmp_manual_items', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id'), '[]')
        from public.wmp_manual_items as t where t.user_id = (select auth.uid()))
    )
  );
$$;

commit;
