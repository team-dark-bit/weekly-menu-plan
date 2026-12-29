-- Carga de productos de la Despensa del 29/12/2026: 56 productos, todos en «Hay».
-- No es una migración: se ejecuta a mano en el SQL Editor, después de la migración
-- 20261229120000_pantry_shopping.sql. Cambia el correo por el de tu usuario allí,
-- no en este archivo.
-- Se puede repetir: no duplica productos ni cambia el nivel o la categoría de los que ya existen.

do $$
declare
  owner_email constant text := 'TU_CORREO';
  owner_id uuid;
  item record;
  target_category_id uuid;
  target_ingredient_id uuid;
begin
  select id into owner_id from auth.users where lower(email) = lower(btrim(owner_email));
  if owner_id is null then
    raise exception 'No hay ningún usuario con el correo %', owner_email;
  end if;

  -- La app las crea al abrirse por primera vez; aquí solo se crean las que falten.
  insert into public.wmp_categories (user_id, name, is_kitchen)
  select owner_id, category.name, category.is_kitchen
  from (values
    ('Cocina', true),
    ('Limpieza', false),
    ('Cuidado personal', false)
  ) as category (name, is_kitchen)
  on conflict on constraint wmp_categories_name_unique do nothing;

  for item in
    select * from (values
      ('Cocina', 'Arroz'),
      ('Cocina', 'Fideos'),
      ('Cocina', 'Tallarines'),
      ('Cocina', 'Lentejas'),
      ('Cocina', 'Frejoles'),
      ('Cocina', 'Garbanzos'),
      ('Cocina', 'Trigo'),
      ('Cocina', 'Papa seca'),
      ('Cocina', 'Harina'),
      ('Cocina', 'Pan rallado'),
      ('Cocina', 'Ajo'),
      ('Cocina', 'Cebolla'),
      ('Cocina', 'Papa'),
      ('Cocina', 'Limón'),
      ('Cocina', 'Huevo'),
      ('Cocina', 'Leche'),
      ('Cocina', 'Mantequilla'),
      ('Cocina', 'Mayonesa'),
      ('Cocina', 'Sillao'),
      ('Cocina', 'Vinagre'),
      ('Cocina', 'Ají panca'),
      ('Cocina', 'Palillo'),
      ('Cocina', 'Orégano'),
      ('Cocina', 'Aceitunas'),
      ('Cocina', 'Aceite'),
      ('Cocina', 'Sal'),
      ('Cocina', 'Azúcar'),
      ('Cocina', 'Pimienta'),
      ('Cocina', 'Comino'),
      ('Cocina', 'Avena'),
      ('Cocina', 'Café'),
      ('Cocina', 'Té o infusiones'),
      ('Cocina', 'Atún en lata'),
      ('Cocina', 'Papel aluminio'),
      ('Limpieza', 'Detergente de ropa'),
      ('Limpieza', 'Suavizante'),
      ('Limpieza', 'Lavavajillas'),
      ('Limpieza', 'Lejía'),
      ('Limpieza', 'Esponjas'),
      ('Limpieza', 'Paños de limpieza'),
      ('Limpieza', 'Papel toalla'),
      ('Limpieza', 'Bolsas de basura'),
      ('Limpieza', 'Ambientador'),
      ('Cuidado personal', 'Papel higiénico'),
      ('Cuidado personal', 'Jabón de manos'),
      ('Cuidado personal', 'Jabón de baño'),
      ('Cuidado personal', 'Champú'),
      ('Cuidado personal', 'Acondicionador'),
      ('Cuidado personal', 'Pasta dental'),
      ('Cuidado personal', 'Cepillo de dientes'),
      ('Cuidado personal', 'Hilo dental'),
      ('Cuidado personal', 'Desodorante'),
      ('Cuidado personal', 'Máquinas de afeitar'),
      ('Cuidado personal', 'Protector solar'),
      ('Cuidado personal', 'Toallas higiénicas'),
      ('Cuidado personal', 'Algodón')
    ) as product (category, name)
  loop
    select id into strict target_category_id
    from public.wmp_categories
    where user_id = owner_id
      and name_normalized = public.wmp_normalize_name(item.category);

    insert into public.wmp_products (user_id, name, category_id)
    values (owner_id, item.name, target_category_id)
    on conflict on constraint wmp_products_name_unique do nothing;

    -- RN-43c: enlace con el ingrediente del mismo nombre, si sigue libre. La carga
    -- inicial pudo dejar la papa como «patata»; solo se usa si no existe «papa».
    select ingredient.id into target_ingredient_id
    from public.wmp_ingredients as ingredient
    where ingredient.user_id = owner_id
      and (
        ingredient.name_normalized = public.wmp_normalize_name(item.name)
        or (item.name = 'Papa' and ingredient.name_normalized = 'patata')
      )
    order by ingredient.name_normalized = public.wmp_normalize_name(item.name) desc
    limit 1;
    continue when not found;

    update public.wmp_products
    set ingredient_id = target_ingredient_id
    where user_id = owner_id
      and name_normalized = public.wmp_normalize_name(item.name)
      and ingredient_id is null
      and not exists (
        select 1 from public.wmp_products as linked
        where linked.user_id = owner_id and linked.ingredient_id = target_ingredient_id
      );
  end loop;
end;
$$;

select
  category.name as categoria,
  count(product.id) as productos,
  count(product.ingredient_id) as enlazados_con_ingrediente
from public.wmp_categories as category
left join public.wmp_products as product on product.category_id = category.id
group by category.id, category.name, category.is_kitchen
order by category.is_kitchen desc, category.name;
