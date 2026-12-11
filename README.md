# Equipo de 3 agentes de IA · web de panadería

Una demo interactiva donde tres agentes de IA (Orquestador, Develop y Testing) colaboran para construir y verificar una web estática de una panadería. Un cuarto agente, **Documentation**, mantiene este README y la carpeta `docs/` al día después de cada cambio aprobado.

La demo funciona sin configurar nada: sin claves de IA los agentes responden en modo simulado y, sin `DATABASE_URL`, se usa PGlite en memoria. Para usar IA real y persistencia solo hay que rellenar las variables de entorno.

---

## Tabla de contenidos

1. [Tecnologías](#tecnologías)
2. [Cómo funciona](#cómo-funciona)
3. [Checklists y comprobaciones deterministas](#comprobaciones-deterministas)
4. [IA, respaldos y límites](#ia-respaldos-y-límites)
5. [Estados de la ejecución](#estados)
6. [Ejecución paso a paso](#ejecución-paso-a-paso)
7. [Base de datos](#base-de-datos)
8. [Panel de control](#panel)
9. [API](#api)
10. [Estructura del proyecto](#estructura-del-proyecto-resumen)
11. [Ejecutar en local](#ejecutar-en-local)
12. [Variables de entorno](#variables-de-entorno)
13. [Desplegar en Vercel](#desplegar-en-vercel)
14. [Agentes del repositorio](#agentes-del-repositorio)
15. [Solución de problemas](#solución-de-problemas)
16. [Limitaciones](#limitaciones)
17. [Documentación](#documentación)

---

## Tecnologías

- **App:** Next.js 16.4.6 (App Router), React 19.3, Tailwind CSS 4.3 y TypeScript 5.
- **IA:** Gemini (`@google/genai`) con respaldos opcionales en Groq y OpenRouter.
- **Datos:** Neon Postgres en producción; PGlite en memoria en local si no hay `DATABASE_URL`.
- **Web de ejemplo:** HTML y CSS estáticos, sin build ni servidor.
- **Comprobaciones:** Cheerio ejecuta los checks sobre el HTML/CSS real.
- **Previsualización:** la web generada se sirve desde la base de datos en un iframe aislado y sin ejecutar scripts.

La web de ejemplo está documentada en [`docs/web-panaderia.md`](docs/web-panaderia.md). Su código vive en `src/lib/site/`, separado en `index.ts` (páginas), `navigation.ts` (menú común) y `styles.ts` (hoja de estilos).

## Cómo funciona

Hay dos flujos distintos:

- **La app** usa tres agentes en tiempo de ejecución: Orquestador, Develop y Testing. Son los que reciben la petición y modifican la web de la panadería.
- **El repositorio** añade un cuarto agente, Documentation, que no participa en la ejecución de la app: mantiene `README.md` y `docs/` cuando termina un cambio aprobado.

### Flujo de la app

```
Petición ──► ORQUESTADOR ──► 1-3 tareas (una por cambio, con criterios de aceptación comprobables)
                 │
                 ▼  asigna las tareas, una tras otra
           DEVELOP ──► reescribe los ficheros completos en la BD
                 ▲              │
    informe de    │              ▼  cuando Develop ha entregado todas
    fallos        └──────── TESTING ──► una llamada: checks + revisión
    (solo las que fallan;                 ejecuta los checks con Cheerio
     máx. 3 rondas)                       ✓ todo pasa → fin
```

| Agente | Qué hace | Salida (JSON validado con Zod) |
|---|---|---|
| **Orquestador** | Lee la petición y la web, la divide en 1-3 tareas ordenadas con criterios de aceptación comprobables, asigna cada tarea a Develop, escala las bloqueadas y cierra con un resumen. | `{ analysis, tasks[{ title, description, acceptance[] }] }` |
| **Develop** | Implementa la tarea devolviendo los ficheros completos que crea o modifica. Si recibe un informe de Testing, corrige esos fallos. | `{ summary, files[{ path, content }] }` |
| **Testing** | Escribe comprobaciones (`file_exists`, `text_contains`, `selector_exists`, `link_to`, `no_broken_links`, `labels_for_inputs`) y hace una revisión de QA. Recibe en una sola llamada todas las tareas entregadas que necesitan IA y devuelve un resultado por tarea. Los checks no los evalúa el LLM: se ejecutan con Cheerio sobre el HTML/CSS real. | `{ results[{ task, checks[], review{ approved, issues[] } }] }` |

**Ahorro de llamadas a la IA**

- El Orquestador agrupa por cambio, no por fichero.
- Testing prueba en **una sola llamada** todas las tareas que Develop acaba de entregar; solo vuelven a Develop las que fallan.
- Si una tarea ya tiene los checks escritos y la revisión anterior estaba aprobada, la siguiente ronda ejecuta esos checks **sin llamar a la IA** («repetidas sin IA» en el panel).
- El resumen final indica cuántas llamadas reales a la IA gastó la petición (si hubo alguna).

Con 3 tareas sin fallos: 1 (plan) + 3 (Develop) + 1 (Testing) = 5 llamadas, en lugar de 7 si Testing probara cada tarea por separado.

Los checks se fijan en la primera ronda y se reutilizan en las siguientes para que el listón no cambie mientras Develop corrige. Una tarea solo pasa si todos sus checks pasan **y** la revisión de QA la aprueba. Tras 3 rondas fallidas la tarea queda **bloqueada** y el Orquestador sigue con el resto.

### Flujo del repositorio

```
Petición
   │
   ▼
ORCHESTRATOR ──► DEVELOP ──► TESTING ──► ¿aprobado?
   ▲                ▲            │            │
   │                └── fallos ──┘            │ sí
   │                                         ▼
   └────────────── cierra ◄────────── DOCUMENTATION
                                      (README.md y docs/)
```

| Agente | Qué hace | Cuándo interviene |
|---|---|---|
| **Orchestrator** | Divide el trabajo en tareas con criterios de aceptación, delega en Develop, recibe el informe de Testing y cierra con un resumen. | Al inicio de cada cambio. |
| **Develop** | Implementa los cambios y corrige los fallos que devuelve Testing. | Tras el reparto de tareas y en cada ronda de correcciones. |
| **Testing** | Revisa el diff de forma independiente, ejecuta `npm run build` si hay cambios de código y devuelve los fallos. | Después de cada entrega de Develop. |
| **Documentation** | Actualiza `README.md` y `docs/` con lo que el código hace de verdad; no implementa funcionalidades ni corrige código de producto. | Al cerrar un cambio aprobado que afecte a instalación, variables, API, esquema, web de ejemplo o documentación desactualizada. |

No son los mismos agentes que los de la app: los de la app están en `src/lib/agents/` y se ejecutan en cada petición; los del repositorio están en `agents/` y se usan para mantener el proyecto. La app se queda en tres agentes porque Testing ya cubre la revisión independiente; Documentation es un paso posterior del flujo de mantenimiento, no una cuarta llamada por ronda.

## Comprobaciones deterministas

El LLM decide **qué** comprobar; el código decide **si pasa**. Los checks se ejecutan en [`src/lib/checks.ts`](src/lib/checks.ts) con Cheerio y normalizan texto, CSS, selectores y rutas para no fallar por espacios, mayúsculas o comillas. Se evalúan contra el contenido actual de los ficheros guardados en la base de datos, no contra la respuesta del modelo.

| Tipo | Qué comprueba |
|---|---|
| `file_exists` | Existe el fichero. |
| `text_contains` | El texto visible contiene el valor indicado. En CSS se ignoran espacios y mayúsculas. |
| `selector_exists` | En HTML, el selector aparece al menos N veces; en CSS, existe una regla para el selector. |
| `link_to` | El fichero enlaza a la página indicada. |
| `no_broken_links` | Todos los enlaces locales apuntan a ficheros existentes. |
| `labels_for_inputs` | Cada campo de formulario tiene su `<label>` (o `aria-label`). |

Cuando un check falla, Develop recibe el tipo, el selector, el fichero y el detalle exacto para corregirlo sin adivinar.

Además de los checks que escribe la IA, el motor añade comprobaciones fijas:

- Las de la demo de contacto (`[demo]`) cuando la tarea habla de «contacto». Si menciona un formulario, exige `contacto.html`, `<form>`, `input[type="email"]`, `<textarea>`, botón de envío, etiquetas y `styles.css`; si menciona navegación o enlaces, exige que el menú de `index.html` y `nosotros.html` enlace a `contacto.html`.
- Un `no_broken_links` (`[web]`) para **cada** página HTML existente en esa ronda, recalculado para cubrir también las páginas nuevas.

Cada ronda queda guardada en `tasks.history` (resumen de Develop, ficheros tocados y resultado check a check). El panel la muestra como «Intentos #1, #2…» al pulsar la tarea.

## IA, respaldos y límites

- Las claves se leen solo en el servidor (`src/lib/llm.ts`, módulo `server-only`); nunca llegan al navegador.
- Sin `GEMINI_API_KEY` (o con `AGENTS_MOCK=1`) los agentes usan respuestas simuladas y no llaman a ninguna IA, aunque haya claves de respaldo.

### Cadena automática

Cada llamada prueba en orden y solo pasa a la siguiente si el fallo es temporal (saturado, sin respuesta, 429, modelo no disponible o JSON no válido):

| Orden | Proveedor | Modelo por defecto | Variable | Tiempo por intento |
|---|---|---|---|---|
| 1 | Gemini | `gemini-3.1-flash-lite` | `GEMINI_MODEL` | 50 s, con 2 intentos |
| 2 | Groq | `openai/gpt-oss-120b` | `GROQ_MODEL` | 35 s |
| 3 | OpenRouter | `nvidia/nemotron-3.5-super-vl:free` | `OPENROUTER_MODEL` | 90 s |

Groq y OpenRouter solo entran en la cadena si tienen clave. La lista de modelos gratuitos de OpenRouter cambia a menudo: si el modelo da 404, se cambia con `OPENROUTER_MODEL`.

- **Elegir la IA.** En la portada se puede dejar «Automático» o elegir Gemini, Groq u OpenRouter. Gemini aparece siempre; Groq y OpenRouter solo si tienen clave. Con IA real, una opción elegida a mano se usa sola, sin respaldo, y dispone de 180 s repartidos entre sus intentos.
- Una **clave inválida** no pasa al siguiente modelo: detiene la ejecución con un mensaje claro. Un 429, una saturación o una respuesta con JSON inválido, en cambio, sí prueba el respaldo en modo automático.
- Si OpenRouter responde que la cuenta no tiene plan activo (límite 0), en automático se salta; si se eligió a mano, se detiene con instrucciones. Un 429 normal se reintenta como en el resto de la cadena.
- Cada respuesta real de la IA lleva una etiqueta con el modelo que respondió y, al pasar el ratón, muestra qué modelos fallaron antes. La cabecera enseña la cadena configurada.

### Presupuesto de tiempo y reintentos

- Cada **paso** de la ejecución tiene un presupuesto de 230 s. El lock de la base de datos dura 280 s y el endpoint `/step` declara `maxDuration = 300`.
- Si **ninguna** IA responde, el motor reintenta el paso hasta 5 veces seguidas con 15 s de espera. Si todas devuelven 429, el panel muestra un banner y reintenta tras 30 s, como máximo 3 veces. Los errores técnicos repetidos también detienen la ejecución tras tres fallos seguidos.
- Durante esas esperas el lock se mantiene para que ninguna pestaña reintente antes de tiempo. En todos los casos se muestra un mensaje claro.

## Estados

| Ámbito | Estados |
|---|---|
| **Tarea** | `pending` → `developing` → `testing` → (`changes_requested` → `developing` → `testing`)* → `passed` \| `blocked` |
| **Agente** | `En espera` · `Trabajando` · `Esperando` · `Terminado` · `Error` |
| **Petición** | `Planificando` → `En curso` → `Completada` \| `Con incidencias` \| `Fallida` |

Una tarea bloqueada no impide terminar el resto: la petición acaba en `Con incidencias` si alguna no se superó.

## Ejecución paso a paso

Cada `POST /api/runs/:id/step` avanza la ejecución **un paso** (como máximo una llamada a un agente), para que cada función serverless sea corta. No hay colas ni workers: el panel llama a `/step` en bucle mientras la ejecución está viva y consulta el estado cada 1,5 s.

- Entre pasos normales espera 400 ms.
- Si recibe `409` o falla la red, espera 3 s.
- Si recibe `rate_limited`, espera el `retryAfterMs` indicado por el servidor.

Un lock en la base de datos (`runs.locked_until`) impide que dos pestañas avancen la misma ejecución a la vez: la segunda recibe `409` y espera. Si cierras la pestaña, la ejecución se pausa y continúa al volver a abrirla.

## Base de datos

| Tabla | Contenido |
|---|---|
| `runs` | Petición, estado, resumen, IA elegida y estado de cada agente (`agents` JSONB). |
| `tasks` | Tareas, criterios, nº de rondas, checks, último informe e historial de intentos. |
| `files` | Copia de la web de cada ejecución (lo que escribe Develop). |
| `events` | Registro de actividad de cada agente, con el uso de tokens cuando hay llamada real. |

`tasks.history` guarda un intento por ronda y `runs.ai` la IA elegida al crear la petición. El esquema se crea y actualiza de forma idempotente en la primera consulta (`src/lib/db.ts`): no hay migraciones versionadas. Sin `DATABASE_URL` se usa PGlite (Postgres en memoria): los datos se pierden al reiniciar el servidor.

## Panel

- Tarjetas de los tres agentes con su estado en vivo y lo último que han hecho.
- Tablero de tareas: Pendiente · En desarrollo · En testing · Con fallos · Terminadas, con la ronda (`2/3`) y los checks que pasan.
- Detalle de cada tarea: criterios, historial e intentos con el resultado check a check y la revisión de Testing.
- Web resultante en modos **Antes**, **Después**, **Comparar** y **Código**, con etiquetas de fichero nuevo o cambiado.
- Registro de actividad de todos los agentes.
- Banner si las IAs devuelven 429 y etiquetas de la IA que respondió.
- Botón para pausar o reanudar el avance automático de esa pestaña.
- Eliminación de una petición en dos pasos.
- Tema claro/oscuro persistido en `localStorage`.

La portada lista las **últimas 30 peticiones** con sus tareas superadas y el número de llamadas reales a la IA. Las anteriores siguen en la base de datos, pero no se muestran.

## API

| Ruta | Método | Uso |
|---|---|---|
| `/api/ai` | `GET` | IAs disponibles, cadena automática y si está activo el modo simulado. |
| `/api/runs` | `GET` | Últimas 30 peticiones con tareas superadas y llamadas a la IA. |
| `/api/runs` | `POST` | Crea una petición (`{ request, ai? }`). Valida 5-500 caracteres, IA disponible y `RUNS_PER_HOUR`; devuelve `201 { id }`, `400` o `429` con `{ error }`. |
| `/api/runs/:id` | `GET` | Petición, tareas, eventos, ficheros y metadatos de la IA. Devuelve `404` si no existe. |
| `/api/runs/:id` | `DELETE` | Borra la petición y, en cascada, tareas, ficheros y eventos. Devuelve `204` o `404`. |
| `/api/runs/:id/step` | `POST` | Avanza un paso. Devuelve `409` si otra pestaña tiene el lock. `maxDuration = 300`. |
| `/preview/:runId/*` | `GET` | Sirve la web generada desde la base de datos. Sin ruta devuelve `index.html`. |
| `/preview/original/*` | `GET` | Sirve la web de partida sin tocar la base de datos. |

No hay autenticación: cualquier persona con la URL puede crear o borrar peticiones. El límite global por hora es la única protección contra el abuso de la demo.

## Estructura del proyecto resumen

```
agents/                          agentes del repositorio (no de la app)
  orchestrator.md                coordina el trabajo
  develop.md                     implementa
  testing.md                     revisa
  documentation.md               mantiene README y docs
docs/
  web-panaderia.md               documentación de la web de ejemplo
src/
  app/
    api/
      ai/route.ts
      runs/route.ts
      runs/[id]/route.ts
      runs/[id]/step/route.ts
    preview/[runId]/[[...path]]/route.ts
    runs/[id]/page.tsx
    layout.tsx
    page.tsx
    globals.css
  components/
    run-dashboard.tsx            panel en vivo
    theme-toggle.tsx
    inline-script.tsx
    ui.ts
  lib/
    agents/
      orchestrator.ts            prompt + esquema del Orquestador
      developer.ts               prompt + esquema de Develop
      tester.ts                  prompt + esquema de Testing
      shared.ts                  utilidades de los prompts
    site/
      index.ts                   web de partida (páginas + estilos)
      navigation.ts              navegación común
      styles.ts                  hoja de estilos
    checks.ts                    ejecución determinista de los checks
    db.ts                        Neon / PGlite + esquema
    engine.ts                    máquina de estados (un paso por llamada)
    llm.ts                       Gemini + respaldos, JSON validado con Zod
    llm-errors.ts                traducción de errores de las APIs
    theme.ts                     tema claro/oscuro
    types.ts                     tipos y constantes compartidas
.env.example                     variables de entorno de ejemplo
next.config.ts                   configuración de Next.js
package.json                     scripts y dependencias
tsconfig.json                    configuración de TypeScript
```

## Ejecutar en local

Necesitas Node.js 20.9 o superior y npm. No hace falta configurar claves ni una base de datos para probar la demo. En la raíz del proyecto:

```bash
npm install
cp .env.example .env.local   # opcional: sin claves funciona en modo simulado
npm run dev
```

Para comprobar el build de producción:

```bash
npm run build
npm run start
```

No hay scripts `lint` ni `test`: la verificación del repositorio se apoya en `npm run build` y en la revisión del agente Testing.

Abre [http://localhost:3000](http://localhost:3000) y prueba con:

> Añade una página de contacto a esta web

Sin claves, el **modo simulado** reproduce el ciclo completo: Develop crea `contacto.html` sin formulario, Testing lo detecta y Develop lo añade en la segunda ronda. También puedes usar `AGENTS_MOCK=1` para forzar el modo simulado aunque haya una clave:

```bash
AGENTS_MOCK=1 npm run dev
```

Si copias `.env.example` tal cual, los valores de ejemplo cuentan como «sin clave» y «sin base de datos»: seguirás en modo simulado y con PGlite en memoria. Sustituye las claves para usar IA real y `DATABASE_URL` para usar Neon.

## Variables de entorno

| Variable | Obligatoria | Uso |
|---|---|---|
| `GEMINI_API_KEY` | Para IA real | Clave de [Google AI Studio](https://aistudio.google.com/apikey). Sin ella (o con el valor de ejemplo) se usa el modo simulado. |
| `GEMINI_MODEL` | No | Modelo de Gemini. Por defecto `gemini-3.1-flash-lite`. |
| `GROQ_API_KEY` | No | Clave de [Groq](https://console.groq.com/keys); activa el primer respaldo cuando hay IA real. |
| `GROQ_MODEL` | No | Por defecto `openai/gpt-oss-120b`. |
| `OPENROUTER_API_KEY` | No | Clave de [OpenRouter](https://openrouter.ai/settings/keys); activa el segundo respaldo cuando hay IA real. |
| `OPENROUTER_MODEL` | No | Por defecto `nvidia/nemotron-3.5-super-vl:free`. |
| `DATABASE_URL` | No | Postgres de Neon. Sin ella (o con el valor de ejemplo) se usa PGlite en memoria. |
| `RUNS_PER_HOUR` | No | Límite global de peticiones nuevas por hora. Por defecto `20`. |
| `AGENTS_MOCK` | No | `1` fuerza el modo simulado. |

Las claves se leen solo en el servidor. No les pongas el prefijo `NEXT_PUBLIC_`.

## Desplegar en Vercel

1. Sube el repositorio a GitHub e impórtalo en Vercel (o usa `npx vercel`).
2. Configura `DATABASE_URL` con una base de datos Neon (por ejemplo, desde la integración de Neon en Vercel).
3. En **Settings → Environment Variables**, añade `GEMINI_API_KEY` y, si quieres respaldos, `GROQ_API_KEY` y `OPENROUTER_API_KEY`. Opcionalmente, configura `GEMINI_MODEL`, `GROQ_MODEL`, `OPENROUTER_MODEL` y `RUNS_PER_HOUR`.
4. Vuelve a desplegar.

El endpoint `/api/runs/:id/step` declara `maxDuration = 300`; el lock de 280 s deja margen para terminar el paso antes de que Vercel corte la función.

## Agentes del repositorio

La carpeta [`agents/`](agents/) contiene las instrucciones para mantener este repositorio con un agente principal y subagentes:

- [`orchestrator.md`](agents/orchestrator.md): divide el trabajo, delega y cierra.
- [`develop.md`](agents/develop.md): implementa los cambios.
- [`testing.md`](agents/testing.md): revisa de forma independiente y devuelve los fallos.
- [`documentation.md`](agents/documentation.md): actualiza `README.md` y `docs/` después de un cambio aprobado.

No son los mismos que los agentes de la app. Los de la app son los tres que planifican, escriben y prueban la web de la panadería en tiempo de ejecución (`src/lib/agents/`). El flujo del repositorio cierra con Documentation, que mantiene `README.md` y `docs/`; la app se queda en tres agentes porque Testing ya cubre la revisión independiente y una cuarta llamada por ronda solo añadiría coste y latencia.

## Solución de problemas

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| Los agentes responden con datos de ejemplo | Falta `GEMINI_API_KEY`, tiene el valor de ejemplo o `AGENTS_MOCK=1` está activo. | Configura una clave real, revisa que no tenga comillas ni espacios y reinicia el servidor. |
| Aparece el banner de 429 en el panel | Cuota o capacidad de las IAs gratuitas agotada. | Espera y pulsa «Reanudar»; revisa las cuotas o elige otra IA o «Automático». |
| Al crear la petición recibes 429 | Se alcanzó el límite `RUNS_PER_HOUR`. | Espera a que pase la hora o sube el límite en el servidor. |
| La ejecución no avanza | La pestaña está cerrada, el avance está en pausa o otra pestaña tiene el lock. | Vuelve a abrir `/runs/:id`, pulsa «Reanudar» y espera si hay otra pestaña trabajando. |
| Las peticiones desaparecen al reiniciar | Estás usando PGlite en memoria. | Configura `DATABASE_URL` con una base de datos Neon. |
| La vista previa devuelve 404 | El fichero todavía no existe o la tarea no lo creó. | Revisa las tareas y sus checks; espera a que la ejecución termine. |
| La IA devuelve un error de clave | La clave es inválida o tiene permisos incorrectos. | Corrige la variable en el servidor, sin comillas ni espacios, y vuelve a desplegar. |
| `npm run build` falla | Error de TypeScript o de compilación de Next.js. | Lee el error del build y corrige el código; no lo sustituyas por una revisión de documentación. |

## Limitaciones

- **Los checks solo cubren lo que se planificó.** Testing contrasta los criterios con la petición original, pero si el plan y la revisión pasan por alto un requisito, los checks automáticos no lo detectan.
- **La web es estática.** No hay servidor, pagos reales ni subida de imágenes: «comprar» es un botón o enlace visible, y un fondo o una ilustración se hace con CSS, emojis o SVG en línea.
- **Los planes gratuitos fallan.** Gemini, Groq y OpenRouter pueden estar saturados o sin cuota. La cadena de respaldo lo mitiga; si fallan todas, la petición espera y reintenta.
- **El resultado varía.** La misma petición puede producir resultados distintos.
- **PGlite es en memoria.** En local sin `DATABASE_URL`, las peticiones se pierden al reiniciar el servidor.
- **La ejecución necesita una pestaña abierta.** El panel es quien llama a `/step`; si se cierra, el trabajo se pausa.
- **Límite global.** Por defecto se aceptan 20 peticiones nuevas por hora (`RUNS_PER_HOUR`). No hay límite por IP ni autenticación: es una demo, no un servicio multiusuario.
- **La portada solo muestra 30 peticiones.** Las anteriores siguen en la base de datos, pero no aparecen en la lista.
- **El esquema no usa migraciones versionadas.** Se crea y actualiza en la primera consulta con `CREATE TABLE IF NOT EXISTS` y `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.
- **La previsualización no ejecuta scripts.** El HTML generado se sirve en un sandbox con `script-src 'none'`.
- **No hay suite de tests automatizada.** La verificación del repositorio se apoya en `npm run build` y en la revisión del agente Testing.

## Documentación

- Este `README.md` es la referencia única del proyecto.
- [`docs/web-panaderia.md`](docs/web-panaderia.md) documenta la web de ejemplo: estructura, navegación, copia y previsualización, checks y flujo simulado.
- [`agents/`](agents/) contiene las instrucciones del flujo de mantenimiento del repositorio (Orchestrator, Develop, Testing y Documentation).