# Lista de verificación de accesibilidad

El panel lo usan personas del equipo que pueden necesitar teclado, lector de pantalla, letra grande o modo oscuro, igual que quienes usan la app. Esta lista se revisa en cada pantalla nueva.

## Cómo se comprueba (tres capas)
| Capa | Qué cubre | Quién la corre | Estado |
|---|---|---|---|
| **1. Automática en cada pull request** | `node --test` (lógica y reglas de HTML/CSS, `tests/accesibilidad.test.js`) y `python3 docs/contraste.py` (WCAG, claro y oscuro). Las corre GitHub Actions (`.github/workflows/pruebas.yml`); si algo falla, el PR sale en rojo. | GitHub Actions | [x] 172 pruebas y 66 pares de contraste, 0 fallos |
| **2. Auditoría en navegador** | Teclado, zoom al 200 %, reflujo a 320 px, letra al 200 %, modo claro y oscuro, movimiento reducido y axe-core, con datos reales de un servidor local. | Hecha el 8 de diciembre de 2026 en Chrome automatizado (resultados abajo) | [x] 71 comprobaciones, 0 fallos |
| **3. Persona con lector de pantalla** | Que lo que se oye tenga sentido: nombres, avisos, orden. Una herramienta no puede juzgarlo. | Jimena o Majo (pasos abajo) | [ ] Pendiente |

## Resultado de la auditoría en navegador (8 de diciembre de 2026)
Hecha en Chrome contra el servidor local con reportes, reembolsos y publicaciones de ejemplo. **No** se hizo contra el sitio publicado en GitHub Pages ni contra el servidor de Render.

| Prueba | Cómo se hizo | Resultado |
|---|---|---|
| **axe-core 4.14** (WCAG 2.0, 2.1 y 2.2 nivel A y AA, y buenas prácticas) | 8 pantallas y estados, cada uno en modo claro y en oscuro (16 corridas): inicio de sesión, Por revisar, foto grande, Reembolsos, cuadro de confirmación, Reportes, Reportes con detalle abierto y Reportes en «Todos» | [x] 0 violaciones |
| **Teclado** | Tab desde el inicio de la página y desde el título de cada sección | [x] Orden: «Saltar al contenido» → correo → Salir → pestañas → contenido. [x] Todas las paradas muestran el aro de foco (3 px). [x] Ninguna trampa: Tab recorre todo y sale hacia el pie. [x] Al elegir una sección, el foco cae en su título |
| **Tamaño de lo que se toca** | Se midieron todos los botones, enlaces-botón, pestañas y campos visibles | [x] Ninguno mide menos de 48 px |
| **Zoom al 200 %** | Ventana de 640 px de ancho a doble escala | [x] Sin desplazamiento lateral ni texto cortado, en claro y oscuro, en las cuatro pantallas y en el cuadro de confirmación |
| **Reflujo (zoom 400 %)** | Ventana de 320 px de ancho | [x] Igual: sin desplazamiento lateral ni cortes |
| **Letra del navegador al 200 %** | `font-size` de la página al 200 % con la ventana normal | [x] Igual: nada se corta ni se empalma |
| **Cuadro de confirmación en pantallas chicas** | Mismo zoom y tamaños | [x] Cabe a lo ancho y, si es más alto que la ventana, se desplaza dentro de sí mismo con sus botones alcanzables |
| **Modo claro y oscuro** | `prefers-color-scheme` en las pruebas de arriba, más `docs/contraste.py` | [x] 66 pares con contraste suficiente, 0 fallos |
| **Movimiento reducido** | `prefers-reduced-motion: reduce` | [x] No queda ninguna animación activa |

Limitaciones de esta auditoría: una herramienta automática encuentra solo una parte de los problemas (no juzga, por ejemplo, si un texto alternativo es útil), y Chrome automatizado no es una persona usando el panel. Por eso existe la capa 3.

## Reglas para toda pantalla nueva
Las que están marcadas con **(auto)** las vigila `tests/accesibilidad.test.js` o `tests/pagina.test.js` en cada PR; las de **(navegador)** se comprobaron en la auditoría de arriba y hay que repetirlas cuando cambie la pantalla.
- [x] Todo lo que se toca mide **al menos 48 px** de alto (`min-height: 3rem`). *(auto: estilos; navegador: medido)*
- [x] Se usan elementos reales: `<a href>` para ir a otro lugar, `<button type>` para hacer algo, `<input>` con su `<label for>`. Nunca `<div>` o `<span>` con clic. *(auto)*
- [x] El foco se ve siempre (aro de 3 px con `--foco`) y el orden con Tab es el de lectura. *(auto: estilos; navegador: recorrido con Tab). El único `outline: none` es el de los títulos que reciben el foco por código (`tabindex="-1"`), que no son controles.*
- [x] Cada pantalla tiene un solo `<h1>`; las secciones, un `<h2>` que recibe el foco al abrirse. *(auto y navegador)*
- [x] Los iconos que solo decoran llevan `aria-hidden="true"`; los que son botones, un texto que diga qué hacen. *(auto)*
- [x] Lo que se abre en otra pestaña lo dice con texto para lectores de pantalla y lleva `rel="noopener"`. *(auto)*
- [x] El estado no se comunica solo con color: siempre hay un texto («Prioridad alta», «Aprobada», «Resuelto»). *(revisado en el código de cada pantalla)*
- [x] Los avisos que aparecen solos (resultados, errores) usan `role="status"` o `role="alert"`. *(auto)*
- [x] Los tamaños de letra van en `rem`: con la letra del navegador al 200 % no se corta ni se empalma nada. *(auto: estilos; navegador: probado al 200 %)*
- [x] Los colores salen de `css/tokens.css`; si cambian o se agregan pares, se actualiza `docs/contraste.py` y se corre. *(auto)*
- [x] Respeta `prefers-reduced-motion` y `prefers-color-scheme`. *(auto y navegador)*
- [x] Los caracteres se cuentan como en el servidor (un emoji es 1, no 2) en motivos y notas. *(auto: `largo()` en `js/revision.js`)*

## Por pantalla
| Pantalla | Revisado en el código y en el navegador | Falta (persona con lector de pantalla) |
|---|---|---|
| **Estructura (encabezado, pestañas, secciones)** | [x] Enlace «Saltar al contenido». [x] Pestañas como enlaces con `aria-current`. [x] Foco al título al cambiar de sección. [x] Botón del correo con aviso de otra pestaña. [x] Contraste en claro y oscuro (`docs/contraste.py`). | [ ] Lector de pantalla (NVDA o VoiceOver). |
| **Inicio de sesión** | [x] Etiquetas `<label for>` en correo y contraseña. [x] `autocomplete` (`username`, `current-password`) para gestores de contraseñas. [x] Botón «Mostrar/Ocultar contraseña» real, con nombre completo para lector de pantalla y ligado al campo (`aria-controls`). [x] Errores en `role="alert"`, avisos en `role="status"`, campos con `aria-invalid` y `aria-describedby`. [x] Botón ocupado con `aria-disabled` (no pierde el foco). [x] Foco: correo al abrir; título tras salir o caducar; título de la sección al entrar. [x] Verificado con Playwright (Chrome): Tab → Enter envía, Tab+Espacio muestra la contraseña, Salir con teclado, árbol de accesibilidad. | [ ] Lector de pantalla (NVDA o VoiceOver): confirmar que lee el error y el aviso de espera. |
| **Por revisar** | [x] Cada elemento es un `<article>` con título `h3`; los botones se llaman «Aprobar «título»» / «Rechazar «título»» (el texto visible va primero). [x] Rechazo con `<label>`, contador, error en `role="alert"` y `aria-invalid`. [x] Resultado en `role="status"` y el foco pasa a ese mensaje al resolver; los avisos de conflicto reciben el foco. [x] Miniaturas como botones con texto alternativo («Foto 1 de 2 de la publicación «…», enviada por …») y «(ampliar)». [x] Foto grande en `<dialog>` modal: el foco entra a «Cerrar», Esc cierra y el foco vuelve a la miniatura. [x] Número de la pestaña con texto para lector («Por revisar, 5 pendientes»). [x] Verificado con Playwright (Chrome): todo el flujo de rechazo con solo teclado y el árbol de accesibilidad. | [ ] Lector de pantalla (NVDA o VoiceOver): confirmar que lee el resultado, los errores y el diálogo. |
| **Reembolsos** | [x] Cada solicitud es un `<article>` con `h3` y datos en lista de definición; los botones se llaman «Aprobar… «título»» / «Rechazar «título»». [x] Cuadro de confirmación en `<dialog>` modal con nombre y descripción; causas en `fieldset`/`legend` con botones de radio nativos (flechas para elegir; las no permitidas, deshabilitadas y con su razón enlazada por `aria-describedby`); el monto y los efectos se anuncian en una región `aria-live="polite"`. [x] El foco entra a la primera causa, Esc cierra y vuelve al botón «Aprobar». [x] Errores en `role="alert"`; con el cuadro abierto el foco se deja pendiente y pasa al aviso o al resultado al cerrarse. [x] OXXO y «fuera de plazo» con texto (no solo color). [x] Verificado con Playwright (Chrome): aprobar con teclado, flechas en las causas, árbol de accesibilidad del cuadro, móvil y modo oscuro. | [ ] Lector de pantalla (NVDA o VoiceOver): confirmar que lee el monto al elegir la causa y el resultado. |
| **Reportes** | [x] Cada reporte es un `<article>` con `h3`; «Ver detalle» es un botón con `aria-expanded` y `aria-controls`, y el foco pasa al detalle al abrirlo. [x] El detalle son dos regiones con nombre («El reporte» y «Lo reportado, como está ahora») para comparar. [x] «Prioridad alta» con texto, no solo color. [x] Nota con `<label>`, contador y error en `role="alert"`; botones que nombran el reporte («Resolver el reporte 7»). [x] Marcar en revisión se anuncia en un `role="status"` local con el foco; resolver y descartar, en el resultado general. [x] Miniaturas con texto alternativo («Foto 2 de 3 de la publicación …») y foto grande en `<dialog>` modal (Esc, «Cerrar», el foco vuelve a la miniatura). [x] «Ir a su revisión» es un enlace normal y deja el foco en la tarjeta de destino. [x] «Mostrar reportes» es un `<select>` nativo con `<label>`: se maneja con teclado (flechas) y el foco se queda en él; el cambio se anuncia en el `role="status"` sin mover el foco, y los cerrados dicen su estado y su fecha con texto y no ofrecen acciones. [x] Verificado con Playwright (Chrome): detalle y fotos con teclado, enlace a la revisión, filtro por estado, árbol de accesibilidad, móvil y modo oscuro. | [ ] Lector de pantalla (NVDA o VoiceOver): confirmar que lee las dos regiones, el aviso de «marcado en revisión» y el foco tras el enlace. |

## Para la persona con lector de pantalla (capa 3, pendiente)
En Windows no hace falta instalar nada: el **Narrador** viene incluido (se enciende con `Windows + Ctrl + Entrar`). Si prefieres **NVDA** (gratis, nvaccess.org), también sirve. En Mac, **VoiceOver** (`Cmd + F5`). Abre el panel con una cuenta del equipo y marca lo que sí se oye bien; si algo no, anótalo en la tabla y abre un issue.

Ya verificado en la auditoría (no hace falta repetirlo con lector, solo comprobar que se oye bien):
- [x] Tab recorre: «Saltar al contenido» → botón del correo → Salir → las tres pestañas → contenido, sin perder el foco.
- [x] Zoom del navegador al 200 % y tamaño de letra al máximo: no se corta ni se empalma nada.
- [x] Modo claro y modo oscuro del sistema: todo se lee.

Por comprobar con el lector de pantalla:
- [ ] Al cambiar de pestaña, el lector dice el nombre de la sección y la pestaña activa dice «página actual».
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

| Fecha | Quién | Lector y navegador | Resultado / lo que no se oyó bien |
|---|---|---|---|
|  |  |  |  |

## Cómo repetir la auditoría del navegador
- **Teclado:** en el panel, `Tab` y `Shift + Tab`; todo se alcanza y siempre se ve dónde está el foco.
- **Zoom al 200 %:** `Ctrl` y `+` hasta 200 % (y 400 % para el reflujo); no debe aparecer desplazamiento lateral.
- **Letra grande:** en Chrome, Configuración → Apariencia → Tamaño de fuente: «Muy grande».
- **Claro y oscuro:** cambia el tema del sistema, o en las herramientas de Chrome (`F12` → `⋮` → Más herramientas → Rendering → «Emulate CSS media feature prefers-color-scheme»).
- **Automática:** la extensión «axe DevTools» o Lighthouse (`F12` → Lighthouse → Accessibility) sobre cada sección con una sesión abierta. Debe dar 0 problemas.
