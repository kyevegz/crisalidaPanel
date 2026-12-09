import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { SECCIONES } from "../js/rutas.js";
import { FILTROS, FILTRO_INICIAL } from "../js/reporte.js";

const html = readFileSync("index.html", "utf8");

test("la página está en español y no se indexa", () => {
  assert.match(html, /<html lang="es">/);
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
});

test("tiene enlace para saltar al contenido y un título", () => {
  assert.match(html, /<a class="saltar" href="#contenido">/);
  assert.match(html, /<title>[^<]+<\/title>/);
  assert.match(html, /<main id="contenido"/);
});

test("el botón del correo abre Gmail en otra pestaña, con rel seguro y aviso para lectores de pantalla", () => {
  const enlace = html.match(/<a[^>]*mail\.google\.com[^>]*>/)?.[0] ?? "";
  assert.ok(enlace, "no hay enlace a Gmail");
  assert.match(enlace, /authuser=crisalida\.app@gmail\.com/);
  assert.match(enlace, /target="_blank"/);
  assert.match(enlace, /rel="noopener"/);
  assert.match(html, /\(se abre en otra pestaña\)/);
});

test("las mariposas decorativas se ocultan a los lectores de pantalla", () => {
  const svgs = html.match(/<svg[^>]*class="mariposa"[^>]*>/g) ?? [];
  assert.ok(svgs.length >= 1);
  for (const svg of svgs) assert.match(svg, /aria-hidden="true"/);
});

test("cada sección tiene su pestaña, su bloque y su título", () => {
  for (const { id } of SECCIONES) {
    assert.match(html, new RegExp(`href="#${id}" data-seccion="${id}"`), `falta la pestaña ${id}`);
    assert.match(html, new RegExp(`id="seccion-${id}"`), `falta el bloque ${id}`);
    assert.match(html, new RegExp(`id="titulo-${id}" tabindex="-1"`), `falta el título ${id}`);
  }
});

test("solo una pestaña empieza marcada como actual", () => {
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
});

test("no hay manejadores en línea ni scripts de otros sitios", () => {
  assert.ok(!/\son(click|load|error|change)=/i.test(html));
  const scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  for (const src of scripts) assert.ok(!/^https?:/.test(src), `script externo: ${src}`);
});

test("el sitio no guarda claves ni tokens", () => {
  const clave = /(sk|pk|rk)_(test|live)_|whsec_|acct_|AIza[0-9A-Za-z_-]{20,}/;
  const archivos = ["index.html", ...readdirSync("js").map((f) => `js/${f}`), ...readdirSync("css").map((f) => `css/${f}`)];
  for (const archivo of archivos) assert.ok(!clave.test(readFileSync(archivo, "utf8")), `${archivo} parece traer una clave`);
});

test("lo oculto con «hidden» de verdad no se ve (las tarjetas usan display:flex)", () => {
  assert.match(readFileSync("css/base.css", "utf8"), /\[hidden\]\s*\{\s*display:\s*none\s*!important/);
});

// ---------------------------------------------------------------- 14.2b: inicio de sesión

const abreEtiqueta = (id) => html.match(new RegExp(`<[a-z]+[^>]*\\bid="${id}"[^>]*>`))?.[0] ?? "";

test("el formulario de acceso tiene etiquetas ligadas a sus campos", () => {
  assert.match(html, /<label for="correo">Correo<\/label>/);
  assert.match(html, /<label for="contrasena">Contraseña<\/label>/);
  assert.match(abreEtiqueta("correo"), /type="email"/);
  assert.match(abreEtiqueta("contrasena"), /type="password"/);
});

test("los campos ayudan al gestor de contraseñas y no corrigen ni capitalizan el correo", () => {
  assert.match(abreEtiqueta("correo"), /autocomplete="username"/);
  assert.match(abreEtiqueta("correo"), /autocapitalize="off"/);
  assert.match(abreEtiqueta("correo"), /spellcheck="false"/);
  assert.match(abreEtiqueta("contrasena"), /autocomplete="current-password"/);
});

test("el botón de ver la contraseña es un botón normal, con nombre claro y ligado al campo", () => {
  const b = abreEtiqueta("ver-contrasena");
  assert.match(b, /<button/);
  assert.match(b, /type="button"/);
  assert.match(b, /aria-controls="contrasena"/);
  assert.match(html, /Mostrar<span class="solo-lectores"> contraseña<\/span>/);
});

test("los errores se anuncian solos (alert) y los avisos con calma (status); los campos los apuntan", () => {
  assert.match(abreEtiqueta("error-acceso"), /role="alert"/);
  assert.match(abreEtiqueta("estado-acceso"), /role="status"/);
  assert.match(abreEtiqueta("correo"), /aria-describedby="error-acceso"/);
  assert.match(abreEtiqueta("contrasena"), /aria-describedby="error-acceso"/);
});

test("el formulario valida por su cuenta (novalidate) y tiene botón de envío", () => {
  assert.match(abreEtiqueta("formulario-acceso"), /novalidate/);
  assert.match(abreEtiqueta("entrar"), /type="submit"/);
});

test("sin sesión no se ve nada: acceso, secciones, pestañas y Salir nacen ocultos, antes de que corra el JS", () => {
  for (const id of ["acceso", "navegacion", "acciones"]) assert.match(abreEtiqueta(id), /\bhidden\b/, id);
  for (const { id } of SECCIONES) assert.match(abreEtiqueta(`seccion-${id}`), /\bhidden\b/, id);
});

test("hay botón Salir", () => {
  assert.match(html, /<button[^>]*>\s*Salir\s*<\/button>/);
});

test("la política de contenido solo deja scripts propios y no tiene la dirección del servidor", () => {
  const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] ?? "";
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'none'/);
  assert.doesNotMatch(csp, /unsafe-inline.*script|script-src[^;]*unsafe/);
  assert.doesNotMatch(html, /onrender\.com|localhost|127\.0\.0\.1/);
});

test("la sesión no se guarda en lugares que sobreviven a la pestaña", () => {
  for (const f of readdirSync("js").filter((n) => n.endsWith(".js"))) {
    const codigo = readFileSync(`js/${f}`, "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.doesNotMatch(codigo, /localStorage|document\.cookie|indexedDB/, f);
  }
});

// ---------------------------------------------------------------- 14.3b: Por revisar

test("«Por revisar» tiene sus zonas: resultado (status), error (alert), nota, lista y botón Actualizar", () => {
  assert.match(abreEtiqueta("resultado-revisar"), /role="status"/);
  assert.match(abreEtiqueta("error-revisar"), /role="alert"/);
  assert.match(abreEtiqueta("resultado-revisar"), /tabindex="-1"/);   // para poder llevar el foco ahí tras resolver
  assert.match(abreEtiqueta("error-revisar"), /tabindex="-1"/);
  assert.match(abreEtiqueta("lista-revisar"), /aria-busy="false"/);
  assert.match(abreEtiqueta("actualizar-revisar"), /<button/);
  assert.match(html, /id="nota-revisar"/);
});

test("la foto grande es un <dialog> con nombre, pie de foto y botón Cerrar", () => {
  assert.match(abreEtiqueta("foto-grande"), /<dialog/);
  assert.match(abreEtiqueta("foto-grande"), /aria-labelledby="foto-grande-texto"/);
  assert.match(html, /<figcaption id="foto-grande-texto">/);
  assert.match(abreEtiqueta("cerrar-foto"), /type="button"/);
});

test("el número de pendientes está en la pestaña, oculto hasta que se sabe, y se lee con texto para lector de pantalla", () => {
  assert.match(abreEtiqueta("contador-revisar"), /\bhidden\b/);
  assert.match(html, /id="texto-revisar"/);
  assert.match(html, /<span aria-hidden="true"> · <span id="numero-revisar">/);
});

test("el código de «Por revisar» nunca arma HTML con texto de las usuarias", () => {
  for (const f of ["js/revisar.js", "js/revision.js"]) {
    const codigo = readFileSync(f, "utf8").replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(codigo, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, f);
  }
});

// ---------------------------------------------------------------- 14.4b: Reembolsos

test("«Reembolsos» tiene sus zonas: resultado (status), error (alert), nota, lista y Actualizar", () => {
  assert.match(abreEtiqueta("resultado-reembolsos"), /role="status"/);
  assert.match(abreEtiqueta("error-reembolsos"), /role="alert"/);
  assert.match(abreEtiqueta("resultado-reembolsos"), /tabindex="-1"/);
  assert.match(abreEtiqueta("error-reembolsos"), /tabindex="-1"/);
  assert.match(abreEtiqueta("lista-reembolsos"), /aria-busy="false"/);
  assert.match(abreEtiqueta("actualizar-reembolsos"), /<button/);
});

test("el cuadro de confirmación es un <dialog> con nombre y descripción, un grupo de causas (fieldset/legend) y avisos", () => {
  const d = abreEtiqueta("confirmar-reembolso");
  assert.match(d, /<dialog/);
  assert.match(d, /aria-labelledby="confirmar-titulo"/);
  assert.match(d, /aria-describedby="confirmar-resumen"/);
  assert.match(html, /<fieldset>\s*<legend>¿Cuál fue la causa\?<\/legend>/);
  assert.match(abreEtiqueta("confirmar-efecto"), /aria-live="polite"/);
  assert.match(abreEtiqueta("confirmar-error"), /role="alert"/);
  assert.match(abreEtiqueta("confirmar-si"), /type="submit"/);
  assert.match(abreEtiqueta("confirmar-no"), /type="button"/);
  assert.match(abreEtiqueta("formulario-confirmar"), /novalidate/);
});

test("la pestaña de reembolsos lleva su número oculto hasta saberlo", () => {
  assert.match(abreEtiqueta("contador-reembolsos"), /\bhidden\b/);
  assert.match(html, /id="texto-reembolsos"/);
});

test("el código de reembolsos tampoco arma HTML con texto de las usuarias", () => {
  for (const f of ["js/vista-reembolsos.js", "js/reembolso.js"]) {
    const codigo = readFileSync(f, "utf8").replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(codigo, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, f);
  }
});

// ---------------------------------------------------------------- 14.5b: Reportes

test("«Reportes» tiene sus zonas: resultado (status), error (alert), nota, lista y Actualizar", () => {
  assert.match(abreEtiqueta("resultado-reportes"), /role="status"/);
  assert.match(abreEtiqueta("error-reportes"), /role="alert"/);
  assert.match(abreEtiqueta("resultado-reportes"), /tabindex="-1"/);
  assert.match(abreEtiqueta("error-reportes"), /tabindex="-1"/);
  assert.match(abreEtiqueta("lista-reportes"), /aria-busy="false"/);
  assert.match(abreEtiqueta("actualizar-reportes"), /<button/);
});

test("el filtro de reportes es un selector con etiqueta y sus opciones son las mismas que usa el código", () => {
  assert.match(html, /<label for="filtro-reportes">Mostrar reportes<\/label>/);
  assert.match(abreEtiqueta("filtro-reportes"), /^<select/);
  const select = html.match(/<select id="filtro-reportes"[\s\S]*?<\/select>/)[0];
  const opciones = [...select.matchAll(/<option value="([^"]+)"([^>]*)>([^<]+)<\/option>/g)];
  assert.deepEqual(opciones.map((o) => o[1]), FILTROS.map((f) => f.valor));
  assert.deepEqual(opciones.map((o) => o[3]), FILTROS.map((f) => f.texto));
  assert.deepEqual(opciones.filter((o) => /\bselected\b/.test(o[2])).map((o) => o[1]), [FILTRO_INICIAL]);
});

test("la pestaña de reportes lleva su número oculto hasta saberlo", () => {
  assert.match(abreEtiqueta("contador-reportes"), /\bhidden\b/);
  assert.match(html, /id="texto-reportes"/);
});

test("la foto grande es de todo el panel: no vive dentro de una sección (si no, no se vería en las demás)", () => {
  const secciones = [...html.matchAll(/<section[\s\S]*?<\/section>/g)].map((m) => m[0]);
  assert.ok(secciones.length >= 4);
  for (const s of secciones) assert.doesNotMatch(s, /id="foto-grande"/);
  assert.equal((html.match(/id="foto-grande"/g) ?? []).length, 1);
});

test("el código de reportes y de fotos tampoco arma HTML con texto de las usuarias", () => {
  for (const f of ["js/vista-reportes.js", "js/reporte.js", "js/fotos.js", "js/dom.js"]) {
    const codigo = readFileSync(f, "utf8").replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(codigo, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, f);
  }
});
