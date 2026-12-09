# Lista de verificación de accesibilidad

El panel lo usan personas del equipo que pueden necesitar teclado, lector de pantalla, letra grande o modo oscuro, igual que quienes usan la app. Esta lista se revisa en cada pantalla nueva (issue 14.6b la completa con pruebas en el navegador).

## Reglas para toda pantalla nueva
- [ ] Todo lo que se toca mide **al menos 48 px** de alto (`min-height: 3rem`).
- [ ] Se usan elementos reales: `<a href>` para ir a otro lugar, `<button>` para hacer algo, `<input>` con su `<label>`. Nunca `<div>` o `<span>` con clic.
- [ ] El foco se ve siempre (aro de 3 px con `--foco`) y el orden con Tab es el de lectura.
- [ ] Cada pantalla tiene un solo `<h1>`; las secciones, un `<h2>` que recibe el foco al abrirse.
- [ ] Los iconos que solo decoran llevan `aria-hidden="true"`; los que son botones, un texto que diga qué hacen.
- [ ] Lo que se abre en otra pestaña lo dice con texto para lectores de pantalla.
- [ ] El estado no se comunica solo con color: siempre hay un texto («Prioridad alta», «Aprobada»).
- [ ] Los avisos que aparecen solos (resultados, errores) usan `role="status"` o `role="alert"`.
- [ ] Los tamaños van en `rem`: con la letra del navegador al 200 % no se corta ni se empalma nada.
- [ ] Los colores salen de `css/tokens.css`; si cambian o se agregan pares, se actualiza `docs/contraste.py` y se corre.
- [ ] Respeta `prefers-reduced-motion` y `prefers-color-scheme`.

## Por pantalla
| Pantalla | Revisado en el código | Falta (navegador) |
|---|---|---|
| **Estructura (encabezado, pestañas, secciones)** | [x] Enlace «Saltar al contenido». [x] Pestañas como enlaces con `aria-current`. [x] Foco al título al cambiar de sección. [x] Botón del correo con aviso de otra pestaña. [x] Contraste en claro y oscuro (`docs/contraste.py`). | [ ] Recorrido con teclado. [ ] Lector de pantalla (NVDA o VoiceOver). [ ] Zoom al 200 %. |
| **Inicio de sesión** | [x] Etiquetas `<label for>` en correo y contraseña. [x] `autocomplete` (`username`, `current-password`) para gestores de contraseñas. [x] Botón «Mostrar/Ocultar contraseña» real, con nombre completo para lector de pantalla y ligado al campo (`aria-controls`). [x] Errores en `role="alert"`, avisos en `role="status"`, campos con `aria-invalid` y `aria-describedby`. [x] Botón ocupado con `aria-disabled` (no pierde el foco). [x] Foco: correo al abrir; título tras salir o caducar; título de la sección al entrar. [x] Verificado con Playwright (Chrome): Tab → Enter envía, Tab+Espacio muestra la contraseña, Salir con teclado, árbol de accesibilidad. | [ ] Lector de pantalla (NVDA o VoiceOver): confirmar que lee el error y el aviso de espera. [ ] Zoom al 200 %. |
| **Por revisar** | [x] Cada elemento es un `<article>` con título `h3`; los botones se llaman «Aprobar «título»» / «Rechazar «título»» (el texto visible va primero). [x] Rechazo con `<label>`, contador, error en `role="alert"` y `aria-invalid`. [x] Resultado en `role="status"` y el foco pasa a ese mensaje al resolver; los avisos de conflicto reciben el foco. [x] Miniaturas como botones con texto alternativo («Foto 1 de 2 de la publicación «…», enviada por …») y «(ampliar)». [x] Foto grande en `<dialog>` modal: el foco entra a «Cerrar», Esc cierra y el foco vuelve a la miniatura. [x] Número de la pestaña con texto para lector («Por revisar, 5 pendientes»). [x] Verificado con Playwright (Chrome): todo el flujo de rechazo con solo teclado y el árbol de accesibilidad. | [ ] Lector de pantalla (NVDA o VoiceOver): confirmar que lee el resultado, los errores y el diálogo. [ ] Zoom al 200 %. |
| **Reembolsos** | [x] Cada solicitud es un `<article>` con `h3` y datos en lista de definición; los botones se llaman «Aprobar… «título»» / «Rechazar «título»». [x] Cuadro de confirmación en `<dialog>` modal con nombre y descripción; causas en `fieldset`/`legend` con botones de radio nativos (flechas para elegir; las no permitidas, deshabilitadas y con su razón enlazada por `aria-describedby`); el monto y los efectos se anuncian en una región `aria-live="polite"`. [x] El foco entra a la primera causa, Esc cierra y vuelve al botón «Aprobar». [x] Errores en `role="alert"`; con el cuadro abierto el foco se deja pendiente y pasa al aviso o al resultado al cerrarse. [x] OXXO y «fuera de plazo» con texto (no solo color). [x] Verificado con Playwright (Chrome): aprobar con teclado, flechas en las causas, árbol de accesibilidad del cuadro, móvil y modo oscuro. | [ ] Lector de pantalla (NVDA o VoiceOver): confirmar que lee el monto al elegir la causa y el resultado. [ ] Zoom al 200 %. |
| **Reportes** | [x] Cada reporte es un `<article>` con `h3`; «Ver detalle» es un botón con `aria-expanded` y `aria-controls`, y el foco pasa al detalle al abrirlo. [x] El detalle son dos regiones con nombre («El reporte» y «Lo reportado, como está ahora») para comparar. [x] «Prioridad alta» con texto, no solo color. [x] Nota con `<label>`, contador y error en `role="alert"`; botones que nombran el reporte («Resolver el reporte 7»). [x] Marcar en revisión se anuncia en un `role="status"` local con el foco; resolver y descartar, en el resultado general. [x] Miniaturas con texto alternativo («Foto 2 de 3 de la publicación …») y foto grande en `<dialog>` modal (Esc, «Cerrar», el foco vuelve a la miniatura). [x] «Ir a su revisión» es un enlace normal y deja el foco en la tarjeta de destino. [x] «Mostrar reportes» es un `<select>` nativo con `<label>`: se maneja con teclado (flechas) y el foco se queda en él; el cambio se anuncia en el `role="status"` sin mover el foco, y los cerrados dicen su estado y su fecha con texto y no ofrecen acciones. [x] Verificado con Playwright (Chrome): detalle y fotos con teclado, enlace a la revisión, filtro por estado, árbol de accesibilidad, móvil y modo oscuro. | [ ] Lector de pantalla (NVDA o VoiceOver): confirmar que lee las dos regiones, el aviso de «marcado en revisión» y el foco tras el enlace. [ ] Zoom al 200 %. |

## Para probar en el navegador
- [ ] Tab recorre: «Saltar al contenido» → botón del correo → las tres pestañas → contenido, sin perder el foco.
- [ ] Al cambiar de pestaña, el lector dice el nombre de la sección y la pestaña activa dice «página actual».
- [ ] Zoom del navegador al 200 % y tamaño de letra al máximo: no se corta ni se empalma nada.
- [ ] Modo claro y modo oscuro del sistema: todo se lee.
- [ ] Inicio de sesión: Tab recorre correo → contraseña → «Mostrar contraseña» → «Entrar»; el lector dice «Correo», «Contraseña» y anuncia el error al fallar.
- [ ] Tras «Salir» o caducar, el lector lee el título «Entrar al panel» y el aviso.
- [ ] Por revisar: Tab recorre cada tarjeta (miniaturas → Aprobar → Rechazar); al rechazar, el lector dice «Motivo del rechazo…» y, si es muy corto, lee el error.
- [ ] Tras aprobar o rechazar, el lector lee el resultado; si otra persona ya lo había revisado, lee la explicación.
- [ ] La foto grande: el lector la nombra con su texto alternativo y Esc la cierra.
- [ ] Reembolsos: «Aprobar…» abre el cuadro y el lector dice su título y resumen; al elegir una causa lee «Se devolverá: $…».
- [ ] Con una causa deshabilitada, el lector dice por qué (por ejemplo, «después de los 2 días»).
- [ ] Tras confirmar, el lector lee el resultado; si Stripe falla, lee el aviso y la tarjeta muestra «Terminar reembolso».
- [ ] Reportes, filtro: al elegir una opción el lector dice «Mostrando reportes resueltos: 2 reportes» y el foco se queda en «Mostrar reportes».
- [ ] Reportes: «Ver detalle» abre el detalle y el lector dice «El reporte»; Tab recorre el detalle, las fotos y las acciones.
- [ ] Una foto: el lector la nombra con su texto alternativo; abierta en grande, Esc la cierra y el foco vuelve a la miniatura.
- [ ] «Ir a su revisión»: el lector anuncia «Por revisar» y deja el foco en el título de la tarjeta de destino.
- [ ] Tras marcar en revisión, el lector lee el aviso; tras resolver o descartar, lee el resultado general.
