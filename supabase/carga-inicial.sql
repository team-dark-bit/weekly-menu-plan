-- Carga inicial de platos e ingredientes. No es una migración: se ejecuta a mano
-- en el SQL Editor. Cambia el correo por el de tu usuario antes de ejecutarla.
-- Se puede repetir: lo que ya existe no se duplica ni se modifica.

do $$
declare
  owner_email constant text := 'TU_CORREO';
  owner_id uuid;
  item record;
  current_dish_id uuid;
begin
  select id into owner_id from auth.users where lower(email) = lower(btrim(owner_email));
  if owner_id is null then
    raise exception 'No hay ningún usuario con el correo %', owner_email;
  end if;

  for item in
    select * from (values
      ('Pollo al limón con arroz', 'Pollo', true, array['pollo', 'limón', 'arroz', 'ajo']::text[]),
      ('Lentejas con chorizo', 'Cerdo', true, array['lentejas', 'chorizo', 'cebolla', 'zanahoria', 'ajo']::text[]),
      ('Pasta boloñesa', 'Res', true, array['pasta', 'carne picada', 'tomate', 'cebolla']::text[]),
      ('Merluza con verduras', 'Pescado', true, array['merluza', 'calabacín', 'pimiento', 'ajo']::text[]),
      ('Ensalada de garbanzos', null, true, array['garbanzos', 'tomate', 'pepino', 'cebolla']::text[]),
      ('Albóndigas en salsa', 'Res', true, array['carne picada', 'huevo', 'tomate', 'cebolla']::text[]),
      ('Arroz con pollo', 'Pollo', true, array['arroz', 'pollo', 'pimiento', 'guisantes', 'zanahoria']::text[]),
      ('Tortilla de patatas', 'Huevo', true, array['huevo', 'patata', 'cebolla']::text[]),
      ('Lomo saltado', 'Res', true, array['lomo de res', 'cebolla', 'tomate', 'patata', 'arroz']::text[]),
      ('Crema de calabaza', null, true, array['calabaza', 'cebolla', 'patata']::text[]),
      ('Ají de gallina', 'Pollo', true, array['pollo', 'ají amarillo', 'pan', 'leche', 'arroz']::text[]),
      ('Atún encebollado', 'Pescado', true, array['atún', 'cebolla', 'tomate']::text[]),
      ('Chuletas con puré', 'Cerdo', true, array['chuletas de cerdo', 'patata', 'leche']::text[]),
      ('Pescado al horno', 'Pescado', true, array['pescado blanco', 'patata', 'limón']::text[]),
      ('Quinua con verduras', null, true, array[]::text[]),
      ('Hígado encebollado', 'Res', false, array['hígado', 'cebolla']::text[])
    ) as dish (name, protein, is_active, ingredients)
  loop
    current_dish_id := null;
    insert into public.wmp_dishes (user_id, name, protein, is_active)
    values (owner_id, item.name, item.protein, item.is_active)
    on conflict on constraint wmp_dishes_name_unique do nothing
    returning id into current_dish_id;

    -- Si el plato ya existía, se dejan sus ingredientes como estén.
    continue when current_dish_id is null;

    insert into public.wmp_ingredients (user_id, name)
    select owner_id, name from unnest(item.ingredients) as name
    on conflict on constraint wmp_ingredients_name_unique do nothing;

    insert into public.wmp_dish_ingredients (user_id, dish_id, ingredient_id)
    select owner_id, current_dish_id, ingredient.id
    from public.wmp_ingredients as ingredient
    where ingredient.user_id = owner_id
      and ingredient.name_normalized in (
        select public.wmp_normalize_name(name) from unnest(item.ingredients) as name
      );
  end loop;
end;
$$;

select
  (select count(*) from public.wmp_dishes) as platos,
  (select count(*) from public.wmp_ingredients) as ingredientes,
  (select count(*) from public.wmp_dish_ingredients) as relaciones;
