import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { URL_SERVIDOR } from "../js/config.js";

test("la dirección del servidor es https y no termina en diagonal", () => {
  assert.match(URL_SERVIDOR, /^https:\/\/[^/]+$/);
});

test("la dirección del servidor está solo en config.js", () => {
  const dominio = new URL(URL_SERVIDOR).host;
  const archivos = ["index.html", ...readdirSync("js").filter((f) => f.endsWith(".js") && f !== "config.js").map((f) => `js/${f}`)];
  for (const archivo of archivos) {
    assert.ok(!readFileSync(archivo, "utf8").includes(dominio), `${archivo} repite la dirección del servidor`);
  }
});
