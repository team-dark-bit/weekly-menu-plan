-- Registro de migraciones: qué se ha ejecutado en esta base y cuándo.
-- No toca los datos de la app. Desde aquí, cada migración se anota sola al final.

begin;

create table public.wmp_migrations (
  name text primary key, -- nombre del archivo, sin .sql
  applied_at timestamptz default now() -- vacío: se ejecutó antes de existir este registro
);

-- Solo se consulta desde el SQL Editor: la app no puede leerla ni cambiarla.
alter table public.wmp_migrations enable row level security;
revoke all on public.wmp_migrations from anon, authenticated;

-- Las anteriores se anotan solo si lo que crearon está de verdad en la base.
insert into public.wmp_migrations (name, applied_at)
select previous.name, null
from (values
  ('20261228180000_initial_schema', to_regclass('public.wmp_dishes') is not null),
  ('20261229120000_pantry_shopping', to_regclass('public.wmp_products') is not null),
  ('20261229200000_realtime', exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'wmp_products'
  )),
  ('20261229230000_backup', exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'wmp_user_settings'
      and column_name = 'last_backup_at'
  )),
  ('20261230100000_proteins', to_regclass('public.wmp_proteins') is not null)
) as previous (name, is_applied)
where previous.is_applied;

insert into public.wmp_migrations (name) values ('20261230120000_migrations_log');

commit;

select name as migracion, applied_at as ejecutada from public.wmp_migrations order by name;
