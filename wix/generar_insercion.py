"""Genera el código del sitio oficial (Wix › Código personalizado) y la página de respaldo del lector (sitio headless de Wix).
Desde L67 (BiEx, 20-dic-2026, decisión 100) las vías de respaldo por jsDelivr preguntan solas a GitHub el último commit de main y
cargan de ese commit; el --sha queda como último recurso, si GitHub no contesta. Solo se regenera y se reenvía a Wix cuando cambia una
plantilla (y entonces el --sha es el de main en ese momento), no tras cada publicación. Uso:
  python3 generar_insercion.py --sha SHA > insercion.html   (cargador corto: el código del acceso vive en wix/acceso.js)
  python3 generar_insercion.py --acceso > acceso.js          (el acceso al lector; se publica con el lector, sin tocar Wix)
  python3 generar_insercion.py --cargador --sha SHA > index.html
  python3 generar_insercion.py --intro > intro.html   (presentación de apertura y datos estructurados)
  python3 generar_insercion.py --intro --config plantillas/otra.json > intro.html   (otra plantilla de textos y versos)
Opciones: --completo URL (página propia del lector; por defecto Cloudflare Pages), --base URL y --base2 URL (de dónde carga app.js,
app.css y los datos el lector armado dentro de la página; por defecto Cloudflare Pages y jsDelivr fijado al SHA; con una de ellas
dada a mano, esa vía no pregunta a GitHub), --respaldo URL (copia en Wix headless). La inserción se minimiza (sin sangrías ni comentarios de línea) y debe quedar por debajo de 15 000 caracteres."""
import sys, os, re, pathlib, argparse, subprocess
# Alojamiento del lector: Cloudflare Pages (desde el 9-nov-2026; sin nombre de usuario en la dirección). REPO queda solo
# para la vía de respaldo por jsDelivr y githack mientras el repositorio sea público (y para preguntar a GitHub su último commit, L67).
# No se escribe aquí (BiEx, 22-dic-2026, decisión 73: en lo público no va el nombre de ninguna cuenta): sale de la revisión automática
# (GITHUB_REPOSITORY) o del origen de esta copia del repositorio. Si el repositorio cambia de cuenta, esto lo sigue solo.
def repositorio():
    r = os.environ.get("GITHUB_REPOSITORY") or ""
    if not r:
        try:
            u = subprocess.run(["git", "remote", "get-url", "origin"], cwd=pathlib.Path(__file__).resolve().parent, capture_output=True, text=True).stdout.strip()
        except OSError:
            u = ""
        m = re.search(r"([\w.-]+/[\w.-]+?)(?:\.git)?/?$", u)
        r = m.group(1) if m else ""
    return r if re.fullmatch(r"[\w.-]+/[\w.-]+", r) else ""
REPO = repositorio()
PAGES = "https://bibliaexacta.pages.dev/"
HEADLESS = "https://headless-acyvpvsbblb-bibliaexacta-140c.wix-site-host.com/"
barra = lambda u: u if not u or u.endswith("/") else u + "/"
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--sha", help="commit del repositorio para jsDelivr / githack")
ap.add_argument("--cargador", action="store_true", help="genera la página index.html del sitio headless")
ap.add_argument("--cabecera", action="store_true", help="genera el código de la cabecera del sitio oficial (manifiesto e ícono de BiEx)")
ap.add_argument("--acceso", action="store_true", help="genera wix/acceso.js (el acceso al lector que carga el cargador de Wix)")
ap.add_argument("--intro", action="store_true", help="genera el código de la presentación de apertura (comienzo del cuerpo, todas las páginas)")
ap.add_argument("--config", default="", help="con --intro: plantilla de la presentación (por defecto plantillas/presentacion.json)")
ap.add_argument("--completo", default=PAGES); ap.add_argument("--respaldo", default=HEADLESS)
ap.add_argument("--base"); ap.add_argument("--base2")
ap.add_argument("--repositorio", action="store_true", help="dice de qué repositorio cargan los respaldos, y nada más")
ap.add_argument("antiguos", nargs="*", help="forma antigua: URL de jsDelivr fijada a un commit (se toma su SHA); el resto se ignora")
a = ap.parse_args()
if a.repositorio: print(REPO); sys.exit(0 if REPO else 1)
for u in a.antiguos:
    m = re.match(r"https://cdn\.jsdelivr\.net/gh/" + re.escape(REPO) + r"@([0-9a-f]{7,40})/?$", u)
    if m and not a.sha: a.sha = m.group(1)
jsd = "https://cdn.jsdelivr.net/gh/%s@%s/" % (REPO, a.sha) if a.sha and REPO else None
gh = "https://rawcdn.githack.com/%s/%s/" % (REPO, a.sha) if a.sha and REPO else None
SIN = "" if REPO else " No se sabe el repositorio: corre esto dentro de una copia con su origen o da GITHUB_REPOSITORY=dueño/nombre."
d = pathlib.Path(__file__).parent
if a.cargador:
    base, base2 = barra(a.base or jsd), barra(a.base2 or gh)
    if not base or not base2: sys.exit("Falta --sha (o --base y --base2)." + SIN)
    # L67: con las bases de siempre (jsDelivr y githack fijadas al --sha) la copia pregunta a GitHub la versión vigente; con bases a mano, no
    repo = REPO if a.sha and not (a.base or a.base2) else ""
    out = (d / "cargador.plantilla.html").read_text(encoding="utf-8").replace("__BASE__", base).replace("__BASE2__", base2).replace("__COMPLETO__", barra(a.completo)).replace("__REPO__", repo)
    sys.stdout.write(out); sys.stderr.write("caracteres: %d\n" % len(out)); sys.exit()
if a.cabecera:
    # Código para la cabecera (<head>) del sitio oficial: nombre e ícono de BiEx al instalar el sitio como aplicación
    # desde Cloudflare Pages: siempre lo último, sin fijar un commit (ya no hace falta reenviarla en cada publicación)
    jsd = barra(a.completo)
    out = ('<link rel="manifest" href="%sapp-oficial.webmanifest">\n<link rel="apple-touch-icon" href="%sicono/apple-touch-icon.png">\n'
           '<meta name="apple-mobile-web-app-title" content="Biblia Exacta">\n<meta name="application-name" content="Biblia Exacta">\n'
           '<script>(function(){try{var m=document.querySelectorAll(\'link[rel="manifest"]\');for(var i=0;i<m.length;i++)if(m[i].href.indexOf("app-oficial.webmanifest")<0)m[i].parentNode.removeChild(m[i]);}catch(e){}})();</script>\n') % (jsd, jsd)
    # App instalada (ventana de Windows, macOS o Linux): el título lleva el nombre de la app una sola vez, el completo con ©™,
    # y después la página, sin «Biblia Exacta» ni «BiEx» repetidos (1-nov-2026); Wix cambia el título al navegar: se vigila
    out += (r'<script>(function(){var A="BiEx – Biblia Exacta ©™";if(!(matchMedia("(display-mode: standalone)").matches||matchMedia("(display-mode: window-controls-overlay)").matches||navigator.standalone===true))return;'
            r'function f(){var t=document.title,r=t.replace(/BiEx\s*[–—-]\s*Biblia Exacta(\s*©?™?)?|Biblia Exacta(\s*©?™?)?|\bBiEx\b/gi," ").replace(/\s*([|·–—:-])\s*(?=[|·–—:-])/g," ").replace(/^[\s|·–—:-]+|[\s|·–—:-]+$/g,"").replace(/\s{2,}/g," ").trim(),n=r?A+" · "+r:A;if(n!==t)document.title=n}'
            r'f();new MutationObserver(f).observe(document.head,{subtree:true,childList:true,characterData:true})})();</script>' + "\n")
    sys.stdout.write(out); sys.stderr.write("caracteres: %d\n" % len(out)); sys.exit()
if a.intro:
    # L67: intro.js sin ?v= (Cloudflare Pages pide revalidarlo cada vez): un cambio de intro.js ya no exige reenviar la inserción
    t = (d / "intro.plantilla.html").read_text(encoding="utf-8").replace("__BASE__", barra(a.base or a.completo))
    if not re.fullmatch(r"[A-Za-z0-9_./-]*", a.config) or ".." in a.config: sys.exit("--config: ruta no válida")
    t = t.replace('    if ("__CONFIG__") s.setAttribute("data-config", "__CONFIG__");\n', "" if not a.config else '    s.setAttribute("data-config", "%s");\n' % a.config)
    t = re.sub(r"/\*.*?\*/\n", "", t, count=1, flags=re.S)
    out = "\n".join(l.strip() for l in t.splitlines() if l.strip() and not l.strip().startswith("//")) + "\n"
    sys.stdout.write(out); sys.stderr.write("caracteres: %d (límite de Wix: 15000)\n" % len(out))
    sys.exit("La inserción supera el límite de Wix." if len(out) > 15000 else 0)
def minimizar(t):
    # quitar el comentario de cabecera, las líneas de comentario y las sangrías
    t = re.sub(r"/\*.*?\*/\n", "", t, count=1, flags=re.S)
    lineas = [re.sub(r"\s*/\*[^*\n]*\*/", "", l).strip() for l in t.splitlines()]
    # tablas de libros (LIB): sin los espacios entre elementos (fuera de las cadenas no hay «", "» que importe)
    lineas = [l.replace('", "', '","').replace('": [', '":[').replace('], "', '],"') if '": ["' in l else l for l in lineas]
    return "\n".join(l for l in lineas if l and not l.startswith("//")) + "\n"
if a.acceso:
    # El acceso al lector (15-nov-2026, A2): sin commit fijado; la vía jsDelivr la trae el cargador (window.BIEX_ACCESO.base2)
    t = (d / "acceso.plantilla.js").read_text(encoding="utf-8")
    t = t.replace("__BASE__", barra(a.base or a.completo)).replace("__BASE2__", barra(a.base2 or "")).replace("__COMPLETO__", barra(a.completo)).replace("__RESPALDO__", barra(a.respaldo))
    out = "/* BiEx · acceso al lector en el sitio oficial (generado con wix/generar_insercion.py --acceso; no editar a mano) */\n" + minimizar(t)
    sys.stdout.write(out); sys.stderr.write("caracteres: %d\n" % len(out)); sys.exit()
base, base2 = barra(a.base or a.completo), barra(a.base2 or jsd)
if not base2: sys.exit("Falta --sha (o --base2)." + SIN)
t = (d / "insercion.plantilla.html").read_text(encoding="utf-8")
# L67: con la vía de jsDelivr de siempre (fijada al --sha) la inserción pregunta a GitHub la versión vigente; con --base2 a mano, no
repo = REPO if a.sha and not a.base2 else ""
t = t.replace("__BASE__", base).replace("__BASE2__", base2).replace("__COMPLETO__", barra(a.completo)).replace("__RESPALDO__", barra(a.respaldo)).replace("__REPO__", repo)
out = minimizar(t)
sys.stdout.write(out)
sys.stderr.write("caracteres: %d (límite de Wix: 15000)\n" % len(out))
if len(out) > 15000: sys.exit("La inserción supera el límite de Wix.")
