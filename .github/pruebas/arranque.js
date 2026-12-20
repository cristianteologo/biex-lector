// Arranque de la app instalada (L44 (2); la corre la revisión automática de cada propuesta; también en local).
// BiEx, 12-dic-2026: «hay un sobresalto en el ícono de BiEx, además esa primera pantalla debería ser espectacular, el logo se puede quedar
// pero debería ser en alta definición y totalmente armónica la entrada de esa pantalla como su salida». Comprueba:
//  1. un solo negro (#050505, el que eligió BiEx en L46) en los tres manifiestos (background_color y theme_color), el theme-color y el
//     <body> de index.html, la cortina (intro-cargador.js) y el fondo de la presentación (intro.js);
//  2. que el logo de la cortina es el de icono/icono.svg (el mismo vectorial, con sus ids con el prefijo bxa-);
//  3. los íconos: cada PNG del tamaño que declara, con sus bordes en #050505 y, fuera del círculo inscrito (los de «any») o de la zona
//     segura del 40 % (los maskable), solo ese negro: ninguna máscara del sistema corta el dibujo ni deja ver otro fondo;
//  4. en el navegador, con ?arranque (como la app instalada): la cortina está antes que <body>, cubre la pantalla con #050505, el logo mide
//     128 × 128 px y queda centrado (como Android dibuja su pantalla de arranque), sus transiciones y animaciones son solo de transform y
//     opacity, la salida empieza cuando la vista ya tiene algo (o a los 4 s), siempre con su fundido (nunca quitada de golpe), y no queda
//     nada después; con «reducir movimiento», el halo no respira y el logo no crece;
//  5. como la app instalada (display-mode standalone, sin ?arranque), lo mismo; sin ?arranque en un navegador automatizado, ninguna
//     cortina (las demás pruebas cuentan con eso);
//  6. con presentación (?arranque&intro=breve): la presentación entra con un fundido encima del logo, la cortina se quita cuando ya la
//     cubre y la salida de la presentación (que anima el código cuadro a cuadro) no lleva una transición encima.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/arranque.js [url]
"use strict";
require("./aislar");
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const URL_BASE = process.argv[2] || "http://127.0.0.1:8766/index.html";
const RAIZ = path.join(__dirname, "..", "..");
const NEGRO = "#050505", TOL = 2; // tolerancia por canal en los PNG (el redondeo del rasterizado)
const IGNORAR = /Failed to load resource|net::ERR_|\/api\/juego|status of 40[0-9]|status of 50[0-9]/;
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), "utf8");
let fallos = 0;
const mal = (m) => { fallos++; console.log("✗ " + m); };
const bien = (m) => console.log("✓ " + m);

// ---------------------------------------------------------------- 1 y 2: en los archivos
function archivos() {
  const iconos = new Map(); // ruta → { tams: Set("WxH"), props: Set, de: Set }
  const sumar = (ruta, tam, props, de) => {
    const e = iconos.get(ruta) || { tams: new Set(), props: new Set(), de: new Set() };
    if (tam) e.tams.add(tam); props.forEach((p) => e.props.add(p)); e.de.add(de); iconos.set(ruta, e);
  };
  let n = 0;
  for (const f of ["manifest.webmanifest", "app-oficial.webmanifest", "app-headless.webmanifest"]) {
    const m = JSON.parse(leer(f));
    for (const k of ["background_color", "theme_color"]) {
      n++;
      if (String(m[k] || "").toLowerCase() !== NEGRO) mal(f + ": " + k + " es «" + m[k] + "» (debe ser " + NEGRO + ", el de la pantalla de arranque)");
    }
    for (const i of m.icons || []) {
      const ruta = String(i.src || "").split(/[?#]/)[0];
      if (/\.png$/i.test(ruta)) sumar(ruta, String(i.sizes || "").toLowerCase(), String(i.purpose || "any").split(/\s+/), f);
    }
  }
  const ix = leer("index.html");
  const tcs = [...ix.matchAll(/<meta\s+name="theme-color"([^>]*)>/g)].filter((x) => !/media=/.test(x[1]));
  if (!tcs.length) mal("index.html: falta <meta name=\"theme-color\">");
  for (const x of tcs) { n++; const c = /content="([^"]+)"/.exec(x[1]); if (!c || c[1].toLowerCase() !== NEGRO) mal("index.html: theme-color es «" + (c && c[1]) + "» (debe ser " + NEGRO + ")"); }
  const bd = /<body[^>]*style="[^"]*background:\s*([^";]+)/.exec(ix); n++;
  if (!bd || bd[1].trim().toLowerCase() !== NEGRO) mal("index.html: el fondo de <body> es «" + (bd && bd[1]) + "» (debe ser " + NEGRO + ")");
  for (const x of ix.matchAll(/<link\s+rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]+\.png)"[^>]*>/g)) {
    const t = /sizes="(\d+x\d+)"/.exec(x[0]);
    sumar(x[1].split(/[?#]/)[0], t ? t[1] : "", [/apple-touch-icon/.test(x[0]) ? "apple" : "any"], "index.html");
  }
  const cg = leer("intro-cargador.js");
  const neg = /var NEGRO = "([^"]+)"/.exec(cg); n++;
  if (!neg || neg[1].toLowerCase() !== NEGRO) mal("intro-cargador.js: el negro de la cortina es «" + (neg && neg[1]) + "» (debe ser " + NEGRO + ")");
  const it = leer("intro.js");
  const fondos = [...it.matchAll(/fondo:\s*\["#[0-9a-f]{3,8}",\s*"(#[0-9a-f]{3,8})"\]/gi)];
  if (fondos.length < 4) mal("intro.js: no se hallaron las 4 paletas de la presentación (fondo: [centro, borde])");
  for (const x of fondos) { n++; if (x[1].toLowerCase() !== NEGRO) mal("intro.js: una paleta termina en «" + x[1] + "» (debe ser " + NEGRO + ")"); }
  const sombra = /host\.style\.cssText = "[^"]*box-shadow:0 0 0 100vmax (#[0-9a-f]+)/i.exec(it); n++;
  if (!sombra || sombra[1].toLowerCase() !== NEGRO) mal("intro.js: el borde de la presentación es «" + (sombra && sombra[1]) + "» (debe ser " + NEGRO + ")");
  if (fallos === 0) bien(n + " colores de manifiestos, index.html, cortina y presentación: todos " + NEGRO);

  // 2. el logo de la cortina = icono/icono.svg (salvo la raíz y el prefijo de los ids, que no chocan con los de la página)
  const f0 = fallos;
  const logo = /var LOGO = '([^']+)'/.exec(cg);
  const interior = (s) => s.slice(s.indexOf(">") + 1).replace(/<\/svg>\s*$/, "");
  const svg = leer("icono/icono.svg").trim();
  if (!logo) mal("intro-cargador.js: no se halló el logo de la cortina (var LOGO = '<svg …>')");
  else {
    const raiz = logo[1].slice(0, logo[1].indexOf(">") + 1);
    for (const a of ['viewBox="0 0 512 512"', 'aria-hidden="true"', 'focusable="false"']) if (!raiz.includes(a)) mal("el logo de la cortina no lleva " + a);
    const esperado = interior(svg).replace(/\bid="([^"]+)"/g, 'id="bxa-$1"').replace(/url\(#([^)]+)\)/g, "url(#bxa-$1)");
    if (interior(logo[1]) !== esperado) {
      const a = interior(logo[1]), b = esperado; let i = 0; while (i < a.length && a[i] === b[i]) i++;
      mal("el logo de la cortina (intro-cargador.js) no es el de icono/icono.svg: difieren desde «" + a.slice(i, i + 60) + "» frente a «" + b.slice(i, i + 60) + "» (rehazlo desde el SVG con los ids con el prefijo bxa-)");
    }
    const ids = [...logo[1].matchAll(/\bid="([^"]+)"/g)].map((x) => x[1]);
    if (ids.some((x) => !x.startsWith("bxa-"))) mal("el logo de la cortina tiene ids sin el prefijo bxa-: " + ids.filter((x) => !x.startsWith("bxa-")).join(", "));
  }
  if (fallos === f0) bien("el logo de la cortina es el de icono/icono.svg (ids con el prefijo bxa-)");
  return iconos;
}

// ---------------------------------------------------------------- 3: los íconos, píxel a píxel (en el navegador)
async function iconos(b, lista) {
  const p = await b.newPage();
  await p.goto(new URL("icono/icon-96.png", URL_BASE).href); // una página del mismo origen: el lienzo puede leer los píxeles
  for (const [ruta, e] of lista) {
    const r = await p.evaluate(async ({ src, mask, tol, negro }) => {
      const img = new Image(); img.src = src;
      try { await img.decode(); } catch (er) { return { error: "no se pudo abrir" }; }
      const w = img.naturalWidth, h = img.naturalHeight, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
      const cx = cv.getContext("2d", { willReadFrequently: true }); cx.drawImage(img, 0, 0);
      const d = cx.getImageData(0, 0, w, h).data, N = [5, 5, 5];
      const fuera = (x, y) => { const i = (y * w + x) * 4; return Math.max(Math.abs(d[i] - N[0]), Math.abs(d[i + 1] - N[1]), Math.abs(d[i + 2] - N[2])) > tol || d[i + 3] < 255; };
      let borde = 0, zona = 0, total = 0, ej = null;
      for (let x = 0; x < w; x++) for (const y of [0, h - 1]) if (fuera(x, y)) borde++;
      for (let y = 0; y < h; y++) for (const x of [0, w - 1]) if (fuera(x, y)) borde++;
      // fuera del círculo de radio R (en px, desde el centro): solo el negro
      const R = (mask ? 0.4 : 0.5) * Math.min(w, h), c0 = (w - 1) / 2, c1 = (h - 1) / 2;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const dd = Math.hypot(x - c0, y - c1);
        if (dd <= R + 1) continue;
        total++;
        if (fuera(x, y)) { zona++; if (!ej) { const i = (y * w + x) * 4; ej = x + "," + y + " = rgb(" + d[i] + "," + d[i + 1] + "," + d[i + 2] + ")"; } }
      }
      return { w, h, borde, zona, total, ej, negro };
    }, { src: new URL(ruta, URL_BASE).href + "?t=" + Date.now(), mask: e.props.has("maskable"), tol: TOL, negro: NEGRO });
    const de = " (" + [...e.de].join(", ") + ")";
    if (r.error) { mal(ruta + ": " + r.error + de); continue; }
    for (const t of e.tams) if (t && t !== r.w + "x" + r.h) mal(ruta + ": mide " + r.w + "×" + r.h + " y se declara " + t + de);
    if (r.borde) mal(ruta + ": " + r.borde + " píxeles del borde no son " + NEGRO + de);
    if (r.zona) mal(ruta + ": " + r.zona + " de " + r.total + " píxeles fuera de " + (e.props.has("maskable") ? "la zona segura (40 %)" : "su círculo inscrito") + " no son " + NEGRO + " (por ejemplo " + r.ej + ")" + de);
    if (!r.borde && !r.zona && ![...e.tams].some((t) => t && t !== r.w + "x" + r.h))
      bien(ruta + ": " + r.w + "×" + r.h + ", bordes en " + NEGRO + " y nada fuera de " + (e.props.has("maskable") ? "la zona segura del 40 %" : "su círculo inscrito"));
  }
  await p.close();
}

// Un ícono anterior y uno nuevo pueden tener el mismo nombre. La petición del manifiesto
// identifica los bytes, incluso si todavía manda un trabajador anterior a este cambio.
async function actualizarIconos(b) {
  const u = new URL(URL_BASE);
  if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw Error("Prueba de íconos solo en local");
  u.hostname = "localhost";
  const m = JSON.parse(leer("manifest.webmanifest"));
  const rutas = [...new Set([...m.icons, ...(m.shortcuts || []).flatMap(s => s.icons || []),
    ...(m.widgets || []).flatMap(w => w.icons || [])].map(i => i.src))];
  const lista = rutas.map(src => {
    const ruta = src.split("?")[0];
    if (!/^icono\/icon-(?:96|192|1024|maskable-1024)\.png$/.test(ruta)) throw Error("Ruta de ícono inesperada");
    const h = require("crypto").createHash("sha1").update(fs.readFileSync(path.join(RAIZ, ruta))).digest("hex").slice(0, 10);
    if (src !== ruta + "?v=" + h + "&biex-consulta=icono") throw Error("Revisar la huella del ícono " + ruta);
    return { ruta, src, h };
  });
  const ctx = await b.newContext({ serviceWorkers: "allow" });
  try {
    const p = await ctx.newPage();
    // Sin scripts del lector ni del juego. La página y el trabajador están en el mismo origen local.
    await p.goto(new URL("icono/icon-96.png", u).href);
    await p.evaluate(async () => {
      await navigator.serviceWorker.register("../sw.js");
      await navigator.serviceWorker.ready;
    });
    await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 6000 });
    const probar = fase => p.evaluate(async ({ lista, fase }) => {
      const c = await caches.open("biex-v1");
      const medir = async r => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-1", await r.arrayBuffer())))
        .slice(0, 5).map(n => n.toString(16).padStart(2, "0")).join("");
      for (const { ruta, src, h } of lista) {
        const clave = "/__copia__/" + ruta;
        if (fase === "anterior") await c.put(clave, new Response("anterior", { headers: { "x-biex-h": "0000000000" } }));
        let recibida = null;
        try { recibida = await medir(await fetch("../" + src, { cache: "no-store" })); } catch (e) { /* sin red ni copia válida */ }
        const copia = await c.match(clave);
        if (fase === "anterior") {
          if (recibida !== null || !copia || await copia.text() !== "anterior") throw Error(ruta + " devolvió o borró la copia anterior");
        } else if (recibida !== h || !copia || await medir(copia) !== h) throw Error(ruta + " no coincide en " + fase);
      }
    }, { lista, fase });
    await ctx.setOffline(true); await probar("anterior");
    await ctx.setOffline(false); await probar("actualización");
    await ctx.setOffline(true); await probar("reapertura sin red");
    bien("El manifiesto pide los PNG por su huella y la copia anterior no suplanta la vigente");
  } finally { await ctx.close(); }
}

// ---------------------------------------------------------------- 4 a 6: en el navegador
// Vigía, antes de todo script de la página: cuándo aparece la cortina, si está antes que <body> y cómo es en ese instante (su primer
// cuadro), cuándo empieza su salida (y si la vista ya tenía algo), cuándo se quita y cómo (con su fundido o de golpe) y, con presentación,
// si esta entra con fundido y la cubre
function vigia() {
  const R = (window.__arr = { antesBody: null, aparece: null, n: 0, geo: null, salida: null, quitada: null, golpe: null, opIntro: null, transIntro: null, fundido: null });
  const ahora = () => performance.now();
  const lista = () => { const v = document.getElementById("vista"), p = v && v.firstElementChild; return !!p && !p.classList.contains("cargando") && !document.documentElement.classList.contains("volviendo"); };
  const medir = (c) => {
    const l = c.querySelector(".bxa-logo"), luz = c.querySelector(".bxa-luz"), rc = c.getBoundingClientRect(), cs = getComputedStyle(c);
    const prop = (lst) => String(lst || "").split(",").map((x) => x.trim()).filter(Boolean);
    const permit = new Set(["transform", "opacity"]), malas = [];
    const repasar = (reglas) => {
      for (const r of reglas) {
        if (r instanceof CSSKeyframesRule) {
          for (const k of r.cssRules) for (let i = 0; i < k.style.length; i++) { const n = k.style[i]; if (!permit.has(n) && n !== "animation-timing-function") malas.push("@keyframes " + r.name + " anima " + n); }
          continue;
        }
        if (r.cssRules) { repasar(r.cssRules); continue; }
        if (!r.style) continue;
        for (const n of prop(r.style.transitionProperty)) if (!permit.has(n)) malas.push(r.selectorText + " lleva transición de " + n);
        if (/bxa-sale/.test(r.selectorText)) for (let i = 0; i < r.style.length; i++) { const n = r.style[i]; if (!permit.has(n) && !/^transition/.test(n)) malas.push(r.selectorText + " cambia " + n + " al salir"); }
      }
    };
    const est = document.getElementById("biex-arranque");
    if (est && est.sheet) repasar(est.sheet.cssRules);
    for (const n of prop(c.style.transitionProperty)) if (!permit.has(n)) malas.push("la cortina lleva transición de " + n);
    return {
      cubre: rc.left <= 0 && rc.top <= 0 && rc.right >= innerWidth && rc.bottom >= innerHeight, fondo: cs.backgroundColor, z: +cs.zIndex,
      logo: l ? { w: l.offsetWidth, h: l.offsetHeight, cx: l.offsetLeft + l.offsetWidth / 2, cy: l.offsetTop + l.offsetHeight / 2 } : null,
      vw: innerWidth, vh: innerHeight, respira: luz ? getComputedStyle(luz).animationName : null, malas,
    };
  };
  const mirarCortina = (c) => {
    // No inferir el tamaño ni el instante de retirada de la superficie del sistema.
    // Observar únicamente la opacidad del primer sello que dibuja la web.
    R.primerSello = null;
    const cuadro = () => {
      if (!c.isConnected) return;
      const l = c.querySelector(".bxa-logo");
      if (l && +getComputedStyle(l).opacity > .01 && R.primerSello == null) R.primerSello = ahora() - R.aparece;
      requestAnimationFrame(cuadro);
    };
    requestAnimationFrame(cuadro);
    new MutationObserver(() => {
      if (c.classList.contains("bxa-sale") && !R.salida) R.salida = { t: ahora() - R.aparece, lista: lista(), trans: c.style.transitionProperty };
    }).observe(c, { attributes: true, attributeFilter: ["class"] });
  };
  const mirarIntro = (h) => {
    new MutationObserver(() => {
      if (R.fundido === null && h.style.opacity === "1") R.fundido = h.getAnimations().some((a) => a.transitionProperty === "opacity");
    }).observe(h, { attributes: true, attributeFilter: ["style"] });
  };
  const obs = new MutationObserver((ms) => {
    for (const m of ms) {
      for (const x of m.addedNodes) {
        if (x.id === "biex-cortina") {
          R.n++;
          if (R.aparece === null) { R.aparece = ahora(); R.antesBody = !document.body; try { R.geo = medir(x); } catch (e) { R.geo = { error: String(e) }; } }
          mirarCortina(x);
        }
        if (x.id === "biex-intro") mirarIntro(x);
      }
      for (const x of m.removedNodes) {
        if (x.id !== "biex-cortina") continue;
        R.quitada = ahora() - R.aparece;
        const h = document.getElementById("biex-intro");
        if (h) { R.opIntro = +getComputedStyle(h).opacity; R.transIntro = h.style.transition; }
        // de golpe: se quitó sin haberse desvanecido y sin la presentación encima
        R.golpe = x.style.opacity !== "0" && !(h && R.opIntro >= 0.95);
      }
    }
  });
  // el script corre al crearse el documento, cuando quizá aún no hay <html>: se espera a que lo haya (antes del primer script)
  const enRaiz = () => obs.observe(document.documentElement, { childList: true });
  if (document.documentElement) enRaiz();
  else { const o = new MutationObserver(() => { if (document.documentElement) { o.disconnect(); enRaiz(); } }); o.observe(document, { childList: true }); }
}
// la app instalada: display-mode standalone y un navegador que no se anuncia como automatizado (sin presentación en esta visita)
function comoApp(permitirPresentacion) {
  const mm = window.matchMedia.bind(window);
  window.matchMedia = (q) => /display-mode:\s*standalone/.test(q)
    ? { matches: true, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; } }
    : mm(q);
  Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false, configurable: true });
  if (permitirPresentacion === true) return;
  try { sessionStorage.setItem("biex:intro:visita", "1"); } catch (e) { /* nada */ }
}

async function escena(b, { nombre, ancho, alto, movil, consulta, app, reducido, intro, sinCortina, lenta }) {
  const ctx = await b.newContext({ viewport: { width: ancho, height: alto }, isMobile: movil, hasTouch: movil, reducedMotion: reducido ? "reduce" : "no-preference" });
  const p = await ctx.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  p.on("console", (m) => { if (m.type() === "error" && !IGNORAR.test(m.text())) errores.push(m.text()); });
  await p.addInitScript(vigia);
  if (app) await p.addInitScript(comoApp);
  // la vista lenta (el libro llega tarde, como con mala red): la cortina espera, con su halo, y nadie la quita de golpe antes (así la
  // quitaba el rescate de app.js a 1,2 s de abrir)
  if (lenta) await ctx.route(/\/datos\/libros\//, (r) => setTimeout(() => r.continue().catch(() => {}), lenta));
  const f0 = fallos, que = nombre + " (" + ancho + " px)";
  const u = URL_BASE + consulta + "#/MRK/1";
  await p.goto(u, { waitUntil: "domcontentloaded" });
  if (sinCortina) {
    await p.waitForTimeout(2500);
    const r = await p.evaluate(() => ({ n: window.__arr.n, est: !!document.getElementById("biex-arranque") }));
    if (r.n || r.est) mal(que + ": hay cortina de arranque sin ?arranque en un navegador automatizado (las demás pruebas cuentan con que no la haya)");
    else bien(que + ": sin cortina");
    await ctx.close(); return;
  }
  // al abrir (en su primer cuadro): la cortina cubre todo con el negro y el logo está en el lugar y del tamaño de la pantalla de arranque
  // del sistema
  await p.waitForFunction(() => window.__arr.geo !== null, null, { timeout: 5000 }).catch(() => {});
  const r0 = await p.evaluate(() => window.__arr), g = r0.geo;
  if (!g) { mal(que + ": no hay cortina de arranque al abrir"); await ctx.close(); return; }
  if (g.error) { mal(que + ": no se pudo medir la cortina: " + g.error); await ctx.close(); return; }
  if (!r0.antesBody) mal(que + ": la cortina llega después de <body> (el primer cuadro no sería el negro con el logo)");
  if (!g.cubre) mal(que + ": la cortina no cubre toda la pantalla");
  if (g.fondo !== "rgb(5, 5, 5)") mal(que + ": el fondo de la cortina es " + g.fondo + " (debe ser " + NEGRO + ")");
  if (!(g.z >= 2147483600)) mal(que + ": la cortina no queda encima de todo (z-index " + g.z + ")");
  if (!g.logo) mal(que + ": la cortina no tiene el logo");
  else {
    if (g.logo.w !== 128 || g.logo.h !== 128) mal(que + ": el logo mide " + g.logo.w + "×" + g.logo.h + " px (Android dibuja el de su pantalla de arranque a 128)");
    if (Math.abs(g.logo.cx - g.vw / 2) > 0.5 || Math.abs(g.logo.cy - g.vh / 2) > 0.5) mal(que + ": el logo no queda centrado (" + g.logo.cx + ", " + g.logo.cy + " en " + g.vw + "×" + g.vh + ")");
  }
  for (const m of g.malas) mal(que + ": " + m + " (la entrada y la salida, solo con transform y opacity)");
  if (reducido ? g.respira !== "none" : g.respira !== "bxa-respira") mal(que + ": el halo " + (reducido ? "respira con «reducir movimiento»" : "no respira (animación «" + g.respira + "»)"));
  // la salida
  await p.waitForFunction(() => window.__arr.quitada !== null, null, { timeout: intro ? 12000 : 7000 }).catch(() => {});
  const r = await p.evaluate(() => window.__arr);
  if (app && r.primerSello != null && r.primerSello < 1150) mal(que + ": aparece un segundo sello antes de la espera");
  if (app && lenta && r.primerSello == null) mal(que + ": falta el sello durante una espera larga");
  if (app && r.salida && r.salida.t < 1150 && r.primerSello != null) mal(que + ": destello en una salida rápida");
  if (r.quitada === null) mal(que + ": la cortina sigue puesta a los " + (intro ? 12 : 7) + " s");
  else if (intro) {
    if (r.fundido !== true) mal(que + ": la presentación no entra con su fundido encima del logo");
    if (!(r.opIntro >= 0.95)) mal(que + ": la cortina se quitó antes de que la presentación la cubriera (opacidad " + r.opIntro + ")");
    if (r.transIntro !== "none") mal(que + ": la presentación conserva su transición de entrada («" + r.transIntro + "») y su salida la anima el código cuadro a cuadro");
  } else {
    if (!r.salida) mal(que + ": la cortina se quitó sin su salida (de golpe)");
    else {
      if (!r.salida.lista && r.salida.t < 3950) mal(que + ": la salida empezó a los " + Math.round(r.salida.t) + " ms, antes de que la vista tuviera algo");
      if (!r.salida.lista) console.log("⚠ " + que + ": la vista tardó más de 4 s y la cortina salió por su plazo");
      if (r.salida.trans && r.salida.trans !== "opacity") mal(que + ": la cortina sale con transición de «" + r.salida.trans + "»");
    }
    if (r.golpe) mal(que + ": la cortina se quitó de golpe, sin desvanecerse");
    if (lenta && r.salida && r.salida.t < lenta) mal(que + ": la cortina salió a los " + Math.round(r.salida.t) + " ms, antes de que llegara el libro (" + lenta + " ms)");
  }
  if (r.n > 1) mal(que + ": la cortina apareció " + r.n + " veces");
  if (reducido && r.salida) {
    const tr = await p.evaluate(() => { const l = document.querySelector("#biex-cortina .bxa-logo"); return l ? getComputedStyle(l).transform : "none"; });
    if (tr !== "none") mal(que + ": con «reducir movimiento», el logo crece al salir (" + tr + ")");
  }
  await p.waitForTimeout(400);
  const fin = await p.evaluate(() => ({
    est: !!document.getElementById("biex-arranque"), ids: document.querySelectorAll('[id^="bxa-"]').length,
    v: (() => { const v = document.getElementById("vista"), x = v && v.firstElementChild; return !!x && !x.classList.contains("cargando"); })(),
  }));
  if (!intro && (fin.est || fin.ids)) mal(que + ": tras la salida quedan " + (fin.est ? "la hoja de estilo de la cortina" : "") + (fin.ids ? " " + fin.ids + " ids bxa-" : ""));
  if (!intro && !fin.v) mal(que + ": la vista no tiene nada tras la salida");
  if (errores.length) mal(que + ": errores de consola: " + errores.slice(0, 4).join(" | "));
  if (fallos === f0) {
    const t = r.salida ? "salida a los " + Math.round(r.salida.t) + " ms con la vista lista, quitada a los " + Math.round(r.quitada) + " ms" : "quitada a los " + Math.round(r.quitada) + " ms, con la presentación encima";
    bien(que + ": cortina antes que <body>, " + NEGRO + ", logo de 128 px centrado, solo transform y opacity; " + t);
  }
  await ctx.close();
}

// Una descarga lenta no debe dejar ver el lector detrás del sello antes de mostrar «Entrar».
async function puertaContinua(b, lenta = true) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  try {
    await ctx.addInitScript(comoApp);
    await ctx.addInitScript(() => {
      window.AudioContext = window.webkitAudioContext = undefined;
      window.huecos = 0;
      const observar = () => {
        const c = document.getElementById("biex-cortina"), h = document.getElementById("biex-intro");
        if (c) window.huboCortina = true;
        if (window.huboCortina && !c && (!h || +getComputedStyle(h).opacity < .98)) window.huecos++;
        if (!h || !h.shadowRoot?.querySelector(".pu-fija")) requestAnimationFrame(observar);
      };
      requestAnimationFrame(observar);
    });
    if (lenta) await ctx.route(/\/intro\.js\?/, r => setTimeout(() => r.continue().catch(() => {}), 2100));
    const p = await ctx.newPage();
    await p.goto(URL_BASE + "?intro=breve#/", { waitUntil: "domcontentloaded" });
    const logo = p.locator("#biex-cortina .bxa-logo svg");
    const original = lenta ? await logo.evaluate(el => el.outerHTML) : null;
    await p.locator(".pu-fija .pu-sello svg").waitFor({ timeout: 11000 });
    if (!lenta) {
      await p.waitForFunction(() => {
        const s = document.getElementById("biex-intro")?.shadowRoot?.querySelector(".pu-fija .pu-sello");
        return s && +getComputedStyle(s).opacity > .98;
      }, null, { timeout: 5000 });
      await p.locator(".sal").click();
      await p.locator("#biex-intro").waitFor({ state: "detached", timeout: 5000 });
      bien("El sello de la puerta rápida no queda oculto al retirar la cortina");
      return;
    }
    if (await p.evaluate(() => window.huecos)) mal("La cortina dejó ver el lector mientras llegaba la presentación");
    for (const [width, height] of [[390,844],[844,390],[280,560],[1280,800]]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(250);
      const capas = await p.locator(".pu-fija .pu-capa").evaluateAll(els => els.map(el => getComputedStyle(el).maskImage));
      if (capas.length !== 2 || capas.some(m => m === "none")) mal(width + " px: las letras pueden cruzar el centro del sello");
      const sello = p.locator(".pu-fija .pu-sello svg");
      const rect = await sello.boundingBox(), boton = await p.locator(".pu-btn").boundingBox();
      if (!rect || rect.width !== 128 || rect.height !== 128 || Math.abs(rect.x + 64 - width / 2) > .5 ||
          Math.abs(rect.y + 64 - height / 2) > .5 || (await sello.evaluate(el => el.outerHTML)) !== original)
        mal(width + " px: el sello cambia al aparecer «Entrar»");
      if (!boton || boton.x < 0 || boton.y + boton.height > height || boton.y < height / 2 + 46)
        mal(width + " px: el botón de entrada invade la marca o sale de la pantalla");
    }
    await p.locator(".sal").click();
    await p.locator("#biex-intro").waitFor({ state: "detached", timeout: 5000 });
    if (await p.locator("#biex-cortina, #biex-sin-barras, #biex-arranque").count()) mal("Queda una capa tras saltar la presentación");
    else bien("Arranque con presentación lenta y giro, mismo sello y lector libre al salir");
  } finally { await ctx.close(); }
}

// Tras más de tres horas la presentación vuelve a ser posible. Hacer llegar el
// capítulo cuando la presentación ya bloqueó el desplazamiento al inicio.
async function reanudarTrasPausa(b, modo, vista, ultimo) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    userAgent: require("playwright").devices["Pixel 5"].userAgent, reducedMotion: "reduce", serviceWorkers: "block" });
  let soltar;
  const espera = new Promise(ok => { soltar = ok; });
  try {
    await ctx.addInitScript(comoApp, true);
    await ctx.addInitScript(({ vista, ultimo }) => {
      const t = Date.now() - 181 * 60000;
      localStorage.setItem("biex:vista", JSON.stringify({ ...vista, t }));
      localStorage.setItem("biex:ultimo", JSON.stringify({ ...ultimo, t }));
    }, { vista, ultimo });
    const p = await ctx.newPage();
    // Dejar que el capítulo se mida con una letra provisional antes de llegar la definitiva.
    let demorada = false;
    if (modo === "a") await p.route("**/fuentes/atkinson-next.woff2*", async r => {
      demorada = true;
      await espera;
      await new Promise(ok => setTimeout(ok, 2400));
      await r.continue();
    });
    await p.route("**/datos/libros/JHN.json*", async r => { await espera; await r.continue(); });
    await p.goto(new URL("./", URL_BASE).href, { waitUntil: "domcontentloaded" });
    await p.locator("#biex-intro").waitFor({ state: "attached", timeout: 7000 });
    soltar();
    await p.waitForSelector("#v51");
    await p.waitForFunction(() => !document.querySelector("html.restaurando, html.volviendo"));
    await p.waitForTimeout(250);
    const a = vista.a;
    const diferencia = async () => {
      const r = await p.locator("#v" + a.v).boundingBox();
      return r ? Math.abs(r.y + a.frac * r.height - a.off) : Infinity;
    };
    if (modo === "a" && !demorada) mal("No se ejercitó la llegada tardía de la letra de Análisis");
    const durante = await diferencia();
    // La presentación con movimiento reducido termina sola. «Saltar» se comprueba en puertaContinua.
    await p.locator("#biex-intro").waitFor({ state: "detached", timeout: 16000 });
    const despues = await diferencia();
    if (durante > 1 || despues > 1 || new URL(p.url()).hash !== vista.h)
      mal(modo + ": la presentación desplazó la lectura tras la pausa (" + durante + " / " + despues + " px)");
    else bien(modo + ": tras 181 min simulados se mantiene el punto de lectura durante la presentación y al salir");
  } finally { soltar(); await ctx.close(); }
}

// El ícono reanuda la lectura. La misma dirección abierta como enlace lleva al verso citado.
async function reanudarCita(b, modo) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    reducedMotion: "reduce", serviceWorkers: "block" });
  try {
    await ctx.addInitScript(comoApp);
    await ctx.addInitScript(() => { window.__anclaPrueba = JSON.parse(localStorage.getItem("biex:vista")); });
    const inicio = new URL("./", URL_BASE).href, cita = inicio + "#/JHN/1/" + modo + "/9";
    const abrir = async (ruta) => {
      const p = await ctx.newPage();
      await p.goto(ruta, { waitUntil: "domcontentloaded" });
      await p.waitForSelector("#v51");
      await p.waitForFunction(() => !document.querySelector("#biex-cortina, #biex-intro, html.restaurando, html.volviendo"));
      await p.evaluate(() => document.fonts.ready.then(() => true));
      return p;
    };
    const p = await abrir(cita);
    // En Análisis las alturas se conocen al entrar en pantalla.
    for (let i = 0; i < 3; i++) {
      await p.locator("#v28").evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await p.waitForTimeout(260);
    }
    await p.close();
    const q = await abrir(inicio);
    const antes = await q.evaluate(() => window.__anclaPrueba);
    if (!antes || !antes.a || !(antes.a.v > 15)) throw Error("No se preparó la lectura avanzada en " + modo);
    const r = await q.locator("#v" + antes.a.v).boundingBox();
    const dif = r ? Math.abs(r.y + antes.a.frac * r.height - antes.a.off) : Infinity;
    if (dif > 1 || new URL(q.url()).hash !== antes.h) mal(modo + ": el ícono perdió el punto de lectura, diferencia " + dif + " px");
    else bien(modo + ": el ícono recupera el verso visible con un margen de 1 px");
    const ultimo = await q.evaluate(() => JSON.parse(localStorage.getItem("biex:ultimo")));
    await q.close();
    await reanudarTrasPausa(b, modo, antes, ultimo);
    let previa;
    if (modo === "a") {
      const f = await ctx.newPage();
      await f.route("**/datos/libros/JHN.json*", r => r.abort());
      await f.goto(inicio);
      await f.locator("#vista .error").waitFor({ timeout: 7000 });
      previa = await f.evaluate(() => window.__anclaPrueba);
      // También si expira la espera máxima de la restauración.
      await f.waitForTimeout(5200);
      await f.close();
    }
    const d = await abrir(cita);
    const guardada = await d.evaluate(() => window.__anclaPrueba);
    if (!guardada || !guardada.a || guardada.a.v < 16) mal(modo + ": la pantalla sin capítulo reemplazó la posición");
    if (previa && JSON.stringify(guardada) !== JSON.stringify(previa)) mal("Una apertura fallida alteró la última vista válida");
    const rect = await d.locator("#v9").boundingBox();
    if (!rect || rect.y >= 844 || rect.y + rect.height <= 0) mal(modo + ": al abrir el enlace no se ve el verso 9");
    else bien(modo + ": un enlace directo sigue mostrando el verso 9");
    if (modo === "l") {
      await d.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await d.waitForFunction(() => scrollY === 0);
      await d.close();
      const arriba = await abrir(inicio);
      if (await arriba.evaluate(() => scrollY > 1 || window.__anclaPrueba.y !== 0)) mal("No se conservó el inicio del capítulo");
      else bien("El inicio del capítulo también es una posición válida");
    }
  } finally { await ctx.close(); }
}

// Un guion retrasado no puede poner la puerta delante de una lectura que ya empezó.
async function presentacionTardia(b) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  let liberar;
  const espera = new Promise(ok => { liberar = ok; });
  try {
    await ctx.addInitScript(comoApp);
    const p = await ctx.newPage();
    await p.route(/\/intro\.js\?/, async r => { await espera; await r.continue(); });
    await p.goto(URL_BASE + "?intro=breve#/JHN/1/l/9", { waitUntil: "domcontentloaded" });
    await p.locator("#v51").waitFor();
    await p.locator("script[data-cancelada]").waitFor({ state: "attached", timeout: 8500 });
    await p.locator("#biex-cortina").waitFor({ state: "detached" });
    liberar();
    await p.waitForLoadState("load");
    if (await p.evaluate(() => !!window.__biexIntro || !!document.querySelector("#biex-intro, #biex-cortina, #biex-sin-barras, #biex-arranque")))
      mal("Una presentación tardía bloqueó la lectura");
    else bien("Si la presentación supera su plazo, la lectura queda libre");
  } finally { liberar(); await ctx.close(); }
}

(async () => {
  const lista = archivos();
  const b = await chromium.launch();
  await iconos(b, lista);
  await actualizarIconos(b);
  const E = [
    { nombre: "?arranque en teléfono", ancho: 360, alto: 780, movil: true, consulta: "?arranque" },
    { nombre: "?arranque en teléfono", ancho: 412, alto: 915, movil: true, consulta: "?arranque" },
    { nombre: "?arranque en escritorio", ancho: 1280, alto: 800, movil: false, consulta: "?arranque" },
    { nombre: "?arranque con «reducir movimiento»", ancho: 412, alto: 915, movil: true, consulta: "?arranque", reducido: true },
    { nombre: "app instalada", ancho: 412, alto: 915, movil: true, consulta: "", app: true },
    { nombre: "app instalada con la vista lenta", ancho: 360, alto: 780, movil: true, consulta: "", app: true, lenta: 2500 },
    { nombre: "sin ?arranque, navegador automatizado", ancho: 412, alto: 915, movil: true, consulta: "", sinCortina: true },
    { nombre: "?arranque con presentación breve", ancho: 412, alto: 915, movil: true, consulta: "?arranque&intro=breve", intro: true },
  ];
  for (const e of E) await escena(b, e);
  await puertaContinua(b, false);
  await puertaContinua(b);
  await presentacionTardia(b);
  for (const modo of ["l", "a"]) await reanudarCita(b, modo);
  await b.close();
  console.log(fallos ? "✗ " + fallos + " fallos" : "✓ arranque de la app instalada correcto");
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
