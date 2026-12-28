-- Menú Semanal: esquema inicial.
-- Todo lleva el prefijo wmp_ (weekly menu plan) porque el proyecto de Supabase
-- se comparte con otras apps.
-- Las reglas citadas (RG-xx / RN-xx) están en docs/reglas-negocio.md.

create extension if not exists unaccent with schema extensions;

-- RG-02: compara nombres sin mayúsculas, tildes ni espacios sobrantes.
-- unaccent no está marcada como inmutable; se fija el diccionario para poder
-- usarla en columnas generadas.
create function public.wmp_normalize_name(value text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select lower(
    extensions.unaccent(
      'extensions.unaccent'::regdictionary,
      btrim(regexp_replace(value, '\s+', ' ', 'g'))
    )
  );
$$;

-- ---------------------------------------------------------------------------
-- Tablas. Las claves foráneas incluyen user_id para que nadie pueda enlazar
-- datos de otro usuario.
-- ---------------------------------------------------------------------------

create table public.wmp_ingredients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  name_normalized text not null generated always as (public.wmp_normalize_name(name)) stored,
  created_at timestamptz not null default now(),
  constraint wmp_ingredients_name_not_blank check (name_normalized <> ''),
  constraint wmp_ingredients_name_unique unique (user_id, name_normalized), -- RN-01
  constraint wmp_ingredients_user_id_id_key unique (user_id, id)
);

create table public.wmp_dishes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  name_normalized text not null generated always as (public.wmp_normalize_name(name)) stored,
  protein text, -- RN-07
  is_active boolean not null default true, -- RN-11
  created_at timestamptz not null default now(),
  constraint wmp_dishes_name_not_blank check (name_normalized <> ''),
  constraint wmp_dishes_protein_not_blank check (btrim(protein) <> ''),
  constraint wmp_dishes_name_unique unique (user_id, name_normalized), -- RN-06
  constraint wmp_dishes_user_id_id_key unique (user_id, id)
);

create table public.wmp_dish_ingredients (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dish_id uuid not null,
  ingredient_id uuid not null,
  primary key (dish_id, ingredient_id), -- RN-08
  foreign key (user_id, dish_id) references public.wmp_dishes (user_id, id) on delete cascade,
  -- RN-05: sin cascada, un ingrediente en uso no se puede borrar.
  foreign key (user_id, ingredient_id) references public.wmp_ingredients (user_id, id)
);

create index wmp_dish_ingredients_dish_idx on public.wmp_dish_ingredients (user_id, dish_id);
create index wmp_dish_ingredients_ingredient_idx on public.wmp_dish_ingredients (user_id, ingredient_id);

-- Una semana sin plan no tiene fila (RN-17).
create table public.wmp_week_plans (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start date not null,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  primary key (user_id, week_start),
  constraint wmp_week_plans_starts_on_monday check (extract(isodow from week_start) = 1), -- RN-13
  constraint wmp_week_plans_status_valid check (status in ('draft', 'accepted'))
);

create table public.wmp_plan_days (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start date not null,
  day_index smallint not null, -- 0 = lunes … 5 = sábado
  date date not null generated always as (week_start + day_index) stored, -- RN-26
  dish_id uuid,
  -- Copia del nombre al cocinarlo (RN-27). Si tiene valor, el día está cocinado.
  cooked_dish_name text,
  primary key (user_id, week_start, day_index),
  foreign key (user_id, week_start)
    references public.wmp_week_plans (user_id, week_start) on delete cascade,
  foreign key (user_id, dish_id) references public.wmp_dishes (user_id, id),
  constraint wmp_plan_days_day_index_valid check (day_index between 0 and 5),
  constraint wmp_plan_days_cooked_has_dish check (cooked_dish_name is null or dish_id is not null),
  -- RN-16. Se comprueba al final de cada operación, para poder intercambiar
  -- los platos de dos días con un solo upsert (RN-20).
  constraint wmp_plan_days_dish_unique_in_week
    unique (user_id, week_start, dish_id) deferrable initially immediate
);

create index wmp_plan_days_dish_idx on public.wmp_plan_days (user_id, dish_id);
create index wmp_plan_days_history_idx on public.wmp_plan_days (user_id, date desc)
  where cooked_dish_name is not null;

create table public.wmp_user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  exclusion_weeks smallint not null default 2, -- RN-30
  constraint wmp_user_settings_exclusion_weeks_valid check (exclusion_weeks between 1 and 4)
);

-- RN-12: última vez que se cocinó cada plato. Con security_invoker, la vista
-- respeta la RLS de quien consulta.
create view public.wmp_dish_last_cooked
with (security_invoker = true) as
  select user_id, dish_id, max(date) as last_cooked
  from public.wmp_plan_days
  where cooked_dish_name is not null
  group by user_id, dish_id;

-- ---------------------------------------------------------------------------
-- RG-01: cada usuario solo accede a sus datos.
-- ---------------------------------------------------------------------------

alter table public.wmp_ingredients enable row level security;
alter table public.wmp_dishes enable row level security;
alter table public.wmp_dish_ingredients enable row level security;
alter table public.wmp_week_plans enable row level security;
alter table public.wmp_plan_days enable row level security;
alter table public.wmp_user_settings enable row level security;

create policy "Solo el propietario" on public.wmp_ingredients for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Solo el propietario" on public.wmp_dishes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Solo el propietario" on public.wmp_dish_ingredients for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Solo el propietario" on public.wmp_week_plans for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Solo el propietario" on public.wmp_plan_days for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Solo el propietario" on public.wmp_user_settings for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Permisos: nada sin sesión, y con sesión solo lo que la app necesita.
revoke all on
  public.wmp_ingredients, public.wmp_dishes, public.wmp_dish_ingredients,
  public.wmp_week_plans, public.wmp_plan_days, public.wmp_user_settings, public.wmp_dish_last_cooked
  from anon, authenticated;

grant select, insert, update, delete on public.wmp_ingredients to authenticated;
grant select, insert, update on public.wmp_dishes to authenticated; -- RN-09: no se eliminan
grant select, insert, delete on public.wmp_dish_ingredients to authenticated;
grant select, insert, update on public.wmp_week_plans to authenticated;
grant select, insert, update on public.wmp_plan_days to authenticated;
grant select, insert, update on public.wmp_user_settings to authenticated;
grant select on public.wmp_dish_last_cooked to authenticated;

revoke execute on function public.wmp_normalize_name(text) from public, anon;
grant execute on function public.wmp_normalize_name(text) to authenticated;
