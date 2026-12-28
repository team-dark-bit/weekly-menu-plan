# Menú Semanal — contexto para Claude Code

Una PWA personal para planificar el almuerzo de lunes a viernes, con el sábado opcional. Toda la app está en español, es mobile-first y se usa en iPhone añadida a la pantalla de inicio.

## Origen del proyecto
1. **v1 en v0.** La app se generó en v0 a partir de un primer requerimiento, el MVP 1:
   - solo se planifica el almuerzo;
   - los platos tienen una lista de ingredientes, solo con nombres;
   - la generación es aleatoria y excluye los platos cocinados hace poco;
   - los datos se guardan en localStorage.

   Durante varias iteraciones en v0 se ajustaron las pantallas. El resultado está en el commit `5bb3f89`.
2. **Análisis de la iteración 2.** Después se revisaron esas pantallas y se definieron, junto con el usuario, nuevas reglas de negocio (`docs/reglas-negocio.md`), entre ellas:
   - catálogo de ingredientes;
   - platos activos e inactivos, que no se eliminan;
   - estados del plan (borrador y aceptado);
   - la acción «Mover» entre días;
   - un historial basado en los días cocinados;
   - el paso a Supabase.
3. **Consecuencia.** Las pantallas actuales reflejan la v1, no las reglas nuevas. El primer trabajo es **ajustar las pantallas a las reglas**. Solo después se conectan a Supabase.

## Fuentes de verdad
- `docs/reglas-negocio.md`: **las reglas de negocio aprobadas (RG-xx / RN-xx)**. Se respetan al pie de la letra. Si algo no está cubierto o es ambiguo, se pregunta al usuario antes de decidir.
- El código actual (v1) sirve de referencia para el diseño visual y para los componentes que se pueden reutilizar. Si contradice las reglas, mandan las reglas.

## Estado actual (v1, commit 5bb3f89)
- Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, shadcn/base-ui y lucide-react. Gestor de paquetes: **pnpm**.
- Los datos se guardan en localStorage (`menu-semanal:v1`) a través de `lib/store.tsx`.
- Archivos de lógica:
  - `lib/types.ts`: el modelo de datos;
  - `lib/planner.ts`: la exclusión y la generación;
  - `lib/dates.ts`: el cálculo de semanas y los formatos de fecha;
  - `lib/seed.ts`: los datos de ejemplo.
- La UI está en `components/*.tsx`.

## Iteración 2: decisiones acordadas
- **Arquitectura final: el front habla directamente con Supabase, sin backend propio.**
  - Login con Supabase Auth (correo y contraseña, con los registros nuevos desactivados).
  - RLS por `user_id` en todas las tablas. Es obligatorio, porque la anon key es pública.
  - Las validaciones de negocio se hacen en el front. No hay triggers de respaldo.
- **En producción** no hay datos de ejemplo ni importación desde localStorage, y desaparecen «Vaciar historial» y «Restablecer datos de ejemplo». El usuario registrará todo desde cero. Los datos mock solo existen durante la fase A (ver más abajo).
- Las migraciones SQL se versionan en `supabase/migrations/`. Todo lo que se crea en la base de datos lleva el prefijo `wmp_` (por ejemplo, `wmp_dishes`), porque el proyecto de Supabase se comparte con otras apps. La credencial va en `.env.local`, que ya está ignorado por `.gitignore`.
- **Ingredientes:**
  - catálogo propio, independiente de los platos, enlazado con ellos mediante `dish_ingredients`;
  - se comparan por un nombre normalizado, sin distinguir mayúsculas, tildes ni espacios sobrantes;
  - el formulario de plato los sugiere con autocompletado;
  - tienen una pantalla propia dentro de la pestaña Platos (selector «Platos | Ingredientes»).
- **Proteína:** sustituye al enum `meat`. Es texto libre opcional, guardado en una columna del plato, sin tabla propia. El campo sugiere los valores ya usados.
- **Platos:** no se eliminan, solo se pasan a activo/inactivo, y se pueden renombrar. El historial guarda una copia del nombre del plato en el momento en que se cocinó.
- **Semana:** se identifica por **la fecha de su lunes**, no por el número de semana ISO, porque las semanas ISO tienen casos raros en el cambio de año (por ejemplo, 2026 tiene una semana 53). Todas las fechas se manejan como fecha local `yyyy-mm-dd`.
- **Historial:** no es una tabla aparte. Es la lista de los días del plan marcados como cocinados, para que haya una sola fuente de verdad (hoy existen a la vez `cooked[]` en el plan y una lista de historial).
- **Estados del plan:** sin plan → borrador → aceptado (lo acepta el usuario manualmente). Cuando un plan está aceptado, se cambia día por día. Se añade la acción «Mover», que intercambia los platos de dos días de la misma semana. Un día cocinado no se puede tocar.
- **Ajustes de UI:**
  - formato de semana único, «28 dic – 2 ene» (sin año);
  - el filtro del Historial queda plegable;
  - el catálogo de platos sigue sin filtro;
  - en Ajustes queda solo la ventana de exclusión, «Cerrar sesión» y «Acerca de».

## Plan de trabajo

### Fase A: pantallas ajustadas a las reglas, con datos mock (sin Supabase)
1. Cambiar el modelo de `lib/types.ts` para que tenga la forma que tendrán las tablas:
   - `Dish` con `protein` y `active`;
   - `Ingredient` como entidad propia, con la relación `dish_ingredients`;
   - `WeekPlan` con `status` y un registro por día (plato, cocinado y copia del nombre);
   - `Settings`.
2. Crear una **capa de datos con interfaz asíncrona** (repositorio) y una implementación mock sobre localStorage con una clave nueva, `menu-semanal:v2`. Los componentes solo usan esa interfaz. Así, en la fase B se cambia la implementación sin tocar la UI.
3. Actualizar la lógica según las reglas:
   - generación sin repeticiones y sin generar nada si faltan platos (RN-21 a RN-24);
   - estados del plan y acción «Mover»;
   - activo/inactivo y quitar el plato de los días no cocinados al desactivarlo;
   - cocinado solo con el plan aceptado y en fechas de hoy o anteriores.
4. Actualizar las pantallas:
   - Ingredientes (nueva);
   - formulario de plato con autocompletado y proteína;
   - Semana con estados y «Mover»;
   - Historial basado en los días cocinados, con el filtro plegable;
   - Ajustes;
   - formato de fechas unificado.
5. Validar los flujos en el navegador con el usuario.

### Fase B: Supabase
1. Proponer el modelo de tablas y RLS, derivado de los tipos de la fase A. **El usuario lo revisa antes de escribir el SQL.**
2. Escribir las migraciones SQL.
3. Implementar el repositorio con Supabase y el login, y retirar el mock y los datos de ejemplo.

## Pendiente para una iteración futura
- Lista de compras semanal: se obtiene sumando los ingredientes de los platos del plan, con checks por ingrediente y con insumos que se puedan añadir a mano. Faltan tres decisiones: si va en una pestaña aparte, si se marca con uno o dos estados («ya lo tengo» / «comprado») y si existen ingredientes «básicos».

## Convenciones
- Todos los textos de la UI van en español, con formato de fecha es-ES.
- Mobile-first: botones de al menos 44 px y sin scroll horizontal.
- Verificar con `pnpm exec tsc --noEmit` y `pnpm build` antes de dar algo por terminado.
- Commits pequeños, uno por paso, y solo cuando el usuario lo pida.
