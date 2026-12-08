import { SECCIONES, seccionDeHash, tituloDePagina } from "./rutas.js";

// Muestra una sección y oculta las demás. Al cambiar con un clic, el foco pasa al título de la sección
// para que quien usa lector de pantalla o teclado sepa dónde quedó.
function mostrar(id, { moverFoco }) {
  for (const { id: otra } of SECCIONES) {
    const seccion = document.getElementById(`seccion-${otra}`);
    if (seccion) seccion.hidden = otra !== id;
  }
  for (const enlace of document.querySelectorAll(".pestana[data-seccion]")) {
    if (enlace.dataset.seccion === id) enlace.setAttribute("aria-current", "page");
    else enlace.removeAttribute("aria-current");
  }
  document.title = tituloDePagina(id);
  if (moverFoco) document.getElementById(`titulo-${id}`)?.focus();
}

function alCambiarElHash() {
  const id = seccionDeHash(window.location.hash);
  if (id === null) return; // «#contenido» u otro: se queda donde está
  mostrar(id, { moverFoco: true });
}

mostrar(seccionDeHash(window.location.hash) ?? SECCIONES[0].id, { moverFoco: false });
window.addEventListener("hashchange", alCambiarElHash);
