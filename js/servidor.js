// La única puerta para hablar con el servidor desde el panel: junta el cliente (api.js) con la sesión (sesion.js).
// Toda pantalla pide sus datos con `servidor.pedir(...)`: así, si la sesión caducó o el servidor la rechaza (401),
// se borra y se vuelve a la pantalla de entrada en UN solo lugar, sin que cada pantalla lo repita.
import { URL_SERVIDOR } from "./config.js";
import { ErrorApi, crearApi } from "./api.js";
import { crearAlmacenSesion } from "./sesion.js";

export function crearServidor({ api, sesion }) {
  let alPerderLaSesion = () => {};

  return {
    sesion,

    /** Se llama con "caducada" o "rechazada" cuando la sesión deja de servir. */
    cuandoSePierdaLaSesion(funcion) {
      alPerderLaSesion = funcion;
    },

    /** Inicia sesión y la guarda (solo en esta pestaña). Lanza ErrorApi si no se pudo. */
    async iniciarSesion(correo, contrasena, opciones) {
      const datos = await api.iniciarSesion(correo, contrasena, opciones);
      return sesion.guardar(datos);
    },

    /** Una petición con la sesión actual. */
    async pedir(ruta, opciones = {}) {
      const actual = sesion.revisar();
      if (actual.estado !== "activa") {
        alPerderLaSesion(actual.estado === "caducada" ? "caducada" : "rechazada");
        throw new ErrorApi("no_autorizado");
      }
      try {
        return await api.pedir(ruta, { ...opciones, token: actual.sesion.token });
      } catch (e) {
        if (e instanceof ErrorApi && e.tipo === "no_autorizado") {
          sesion.cerrar();
          alPerderLaSesion("rechazada");
        }
        throw e;
      }
    },

    cerrarSesion() {
      sesion.cerrar();
    },
  };
}

export const servidor = crearServidor({ api: crearApi({ url: URL_SERVIDOR }), sesion: crearAlmacenSesion() });
