import test from "node:test";
import assert from "node:assert/strict";
import { ErrorApi } from "../js/api.js";
import { AVISO_DE_ESPERA, avisoDeSalida, mensajeDeError, validarAcceso } from "../js/mensajes.js";

test("datos incorrectos: dice qué pasó y qué hacer, sin decir cuál de los dos falló", () => {
  const m = mensajeDeError(new ErrorApi("credenciales"));
  assert.match(m, /correo o la contraseña no son correctos/);
  assert.match(m, /inténtalo de nuevo/);
});

test("demasiados intentos: dice cuánto esperar, redondeando hacia arriba", () => {
  assert.match(mensajeDeError(new ErrorApi("bloqueo", { reintentarEn: 900 })), /espera 15 minutos/);
  assert.match(mensajeDeError(new ErrorApi("bloqueo", { reintentarEn: 840 })), /espera 14 minutos/);
  assert.match(mensajeDeError(new ErrorApi("bloqueo", { reintentarEn: 61 })), /espera 2 minutos/);
  assert.match(mensajeDeError(new ErrorApi("bloqueo", { reintentarEn: 60 })), /espera 1 minuto /);
  assert.match(mensajeDeError(new ErrorApi("bloqueo", { reintentarEn: 1 })), /espera 1 minuto /);
  assert.match(mensajeDeError(new ErrorApi("bloqueo", { reintentarEn: null })), /espera unos minutos/);
});

test("sin conexión: distingue «sin internet» de «no llegamos al servidor»", () => {
  assert.match(mensajeDeError(new ErrorApi("sin_internet")), /no tienes conexión a internet/);
  assert.match(mensajeDeError(new ErrorApi("red")), /No pudimos comunicarnos con el servidor/);
});

test("tardó demasiado y problema del servidor", () => {
  assert.match(mensajeDeError(new ErrorApi("tiempo")), /tardó demasiado/);
  assert.match(mensajeDeError(new ErrorApi("servidor")), /El servidor tuvo un problema/);
});

test("cualquier otro fallo tiene un mensaje genérico y nunca muestra detalles técnicos", () => {
  for (const e of [new ErrorApi("invalido", { estado: 422 }), new Error("TypeError: x is undefined"), null, undefined]) {
    const m = mensajeDeError(e);
    assert.match(m, /No pudimos iniciar sesión/);
    assert.ok(!/422|undefined|TypeError/.test(m));
  }
});

test("ningún mensaje de error menciona claves, tokens ni códigos", () => {
  for (const tipo of ["credenciales", "bloqueo", "sin_internet", "red", "tiempo", "servidor", "invalido"]) {
    assert.ok(!/\b(401|429|500|token|JWT|CORS|fetch)\b/i.test(mensajeDeError(new ErrorApi(tipo, { estado: 500 }))), tipo);
  }
});

test("avisos al volver a la entrada", () => {
  assert.match(avisoDeSalida("salio"), /Cerraste tu sesión/);
  assert.match(avisoDeSalida("caducada"), /caducó/);
  assert.match(avisoDeSalida("rechazada"), /ya no reconoce tu sesión/);
  assert.equal(avisoDeSalida(undefined), "");
  assert.equal(avisoDeSalida("otra"), "");
});

test("el aviso de espera explica por qué tarda", () => {
  assert.match(AVISO_DE_ESPERA, /hasta un minuto/);
});

test("validarAcceso: todo bien", () => {
  assert.deepEqual(validarAcceso({ correo: "  majo@crisalida.app ", contrasena: "x" }), { valido: true, errores: {} });
});

test("validarAcceso: campos vacíos", () => {
  assert.deepEqual(validarAcceso({ correo: "", contrasena: "" }).errores,
    { correo: "Escribe tu correo.", contrasena: "Escribe tu contraseña." });
  assert.deepEqual(validarAcceso({ correo: "   ", contrasena: "abc" }).errores, { correo: "Escribe tu correo." });
  assert.deepEqual(validarAcceso({}).errores, { correo: "Escribe tu correo.", contrasena: "Escribe tu contraseña." });
});

test("validarAcceso: correos mal escritos", () => {
  for (const mal of ["majo", "majo@", "@crisalida.app", "majo@crisalida", "ma jo@crisalida.app", "majo@@crisalida.app"]) {
    assert.match(validarAcceso({ correo: mal, contrasena: "x" }).errores.correo, /Revisa tu correo/, mal);
  }
});

test("validarAcceso: la contraseña no se recorta ni se le exige largo (lo decide el servidor)", () => {
  assert.equal(validarAcceso({ correo: "a@b.co", contrasena: " " }).valido, true);
  assert.equal(validarAcceso({ correo: "a@b.co", contrasena: "a" }).valido, true);
});
