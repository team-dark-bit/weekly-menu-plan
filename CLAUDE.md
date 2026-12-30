# Menú Semanal — contexto para Claude Code

PWA personal para planificar almuerzos y compras. La usan dos personas con la misma cuenta, en iPhone. Todo en español y mobile-first. Está **en producción con datos reales**. El `README.md` explica cómo arrancarla, la base de datos y las copias.

## Fuentes de verdad
- `docs/v1/reglas-negocio.md` (RG-01 a RN-32) y `docs/v2/reglas-despensa-compras.md` (RN-33 en adelante): **reglas aprobadas**. Se respetan al pie de la letra; si se contradicen, manda la v2.
- Si algo no está cubierto o es ambiguo, se pregunta antes de decidir. Todo cambio de comportamiento aprobado se anota en las reglas.

## Estado
Terminado: platos, plan semanal, historial, login, despensa y compras, tiempo real, copia de seguridad y proteínas. No hay nada a medias.

## Arquitectura
- Next.js 16 (App Router), React 19, TypeScript, Tailwind v4. Ver también `AGENTS.md`.
- El front habla directo con Supabase, sin backend propio ni triggers. Las validaciones de negocio van en el front.
- **RLS por `user_id` en todas las tablas**: es obligatorio, porque la clave del front es pública.
- `lib/repository.ts` es el único acceso a las tablas. `lib/store.tsx` aplica cada cambio en pantalla al instante y lo guarda en cola; si falla, vuelve a lo guardado. `lib/planner.ts` y `lib/shopping.ts` son lógica pura.
- `lib/demo.ts`: modo de prueba en localStorage. Si cambia la forma de los datos, cambia también su `STORAGE_KEY`.
- Las semanas se identifican por la fecha de su lunes. Las fechas son locales, `yyyy-mm-dd`.

## Base de datos
- El proyecto de Supabase se comparte con otras apps: todo lleva el prefijo `wmp_`.
- El modelo se propone y **el usuario lo aprueba antes de escribir el SQL**. Las migraciones las ejecuta él en el SQL Editor.
- Las migraciones ejecutadas no se editan. Para cada cambio se sigue «Cambiar la base» del README: archivo nuevo, conservar los datos, anotarse en `wmp_migrations`, tiempo real en las tablas nuevas, y copia y restauración al día.
- `wmp_dishes.protein` ya no se usa (ahora es `protein_id`); queda como respaldo hasta que se borre.

## Convenciones
- Textos de la UI en español, con formato de fecha es-ES. Botones de al menos 44 px y sin scroll horizontal.
- pnpm no está instalado globalmente: `npx pnpm@12.3.4 <comando>`.
- Antes de dar algo por terminado: `npx pnpm@12.3.4 exec tsc --noEmit` y `npx pnpm@12.3.4 build`. El build **no** detecta errores de tipos (`ignoreBuildErrors`), así que `tsc` es imprescindible.
- Commits pequeños y solo cuando el usuario lo pida.
- Al cerrar una fase se actualizan las reglas, el README y este archivo.
