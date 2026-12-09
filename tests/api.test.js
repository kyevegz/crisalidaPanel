import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { AVISAR_SI_TARDA_MS, ESPERA_MAXIMA_MS, ErrorApi, crearApi, segundosDeReintento } from "../js/api.js";

const URL_BASE = "https://servidor.ejemplo.com";
const json = (cuerpo, estado = 200, encabezados = {}) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { "Content-Type": "application/json", ...encabezados } });

/** Un fetch de mentiras que anota cada llamada y responde lo que se le diga. */
function fetchFalso(responder) {
  const llamadas = [];
  const f = async (url, opciones) => {
    llamadas.push({ url, ...opciones });
    return responder(url, opciones);
  };
  f.llamadas = llamadas;
  return f;
}
const api = (f, extra = {}) => crearApi({ url: URL_BASE, fetch: f, enLinea: () => true, ...extra });
const BUENA = { token: "t.o.k", tipo: "bearer", expira_en: 28800, nombre: "Majo", correo: "majo@crisalida.app" };

// ------------------------------------------------------------ iniciar sesión

test("iniciar sesión: manda correo y contraseña por POST a /admin/sesion, sin cookies y sin guardar en caché", async () => {
  const f = fetchFalso(() => json(BUENA));
  const r = await api(f).iniciarSesion("majo@crisalida.app", "mi contraseña");
  assert.deepEqual(r, { token: "t.o.k", expira_en: 28800, nombre: "Majo", correo: "majo@crisalida.app" });
  const l = f.llamadas[0];
  assert.equal(l.url, `${URL_BASE}/admin/sesion`);
  assert.equal(l.method, "POST");
  assert.deepEqual(JSON.parse(l.body), { correo: "majo@crisalida.app", contrasena: "mi contraseña" });
  assert.equal(l.headers["Content-Type"], "application/json");
  assert.equal(l.headers.Authorization, undefined);
  assert.equal(l.credentials, "omit");
  assert.equal(l.cache, "no-store");
});

test("la dirección del servidor puede traer diagonales al final", async () => {
  const f = fetchFalso(() => json(BUENA));
  await crearApi({ url: `${URL_BASE}///`, fetch: f, enLinea: () => true }).iniciarSesion("a@b.co", "x");
  assert.equal(f.llamadas[0].url, `${URL_BASE}/admin/sesion`);
});

test("401 al iniciar sesión: datos incorrectos", async () => {
  const f = fetchFalso(() => json({ detail: "Correo o contraseña incorrectos" }, 401));
  await assert.rejects(api(f).iniciarSesion("a@b.co", "x"), (e) => e instanceof ErrorApi && e.tipo === "credenciales" && e.estado === 401);
});

test("429: demasiados intentos, con los segundos de Retry-After", async () => {
  const f = fetchFalso(() => json({ detail: "x" }, 429, { "Retry-After": "900" }));
  await assert.rejects(api(f).iniciarSesion("a@b.co", "x"), (e) => e.tipo === "bloqueo" && e.reintentarEn === 900);
});

test("429 sin Retry-After legible (por ejemplo, el navegador no lo deja leer): bloqueo sin segundos", async () => {
  for (const encabezados of [{}, { "Retry-After": "pronto" }, { "Retry-After": "0" }, { "Retry-After": "-3" }]) {
    const f = fetchFalso(() => json({}, 429, encabezados));
    await assert.rejects(api(f).iniciarSesion("a@b.co", "x"), (e) => e.tipo === "bloqueo" && e.reintentarEn === null);
  }
});

test("5xx: problema del servidor", async () => {
  for (const estado of [500, 502, 503, 504]) {
    const f = fetchFalso(() => json({}, estado));
    await assert.rejects(api(f).iniciarSesion("a@b.co", "x"), (e) => e.tipo === "servidor" && e.estado === estado);
  }
});

test("422 y otros 4xx: fallo genérico", async () => {
  for (const estado of [400, 403, 404, 422]) {
    const f = fetchFalso(() => json({}, estado));
    await assert.rejects(api(f).iniciarSesion("a@b.co", "x"), (e) => e.tipo === "invalido" && e.estado === estado);
  }
});

test("un 200 que no trae token o vencimiento se trata como problema del servidor, nunca como sesión", async () => {
  for (const cuerpo of [{}, { token: "x" }, { token: "", expira_en: 5 }, { token: 5, expira_en: 5 }, { token: "x", expira_en: "8" }, null]) {
    const f = fetchFalso(() => json(cuerpo));
    await assert.rejects(api(f).iniciarSesion("a@b.co", "x"), (e) => e.tipo === "servidor", JSON.stringify(cuerpo));
  }
  const f = fetchFalso(() => new Response("<html>no es json</html>", { status: 200 }));
  await assert.rejects(api(f).iniciarSesion("a@b.co", "x"), (e) => e.tipo === "servidor");
});

test("sin conexión: si el navegador dice que no hay internet, se dice; si dice que sí, es «no llegamos al servidor»", async () => {
  const cae = () => { throw new TypeError("Failed to fetch"); };
  await assert.rejects(crearApi({ url: URL_BASE, fetch: cae, enLinea: () => false }).iniciarSesion("a@b.co", "x"), (e) => e.tipo === "sin_internet");
  await assert.rejects(crearApi({ url: URL_BASE, fetch: cae, enLinea: () => true }).iniciarSesion("a@b.co", "x"), (e) => e.tipo === "red");
  await assert.rejects(crearApi({ url: URL_BASE, fetch: cae, enLinea: () => undefined }).iniciarSesion("a@b.co", "x"), (e) => e.tipo === "red");
});

// ------------------------------------------------------------ esperas (el servidor gratuito tarda en despertar)

test("los tiempos: avisa a los 4 s y se rinde a los 75 s", () => {
  assert.equal(AVISAR_SI_TARDA_MS, 4000);
  assert.equal(ESPERA_MAXIMA_MS, 75000);
});

test("si el servidor tarda, avisa una sola vez y sigue esperando; al responder no queda ningún temporizador", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let responder;
  const f = (url, { signal }) => new Promise((ok, no) => {
    responder = () => ok(json(BUENA));
    signal.addEventListener("abort", () => no(Object.assign(new Error("abortado"), { name: "AbortError" })));
  });
  let avisos = 0;
  const promesa = api(f).iniciarSesion("a@b.co", "x", { alTardar: () => avisos++ });
  t.mock.timers.tick(3999);
  assert.equal(avisos, 0);
  t.mock.timers.tick(1);
  assert.equal(avisos, 1);
  t.mock.timers.tick(30_000);
  assert.equal(avisos, 1);
  responder();
  assert.equal((await promesa).token, "t.o.k");
  t.mock.timers.tick(200_000);                       // ya nada debe dispararse
  assert.equal(avisos, 1);
});

test("si no contesta en 75 s, se rinde con «tiempo» y no avisa de más", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const f = (url, { signal }) => new Promise((ok, no) => {
    signal.addEventListener("abort", () => no(Object.assign(new Error("abortado"), { name: "AbortError" })));
  });
  const promesa = api(f).iniciarSesion("a@b.co", "x");
  const resultado = assert.rejects(promesa, (e) => e.tipo === "tiempo");
  t.mock.timers.tick(74_999);
  await Promise.resolve();
  t.mock.timers.tick(1);
  await resultado;
});

test("el tiempo de espera se puede cambiar", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const f = (url, { signal }) => new Promise((ok, no) => signal.addEventListener("abort", () => no(Object.assign(new Error("x"), { name: "AbortError" }))));
  const resultado = assert.rejects(api(f, { esperaMs: 1000 }).iniciarSesion("a@b.co", "x"), (e) => e.tipo === "tiempo");
  t.mock.timers.tick(1000);
  await resultado;
});

// ------------------------------------------------------------ pedir (con sesión)

test("pedir manda el token en Authorization y nunca en la dirección", async () => {
  const f = fetchFalso(() => json({ retos: 0 }));
  const r = await api(f).pedir("/admin/resumen", { token: "t.o.k" });
  assert.deepEqual(r, { retos: 0 });
  const l = f.llamadas[0];
  assert.equal(l.url, `${URL_BASE}/admin/resumen`);
  assert.equal(l.method, "GET");
  assert.equal(l.headers.Authorization, "Bearer t.o.k");
  assert.equal(l.body, undefined);
  assert.ok(!l.url.includes("t.o.k"));
  assert.equal(l.credentials, "omit");
});

test("pedir con cuerpo manda JSON", async () => {
  const f = fetchFalso(() => json({ ok: true }));
  await api(f).pedir("/admin/reportes/7/resolver", { metodo: "POST", cuerpo: { nota: "listo" }, token: "t" });
  assert.equal(f.llamadas[0].method, "POST");
  assert.deepEqual(JSON.parse(f.llamadas[0].body), { nota: "listo" });
  assert.equal(f.llamadas[0].headers["Content-Type"], "application/json");
});

test("pedir una foto devuelve el archivo (blob)", async () => {
  const f = fetchFalso(() => new Response(new Uint8Array([137, 80, 78, 71]), { status: 200, headers: { "Content-Type": "image/png" } }));
  const blob = await api(f).pedir("/admin/retos/1/imagen", { token: "t", como: "blob" });
  assert.equal(blob.type, "image/png");
  assert.equal(blob.size, 4);
});

test("401 con sesión: no autorizado (distinto de «datos incorrectos»)", async () => {
  const f = fetchFalso(() => json({ detail: "Sesión inválida o expirada" }, 401));
  await assert.rejects(api(f).pedir("/admin/resumen", { token: "t" }), (e) => e.tipo === "no_autorizado" && e.estado === 401);
});

test("pedir: 429, 5xx y 4xx con el texto que explica el servidor", async () => {
  await assert.rejects(api(fetchFalso(() => json({}, 429, { "Retry-After": "30" }))).pedir("/x", { token: "t" }), (e) => e.tipo === "bloqueo" && e.reintentarEn === 30);
  await assert.rejects(api(fetchFalso(() => json({}, 503))).pedir("/x", { token: "t" }), (e) => e.tipo === "servidor");
  await assert.rejects(api(fetchFalso(() => json({ detail: "Este reporte ya está cerrado (resuelto)" }, 409))).pedir("/x", { token: "t" }),
    (e) => e.tipo === "invalido" && e.estado === 409 && e.detalle === "Este reporte ya está cerrado (resuelto)");
});

test("pedir sin conexión", async () => {
  await assert.rejects(crearApi({ url: URL_BASE, fetch: () => { throw new TypeError("x"); }, enLinea: () => false }).pedir("/x", { token: "t" }),
    (e) => e.tipo === "sin_internet");
});

test("segundosDeReintento", () => {
  assert.equal(segundosDeReintento("900"), 900);
  assert.equal(segundosDeReintento(" 15 "), 15);
  for (const malo of [null, undefined, "", "abc", "0", "-1"]) assert.equal(segundosDeReintento(malo), null);
});
