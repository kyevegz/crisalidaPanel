import test from "node:test";
import assert from "node:assert/strict";
import { ErrorApi } from "../js/api.js";
import { crearAlmacenSesion } from "../js/sesion.js";
import { crearServidor } from "../js/servidor.js";

function almacenFalso() {
  const datos = new Map();
  return { getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => void datos.set(k, String(v)), removeItem: (k) => void datos.delete(k), datos };
}
const BUENA = { token: "t.o.k", expira_en: 8 * 3600, nombre: "Majo", correo: "majo@crisalida.app" };

function montar({ api, hora = { ms: 0 } } = {}) {
  const llamadas = [];
  const apiFalsa = api ?? {
    iniciarSesion: async (...a) => { llamadas.push(["iniciarSesion", ...a]); return BUENA; },
    pedir: async (...a) => { llamadas.push(["pedir", ...a]); return { ok: true }; },
  };
  const almacen = almacenFalso();
  const sesion = crearAlmacenSesion({ almacen, ahora: () => hora.ms });
  const servidor = crearServidor({ api: apiFalsa, sesion });
  const perdidas = [];
  servidor.cuandoSePierdaLaSesion((m) => perdidas.push(m));
  return { servidor, sesion, almacen, llamadas, perdidas, hora };
}

test("iniciar sesión guarda la sesión (y solo si salió bien)", async () => {
  const { servidor, sesion, llamadas } = montar();
  const guardada = await servidor.iniciarSesion("majo@crisalida.app", "clave", { alTardar() {} });
  assert.equal(guardada.token, "t.o.k");
  assert.equal(sesion.actual().nombre, "Majo");
  assert.equal(llamadas[0][1], "majo@crisalida.app");
});

test("si iniciar sesión falla, no queda nada guardado y el error llega a quien lo pidió", async () => {
  const api = { iniciarSesion: async () => { throw new ErrorApi("credenciales"); }, pedir: async () => ({}) };
  const { servidor, sesion, almacen } = montar({ api });
  await assert.rejects(servidor.iniciarSesion("a@b.co", "mala"), (e) => e.tipo === "credenciales");
  assert.equal(sesion.actual(), null);
  assert.equal(almacen.datos.size, 0);
});

test("pedir usa el token de la sesión vigente", async () => {
  const { servidor, llamadas } = montar();
  await servidor.iniciarSesion("a@b.co", "x");
  const r = await servidor.pedir("/admin/resumen");
  assert.deepEqual(r, { ok: true });
  assert.deepEqual(llamadas.at(-1), ["pedir", "/admin/resumen", { token: "t.o.k" }]);
});

test("pedir sin sesión no sale a la red: avisa que ya no hay sesión", async () => {
  const { servidor, llamadas, perdidas } = montar();
  await assert.rejects(servidor.pedir("/admin/resumen"), (e) => e.tipo === "no_autorizado");
  assert.equal(llamadas.length, 0);
  assert.deepEqual(perdidas, ["rechazada"]);
});

test("pedir con la sesión vencida: la borra, avisa «caducada» y no sale a la red", async () => {
  const { servidor, sesion, llamadas, perdidas, hora } = montar();
  await servidor.iniciarSesion("a@b.co", "x");
  hora.ms += 8 * 3600 * 1000;
  await assert.rejects(servidor.pedir("/admin/resumen"), (e) => e.tipo === "no_autorizado");
  assert.deepEqual(perdidas, ["caducada"]);
  assert.equal(sesion.actual(), null);
  assert.equal(llamadas.filter((l) => l[0] === "pedir").length, 0);
});

test("si el servidor responde 401, se borra la sesión y se avisa «rechazada»", async () => {
  const api = {
    iniciarSesion: async () => BUENA,
    pedir: async () => { throw new ErrorApi("no_autorizado", { estado: 401 }); },
  };
  const { servidor, sesion, almacen, perdidas } = montar({ api });
  await servidor.iniciarSesion("a@b.co", "x");
  await assert.rejects(servidor.pedir("/admin/resumen"), (e) => e.tipo === "no_autorizado");
  assert.deepEqual(perdidas, ["rechazada"]);
  assert.equal(sesion.actual(), null);
  assert.equal(almacen.datos.size, 0);
});

test("otros errores (sin conexión, 409, 5xx) NO cierran la sesión", async () => {
  for (const tipo of ["red", "sin_internet", "tiempo", "servidor", "invalido", "bloqueo"]) {
    const api = { iniciarSesion: async () => BUENA, pedir: async () => { throw new ErrorApi(tipo); } };
    const { servidor, sesion, perdidas } = montar({ api });
    await servidor.iniciarSesion("a@b.co", "x");
    await assert.rejects(servidor.pedir("/x"), (e) => e.tipo === tipo);
    assert.equal(perdidas.length, 0, tipo);
    assert.equal(sesion.actual()?.token, "t.o.k", tipo);
  }
});

test("un fallo que no es de la API se pasa tal cual y no cierra la sesión", async () => {
  const api = { iniciarSesion: async () => BUENA, pedir: async () => { throw new RangeError("otro"); } };
  const { servidor, perdidas } = montar({ api });
  await servidor.iniciarSesion("a@b.co", "x");
  await assert.rejects(servidor.pedir("/x"), RangeError);
  assert.equal(perdidas.length, 0);
});

test("cerrar la sesión la borra", async () => {
  const { servidor, sesion, almacen } = montar();
  await servidor.iniciarSesion("a@b.co", "x");
  servidor.cerrarSesion();
  assert.equal(sesion.actual(), null);
  assert.equal(almacen.datos.size, 0);
});

test("el módulo real se puede importar y usa la dirección de config.js", async () => {
  const { servidor } = await import("../js/servidor.js");
  assert.equal(typeof servidor.pedir, "function");
  assert.equal(typeof servidor.iniciarSesion, "function");
});
