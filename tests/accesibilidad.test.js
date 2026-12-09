// Las «Reglas para toda pantalla nueva» de docs/accesibilidad.md que se pueden comprobar sin navegador (issue 14.6b).
// Revisan el HTML, los estilos y el código que arma las tarjetas, para que un PR que rompa una regla salga en rojo.
// Lo que necesita un navegador o una persona (foco, zoom, lector de pantalla) está en docs/accesibilidad.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const css = Object.fromEntries(readdirSync("css").map((f) => [f, readFileSync(`css/${f}`, "utf8")]));
const js = Object.fromEntries(readdirSync("js").map((f) => [f, readFileSync(`js/${f}`, "utf8")]));
const todoElCss = Object.values(css).join("\n");

const etiquetas = (nombre) => [...html.matchAll(new RegExp(`<${nombre}\\b[^>]*>`, "g"))].map((m) => m[0]);
const atributo = (etiqueta, nombre) => etiqueta.match(new RegExp(`\\s${nombre}="([^"]*)"`))?.[1];
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
/** El contenido de un elemento, a partir de su etiqueta de apertura (sirve para botones, enlaces y etiquetas sin anidar el mismo nombre). */
const contenidoDe = (nombre, desde) => { const fin = html.indexOf(`</${nombre}>`, desde); return html.slice(html.indexOf(">", desde) + 1, fin); };
const texto = (fragmento) => fragmento.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<span class="solo-lectores"[^>]*>([\s\S]*?)<\/span>/g, "$1").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

test("ningún id se repite (los lectores de pantalla y las etiquetas dependen de que sean únicos)", () => {
  const repetidos = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(repetidos, []);
});

test("todo for, aria-labelledby, aria-describedby y aria-controls apunta a un id que existe", () => {
  const rotos = [];
  for (const m of html.matchAll(/\s(for|aria-labelledby|aria-describedby|aria-controls)="([^"]+)"/g)) {
    for (const id of m[2].split(/\s+/)) if (!ids.includes(id)) rotos.push(`${m[1]}="${id}"`);
  }
  assert.deepEqual(rotos, []);
});

test("cada campo del formulario tiene su <label for>", () => {
  const conEtiqueta = new Set([...html.matchAll(/<label\b[^>]*\sfor="([^"]+)"/g)].map((m) => m[1]));
  const sinEtiqueta = [...etiquetas("input"), ...etiquetas("select"), ...etiquetas("textarea")]
    .filter((t) => atributo(t, "type") !== "hidden" && !conEtiqueta.has(atributo(t, "id") ?? ""))
    .map((t) => t.slice(0, 60));
  assert.deepEqual(sinEtiqueta, []);
});

test("todo <button> es de tipo «button» o «submit» y tiene un nombre (texto o aria-label)", () => {
  const problemas = [];
  for (const m of html.matchAll(/<button\b[^>]*>/g)) {
    const t = m[0];
    if (!/\stype="(button|submit)"/.test(t)) problemas.push(`sin type: ${t.slice(0, 70)}`);
    if (!atributo(t, "aria-label") && !atributo(t, "aria-labelledby") && texto(contenidoDe("button", m.index)) === "") problemas.push(`sin nombre: ${t.slice(0, 70)}`);
  }
  assert.deepEqual(problemas, []);
});

test("todo enlace tiene un nombre y los que abren otra pestaña llevan rel seguro", () => {
  const problemas = [];
  for (const m of html.matchAll(/<a\b[^>]*>/g)) {
    const t = m[0];
    if (!atributo(t, "aria-label") && texto(contenidoDe("a", m.index)) === "") problemas.push(`sin nombre: ${t.slice(0, 70)}`);
    if (atributo(t, "target") === "_blank" && !/noopener/.test(atributo(t, "rel") ?? "")) problemas.push(`_blank sin noopener: ${t.slice(0, 70)}`);
  }
  assert.deepEqual(problemas, []);
});

test("hay un solo <h1> y cada sección y cuadro tiene un nombre que apunta a un título que existe", () => {
  assert.equal(etiquetas("h1").length, 1);
  for (const t of [...etiquetas("section"), ...etiquetas("dialog")]) {
    const por = atributo(t, "aria-labelledby");
    assert.ok(por, `sin aria-labelledby: ${t.slice(0, 70)}`);
    assert.ok(ids.includes(por), `apunta a un id que no existe: ${por}`);
  }
  for (const t of etiquetas("section")) assert.match(html.slice(html.indexOf(t)), new RegExp(`<h2 id="${atributo(t, "aria-labelledby")}"`), "cada sección se nombra con su <h2>");
});

test("las imágenes decorativas (svg) se ocultan a los lectores de pantalla y las fotos llevan texto alternativo", () => {
  const sinOcultar = etiquetas("svg").filter((t) => atributo(t, "aria-hidden") !== "true");
  assert.deepEqual(sinOcultar, []);
  assert.deepEqual(etiquetas("img").filter((t) => atributo(t, "alt") === undefined), []);
  // las fotos que arma el código siempre reciben su alt
  assert.match(js["fotos.js"], /alt\b/);
});

test("los estilos: tamaños en rem, colores solo desde tokens.css y sin quitar el foco", () => {
  assert.deepEqual(todoElCss.match(/font-size:\s*[0-9.]+px/g) ?? [], [], "el tamaño de letra va en rem para que crezca con el navegador");
  // las sombras y el fondo oscurecido detrás de los cuadros no son colores de texto ni de fondo de lo que se lee
  const sinDecoracion = (c) => c.split("\n").filter((linea) => !/box-shadow|::backdrop/.test(linea)).join("\n");
  for (const archivo of ["base.css", "componentes.css"]) {
    assert.deepEqual(sinDecoracion(css[archivo]).match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g) ?? [], [], `${archivo} usa colores sueltos; deben salir de tokens.css`);
  }
  // el único outline:none permitido es el de los títulos que reciben el foco por código (tabindex="-1"), que no son controles
  const sinAro = [...todoElCss.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{[^{}]*outline:\s*(none|0)\b[^{}]*\}/g)].map((m) => m[1].trim());
  assert.deepEqual(sinAro, ['[tabindex="-1"]:focus']);
  assert.match(css["base.css"], /:focus-visible\s*\{[^}]*var\(--foco\)/, "el foco visible usa el color --foco");
  assert.match(css["base.css"], /:focus-visible\s*\{[^}]*3px/, "el aro del foco mide 3 px");
});

test("los estilos respetan «reducir movimiento» y el modo oscuro del sistema", () => {
  assert.match(css["base.css"], /@media \(prefers-reduced-motion: reduce\)[^{]*\{[^}]*animation: none/);
  assert.match(css["tokens.css"], /@media \(prefers-color-scheme: dark\)/);
  assert.match(html, /<meta name="color-scheme" content="light dark">/);
});

test("lo que se toca mide al menos 48 px (3rem) de alto", () => {
  const regla = (selector) => { const m = todoElCss.match(new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`)); return m?.[1] ?? ""; };
  for (const s of [".boton", ".pestana", ".campo input", ".campo select"]) assert.match(regla(s), /min-height:\s*3rem/, `${s} debe tener min-height: 3rem`);
});

test("el código que arma las tarjetas: botones con type, sin tabindex positivo, sin autofocus ni ventanas del navegador", () => {
  for (const [archivo, codigo] of Object.entries(js)) {
    assert.deepEqual([...codigo.matchAll(/el\("button",\s*\{(?![^}]*\btype:)/g)].map((m) => m[0]), [], `${archivo}: un botón sin type`);
    assert.doesNotMatch(codigo, /tabindex["']?\s*[:=]\s*["']?[1-9]/, `${archivo}: tabindex positivo cambia el orden de Tab`);
    assert.doesNotMatch(codigo, /\bautofocus\b/, `${archivo}: autofocus mueve el foco sin que la persona lo pida`);
    assert.doesNotMatch(codigo, /\b(alert|confirm|prompt)\(/, `${archivo}: las ventanas del navegador bloquean a los lectores de pantalla; usa <dialog>`);
  }
});

test("los resultados y errores que arma el código son avisos con rol (status o alert)", () => {
  for (const archivo of ["vista-revisar.js", "revisar.js", "vista-reembolsos.js", "vista-reportes.js"].filter((f) => js[f])) {
    // todo aviso de error que se crea lleva role="alert"
    for (const m of js[archivo].matchAll(/el\("p",\s*\{[^}]*aviso-error[^}]*\}/g)) assert.match(m[0], /role:\s*"alert"/, `${archivo}: aviso de error sin role="alert"`);
  }
});
