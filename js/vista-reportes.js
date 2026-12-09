// La sección «Reportes» (14.5b): lista de reportes (por omisión los abiertos, prioridad alta primero; con un filtro por estado
// se pueden ver también los nuevos, en revisión, resueltos y descartados), el detalle de cada uno con lo reportado «como está
// ahora» junto al reporte, sus fotos, y las acciones Marcar en revisión / Resolver / Descartar con nota (solo en los abiertos).
// Habla con el servidor solo con `servidor.pedir`. Todo texto de las usuarias se pone con textContent.
import { $, el, soloLectores } from "./dom.js";
import { formatearDinero, formatearFecha } from "./revision.js";
import {
  ACCIONES, contadorDeNota, contenidoComparable, enlaceARevision, esCerrado, FILTRO_INICIAL, filtroValido, mensajeDeCarga,
  mensajeDeDetalle, mensajeDeFallo, mensajeDeResultado, mensajeDeVacio, nombreDeEstado, nombreDeEstadoDeLoReportado,
  nombreDeTipo, normalizarDetalle, normalizarLista, notaDeLista, NOTA_MAX, rutaDeLista, sigueEnFiltro, textoAlternativoDeFoto,
  textoDeConteo, textoDeFiltroAplicado, totalDeLista, totalSinAtender, validarNota,
} from "./reporte.js";

export function crearVistaReportes({ servidor, fotos, alCambiarConteo = () => {} }) {
  const lista = $("lista-reportes");
  const resultado = $("resultado-reportes");
  const errorGeneral = $("error-reportes");
  const nota = $("nota-reportes");
  const botonActualizar = $("actualizar-reportes");
  const selector = $("filtro-reportes");

  let items = [];
  let filtroActual = FILTRO_INICIAL;   // el filtro al que corresponde lo que se ve (el selector puede ir adelantado mientras carga)
  let totalFiltro = null;       // reportes de ese filtro según el servidor (para la nota «mostramos N de M»)
  let generacion = 0;           // cada carga nueva (o cerrar sesión) invalida lo que llega tarde
  let cargando = false;
  let abierto = null;           // id del reporte con el detalle abierto (solo uno a la vez: «de a una cosa»)
  let cierraAbierto = () => {}; // cómo cerrar ese detalle

  const perdioLaSesion = (e) => e?.tipo === "no_autorizado";
  const anunciar = (m) => { resultado.textContent = m; };

  // ------------------------------------------------------------ el detalle de un reporte

  const dato = (nombre, valor) => [el("dt", { texto: nombre }), el("dd", { texto: valor })];
  const quien = (s) => s || "No disponible (la cuenta ya no existe o es de demostración)";

  function bloqueReportado(d, dueno, vigente) {
    const c = contenidoComparable(d);
    const partes = [];
    if (d.reportado.tipo === "usuaria") {
      partes.push(el("p", { texto: d.reportado.existe
        ? `Se reportó a la persona ${d.reportado.seudonimo || "sin seudónimo"}. La app la identificó con esta publicación suya:`
        : d.reportado.mensaje || "Esa cuenta ya no existe." }));
    }
    if (!c.existe) {
      partes.push(el("p", { class: "aviso aviso-info", texto: c.mensaje }));
      return partes;
    }
    partes.push(el("h5", { texto: c.titulo }));
    partes.push(el("p", { class: "etiquetas" }, el("span", { class: "etiqueta", texto: c.clase }),
      el("span", { class: "etiqueta", texto: `Estado: ${nombreDeEstadoDeLoReportado(c.estado)}` })));
    const datos = el("dl", { class: "datos" });
    datos.append(...dato(c.dinero.etiqueta, formatearDinero(c.dinero.monto)));
    partes.push(datos);
    partes.push(el("p", { class: "descripcion", texto: c.descripcion || "Sin descripción." }));

    // fotos
    const bloque = el("div", { class: "bloque-fotos" }, el("h5", { texto: c.fotos.length === 1 ? "Foto" : "Fotos" }));
    if (!c.fotosDisponibles) {
      bloque.append(el("p", { class: "foto-estado", texto: "Las fotos de esta publicación no se muestran porque la cuenta ya no es de vendedora." }));
    } else if (c.fotos.length === 0) {
      bloque.append(el("p", { class: "foto-estado", texto: "Sin fotos." }));
    } else {
      const caja = el("div", { class: "fotos" });
      c.fotos.forEach((ruta, i) => caja.append(fotos.caja({
        dueno, ruta, numero: i + 1, total: c.fotos.length, vigente,
        alt: textoAlternativoDeFoto({ ...c, seudonimo: c.seudonimo || d.reportada }, i + 1, c.fotos.length),
      })));
      bloque.append(caja);
    }
    partes.push(bloque);

    const enlace = enlaceARevision(c);
    if (enlace) {
      partes.push(el("p", { class: "aviso aviso-info", texto: "Esto sigue esperando revisión, así que todavía no se ve en la app." },
        " ", el("a", { class: "boton boton-secundario", href: enlace }, "Ir a su revisión", soloLectores(` de «${c.titulo}»`))));
    }
    return partes;
  }

  function detalle(r, d, region, vigente) {
    const dueno = `reporte-${r.id}`;
    const izquierda = el("section", { class: "columna", "aria-labelledby": `h-reporte-${r.id}` });
    const titulo = el("h4", { id: `h-reporte-${r.id}`, tabindex: "-1", texto: "El reporte" });
    const datos = el("dl", { class: "datos" });
    datos.append(...dato("Motivo", d.motivoTitulo));
    datos.append(...dato("Lo que escribió", d.detalle || "No escribió ningún detalle."));
    datos.append(...dato("Reportó", d.reportante), ...dato("Reportada", quien(d.reportada)));
    datos.append(...dato("Enviado", formatearFecha(d.creadoEn)));
    datos.append(...dato("¿Pidió bloquear a la persona?", d.pidioBloqueo ? "Sí (esta pantalla no bloquea cuentas)" : "No"));
    datos.append(...dato("Otros reportes de lo mismo", String(d.otrosReportes)));
    if (d.objetivoTitulo && contenidoComparable(d).titulo !== d.objetivoTitulo) datos.append(...dato("Título al reportarlo", d.objetivoTitulo));
    const notaActual = el("dd", { texto: d.notaEquipo || "Sin nota." });
    datos.append(el("dt", { texto: "Nota del equipo" }), notaActual);
    izquierda.append(titulo, datos);

    const derecha = el("section", { class: "columna", "aria-labelledby": `h-reportado-${r.id}` },
      el("h4", { id: `h-reportado-${r.id}`, texto: "Lo reportado, como está ahora" }), ...bloqueReportado(d, dueno, vigente));

    // ---- un reporte cerrado solo se lee: el servidor no deja cambiarlo (409), así que ni se ofrecen las acciones
    if (esCerrado(r.estado)) {
      datos.append(...dato("Estado", nombreDeEstado(r.estado)));
      if (d.cerradoEn) datos.append(...dato("Cerrado", formatearFecha(d.cerradoEn)));
      const aviso = el("p", { class: "aviso aviso-info", texto: "Este reporte ya está cerrado, así que solo se puede leer. No se puede volver a abrir desde esta pantalla." });
      return [el("div", { class: "comparar" }, izquierda, derecha), aviso];
    }

    // ---- acciones
    const idNota = `nota-reporte-${r.id}`;
    const campo = el("textarea", { id: idNota, name: "nota", rows: "3", "aria-describedby": `${idNota}-cuenta ${idNota}-error` });
    const cuenta = el("p", { id: `${idNota}-cuenta`, class: "cuenta", texto: contadorDeNota("") });
    const error = el("p", { id: `${idNota}-error`, class: "aviso aviso-error", role: "alert" });
    const local = el("p", { class: "aviso aviso-info", role: "status", tabindex: "-1" });
    const botones = {};
    for (const [clave, a] of Object.entries(ACCIONES)) {
      if (clave === "en-revision" && r.estado !== "nuevo") continue;           // ya está en revisión
      botones[clave] = el("button", { type: "button", class: `boton ${clave === "resolver" ? "boton-primario" : "boton-secundario"}` },
        a.boton, soloLectores(` el reporte ${r.id}`));
    }
    const acciones = el("div", { class: "acciones-tarjeta" }, ...Object.values(botones));
    const formulario = el("form", { class: "acciones-reporte", novalidate: true },
      el("div", { class: "campo" },
        el("label", { for: idNota, texto: `Nota para el equipo (opcional, hasta ${NOTA_MAX} caracteres). Si la dejas vacía se conserva la nota anterior.` }), campo),
      cuenta, error, local, acciones);

    let ocupado = false;
    const ponerOcupado = (v) => {
      ocupado = v;
      region.setAttribute("aria-busy", String(v));
      for (const b of Object.values(botones)) { if (v) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled"); }
    };
    campo.addEventListener("input", () => {
      cuenta.textContent = contadorDeNota(campo.value);
      if (campo.getAttribute("aria-invalid") === "true") { campo.removeAttribute("aria-invalid"); error.textContent = ""; }
    });
    formulario.addEventListener("submit", (e) => e.preventDefault());      // Enter en el campo no envía nada por sí solo

    for (const [clave, boton] of Object.entries(botones)) {
      boton.addEventListener("click", async () => {
        if (ocupado) return;
        const v = validarNota(campo.value);
        if (!v.valido) { campo.setAttribute("aria-invalid", "true"); error.textContent = v.error; campo.focus(); return; }
        error.textContent = "";
        ponerOcupado(true);
        await resolver(r, clave, v.nota, {
          alMarcarEnRevision() {
            r.estado = "en_revision";
            if (v.nota) notaActual.textContent = v.nota;
            campo.value = ""; cuenta.textContent = contadorDeNota("");
            botones["en-revision"]?.remove();
            local.textContent = mensajeDeResultado("en-revision", r);
            local.focus();
            region.closest("article")?.querySelector(".etiqueta-estado")?.replaceChildren(nombreDeEstado("en_revision"));
          },
        });
        if (region.isConnected) ponerOcupado(false);
      });
    }

    return [el("div", { class: "comparar" }, izquierda, derecha), formulario];
  }

  // ------------------------------------------------------------ abrir y cerrar el detalle

  async function abrir(r, boton, region) {
    cierraAbierto();                                    // solo uno abierto a la vez
    const gen = generacion;
    abierto = r.id;
    const dueno = `reporte-${r.id}`;
    const vigente = () => gen === generacion && abierto === r.id;
    boton.setAttribute("aria-expanded", "true");
    boton.firstChild.textContent = "Ocultar detalle";
    region.hidden = false;
    cierraAbierto = () => {
      fotos.liberar(dueno);
      region.hidden = true;
      region.replaceChildren();
      boton.setAttribute("aria-expanded", "false");
      boton.firstChild.textContent = "Ver detalle";
      if (abierto === r.id) abierto = null;
      cierraAbierto = () => {};
    };
    const traer = async () => {
      region.replaceChildren(el("p", { class: "foto-estado", role: "status", texto: "Cargando el detalle del reporte…" }));
      try {
        const crudo = await servidor.pedir(`/admin/reportes/${encodeURIComponent(r.id)}`);
        if (!vigente()) return;
        region.replaceChildren(...detalle(r, normalizarDetalle(crudo), region, vigente));
        region.querySelector("h4")?.focus();
      } catch (e) {
        if (perdioLaSesion(e) || !vigente()) return;
        const { texto, reintentar } = mensajeDeDetalle(e);
        const partes = [el("p", { class: "aviso aviso-error", role: "alert", texto })];
        if (reintentar) {
          const b = el("button", { type: "button", class: "boton boton-secundario", texto: "Reintentar" });
          b.addEventListener("click", traer);
          partes.push(b);
        }
        region.replaceChildren(...partes);
      }
    };
    await traer();
  }

  // ------------------------------------------------------------ tarjetas

  function tarjeta(r) {
    const id = `reporte-${r.id}`;
    const etiquetas = el("p", { class: "etiquetas" },
      el("span", { class: r.prioridad === "alta" ? "etiqueta etiqueta-alerta" : "etiqueta", texto: r.prioridad === "alta" ? "Prioridad alta" : "Prioridad normal" }),
      el("span", { class: "etiqueta etiqueta-estado", texto: nombreDeEstado(r.estado) }),
      el("span", { class: "etiqueta", texto: nombreDeTipo(r.tipo) }));
    const datos = el("dl", { class: "datos" });
    datos.append(...dato("Motivo", r.motivoTitulo), ...dato("Reportó", r.reportante), ...dato("Reportada", quien(r.reportada)),
      ...dato("Enviado", formatearFecha(r.creadoEn)));
    if (esCerrado(r.estado) && r.cerradoEn) datos.append(...dato("Cerrado", formatearFecha(r.cerradoEn)));
    const region = el("div", { class: "detalle-reporte", id: `${id}-detalle`, hidden: true, "aria-busy": "false" });
    const boton = el("button", { type: "button", class: "boton boton-secundario", "aria-expanded": "false", "aria-controls": region.id },
      "Ver detalle", soloLectores(` del reporte ${r.id}`));
    // el texto visible es el primer nodo; el de lectores va aparte para que el nombre empiece con lo que se ve
    boton.addEventListener("click", () => {
      if (boton.getAttribute("aria-expanded") === "true") { cierraAbierto(); boton.focus(); }
      else abrir(r, boton, region);
    });
    return el("article", { class: "tarjeta", "aria-labelledby": id, "data-id": r.id },
      el("h3", { id, tabindex: "-1", texto: `Reporte ${r.id}: ${nombreDeTipo(r.tipo).toLowerCase()} «${r.objetivoTitulo}»` }),
      etiquetas, datos, el("div", { class: "acciones-tarjeta" }, boton), region);
  }

  // ------------------------------------------------------------ resolver (marcar, resolver, descartar)

  /** Devuelve true si se hizo. */
  async function resolver(r, clave, notaTexto, { alMarcarEnRevision }) {
    errorGeneral.textContent = "";
    anunciar("");
    const gen = generacion;
    let respuesta;
    try {
      respuesta = await servidor.pedir(`/admin/reportes/${encodeURIComponent(r.id)}/${ACCIONES[clave].ruta}`, { metodo: "POST", cuerpo: { nota: notaTexto } });
    } catch (e) {
      if (perdioLaSesion(e)) return false;
      const { texto, actualizar } = mensajeDeFallo(e, r, clave);
      if (actualizar) await cargar({ mensajeInicial: texto });
      else { errorGeneral.textContent = texto; errorGeneral.focus(); }
      return false;
    }
    if (gen !== generacion) return true;
    r.estado = ACCIONES[clave].estado;
    if (typeof respuesta?.cerrado_en === "string") r.cerradoEn = respuesta.cerrado_en;
    const salio = !sigueEnFiltro(filtroActual, r.estado);        // con el filtro puesto, ¿ya no pertenece a esta lista?
    if (!ACCIONES[clave].cierra && !salio) {
      alMarcarEnRevision();
      await refrescarConteo();
      return true;
    }
    cierraAbierto();
    if (salio) {
      items = items.filter((i) => i.id !== r.id);
      lista.querySelector(`[data-id="${CSS.escape(r.id)}"]`)?.remove();
      if (items.length === 0) dibujar();
      if (totalFiltro !== null) totalFiltro = Math.max(0, totalFiltro - 1);
    } else {
      // en «Todos» el reporte sigue en la lista, pero ya cerrado: se vuelve a dibujar su tarjeta sin acciones
      lista.querySelector(`[data-id="${CSS.escape(r.id)}"]`)?.replaceWith(tarjeta(r));
    }
    nota.textContent = notaDeLista(items.length, totalFiltro, filtroActual);
    anunciar(mensajeDeResultado(clave, r, { salio, filtro: filtroActual }));
    resultado.focus();
    await refrescarConteo();
    return true;
  }

  // ------------------------------------------------------------ lista

  function dibujar() {
    const hijos = items.length
      ? items.map(tarjeta)
      : [el("p", { class: "lista-vacia", texto: mensajeDeVacio(filtroActual) })];
    lista.replaceChildren(...hijos);
    nota.textContent = notaDeLista(items.length, totalFiltro, filtroActual);
  }

  async function refrescarConteo() {
    const gen = generacion;
    try {
      const r = await servidor.pedir("/admin/resumen");
      if (gen !== generacion) return;
      alCambiarConteo(totalSinAtender(r), textoDeConteo(totalSinAtender(r)));
      if (totalFiltro !== null && totalFiltro > items.length) await cargar({ conservarMensaje: true });   // hay más de los que se ven
    } catch { /* el cambio ya se guardó; «Actualizar» corrige el número */ }
  }

  async function cargar({ mensajeInicial = "", conservarMensaje = false, anunciarFiltro = false } = {}) {
    const gen = ++generacion;
    const filtro = filtroValido(selector.value);
    cierraAbierto();
    cargando = true;
    lista.setAttribute("aria-busy", "true");
    botonActualizar.setAttribute("aria-disabled", "true");
    errorGeneral.textContent = mensajeInicial;
    if (!conservarMensaje && !mensajeInicial) anunciar("");
    try {
      const [reportes, resumen] = await Promise.all([servidor.pedir(rutaDeLista(filtro)), servidor.pedir("/admin/resumen")]);
      if (gen !== generacion) return;
      filtroActual = filtro;
      selector.value = filtro;
      items = normalizarLista(reportes, filtro);
      totalFiltro = totalDeLista(reportes);
      alCambiarConteo(totalSinAtender(resumen), textoDeConteo(totalSinAtender(resumen)));
      dibujar();
      if (anunciarFiltro) anunciar(textoDeFiltroAplicado(filtro, items.length, totalFiltro));
      if (mensajeInicial) errorGeneral.focus();
    } catch (e) {
      if (gen !== generacion || perdioLaSesion(e)) return;
      const falla = mensajeInicial ? `${mensajeInicial} ${mensajeDeCarga(e)}` : mensajeDeCarga(e);
      // si no se pudo traer el filtro nuevo, el selector vuelve al que sí se ve (para no mostrar una lista bajo otro nombre)
      if (filtro !== filtroActual) { selector.value = filtroActual; errorGeneral.textContent = `${falla} Seguimos mostrando el filtro anterior.`; }
      else errorGeneral.textContent = falla;
    } finally {
      if (gen === generacion) {
        cargando = false;
        lista.setAttribute("aria-busy", "false");
        botonActualizar.removeAttribute("aria-disabled");
      }
    }
  }

  botonActualizar.addEventListener("click", () => { if (!cargando) cargar(); });
  selector.addEventListener("change", () => { cargar({ anunciarFiltro: true }); });

  return {
    cargar,
    /** Al salir o caducar: no debe quedar nada de lo revisado en la página. */
    limpiar() {
      generacion++;
      cargando = false;
      cierraAbierto();
      abierto = null;
      items = [];
      totalFiltro = null;
      filtroActual = FILTRO_INICIAL;
      selector.value = FILTRO_INICIAL;
      lista.replaceChildren();
      for (const e of [resultado, errorGeneral, nota]) e.textContent = "";
      alCambiarConteo(null, "");
    },
  };
}
