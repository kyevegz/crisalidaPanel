// Las llamadas al servidor de Crisálida. Sin acceso al navegador (todo se inyecta), para poder probarlo.
// La dirección del servidor viene de config.js; aquí nunca se escribe.

/** Un fallo explicado: `tipo` dice qué pasó y js/mensajes.js lo convierte en un texto para la persona. */
export class ErrorApi extends Error {
  /**
   * tipo: "credenciales" (401 al iniciar sesión) · "no_autorizado" (401 con una sesión) · "bloqueo" (429) ·
   *       "sin_internet" · "red" · "tiempo" · "servidor" (5xx o respuesta rara) · "invalido" (otro 4xx)
   */
  constructor(tipo, { estado = null, reintentarEn = null } = {}) {
    super(tipo);
    this.name = "ErrorApi";
    this.tipo = tipo;
    this.estado = estado;
    this.reintentarEn = reintentarEn;   // segundos (de Retry-After) cuando hay bloqueo
  }
}

// Render apaga el servidor gratuito cuando nadie lo usa: la primera petición puede tardar cerca de un minuto en despertarlo.
export const ESPERA_MAXIMA_MS = 75_000;
export const AVISAR_SI_TARDA_MS = 4_000;

/** Retry-After en segundos (un entero positivo) o null. */
export function segundosDeReintento(valor) {
  const n = Number.parseInt(String(valor ?? "").trim(), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function crearApi({
  url,
  fetch: pedirRed = globalThis.fetch?.bind(globalThis),
  enLinea = () => globalThis.navigator?.onLine,
  esperaMs = ESPERA_MAXIMA_MS,
} = {}) {
  const base = String(url ?? "").replace(/\/+$/, "");

  async function enviar(ruta, { metodo = "GET", cuerpo, token, alTardar, tardeMs = AVISAR_SI_TARDA_MS } = {}) {
    const control = new AbortController();
    const cortar = setTimeout(() => control.abort(), esperaMs);
    const avisar = alTardar ? setTimeout(alTardar, tardeMs) : null;
    const encabezados = { Accept: "application/json" };
    if (cuerpo !== undefined) encabezados["Content-Type"] = "application/json";
    if (token) encabezados.Authorization = `Bearer ${token}`;
    try {
      let respuesta;
      try {
        respuesta = await pedirRed(base + ruta, {
          method: metodo,
          headers: encabezados,
          body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
          signal: control.signal,
          credentials: "omit",   // el panel no usa cookies
          cache: "no-store",
        });
      } catch (e) {
        if (e?.name === "AbortError") throw new ErrorApi("tiempo");
        throw new ErrorApi(enLinea() === false ? "sin_internet" : "red");
      }
      return respuesta;
    } finally {
      clearTimeout(cortar);
      if (avisar !== null) clearTimeout(avisar);
    }
  }

  const leerJson = async (respuesta) => {
    try { return await respuesta.json(); } catch { return null; }
  };

  return {
    /** POST /admin/sesion. Devuelve { token, expira_en, nombre, correo } o lanza ErrorApi. */
    async iniciarSesion(correo, contrasena, opciones = {}) {
      const r = await enviar("/admin/sesion", { ...opciones, metodo: "POST", cuerpo: { correo, contrasena } });
      if (r.status === 401) throw new ErrorApi("credenciales", { estado: 401 });
      if (r.status === 429) {
        throw new ErrorApi("bloqueo", { estado: 429, reintentarEn: segundosDeReintento(r.headers?.get?.("Retry-After")) });
      }
      if (r.status >= 500) throw new ErrorApi("servidor", { estado: r.status });
      if (!r.ok) throw new ErrorApi("invalido", { estado: r.status });
      const datos = await leerJson(r);
      if (!datos || typeof datos.token !== "string" || datos.token === "" || !Number.isFinite(datos.expira_en) || datos.expira_en <= 0) {
        throw new ErrorApi("servidor", { estado: r.status });   // respondió 200 pero no es lo que esperamos
      }
      return { token: datos.token, expira_en: datos.expira_en, nombre: datos.nombre ?? "", correo: datos.correo ?? correo };
    },

    /** Una petición con la sesión (Authorization: Bearer). Devuelve el JSON, o un Blob si `como: "blob"`. */
    async pedir(ruta, { metodo = "GET", cuerpo, token, como = "json" } = {}) {
      const r = await enviar(ruta, { metodo, cuerpo, token });
      if (r.status === 401) throw new ErrorApi("no_autorizado", { estado: 401 });
      if (r.status === 429) {
        throw new ErrorApi("bloqueo", { estado: 429, reintentarEn: segundosDeReintento(r.headers?.get?.("Retry-After")) });
      }
      if (r.status >= 500) throw new ErrorApi("servidor", { estado: r.status });
      if (!r.ok) {
        const error = new ErrorApi("invalido", { estado: r.status });
        error.detalle = (await leerJson(r))?.detail ?? null;   // el texto que explica el servidor (409, 404...)
        throw error;
      }
      return como === "blob" ? r.blob() : leerJson(r);
    },
  };
}
