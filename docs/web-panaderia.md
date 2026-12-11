# La web de ejemplo: Panadería La Espiga

Los agentes no parten de un repositorio real: cada petición recibe una copia de
una web estática muy pequeña, la panadería «La Espiga». Esta guía documenta qué
contiene, cómo se copia y se sirve, y qué reglas debe respetar cualquier cambio.

Código: [`src/lib/site/`](../src/lib/site/).

## Ficheros de partida

| Ruta | Contenido |
|---|---|
| `index.html` | Portada: cabecera, presentación, tres productos y botón a «Nosotros». |
| `nosotros.html` | Historia del obrador y horario. |
| `styles.css` | Hoja de estilos común (CSS plano, sin build). |

No hay servidor, base de datos propia, imágenes subidas ni JavaScript en la web
de ejemplo. Todo lo que se pueda ver tiene que salir de HTML y CSS.

### `index.html`

- `<title>Panadería La Espiga</title>`.
- Cabecera con la navegación común.
- `.hero` con el lema «Pan de masa madre, cada mañana», un párrafo y un botón
  `.button` que enlaza a `nosotros.html`.
- `.grid` con tres `.card`: hogaza rústica, croissant de mantequilla y tarta de
  queso.
- Pie con la dirección.

### `nosotros.html`

- `<title>Nosotros · Panadería La Espiga</title>`.
- Bloque `.content` con «Nuestra historia», dos párrafos y el horario.
- La misma cabecera y el mismo pie que la portada.

### `styles.css`

Define la paleta cálida y las clases que reutilizan las páginas:

| Clase | Uso |
|---|---|
| `.nav`, `.brand` | Barra de navegación y logotipo. |
| `.nav a.active` | Subrayado del enlace de la página actual. |
| `.hero` | Bloque centrado de la portada. |
| `.button` | Botón redondeado de llamada a la acción. |
| `.grid`, `.card` | Rejilla de productos y tarjetas. |
| `.content` | Columna estrecha para páginas de texto. |

La hoja está pensada para ampliarse: las páginas nuevas pueden reutilizar estas
clases sin añadir dependencias.

## Navegación compartida

La cabecera se genera con `navigation(active)` en
[`src/lib/site/navigation.ts`](../src/lib/site/navigation.ts). El menú tiene dos
enlaces:

- `index.html` → «Inicio».
- `nosotros.html` → «Nosotros».

El parámetro `active` añade `class="active"` al enlace correspondiente. Una
página que no esté en el menú (por ejemplo `contacto.html`) puede pasar un
identificador que no coincida con ninguno para no marcar nada.

Para añadir una sección nueva al menú hay que:

1. Añadir su entrada a `SITE_LINKS`.
2. Crear la página HTML que enlaza.
3. Pasar su identificador a `navigation(...)` desde cada página que quiera
   marcarla como activa.

## Cómo se copia y se sirve

1. `createRun()` ([`src/lib/engine.ts`](../src/lib/engine.ts)) inserta cada
   entrada de `BASE_SITE` en la tabla `files`, asociada al `run_id`. Cada
   petición trabaja sobre su propia copia.
2. Develop devuelve ficheros completos. El motor sanea las rutas: las pasa a
   minúsculas y solo acepta rutas relativas que terminen en `.html`, `.css` o
   `.js`, con segmentos `[a-z0-9_-]`. Una ruta fuera de la web se descarta.
3. `/preview/[runId]/[...path]` sirve el fichero desde la base de datos. Sin
   ruta, devuelve `index.html`. La búsqueda no distingue mayúsculas.
4. `/preview/original/[...path]` sirve la web de partida desde `BASE_SITE`, sin
   consultar la base de datos. El panel lo usa para el modo «Antes».
5. La respuesta HTML se envía con `Content-Security-Policy: sandbox
   allow-same-origin; script-src 'none'`, así que el HTML generado por la IA no
   ejecuta scripts ni accede al panel.

## Qué comprueba Testing en esta web

Testing escribe comprobaciones que se ejecutan con Cheerio sobre el HTML/CSS
real ([`src/lib/checks.ts`](../src/lib/checks.ts)). Los tipos disponibles son:

| Tipo | Qué comprueba |
|---|---|
| `file_exists` | El fichero existe. |
| `text_contains` | El texto visible contiene `value` (en CSS se compara sin espacios ni mayúsculas). |
| `selector_exists` | En HTML, el selector aparece al menos `value` veces; en CSS, existe una regla para él. |
| `link_to` | `file` enlaza a la página `value`. |
| `no_broken_links` | Todos los enlaces locales de `file` apuntan a ficheros existentes. |
| `labels_for_inputs` | Cada campo de formulario tiene su `<label>` (o `aria-label`). |

Además de los checks que escriba la IA, el motor añade siempre:

- Las comprobaciones fijas de la demo de contacto (`[demo]`) si la tarea habla
  de «contacto». Si menciona un formulario, exige `contacto.html`, `<form>`,
  `input[type="email"]`, `<textarea>`, botón de envío, etiquetas y
  `styles.css`; si menciona navegación o enlaces, exige que el menú de
  `index.html` y `nosotros.html` enlace a `contacto.html`.
- Un `no_broken_links` (`[web]`) para cada página HTML existente en esa ronda,
  recalculado para cubrir también las páginas nuevas.

Los checks se congelan en la primera ronda y se reutilizan en las siguientes.
Así el listón no cambia mientras Develop corrige.

## Probar el ejemplo

Con el servidor en marcha (`npm run dev`), pide por ejemplo:

> Añade una página de contacto a esta web

En modo simulado se reproduce el ciclo completo:

1. El Orquestador crea dos tareas: la página de contacto y el enlace desde la
   navegación.
2. Develop crea `contacto.html` con el título y un correo, pero sin formulario.
3. Testing lo detecta y devuelve la tarea.
4. Develop añade el formulario con nombre, email y mensaje, sus etiquetas y los
   estilos.
5. La segunda ronda pasa.

En el panel se puede comparar «Antes» y «Después», abrir la web a pantalla
completa y ver el código de cada fichero.

## Reglas para cambios en la web de ejemplo

- Mantén las rutas relativas y en minúsculas.
- Conserva la cabecera y el pie comunes; si añades una página, enlázala desde
  el menú y desde alguna página existente.
- Usa HTML semántico y pon `<label>` a cada campo de formulario.
- Reutiliza `styles.css` y sus clases antes de crear estilos nuevos.
- No cuentes con servidor, pagos reales, subida de imágenes ni JavaScript: un
  «comprar» es un botón o enlace visible; un fondo o una ilustración se hacen
  con CSS, emojis o SVG en línea.
- Cualquier enlace local debe apuntar a un fichero que exista: un enlace roto
  hace fallar la tarea.
