# Crisálida · Panel del equipo
Por Carrillo Castillo Jimena y Vázquez Canchola Maryjose

Sitio web de administración para el equipo de Crisálida. Reúne en una bandeja lo que espera una decisión: **publicaciones y retos por revisar**, **reembolsos** y **reportes**, y tiene un botón para abrir el correo de Crisálida. Usa los colores, las letras y el cuidado de la app, en modo claro y oscuro, y está pensado para usarse con teclado y lector de pantalla.

> **Estado:** esta es la base del sitio (issue 14.1b). Las secciones todavía no están conectadas al servidor: el inicio de sesión y las llamadas llegan en los issues siguientes (14.2b en adelante). El diseño aprobado es la «bandeja del equipo».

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
index.html           la página (las tres secciones)
css/                 tokens.css (colores claro y oscuro) · base.css · componentes.css
js/                  config.js (dirección del servidor) · rutas.js · main.js
tests/               pruebas con node --test
docs/                accesibilidad.md · contraste.py
.github/workflows/   pruebas.yml · pages.yml
```

## Verlo en tu computadora
1. En VS Code instala la extensión **Live Server**.
2. Clic derecho sobre `index.html` → **Open with Live Server**. Se abre en `http://127.0.0.1:5500`.
3. No lo abras con doble clic (`file://`): los módulos de JavaScript no cargan así.

El modo oscuro sigue el del sistema: cámbialo en tu computadora para verlo.

## Correr las pruebas
Necesitas [Node.js](https://nodejs.org) 22 o más nuevo. No hay nada que instalar.
```bash
node --test                    # pruebas de la lógica y de la página
python3 docs/contraste.py      # contraste de los colores (WCAG); -v muestra también los que pasan
```
**Automático:** en cada pull request, GitHub Actions (`.github/workflows/pruebas.yml`) corre las dos cosas y marca el PR en rojo si algo falla.

## Configuración
La dirección del servidor está en **un solo lugar**: `js/config.js` (`URL_SERVIDOR`). Este sitio es público: **nunca** pongas ahí claves, tokens ni contraseñas.

El servidor solo acepta llamadas de las direcciones que permita la variable `PANEL_ORIGENES` (issue 14.2a). Un origen es solo esquema y dominio, sin ruta ni diagonal final: `https://kyevegz.github.io`, y para probar en tu computadora `http://127.0.0.1:5500`.

## Publicación (GitHub Pages)
Una sola vez: en GitHub, **Settings → Pages → Build and deployment → Source: GitHub Actions**. Después, cada cambio que llega a `main` publica el sitio con `.github/workflows/pages.yml`, en `https://kyevegz.github.io/crisalidaPanel/`. Solo se publican `index.html`, `favicon.svg`, `css/` y `js/`; las pruebas y los documentos no.

La página lleva `noindex`: pide a los buscadores que no la muestren. Eso no es una protección: lo que protege los datos es el inicio de sesión del equipo (issues 14.1a y 14.2b).

## Accesibilidad
El panel sigue la lista de [`docs/accesibilidad.md`](docs/accesibilidad.md): zonas táctiles de 48 px, foco visible, elementos reales, letra que crece (`rem`), contraste WCAG en claro y oscuro y respeto a `prefers-reduced-motion`.

## Seguridad y privacidad
- El sitio no guarda claves. Solo conoce la dirección pública del servidor.
- El panel solo mostrará seudónimos, nunca datos reales de las usuarias.
- El botón del correo abre Gmail en otra pestaña; el panel no lee ni guarda correos.

## Cómo colaborar
Lee [`CONTRIBUTING.md`](CONTRIBUTING.md): todo cambio parte de un issue, con rama `tipo/numero-descripcion`, commits `tipo(alcance): mensaje` y un pull request con `Closes #n`.
