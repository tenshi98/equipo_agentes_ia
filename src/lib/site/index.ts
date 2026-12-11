/**
 * Web de partida («La Espiga») sobre la que trabajan los agentes.
 *
 * Es una web estática de tres ficheros: dos páginas HTML y una hoja de estilos.
 * No hay servidor, build ni imágenes subidas; todo lo que los agentes crean
 * debe poder verse con HTML y CSS.
 *
 * Cada petición recibe su propia copia en la tabla `files` (ver
 * `src/lib/engine.ts`), de modo que los cambios de una ejecución no afectan a
 * otra. `/preview/original/…` sirve estos mismos ficheros sin tocar la base de
 * datos, para poder comparar el antes y el después en el panel.
 *
 * Documentación detallada: `docs/web-panaderia.md`.
 */
import { navigation } from "./navigation";
import { BASE_STYLES } from "./styles";

/** Pie de página repetido en todas las páginas. */
const FOOTER = `    <footer>
      <p>© Panadería La Espiga · Calle del Horno 12, Valencia</p>
    </footer>`;

/**
 * Portada: presentación, tres productos destacados y un botón que lleva a
 * «Nosotros». Es la página que se muestra por defecto en la previsualización.
 */
const INDEX_PAGE = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Panadería La Espiga</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <header>${navigation("index")}
    </header>
    <main>
      <section class="hero">
        <h1>Pan de masa madre, cada mañana</h1>
        <p>Horneamos en Valencia desde 1987 con harinas ecológicas y fermentaciones largas.</p>
        <a class="button" href="nosotros.html">Conócenos</a>
      </section>
      <section class="grid">
        <article class="card">
          <h2>Hogaza rústica</h2>
          <p>Corteza crujiente y miga alveolada. 24 horas de fermentación.</p>
        </article>
        <article class="card">
          <h2>Croissant de mantequilla</h2>
          <p>Laminado a mano con mantequilla AOP.</p>
        </article>
        <article class="card">
          <h2>Tarta de queso</h2>
          <p>Cremosa por dentro, tostada por fuera.</p>
        </article>
      </section>
    </main>
${FOOTER}
  </body>
</html>
`;

/**
 * Página «Nosotros»: historia del obrador y horario de apertura. Sirve de
 * plantilla sencilla (título + párrafos dentro de `.content`) para las páginas
 * que creen los agentes.
 */
const ABOUT_PAGE = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Nosotros · Panadería La Espiga</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <header>${navigation("nosotros")}
    </header>
    <main>
      <section class="content">
        <h1>Nuestra historia</h1>
        <p>La Espiga nació como un pequeño obrador familiar. Hoy seguimos amasando a mano y apostando por el producto local.</p>
        <p>Abrimos de martes a domingo, de 7:30 a 14:30.</p>
      </section>
    </main>
${FOOTER}
  </body>
</html>
`;

/** Páginas HTML de la web de partida, indexadas por su ruta relativa. */
export const BASE_PAGES: Record<string, string> = {
  "index.html": INDEX_PAGE,
  "nosotros.html": ABOUT_PAGE,
};

/**
 * Ficheros completos de la web de partida (páginas + estilos), indexados por
 * ruta relativa. Es lo que se copia en la tabla `files` al crear una petición.
 */
export const BASE_SITE: Record<string, string> = {
  ...BASE_PAGES,
  "styles.css": BASE_STYLES,
};
