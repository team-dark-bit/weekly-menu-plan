-- Copia de seguridad: función que arma la copia y fecha de la última (RN-61, RN-62).
-- No cambia los datos existentes. La copia se restaura con supabase/restaurar-copia.sql.

begin;

alter table public.wmp_user_settings add column last_backup_at timestamptz;

-- Todo en una sola consulta, para que la copia sea una foto de un mismo instante.
-- Con security invoker se aplica la RLS: cada usuario solo copia lo suyo.
-- Si cambia el modelo, sube «version» y adapta también restaurar-copia.sql.
create function public.wmp_export_backup()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'app', 'menu-semanal',
    'version', 1,
    'fecha', now(),
    'tablas', jsonb_build_object(
      'wmp_ingredients', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' - 'name_normalized'), '[]')
        from public.wmp_ingredients as t where t.user_id = (select auth.uid())),
      'wmp_dishes', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' - 'name_normalized'), '[]')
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

revoke execute on function public.wmp_export_backup() from public, anon;
grant execute on function public.wmp_export_backup() to authenticated;

commit;
