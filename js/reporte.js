// La lógica de «Reportes» (14.5b), sin acceso al navegador para poder probarla: dar forma a /admin/reportes y a
// /admin/reportes/{id}, armar el enlace a la revisión, validar la nota y redactar los mensajes.
// Solo se copian los campos que se muestran, y solo hay seudónimos.
import { largo, nombreDeMotivoDeReporte } from "./revision.js";

export const NOTA_MAX = 500;

const texto = (v) => (typeof v === "string" ? v : v == null ? "" : String(v));
const numero = (v) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : null);

const TIPOS = { publicacion: "Publicación", reto: "Reto", usuaria: "Usuaria" };
const ESTADOS = { nuevo: "Nuevo", en_revision: "En revisión", resuelto: "Resuelto", descartado: "Descartado" };
const ESTADOS_DE_LO_REPORTADO = {
  en_revision: "En revisión", activo: "Publicada", pausado: "Pausada", rechazado: "Rechazada", abierto: "Abierto",
  en_curso: "En curso", completado: "Completado", cancelado: "Cancelado",
};

// Solo rutas del propio servidor (/algo/123): nunca una dirección completa, porque a esa ruta se le manda el token.
const RUTA_SEGURA = /^\/[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/;
const rutasDeFotos = (lista) => (Array.isArray(lista) ? lista : []).filter((r) => typeof r === "string" && RUTA_SEGURA.test(r));
const ID_SEGURO = /^[A-Za-z0-9_-]+$/;

// ------------------------------------------------------------ filtro por estado (los valores son los que acepta /admin/reportes?estado=)

export const FILTROS = [
  { valor: "abiertos", texto: "Abiertos (nuevos y en revisión)", corto: "abiertos", estados: ["nuevo", "en_revision"] },
  { valor: "nuevo", texto: "Nuevos (sin atender)", corto: "nuevos", estados: ["nuevo"] },
  { valor: "en_revision", texto: "En revisión", corto: "en revisión", estados: ["en_revision"] },
  { valor: "resuelto", texto: "Resueltos", corto: "resueltos", estados: ["resuelto"] },
  { valor: "descartado", texto: "Descartados", corto: "descartados", estados: ["descartado"] },
  { valor: "todos", texto: "Todos", corto: "de todos los estados", estados: ["nuevo", "en_revision", "resuelto", "descartado"] },
];
export const FILTRO_INICIAL = "abiertos";
const filtroDe = (valor) => FILTROS.find((f) => f.valor === valor) ?? FILTROS[0];

/** Solo valores conocidos: nunca se arma la dirección con lo que venga de otro lado. */
export const filtroValido = (valor) => filtroDe(valor).valor;
export const esFiltroDeCerrados = (valor) => valor === "resuelto" || valor === "descartado";
export const esCerrado = (estado) => estado === "resuelto" || estado === "descartado";

/** La dirección de la lista. Sin filtro (o «abiertos») es la de siempre. */
export function rutaDeLista(valor) {
  const f = filtroValido(valor);
  return f === FILTRO_INICIAL ? "/admin/reportes" : `/admin/reportes?estado=${f}`;
}

/** ¿Un reporte en ese estado sigue perteneciendo a esa lista? (al marcarlo o cerrarlo puede salir de ella) */
export const sigueEnFiltro = (valor, estado) => filtroDe(valor).estados.includes(estado);

export const nombreDeTipo = (t) => TIPOS[t] ?? "Otro";
export const nombreDeEstado = (e) => ESTADOS[e] ?? texto(e);
export const nombreDeEstadoDeLoReportado = (e) => ESTADOS_DE_LO_REPORTADO[e] ?? texto(e);

/** Un reporte de la lista. */
export function normalizarResumen(r) {
  return {
    id: texto(r.id),
    tipo: texto(r.tipo),
    motivo: texto(r.motivo),
    motivoTitulo: texto(r.motivo_titulo) || nombreDeMotivoDeReporte(r.motivo),
    prioridad: r.prioridad === "alta" ? "alta" : "normal",
    estado: texto(r.estado),
    pidioBloqueo: r.bloqueo_solicitado === true,
    objetivoTitulo: texto(r.objetivo_titulo) || "(sin título)",
    reportante: texto(r.reportante) || "Sin dato",
    reportada: texto(r.reportada),
    creadoEn: texto(r.creado_en),
    cerradoEn: texto(r.cerrado_en),
  };
}

/**
 * Los de prioridad alta primero; dentro de cada grupo se respeta el orden del servidor (los más viejos primero).
 * Los resueltos y descartados se dejan como llegan: el servidor pone arriba lo que se cerró más recientemente.
 */
export function normalizarLista(respuesta, filtro = "abiertos") {
  const lista = (Array.isArray(respuesta?.reportes) ? respuesta.reportes : []).filter((r) => r && typeof r === "object").map(normalizarResumen);
  if (esFiltroDeCerrados(filtro)) return lista;
  return lista.map((r, i) => ({ r, i })).sort((a, b) => (b.r.prioridad === "alta") - (a.r.prioridad === "alta") || a.i - b.i).map((x) => x.r);
}

export function totalDeLista(respuesta) {
  const n = respuesta?.total;
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/** Una publicación o un reto «como está ahora», listo para dibujar junto al reporte. */
function contenido(c, tipo, seudonimo) {
  if (!c || typeof c !== "object") return { existe: false, mensaje: "No hay nada que mostrar." };
  if (c.existe === false) return { existe: false, mensaje: texto(c.mensaje) || "Lo reportado ya no existe." };
  const esReto = tipo === "reto";
  return {
    existe: true,
    tipo: esReto ? "reto" : "publicacion",
    id: texto(c.id),
    clase: esReto ? "Reto" : c.clase === "servicio" ? "Servicio" : c.clase === "producto" ? "Producto" : "Publicación",
    titulo: texto(c.titulo) || "(sin título)",
    descripcion: texto(c.descripcion),
    dinero: { etiqueta: esReto ? "Recompensa" : "Precio", monto: numero(esReto ? c.compensacion : c.precio) },
    estado: texto(c.estado),
    fotos: rutasDeFotos(c.imagenes),
    fotosDisponibles: c.fotos_disponibles !== false,
    seudonimo: texto(seudonimo),
  };
}

/** Enlace (hash) a la tarjeta de «Por revisar» de eso reportado, solo si de verdad está esperando revisión. */
export function enlaceARevision(c) {
  if (!c?.existe || c.estado !== "en_revision" || !ID_SEGURO.test(c.id ?? "")) return null;
  return `#revisar/${c.tipo}/${c.id}`;
}

/** El detalle completo: el reporte y lo reportado. */
export function normalizarDetalle(d) {
  const base = normalizarResumen(d);
  const rep = d.reportado ?? {};
  let reportado;
  if (rep.tipo === "usuaria") {
    reportado = {
      tipo: "usuaria",
      existe: rep.existe !== false,
      seudonimo: texto(rep.seudonimo),
      mensaje: texto(rep.mensaje),
      referencia: contenido(rep.publicacion_de_referencia, "publicacion", rep.seudonimo),
    };
  } else {
    reportado = { tipo: rep.tipo === "reto" ? "reto" : "publicacion", ...contenido(rep, rep.tipo, base.reportada) };
  }
  return {
    ...base,
    detalle: texto(d.detalle),
    notaEquipo: texto(d.nota_equipo),
    otrosReportes: Math.max(0, numero(d.otros_reportes_de_lo_mismo) ?? 0),
    reportado,
  };
}

/** Lo que se muestra comparable junto al reporte: para usuaria, su publicación de referencia. */
export function contenidoComparable(detalle) {
  return detalle.reportado.tipo === "usuaria" ? detalle.reportado.referencia : detalle.reportado;
}

// ------------------------------------------------------------ nota

/** La nota es opcional: vacía vale; si hay, hasta 500 caracteres (el servidor le quita los espacios de los lados). */
export function validarNota(crudo) {
  const nota = String(crudo ?? "").trim();
  const n = largo(nota);
  if (n > NOTA_MAX) {
    return { valido: false, nota, error: `La nota es muy larga: tiene ${n} y el máximo es ${NOTA_MAX}. Quita ${n - NOTA_MAX}.` };
  }
  return { valido: true, nota: nota || null, error: "" };
}

export function contadorDeNota(crudo) {
  return `${largo(String(crudo ?? "").trim())} de ${NOTA_MAX} caracteres (opcional)`;
}

// ------------------------------------------------------------ acciones y mensajes

export const ACCIONES = {
  "en-revision": { ruta: "en-revision", boton: "Marcar en revisión", cierra: false, estado: "en_revision" },
  resolver: { ruta: "resolver", boton: "Resolver", cierra: true, estado: "resuelto" },
  descartar: { ruta: "descartar", boton: "Descartar", cierra: true, estado: "descartado" },
};

/** `salio`: true si, con el filtro puesto, el reporte ya no pertenece a la lista que se ve. */
export function mensajeDeResultado(accion, r, { salio = false, filtro = FILTRO_INICIAL } = {}) {
  const nombre = `el reporte ${r.id} («${r.objetivoTitulo}»)`;
  const sale = salio ? ` Ya no aparece en esta lista (${filtroDe(filtro).texto}).` : "";
  if (accion === "en-revision") return `Marcaste ${nombre} en revisión: el equipo ve que alguien lo está atendiendo.${sale}`;
  if (accion === "resolver") return `Resolviste ${nombre}. Ya no aparece entre los abiertos.`;
  return `Descartaste ${nombre}. Ya no aparece entre los abiertos.`;
}

export function mensajeDeFallo(error, r, accion) {
  const nombre = `el reporte ${r.id}`;
  const estado = error?.tipo === "invalido" ? error.estado : null;
  if (estado === 409) {
    const dice = typeof error.detalle === "string" && error.detalle ? ` El servidor dice: «${error.detalle}».` : "";
    return { actualizar: true, texto: `Otra persona ya cerró ${nombre}.${dice} No se cambió nada; actualizamos la lista.` };
  }
  if (estado === 404) return { actualizar: true, texto: `${nombre[0].toUpperCase()}${nombre.slice(1)} ya no existe. Actualizamos la lista.` };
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
    case "sin_internet": return "No tienes conexión a internet, así que no pudimos traer los reportes. Revísala y pulsa «Actualizar».";
    case "red": return "No pudimos comunicarnos con el servidor. Pulsa «Actualizar» para intentarlo otra vez.";
    case "tiempo": return "El servidor tardó demasiado en responder. Pulsa «Actualizar» para intentarlo otra vez.";
    case "bloqueo": return "Hay demasiadas peticiones seguidas. Espera un momento y pulsa «Actualizar».";
    default: return "No pudimos traer los reportes. Pulsa «Actualizar» para intentarlo otra vez.";
  }
}

/** Cuando no se pudo traer el detalle de un reporte (se puede reintentar sin perder el lugar). */
export function mensajeDeDetalle(error) {
  if (error?.tipo === "invalido" && error.estado === 404) return { reintentar: false, texto: "Este reporte ya no existe. Pulsa «Actualizar» para ver la lista al día." };
  if (error?.tipo === "sin_internet") return { reintentar: true, texto: "No tienes conexión a internet, así que no pudimos traer el detalle." };
  return { reintentar: true, texto: "No pudimos traer el detalle de este reporte." };
}

export function notaDeLista(mostrados, total, filtro = FILTRO_INICIAL) {
  if (!Number.isInteger(total) || total <= mostrados) return "";
  if (filtro === FILTRO_INICIAL) return `Mostramos ${mostrados} de ${total} reportes abiertos. Al cerrar estos aparecerán los siguientes.`;
  return `Mostramos ${mostrados} de ${total} reportes ${filtroDe(filtro).corto}. Los demás no caben en la pantalla.`;
}

/** Lo que dice la lista cuando no hay nada, según el filtro. */
export function mensajeDeVacio(filtro) {
  switch (filtroValido(filtro)) {
    case "abiertos": return "No hay reportes abiertos. Cuando una usuaria reporte algo, aparecerá aquí.";
    case "nuevo": return "No hay reportes nuevos: todos los abiertos ya los está atendiendo alguien.";
    case "en_revision": return "No hay reportes en revisión.";
    case "resuelto": return "Todavía no hay reportes resueltos.";
    case "descartado": return "Todavía no hay reportes descartados.";
    default: return "Todavía no hay reportes.";
  }
}

/** Se anuncia al cambiar el filtro (sin mover el foco), para quien no ve la lista cambiar. */
export function textoDeFiltroAplicado(filtro, mostrados, total) {
  const f = filtroDe(filtro);
  const n = Number.isInteger(total) ? total : mostrados;
  if (n === 0) return `Mostrando reportes ${f.corto}: no hay ninguno.`;
  return `Mostrando reportes ${f.corto}: ${n === 1 ? "1 reporte" : `${n} reportes`}.`;
}

/** El número de la pestaña: reportes sin atender (estado «nuevo»), según /admin/resumen. */
export function totalSinAtender(resumen) {
  const n = resumen?.reportes;
  return Number.isInteger(n) && n >= 0 ? n : null;
}

export function textoDeConteo(total) {
  if (total === null) return "";
  return total === 1 ? "1 reporte sin atender" : `${total} reportes sin atender`;
}

export function textoAlternativoDeFoto(c, numero, total) {
  const cual = total > 1 ? `Foto ${numero} de ${total}` : "Foto";
  const de = c.tipo === "reto" ? "del reto" : "de la publicación";
  return `${cual} ${de} «${c.titulo}»${c.seudonimo ? `, enviada por ${c.seudonimo}` : ""}`;
}
