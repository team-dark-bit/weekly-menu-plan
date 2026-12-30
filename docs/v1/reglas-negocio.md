# Menú Semanal — Reglas de negocio (iteración 2)

Arquitectura: front (Next.js PWA) → Supabase directo. Sin backend propio, sin datos de ejemplo, sin importación de localStorage.

Continúa en `docs/v2/reglas-despensa-compras.md`, que amplía o cambia algunas de estas reglas. Si se contradicen, manda la v2.

## Generales
- **RG-01** Cada usuario solo ve y modifica sus propios datos (Supabase Auth con correo y contraseña + RLS por `user_id`).
- **RG-02** Los nombres se comparan **normalizados**: se ignoran mayúsculas, tildes y espacios sobrantes ("Cebolla " = "cebolla").
- **RG-03** Formato de semana único en toda la app: «28 dic – 2 ene», «4 – 9 ene» (sin año).

## Ingredientes
- **RN-01** El nombre es obligatorio y único por usuario (normalizado).
- **RN-02** Es independiente del plato: puede estar en 0, 1 o varios platos.
- **RN-03** Se crea desde el formulario de plato (autocompletado o «Crear "xxx"») o desde la pantalla de Ingredientes.
- **RN-04** Se puede **renombrar**. El cambio se refleja en todos los platos que lo usan. El nombre nuevo debe seguir siendo único.
- **RN-05** Solo se puede eliminar si **ningún plato** lo usa. La pantalla muestra «Usado en N platos» y, si N > 0, el botón de eliminar queda deshabilitado.
- **RN-05b** Pantalla Ingredientes: selector «Platos | Ingredientes» (ampliado en RN-66) en la parte superior de la pestaña Platos. Incluye listado, búsqueda, crear, renombrar y eliminar.

## Platos
- **RN-06** El nombre es obligatorio y único por usuario (normalizado). Mientras se escribe, se muestran los platos parecidos. Si coincide exactamente con uno existente, no se puede guardar.
- **RN-07** La proteína es **opcional y una como máximo**. Si el plato la tiene, se muestra como etiqueta. Se elige de una lista propia (RN-64 a RN-66, en `docs/v2/reglas-despensa-compras.md`). Antes era texto libre.
- **RN-08** Ingredientes: 0 o más, sin repetir.
- **RN-09** Los platos **no se eliminan**. Si uno deja de interesar, se desactiva.
- **RN-10** El nombre del plato se puede **renombrar** (respetando RN-06). En el historial se sigue viendo el nombre que tenía cuando se cocinó (ver RN-27).
- **RN-11** Estado **activo / inactivo**. Un plato nuevo empieza activo.
  - Un plato inactivo se sigue viendo en Platos, atenuado y con la etiqueta «Inactivo».
  - No se ofrece al generar el plan ni en «Cambiar» o «Asignar plato».
  - Al desactivar un plato, si está en días **no cocinados** de esta semana o de las siguientes, la app avisa en qué días aparece («Está en: Mié 23, Lun 4 ene») y, al confirmar, **lo quita de esos días**, que quedan vacíos. Los días cocinados no cambian.
- **RN-12** «Última vez preparado» = la fecha más reciente en que el plato se marcó como cocinado. Si nunca se cocinó, se muestra «Nunca».

## Plan semanal
- **RN-13** Cada semana se identifica por la **fecha de su lunes**. Sus días van del lunes (0) al sábado (5).
- **RN-14** Se pueden ver y editar la semana actual y las 3 siguientes. Las semanas pasadas no se muestran, pero sus datos se conservan. Si un día se quedó sin marcar como cocinado, ya no se puede marcar.
- **RN-15** Cada día tiene 0 o 1 plato. Un día puede quedar vacío. Si el sábado no tiene plato, se muestra como «Sábado libre».
- **RN-16** Un plato **no se repite** dentro de la misma semana, ni al generar ni al asignar a mano.
- **RN-17** Estados de la semana: **sin plan → borrador → aceptado**.
  - Una semana pasa a borrador al generar un plan o al asignar a mano el primer plato.
  - El paso a aceptado lo hace siempre el usuario, con el botón «Aceptar plan». No tiene vuelta atrás. El plan debe tener al menos un plato; un borrador que se queda vacío sigue siendo borrador.
- **RN-18** En **borrador** se puede volver a generar el plan entero, y también asignar, cambiar, quitar y mover días. No se puede marcar ningún día como cocinado.
- **RN-19** En **aceptado** no se puede volver a generar. Los cambios se hacen día por día (asignar, cambiar, quitar, mover), siempre que el día no esté cocinado.
- **RN-20** «Mover»: elegir el día destino dentro de la misma semana. Si ese día ya tiene plato, se intercambian. Un día cocinado no puede ser ni origen ni destino.

## Generación aleatoria
- **RN-21** Opciones al generar:
  - ventana de exclusión N, de 1 a 4 semanas (empieza con el valor de Ajustes);
  - «Incluir sábado».
- **RN-22** Platos candidatos: los **activos** que no se cocinaron entre (lunes de la semana planificada − N semanas) y el sábado de esa semana. Tampoco son candidatos los platos **asignados** en otras semanas de esa ventana, si son la semana actual o futuras. De las semanas pasadas solo cuentan los cocinados.
- **RN-23** Se elige al azar, sin repetir, para 5 días (6 si se incluye el sábado). Si no hay candidatos suficientes, **no se genera nada** y se muestra un aviso: «Faltan X platos: tienes Y disponibles y necesitas Z».
- **RN-24** Solo se puede generar en una semana sin plan o en borrador.

## Cocinado e historial
- **RN-25** Para marcar un día como cocinado, se tienen que cumplir las tres condiciones:
  - el plan está aceptado;
  - el día tiene un plato asignado;
  - la fecha del día es hoy o anterior.
- **RN-26** La fecha de cocinado es **la fecha del día del plan**, no el momento en que se toca el botón.
- **RN-27** Al marcar un día como cocinado se guarda una **copia del nombre del plato en ese momento**. Si después el plato se renombra, el historial sigue mostrando el nombre guardado. Al desmarcar el día, esa copia se borra.
- **RN-28** El historial no es una tabla aparte: es la lista de los días marcados como cocinados, del más reciente al más antiguo, con filtro por fechas. Borrar algo desde Historial equivale a desmarcar ese día (con confirmación).
- **RN-29** Un día cocinado no se puede cambiar, quitar ni mover. Primero hay que desmarcarlo.

## Ajustes
- **RN-30** Ventana de exclusión por defecto: de 1 a 4 semanas, con valor inicial 2. Hay un solo registro por usuario, que se crea la primera vez que se usa.
- **RN-31** Ajustes contiene: ventana de exclusión, «Cerrar sesión» y «Acerca de». Se eliminan «Vaciar historial» y «Restablecer datos de ejemplo». Ampliada en RN-61 y RN-62 (copia de seguridad).

## Historial: qué se guarda
- **RN-32** De un día cocinado solo se guarda una copia del **nombre** del plato (RN-27). Si el historial muestra la proteína, es la que tiene el plato ahora.

## Fuera de esta iteración
- Offline con service worker, cantidades y notificaciones.
- La lista de compras, la despensa y el uso compartido ya existen: ver la v2.
