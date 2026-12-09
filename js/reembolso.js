// La lógica de «Reembolsos» (14.4b), sin acceso al navegador para poder probarla: dar forma a lo que responde
// GET /admin/reembolsos, decidir qué causas se pueden elegir, calcular cuánto se devuelve y redactar los mensajes.
// Las reglas de verdad las aplica el servidor (13.10); aquí solo se evita ofrecer lo que el servidor va a rechazar.
// Solo se copian los campos que se muestran, y solo hay seudónimos.

export const DIAS_ARREPENTIMIENTO = 2;      // mismos plazos que el servidor (reembolsos.py)
export const DIAS_FALTA_DE_ENTREGA = 7;
const DIA_MS = 24 * 60 * 60 * 1000;

const texto = (v) => (typeof v === "string" ? v : v == null ? "" : String(v));
const centavos = (v) => (Number.isInteger(v) && v >= 0 ? v : null);

const METODOS = { tarjeta: "Tarjeta", oxxo: "OXXO", transferencia: "Transferencia bancaria" };
const MOTIVOS = { arrepentimiento: "Se arrepintió de la compra", falta_de_entrega: "La vendedora no entregó" };
export const CAUSAS = {
  arrepentimiento: "Arrepentimiento de la compradora",
  falla_vendedora: "Falla de la vendedora",
};

export function nombreDeMetodo(m) { return METODOS[m] ?? texto(m) ?? "Sin dato"; }
export function nombreDeMotivo(m) { return MOTIVOS[m] ?? "Sin dato"; }

export function pesos(c) {
  return c === null ? "Sin dato" : new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(c / 100);
}

/** Una solicitud lista para dibujar. */
export function normalizarReembolso(r) {
  const pagadoEn = texto(r.pagado_en);
  const solicitadoEn = texto(r.solicitado_en);
  const pagadoMs = Date.parse(pagadoEn);
  const solicitadoMs = Date.parse(solicitadoEn);
  const hasta = (dias) => (Number.isNaN(pagadoMs) ? null : new Date(pagadoMs + dias * DIA_MS).toISOString());
  const a_tiempo = (dias) => (Number.isNaN(pagadoMs) || Number.isNaN(solicitadoMs) ? false : solicitadoMs <= pagadoMs + dias * DIA_MS);
  return {
    id: texto(r.id),
    titulo: texto(r.publicacion) || "(sin título)",
    compradora: texto(r.compradora) || "Sin dato",
    vendedora: texto(r.vendedora) || "Sin dato",
    motivo: texto(r.motivo),
    detalle: texto(r.detalle),
    estado: texto(r.estado),                    // "solicitado" | "aprobado" (aprobado = Stripe no terminó: se reintenta)
    causa: texto(r.causa),
    metodo: texto(r.metodo),
    pagoEstado: texto(r.pago_estado),
    precio: centavos(r.precio_centavos),
    comision: centavos(r.comision_centavos),
    total: centavos(r.total_centavos),
    pagadoEn,
    solicitadoEn,
    yaRecibioLaVendedora: r.ya_transferido_a_la_vendedora === true,
    arrepentimientoHasta: hasta(DIAS_ARREPENTIMIENTO),
    faltaDeEntregaHasta: hasta(DIAS_FALTA_DE_ENTREGA),
    // El servidor decide `puede_ser_arrepentimiento`; el plazo de 7 días se calcula con las mismas reglas.
    llegoATiempoArrepentimiento: r.puede_ser_arrepentimiento === true,
    llegoATiempoFalla: a_tiempo(DIAS_FALTA_DE_ENTREGA),
  };
}

export function normalizarLista(respuesta) {
  return (Array.isArray(respuesta) ? respuesta : []).filter((r) => r && typeof r === "object").map(normalizarReembolso);
}

export const esOxxo = (item) => item.metodo === "oxxo";

/** Explicación de por qué no se puede reembolsar (null si sí se puede aprobar alguna causa). */
export function razonDeNoReembolsable(item) {
  if (esOxxo(item)) {
    return "Los pagos en OXXO no son reembolsables: Stripe no permite devolver ese dinero. Solo se puede rechazar la solicitud, explicándole el motivo a la compradora.";
  }
  if (!["pagado", "liberado"].includes(item.pagoEstado)) {
    return "Este pago ya no se puede reembolsar. Solo se puede rechazar la solicitud.";
  }
  if (!item.llegoATiempoArrepentimiento && !item.llegoATiempoFalla) {
    return `La solicitud llegó después de los ${DIAS_FALTA_DE_ENTREGA} días del pago, así que ya no se puede aprobar: solo rechazar.`;
  }
  return null;
}

/**
 * Las dos causas con si se pueden elegir y, si no, por qué. Una solicitud «aprobado» (Stripe no terminó) solo se
 * puede terminar con la misma causa con que se aprobó.
 */
export function causasPosibles(item) {
  const bloqueo = razonDeNoReembolsable(item);
  const causas = {
    arrepentimiento: { permitida: !bloqueo && item.llegoATiempoArrepentimiento, porQue: "" },
    falla_vendedora: { permitida: !bloqueo && item.llegoATiempoFalla, porQue: "" },
  };
  if (bloqueo) {
    for (const c of Object.values(causas)) c.porQue = bloqueo;
    return causas;
  }
  if (!causas.arrepentimiento.permitida) {
    causas.arrepentimiento.porQue = `La solicitud llegó después de los ${DIAS_ARREPENTIMIENTO} días del arrepentimiento.`;
  }
  if (item.estado === "aprobado") {
    for (const [clave, c] of Object.entries(causas)) {
      if (clave !== item.causa) { c.permitida = false; c.porQue = `Ya se aprobó como «${CAUSAS[item.causa] ?? item.causa}»: se termina con esa causa.`; }
    }
  }
  return causas;
}

export function puedeAprobar(item) {
  return Object.values(causasPosibles(item)).some((c) => c.permitida);
}

/** Cuánto se devuelve a la compradora y qué pasa con la vendedora, según la causa elegida. */
export function efectoDeAprobar(item, causa) {
  if (!Object.hasOwn(CAUSAS, causa)) return null;
  const falla = causa === "falla_vendedora";
  const devuelto = falla ? item.total : item.precio;
  const lineas = [];
  lineas.push(falla
    ? `Se devolverá a la compradora ${pesos(devuelto)}: el total que pagó (el precio y la comisión).`
    : `Se devolverá a la compradora ${pesos(devuelto)}: el precio. Crisálida se queda con la comisión (${pesos(item.comision)}).`);
  lineas.push(item.yaRecibioLaVendedora
    ? "La vendedora ya recibió el dinero: se le revierte la transferencia. Si no tiene saldo suficiente en Stripe, lo que falte se descontará de sus próximos pagos."
    : "La vendedora todavía no recibió el dinero: ya no se le transferirá.");
  if (falla) lineas.push("Como la venta no se cumplió, la tarifa de la pasarela de pagos también se descontará de sus próximos pagos.");
  lineas.push("Se avisa por correo a la compradora y a la vendedora. El reembolso se hace en Stripe al confirmar.");
  return { devuelto, lineas };
}

// ------------------------------------------------------------ mensajes

export function mensajeDeResultado(accion, item, causa) {
  if (accion === "rechazar") return `Rechazaste la solicitud de «${item.titulo}»: se le envía el motivo por correo a la compradora.`;
  const e = efectoDeAprobar(item, causa);
  return `Aprobaste el reembolso de «${item.titulo}» como ${CAUSAS[causa].toLowerCase()}: se devolvieron ${pesos(e.devuelto)} a la compradora y se avisó por correo a las dos.`;
}

/** Qué decir cuando aprobar o rechazar no salió. `actualizar`: hay que volver a pedir la lista. */
export function mensajeDeFallo(error, item, accion) {
  const nombre = `«${item.titulo}»`;
  const estado = error?.tipo === "invalido" ? error.estado : error?.tipo === "servidor" ? error.estado : null;
  if (estado === 409) {
    const dice = typeof error.detalle === "string" && error.detalle ? ` El servidor dice: «${error.detalle}».` : "";
    return { actualizar: true, texto: `No se pudo ${accion === "rechazar" ? "rechazar" : "aprobar"} ${nombre}.${dice} No se cambió nada; actualizamos la lista.` };
  }
  if (estado === 404) return { actualizar: true, texto: `La solicitud de ${nombre} ya no existe. Actualizamos la lista.` };
  if (estado === 502) {
    return accion === "rechazar"
      ? { actualizar: true, texto: `No pudimos completar el rechazo de ${nombre}. Actualizamos la lista; inténtalo de nuevo.` }
      : { actualizar: true, texto: `No pudimos comunicarnos con Stripe. La solicitud de ${nombre} quedó aprobada pero el dinero aún no se devuelve: en la lista aparece «Terminar reembolso» para volver a intentarlo en unos minutos.` };
  }
  if (estado === 503) return { actualizar: false, texto: "Los pagos están apagados en el servidor ahora mismo, así que no se puede aprobar. Avisa a quien administra el servidor." };
  switch (error?.tipo) {
    case "sin_internet":
      return { actualizar: false, texto: `No tienes conexión a internet. No se cambió nada en ${nombre}: revisa tu conexión e inténtalo de nuevo.` };
    case "red":
    case "tiempo":
      return { actualizar: true, texto: `No supimos si se guardó el cambio en ${nombre}. Actualizamos la lista para que veas cómo quedó antes de intentarlo otra vez.` };
    case "servidor":
      return { actualizar: false, texto: `El servidor tuvo un problema y no se cambió nada en ${nombre}. Inténtalo de nuevo en unos minutos.` };
    default:
      return { actualizar: false, texto: `No pudimos completar la acción en ${nombre}. Pulsa «Actualizar» y vuelve a intentarlo.` };
  }
}

export function mensajeDeCarga(error) {
  switch (error?.tipo) {
    case "sin_internet": return "No tienes conexión a internet, así que no pudimos traer las solicitudes. Revísala y pulsa «Actualizar».";
    case "red": return "No pudimos comunicarnos con el servidor. Pulsa «Actualizar» para intentarlo otra vez.";
    case "tiempo": return "El servidor tardó demasiado en responder. Pulsa «Actualizar» para intentarlo otra vez.";
    case "bloqueo": return "Hay demasiadas peticiones seguidas. Espera un momento y pulsa «Actualizar».";
    default: return "No pudimos traer las solicitudes. Pulsa «Actualizar» para intentarlo otra vez.";
  }
}

export function notaDeLista(mostradas, total) {
  if (!Number.isInteger(total) || total <= mostradas) return "";
  return `Mostramos ${mostradas} de ${total} solicitudes. Al resolver estas aparecerán las siguientes.`;
}

export function textoDeConteo(total) {
  if (total === null) return "";
  return total === 1 ? "1 solicitud abierta" : `${total} solicitudes abiertas`;
}

export function totalAbiertas(resumen) {
  const n = resumen?.reembolsos;
  return Number.isInteger(n) && n >= 0 ? n : null;
}
