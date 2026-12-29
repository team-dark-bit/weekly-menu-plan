-- Avisos en tiempo real: cuando un dispositivo guarda un cambio, los demás conectados
-- con la misma cuenta se actualizan solos. No cambia las tablas ni sus datos.
-- La RLS también se aplica aquí: nadie recibe altas ni cambios de otro usuario.

alter publication supabase_realtime add table
  public.wmp_ingredients,
  public.wmp_dishes,
  public.wmp_dish_ingredients,
  public.wmp_week_plans,
  public.wmp_plan_days,
  public.wmp_user_settings,
  public.wmp_categories,
  public.wmp_products,
  public.wmp_week_marks,
  public.wmp_manual_items;
