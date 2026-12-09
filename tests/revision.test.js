import test from "node:test";
import assert from "node:assert/strict";
import {
  contadorDeMotivo, formatearDinero, formatearFecha, juntarPendientes, largo, mensajeDeCarga, mensajeDeFallo, mensajeDeFoto,
  mensajeDeResultado, normalizarPublicacion, normalizarReto, notaDeLista, textoAlternativoDeFoto, textoDeConteo,
  totalPendiente, validarMotivo, nombreDeMotivoDeReporte,
} from "../js/revision.js";

const reto = (o = {}) => ({ id: "r1", titulo: "Compañía para trámite", descripcion: "Necesito ir al IMSS", compensacion: 150, fecha_limite: "2026-12-20",
  creado_en: "2026-12-01T10:00:00+00:00", revisado_en: null, categoria: "Acompañamiento", publicado_por: "Lunaria", reportes: 0, motivos: [],
  por_reportes: false, imagen_ruta: null, ...o });
const pub = (o = {}) => ({ id: "p1", titulo: "Bolsa tejida", tipo: "producto", categoria: "Accesorios", precio: 120.5, creada_en: "2026-12-02T10:00:00+00:00",
  vendedora: "Flor", descripcion: "Hecha a mano", zona_publica: "Centro", imagenes: ["/imagenes/7", "/imagenes/8"], ...o });

test("un reto se normaliza con recompensa, fecha límite, foto protegida y motivos de reportes en español", () => {
  const r = normalizarReto(reto({ imagen_ruta: "/admin/retos/r1/imagen", reportes: 2, motivos: ["acoso", "otro"] }));
  assert.equal(r.clave, "reto:r1");
  assert.equal(r.seudonimo, "Lunaria");
  assert.deepEqual(r.dinero, { etiqueta: "Recompensa", monto: 150 });
  assert.deepEqual(r.fotos, ["/admin/retos/r1/imagen"]);
  assert.equal(r.reportes, 2);
  assert.deepEqual(r.motivosDeReportes, ["Acoso o mensaje intimidante", "Otro motivo de desconfianza"]);
});

test("un reto sin foto no tiene fotos", () => assert.deepEqual(normalizarReto(reto()).fotos, []));

test("una publicación se normaliza con precio, zona pública y rutas de fotos", () => {
  const p = normalizarPublicacion(pub());
  assert.equal(p.seudonimo, "Flor");
  assert.equal(p.subtipo, "Producto");
  assert.deepEqual(p.dinero, { etiqueta: "Precio", monto: 120.5 });
  assert.equal(p.zona, "Centro");
  assert.deepEqual(p.fotos, ["/imagenes/7", "/imagenes/8"]);
  assert.equal(normalizarPublicacion(pub({ tipo: "servicio" })).subtipo, "Servicio");
});

test("solo se copian los campos que se muestran: nada de datos reales aunque el servidor los mandara", () => {
  const p = normalizarPublicacion(pub({ correo: "real@correo.com", nombre_real: "Ana Pérez", telefono: "555", punto_entrega: "Calle 1" }));
  const r = normalizarReto(reto({ correo: "real@correo.com", usuaria_id: "u-9" }));
  for (const x of [p, r]) assert.doesNotMatch(JSON.stringify(x), /real@correo|Ana P|555|Calle 1|u-9/);
});

test("las fotos solo pueden ser rutas del propio servidor (al token no se le manda a otro sitio)", () => {
  const p = normalizarPublicacion(pub({ imagenes: ["/imagenes/7", "https://malo.example/x.png", "//malo.example/x", "//malo/x", "/imagenes//7", "/imagenes/7/", "imagenes/9", "/imagenes/../x?y=1", 5, null] }));
  assert.deepEqual(p.fotos, ["/imagenes/7"]);
  assert.deepEqual(normalizarReto(reto({ imagen_ruta: "http://malo.example/a" })).fotos, []);
});

test("datos raros no rompen: sin título, sin campos, precio nulo", () => {
  const p = normalizarPublicacion({ id: 3 });
  assert.equal(p.titulo, "(sin título)");
  assert.equal(p.dinero.monto, null);
  assert.deepEqual(p.fotos, []);
  assert.equal(normalizarReto({ id: "x", reportes: "abc" }).reportes, 0);
});

test("la lista junta retos y publicaciones: primero los reportados, luego los más viejos", () => {
  const lista = juntarPendientes({
    retos: { retos: [reto({ id: "r1", creado_en: "2026-12-05T00:00:00Z" }), reto({ id: "r2", creado_en: "2026-12-06T00:00:00Z", reportes: 1, motivos: ["otro"] })] },
    publicaciones: { publicaciones: [pub({ id: "p1", creada_en: "2026-12-01T00:00:00Z" }), pub({ id: "p2", creada_en: "2026-12-07T00:00:00Z" })] },
  });
  assert.deepEqual(lista.map((i) => i.clave), ["reto:r2", "publicacion:p1", "reto:r1", "publicacion:p2"]);
});

test("respuestas vacías o mal formadas dan lista vacía", () => {
  assert.deepEqual(juntarPendientes({}), []);
  assert.deepEqual(juntarPendientes({ retos: null, publicaciones: { publicaciones: "x" } }), []);
});

test("el total sale del resumen (retos + publicaciones) y el texto concuerda en número", () => {
  assert.equal(totalPendiente({ retos: 2, publicaciones: 3, reembolsos: 9, reportes: 9 }), 5);
  assert.equal(totalPendiente({ retos: 2 }), null);
  assert.equal(totalPendiente(null), null);
  assert.equal(textoDeConteo(1), "1 pendiente");
  assert.equal(textoDeConteo(0), "0 pendientes");
  assert.equal(textoDeConteo(5), "5 pendientes");
  assert.equal(textoDeConteo(null), "");
});

test("la nota avisa cuando hay más pendientes de los que se muestran", () => {
  assert.equal(notaDeLista(50, 80), "Mostramos 50 de 80 pendientes. Al resolver estas aparecerán las siguientes.");
  assert.equal(notaDeLista(3, 3), "");
  assert.equal(notaDeLista(3, null), "");
});

test("dinero y fechas en español de México", () => {
  assert.equal(formatearDinero(120.5), "$120.50");
  assert.equal(formatearDinero(null), "Sin dato");
  assert.match(formatearFecha("2026-12-08T20:03:00Z", "America/Mexico_City"), /8 dic 2026/);
  assert.equal(formatearFecha("2026-12-31"), "31 dic 2026");          // solo día: no se corre por la zona horaria
  assert.equal(formatearFecha(""), "Sin dato");
  assert.equal(formatearFecha("no es fecha"), "Sin dato");
});

test("motivo de rechazo: de 5 a 300 caracteres, igual que el servidor (espacios repetidos se juntan)", () => {
  assert.equal(validarMotivo("").valido, false);
  assert.match(validarMotivo("   ").error, /Escribe el motivo/);
  assert.match(validarMotivo("hola").error, /al menos 5/);
  assert.equal(validarMotivo("holas").valido, true);
  assert.equal(validarMotivo("h    o\n\n l a").motivo, "h o l a");
  assert.equal(validarMotivo("a    b").valido, false);                  // «a b» son 3 caracteres: corto
  assert.equal(validarMotivo("x".repeat(300)).valido, true);
  const largo = validarMotivo("x".repeat(301));
  assert.equal(largo.valido, false);
  assert.match(largo.error, /301.*300.*Quita 1/);
  assert.equal(validarMotivo(null).valido, false);
});

test("el contador de caracteres cuenta como el servidor", () => {
  assert.equal(contadorDeMotivo("  hola   mundo "), "10 de 300 caracteres (mínimo 5)");
  assert.equal(contadorDeMotivo(""), "0 de 300 caracteres (mínimo 5)");
});

test("mensajes de resultado nombran lo revisado y dicen que se avisa por correo", () => {
  const item = { titulo: "Bolsa", tipo: "publicacion" };
  assert.match(mensajeDeResultado("aprobar", item), /Aprobaste «Bolsa».*correo/);
  assert.match(mensajeDeResultado("rechazar", item), /Rechazaste «Bolsa».*motivo.*correo.*publicación/);
  assert.match(mensajeDeResultado("rechazar", { titulo: "R", tipo: "reto" }), /su reto/);
});

test("si otra persona ya lo revisó (409) se explica y se pide actualizar la lista", () => {
  const m = mensajeDeFallo({ tipo: "invalido", estado: 409 }, { titulo: "Bolsa" });
  assert.equal(m.actualizar, true);
  assert.match(m.texto, /«Bolsa» ya fue revisado.*otra persona.*No se cambió nada.*actualizamos la lista/);
});

test("404: ya no existe; sin internet y servidor caído no cambian nada y no actualizan", () => {
  const it = { titulo: "X" };
  assert.deepEqual([mensajeDeFallo({ tipo: "invalido", estado: 404 }, it).actualizar, mensajeDeFallo({ tipo: "invalido", estado: 404 }, it).texto.includes("ya no existe")], [true, true]);
  for (const tipo of ["sin_internet", "servidor", "red", "tiempo", "bloqueo", "algo"]) assert.equal(mensajeDeFallo({ tipo }, it).actualizar, false, tipo);
  assert.match(mensajeDeFallo({ tipo: "sin_internet" }, it).texto, /No se cambió nada/);
  assert.match(mensajeDeFallo({ tipo: "tiempo" }, it).texto, /No supimos si se guardó.*Actualizar/);
  assert.match(mensajeDeFallo({ tipo: "red" }, it).texto, /No supimos si se guardó/);
});

test("mensajes de carga", () => {
  for (const tipo of ["sin_internet", "red", "tiempo", "bloqueo", "servidor"]) assert.match(mensajeDeCarga({ tipo }), /Actualizar/);
});

test("foto que no carga: 404 se explica sin reintento; los demás fallos permiten reintentar", () => {
  const no = mensajeDeFoto({ tipo: "invalido", estado: 404 }, 2, 3);
  assert.equal(no.reintentar, false);
  assert.match(no.texto, /la foto 2 de 3.*ya no está disponible.*vendedora/);
  assert.equal(mensajeDeFoto({ tipo: "red" }, 1, 1).reintentar, true);
  assert.match(mensajeDeFoto({ tipo: "red" }, 1, 1).texto, /la foto\./);
  assert.match(mensajeDeFoto({ tipo: "sin_internet" }, 1, 2).texto, /no hay conexión/);
});

test("texto alternativo de las fotos: dice cuál foto es y de qué, sin inventar lo que muestra", () => {
  const it = { titulo: "Bolsa", tipo: "publicacion", seudonimo: "Flor" };
  assert.equal(textoAlternativoDeFoto({ ...it, seudonimo: "" }, 1, 1), "Foto de la publicación «Bolsa», enviada por una usuaria");
  assert.equal(textoAlternativoDeFoto(it, 2, 3), "Foto 2 de 3 de la publicación «Bolsa», enviada por Flor");
  assert.equal(textoAlternativoDeFoto({ ...it, tipo: "reto" }, 1, 1), "Foto del reto «Bolsa», enviada por Flor");
});

test("motivos de reporte desconocidos no rompen", () => {
  assert.equal(nombreDeMotivoDeReporte("raro"), "Otro motivo");
  assert.equal(nombreDeMotivoDeReporte("contacto_externo"), "Pide contacto fuera de la app");
});

test("los caracteres se cuentan como en el servidor: un emoji o una letra con acento es 1", () => {
  assert.equal(largo("hola"), 4);
  assert.equal(largo("ñandú"), 5);
  assert.equal(largo("😀"), 1);                       // en JavaScript "😀".length es 2; Python y el servidor cuentan 1
  assert.equal(largo(null), 0);
});

test("motivo con emojis: 4 emojis son 4 caracteres (corto) y 151 emojis caben en 300", () => {
  assert.equal(validarMotivo("😀😀😀😀").valido, false);          // el servidor lo rechaza (4 < 5): el panel debe decirlo antes
  assert.equal(validarMotivo("😀😀😀😀😀").valido, true);
  assert.equal(validarMotivo("😀".repeat(300)).valido, true);
  assert.equal(validarMotivo("😀".repeat(301)).valido, false);
  assert.equal(contadorDeMotivo("😀😀"), "2 de 300 caracteres (mínimo 5)");
});

test("dinero: miles con coma, centavos siempre, cero y negativos", () => {
  assert.equal(formatearDinero(0), "$0.00");
  assert.equal(formatearDinero(1234567.8), "$1,234,567.80");
  assert.equal(formatearDinero(99.999), "$100.00");
  assert.equal(formatearDinero(-45), "-$45.00");
  assert.equal(formatearDinero("120.5"), "$120.50");
});

test("fechas: la hora se muestra en la zona que se pida y la medianoche no cambia de día por error", () => {
  // 05:30 UTC del 9 es todavía el 8 por la noche en la Ciudad de México (UTC-6)
  assert.match(formatearFecha("2026-12-09T05:30:00Z", "America/Mexico_City"), /8 dic 2026/);
  assert.match(formatearFecha("2026-12-09T05:30:00Z", "UTC"), /9 dic 2026/);
  assert.match(formatearFecha("2026-12-08T20:03:00Z", "America/Mexico_City"), /2:03/);
  // solo fecha (sin hora): nunca se corre un día por la zona horaria de la computadora
  assert.equal(formatearFecha("2026-01-01"), "1 ene 2026");
  assert.equal(formatearFecha(undefined), "Sin dato");
  assert.equal(formatearFecha(null), "Sin dato");
});
