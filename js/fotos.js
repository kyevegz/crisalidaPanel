// Las fotos de lo que se revisa (publicaciones y retos): miniaturas con texto alternativo y una foto grande en un cuadro
// (<dialog>) con botón Cerrar. Lo usan «Por revisar» y «Reportes». Las fotos se piden con `servidor.pedir` (con el token),
// así que se bajan como archivo y se muestran con una dirección temporal que se libera al quitar la tarjeta.
import { el, soloLectores } from "./dom.js";
import { mensajeDeFoto } from "./revision.js";

export function crearFotos({ servidor, dialogo, imagen, pie, botonCerrar }) {
  const urlsPorDueno = new Map();   // quien muestra las fotos (una tarjeta) -> direcciones temporales
  let abridor = null;               // la miniatura que abrió el cuadro, para devolverle el foco

  function liberar(dueno) {
    for (const url of urlsPorDueno.get(dueno) ?? []) URL.revokeObjectURL(url);
    urlsPorDueno.delete(dueno);
  }
  function liberarTodas() {
    for (const dueno of [...urlsPorDueno.keys()]) liberar(dueno);
  }

  function ampliar(boton, url, alt) {
    abridor = boton;
    imagen.src = url;
    imagen.alt = alt;
    pie.textContent = alt;
    dialogo.showModal();
  }
  dialogo.addEventListener("close", () => {
    imagen.removeAttribute("src");
    if (abridor?.isConnected) abridor.focus();
    abridor = null;
  });
  botonCerrar.addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("click", (e) => { if (e.target === dialogo) dialogo.close(); });   // clic en el fondo

  /**
   * Una foto: «Cargando…», luego la miniatura (botón que la amplía) o, si no cargó, qué pasó (con Reintentar si sirve).
   * `vigente()` dice si todavía se quiere el resultado (la lista se recargó, se cerró el detalle...).
   */
  function caja({ dueno, ruta, numero, total, alt, vigente = () => true }) {
    const contenedor = el("div", { class: "foto" });
    const cargar = async () => {
      contenedor.replaceChildren(el("p", { class: "foto-estado", texto: `Cargando la foto ${numero} de ${total}…` }));
      try {
        const blob = await servidor.pedir(ruta, { como: "blob" });
        if (!vigente() || !contenedor.isConnected) return;
        const url = URL.createObjectURL(blob);
        urlsPorDueno.set(dueno, [...(urlsPorDueno.get(dueno) ?? []), url]);
        const boton = el("button", { type: "button", class: "miniatura" }, el("img", { src: url, alt }), soloLectores(" (ampliar)"));
        boton.addEventListener("click", () => ampliar(boton, url, alt));
        contenedor.replaceChildren(boton);
      } catch (e) {
        if (e?.tipo === "no_autorizado" || !vigente() || !contenedor.isConnected) return;   // servidor.js ya llevó a la entrada
        const { texto, reintentar } = mensajeDeFoto(e, numero, total);
        const partes = [el("p", { class: "foto-estado foto-error", texto })];
        if (reintentar) {
          const b = el("button", { type: "button", class: "boton boton-secundario" }, "Reintentar", soloLectores(` la foto ${numero}`));
          b.addEventListener("click", cargar);
          partes.push(b);
        }
        contenedor.replaceChildren(...partes);
      }
    };
    cargar();
    return contenedor;
  }

  return {
    caja,
    liberar,
    liberarTodas,
    /** Al salir o caducar la sesión. */
    cerrar() { if (dialogo.open) dialogo.close(); },
  };
}
