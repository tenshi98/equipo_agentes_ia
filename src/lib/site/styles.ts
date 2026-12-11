/**
 * Hoja de estilos común de la web de ejemplo.
 *
 * Es CSS plano, sin preprocesador ni framework: la web que generan los agentes
 * se sirve tal cual desde la base de datos. Los colores y el espaciado siguen
 * la paleta cálida de la panadería.
 *
 * Al añadir reglas nuevas, procura reutilizar las clases existentes
 * (`.nav`, `.button`, `.grid`, `.card`, `.content`) para que las páginas que
 * creen los agentes encajen con las originales.
 */
export const BASE_STYLES = `* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; color: #2b2118; background: #fffaf3; line-height: 1.6; }
.nav { display: flex; justify-content: space-between; align-items: center; padding: 1rem 2rem; background: #2b2118; }
.nav a { color: #fffaf3; text-decoration: none; }
.nav ul { display: flex; gap: 1.5rem; list-style: none; margin: 0; padding: 0; }
.nav a.active { border-bottom: 2px solid #e0a84f; }
.brand { font-weight: 700; font-size: 1.25rem; }
main { max-width: 960px; margin: 0 auto; padding: 2rem; }
.hero { text-align: center; padding: 3rem 1rem; }
.hero h1 { font-size: 2.25rem; margin: 0 0 .5rem; }
.button { display: inline-block; margin-top: 1rem; padding: .75rem 1.5rem; background: #e0a84f; color: #2b2118; border-radius: 999px; text-decoration: none; font-weight: 600; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem; }
.card { background: #fff; border: 1px solid #eadfce; border-radius: 12px; padding: 1.25rem; }
.content { max-width: 680px; }
footer { text-align: center; padding: 2rem; color: #7a6a58; font-size: .9rem; }
`;
