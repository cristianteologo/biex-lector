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
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const { JUEGO_YO, juego } = require("./solapes");
const URL = process.argv[2] || "http://127.0.0.1:8773/index.html";
const VISTAS = [[280, 653, true], [360, 780, true], [390, 844, true], [412, 915, true], [915, 412, true], [768, 1024, true], [1024, 768, true],
  [1200, 1080, false], [1280, 800, false], [1366, 768, false], [1440, 900, false]]
  .filter((v) => !process.env.ANCHOS || process.env.ANCHOS.split(",").includes(String(v[0])));
const RUTAS = (process.env.RUTAS || "#/ #/libros #/MRK/1 #/MRK/1/a #/JHN/3/o #/cronologia #/datos #/fechas #/falacias #/planes #/planes/anual " +
  "#/lema #/lema/8 #/raices #/raices/repaso #/mapa #/constelacion #/sinopsis/EPH.2.8 #/marcadores #/app #/niveles #/fuente-q " +
  "#/analizar #/ranking #/escudrina #/escudrina/mundo #/escudrina/tesoro #/escudrina/arbol #/escudrina/juntos #/escudrina/mas #/escudrina/ajedrez").split(" ");
const TEMAS = ["dark", "light", "indigo", "sepia"];
// [tamaño, letra, interlineado, letra de los títulos]
const TODOS = [
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((t) => [t, "dislexia", "amplio", "auto"]),
  [9, "clara", "amplio", "cinzel-dec"], [9, "calamo", "amplio", "uncial"], [9, "calamo-suave", "amplio", "casa"], [9, "tinta", "amplio", "tangerine"],
  [9, "clara", "normal", "auto"], [4, "clara", "normal", "auto"], [1, "clara", "normal", "auto"],
];
const ESTADOS = process.env.ESTADOS ? process.env.ESTADOS.split(",").map((i) => TODOS[+i - 1]) : TODOS;
// Casos conocidos que no bloquean (⚠), con su motivo y, si lo tienen, dónde se aceptan (en).
const CONOCIDOS = [];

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
async function preparar(ctx, [tam, letra, inter, tit], tema) {
  await simular(ctx);
  await ctx.addInitScript(([tam, letra, inter, tit, tema, yo]) => {
    try {
      localStorage.setItem("biex:intro:visto", "1");
      localStorage.setItem("biex:ap", JSON.stringify({ tam, v: 9, rst: 1, letra, inter, tit, mov: "no" }));
      localStorage.setItem("biex:tema", JSON.stringify(tema));
      localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba"));
      localStorage.setItem("biex:jg:yo", JSON.stringify(yo));
      localStorage.setItem("biex:jg:guia", "1");
    } catch (e) {}
  }, [tam, letra, inter, tit, tema, YO]);
}

// ---------------------------------------------------------------- la medida, en la página (detector general)
function medir(raizSel) {
  const out = [], W = document.documentElement.clientWidth;
  const raiz = raizSel ? document.querySelector(raizSel) : document.body;
  if (!raiz) return out;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const dis = document.documentElement.dataset.letra === "dislexia";
  const cs = new Map(); const est = (e) => { let s = cs.get(e); if (!s) { s = getComputedStyle(e); cs.set(e, s); } return s; };
  const nombre = (e) => e.tagName.toLowerCase() + [...e.classList].filter((c) => !/^(vis|on|activo|abierta|sel|fuera|en-pie|jg-asoma)$/.test(c)).slice(0, 2).map((c) => "." + c).join("");
  const cadena = (e) => { const a = [nombre(e)]; for (let p = e.parentElement; p && p !== document.body && a.length < 3; p = p.parentElement) a.unshift(nombre(p)); return a.join(" > "); };
  const transp = (c) => !c || c === "transparent" || /rgba?\([^)]*[,/]\s*0(\.0+)?\s*\)$/.test(c);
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
  const vistos = new Set();
  const anotar = (s) => { if (!vistos.has(s)) { vistos.add(s); out.push(s); } };
  // 1) textos e íconos asomados fuera de su caja
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  const textos = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!n.textContent.trim()) continue;
    const pe = n.parentElement; if (!pe || descartado(pe) || pe.ownerSVGElement) continue;
    textos.push(n);
    const c = caja(pe, true); if (!c || descartado(c)) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const cr = c.getBoundingClientRect(), rec = est(c).overflowY !== "visible";
    for (const q of r.getClientRects()) {
      if (q.width < 0.5 || q.height < 0.5) continue;
      const d = partido(q, cr, rec);
      if (d) { anotar((d > 0 ? "texto asomado por un lado (" + d + " px) · " : "texto cortado por arriba o por abajo · ") + cadena(pe) + " en " + nombre(c) + " · «" + n.textContent.trim().slice(0, 30) + "»"); break; }
    }
  }
  for (const s of raiz.querySelectorAll("svg, img")) {
    if (s.ownerSVGElement || descartado(s)) continue;
    const q = s.getBoundingClientRect(); if (q.width < 4 || q.height < 4) continue;
    const c = caja(s, false); if (!c || descartado(c)) continue;
    const d = partido(q, c.getBoundingClientRect(), est(c).overflowY !== "visible");
    if (d) anotar("ícono asomado fuera de su caja · " + cadena(s) + " en " + nombre(c));
  }
  // 2) botones con su contenido más ancho que ellos
  for (const b of raiz.querySelectorAll("button, .btn, [role=button]")) {
    if (descartado(b) || !b.clientWidth) continue;
    if (/(auto|scroll)/.test(est(b).overflowX)) continue;
    if (b.scrollWidth > b.clientWidth + 1) anotar("botón cortado · " + cadena(b) + " · «" + b.textContent.trim().slice(0, 30) + "» (" + b.scrollWidth + " de " + b.clientWidth + " px)");
  }
  // 3) palabras partidas en dos renglones
  const linea = Math.min(W - 32, 640) * 0.8;
  for (const n of textos) {
    const pe = n.parentElement, s = est(pe);
    if (s.whiteSpace === "nowrap" || s.whiteSpace === "pre") continue;
    const guion = s.hyphens === "auto" || s.webkitHyphens === "auto";
    for (const m of n.textContent.matchAll(/[^\s·—–]+/g)) {
      const pal = m[0].replace(/^[«»"“”‘’'(¿¡\[]+|[«»"“”‘’')?!\],.:;…]+$/g, "");
      if (pal.length < 2 || !/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}.,'’-]*$/u.test(pal)) continue; // enlaces, correos, códigos
      const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const qs = [...r.getClientRects()].filter((q) => q.width > 0.5);
      const filas = new Set(qs.map((q) => Math.round(q.top)));
      if (filas.size < 2) continue;
      if (guion && pal.replace(/[^\p{L}]/gu, "").length >= 8) continue; // separación en sílabas, con guion
      const ancho = qs.reduce((a, q) => a + q.width, 0);
      if (ancho > linea) continue; // no cabría ni en un renglón de teléfono (un apodo largo con letra grande)
      anotar("palabra partida · " + cadena(pe) + " · «" + pal + "»");
    }
  }
  // 4) filas de quién lee y de las salas: el nombre con su ancho mínimo
  for (const li of raiz.querySelectorAll(".jg-salas-l > li")) {
    const n = li.querySelector(":scope > .n"); if (!n || descartado(n)) continue;
    const sl = est(li), dentro = li.clientWidth - parseFloat(sl.paddingLeft) - parseFloat(sl.paddingRight);
    const quiere = Math.min(dentro - 50, (dis ? 1.6 : 1) * 6 * rem) - 1;
    if (n.getBoundingClientRect().width < quiere) anotar("nombre apretado en la fila · " + cadena(li) + " (" + Math.round(n.getBoundingClientRect().width) + " px, pide " + Math.round(quiere) + ")");
  }
  return out;
}

// ---------------------------------------------------------------- recorrido
const asentar = async (p) => {
  await p.waitForFunction(() => !document.querySelector("#vista .cargando") && !document.documentElement.classList.contains("volviendo"), null, { timeout: 8000 }).catch(() => {});
  await p.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  await p.waitForTimeout(450);
};
const clic = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`;
const VENTANAS = [["Libros", "#/MRK/2", clic(".btn-libros")], ["capítulo", "#/2TH/1", clic(".btn-cap")], ["verso", "#/EPH/2", clic("#vista .vl, #vista .vs")],
  ["palabra", "#/EPH/2/a", clic("#vista .av .pal")], ["Aa", "#/MRK/3", clic(".btn-aa")], ["buscar", "#/MRK/4", clic(".btn-buscar")]];
const CODIGO = `(${medir.toString()})`;

async function autoprueba() {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, reducedMotion: "reduce", bypassCSP: true });
  await preparar(ctx, [9, "dislexia", "amplio", "auto"], "dark");
  const p = await ctx.newPage();
  await p.goto(URL + "#/escudrina/juntos"); await p.waitForSelector("#vista .jg-tarjeta", { timeout: 15000 }); await asentar(p);
  // lo de antes del arreglo (columnas fijas, la fila en rejilla, la caja de texto con su ancho propio) y un botón con ancho fijo
  await p.addStyleTag({ content: ".jg-redes{grid-template-columns:repeat(3,minmax(0,1fr))!important}.jg-cifras:not(.cuatro){grid-template-columns:repeat(3,minmax(0,1fr))!important}" +
    ".jg-salas-l li{display:grid!important;grid-template-columns:auto 1fr auto!important}.jg-form:not(.col)>input{width:auto!important}.jg-form{flex-wrap:nowrap!important}" +
    ".jg-enlace{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important}.jg-enlace .btn{min-width:0!important}" });
  await p.waitForTimeout(300);
  const out = await p.evaluate(CODIGO + "()");
  await b.close();
  const faltan = [];
  if (!out.some((x) => /^botón cortado · .*jg-(redes|enlace)/.test(x))) faltan.push("el botón cortado");
  if (!out.some((x) => /^palabra partida · .*jg-cifras/.test(x))) faltan.push("la palabra partida");
  if (!out.some((x) => /^nombre apretado/.test(x))) faltan.push("el nombre apretado");
  if (!out.some((x) => /^(texto asomado|ícono asomado).*jg-form/.test(x))) faltan.push("el formulario fuera de su tarjeta");
  if (!out.some((x) => /^(texto|ícono) asomado.*\.btn/.test(x))) faltan.push("el texto o el ícono fuera de su botón");
  if (faltan.length) throw new Error("autoprueba: la prueba no ve " + faltan.join(", ") + "\n" + out.join("\n"));
  console.log("✓ autoprueba: la prueba ve un botón cortado, contenido fuera de su botón, una palabra partida, un nombre apretado y un formulario fuera de su tarjeta");
}

async function barrido(b, hallazgos, cuenta) {
  // de 280 a 1440 px, de 20 en 20, sin recargar: el peor caso y el de siempre (cubre los anchos intermedios y el zoom del navegador)
  for (const [i, e] of [[9, TODOS[8]], [16, TODOS[14]]]) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", bypassCSP: true });
    await preparar(ctx, e, "dark");
    const p = await ctx.newPage(); p.on("pageerror", (x) => cuenta("error de la página · " + x.message, "barrido"));
    await p.goto(URL + RUTAS[0]); await p.waitForSelector("#vista > *");
    for (const r of RUTAS) {
      await p.setViewportSize({ width: 1440, height: 900 });
      await p.evaluate((r) => { location.hash = r; }, r); await asentar(p);
      for (let w = 1440; w >= 280; w -= 20) {
        await p.setViewportSize({ width: w, height: 900 });
        await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
        for (const k of await p.evaluate(CODIGO + "()")) cuenta(k, "barrido " + w + " px · estado " + i + " " + r);
        hallazgos.vistas++;
      }
    }
    await ctx.close();
  }
}

if (process.env.AUTOPRUEBA) autoprueba().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
else (async () => {
  const b = await chromium.launch(); const hallazgos = new Map(); hallazgos.vistas = 0;
  const cuenta = (k, et) => { if (!hallazgos.has(k)) hallazgos.set(k, []); hallazgos.get(k).push(et); };
  if (process.env.BARRIDO) await barrido(b, hallazgos, cuenta);
  else await Promise.all(VISTAS.map(async ([w, h, movil]) => {
    for (const [i, e] of ESTADOS.entries()) {
      const tema = TEMAS[i % TEMAS.length];
      const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, reducedMotion: "reduce", bypassCSP: true });
      await preparar(ctx, e, tema);
      const p = await ctx.newPage(); const et = w + "×" + h + " · tamaño " + e[0] + " · " + e[1] + " · " + e[2] + (e[3] !== "auto" ? " · títulos " + e[3] : "") + " · " + tema;
      p.on("pageerror", (x) => cuenta("error de la página · " + x.message, et));
      await p.goto(URL + RUTAS[0]); await p.waitForSelector("#vista > *");
      const puesto = await p.evaluate(() => { const d = document.documentElement.dataset; return [d.tam, d.letra, d.inter, d.tit || "auto"].join(" "); });
      if (puesto !== e.join(" ")) throw new Error("la preferencia no se aplicó: " + puesto + " en " + et);
      for (const r of RUTAS) {
        await p.evaluate((r) => { location.hash = r; }, r); await asentar(p);
        for (const k of await p.evaluate(CODIGO + "()")) cuenta(k, et + " " + r);
        hallazgos.vistas++;
      }
      if (!process.env.SIN_VENTANAS) for (const [nom, ruta, abrir] of VENTANAS) {
        await p.evaluate((r) => { location.hash = r; }, ruta); await asentar(p);
        if (!(await p.evaluate(abrir))) { cuenta("no se pudo abrir la ventana · " + nom, et); continue; }
        await p.waitForSelector("dialog.modal[open]", { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(600);
        if (!(await p.$("dialog.modal[open]"))) { cuenta("no se pudo abrir la ventana · " + nom, et); continue; }
        for (const k of await p.evaluate(CODIGO + "('dialog.modal[open]')")) cuenta(k + " (ventana " + nom + ")", et);
        hallazgos.vistas++;
        await p.keyboard.press("Escape"); await p.waitForTimeout(350);
      }
      await ctx.close();
    }
    console.log("· " + w + "×" + h + " repasado");
  }));
  await b.close();
  let fallos = 0;
  for (const [k, en] of hallazgos) {
    const c = CONOCIDOS.find((c) => c.que.test(k) && (!c.en || en.every((x) => c.en.test(x))));
    if (!c) fallos++;
    console.log((c ? "⚠ " : "✗ ") + k + " — " + en.length + " vez(ces), p. ej. " + en.slice(0, 3).join("; ") + (c ? " [conocido: " + c.motivo + "]" : ""));
  }
  if (!hallazgos.vistas) { console.log("✗ recortes: no se midió ninguna vista"); process.exit(1); }
  console.log(fallos ? "✗ recortes: " + fallos + " problema(s) en " + hallazgos.vistas + " vistas" : "✓ recortes: " + hallazgos.vistas + " vistas sin textos ni íconos fuera de su caja, botones cortados ni palabras partidas");
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
