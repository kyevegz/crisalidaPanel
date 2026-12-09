// Ayudas pequeñas para armar la página sin HTML en texto: todo lo que viene de las usuarias entra con textContent.
export function el(etiqueta, atributos = {}, ...hijos) {
  const nodo = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos)) {
    if (v === false || v === null || v === undefined) continue;
    if (k === "texto") nodo.textContent = v;
    else nodo.setAttribute(k, v === true ? "" : v);
  }
  for (const h of hijos) nodo.append(h);
  return nodo;
}

export const soloLectores = (texto) => el("span", { class: "solo-lectores", texto });
export const $ = (id) => document.getElementById(id);
