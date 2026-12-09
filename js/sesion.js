// La sesión del equipo. Vive SOLO en esta pestaña (sessionStorage): al cerrar la pestaña se borra y otra pestaña no la ve.
// Nunca se guarda en localStorage ni en cookies, y nunca se pone en la dirección. Sin acceso al navegador, para poder probarlo.

const CLAVE = "crisalida.sesion";

/**
 * @param almacen  algo con getItem/setItem/removeItem (por omisión, sessionStorage)
 * @param ahora    función que da la hora en milisegundos (por omisión, Date.now)
 */
export function crearAlmacenSesion({ almacen = globalThis.sessionStorage, ahora = () => Date.now() } = {}) {
  // Si el navegador no deja usar sessionStorage (modo muy restringido), la sesión dura lo que dure esta página.
  let enMemoria = null;

  const escribir = (texto) => {
    try { almacen.setItem(CLAVE, texto); enMemoria = null; } catch { enMemoria = texto; }
  };
  const leer = () => {
    try { return almacen.getItem(CLAVE) ?? enMemoria; } catch { return enMemoria; }
  };
  const borrar = () => {
    enMemoria = null;
    try { almacen.removeItem(CLAVE); } catch { /* nada que borrar */ }
  };

  const esValida = (d) =>
    d !== null && typeof d === "object" &&
    typeof d.token === "string" && d.token.length > 0 &&
    Number.isFinite(d.vence) &&
    typeof d.nombre === "string" && typeof d.correo === "string";

  return {
    /** Guarda lo que entregó POST /admin/sesion. `vence` se calcula con el reloj de ESTA computadora (no importa si está mal ajustado). */
    guardar({ token, expira_en: segundos, nombre, correo }) {
      if (typeof token !== "string" || token === "") throw new TypeError("Falta el token");
      if (!Number.isFinite(segundos) || segundos <= 0) throw new TypeError("expira_en no es válido");
      const sesion = { token, vence: ahora() + segundos * 1000, nombre: String(nombre ?? ""), correo: String(correo ?? "") };
      escribir(JSON.stringify(sesion));
      return sesion;
    },

    /** { estado: "activa" | "caducada" | "ninguna", sesion }. Una sesión vencida o dañada se borra al revisarla. */
    revisar() {
      const texto = leer();
      if (texto === null) return { estado: "ninguna", sesion: null };
      let datos;
      try { datos = JSON.parse(texto); } catch { datos = null; }
      if (!esValida(datos)) {
        borrar();
        return { estado: "ninguna", sesion: null };
      }
      if (datos.vence <= ahora()) {
        borrar();
        return { estado: "caducada", sesion: null };
      }
      return { estado: "activa", sesion: datos };
    },

    /** La sesión vigente o null. */
    actual() {
      return this.revisar().sesion;
    },

    cerrar: borrar,
  };
}
