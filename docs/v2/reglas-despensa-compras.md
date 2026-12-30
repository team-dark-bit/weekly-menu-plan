# Despensa y compras — Reglas de negocio (aprobadas)

Continúa la numeración de `docs/v1/reglas-negocio.md`. Los apartados llevan letra (RN-49a, RN-49b…) para poder responder uno a uno.

## Navegación
- **RN-33** Las pestañas inferiores son cuatro, en este orden: Platos, Semana, Historial y **Compras**.
- **RN-34** Ajustes deja de ser una pestaña. Se abre con una tuerca en la esquina superior derecha de todas las pantallas, dentro de la cabecera, sin flotar sobre el contenido.
- **RN-35** Compras tiene un selector superior con tres vistas: «Cocina | Hogar | Despensa».

| Vista | Para qué sirve | Qué muestra |
|---|---|---|
| **Cocina** | Comprar lo de cocina | Semanas aceptadas, productos de Cocina que se acaban y lo añadido a mano ahí |
| **Hogar** | Comprar el resto | Productos que se acaban de las demás categorías y lo añadido a mano ahí |
| **Despensa** | Ver y actualizar lo que hay en casa | Todos los productos por categoría, con su nivel |

## Categorías
- **RN-36** Se empieza con tres: Cocina, Limpieza y Cuidado personal. Se pueden crear más.
- **RN-37** El nombre es obligatorio y único por usuario (normalizado, RG-02).
- **RN-38**
  - **a.** Se pueden renombrar. Solo se pueden eliminar si no tienen productos.
  - **b.** Cocina es fija: no se renombra ni se elimina, porque tiene su propia vista.

## Despensa
- **RN-39** Un producto tiene nombre (obligatorio y único, normalizado), categoría y nivel.
  - **a.** En la vista Despensa cada categoría es un acordeón que se puede plegar. Al buscar, se muestran abiertas las que tienen resultados.
- **RN-40** Niveles: **Hay**, **Queda poco** y **No hay**. No se guardan cantidades.
- **RN-41** El nivel se cambia a mano en cualquier momento, con un toque desde la Despensa.
- **RN-42** Marcar un plato como cocinado **no** cambia la despensa.
- **RN-43** Ingrediente y producto son cosas distintas: el ingrediente es lo que lleva un plato; el producto es lo que se controla en casa.
  - **a.** Un ingrediente puede no estar en la despensa (pescado fresco). Sale igualmente en la lista de su semana.
  - **b.** Un producto puede no ser ingrediente (café, detergente).
  - **c.** Si algo es las dos cosas (arroz), la app los enlaza sola cuando el nombre coincide. El enlace se guarda por id y cada ingrediente tiene como máximo un producto.
- **RN-44** Los productos se pueden renombrar, cambiar de categoría y eliminar. Renombrar mantiene el enlace; eliminar solo lo quita. El ingrediente y los platos no cambian.
- **RN-59** Qué pasa en Compras al cambiar el nivel a mano.

  | | Cambio | Qué hace la app |
  |---|---|---|
  | **a** | Baja a «Queda poco» y no está en Compras | Pregunta «¿Agregar a Compras?»: «Agregar» o «Ahora no» |
  | **b** | Baja a «No hay» y no está en Compras | Pregunta lo mismo |
  | **c** | Cambia entre «Queda poco» y «No hay» y ya está pendiente en Compras, o lo pide una semana aceptada | No pregunta; solo cambia el nivel |
  | **d** | Se acaba algo que ya estaba en «Listo» | No se considera: no pregunta y sigue en «Listo» hasta que termina la semana (RN-55) |
  | **e** | Pasa a «Hay» y estaba pendiente en Compras | Sale de Compras, porque ya no hace falta comprarlo |
  | **f** | Se cierra la pregunta con la X o tocando fuera | Cancela el cambio: el producto vuelve al nivel anterior y Compras no cambia |
  | **f** | Pasa a «Hay» y está pendiente en una semana aceptada | Sigue pendiente: la semana la marca el usuario (RN-48) |
  | **g** | Se crea un producto en «Queda poco» o «No hay» | Pregunta igual que en a y b |

  Debajo de cada producto en «Queda poco» o «No hay», la Despensa indica si ya está en Compras, para que se entienda por qué no pregunta.

  Cerrar la pregunta sin responder equivale a «Ahora no» (RN-54).
  En la Despensa, un producto apartado con «Ahora no» tiene un botón para agregarlo a Compras.

## Compras: qué contiene
- **RN-45** Se puede abrir y usar en cualquier momento, aunque no haya ningún plan aceptado.
- **RN-46** Las secciones son acordeones separados por líneas.
  - **a. Cocina:**
    1. un acordeón por cada semana aceptada, con todos los ingredientes de sus platos y el avance («8 de 14»);
    2. «Se está acabando»: productos de Cocina en «Queda poco» o «No hay»;
    3. «Añadido a mano».
  - **b. Hogar:**
    1. un acordeón por categoría, con sus productos en «Queda poco» o «No hay»;
    2. «Añadido a mano».
  - **c.** Cocina y Hogar tienen un buscador por nombre. Al buscar solo se ven las secciones con resultados; el avance sigue contando la sección entera.
- **RN-47** Dentro de una semana, un ingrediente aparece una sola vez, con el número de platos que lo usan («en 3 platos»).
- **RN-48** Los ingredientes de la semana se muestran siempre, esté como esté la despensa, y los marca el usuario. La línea no muestra el nivel de la despensa.
- **RN-49** Los ingredientes sin marcar siguen al plan aceptado; los marcados se conservan.
  - **a.** Se quita un plato y su ingrediente está sin marcar: desaparece.
  - **b.** Se quita un plato y su ingrediente está marcado: se queda, marcado, con la nota «Ya no está en el plan».
  - **c.** Se quita un plato, pero otro de la semana usa el mismo ingrediente: se queda como estaba y baja el número de platos.
  - **d.** Llega un plato con un ingrediente nuevo: aparece sin marcar.
  - **e.** Llega un plato y un ingrediente **ya marcado** pasa a usarse en más platos: la app avisa y pregunta si alcanza (RN-60).
  - **f.** Se mueven platos entre días: no cambia nada.
  - **g.** Se cambian los ingredientes de un plato que está en un plan aceptado, en días pendientes: antes de guardar, la app avisa de las semanas afectadas y de qué entra y qué sale de la lista. Cambiar solo el nombre o la proteína no avisa.
- **RN-60** Aviso «¿Alcanza?».
  - **a.** Es un solo aviso, aunque haya varios ingredientes afectados: «Ya tienes marcado: Pollo. Ahora lo usan 2 platos. ¿Alcanza?».
  - **b.** En cada ingrediente se elige «Sí, alcanza» (sigue marcado) o «Volver a la lista» (queda sin marcar).
  - **c.** Si se cierra sin responder, sigue marcado, con la nota «Ahora en 2 platos».
  - **d.** No sale si el número de platos no sube, por ejemplo al cambiar un plato con pollo por otro con pollo.
- **RN-50** Cada semana lleva su propia cuenta. Si un ingrediente está en dos semanas, aparece en las dos, cada una con sus platos y su marca.
- **RN-51** De la semana actual solo cuentan los días de hoy en adelante que no estén cocinados. Lo ya marcado se conserva hasta que termina la semana.

## Compras: cómo se usa
- **RN-52** Cada línea tiene un solo check, que significa **«ya lo tengo»**: porque se compró o porque ya estaba en casa. Al marcarla pasa a «Listo», al final de su sección. Para desmarcarla se pide confirmación.
- **RN-53** Marcar **no** cambia el nivel de la despensa por sí solo.
  - **a.** Si la línea es un producto de la despensa y no está en «Hay», al marcarla se abre «¿Actualizar la despensa?», con «Hay», «Queda poco», «No hay» y «Dejar como está».
  - **b.** Si no es un producto de la despensa, o ya está en «Hay», se marca sin preguntar.
  - **c.** Si el nivel se cambió al marcar, al desmarcar recupera el anterior, salvo que se haya vuelto a cambiar después.
- **RN-54** «Ahora no» aparta de Compras un producto que se acaba pero que no se quiere comprar esta semana. No cambia su nivel.
  - **a.** Solo existe para los productos de la despensa. Los ingredientes de una semana no se apartan y lo añadido a mano se elimina.
  - **b.** Dura hasta el lunes siguiente. Entonces vuelve a Compras si sigue en «Queda poco» o «No hay».
- **RN-55** «Listo» dura hasta que termina la semana: la del plan en los ingredientes, la actual en lo demás. Después, un producto vuelve a Compras solo si sigue en «Queda poco» o «No hay».
- **RN-56** Lo añadido a mano pertenece a la vista donde se añade (Cocina u Hogar). Si no se marca, sigue ahí hasta que se compre o se elimine, aunque cambie la semana.
- **RN-57** Sustituida por RN-35 y RN-46: las vistas y los acordeones hacen innecesario el filtro.
- **RN-58** Un producto sale **una sola vez** en Cocina. Si una semana aceptada ya lo tiene como ingrediente, pendiente o listo, no se repite en «Se está acabando».

## Copia de seguridad
- **RN-61** Ajustes incluye también «Descargar copia» (amplía RN-31). Guarda en un archivo todos los datos del usuario, con un número de versión del modelo.
- **RN-62** Ajustes muestra cuándo se hizo la última copia. La fecha se guarda en la cuenta, así que es la misma en todos los dispositivos. A partir de 30 días recomienda hacer otra.
- **RN-63** La copia se restaura solo con `supabase/restaurar-copia.sql`, no desde la app. Reemplaza todos los datos del usuario: se restaura todo o nada.

## Proteínas
- **RN-64** Las proteínas tienen lista propia. El nombre es obligatorio y único (normalizado). Se crean desde su pantalla o al escribir una nueva en el formulario de plato.
- **RN-65** Se pueden renombrar, y el cambio se ve en todos los platos que la usan. Solo se pueden eliminar si **ningún plato** la usa.
- **RN-66** Pantalla Proteínas: el selector de la pestaña Platos pasa a ser «Platos | Ingredientes | Proteínas» (amplía RN-05b). Incluye listado con «Usada en N platos», búsqueda, crear, renombrar y eliminar.
