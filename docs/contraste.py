import re, sys
from pathlib import Path
# Se corre desde la raíz del repositorio:  python3 docs/contraste.py   (-v muestra también los pares que pasan)
# Lee los colores de css/tokens.css (claro y oscuro) y comprueba el contraste de cada par texto/fondo de WCAG 2.
RUTA = Path(__file__).resolve().parent.parent / "css" / "tokens.css"
css = RUTA.read_text(encoding="utf-8")
claro_txt, _, oscuro_txt = css.partition("prefers-color-scheme: dark")
leer = lambda t: dict(re.findall(r"--([\w-]+):\s*(#[0-9A-Fa-f]{6})", t))
CLARO = leer(claro_txt)
OSCURO = {**CLARO, **leer(oscuro_txt)}   # lo que el modo oscuro no cambia se queda igual

def lum(h):
    r, g, b = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)

def contraste(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)

# (descripción, primer plano, fondo, mínimo): 4.5 para texto; 3 para bordes, foco y dibujos
PARES = [
    ("Texto sobre el fondo de la app", "texto", "fondo-app", 4.5),
    ("Texto sobre superficie", "texto", "superficie", 4.5),
    ("Texto gris sobre el fondo de la app", "texto-gris", "fondo-app", 4.5),
    ("Texto gris sobre superficie", "texto-gris", "superficie", 4.5),
    ("Título sobre el fondo de la app", "titulo", "fondo-app", 4.5),
    ("Título sobre superficie", "titulo", "superficie", 4.5),
    ("Título sobre el fondo de introducción", "titulo", "fondo-intro", 4.5),
    ("Texto principal sobre el fondo de la app", "texto-principal", "fondo-app", 4.5),
    ("Texto principal sobre superficie", "texto-principal", "superficie", 4.5),
    ("Botón primario y pestaña activa", "boton-texto", "boton-fondo", 4.5),
    ("Texto de la pestaña y del botón secundario", "titulo", "superficie", 4.5),
    ("Error sobre su fondo", "error", "fondo-error", 4.5),
    ("Éxito sobre su fondo", "exito", "fondo-exito", 4.5),
    ("Aviso sobre su fondo", "aviso-texto", "aviso-fondo", 4.5),
    ("Borde de pestañas y controles sobre superficie (3:1)", "borde-control", "superficie", 3.0),
    ("Borde de un campo con error sobre superficie (3:1)", "error", "superficie", 3.0),
    ("Texto de los avisos (error) sobre superficie", "error", "superficie", 4.5),
    ("Borde del aviso de información sobre superficie (3:1)", "aviso-texto", "superficie", 3.0),
    ("Texto sobre tarjeta de revisión", "texto", "tarjeta", 4.5),
    ("Texto gris sobre tarjeta de revisión", "texto-gris", "tarjeta", 4.5),
    ("Título sobre tarjeta de revisión", "titulo", "tarjeta", 4.5),
    ("Error sobre tarjeta de revisión", "error", "tarjeta", 4.5),
    ("Aviso (motivos de reportes) sobre tarjeta", "aviso-texto", "tarjeta", 4.5),
    ("Borde de la tarjeta sobre superficie (3:1)", "borde-control", "superficie", 3.0),
    ("Aviso informativo (OXXO) sobre su fondo", "aviso-texto", "aviso-fondo", 4.5),
    ("Texto sobre el cuadro de confirmación (superficie)", "texto", "superficie", 4.5),
    ("Importe sobre el recuadro de efecto (tarjeta)", "titulo", "tarjeta", 4.5),
    ("Etiqueta (título sobre superficie)", "titulo", "superficie", 4.5),
    ("Aro de foco sobre el fondo de la app (3:1)", "foco", "fondo-app", 3.0),
    ("Aro de foco sobre superficie (3:1)", "foco", "superficie", 3.0),
    ("Mariposa (ala 1) sobre el fondo de la app (3:1)", "ala-1", "fondo-app", 3.0),
    ("Mariposa (ala 2) sobre el fondo de la app (3:1)", "ala-2", "fondo-app", 3.0),
    ("Mariposa (cuerpo) sobre el fondo de la app (3:1)", "cuerpo", "fondo-app", 3.0),
]

verbose = "-v" in sys.argv
fallan = 0
for modo, paleta in (("claro", CLARO), ("oscuro", OSCURO)):
    for desc, fg, bg, minimo in PARES:
        faltan = [n for n in (fg, bg) if n not in paleta]
        if faltan:
            print(f"FALTA  {modo:6} {desc}: no existe --{', --'.join(faltan)} en tokens.css")
            fallan += 1
            continue
        c = contraste(paleta[fg], paleta[bg])
        if c < minimo:
            fallan += 1
            print(f"FALLA  {c:5.2f} (mín {minimo}) {modo:6} {paleta[fg]} sobre {paleta[bg]}  {desc}")
        elif verbose:
            print(f"ok     {c:5.2f} (mín {minimo}) {modo:6} {paleta[fg]} sobre {paleta[bg]}  {desc}")
print(f"pares revisados: {len(PARES) * 2} · fallan: {fallan}")
sys.exit(1 if fallan else 0)
