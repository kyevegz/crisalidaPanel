// Los textos que ve la persona cuando algo sale mal (o cuando se cierra su sesión). Sin acceso al navegador.
// Cada mensaje dice qué pasó y qué hacer; nunca culpa a la persona ni enseña detalles técnicos.

export function mensajeDeError(error) {
  switch (error?.tipo) {
    case "credenciales":
      return "El correo o la contraseña no son correctos. Revisa que estén bien escritos e inténtalo de nuevo.";
    case "bloqueo": {
      const minutos = error.reintentarEn ? Math.ceil(error.reintentarEn / 60) : null;
      const espera = minutos === null ? "unos minutos" : minutos === 1 ? "1 minuto" : `${minutos} minutos`;
      return `Hiciste demasiados intentos. Por seguridad, espera ${espera} antes de intentarlo de nuevo.`;
    }
    case "sin_internet":
      return "Parece que no tienes conexión a internet. Revísala e inténtalo de nuevo.";
    case "red":
      return "No pudimos comunicarnos con el servidor. Revisa tu conexión y vuelve a intentarlo; si sigue igual, avisa a quien administra el servidor.";
    case "tiempo":
      return "El servidor tardó demasiado en responder. Inténtalo de nuevo en un momento.";
    case "servidor":
      return "El servidor tuvo un problema. Inténtalo de nuevo en unos minutos.";
    default:
      return "No pudimos iniciar sesión. Revisa los datos e inténtalo de nuevo.";
  }
}

/** Por qué se volvió a la pantalla de entrada: "salio" | "caducada" | "rechazada". */
export function avisoDeSalida(motivo) {
  switch (motivo) {
    case "salio":
      return "Cerraste tu sesión. Hasta pronto.";
    case "caducada":
      return "Tu sesión caducó. Vuelve a entrar para seguir.";
    case "rechazada":
      return "El servidor ya no reconoce tu sesión (se cerró o tu cuenta cambió). Vuelve a entrar.";
    default:
      return "";
  }
}

export const AVISO_DE_ESPERA = "Conectando con el servidor… la primera vez del día puede tardar hasta un minuto.";

/** Revisa lo escrito antes de enviarlo. No pide nada de la contraseña salvo que no esté vacía: eso lo decide el servidor. */
export function validarAcceso({ correo, contrasena }) {
  const errores = {};
  const c = String(correo ?? "").trim();
  if (c === "") errores.correo = "Escribe tu correo.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) errores.correo = "Revisa tu correo: debe verse como nombre@ejemplo.com.";
  if (String(contrasena ?? "") === "") errores.contrasena = "Escribe tu contraseña.";
  return { valido: Object.keys(errores).length === 0, errores };
}
