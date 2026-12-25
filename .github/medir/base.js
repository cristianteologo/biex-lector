// Base de las medidas: sirve dos versiones del lector, simula el juego y abre un teléfono simulado (412 × 915, toque real).
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), zlib = require("zlib"), crypto = require("crypto");
const { chromium } = require("playwright");
const RAIZ = process.cwd(), ANTES = "/tmp/antes", espera = (ms) => new Promise((r) => setTimeout(r, ms));
const src = fs.readFileSync(RAIZ + "/.github/pruebas/escudrina_muelle.js", "utf8");
const M = new Function(src.slice(src.indexOf("const YO_BASE"), src.indexOf("async function probarVista")) + ";return {mockRespuesta,YO_BASE};")();
M.YO_BASE.frag = { n: 24, c: 0, meta: 70, pf: 9, pd: 4, pz: 30, za: 0 }; M.YO_BASE.nivel = M.YO_BASE.nv = 60; M.YO_BASE.dr = 1840.5;
// catálogo de accesorios simulado con las imágenes publicadas
const ids = fs.readdirSync(RAIZ + "/img/ola7").filter((f) => /_256\.webp$/.test(f)).map((f) => f.replace("_256.webp", ""));
const RAN = ["reliquia", "sello", "aura", "manto", "corona", "codice"], RAR = ["excepcional", "incorruptible", "selecto", "fino"];
const campos = ["id", "ranura", "rareza", "nivel", "precio", "familia", "nombre", "cita", "ensenanza", "poder", "bonoTipo", "bonoPct", "imgVer", "misTipo", "misLib", "misCap", "misMeta", "motivo", "color", "color2"];
const piezas = ids.map((id, i) => [id, RAN[i % 6], RAR[i % 4], 5, 120, "luz", "Pieza " + (i + 1), "MAT 5:14", "Enseñanza de prueba.", 60, "xp", 2, 1, "", "", 0, 0, "lampara", "#e0b044", "#ffe8a6"]);
const TIENDA = { ver: "medida-1", campos, piezas, ranuras: RAN, rarezas: ["comun", "fino", "selecto", "excepcional", "incorruptible"], familias: { luz: "Luz" }, vitrina: ids.slice(0, 12), base: ids.slice(0, 10), dia: "2026-12-25", prox: Date.now() + 6 * 3600e3, n: 12, ciclo: 9 };
// La red de afuera se corta en el navegador, no con route(): route() apaga la caché HTTP y, con ella, el código ya compilado
const SIN_RED = ["--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1"];
const HAB = { golpe: { cargas: 1, dano: 100 }, palabra: { cargas: 2, dano: 260 }, fuerza: { cargas: 4, dano: 620 } };
function api(url) {
  const p = url.replace(/^.*\/api\/juego/, "").split("?")[0];
  if (p === "/tienda/ola7") return /ver=medida-1/.test(url) ? Object.assign({}, TIENDA, { piezas: undefined, campos: undefined }) : TIENDA;
  if (p === "/coloso") return { estado: "activo", jefe: { id: "ruido", nombre: "El Coloso del Ruido", cita: "Santiago 1:19" }, vida: 182000, vidaMax: 250000, cargas: 6, cargasMax: 6, cargaEn: 0, habilidades: HAB, participantes: 31, miAporte: 4210, fin: Date.now() + 2592e5, semana: "4", top: [], premio: {} };
  const d = M.mockRespuesta(url); if (d && d.yo) Object.assign(d.yo, { frag: M.YO_BASE.frag, nivel: 60, nv: 60 });
  if (p === "/poder" && d.av) { d.av.inv = ids.slice(0, 6); d.av.acc = {}; RAN.forEach((r, i) => { d.av.acc[r] = ids[i]; }); d.av.pzs = {}; for (const i of ids.slice(0, 6)) d.av.pzs[i] = { q: 100, il: 0 }; }
  return d;
}
const T = { js: "text/javascript", css: "text/css", html: "text/html; charset=utf-8", json: "application/json", svg: "image/svg+xml", woff2: "font/woff2", webp: "image/webp", png: "image/png", jpg: "image/jpeg", webmanifest: "application/manifest+json", mp3: "audio/mpeg" };
const Z = new Map(), E = { v: "ahora", lat: +(process.env.LAT || 120), red: 0, log: [] };
function servidor(puerto) {
  return new Promise((ok) => http.createServer((q, r) => {
    const u = new URL(q.url, "http://x"); let p = decodeURIComponent(u.pathname);
    if (p.startsWith("/api/juego")) { E.log.push([Date.now(), q.method, q.url.replace("/api/juego", "")]); return void setTimeout(() => { r.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }); r.end(JSON.stringify((E.api || api)(q.url))); }, E.lat); }
    if (p === "/") p = "/index.html"; p = path.posix.normalize(p);
    let f = RAIZ + p; if (E.v === "antes" && fs.existsSync(ANTES + p)) f = ANTES + p;
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    const e = f.split(".").pop(); let b = Z.get(f);
    if (!b) { const c = fs.readFileSync(f), z = /^(js|css|html|json|svg|webmanifest)$/.test(e); b = { z, d: z ? zlib.gzipSync(c, { level: 5 }) : c, t: '"' + crypto.createHash("sha1").update(c).digest("hex").slice(0, 16) + '"' }; Z.set(f, b); }
    // como el sitio publicado: siempre se pregunta si cambió, y lo que no cambió no se baja
    const cab = { "content-type": T[e] || "application/octet-stream", "cache-control": /^\/(img|fuentes|icono)\//.test(p) ? "public, max-age=604800" : "public, max-age=0, must-revalidate", etag: b.t };
    const va = () => { if (q.headers["if-none-match"] === b.t) { r.writeHead(304, cab); return r.end(); } if (b.z) cab["content-encoding"] = "gzip"; r.writeHead(200, cab); r.end(b.d); };
    E.red ? setTimeout(va, E.red) : va();
  }).listen(puerto, ok));
}
const INI = ([yo, o]) => {
  window.BIEX_JUEGO_API = location.origin + "/api/juego";
  window.WebSocket = class { constructor() { setTimeout(() => this.onclose && this.onclose({ code: 4001 }), 20); } close() {} send() {} addEventListener() {} };
  const p = (k, v) => { if (localStorage.getItem(k) == null) localStorage.setItem(k, v); };
  p("biex:intro:visto", "1"); p("biex:jg:t", JSON.stringify("tok-prueba-123")); p("biex:jg:yo", JSON.stringify(yo)); p("biex:jg:guia", "1"); p("biex:dsl2", JSON.stringify({ t: Date.now(), k: 9, an: Date.now() }));
  for (const k of ["biex:arena:cal6", "biex:ser:cal6", "biex:ser3d"]) p(k, JSON.stringify({ i: 4, modo: "auto", R: [30, 20, 15, 12, 8] }));
  for (const k in o.ls || {}) p(k, o.ls[k]);
  if (o.ser) window.__biexSer3D = true;
  // giroscopio simulado: el teléfono en la mano, moviéndose suave (12° a los lados y 7° arriba y abajo), a 60 lecturas por segundo
  let id = 0; const G = window.__giro = { si() { if (id) return; const t0 = performance.now(); id = setInterval(() => { const t = (performance.now() - t0) / 1000; dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, beta: 45 + 7 * Math.sin(t * 2.3), gamma: 12 * Math.sin(t * 3.1) })); }, 16); }, no() { clearInterval(id); id = 0; } };
  try { delete window.DeviceOrientationEvent.requestPermission; } catch (e) { /* no estaba */ }
  // lo que queda vivo: contextos gráficos, cuadros y relojes pedidos
  const V = window.__vivo = { gl: [], raf: 0, tm: 0 }, gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = gc.call(this, t, ...a); if (c && /webgl/.test(t) && !V.gl.includes(c)) V.gl.push(c); return c; };
  const R = window.requestAnimationFrame.bind(window), S = window.setTimeout.bind(window); window.requestAnimationFrame = (f) => R((t) => { V.raf++; f(t); }); window.setTimeout = (f, ms, ...a) => S(typeof f === "function" ? (...x) => { V.tm++; f(...x); } : f, ms, ...a);
  if (o.css) addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = o.css; const pon = () => document.documentElement.append(s); pon(); setInterval(() => { if (document.documentElement.lastElementChild !== s) pon(); }, 500); });
  // del toque a lo pintado (Event Timing) y a que la sección o la ventana nueva esté pintada
  const L = window.__toq = { ev: [], t: 0, dom: 0 };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.interactionId) L.ev.push([e.name, e.startTime, e.duration, e.processingStart - e.startTime, e.processingEnd - e.processingStart]); }).observe({ type: "event", durationThreshold: 16 }); } catch (e) { /* sin medida */ }
  L.lar = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) L.lar.push([e.startTime, e.duration]); }).observe({ type: "longtask" }); } catch (e) { /* sin medida */ }
  addEventListener("pointerup", (e) => { if (!L.t) L.t = e.timeStamp; }, true);
};
async function abrir(o = {}) {
  const b = o.ctx ? null : await chromium.launch(o.sinGl ? { args: SIN_RED } : { channel: o.canal, args: SIN_RED.concat(["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], o.args || []) });
  const op = { bypassCSP: true, viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: o.dpr || 2, serviceWorkers: o.sw ? "allow" : "block", locale: "es-CO", timezoneId: "America/Bogota" };
  const ctx = o.ctx || await b.newContext(op); 
  if (o.cambia) for (const [re, f] of o.cambia) await ctx.route(re, async (r) => { const q = await r.fetch(); await r.fulfill({ response: q, body: f(await q.text()) }); });
  if (!o.ctx) await ctx.addInitScript(INI, [M.YO_BASE, { ser: !!o.ser, css: o.css || "", ls: E.ls }]);
  const p = await ctx.newPage(), c = await ctx.newCDPSession(p), err = []; p.on("pageerror", (e) => err.push(e.message.slice(0, 160)));
  await c.send("Performance.enable", { timeDomain: "threadTicks" });
  const met = async () => Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const toca = async (q, ms) => { await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: q[0], y: q[1] }] }); await espera(ms || 60); await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
  const centro = (sel) => p.evaluate((sel) => { const e = [...document.querySelectorAll(sel)].find((x) => { const r = x.getBoundingClientRect(); return r.width && r.top >= 0 && r.bottom <= innerHeight; }); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
  const cpu = (r) => c.send("Emulation.setCPUThrottlingRate", { rate: r });
  const ir = async (h, ms) => { await p.evaluate((h) => { location.hash = h; }, h); await espera(ms || 2500); };
  // un toque: a lo pintado (INP) y a la vista nueva pintada
  const toque = async (sel, listo, ms) => {
    const q = await centro(sel); if (!q) return null;
    await p.evaluate((listo) => { const L = window.__toq; L.ev = []; L.lar = []; L.t = 0; L.dom = 0; const f = new Function("return (" + listo + ")"), paso = () => { if (L.t && f()) { const mc = new MessageChannel(); mc.port1.onmessage = () => { L.dom = performance.now(); }; requestAnimationFrame(() => mc.port2.postMessage(0)); return; } if (performance.now() - (L.ini = L.ini || performance.now()) > 8000) return; setTimeout(paso, 4); }; L.ini = 0; paso(); }, listo);
    await toca(q); await espera(ms || 1100);
    return p.evaluate(() => { const L = window.__toq, x = L.ev.filter((e) => /pointerup|click|touchend/.test(e[0])); return { dedo: Math.round(Math.max(0, ...L.ev.filter((e) => /pointerdown|touchstart/.test(e[0])).map((e) => e[2]))), inp: Math.round(Math.max(0, ...x.map((e) => e[2]))), cola: Math.round(Math.max(0, ...x.map((e) => e[3]))), vista: L.dom && L.t ? Math.round(L.dom - L.t) : null, largas: Math.round(L.lar.filter((x) => x[0] >= L.t - 60).reduce((a, x) => a + x[1], 0)), fin: Math.round(Math.max(0, ...L.lar.filter((x) => x[0] >= L.t - 60).map((x) => x[0] + x[1] - L.t))) }; });
  };
  return { b, ctx, p, c, err, met, toca, centro, cpu, ir, toque, cerrar: () => (b ? b.close() : p.close()) };
}
const med = (l) => { l = l.filter((x) => x != null).sort((a, b) => a - b); return l.length ? l[(l.length - 1) >> 1] : null; };
module.exports = { api, SIN_RED, abrir, servidor, espera, med, E, INI, M, chromium, ids, RAIZ };
