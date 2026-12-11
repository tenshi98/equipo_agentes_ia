/**
 * Navegación compartida por todas las páginas de la web de ejemplo.
 *
 * La web de partida es estática (HTML + CSS, sin build): cada página repite la
 * misma cabecera con el logotipo «La Espiga» y los enlaces a Inicio y Nosotros.
 * Centralizarla aquí evita que las páginas se desincronicen y deja un único
 * sitio donde añadir nuevas secciones.
 *
 * El parámetro `active` marca el enlace de la página actual con la clase
 * `active`, que `styles.css` subraya. Para una página nueva, añade su entrada
 * a `SITE_LINKS` y pasa su identificador desde la página.
 */

/** Identificador de la sección que se está viendo. */
export type SiteSection = "index" | "nosotros";

interface SiteLink {
  section: SiteSection;
  href: string;
  label: string;
}

/** Enlaces del menú, en el orden en que se muestran. */
const SITE_LINKS: readonly SiteLink[] = [
  { section: "index", href: "index.html", label: "Inicio" },
  { section: "nosotros", href: "nosotros.html", label: "Nosotros" },
];

/**
 * Devuelve el HTML de la cabecera de navegación.
 *
 * @param active Sección de la página que se está renderizando; su enlace
 *   recibe `class="active"`. Las páginas que no están en el menú (por ejemplo
 *   `contacto.html`) pueden pasar una sección que no exista para no marcar
 *   ningún enlace.
 */
export function navigation(active: SiteSection | string): string {
  const items = SITE_LINKS.map(
    ({ section, href, label }) =>
      `\n        <li><a href="${href}"${active === section ? ' class="active"' : ""}>${label}</a></li>`,
  ).join("");

  return `
    <nav class="nav">
      <a href="index.html" class="brand">La Espiga</a>
      <ul>${items}
      </ul>
    </nav>`;
}
