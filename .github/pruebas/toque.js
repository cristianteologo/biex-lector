// El toque (L81; BiEx, 23-dic-2026: «aparece un cuadro en el ícono, es molesto … hay que verificar en donde más puede estar saliendo»).
//   1. en cada vista y ventana, ningún elemento lleva el resaltado que Android pinta al tocar (-webkit-tap-highlight-color);
//   2. el foco del teclado se ve (contorno) y no cambia la forma de ningún botón;
//   3. la escarcha: sale al tocar un botón, no al desplazar, ni con el teclado, ni sobre un verso, ni con «Sin animaciones»; mueve solo
//      transform y opacity, dura menos de medio segundo, queda sobre la ventana abierta, no recibe toques y no deja nada en la página.
// Puerto 8766. AUTOPRUEBA=1 devuelve el resaltado y el redondeo de antes y comprueba que la prueba los ve.
require("./aislar");
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html", AUTO = process.env.AUTOPRUEBA === "1";
const src = fs.readFileSync(path.join(__dirname, "escudrina_muelle.js"), "utf8");
const { mockRespuesta, YO_BASE } = new Function(src.slice(src.indexOf("const YO_BASE"), src.indexOf("async function probarVista")) + "; return { mockRespuesta, YO_BASE };")();
YO_BASE.frag = { n: 24, c: 0, meta: 70, pf: 9, pd: 4, pz: 30, za: 0 };
const RUTAS = ["#/", "#/MRK/2", "#/raices", "#/planes", "#/escudrina", "#/escudrina/arbol", "#/escudrina/tesoro", "#/escudrina/juntos", "#/escudrina/mas"];

(async () => {
  const b = await chromium.launch(), fallos = [], mal = (x) => { fallos.push(x); console.error("✗ " + x); };
  const ctx = await b.newContext({ bypassCSP: true, viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
  await ctx.route("**/api/juego/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(mockRespuesta(r.request().url())) }));
  await ctx.addInitScript((yo) => { try {
    localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba-123")); localStorage.setItem("biex:jg:yo", JSON.stringify(yo)); localStorage.setItem("biex:jg:guia", "1");
    localStorage.setItem("biex:dsl2", JSON.stringify({ t: Date.now(), k: 9, an: Date.now() }));
  } catch (e) { /* nada */ } }, YO_BASE);
  const p = await ctx.newPage(), c = await ctx.newCDPSession(p);
  p.on("pageerror", (e) => mal("error de la página: " + e.message));
  const ve = async (d) => {
    if (AUTO) await p.addStyleTag({ content: "html { -webkit-tap-highlight-color: rgba(51, 181, 229, .4) } :focus-visible { border-radius: 4px !important }" });
    const r = await p.evaluate(() => {
      const nom = (e) => e.tagName.toLowerCase() + (typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/).join(".") : "");
      const todos = [], mira = (raiz) => { for (const e of raiz.querySelectorAll("*")) { todos.push(e); if (e.shadowRoot) mira(e.shadowRoot); } }; mira(document);
      const cuadro = new Set(), forma = new Set(), sin = new Set(); let n = 0;
      for (const e of todos) if (!/^rgba\(\d+, \d+, \d+, 0\)$/.test(getComputedStyle(e).webkitTapHighlightColor)) cuadro.add(nom(e));
      const antes = document.activeElement, vistos = new Set();
      for (const e of document.querySelectorAll("button, a[href], summary, [role=button]")) {
        if (!e.getClientRects().length || e.disabled || vistos.has(nom(e))) continue; vistos.add(nom(e)); e.blur();
        const a = getComputedStyle(e).borderRadius; e.focus({ preventScroll: true, focusVisible: true }); if (!e.matches(":focus-visible")) continue; n++;
        const s = getComputedStyle(e); if (a !== "0px" && s.borderRadius !== a) forma.add(nom(e) + " " + a + " → " + s.borderRadius); e.blur();
      }
      if (antes && antes.focus) antes.focus({ preventScroll: true });
      return { total: todos.length, cuadro: [...cuadro], forma: [...forma], n };
    });
    console.log("  " + d + ": " + r.total + " elementos, " + r.n + " clases con foco");
    if (r.cuadro.length) mal(d + ": con el cuadro del toque, " + r.cuadro.length + " clases: " + r.cuadro.slice(0, 5).join(" · "));
    if (r.forma.length) mal(d + ": el foco cambia la forma de " + r.forma.length + ": " + r.forma.slice(0, 5).join(" · "));
  };
  for (const r of RUTAS) { await p.goto(URL + r); await p.reload(); await p.waitForTimeout(1800); await ve(r); }
  await p.goto(URL + "#/MRK/2"); await p.reload(); await p.waitForTimeout(2000);
  for (const v of [".btn-buscar", ".btn-libros", ".btn-guia", ".btn-herr", ".btn-aa"]) { await p.tap("header " + v); await p.waitForTimeout(900); await ve("ventana " + v); await p.keyboard.press("Escape"); await p.waitForTimeout(700); if (v === ".btn-buscar") { await p.goto(URL + "#/MRK/2"); await p.waitForTimeout(1200); } }
  if (!AUTO) {
    const centro = (s) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, s);
    const dedo = (type, q) => c.send("Input.dispatchTouchEvent", { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] });
    // cada cuadro mientras dura: cuántas motas, qué mueven y si la capa está arriba de todo
    const mira = () => p.evaluate(() => { const o = window.__toque = { motas: 0, q: [], ms: 0, arriba: false, dlg: false, debajo: true }; const fin = performance.now() + 900;
      const paso = () => { const k = document.querySelector(".esc-toque"); if (k) { const an = [...k.children].flatMap((m) => m.getAnimations()); o.motas = Math.max(o.motas, an.length); o.arriba = o.arriba || k.matches(":popover-open"); o.dlg = o.dlg || !!document.querySelector("dialog[open]");
        for (const a of an) { o.ms = Math.max(o.ms, a.effect.getComputedTiming().endTime); for (const f of a.effect.getKeyframes()) for (const x of Object.keys(f)) if (!/^(offset|computedOffset|easing|composite)$/.test(x) && !o.q.includes(x)) o.q.push(x); }
        if (getComputedStyle(k).pointerEvents !== "none") o.debajo = false; } if (performance.now() < fin) requestAnimationFrame(paso); }; requestAnimationFrame(paso); });
    const lee = async () => { await p.waitForTimeout(950); return p.evaluate(() => ({ ...window.__toque, queda: !!document.querySelector(".esc-toque") })); };
    await p.goto(URL + "#/MRK/2"); await p.reload(); await p.waitForTimeout(2000);
    await mira(); let q = await centro("header .btn-herr"); await dedo("touchStart", q); await dedo("touchEnd"); let r = await lee();
    if (!r.motas) mal("tocar un botón no enciende la escarcha");
    if (r.motas > 12) mal("demasiadas motas: " + r.motas);
    if (r.ms >= 500) mal("la escarcha dura " + r.ms + " ms");
    if (r.q.some((x) => !/^(transform|opacity)$/.test(x))) mal("la escarcha anima " + r.q.join(", "));
    if (!r.arriba || !r.dlg) mal("la escarcha no queda sobre la ventana que abrió el toque");
    if (!r.debajo) mal("la escarcha recibe toques");
    if (r.queda) mal("la escarcha deja su capa puesta");
    await p.keyboard.press("Escape"); await p.waitForTimeout(800);
    const nada = async (d, f) => { await mira(); await f(); const x = await lee(); if (x.motas) mal("la escarcha sale " + d); };
    await nada("con el teclado", async () => { await p.focus("header .btn-herr"); await p.keyboard.press("Enter"); }); await p.keyboard.press("Escape"); await p.waitForTimeout(800);
    await nada("al desplazar desde un botón", async () => { q = await centro("header .btn-aa"); await dedo("touchStart", q); for (let i = 1; i < 9; i++) await dedo("touchMove", [q[0], q[1] + i * 14]); await dedo("touchEnd"); });
    await p.evaluate(() => document.documentElement.setAttribute("data-mov", "no"));
    await p.evaluate(() => { const a = JSON.parse(localStorage.getItem("biex:ap") || "{}"); a.mov = "no"; localStorage.setItem("biex:ap", JSON.stringify(a)); }); await p.emulateMedia({ reducedMotion: "reduce" });
    await nada("sin animaciones", async () => { q = await centro("header .btn-herr"); await dedo("touchStart", q); await dedo("touchEnd"); });
  }
  await b.close();
  if (AUTO) { if (!fallos.some((x) => /cuadro del toque/.test(x)) || !fallos.some((x) => /cambia la forma/.test(x))) { console.error("✗ autoprueba: no vio el cuadro o el cambio de forma"); process.exit(1); } console.log("✓ autoprueba: ve el cuadro del toque y el cambio de forma"); return; }
  if (fallos.length) { console.error("✗ toque: " + fallos.length + " fallos"); process.exit(1); }
  console.log("✓ toque: ningún cuadro, el foco sigue la forma de cada botón y la escarcha cumple");
})().catch((e) => { console.error(e); process.exit(1); });
