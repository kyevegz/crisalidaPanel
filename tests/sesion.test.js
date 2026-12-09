import test from "node:test";
import assert from "node:assert/strict";
import { crearAlmacenSesion } from "../js/sesion.js";

// Un sessionStorage de mentiras, para ver qué se guarda y qué no.
function almacenFalso() {
  const datos = new Map();
  return {
    datos,
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => void datos.set(k, String(v)),
    removeItem: (k) => void datos.delete(k),
  };
}
const OCHO_HORAS = 8 * 3600;
const entrega = { token: "abc.def.ghi", expira_en: OCHO_HORAS, nombre: "Majo", correo: "majo@crisalida.app" };

function crear(hora = { ms: 1_000_000 }, almacen = almacenFalso()) {
  return { almacen, hora, sesion: crearAlmacenSesion({ almacen, ahora: () => hora.ms }) };
}

test("sin nada guardado no hay sesión", () => {
  const { sesion } = crear();
  assert.deepEqual(sesion.revisar(), { estado: "ninguna", sesion: null });
  assert.equal(sesion.actual(), null);
});

test("al guardar, la sesión queda activa con su vencimiento calculado con el reloj de esta computadora", () => {
  const { sesion } = crear({ ms: 5_000 });
  const guardada = sesion.guardar(entrega);
  assert.equal(guardada.vence, 5_000 + OCHO_HORAS * 1000);
  const r = sesion.revisar();
  assert.equal(r.estado, "activa");
  assert.deepEqual(r.sesion, { token: "abc.def.ghi", vence: 5_000 + OCHO_HORAS * 1000, nombre: "Majo", correo: "majo@crisalida.app" });
});

test("se guarda en el almacén de la pestaña bajo una sola llave y no se pierde al revisar", () => {
  const { sesion, almacen } = crear();
  sesion.guardar(entrega);
  assert.deepEqual([...almacen.datos.keys()], ["crisalida.sesion"]);
  sesion.revisar();
  assert.equal(almacen.datos.size, 1);
});

test("a la hora justa de vencer ya no sirve: se borra y se avisa que caducó", () => {
  const { sesion, hora, almacen } = crear();
  sesion.guardar(entrega);
  hora.ms += OCHO_HORAS * 1000 - 1;
  assert.equal(sesion.revisar().estado, "activa");
  hora.ms += 1;
  assert.deepEqual(sesion.revisar(), { estado: "caducada", sesion: null });
  assert.equal(almacen.datos.size, 0);
  assert.equal(sesion.revisar().estado, "ninguna");           // después de avisar, ya no hay nada
});

test("cerrar borra la sesión", () => {
  const { sesion, almacen } = crear();
  sesion.guardar(entrega);
  sesion.cerrar();
  assert.equal(almacen.datos.size, 0);
  assert.equal(sesion.actual(), null);
});

test("lo dañado o a medias se descarta en vez de romper", () => {
  for (const basura of ["no es json", "null", "[]", "{}", '{"token":"x"}', '{"token":"","vence":1,"nombre":"a","correo":"b"}',
    '{"token":"x","vence":"mañana","nombre":"a","correo":"b"}', '{"token":5,"vence":9999999999999,"nombre":"a","correo":"b"}']) {
    const { sesion, almacen } = crear();
    almacen.setItem("crisalida.sesion", basura);
    assert.deepEqual(sesion.revisar(), { estado: "ninguna", sesion: null }, basura);
    assert.equal(almacen.datos.size, 0, `no se limpió: ${basura}`);
  }
});

test("no guarda una entrega sin token o con vencimiento absurdo", () => {
  const { sesion, almacen } = crear();
  for (const mala of [{ ...entrega, token: "" }, { ...entrega, token: undefined }, { ...entrega, expira_en: 0 },
    { ...entrega, expira_en: -5 }, { ...entrega, expira_en: "8" }, { ...entrega, expira_en: NaN }]) {
    assert.throws(() => sesion.guardar(mala), TypeError);
  }
  assert.equal(almacen.datos.size, 0);
});

test("si el navegador no deja usar el almacén, la sesión sigue funcionando mientras dure la página", () => {
  const roto = { getItem() { throw new Error("bloqueado"); }, setItem() { throw new Error("bloqueado"); }, removeItem() { throw new Error("bloqueado"); } };
  const { sesion } = crear({ ms: 0 }, roto);
  sesion.guardar(entrega);
  assert.equal(sesion.revisar().estado, "activa");
  sesion.cerrar();
  assert.equal(sesion.revisar().estado, "ninguna");
});

test("sin sessionStorage en absoluto (otro entorno) tampoco se rompe", () => {
  const sesion = crearAlmacenSesion({ almacen: undefined, ahora: () => 0 });
  assert.equal(sesion.actual(), null);
  sesion.guardar(entrega);
  assert.equal(sesion.actual().token, "abc.def.ghi");
});

test("el token nunca va a localStorage ni a cookies: el código solo usa sessionStorage", async () => {
  const { readFileSync, readdirSync } = await import("node:fs");
  for (const f of readdirSync("js")) {
    const texto = readFileSync(`js/${f}`, "utf8").replace(/\/\/.*$/gm, "");   // sin comentarios
    assert.ok(!/localStorage|document\.cookie|indexedDB/.test(texto), `${f} usa un almacén que sobrevive a la pestaña`);
  }
});
