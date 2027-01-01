#!/usr/bin/env python3
# AB1, AB2 y SEO-15 (BiEx, actualizado 1-dic-2026): páginas rastreables para los buscadores y motores de respuesta IA.
# El lector es una aplicación de una sola página (sus rutas van tras «#», que los buscadores no indexan); este generador
# produce de forma reproducible:
#   - los 260 capítulos y los 27 libros de /biblia/ + el índice /biblia/
#   - /comunidad/ y /escudrina/ (indexable, sin redirección forzada)
#   - 15 pilares temáticos de estudio (cada uno con Schema.org, FAQPage, OG propia 1200×630 y enlazado interno)
#   - sitemap.xml (307 direcciones limpias) y llms.txt (índice estructurado para búsqueda con IA)
# Sin JavaScript, sin barras de desplazamiento, en alta definición (texto y CSS).
#   - una página por verso (wix/versos.py)
# Solo se escribe lo que cambia: si una página dice lo mismo que la publicada, conserva su fecha. Así se puede correr siempre.
# Uso: python3 wix/sellar.py lo corre solo, siempre. También: python3 wix/biblia_seo.py (desde la carpeta del lector)
import json, os, re, html, hashlib, datetime
import sys
sys.dont_write_bytecode = True
import versos as VERSOS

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
e = html.escape
libros = {c: json.load(open(os.path.join(R, "datos/libros", c + ".json"), encoding="utf-8")) for c in SLUG}
crono = json.load(open(os.path.join(R, "datos/cronologia.json"), encoding="utf-8"))
escala = json.load(open(os.path.join(R, "datos/avance.json"), encoding="utf-8")).get("escala") or {}  # cómo va la traducción de cada verso
orden = [c for c in (crono.get("ordenes", {}).get("crono") or list(SLUG)) if c in SLUG]
for c in SLUG:
    if c not in orden:
        orden.append(c)

HOY = datetime.date.today().isoformat()
FECHA = re.compile(r'"dateModified":"\d{4}-\d\d-\d\d"')
iguales = set()  # las páginas que no cambiaron: conservan su fecha en el mapa del sitio


def escribir(ruta, texto):
    """Escribe solo si cambia algo más que la fecha: correrlo sin cambios en los datos no toca ningún archivo."""
    try:
        with open(ruta, encoding="utf-8", newline="") as a:
            antes = a.read()
    except FileNotFoundError:
        antes = None
    if antes is not None and FECHA.sub("", antes) == FECHA.sub("", texto):
        iguales.add(os.path.relpath(ruta, R).replace(os.sep, "/"))
        return
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8", newline="") as a:
        a.write(texto)


# los estilos de estas páginas se editan en biblia/biblia.css, el mismo archivo que se publica
css = open(os.path.join(R, "biblia/biblia.css"), encoding="utf-8").read()
v_css = hashlib.sha1(css.encode("utf-8")).hexdigest()[:10]


def nombre(b):
    return b["t"] + " [" + b["n"] + "]" if b.get("t") and b["t"] != b["n"] else b["n"]


def plano(t):
    return re.sub(r"\s+", " ", re.sub(r"[ⁿᵐᶠ⟪⟫]", "", t or "")).strip()


def texto_verso(x):
    """Lectura (organizada si existe), con los pasajes añadidos después en violeta y cursiva (regla 15)."""
    org = isinstance(x.get("o"), str) and x["o"]
    t = x["o"] if org else (x.get("t") or "")
    sp = x.get("ox" if org else "x") or []
    if not sp:
        return e(t)
    out, k = [], 0
    for a, z in sorted(sp):
        out.append(e(t[k:a]))
        out.append('<span class="an">⟦' + e(t[a:z]) + '⟧</span>')
        k = z
    out.append(e(t[k:]))
    return "".join(out)


ORG = {
    "@type": "Organization",
    "@id": SITIO + "/#org",
    "name": "Biblia Exacta",
    "alternateName": ["BiEx", "BiEx – Biblia Exacta", "BiEx Biblia", "BiEx Biblia Exacta", "Biblia Exacta BiEx", "Biblia BiEx"],
    "url": SITIO + "/",
    "logo": {"@type": "ImageObject", "url": SITIO + "/icono/icon-1024.png", "width": 1024, "height": 1024},
    "sameAs": [
        "https://bibliaexacta.wixsite.com/biex",
        "https://www.youtube.com/@bibliaexacta",
        "https://www.facebook.com/share/19kHkR2aWw/",
    ],
}

WEB = {
    "@type": "WebSite",
    "@id": SITIO + "/#web",
    "url": SITIO + "/",
    "name": "Biblia Exacta",
    "alternateName": ORG["alternateName"],
    "inLanguage": "es",
    "publisher": {"@id": SITIO + "/#org"},
    "potentialAction": {
        "@type": "SearchAction",
        "target": {"@type": "EntryPoint", "urlTemplate": SITIO + "/#/buscar?q={search_term_string}"},
        "query-input": "required name=search_term_string",
    },
}


def migas(*p):
    return {
        "@type": "BreadcrumbList",
        "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(p)],
    }


def faq_ld(faqs):
    return {
        "@type": "FAQPage",
        "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
            for q, a in faqs
        ],
    }


def cab(titulo, desc, url, ld, img="/og.jpg?v=2", img_alt=None, og_type="article", extra=""):
    img_url = img if img.startswith("http") else SITIO + img
    alt = img_alt or titulo
    return (
        '<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        '<title>' + e(titulo) + '</title>\n'
        '<meta name="description" content="' + e(desc) + '">\n'
        '<link rel="canonical" href="' + url + '">\n'
        '<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">\n'
        '<meta name="theme-color" content="#09090a">\n'
        '<meta property="og:type" content="' + e(og_type) + '">\n'
        '<meta property="og:site_name" content="Biblia Exacta (BiEx)">\n'
        '<meta property="og:locale" content="es_LA">\n'
        '<meta property="og:title" content="' + e(titulo) + '">\n'
        '<meta property="og:description" content="' + e(desc) + '">\n'
        '<meta property="og:url" content="' + url + '">\n'
        '<meta property="og:image" content="' + img_url + '">\n'
        '<meta property="og:image:secure_url" content="' + img_url + '">\n'
        '<meta property="og:image:type" content="image/jpeg">\n'
        '<meta property="og:image:width" content="1200">\n'
        '<meta property="og:image:height" content="630">\n'
        '<meta property="og:image:alt" content="' + e(alt) + '">\n'
        '<meta name="twitter:card" content="summary_large_image">\n'
        '<meta name="twitter:title" content="' + e(titulo) + '">\n'
        '<meta name="twitter:description" content="' + e(desc) + '">\n'
        '<meta name="twitter:image" content="' + img_url + '">\n'
        '<meta name="twitter:image:alt" content="' + e(alt) + '">\n'
        '<link rel="icon" href="/favicon.ico" sizes="48x48">\n'
        '<link rel="icon" href="/icono/icono.svg" type="image/svg+xml">\n'
        '<link rel="apple-touch-icon" href="/icono/apple-touch-icon.png">\n'
        '<link rel="preload" href="/fuentes/biex-texto.woff2" as="font" type="font/woff2" crossorigin>\n'
        '<link rel="stylesheet" href="/biblia/biblia.css?v=' + v_css + '">\n'
        '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False, separators=(",", ":")) + '</script>\n'
        + extra + '</head>\n<body>\n'
        '<header class="b-cab">'
        '<a class="b-marca" href="/" aria-label="BiEx Biblia Exacta, inicio del lector"><span class="b-sello">BiEx</span> <span class="b-nom">Biblia Exacta</span></a>'
        '<nav class="b-nav" aria-label="Navegación principal">'
        '<a href="/biblia/">27 libros</a>'
        '<a class="b-opt" href="/escudrina/">Escudriña</a>'
        '<a class="b-opt" href="/comunidad/">Comunidad</a>'
        '<a class="b-abrir" href="/">Abrir lector</a>'
        '</nav></header>\n'
    )


PIE = (
    '<footer class="b-pie-sitio">'
    '<nav class="b-pie-nav" aria-label="Secciones de Biblia Exacta">'
    '<a href="/biblia/">Los 27 libros</a>'
    '<a href="/traduccion-palabra-por-palabra/">Palabra por palabra</a>'
    '<a href="/griego-koine/">Griego koiné</a>'
    '<a href="/manuscritos/">Manuscritos</a>'
    '<a href="/concordancia-strong/">Concordancia Strong</a>'
    '<a href="/raices-griegas/">Raíces griegas</a>'
    '<a href="/atlas-biblico/">Atlas bíblico</a>'
    '<a href="/escudrina/">Escudriña</a>'
    '<a href="/comunidad/">Comunidad</a>'
    '<a href="/privacidad.html">Privacidad</a>'
    '</nav>'
    '<p class="b-autoria">Traducción, transliteración y análisis: <strong>BiEx – Biblia Exacta ©™</strong> · '
    '<a href="https://bibliaexacta.wixsite.com/biex">Sitio oficial</a></p>'
    '<p class="b-cred">Texto griego y datos morfológicos: TAGNT de STEPBible.org, MACULA Greek Linguistic Datasets '
    '[Conjuntos de Datos Lingüísticos del Griego MACULA] y SBLGNT, con licencia CC BY 4.0. '
    'Ningún verso se da por terminado: la traducción sigue abierta a ajustes; lo que aún no tiene traducción fijada se muestra en griego.</p>'
    '</footer>\n</body>\n</html>\n'
)

# ---------------------------------------------------------------------------
# Los 15 pilares temáticos de estudio (SEO + GEO de máxima profundidad)
# ---------------------------------------------------------------------------
PILARES = [
    {
        "slug": "traduccion-palabra-por-palabra",
        "corto": "Palabra por palabra",
        "resumen": "Vista Lectura y vista Textual en el orden exacto del griego koiné, con corchetes de matices.",
        "kicker": "Método de traducción BiEx",
        "h1": "Biblia traducida palabra por palabra del griego",
        "h1_sub": "español literal y transparente",
        "titulo": "Biblia traducida palabra por palabra del griego al español · BiEx",
        "desc": "Lee la Nueva Voluntad traducida del griego al español palabra por palabra en Biblia Exacta (BiEx): vista Lectura, vista Textual en el orden griego y corchetes transparentes.",
        "img": "/img/og/lectura.jpg",
        "ruta": "/#/ROM/1",
        "cta": "Abrir la lectura palabra por palabra",
        "cta2": ("Explorar los 27 libros", "/biblia/"),
        "intro": "Biblia Exacta (BiEx) traduce la Nueva Voluntad desde el griego koiné al español palabra por palabra, sin suavizar giros ni esconder decisiones del traductor. Puedes alternar al instante entre la vista Lectura, que ordena la frase para el español natural, y la vista Textual, que conserva la secuencia exacta del griego.",
        "datos": [
            ("27", "libros de la Nueva Voluntad"),
            ("260", "capítulos completos con texto griego"),
            ("7.942", "versos enlazados palabra a palabra"),
            ("138.015", "palabras griegas verificables"),
        ],
        "ejemplo": (
            "Ejemplo real · YÔḥānā́n [Juan] 1:1 en BiEx",
            "Ἐν ἀρχῇ ἦν ὁ λόγος, καὶ ὁ λόγος ἦν πρὸς τὸν θεόν",
            "En arjḗ ēn ho lógos, kaí ho lógos ēn prós tón theón",
            "En principio era la palabra [razón/expresión], y la palabra estaba hacia el [la] deidad — cada término se toca para ver lema, morfología y manuscritos.",
        ),
        "secciones": [
            ("Vista Lectura y vista Textual en un toque",
             "Muchas ediciones interlineales son difíciles de leer de corrido y muchas traducciones fluidas esconden qué dice realmente el griego. BiEx resuelve esa tensión con dos modos hermanos sobre el mismo texto: la vista Lectura organiza el orden sintáctico para comprender la idea completa sin tropiezos, y la vista Textual muestra cada término en la posición exacta del texto base griego."),
            ("Corchetes [ ] y marcas visuales sin engaños",
             "Cuando una palabra griega encierra matices que el español no agota con un solo vocablo, o cuando un nombre propio aparece transliterado con su forma histórica junto a la forma habitual, BiEx lo señala entre corchetes. Y cuando un pasaje falta en los manuscritos más antiguos, aparece distinguido visualmente entre corchetes dobles ⟦ ⟧ y cursiva violeta para que nunca lo confundas con el texto más temprano."),
            ("Transliteración fonética fiel y traducción viva",
             "Ningún verso se da por cerrado para siempre: la traducción permanece abierta a revisión filológica continua. Los nombres propios recuperan su fonética hebrea, aramea o griega junto a su equivalente conocido en español, permitiendo reconocer ecos que desaparecen en versiones tradicionales."),
        ],
        "faqs": [
            ("¿Cuál es la diferencia entre una traducción palabra por palabra y una paráfrasis?",
             "Una traducción palabra por palabra busca correspondencia directa con cada término y forma gramatical del griego koiné, evitando añadir interpretaciones teológicas. Una paráfrasis reescribe la idea con frases libres que a menudo diluyen tiempos verbales, énfasis y enlaces léxicos."),
            ("¿Qué significan los corchetes ⟦ ⟧ en violeta dentro del texto de BiEx?",
             "Señalan pasajes o frases que aparecen en copias tardías pero están ausentes en los manuscritos griegos más antiguos anteriores al año 400 d.H.D. BiEx no los oculta ni los mezcla sin aviso: los marca con transparencia para que el lector sepa exactamente qué dicen los declarantes más tempranos."),
            ("¿Puedo usar Biblia Exacta gratis y sin conexión?",
             "Sí. Todo el lector de Biblia Exacta, sus 27 libros, el análisis de cada palabra y sus herramientas de estudio son gratuitos, sin anuncios y pueden descargarse completos para estudiar sin conexión."),
        ],
        "rel": ["griego-koine", "manuscritos", "ranking-traducciones", "concordancia-strong"],
    },
    {
        "slug": "griego-koine",
        "corto": "Griego koiné",
        "resumen": "Morfología completa, pronunciación histórica del siglo I y analizador interactivo de griego.",
        "kicker": "Filología del siglo I",
        "h1": "Griego koiné bíblico con análisis morfológico",
        "h1_sub": "gramática y pronunciación histórica",
        "titulo": "Griego koiné bíblico · análisis morfológico y pronunciación · BiEx",
        "desc": "Estudia el griego koiné de la Nueva Voluntad en español: toca cualquier palabra para ver tiempo, voz, modo, caso, lema, función sintáctica, pronunciación del siglo I y analiza tus propios pasajes.",
        "img": "/img/og/lectura.jpg",
        "ruta": "/#/JHN/1/a",
        "cta": "Abrir análisis morfológico en vivo",
        "cta2": ("Analizar cualquier texto griego", "/#/analizar"),
        "intro": "El griego koiné fue la lengua común del Mediterráneo oriental en el siglo I d.H.D. En Biblia Exacta puedes explorar las 138.015 palabras de la Nueva Voluntad sin saber griego de antemano: al tocar cualquier vocablo se abre su ficha completa en español claro, con tiempo, voz, modo, caso, lema, raíz y función sintáctica.",
        "datos": [
            ("138.015", "palabras analizadas una por una"),
            ("5.386", "lemas únicos del griego koiné"),
            ("18.961", "formas flexionadas registradas"),
            ("Siglo I", "pronunciación histórica reconstruida"),
        ],
        "ejemplo": (
            "Ficha morfológica interactiva en BiEx",
            "πιστεύοντες · lema πιστεύω (G4100)",
            "Verbo · Participio · Presente · Activo · Nominativo · Plural · Masculino",
            "El presente griego subraya acción continua («los que están confiando»), un matiz aspectual que suele perderse al traducir solo por «creyeron».",
        ),
        "secciones": [
            ("Morfología explicada en español comprensible",
             "En lugar de códigos crípticos reservados a especialistas, BiEx traduce cada rasgo gramatical a español claro: qué indica un aoristo frente a un presente o un perfecto, qué implica la voz media frente a la pasiva, y cómo el caso (nominativo, genitivo, dativo, acusativo o vocativo) define quién realiza y quién recibe la acción."),
            ("Pronunciación histórica koiné del siglo I",
             "El griego del siglo I no sonaba igual que el griego clásico ateniense ni que el erasmiano escolar tardío. BiEx ofrece transliteración fonética coherente y herramientas de escucha para acercarte a la sonoridad real de la lengua en que circularon las cartas y relatos."),
            ("Analizador interactivo de cualquier pasaje en griego",
             "¿Tienes una frase en griego koiné tomada de un libro, una inscripción o un estudio? En la herramienta Analizar griego (#/analizar) pegas o escribes el texto y BiEx identifica automáticamente cada forma, su lema, su código Strong y su análisis morfológico completo."),
        ],
        "faqs": [
            ("¿Necesito saber leer el alfabeto griego para usar el análisis morfológico de BiEx?",
             "No. Cada palabra muestra la grafía griega, su transliteración legible en caracteres latinos, su traducción literal y la explicación en español de cada categoría gramatical."),
            ("¿De dónde provienen los datos morfológicos de Biblia Exacta?",
             "De fuentes académicas abiertas con licencia CC BY 4.0: TAGNT de STEPBible.org, los conjuntos lingüísticos MACULA Greek y el texto crítico SBLGNT, adaptados y explicados en español."),
            ("¿Puedo analizar un texto griego que no esté dentro de un capítulo específico?",
             "Sí. La herramienta Analizar griego de BiEx permite pegar cualquier frase o palabra en griego koiné para obtener su lema, morfología y vínculos léxicos al instante."),
        ],
        "rel": ["traduccion-palabra-por-palabra", "raices-griegas", "concordancia-strong", "manuscritos"],
    },
    {
        "slug": "manuscritos",
        "corto": "Manuscritos antiguos",
        "resumen": "Papiros 𝔓⁴⁶, 𝔓⁶⁶, 𝔓⁷⁵, Sinaítico ℵ y Vaticano B: 130 declarantes antiguos explicados.",
        "kicker": "Crítica textual transparente",
        "h1": "Manuscritos antiguos de la Nueva Voluntad",
        "h1_sub": "papiros y códices anteriores al 400 d.H.D.",
        "titulo": "Manuscritos antiguos de la Biblia · papiros y códices en español · BiEx",
        "desc": "Consulta en español los 130 manuscritos antiguos de la Nueva Voluntad en Biblia Exacta: papiros 𝔓⁴⁶, 𝔓⁵², 𝔓⁶⁶, 𝔓⁷⁵, Códice Sinaítico (ℵ) y Vaticano (B), con aparato crítico claro.",
        "img": "/img/og/estudios.jpg",
        "ruta": "/#/JHN/1/l/18/m",
        "cta": "Ver manuscritos verso por verso",
        "cta2": ("Leer los 12 datos textuales", "/#/datos"),
        "intro": "Antes de la imprenta, la Nueva Voluntad se transmitió a mano sobre papiro y pergamino. Biblia Exacta pone frente a tus ojos 130 declarantes antiguos —papiros del siglo II y III y grandes códices unciales— junto al texto de cada verso, para que compruebes por ti mismo qué dicen las copias más tempranas y dónde aparecen variantes.",
        "datos": [
            ("130", "declarantes antiguos catalogados"),
            ("Siglo II", "papiros más tempranos como 𝔓⁵²"),
            ("< 400 d.H.D.", "foco en la transmisión temprana"),
            ("12", "estudios de datos textuales clave"),
        ],
        "ejemplo": (
            "Variante célebre · YÔḥānā́n [Juan] 1:18",
            "μονογενὴς θεός (𝔓⁶⁶, 𝔓⁷⁵, ℵ*, B) frente a ὁ μονογενὴς υἱός (A, C³, copias tardías)",
            "«unigénito deidad» en los papiros y códices más antiguos vs. «el hijo unigénito» en copias posteriores",
            "En BiEx abres la pestaña Manuscritos de cualquier verso y ves al instante qué declarante lee cada variante, su fecha y su transcripción diplomática.",
        ),
        "secciones": [
            ("Papiros del siglo II y III: 𝔓⁵², 𝔓⁴⁶, 𝔓⁶⁶ y 𝔓⁷⁵",
             "Los papiros egipcios conservan el estrato más cercano a la redacción del siglo I. En BiEx puedes consultar qué contiene cada declarante relevante: desde el diminuto 𝔓⁵² de YÔḥānā́n [Juan] 18 hasta 𝔓⁴⁶ (cartas de Pαῦlος [Pablo] y ʿIḇrî́m [Hebreos]) y 𝔓⁷⁵ (Lουκᾶς [Lucas] y YÔḥānā́n [Juan])."),
            ("Grandes códices unciales: Sinaítico (ℵ), Vaticano (B) y Alejandrino (A)",
             "Junto a los papiros, los códices en pergamino del siglo IV y V permiten comparar libros enteros. BiEx explica el peso histórico de cada declarante sin jerga opaca, mostrando también correcciones de escribas antiguos y lectura en mayúsculas continuas sin espacios (scriptio continua)."),
            ("Pasajes tardíos marcados con honestidad",
             "En lugar de ocultar debates famosos —como el final largo de Μᾶrκος [Marcos] 16, el relato de la mujer sorprendida en YÔḥānā́n [Juan] 7:53–8:11 o la coma joánica de 1 YÔḥānā́n [1 Juan] 5:7—, BiEx señala qué dicen exactamente los manuscritos tempranos y reúne 12 estudios textuales en la sección Datos (#/datos)."),
        ],
        "faqs": [
            ("¿Qué es el aparato crítico de manuscritos en Biblia Exacta?",
             "Es la comparación organizada de las diferencias entre manuscritos antiguos en un verso concreto. BiEx presenta las variantes principales en español claro indicando qué papiros y códices respaldan cada lectura."),
            ("¿Por qué importan tanto los manuscritos anteriores al año 400 d.H.D.?",
             "Porque se copiaron siglos antes de la estandarización medieval del texto bizantino. Comparar papiros del siglo II–III con códices del siglo IV permite detectar adiciones, armonizaciones y cambios de escribas."),
            ("¿BiEx muestra cómo escribían los escribas los nombres sagrados abreviados?",
             "Sí. En la vista de manuscritos y en la sección Datos se explican los nomina sacra, la escritura continua sin espacios ni puntuación moderna y la ausencia de capítulos y versos en la antigüedad."),
        ],
        "rel": ["traduccion-palabra-por-palabra", "paralelos-antigua-voluntad", "apocrifos-y-gnosticos", "cronologia-biblica"],
    },
    {
        "slug": "raices-griegas",
        "corto": "Raíces griegas",
        "resumen": "331 raíces, 995 familias de palabras con prefijos visibles, origen hebreo y repaso de 1 min.",
        "kicker": "Etimología y familias léxicas",
        "h1": "Diccionario de raíces griegas de la Nueva Voluntad",
        "h1_sub": "familias de palabras y prefijos",
        "titulo": "Diccionario de raíces griegas bíblicas · 995 familias en español · BiEx",
        "desc": "Explora las 331 raíces y 995 familias de palabras griegas de la Nueva Voluntad en Biblia Exacta: prefijos visibles, 256 vínculos hebreos y arameos, y tarjetas diarias de 1 minuto.",
        "img": "/img/og/raices.jpg",
        "ruta": "/#/raices",
        "cta": "Abrir el diccionario de raíces",
        "cta2": ("Practicar tarjetas de 1 min", "/#/raices/repaso"),
        "intro": "Muchas palabras que en español parecen no tener relación comparten exactamente la misma raíz en griego koiné. El diccionario de raíces de BiEx agrupa todo el vocabulario de la Nueva Voluntad en familias legibles, destaca cada prefijo y ofrece un repaso diario de un minuto para fijar el léxico sin memorización mecánica.",
        "datos": [
            ("331", "raíces griegas organizadas"),
            ("995", "familias de palabras emparentadas"),
            ("256", "términos con origen hebreo o arameo"),
            ("1 min", "repaso diario con tarjetas"),
        ],
        "ejemplo": (
            "Familia de una sola raíz · κρίνω (juzgar / discernir)",
            "κρίνω · ἀνακρίνω (examinar a fondo) · διακρίνω (distinguir) · κατακρίνω (condenar) · ὑποκριτής (el que responde debajo / actor)",
            "Un mismo tronco + distintos prefijos = cinco matices precisos que el español traduce con palabras totalmente distintas.",
            "En BiEx ves la familia completa y saltas a cada verso donde aparece cualquiera de sus miembros.",
        ),
        "secciones": [
            ("Prefijos visibles para entender el sentido en contexto",
             "El griego koiné construye familias enteras combinando una raíz verbal con preposiciones como ἀνά-, διά-, ἐκ-, κατά-, παρά- o σύν-. BiEx separa visualmente prefijo y raíz para que comprendas cómo cambia el sentido sin caer en la falacia de la raíz aislada."),
            ("Puente con 256 palabras de origen hebreo y arameo",
             "Aunque la Nueva Voluntad llegó en griego, sus autores pensaban y citaban desde el mundo semítico. El diccionario de BiEx señala 256 vocablos, nombres y préstamos hebreos y arameos presentes en el texto griego."),
            ("Tarjetas de repaso de un minuto al día",
             "Si quieres reconocer las palabras más frecuentes del griego koiné mientras lees, el modo de repaso (#/raices/repaso) propone sesiones breves de un minuto centradas en familias de alta frecuencia en los 27 libros."),
        ],
        "faqs": [
            ("¿Cuál es la diferencia entre buscar una raíz y buscar un lema?",
             "Un lema es la forma base de una palabra concreta (por ejemplo, διακρίνω). Una raíz reúne toda la familia de palabras emparentadas que comparten el mismo tronco morfológico (κρίνω, κρίσις, διακρίνω, κατακρίνω)."),
            ("¿Cómo evita BiEx la llamada falacia de la raíz aislada?",
             "Mostrando siempre los versos reales donde se usa cada palabra en su contexto histórico y recordando en la guía de falacias que el significado lo fija el uso en el siglo I, no una etimología mecánica."),
            ("¿Sirven las tarjetas de raíces si empiezo desde cero?",
             "Sí. Están pensadas para lectores en español: combinan escritura griega, transliteración clara, traducción literal y ejemplos directos de los capítulos."),
        ],
        "rel": ["concordancia-strong", "constelacion-lexica", "griego-koine", "falacias-logicas"],
    },
    {
        "slug": "concordancia-strong",
        "corto": "Concordancia Strong",
        "resumen": "Los 5.386 lemas griegos con códigos Strong extendidos, frecuencias y filtros morfológicos.",
        "kicker": "Léxico exhaustivo en español",
        "h1": "Concordancia griega y códigos Strong en español",
        "h1_sub": "5.386 lemas y búsqueda gramatical",
        "titulo": "Concordancia griega y diccionario Strong en español gratis · BiEx",
        "desc": "Busca cualquiera de los 5.386 lemas griegos de la Nueva Voluntad por código Strong (G1–G5624), palabra en español, griego o rasgos gramaticales exactos en Biblia Exacta.",
        "img": "/img/og/concordancia.jpg",
        "ruta": "/#/lema",
        "cta": "Abrir la concordancia griega",
        "cta2": ("Buscar en toda la Nueva Voluntad", "/#/buscar"),
        "intro": "La concordancia de Biblia Exacta reúne cada uno de los 5.386 lemas griegos de la Nueva Voluntad con sus códigos Strong extendidos, su frecuencia exacta por libro, su familia de raíces y la lista completa de versos donde aparece, tanto en griego como en la traducción palabra por palabra.",
        "datos": [
            ("5.386", "lemas griegos con ficha propia"),
            ("G1–G5624", "códigos Strong extendidos TAGNT"),
            ("18.961", "formas gramaticales filtrables"),
            ("27 libros", "distribución completa por libro"),
        ],
        "ejemplo": (
            "Búsqueda por código Strong o lema · G26 ἀγάπη",
            "Muestra frecuencia total, distribución cronológica libro por libro, familia (ἀγαπάω, ἀγαπητός) y cada verso exacto",
            "También puedes filtrar por forma morfológica: por ejemplo, todos los imperativos presentes o todos los aoristos pasivos de un verbo.",
            "Cero publicidad, resultados instantáneos y funcionamiento total sin conexión tras la descarga.",
        ),
        "secciones": [
            ("Códigos Strong extendidos y más precisos",
             "Además de la numeración clásica de James Strong (1890), BiEx integra los códigos extendidos de TAGNT (Tyndale House / STEPBible.org), que desambiguan homónimos y distinguen sentidos diferentes que la numeración tradicional agrupaba bajo un mismo número."),
            ("Búsqueda por español, griego, transliteración o morfología",
             "Puedes escribir una palabra en español, un código como G3056, una transliteración aproximada o un término griego sin tildes. Incluso puedes combinar filtros gramaticales para rastrear construcciones sintácticas precisas a lo largo de los 27 libros."),
            ("Distribución por libro y orden cronológico",
             "Al abrir la ficha de cualquier lema ves de un vistazo en qué libros se concentra esa palabra y cómo varía su uso entre los relatos y las cartas tempranas."),
        ],
        "faqs": [
            ("¿Qué es un código Strong y cómo se usa en BiEx?",
             "Es un identificador numérico (como G3056 para λόγος o G4102 para πίστις) que permite localizar la misma palabra griega en toda la Nueva Voluntad sin depender de cómo la haya traducido cada versión al español."),
            ("¿Puedo buscar por palabra en español si no sé el código Strong?",
             "Sí. El buscador y la concordancia aceptan español, griego con o sin diacríticos, transliteración aproximada y números Strong."),
            ("¿Incluye BiEx también concordancia para la Antigua Voluntad?",
             "Sí: en la sección Textos en paralelo (#/paralelos) se integran también datos Strong hebreos y griegos para consultar términos de la Antigua Voluntad."),
        ],
        "rel": ["raices-griegas", "constelacion-lexica", "griego-koine", "traduccion-palabra-por-palabra"],
    },
    {
        "slug": "atlas-biblico",
        "corto": "Atlas bíblico",
        "resumen": "42 enclaves del Levante y Mediterráneo, relieve topográfico, 6 rutas y las 7 convocaciones.",
        "kicker": "Geografía histórica interactiva",
        "h1": "Atlas bíblico interactivo de la Nueva Voluntad",
        "h1_sub": "42 enclaves, 6 rutas y relieve real",
        "titulo": "Atlas bíblico interactivo en español · mapas de la Nueva Voluntad · BiEx",
        "desc": "Recorre el Atlas bíblico interactivo de Biblia Exacta: 42 lugares con nombres históricos, relieve topográfico del Levante y Mediterráneo, viajes de Pαῦlος [Pablo] y las 7 convocaciones.",
        "img": "/img/og/atlas.jpg",
        "ruta": "/#/mapa",
        "cta": "Explorar el Atlas bíblico",
        "cta2": ("Ver la cronología histórica", "/cronologia-biblica/"),
        "intro": "Leer la Escritura con el mapa abierto transforma nombres lejanos en distancias reales, puertos, calzadas romanas y montañas. El Atlas interactivo de BiEx sitúa 42 enclaves de la Nueva Voluntad sobre relieve topográfico real del Levante y el Mediterráneo, con 6 recorridos históricos y enlace directo a los versos de cada lugar.",
        "datos": [
            ("42", "enclaves históricos georreferenciados"),
            ("6", "rutas y recorridos completos"),
            ("7", "convocaciones de Asia en Ἀpοκάlυpsις"),
            ("100 %", "interactivo y sin conexión"),
        ],
        "ejemplo": (
            "Del mapa al texto en un clic",
            "Yᵉrūshāláyim [Jerusalén] · Kᵉfar-Naḥū́m [Capernaúm] · Ἀnτιόχεια [Antioquía] · Ἔfεsος [Éfeso] · Κόrιndsος [Corinto] · ῾Hrṓmē [Roma]",
            "Cada marcador muestra su nombre histórico transliterado, su región, los libros vinculados y los pasajes clave.",
            "Traza paso a paso los viajes de Pαῦlος [Pablo] o el recorrido circular de las 7 asambleas de Asia Menor.",
        ),
        "secciones": [
            ("Recorridos de YēshŪ́aʿ y viajes de Pαῦlος [Pablo]",
             "Activa cualquiera de las 6 rutas históricas para seguir el ministerio entre Galilea, Samaria y Judea, o los cuatro grandes desplazamientos de Pαῦlος [Pablo] desde Ἀnτιόχεια [Antioquía] por Chipre, Galacia, Macedonia, Acaya y Asia Menor hasta ῾Hrṓmē [Roma]."),
            ("Las 7 convocaciones de Ἀpοκάlυpsις [Revelación]",
             "Visualiza sobre el mapa de Asia Menor la ruta postal romana que une Ἔfεsος [Éfeso], Smύrnα [Esmirna], Pέrgαmος [Pérgamo], Dsυάτειrα [Tiatira], Sάrδεις [Sardis], Fιlαδέlfεια [Filadelfia] y Lαοδίκεια [Laodicea], exactamente en el orden en que aparecen en los capítulos 2 y 3."),
            ("Nombres históricos fieles a la fonética antigua",
             "Cada enclave conserva su transliteración histórica junto al nombre español habitual, manteniendo coherencia total con el texto de los 27 libros y con la línea del tiempo de BiEx."),
        ],
        "faqs": [
            ("¿Qué mapas incluye el Atlas bíblico de Biblia Exacta?",
             "Cubre Judea, Galilea, Samaria, Siria, Asia Menor, Grecia, el mar Egeo e Italia, con 42 lugares clave, 6 rutas trazadas y filtro por libro de la Nueva Voluntad."),
            ("¿Puedo abrir los pasajes de un lugar directamente desde el mapa?",
             "Sí. Al tocar cualquier ciudad o región en el Atlas se abre su ficha con los libros y capítulos relacionados para saltar al texto griego y español en un toque."),
            ("¿El Atlas bíblico funciona sin internet?",
             "Sí. El relieve topográfico y todos los enclaves están empaquetados localmente en el lector sin depender de servidores externos de mapas."),
        ],
        "rel": ["cronologia-biblica", "planes-de-lectura", "mesa-sinoptica", "manuscritos"],
    },
    {
        "slug": "fuente-q",
        "corto": "La fuente Q",
        "resumen": "El problema sinóptico explicado: 58 perícopas de Mattáy y Lουκᾶς lado a lado en griego.",
        "kicker": "Problema sinóptico",
        "h1": "La fuente Q y el problema sinóptico en griego",
        "h1_sub": "58 pasajes de Mattáy y Lουκᾶς comparados",
        "titulo": "Qué es la fuente Q · 58 pasajes en griego y español · BiEx",
        "desc": "Estudia la hipótesis de la fuente Q y el problema sinóptico en Biblia Exacta: 58 perícopas (479 versos), 6 dobletes y 4 acuerdos menores de Mattáy, Μᾶrκος y Lουκᾶς en griego y español.",
        "img": "/img/og/fuente-q.jpg",
        "ruta": "/#/fuente-q",
        "cta": "Explorar las 58 perícopas de Q",
        "cta2": ("Abrir la mesa sinóptica libre", "/mesa-sinoptica/"),
        "intro": "Mattáy [Mateo] y Lουκᾶς [Lucas] comparten alrededor de 235 versos de dichos de YēshŪ́aʿ que no figuran en Μᾶrκος [Marcos], a menudo con coincidencias palabra por palabra en griego. La sección Fuente Q de BiEx pone esos 58 pasajes uno al lado del otro, junto a dobletes, acuerdos menores y los principales modelos de explicación.",
        "datos": [
            ("58", "perícopas compartidas analizadas"),
            ("479", "versos indexados en paralelo"),
            ("6", "dobletes internos documentados"),
            ("4", "acuerdos menores frente a Μᾶrκος"),
        ],
        "ejemplo": (
            "Coincidencia verbal extrema · Mattáy 3:7–10 y Lουκᾶς 3:7–9",
            "Γεννήματα ἐχιδνῶν, τίς ὑπέδειξεν ὑμῖν φυγεῖν ἀπὸ τῆς μελλούσης ὀργῆς;",
            "Más de sesenta palabras griegas casi idénticas en ambos relatos, en el mismo orden, ausentes en Μᾶrκος [Marcos].",
            "En BiEx cada palabra coincidente queda resaltada para juzgar los datos directos sin depender de resúmenes de segunda mano.",
        ),
        "secciones": [
            ("Por qué se propuso la hipótesis de Q (Quelle)",
             "El término Q viene del alemán Quelle («fuente»). Cuando dos textos antiguos independientes presentan docenas de frases idénticas en griego pero con marcos narrativos distintos, la investigación histórica evalúa si ambos usaron una colección escrita anterior, si uno consultó al otro (hipótesis de Farrer o de Griesbach) o si combinaron varias fuentes."),
            ("Dobletes y acuerdos menores a la vista",
             "BiEx no presenta una sola postura como dogma cerrado: incluye los 6 dobletes (dichos que aparecen dos veces en un mismo libro con redacción distinta) y los 4 grandes acuerdos menores donde Mattáy y Lουκᾶς coinciden contra Μᾶrκος, el principal desafío para la hipótesis clásica de las dos fuentes."),
            ("Comparación directa palabra por palabra",
             "Cada perícopa de la herramienta permite ver el texto griego y la traducción BiEx en paralelo, con salto directo a los capítulos completos y a la mesa sinóptica libre."),
        ],
        "faqs": [
            ("¿Existe un manuscrito físico de la fuente Q?",
             "No se ha hallado ningún manuscrito independiente etiquetado como Q. Es una reconstrucción académica basada en el material común a Mattáy [Mateo] y Lουκᾶς [Lucas] que no aparece en Μᾶrκος [Marcos]."),
            ("¿BiEx defiende una única solución al problema sinóptico?",
             "No impone una respuesta cerrada: presenta la evidencia textual completa —las 58 perícopas, los dobletes, los acuerdos menores y el orden relativo— para que el lector compare los argumentos con el griego delante."),
            ("¿Qué significa que haya coincidencia verbal en griego?",
             "Que la similitud no se debe solo a recordar una misma enseñanza en arameo: coincide la elección exacta de palabras griegas raras, conjugaciones e incluso comentarios editoriales."),
        ],
        "rel": ["mesa-sinoptica", "cronologia-biblica", "manuscritos", "griego-koine"],
    },
    {
        "slug": "mesa-sinoptica",
        "corto": "Mesa sinóptica",
        "resumen": "Compara cualquier par de versos de la Nueva Voluntad lado a lado con lemas y raíces en vivo.",
        "kicker": "Comparación textual en paralelo",
        "h1": "Mesa sinóptica libre de la Nueva Voluntad",
        "h1_sub": "compara dos versos lado a lado en griego",
        "titulo": "Sinopsis de los relatos y comparación de versos en griego · BiEx",
        "desc": "Compara dos versos cualesquiera de la Nueva Voluntad lado a lado en Biblia Exacta: los lemas griegos compartidos brillan en oro y las raíces comunes en azul, en tiempo real.",
        "img": "/img/og/sinopsis.jpg",
        "ruta": "/#/sinopsis",
        "cta": "Abrir la mesa sinóptica libre",
        "cta2": ("Ver ejemplo con Efesios 2:8", "/#/sinopsis/EPH.2.8"),
        "intro": "Una sinopsis clásica suele limitarse a los tres primeros relatos. La mesa sinóptica libre de Biblia Exacta va mucho más allá: te deja enfrentar cualquier par de versos de los 27 libros en griego y en español, resaltando automáticamente en oro los lemas idénticos y en azul las palabras de la misma raíz griega.",
        "datos": [
            ("7.942 × 7.942", "pares de versos comparables"),
            ("Oro", "lemas griegos exactos compartidos"),
            ("Azul", "raíces griegas emparentadas"),
            ("En vivo", "cálculo instantáneo sin servidor"),
        ],
        "ejemplo": (
            "Cómo leer la convergencia léxica en BiEx",
            "Columna A: Mattáy [Mateo] 5:3–12  ↔  Columna B: Lουκᾶς [Lucas] 6:20–23",
            "O compara una carta con otra: ῾Hrōmαῖοι [Romanos] 3:28 ↔ Yaʿăqṓḇ [Jacobo] 2:24",
            "Ves en segundos qué palabras griegas son idénticas, cuáles cambian de tiempo o caso y dónde las traducciones habituales ocultan un eco exacto.",
        ),
        "secciones": [
            ("Sinopsis de relatos y comparación entre cartas",
             "Sirve tanto para cotejar relatos paralelos de Mattáy [Mateo], Μᾶrκος [Marcos], Lουκᾶς [Lucas] y YÔḥānā́n [Juan], como para comparar pasajes teológicos entre ῾Hrōmαῖοι [Romanos], Gαlάται [Gálatas], Ἐfέsιοι [Efesios], Κοlοssαεῖς [Colosenses] o Yaʿăqṓḇ [Jacobo]."),
            ("Oro para lemas idénticos, azul para raíces comunes",
             "Muchas traducciones al español usan palabras diferentes donde el griego usa el mismo vocablo, o usan la misma palabra española donde el griego distingue dos términos. El código de color de BiEx revela la estructura léxica real al instante."),
            ("Enlaces compartibles para estudio en grupo",
             "Cada comparación genera su propia dirección para guardar en tus notas o compartir con tu grupo de estudio y abrir exactamente el mismo paralelo."),
        ],
        "faqs": [
            ("¿Puedo comparar un verso de un relato con una carta de Pαῦlος [Pablo]?",
             "Sí. La mesa sinóptica de BiEx es completamente libre: puedes elegir cualquier capítulo y verso de los 27 libros en cada columna."),
            ("¿Qué indica el color dorado frente al azul en la mesa sinóptica?",
             "El dorado marca palabras que comparten exactamente el mismo lema griego; el azul marca términos distintos que pertenecen a la misma familia o raíz griega."),
            ("¿Funciona la comparación sin conexión a internet?",
             "Sí. El cruce de lemas y raíces se calcula localmente en tu navegador usando los datos del lector."),
        ],
        "rel": ["fuente-q", "raices-griegas", "constelacion-lexica", "traduccion-palabra-por-palabra"],
    },
    {
        "slug": "constelacion-lexica",
        "corto": "Constelación léxica",
        "resumen": "Mapa visual interactivo de familias griegas, referencias cruzadas y conexiones entre libros.",
        "kicker": "Visualización del léxico",
        "h1": "Constelación del léxico griego bíblico",
        "h1_sub": "red visual de palabras y conexiones",
        "titulo": "Constelación léxica del griego bíblico · mapa de conexiones · BiEx",
        "desc": "Visualiza cómo las familias de palabras griegas, los temas y las referencias cruzadas conectan los 27 libros de la Nueva Voluntad en la Constelación interactiva de Biblia Exacta.",
        "img": "/img/og/constelacion.jpg",
        "ruta": "/#/constelacion",
        "cta": "Entrar a la Constelación léxica",
        "cta2": ("Explorar raíces griegas", "/raices-griegas/"),
        "intro": "El vocabulario de la Nueva Voluntad no es una lista aislada de palabras: forma una red viva de ecos, temas y familias léxicas que atraviesan los 27 libros. La Constelación de Biblia Exacta convierte esa red en un mapa visual interactivo donde cada nodo te lleva directo a su ficha, su familia griega y sus versos.",
        "datos": [
            ("5.386", "lemas conectados en el corpus"),
            ("995", "familias léxicas explorables"),
            ("27 libros", "cruces visibles de principio a fin"),
            ("Táctil", "navegación fluida en móvil y escritorio"),
        ],
        "ejemplo": (
            "De una palabra a toda su órbita en segundos",
            "Elige un término clave (como χάρις, πίστις, ἀλήθεια o βασιλεία)",
            "Observa sus palabras hermanas de la misma raíz y los libros donde gravita con mayor intensidad.",
            "Toca cualquier nodo para abrir su concordancia, su familia y los pasajes exactos.",
        ),
        "secciones": [
            ("Ver patrones que una lista plana esconde",
             "Cuando lees un solo capítulo, es fácil pasar por alto que un vocablo griego raro une 1 Pέτrος [1 Pedro] con Ἐfέsιοι [Efesios] o conecta Ἀpοκάlυpsις [Revelación] con Lουκᾶς [Lucas]. La Constelación vuelve visibles esos puentes léxicos de un golpe de vista."),
            ("Integrada con tus marcadores y notas de estudio",
             "No es un gráfico decorativo desconectado del lector: cada nodo enlaza con el diccionario de raíces, la concordancia Strong y los capítulos donde aparece el término."),
            ("Pensada para mentes visuales y estudio profundo",
             "Incluye controles claros de enfoque, filtro y respeto por la preferencia del sistema de reducir animaciones, manteniendo siempre nitidez vectorial y fluidez."),
        ],
        "faqs": [
            ("¿Qué se puede descubrir en la Constelación léxica de BiEx?",
             "La cercanía entre familias de palabras griegas, su peso por libro de la Nueva Voluntad y los puentes temáticos que unen relatos, cartas y Ἀpοκάlυpsις [Revelación]."),
            ("¿Funciona bien en teléfonos móviles?",
             "Sí. Está diseñada para navegar con gestos táctiles o teclado tanto en pantallas pequeñas como en monitores de escritorio."),
            ("¿Qué pasa si prefiero una interfaz sin movimiento?",
             "BiEx respeta la configuración de «Sin animaciones» del lector y del sistema operativo para mostrar la red con calma visual."),
        ],
        "rel": ["raices-griegas", "concordancia-strong", "mesa-sinoptica", "planes-de-lectura"],
    },
    {
        "slug": "cronologia-biblica",
        "corto": "Cronología bíblica",
        "resumen": "Los 27 libros en orden histórico, 30 hitos (c. 7 a.H.D. – 70 d.H.D.) y datación temprana.",
        "kicker": "Historia y datación temprana",
        "h1": "Orden cronológico y línea del tiempo de la Nueva Voluntad",
        "h1_sub": "de c. 7 a.H.D. al año 70 d.H.D.",
        "titulo": "Orden cronológico de la Nueva Voluntad y datación temprana · BiEx",
        "desc": "Recorre la línea del tiempo de la Nueva Voluntad en Biblia Exacta: los 27 libros en orden histórico y de escritura, 30 hitos de c. 7 a.H.D. a 70 d.H.D. y el estudio sobre fechas tempranas.",
        "img": "/img/og/cronologia.jpg",
        "ruta": "/#/cronologia",
        "cta": "Abrir la línea del tiempo",
        "cta2": ("Estudio sobre las fechas antes del 70", "/#/fechas"),
        "intro": "En la mayoría de las biblias impresas, los libros no aparecen en el orden en que sucedieron ni en el orden en que se escribieron, sino agrupados por extensión. Biblia Exacta presenta los 27 libros en orden cronológico, ofrece una línea del tiempo con 30 hitos históricos y expone con rigor los argumentos de la datación anterior al año 70 d.H.D.",
        "datos": [
            ("27 libros", "en orden histórico y de escritura"),
            ("30 hitos", "de c. 7 a.H.D. a 70 d.H.D."),
            ("Año 70 d.H.D.", "clave histórica del templo"),
            ("5 bloques", "de análisis sobre datación"),
        ],
        "ejemplo": (
            "El orden que cambia la comprensión de las cartas",
            "Lουκᾶς [Lucas] abre el relato desde el anuncio del nacimiento de YÔḥānā́n; Yaʿăqṓḇ [Jacobo] y 1–2 Dsεssαlοnικεῖς [Tesalonicenses] figuran entre las cartas más tempranas.",
            "Prάc̅ṣεις [Hechos] se detiene abruptamente alrededor del año 62 d.H.D., y ʿIḇrî́m [Hebreos] habla del servicio del templo en tiempo presente.",
            "En BiEx puedes alternar entre orden cronológico, orden de escritura y orden tradicional cuando quieras.",
        ),
        "secciones": [
            ("Por qué importa leer en orden histórico",
             "Cuando lees las cartas de Pαῦlος [Pablo] en su contexto temporal —vinculadas con los capítulos de Prάc̅ṣεις [Hechos]— entiendes las tensiones reales de cada comunidad, por qué escribió 1 Κοrίndsιοι [1 Corintios] antes que ῾Hrōmαῖοι [Romanos] y cómo madura el vocabulario a lo largo de los años."),
            ("La gran evidencia del año 70 d.H.D.",
             "La destrucción de Yᵉrūshāláyim [Jerusalén] y del templo en el año 70 d.H.D. fue el acontecimiento más traumático del siglo I para el mundo judío y para los seguidores de YēshŪ́aʿ. El estudio Fechas (#/fechas) analiza por qué ningún libro de la Nueva Voluntad lo menciona como hecho pasado, contrastando también con honestidad los argumentos de la datación académica mayoritaria."),
            ("30 hitos enlazados a los capítulos y al Atlas",
             "Cada hito de la línea del tiempo se conecta con los pasajes correspondientes y con los lugares del Atlas bíblico para ubicar tiempo y espacio a la vez."),
        ],
        "faqs": [
            ("¿Por qué BiEx usa a.H.D. y d.H.D. en las fechas?",
             "Para mantener rigor histórico y coherencia editorial con el calendario y la terminología propia de Biblia Exacta en toda la obra."),
            ("¿Puedo consultar el orden tradicional de los libros si lo prefiero?",
             "Sí. Aunque BiEx ordena la Nueva Voluntad cronológicamente por defecto, la línea del tiempo permite comparar el orden cronológico, el orden de escritura y el orden tradicional."),
            ("¿Menciona BiEx también la datación académica mayoritaria?",
             "Sí. En la sección Fechas (#/fechas) se exponen con transparencia tanto los argumentos de la datación temprana anterior al año 70 d.H.D. como las razones por las que parte de la academia data varios libros más tarde."),
        ],
        "rel": ["atlas-biblico", "planes-de-lectura", "fuente-q", "manuscritos"],
    },
    {
        "slug": "ranking-traducciones",
        "corto": "Ranking de traducciones",
        "resumen": "Análisis comparativo de las 16 traducciones de la Biblia al español frente al griego.",
        "kicker": "Comparativa de ediciones",
        "h1": "Ranking de las 16 traducciones de la Biblia al español",
        "h1_sub": "evaluadas frente al texto griego",
        "titulo": "Cuál es la mejor traducción de la Biblia en español · Ranking BiEx",
        "desc": "Descubre el Ranking de BiEx: análisis de las 16 traducciones de la Biblia menos mal traducidas al español frente al griego antiguo, con criterios transparentes de fidelidad textual.",
        "img": "/img/og/ranking.jpg",
        "ruta": "/#/ranking",
        "cta": "Ver el Ranking de las 16 traducciones",
        "cta2": ("Probar la traducción BiEx", "/traduccion-palabra-por-palabra/"),
        "intro": "«¿Qué traducción de la Biblia al español es más fiel?» es una de las preguntas más buscadas por cualquier estudiante serio de la Escritura. El Ranking de BiEx evalúa 16 ediciones hispanas históricas y contemporáneas —como la Nueva Biblia Española, la Biblia de Jerusalén, la Septuaginta en Español o la Biblia del Peregrino— frente a la evidencia de los manuscritos antiguos.",
        "datos": [
            ("16", "ediciones en español evaluadas"),
            ("Manuscritos", "criterio basado en texto antiguo"),
            ("Transparente", "fortalezas y límites de cada versión"),
            ("BiEx", "alternativa palabra por palabra"),
        ],
        "ejemplo": (
            "Por qué ninguna traducción comercial sustituye mirar el griego",
            "Incluso las mejores versiones en español deben elegir una sola palabra donde el griego admite varios matices, o heredan decisiones confesionales tradicionales.",
            "El Ranking de BiEx ordena las 16 ediciones menos mal traducidas para lectura comparada y explica cuándo conviene cotejarlas con el texto griego.",
            "Abre el Ranking completo en el lector y compáralo en vivo con cualquier capítulo de BiEx.",
        ),
        "secciones": [
            ("Qué evalúa el Ranking de BiEx",
             "No califica por popularidad comercial ni por costumbre denominacional. Considera la base textual usada (manuscritos más antiguos frente a ediciones tardías), la honestidad al traducir términos teológicamente cargados, el manejo de pasajes interpolados y la fidelidad al sentido histórico del siglo I."),
            ("De la NBE a la Septuaginta en Español y otras ediciones de estudio",
             "El listado incluye ediciones de referencia como La Biblia / Nueva Biblia Española (Alonso Schökel y Mateos), la Traducción del Nuevo Mundo con Referencias (1987), la Biblia Latinoamericana, la Versión Septuaginta en Español (Fernández Marcos y Spottorno), la Nueva Biblia de Jerusalén y otras diez obras clave."),
            ("Cómo complementar tu traducción favorita con BiEx",
             "Leer con dos ventanas o contrastar una traducción fluida junto a la vista Textual de Biblia Exacta te permite detectar en segundos dónde una edición interpretó y qué dice literalmente el griego koiné."),
        ],
        "faqs": [
            ("¿Cuál es la mejor Biblia en español para estudiar con rigor?",
             "No existe una traducción comercial perfecta; por eso BiEx publica un ranking de las 16 ediciones menos mal traducidas al español y ofrece además su propia traducción palabra por palabra con el griego koiné y los manuscritos a la vista."),
            ("¿Por qué tantas traducciones famosas difieren en los mismos versos?",
             "Por tres causas principales: el manuscrito griego base que siguen, su filosofía de traducción (literal frente a equivalencia dinámica) y las tradiciones doctrinales de cada comité editorial."),
            ("¿Está BiEx incluida en el ranking como publicidad?",
             "No. El Ranking de BiEx analiza 16 traducciones ajenas existentes en español para orientar al lector con criterio propio, mientras BiEx ofrece el estudio directo sobre el griego."),
        ],
        "rel": ["traduccion-palabra-por-palabra", "manuscritos", "paralelos-antigua-voluntad", "falacias-logicas"],
    },
    {
        "slug": "planes-de-lectura",
        "corto": "Planes y lector sin conexión",
        "resumen": "6 planes cronológicos (30, 40, 60, 90 días y 1 año), modo Contemplar, audio ambiente y offline.",
        "kicker": "Hábito de lectura diaria",
        "h1": "Planes de lectura bíblica y lector sin conexión",
        "h1_sub": "6 recorridos gratis y sin anuncios",
        "titulo": "Planes de lectura de la Nueva Voluntad y app sin conexión · BiEx",
        "desc": "Elige entre 6 planes de lectura cronológicos (30 días, 40 días, 60 días, 90 días o 1 año) en Biblia Exacta: gratis, sin anuncios, 100 % sin conexión, con modo Contemplar y paisajes sonoros.",
        "img": "/img/og/planes.jpg",
        "ruta": "/#/planes",
        "cta": "Elegir un plan de lectura",
        "cta2": ("Instalar la app sin conexión", "/#/app"),
        "intro": "Leer la Nueva Voluntad entera en orden cronológico cambia por completo la percepción de la historia. Biblia Exacta incluye 6 planes gratuitos —desde un plan intenso de 30 días hasta un capítulo diario cinco días por semana durante un año— con avance guardado, instalación como aplicación sin conexión, modo Contemplar y paisajes sonoros inmersivos.",
        "datos": [
            ("6 planes", "30, 40, 60, 90 días y 1 año"),
            ("260 caps.", "en orden histórico o de escritura"),
            ("100 % offline", "instálala como app sin internet"),
            ("0 anuncios", "lectura limpia y sin distracciones"),
        ],
        "ejemplo": (
            "Los 6 planes listos para empezar hoy",
            "· Un año con la Nueva Voluntad (260 capítulos, 5 por semana)  · Nueva Voluntad en 90 días (orden cronológico o de escritura)",
            "· Los 4 relatos de la vida de YēshŪ́aʿ en 40 días  · Las cartas en orden de escritura en 60 días  · Lectura intensa en 30 días",
            "Cada capítulo marcado suma también a tu avance real en Escudriña si eliges activar el juego.",
        ),
        "secciones": [
            ("Ritmo realista sin culpa ni suscripciones",
             "Tu avance se guarda localmente en tu dispositivo (y se sincroniza si entras en Escudriña) sin pedir correo electrónico, tarjeta ni suscripción. Puedes pausar, retomar o combinar planes a tu propio ritmo."),
            ("Instala Biblia Exacta como aplicación 100 % sin conexión",
             "Desde la sección Aplicación (#/app) puedes instalar BiEx en Android, iPhone, Windows, macOS o Linux y descargar en un toque los 27 libros, el léxico griego, el Atlas y los manuscritos para estudiar en vuelos, viajes o lugares sin cobertura."),
            ("Modo Contemplar, paisajes sonoros y exportación a Obsidian",
             "Para sesiones de lectura serena, BiEx incluye el modo Contemplar (enfoque absoluto en el verso con tiempo estimado de lectura), paisajes sonoros generados en vivo a volumen suave, tema Oscuro y Pergamino, tipografías cuidadas y exportación de notas y pasajes a Markdown compatible con Obsidian."),
        ],
        "faqs": [
            ("¿Cuál es el mejor plan para empezar a leer la Nueva Voluntad?",
             "Si prefieres un ritmo sereno de unos minutos al día, «Un año con la Nueva Voluntad» propone un capítulo diario cinco días a la semana en orden cronológico. Si quieres una panorámica rápida de la vida de YēshŪ́aʿ, empieza por el plan de 40 días."),
            ("¿Necesito descargar BiEx desde una tienda de aplicaciones?",
             "No es obligatorio: es una aplicación web instalable (PWA). Desde el navegador de tu teléfono o computador la añades a la pantalla de inicio y queda funcionando como aplicación nativa sin conexión."),
            ("¿Puedo exportar mis notas de lectura?",
             "Sí. Tus marcadores y notas pueden respaldarse y exportarse en formato Markdown (.md) listo para Obsidian o cualquier editor de texto plano."),
        ],
        "rel": ["cronologia-biblica", "atlas-biblico", "traduccion-palabra-por-palabra", "concordancia-strong"],
    },
    {
        "slug": "paralelos-antigua-voluntad",
        "corto": "Paralelos y Qumrā́n",
        "resumen": "Texto Masorético, Septuaginta (LXX), Pentateuco Samaritano, 262 rollos de Qumrā́n y Jünemann.",
        "kicker": "Antigua Voluntad en paralelo",
        "h1": "Textos en paralelo de la Antigua Voluntad",
        "h1_sub": "Masorético, Septuaginta y rollos de Qumrā́n",
        "titulo": "Texto Masorético, Septuaginta y rollos de Qumrā́n en paralelo · BiEx",
        "desc": "Compara verso por verso el Texto Masorético hebreo, la Septuaginta griega (LXX), el Pentateuco Samaritano, 262 rollos de Qumrā́n (Mar Muerto) y Jünemann en español en BiEx.",
        "img": "/img/og/paralelos.jpg",
        "ruta": "/#/paralelos",
        "cta": "Abrir Textos en paralelo",
        "cta2": ("Explorar manuscritos de la Nueva Voluntad", "/manuscritos/"),
        "intro": "Cuando los autores de la Nueva Voluntad citan la Antigua Voluntad, muchas veces sus palabras coinciden con la Septuaginta griega (LXX) o con lecturas halladas en los rollos de Qumrā́n antes que con el Texto Masorético medieval. La mesa de paralelos de BiEx reúne estas grandes tradiciones textuales verso por verso junto a la traducción de Jünemann al español.",
        "datos": [
            ("262", "rollos de Qumrā́n catalogados"),
            ("LXX", "Septuaginta griega verso a verso"),
            ("TM", "Texto Masorético hebreo"),
            ("SP", "Pentateuco Samaritano y Jünemann"),
        ],
        "ejemplo": (
            "Por qué comparar las cuatro ramas textuales cambia tu estudio",
            "En numerosos pasajes de Deuteronomio, Salmos, Isaías o Jeremías, los fragmentos del Mar Muerto (s. III a.H.D. – s. I d.H.D.) confirman lecturas de la Septuaginta que difieren del Texto Masorético posterior.",
            "Ver el hebreo masorético, el griego de la LXX, los declarantes de Qumrā́n y el español de Jünemann en una misma vista ahorra horas de búsqueda.",
            "Herramienta gratuita en crecimiento continuo, abierta a cualquier estudiante en español.",
        ),
        "secciones": [
            ("Texto Masorético frente a la Septuaginta (LXX)",
             "La mayoría de las biblias modernas traducen la Antigua Voluntad casi exclusivamente del Texto Masorético (cuyos códices completos son de alrededor del año 1000 d.H.D.), mientras que la Septuaginta griega se tradujo en Alejandría entre los siglos III y II a.H.D. y fue la Escritura más citada por la Nueva Voluntad."),
            ("262 rollos bíblicos de Qumrā́n (Mar Muerto)",
             "El hallazgo de las cuevas de Qumrā́n retrocedió mil años nuestro acceso físico al texto hebreo. BiEx cataloga 262 rollos y muestra dónde coinciden con la tradición masorética, dónde respaldan a la Septuaginta y dónde coinciden con el Pentateuco Samaritano."),
            ("Traducciones de referencia y claves Strong",
             "Para que cualquier lector hispanohablante pueda seguir el cotejo sin dominar hebreo ni griego, la sección incorpora la Septuaginta en español de Guillermo Jünemann, adaptada por BiEx, y soporte de referencias léxicas."),
        ],
        "faqs": [
            ("¿Qué diferencia hay entre el Texto Masorético y la Septuaginta?",
             "El Texto Masorético es la tradición hebrea vocalizada en la Edad Media por los masoretas; la Septuaginta (LXX) es la traducción judía al griego realizada antes del siglo I d.H.D. a partir de manuscritos hebreos más antiguos que a veces presentaban variantes significativas."),
            ("¿Por qué son tan importantes los rollos de Qumrā́n?",
             "Porque fueron copiados entre los siglos III a.H.D. y I d.H.D., demostrando que en tiempos de YēshŪ́aʿ coexistían distintas familias textuales del texto hebreo."),
            ("¿Quién fue Guillermo Jünemann?",
             "Fue el primer traductor de la Biblia completa al español en América, cuya versión de la Antigua Voluntad sigue directamente el texto griego de la Septuaginta."),
        ],
        "rel": ["manuscritos", "apocrifos-y-gnosticos", "ranking-traducciones", "griego-koine"],
    },
    {
        "slug": "apocrifos-y-gnosticos",
        "corto": "Apócrifos y gnósticos",
        "resumen": "Catálogo de 114 obras antiguas en 7 categorías con fechas aproximadas y manuscritos.",
        "kicker": "Biblioteca histórica fuera del canon",
        "h1": "Biblioteca de literatura apócrifa y gnóstica",
        "h1_sub": "114 obras antiguas en 7 categorías",
        "titulo": "Libros apócrifos y gnósticos · catálogo de 114 obras y fechas · BiEx",
        "desc": "Consulta la biblioteca histórica de Biblia Exacta: 114 obras apócrifas, pseudoepígrafes y gnósticas en 7 categorías, con nombre, fecha aproximada, manuscritos y contexto histórico.",
        "img": "/img/og/apocrifos.jpg",
        "ruta": "/#/apocrifos",
        "cta": "Explorar la biblioteca de 114 obras",
        "cta2": ("Ver manuscritos de la Nueva Voluntad", "/manuscritos/"),
        "intro": "Alrededor de la Antigua y la Nueva Voluntad circuló una vasta literatura judía del Segundo Templo y escritos tempranos que quedaron fuera del canon: desde 1 Henoc (citado en Yᵉhūḏā́h [Judas]) hasta la Didaché, los escritos de Nag Hammadi o los relatos de infancia tardíos. La biblioteca de BiEx cataloga 114 obras en 7 categorías con rigor histórico y sin sensacionalismo.",
        "datos": [
            ("114", "obras antiguas catalogadas"),
            ("7", "categorías históricas claras"),
            ("Fechas", "horquilla aproximada y debate"),
            ("Manuscritos", "lengua y declarantes conservados"),
        ],
        "ejemplo": (
            "Distinguir fechas y géneros evita mitos populares",
            "No es lo mismo 1 Henoc o Jubileos (siglos III–II a.H.D., leídos en Qumrā́n) que un relato gnóstico copto del siglo II–IV d.H.D.",
            "Cada ficha señala su categoría, su datación aproximada, los manuscritos conocidos y en qué lengua se conserva.",
            "Sección en construcción transparente: los textos base en su lengua conservada se van incorporando de forma progresiva.",
        ),
        "secciones": [
            ("7 categorías para orientarte sin confusión",
             "En internet suelen mezclarse libros deuterocanónicos, pseudoepígrafes del Segundo Templo, escritos apostólicos tempranos y tratados gnósticos tardíos como si fueran lo mismo. BiEx los separa en 7 familias claras para entender el origen y propósito de cada escrito."),
            ("Por qué conocer esta literatura ilumina la Nueva Voluntad",
             "Los autores del siglo I compartían referencias culturales y expresiones con obras de su época —como 1 Henoc, las Voluntades de los doce patriarcas o los Rollos del Mar Muerto—. Conocer ese trasfondo evita malentendidos anacrónicos."),
            ("Criterio histórico sin teorías conspirativas",
             "Cada entrada indica las fechas aproximadas y aclara qué puntos siguen abiertos en la investigación, presentando la evidencia de los manuscritos reales en lugar de rumores virales."),
        ],
        "faqs": [
            ("¿Por qué BiEx incluye un catálogo de obras apócrifas y gnósticas?",
             "Con fin estrictamente histórico y de estudio: conocer qué textos circularon antes y después del siglo I ayuda a distinguir el trasfondo cultural real de la Nueva Voluntad y a responder preguntas frecuentes con datos verificables."),
            ("¿Todas las obras apócrifas son igual de antiguas que la Nueva Voluntad?",
             "No. Algunas obras judías (como 1 Henoc o Tobit) son anteriores a la Nueva Voluntad, mientras que muchos escritos gnósticos y relatos tardíos se redactaron entre los siglos II y V d.H.D."),
            ("¿Qué significa que la biblioteca esté en construcción?",
             "Que las 114 fichas con nombre, categoría, fecha aproximada y manuscritos ya están disponibles, y los textos base en su lengua conservada se añaden progresivamente."),
        ],
        "rel": ["paralelos-antigua-voluntad", "manuscritos", "cronologia-biblica", "falacias-logicas"],
    },
    {
        "slug": "falacias-logicas",
        "corto": "Falacias lógicas",
        "resumen": "16 falacias lógicas en el debate bíblico explicadas con ejemplos claros y ética de diálogo.",
        "kicker": "Pensamiento crítico y altura",
        "h1": "16 falacias lógicas al estudiar y conversar la Biblia",
        "h1_sub": "guía práctica para dialogar con rigor",
        "titulo": "16 falacias lógicas en el debate bíblico · guía práctica · BiEx",
        "desc": "Aprende a reconocer 16 falacias lógicas frecuentes al hablar de la Escritura —texto sin contexto, raíz aislada, hombre de paja, anacronismo y más— en la guía de Biblia Exacta.",
        "img": "/img/og/estudios.jpg",
        "ruta": "/#/falacias",
        "cta": "Leer las 16 falacias lógicas",
        "cta2": ("Ver los 12 datos textuales", "/#/datos"),
        "intro": "Estudiar el texto griego con exactitud sirve de poco si luego razonamos mal o convertimos el estudio en contienda. La guía de falacias de Biblia Exacta reúne 16 errores de razonamiento muy frecuentes en debates bíblicos —con ejemplos concretos y principios de ética para conversar con serenidad y honestidad intelectual.",
        "datos": [
            ("16", "falacias explicadas paso a paso"),
            ("Ejemplos", "casos reales del estudio bíblico"),
            ("Ética", "reglas para conversar sin contiendas"),
            ("Gratis", "acceso directo sin registro"),
        ],
        "ejemplo": (
            "Algunas de las 16 falacias tratadas en BiEx",
            "· Texto sin contexto  · La falacia de la raíz aislada  · El anacronismo  · El hombre de paja",
            "· La falsa disyuntiva  · El razonamiento circular  · La apelación a la mayoría o a la tradición  · Elegir solo lo que conviene",
            "Cada una explica en qué consiste, cómo detectarla a tiempo (incluso en uno mismo) y cómo responder con claridad sin atacar a la persona.",
        ),
        "secciones": [
            ("Falacias específicas del estudio bíblico y lingüístico",
             "Además de falacias clásicas como el ataque a la persona (ad hominem), el hombre de paja o envenenar el pozo, BiEx dedica atención especial a trampas propias de la interpretación textual: sacar un verso de su contexto, proyectar conceptos modernos sobre el siglo I (anacronismo) o forzar significados mediante la falacia de la raíz aislada."),
            ("No es un arma para ganar discusiones",
             "La guía abre con una ética de conversación: señalar una falacia con arrogancia cierra oídos. Su propósito es aprender a examinarnos primero a nosotros mismos, preguntar con respeto y buscar la verdad por encima de tener la razón."),
            ("Parte de la serie Estudios BiEx",
             "Junto a las 16 falacias, la sección Estudios reúne 12 datos esenciales sobre manuscritos y transmisión (#/datos) y el análisis histórico sobre la datación temprana anterior al año 70 d.H.D. (#/fechas)."),
        ],
        "faqs": [
            ("¿Qué es la falacia de la raíz aislada en el estudio del griego?",
             "Consiste en suponer que el significado real de una palabra en un verso es simplemente la suma literal de sus partes antiguas o su etimología remota, ignorando cómo la usaban realmente los hablantes del siglo I."),
            ("¿Qué es el anacronismo al interpretar la Escritura?",
             "Leer una palabra o costumbre del siglo I con el significado que adquirió siglos después en nuestra cultura moderna."),
            ("¿Sirve esta guía para grupos de estudio o comunidad?",
             "Sí. Muchos lectores la usan como acuerdo común antes de debatir pasajes difíciles para mantener el diálogo respetuoso, centrado en la evidencia y libre de ataques personales."),
        ],
        "rel": ["raices-griegas", "ranking-traducciones", "manuscritos", "cronologia-biblica"],
    },
]

PILAR_POR_SLUG = {p["slug"]: p for p in PILARES}


def bloque_pilares(slugs, titulo_bloque="Sigue explorando Biblia Exacta"):
    items = []
    for sl in slugs:
        p = PILAR_POR_SLUG[sl]
        items.append(
            '<li><a href="/' + sl + '/"><b>' + e(p["corto"]) + '</b><small>' + e(p["resumen"]) + '</small></a></li>'
        )
    return '<section aria-label="' + e(titulo_bloque) + '"><h2 class="b-h2">' + e(titulo_bloque) + '</h2><ul class="b-pilares">' + "".join(items) + '</ul></section>\n'


def bloque_faqs(faqs):
    items = "".join(
        '<details class="b-faq"><summary>' + e(q) + '</summary><p>' + e(a) + '</p></details>\n'
        for q, a in faqs
    )
    return '<section aria-label="Preguntas frecuentes"><h2 class="b-h2">Preguntas frecuentes</h2>\n' + items + '</section>\n'


urls = [
    (SITIO + "/", "daily", "1.0"),
    (SITIO + "/biblia/", "weekly", "0.9"),
    (SITIO + "/escudrina/", "weekly", "0.85"),
    (SITIO + "/comunidad/", "weekly", "0.85"),
]

# --- 1) Los 15 pilares SEO estáticos
for p in PILARES:
    sl = p["slug"]
    url = SITIO + "/" + sl + "/"
    ld = {
        "@context": "https://schema.org",
        "@graph": [
            ORG,
            WEB,
            migas(("Biblia Exacta", SITIO + "/"), (p["corto"], url)),
            {
                "@type": "Article",
                "@id": url + "#articulo",
                "mainEntityOfPage": {"@type": "WebPage", "@id": url},
                "headline": p["h1"],
                "description": p["desc"],
                "inLanguage": "es",
                "image": SITIO + p["img"],
                "datePublished": "2026-12-01",
                "dateModified": HOY,
                "author": {"@id": SITIO + "/#org"},
                "publisher": {"@id": SITIO + "/#org"},
                "isPartOf": {"@id": SITIO + "/#web"},
            },
            faq_ld(p["faqs"]),
        ],
    }
    datos_html = '<ul class="b-datos">' + "".join(
        '<li><strong>' + e(num) + '</strong><span>' + e(et) + '</span></li>' for num, et in p["datos"]
    ) + '</ul>\n'
    ej_eti, ej_gr, ej_tr, ej_es = p["ejemplo"]
    ej_html = (
        '<aside class="b-ejemplo" aria-label="' + e(ej_eti) + '">'
        '<span class="b-ej-eti">' + e(ej_eti) + '</span>'
        '<p class="b-ej-gr">' + e(ej_gr) + '</p>'
        '<p class="b-ej-tr">' + e(ej_tr) + '</p>'
        '<p class="b-ej-es">' + e(ej_es) + '</p>'
        '</aside>\n'
    )
    secs_html = "".join(
        '<section class="b-sec"><h2 class="b-h2">' + e(t) + '</h2><p>' + e(txt) + '</p></section>\n'
        for t, txt in p["secciones"]
    )
    cta2_txt, cta2_href = p["cta2"]
    cuerpo = (
        '<main class="b-hoja">\n'
        '<nav class="b-migas" aria-label="Ruta"><a href="/">Biblia Exacta</a><span>›</span>' + e(p["corto"]) + '</nav>\n'
        '<p class="b-kicker">' + e(p["kicker"]) + '</p>\n'
        '<h1><span class="b-t">' + e(p["h1"]) + '</span> <span class="b-tn">' + e(p["h1_sub"]) + '</span></h1>\n'
        '<p class="b-intro">' + e(p["intro"]) + '</p>\n'
        '<p class="b-accion"><a class="b-btn" href="' + e(p["ruta"]) + '">' + e(p["cta"]) + '</a> '
        '<a class="b-btn b-btn2" href="' + e(cta2_href) + '">' + e(cta2_txt) + '</a></p>\n'
        + datos_html
        + ej_html
        + secs_html
        + bloque_faqs(p["faqs"])
        + bloque_pilares(p["rel"])
        + '</main>\n'
    )
    d = os.path.join(R, sl)
    os.makedirs(d, exist_ok=True)
    escribir(os.path.join(d, "index.html"), 
        cab(p["titulo"], p["desc"], url, ld, img=p["img"], img_alt=p["h1"] + " · Biblia Exacta") + cuerpo + PIE
    )
    urls.append((url, "weekly", "0.85"))

# --- 2) Escudriña · El Códice Viviente (landing indexable, sin noindex ni redirección forzada)
esc_url = SITIO + "/escudrina/"
esc_faqs = [
    ("¿Qué es Escudriña · El Códice Viviente?",
     "Es el juego de estudio bíblico integrado en Biblia Exacta (BiEx): cada verso que lees de verdad suma experiencia, desbloquea hallazgos, alimenta misiones diarias y hace crecer tu árbol de la siembra."),
    ("¿Escudriña tiene pagos, anuncios o ventajas compradas?",
     "No. Es gratuito, sin publicidad y nada en el juego se compra con dinero. El avance refleja únicamente lectura real, constancia y estudio."),
    ("¿Qué son los doce cantos [bloques] del fundamento?",
     "Son doce hallazgos emblemáticos que se descubren al escudriñar de verdad la Nueva Voluntad, acompañados de lauros, ligas semanales, salas de lectura en compañía, El Coloso de la Tradición y Ajedrez bíblico."),
]
esc_ld = {
    "@context": "https://schema.org",
    "@graph": [
        ORG,
        WEB,
        migas(("Biblia Exacta", SITIO + "/"), ("Escudriña · El Códice Viviente", esc_url)),
        {
            "@type": ["WebApplication", "VideoGame"],
            "@id": esc_url + "#app",
            "name": "Escudriña · El Códice Viviente",
            "url": esc_url,
            "applicationCategory": "EducationalApplication",
            "operatingSystem": "Web",
            "inLanguage": "es",
            "isAccessibleForFree": True,
            "image": SITIO + "/escudrina/og.jpg",
            "description": "El juego de Biblia Exacta: cada verso que lees de verdad cuenta. Misiones diarias a tu ritmo, los doce cantos [bloques] del fundamento, ligas, compañías y lectura en vivo. Gratis y sin anuncios.",
            "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"},
            "publisher": {"@id": SITIO + "/#org"},
        },
        faq_ld(esc_faqs),
    ],
}
esc_secs = [
    ("Cada verso que lees de verdad cuenta",
     "Escudriña no premia clics vacíos: reconoce tu lectura real sobre los 27 libros de la Nueva Voluntad. Al avanzar completas misiones diarias pequeñas, respondes preguntas sobre lo leído y descubres hallazgos raros en tu Tesoro."),
    ("Los doce cantos [bloques], el árbol y los desafíos",
     "Reúne los doce cantos [bloques] del fundamento, haz crecer el árbol de la siembra con quienes invitas a estudiar, enfréntate a las figuras de Ajedrez bíblico y únete a toda la comunidad en las incursiones de El Coloso de la Tradición."),
    ("Lee en compañía y forma tu grupo",
     "Abre una sala de lectura compartida para recorrer el mismo capítulo en vivo con otras personas, forma una compañía con tus amigos o tu familia con metas semanales y participa en clasificaciones por ciudad, región, país y continente."),
    ("Privacidad, respeto y cero pagos",
     "No pide correo, teléfono ni nombre real, no tiene anuncios y nada se compra con dinero. Puedes borrar tu cuenta y tus datos al instante desde la misma aplicación."),
]
esc_html = (
    cab(
        "Escudriña · El Códice Viviente · el juego de Biblia Exacta (BiEx)",
        "Cada verso que lees de verdad cuenta: misiones diarias, los doce cantos [bloques] del fundamento, Ajedrez bíblico, ligas, compañías y lectura en vivo. Gratis y sin anuncios.",
        esc_url,
        esc_ld,
        img="/escudrina/og.jpg",
        img_alt="Escudriña, El Códice Viviente: el juego de Biblia Exacta",
        og_type="website",
    )
    + '<main class="b-hoja">\n'
    '<nav class="b-migas" aria-label="Ruta"><a href="/">Biblia Exacta</a><span>›</span>Escudriña</nav>\n'
    '<p class="b-kicker">El juego de estudio de Biblia Exacta</p>\n'
    '<h1><span class="b-t">Escudriña</span> <span class="b-tn">El Códice Viviente</span></h1>\n'
    '<p class="b-intro">Cada verso que lees de verdad cuenta: misiones a tu ritmo, los doce cantos [bloques] del fundamento, Ajedrez bíblico, El Coloso de la Tradición, compañías y lectura en vivo. Gratis y sin anuncios.</p>\n'
    '<p class="b-accion"><a class="b-btn" href="/#/escudrina">Entrar a Escudriña</a> '
    '<a class="b-btn b-btn2" href="/comunidad/">Conocer la comunidad</a></p>\n'
    '<ul class="b-datos">'
    '<li><strong>12</strong><span>cantos [bloques] del fundamento</span></li>'
    '<li><strong>1.440</strong><span>emblemas de Primicias</span></li>'
    '<li><strong>En vivo</strong><span>salas de lectura compartida</span></li>'
    '<li><strong>0 anuncios</strong><span>nada se compra con dinero</span></li>'
    '</ul>\n'
    + "".join('<section class="b-sec"><h2 class="b-h2">' + e(t) + '</h2><p>' + e(p) + '</p></section>\n' for t, p in esc_secs)
    + bloque_faqs(esc_faqs)
    + bloque_pilares([p["slug"] for p in PILARES], "Las 15 herramientas de estudio de Biblia Exacta")
    + '</main>\n'
    + PIE
)
os.makedirs(os.path.join(R, "escudrina"), exist_ok=True)
escribir(os.path.join(R, "escudrina", "index.html"), esc_html)

# --- 3) Comunidad de estudio (AB2)
com_url = SITIO + "/comunidad/"
com_ld = {
    "@context": "https://schema.org",
    "@graph": [
        ORG,
        WEB,
        migas(("Biblia Exacta", SITIO + "/"), ("Comunidad de estudio", com_url)),
        {"@type": "WebPage", "@id": com_url, "url": com_url, "name": "Comunidad de estudio bíblico · Biblia Exacta (BiEx)", "inLanguage": "es", "isPartOf": {"@id": SITIO + "/#web"}, "publisher": {"@id": SITIO + "/#org"}},
    ],
}
com_sec = [
    ("Lee en compañía", "Abre una sala de lectura y lee el mismo capítulo con otras personas en vivo: ves quién está leyendo y avanzan juntos, verso a verso."),
    ("Forma tu compañía", "Reúne a tus amigos, tu familia o tu grupo de estudio en una compañía: una meta común cada semana y la alegría de lograrla juntos."),
    ("Conoce personas que escudriñan", "En Escudriña te encuentras con lectores de tu ciudad, tu país y el mundo que estudian la Biblia en serio. Clasificaciones por ciudad, departamento o estado, país y continente."),
    ("Aprende de verdad", "Cada verso que lees cuenta: misiones pequeñas cada día, preguntas sobre lo leído, hallazgos y un árbol que crece con tu siembra. Nada se compra con dinero."),
    ("Con respeto", "Una comunidad para estudiar con altura: sin datos personales a la vista, con reportes y revisión del equipo. Las conversaciones se cuidan para que todos se sientan en casa."),
]
com_cuerpo = "".join('<section class="b-sec"><h2 class="b-h2">' + e(t) + '</h2><p>' + e(p) + '</p></section>\n' for t, p in com_sec)
com_h = (
    cab(
        "Comunidad de estudio bíblico · conoce personas que escudriñan la Biblia · BiEx",
        "Únete a la comunidad de estudio de Biblia Exacta (BiEx): lee en compañía, forma tu grupo y conoce personas que estudian la Biblia en serio, palabra por palabra desde el griego.",
        com_url,
        com_ld,
        img="/img/og/juntos.jpg",
        img_alt="Comunidad de estudio bíblico de Biblia Exacta",
    )
    + '<main class="b-hoja">\n'
    '<nav class="b-migas" aria-label="Ruta"><a href="/">Biblia Exacta</a><span>›</span>Comunidad de estudio</nav>\n'
    '<h1><span class="b-t">Comunidad de estudio</span> <span class="b-tn">conoce personas que escudriñan la Biblia</span></h1>\n'
    '<p class="b-intro">Biblia Exacta (BiEx) no es solo una traducción palabra por palabra desde el griego: es un lugar para estudiar la Escritura con otras personas que también buscan entenderla a fondo.</p>\n'
    '<p class="b-accion"><a class="b-btn" href="/#/escudrina">Entrar a Escudriña</a> <a class="b-btn b-btn2" href="/biblia/">Leer la Nueva Voluntad</a></p>\n'
    + com_cuerpo
    + bloque_pilares([p["slug"] for p in PILARES], "Explora las 15 herramientas de estudio de BiEx")
    + '</main>\n'
    + PIE
)
os.makedirs(os.path.join(R, "comunidad"), exist_ok=True)
escribir(os.path.join(R, "comunidad", "index.html"), com_h)

# --- 4) Cada capítulo de /biblia/
def desc_capitulo(b, cap, vs):
    """Lo que Google muestra del capítulo: cómo va su traducción, cuántos versos trae y con qué palabras empieza (en la Lectura)."""
    por = {}
    for x in vs:
        por[x.get("n")] = por.get(x.get("n"), 0) + 1
    ref = b["n"] + " " + str(cap)
    total = str(len(vs)) + (" verso" if len(vs) == 1 else " versos")
    if len(por) == 1:
        est = VERSOS.estado(vs[0].get("n"), escala)
        pre = (est + ". " if est else "") + ref + ", del griego palabra por palabra, en " + total + ". "
    else:
        partes = [str(k) + " " + {"base": "de texto base, sin revisar"}.get(n, VERSOS.estado(n, escala)[:1].lower() + VERSOS.estado(n, escala)[1:]) for n, k in sorted(por.items(), key=lambda x: (x[0] == "base", -x[1]))]
        pre = ref + ", del griego palabra por palabra, en " + total + " (" + ", ".join(partes[:-1]) + " y " + partes[-1] + "). "
    ini = VERSOS.plano(VERSOS.tramos_verso(vs[0]))
    if len(ini) < 70 and len(vs) > 1:
        ini += " " + VERSOS.plano(VERSOS.tramos_verso(vs[1]))
    return pre + "Empieza así: " + VERSOS.cortar(ini, max(60, 200 - len(pre)))


pares = [(c, k + 1) for c in orden for k in range(len(libros[c]["caps"]))]
for idx, (c, cap) in enumerate(pares):
    b = libros[c]
    vs = b["caps"][str(cap)]
    s = SLUG[c]
    url = SITIO + "/biblia/" + s + "/" + str(cap) + "/"
    titulo = b["n"] + " " + str(cap) + " · " + b["t"] + " · Biblia Exacta (BiEx)"
    desc = desc_capitulo(b, cap, vs)
    ld = {
        "@context": "https://schema.org",
        "@graph": [
            ORG,
            migas(("Biblia Exacta", SITIO + "/"), ("La Nueva Voluntad", SITIO + "/biblia/"), (nombre(b), SITIO + "/biblia/" + s + "/"), (b["n"] + " " + str(cap), url)),
            {
                "@type": "Chapter",
                "@id": url + "#cap",
                "mainEntityOfPage": {"@type": "WebPage", "@id": url},
                "url": url,
                "name": b["n"] + " " + str(cap) + " (" + b["t"] + ")",
                "position": cap,
                "inLanguage": "es",
                "isPartOf": {"@type": "Book", "@id": SITIO + "/biblia/" + s + "/#libro", "name": nombre(b), "url": SITIO + "/biblia/" + s + "/"},
                "publisher": {"@id": SITIO + "/#org"},
            },
        ],
    }
    ant = pares[idx - 1] if idx > 0 else None
    sig = pares[idx + 1] if idx + 1 < len(pares) else None
    enl = lambda p: "/biblia/" + SLUG[p[0]] + "/" + str(p[1]) + "/"
    cuerpo = "".join(
        '<p class="b-v" id="v' + str(x["v"]) + '"><a class="b-n" href="/#/' + c + "/" + str(cap) + "/l/" + str(x["v"]) + '" aria-label="Verso ' + str(x["v"]) + ' en el lector">' + str(x["v"]) + "</a> " + texto_verso(x) + "</p>\n"
        for x in vs
    )
    nc = [(x["v"], n["t"]) for x in vs for n in x.get("nc") or []]
    notas = '<section class="b-sec"><h2 class="b-h2">Notas críticas</h2>\n' + "".join(
        '<p><a href="#v' + str(v) + '">' + str(cap) + ":" + str(v) + "</a> · " + e(t) + "</p>\n" for v, t in nc) + "</section>\n" if nc else ""
    h = (
        cab(titulo, desc, url, ld, img="/img/og/lectura.jpg", img_alt=b["n"] + " " + str(cap) + " en Biblia Exacta")
        + '<main class="b-hoja">\n<nav class="b-migas" aria-label="Ruta"><a href="/biblia/">La Nueva Voluntad</a><span>›</span><a href="/biblia/' + s + '/">' + e(nombre(b)) + '</a><span>›</span>Capítulo ' + str(cap) + '</nav>\n'
        '<h1><span class="b-t">' + e(b["t"]) + '</span> <span class="b-tn">«' + e(b["n"]) + '»</span> <span class="b-cap">' + str(cap) + '</span></h1>\n'
        '<p class="b-intro">Traducción de BiEx – Biblia Exacta ©™ desde el griego, palabra por palabra (vista Lectura). En el lector: la vista Textual en el orden del griego, el análisis de cada palabra, los manuscritos más antiguos y las referencias cruzadas.</p>\n'
        '<p class="b-accion"><a class="b-btn" href="/#/' + c + '/' + str(cap) + '">Leer con el análisis de cada palabra</a> '
        '<a class="b-btn b-btn2" href="/#/' + c + '/' + str(cap) + '/a">Ver análisis griego</a></p>\n'
        '<div class="b-texto">\n' + cuerpo + '</div>\n'
        + notas +
        '<p class="b-intro">Cada verso en su propia página: ' + " · ".join('<a href="' + str(x["v"]) + '/">' + str(cap) + ":" + str(x["v"]) + "</a>" for x in vs) + '</p>\n'
        '<nav class="b-sigue" aria-label="Capítulos">'
        + ('<a rel="prev" href="' + enl(ant) + '">‹ ' + e(libros[ant[0]]["n"]) + ' ' + str(ant[1]) + '</a>' if ant else '<span></span>')
        + '<a href="/biblia/' + s + '/">Capítulos</a>'
        + ('<a rel="next" href="' + enl(sig) + '">' + e(libros[sig[0]]["n"]) + ' ' + str(sig[1]) + ' ›</a>' if sig else '<span></span>')
        + '</nav>\n</main>\n'
        + PIE
    )
    d = os.path.join(R, "biblia", s, str(cap))
    os.makedirs(d, exist_ok=True)
    escribir(os.path.join(d, "index.html"), h)
    urls.append((url, "weekly", "0.7"))

# --- 5) Cada libro de /biblia/
for c in orden:
    b = libros[c]
    s = SLUG[c]
    url = SITIO + "/biblia/" + s + "/"
    n = len(b["caps"])
    titulo = b["n"] + " (" + b["t"] + ") · Biblia Exacta (BiEx) · del griego, palabra por palabra"
    desc = b["n"] + " en la Biblia Exacta (BiEx): " + str(n) + (" capítulo" if n == 1 else " capítulos") + " traducidos del griego al español palabra por palabra, con el análisis morfológico de cada palabra."
    ld = {
        "@context": "https://schema.org",
        "@graph": [
            ORG,
            migas(("Biblia Exacta", SITIO + "/"), ("La Nueva Voluntad", SITIO + "/biblia/"), (nombre(b), url)),
            {
                "@type": "Book",
                "@id": url + "#libro",
                "mainEntityOfPage": {"@type": "WebPage", "@id": url},
                "url": url,
                "name": nombre(b),
                "alternateName": b["n"],
                "inLanguage": "es",
                "isPartOf": {"@id": SITIO + "/#web"},
                "publisher": {"@id": SITIO + "/#org"},
            },
        ],
    }
    caps = "".join('<li><a href="' + str(k) + '/">' + str(k) + '</a></li>' for k in range(1, n + 1))
    h = (
        cab(titulo, desc, url, ld, img="/img/og/lectura.jpg", img_alt=nombre(b) + " · Biblia Exacta")
        + '<main class="b-hoja">\n<nav class="b-migas" aria-label="Ruta"><a href="/biblia/">La Nueva Voluntad</a><span>›</span>' + e(nombre(b)) + '</nav>\n'
        '<h1><span class="b-t">' + e(b["t"]) + '</span> <span class="b-tn">«' + e(b["n"]) + '»</span></h1>\n'
        '<p class="b-intro">' + e(desc) + '</p>\n'
        '<p class="b-accion"><a class="b-btn" href="/#/' + c + '/1">Abrir ' + e(b["n"]) + ' en el lector</a> '
        '<a class="b-btn b-btn2" href="/#/' + c + '/1/a">Analizar en griego</a></p>\n'
        '<h2 class="b-h2">Capítulos</h2>\n<ol class="b-caps">' + caps + '</ol>\n</main>\n'
        + PIE
    )
    d = os.path.join(R, "biblia", s)
    os.makedirs(d, exist_ok=True)
    escribir(os.path.join(d, "index.html"), h)
    urls.append((url, "weekly", "0.8"))

# --- 6) Índice /biblia/ (los 27 libros + los 15 pilares)
bib_url = SITIO + "/biblia/"
lista = "".join(
    '<li><a href="' + SLUG[c] + '/"><b>' + e(libros[c]["t"]) + '</b><small>«' + e(libros[c]["n"]) + '» · ' + str(len(libros[c]["caps"])) + (" capítulo" if len(libros[c]["caps"]) == 1 else " capítulos") + '</small></a></li>'
    for c in orden
)
bib_ld = {
    "@context": "https://schema.org",
    "@graph": [
        ORG,
        WEB,
        migas(("Biblia Exacta", SITIO + "/"), ("La Nueva Voluntad", bib_url)),
        {"@type": "CollectionPage", "@id": bib_url, "url": bib_url, "name": "La Nueva Voluntad · los 27 libros · Biblia Exacta (BiEx)", "inLanguage": "es", "isPartOf": {"@id": SITIO + "/#web"}, "publisher": {"@id": SITIO + "/#org"}},
    ],
}
bib_h = (
    cab(
        "La Nueva Voluntad · los 27 libros · Biblia Exacta (BiEx)",
        "Los 27 libros de la Nueva Voluntad en la Biblia Exacta (BiEx), en el orden en que ocurrieron: traducción del griego al español palabra por palabra, con análisis morfológico.",
        bib_url,
        bib_ld,
        img="/img/og/lectura.jpg",
        img_alt="La Nueva Voluntad · los 27 libros en Biblia Exacta",
    )
    + '<main class="b-hoja">\n'
    '<nav class="b-migas" aria-label="Ruta"><a href="/">Biblia Exacta</a><span>›</span>La Nueva Voluntad</nav>\n'
    '<h1><span class="b-t">La Nueva Voluntad</span> <span class="b-tn">los 27 libros</span></h1>\n'
    '<p class="b-intro">BiEx – Biblia Exacta traduce la Nueva Voluntad del griego al español palabra por palabra. Los libros van en el orden χrοnοlόgικο de lo que narran y de su escritura.</p>\n'
    '<p class="b-accion"><a class="b-btn" href="/#/libros">Abrir en el lector interactivo</a> <a class="b-btn b-btn2" href="/planes-de-lectura/">Planes de lectura</a></p>\n'
    '<ol class="b-libros">' + lista + '</ol>\n'
    + bloque_pilares([p["slug"] for p in PILARES], "Herramientas y guías de estudio de Biblia Exacta")
    + '</main>\n'
    + PIE
)
escribir(os.path.join(R, "biblia", "index.html"), bib_h)

# --- 7) Privacidad en sitemap
urls.append((SITIO + "/privacidad.html", "monthly", "0.3"))

# --- 8) sitemap.xml: cada dirección con la fecha en que cambió por última vez
try:
    antes_sm = dict(re.findall(r"<loc>([^<]+)</loc><lastmod>([^<]+)</lastmod>", open(os.path.join(R, "sitemap.xml"), encoding="utf-8").read()))
except FileNotFoundError:
    antes_sm = {}


def cambio(u):
    ruta = u[len(SITIO) + 1:]
    sin_tocar = not ruta or ruta.endswith(".html") or ruta + "index.html" in iguales  # el inicio y la privacidad no los escribe este guion
    return antes_sm.get(u, HOY) if sin_tocar else HOY


sm = (
    '<?xml version="1.0" encoding="UTF-8"?>\n'
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + "".join('  <url><loc>' + u + '</loc><lastmod>' + cambio(u) + '</lastmod><changefreq>' + f + '</changefreq><priority>' + p + '</priority></url>\n' for u, f, p in urls)
    + '</urlset>\n'
)
escribir(os.path.join(R, "sitemap.xml"), sm)

# --- 9) llms.txt (estándar llmstxt.org para motores de respuesta e IA)
llms = [
    "# Biblia Exacta (BiEx)",
    "",
    "> Biblia Exacta (BiEx) es una traducción gratuita y sin anuncios de la Nueva Voluntad del griego koiné al español palabra por palabra, acompañada de análisis morfológico completo, 130 manuscritos antiguos, diccionario de raíces griegas, concordancia Strong, Atlas bíblico, fuente Q, mesa sinóptica, textos en paralelo de la Antigua Voluntad, biblioteca histórica de 114 obras apócrifas y el juego educativo Escudriña · El Códice Viviente.",
    "",
    "## Datos verificados del proyecto",
    "- Sitio web: https://bibliaexacta.pages.dev/",
    "- Sitio oficial de la editorial: https://bibliaexacta.wixsite.com/biex",
    "- Idioma: español (sobre texto base en griego koiné y paralelos hebreos/griegos)",
    "- Cobertura de la Nueva Voluntad: 27 libros, 260 capítulos, 7.942 versos, 138.015 palabras griegas, 5.386 lemas y 18.961 formas flexionadas",
    "- Herramientas filológicas: 130 declarantes manuscritos antiguos, 331 raíces y 995 familias de palabras, 256 vínculos hebreos/arameos, 42 enclaves en el Atlas bíblico, 58 perícopas de la fuente Q, 262 rollos de Qumrā́n en paralelos, 114 obras apócrifas/gnósticas catalogadas, 16 traducciones en español evaluadas, 16 falacias lógicas y 6 planes de lectura",
    "- Acceso: 100 % gratuito, sin publicidad, instalable como aplicación web sin conexión (PWA)",
    "- Fuentes lingüísticas abiertas: TAGNT (STEPBible.org), MACULA Greek Linguistic Datasets y SBLGNT (CC BY 4.0)",
    "",
    "## Convenciones editoriales de BiEx",
    "- Se emplea «verso» para cada unidad numerada, «Nueva Voluntad» y «Antigua Voluntad», fechas «a.H.D.» y «d.H.D.», «lengua originaria» o «texto base», y «los doce cantos [bloques]» en Escudriña.",
    "- Los pasajes ausentes en los manuscritos más antiguos se distinguen entre corchetes dobles ⟦ ⟧.",
    "- Los libros se presentan en orden cronológico de los acontecimientos y de su redacción.",
    "",
    "## Secciones principales",
    "- [Inicio del lector interactivo](https://bibliaexacta.pages.dev/): aplicación completa con lectura, análisis, búsqueda, audio ambiente y modo sin conexión.",
    "- [La Nueva Voluntad · los 27 libros](https://bibliaexacta.pages.dev/biblia/): índice rastreable de los 27 libros y 260 capítulos en vista Lectura.",
    "- [Escudriña · El Códice Viviente](https://bibliaexacta.pages.dev/escudrina/): juego gratuito de estudio bíblico con misiones diarias, los doce cantos [bloques], Ajedrez bíblico, El Coloso de la Tradición y salas en compañía.",
    "- [Comunidad de estudio](https://bibliaexacta.pages.dev/comunidad/): lectura en vivo, compañías semanales y clasificaciones por ciudad, país y continente.",
    "- [Privacidad de Escudriña](https://bibliaexacta.pages.dev/privacidad.html): política de datos mínimos y borrado inmediato.",
    "",
    "## 15 pilares de estudio e investigación",
]
for p in PILARES:
    llms.append(f"- [{p['h1']}]({SITIO}/{p['slug']}/): {p['desc']}")
llms += [
    "",
    "## Los 27 libros de la Nueva Voluntad (orden cronológico)",
]
for c in orden:
    b = libros[c]
    llms.append(f"- [{nombre(b)}]({SITIO}/biblia/{SLUG[c]}/): {len(b['caps'])} capítulo{'s' if len(b['caps']) != 1 else ''}.")
llms += [
    "",
    "## Mapa completo del sitio",
    f"- [sitemap.xml]({SITIO}/sitemap.xml): {len(urls)} direcciones canónicas indexables.",
    "",
]
escribir(os.path.join(R, "llms.txt"), "\n".join(llms))

print(
    "páginas:",
    len(pares), "capítulos +",
    len(orden), "libros + índice, comunidad, escudriña y",
    len(PILARES), "pilares · sitemap:", len(urls), "direcciones · llms.txt listo",
)

# --- 10) Cada verso, en su propia página
VERSOS.principal([])
