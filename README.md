# Crisálida · Panel del equipo
Por Carrillo Castillo Jimena y Vázquez Canchola Maryjose

Sitio web de administración para el equipo de Crisálida. Reúne en una bandeja lo que espera una decisión: **publicaciones y retos por revisar**, **reembolsos** y **reportes**, y tiene un botón para abrir el correo de Crisálida. Usa los colores, las letras y el cuidado de la app, en modo claro y oscuro, y está pensado para usarse con teclado y lector de pantalla.

> **Estado:** el panel está completo: inicio de sesión, **Por revisar**, **Reembolsos** y **Reportes**, conectados al servidor. Lo que sigue es ponerlo en marcha y cuidarlo: ver [Poner el panel en marcha](#poner-el-panel-en-marcha-una-sola-vez) y [Recomendaciones de seguridad](#recomendaciones-de-seguridad). El diseño aprobado es la «bandeja del equipo».

## Tecnología
| Parte | Tecnología |
|---|---|
| Sitio | HTML, CSS y JavaScript sin frameworks ni dependencias |
| Letras | Outfit y Plus Jakarta Sans (Google Fonts) |
| Pruebas | `node --test` (Node.js 22 o más nuevo) y un script de contraste en Python |
| Publicación | GitHub Pages, con GitHub Actions |
| Servidor | [crisalidaBackend](https://github.com/kyevegz/crisalidaBackend) (FastAPI, en Render) |

## Estructura
```
index.html           la página (acceso + las tres secciones)
css/                 tokens.css (colores claro y oscuro) · base.css · componentes.css
js/                  config.js (dirección del servidor) · rutas.js · main.js (pantallas)
                     sesion.js (la sesión) · api.js (llamadas) · servidor.js (api + sesión) · mensajes.js (textos de error)
                     revision.js (lógica de «Por revisar») · revisar.js (su pantalla)
                     reembolso.js (lógica de «Reembolsos») · vista-reembolsos.js (su pantalla)
                     reporte.js (lógica de «Reportes») · vista-reportes.js (su pantalla)
                     fotos.js (miniaturas y foto grande, compartidas) · dom.js (ayudas para armar la página)
tests/               pruebas con node --test
docs/                accesibilidad.md · prueba-sitio-publicado.md · contraste.py
.github/workflows/   pruebas.yml · pages.yml
```

## Verlo en tu computadora
1. En VS Code instala la extensión **Live Server**.
2. Clic derecho sobre `index.html` → **Open with Live Server**. Se abre en `http://127.0.0.1:5500`.
3. No lo abras con doble clic (`file://`): los módulos de JavaScript no cargan así.

El modo oscuro sigue el del sistema: cámbialo en tu computadora para verlo.

**Si usas Live Server:** la página bloquea scripts que no sean suyos (CSP), así que el script de recarga automática que Live Server inserta no corre. La página funciona igual; solo recarga con F5 después de cada cambio.

## Correr las pruebas
Necesitas [Node.js](https://nodejs.org) 22 o más nuevo. No hay nada que instalar.
```bash
node --test                    # pruebas de la lógica, de la página y de las reglas de accesibilidad
python3 docs/contraste.py      # contraste de los colores (WCAG); -v muestra también los que pasan
```
**Qué cubren:** `tests/*.test.js` prueban la lógica (formato de fechas y montos, estados, validación del motivo y de la nota, mensajes de error), la página (`pagina.test.js`) y las reglas de accesibilidad que se pueden revisar sin navegador (`accesibilidad.test.js`: etiquetas, ids, tamaños en `rem`, colores solo desde `tokens.css`, foco, movimiento reducido). No dependen de la zona horaria de tu computadora.

**Automático:** en cada pull request, GitHub Actions (`.github/workflows/pruebas.yml`) corre las dos cosas y marca el PR en rojo si algo falla.

Si `python3` te da un error de Windows como «Una directiva de Control de aplicaciones bloqueó este archivo», es el Python de MSYS2; prueba `py docs/contraste.py` o `python docs/contraste.py`. Si ninguno corre, el contraste lo revisa GitHub Actions al abrir el pull request.

## Poner el panel en marcha (una sola vez)
Son cuatro pasos, en este orden. Si algo ya estaba hecho, sáltalo.

### 1. En el servidor (Neon y Render)
1. **Neon:** en el SQL Editor corre `sql/migraciones/026_equipo_del_panel.sql` del repositorio del servidor ([crisalidaBackend](https://github.com/kyevegz/crisalidaBackend)). Crea las tablas del equipo. Se puede repetir sin problema, y va **antes** de desplegar.
2. **Render:** abre tu servicio → **Environment** y revisa que existan estas variables:

   | Variable | Valor | Para qué sirve aquí |
   |---|---|---|
   | `PANEL_ORIGENES` | `https://kyevegz.github.io` | Las direcciones desde las que el navegador puede llamar al servidor (CORS). |
   | `JWT_SECRET` | la que ya tienes | Firma el token de 8 horas del equipo. |
   | `PIN_PEPPER` | la que ya tienes | Se mezcla con las contraseñas. **No la cambies**: si cambia, ninguna contraseña del equipo servirá. |
   | `ADMIN_API_KEY` | la que ya tienes | Solo para `curl` y para liberar pagos. **Nunca** va en el panel. |

   Al guardar, Render reinicia el servicio solo.

   **Cómo escribir `PANEL_ORIGENES`:** es solo `https://dominio`, **sin** `/crisalidaPanel`, sin diagonal al final y sin espacios. El de GitHub Pages es `https://kyevegz.github.io` aunque el sitio esté en `https://kyevegz.github.io/crisalidaPanel/`. Si también vas a probar con Live Server, sepáralos con coma: `https://kyevegz.github.io,http://127.0.0.1:5500`. Lo que esté mal escrito el servidor lo **ignora** y deja un aviso en *Logs*: busca `PANEL_ORIGENES: se ignora`.
3. Confirma que Render ya terminó de desplegar la última versión del servidor (pestaña *Events*).

### 2. Crear a las personas del equipo
Ver [Cuentas del equipo](#cuentas-del-equipo). Sin al menos una cuenta nadie puede entrar.

### 3. En el panel (este repositorio)
1. **`js/config.js`:** `URL_SERVIDOR` debe ser la dirección de tu servicio en Render, con `https` y **sin diagonal al final**: `https://crisalidabackend.onrender.com`. Es el único lugar donde está, y es público: nunca pongas ahí claves ni tokens. Una prueba (`config.test.js`) avisa si no es `https` o si termina en diagonal.
2. **GitHub Pages:** en GitHub, **Settings → Pages → Build and deployment → Source: GitHub Actions**. Después, cada cambio que llega a `main` publica el sitio (pestaña **Actions** → «Publicar el sitio»). Queda en `https://kyevegz.github.io/crisalidaPanel/`.

### 4. Probar el recorrido completo
Sigue [`docs/prueba-sitio-publicado.md`](docs/prueba-sitio-publicado.md): entrar, aprobar, rechazar, reembolsar y resolver un reporte en el sitio publicado, con una tabla para anotar el resultado.

**El servidor gratuito se duerme.** Si nadie lo usó en un rato, la primera respuesta tarda hasta un minuto. El panel avisa a los 4 segundos («el servidor está despertando») y espera hasta 75 segundos antes de rendirse.

## Cuentas del equipo
**No hay registro público ni «olvidé mi contraseña» en el panel.** Las cuentas se manejan con el script `crear_integrante.py` del servidor, que se corre en **tu computadora**, en la carpeta de crisalidaBackend, con el entorno virtual activo y el `.env` que apunta a la base de Neon (la misma que usa Render).

| Quiero… | Comando |
|---|---|
| **Crear** a una integrante | `python crear_integrante.py` |
| **Cambiar una contraseña** (o recuperar el acceso) | `python crear_integrante.py --cambiar-contrasena correo@ejemplo.com` |
| **Quitar el acceso** (alguien ya no está en el equipo) | `python crear_integrante.py --desactivar correo@ejemplo.com` |
| **Devolver el acceso** | `python crear_integrante.py --activar correo@ejemplo.com` |

Lo que hay que saber:
- **Crear:** el script pide el correo, el nombre (es el que se ve en el panel: «Sesión de Majo») y la contraseña **dos veces**. La contraseña no se ve al escribirla y no queda en ningún archivo ni en el historial de la terminal. Debe tener de **12 a 128 caracteres**. El correo se guarda en minúsculas.
- **Cambiar la contraseña:** además de ponerla, **cierra todas las sesiones abiertas** de esa persona y le **quita el bloqueo** si lo tenía. Es también la forma de recuperar el acceso si alguien olvidó la contraseña: cualquiera que pueda correr el script la cambia y se la dice por un canal privado.
- **Desactivar:** la sesión abierta deja de servir **al instante**, sin esperar a que pasen las 8 horas.
- **Bloqueo:** tras **5 contraseñas incorrectas seguidas** de un mismo correo, ese correo queda bloqueado **15 minutos**, incluso con la contraseña correcta (el panel dice cuánto esperar). Cambiar la contraseña lo desbloquea.
- **Dónde:** las cuentas viven en la base de datos a la que apunte el `.env`. Si corres el script con un `.env` que apunta a otra base (por ejemplo una de pruebas), la cuenta **no existirá** en Render y el panel dirá «Correo o contraseña incorrectos».
- El panel responde lo **mismo** si el correo no existe, la contraseña está mal o la cuenta está desactivada, para no revelar qué correos son del equipo.

## Recomendaciones de seguridad
- **Una cuenta por persona.** No compartan una sola cuenta: así se puede desactivar o cambiar la contraseña de una persona sin afectar a las demás, y el panel muestra con qué nombre entró cada quien.
- **Contraseñas largas y propias.** El servidor pide 12 caracteres como mínimo; es mejor una frase de varias palabras que nadie adivine (por ejemplo, cuatro palabras sin relación entre sí). No reutilices la contraseña de Gmail, Render, Neon, GitHub ni Stripe. Un gestor de contraseñas ayuda, y el formulario está preparado para ellos.
- **Cerrar sesión en equipos compartidos.** Pulsa **Salir** al terminar. La sesión también se borra al cerrar la pestaña y caduca sola a las 8 horas, pero en una computadora de otra persona (biblioteca, cibercafé, la de un familiar) no uses «Recordar contraseña» y sal siempre con **Salir**.
- **Si pierdes un equipo o alguien más vio tu contraseña,** cámbiala de inmediato con `--cambiar-contrasena`: eso cierra sus sesiones abiertas.
- **Cuando alguien deje el equipo,** desactívala con `--desactivar`.
- **Qué no va en el panel:** claves, tokens y la llave `ADMIN_API_KEY`. El sitio es público; lo que protege los datos es el inicio de sesión.
- **Pagos de prueba:** mientras no haya pagos reales, Stripe debe estar en **modo prueba** (`PAGOS_MODO=prueba` en Render). Reembolsar en el panel mueve dinero de verdad si Stripe está en modo producción.

## Configuración
La dirección del servidor está en **un solo lugar**: `js/config.js` (`URL_SERVIDOR`). Este sitio es público: **nunca** pongas ahí claves, tokens ni contraseñas. El servidor solo acepta llamadas de las direcciones de su variable `PANEL_ORIGENES` (ver [Poner el panel en marcha](#poner-el-panel-en-marcha-una-sola-vez)).

## Inicio de sesión
Al abrir el panel se pide **correo y contraseña** de integrante del equipo (ver [Cuentas del equipo](#cuentas-del-equipo); no hay registro público).
- **La sesión dura 8 horas** y vive solo en `sessionStorage`: se borra al cerrar la pestaña y no se comparte con otras pestañas. Nunca se usa `localStorage`, cookies ni la dirección (URL).
- Al caducar, al recibir un **401** del servidor (por ejemplo, si desactivan tu cuenta) o al pulsar **Salir**, se borra la sesión y se vuelve al inicio con un aviso.
- Sin sesión **no se ve ninguna sección** (ni antes de que cargue el JavaScript: nacen con `hidden`).
- Errores claros: datos incorrectos · demasiados intentos (el servidor bloquea 15 minutos tras 5 fallos) · sin internet · el servidor no responde · el servidor gratuito despertando (avisa a los 4 s y espera hasta 75 s).

**Probar contra tu computadora:** en `js/config.js` cambia `URL_SERVIDOR` a `http://127.0.0.1:8000` **solo mientras pruebas** (no lo subas), arranca el servidor y pon `PANEL_ORIGENES=http://127.0.0.1:5500` en su `.env`.

**Si dice «No pudimos comunicarnos con el servidor»** estando en línea, casi siempre es una de estas: el servidor está apagado o despertando; `URL_SERVIDOR` está mal; o falta el origen del panel en `PANEL_ORIGENES` de Render (sin esa variable el navegador bloquea la respuesta).

## Por revisar (publicaciones y retos)
Muestra lo que espera revisión, tomado de `/admin/retos/pendientes`, `/admin/publicaciones/pendientes` y `/admin/resumen`:
- **Lista única:** primero los retos que llegaron por reportes (con la etiqueta «Llegó por reportes (n)» y los motivos), luego lo más viejo. Cada tarjeta trae el detalle completo: texto, precio o recompensa, fecha límite, zona pública y fotos. Solo seudónimos.
- **Aprobar** publica y el servidor avisa a la usuaria por correo. **Rechazar** abre un campo de motivo (de 5 a 300 caracteres, con contador) y se envía con «Confirmar rechazo».
- **Si otra persona ya lo revisó** (el servidor responde 409) o ya no existe (404), se explica con claridad, no se cambia nada y se actualiza la lista. Si falla la red, la tarjeta se queda y se dice si el cambio se guardó o no.
- **El número de pendientes** (retos + publicaciones, de `/admin/resumen`) aparece en la pestaña y baja al resolver. El botón **Actualizar** vuelve a pedir todo.
- **Fotos:** miniaturas con texto alternativo; al tocarlas se ven en grande (Esc o «Cerrar»). Las de retos se piden con el token (no son públicas). Si una no carga se explica: «ya no está disponible» (por ejemplo, la cuenta ya no es de vendedora) o «no pudimos cargarla», con botón Reintentar.
- Se muestran hasta 50 retos y 50 publicaciones a la vez; si hay más, una nota lo dice y al resolver aparecen los siguientes.
- Al salir o caducar la sesión se borra de la página todo lo que se estaba revisando.

## Reembolsos
Muestra las solicitudes abiertas de `/admin/reembolsos` (las que esperan decisión y las «aprobadas» que Stripe no terminó). Solo seudónimos.
- **Cada tarjeta trae lo necesario para decidir:** precio, comisión de Crisálida, total pagado, método de pago, motivo y texto de la compradora, fecha de pago y de solicitud, los dos plazos (arrepentimiento: 2 días; falta de entrega: 7 días) con si la solicitud llegó a tiempo, y si la vendedora ya recibió el dinero.
- **Aprobar** abre un **cuadro de confirmación**: eliges la causa (arrepentimiento o falla de la vendedora), ves cuánto se devolverá y qué pasa con la vendedora, y confirmas. Sin causa no se envía nada, y Esc o «Cancelar» cierran sin aprobar. Las causas que el servidor rechazaría (fuera de plazo) salen deshabilitadas con la razón.
  - *Arrepentimiento:* se devuelve el precio; Crisálida se queda con la comisión.
  - *Falla de la vendedora:* se devuelve el total y la tarifa de la pasarela se descuenta de sus próximos pagos.
- **Rechazar** pide un motivo de 5 a 300 caracteres (con contador); la compradora lo recibe por correo.
- **OXXO** se marca «no reembolsable» y se explica (Stripe no permite devolver esos pagos): no tiene botón de aprobar, solo de rechazar. Lo mismo pasa con solicitudes que llegaron después de 7 días.
- **Si Stripe falla** (502), la solicitud queda «Aprobado: falta terminar» y aparece **Terminar reembolso**, que repite con la misma causa. Es seguro repetirlo: el servidor no devuelve dos veces.
- **Si otra persona ya la resolvió** (409) o ya no existe (404), se explica, no se cambia nada y se actualiza la lista.
- El número de solicitudes abiertas aparece en la pestaña (de `/admin/resumen`). Al salir o caducar la sesión se borra todo de la página.
- Los plazos de 2 y 7 días están también en `js/reembolso.js`; si cambian en el servidor (`reembolsos.py`), cámbialos ahí.

## Reportes
Muestra los reportes de `/admin/reportes` (por omisión los abiertos: nuevos y en revisión) y, al abrir uno, su detalle de `/admin/reportes/{id}`. Solo seudónimos.
- **Filtro por estado:** el selector «Mostrar reportes» pide al servidor `?estado=` con uno de seis valores: Abiertos (por omisión), Nuevos, En revisión, Resueltos, Descartados o Todos. Al cambiarlo se anuncia («Mostrando reportes resueltos: 2 reportes.») sin mover el foco; si no se puede traer el filtro nuevo, el selector vuelve al anterior y se dice. Los reportes **resueltos y descartados solo se leen**: muestran su estado, cuándo se cerraron y la nota del equipo, pero no ofrecen acciones (el servidor no deja cambiarlos). Salir devuelve el filtro a «Abiertos».
- **Orden:** primero los de **prioridad alta** (dicho con texto en la etiqueta «Prioridad alta», no solo con color) y luego los más viejos. En «Resueltos» y «Descartados» van arriba los que se cerraron más recientemente.
- **Cada reporte:** motivo, lo que escribió la persona, quién reportó y a quién, fecha, si pidió bloquear (esta pantalla **no** bloquea ni suspende cuentas) y cuántos reportes más tiene lo mismo.
- **Lo reportado, junto al reporte** y «como está ahora»: título, descripción, precio o recompensa, estado y fotos. En un reporte de una usuaria se muestra la publicación con la que la app la identificó. Si lo reportado ya no existe, se dice. Si el título cambió desde el reporte, se muestra el que tenía.
- **Un detalle abierto a la vez:** al abrir otro se cierra el anterior (y se liberan sus fotos).
- **Fotos:** miniaturas con texto alternativo («Foto 2 de 3 de la publicación «…», enviada por …»); al tocarlas se ven en grande en un cuadro con teclado (Esc o «Cerrar», y el foco vuelve a la miniatura). Las de cuentas que dejaron de ser vendedoras no se muestran y se explica por qué.
- **Acciones:** «Marcar en revisión» (solo si está nuevo), «Resolver» y «Descartar», con una nota opcional de hasta 500 caracteres (si se deja vacía se conserva la nota anterior). Resolver y descartar la quitan de la lista de abiertos; marcar en revisión la deja con la etiqueta «En revisión». Si el filtro no la incluye (por ejemplo, marcar en revisión con «Nuevos»), sale de la lista y se explica; con «Todos» se queda, ya cerrada y sin acciones.
- **Si lo reportado está esperando revisión** hay un enlace «Ir a su revisión» que abre «Por revisar» y lleva el foco a esa tarjeta (`#revisar/reto/<id>` o `#revisar/publicacion/<id>`).
- **Si otra persona ya lo cerró** (409) o ya no existe (404), se explica, no se cambia nada y se actualiza la lista.
- El número de la pestaña son los reportes **sin atender** (estado «nuevo», de `/admin/resumen`) y baja al marcarlos en revisión o cerrarlos.
- Pasan hasta 50 reportes por filtro; si hay más, la nota dice «Mostramos 50 de N».

## Publicación (GitHub Pages)
Una sola vez (paso 3 de [Poner el panel en marcha](#poner-el-panel-en-marcha-una-sola-vez)): en GitHub, **Settings → Pages → Build and deployment → Source: GitHub Actions**. Después, cada cambio que llega a `main` publica el sitio con `.github/workflows/pages.yml`, en `https://kyevegz.github.io/crisalidaPanel/`. Solo se publican `index.html`, `favicon.svg`, `css/` y `js/`; las pruebas y los documentos no.

La página lleva `noindex`: pide a los buscadores que no la muestren. Eso no es una protección: lo que protege los datos es el inicio de sesión del equipo (issues 14.1a y 14.2b).

## Accesibilidad
El panel sigue la lista de [`docs/accesibilidad.md`](docs/accesibilidad.md): zonas táctiles de 48 px, foco visible, elementos reales, letra que crece (`rem`), contraste WCAG en claro y oscuro y respeto a `prefers-reduced-motion`. El archivo explica qué se comprueba solo en cada PR, qué se auditó en el navegador (teclado, zoom al 200 %, claro y oscuro, axe) y qué falta que revise una persona con lector de pantalla.

## Seguridad y privacidad
- El sitio no guarda claves. Solo conoce la dirección pública del servidor.
- La contraseña no se guarda en ningún lado: se envía al iniciar sesión y se borra del formulario. El token vive solo en `sessionStorage`.
- El panel solo mostrará seudónimos, nunca datos reales de las usuarias.
- El botón del correo abre Gmail en otra pestaña; el panel no lee ni guarda correos.

## Cómo colaborar
Lee [`CONTRIBUTING.md`](CONTRIBUTING.md): todo cambio parte de un issue, con rama `tipo/numero-descripcion`, commits `tipo(alcance): mensaje` y un pull request con `Closes #n`.