import { SECCIONES, TITULO_DE_ACCESO, partesDeHash, seccionDeHash, tituloDePagina } from "./rutas.js";
import { servidor } from "./servidor.js";
import { crearVistaRevisar } from "./revisar.js";
import { crearVistaReembolsos } from "./vista-reembolsos.js";
import { crearVistaReportes } from "./vista-reportes.js";
import { crearFotos } from "./fotos.js";
import { AVISO_DE_ESPERA, avisoDeSalida, mensajeDeError, validarAcceso } from "./mensajes.js";

const $ = (id) => document.getElementById(id);

const acceso = $("acceso");
const formulario = $("formulario-acceso");
const campoCorreo = $("correo");
const campoContrasena = $("contrasena");
const botonVer = $("ver-contrasena");
const botonEntrar = $("entrar");
const textoError = $("error-acceso");
const textoEstado = $("estado-acceso");
const acciones = $("acciones");
const navegacion = $("navegacion");

// El número de pendientes vive en la pestaña de cada sección; sin número (null) la pestaña queda sin contador.
function ponerContador(seccion, total, texto) {
  $(`contador-${seccion}`).hidden = total === null;
  $(`numero-${seccion}`).textContent = total === null ? "" : String(total);
  $(`texto-${seccion}`).textContent = total === null ? "" : `, ${texto}`;   // lo que lee el lector de pantalla: «Por revisar, 3 pendientes»
}
// Un solo visor de fotos para todo el panel (un solo cuadro grande).
const fotos = crearFotos({ servidor, dialogo: $("foto-grande"), imagen: $("foto-grande-img"), pie: $("foto-grande-texto"), botonCerrar: $("cerrar-foto") });
const revisar = crearVistaRevisar({ servidor, fotos, alCambiarConteo: (total, texto) => ponerContador("revisar", total, texto) });
const reportes = crearVistaReportes({ servidor, fotos, alCambiarConteo: (total, texto) => ponerContador("reportes", total, texto) });
const reembolsos = crearVistaReembolsos({ servidor, alCambiarConteo: (total, texto) => ponerContador("reembolsos", total, texto) });

let vista = null;           // "acceso" | "panel"
let relojDeCaducidad = null;
let ocupada = false;        // hay un inicio de sesión en curso

// ---------------------------------------------------------------- secciones (ya con sesión)

// Muestra una sección y oculta las demás. Al cambiar con un clic, el foco pasa al título de la sección
// para que quien usa lector de pantalla o teclado sepa dónde quedó.
function mostrarSeccion(id, { moverFoco }) {
  for (const { id: otra } of SECCIONES) {
    const seccion = $(`seccion-${otra}`);
    if (seccion) seccion.hidden = otra !== id;
  }
  for (const enlace of document.querySelectorAll(".pestana[data-seccion]")) {
    if (enlace.dataset.seccion === id) enlace.setAttribute("aria-current", "page");
    else enlace.removeAttribute("aria-current");
  }
  document.title = tituloDePagina(id);
  if (moverFoco) $(`titulo-${id}`)?.focus();
}

function alCambiarElHash() {
  if (vista !== "panel") return;                     // sin sesión no hay secciones que mostrar
  const id = seccionDeHash(window.location.hash);
  if (id === null) return;                           // «#contenido» u otro: se queda donde está
  // «#revisar/reto/<id>» (el enlace «Ir a su revisión» de un reporte): muestra la sección y lleva el foco a esa tarjeta
  const [, tipo, elemento] = partesDeHash(window.location.hash);
  if (id === "revisar" && ["reto", "publicacion"].includes(tipo) && /^[\w-]+$/.test(elemento ?? "")) {
    mostrarSeccion(id, { moverFoco: false });
    revisar.enfocar(tipo, elemento);
    return;
  }
  mostrarSeccion(id, { moverFoco: true });
}

// ---------------------------------------------------------------- las dos vistas

function ocultarSecciones() {
  for (const { id } of SECCIONES) $(`seccion-${id}`).hidden = true;
}

function mostrarPanel(sesion, { moverFoco }) {
  vista = "panel";
  acceso.hidden = true;
  limpiarFormulario();
  $("quien").textContent = sesion.nombre || sesion.correo;
  acciones.hidden = false;
  navegacion.hidden = false;
  mostrarSeccion(seccionDeHash(window.location.hash) ?? SECCIONES[0].id, { moverFoco });
  programarCaducidad(sesion.vence);
  revisar.cargar();
  reembolsos.cargar();
  reportes.cargar();
}

function mostrarAcceso(motivo) {
  vista = "acceso";
  clearTimeout(relojDeCaducidad);
  revisar.limpiar();                                 // no debe quedar nada de lo revisado en la página
  reembolsos.limpiar();
  reportes.limpiar();
  fotos.cerrar();                                    // y la foto grande, si estaba abierta
  ocultarSecciones();                                // sin sesión no se ve ninguna sección
  acciones.hidden = true;
  navegacion.hidden = true;
  acceso.hidden = false;
  document.title = TITULO_DE_ACCESO;
  limpiarFormulario();
  textoEstado.textContent = avisoDeSalida(motivo);   // role="status": se lee solo
  // Al abrir el panel, el cursor queda en el correo; al volver por salir o por caducidad, en el título,
  // para que el lector de pantalla diga dónde está y lea el aviso.
  (motivo === undefined ? campoCorreo : $("titulo-acceso")).focus();
}

function limpiarFormulario() {
  formulario.reset();
  ponerVisible(false);
  mostrarErrores({});
  textoError.textContent = "";
}

// ---------------------------------------------------------------- caducidad

// Un temporizador no es fiable si la computadora se duerme: por eso además se revisa al volver a la pestaña.
function programarCaducidad(vence) {
  clearTimeout(relojDeCaducidad);
  const falta = Math.min(Math.max(vence - Date.now(), 0), 2 ** 31 - 1);
  relojDeCaducidad = setTimeout(revisarSesion, falta + 250);
}

function revisarSesion() {
  if (vista !== "panel") return;
  const { estado, sesion } = servidor.sesion.revisar();
  if (estado === "activa") programarCaducidad(sesion.vence);
  else mostrarAcceso("caducada");
}

// ---------------------------------------------------------------- formulario de entrada

function ponerVisible(visible) {
  campoContrasena.type = visible ? "text" : "password";
  botonVer.firstChild.textContent = visible ? "Ocultar" : "Mostrar";   // el texto « contraseña» sigue en el <span> para lectores de pantalla
}

function marcar(campo, invalido) {
  if (invalido) campo.setAttribute("aria-invalid", "true");
  else campo.removeAttribute("aria-invalid");
}

function mostrarErrores(errores) {
  marcar(campoCorreo, Boolean(errores.correo));
  marcar(campoContrasena, Boolean(errores.contrasena));
}

function ponerOcupada(valor) {
  ocupada = valor;
  botonEntrar.textContent = valor ? "Entrando…" : "Entrar";
  // aria-disabled y no «disabled»: así el botón no pierde el foco mientras espera
  if (valor) botonEntrar.setAttribute("aria-disabled", "true");
  else botonEntrar.removeAttribute("aria-disabled");
  formulario.setAttribute("aria-busy", String(valor));
}

botonVer.addEventListener("click", () => ponerVisible(campoContrasena.type === "password"));

formulario.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (ocupada) return;

  const datos = { correo: campoCorreo.value.trim(), contrasena: campoContrasena.value };
  const { valido, errores } = validarAcceso(datos);
  textoEstado.textContent = "";
  mostrarErrores(errores);
  if (!valido) {
    textoError.textContent = Object.values(errores).join(" ");
    (errores.correo ? campoCorreo : campoContrasena).focus();
    return;
  }

  textoError.textContent = "";
  ponerOcupada(true);
  try {
    const sesion = await servidor.iniciarSesion(datos.correo, datos.contrasena, {
      alTardar: () => { textoEstado.textContent = AVISO_DE_ESPERA; },
    });
    ponerOcupada(false);
    textoEstado.textContent = "";          // el «tarda» de la espera no debe quedar escrito
    campoContrasena.value = "";            // la contraseña no se queda en el formulario
    ponerVisible(false);
    mostrarPanel(sesion, { moverFoco: true });
  } catch (error) {
    ponerOcupada(false);
    textoEstado.textContent = "";
    textoError.textContent = mensajeDeError(error);
    if (error?.tipo === "credenciales") {
      campoContrasena.value = "";
      campoContrasena.focus();
    }
  }
});

// ---------------------------------------------------------------- salir y arranque

$("salir").addEventListener("click", () => {
  servidor.cerrarSesion();
  mostrarAcceso("salio");
});

// Si una petición recibe 401 (o la sesión ya había caducado), se vuelve al inicio con un aviso.
servidor.cuandoSePierdaLaSesion((motivo) => {
  if (vista === "panel") mostrarAcceso(motivo);
});

window.addEventListener("hashchange", alCambiarElHash);
document.addEventListener("visibilitychange", () => { if (!document.hidden) revisarSesion(); });
window.addEventListener("pageshow", revisarSesion);   // al volver con «atrás» desde el historial

const inicio = servidor.sesion.revisar();
if (inicio.estado === "activa") mostrarPanel(inicio.sesion, { moverFoco: false });
else mostrarAcceso(inicio.estado === "caducada" ? "caducada" : undefined);
