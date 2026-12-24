// Solapes (L43, BiEx, 12-dic-2026, ante la píldora de quién lee encimada en la esquina y las cifras cortadas: «otra vez un error por no
// verificación visual de los protocolos de diseño de errores que ya se han superado para no repetir»). Con los 9 tamaños de letra:
//   1) en el capítulo (Lectura, Textual y Análisis), con la página en reposo, ningún elemento fijo o flotante encima del texto de lectura
//      ni encima de otro flotante: con sesión de Escudriña, otros lectores, el Faro con un aviso y Jünemann, todo simulado (nada va al
//      servidor del juego, ni la conexión en vivo de quién lee). Se mira a media página y al principio, 3,4 s sin desplazar (la pila se
//      recoge a los 2,6 s);
//   2) en cada vista y en las ventanas, ningún texto cortado dentro de su caja: un renglón que se sale de lo que lo recorta (overflow
//      oculto; los puntos suspensivos los vigila pantallas.js) o de la caja con borde o fondo que lo contiene (una cifra que se sale de su
//      píldora).
// Los casos conocidos van abajo con su motivo, como en proporciones.js: quien corrija uno lo quita de aquí.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/solapes.js [url]
// Opcional: ANCHOS=360  TAMS=1,5,9  RUTAS='#/planes'  SOLO=flotantes|cortes  AUTOPRUEBA=1 (pone a propósito un flotante sobre el texto, otro
// encima de él y un texto cortado y comprueba que la prueba los ve)
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";
// L43 (auditoría estética, tablet, zoom y horizontal): 768 × 1024 y 640 × 900 (tablet y zoom) corren con el trabajo de 1280, y 844 × 390
// (teléfono en horizontal) con el de 412; con los tamaños 1, 5 y 9 para no alargar el trabajo. [ancho, alto, táctil, trabajo, tamaños]
const VISTAS = [[360, 780, true], [412, 915, true], [1280, 800, false],
  [768, 1024, true, 1280, [1, 5, 9]], [640, 900, true, 1280, [1, 5, 9]], [844, 390, true, 412, [1, 5, 9]]]
  .filter((v) => !process.env.ANCHOS || process.env.ANCHOS.split(",").includes(String(v[3] || v[0])));
const TAMS = (process.env.TAMS || "1,2,3,4,5,6,7,8,9").split(",").map(Number);
const SOLO = process.env.SOLO || "";
const LECTURA = ["#/MRK/1", "#/JHN/3/o", "#/MRK/1/a"];
const RUTAS = (process.env.RUTAS || "#/ #/libros #/MRK/1 #/MRK/1/a #/JHN/3/o #/cronologia #/datos #/fechas #/falacias #/planes #/planes/anual " +
  "#/lema #/lema/8 #/raices #/raices/repaso #/mapa #/constelacion #/sinopsis/EPH.2.8 #/marcadores #/app #/niveles #/fuente-q " +
  "#/analizar #/ranking #/escudrina #/escudrina/mundo #/escudrina/tesoro #/escudrina/arbol #/escudrina/juntos #/escudrina/mas #/escudrina/ajedrez").split(" ");
// Casos conocidos que no bloquean (⚠), con su motivo y, si lo tienen, dónde se aceptan (en: todas las veces deben caer ahí; fuera de
// ese lugar, el mismo caso falla).
const CONOCIDOS = [
  { que: /^flotante sobre el texto · (button\.jnm-fl\S* abajo a la izquierda|div\.saltos-rap\S* abajo a la derecha)$/, motivo: "BiEx, 12-dic-2026: «no se ocultan al leer el texto bíblico, ni el botón de Jünemann ni él botón de compartir, son esenciales»: en reposo quedan solos en las esquinas de abajo y rozan el último renglón" },
  { que: /^flotante sobre el texto · button\.adelante/, motivo: "BiEx, 12-dic-2026, por tarjeta: «Adelante», «Siempre a la vista» (mientras exista, queda fija como Jünemann y Compartir)" },
  { que: /^flotante sobre el texto · button\.jg-lb\S* abajo al centro$/, en: /al principio$/, motivo: "en el capítulo 1, que conserva la banda entera del libro, el verso 1 empieza tan abajo (648 px de 780 en el teléfono; 725 los días de la nota de la obra) que el «Leído» no cabe debajo de él y flota encima. Desde el capítulo 2 la banda se pliega (BiEx, 13-dic-2026, por tarjeta: «A · Banda plegada») y el verso 1 empieza a 441 px (518 con la nota)" },
];

// ---------------------------------------------------------------- el juego, simulado
// Datos simulados de Escudriña, los mismos de proporciones.js (fieles al contrato del servidor; cero llamadas a internet); quién lee y la
// sala, en el capítulo que se mira (MRK.1), para que la píldora se vea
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
function juego(url) {
  const p = url.replace(/^.*\/api\/juego/, "").split("?")[0];
  if (p === "/config") return { abierto: true, misMin: 10, orden: ["MAT", "MRK", "LUK", "JHN", "ACT", "ROM"], micro: { 2: 15, 3: 5 }, rangos: [{ id: 1, n: "Semilla" }, { id: 2, n: "Brote" }] };
  if (p === "/yo") return { yo: Object.assign({}, JUEGO_YO, { ts: Date.now() }) };
  if (p === "/presentes") return PRESENTES;
  if (p === "/salas") return { salas: SALAS };
  if (p === "/vivo") return { total: 4, hoy: 42 };
  if (p === "/presencia") return { ok: true, cap: 2, libro: 3, total: 4 };
  if (p === "/lectura/pendientes") return { pendientes: [] };
  if (p === "/cap/estado") return { leido: false, seg: 0, marcas: [] };
  if (p === "/coloso") return { estado: "activo", nombre: "El Coloso de la Tradición", vida: 64000, vidaMax: 100000, cargas: 3, cargasMax: 5, fase: 2, brecha: "muro", fin: Date.now() + 864e5 * 4, top: [{ a: "Ana", d: 1200, e: "α1" }] };
  if (p === "/clasificacion") return { lista: [{ p: 1, a: "Ana", nv: 9, xp: 2400, e: "α1", pa: "CO" }, { p: 2, a: "KristianZalgado", nv: 7, xp: 1420, e: "α2", pa: "CO", yo: true }], yo: { p: 2 } };
  if (p === "/prestigio") return { lista: [{ p: 1, ciu: "Bogotá", pa: "CO", xp: 18500, n: 12 }] };
  if (p === "/poder") return JUEGO_PODER;
  if (p === "/arbol") return { raiz: { propia: true, a: "KristianZalgado", d: 2, dc: 1, c: "abc123" }, gens: [[1, 2, 1]], nodos: [{ c: "n1", p: "abc123", k: 1, a: "Pedro", ok: 1, d: 1, h: 0, nv: 3 }] };
  if (p === "/arbol/vivo") return { activos: [] };
  if (p === "/campana") return { total: 120, meta: 500 };
  if (p === "/campana/mia") return { aperturas: 5, inscritos: 2 };
  if (p === "/designacion") return { lista: [] };
  return { ok: true };
}
const PRESENTES = { total: 4, libros: { MRK: 3, JHN: 1 }, caps: { "MRK.1": 3, "JHN.3": 1 }, lectores: [{ a: "Rut", e: "β2", nv: 8, l: "MRK.1" }, { a: "Natán", e: "α1", nv: 3, l: "MRK.1" }] };
const SALAS = [{ c: "AB12CD", nombre: "Lectura en familia", lc: "MRK.1", anf: "Rut", emb: "β2", n: 2, conectados: 2 }];
const VIVO = JSON.stringify({ t: "pres", p: PRESENTES, salas: SALAS });
async function simularJuego(ctx) {
  await ctx.route("**/api/juego/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(juego(r.request().url())) }));
  await ctx.routeWebSocket(/\/presentes\/ws/, (ws) => {
    ws.onMessage((m) => { if (m === "ping") ws.send("pong"); });
    setTimeout(() => { try { ws.send(VIVO); } catch (e) { /* ya cerrada */ } }, 300);
  });
}

// ---------------------------------------------------------------- 1) flotantes sobre el texto de lectura (en la página)
function flotantes() {
  const vh = innerHeight, W = document.documentElement.clientWidth, out = [];
  const nombre = (e) => e.tagName.toLowerCase() + [...e.classList].filter((c) => !/^(vis|en-pie|fuera|sr-|con-min|jg-asoma|faro-asoma)/.test(c)).slice(0, 2).map((c) => "." + c).join("");
  const opacidad = (e) => {
    let o = 1;
    for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const cs = getComputedStyle(x); if (cs.display === "none" || cs.visibility === "hidden") return 0; o *= +cs.opacity; }
    return o;
  };
  const transp = (c) => c === "transparent" || /rgba?\([^)]*[,/]\s*0\s*\)$/.test(c);
  // el área de lectura: debajo de las barras de arriba que se ven
  let sup = 0;
  for (const el of document.querySelectorAll("header.barra, .barra-hoja")) {
    const r = el.getBoundingClientRect();
    if (r.height > 2 && r.top <= 2 && r.bottom > sup && r.bottom < vh / 2 && opacidad(el) > 0.05) sup = r.bottom;
  }
  // lo fijo o pegado (salvo las barras y las capas de fondo), y lo que pinta dentro de cada uno
  const raices = [];
  for (const e of document.body.querySelectorAll("*")) {
    if (e.ownerSVGElement) continue;
    const cs = getComputedStyle(e);
    if (cs.position !== "fixed" && cs.position !== "sticky") continue;
    if (parseInt(cs.zIndex, 10) < 0 || e.closest("header.barra, .barra-hoja, dialog, .fondo-vivo, [inert]")) continue;
    // lo pasajero no está en reposo: el escudo mientras asoma por la experiencia, el Faro con un aviso nuevo, los avisos y los premios
    if (e.matches(".jg-asoma, .faro-asoma, .aviso-flot, .jg-hito, .jg-premio, .jg-chispas")) continue;
    // y Jünemann mientras el escudo asoma: vuelve a su lugar, encima del escudo, y baja a la esquina cuando el escudo se va
    if (e.matches(".jnm-fl") && document.documentElement.classList.contains("jg-med-asoma")) continue;
    raices.push(e);
  }
  const tops = raices.filter((e) => !raices.some((o) => o !== e && o.contains(e)));
  const cajas = [];
  for (const r0 of tops) {
    for (const e of [r0, ...r0.querySelectorAll("*")]) {
      if (e.ownerSVGElement) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom <= sup || r.top >= vh || r.right <= 0 || r.left >= W) continue;
      const cs = getComputedStyle(e);
      const pinta = /^(svg|img|canvas|video)$/i.test(e.tagName) || cs.backgroundImage !== "none" || !transp(cs.backgroundColor) ||
        (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none" && !transp(cs.borderTopColor)) || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!pinta || opacidad(e) <= 0.05) continue;
      cajas.push({ raiz: r0, r });
    }
  }
  if (!cajas.length) return out;
  // el texto de lectura (versos y sus números, o las palabras del análisis), letra por letra donde un renglón toca una caja
  const cuenta = new Map();
  const tw = document.createTreeWalker(document.getElementById("vista") || document.body, NodeFilter.SHOW_TEXT);
  const rg = document.createRange();
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const t = n.textContent; if (!t.trim()) continue;
    const pe = n.parentElement; if (!pe || !pe.closest(".vl, .vs, .av") || raices.some((x) => x.contains(pe))) continue;
    rg.selectNodeContents(n);
    const lineas = [...rg.getClientRects()].filter((q) => q.width > 0.5 && q.bottom > sup && q.top < vh);
    if (!lineas.length || !lineas.some((q) => cajas.some(({ r }) => q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top))) continue;
    if (opacidad(pe) <= 0.05) continue;
    for (let i = 0; i < t.length; i++) {
      if (!/\S/.test(t[i])) continue;
      rg.setStart(n, i); rg.setEnd(n, i + 1);
      const q = rg.getBoundingClientRect();
      if (q.width < 0.5 || q.bottom <= sup + 2 || q.top >= vh) continue;
      for (const { raiz, r } of cajas) {
        // se cuenta lo que pisa de verdad la letra (al menos 1,5 px en cada sentido)
        if (Math.min(q.right, r.right) - Math.max(q.left, r.left) < 1.5 || Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) < 1.5) continue;
        // dónde está: abajo (en el último tramo de la pantalla) a la izquierda, al centro o a la derecha, o más arriba
        const rr = raiz.getBoundingClientRect(), cx = (rr.left + rr.right) / 2;
        const lugar = rr.bottom >= vh - 66 ? (cx < W / 3 ? " abajo a la izquierda" : cx > (W * 2) / 3 ? " abajo a la derecha" : " abajo al centro") : "";
        const k = nombre(raiz) + lugar;
        cuenta.set(k, (cuenta.get(k) || 0) + 1);
        break;
      }
    }
  }
  for (const [k, c] of cuenta) out.push({ k: "flotante sobre el texto · " + k, m: "flotante sobre el texto · " + k + " (" + c + " letra" + (c === 1 ? "" : "s") + ")" });
  // ni un flotante encima de otro: lo que pinta cada uno, por pares (al menos 1,5 px en cada sentido)
  const pares = new Map();
  for (let i = 0; i < cajas.length; i++) {
    for (let j = i + 1; j < cajas.length; j++) {
      const a = cajas[i], c = cajas[j];
      if (a.raiz === c.raiz) continue;
      const dx = Math.min(a.r.right, c.r.right) - Math.max(a.r.left, c.r.left), dy = Math.min(a.r.bottom, c.r.bottom) - Math.max(a.r.top, c.r.top);
      if (dx < 1.5 || dy < 1.5) continue;
      const k = [nombre(a.raiz), nombre(c.raiz)].sort().join(" × ");
      pares.set(k, Math.max(pares.get(k) || 0, Math.round(Math.min(dx, dy))));
    }
  }
  for (const [k, px] of pares) out.push({ k: "flotante sobre otro flotante · " + k, m: "flotante sobre otro flotante · " + k + " (" + px + " px)" });
  return out;
}

// ---------------------------------------------------------------- 2) texto cortado dentro de su caja (en la página o la ventana abierta)
function cortes(raizSel) {
  const out = [], vistos = new Set();
  const raiz = raizSel ? document.querySelector(raizSel) : document.getElementById("vista");
  if (!raiz) return out;
  const nombre = (e) => e.tagName.toLowerCase() + [...e.classList].slice(0, 2).map((c) => "." + c).join("");
  const cadena = (e) => { const a = [nombre(e)]; for (let p = e.parentElement; p && p !== document.body && a.length < 3; p = p.parentElement) a.unshift(nombre(p)); return a.join(" > "); };
  const oculto = (e) => !!e.closest("[aria-hidden=true], [inert], [hidden]") || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
  const transp = (c) => c === "transparent" || /rgba?\([^)]*[,/]\s*0\s*\)$/.test(c);
  const rg = document.createRange();
  // la tinta de cada letra, no su caja: la caja de una letra (la de la fuente, con su interlineado propio) pasa a menudo la de un botón
  // sin que se corte nada; la tinta se mide con la misma fuente en un lienzo (measureText) y se coloca sobre la línea base de la letra
  const lienzo = document.createElement("canvas").getContext("2d"), tintas = new Map();
  const tinta = (ch, cs, q) => {
    if (cs.textTransform === "uppercase") ch = ch.toUpperCase(); else if (cs.textTransform === "lowercase") ch = ch.toLowerCase();
    const f = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily, k = f + "|" + ch;
    let m = tintas.get(k);
    if (!m) { lienzo.font = f; const t = lienzo.measureText(ch); m = [t.actualBoundingBoxLeft, t.actualBoundingBoxRight, t.actualBoundingBoxAscent, t.actualBoundingBoxDescent, t.fontBoundingBoxAscent, t.fontBoundingBoxDescent]; tintas.set(k, m); }
    const [l, r, a, d, fa, fd] = m;
    if (!(fa + fd > 0)) return q;
    const z = q.height / (fa + fd), base = q.top + fa * z;
    return { left: q.left - l * z, right: q.left + r * z, top: base - a * z, bottom: base + d * z };
  };
  // las letras de un nodo de texto, con su tinta (sin las vacías)
  const letras = (n) => {
    const t = n.textContent, ls = [], cs = getComputedStyle(n.parentElement);
    for (let i = 0; i < t.length && ls.length < 400; i++) {
      if (!/\S/.test(t[i])) continue;
      rg.setStart(n, i); rg.setEnd(n, i + 1);
      const q = rg.getBoundingClientRect(); if (q.width >= 0.5 && q.height >= 0.5) ls.push(tinta(t[i], cs, q));
    }
    return ls;
  };
  const textos = (e) => { const r = []; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.trim()) r.push(n); return r; };
  // ¿lo que hay entre la letra y la caja va aparte a propósito? (posición absoluta o fija, o un recorte propio más adentro)
  const aparte = (n, caja) => {
    for (let q = n.parentElement; q && q !== caja; q = q.parentElement) {
      const cq = getComputedStyle(q);
      if (cq.position === "absolute" || cq.position === "fixed" || cq.overflowX !== "visible" || cq.overflowY !== "visible") return true;
    }
    return false;
  };
  for (const e of raiz.querySelectorAll("*")) {
    if (e.ownerSVGElement || /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION)$/.test(e.tagName)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    const cs = getComputedStyle(e);
    const recorta = cs.overflowX === "hidden" || cs.overflowX === "clip" || cs.overflowY === "hidden" || cs.overflowY === "clip";
    // una caja de verdad (no un resaltado en el renglón: los acentos y los signos griegos pasan la caja de su letra, ni el brillo recortado
    // a las letras, background-clip: text)
    const caja = !recorta && cs.overflowX === "visible" && cs.display !== "inline" && !/text/.test(cs.backgroundClip + " " + (cs.webkitBackgroundClip || "")) &&
      (!transp(cs.backgroundColor) || cs.backgroundImage !== "none" || (parseFloat(cs.borderTopWidth) >= 1 && cs.borderTopStyle !== "none" && !transp(cs.borderTopColor)));
    if (!recorta && !caja) continue;
    // los puntos suspensivos los vigila pantallas.js; un párrafo plegado a propósito en N renglones (line-clamp, se abre al tocarlo) no se corta
    if (recorta && (cs.textOverflow === "ellipsis" || (cs.webkitLineClamp && cs.webkitLineClamp !== "none"))) continue;
    // a) un recorte: solo si algo se sale (el tamaño desplazable lo dice sin medir letra por letra)
    if (recorta && e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1) continue;
    // b) una caja con borde o fondo de hasta 4 renglones (botones, píldoras, etiquetas, cifras): las grandes son secciones
    if (caja && (r.height > 160 || (e.textContent || "").trim().length > 160)) continue;
    if (oculto(e)) continue;
    const bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
    const izq = r.left + bl, der = r.left + bl + (recorta ? e.clientWidth : r.width - bl - (parseFloat(cs.borderRightWidth) || 0));
    const arr = r.top + bt, aba = r.top + bt + (recorta ? e.clientHeight : r.height - bt - (parseFloat(cs.borderBottomWidth) || 0));
    for (const n of textos(e)) {
      if (!n.parentElement || oculto(n.parentElement) || aparte(n, e)) continue;
      const ls = letras(n); if (!ls.length) continue;
      const dentro = (q) => q.left >= izq - 0.75 && q.right <= der + 0.75 && q.top >= arr - 0.75 && q.bottom <= aba + 0.75;
      const fuera = ls.filter((q) => !dentro(q));
      if (!fuera.length) continue;
      // todo afuera a la vez (un panel plegado, una diapositiva guardada) es a propósito; se corta lo que se ve a medias
      const algo = ls.some(dentro);
      const medio = fuera.some((q) => q.right > izq + 1 && q.left < der - 1 && q.bottom > arr + 1 && q.top < aba - 1);
      if (!algo && !medio) continue;
      const k = (recorta ? "texto cortado · " : "texto fuera de su caja · ") + cadena(e);
      if (vistos.has(k)) break;
      vistos.add(k);
      const sale = Math.max(...fuera.map((q) => Math.max(izq - q.left, q.right - der, arr - q.top, q.bottom - aba)));
      out.push({ k, m: k + " «" + n.textContent.trim().slice(0, 24) + "» (" + Math.round(sale) + " px)" });
      break;
    }
    if (out.length >= 8) break;
  }
  return out;
}

// ---------------------------------------------------------------- autoprueba
async function autoprueba() {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 412, height: 915 }, reducedMotion: "reduce" });
  await simularJuego(ctx);
  const p = await ctx.newPage();
  await p.goto(URL + "#/MRK/1"); await p.waitForSelector("#vista .vl, #vista .vs");
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const v = document.querySelector("#vista .vl, #vista .vs"); v.scrollIntoView({ block: "center" });
    const f = document.createElement("div"); f.className = "sim-flot"; f.style.cssText = "position:fixed;left:40px;top:50%;width:200px;height:40px;background:#333;z-index:70"; document.body.append(f);
    const f2 = document.createElement("div"); f2.className = "sim-encima"; f2.style.cssText = "position:fixed;left:60px;top:calc(50% + 20px);width:40px;height:40px;background:#555;z-index:71"; document.body.append(f2);
    const c = document.createElement("div"); c.className = "sim-corte"; c.style.cssText = "width:60px;height:20px;overflow:hidden;white-space:nowrap;background:#222"; c.textContent = "Texto que no cabe en su caja"; document.getElementById("vista").prepend(c);
    const pi = document.createElement("span"); pi.className = "sim-pildora"; pi.style.cssText = "display:inline-block;width:20px;height:14px;border:1px solid #fff;white-space:nowrap;font-size:16px"; pi.textContent = "1234"; document.getElementById("vista").prepend(pi);
  });
  await p.waitForTimeout(200);
  const f = await p.evaluate(flotantes), c = await p.evaluate(cortes, null);
  await b.close();
  const ve = (lista, re) => lista.some((x) => re.test(x.k));
  const faltan = [];
  if (!ve(f, /flotante sobre el texto · div\.sim-flot/)) faltan.push("el flotante sobre el texto");
  if (!ve(f, /flotante sobre otro flotante · div\.sim-encima × div\.sim-flot/)) faltan.push("el flotante sobre otro flotante");
  if (!ve(c, /texto cortado · .*div\.sim-corte/)) faltan.push("el texto cortado");
  if (!ve(c, /texto fuera de su caja · .*span\.sim-pildora/)) faltan.push("la cifra fuera de su píldora");
  if (faltan.length) { console.log("✗ la prueba de solapes no ve: " + faltan.join(", ") + "\n" + JSON.stringify({ f, c }).slice(0, 600)); process.exit(1); }
  console.log("✓ autoprueba: la prueba ve un flotante sobre el texto, uno sobre otro, un texto cortado y una cifra fuera de su píldora");
}

// ---------------------------------------------------------------- recorrido
// (como módulo, da sus piezas a otras pruebas y sondas: el juego simulado y las dos medidas)
if (require.main !== module) module.exports = { JUEGO_YO, juego, simularJuego, flotantes, cortes };
else if (process.env.AUTOPRUEBA) autoprueba().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
else (async () => {
  const b = await chromium.launch(); const hallazgos = new Map(); let vistas = 0;
  const anotar = (donde, lista) => { vistas++; for (const { k, m } of lista) { if (!hallazgos.has(k)) hallazgos.set(k, { m, en: [] }); hallazgos.get(k).en.push(donde); } };
  const pasar = async ([w, h, movil, , tams]) => {
    for (const tam of (tams && !process.env.TAMS ? tams : TAMS)) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, reducedMotion: "reduce", bypassCSP: true });
      await simularJuego(ctx);
      await ctx.addInitScript(([tam, yo]) => {
        try {
          localStorage.setItem("biex:intro:visto", "1");
          localStorage.setItem("biex:ap", JSON.stringify({ tam, v: 9, rst: 1, letra: "clara", inter: "normal", mov: "no" }));
          const w = Math.floor((Date.now() - Date.UTC(2026, 11, 13)) / 604800000); localStorage.setItem("biex:temaCiclo", JSON.stringify("sem:" + (w < 0 ? -1 : w)));
          localStorage.setItem("biex:tema", JSON.stringify("dark"));
          // con sesión (el escudo), un plan con su lectura de hoy (el Faro) y la guía ya vista
          localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba"));
          localStorage.setItem("biex:jg:yo", JSON.stringify(yo));
          localStorage.setItem("biex:jg:guia", "1");
          localStorage.setItem("biex:planes", JSON.stringify({ act: "anual", hechos: {}, ini: {}, fechas: {} }));
        } catch (e) {}
      }, [tam, JUEGO_YO]);
      const p = await ctx.newPage(); const et = (w > 700 && w < 1000 || h < 500 ? w + "×" + h : w + " px") + " · tamaño " + tam;
      p.on("pageerror", (e) => anotar(et, [{ k: "error de la página · " + e.message, m: "error de la página · " + e.message }]));
      await p.goto(URL + "#/"); await p.waitForSelector("#vista > *");
      const puesto = await p.evaluate(() => document.documentElement.dataset.tam);
      if (puesto !== String(tam)) throw new Error("la preferencia no se aplicó: " + puesto + " en " + et);
      const asentar = async () => {
        await p.waitForFunction(() => !document.querySelector("#vista .cargando") && !document.documentElement.classList.contains("volviendo"), null, { timeout: 8000 }).catch(() => {});
        await p.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
        await p.waitForTimeout(400);
      };
      if (SOLO !== "cortes") {
        for (const r of LECTURA) {
          await p.evaluate((r) => { location.hash = r; }, r); await asentar();
          // a media página y al principio (con la cabecera del capítulo), cada vez 3 s quieta
          for (const [donde, f] of [["a media página", 0.45], ["al principio", 0]]) {
            await p.evaluate((f) => { const max = document.documentElement.scrollHeight - innerHeight; window.scrollTo(0, Math.round(max * f)); }, f);
            await p.waitForTimeout(3400);
            anotar(et + " " + r + " " + donde, await p.evaluate(flotantes));
          }
        }
      }
      if (SOLO !== "flotantes") {
        for (const r of RUTAS) {
          await p.evaluate((r) => { location.hash = r; }, r); await asentar();
          anotar(et + " " + r, await p.evaluate(cortes, null));
        }
        const ventana = async (nom, ruta, abrir) => {
          await p.evaluate((r) => { location.hash = r; }, ruta); await asentar();
          await p.evaluate(abrir);
          await p.waitForSelector("dialog.modal[open]", { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(600);
          if (!(await p.$("dialog.modal[open]"))) { anotar(et, [{ k: "no se pudo abrir la ventana · " + nom, m: "no se pudo abrir la ventana · " + nom }]); return; }
          anotar(et + " ventana " + nom, await p.evaluate(cortes, "dialog.modal[open]"));
          await p.keyboard.press("Escape"); await p.waitForTimeout(350);
        };
        const clic = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (e) e.click(); })()`;
        await ventana("Libros", "#/MRK/2", clic(".btn-libros"));
        await ventana("capítulo", "#/2TH/1", clic(".btn-cap"));
        await ventana("verso", "#/EPH/2", clic("#vista .vl, #vista .vs"));
        await ventana("palabra", "#/EPH/2/a", clic("#vista .av .pal"));
        await ventana("Aa", "#/MRK/3", clic(".btn-aa"));
        await ventana("buscar", "#/MRK/4", clic(".btn-buscar"));
        await ventana("quién lee", "#/MRK/1", clic(".jg-pres-pill"));
        // L75 (BiEx, 23-dic-2026: «Adelante» tapaba una fila del Historial): su recorrido (abrir una cita y volver atrás) y que la
        // píldora no quede encima del contenido ni del botón del pie
        await p.evaluate(() => { location.hash = "#/MRK/2"; }); await asentar();
        await p.evaluate(clic(".sr-hist")); await p.waitForSelector("dialog.modal[open] .hist a", { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(400);
        await p.evaluate(() => { const a = [...document.querySelectorAll("dialog.modal[open] .hist a")].find((x) => !x.getAttribute("href").startsWith("#/MRK/2")); if (a) a.click(); });
        await asentar(); await p.evaluate(() => history.back());
        await p.waitForSelector("dialog.modal[open] > .m-adelante", { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(600);
        const tapa = await p.evaluate(() => {
          const ad = document.querySelector("dialog.modal[open] > .m-adelante");
          if (!ad) return [{ k: "Historial sin «Adelante» al volver atrás", m: "Historial sin «Adelante» al volver atrás (la prueba no pudo repetir el recorrido)" }];
          const a = ad.getBoundingClientRect();
          return [...ad.parentElement.querySelectorAll(".m-cuerpo, .m-pie > *")].filter((e) => {
            const q = e.getBoundingClientRect();
            return Math.min(a.right, q.right) - Math.max(a.left, q.left) > 1 && Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top) > 1;
          }).map((e) => ({ k: "«Adelante» encima de la ventana · " + e.className.split(" ")[0], m: "«Adelante» queda encima de " + (e.className || e.tagName) + " en el Historial" }));
        });
        anotar(et + " ventana Historial", tapa.concat(await p.evaluate(cortes, "dialog.modal[open]")));
        await p.keyboard.press("Escape"); await p.waitForTimeout(350);
        // L75: las tarjetas de atributos del Árbol, también con «Para dislexia» (pasan de 160 px de alto y la revisión de cajas no las mira)
        await p.evaluate(() => { location.hash = "#/escudrina/arbol"; }); await asentar();
        anotar(et + " #/escudrina/arbol (atributos)", await p.evaluate(async () => {
          const d = document.documentElement, antes = d.dataset.letra, out = [];
          for (const letra of ["clara", "dislexia"]) {
            d.dataset.letra = letra; await new Promise((r) => setTimeout(r, 200)); await document.fonts.ready;
            const li = [...document.querySelectorAll(".ap-atr > li")];
            if (!li.length) out.push({ k: "Árbol sin tarjetas de atributos", m: "Árbol sin tarjetas de atributos (la prueba no las pudo medir)" });
            if (li.some((x) => x.scrollWidth > x.clientWidth + 1)) out.push({ k: "atributo fuera de su tarjeta (" + letra + ")", m: "el nombre o los botones de un atributo se salen de su tarjeta, letra " + letra });
          }
          d.dataset.letra = antes; return out;
        }));
        // L45 (1) · Tanda A: contraste de .jg-etapa en Pergamino (H-01) y holgura de .jg-sala-p sobre .jg-muelle (H-02)
        if (w <= 420 || w === 1280) {
          await p.evaluate(() => { location.hash = "#/escudrina"; }); await asentar();
          const tA = await p.evaluate(() => {
            const out = [], doc = document.documentElement, prevT = doc.dataset.theme || "dark";
            const rgb = (s) => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(s || ""); if (!m) return null; if (m[4] !== undefined && parseFloat(m[4]) < 0.1) return null; return [+m[1], +m[2], +m[3]]; };
            const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
            const cr = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
            const mu = document.querySelector(".jg-muelle");
            let sp = document.querySelector(".jg-sala-p"); const creada = !sp;
            if (creada && mu) {
              sp = document.createElement("button"); sp.className = "jg-sala-p"; sp.type = "button";
              sp.textContent = "Sala prueba · conectando…";
              const pb = document.getElementById("pie-b"); pb ? pb.before(sp) : document.body.append(sp);
            }
            doc.classList.add("jg-con-sala");
            for (const tm of ["dark", "light"]) {
              doc.dataset.theme = tm;
              if (mu && sp) {
                const mr = mu.getBoundingClientRect(), sr = sp.getBoundingClientRect();
                const gap = Math.round(mr.top - sr.bottom);
                if (mr.height > 0 && sr.height > 0 && gap < 4) out.push({ k: "píldora de sala sobre el muelle (" + tm + ")", m: "píldora de sala (.jg-sala-p) demasiado cerca o encima de .jg-muelle en " + tm + " (holgura " + gap + " px, mín. 4 px)" });
              }
              if (tm === "light") {
                const et = document.querySelector(".jg-etapa"), hj = et && et.closest(".jg-yo");
                if (et && hj) {
                  const fg = rgb(getComputedStyle(et).color);
                  const bg = rgb(getComputedStyle(hj).backgroundColor) || rgb(getComputedStyle(document.body).backgroundColor) || [245, 240, 230];
                  const r = fg ? cr(fg, bg) : 0;
                  if (r < 4.5) out.push({ k: "contraste .jg-etapa en Pergamino", m: "etapa (.jg-etapa) con bajo contraste en Pergamino (" + r.toFixed(2) + ":1, mín. 4,5:1)" });
                }
              }
            }
            if (creada && sp) sp.remove();
            doc.classList.remove("jg-con-sala");
            doc.dataset.theme = prevT;
            return out;
          });
          anotar(et + " #/escudrina (L45 A)", tA);
        }
      }
      await ctx.close();
    }
    console.log("· " + w + " px repasado");
  };
  await Promise.all(VISTAS.map(pasar));
  await b.close();
  let fallos = 0;
  for (const [k, v] of hallazgos) {
    const c = CONOCIDOS.find((c) => c.que.test(k) && (!c.en || v.en.every((d) => c.en.test(d))));
    if (!c) fallos++;
    console.log((c ? "⚠ " : "✗ ") + v.m + " — " + v.en.length + " vez(ces), p. ej. " + v.en.slice(0, 3).join("; ") + (c ? " [conocido: " + c.motivo + "]" : ""));
  }
  console.log(fallos ? "✗ solapes: " + fallos + " problema(s) en " + vistas + " vistas" : "✓ solapes: " + vistas + " vistas sin flotantes sobre el texto en reposo ni uno sobre otro, y sin textos cortados");
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
