#!/usr/bin/env python3
"""Sin rastros de quién trabaja (BiEx, 20-dic-2026: que en el lector público no aparezca nadie).

Una propuesta no pasa si el nombre de su rama no empieza por un código (una letra, una cifra y una barra), si sus commits no
llevan la firma del proyecto, o si la rama, el título, la descripción, los mensajes o los autores de sus commits, los nombres
de archivo nuevos o las líneas añadidas traen una entrada de la lista privada. La lista llega en el secreto RASTROS, una entrada
por línea: «texto» no debe aparecer como palabra completa, sin distinguir mayúsculas; «=texto», igual pero distinguiendo
mayúsculas; «!texto» es texto permitido, que se quita antes de buscar; las líneas vacías y las que empiezan por «#» no cuentan.
Si la lista llega vacía, la propuesta no pasa: nunca se aprueba sin revisar. Nunca imprime el término: dice dónde y qué entrada.

Se aplica a las propuestas desde la número DESDE (la que trajo esta guarda); las anteriores siguen como estaban.
La revisión corre la copia de este archivo que está en la rama base, no la de la propuesta.
Uso en la revisión: PR, RAMA, TITULO, CUERPO, BASE, CABEZA, DUENO y RASTROS en el entorno; python3 -I rastros.py
Solo las muestras:  python3 .github/pruebas/rastros.py --muestras
"""
import os
import re
import subprocess
import sys

DESDE = 274
FIRMA = "Biblia Exacta"
ROBOT = ("github-actions[bot]", "41898282+github-actions[bot]@users.noreply.github.com")
WEB = ("GitHub", "noreply@github.com")  # firmante de lo que se hace desde la web de GitHub
CODIGO = re.compile(r"^[a-z][0-9]/")
LIMITES = r"(?<![^\W_])", r"(?![^\W_])"  # ni letra ni cifra al lado


def leer_lista(texto):
    entradas, permitidos, n = [], [], 0
    for linea in (texto or "").splitlines():
        linea = linea.strip()
        if not linea or linea.startswith("#"):
            continue
        if linea.startswith("!"):
            if linea[1:]:
                permitidos.append(linea[1:])
            continue
        n += 1
        sensible = linea.startswith("=")
        t = linea[1:] if sensible else linea
        if not t:
            continue
        pre = LIMITES[0] if re.match(r"[^\W_]", t[0]) else ""
        post = LIMITES[1] if re.match(r"[^\W_]", t[-1]) else ""
        entradas.append((n, re.compile(pre + re.escape(t) + post, 0 if sensible else re.IGNORECASE)))
    return entradas, permitidos


def buscar(texto, entradas, permitidos):
    for p in permitidos:
        texto = texto.replace(p, " ")
    return sorted({n for n, pat in entradas if pat.search(texto)})


def firma_valida(papel, nombre, correo, web, dueno):
    """La firma del proyecto (nombre FIRMA con el correo privado de la cuenta dueña), el robot de GitHub Actions o, en lo que
    se hace desde la web de GitHub, el firmante de GitHub y la cuenta dueña como autora."""
    propio = re.fullmatch(r"\d+\+" + re.escape(dueno) + r"@users\.noreply\.github\.com", correo or "", re.IGNORECASE)
    if (nombre, correo) == ROBOT:
        return True
    if web and papel == "firmante":
        return True
    if propio and (nombre == FIRMA or (web and nombre.lower() == dueno.lower())):
        return True
    return False


def juzgar(rama, titulo, cuerpo, commits, archivos, lineas, lista, dueno):
    """commits: [(sha, autor, correo, firmante, correo, mensaje)] · archivos: [nombre] · lineas: [(archivo, n.º, texto)]."""
    entradas, permitidos = leer_lista(lista)
    if not entradas:
        return ["la lista de rastros llegó vacía (secreto RASTROS): no se puede revisar"]
    fallos = []

    def mirar(donde, texto):
        fallos.extend(f"{donde}: entrada {n} de la lista" for n in buscar(texto or "", entradas, permitidos))

    if not CODIGO.match(rama or ""):
        fallos.append("rama: no empieza por un código (una letra, una cifra y una barra)")
    mirar("rama", rama)
    mirar("título", titulo)
    for i, l in enumerate((cuerpo or "").splitlines(), 1):
        mirar(f"descripción, renglón {i}", l)
    for sha, an, ae, cn, ce, mensaje in commits:
        web = (cn, ce) == WEB
        for papel, nombre, correo in (("autor", an, ae), ("firmante", cn, ce)):
            if firma_valida(papel, nombre, correo, web, dueno):
                continue
            fallos.append(f"commit {sha[:8]}: el {papel} no lleva la firma del proyecto")
            mirar(f"commit {sha[:8]} ({papel})", f"{nombre} {correo}")
        for i, l in enumerate((mensaje or "").splitlines(), 1):
            mirar(f"commit {sha[:8]}, mensaje, renglón {i}", l)
    for f in archivos:
        mirar(f"nombre de archivo {f}", f)
    for f, n, l in lineas:
        mirar(f"{f}:{n}", l)
    return fallos


def muestras():
    lista = "# prueba\nzorzal\n=Pardo\nmirlo/\n!zorzal-rojo\n"
    yo = "Biblia Exacta", "123+dueno@users.noreply.github.com"
    c = lambda m="Arreglo", a=yo, f=yo: ("abcdef123456", a[0], a[1], f[0], f[1], m)
    base = dict(rama="k7/l1-tema", titulo="L1 · Tema", cuerpo="Qué cambia", commits=[c()], archivos=["app.js"],
                lineas=[("app.js", 1, "const x = 1;")], lista=lista, dueno="dueno")
    casos = [
        ({}, True),
        ({"lista": ""}, False), ({"lista": "# solo comentarios\n!permitido\n"}, False),
        ({"rama": "zorzal/l1-tema"}, False), ({"rama": "l1-tema"}, False), ({"rama": "k77/l1"}, False), ({"rama": "K7/l1"}, False),
        ({"titulo": "L1 · Hecho por ZORZAL"}, False), ({"cuerpo": "uno\ndos (zorzal, 2-dic)"}, False),
        ({"cuerpo": "el zorzal-rojo canta"}, True),  # permitido tal cual
        ({"cuerpo": "zorzales y azorzalado"}, True),  # no es la palabra completa
        ({"cuerpo": "boton_zorzal y zorzal.md"}, False),  # el guion bajo y el punto no protegen
        ({"cuerpo": "pardo es un color"}, True), ({"cuerpo": "lo hizo Pardo"}, False),
        ({"rama": "k7/mirlo/x"}, False), ({"cuerpo": "rama mirlo/l3"}, False), ({"cuerpo": "un mirlo"}, True),
        ({"commits": [c("Arreglo\n\nCo-hecho por Zorzal")]}, False),
        ({"commits": [c(a=("Zorzal", "z@x.org"))]}, False),
        ({"commits": [c(a=("dueno", yo[1]))]}, False),  # desde la línea de comandos, con el usuario en lugar de la firma
        ({"commits": [c(a=("dueno", yo[1]), f=WEB)]}, True),  # lo que se hace desde la web de GitHub
        ({"commits": [c(a=("Otra", "otra@x.org"), f=WEB)]}, False),
        ({"commits": [c(a=ROBOT, f=ROBOT)]}, True),
        ({"commits": [c(a=("Biblia Exacta", "123+otro@users.noreply.github.com"))]}, False),
        ({"archivos": ["notas-zorzal.txt"]}, False),
        ({"lineas": [("app.js", 9, "// (Zorzal, 23-nov-2026): algo")]}, False),
        ({"lineas": [("app.js", 9, "// (23-nov-2026): algo")]}, True),
    ]
    mal = []
    for i, (cambio, ok) in enumerate(casos):
        if (not juzgar(**{**base, **cambio})) != ok:
            mal.append(i)
    if mal:
        print(f"✗ rastros: {len(mal)} muestra(s) mal juzgada(s): {mal}")
        sys.exit(1)
    print(f"✓ rastros: {len(casos)} muestras bien juzgadas")


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, check=True).stdout.decode("utf-8", "replace")


def main():
    muestras()
    if "--muestras" in sys.argv:
        return 0
    e = os.environ
    falta = [k for k in ("PR", "RAMA", "BASE", "CABEZA", "DUENO") if not e.get(k)]
    if falta:
        print("✗ faltan " + ", ".join(falta))
        return 1
    if int(e["PR"]) < DESDE:
        print(f"propuesta anterior a la guarda (#{DESDE}): sigue como estaba")
        return 0
    base, cabeza = e["BASE"], e["CABEZA"]
    commits = []
    for bloque in git("log", "--format=%H%x00%an%x00%ae%x00%cn%x00%ce%x00%B%x1e", f"{base}..{cabeza}").split("\x1e"):
        bloque = bloque.strip("\n")
        if bloque:
            commits.append(tuple(bloque.split("\x00", 5)))
    archivos = git("diff", "--name-only", "--diff-filter=AR", f"{base}...{cabeza}").splitlines()
    lineas, archivo, num = [], None, 0
    for l in git("diff", "--no-color", "--no-ext-diff", "-U0", f"{base}...{cabeza}").splitlines():
        if l.startswith("+++ "):
            archivo = l[6:] if l.startswith("+++ b/") else None
        elif l.startswith("@@"):
            m = re.search(r"\+(\d+)", l)
            num = int(m.group(1)) if m else 0
        elif l.startswith("+") and archivo:
            lineas.append((archivo, num, l[1:]))
            num += 1
    fallos = juzgar(e["RAMA"], e.get("TITULO", ""), e.get("CUERPO", ""), commits, archivos, lineas, e.get("RASTROS", ""), e["DUENO"])
    if fallos:
        print(f"✗ {len(fallos)} rastro(s) de quién trabaja; quítalos y vuelve a empujar:")
        print("\n".join("  " + x for x in fallos[:200]))
        return 1
    print(f"✓ sin rastros: rama con código, {len(commits)} commit(s) con la firma del proyecto y {len(lineas)} línea(s) añadidas revisadas")
    return 0


if __name__ == "__main__":
    sys.exit(main())
