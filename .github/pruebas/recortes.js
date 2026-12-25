// Recortes (16-dic-2026). Con tamaño 9, «Para dislexia» e interlineado amplio en el teléfono, Escudriña cortaba botones («WhatsAp»,
// «Faceboo», «Compartir»), partía palabras a media letra («confirm/aron», «Trei/nta»), apretaba los nombres de quién lee y de las salas y
// sacaba de su tarjeta los botones de «Compañía»; ya en el tamaño normal, el ícono de las redes quedaba fuera de su botón. Ninguna prueba
// lo veía: solapes.js mira solo Lectura clara con interlineado normal, y pantallas.js, lo que sale de la pantalla. BiEx (16-dic-2026):
// «¿es lo más completo y robusto que podemos programar para que no haya más problemas de esta clase en ninguna otra vista, resolución,
// dispositivo?». Esta prueba no busca elementos con nombre: recorre la página entera con un detector general.
//
// Qué recorre, en cada pantalla (un trabajo de la revisión por pantalla):
//   - todas las vistas (las de solapes.js) y las ventanas de pantallas.js, con sesión de Escudriña simulada (nada va al servidor) y con
//     nombres del largo máximo que acepta el juego (apodos de 20 letras, compañías de 40);
//   - 16 estados por vista, elegidos para cubrir lo que más ensancha: «Para dislexia» con amplio en los 9 tamaños; tamaño 9 con amplio en
//     las otras 4 letras, cada una con una letra de títulos distinta; tamaño 9 con interlineado normal; el tamaño de siempre (4) y el más
//     chico; el tema rota entre los 4 (no cambia medidas, pero así se ve en todos);
//   - pantallas: teléfono 280×653, 360×780, 390×844, 412×915 y en horizontal 915×412; tableta 768×1024 y 1024×768; escritorio 1200×1080,
//     1280×800, 1366×768 y 1440×900;
//   - BARRIDO=1: un trabajo aparte cambia el ancho de 20 en 20 px, de 280 a 1440, sin recargar, en el peor caso y en el de siempre: cubre
//     los anchos intermedios y el zoom del navegador (con 200 % de zoom, una pantalla de 1280 dibuja como una de 640).
// Qué pide, en todo lo que se ve (salvo lo que se desplaza a propósito, lo oculto para lectores de pantalla y lo que flota):
//   1) ningún texto ni ícono asomado fuera de su caja (la caja es el antecesor más cercano con borde, fondo, botón o recorte); lo que queda
//      entero fuera (una diapositiva corrida) no cuenta: cuenta lo que queda partido por el borde;
//   2) ningún botón con su contenido más ancho que él;
//   3) ninguna palabra partida en dos renglones, salvo: con guion (separación en sílabas, desde 8 letras), las que no cabrían ni en un
//      renglón de teléfono (un apodo de 20 letras con letra grande) y lo que no es palabra (enlaces, correos, códigos);
//   4) en las filas de quién lee y de las salas, el nombre con su ancho mínimo (si no cabe al lado, el botón pasa debajo).
// Los casos conocidos van abajo con su motivo, como en solapes.js: quien corrija uno lo quita de aquí.
// Uso: python3 -m http.server 8773 (en la raíz del repositorio) y node .github/pruebas/recortes.js [url]
// Opcional: ANCHOS=360  RUTAS='#/planes'  ESTADOS=1,9  SIN_VENTANAS=1  BARRIDO=1  AUTOPRUEBA=1 (estropea a propósito y comprueba que se ve)
//   NIVEL=completo (ver «Dos niveles», abajo)  ENFOQUE='#/escudrina #/escudrina/juntos' (vistas que reciben además los 45 estados de dos
//   en dos)  PARALELO=3 (páginas a la vez)  CAPTURAS=carpeta (una foto de cada hallazgo)  SALIDA=hallazgos.json  HECHO=hecho.txt (reanuda)
//
// Modos del nivel completo, para los puntos ciegos (BiEx, 16-dic-2026, a la propuesta de cubrirlos: «Acordado: «Te sugiero sumarlo: cubre
// justo lo que hoy se escapa y no frena nada. ¿Lo agrego a la prueba completa?…»», y a los dos niveles: «Sí … acordado»). Ninguno corre en
// la revisión de cada propuesta; se corren con el nivel completo, de vez en cuando:
//   - MOTOR=webkit (o firefox): el motor de Safari (o de Firefox) en vez de Chromium. Firefox no simula teléfonos: mide con ratón.
//   - PUBLICADA=1 SESION=sesion.json [url, por omisión https://bibliaexacta.pages.dev/]: la página publicada, con el contenido real del
//     servidor y la sesión de Escudriña que quien corre la prueba inició él mismo en su navegador y guardó en su equipo (storageState de
//     Playwright). Solo lee: corta todo pedido que no sea GET, HEAD u OPTIONS y cierra la conexión en vivo (nadie aparece leyendo), no
//     simula nada y no toca la sesión. La sesión no se sube nunca a ningún repositorio, y los textos de los hallazgos salen como «…»
//     (pueden ser apodos de otras personas).
//   - MOVIMIENTO=1: con las animaciones encendidas. Mide al terminar cada animación (lo que la persona ve quieto) y, además, congela las
//     animaciones de entrada a la mitad y mide eso aparte (sale con «(a mitad de animación)»; con CAPTURAS, su foto, para mirarla).
//   - ESCALA=1.3 (o 1.5, 2): la letra agrandada por el teléfono o por el navegador de WhatsApp, Instagram o Facebook. Esos navegadores
//     agrandan todo texto de tamaño fijo; la página lo mide y lo compensa en la raíz (zoomTexto, app.js), así que lo que queda agrandado
//     es lo que tiene la letra en píxeles: la prueba multiplica esos tamaños (hojas de estilo y estilos sueltos). Con ESCALA_RAIZ=1,
//     también la raíz (como si la compensación no ocurriera). Sin ESTADOS, mide los tamaños 4 y 9.
// Lo que ninguna máquina ve (cada teléfono real, su navegador dentro de cada app, la muesca y el teclado) queda en la lista de cinco
// minutos que BiEx revisa en su teléfono una vez al mes o tras un cambio grande (vive en el registro privado del proyecto).
const MOTOR = ["webkit", "firefox"].includes(process.env.MOTOR) ? process.env.MOTOR : "chromium";
const PUBLICADA = !!process.env.PUBLICADA, SESION = process.env.SESION || "";
const MOVIMIENTO = !!process.env.MOVIMIENTO;
const ESCALA = +process.env.ESCALA > 1 ? +process.env.ESCALA : 0, ESCALA_RAIZ = !!process.env.ESCALA_RAIZ;
if (PUBLICADA && (!SESION || !require("fs").existsSync(SESION))) { console.log("✗ PUBLICADA pide SESION=archivo con la sesión guardada en tu equipo"); process.exit(1); }
if (!PUBLICADA) require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const PW = require("playwright");
const { JUEGO_YO, juego } = require("./solapes");
const URL = process.argv[2] || (PUBLICADA ? "https://bibliaexacta.pages.dev/" : "http://127.0.0.1:8773/index.html");
const MODO = [MOTOR !== "chromium" ? MOTOR : "", PUBLICADA ? "publicada" : "", MOVIMIENTO ? "con movimiento" : "",
  ESCALA ? "letra del sistema " + Math.round(ESCALA * 100) + " %" + (ESCALA_RAIZ ? " sin compensar" : "") : ""].filter(Boolean).join(" · ");
const VISTAS = [[280, 653, true], [360, 780, true], [390, 844, true], [412, 915, true], [915, 412, true], [768, 1024, true], [1024, 768, true],
  [1200, 1080, false], [1280, 800, false], [1366, 768, false], [1440, 900, false]]
  .filter((v) => !process.env.ANCHOS || process.env.ANCHOS.split(",").includes(String(v[0])));
const RUTAS = (process.env.RUTAS || "#/ #/libros #/MRK/1 #/MRK/1/a #/JHN/3/o #/cronologia #/datos #/fechas #/falacias #/planes #/planes/anual " +
  "#/lema #/lema/8 #/raices #/raices/repaso #/mapa #/constelacion #/sinopsis/EPH.2.8 #/marcadores #/app #/niveles #/fuente-q " +
  "#/analizar #/ranking #/escudrina #/escudrina/mundo #/escudrina/tesoro #/escudrina/arbol #/escudrina/juntos #/escudrina/mas #/escudrina/ajedrez #/escudrina/clasificacion #/escudrina/prestigio #/apocrifos/WIS/15 #/apocrifos/SIR/0 #/apocrifos/SIR/31").split(" ");
const TEMAS = ["dark", "light", "indigo", "sepia"];
// [tamaño, letra, interlineado, letra de los títulos]
const TODOS = [
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((t) => [t, "dislexia", "amplio", "auto"]),
  [9, "clara", "amplio", "cinzel-dec"], [9, "calamo", "amplio", "uncial"], [9, "calamo-suave", "amplio", "casa"], [9, "tinta", "amplio", "tangerine"],
  [9, "clara", "normal", "auto"], [4, "clara", "normal", "auto"], [1, "clara", "normal", "auto"],
];
// Dos niveles (BiEx, 16-dic-2026: «no interesa que se haga lenta, la podemos usar de vez en cuando y podría hacerla […] … también podría
// ser que la completa se haga de 2 en 2 como estándar tras determinados cambios en la página según los lugares en los que hicimos cambios»):
//   - estándar (la revisión de cada propuesta): los 16 estados de arriba en todas las vistas, y en las vistas que la propuesta toca
//     (ENFOQUE, lo calcula la revisión por los archivos cambiados) los 45 de PARES: cada tamaño con cada letra, con el interlineado, el
//     tema y la letra de los títulos repartidos para que también se crucen de dos en dos;
//   - completo (NIVEL=completo, de vez en cuando, fuera de la revisión): las 90 combinaciones que cambian medidas (9 tamaños × 5 letras × 2
//     interlineados) en todas las vistas y ventanas, con el tema y la letra de los títulos rotando, y el barrido de 10 en 10 px.
const LETRAS = ["clara", "calamo", "calamo-suave", "tinta", "dislexia"];
const TITS = ["auto", "cinzel-dec", "uncial", "casa", "tangerine", "calamo", "calamo-suave", "tinta"];
const PARES = [];
for (let t = 1; t <= 9; t++) LETRAS.forEach((l, i) => PARES.push([t, l, (t + i) % 2 ? "amplio" : "normal", TITS[(t * 5 + i) % TITS.length]]));
const COMPLETO = [];
for (const l of LETRAS) for (const inter of ["normal", "amplio"]) for (let t = 1; t <= 9; t++) COMPLETO.push([t, l, inter, TITS[(t + COMPLETO.length) % TITS.length]]);
const NIVEL = process.env.NIVEL === "completo" ? "completo" : "estándar";
const BASE = NIVEL === "completo" ? COMPLETO : TODOS;
const ESTADOS = process.env.ESTADOS ? process.env.ESTADOS.split(",").map((i) => BASE[+i - 1]) : ESCALA ? BASE.filter((e) => e[0] === 4 || e[0] === 9) : BASE;
const ENFOQUE = NIVEL === "completo" ? [] : (process.env.ENFOQUE || "").split(" ").filter(Boolean);
const PARALELO = Math.max(1, +process.env.PARALELO || 1);
const CAPTURAS = process.env.CAPTURAS || ""; // carpeta: una foto de cada hallazgo, la primera vez que aparece
const SALIDA = process.env.SALIDA || "";     // archivo JSON con los hallazgos, que se reescribe tras cada estado
const HECHO = process.env.HECHO || "";       // archivo con lo ya recorrido: si la corrida se corta, la siguiente sigue de ahí
// Casos conocidos que no bloquean (⚠), con su motivo y, si lo tienen, dónde se aceptan (en).
const CONOCIDOS = [];
// PREVIO=hallazgos-de-main.json: la misma prueba corrida sobre main (la revisión lo hace en cada propuesta). Solo bloquea lo que la
// propuesta trae de nuevo (un hallazgo en una vista y un estado donde main no lo tiene); lo que ya estaba en main sale como aviso (⚠),
// para arreglarlo en su propia propuesta. Los píxeles no cuentan al comparar (cambian un poco de una versión a otra).
const PREVIO = process.env.PREVIO || "";

// ---------------------------------------------------------------- Escudriña simulada, con los nombres más largos que acepta
const LARGOS = [["KristianZalgado", "Maximilianoalejandro"], ["Lectura en familia", "Lectura de los evangelios en familia Ruiz"],
  ["Natán", "Bartolomeo Natanael"], ["Rut", "Rutilia Esperanza"], ["Ana", "Anastasia Valentina"], ["Pedro", "Pedro Bartolomé Ruiz"]];
const alargar = (s) => LARGOS.reduce((t, [a, b]) => t.split(JSON.stringify(a)).join(JSON.stringify(b)), s);
const YO = JSON.parse(alargar(JSON.stringify(JUEGO_YO)));
const VIVO = alargar(JSON.stringify({ t: "pres", p: { total: 4, libros: { MRK: 3, JHN: 1 }, caps: { "MRK.1": 3, "JHN.3": 1 }, lectores: [{ a: "Rut", e: "β2", nv: 8, l: "MRK.1" }, { a: "Natán", e: "α1", nv: 3, l: "MRK.1" }] },
  salas: [{ c: "AB12CD", nombre: "Lectura en familia", lc: "MRK.1", anf: "Rut", emb: "β2", n: 2, conectados: 2 }] }));
async function simular(ctx) {
  await ctx.route("**/api/juego/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: alargar(JSON.stringify(juego(r.request().url()))) }));
  await ctx.routeWebSocket(/\/presentes\/ws/, (ws) => {
    ws.onMessage((m) => { if (m === "ping") ws.send("pong"); });
    setTimeout(() => { try { ws.send(VIVO); } catch (e) { /* ya cerrada */ } }, 300);
  });
}
// solo leer, en la página publicada: ningún envío al servidor y nadie aparece leyendo
const cortados = new Set();
async function soloLeer(ctx) {
  await ctx.route(() => true, (r) => {
    const q = r.request();
    if (["GET", "HEAD", "OPTIONS"].includes(q.method())) return r.continue();
    cortados.add(q.method() + " " + new globalThis.URL(q.url()).pathname); return r.abort();
  });
  await ctx.routeWebSocket(() => true, (ws) => ws.close({ code: 4001, reason: "prueba de solo lectura" }));
}
// el contexto de cada recorrido, con los modos: sesión guardada, movimiento, y sin «teléfono» en Firefox (no lo simula)
async function contexto(b, o) {
  const op = Object.assign({}, o, { reducedMotion: MOVIMIENTO ? "no-preference" : "reduce" });
  if (MOTOR === "firefox") { delete op.isMobile; }
  if (PUBLICADA) op.storageState = SESION;
  const ctx = await b.newContext(op);
  if (PUBLICADA) await soloLeer(ctx);
  else if (MOTOR !== "chromium") await require("./aislar").aislar(ctx); // aislar.js parcha solo Chromium
  return ctx;
}
const lanzar = () => PW[MOTOR].launch(MOTOR === "chromium" && process.env.SIN_SANDBOX ? { args: ["--no-sandbox"] } : {});
async function preparar(ctx, [tam, letra, inter, tit], tema) {
  if (!PUBLICADA) await simular(ctx);
  await ctx.addInitScript(([tam, letra, inter, tit, tema, yo, mov, publicada]) => {
    try {
      localStorage.setItem("biex:intro:visto", "1");
      // rst y rtit: los restablecimientos únicos de app.js ya pasaron (si no, cambian la letra y los títulos al arrancar)
      localStorage.setItem("biex:ap", JSON.stringify({ tam, v: 9, rst: 1, rtit: 1, letra, inter, tit, mov }));
      // el tema elegido vale solo en la semana de su elección (rotación semanal de index.html y app.js)
      const w = Math.floor((Date.now() - Date.UTC(2026, 11, 13, 0, 0, 0)) / 604800000);
      localStorage.setItem("biex:tema", JSON.stringify(tema));
      localStorage.setItem("biex:temaCiclo", JSON.stringify("sem:" + (w < 0 ? -1 : w)));
      if (!publicada) { // en la publicada, la sesión es la que trae el archivo (se lee, no se toca)
        localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba"));
        localStorage.setItem("biex:jg:yo", JSON.stringify(yo));
      }
      localStorage.setItem("biex:jg:guia", "1");
    } catch (e) {}
  }, [tam, letra, inter, tit, tema, YO, MOVIMIENTO ? "si" : "no", PUBLICADA]);
}

// ---------------------------------------------------------------- la medida, en la página (detector general)
function medir(raizSel, marcar) {
  for (const e of document.querySelectorAll("[data-recorte]")) e.removeAttribute("data-recorte");
  const out = [], W = document.documentElement.clientWidth;
  const raiz = raizSel ? document.querySelector(raizSel) : document.body;
  if (!raiz) return out;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const dis = document.documentElement.dataset.letra === "dislexia";
  const cs = new Map(); const est = (e) => { let s = cs.get(e); if (!s) { s = getComputedStyle(e); cs.set(e, s); } return s; };
  // las clases de estado (visible, activo, animación pausada fuera de la vista, rotación) cambian con el desplazamiento o el reloj: no
  // forman parte del nombre, para que main y la propuesta nombren igual lo mismo
  const nombre = (e) => e.tagName.toLowerCase() + [...e.classList].filter((c) => !/^(vis|on|activo|abierta|sel|fuera|en-pie|jg-asoma|anim-.+|rota-.+|.*pausa.*)$/.test(c)).slice(0, 2).map((c) => "." + c).join("");
  const cadena = (e) => { const a = [nombre(e)]; for (let p = e.parentElement; p && p !== document.body && a.length < 3; p = p.parentElement) a.unshift(nombre(p)); return a.join(" > "); };
  const transp = (c) => !c || c === "transparent" || /rgba?\([^)]*[,/]\s*0(\.0+)?\s*\)$/.test(c);
  // qué es una caja: un botón o pastilla, algo que recorta, o algo con fondo o borde visibles (donde un texto que asoma se nota)
  const esCaja = (e) => {
    if (e.matches("button, .btn, [role=button], summary, .chip, .pildora")) return true;
    const s = est(e);
    if (s.overflowX !== "visible" || s.overflowY !== "visible") return true;
    if (!transp(s.backgroundColor) || (s.backgroundImage && s.backgroundImage !== "none")) return true;
    return ["Top", "Right", "Bottom", "Left"].some((l) => parseFloat(s["border" + l + "Width"]) > 0 && s["border" + l + "Style"] !== "none" && !transp(s["border" + l + "Color"]));
  };
  // lo que no cuenta: oculto, para lectores de pantalla (recortado a 1 px), o en algo que se desplaza a propósito
  const fuera = new Map();
  const descartado = (e) => {
    if (fuera.has(e)) return fuera.get(e);
    let r = false;
    if (!e || e === document.documentElement) r = false;
    else if (e.ownerSVGElement && e.tagName !== "svg") r = descartado(e.ownerSVGElement);
    else {
      const s = est(e);
      if (s.display === "none" || s.visibility === "hidden" || s.contentVisibility === "hidden" || +s.opacity === 0) r = true;
      // lo de dentro de un <details> cerrado no se ve (el navegador lo maqueta igual): no cuenta, salvo su <summary>
      else if (e.parentElement && e.parentElement.tagName === "DETAILS" && !e.parentElement.open && e.tagName !== "SUMMARY") r = true;
      else if (e.matches("[hidden], [inert], [aria-hidden=true], .sr-only, .sr, .visually-hidden, code, pre, textarea, input, select, noscript")) r = true;
      else if (s.clip !== "auto" && s.clip !== "" || (s.clipPath !== "none" && /inset\(50%|circle\(0|polygon\(0/.test(s.clipPath))) r = true;
      else if (/(auto|scroll)/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1) r = true; // tira que se desplaza
      else r = descartado(e.parentElement);
    }
    fuera.set(e, r); return r;
  };
  // la caja de un elemento: el antecesor más cercano con borde, fondo, recorte o que sea botón; lo que flota (absoluto, fijo) es su propio
  // marco y no se compara con lo de fuera
  const cajas = [new Map(), new Map()];
  const caja = (e, propia) => {
    // propia: el elemento mismo puede ser la caja (un texto dentro de su botón); un ícono se compara con lo que lo contiene
    const m = cajas[propia ? 1 : 0];
    if (m.has(e)) return m.get(e);
    let r = null;
    for (let p = e; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      if ((p !== e || propia) && esCaja(p)) { r = p; break; }
      const s = est(p);
      if (s.position === "absolute" || s.position === "fixed") break;
    }
    m.set(e, r); return r;
  };
  const partido = (q, c, recorta) => {
    // q asoma por un lado de c: lo cruza (una parte dentro y otra fuera), no lo deja entero fuera. Arriba y abajo, solo si c recorta: la
    // caja de las letras es un poco más alta que su tinta
    const t = 1.5, tv = 2;
    const h = (q.left < c.left - t && q.right > c.left + t) || (q.right > c.right + t && q.left < c.right - t);
    const v = recorta && ((q.top < c.top - tv && q.bottom > c.top + tv) || (q.bottom > c.bottom + tv && q.top < c.bottom - tv));
    return h ? (q.right > c.right + t ? Math.round(q.right - c.right) : Math.round(c.left - q.left)) : v ? -1 : 0;
  };
  // recorta por arriba y por abajo: tiene overflow, pero no si se desplaza de verdad en vertical (lo que queda en su borde está a medio
  // desplazar, como el cuerpo de una ventana larga: se ve al desplazarlo)
  const recortaV = (c) => { const s = est(c); return s.overflowY !== "visible" && !(/(auto|scroll)/.test(s.overflowY) && c.scrollHeight > c.clientHeight + 1); };
  const vistos = new Set();
  const anotar = (s, el) => { if (!vistos.has(s)) { vistos.add(s); out.push(s); if (marcar && el && el.setAttribute) el.setAttribute("data-recorte", String(out.length - 1)); } };
  // celda de navegación, rejilla o pestaña: un <a> dentro de nav/[role=tablist]/[role=menubar] o hijo directo de rejilla/flex con caja propia,
  // o un [role=tab], aunque sea transparente y sin borde
  const esCeldaNav = (e) => {
    if (e.matches("[role=tab]")) return true;
    if (e.tagName !== "A") return false;
    if (est(e).display === "inline") return false;
    const p = e.parentElement;
    if (!p) return false;
    if (p.matches("nav, [role=tablist], [role=menubar]")) return true;
    const sp = est(p);
    return /^(grid|inline-grid|flex|inline-flex)$/.test(sp.display) && p.children.length >= 2;
  };
  const cels = new Map();
  const celdaNav = (e) => {
    if (cels.has(e)) return cels.get(e);
    let r = null;
    for (let p = e; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      if (esCeldaNav(p)) { r = p; break; }
      const s = est(p);
      if (s.position === "absolute" || s.position === "fixed") break;
    }
    cels.set(e, r); return r;
  };
  // 1) textos e íconos asomados fuera de su caja
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  const textos = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!n.textContent.trim()) continue;
    const pe = n.parentElement; if (!pe || descartado(pe) || pe.ownerSVGElement) continue;
    textos.push(n);
    const r = document.createRange(); r.selectNodeContents(n);
    const qs = [...r.getClientRects()].filter((q) => q.width >= 0.5 && q.height >= 0.5);
    const c = caja(pe, true);
    if (c && !descartado(c)) {
      const cr = c.getBoundingClientRect(), rec = recortaV(c) && est(c).webkitLineClamp === "none" && est(pe).webkitLineClamp === "none";
      for (const q of qs) {
        const d = partido(q, cr, rec);
        if (d) { anotar((d > 0 ? "texto asomado por un lado (" + d + " px) · " : "texto cortado por arriba o por abajo · ") + cadena(pe) + " en " + nombre(c) + " · «" + n.textContent.trim().slice(0, 30) + "»", c); break; }
      }
    }
    const cel = celdaNav(pe);
    if (cel && cel !== c && !descartado(cel)) {
      const clr = cel.getBoundingClientRect();
      for (const q of qs) {
        const d = partido(q, clr, false);
        if (d > 0) { anotar("texto asomado por un lado (" + d + " px) · " + cadena(pe) + " en " + nombre(cel) + " · «" + n.textContent.trim().slice(0, 30) + "»", cel); break; }
      }
    }
  }
  for (const s of raiz.querySelectorAll("svg, img")) {
    if (s.ownerSVGElement || descartado(s)) continue;
    const q = s.getBoundingClientRect(); if (q.width < 4 || q.height < 4) continue;
    const c = caja(s, false); if (!c || descartado(c)) continue;
    const d = partido(q, c.getBoundingClientRect(), recortaV(c));
    if (d) anotar("ícono asomado fuera de su caja · " + cadena(s) + " en " + nombre(c), c);
  }
  // 1b) botones y campos que asoman fuera de la caja que los contiene (un formulario más ancho que su tarjeta)
  for (const b of raiz.querySelectorAll("button, .btn, [role=button], input:not([type=hidden]), select, textarea")) {
    if (b.matches("input, select, textarea") ? (descartado(b.parentElement) || est(b).display === "none" || est(b).visibility === "hidden" || +est(b).opacity === 0) : descartado(b)) continue;
    const q = b.getBoundingClientRect(); if (q.width < 4 || q.height < 4) continue;
    const c = caja(b, false); if (!c || descartado(c)) continue;
    const d = partido(q, c.getBoundingClientRect(), recortaV(c));
    if (d) anotar("control asomado fuera de su caja" + (d > 0 ? " (" + d + " px)" : "") + " · " + cadena(b) + " en " + nombre(c), c);
  }
  // 2) botones con su contenido más ancho que ellos
  const sobra = (b) => {
    // lo que sobra ha de ser contenido en su sitio: una insignia o un aro que flota (absoluto, fijo) suma al ancho de desplazamiento sin cortar nada
    const r = b.getBoundingClientRect(), sb = est(b);
    const izq = r.left + parseFloat(sb.borderLeftWidth), der = r.right - parseFloat(sb.borderRightWidth);
    const fuera = (q) => q.width > 0.5 && (q.right > der + 1 || q.left < izq - 1);
    const flota = (e) => { for (let x = e; x && x !== b; x = x.parentElement) { const s = est(x); if (s.position === "absolute" || s.position === "fixed") return true; } return false; };
    const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.nodeType === 3) { if (!n.textContent.trim() || flota(n.parentElement)) continue; const g = document.createRange(); g.selectNodeContents(n); if ([...g.getClientRects()].some(fuera)) return true; }
      else if (!flota(n) && n.children.length === 0 && n.tagName !== "BR" && fuera(n.getBoundingClientRect())) return true;
    }
    return false;
  };
  for (const b of raiz.querySelectorAll("button, .btn, [role=button], [role=tab]")) {
    if (descartado(b) || !b.clientWidth) continue;
    if (/(auto|scroll)/.test(est(b).overflowX)) continue;
    if (b.scrollWidth > b.clientWidth + 1 && sobra(b)) anotar("botón cortado · " + cadena(b) + " · «" + b.textContent.trim().slice(0, 30) + "» (" + b.scrollWidth + " de " + b.clientWidth + " px)", b);
  }
  // 3) palabras partidas en dos renglones
  const linea = Math.min(W - 32, 640) * 0.8;
  for (const n of textos) {
    const pe = n.parentElement, s = est(pe);
    if (s.whiteSpace === "nowrap" || s.whiteSpace === "pre") continue;
    const guion = s.hyphens === "auto" || s.webkitHyphens === "auto";
    for (const m of n.textContent.matchAll(/[^\s·—–\-‐‑]+/g)) { // el guion es un corte de renglón legítimo: cada parte se mira sola
      const pal = m[0].replace(/^[«»"“”‘’'(¿¡\[]+|[«»"“”‘’')?!\],.:;…]+$/g, "");
      if (pal.length < 2 || !/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}.,'’]*$/u.test(pal)) continue; // enlaces, correos, códigos
      const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const qs = [...r.getClientRects()].filter((q) => q.width > 0.5);
      const filas = new Set(qs.map((q) => Math.round(q.top)));
      if (filas.size < 2) continue;
      if (guion && pal.replace(/[^\p{L}]/gu, "").length >= 8) continue; // separación en sílabas, con guion
      const ancho = qs.reduce((a, q) => a + q.width, 0);
      if (ancho > linea) continue; // no cabría ni en un renglón de teléfono (un apodo largo con letra grande)
      anotar("palabra partida · " + cadena(pe) + " · «" + pal + "»", pe);
    }
  }
  // 4) filas de quién lee y de las salas: el nombre con su ancho mínimo
  for (const li of raiz.querySelectorAll(".jg-salas-l > li")) {
    const n = li.querySelector(":scope > .n"); if (!n || descartado(n)) continue;
    const sl = est(li), dentro = li.clientWidth - parseFloat(sl.paddingLeft) - parseFloat(sl.paddingRight);
    const quiere = Math.min(dentro - 50, (dis ? 1.6 : 1) * 6 * rem) - 1;
    if (n.getBoundingClientRect().width < quiere) anotar("nombre apretado en la fila · " + cadena(li) + " (" + Math.round(n.getBoundingClientRect().width) + " px, pide " + Math.round(quiere) + ")", li);
  }
  // 5) colisión par-a-par entre textos hermanos visibles en la misma fila dentro del mismo contenedor (sin falsos positivos de cajas de línea
  //    verticales, elementos apilados en columna, bloques content-visibility:auto fuera de vista, recortes por elipsis ni distintos planos fixed/sticky/absolute)
  const planos = new Map();
  const plano = (e) => {
    if (planos.has(e)) return planos.get(e);
    let r = null;
    for (let p = e; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const pos = est(p).position;
      if (pos === "fixed" || pos === "sticky") { r = p; break; }
    }
    planos.set(e, r); return r;
  };
  const planoAbs = (e, hasta) => {
    for (let p = e; p && p !== hasta; p = p.parentElement) {
      if (est(p).position === "absolute") return p;
    }
    return null;
  };
  const recortar = (q, el, hasta) => {
    let l = q.left, t = q.top, r = q.right, b = q.bottom;
    for (let p = el; p && p !== hasta; p = p.parentElement) {
      const sp = est(p);
      if (sp.overflowX !== "visible" || sp.overflowY !== "visible") {
        const pr = p.getBoundingClientRect();
        if (sp.overflowX !== "visible") { l = Math.max(l, pr.left); r = Math.min(r, pr.right); }
        if (sp.overflowY !== "visible") { t = Math.max(t, pr.top); b = Math.min(b, pr.bottom); }
        if (r - l < 1 || b - t < 1) return null;
      }
    }
    return { left: l, top: t, right: r, bottom: b, width: r - l, height: b - t };
  };
  const irs = new Map();
  const itemRect = (e) => { let r = irs.get(e); if (!r) { r = e.getBoundingClientRect(); irs.set(e, r); } return r; };
  const grupos = new Map();
  const rgPar = document.createRange();
  for (const n of textos) {
    const pe = n.parentElement;
    if (!pe || pe.closest("sup, sub, rt, rp")) continue;
    const pl = plano(pe);
    rgPar.selectNodeContents(n);
    const qs0 = [...rgPar.getClientRects()].filter((q) => q.width >= 1 && q.height >= 1);
    if (!qs0.length) continue;
    const txt = n.textContent.trim().slice(0, 20);
    let item = pe;
    for (let d = 0; d < 2; d++) {
      const anc = item.parentElement;
      if (!anc || anc === document.body || anc === document.documentElement) break;
      const sa = est(anc);
      if (sa.contentVisibility === "auto") break;
      if ((sa.position === "fixed" || sa.position === "sticky") && anc !== pl) break;
      if (anc.children.length >= 2 && anc.children.length <= 60 && est(item).contentVisibility !== "auto") {
        const esFila = (/^(flex|inline-flex)$/.test(sa.display) && !/^column/.test(sa.flexDirection)) || /^(grid|inline-grid|table-row)$/.test(sa.display);
        if (esFila) {
          let g = grupos.get(anc);
          if (!g) { g = []; grupos.set(anc, g); }
          const abs = planoAbs(pe, anc);
          const ir = itemRect(item);
          for (const q0 of qs0) {
            const q = recortar(q0, pe, anc);
            if (q) g.push({ item, ir, n, pe, pl, abs, txt, q });
          }
        }
      }
      if (anc === raiz || anc === pl) break;
      item = anc;
    }
  }
  const paresVistos = new Set();
  for (const [anc, g] of grupos) {
    if (g.length < 2) continue;
    g.sort((a, b) => a.q.left - b.q.left);
    for (let i = 0; i < g.length; i++) {
      const a = g[i];
      for (let j = i + 1; j < g.length; j++) {
        const b = g[j];
        if (b.q.left >= a.q.right - 1.5) break;
        if (a.item === b.item || a.n === b.n || a.pl !== b.pl || a.abs !== b.abs) continue;
        if (a.pe.contains(b.pe) || b.pe.contains(a.pe)) continue;
        // descartar hermanos apilados verticalmente (filas distintas o columna) donde solo rozan sus cajas de línea
        const ioy = Math.min(a.ir.bottom, b.ir.bottom) - Math.max(a.ir.top, b.ir.top);
        const ihMin = Math.min(a.ir.height, b.ir.height);
        if (ihMin < 1 || ioy < ihMin * 0.45) continue;
        const ox = Math.min(a.q.right, b.q.right) - Math.max(a.q.left, b.q.left);
        const oy = Math.min(a.q.bottom, b.q.bottom) - Math.max(a.q.top, b.q.top);
        const hMin = Math.min(a.q.height, b.q.height);
        if (ox > 1.5 && oy > hMin * 0.55) {
          const id = a.n.compareDocumentPosition(b.n) & 4 ? a.txt + "\0" + b.txt : b.txt + "\0" + a.txt;
          const pk = nombre(anc) + "\0" + id;
          if (!paresVistos.has(pk)) {
            paresVistos.add(pk);
            anotar("textos encimados · " + nombre(anc) + " (" + Math.round(ox) + " px) · «" + a.txt + "» / «" + b.txt + "»", anc);
          }
        }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- recorrido
const asentar = async (p) => {
  await p.waitForFunction(() => !document.querySelector("#vista .cargando") && !document.documentElement.classList.contains("volviendo"), null, { timeout: 8000 }).catch(() => {});
  await p.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  if (MOVIMIENTO) await p.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running" && isFinite(a.effect && a.effect.getComputedTiming().endTime)), null, { timeout: 6000 }).catch(() => {});
  // los libros de la Septuaginta fuera del canon hebreo (L93) se miden con el aparato de sus primeros versos abierto
  if (await p.evaluate(() => { const l = location.hash.startsWith("#/apocrifos/") ? [...document.querySelectorAll('.kp-obra-b button[aria-expanded="false"]')].slice(0, 12) : []; l.forEach((e) => e.click()); return l.length; })) await p.waitForTimeout(150);
  await p.waitForTimeout(450);
};
// con movimiento: congela a la mitad las animaciones que tienen fin (las de entrada) y dice cuántas; reanudar las suelta
const congelar = () => { window.__biexCong = []; for (const a of document.getAnimations()) { const t = a.effect && a.effect.getComputedTiming(); if (a.playState === "running" && t && isFinite(t.endTime) && t.endTime > 0) { a.pause(); a.currentTime = t.endTime / 2; window.__biexCong.push(a); } } return window.__biexCong.length; };
const reanudar = () => { for (const a of window.__biexCong || []) try { a.play(); } catch (e) {} window.__biexCong = []; };
async function aMitad(p, et, raiz, sufijo) {
  if (!MOVIMIENTO) return;
  if (await p.evaluate(congelar)) await medirYAnotar(p, et, raiz, (sufijo || "") + " (a mitad de animación)");
  await p.evaluate(reanudar);
}
// letra del sistema: multiplica los tamaños de letra fijos (sin em, rem ni %), una sola vez cada regla y cada estilo suelto
const escalar = ([z, raiz]) => {
  const hecho = window.__biexEsc || (window.__biexEsc = new WeakSet());
  const fijo = (v) => v && /px|pt|vw|vh|vmin|vmax/.test(v) && !/(^|[^a-z])(r?em|ex|ch|%)/.test(v);
  const ver = (st, esRaiz) => {
    if (hecho.has(st)) return; hecho.add(st);
    if (esRaiz && !raiz) return;
    const v = st.getPropertyValue("font-size");
    if (fijo(v) || (esRaiz && v)) st.setProperty("font-size", "calc((" + v + ") * " + z + ")", st.getPropertyPriority("font-size"));
  };
  const reglas = (lista) => { for (const r of lista) { if (r.style) ver(r.style, /^(html|:root)(\.[\w-]+)?$/.test((r.selectorText || "").trim())); if (r.cssRules) reglas(r.cssRules); } };
  for (const h of document.styleSheets) { try { reglas(h.cssRules); } catch (e) { /* hoja de otro sitio */ } }
  for (const e of document.querySelectorAll("[style]")) ver(e.style, e === document.documentElement);
};
const clic = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`;
const VENTANAS = [["Libros", "#/MRK/2", clic(".btn-libros")], ["capítulo", "#/2TH/1", clic(".btn-cap")], ["verso", "#/EPH/2", clic("#vista .vl, #vista .vs")],
  ["palabra", "#/EPH/2/a", clic("#vista .av .pal")], ["Aa", "#/MRK/3", clic(".btn-aa")], ["buscar", "#/MRK/4", clic(".btn-buscar")],
  ["ficha de Sirácida", "#/apocrifos", clic('#vista .lib-chip[title*="[Sirácida]"]')]];
const CODIGO = `(${medir.toString()})`;

async function autoprueba() {
  const b = await lanzar();
  const ctx = await contexto(b, { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, bypassCSP: true });
  await preparar(ctx, [9, "dislexia", "amplio", "auto"], "dark");
  const p = await ctx.newPage();
  await p.goto(URL + "#/escudrina/juntos"); await p.waitForSelector("#vista .jg-tarjeta", { timeout: 15000 }); await asentar(p);
  // lo de antes del arreglo (columnas fijas, la fila en rejilla, la caja de texto con su ancho propio), un botón con ancho fijo
  // y la barra inferior .jg-muelle angosta como antes (enlaces <a> sin borde y textos encimados)
  await p.addStyleTag({ content: ".jg-redes{grid-template-columns:repeat(3,minmax(0,1fr))!important}.jg-redes>*{grid-column:auto!important}.jg-cifras:not(.cuatro){grid-template-columns:repeat(3,minmax(0,1fr))!important}" +
    ".jg-salas-l li{display:grid!important;grid-template-columns:auto 1fr auto!important}.jg-form:not(.col)>input{width:auto!important}.jg-form{flex-wrap:nowrap!important}" +
    ".jg-enlace{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important}.jg-enlace .btn{min-width:0!important}" +
    ".jg-muelle{width:260px!important}.jg-muelle a{font-size:13px!important;padding:8px 2px 7px!important}" });
  await p.waitForTimeout(300);
  const out = await p.evaluate(CODIGO + "()");
  await b.close();
  const faltan = [];
  if (!out.some((x) => /^botón cortado · .*jg-(redes|enlace)/.test(x))) faltan.push("el botón cortado");
  if (!out.some((x) => /^palabra partida · .*jg-cifras/.test(x))) faltan.push("la palabra partida");
  if (!out.some((x) => /^nombre apretado/.test(x))) faltan.push("el nombre apretado");
  if (!out.some((x) => /^(texto asomado|ícono asomado|control asomado|botón cortado).*jg-form/.test(x))) faltan.push("el formulario que no cabe en su tarjeta");
  if (!out.some((x) => /^(texto|ícono) asomado.*\.btn/.test(x))) faltan.push("el texto o el ícono fuera de su botón");
  if (!out.some((x) => /^texto asomado.*\.jg-muelle.*en a/.test(x))) faltan.push("el texto fuera de un <a> sin borde");
  if (!out.some((x) => /^textos encimados · nav\.jg-muelle/.test(x))) faltan.push("los textos hermanos encimados");
  if (faltan.length) throw new Error("autoprueba: la prueba no ve " + faltan.join(", ") + "\n" + out.join("\n"));
  console.log("✓ autoprueba: la prueba ve botón cortado, contenido fuera de su botón, palabra partida, nombre apretado, formulario que no cabe, texto fuera de <a> sin borde y textos hermanos encimados");
}

// ---------------------------------------------------------------- registro de hallazgos (y, si se pide, fotos, salida y reanudar)
const fs = require("fs"), path = require("path");
const hallazgos = new Map(); let vistas = 0;
const hecho = new Set(HECHO && fs.existsSync(HECHO) ? fs.readFileSync(HECHO, "utf8").split("\n").filter(Boolean) : []);
if (SALIDA && fs.existsSync(SALIDA) && hecho.size) for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(SALIDA, "utf8")))) hallazgos.set(k, v);
const guardar = (clave) => {
  if (HECHO && clave) fs.appendFileSync(HECHO, clave + "\n");
  if (SALIDA) fs.writeFileSync(SALIDA, JSON.stringify(Object.fromEntries(hallazgos), null, 1));
};
if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });
async function medirYAnotar(p, et, raiz, sufijo) {
  if (ESCALA) await p.evaluate(escalar, [ESCALA, ESCALA_RAIZ]).catch(() => {});
  if (MODO) et = et + " · " + MODO;
  const out = await p.evaluate(CODIGO + "(" + JSON.stringify(raiz || null) + ", " + !!CAPTURAS + ")");
  const parDoble = await p.evaluate(() => [...document.querySelectorAll(".jg-mini")].filter((e) => /\)\)/.test(e.textContent || "")).map((e) => "paréntesis doble · «" + (e.textContent || "").trim().slice(0, 60) + "»"));
  for (const x of parDoble) out.push(x);
  vistas++;
  for (const [i, k0] of out.entries()) {
    // en la publicada, el texto puede ser el apodo de otra persona: no se guarda (reglas del proyecto: ningún dato de cuentas)
    const k = (PUBLICADA ? k0.replace(/ · «.*»/, " · «…»") : k0) + (sufijo || "");
    const nuevo = !hallazgos.has(k);
    if (nuevo) hallazgos.set(k, []);
    hallazgos.get(k).push(et);
    if (nuevo && CAPTURAS) {
      const n = hallazgos.size, arch = path.join(CAPTURAS, String(n).padStart(4, "0") + ".png");
      try { const l = p.locator('[data-recorte="' + i + '"]').first(); await l.scrollIntoViewIfNeeded({ timeout: 2000 }); await l.screenshot({ path: arch, timeout: 4000 }); hallazgos.get(k).unshift("foto " + path.basename(arch)); }
      catch (e) { /* sin foto: el elemento se movió */ }
    }
  }
}

async function barrido(b) {
  // sin recargar, el ancho baja de 1440 a 280 px: el peor caso y el de siempre (de 20 en 20); en el nivel completo, de 10 en 10 y además
  // tamaño 9 con Lectura clara amplio y tamaño 1 con dislexia (cubre los anchos intermedios y el zoom del navegador)
  const paso = NIVEL === "completo" ? 10 : 20;
  const estados = NIVEL === "completo" ? [TODOS[8], TODOS[14], [9, "clara", "amplio", "auto"], TODOS[0]] : [TODOS[8], TODOS[14]];
  for (const e of estados) {
    const clave = "barrido|" + e.join(" ") + (MODO ? "|" + MODO : "");
    if (hecho.has(clave)) continue;
    const ctx = await contexto(b, { viewport: { width: 1440, height: 900 }, bypassCSP: true });
    await preparar(ctx, e, "dark");
    const p = await ctx.newPage(); p.on("pageerror", (x) => { const k = "error de la página · " + x.message; if (!hallazgos.has(k)) hallazgos.set(k, []); hallazgos.get(k).push("barrido"); });
    await p.goto(URL + RUTAS[0]); await p.waitForSelector("#vista > *");
    for (const r of RUTAS) {
      await p.setViewportSize({ width: 1440, height: 900 });
      await p.evaluate((r) => { location.hash = r; }, r); await asentar(p);
      for (let w = 1440; w >= 280; w -= paso) {
        await p.setViewportSize({ width: w, height: 900 });
        await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
        await medirYAnotar(p, "barrido " + w + " px · " + e.slice(0, 3).join(" · ") + " " + r);
      }
    }
    await ctx.close(); guardar(clave);
  }
}

async function recorrer(b, [w, h, movil], e, i, rutas, ventanas) {
  const tema = TEMAS[i % TEMAS.length];
  const et = w + "×" + h + " · tamaño " + e[0] + " · " + e[1] + " · " + e[2] + (e[3] !== "auto" ? " · títulos " + e[3] : "") + " · " + tema;
  const clave = w + "×" + h + "|" + e.join(" ") + "|" + tema + "|" + rutas.length + (MODO ? "|" + MODO : "");
  if (hecho.has(clave)) return;
  const ctx = await contexto(b, { viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, bypassCSP: true });
  await preparar(ctx, e, tema);
  const p = await ctx.newPage();
  p.on("pageerror", (x) => { const k = "error de la página · " + x.message; if (!hallazgos.has(k)) hallazgos.set(k, []); hallazgos.get(k).push(et); });
  await p.goto(URL + rutas[0]); await p.waitForSelector("#vista > *");
  const puesto = await p.evaluate(() => { const d = document.documentElement.dataset; return [d.tam, d.letra, d.inter, d.tit || "auto", d.theme].join(" "); });
  if (puesto !== [...e, tema].join(" ")) throw new Error("la preferencia no se aplicó: " + puesto + " en " + et);
  for (const r of rutas) {
    await p.evaluate((r) => { location.hash = r; }, r);
    if (MOVIMIENTO) { await p.waitForFunction(() => !document.querySelector("#vista .cargando"), null, { timeout: 8000 }).catch(() => {}); await aMitad(p, et + " " + r); }
    await asentar(p);
    await medirYAnotar(p, et + " " + r);
  }
  if (ventanas) for (const [nom, ruta, abrir] of VENTANAS) {
    await p.evaluate((r) => { location.hash = r; }, ruta); await asentar(p);
    const no = () => { const k = "no se pudo abrir la ventana · " + nom; if (!hallazgos.has(k)) hallazgos.set(k, []); hallazgos.get(k).push(et); };
    if (!(await p.evaluate(abrir))) { no(); continue; }
    await p.waitForSelector("dialog.modal[open]", { timeout: 4000 }).catch(() => {});
    await aMitad(p, et, "dialog.modal[open]", " (ventana " + nom + ")");
    await p.waitForTimeout(600);
    if (!(await p.$("dialog.modal[open]"))) { no(); continue; }
    await medirYAnotar(p, et, "dialog.modal[open]", " (ventana " + nom + ")");
    await p.keyboard.press("Escape"); await p.waitForTimeout(350);
  }
  await ctx.close(); guardar(clave);
}

if (process.env.AUTOPRUEBA) autoprueba().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
else (async () => {
  const b = await lanzar();
  if (process.env.BARRIDO) await barrido(b);
  else {
    const tareas = [];
    for (const v of VISTAS) {
      ESTADOS.forEach((e, i) => tareas.push([v, e, i, RUTAS, !process.env.SIN_VENTANAS]));
      if (ENFOQUE.length) PARES.forEach((e, i) => tareas.push([v, e, i, ENFOQUE, false]));
    }
    let sig = 0;
    const obrero = async () => { while (sig < tareas.length) { const t = tareas[sig++]; await recorrer(b, ...t); } };
    await Promise.all(Array.from({ length: Math.max(PARALELO, VISTAS.length > 1 && PARALELO === 1 ? VISTAS.length : PARALELO) }, obrero));
    console.log("· nivel " + NIVEL + (MODO ? " (" + MODO + ")" : "") + ": " + VISTAS.map((v) => v[0] + "×" + v[1]).join(", ") + " · " + ESTADOS.length + " estados en " + RUTAS.length + " vistas" +
      (ENFOQUE.length ? " y " + PARES.length + " (de dos en dos) en " + ENFOQUE.join(" ") : ""));
  }
  await b.close();
  guardar("");
  let fallos = 0;
  // Al comparar con main no cuentan los píxeles ni el texto: un consejo que cambia cada 3 minutos, unos ejemplos que rotan o unas piedras
  // en otro orden nombran distinto lo mismo. Lo que se compara es cuántas veces sale cada forma (qué falla y en qué elemento) en cada
  // vista y estado: la propuesta no puede tener más que main. Primero se descuentan las coincidencias exactas y luego las de forma.
  const sinPx = (k) => k.replace(/ \((\d+ px(, pide \d+)?|\d+ de \d+ px)\)/g, "");
  const forma = (k) => sinPx(k).replace(/ · «.*»(?=( \(ventana [^)]*\))?$)/, "");
  const enMain = new Set(), cupo = new Map();
  const sumar = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  if (PREVIO) for (const [k, en] of Object.entries(JSON.parse(fs.readFileSync(PREVIO, "utf8")))) for (const x of en) { enMain.add(sinPx(k) + "|" + x); sumar(cupo, forma(k) + "|" + x); }
  const exactos = new Set();
  if (PREVIO) for (const [k, en] of hallazgos) for (const x of en) { const f = forma(k) + "|" + x; if (enMain.has(sinPx(k) + "|" + x) && cupo.get(f) > 0) { cupo.set(f, cupo.get(f) - 1); exactos.add(k + "|" + x); } }
  const yaEnMain = (k, x) => { if (exactos.has(k + "|" + x)) return true; const f = forma(k) + "|" + x; if (cupo.get(f) > 0) { cupo.set(f, cupo.get(f) - 1); return true; } return false; };
  const previos = [];
  for (const [k, en0] of hallazgos) {
    const en = en0.filter((x) => !/^foto /.test(x));
    const c = CONOCIDOS.find((c) => c.que.test(k) && (!c.en || en.every((x) => c.en.test(x))));
    const nuevos = PREVIO ? en.filter((x) => !yaEnMain(k, x)) : en;
    if (!c && nuevos.length) { fallos++; console.log("✗ " + k + " — " + nuevos.length + " vez(ces)" + (PREVIO ? " que main no tiene" : "") + ", p. ej. " + nuevos.slice(0, 3).join("; ")); }
    else previos.push((c ? "⚠ " : "⚠ ya en main · ") + k + " — " + en.length + " vez(ces), p. ej. " + en.slice(0, 2).join("; ") + (c ? " [conocido: " + c.motivo + "]" : ""));
  }
  if (previos.length) {
    console.log("· " + previos.length + " hallazgo(s) que ya estaban (no bloquean; van a su propia propuesta):");
    for (const l of previos.slice(0, 60)) console.log(l);
    if (previos.length > 60) console.log("  … y " + (previos.length - 60) + " más (SALIDA los guarda todos)");
  }
  if (cortados.size) console.log("· solo lectura: se cortaron " + cortados.size + " envíos al servidor: " + [...cortados].slice(0, 6).join(", "));
  if (!vistas && !hecho.size) { console.log("✗ recortes: no se midió ninguna vista"); process.exit(1); }
  console.log(fallos ? "✗ recortes: " + fallos + " problema(s) nuevo(s) en " + vistas + " vistas" : "✓ recortes: " + vistas + " vistas sin " + (PREVIO ? "recortes nuevos respecto de main" : "textos ni íconos fuera de su caja, botones cortados ni palabras partidas"));
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
