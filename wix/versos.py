#!/usr/bin/env python3
# L16 (BiEx, 22-dic-2026): una página fija por verso, para que los buscadores encuentren cada verso sin gastar la cuota de funciones de
# Cloudflare: el alojamiento solo entrega un archivo ya escrito. Escribe, desde datos/libros y datos/avance.json (lo mismo que lee el
# lector):
#   - biblia/<libro>/<capítulo>/<verso>/index.html, con el verso en el formato de la Lectura y el estado de su traducción
#   - sitemaps/<libro>.xml (las direcciones de los versos de cada libro) y sitemaps/versos.xml (el índice, que anuncia robots.txt)
# Se rehace solo: wix/sellar.py lo corre siempre, y solo se escriben las páginas que cambian. El aviso «Texto base, sin revisar» sale del
# estado que trae cada verso (campo «n»): cuando el verso pasa a revisión, el aviso cambia sin que nadie toque la página. Sin fechas ni
# huellas dentro de la página, para que dos cambios en versos distintos no toquen los mismos archivos.
# Uso: python3 wix/versos.py                escribe lo que cambió y borra las páginas de versos que ya no están
#      python3 wix/versos.py --comprobar    no escribe: falla si alguna página no es la que sale de los datos
#      python3 wix/versos.py --tramos       el texto de cada verso con sus estilos, para compararlo con el del lector
import html, json, os, re, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITIO = "https://bibliaexacta.pages.dev"
SLUG = {
    "MAT": "mateo", "MRK": "marcos", "LUK": "lucas", "JHN": "juan", "ACT": "hechos", "ROM": "romanos",
    "1CO": "1-corintios", "2CO": "2-corintios", "GAL": "galatas", "EPH": "efesios", "PHP": "filipenses",
    "COL": "colosenses", "1TH": "1-tesalonicenses", "2TH": "2-tesalonicenses", "1TI": "1-timoteo",
    "2TI": "2-timoteo", "TIT": "tito", "PHM": "filemon", "HEB": "hebreos", "JAS": "jacobo",
    "1PE": "1-pedro", "2PE": "2-pedro", "1JN": "1-juan", "2JN": "2-juan", "3JN": "3-juan",
    "JUD": "judas", "REV": "revelacion",
}
e = lambda s: html.escape(str(s), quote=True)

# --- el formato de la Lectura: el mismo de rasgos(), oculto() y textoLectura() de app.js con las opciones de lectura de fábrica. La
# guarda .github/pruebas/paginas_fijas.js compara verso por verso los dos y falla si app.js cambia el formato y esta copia no.
M, C, IT, NG, COR, ALT, PAR, ANG, SUP, OCU, HE, AN, SIG, SEL, ALT2, RA, RL = (1 << k for k in range(17))
CLASES = [(M, "tm"), (C, "tc"), (IT, "it"), (NG, "ng"), (COR, "tk"), (HE, "he"), (AN, "ta"), (RA, "rara-t"), (RL, "rara-l")]
VISUAL = M | C | IT | NG | COR | HE | AN | RA | RL
VOLADA = re.compile("[\u02b0-\u02ff\u1d2c-\u1dbf\u2070-\u209f]")
HEBREO = re.compile("[\u0590-\u05ff]")
NEGRITA = re.compile(r"\*\*(?=\S)([^*]+?)(?<=\S)\*\*")
# la cita entera en cursiva puede llevar dentro el asterisco de las dos lecturas (igual que en app.js)
CITA = re.compile(r"«\*(?=[^\s*])[^«»]*?[^\s*«»]\*(?=»)")
CURSIVA = re.compile(r"(^|[\s«“‘(\[])\*(?=[^\s*])([^*]+?)(?<=[^\s*])\*(?=$|[\s»”’).,;:!?\]])")

# otra lectura de la misma palabra (otra voz u otro modo), que no es un sinónimo: se ve siempre (la misma regla de app.js)
OTRA_PAS = re.compile(r"^(?:\(?(?:soy|eres|es|son|somos|sois|eras?|eran|éramos|fui|fuiste|fueron|fuimos|fue|ser|siendo|seas?|sean|seamos|será[sn]?|seré|seremos|serían?)\)? |(?:hab(?:er|iendo|ía[sn]?|r[áé][sn]?)|haya[sn]?|hayamos|ha[sn]?|hemos|he) (?:estado siendo|sido) |est(?:ar|ando) siendo |pudieren? \[puedan?\] ser )", re.I)
OTRA_REF = re.compile(r"^(?:(?:se|me|te|nos) |(?:habiéndo|haber)(?:se|me|te|nos) |(?:ha[sn]?|hemos|he) estado \S+ndo(?:se|me|te|nos)|estando \S+ndose|\S+ndose \[)", re.I)
PAS_DENTRO = re.compile(r"\[(?:son|es|eran|era) ")


def otra_lectura(s, sig):
    if OTRA_PAS.match(s):
        return not s.startswith("(ser) benevolente")
    return "[" in s and (sig == "*" or bool(OTRA_REF.match(s) and not PAS_DENTRO.search(s)))


def rasgos(t, base, x):
    n = len(t)
    f = [0] * n
    for clave, bit in (("m", M), ("c", C), ("x", AN), ("s", SIG), ("r", RL)):
        for a, z in x.get(clave) or []:
            for i in range(a, min(z, n)):
                f[i] |= bit
    if not base and "*" in t:
        t2 = t
        for m in NEGRITA.finditer(t):
            k, L = m.start(), len(m.group(0))
            for i in (k, k + 1, k + L - 2, k + L - 1):
                f[i] |= OCU
            for i in range(k + 2, k + L - 2):
                f[i] |= NG
            t2 = t2[:k] + "\0\0" + t2[k + 2:k + L - 2] + "\0\0" + t2[k + L:]
        for m in CITA.finditer(t2):
            a, z = m.start() + 1, m.end() - 1
            f[a] |= OCU
            f[z] |= OCU
            for i in range(a + 1, z):
                f[i] |= IT
            t2 = t2[:a] + "\0" * (z - a + 1) + t2[z + 1:]
        for m in CURSIVA.finditer(t2):
            a, z = m.start() + len(m.group(1)), m.end() - 1
            f[a] |= OCU
            f[z] |= OCU
            for i in range(a + 1, z):
                f[i] |= IT
    if "[" in t:
        pila, cierre, prof, idx, i = [], -2, -1, 0, 0
        while i < n:
            ch = t[i]
            if ch == "⟪":
                z = t.find("⟫", i)
                if z > 0:
                    i = z + 1
                    continue
            if ch == "[":
                j = i - 1
                while j >= 0 and (t[j] in " *" or VOLADA.match(t[j])):
                    j -= 1
                alt = j >= 0 and j == cierre and prof == len(pila)
                pila.append((i, alt, idx + 1 if alt else 0))
            elif ch == "]" and pila:
                abre, alt, k2 = pila.pop()
                a = abre
                if a > 0 and t[a - 1] == " ":
                    a -= 1
                rec = alt and not (not pila and otra_lectura(t[abre + 1:i], t[i + 1:i + 2]))  # ¿se puede recortar?
                bits = COR | (ALT if rec else 0) | (ALT2 if rec and k2 >= 2 else 0)
                for k in range(a, i + 1):
                    f[k] |= bits
                cierre, prof, idx = i, len(pila), k2
            i += 1
    i = 0
    while i < n:
        ch = t[i]
        if ch == "⟪":
            z = t.find("⟫", i)
            if z > 0:
                i = z + 1
                continue
        if HEBREO.match(ch) and not VOLADA.match(ch):
            f[i] |= HE
        i += 1
    return f


def oculto(b):
    """Con las opciones de fábrica solo se ocultan las marcas de formato y, de cada palabra, las ampliaciones después de la primera."""
    return bool(b & OCU) or bool(b & COR and not b & SIG and b & ALT)


def tramos(t, base, x):
    """El texto como [estilos, texto, ¿es griego aún sin traducción?]."""
    f, out, espacio, i = rasgos(t, base, x), [], True, 0
    while i < len(t):
        ch, b = t[i], f[i]
        if ch == "⟪" and base:
            z = t.find("⟫", i)
            if z > 0:
                if not oculto(b):
                    out.append([b & VISUAL, t[i + 1:z], True])
                    espacio = False
                i = z + 1
                continue
        i += 1
        if oculto(b) or (ch == " " and espacio):
            continue
        k = b & VISUAL
        if out and out[-1][0] == k and not out[-1][2]:
            out[-1][1] += ch
        else:
            out.append([k, ch, False])
        espacio = ch == " "
    return out


def tramos_verso(L):
    if L.get("o"):
        # la Lectura redactada por BiEx (marca «a»: Marcos 1–13) lleva su cursiva; no es texto base
        return tramos(L["o"], bool(L.get("g")) and not L.get("a"), {"m": L.get("om"), "c": L.get("oc"), "x": L.get("ox"), "s": L.get("os"), "r": L.get("or")})
    return tramos(L.get("t") or "", bool(L.get("g")), L)


def plano(tr):
    """El verso como texto corrido, sin las marcas voladas de género y número (ⁿ ᵐ ᶠ) ni asteriscos: para la descripción y los datos."""
    return re.sub(r"\s+", " ", re.sub(r"[ⁿᵐᶠ*]", "", "".join(s for _, s, _ in tr))).strip()


def marcado(tr):
    out = []
    for k, s, gr in tr:
        dentro = '<span class="bv-gr" lang="grc">' + e(s) + "</span>" if gr else e(s)
        cls = " ".join("bv-" + c for bit, c in CLASES if k & bit)
        if not cls:
            out.append(dentro)
        elif k & HE:
            out.append('<bdi class="' + cls + '" lang="he">' + dentro + "</bdi>")
        else:
            out.append('<span class="' + cls + '">' + dentro + "</span>")
    return "".join(out)


# --- los datos
def leer(ruta):
    with open(os.path.join(R, ruta), encoding="utf-8") as a:
        return json.load(a)


def cortar(t, largo):
    return t if len(t) <= largo else re.sub(r"[\s,;:·—–-]+$", "", re.sub(r"\s+\S*$", "", t[:largo - 1])) + "…"


def estado(n, escala):
    """Cómo va la traducción de un verso, en palabras. El texto base es automático: lo dice siempre."""
    et = (escala.get(n) or {}).get("etiqueta") or ""
    return et + ", sin revisar" if n == "base" and et else et


def titulo_verso(b, cap, v):
    return b["n"] + " " + str(cap) + ":" + str(v) + " · " + b["t"] + " · Biblia Exacta (BiEx)"


def desc_verso(b, cap, L, tr, anadido, escala):
    est = estado(L.get("n"), escala)
    pre = (est + ". " if est else "") + b["n"] + " " + str(cap) + ":" + str(L["v"]) + (" (texto añadido después)" if anadido else "") + ", del griego palabra por palabra: "
    return pre + cortar(plano(tr), max(90, 230 - len(pre)))


def pagina(b, cap, L, tr, ant, sig, escala):
    s, v, ref = SLUG[b["c"]], L["v"], b["n"] + " " + str(cap) + ":" + str(L["v"])
    nom = b["t"] + " [" + b["n"] + "]"
    url_lib = SITIO + "/biblia/" + s + "/"
    url_cap = url_lib + str(cap) + "/"
    url = url_cap + str(v) + "/"
    k = cap * 1000 + v
    an = next((p for p in b.get("an") or [] if p["desde"][0] * 1000 + p["desde"][1] <= k <= p["hasta"][0] * 1000 + p["hasta"][1]), None)
    titulo, desc, est = titulo_verso(b, cap, v), desc_verso(b, cap, L, tr, an, escala), estado(L.get("n"), escala)
    img = SITIO + "/img/og/lectura.jpg"
    migas = [("Biblia Exacta", SITIO + "/"), ("La Nueva Voluntad", SITIO + "/biblia/"), (nom, url_lib), (b["n"] + " " + str(cap), url_cap), (ref, url)]
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(migas)]},
        {"@type": "CreativeWork", "@id": url + "#verso", "url": url, "name": ref, "text": plano(tr), "inLanguage": "es", "position": v,
         **({"creativeWorkStatus": est} if est else {}),
         "isPartOf": {"@type": "Chapter", "@id": url_cap + "#cap", "name": b["n"] + " " + str(cap), "url": url_cap},
         "publisher": {"@type": "Organization", "@id": SITIO + "/#org", "name": "Biblia Exacta", "url": SITIO + "/"}},
    ]}
    # el verso añadido entero va entre ⟦ ⟧, como en el lector y en las páginas de capítulo
    x = L.get("x") or []
    entero = len(x) == 1 and x[0][0] == 0 and x[0][1] >= len(L.get("t") or "")
    texto = ('<span class="bv-ta">⟦ </span>' + marcado(tr) + '<span class="bv-ta"> ⟧</span>') if entero else marcado(tr)
    lector = "/#/" + b["c"] + "/" + str(cap) + "/l/" + str(v)
    vecino = lambda p, rel, flecha: "<span></span>" if not p else (
        '<a rel="' + rel + '" href="/biblia/' + SLUG[p[0]["c"]] + "/" + str(p[1]) + "/" + str(p[2]) + '/">'
        + flecha.replace("*", e(p[0]["n"]) + " " + str(p[1]) + ":" + str(p[2])) + "</a>")
    return (
        '<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        "<title>" + e(titulo) + '</title>\n<meta name="description" content="' + e(desc) + '">\n<link rel="canonical" href="' + url + '">\n'
        '<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">\n<meta name="theme-color" content="#09090a">\n'
        '<meta property="og:type" content="article">\n<meta property="og:site_name" content="Biblia Exacta (BiEx)">\n<meta property="og:locale" content="es_LA">\n'
        '<meta property="og:title" content="' + e(titulo) + '">\n<meta property="og:description" content="' + e(desc) + '">\n<meta property="og:url" content="' + url + '">\n'
        '<meta property="og:image" content="' + img + '">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
        '<meta name="twitter:card" content="summary_large_image">\n'
        '<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" href="/icono/icono.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="/icono/apple-touch-icon.png">\n'
        '<link rel="stylesheet" href="/biblia/biblia.css">\n<link rel="stylesheet" href="/biblia/verso.css">\n'
        '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026") + "</script>\n</head>\n<body>\n"
        '<header class="b-cab"><a class="b-marca" href="/" aria-label="BiEx Biblia Exacta, inicio del lector"><span class="b-sello">BiEx</span> <span class="b-nom">Biblia Exacta</span></a>'
        '<nav class="b-nav" aria-label="Navegación principal"><a href="/biblia/">27 libros</a><a class="b-abrir" href="' + lector + '">Abrir lector</a></nav></header>\n'
        '<main class="b-hoja">\n<nav class="b-migas" aria-label="Ruta"><a href="/biblia/">La Nueva Voluntad</a><span>›</span><a href="/biblia/' + s + '/">' + e(nom) + '</a><span>›</span><a href="/biblia/' + s + "/" + str(cap) + '/">Capítulo ' + str(cap) + "</a></nav>\n"
        '<h1><span class="b-t">' + e(b["t"]) + '</span> <span class="b-tn">«' + e(b["n"]) + '»</span> <span class="b-cap">' + str(cap) + ":" + str(v) + "</span></h1>\n"
        + ('<p class="bv-estado">' + e(est) + "</p>\n" if est else "")
        + ('<p class="bv-aviso" role="note"><b>Texto añadido · ' + e(an["t"]) + "</b><br>" + e(an["d"]) + "</p>\n" if an else "")
        + '<p class="bv-v" id="v' + str(v) + '">' + texto + "</p>\n"
        + "".join('<p class="bv-nota" role="note"><b>Nota crítica.</b> ' + e(n["t"]) + "</p>\n" for n in L.get("nc") or [])
        +
        '<p class="b-accion"><a class="b-btn" href="' + lector + '">Leer con el análisis de cada palabra</a></p>\n'
        '<p class="b-intro">Traducción de BiEx – Biblia Exacta ©™ desde el griego, palabra por palabra (vista Lectura). En el lector: la vista Textual en el orden del griego, el análisis de cada palabra, los manuscritos más antiguos y las referencias cruzadas.</p>\n'
        '<nav class="b-sigue" aria-label="Versos vecinos">' + vecino(ant, "prev", "‹ *") + '<a href="/biblia/' + s + "/" + str(cap) + "/#v" + str(v) + '">Capítulo ' + str(cap) + "</a>" + vecino(sig, "next", "* ›") + "</nav>\n</main>\n"
        '<footer class="b-pie-sitio"><p class="b-cred">Texto griego y datos morfológicos: TAGNT de STEPBible.org, MACULA Greek Linguistic Datasets [Conjuntos de Datos Lingüísticos del Griego MACULA] y SBLGNT, con licencia CC BY 4.0. '
        'Ningún verso se da por terminado: la traducción sigue abierta a ajustes. <a href="/privacidad.html">Privacidad</a></p></footer>\n</body>\n</html>\n'
    )


def salida():
    """Todo lo que este guion escribe: {ruta: contenido}."""
    avance = leer("datos/avance.json")
    escala = avance.get("escala") or {}
    orden = [x["c"] for x in avance["libros"] if x["c"] in SLUG]
    orden += [c for c in SLUG if c not in orden]
    libros = {c: leer("datos/libros/" + c + ".json") for c in orden}
    todos = [(libros[c], int(cap), L) for c in orden for cap in sorted(libros[c]["caps"], key=int) for L in libros[c]["caps"][cap]]
    out = {}
    for i, (b, cap, L) in enumerate(todos):
        # los vecinos, dentro del mismo libro
        ant = todos[i - 1] if i and todos[i - 1][0] is b else None
        sig = todos[i + 1] if i + 1 < len(todos) and todos[i + 1][0] is b else None
        ref = lambda p: p and (p[0], p[1], p[2]["v"])
        out["biblia/%s/%d/%d/index.html" % (SLUG[b["c"]], cap, L["v"])] = pagina(b, cap, L, tramos_verso(L), ref(ant), ref(sig), escala)
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    for c in SLUG:
        out["sitemaps/" + SLUG[c] + ".xml"] = xml + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(
            "  <url><loc>%s/biblia/%s/%d/%d/</loc></url>\n" % (SITIO, SLUG[c], cap, L["v"]) for b, cap, L in todos if b["c"] == c) + "</urlset>\n"
    out["sitemaps/versos.xml"] = xml + '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(
        "  <sitemap><loc>%s/sitemaps/%s.xml</loc></sitemap>\n" % (SITIO, s) for s in SLUG.values()) + "</sitemapindex>\n"
    return out


def de_mas(out):
    """Páginas de versos (y mapas) que ya no salen de los datos."""
    hay = []
    for s in SLUG.values():
        base = os.path.join(R, "biblia", s)
        for cap in os.listdir(base) if os.path.isdir(base) else []:
            d = os.path.join(base, cap)
            if cap.isdigit() and os.path.isdir(d):
                hay += ["biblia/%s/%s/%s/index.html" % (s, cap, v) for v in os.listdir(d) if v.isdigit()]
    d = os.path.join(R, "sitemaps")
    hay += ["sitemaps/" + f for f in os.listdir(d)] if os.path.isdir(d) else []
    return sorted(r for r in hay if r not in out)


def actual(ruta):
    try:
        with open(os.path.join(R, ruta), encoding="utf-8", newline="") as a:
            return a.read()
    except FileNotFoundError:
        return None


def principal(args):
    if "--tramos" in args:
        for c in SLUG:
            b = leer("datos/libros/" + c + ".json")
            for cap, vs in b["caps"].items():
                for L in vs:
                    print(json.dumps([c, int(cap), L["v"], [[" ".join(sorted(n for bit, n in CLASES if k & bit)), s, gr] for k, s, gr in tramos_verso(L)]], ensure_ascii=False))
        return 0
    out = salida()
    cambian, sobran = [r for r, t in out.items() if actual(r) != t], de_mas(out)
    versos = sum(r.startswith("biblia/") for r in out)
    if "--comprobar" in args:
        for r in (cambian + sobran)[:20]:
            print("✗ " + r + (" sobra: ese verso ya no está en los datos" if r in sobran else " no es la que sale de los datos"))
        if cambian or sobran:
            print("✗ páginas de versos: %d por rehacer y %d de más; corre python3 wix/sellar.py" % (len(cambian), len(sobran)))
            return 1
        print("✓ páginas de versos: las %d salen de los datos" % versos)
        return 0
    for r in cambian:
        os.makedirs(os.path.dirname(os.path.join(R, r)), exist_ok=True)
        with open(os.path.join(R, r), "w", encoding="utf-8", newline="") as a:
            a.write(out[r])
    for r in sobran:
        os.remove(os.path.join(R, r))
        if r.startswith("biblia/"):
            os.rmdir(os.path.dirname(os.path.join(R, r)))
    print("páginas de versos: %d · cambiaron %d · se quitaron %d" % (versos, len(cambian), len(sobran)))
    return 0


if __name__ == "__main__":
    sys.exit(principal(sys.argv[1:]))
