# Menú Semanal

App personal para planificar los almuerzos de la semana y saber qué falta comprar. Se usa en el iPhone, añadida a la pantalla de inicio, por dos personas con la misma cuenta: lo que cambia una se ve al momento en el teléfono de la otra.

- **Platos:** catálogo de platos, ingredientes y proteínas.
- **Semana:** genera o arma el plan, lo acepta y marca lo cocinado.
- **Historial:** lo que ya se cocinó.
- **Compras:** qué comprar (Cocina y Hogar) y qué hay en casa (Despensa).

## Cómo está hecha

La app (Next.js, publicada en Vercel) habla directamente con Supabase, que guarda los datos y controla el acceso. No hay servidor propio.

| Carpeta | Qué contiene |
|---|---|
| `components/` | Las pantallas |
| `lib/` | La lógica. `store.tsx` son las acciones, `repository.ts` es lo único que accede a la base |
| `docs/v1/`, `docs/v2/` | Las reglas de negocio: qué debe hacer la app y por qué |
| `supabase/` | La base de datos |
| `CLAUDE.md` | Lo que Claude lee al empezar cada sesión |

## Arrancar en local

Hace falta Node y un archivo `.env.local` con dos valores de Supabase (Project Settings → API Keys). Nunca se sube a Git:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

| Comando | Para qué |
|---|---|
| `npx pnpm@12.3.4 install` | Instalar lo necesario, la primera vez |
| `npx pnpm@12.3.4 dev` | Usar la app con **los datos reales** |
| `npx pnpm@12.3.4 demo` | Probar sin login, con datos inventados que solo están en ese navegador |

Se abre en http://localhost:3000. Para publicar basta con hacer push: Vercel despliega solo. Allí van las mismas dos variables, y nunca `NEXT_PUBLIC_DEMO`.

## Base de datos

En `supabase/` hay dos cosas distintas:

- **`migrations/`**: los pasos que construyen la base. Se ejecutan **una vez y en orden**; el nombre empieza por fecha y hora, así que el orden es el de la lista. Son necesarias todas.
- **`restaurar-copia.sql`**: herramienta para recuperar una copia de seguridad.

| Migración | Qué añade |
|---|---|
| `20261228180000_initial_schema` | Platos, ingredientes, planes y ajustes |
| `20261229120000_pantry_shopping` | Despensa y compras |
| `20261229200000_realtime` | Avisos entre teléfonos |
| `20261229230000_backup` | Copia de seguridad |
| `20261230100000_proteins` | Lista de proteínas |
| `20261230120000_migrations_log` | El registro de migraciones |

### Saber cuáles están ejecutadas

En el SQL Editor de Supabase. Lo que esté en la carpeta y no salga aquí, falta:

```sql
select name, applied_at from public.wmp_migrations order by name;
```

`applied_at` vacío significa que se ejecutó antes de que existiera el registro.

### Cambiar la base

1. Descarga una copia desde Ajustes.
2. Crea un archivo **nuevo** en `migrations/`. Una migración ya ejecutada no se edita ni se borra.
3. Al final, antes de `commit;`, se anota a sí misma:
   `insert into public.wmp_migrations (name) values ('nombre_del_archivo_sin_sql');`
4. Si cambia qué datos se guardan, sube la versión de `wmp_export_backup()` en esa migración y adapta `restaurar-copia.sql`, que debe seguir aceptando las versiones anteriores.
5. Ejecútala en el SQL Editor y **después** haz push.
6. Añádela a la tabla de arriba.

El proyecto de Supabase se comparte con otras apps: todo lo de esta empieza por `wmp_`. Por eso no se usa Supabase CLI, que lleva un único historial por proyecto.

## Copias de seguridad

- **Hacer:** Ajustes → «Descargar copia». Una al mes y antes de cada migración. Guárdala fuera de esta carpeta.
- **Restaurar:** pega `restaurar-copia.sql` en el SQL Editor, pon tu correo y el contenido del archivo donde se indica, y ejecútalo. **Reemplaza** todos los datos actuales.

## Recrear todo desde cero

1. Crea un proyecto en Supabase, desactiva «Allow new users to sign up» y crea tu usuario en Authentication.
2. Ejecuta las migraciones en orden.
3. Ejecuta `restaurar-copia.sql` con tu última copia.
4. Pon las dos variables en `.env.local` y en Vercel.

## Retomar el proyecto después de un tiempo

1. Lee este archivo y las reglas: [v1](docs/v1/reglas-negocio.md) (platos, plan e historial) y [v2](docs/v2/reglas-despensa-compras.md) (compras, despensa, copias y proteínas).
2. Mira `git log --oneline` para ver lo último que se hizo.
3. Comprueba qué migraciones están ejecutadas.
4. Arranca con `demo` para probar sin riesgo.
