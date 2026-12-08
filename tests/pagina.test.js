import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { SECCIONES } from "../js/rutas.js";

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
