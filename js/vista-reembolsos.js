// La sección «Reembolsos» (14.4b): solicitudes abiertas con lo necesario para decidir, aprobar con causa y confirmación,
// o rechazar con motivo. Habla con el servidor solo con `servidor.pedir`. Todo texto de las usuarias se pone con textContent.
import { formatearFecha, contadorDeMotivo, validarMotivo, MOTIVO_MAX, MOTIVO_MIN } from "./revision.js";
import {
  CAUSAS, causasPosibles, efectoDeAprobar, esOxxo, mensajeDeCarga, mensajeDeFallo, mensajeDeResultado, nombreDeMetodo,
  nombreDeMotivo, normalizarLista, notaDeLista, pesos, puedeAprobar, razonDeNoReembolsable, textoDeConteo, totalAbiertas,
} from "./reembolso.js";

function el(etiqueta, atributos = {}, ...hijos) {
  const nodo = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos)) {
    if (v === false || v === null || v === undefined) continue;
    if (k === "texto") nodo.textContent = v;
    else nodo.setAttribute(k, v === true ? "" : v);
  }
  for (const h of hijos) nodo.append(h);
  return nodo;
}
const soloLectores = (t) => el("span", { class: "solo-lectores", texto: t });
const $ = (id) => document.getElementById(id);

export function crearVistaReembolsos({ servidor, alCambiarConteo = () => {} }) {
  const lista = $("lista-reembolsos");
  const resultado = $("resultado-reembolsos");
  const errorGeneral = $("error-reembolsos");
  const nota = $("nota-reembolsos");
  const botonActualizar = $("actualizar-reembolsos");
  // cuadro de confirmación
  const dialogo = $("confirmar-reembolso");
  const formularioConfirmar = $("formulario-confirmar");
  const resumenConfirmar = $("confirmar-resumen");
  const opciones = $("confirmar-opciones");
  const efecto = $("confirmar-efecto");
  const errorConfirmar = $("confirmar-error");
  const botonSi = $("confirmar-si");
  const botonNo = $("confirmar-no");

  let items = [];
  let total = null;
  let generacion = 0;
  let cargando = false;
  let abridor = null;            // el botón «Aprobar» que abrió el cuadro, para devolverle el foco
  let enConfirmacion = null;     // { item, enviando }
  let focoAlCerrar = null;       // a dónde va el foco cuando se cierre el cuadro (con el cuadro abierto, lo demás es inerte)

  function llevarFoco(elemento) {
    if (dialogo.open) focoAlCerrar = elemento;
    else elemento.focus();
  }

  const perdioLaSesion = (e) => e?.tipo === "no_autorizado";
  const anunciar = (m) => { resultado.textContent = m; };
  function ponerConteo(nuevo) { total = nuevo; alCambiarConteo(total, textoDeConteo(total)); }

  // ------------------------------------------------------------ cuadro de confirmación (aprobar)

  function causaElegida() {
    return formularioConfirmar.querySelector('input[name="causa"]:checked')?.value ?? "";
  }

  function mostrarEfecto() {
    const causa = causaElegida();
    const e = enConfirmacion && causa ? efectoDeAprobar(enConfirmacion.item, causa) : null;
    efecto.replaceChildren(...(e
      ? [el("p", { class: "efecto-importe", texto: `Se devolverá: ${pesos(e.devuelto)}` }), ...e.lineas.map((l) => el("p", { texto: l }))]
      : [el("p", { class: "cuenta", texto: "Elige la causa para ver cuánto se devolverá." })]));
    errorConfirmar.textContent = "";
  }

  function abrirConfirmacion(item, boton) {
    abridor = boton;
    enConfirmacion = { item, enviando: false };
    const reintento = item.estado === "aprobado";
    $("confirmar-titulo").textContent = reintento ? "Terminar el reembolso" : "Aprobar el reembolso";
    resumenConfirmar.textContent = `«${item.titulo}» · compradora ${item.compradora} · vendedora ${item.vendedora} · pagó ${pesos(item.total)} con ${nombreDeMetodo(item.metodo)}.`;
    botonSi.textContent = reintento ? "Confirmar y terminar el reembolso" : "Confirmar aprobación";
    const posibles = causasPosibles(item);
    opciones.replaceChildren(...Object.entries(CAUSAS).map(([clave, nombre]) => {
      const { permitida, porQue } = posibles[clave];
      const id = `causa-${clave}`;
      const radio = el("input", { type: "radio", name: "causa", id, value: clave, disabled: !permitida || null, "aria-describedby": porQue ? `${id}-razon` : null });
      if (reintento && permitida) radio.checked = true;
      return el("div", { class: "opcion-causa" }, radio, el("label", { for: id, texto: nombre }),
        porQue ? el("p", { id: `${id}-razon`, class: "cuenta", texto: porQue }) : "");
    }));
    mostrarEfecto();
    dialogo.showModal();
    // El foco va al primer control útil: la primera causa elegible (o «Cancelar» si no hay).
    (opciones.querySelector("input:checked") ?? opciones.querySelector("input:not(:disabled)") ?? botonNo).focus();
  }

  function cerrarConfirmacion() {
    if (dialogo.open) dialogo.close();
  }

  dialogo.addEventListener("close", () => {
    const destino = focoAlCerrar?.isConnected ? focoAlCerrar : abridor;
    if (destino?.isConnected) destino.focus();
    focoAlCerrar = null;
    abridor = null;
    enConfirmacion = null;
  });
  dialogo.addEventListener("cancel", (e) => { if (enConfirmacion?.enviando) e.preventDefault(); });   // no cerrar a media operación
  botonNo.addEventListener("click", () => { if (!enConfirmacion?.enviando) cerrarConfirmacion(); });
  formularioConfirmar.addEventListener("change", mostrarEfecto);

  formularioConfirmar.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!enConfirmacion || enConfirmacion.enviando) return;
    const causa = causaElegida();
    if (!causa) {
      errorConfirmar.textContent = "Elige la causa del reembolso antes de confirmar.";
      opciones.querySelector("input:not(:disabled)")?.focus();
      return;
    }
    const { item } = enConfirmacion;
    enConfirmacion.enviando = true;
    for (const b of [botonSi, botonNo]) b.setAttribute("aria-disabled", "true");
    botonSi.textContent = "Aprobando…";
    formularioConfirmar.setAttribute("aria-busy", "true");
    try {
      await resolver(item, "aprobar", { causa }, causa);
    } finally {
      formularioConfirmar.setAttribute("aria-busy", "false");
      for (const b of [botonSi, botonNo]) b.removeAttribute("aria-disabled");
      if (enConfirmacion) enConfirmacion.enviando = false;
      cerrarConfirmacion();
    }
  });

  // ------------------------------------------------------------ resolver (aprobar o rechazar)

  /** Devuelve true si se resolvió. Quita la tarjeta, o explica por qué no. */
  async function resolver(item, accion, cuerpo, causa) {
    errorGeneral.textContent = "";
    anunciar("");
    const gen = generacion;
    try {
      await servidor.pedir(`/admin/reembolsos/${encodeURIComponent(item.id)}/${accion}`, { metodo: "POST", cuerpo });
    } catch (e) {
      if (perdioLaSesion(e)) return false;
      const { texto, actualizar } = mensajeDeFallo(e, item, accion);
      if (actualizar) await cargar({ mensajeInicial: texto });
      else { errorGeneral.textContent = texto; llevarFoco(errorGeneral); }
      return false;
    }
    if (gen !== generacion) return true;
    items = items.filter((i) => i.id !== item.id);
    lista.querySelector(`[data-id="${CSS.escape(item.id)}"]`)?.remove();
    if (items.length === 0) dibujar();
    anunciar(mensajeDeResultado(accion, item, causa));
    llevarFoco(resultado);
    await refrescarConteo();
    return true;
  }

  // ------------------------------------------------------------ tarjetas

  function dato(nombre, valor) { return [el("dt", { texto: nombre }), el("dd", { texto: valor })]; }

  function plazoTexto(hasta, aTiempo, dias) {
    return `${formatearFecha(hasta)} (${dias} días del pago) · ${aTiempo ? "la solicitud llegó a tiempo" : "la solicitud llegó fuera de plazo"}`;
  }

  function tarjeta(item) {
    const id = `reembolso-${item.id}`;
    const etiquetas = el("p", { class: "etiquetas" },
      el("span", { class: "etiqueta", texto: item.estado === "aprobado" ? "Aprobado: falta terminar" : "Esperando decisión" }),
      el("span", { class: "etiqueta", texto: nombreDeMetodo(item.metodo) }));
    if (esOxxo(item)) etiquetas.append(el("span", { class: "etiqueta etiqueta-alerta", texto: "OXXO: no reembolsable" }));

    const datos = el("dl", { class: "datos" });
    datos.append(...dato("Compradora", item.compradora), ...dato("Vendedora", item.vendedora),
      ...dato("Motivo que eligió", nombreDeMotivo(item.motivo)));
    if (item.detalle) datos.append(...dato("Lo que escribió", item.detalle));
    datos.append(
      ...dato("Pago (precio)", pesos(item.precio)), ...dato("Comisión de Crisálida", pesos(item.comision)),
      ...dato("Total pagado", pesos(item.total)), ...dato("Método de pago", nombreDeMetodo(item.metodo)),
      ...dato("Pagado el", formatearFecha(item.pagadoEn)), ...dato("Solicitado el", formatearFecha(item.solicitadoEn)),
      ...dato("Plazo de arrepentimiento", item.arrepentimientoHasta ? plazoTexto(item.arrepentimientoHasta, item.llegoATiempoArrepentimiento, 2) : "Sin dato"),
      ...dato("Plazo por falta de entrega", item.faltaDeEntregaHasta ? plazoTexto(item.faltaDeEntregaHasta, item.llegoATiempoFalla, 7) : "Sin dato"),
      ...dato("¿La vendedora ya recibió el dinero?", item.yaRecibioLaVendedora ? "Sí: se le revertirá la transferencia" : "Todavía no: ya no se le transferirá"));
    if (item.estado === "aprobado") datos.append(...dato("Causa con la que se aprobó", CAUSAS[item.causa] ?? item.causa));

    const partes = [el("h3", { id, tabindex: "-1", texto: item.titulo }), etiquetas, datos];
    const bloqueo = razonDeNoReembolsable(item);
    if (bloqueo) partes.push(el("p", { class: "aviso aviso-info", texto: bloqueo }));

    // acciones
    const aprobar = puedeAprobar(item)
      ? el("button", { type: "button", class: "boton boton-primario" },
          item.estado === "aprobado" ? "Terminar reembolso" : "Aprobar…", soloLectores(` «${item.titulo}»`))
      : null;
    const rechazar = item.estado === "solicitado"
      ? el("button", { type: "button", class: "boton boton-secundario", "aria-expanded": "false" }, "Rechazar", soloLectores(` «${item.titulo}»`))
      : null;
    partes.push(el("div", { class: "acciones-tarjeta" }, ...[aprobar, rechazar].filter(Boolean)));

    let formulario = null, campo, cuenta, error, confirmar, cancelar;
    if (rechazar) {
      const idMotivo = `motivo-${id}`;
      campo = el("textarea", { id: idMotivo, name: "motivo", rows: "3", required: true, "aria-describedby": `${idMotivo}-cuenta ${idMotivo}-error` });
      cuenta = el("p", { id: `${idMotivo}-cuenta`, class: "cuenta", texto: contadorDeMotivo("") });
      error = el("p", { id: `${idMotivo}-error`, class: "aviso aviso-error", role: "alert" });
      confirmar = el("button", { type: "submit", class: "boton boton-primario" }, "Confirmar rechazo", soloLectores(` de «${item.titulo}»`));
      cancelar = el("button", { type: "button", class: "boton boton-secundario" }, "Cancelar");
      formulario = el("form", { class: "rechazo", novalidate: true, hidden: true },
        el("div", { class: "campo" },
          el("label", { for: idMotivo, texto: `Motivo del rechazo (de ${MOTIVO_MIN} a ${MOTIVO_MAX} caracteres). La compradora lo recibe por correo.` }), campo),
        cuenta, error, el("div", { class: "acciones-tarjeta" }, confirmar, cancelar));
      partes.push(formulario);
    }

    const nodo = el("article", { class: "tarjeta", "aria-labelledby": id, "data-id": item.id }, ...partes);

    let ocupada = false;
    const ponerOcupada = (v) => {
      ocupada = v;
      nodo.setAttribute("aria-busy", String(v));
      for (const b of [aprobar, rechazar, confirmar, cancelar]) if (b) { if (v) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled"); }
    };

    aprobar?.addEventListener("click", () => { if (!ocupada) abrirConfirmacion(item, aprobar); });
    if (rechazar) {
      const abrir = (si) => { formulario.hidden = !si; rechazar.setAttribute("aria-expanded", String(si)); (si ? campo : rechazar).focus(); };
      rechazar.addEventListener("click", () => { if (!ocupada) abrir(formulario.hidden); });
      cancelar.addEventListener("click", () => { if (!ocupada) abrir(false); });
      campo.addEventListener("input", () => {
        cuenta.textContent = contadorDeMotivo(campo.value);
        if (campo.getAttribute("aria-invalid") === "true") { campo.removeAttribute("aria-invalid"); error.textContent = ""; }
      });
      formulario.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (ocupada) return;
        const v = validarMotivo(campo.value);
        if (!v.valido) { campo.setAttribute("aria-invalid", "true"); error.textContent = v.error; campo.focus(); return; }
        ponerOcupada(true);
        const hecho = await resolver(item, "rechazar", { motivo: v.motivo });
        if (!hecho && nodo.isConnected) ponerOcupada(false);
      });
    }
    return nodo;
  }

  // ------------------------------------------------------------ lista

  function dibujar() {
    const hijos = items.length
      ? items.map(tarjeta)
      : [el("p", { class: "lista-vacia", texto: "No hay solicitudes de reembolso abiertas. Cuando una compradora pida uno, aparecerá aquí." })];
    lista.replaceChildren(...hijos);
    nota.textContent = notaDeLista(items.length, total);
  }

  async function refrescarConteo() {
    const gen = generacion;
    try {
      const r = await servidor.pedir("/admin/resumen");
      if (gen !== generacion) return;
      ponerConteo(totalAbiertas(r));
      if (total !== null && total > items.length) await cargar({ conservarMensaje: true });
      else nota.textContent = notaDeLista(items.length, total);
    } catch { /* el cambio ya se guardó; «Actualizar» corrige el número */ }
  }

  async function cargar({ mensajeInicial = "", conservarMensaje = false } = {}) {
    const gen = ++generacion;
    cargando = true;
    lista.setAttribute("aria-busy", "true");
    botonActualizar.setAttribute("aria-disabled", "true");
    errorGeneral.textContent = mensajeInicial;
    if (!conservarMensaje && !mensajeInicial) anunciar("");
    try {
      const [solicitudes, resumen] = await Promise.all([servidor.pedir("/admin/reembolsos"), servidor.pedir("/admin/resumen")]);
      if (gen !== generacion) return;
      items = normalizarLista(solicitudes);
      ponerConteo(totalAbiertas(resumen));
      dibujar();
      if (mensajeInicial) llevarFoco(errorGeneral);
    } catch (e) {
      if (gen !== generacion || perdioLaSesion(e)) return;
      errorGeneral.textContent = mensajeInicial ? `${mensajeInicial} ${mensajeDeCarga(e)}` : mensajeDeCarga(e);
    } finally {
      if (gen === generacion) {
        cargando = false;
        lista.setAttribute("aria-busy", "false");
        botonActualizar.removeAttribute("aria-disabled");
      }
    }
  }

  botonActualizar.addEventListener("click", () => { if (!cargando) cargar(); });

  return {
    cargar,
    /** Al salir o caducar: no debe quedar nada de lo revisado en la página. */
    limpiar() {
      generacion++;
      cargando = false;
      if (dialogo.open) dialogo.close();
      items = [];
      lista.replaceChildren();
      opciones.replaceChildren();
      efecto.replaceChildren();
      resumenConfirmar.textContent = "";
      for (const e of [resultado, errorGeneral, nota, errorConfirmar]) e.textContent = "";
      ponerConteo(null);
    },
  };
}
