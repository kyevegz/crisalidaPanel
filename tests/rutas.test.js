import test from "node:test";
import assert from "node:assert/strict";
import { SECCIONES, SECCION_INICIAL, seccionDeHash, nombreDeSeccion, tituloDePagina } from "../js/rutas.js";

test("sin hash se muestra la sección inicial", () => {
  assert.equal(seccionDeHash(""), SECCION_INICIAL);
  assert.equal(seccionDeHash("#"), SECCION_INICIAL);
  assert.equal(seccionDeHash(undefined), SECCION_INICIAL);
});

test("cada sección se elige con su hash, sin importar mayúsculas", () => {
  for (const { id } of SECCIONES) {
    assert.equal(seccionDeHash(`#${id}`), id);
    assert.equal(seccionDeHash(`#${id.toUpperCase()}`), id);
  }
});

test("un hash desconocido no cambia de sección (por ejemplo, el de «Saltar al contenido»)", () => {
  assert.equal(seccionDeHash("#contenido"), null);
  assert.equal(seccionDeHash("#no-existe"), null);
});

test("las secciones son las tres del diseño y no se repiten", () => {
  assert.deepEqual(SECCIONES.map((s) => s.id), ["revisar", "reembolsos", "reportes"]);
  assert.equal(new Set(SECCIONES.map((s) => s.id)).size, SECCIONES.length);
});

test("el título de la pestaña lleva el nombre de la sección", () => {
  assert.equal(nombreDeSeccion("reembolsos"), "Reembolsos");
  assert.equal(tituloDePagina("reportes"), "Reportes · Crisálida Equipo");
});

import { TITULO_DE_ACCESO } from "../js/rutas.js";
test("la pantalla de acceso tiene su propio título de pestaña", () => {
  assert.match(TITULO_DE_ACCESO, /^Entrar/);
  assert.match(TITULO_DE_ACCESO, /Crisálida/);
});

import { partesDeHash } from "../js/rutas.js";
test("un hash con partes (el enlace a la revisión) elige la sección y deja el resto a la pantalla", () => {
  assert.equal(seccionDeHash("#revisar/reto/abc-123"), "revisar");
  assert.equal(seccionDeHash("#REVISAR/publicacion/p1"), "revisar");
  assert.deepEqual(partesDeHash("#revisar/reto/abc-123"), ["revisar", "reto", "abc-123"]);
  assert.deepEqual(partesDeHash("#Revisar/Reto/AbC"), ["revisar", "Reto", "AbC"]);
  assert.deepEqual(partesDeHash(""), []);
  assert.deepEqual(partesDeHash("#"), []);
  assert.equal(seccionDeHash("#otra/cosa"), null);
  assert.equal(seccionDeHash("#contenido"), null);
});
