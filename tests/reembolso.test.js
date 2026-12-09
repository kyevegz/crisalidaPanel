import test from "node:test";
import assert from "node:assert/strict";
import {
  CAUSAS, causasPosibles, efectoDeAprobar, esOxxo, mensajeDeCarga, mensajeDeFallo, mensajeDeResultado, nombreDeMetodo,
  nombreDeMotivo, normalizarLista, normalizarReembolso, notaDeLista, pesos, puedeAprobar, razonDeNoReembolsable, textoDeConteo,
  totalAbiertas,
} from "../js/reembolso.js";

const PAGADO = "2026-12-01T10:00:00+00:00";
const crudo = (o = {}) => ({
  id: "re1", pedido_id: "pe1", motivo: "arrepentimiento", detalle: "Ya no lo necesito", estado: "solicitado", causa: null,
  solicitado_en: "2026-12-02T10:00:00+00:00", pagado_en: PAGADO, metodo: "tarjeta", pago_estado: "pagado",
  precio_centavos: 10000, comision_centavos: 1000, total_centavos: 11000, ya_transferido_a_la_vendedora: false,
  puede_ser_arrepentimiento: true, publicacion: "Bolsa tejida", compradora: "Lunaria", vendedora: "Flor", ...o });
const item = (o) => normalizarReembolso(crudo(o));

test("se normaliza con montos en centavos, plazos calculados y solo seudónimos", () => {
  const r = normalizarReembolso(crudo({ correo: "real@x.com", telefono: "555", stripe_charge_id: "ch_1" }));
  assert.equal(r.titulo, "Bolsa tejida");
  assert.equal(r.compradora, "Lunaria");
  assert.deepEqual([r.precio, r.comision, r.total], [10000, 1000, 11000]);
  assert.equal(r.arrepentimientoHasta, "2026-12-03T10:00:00.000Z");
  assert.equal(r.faltaDeEntregaHasta, "2026-12-08T10:00:00.000Z");
  assert.equal(r.yaRecibioLaVendedora, false);
  assert.doesNotMatch(JSON.stringify(r), /real@x|555|ch_1/);
});

test("datos raros no rompen la lista", () => {
  assert.deepEqual(normalizarLista(null), []);
  assert.deepEqual(normalizarLista({}), []);
  assert.equal(normalizarLista([null, 3, crudo()]).length, 1);
  const r = normalizarReembolso({ id: 5, precio_centavos: "10", comision_centavos: -1 });
  assert.equal(r.precio, null);
  assert.equal(r.comision, null);
  assert.equal(r.titulo, "(sin título)");
  assert.equal(r.arrepentimientoHasta, null);
});

test("dinero: centavos a pesos mexicanos", () => {
  assert.equal(pesos(11000), "$110.00");
  assert.equal(pesos(5), "$0.05");
  assert.equal(pesos(null), "Sin dato");
});

test("método y motivo en español", () => {
  assert.equal(nombreDeMetodo("tarjeta"), "Tarjeta");
  assert.equal(nombreDeMetodo("oxxo"), "OXXO");
  assert.equal(nombreDeMetodo("transferencia"), "Transferencia bancaria");
  assert.equal(nombreDeMotivo("falta_de_entrega"), "La vendedora no entregó");
});

test("llegó a tiempo para las dos causas: se pueden elegir las dos", () => {
  const c = causasPosibles(item());
  assert.equal(c.arrepentimiento.permitida, true);
  assert.equal(c.falla_vendedora.permitida, true);
  assert.equal(puedeAprobar(item()), true);
});

test("llegó entre 2 y 7 días: arrepentimiento no (con explicación), falla de la vendedora sí", () => {
  const i = item({ solicitado_en: "2026-12-05T10:00:00+00:00", puede_ser_arrepentimiento: false, motivo: "falta_de_entrega" });
  const c = causasPosibles(i);
  assert.equal(c.arrepentimiento.permitida, false);
  assert.match(c.arrepentimiento.porQue, /después de los 2 días/);
  assert.equal(c.falla_vendedora.permitida, true);
});

test("llegó después de 7 días: no se puede aprobar nada, solo rechazar", () => {
  const i = item({ solicitado_en: "2026-12-20T10:00:00+00:00", puede_ser_arrepentimiento: false });
  assert.equal(puedeAprobar(i), false);
  assert.match(razonDeNoReembolsable(i), /después de los 7 días.*solo rechazar/);
});

test("OXXO: no reembolsable y se explica, aunque esté en plazo", () => {
  const i = item({ metodo: "oxxo" });
  assert.equal(esOxxo(i), true);
  assert.equal(puedeAprobar(i), false);
  assert.match(razonDeNoReembolsable(i), /OXXO.*no son reembolsables.*Stripe.*rechazar/);
  const c = causasPosibles(i);
  assert.equal(c.arrepentimiento.permitida || c.falla_vendedora.permitida, false);
  assert.match(c.arrepentimiento.porQue, /OXXO/);
  assert.equal(razonDeNoReembolsable(item()), null);
});

test("un pago que ya no está pagado no se puede reembolsar", () => {
  assert.equal(puedeAprobar(item({ pago_estado: "reembolsado" })), false);
  assert.equal(puedeAprobar(item({ pago_estado: "liberado" })), true);
  assert.equal(puedeAprobar(item({ pago_estado: "pendiente" })), false);
});

test("una solicitud ya aprobada (Stripe no terminó) solo se termina con su misma causa", () => {
  const c = causasPosibles(item({ estado: "aprobado", causa: "falla_vendedora" }));
  assert.equal(c.falla_vendedora.permitida, true);
  assert.equal(c.arrepentimiento.permitida, false);
  assert.match(c.arrepentimiento.porQue, /Ya se aprobó como «Falla de la vendedora»/);
});

test("arrepentimiento devuelve el precio y Crisálida se queda con la comisión", () => {
  const e = efectoDeAprobar(item(), "arrepentimiento");
  assert.equal(e.devuelto, 10000);
  assert.match(e.lineas[0], /\$100\.00: el precio.*comisión \(\$10\.00\)/);
  assert.ok(!e.lineas.some((l) => /tarifa de la pasarela/.test(l)));
});

test("falla de la vendedora devuelve el total y descuenta la tarifa de la pasarela", () => {
  const e = efectoDeAprobar(item(), "falla_vendedora");
  assert.equal(e.devuelto, 11000);
  assert.match(e.lineas[0], /\$110\.00: el total/);
  assert.ok(e.lineas.some((l) => /tarifa de la pasarela/.test(l)));
});

test("se explica qué pasa si la vendedora ya recibió el dinero y si no", () => {
  assert.match(efectoDeAprobar(item({ ya_transferido_a_la_vendedora: true }), "arrepentimiento").lineas[1], /ya recibió.*revierte.*próximos pagos/);
  assert.match(efectoDeAprobar(item(), "arrepentimiento").lineas[1], /todavía no recibió.*ya no se le transferirá/);
});

test("una causa inventada no calcula nada", () => {
  assert.equal(efectoDeAprobar(item(), "otra"), null);
  assert.equal(efectoDeAprobar(item(), ""), null);
  assert.equal(efectoDeAprobar(item(), "constructor"), null);
  assert.deepEqual(Object.keys(CAUSAS), ["arrepentimiento", "falla_vendedora"]);
});

test("resultado: nombra lo aprobado, la causa y cuánto se devolvió", () => {
  assert.match(mensajeDeResultado("aprobar", item(), "falla_vendedora"), /Aprobaste.*«Bolsa tejida».*falla de la vendedora.*\$110\.00/);
  assert.match(mensajeDeResultado("rechazar", item()), /Rechazaste.*«Bolsa tejida».*correo/);
});

test("conflicto 409: se muestra lo que dice el servidor, no se cambió nada y se actualiza", () => {
  const m = mensajeDeFallo({ tipo: "invalido", estado: 409, detalle: "Esta solicitud ya fue resuelta" }, item(), "aprobar");
  assert.equal(m.actualizar, true);
  assert.match(m.texto, /No se pudo aprobar «Bolsa tejida».*Esta solicitud ya fue resuelta.*No se cambió nada/);
  assert.match(mensajeDeFallo({ tipo: "invalido", estado: 409 }, item(), "rechazar").texto, /No se pudo rechazar/);
});

test("404, 502 (Stripe), 503 (pagos apagados), sin internet y red", () => {
  const i = item();
  assert.equal(mensajeDeFallo({ tipo: "invalido", estado: 404 }, i, "aprobar").actualizar, true);
  const stripe = mensajeDeFallo({ tipo: "servidor", estado: 502 }, i, "aprobar");
  assert.equal(stripe.actualizar, true);                              // el servidor la dejó «aprobado»: la lista debe mostrarlo
  assert.match(stripe.texto, /Stripe.*quedó aprobada.*Terminar reembolso/);
  assert.match(mensajeDeFallo({ tipo: "servidor", estado: 503 }, i, "aprobar").texto, /pagos están apagados/);
  assert.match(mensajeDeFallo({ tipo: "sin_internet" }, i, "aprobar").texto, /No se cambió nada/);
  assert.equal(mensajeDeFallo({ tipo: "tiempo" }, i, "aprobar").actualizar, true);
  assert.match(mensajeDeFallo({ tipo: "red" }, i, "aprobar").texto, /No supimos si se guardó/);
  assert.equal(mensajeDeFallo({ tipo: "servidor", estado: 500 }, i, "aprobar").actualizar, false);
  assert.equal(mensajeDeFallo({ tipo: "x" }, i, "aprobar").actualizar, false);
});

test("carga, nota y conteo", () => {
  for (const tipo of ["sin_internet", "red", "tiempo", "bloqueo", "otro"]) assert.match(mensajeDeCarga({ tipo }), /Actualizar/);
  assert.equal(notaDeLista(50, 80), "Mostramos 50 de 80 solicitudes. Al resolver estas aparecerán las siguientes.");
  assert.equal(notaDeLista(3, 3), "");
  assert.equal(notaDeLista(3, null), "");
  assert.equal(textoDeConteo(1), "1 solicitud abierta");
  assert.equal(textoDeConteo(4), "4 solicitudes abiertas");
  assert.equal(textoDeConteo(null), "");
  assert.equal(totalAbiertas({ reembolsos: 3 }), 3);
  assert.equal(totalAbiertas({}), null);
  assert.equal(totalAbiertas(null), null);
});
