-- Despensa y compras. Solo añade tablas: no cambia las existentes ni sus datos.
-- Las reglas citadas (RN-xx) están en docs/v2/reglas-despensa-compras.md.
-- Va en una transacción: o se crea todo o nada.

begin;

create table public.wmp_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  name_normalized text not null generated always as (public.wmp_normalize_name(name)) stored,
  is_kitchen boolean not null default false, -- RN-38b
  created_at timestamptz not null default now(),
  constraint wmp_categories_name_not_blank check (name_normalized <> ''),
  constraint wmp_categories_name_unique unique (user_id, name_normalized), -- RN-37
  constraint wmp_categories_user_id_id_key unique (user_id, id)
);

create unique index wmp_categories_one_kitchen on public.wmp_categories (user_id) where is_kitchen;

create table public.wmp_products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  name_normalized text not null generated always as (public.wmp_normalize_name(name)) stored,
  category_id uuid not null,
  level text not null default 'in', -- RN-40: hay, queda poco, no hay
  ingredient_id uuid, -- RN-43c
  -- Situación en Compras durante esa semana (RN-54, RN-55) y nivel que cambió al marcar (RN-53c).
  shopping_status text,
  shopping_week date,
  level_from text,
  level_to text,
  created_at timestamptz not null default now(),
  -- RN-38a: sin cascada, una categoría con productos no se puede borrar.
  foreign key (user_id, category_id) references public.wmp_categories (user_id, id),
  -- Al borrar el ingrediente solo se pierde el enlace.
  foreign key (user_id, ingredient_id) references public.wmp_ingredients (user_id, id)
    on delete set null (ingredient_id),
  constraint wmp_products_name_not_blank check (name_normalized <> ''),
  constraint wmp_products_name_unique unique (user_id, name_normalized), -- RN-39
  constraint wmp_products_ingredient_unique unique (user_id, ingredient_id), -- RN-43c
  constraint wmp_products_level_valid check (level in ('in', 'low', 'out')),
  constraint wmp_products_shopping_valid check (
    (shopping_status is null and shopping_week is null and level_from is null)
    or (shopping_status is not null and shopping_week is not null
      and shopping_status in ('done', 'skipped') and extract(isodow from shopping_week) = 1)
  ),
  constraint wmp_products_level_change_valid check (
    (level_from is null and level_to is null)
    or (level_from is not null and level_to is not null
      and level_from in ('in', 'low', 'out') and level_to in ('in', 'low', 'out'))
  )
);

create index wmp_products_category_idx on public.wmp_products (user_id, category_id);

-- Ingredientes marcados como «ya lo tengo» en cada semana (RN-50, RN-52).
create table public.wmp_week_marks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start date not null,
  ingredient_id uuid not null,
  dish_count smallint not null, -- platos para los que alcanza (RN-60)
  level_from text,
  level_to text,
  primary key (user_id, week_start, ingredient_id),
  foreign key (user_id, week_start)
    references public.wmp_week_plans (user_id, week_start) on delete cascade,
  foreign key (user_id, ingredient_id)
    references public.wmp_ingredients (user_id, id) on delete cascade,
  constraint wmp_week_marks_dish_count_valid check (dish_count between 0 and 6),
  constraint wmp_week_marks_level_change_valid check (
    (level_from is null and level_to is null)
    or (level_from is not null and level_to is not null
      and level_from in ('in', 'low', 'out') and level_to in ('in', 'low', 'out'))
  )
);

create index wmp_week_marks_ingredient_idx on public.wmp_week_marks (user_id, ingredient_id);

-- Lo añadido a mano (RN-56).
create table public.wmp_manual_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  section text not null,
  done_week date, -- lunes de la semana en que se marcó
  created_at timestamptz not null default now(),
  constraint wmp_manual_items_name_not_blank check (btrim(name) <> ''),
  constraint wmp_manual_items_section_valid check (section in ('kitchen', 'home')),
  constraint wmp_manual_items_done_week_valid check (extract(isodow from done_week) = 1)
);

create index wmp_manual_items_user_idx on public.wmp_manual_items (user_id);

-- RG-01: cada usuario solo accede a sus datos.
alter table public.wmp_categories enable row level security;
alter table public.wmp_products enable row level security;
alter table public.wmp_week_marks enable row level security;
alter table public.wmp_manual_items enable row level security;

create policy "Solo el propietario" on public.wmp_categories for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Solo el propietario" on public.wmp_products for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Solo el propietario" on public.wmp_week_marks for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Solo el propietario" on public.wmp_manual_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on
  public.wmp_categories, public.wmp_products, public.wmp_week_marks, public.wmp_manual_items
  from anon, authenticated;

grant select, insert, update, delete on
  public.wmp_categories, public.wmp_products, public.wmp_week_marks, public.wmp_manual_items
  to authenticated;

commit;
