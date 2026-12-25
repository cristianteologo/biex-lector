// Proporciones (BiEx, 11-nov-2026, auditoría M9; hecha prueba el 1-dic-2026): en cada vista y con los 9 tamaños de letra, nada
// desproporcionado entre lo que va junto: el griego frente a la letra base (por la altura de la «o», no por el número de píxeles),
// los botones (ni diminutos ni desmedidos, los de una misma fila iguales, los de solo ícono cuadrados), las etiquetas (chips) y
// los títulos (cada nivel menor que el anterior, ninguno más chico que el texto ni de más de 4 renglones).
// Las otras pruebas vigilan el desborde lateral (pantallas.js) y la calidad (calidad.js); esta vigila que todo guarde la medida.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/proporciones.js [url]
// Opcional: ANCHOS=412  TAMS=1,5,9  RUTAS='#/planes'  (repasar solo una parte) · EXPLORAR=1 (guarda cada medida, para calibrar) ·
// AUTOPRUEBA=1 (pone a propósito lo desproporcionado y comprueba que la prueba lo ve)
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";
const RUTAS = (process.env.RUTAS || "#/ #/libros #/MRK/1 #/MRK/1/a #/JHN/3/o #/cronologia #/datos #/fechas #/falacias #/planes #/planes/anual " +
  "#/lema #/lema/8 #/raices #/raices/repaso #/mapa #/constelacion #/sinopsis/EPH.2.8 #/marcadores #/app #/niveles #/fuente-q " +
  "#/analizar #/ranking #/escudrina #/escudrina/ajedrez").split(" ");
const VISTAS = [[412, 915, true], [1280, 800, false]]
  .filter((v) => !process.env.ANCHOS || process.env.ANCHOS.split(",").includes(String(v[0])));
const TAMS = (process.env.TAMS || "1,2,3,4,5,6,7,8,9").split(",").map(Number);
const EXPLORAR = !!process.env.EXPLORAR;

// Límites (calibrados con el lector del 1-dic-2026; cada uno con su porqué).
const LIM = {
  // altura de la «o» griega entre la de la «o» latina de la letra base de su renglón: la fuente del griego (var(--f-griego)) debe
  // verse del mismo tamaño que el texto que la rodea, ni encogida ni inflada
  griego: [0.8, 1.3],
  // el griego de los títulos en Monumental (L25, BiEx, 11-dic-2026: «prefiero como estaba, incluso ligeramente más pequeña (×1,16)»):
  // su cara va agrandada ×1,16 y su «ο» mide unas 0,75 de la «o» de Monumental (0,66 con la letra ajustada a los píxeles, como en GitHub)
  griegoMonumental: [0.62, 1.3],
  // lo apilado (decisión 18, BiEx: «al menos 0,7 de su letra»): la traducción bajo cada palabra griega mide al menos 0,7 del tamaño
  // de la letra de esa palabra
  apilado: 0.7,
  // botón: lado menor mínimo (objetivo táctil de WCAG 2.2 AA, 24 px), y alto máximo respecto de su letra cuando es de un renglón
  botonMin: 24, botonAltoMax: 4.4,
  // botón de solo ícono: debe ser casi cuadrado (ancho/alto)
  iconoRazon: [0.8, 1.25],
  // botones y chips de una misma fila: diferencia de alto permitida (px)
  filaDif: 2.5,
  // chip: alto entre su letra (renglón + relleno)
  chipAlto: [1.15, 3.4],
  // título: respecto del texto base; renglones máximos
  // (los rótulos en mayúsculas o con mucha separación de letras —las «cejas»— pueden ser menores que el texto, pero no de menos de 9 px)
  tituloBase: [1.0, 5.0], tituloRenglones: 4, tituloMin: 9,
  // M9 (simetría, barras, rejillas y ritmo vertical): margen lateral máximo de contenedores centrados, desfase vertical en barras y hueco máximo entre tarjetas
  simetriaPx: 5, barraCentro: 5, huecoMax: 120,
  // #110 (guardas ampliadas): diferencia máxima de alto entre controles hermanos de una barra (incluidos <select>) y alto máximo de un aviso flotante
  barraAltoDif: 6, avisoAltoMax: 112,
};
// Casos conocidos que no bloquean (⚠), con su motivo. Quien corrija uno lo quita de aquí. (1-dic-2026: vaciado tras #95.)
const CONOCIDOS = [];

function medir([raizSel, LIM]) {
  const W = document.documentElement.clientWidth, hall = [], datos = [];
  const raiz = raizSel ? document.querySelector(raizSel) : document.querySelector("#vista") || document.body;
  if (!raiz) return { hall, datos };
  const nombre = (e) => e.tagName.toLowerCase() + [...e.classList].slice(0, 2).map((c) => "." + c).join("");
  const cadena = (e) => { const a = [nombre(e)]; for (let p = e.parentElement; p && p !== document.body && a.length < 3; p = p.parentElement) a.unshift(nombre(p)); return a.join(" > "); };
  const visible = (e) => {
    if (e.closest("[aria-hidden=true], [inert], [hidden]")) return false;
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return false;
    const r = e.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2 && r.right > 0 && r.left < W;
  };
  const fs = (e) => parseFloat(getComputedStyle(e).fontSize);
  const lh = (e) => { const c = getComputedStyle(e); const n = parseFloat(c.lineHeight); return isNaN(n) ? parseFloat(c.fontSize) * 1.25 : n; };
  const mal = (clave, texto) => hall.push({ k: clave, m: texto });
  const cv = document.createElement("canvas").getContext("2d");
  const altO = (cs, ch) => { cv.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; return cv.measureText(ch).actualBoundingBoxAscent; };

  const renglones = (e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top / 3))).size; };

  // 1) Griego frente a la letra base de su renglón
  const GR = /[Ͱ-Ͽἀ-῿]{2,}/, LAT = /[A-Za-zÁÉÍÓÚáéíóúñÑüÜ]{3,}/, HAY_GR = /[Ͱ-Ͽἀ-῿]/;
  const tw = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  const vistos = new Set();
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const t = n.textContent; if (!GR.test(t)) continue;
    const el = n.parentElement; if (!el || /^(SCRIPT|STYLE|OPTION|TITLE)$/.test(el.tagName) || !visible(el)) continue;
    // el bloque que lo contiene
    let b = el; while (b && b !== raiz && getComputedStyle(b).display.startsWith("inline")) b = b.parentElement;
    if (!b || vistos.has(b)) continue; vistos.add(b);
    // la letra base: el texto latino más largo del mismo bloque que no lleve griego (de 12 caracteres o más: un rótulo suelto no es base;
    // tampoco uno en mayúsculas, como «Con altura ·» de #/falacias, que va en letra de interfaz más chica)
    let base = null, largo = 11;
    const tw2 = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    for (let m = tw2.nextNode(); m; m = tw2.nextNode()) {
      const tx = m.textContent.trim();
      if (tx.length > largo && LAT.test(tx) && !HAY_GR.test(tx) && m.parentElement && visible(m.parentElement) && getComputedStyle(m.parentElement).textTransform !== "uppercase") { base = m.parentElement; largo = tx.length; }
    }
    if (!base || base === el) continue;
    const cg = getComputedStyle(el), cb = getComputedStyle(base);
    const xg = altO(cg, "ο"), xb = altO(cb, "o");
    if (!xg || !xb) continue;
    const razon = xg / xb;
    const limG = /^"?BiEx Monumental/.test(cg.fontFamily) ? LIM.griegoMonumental : LIM.griego;
    datos.push({ tipo: "griego", v: +razon.toFixed(2), en: cadena(el), fsG: +fs(el).toFixed(1), fsB: +fs(base).toFixed(1) });
    if (razon < limG[0] || razon > limG[1])
      mal("griego " + (razon < 1 ? "chico" : "grande") + " · " + cadena(el), "griego " + (razon < 1 ? "más chico" : "más grande") + " que la letra base (x" + razon.toFixed(2) + ") · " + cadena(el));
  }

  // 1b) Lo apilado: la traducción bajo cada palabra griega (Manuscritos, Sinopsis, las palabras raras del Pulso) frente a su letra
  const APILADOS = [[".ms-u", ".ms-g", ".ms-tr"], [".sn-w", 'span[lang="grc"]', "small"], [".ps-rara", "strong", "span"]];
  for (const [cajaSel, gSel, trSel] of APILADOS) {
    for (const caja of raiz.querySelectorAll(cajaSel)) {
      const g = caja.querySelector(gSel), tr = caja.querySelector(":scope > " + trSel);
      if (!g || !tr || !visible(g) || !visible(tr) || !(tr.textContent || "").trim()) continue;
      const razon = fs(tr) / fs(g);
      datos.push({ tipo: "apilado", v: +razon.toFixed(2), en: cadena(tr) });
      if (razon < LIM.apilado - 0.005) mal("apilado chico · " + cadena(tr), "traducción apilada más chica que 0,7 de su palabra (x" + razon.toFixed(2) + ") · " + cadena(tr));
    }
  }

  // 2) Botones
  // marcas de gráficos densos (línea de tiempo, tira de capítulos, mapa): cada una es un punto de datos con su propia zona de toque
  const DENSAS = ".tl-lienzo, .tt-tira, .mp-svg";
  // un botón dentro de un renglón de texto (enlace en una frase) mide lo que mide la letra: no se le exige 24 px
  const enTexto = (e) => getComputedStyle(e).display.startsWith("inline") && !!e.parentElement &&
    [...e.parentElement.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 2);
  const botones = [...raiz.querySelectorAll("button, [role=button], a[class*=btn], summary")]
    .filter((e) => visible(e) && !e.ownerSVGElement && !e.closest(DENSAS) && (e.textContent || "").trim().length <= 40);
  for (const e of botones) {
    const r = e.getBoundingClientRect(), f = fs(e), texto = (e.textContent || "").trim();
    datos.push({ tipo: "boton", w: Math.round(r.width), h: Math.round(r.height), f, t: texto.slice(0, 18), en: cadena(e) });
    if (Math.min(r.width, r.height) < LIM.botonMin && !enTexto(e)) mal("botón diminuto · " + cadena(e), "botón diminuto (" + Math.round(r.width) + "×" + Math.round(r.height) + " px) · " + cadena(e));
    // una tarjeta-botón (con gráfico, o con título y descripción) y una etiqueta (que tiene su propia regla) no son botones de texto
    const tarjeta = !!e.querySelector("svg, img, canvas, b, strong, small, h1, h2, h3, h4, p") || /chip|pill/.test(e.className || "");
    if (texto && !tarjeta && renglones(e) <= 1 && r.height > Math.max(56, f * LIM.botonAltoMax))
      mal("botón desmedido · " + cadena(e), "botón desmedido para su letra (" + Math.round(r.height) + " px de alto con letra de " + f + " px) · " + cadena(e));
    if (!texto && r.width > 0) {
      const z = r.width / r.height;
      if (z < LIM.iconoRazon[0] || z > LIM.iconoRazon[1]) mal("ícono no cuadrado · " + cadena(e), "botón de solo ícono no cuadrado (" + Math.round(r.width) + "×" + Math.round(r.height) + " px) · " + cadena(e));
    }
  }
  // 3) Chips (etiquetas)
  const chips = [...raiz.querySelectorAll('[class*="chip"], [class*="pill"], [class*="-tag"], [class*="badge"]')]
    .filter((e) => visible(e) && !e.querySelector('[class*="chip"], [class*="pill"]') && (e.textContent || "").trim().length > 0 && (e.textContent || "").trim().length < 40);
  for (const e of chips) {
    const r = e.getBoundingClientRect(), f = fs(e), z = r.height / f;
    if (r.width > W * 0.9) continue; // un chip que ocupa todo el ancho es una fila, no una etiqueta
    const n = renglones(e);
    datos.push({ tipo: "chip", h: Math.round(r.height), f, z: +z.toFixed(2), n, t: e.textContent.trim().slice(0, 18), en: cadena(e) });
    // solo se mide el alto de las etiquetas de un renglón: una de dos renglones (nombre y dato) es más alta por diseño
    if (n <= 1 && (z < LIM.chipAlto[0] || z > LIM.chipAlto[1]))
      mal("chip " + (z < 1 ? "ajustado" : "alto") + " · " + cadena(e), "etiqueta con alto fuera de medida (" + Math.round(r.height) + " px con letra de " + f + " px) · " + cadena(e));
  }
  // 3b) Filas: botones o chips hermanos en el mismo renglón con alturas distintas
  const filas = new Map();
  for (const e of [...botones, ...chips]) {
    if (!e.parentElement) continue;
    // un botón ancho de texto y uno de solo ícono a su lado no se comparan: se comparan los de la misma clase
    const clase = chips.includes(e) ? "etiqueta" : (e.textContent || "").trim() ? "texto" : "ícono";
    const k = e.parentElement;
    if (!filas.has(k)) filas.set(k, new Map());
    if (!filas.get(k).has(clase)) filas.get(k).set(clase, []);
    filas.get(k).get(clase).push(e);
  }
  for (const [p, porClase] of filas) for (const hijos of porClase.values()) {
    if (hijos.length < 2) continue;
    // un renglón = los que se solapan en vertical (centrados o alineados por la base, empiezan a distinta altura)
    const rengs = [];
    for (const e of hijos) {
      const r = e.getBoundingClientRect(), c = r.top + r.height / 2;
      const g = rengs.find((g) => Math.abs(c - g.c) <= Math.max(g.h, r.height) / 2);
      if (g) { g.hs.push(r.height); g.h = Math.max(g.h, r.height); } else rengs.push({ c, h: r.height, hs: [r.height] });
    }
    for (const { hs } of rengs) {
      if (hs.length < 2) continue;
      const d = Math.max(...hs) - Math.min(...hs);
      datos.push({ tipo: "fila", d: +d.toFixed(1), n: hs.length, en: cadena(p) });
      if (d > LIM.filaDif) mal("fila desigual · " + cadena(p), "botones o etiquetas de una fila con alturas distintas (" + Math.round(Math.min(...hs)) + "–" + Math.round(Math.max(...hs)) + " px) · " + cadena(p));
    }
  }
  // 4) Títulos
  const baseF = fs(document.body);
  const tit = [...raiz.querySelectorAll("h1, h2, h3, h4")].filter(visible);
  const porNivel = {};
  for (const e of tit) {
    const f = fs(e), nivel = +e.tagName[1], r = e.getBoundingClientRect();
    const reng = Math.round(r.height / lh(e));
    const rotulo = getComputedStyle(e).textTransform === "uppercase" || parseFloat(getComputedStyle(e).letterSpacing) / f >= 0.06;
    datos.push({ tipo: "titulo", nivel, f: +f.toFixed(1), razon: +(f / baseF).toFixed(2), reng, rotulo, t: e.textContent.trim().slice(0, 24), en: cadena(e) });
    (porNivel[nivel] = porNivel[nivel] || []).push([f, e]);
    if (f < LIM.tituloMin) mal("título ilegible · " + cadena(e), "título de solo " + f.toFixed(1) + " px · " + cadena(e));
    else if (!rotulo && f / baseF < LIM.tituloBase[0]) mal("título chico · " + cadena(e), "título más chico que el texto (" + f.toFixed(1) + " px frente a " + baseF + " px) · " + cadena(e));
    if (f / baseF > LIM.tituloBase[1]) mal("título enorme · " + cadena(e), "título desmedido (" + (f / baseF).toFixed(1) + "× el texto) · " + cadena(e));
    if (reng > LIM.tituloRenglones) mal("título largo · " + cadena(e), "título de " + reng + " renglones · " + cadena(e));
  }
  const niveles = Object.keys(porNivel).map(Number).sort();
  for (let i = 1; i < niveles.length; i++) {
    const mayor = Math.max(...porNivel[niveles[i - 1]].map((x) => x[0])), menor = Math.min(...porNivel[niveles[i - 1]].map((x) => x[0]));
    for (const [f, e] of porNivel[niveles[i]]) if (f > mayor + 0.5) mal("título invertido · " + cadena(e), "título de nivel " + niveles[i] + " más grande (" + f.toFixed(1) + " px) que los de nivel " + niveles[i - 1] + " (" + mayor.toFixed(1) + " px) · " + cadena(e));
  }
  // 5) M9 · Simetría lateral de contenedores principales centrados
  const conts = raizSel
    ? (raiz.matches("dialog.modal[open]") ? [raiz] : [...raiz.querySelectorAll("[data-sim-centro]")].filter(visible))
    : [...document.querySelectorAll("header.barra > .in, #vista > .in, #vista > .libro > .in, .jg-muelle")].filter(visible);
  for (const el of conts) {
    const r = el.getBoundingClientRect();
    if (r.width >= W - 4 || r.width < 120) continue;
    const izq = r.left, der = W - r.right, d = Math.abs(izq - der);
    datos.push({ tipo: "simetria", d: +d.toFixed(1), en: cadena(el) });
    if (d > LIM.simetriaPx) mal("simetría lateral · " + cadena(el), "asimetría lateral de " + d.toFixed(1) + " px (izq " + izq.toFixed(1) + ", der " + der.toFixed(1) + ") · " + cadena(el));
  }
  // 6) M9 · Alineación óptica y cero solapes en barras
  const barras = raizSel
    ? [...raiz.querySelectorAll(".m-cab, .ms-elegir, .seg-ms, [data-sim-barra]")].filter(visible)
    : [...document.querySelectorAll("header.barra, .barra-hoja, .bh-franja, .jg-muelle, .acciones, .jg-acciones, .app-botones")].filter(visible);
  for (const bar of barras) {
    const br = bar.getBoundingClientRect();
    const items = [...bar.children].filter((e) => visible(e) && !/absolute|fixed/.test(getComputedStyle(e).position));
    const fBar = [];
    for (const el of items) {
      const r = el.getBoundingClientRect(), cy = r.top + r.height / 2;
      const f = fBar.find((x) => Math.min(r.bottom, x.bot) - Math.max(r.top, x.top) > 4);
      if (f) { f.els.push({ el, r, cy }); f.top = Math.min(f.top, r.top); f.bot = Math.max(f.bot, r.bottom); }
      else fBar.push({ top: r.top, bot: r.bottom, els: [{ el, r, cy }] });
    }
    for (const f of fBar) {
      if (f.els.length < 2) continue;
      const cys = f.els.map((x) => x.cy), difCy = Math.max(...cys) - Math.min(...cys);
      datos.push({ tipo: "barra", d: +difCy.toFixed(1), en: cadena(bar) });
      if (difCy > LIM.barraCentro) mal("barra desalineada · " + cadena(bar), "alineación vertical desfasada " + difCy.toFixed(1) + " px en barra · " + cadena(bar));
      const ord = f.els.slice().sort((a, b) => a.r.left - b.r.left);
      for (let i = 1; i < ord.length; i++) {
        const ovX = ord[i - 1].r.right - ord[i].r.left;
        const ovY = Math.min(ord[i - 1].r.bottom, ord[i].r.bottom) - Math.max(ord[i - 1].r.top, ord[i].r.top);
        if (ovX > 2 && ovY > 4) mal("solape en barra · " + cadena(bar), "solape en barra de " + ovX.toFixed(1) + "×" + ovY.toFixed(1) + " px (" + nombre(ord[i - 1].el) + " / " + nombre(ord[i].el) + ") · " + cadena(bar));
      }
    }
    if (bar.matches("header.barra, .barra-hoja, .m-cab, .jg-muelle, [data-sim-barra]")) {
      for (const el of items) {
        const r = el.getBoundingClientRect();
        if (r.top < br.top - 3 || r.bottom > br.bottom + 3) mal("desborde en barra · " + cadena(el), "elemento sobresale verticalmente de su barra · " + cadena(el));
      }
      // 9) #110 · Filas huérfanas en barras compactas (p. ej. un botón solo cayendo a otra fila)
      if (items.length >= 3 && fBar.length >= 2) {
        for (const f of fBar) {
          if (f.els.length === 1 && f.els[0].r.width < br.width * 0.72) {
            mal("fila huérfana en barra · " + cadena(bar), "elemento huérfano solo en una fila de la barra (" + nombre(f.els[0].el) + ") · " + cadena(bar));
          }
        }
      }
      // 10) #110 · Altura uniforme entre controles hermanos de una barra (incluidos <select>, .mm-btn y grupos segmentados)
      for (const f of fBar) {
        const ctrls = f.els.filter((x) => x.el.matches("button, select, a.btn, .mm-btn, .seg-ico, .seg-modo, .cap-grupo, .filtro-niv"));
        if (ctrls.length < 2) continue;
        const hs = ctrls.map((x) => x.r.height), minH = Math.min(...hs), maxH = Math.max(...hs);
        if (maxH - minH > LIM.barraAltoDif) {
          mal("control desigual en barra · " + cadena(bar), "controles de una barra con alturas desiguales (" + Math.round(minH) + "–" + Math.round(maxH) + " px) · " + cadena(bar));
        }
      }
    }
  }
  // 7) M9 · Equilibrio de rejillas (cero solapes entre celdas en flujo normal)
  const grids = [...raiz.querySelectorAll("*")].filter((e) => {
    if (!visible(e)) return false;
    const cs = getComputedStyle(e);
    if (cs.display !== "grid" && cs.display !== "inline-grid") return false;
    return (cs.gridTemplateColumns || "").trim().split(/\s+/).filter((x) => x && x !== "none").length >= 2;
  });
  for (const g of grids) {
    const hs = [...g.children].filter((e) => visible(e) && !/absolute|fixed/.test(getComputedStyle(e).position));
    if (hs.length < 2) continue;
    const rs = hs.map((el) => ({ el, r: el.getBoundingClientRect() }));
    let choco = false;
    for (let i = 0; i < rs.length && !choco; i++) for (let j = i + 1; j < rs.length && !choco; j++) {
      const a = rs[i].r, b = rs[j].r;
      const ovX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const ovY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ovX > 2 && ovY > 2) {
        mal("solape en rejilla · " + cadena(g), "celdas solapadas en rejilla (" + ovX.toFixed(1) + "×" + ovY.toFixed(1) + " px) · " + cadena(g));
        choco = true;
      }
    }
  }
  // 8) M9 · Ritmo vertical (cero solapes verticales involuntarios ni huecos excesivos entre bloques hermanos)
  const flujos = raizSel
    ? [...raiz.querySelectorAll(".m-cuerpo, [data-sim-flujo]")].filter(visible)
    : [...raiz.querySelectorAll(".panel, .jg, .est-secs")].filter(visible);
  for (const fl of flujos) {
    const cs = getComputedStyle(fl);
    if (cs.display === "grid" && (cs.gridTemplateColumns || "").trim().split(/\s+/).length >= 2) continue;
    if (cs.display === "flex" && cs.flexDirection === "row") continue;
    const hs = [...fl.children].filter((e) => visible(e) && !/absolute|fixed|sticky/.test(getComputedStyle(e).position));
    for (let i = 1; i < hs.length; i++) {
      const gap = hs[i].getBoundingClientRect().top - hs[i - 1].getBoundingClientRect().bottom;
      if (gap < -3) mal("solape vertical · " + cadena(hs[i]), "solape vertical de " + (-gap).toFixed(1) + " px tras " + nombre(hs[i - 1]) + " · " + cadena(hs[i]));
      else if (gap > LIM.huecoMax) mal("hueco vertical · " + cadena(hs[i]), "hueco vertical excesivo de " + Math.round(gap) + " px tras " + nombre(hs[i - 1]) + " · " + cadena(hs[i]));
    }
  }
  // 11) #110 · Palabras únicas y apodos partidos en 2+ renglones (p. ej. «KristianZalgad / o»)
  const sinPartir = [...raiz.querySelectorAll(".jg-nombre, .jg-fila .n b, .jg-jp-id h3, .jg-podio-n, [data-sin-partir], button, a.btn, .jg-muelle a")].filter(visible);
  for (const el of sinPartir) {
    if (el.children.length > 0 && !el.matches(".jg-nombre, .jg-fila .n b, .jg-jp-id h3, .jg-podio-n, [data-sin-partir]")) continue;
    const tx = (el.textContent || "").trim();
    if (tx.length < 4 || tx.length > 28 || /[\s\-\/·]/.test(tx)) continue;
    const n = renglones(el);
    if (n >= 2) mal("palabra partida · " + cadena(el), "palabra o apodo partido en " + n + " renglones («" + tx.slice(0, 22) + "») · " + cadena(el));
  }
  // 12) #110 · Texto recortado silenciosamente dentro de controles de 1 línea (sin elipsis ni salto)
  const ctrlTxt = [...raiz.querySelectorAll("button, a.btn, .jg-muelle a, [data-sim-recorte]")].filter(visible);
  for (const el of ctrlTxt) {
    const cs = getComputedStyle(el);
    const tx = (el.textContent || "").trim();
    if (!tx || cs.textOverflow === "ellipsis" || el.clientWidth < 12) continue;
    if (cs.overflowX === "hidden" && cs.whiteSpace === "nowrap" && el.scrollWidth > el.clientWidth + 4) {
      mal("texto recortado · " + cadena(el), "texto recortado dentro de control (" + el.scrollWidth + " > " + el.clientWidth + " px) · " + cadena(el));
    }
  }
  // 13) #110 · Flotantes sin salirse del cuadro ni colisionar entre sí
  const H = window.innerHeight;
  const ambitoFlot = raizSel ? raiz : document;
  const flots = [...ambitoFlot.querySelectorAll(".aviso-flot.af-vis, .aviso-version.av-vis, .dsl, .jg-muelle, .jg-sala-p:not(.en-pie), .cont-prog, .btn-cont-salir, .jg-lb:not(.fuera):not(.en-pie), .jg-lbp:not(.fuera):not(.en-pie), [data-sim-flot]")]
    .filter((e) => visible(e) && parseFloat(getComputedStyle(e).opacity) > 0.15);
  const rFlots = flots.map((el) => ({ el, r: el.getBoundingClientRect() }));
  for (const { el, r } of rFlots) {
    if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) {
      mal("flotante fuera · " + cadena(el), "flotante sobresale de la pantalla (" + Math.round(r.left) + ".." + Math.round(r.right) + " / " + Math.round(r.top) + ".." + Math.round(r.bottom) + ") · " + cadena(el));
    }
  }
  for (let i = 0; i < rFlots.length; i++) for (let j = i + 1; j < rFlots.length; j++) {
    const a = rFlots[i], b = rFlots[j];
    if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const ovX = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
    const ovY = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (ovX > 2 && ovY > 2) {
      mal("flotante solapado · " + cadena(a.el), "flotantes solapados (" + nombre(a.el) + " / " + nombre(b.el) + ") · " + cadena(a.el));
    }
  }
  // 14) #110 · Simetría, margen y balance de avisos flotantes
  const avisosVis = [...ambitoFlot.querySelectorAll(".aviso-flot.af-vis, .aviso-version.av-vis, [data-sim-aviso]")]
    .filter((e) => visible(e) && parseFloat(getComputedStyle(e).opacity) > 0.15);
  for (const el of avisosVis) {
    const r = el.getBoundingClientRect(), izq = r.left, der = W - r.right;
    if (Math.abs(izq - der) > 8) mal("aviso descentrado · " + cadena(el), "aviso flotante descentrado (izq " + Math.round(izq) + " vs der " + Math.round(der) + " px) · " + cadena(el));
    if (izq < 10 || der < 10) mal("aviso pegado al borde · " + cadena(el), "aviso flotante sin respiro lateral (" + Math.round(Math.min(izq, der)) + " px) · " + cadena(el));
    if (el.matches(".aviso-flot.af-vis, [data-sim-aviso]") && getComputedStyle(el).textAlign !== "center") {
      mal("aviso sin centrar · " + cadena(el), "texto del aviso flotante no está centrado · " + cadena(el));
    }
    if (r.height > LIM.avisoAltoMax) mal("aviso alto · " + cadena(el), "aviso flotante demasiado alto (" + Math.round(r.height) + " px) · " + cadena(el));
  }
  // 15) 2-dic-2026 · Cero regla lateral (barra vertical ni conflicto scrollbar-color que desactiva ::-webkit-scrollbar en Chrome 121+)
  if (!raizSel) {
    const csR = getComputedStyle(document.documentElement);
    const canal = window.innerWidth - document.documentElement.clientWidth;
    if (csR.scrollbarWidth !== "none" || csR.scrollbarColor !== "auto" || canal > 0) {
      mal("regla lateral", "regla vertical o scrollbar-color activo (" + csR.scrollbarWidth + " / " + csR.scrollbarColor + " / +" + canal + " px)");
    }
  } else {
    for (const el of raiz.querySelectorAll("[data-sim-regla]")) {
      const csR = getComputedStyle(el);
      if (csR.scrollbarColor !== "auto") mal("regla lateral · " + cadena(el), "regla vertical o scrollbar-color activo (" + csR.scrollbarColor + ") · " + cadena(el));
    }
  }
  return { hall, datos };
}

// Datos simulados locales de Escudriña (fieles al contrato del servidor; cero llamadas a internet)
const JUEGO_YO = {
  apodo: "KristianZalgado", inv: "abc123", nv: 7, nivel: 7, rangoNombre: "Brote", xp: 1420, xpNivel: 220, xpSig: 600, dr: 48.5,
  pers: 12, persMejor: 19, desc: 2, renMed: 1, dob: 3600e3, asegurado: true, emb: { l: "α", c: 2 }, vc: 420, vt: 420,
  hoy: { f: "2026-12-01", v: 14, m: 18, c: 1, xp: 180 },
  mis: [{ id: "m1", t: "Lee 10 versos", p: 10, n: 10, hecha: true, xp: 80, dr: 1 }, { id: "m2", t: "Lee 15 minutos", p: 12, n: 15, hecha: false, xp: 100, dr: 1.5 }],
  piedras: [1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0], lauros: 1, frag: { c: 24, meta: 70 }, lk: { k: 1, v: 420, tot: 7957 },
  liga: { r: 2, nom: "Zafiro", pos: 4, tot: 20, xp: 520 },
  mision: { titulo: "Μᾶrκος", p: 14200, meta: 25000, pers: 312, fin: Date.now() + 864e5 * 3 },
  avisos: [{ id: "a1", t: Date.now() - 1800e3, k: "verso", txt: "Hallaste 0,3 dracmas" }],
  invi: { unidos: 2, conf: 1 },
};
const JUEGO_PODER = {
  dr: 48.5,
  piedras: [1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0],
  av: {
    poder: 340, pts: 2, tot: 8, sem: "2026-W48", precioPunto: 40,
    ef: { v: 2, c: 2, j: 1, p: 1, r: 1, b: 1 },
    fr: { ag: { p: 4, n: 1, a: 0, b: 10 }, go: { p: 2, n: 0, a: 0, b: 10 }, pl: { p: 1, n: 0, a: 0, b: 10 }, lo: { p: 0, n: 0, a: 0, b: 10 }, be: { p: 0, n: 0, a: 0, b: 10 }, bo: { p: 0, n: 0, a: 0, b: 10 }, cf: { p: 0, n: 0, a: 0, b: 10 }, ma: { p: 0, n: 0, a: 0, b: 10 }, do: { p: 0, n: 0, a: 0, b: 10 } },
    eq: { cinto: 1, coraza: 1, calzado: 0, escudo: 1, yelmo: 0, espada: 1 },
    acc: { aura: "aura-oro" },
    inv: ["aura-oro"],
  },
  def: {
    ptsNivel: 2,
    atrib: [
      ["v", "Veracidad", "Más experiencia en versos nuevos"],
      ["c", "Confiabilidad", "Más hallazgos de dracmas"],
      ["j", "Justicia", "Más experiencia en pruebas"],
      ["p", "Placidez", "Más tiempo de bonos"],
      ["r", "Dicho", "Más daño contra El Coloso"],
      ["b", "Salvífico", "Más frutos de cosecha"],
    ],
    fruto: [
      ["ag", "Benevolencia", "Leyendo en compañía", "Bono en salas", ["GAL", 5, 22, 23]],
      ["go", "Gozo", "Completando capítulos", "Bono diario", ["GAL", 5, 22, 23]],
      ["pl", "Placidez", "Lectura constante", "Bono de calma", ["GAL", 5, 22, 23]],
      ["lo", "Longanimidad", "Perseverancia", "Bono de racha", ["GAL", 5, 22, 23]],
      ["be", "Benignidad", "Compartiendo", "Bono de siembra", ["GAL", 5, 22, 23]],
      ["bo", "Bondad", "Misión mundial", "Bono mundial", ["GAL", 5, 22, 23]],
      ["cf", "Confiabilidad", "Pruebas acertadas", "Bono de aciertos", ["GAL", 5, 22, 23]],
      ["ma", "Mansedumbre", "Repasos", "Bono de repaso", ["GAL", 5, 22, 23]],
      ["do", "Dominio propio", "Metas semanales", "Bono semanal", ["GAL", 5, 22, 23]],
    ],
    piezas: [
      ["cinto", "Cinta", "v"], ["coraza", "Peto", "j"], ["calzado", "Calzado", "p"],
      ["escudo", "Escudo", "c"], ["yelmo", "Celada", "b"], ["espada", "Espada", "r"],
    ],
    grados: ["Sin forjar", "Lino", "Bronce", "Plata", "Oro", "Bloque precioso"],
    forja: [null, { dr: 40, cantos: 0 }, { dr: 90, cantos: 0 }, { dr: 160, cantos: 1 }, { dr: 260, cantos: 2 }, { dr: 400, cantos: 3 }],
    ranuras: ["aura", "manto", "corona", "sello"],
    acc: [
      ["aura-oro", "aura", "Aura de oro", 80, ""],
      ["aura-zafiro", "aura", "Aura de zafiro", 120, ""],
      ["manto-lino", "manto", "Manto de lino", 90, ""],
      ["corona-olivo", "corona", "Lauro trenzado de olivo", 110, ""],
      ["sello-lampara", "sello", "Sello de la lámpara", 95, ""],
    ],
    uso: [["descanso", "Descanso", 30, "Cubre un día sin lectura"], ["renuevo", "Renuevo", 80, "Recupera una perseverancia"]],
  },
};
function juegoMock(url) {
  const path = url.replace(/^.*\/api\/juego/, "").split("?")[0];
  if (path === "/config") return { abierto: true, orden: ["MAT", "MRK", "LUK", "JHN", "ACT", "ROM"], micro: { 2: 15, 3: 5 }, rangos: [{ id: 1, n: "Semilla" }, { id: 2, n: "Brote" }] };
  if (path === "/yo") return { yo: JUEGO_YO };
  if (path === "/coloso") return { estado: "activo", nombre: "El Coloso de la Tradición", vida: 64000, vidaMax: 100000, cargas: 3, cargasMax: 5, fase: 2, brecha: "muro", fin: Date.now() + 864e5 * 4, top: [{ a: "Ana", d: 1200, e: "α1" }] };
  if (path === "/salas") return { salas: [{ c: "AB12CD", nombre: "Estudio nocturno", lc: "MRK.2", anf: "Esteban", emb: "β2", n: 3, conectados: 3 }] };
  if (path === "/presentes") return { total: 7, libros: { MAT: 2, MRK: 3, JHN: 2 }, caps: { "MRK.2": 3 }, lectores: [{ a: "Esteban", e: "β2", nv: 8, l: "MRK.2" }] };
  if (path === "/clasificacion") return { lista: [{ p: 1, a: "Ana", nv: 9, xp: 2400, e: "α1", pa: "CO" }, { p: 2, a: "KristianZalgado", nv: 7, xp: 1420, e: "α2", pa: "CO", yo: true }], yo: { p: 2 } };
  if (path === "/prestigio") return { lista: [{ p: 1, ciu: "Bogotá", pa: "CO", xp: 18500, n: 12 }] };
  if (path === "/vivo") return { total: 7, hoy: 42 };
  if (path === "/poder") return JUEGO_PODER;
  if (path === "/arbol") return { raiz: { propia: true, a: "KristianZalgado", d: 2, dc: 1, c: "abc123" }, gens: [[1, 2, 1]], nodos: [{ c: "n1", p: "abc123", k: 1, a: "Pedro", ok: 1, d: 1, h: 0, nv: 3 }] };
  if (path === "/arbol/vivo") return { activos: [] };
  if (path === "/campana") return { total: 120, meta: 500 };
  if (path === "/campana/mia") return { aperturas: 5, inscritos: 2 };
  if (path === "/designacion") return { lista: [] };
  return { ok: true };
}
const RUTAS_JUEGO = ["#/escudrina", "#/escudrina/mundo", "#/escudrina/tesoro", "#/escudrina/arbol", "#/escudrina/juntos", "#/escudrina/mas"];

// Autoprueba (AUTOPRUEBA=1): se pone a propósito lo desproporcionado y se comprueba que la prueba lo ve; si no lo ve, la prueba no sirve.
async function autoprueba() {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  await p.addInitScript(() => { try { localStorage.setItem("biex:intro:visto", "1"); } catch (e) {} });
  await p.goto(URL + "#/"); await p.waitForSelector("#vista > *");
  await p.evaluate(() => {
    const c = document.createElement("div"); c.id = "ap-prueba";
    c.innerHTML = `<p style="font:16px/1.4 Georgia,serif;margin:0">Esta es una frase latina larga para la letra base <span style="font:500 30px Georgia,serif">ἀγάπη λόγος</span></p>
      <div><span class="ms-u" style="display:inline-grid;font-size:20px"><span class="ms-g" lang="grc">λόγος</span><span class="ms-tr" style="font-size:10px">palabra</span></span></div>
      <button type="button" style="display:block;height:90px;font:14px sans-serif;padding:0 20px">Aceptar</button>
      <button type="button" style="display:block;width:12px;height:12px"></button>
      <button type="button" style="display:block;width:90px;height:34px"></button>
      <div><button type="button" style="height:30px;font:14px sans-serif">Uno</button><button type="button" style="height:44px;font:14px sans-serif">Dos</button></div>
      <span class="x-chip" style="display:inline-block;font:12px/60px sans-serif;height:60px;padding:0 10px">Etiqueta</span>
      <h2 style="font-size:20px;margin:0">Nivel dos</h2><h3 style="font-size:30px;margin:0">Nivel tres mayor</h3><h4 style="font-size:7px;text-transform:none;margin:0">Diminuto</h4>
      <div data-sim-centro style="width:200px;height:30px;margin-left:80px">Desplazado</div>
      <div data-sim-barra style="display:flex;align-items:flex-start;height:60px"><button type="button" style="height:26px">A</button><button type="button" style="height:26px;margin-top:12px;margin-left:-10px">B</button></div>
      <div data-sim-barra style="display:flex;flex-wrap:wrap;width:220px;gap:6px"><button type="button" style="width:95px;height:34px">B1</button><div class="seg-ico" style="width:105px;height:46px;flex:none">Filtro</div><button type="button" style="width:42px;height:34px">B3</button></div>
      <div style="display:grid;grid-template-columns:100px 100px"><div style="width:120px;height:30px">G1</div><div style="width:100px;height:30px">G2</div></div>
      <div data-sim-flujo><div style="height:30px">V1</div><div style="height:30px;margin-top:-12px">V2</div><div style="height:30px;margin-top:150px">V3</div></div>
      <div data-sin-partir style="width:90px;font:600 18px/1.2 sans-serif;overflow-wrap:anywhere">KristianZalgado</div>
      <button type="button" data-sim-recorte style="display:block;width:64px;height:30px;overflow:hidden;white-space:nowrap;font:14px sans-serif">DemasiadoLargo</button>
      <div data-sim-flot style="position:fixed;left:20px;top:60px;width:120px;height:32px;background:#222">F1</div>
      <div data-sim-flot style="position:fixed;left:80px;top:64px;width:120px;height:32px;background:#333">F2</div>
      <div data-sim-aviso style="position:fixed;left:6px;top:120px;width:200px;height:36px;text-align:left;background:#111">Aviso chueco</div>
      <div data-sim-regla style="scrollbar-color:transparent transparent">Regla</div>`;
    document.querySelector("#vista").prepend(c);
  });
  await p.evaluate(() => document.fonts && document.fonts.ready);
  const r = await p.evaluate(medir, ["#ap-prueba", LIM]); await b.close();
  const esperadas = ["griego más grande", "traducción apilada más chica", "botón desmedido", "botón diminuto", "botón de solo ícono no cuadrado", "botones o etiquetas de una fila con alturas distintas",
    "etiqueta con alto fuera de medida", "título de nivel 3 más grande", "título de solo",
    "asimetría lateral", "alineación vertical desfasada", "solape en barra", "celdas solapadas en rejilla", "solape vertical", "hueco vertical excesivo",
    "elemento huérfano solo en una fila", "controles de una barra con alturas desiguales", "palabra o apodo partido", "texto recortado dentro de control",
    "flotantes solapados", "aviso flotante descentrado", "texto del aviso flotante no está centrado", "regla vertical o scrollbar-color activo"];
  let faltan = 0;
  for (const e of esperadas) { const ok = r.hall.some((x) => x.m.includes(e)); if (!ok) faltan++; console.log((ok ? "✓ ve: " : "✗ NO ve: ") + e); }
  console.log(faltan ? "✗ autoprueba: " + faltan + " caso(s) que la prueba no detecta" : "✓ autoprueba: la prueba detecta los " + esperadas.length + " casos puestos a propósito");
  process.exit(faltan ? 1 : 0);
}

if (process.env.AUTOPRUEBA) autoprueba().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
else (async () => {
  const b = await chromium.launch(); const hallazgos = new Map(); let vistas = 0; const todos = [];
  const anotar = (donde, lista) => {
    vistas++;
    for (const { k, m } of lista) { if (!hallazgos.has(k)) hallazgos.set(k, { m, en: [] }); hallazgos.get(k).en.push(donde); }
  };
  const pasar = async ([w, h, movil]) => {
    const correr = async (tema, tam, soloEscudrina, anchoCustom, rutasCustom) => {
      const ww = anchoCustom || w, hh = anchoCustom ? 800 : h;
      const ctx = await b.newContext({ viewport: { width: ww, height: hh }, isMobile: movil, hasTouch: movil, reducedMotion: "reduce", bypassCSP: !!soloEscudrina });
      if (soloEscudrina) await ctx.route("**/api/juego/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(juegoMock(r.request().url())) }));
      await ctx.addInitScript(([tam, tema, yo]) => {
        try {
          localStorage.setItem("biex:intro:visto", "1");
          localStorage.setItem("biex:ap", JSON.stringify({ tam, v: 9, rst: 1, letra: "clara", inter: "normal", mov: "no" }));
          localStorage.setItem("biex:tema", JSON.stringify(tema));
          // rotación semanal del tema (BiEx, 5-dic-2026): lo elegido vale para la semana UTC en curso
          const w = Math.floor((Date.now() - Date.UTC(2026, 11, 13)) / 604800000); localStorage.setItem("biex:temaCiclo", JSON.stringify("sem:" + (w < 0 ? -1 : w)));
          if (yo) {
            localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba"));
            localStorage.setItem("biex:jg:yo", JSON.stringify(yo));
            localStorage.setItem("biex:jg:guia", "1");
          }
        } catch (e) {}
      }, [tam, tema, soloEscudrina ? JUEGO_YO : null]);
      const p = await ctx.newPage(); const et = ww + " px · " + (tema === "light" ? "Pergamino" : "oscuro") + " · tamaño " + tam;
      p.on("pageerror", (e) => anotar(et, [{ k: "error de la página · " + e.message, m: "error de la página · " + e.message }]));
      const dest0 = URL + (soloEscudrina ? "#/escudrina" : "#/");
      await p.goto(dest0, { waitUntil: "domcontentloaded" }).catch(() => p.goto(dest0, { waitUntil: "domcontentloaded" }));
      await p.waitForSelector("#vista > *");
      const puesto = await p.evaluate(() => document.documentElement.dataset.tam);
      if (puesto !== String(tam)) throw new Error("la preferencia no se aplicó: " + puesto + " en " + et);
      const asentar = async () => {
        await p.waitForFunction(() => !document.querySelector("#vista .cargando") && !document.documentElement.classList.contains("volviendo"), null, { timeout: 6000 }).catch(() => {});
        await p.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
        await p.waitForTimeout(350);
      };
      const registrar = (donde, r) => { anotar(donde, r.hall); if (EXPLORAR) for (const d of r.datos) todos.push({ donde, ...d }); };
      const listaRutas = rutasCustom || (soloEscudrina ? RUTAS_JUEGO : RUTAS);
      for (const r of listaRutas) {
        await p.evaluate((r) => { location.hash = r; }, r); await asentar();
        registrar(et + " " + r, await p.evaluate(medir, [null, LIM]).catch((e) => ({ hall: [{ k: "no se pudo medir " + r, m: "no se pudo medir " + r + ": " + e.message }], datos: [] })));
      }
      // #117 (2-dic-2026) · Guardas permanentes para puntos ciegos críticos:
      // A) Con sesión de Escudriña: botón Compartir visible en Escudriña + simetría/espacio al final del capítulo en Lectura y en Modo Contemplar
      if (soloEscudrina && !rutasCustom && (tam === 1 || tam === 9)) {
        await p.evaluate(() => { location.hash = "#/escudrina"; }); await asentar();
        const compEsc = await p.evaluate(() => {
          const b = document.querySelector(".saltos-rap .sr-comp");
          if (!b) return "falta botón Compartir";
          const cs = getComputedStyle(b), r = b.getBoundingClientRect();
          if (parseFloat(cs.opacity) < 0.5 || r.width < 10 || r.right > window.innerWidth + 1) return "Compartir oculto o fuera (" + cs.opacity + ", " + Math.round(r.width) + " px)";
          // L75 (BiEx, 24-dic-2026: también en Escudriña «al borde de la pantalla»): la pestaña es fina, pero se toca en 24 px o más
          const y = r.top + r.height / 2; let z = 0;
          for (let x = Math.min(r.right, window.innerWidth) - 1; x > 0; x--) { const e = document.elementFromPoint(x, y); if (!e || !b.contains(e)) break; z++; }
          if (z < 24) return "Compartir se toca en solo " + z + " px";
          return "";
        });
        if (compEsc) anotar(et + " #/escudrina Compartir", [{ k: "compartir oculto en Escudriña", m: compEsc + " en #/escudrina" }]);
        await p.evaluate(() => { location.hash = "#/HEB/3"; }); await asentar();
        await p.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
        await p.waitForTimeout(450);
        const finNormal = await p.evaluate(() => {
          const out = [], W = document.documentElement.clientWidth;
          const lb = document.querySelector(".jg-lb");
          const vs = [...document.querySelectorAll("#vista .continuo .vs, #vista .lectura .vl")];
          const ult = vs[vs.length - 1];
          if (lb && getComputedStyle(lb).display !== "none" && parseFloat(getComputedStyle(lb).opacity) > 0.2) {
            const r = lb.getBoundingClientRect();
            const dif = Math.abs(r.left - (W - r.right));
            if (dif > 8) out.push({ k: "leido descentrado", m: "botón Leído descentrado al final del capítulo (" + Math.round(dif) + " px)" });
            if (ult) {
              const gap = r.top - ult.getBoundingClientRect().bottom;
              if (gap < -2) out.push({ k: "leido encima ultimo verso", m: "botón Leído solapado sobre el último verso (" + Math.round(gap) + " px)" });
              if (gap > 56) out.push({ k: "espacio excesivo sobre leido", m: "espacio excesivo entre el último verso y Leído (" + Math.round(gap) + " px)" });
            }
          }
          return out;
        });
        if (finNormal.length) anotar(et + " #/HEB/3 fin", finNormal);
        await p.evaluate(() => { const b = document.querySelector(".btn-cont"); if (b) b.click(); });
        await p.waitForTimeout(300);
        await p.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
        await p.waitForTimeout(450);
        const finCont = await p.evaluate(() => {
          const out = [], W = document.documentElement.clientWidth;
          const vis = (el) => el && getComputedStyle(el).display !== "none" && parseFloat(getComputedStyle(el).opacity) > 0.2 && el.getBoundingClientRect().height > 4;
          const lb = document.querySelector(".jg-lb"), lbp = document.querySelector(".jg-lbp"), fin = document.querySelector(".fin-cap");
          for (const [nom, el] of [["Leído", lb], ["Perícopa", lbp]]) {
            if (!vis(el)) continue;
            const r = el.getBoundingClientRect();
            const dif = Math.abs(r.left - (W - r.right));
            if (dif > 8) out.push({ k: "contemplar descentrado · " + nom, m: "botón " + nom + " descentrado en Contemplar (" + Math.round(dif) + " px)" });
          }
          if (vis(lb) && vis(lbp)) {
            const r1 = lb.getBoundingClientRect(), r2 = lbp.getBoundingClientRect();
            const sol = Math.min(r1.bottom, r2.bottom) - Math.max(r1.top, r2.top);
            if (sol > 1) out.push({ k: "contemplar lb/lbp solapados", m: "Leído y Perícopa solapados en Contemplar (" + Math.round(sol) + " px)" });
          }
          if (fin) {
            const rf = fin.getBoundingClientRect();
            for (const sel of [".jg-lb", ".jg-lbp", ".cont-prog", ".btn-cont-salir"]) {
              const el = document.querySelector(sel);
              if (!vis(el)) continue;
              const r = el.getBoundingClientRect();
              const ovX = Math.min(r.right, rf.right) - Math.max(r.left, rf.left);
              const ovY = Math.min(r.bottom, rf.bottom) - Math.max(r.top, rf.top);
              if (ovX > 4 && ovY > 4) out.push({ k: "contemplar solapa fin-cap · " + sel, m: sel + " solapa .fin-cap al final en Contemplar (" + Math.round(ovX) + "×" + Math.round(ovY) + " px)" });
            }
          }
          return out;
        });
        if (finCont.length) anotar(et + " #/HEB/3 Contemplar fin", finCont);
        await p.evaluate(() => { const b = document.querySelector(".btn-cont-salir"); if (b) b.click(); });
        await p.waitForTimeout(200);
      }
      if (!soloEscudrina && !rutasCustom) {
        const ventana = async (nom, ruta, abrir) => {
          await p.evaluate((r) => { location.hash = r; }, ruta); await asentar();
          if (abrir && !(await p.evaluate(abrir))) { anotar(et, [{ k: "no se pudo abrir la ventana · " + nom, m: "no se pudo abrir la ventana · " + nom }]); return; }
          await p.waitForSelector("dialog.modal[open]", { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(500);
          if (!(await p.$("dialog.modal[open]"))) { anotar(et, [{ k: "no se pudo abrir la ventana · " + nom, m: "no se pudo abrir la ventana · " + nom }]); return; }
          await p.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
          if (nom === "Libros") {
            const hayComp = await p.evaluate(() => !!document.querySelector('dialog.modal[open] .m-cab button[title="Compartir"]'));
            if (!hayComp) anotar(et + " ventana Libros", [{ k: "falta compartir en Biblioteca", m: "falta el botón Compartir en la cabecera de Biblioteca" }]);
          }
          registrar(et + " ventana " + nom, await p.evaluate(medir, ["dialog.modal[open]", LIM]));
          await p.keyboard.press("Escape"); await p.waitForTimeout(300);
        };
        const clic = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`;
        await ventana("Libros", "#/MRK/2", clic(".btn-libros"));
        await ventana("verso", "#/EPH/2", clic("#vista .vl, #vista .vs"));
        await ventana("palabra", "#/EPH/2/a", clic("#vista .av .pal"));
        await ventana("Manuscritos", "#/2CO/1/l/24/m", null);
        await ventana("Aa", "#/MRK/3", clic(".btn-aa"));
        await ventana("buscar", "#/MRK/4", clic(".btn-buscar"));
        // #110: Modo Contemplar + aviso flotante visible en tamaño medio y grande
        if (tam === 5 || tam === 9) {
          await p.evaluate(() => { location.hash = "#/MRK/1"; }); await asentar();
          await p.evaluate(() => { const b = document.querySelector(".btn-cont"); if (b) b.click(); });
          await p.waitForTimeout(350);
          registrar(et + " Contemplar+aviso", await p.evaluate(medir, [null, LIM]));
          await p.evaluate(() => { const b = document.querySelector(".btn-cont-salir"); if (b) b.click(); });
          await p.waitForTimeout(200);
        }
        // #117 (2-dic-2026): Antigua Voluntad (capas+Friedman por defecto, créditos replegados, ranking, ficha de análisis y perícopas en Enfoque) + Apócrifos
        if ((tema === "dark" && tam === 5) || (tema === "light" && tam === 1)) {
          await p.evaluate(() => { localStorage.removeItem("biex:kp:pref"); location.hash = "#/paralelos/GEN/1"; });
          await p.waitForSelector("#kp-v1", { timeout: 8000 }).catch(() => {}); await asentar();
          const avOk = await p.evaluate(() => {
            const out = [], cap = document.querySelector(".kp-capv");
            if (!cap) return [{ k: "av no carga", m: "Antigua Voluntad GEN/1 no cargó" }];
            for (const c of ["kp-con-dh", "kp-capa-nombres", "kp-capa-letras", "kp-capa-hapax"]) {
              if (!cap.classList.contains(c)) out.push({ k: "av defecto · " + c, m: "falta capa/Friedman por defecto: " + c });
            }
            if (!document.querySelector('.kp-cita-jnm a[href="#/ranking"]')) out.push({ k: "av sin ranking", m: "falta enlace #/ranking en la cita de Jünemann" });
            const cred = document.querySelector(".kp-cred");
            if (!cred || cred.open) out.push({ k: "av creditos abiertos", m: "Créditos de los datos falta o no inicia replegado" });
            const comp = document.querySelector(".saltos-rap .sr-comp");
            if (!comp || parseFloat(getComputedStyle(comp).opacity) < 0.5) out.push({ k: "av sin compartir", m: "botón Compartir oculto en Antigua Voluntad" });
            return out;
          });
          if (avOk.length) anotar(et + " #/paralelos/GEN/1", avOk);
          await p.evaluate(() => { const w = document.querySelector("#kp-v1 .kp-c-tm .kp-w"); if (w) w.click(); });
          await p.waitForSelector("dialog.modal[open] .kp-fh", { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300);
          if (await p.$("dialog.modal[open] .kp-fh")) {
            registrar(et + " ventana AV palabra", await p.evaluate(medir, ["dialog.modal[open]", LIM]));
            await p.keyboard.press("Escape"); await p.waitForTimeout(250);
          } else anotar(et + " ventana AV palabra", [{ k: "no abrio ficha AV", m: "no se pudo abrir la ficha de Análisis en Antigua Voluntad" }]);
          // Perícopas (párrafo abierto §2 y párrafo cerrado §3) en Modo Enfoque: jamás vista vacía
          await p.evaluate(() => { location.hash = "#/paralelos/JDG/1"; });
          await p.waitForSelector(".kp-per[data-per='3']", { timeout: 8000 }).catch(() => {}); await asentar();
          await p.evaluate(() => { const b = document.querySelector('.kp-herr-d button[data-sw="enf"]'); if (b && b.getAttribute("aria-pressed") !== "true") b.click(); });
          await p.waitForTimeout(200);
          for (const [nPer, vId, tipo] of [[2, "kp-v8", "párrafo abierto"], [3, "kp-v16", "párrafo cerrado"]]) {
            await p.evaluate((n) => { const b = document.querySelector('.kp-per[data-per="' + n + '"] .kp-per-b'); if (b) { b.scrollIntoView({ block: "center", behavior: "instant" }); b.click(); } }, nPer);
            await p.waitForTimeout(200);
            const perErr = await p.evaluate(([n, vid, tipo]) => {
              const hb = document.querySelector("header.barra"), tope = hb ? hb.offsetHeight : 0;
              const s = document.querySelector('.kp-per[data-per="' + n + '"]'), cu = s && s.querySelector(".kp-per-c"), v = document.getElementById(vid);
              if (!s || !cu || cu.hidden) return "perícopa §" + n + " (" + tipo + ") no abrió";
              const rs = s.getBoundingClientRect(), rv = v ? v.getBoundingClientRect() : null;
              if (rs.top < tope - 6 || rs.top > tope + 90) return "perícopa §" + n + " (" + tipo + ") quedó fuera de foco (top " + Math.round(rs.top) + " px)";
              if (!rv || rv.top > window.innerHeight - 40 || rv.height < 30) return "primer verso de §" + n + " (" + tipo + ") invisible tras abrir";
              return "";
            }, [nPer, vId, tipo]);
            if (perErr) anotar(et + " #/paralelos/JDG/1 §" + nPer, [{ k: "pericopa enfoque · " + nPer, m: perErr }]);
          }
          // Apócrifos carga contenido real
          await p.evaluate(() => { location.hash = "#/apocrifos/1CL/1"; });
          await p.waitForSelector(".kp-obra-v li", { timeout: 8000 }).catch(() => {}); await asentar();
          const nApo = await p.locator(".kp-obra-v li").count();
          if (nApo < 1) anotar(et + " #/apocrifos/1CL/1", [{ k: "apocrifo vacio", m: "#/apocrifos/1CL/1 cargó vacío" }]);
          // El aparato de un verso de la Septuaginta fuera del canon hebreo se abre y ocupa el ancho del verso (25-dic-2026: salía en una columna de 40 px)
          await p.evaluate(() => { location.hash = "#/apocrifos/WIS/15"; });
          await p.waitForSelector(".kp-obra-b button", { timeout: 8000 }).catch(() => {}); await asentar();
          const apErr = await p.evaluate(() => {
            const b = document.querySelector(".kp-obra-b button"); if (!b) return "ningún verso tiene aparato";
            const li = b.closest("li"), t = li.querySelector(".kp-obra-t"), c = li.querySelector(".kp-obra-ap"); b.click();
            const e = c && c.querySelector(".kp-ap-e"); if (!e || c.hidden) return "el aparato no abrió";
            const a = e.getBoundingClientRect(), caja = c.getBoundingClientRect(), verso = li.getBoundingClientRect();
            if (a.width < caja.width * 0.9 || caja.width < verso.width * 0.8) return "la nota mide " + Math.round(a.width) + " px de los " + Math.round(verso.width) + " del verso";
            if (caja.right > document.documentElement.clientWidth + 1 || !t) return "la nota se sale de la pantalla";
            return "";
          });
          if (apErr) anotar(et + " #/apocrifos/WIS/15", [{ k: "aparato de apócrifo", m: apErr }]);
        }
      }
      await ctx.close();
    };
    for (const tam of TAMS) await correr("dark", tam, false);
    const tamsExtra = TAMS.filter((t) => [1, 9].includes(t));
    for (const tam of (tamsExtra.length ? tamsExtra : TAMS.slice(0, 1))) {
      if (!process.env.RUTAS) {
        await correr("light", tam, false);
        await correr("dark", tam, true);
        await correr("light", tam, true);
      }
    }
    // #110: repaso adicional en teléfono angosto real (360 px) para barra de lectura y apodos largos
    if (w === 412 && !process.env.RUTAS) {
      for (const tam of TAMS.filter((t) => [5, 9].includes(t))) {
        await correr("dark", tam, false, 360, ["#/", "#/MRK/1", "#/MRK/1/a"]);
        await correr("dark", tam, true, 360, ["#/escudrina", "#/escudrina/mundo"]);
      }
    }
    console.log("· " + w + " px repasado");
  };
  // medir() corre dentro de la página: recibe [raíz, límites]
  await Promise.all(VISTAS.map(pasar));
  await b.close();
  if (EXPLORAR) require("fs").writeFileSync(process.env.EXPLORAR === "1" ? "/tmp/proporciones_datos.json" : process.env.EXPLORAR, JSON.stringify(todos));
  let fallos = 0;
  for (const [k, v] of [...hallazgos].sort((a, b) => a[0].localeCompare(b[0]))) {
    const c = CONOCIDOS.find((c) => c.que.test(k));
    if (!c) fallos++;
    console.log((c ? "⚠ " : "✗ ") + v.m + " — " + v.en.length + " vez(ces), p. ej. " + v.en.slice(0, 3).join("; ") + (c ? " [conocido: " + c.motivo + "]" : ""));
  }
  console.log(fallos ? "✗ proporciones: " + fallos + " problema(s) en " + vistas + " vistas" : "✓ proporciones: " + vistas + " vistas con medidas en proporción");
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
