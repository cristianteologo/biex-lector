"""Deja la publicación al día con los datos. Primero rehace las páginas para los buscadores (capítulos, versos y mapas: wix/biblia_seo.py y
wix/versos.py; solo se escriben las que cambian). Después pone las huellas (?v=…) para que los alojamientos y los navegadores no sirvan
versiones viejas en caché:
1. dentro de app.js, la de cada archivo que el lector carga después (busqueda.js, juego.js, paralelos.js y la narración de la guía en voz/), en const VERSIONES;
2. en index.html, la de app.css y app.js."""
import hashlib, pathlib, re, subprocess, sys
r = pathlib.Path(__file__).resolve().parent.parent
# las páginas de capítulos y versos salen de los mismos datos que lee el lector: se rehacen aquí, solas, en cada publicación
subprocess.run([sys.executable, str(r / "wix" / "biblia_seo.py")], check=True)
# Documentos públicos con texto propio. Las páginas fijas de versos ya salen del mismo corpus.
import html.parser, json
class Seccion(html.parser.HTMLParser):
    def __init__(self, privacidad):
        super().__init__()
        self.contenedor = "body" if privacidad else "main"
        self.visible = self.titulo = False
        self.partes, self.nombre = [], []
    def handle_starttag(self, tag, attrs):
        if tag == self.contenedor: self.visible = True
        if tag == "h1": self.titulo = True
        if tag in ("footer", "nav", "script", "style") or dict(attrs).get("aria-label") == "Sigue explorando Biblia Exacta":
            self.visible = False
        if self.visible and tag in ("p", "br", "h1", "h2", "li", "summary", "span"): self.partes.append(" ")
    def handle_endtag(self, tag):
        if tag == self.contenedor: self.visible = False
        if tag == "h1": self.titulo = False
    def handle_data(self, data):
        if self.visible: self.partes.append(data)
        if self.titulo: self.nombre.append(data)
def paginas():
    for p in sorted(r.glob("*/index.html")) + [r / "privacidad.html"]:
        if p.parent.name in ("biblia", "traspaso"): continue
        doc = Seccion(p.name == "privacidad.html")
        doc.feed(p.read_text(encoding="utf-8"))
        if not doc.nombre or not doc.partes: continue
        yield [" ".join(" ".join(doc.nombre).split()), p.relative_to(r).as_posix(), "Página de BiEx", " ".join("".join(doc.partes).split())]
subprocess.run(["node", str(r / "wix" / "indexar_busqueda.cjs")], check=True,
               input=json.dumps(list(paginas()), ensure_ascii=False).encode("utf-8"))

huella = lambda f: hashlib.sha1((r / f).read_bytes()).hexdigest()[:10]
app = r / "app.js"
a = app.read_text(encoding="utf-8")
for nombre in ("busqueda", "juego", "paralelos"):
    a, n = re.subn(r'(const VERSIONES = \{[^}]*\b' + nombre + r': ")[0-9a-f]*(")', lambda m: m.group(1) + huella(nombre + ".js") + m.group(2), a)
    if n != 1: raise SystemExit("No se encontró la huella de " + nombre + " en app.js")
# narración de la guía (voz/<voz>/<paso>.mp4 y .ogg y voz/marcas.json): una huella para todos los archivos
hv = hashlib.sha1(b"".join((x.read_bytes()) for x in sorted(list((r / "voz").rglob("*.mp4")) + list((r / "voz").rglob("*.ogg")) + list((r / "voz").rglob("marcas.json"))))).hexdigest()[:10]
a, n = re.subn(r'(const VERSIONES = \{[^}]*\bvoz: ")[0-9a-f]*(")', lambda m: m.group(1) + hv + m.group(2), a)
if n != 1: raise SystemExit("No se encontró la huella de voz en app.js")
app.write_text(a, encoding="utf-8")
# presentación de apertura del lector propio: la huella de intro.js dentro de su cargador (antes de sellar index.html)
_car = r / "intro-cargador.js"
if _car.exists():
    _c = _car.read_text(encoding="utf-8")
    _c2, _n = re.subn(r'intro\.js\?v=[0-9a-f]*', "intro.js?v=" + huella("intro.js"), _c)
    if _n != 1: raise SystemExit("No se encontró la huella de intro.js en intro-cargador.js")
    if _c2 != _c: _car.write_text(_c2, encoding="utf-8")
idx = r / "index.html"
s = idx.read_text(encoding="utf-8")
for f in ("app.css", "app.js", "intro-cargador.js"):
    hsh = huella(f)
    s = re.sub(r'(["\'])' + re.escape(f) + r'(\?v=[0-9a-f]+)?\1', lambda m: m.group(1) + f + "?v=" + hsh + m.group(1), s)
idx.write_text(s, encoding="utf-8")
print("app.js e index.html sellados")

# política de seguridad de index.html: la huella de cada <script> en línea (si cambia uno, se actualiza sola)
import base64 as _b64
_ix = (r / "index.html").read_text(encoding="utf-8")
_hs = " ".join("'sha256-" + _b64.b64encode(hashlib.sha256(x.encode()).digest()).decode() + "'" for x in re.findall(r"<script>(.*?)</script>", _ix, re.S))
_ix2 = re.sub(r"(script-src 'self')(?: 'sha256-[A-Za-z0-9+/=]+')*", lambda m: m.group(1) + (" " + _hs if _hs else ""), _ix, count=1)
if _ix2 != _ix: (r / "index.html").write_text(_ix2, encoding="utf-8"); print("CSP actualizada")

# lista de archivos del lector para «Descargar todo» y la actualización sola de la copia sin conexión:
# [ruta, bytes, huella] (huella = 10 primeros caracteres del SHA-1 del contenido, la misma que calcula sw.js);
# «gen» identifica la publicación (cambia si cambia cualquier archivo) y «fecha» es cuándo cambió por última vez
import json as _json, datetime as _dt
_lista = [f for f in ("app.css", "app.js", "busqueda.js", "juego.js", "paralelos.js", "intro-cargador.js")]
_lista += sorted(x.relative_to(r).as_posix() for x in (r / "fuentes").glob("*.woff2") if not x.name.startswith("intro-"))
# datos/juego/ son las preguntas que lee el servidor del juego: no hacen falta sin conexión
_lista += sorted(x.relative_to(r).as_posix() for x in (r / "datos").rglob("*") if x.is_file() and x.name != "archivos.json" and not x.relative_to(r).as_posix().startswith("datos/juego/"))
_lista += sorted(x.relative_to(r).as_posix() for x in (r / "voz").rglob("*") if x.is_file() and x.suffix in (".mp4", ".ogg", ".json"))
_filas = [[f, (r / f).stat().st_size, huella(f)] for f in _lista]
_gen = hashlib.sha1(_json.dumps(_filas, ensure_ascii=False, separators=(",", ":")).encode("utf-8")).hexdigest()[:12]
_ruta_lista = r / "datos" / "archivos.json"
try: _ant = _json.loads(_ruta_lista.read_text(encoding="utf-8"))
except Exception: _ant = {}
_fecha = _ant.get("fecha") if _ant.get("gen") == _gen and _ant.get("fecha") else _dt.datetime.now(_dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
_arch = {"gen": _gen, "fecha": _fecha, "archivos": _filas}
_ruta_lista.write_text(_json.dumps(_arch, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("datos/archivos.json: %d archivos, %.1f MB, publicación %s (%s)" % (len(_lista), sum(f[1] for f in _filas) / 1048576, _gen, _fecha))
