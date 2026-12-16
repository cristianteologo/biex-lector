// Recortes en las tarjetas de Escudriña con letra grande (16-dic-2026). Con tamaño 9, «Para dislexia» e interlineado amplio en el
// teléfono, los botones de «Invita a leer» se cortaban («WhatsAp», «Faceboo»), las cifras y la escalera partían palabras a media letra
// («confirm/aron», «Trei/nta»), las filas de «Quién está leyendo» y de las salas dejaban el nombre en una franja de dos letras y los
// botones de «Compañía» se salían de su tarjeta. Ya en el tamaño normal, el ícono de WhatsApp, Facebook y Telegram quedaba fuera de su
// botón. Esta prueba recorre Escudriña con sesión simulada (los datos de solapes.js; nada va al servidor del juego) en los 9 tamaños,
// las 5 letras y los dos interlineados, y pide, en las invitaciones (enlace, redes, cifras y escalera), las cifras de «Hoy», las filas
// de quién lee y de las salas, y los formularios:
//   1) ningún botón con su texto o su ícono cortado (lo que tiene dentro cabe en su caja);
//   2) ninguna palabra partida en dos renglones (en la escalera, fuera de «Para dislexia», solo las de 8 letras o más, que se dividen
//      en sílabas con guion, como «Veinti-cuatro», y nunca las cortas como «Treinta» o «Sesenta»);
//   3) nada que se salga de su tarjeta;
//   4) en las filas de quién lee y de las salas, el nombre con al menos su ancho mínimo (si no cabe al lado, el botón pasa debajo).
// Uso: python3 -m http.server 8773 (en la raíz del repositorio) y node .github/pruebas/recortes_juego.js [url]
// Opcional: ANCHOS=360  TAMS=1,9  LETRAS=dislexia  INTERS=amplio  AUTOPRUEBA=1 (estropea a propósito un botón, una palabra, una fila y
// un formulario y comprueba que la prueba los ve)
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const { JUEGO_YO, simularJuego } = require("./solapes");
const URL = process.argv[2] || "http://127.0.0.1:8773/index.html";
const VISTAS = [[280, 640, true], [360, 780, true], [412, 915, true], [1280, 800, false], [1366, 768, false]]
  .filter((v) => !process.env.ANCHOS || process.env.ANCHOS.split(",").includes(String(v[0])));
const TAMS = (process.env.TAMS || "1,2,3,4,5,6,7,8,9").split(",").map(Number);
const LETRAS = (process.env.LETRAS || "clara,calamo,calamo-suave,tinta,dislexia").split(",");
const INTERS = (process.env.INTERS || "normal,amplio").split(",");
const RUTAS = ["#/escudrina", "#/escudrina/mundo", "#/escudrina/juntos"];
const ZONAS = ".jg-enlace, .jg-redes, .jg-cifras, .jg-escalera, .jg-salas-l, .jg-form";

// ---------------------------------------------------------------- la medida, en la página
function medir() {
  const out = [];
  const dis = document.documentElement.dataset.letra === "dislexia";
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const nombre = (e) => e.tagName.toLowerCase() + [...e.classList].slice(0, 2).map((c) => "." + c).join("");
  const visible = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest("[hidden], [inert], [aria-hidden=true]");
  const zonas = [...document.querySelectorAll("#vista :is(" + ZONAS_SEL + ")")].filter(visible);
  for (const z of zonas) {
    const zn = nombre(z), tarjeta = z.closest(".jg-tarjeta");
    // 1) botones: su contenido (texto e ícono) cabe en su caja
    for (const b of z.querySelectorAll(".btn")) {
      if (!visible(b)) continue;
      if (b.scrollWidth > b.clientWidth + 1) out.push("botón cortado · " + zn + " · «" + b.textContent.trim() + "» (" + b.scrollWidth + " de " + b.clientWidth + " px)");
    }
    // 2) ninguna palabra partida en dos renglones
    const w = document.createTreeWalker(z, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const pe = n.parentElement; if (!pe || !visible(pe) || pe.closest("code")) continue; // el enlace se parte a propósito
      const enEscalera = !!pe.closest(".jg-escalera");
      for (const m of n.textContent.matchAll(/[^\s·]+/g)) {
        const palabra = m[0].replace(/[«»"(),.:;]/g, "");
        if (palabra.length < 2) continue;
        if (enEscalera && !dis && palabra.length >= 8) continue;
        const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        const lineas = new Set([...r.getClientRects()].filter((q) => q.width > 0.5).map((q) => Math.round(q.top)));
        if (lineas.size > 1) out.push("palabra partida · " + zn + " · «" + palabra + "»");
      }
    }
    // 3) nada se sale de su tarjeta
    if (tarjeta) {
      const t = tarjeta.getBoundingClientRect();
      for (const e of [z, ...z.querySelectorAll("*")]) {
        if (!visible(e)) continue;
        const q = e.getBoundingClientRect(); if (q.width < 0.5) continue;
        if (q.right > t.right + 0.75 || q.left < t.left - 0.75) { out.push("se sale de su tarjeta · " + zn + " · " + nombre(e) + " (" + Math.round(Math.max(q.right - t.right, t.left - q.left)) + " px)"); break; }
      }
    }
    // 4) filas: el nombre con su ancho mínimo (o la fila entera, si el botón pasó debajo)
    if (z.matches(".jg-salas-l")) {
      for (const li of z.children) {
        const n = li.querySelector(":scope > .n"); if (!n || !visible(n)) continue;
        const cs = getComputedStyle(li), dentro = li.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        const quiere = Math.min(dentro - 50, (dis ? 1.6 : 1) * 6 * rem) - 1;
        if (n.getBoundingClientRect().width < quiere) out.push("nombre apretado en la fila · " + zn + " (" + Math.round(n.getBoundingClientRect().width) + " px, pide " + Math.round(quiere) + ")");
      }
    }
  }
  return { out, zonas: zonas.length };
}
const ZONAS_SEL = ZONAS;

// ---------------------------------------------------------------- la autoprueba: estropea a propósito y comprueba que se ve
async function autoprueba() {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, reducedMotion: "reduce", bypassCSP: true });
  await preparar(ctx, 9, "dislexia", "amplio");
  const p = await ctx.newPage();
  await p.goto(URL + "#/escudrina/juntos"); await p.waitForSelector("#vista .jg-tarjeta", { timeout: 15000 }); await asentar(p);
  await p.addStyleTag({ content: ".jg-redes{grid-template-columns:repeat(3,minmax(0,1fr))!important}.jg-cifras:not(.cuatro){grid-template-columns:repeat(3,minmax(0,1fr))!important}" +
    ".jg-salas-l li{display:grid!important;grid-template-columns:auto 1fr auto!important}.jg-form:not(.col)>input{width:auto!important}.jg-form{flex-wrap:nowrap!important}" });
  await p.waitForTimeout(300);
  const { out } = await p.evaluate(`(${medir.toString().replace("ZONAS_SEL", JSON.stringify(ZONAS))})()`);
  await b.close();
  const faltan = [];
  if (!out.some((x) => /^botón cortado · div\.jg-redes/.test(x))) faltan.push("el botón cortado");
  if (!out.some((x) => /^palabra partida · div\.jg-cifras/.test(x))) faltan.push("la palabra partida");
  if (!out.some((x) => /^nombre apretado/.test(x))) faltan.push("el nombre apretado");
  if (!out.some((x) => /^se sale de su tarjeta · div\.jg-form/.test(x))) faltan.push("el formulario fuera de su tarjeta");
  if (faltan.length) throw new Error("autoprueba: la prueba no ve " + faltan.join(", ") + "\n" + out.join("\n"));
  console.log("✓ autoprueba: la prueba ve un botón cortado, una palabra partida, un nombre apretado y un formulario fuera de su tarjeta");
}

async function preparar(ctx, tam, letra, inter) {
  await simularJuego(ctx);
  await ctx.addInitScript(([tam, letra, inter, yo]) => {
    try {
      localStorage.setItem("biex:intro:visto", "1");
      localStorage.setItem("biex:ap", JSON.stringify({ tam, v: 9, rst: 1, letra, inter, mov: "no" }));
      localStorage.setItem("biex:tema", JSON.stringify("dark"));
      localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba"));
      localStorage.setItem("biex:jg:yo", JSON.stringify(yo));
      localStorage.setItem("biex:jg:guia", "1");
    } catch (e) {}
  }, [tam, letra, inter, JUEGO_YO]);
}
async function asentar(p) {
  await p.waitForFunction(() => !document.querySelector("#vista .cargando") && !document.documentElement.classList.contains("volviendo"), null, { timeout: 8000 }).catch(() => {});
  await p.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
  await p.waitForTimeout(500);
}

if (process.env.AUTOPRUEBA) autoprueba().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
else (async () => {
  const b = await chromium.launch(); const hallazgos = new Map(); let vistas = 0, zonas = 0;
  const codigo = `(${medir.toString().replace("ZONAS_SEL", JSON.stringify(ZONAS))})()`;
  const pasar = async ([w, h, movil]) => {
    for (const letra of LETRAS) for (const inter of INTERS) for (const tam of TAMS) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, reducedMotion: "reduce", bypassCSP: true });
      await preparar(ctx, tam, letra, inter);
      const p = await ctx.newPage(); const et = w + " px · tamaño " + tam + " · " + letra + " · " + inter;
      p.on("pageerror", (e) => { const k = "error de la página · " + e.message; if (!hallazgos.has(k)) hallazgos.set(k, []); hallazgos.get(k).push(et); });
      await p.goto(URL + RUTAS[0]); await p.waitForSelector("#vista > *");
      const puesto = await p.evaluate(() => [document.documentElement.dataset.tam, document.documentElement.dataset.letra, document.documentElement.dataset.inter].join(" "));
      if (puesto !== [tam, letra, inter].join(" ")) throw new Error("la preferencia no se aplicó: " + puesto + " en " + et);
      for (const r of RUTAS) {
        await p.evaluate((r) => { location.hash = r; }, r); await asentar(p);
        const m = await p.evaluate(codigo); vistas++; zonas += m.zonas;
        for (const k of m.out) { if (!hallazgos.has(k)) hallazgos.set(k, []); hallazgos.get(k).push(et + " " + r); }
      }
      await ctx.close();
    }
    console.log("· " + w + " px repasado");
  };
  await Promise.all(VISTAS.map(pasar));
  await b.close();
  for (const [k, en] of hallazgos) console.log("✗ " + k + " — " + en.length + " vez(ces), p. ej. " + en.slice(0, 3).join("; "));
  if (!zonas) { console.log("✗ recortes_juego: no apareció ninguna tarjeta que medir (¿cambió Escudriña o su simulación?)"); process.exit(1); }
  console.log(hallazgos.size ? "✗ recortes_juego: " + hallazgos.size + " problema(s) en " + vistas + " vistas" : "✓ recortes_juego: " + vistas + " vistas (" + zonas + " zonas medidas) sin botones cortados, palabras partidas ni nada fuera de su tarjeta");
  process.exit(hallazgos.size ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
