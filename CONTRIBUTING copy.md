# Cómo colaborar

Este proyecto es de mantenimiento: todo cambio parte de un issue del proyecto de GitHub.

## Flujo de trabajo
1. Toma un issue de la columna "Por hacer" y pásalo a "En curso".
2. Crea una rama desde `main` con el nombre del issue.
3. Haz commits pequeños siguiendo las reglas de abajo.
4. Abre un Pull Request con `Closes #n` en la descripción.
5. Jimena lo revisa y lo aprueba (mínimo 1 aprobación).
6. Se hace merge a `main`; el issue pasa solo a "Listo".

Nadie hace push directo a `main`.

## Ramas
Formato: `tipo/numero-descripcion-corta`, todo en minúsculas y con guiones.

| Tipo | Cuándo se usa | Ejemplo |
|---|---|---|
| `feat` | Función o pantalla nueva | `feat/5-login-del-equipo` |
| `fix` | Corrección de un error | `fix/9-foco-en-la-lista` |
| `chore` | Limpieza, configuración, dependencias | `chore/1-base-del-sitio` |
| `docs` | Solo documentación | `docs/6-guia-de-puesta-en-marcha` |
| `refactor` | Reorganizar código sin cambiar su comportamiento | `refactor/8-tokens-de-color` |
| `test` | Agregar o corregir pruebas | `test/2-pruebas-de-formatos` |

## Commits
Formato: `tipo(alcance): mensaje corto en presente`

- Los tipos son los mismos que en las ramas.
- El alcance es la parte tocada: `panel`, `login`, `revision`, `reembolsos`, `reportes`, `a11y`, `config`...
- El mensaje va en minúsculas, sin punto final y de unos 70 caracteres como máximo.

Ejemplos:
- `feat(login): agrega el inicio de sesión del equipo`
- `fix(revision): corrige el foco al rechazar una publicación`
- `chore(repo): agrega la plantilla de pull requests`
- `docs(readme): documenta cómo crear integrantes del equipo`

## Pull Requests
- El título sigue el formato del commit principal.
- Debe incluir `Closes #n` para cerrar el issue al hacer merge.
- Llena la lista de comprobación de la plantilla.
- Un PR resuelve un solo issue.

## Tipos de mantenimiento
Cada issue lleva en el proyecto el campo **Tipo**:
- **Correctivo:** arregla errores.
- **Preventivo:** evita problemas futuros (limpieza, seguridad, pruebas).
- **Adaptativo:** responde a cambios externos (leyes, versiones, entorno).
- **Perfectivo:** agrega o mejora funciones.

## Seguridad
- Nunca subas `.env`, claves, tokens ni contraseñas. Este sitio no guarda ninguna: solo la dirección del servidor, en `js/config.js`.
- La sesión del equipo vive solo en la pestaña abierta; no se guarda en el repositorio ni en archivos.
