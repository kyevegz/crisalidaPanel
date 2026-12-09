# Prueba del recorrido completo en el sitio publicado

Esta prueba confirma que **lo que está en internet** funciona de punta a punta: el panel en GitHub Pages, el servidor en Render y la base en Neon. Se hace a mano, con una cuenta del equipo, y se anota el resultado en la tabla de abajo. Hay que repetirla después de cambios grandes al panel o al servidor.

> **Qué no sustituye:** las pruebas automáticas (`node --test`) y la auditoría en navegador de [`accesibilidad.md`](accesibilidad.md) se hicieron contra un servidor en la computadora, no contra el sitio publicado. Esta prueba es la que cubre Pages, Render, Neon y los correos reales.

## Antes de empezar
- [ ] Hiciste los pasos de [Poner el panel en marcha](../README.md#poner-el-panel-en-marcha-una-sola-vez): migración en Neon, `PANEL_ORIGENES` en Render, `URL_SERVIDOR` en `js/config.js` y Pages con fuente «GitHub Actions».
- [ ] La última ejecución de «Publicar el sitio» (pestaña **Actions** del repositorio del panel) salió en verde.
- [ ] Tienes una cuenta del equipo (`python crear_integrante.py`) **creada con el `.env` que apunta a Neon**.
- [ ] En Render, `PAGOS_MODO=prueba`. **No reembolses con Stripe en modo producción**: movería dinero real.
- [ ] Tienes datos de prueba, creados desde la app con cuentas de prueba y **con tu propio correo** (porque aprobar y rechazar envían correos de verdad):
  - una **publicación** y un **reto** en revisión (cada uno con foto);
  - un **pago de prueba** con la tarjeta `4242 4242 4242 4242` (cualquier fecha futura y cualquier CVC) y una **solicitud de reembolso** sobre él;
  - un **reporte** (por ejemplo, reporta la publicación desde otra cuenta).

## El recorrido
Abre `https://kyevegz.github.io/crisalidaPanel/`. Si el servidor estaba dormido, la primera respuesta tarda hasta un minuto: el panel avisa a los 4 segundos.

| # | Paso | Qué debe pasar |
|---|---|---|
| 1 | Abre la dirección del panel | Se ve **solo** el formulario de acceso (ninguna sección). La pestaña dice «Entrar · Crisálida Equipo». |
| 2 | Escribe una contraseña incorrecta | Aviso «Correo o contraseña incorrectos», el campo de contraseña se vacía y el foco vuelve a él. No hagas más de 2 intentos fallidos, para no bloquear la cuenta. |
| 3 | **Entra** con tu correo y contraseña | Se ven las tres pestañas y «Sesión de *tu nombre*» con el botón Salir. Aparecen los números de pendientes. |
| 4 | **Por revisar:** abre las fotos de la publicación y del reto | Se ven en grande; Esc las cierra. |
| 5 | **Aprobar** la publicación | Mensaje de resultado, la tarjeta sale de la lista, baja el número de la pestaña, y **te llega el correo** a la dirección de la cuenta de prueba. |
| 6 | **Rechazar** el reto con un motivo de 5 a 300 caracteres | Igual: resultado, sale de la lista, **llega el correo** con el motivo. Con un motivo de 3 letras debe decir que es muy corto. |
| 7 | **Reembolsos:** abre la solicitud y pulsa «Aprobar…» | Se abre el cuadro: eliges la causa, ves cuánto se devolverá y confirmas. |
| 8 | Confirma el reembolso | Mensaje de resultado y la solicitud sale de la lista. **En el panel de Stripe (modo prueba)** aparece el reembolso, y **llegan los correos** «Tu reembolso fue aprobado» (a la compradora) y «Se reembolsó una de tus ventas» (a la vendedora). |
| 9 | **Reportes:** abre el reporte, mira «El reporte» y «Lo reportado, como está ahora», escribe una nota y pulsa **Resolver** | Sale de los abiertos. En «Mostrar reportes → Resueltos» aparece, con su nota y la fecha de cierre. |
| 10 | **Salir** | Vuelve el formulario de acceso y no queda nada de lo revisado en la página. Si recargas, sigue pidiendo la contraseña. |
| 11 | Entra de nuevo y revisa que lo hecho **sigue hecho** | Lo aprobado, rechazado, reembolsado y resuelto ya no está pendiente. |

Opcional pero recomendable:
- [ ] Repite el paso 3 desde el **celular** (el panel se adapta a pantallas chicas).
- [ ] Repite el recorrido solo con el **teclado** (Tab, Enter, Esc, flechas en el selector y en las causas).
- [ ] Con las herramientas del navegador (`F12` → Console) confirma que **no hay errores en rojo** después del paso 3.

## Si algo falla
| Lo que ves | Casi seguro es | Qué revisar |
|---|---|---|
| «No pudimos comunicarnos con el servidor» (y sí hay internet) | Falta el permiso CORS o la dirección está mal | `PANEL_ORIGENES` en Render (solo `https://kyevegz.github.io`, sin ruta ni diagonal final), *Logs* de Render (`PANEL_ORIGENES: se ignora`) y `URL_SERVIDOR` en `js/config.js`. |
| «Correo o contraseña incorrectos» con la contraseña buena | La cuenta no existe **en la base de Neon**, o está desactivada | Vuelve a correr `python crear_integrante.py` (o `--activar`) con el `.env` que apunta a Neon. |
| «Demasiados intentos» | 5 fallos seguidos con ese correo | Espera lo que diga el aviso (15 minutos) o corre `--cambiar-contrasena`, que lo desbloquea. |
| Se cierra la sesión sola poco después de entrar | Cambió `PIN_PEPPER` o `JWT_SECRET`, o desactivaron la cuenta | Revisa las variables de Render; si cambió `PIN_PEPPER`, vuelve a poner las contraseñas con `--cambiar-contrasena`. |
| El servidor tarda más de un minuto | Render gratuito despertando | Espera y pulsa «Actualizar»; la siguiente vez ya estará despierto. |
| Página 404 o con el contenido viejo | Pages no está en «GitHub Actions», falló «Publicar el sitio», o el navegador guardó la versión anterior | **Settings → Pages**, pestaña **Actions** y recarga con `Ctrl + F5`. |
| Una foto dice «no pudimos cargarla» | Falla de red, o la cuenta dejó de ser vendedora | Pulsa «Reintentar»; si es de una cuenta que ya no es vendedora, el panel lo explica y es lo esperado. |
| «Aprobado: falta terminar» en un reembolso | Stripe falló al devolver | Pulsa «Terminar reembolso»: es seguro repetirlo, no devuelve dos veces. |

## Resultado
Anota cada vez que hagas la prueba. Si un paso no sale como dice la tabla, escribe cuál y abre un issue.

| Fecha | Quién | Pasos 1–11 (¿todos bien?) | Celular / teclado | Lo que falló o se vio raro |
|---|---|---|---|---|
|  |  |  |  |  |
