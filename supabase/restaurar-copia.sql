-- Restaura una copia hecha con «Descargar copia» (Ajustes).
--
-- ATENCIÓN: REEMPLAZA todos los datos de ese usuario por los de la copia. Lo que se
-- haya cambiado después de la copia se pierde: descarga antes una copia de lo actual.
--
-- No es una migración: se ejecuta a mano en el SQL Editor. Allí, no en este archivo:
--   1. en owner_email, pon el correo de tu usuario;
--   2. en backup_text, pega todo el contenido del archivo .json en lugar del texto de ejemplo.
-- Acepta copias de la versión 1 (proteína como texto en cada plato) y 2 (lista de proteínas).
-- Se restaura todo o nada: si algo falla, los datos actuales quedan como estaban.

do $restaurar$
declare
  owner_email constant text := 'TU_CORREO';
  backup_text constant text := $copia$PEGA_AQUI_LA_COPIA$copia$;
  owner_id uuid;
  backup jsonb;
  tables jsonb;
  table_name text;
begin
  select id into owner_id from auth.users where lower(email) = lower(btrim(owner_email));
  if owner_id is null then
    raise exception 'No hay ningún usuario con el correo %', owner_email;
  end if;

  -- Se revisa la copia antes de borrar nada.
  begin
    backup := backup_text::jsonb;
  exception when others then
    raise exception 'La copia no es válida: pega el contenido completo del archivo .json';
  end;
  if backup ->> 'app' is distinct from 'menu-semanal' then
    raise exception 'El archivo no es una copia de Menú Semanal';
  end if;
  if coalesce(backup ->> 'version', '') not in ('1', '2') then
    raise exception 'Este script no sabe restaurar la versión % de la copia', backup ->> 'version';
  end if;
  tables := backup -> 'tablas';
  -- La versión 1 no tenía lista de proteínas: sale del texto de cada plato, más abajo.
  if backup ->> 'version' = '1' then
    tables := tables || '{"wmp_proteins": []}';
  end if;
  foreach table_name in array array[
    'wmp_ingredients', 'wmp_proteins', 'wmp_dishes', 'wmp_dish_ingredients', 'wmp_week_plans', 'wmp_plan_days',
    'wmp_user_settings', 'wmp_categories', 'wmp_products', 'wmp_week_marks', 'wmp_manual_items'
  ] loop
    if jsonb_typeof(tables -> table_name) is distinct from 'array' then
      raise exception 'A la copia le falta la tabla %', table_name;
    end if;
  end loop;

  delete from public.wmp_week_marks where user_id = owner_id;
  delete from public.wmp_plan_days where user_id = owner_id;
  delete from public.wmp_week_plans where user_id = owner_id;
  delete from public.wmp_manual_items where user_id = owner_id;
  delete from public.wmp_products where user_id = owner_id;
  delete from public.wmp_categories where user_id = owner_id;
  delete from public.wmp_dish_ingredients where user_id = owner_id;
  delete from public.wmp_dishes where user_id = owner_id;
  delete from public.wmp_proteins where user_id = owner_id;
  delete from public.wmp_ingredients where user_id = owner_id;
  delete from public.wmp_user_settings where user_id = owner_id;

  insert into public.wmp_ingredients (user_id, id, name, created_at)
  select owner_id, id, name, created_at
  from jsonb_to_recordset(tables -> 'wmp_ingredients')
    as t (id uuid, name text, created_at timestamptz);

  insert into public.wmp_proteins (user_id, id, name, created_at)
  select owner_id, id, name, created_at
  from jsonb_to_recordset(tables -> 'wmp_proteins')
    as t (id uuid, name text, created_at timestamptz);

  -- Solo en la versión 1. Si hay varias formas de escribirla, queda la más usada.
  insert into public.wmp_proteins (user_id, name)
  select distinct on (public.wmp_normalize_name(protein)) owner_id, btrim(protein)
  from jsonb_to_recordset(tables -> 'wmp_dishes') as t (protein text)
  where protein is not null
  group by btrim(protein), public.wmp_normalize_name(protein)
  order by public.wmp_normalize_name(protein), count(*) desc, btrim(protein);

  insert into public.wmp_dishes (user_id, id, name, protein_id, is_active, created_at)
  select owner_id, t.id, t.name, coalesce(t.protein_id, protein.id), t.is_active, t.created_at
  from jsonb_to_recordset(tables -> 'wmp_dishes')
    as t (
      id uuid, name text, protein text, protein_id uuid, is_active boolean, created_at timestamptz
    )
  left join public.wmp_proteins as protein
    on protein.user_id = owner_id
    and protein.name_normalized = public.wmp_normalize_name(t.protein);

  insert into public.wmp_dish_ingredients (user_id, dish_id, ingredient_id)
  select owner_id, dish_id, ingredient_id
  from jsonb_to_recordset(tables -> 'wmp_dish_ingredients')
    as t (dish_id uuid, ingredient_id uuid);

  insert into public.wmp_week_plans (user_id, week_start, status, created_at)
  select owner_id, week_start, status, created_at
  from jsonb_to_recordset(tables -> 'wmp_week_plans')
    as t (week_start date, status text, created_at timestamptz);

  insert into public.wmp_plan_days (user_id, week_start, day_index, dish_id, cooked_dish_name)
  select owner_id, week_start, day_index, dish_id, cooked_dish_name
  from jsonb_to_recordset(tables -> 'wmp_plan_days')
    as t (week_start date, day_index smallint, dish_id uuid, cooked_dish_name text);

  -- La última copia pasa a ser la que se está restaurando.
  insert into public.wmp_user_settings (user_id, exclusion_weeks, last_backup_at)
  select owner_id, exclusion_weeks, (backup ->> 'fecha')::timestamptz
  from jsonb_to_recordset(tables -> 'wmp_user_settings')
    as t (exclusion_weeks smallint);

  insert into public.wmp_categories (user_id, id, name, is_kitchen, created_at)
  select owner_id, id, name, is_kitchen, created_at
  from jsonb_to_recordset(tables -> 'wmp_categories')
    as t (id uuid, name text, is_kitchen boolean, created_at timestamptz);

  insert into public.wmp_products (
    user_id, id, name, category_id, level, ingredient_id,
    shopping_status, shopping_week, level_from, level_to, created_at
  )
  select owner_id, id, name, category_id, level, ingredient_id,
    shopping_status, shopping_week, level_from, level_to, created_at
  from jsonb_to_recordset(tables -> 'wmp_products')
    as t (
      id uuid, name text, category_id uuid, level text, ingredient_id uuid,
      shopping_status text, shopping_week date, level_from text, level_to text,
      created_at timestamptz
    );

  insert into public.wmp_week_marks (
    user_id, week_start, ingredient_id, dish_count, level_from, level_to
  )
  select owner_id, week_start, ingredient_id, dish_count, level_from, level_to
  from jsonb_to_recordset(tables -> 'wmp_week_marks')
    as t (
      week_start date, ingredient_id uuid, dish_count smallint, level_from text, level_to text
    );

  insert into public.wmp_manual_items (user_id, id, name, section, done_week, created_at)
  select owner_id, id, name, section, done_week, created_at
  from jsonb_to_recordset(tables -> 'wmp_manual_items')
    as t (id uuid, name text, section text, done_week date, created_at timestamptz);
end;
$restaurar$;

select
  (select count(*) from public.wmp_dishes) as platos,
  (select count(*) from public.wmp_ingredients) as ingredientes,
  (select count(*) from public.wmp_proteins) as proteinas,
  (select count(*) from public.wmp_week_plans) as semanas,
  (select count(*) from public.wmp_plan_days where cooked_dish_name is not null) as dias_cocinados,
  (select count(*) from public.wmp_products) as productos;
