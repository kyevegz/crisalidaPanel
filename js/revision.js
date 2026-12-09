// La lógica de «Por revisar» (14.3b), sin acceso al navegador para poder probarla: convertir lo que responde el servidor
// en tarjetas, validar el motivo de rechazo y redactar los mensajes. Solo se copian los campos que se muestran:
// así, si el servidor algún día mandara de más, el panel no lo enseñaría (y solo se muestran seudónimos).

export const MOTIVO_MIN = 5;
export const MOTIVO_MAX = 300;

const MOTIVOS_DE_REPORTE = {
  acoso: "Acoso o mensaje intimidante",
  entrega_insegura: "Entrega en un lugar no seguro",
  cobro_indebido: "Cobro indebido",
  contacto_externo: "Pide contacto fuera de la app",
  otro: "Otro motivo de desconfianza",
};

export function nombreDeMotivoDeReporte(clave) {
  return MOTIVOS_DE_REPORTE[clave] ?? "Otro motivo";
}

const texto = (v) => (typeof v === "string" ? v : v == null ? "" : String(v));
const numero = (v) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : null);

// Solo rutas del propio servidor (/algo/123): nunca una dirección completa, porque a esa ruta se le manda el token.
const RUTA_SEGURA = /^\/[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/;
const rutasDeFotos = (lista) => (Array.isArray(lista) ? lista : []).filter((r) => typeof r === "string" && RUTA_SEGURA.test(r));

/** Una publicación o un reto, listo para dibujar. */
export function normalizarPublicacion(p) {
  return {
    clave: `publicacion:${texto(p.id)}`,
    tipo: "publicacion",
    id: texto(p.id),
    titulo: texto(p.titulo) || "(sin título)",
    descripcion: texto(p.descripcion),
    categoria: texto(p.categoria),
    seudonimo: texto(p.vendedora),
    subtipo: p.tipo === "servicio" ? "Servicio" : p.tipo === "producto" ? "Producto" : "",
    dinero: { etiqueta: "Precio", monto: numero(p.precio) },
    zona: texto(p.zona_publica),
    fechaLimite: null,
    enviado: texto(p.creada_en),
    fotos: rutasDeFotos(p.imagenes),
    reportes: 0,
    motivosDeReportes: [],
  };
}

export function normalizarReto(r) {
  const reportes = Math.max(0, numero(r.reportes) ?? 0);
  return {
    clave: `reto:${texto(r.id)}`,
    tipo: "reto",
    id: texto(r.id),
    titulo: texto(r.titulo) || "(sin título)",
    descripcion: texto(r.descripcion),
    categoria: texto(r.categoria),
    seudonimo: texto(r.publicado_por),
    subtipo: "",
    dinero: { etiqueta: "Recompensa", monto: numero(r.compensacion) },
    zona: "",
    fechaLimite: texto(r.fecha_limite),
    enviado: texto(r.creado_en),
    fotos: rutasDeFotos([r.imagen_ruta]),
    reportes,
    motivosDeReportes: (Array.isArray(r.motivos) ? r.motivos : []).map((m) => nombreDeMotivoDeReporte(m)),
  };
}

/** Junta publicaciones y retos en una sola lista: primero los que llegaron por reportes, luego los más viejos. */
export function juntarPendientes({ retos, publicaciones }) {
  const items = [
    ...(Array.isArray(retos?.retos) ? retos.retos : []).map(normalizarReto),
    ...(Array.isArray(publicaciones?.publicaciones) ? publicaciones.publicaciones : []).map(normalizarPublicacion),
  ];
  const t = (i) => (Date.parse(i.enviado) || 0);
  return items
    .map((item, orden) => ({ item, orden }))
    .sort((a, b) => (b.item.reportes > 0) - (a.item.reportes > 0) || t(a.item) - t(b.item) || a.orden - b.orden)
    .map((x) => x.item);
}

/** Cuántos pendientes hay en total según /admin/resumen (null si no se pudo leer). */
export function totalPendiente(resumen) {
  const r = numero(resumen?.retos);
  const p = numero(resumen?.publicaciones);
  return r === null || p === null ? null : r + p;
}

export function textoDeConteo(total) {
  if (total === null) return "";
  return total === 1 ? "1 pendiente" : `${total} pendientes`;
}

// ------------------------------------------------------------ formatos

export function formatearDinero(monto) {
  if (monto === null || monto === undefined) return "Sin dato";
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(monto);
}

/** «8 dic 2026, 14:03». `zona` solo se usa en las pruebas. */
export function formatearFecha(iso, zona) {
  const ms = Date.parse(iso);
  if (!iso || Number.isNaN(ms)) return "Sin dato";
  const soloDia = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  const opciones = soloDia ? { dateStyle: "medium", timeZone: "UTC" } : { dateStyle: "medium", timeStyle: "short", ...(zona ? { timeZone: zona } : {}) };
  return new Intl.DateTimeFormat("es-MX", opciones).format(new Date(ms));
}

// ------------------------------------------------------------ rechazo con motivo

/**
 * Cuántos caracteres tiene un texto, contados como los cuenta el servidor (Python: un emoji o una letra fuera del
 * alfabeto básico es 1). `texto.length` de JavaScript cuenta un emoji como 2 y daría respuestas distintas a las del servidor.
 */
export const largo = (texto) => [...String(texto ?? "")].length;

/** Igual que el servidor: espacios repetidos se juntan, y deben quedar de 5 a 300 caracteres. */
export function validarMotivo(crudo) {
  const motivo = String(crudo ?? "").split(/\s+/).filter(Boolean).join(" ");
  const n = largo(motivo);
  if (n < MOTIVO_MIN) {
    return { valido: false, motivo, error: n === 0 ? "Escribe el motivo del rechazo." : `El motivo es muy corto: escribe al menos ${MOTIVO_MIN} caracteres.` };
  }
  if (n > MOTIVO_MAX) {
    return { valido: false, motivo, error: `El motivo es muy largo: tiene ${n} y el máximo es ${MOTIVO_MAX}. Quita ${n - MOTIVO_MAX}.` };
  }
  return { valido: true, motivo, error: "" };
}

export function contadorDeMotivo(crudo) {
  const n = largo(String(crudo ?? "").split(/\s+/).filter(Boolean).join(" "));
  return `${n} de ${MOTIVO_MAX} caracteres (mínimo ${MOTIVO_MIN})`;
}

// ------------------------------------------------------------ mensajes

const COMO_SE_LLAMA = { reto: "reto", publicacion: "publicación" };

export function mensajeDeResultado(accion, item) {
  const cosa = COMO_SE_LLAMA[item.tipo];
  return accion === "aprobar"
    ? `Aprobaste «${item.titulo}»: ya está publicado y se le envía un aviso por correo a la usuaria.`
    : `Rechazaste «${item.titulo}»: se le envía el motivo por correo a la usuaria y puede corregir su ${cosa}.`;
}

/**
 * Qué decir cuando aprobar o rechazar no salió. `actualizar` indica si hay que volver a pedir la lista
 * (cuando alguien ya lo revisó, o ya no existe).
 */
export function mensajeDeFallo(error, item) {
  const nombre = `«${item.titulo}»`;
  switch (error?.tipo === "invalido" ? error.estado : error?.tipo) {
    case 409:
      return { actualizar: true, texto: `${nombre} ya fue revisado (por otra persona, o por ti hace un momento) y ya no espera revisión. No se cambió nada; actualizamos la lista.` };
    case 404:
      return { actualizar: true, texto: `${nombre} ya no existe. Actualizamos la lista.` };
    case "sin_internet":
      return { actualizar: false, texto: `No tienes conexión a internet. No se cambió nada en ${nombre}: revisa tu conexión e inténtalo de nuevo.` };
    case "red":
    case "tiempo":
      return { actualizar: false, texto: `No supimos si se guardó el cambio en ${nombre}. Pulsa «Actualizar» para ver cómo quedó antes de intentarlo otra vez.` };
    case "servidor":
      return { actualizar: false, texto: `El servidor tuvo un problema y no se cambió nada en ${nombre}. Inténtalo de nuevo en unos minutos.` };
    default:
      return { actualizar: false, texto: `No pudimos completar la acción en ${nombre}. Pulsa «Actualizar» y vuelve a intentarlo.` };
  }
}

export function mensajeDeCarga(error) {
  switch (error?.tipo) {
    case "sin_internet":
      return "No tienes conexión a internet, así que no pudimos traer lo pendiente. Revísala y pulsa «Actualizar».";
    case "red":
      return "No pudimos comunicarnos con el servidor. Pulsa «Actualizar» para intentarlo otra vez.";
    case "tiempo":
      return "El servidor tardó demasiado en responder. Pulsa «Actualizar» para intentarlo otra vez.";
    case "bloqueo":
      return "Hay demasiadas peticiones seguidas. Espera un momento y pulsa «Actualizar».";
    default:
      return "No pudimos traer lo pendiente. Pulsa «Actualizar» para intentarlo otra vez.";
  }
}

/** Una foto que no cargó: qué pasó y si vale la pena reintentar. */
export function mensajeDeFoto(error, numero, total) {
  const cual = total > 1 ? `la foto ${numero} de ${total}` : "la foto";
  if (error?.tipo === "invalido" && error.estado === 404) {
    return { reintentar: false, texto: `No se puede mostrar ${cual}: ya no está disponible (puede que se haya borrado o que la cuenta ya no sea de vendedora).` };
  }
  if (error?.tipo === "sin_internet") return { reintentar: true, texto: `No pudimos cargar ${cual} porque no hay conexión a internet.` };
  return { reintentar: true, texto: `No pudimos cargar ${cual}.` };
}

export function textoAlternativoDeFoto(item, numero, total) {
  const cual = total > 1 ? `Foto ${numero} de ${total}` : "Foto";
  return `${cual} ${item.tipo === "reto" ? "del reto" : "de la publicación"} «${item.titulo}», enviada por ${item.seudonimo || "una usuaria"}`;
}

/** Nota cuando la lista trae menos de lo que hay (el servidor entrega hasta 50 de cada tipo). */
export function notaDeLista(mostradas, total) {
  if (total === null || total <= mostradas) return "";
  return `Mostramos ${mostradas} de ${total} pendientes. Al resolver estas aparecerán las siguientes.`;
}
