import test from "node:test";
import assert from "node:assert/strict";
import {
  ACCIONES, contadorDeNota, contenidoComparable, enlaceARevision, mensajeDeCarga, mensajeDeDetalle, mensajeDeFallo,
  mensajeDeResultado, nombreDeEstado, nombreDeTipo, normalizarDetalle, normalizarLista, normalizarResumen, notaDeLista,
  textoAlternativoDeFoto, textoDeConteo, totalDeLista, totalSinAtender, validarNota,
} from "../js/reporte.js";

const resumen = (o = {}) => ({ id: 7, tipo: "publicacion", motivo: "otro", motivo_titulo: "Otro motivo que me genera desconfianza", prioridad: "normal",
  estado: "nuevo", bloqueo_solicitado: false, objetivo_titulo: "Bolsa tejida", reportante: "Reportera1", reportada: "Flor",
  creado_en: "2026-12-01T10:00:00+00:00", cerrado_en: null, ...o });
const pub = (o = {}) => ({ existe: true, id: "p1", clase: "producto", titulo: "Bolsa tejida", descripcion: "Hecha a mano", precio: 120.5, estado: "activo",
  imagenes: ["/imagenes/7", "/imagenes/8"], fotos_disponibles: true, ...o });
const detalle = (o = {}) => ({ ...resumen(), detalle: "Las fotos no coinciden", nota_equipo: null, otros_reportes_de_lo_mismo: 2,
  reportado: { tipo: "publicacion", ...pub() }, ...o });

test("un reporte se normaliza con prioridad, motivo y seudónimos", () => {
  const r = normalizarResumen(resumen({ correo: "real@x.com", usuaria_reportada_id: "u-9" }));
  assert.equal(r.id, "7");
  assert.equal(r.prioridad, "normal");
  assert.equal(r.motivoTitulo, "Otro motivo que me genera desconfianza");
  assert.equal(r.reportante, "Reportera1");
  assert.doesNotMatch(JSON.stringify(r), /real@x|u-9/);
  assert.equal(normalizarResumen(resumen({ prioridad: "rara" })).prioridad, "normal");
});

test("la lista pone primero la prioridad alta, respetando el orden del servidor dentro de cada grupo", () => {
  const lista = normalizarLista({ reportes: [
    resumen({ id: 1 }), resumen({ id: 2, prioridad: "alta" }), resumen({ id: 3 }), resumen({ id: 4, prioridad: "alta" }),
  ] });
  assert.deepEqual(lista.map((r) => r.id), ["2", "4", "1", "3"]);
});

test("respuestas vacías o mal formadas dan lista vacía", () => {
  assert.deepEqual(normalizarLista({}), []);
  assert.deepEqual(normalizarLista(null), []);
  assert.deepEqual(normalizarLista({ reportes: [null, 3, resumen()] }).length, 1);
  assert.equal(totalDeLista({ total: 12 }), 12);
  assert.equal(totalDeLista({}), null);
});

test("detalle de una publicación: título, descripción, precio, estado y fotos junto al reporte", () => {
  const d = normalizarDetalle(detalle());
  assert.equal(d.detalle, "Las fotos no coinciden");
  assert.equal(d.otrosReportes, 2);
  const c = contenidoComparable(d);
  assert.deepEqual([c.titulo, c.descripcion, c.dinero.monto, c.dinero.etiqueta, c.clase], ["Bolsa tejida", "Hecha a mano", 120.5, "Precio", "Producto"]);
  assert.deepEqual(c.fotos, ["/imagenes/7", "/imagenes/8"]);
  assert.equal(c.fotosDisponibles, true);
});

test("detalle de un reto: recompensa y la foto protegida", () => {
  const d = normalizarDetalle(detalle({ tipo: "reto", reportado: { tipo: "reto", existe: true, id: "r1", titulo: "Cartel", descripcion: "x", compensacion: 150, estado: "en_revision", imagenes: ["/admin/retos/r1/imagen"], fotos_disponibles: true } }));
  const c = contenidoComparable(d);
  assert.deepEqual([c.clase, c.dinero.etiqueta, c.dinero.monto], ["Reto", "Recompensa", 150]);
  assert.deepEqual(c.fotos, ["/admin/retos/r1/imagen"]);
});

test("reporte de una usuaria: lo comparable es la publicación con la que se la identificó", () => {
  const d = normalizarDetalle(detalle({ tipo: "usuaria", reportado: { tipo: "usuaria", existe: true, seudonimo: "Ex-vendedora", publicacion_de_referencia: pub({ fotos_disponibles: false, titulo: "Pulsera" }) } }));
  assert.equal(d.reportado.tipo, "usuaria");
  assert.equal(d.reportado.seudonimo, "Ex-vendedora");
  const c = contenidoComparable(d);
  assert.equal(c.titulo, "Pulsera");
  assert.equal(c.fotosDisponibles, false);       // el panel lo explica, no da la foto por perdida
});

test("lo reportado que ya no existe trae su mensaje", () => {
  const d = normalizarDetalle(detalle({ reportado: { tipo: "publicacion", existe: false, mensaje: "La publicación ya no existe (se eliminó después del reporte)" } }));
  const c = contenidoComparable(d);
  assert.equal(c.existe, false);
  assert.match(c.mensaje, /ya no existe/);
  const sinReferencia = normalizarDetalle(detalle({ tipo: "usuaria", reportado: { tipo: "usuaria", existe: false, mensaje: "Esa cuenta ya no existe", publicacion_de_referencia: { existe: false, mensaje: "La publicación con la que se identificó a la persona ya no existe" } } }));
  assert.equal(contenidoComparable(sinReferencia).existe, false);
  assert.match(sinReferencia.reportado.mensaje, /cuenta ya no existe/);
});

test("las fotos solo pueden ser rutas del propio servidor (al token no se le manda a otro sitio)", () => {
  const d = normalizarDetalle(detalle({ reportado: { tipo: "publicacion", ...pub({ imagenes: ["/imagenes/7", "https://malo.example/x.png", "//malo/x", "imagenes/9", 5, null] }) } }));
  assert.deepEqual(contenidoComparable(d).fotos, ["/imagenes/7"]);
});

test("solo se copian campos que se muestran (nada de datos reales aunque el servidor los mandara)", () => {
  const d = normalizarDetalle(detalle({ correo_reportante: "real@x.com", reportado: { tipo: "publicacion", ...pub({ punto_entrega: "Calle 1", telefono: "555" }) } }));
  assert.doesNotMatch(JSON.stringify(d), /real@x|Calle 1|555/);
});

test("enlace a la revisión: solo si lo reportado está en revisión y existe", () => {
  assert.equal(enlaceARevision({ existe: true, estado: "en_revision", tipo: "reto", id: "abc-123" }), "#revisar/reto/abc-123");
  assert.equal(enlaceARevision({ existe: true, estado: "en_revision", tipo: "publicacion", id: "p1" }), "#revisar/publicacion/p1");
  assert.equal(enlaceARevision({ existe: true, estado: "activo", tipo: "publicacion", id: "p1" }), null);
  assert.equal(enlaceARevision({ existe: false }), null);
  assert.equal(enlaceARevision(null), null);
  assert.equal(enlaceARevision({ existe: true, estado: "en_revision", tipo: "reto", id: "x/../y" }), null);      // un id raro no arma enlaces raros
  assert.equal(enlaceARevision({ existe: true, estado: "en_revision", tipo: "reto", id: "" }), null);
});

test("la nota es opcional y de hasta 500 caracteres", () => {
  assert.deepEqual(validarNota(""), { valido: true, nota: null, error: "" });
  assert.deepEqual(validarNota("   "), { valido: true, nota: null, error: "" });
  assert.equal(validarNota("  hola  ").nota, "hola");
  assert.equal(validarNota("x".repeat(500)).valido, true);
  const larga = validarNota("x".repeat(501));
  assert.equal(larga.valido, false);
  assert.match(larga.error, /501.*500.*Quita 1/);
  assert.equal(validarNota(null).valido, true);
  assert.equal(contadorDeNota("  hola "), "4 de 500 caracteres (opcional)");
});

test("las tres acciones y cuáles cierran el reporte", () => {
  assert.deepEqual(Object.keys(ACCIONES), ["en-revision", "resolver", "descartar"]);
  assert.deepEqual(Object.values(ACCIONES).map((a) => a.cierra), [false, true, true]);
  assert.deepEqual(Object.values(ACCIONES).map((a) => a.boton), ["Marcar en revisión", "Resolver", "Descartar"]);
});

test("resultados nombran el reporte y dicen qué pasó", () => {
  const r = normalizarResumen(resumen());
  assert.match(mensajeDeResultado("en-revision", r), /Marcaste el reporte 7.*«Bolsa tejida».*en revisión/);
  assert.match(mensajeDeResultado("resolver", r), /Resolviste el reporte 7/);
  assert.match(mensajeDeResultado("descartar", r), /Descartaste el reporte 7/);
});

test("409 (otra persona ya lo cerró): se explica, no se cambió nada y se actualiza", () => {
  const r = normalizarResumen(resumen());
  const m = mensajeDeFallo({ tipo: "invalido", estado: 409, detalle: "Este reporte ya está cerrado (resuelto)" }, r, "resolver");
  assert.equal(m.actualizar, true);
  assert.match(m.texto, /Otra persona ya cerró el reporte 7.*ya está cerrado \(resuelto\).*No se cambió nada.*actualizamos/);
  assert.equal(mensajeDeFallo({ tipo: "invalido", estado: 404 }, r, "resolver").actualizar, true);
  assert.match(mensajeDeFallo({ tipo: "invalido", estado: 404 }, r, "resolver").texto, /^El reporte 7 ya no existe/);
});

test("sin internet, red, tiempo, servidor y otros fallos", () => {
  const r = normalizarResumen(resumen());
  assert.equal(mensajeDeFallo({ tipo: "sin_internet" }, r, "resolver").actualizar, false);
  assert.match(mensajeDeFallo({ tipo: "sin_internet" }, r, "resolver").texto, /No se cambió nada/);
  for (const tipo of ["red", "tiempo"]) {
    const m = mensajeDeFallo({ tipo }, r, "resolver");
    assert.equal(m.actualizar, true);
    assert.match(m.texto, /No supimos si se guardó/);
  }
  assert.equal(mensajeDeFallo({ tipo: "servidor", estado: 500 }, r, "resolver").actualizar, false);
  assert.equal(mensajeDeFallo({ tipo: "x" }, r, "resolver").actualizar, false);
});

test("carga y detalle", () => {
  for (const tipo of ["sin_internet", "red", "tiempo", "bloqueo", "otro"]) assert.match(mensajeDeCarga({ tipo }), /Actualizar/);
  assert.equal(mensajeDeDetalle({ tipo: "invalido", estado: 404 }).reintentar, false);
  assert.equal(mensajeDeDetalle({ tipo: "red" }).reintentar, true);
  assert.match(mensajeDeDetalle({ tipo: "sin_internet" }).texto, /conexión a internet/);
});

test("nota de lista, número de la pestaña y nombres", () => {
  assert.equal(notaDeLista(50, 80), "Mostramos 50 de 80 reportes abiertos. Al cerrar estos aparecerán los siguientes.");
  assert.equal(notaDeLista(3, 3), "");
  assert.equal(totalSinAtender({ reportes: 4 }), 4);
  assert.equal(totalSinAtender({}), null);
  assert.equal(textoDeConteo(1), "1 reporte sin atender");
  assert.equal(textoDeConteo(4), "4 reportes sin atender");
  assert.equal(textoDeConteo(null), "");
  assert.equal(nombreDeTipo("usuaria"), "Usuaria");
  assert.equal(nombreDeEstado("en_revision"), "En revisión");
});

test("texto alternativo: «Foto 2 de 3 de la publicación …»", () => {
  const c = { tipo: "publicacion", titulo: "Bolsa tejida", seudonimo: "Flor" };
  assert.equal(textoAlternativoDeFoto(c, 2, 3), "Foto 2 de 3 de la publicación «Bolsa tejida», enviada por Flor");
  assert.equal(textoAlternativoDeFoto({ ...c, tipo: "reto", seudonimo: "" }, 1, 1), "Foto del reto «Bolsa tejida»");
});
