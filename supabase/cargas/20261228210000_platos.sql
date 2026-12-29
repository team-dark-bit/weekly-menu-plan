-- Carga de platos del 28/12/2026: 25 platos con ingredientes propuestos.
-- No es una migración: se ejecuta a mano en el SQL Editor. Cambia el correo por el
-- de tu usuario allí, no en este archivo.
-- Se puede repetir: no duplica platos ni toca los que ya tienen algún ingrediente.

do $$
declare
  owner_email constant text := 'TU_CORREO';
  owner_id uuid;
  item record;
  current_dish_id uuid;
  names text[];
begin
  select id into owner_id from auth.users where lower(email) = lower(btrim(owner_email));
  if owner_id is null then
    raise exception 'No hay ningún usuario con el correo %', owner_email;
  end if;

  for item in
    select * from (values
      ('Cau cau de pollo', array['pollo', 'papa', 'cebolla', 'ajo', 'ají amarillo', 'palillo', 'hierbabuena', 'arroz']),
      ('Tallarines verdes', array['tallarines', 'albahaca', 'espinaca', 'queso fresco', 'leche', 'ajo']),
      ('Ají de pollo', array['pollo', 'ají amarillo', 'pan', 'leche', 'cebolla', 'ajo', 'papa', 'arroz']),
      ('Sudado de pescado', array['pescado blanco', 'cebolla', 'tomate', 'ají amarillo', 'ajo', 'culantro', 'limón', 'yuca', 'arroz']),
      ('Carapulcra', array['papa seca', 'carne de cerdo', 'maní', 'ají panca', 'cebolla', 'ajo', 'arroz']),
      ('Frejoles', array['frejoles', 'tocino', 'cebolla', 'ajo', 'arroz']),
      ('Garbanzo', array['garbanzos', 'cebolla', 'tomate', 'ajo', 'arroz']),
      ('Menestrón', array['carne de res', 'fideos', 'frejoles', 'albahaca', 'espinaca', 'papa', 'zanahoria', 'choclo', 'queso fresco']),
      ('Tallarines con champiñón', array['tallarines', 'champiñones', 'crema de leche', 'cebolla', 'ajo']),
      ('Sopa a la minuta', array['carne molida', 'fideos', 'huevo', 'leche', 'tomate', 'cebolla', 'ajo', 'orégano']),
      ('Papa rellena', array['papa', 'carne molida', 'cebolla', 'ajo', 'huevo', 'aceitunas', 'harina']),
      ('Seco de pollo/carne', array['pollo', 'carne de res', 'culantro', 'cebolla', 'ajo', 'ají amarillo', 'arvejas', 'zanahoria', 'arroz']),
      ('Chuleta con yucas y ensalada', array['chuletas de cerdo', 'yuca', 'lechuga', 'tomate', 'limón']),
      ('Picante de trigo con chicharrón', array['trigo', 'carne de cerdo', 'papa', 'ají panca', 'cebolla', 'ajo', 'queso fresco']),
      ('Pollo al sillao', array['pollo', 'sillao', 'kion', 'ajo', 'cebolla china', 'arroz']),
      ('Pollo al huacatay', array['pollo', 'huacatay', 'ají amarillo', 'cebolla', 'ajo', 'papa', 'arroz']),
      ('Estofado', array['pollo', 'papa', 'zanahoria', 'arvejas', 'tomate', 'cebolla', 'ajo', 'arroz']),
      ('Locro con apanado', array['zapallo', 'papa', 'choclo', 'queso fresco', 'leche', 'cebolla', 'ajo', 'carne de res', 'pan rallado', 'huevo', 'arroz']),
      ('Pollo entomatado', array['pollo', 'tomate', 'cebolla', 'ajo', 'arroz']),
      ('Pollo a la plancha', array['pollo', 'ajo', 'limón', 'lechuga', 'tomate', 'arroz']),
      ('Escabeche de pollo', array['pollo', 'cebolla', 'ají amarillo', 'ají panca', 'vinagre', 'ajo', 'camote', 'huevo', 'aceitunas']),
      ('Puré con pollo a la plancha', array['papa', 'leche', 'mantequilla', 'pollo', 'ajo', 'arroz']),
      ('Ensalada rusa con pollo dorado', array['papa', 'betarraga', 'zanahoria', 'arvejas', 'mayonesa', 'pollo']),
      ('Trucha frita', array['trucha', 'harina', 'limón', 'ajo', 'papa', 'arroz']),
      ('Chicharrón de cerdo', array['carne de cerdo', 'camote', 'cebolla', 'limón', 'mote'])
    ) as dish (name, ingredients)
  loop
    insert into public.wmp_dishes (user_id, name)
    values (owner_id, item.name)
    on conflict on constraint wmp_dishes_name_unique do nothing;

    select dish.id into current_dish_id
    from public.wmp_dishes as dish
    where dish.user_id = owner_id
      and dish.name_normalized = public.wmp_normalize_name(item.name)
      and not exists (
        select 1 from public.wmp_dish_ingredients as link where link.dish_id = dish.id
      );
    continue when not found;

    -- Si la carga inicial dejó el mismo ingrediente con otro nombre, se usa ese.
    select array_agg(coalesce(synonym.existing, wanted.name)) into names
    from unnest(item.ingredients) as wanted (name)
    left join (values
      ('papa', 'patata'),
      ('arvejas', 'guisantes'),
      ('carne molida', 'carne picada')
    ) as synonym (name, existing)
      on synonym.name = wanted.name
      and exists (
        select 1 from public.wmp_ingredients
        where user_id = owner_id
          and name_normalized = public.wmp_normalize_name(synonym.existing)
      );

    insert into public.wmp_ingredients (user_id, name)
    select owner_id, name from unnest(names) as name
    on conflict on constraint wmp_ingredients_name_unique do nothing;

    insert into public.wmp_dish_ingredients (user_id, dish_id, ingredient_id)
    select owner_id, current_dish_id, ingredient.id
    from public.wmp_ingredients as ingredient
    where ingredient.user_id = owner_id
      and ingredient.name_normalized in (
        select public.wmp_normalize_name(name) from unnest(names) as name
      );
  end loop;
end;
$$;

select
  (select count(*) from public.wmp_dishes) as platos,
  (select count(*) from public.wmp_ingredients) as ingredientes,
  (select count(*) from public.wmp_dish_ingredients) as relaciones;
