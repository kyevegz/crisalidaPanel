// Las secciones del panel y cómo se eligen con la parte «#» de la dirección. Sin acceso al navegador, para poder probarlo.

export const SECCIONES = [
  { id: "revisar", nombre: "Por revisar" },
  { id: "reembolsos", nombre: "Reembolsos" },
  { id: "reportes", nombre: "Reportes" },
];

export const SECCION_INICIAL = "revisar";

/** «#revisar/reto/abc» → ["revisar", "reto", "abc"] (sin mayúsculas en la sección; el resto se deja tal cual). */
export function partesDeHash(hash) {
  const partes = String(hash ?? "").replace(/^#\/?/, "").trim().split("/");
  partes[0] = partes[0].toLowerCase();
  return partes[0] === "" && partes.length === 1 ? [] : partes;
}

/**
 * Devuelve el id de la sección que pide el hash: "" → la inicial; «#reportes» → "reportes"; «#revisar/reto/abc» → "revisar" (lo demás lo usa la sección);
 * cualquier otra cosa (por ejemplo «#contenido» del enlace «Saltar al contenido») → null, que significa «no cambies de sección».
 */
export function seccionDeHash(hash) {
  const id = partesDeHash(hash)[0] ?? "";
  if (id === "") return SECCION_INICIAL;
  return SECCIONES.some((s) => s.id === id) ? id : null;
}

export function nombreDeSeccion(id) {
  return SECCIONES.find((s) => s.id === id)?.nombre ?? "";
}

/** El título de la pestaña del navegador; los lectores de pantalla lo leen al cambiar de sección. */
export function tituloDePagina(id) {
  return `${nombreDeSeccion(id)} · Crisálida Equipo`;
}

/** El título de la pestaña en la pantalla de entrada. */
export const TITULO_DE_ACCESO = "Entrar · Crisálida Equipo";
