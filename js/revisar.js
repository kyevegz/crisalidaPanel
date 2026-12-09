// La sección «Por revisar» (14.3b): lista de publicaciones y retos esperando revisión, con su detalle y fotos,
// y los botones Aprobar / Rechazar (con motivo). Habla con el servidor solo con `servidor.pedir`.
// Todo texto que viene de las usuarias se pone con textContent (nunca como HTML).
import {
  contadorDeMotivo, formatearDinero, formatearFecha, juntarPendientes, mensajeDeCarga, mensajeDeFallo, mensajeDeFoto,
  mensajeDeResultado, notaDeLista, textoAlternativoDeFoto, textoDeConteo, totalPendiente, validarMotivo,
  MOTIVO_MAX, MOTIVO_MIN,
} from "./revision.js";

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

export function crearVistaRevisar({ servidor, alCambiarConteo = () => {} }) {
  const lista = document.getElementById("lista-revisar");
  const resultado = document.getElementById("resultado-revisar");
  const errorGeneral = document.getElementById("error-revisar");
  const nota = document.getElementById("nota-revisar");
  const botonActualizar = document.getElementById("actualizar-revisar");
  const dialogo = document.getElementById("foto-grande");
  const fotoGrande = document.getElementById("foto-grande-img");
  const pie = document.getElementById("foto-grande-texto");

  let items = [];
  let total = null;
  let generacion = 0;            // cada carga nueva (o cerrar sesión) invalida las respuestas que llegan tarde
  let cargando = false;
  let abridor = null;            // el botón de la foto que abrió el diálogo, para devolverle el foco
  const urlsDeFotos = new Map(); // clave de tarjeta -> [url de objeto]; se liberan al quitar la tarjeta

  // ------------------------------------------------------------ utilidades

  const perdioLaSesion = (e) => e?.tipo === "no_autorizado";   // servidor.js ya llevó a la pantalla de entrada

  function liberarFotos(clave) {
    for (const url of urlsDeFotos.get(clave) ?? []) URL.revokeObjectURL(url);
    urlsDeFotos.delete(clave);
  }
  function liberarTodas() {
    for (const clave of [...urlsDeFotos.keys()]) liberarFotos(clave);
  }

  function ponerConteo(nuevo) {
    total = nuevo;
    alCambiarConteo(total, textoDeConteo(total));
  }

  function anunciar(mensaje) {
    resultado.textContent = mensaje;
  }

  // ------------------------------------------------------------ fotos

  function cajaDeFoto(item, indice) {
    const caja = el("div", { class: "foto" });
    cargarFoto(item, indice, caja, generacion);
    return caja;
  }

  async function cargarFoto(item, indice, caja, gen) {
    const numero = indice + 1;
    caja.replaceChildren(el("p", { class: "foto-estado", texto: `Cargando la foto ${numero} de ${item.fotos.length}…` }));
    try {
      const blob = await servidor.pedir(item.fotos[indice], { como: "blob" });
      if (gen !== generacion || !caja.isConnected) return;       // ya se quitó la tarjeta o se recargó la lista
      const url = URL.createObjectURL(blob);
      urlsDeFotos.set(item.clave, [...(urlsDeFotos.get(item.clave) ?? []), url]);
      const alt = textoAlternativoDeFoto(item, numero, item.fotos.length);
      const boton = el("button", { type: "button", class: "miniatura" },
        el("img", { src: url, alt }), soloLectores(" (ampliar)"));
      boton.addEventListener("click", () => ampliar(boton, url, alt));
      caja.replaceChildren(boton);
    } catch (e) {
      if (perdioLaSesion(e) || gen !== generacion || !caja.isConnected) return;
      const { texto, reintentar } = mensajeDeFoto(e, numero, item.fotos.length);
      const partes = [el("p", { class: "foto-estado foto-error", texto })];
      if (reintentar) {
        const b = el("button", { type: "button", class: "boton boton-secundario" }, "Reintentar", soloLectores(` la foto ${numero}`));
        b.addEventListener("click", () => cargarFoto(item, indice, caja, generacion));
        partes.push(b);
      }
      caja.replaceChildren(...partes);
    }
  }

  function ampliar(boton, url, alt) {
    abridor = boton;
    fotoGrande.src = url;
    fotoGrande.alt = alt;
    pie.textContent = alt;
    dialogo.showModal();
  }

  dialogo.addEventListener("close", () => {
    fotoGrande.removeAttribute("src");
    if (abridor?.isConnected) abridor.focus();
    abridor = null;
  });
  document.getElementById("cerrar-foto").addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("click", (e) => { if (e.target === dialogo) dialogo.close(); });   // clic en el fondo

  // ------------------------------------------------------------ tarjetas

  function dato(nombre, valor) {
    return [el("dt", { texto: nombre }), el("dd", { texto: valor })];
  }

  function tarjeta(item) {
    const idTitulo = `titulo-${item.clave.replace(":", "-")}`;
    const etiquetas = el("p", { class: "etiquetas" },
      el("span", { class: "etiqueta", texto: item.tipo === "reto" ? "Reto" : item.subtipo ? `Publicación · ${item.subtipo}` : "Publicación" }));
    if (item.reportes > 0) {
      etiquetas.append(el("span", { class: "etiqueta etiqueta-alerta",
        texto: `Llegó por reportes (${item.reportes})` }));
    }

    const datos = el("dl", { class: "datos" });
    datos.append(...dato(item.tipo === "reto" ? "Publicado por" : "Vendedora", item.seudonimo || "Sin dato"));
    if (item.categoria) datos.append(...dato("Categoría", item.categoria));
    datos.append(...dato(item.dinero.etiqueta, formatearDinero(item.dinero.monto)));
    if (item.fechaLimite) datos.append(...dato("Fecha límite", formatearFecha(item.fechaLimite)));
    if (item.zona) datos.append(...dato("Zona pública", item.zona));
    datos.append(...dato("Enviado", formatearFecha(item.enviado)));

    const partes = [
      el("h3", { id: idTitulo, tabindex: "-1", texto: item.titulo }),
      etiquetas,
      datos,
      el("p", { class: "descripcion", texto: item.descripcion || "Sin descripción." }),
    ];
    if (item.motivosDeReportes.length) {
      partes.push(el("p", { class: "motivos-reportes" }, el("strong", { texto: "Motivos de los reportes: " }),
        [...new Set(item.motivosDeReportes)].join(", ") + "."));
    }

    const fotos = el("div", { class: "fotos" });
    if (item.fotos.length === 0) fotos.append(el("p", { class: "foto-estado", texto: "Sin fotos." }));
    item.fotos.forEach((_, i) => fotos.append(cajaDeFoto(item, i)));
    partes.push(el("div", { class: "bloque-fotos" }, el("h4", { texto: item.fotos.length === 1 ? "Foto" : "Fotos" }), fotos));

    const botonAprobar = el("button", { type: "button", class: "boton boton-primario" }, "Aprobar", soloLectores(` «${item.titulo}»`));
    const botonRechazar = el("button", { type: "button", class: "boton boton-secundario", "aria-expanded": "false" }, "Rechazar", soloLectores(` «${item.titulo}»`));
    partes.push(el("div", { class: "acciones-tarjeta" }, botonAprobar, botonRechazar));

    const idMotivo = `motivo-${item.clave.replace(":", "-")}`;
    const campo = el("textarea", { id: idMotivo, name: "motivo", rows: "3", required: true, "aria-describedby": `${idMotivo}-cuenta ${idMotivo}-error` });
    const cuenta = el("p", { id: `${idMotivo}-cuenta`, class: "cuenta", texto: contadorDeMotivo("") });
    const error = el("p", { id: `${idMotivo}-error`, class: "aviso aviso-error", role: "alert" });
    const confirmar = el("button", { type: "submit", class: "boton boton-primario" }, "Confirmar rechazo", soloLectores(` de «${item.titulo}»`));
    const cancelar = el("button", { type: "button", class: "boton boton-secundario" }, "Cancelar");
    const formulario = el("form", { class: "rechazo", novalidate: true, hidden: true },
      el("div", { class: "campo" },
        el("label", { for: idMotivo, texto: `Motivo del rechazo (de ${MOTIVO_MIN} a ${MOTIVO_MAX} caracteres). La usuaria lo recibe por correo.` }),
        campo),
      cuenta, error, el("div", { class: "acciones-tarjeta" }, confirmar, cancelar));
    partes.push(formulario);

    const nodo = el("article", { class: "tarjeta", "aria-labelledby": idTitulo, "data-clave": item.clave }, ...partes);

    // ---- comportamiento
    let ocupada = false;
    const ponerOcupada = (v) => {
      ocupada = v;
      nodo.setAttribute("aria-busy", String(v));
      for (const b of [botonAprobar, botonRechazar, confirmar, cancelar]) {
        if (v) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled");
      }
    };
    const abrirRechazo = (abrir) => {
      formulario.hidden = !abrir;
      botonRechazar.setAttribute("aria-expanded", String(abrir));
      if (abrir) campo.focus(); else botonRechazar.focus();
    };

    async function resolver(accion, cuerpo) {
      ponerOcupada(true);
      errorGeneral.textContent = "";
      anunciar("");
      const gen = generacion;
      try {
        await servidor.pedir(`/admin/${item.tipo === "reto" ? "retos" : "publicaciones"}/${encodeURIComponent(item.id)}/${accion}`,
          { metodo: "POST", cuerpo });
      } catch (e) {
        if (perdioLaSesion(e)) return;
        ponerOcupada(false);
        const { texto, actualizar } = mensajeDeFallo(e, item);
        if (actualizar) {
          await cargar({ mensajeInicial: texto });
        } else {
          errorGeneral.textContent = texto;
          errorGeneral.focus();
        }
        return;
      }
      if (gen !== generacion) return;
      quitar(item);
      anunciar(mensajeDeResultado(accion, item));
      resultado.focus();
      await refrescarConteo();
    }

    botonAprobar.addEventListener("click", () => { if (!ocupada) resolver("aprobar"); });
    botonRechazar.addEventListener("click", () => { if (!ocupada) abrirRechazo(formulario.hidden); });
    cancelar.addEventListener("click", () => { if (!ocupada) abrirRechazo(false); });
    campo.addEventListener("input", () => {
      cuenta.textContent = contadorDeMotivo(campo.value);
      if (campo.getAttribute("aria-invalid") === "true") { campo.removeAttribute("aria-invalid"); error.textContent = ""; }
    });
    formulario.addEventListener("submit", (e) => {
      e.preventDefault();
      if (ocupada) return;
      const { valido, motivo, error: mensaje } = validarMotivo(campo.value);
      if (!valido) {
        campo.setAttribute("aria-invalid", "true");
        error.textContent = mensaje;
        campo.focus();
        return;
      }
      resolver("rechazar", { motivo });
    });
    return nodo;
  }

  // ------------------------------------------------------------ lista

  function dibujar() {
    liberarTodas();
    const hijos = items.length
      ? items.map(tarjeta)
      : [el("p", { class: "lista-vacia", texto: "No hay nada esperando revisión. Cuando alguien publique algo nuevo, aparecerá aquí." })];
    lista.replaceChildren(...hijos);
    nota.textContent = notaDeLista(items.length, total);
  }

  function quitar(item) {
    liberarFotos(item.clave);
    items = items.filter((i) => i.clave !== item.clave);
    lista.querySelector(`[data-clave="${CSS.escape(item.clave)}"]`)?.remove();
    if (items.length === 0) dibujar();
    nota.textContent = notaDeLista(items.length, total);
  }

  async function refrescarConteo() {
    const gen = generacion;
    try {
      const r = await servidor.pedir("/admin/resumen");
      if (gen !== generacion) return;
      ponerConteo(totalPendiente(r));
      if (total !== null && total > items.length) await cargar({ conservarMensaje: true });   // hay más de los que se ven: trae los siguientes
      else nota.textContent = notaDeLista(items.length, total);
    } catch (e) {
      // El cambio ya se guardó; si no se pudo actualizar el número, el siguiente «Actualizar» lo corrige.
    }
  }

  async function cargar({ mensajeInicial = "", conservarMensaje = false } = {}) {
    const gen = ++generacion;
    cargando = true;
    lista.setAttribute("aria-busy", "true");
    botonActualizar.setAttribute("aria-disabled", "true");
    errorGeneral.textContent = mensajeInicial;
    if (!conservarMensaje && !mensajeInicial) anunciar("");
    try {
      const [retos, publicaciones, resumen] = await Promise.all([
        servidor.pedir("/admin/retos/pendientes"),
        servidor.pedir("/admin/publicaciones/pendientes"),
        servidor.pedir("/admin/resumen"),
      ]);
      if (gen !== generacion) return;
      items = juntarPendientes({ retos, publicaciones });
      ponerConteo(totalPendiente(resumen));
      dibujar();
      if (mensajeInicial) errorGeneral.focus();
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
      liberarTodas();
      lista.replaceChildren();
      for (const e of [resultado, errorGeneral, nota]) e.textContent = "";
      ponerConteo(null);
    },
  };
}
