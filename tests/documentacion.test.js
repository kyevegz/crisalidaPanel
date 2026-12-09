// La documentación de puesta en marcha (issue 14.7b) no debe quedarse atrás del código: los enlaces deben existir,
// los comandos y las variables deben estar escritos como el servidor los espera, y la dirección del servidor que
// dice el README debe ser la de js/config.js.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { URL_SERVIDOR } from "../js/config.js";

const archivos = ["README.md", ...readdirSync("docs").filter((f) => f.endsWith(".md")).map((f) => `docs/${f}`)];
const leer = (f) => readFileSync(f, "utf8");
const readme = leer("README.md");
const prueba = leer("docs/prueba-sitio-publicado.md");

/** Cómo GitHub convierte un título en ancla: minúsculas, sin signos, espacios a guiones. */
const ancla = (titulo) => titulo.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s+/g, "-");
const anclasDe = (md) => new Set([...md.matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => ancla(m[1].replace(/`/g, ""))));

test("todos los enlaces relativos de los documentos apuntan a un archivo y a un título que existen", () => {
  const rotos = [];
  for (const f of archivos) {
    for (const m of leer(f).matchAll(/\]\((?!https?:|mailto:)([^)\s]*)\)/g)) {
      const [ruta, anc] = m[1].split("#");
      const destino = ruta ? join(dirname(f), ruta) : f;
      if (!existsSync(destino)) { rotos.push(`${f} → ${m[1]} (no existe ${destino})`); continue; }
      if (anc && destino.endsWith(".md") && !anclasDe(leer(destino)).has(anc)) rotos.push(`${f} → ${m[1]} (no hay ese título)`);
    }
  }
  assert.deepEqual(rotos, []);
});

test("el README explica cómo poner en marcha el panel, manejar cuentas y cuidarlo", () => {
  for (const titulo of ["Poner el panel en marcha (una sola vez)", "Cuentas del equipo", "Recomendaciones de seguridad"]) {
    assert.ok(anclasDe(readme).has(ancla(titulo)), `falta la sección «${titulo}»`);
  }
});

test("el README trae los comandos de cuentas tal como los entiende el servidor", () => {
  assert.match(readme, /python crear_integrante\.py`/);
  assert.match(readme, /python crear_integrante\.py --cambiar-contrasena correo@ejemplo\.com/);
  assert.match(readme, /python crear_integrante\.py --desactivar correo@ejemplo\.com/);
  assert.match(readme, /python crear_integrante\.py --activar correo@ejemplo\.com/);
  assert.match(readme, /de \*\*12 a 128 caracteres\*\*/);
});

test("PANEL_ORIGENES se explica como solo dominio: nunca con ruta ni diagonal final", () => {
  assert.match(readme, /`PANEL_ORIGENES` \| `https:\/\/kyevegz\.github\.io` \|/);
  assert.doesNotMatch(readme + prueba, /PANEL_ORIGENES\s*=\s*\S*kyevegz\.github\.io\/(?!\s)/, "el origen no lleva ruta ni diagonal final");
  assert.doesNotMatch(readme, /PANEL_ORIGENES[^\n]*`https:\/\/kyevegz\.github\.io\/crisalidaPanel`/);
});

test("la dirección del servidor que dice el README es la de js/config.js", () => {
  assert.ok(readme.includes(URL_SERVIDOR), `el README debe decir ${URL_SERVIDOR}`);
  assert.ok(!/URL_SERVIDOR[^\n]*127\.0\.0\.1[^\n]*`js\/config\.js`/.test(readme));
});

test("las recomendaciones piden una cuenta por persona, contraseñas largas y cerrar sesión en equipos compartidos", () => {
  const recomendaciones = readme.slice(readme.indexOf("## Recomendaciones de seguridad"), readme.indexOf("## Configuración"));
  assert.match(recomendaciones, /Una cuenta por persona/);
  assert.match(recomendaciones, /Contraseñas largas/);
  assert.match(recomendaciones, /Cerrar sesión en equipos compartidos/);
  assert.match(recomendaciones, /\*\*Salir\*\*/);
});

test("la guía de prueba cubre el recorrido: entrar, aprobar, rechazar, reembolsar y resolver un reporte, y tiene dónde anotar el resultado", () => {
  for (const paso of [/\*\*Entra\*\*/, /\*\*Aprobar\*\*/, /\*\*Rechazar\*\*/, /Confirma el reembolso/, /\*\*Resolver\*\*/, /\*\*Salir\*\*/]) assert.match(prueba, paso);
  assert.match(prueba, /^## Resultado$/m);
  assert.match(prueba, /\| Fecha \| Quién \|/);
  assert.match(prueba, /PAGOS_MODO=prueba/, "avisa que no se reembolse con Stripe en producción");
});