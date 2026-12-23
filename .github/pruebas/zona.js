// La zona de activación del verso y su flecha (L43; BiEx, 13-dic-2026: «Dejemos un ícono de flecha sutil y elegante indicando en la
// pantalla dónde se activa el verso si se para el número del verso en esa zona, que sería la que tenemos asignada por código, y
// aseguremos de que todo lo que quede dentro de esa zona se ilumine correctamente, te toca revisar en los versos cortos el desempeño
// porque cuando están juntos o separados si acaso por 1 o 2 renglones, suele generar problema y no quiero comportamientos descuidados
// ni responsividades desalineadas»).
// En tramos de versos cortos (1 Tesalonicenses 5:13–24 y YÔḥānā́n 11:33–37), recorridos de a pocos píxeles, de golpe y de vuelta hacia
// arriba, en 360, 412 y 1280 px, con los tamaños de letra 1 y 9 (y 5 en 412), en Textual por versos y en Lectura continua, sin sesión y
// con una sesión simulada (sin servidor), comprueba en cada paso:
//   1) la flecha se ve mientras la zona está sobre el texto del capítulo (y no sobre la banda del libro ni el pie), centrada en la zona
//      (±1 px), quieta en todo el recorrido, dentro de la pantalla y sin tocar el texto ni los números;
//   2) todo número que toca la zona tiene su halo, centrado en él (±2 px), y no hay halos de más (mientras ninguno la toca, a lo sumo
//      el del verso activo);
//   3) el verso activo es el último número que tocó la zona (AC10): si llegan varios a la vez, al bajar el de más abajo y al subir el
//      de más arriba; mientras ninguno la toca, el verso que la flecha señala con su texto (L79, BiEx, 23-dic-2026: «que esa flechita
//      vuelva a activar el verso anterior sin necesidad de esperar que la flechita toque el número del verso anterior a ella»): al subir,
//      el anterior se activa cuando el número del actual salió 8 px por debajo de la zona;
//   4) con sesión, la zona es la misma que mide el lector (una sola para las dos iluminaciones y para la flecha) y el «Leído» nombra
//      todos los versos de la zona («versos 16, 17 y 18»);
//   5) en un desplazamiento lento y seguido (sin detenerse), el verso activo sigue a la flecha mientras se mueve, no solo al parar.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/zona.js [url]
// Opcional: ANCHOS=412  TAMS=1,9  VISTAS=versos,continuo  SESION=0|1  RUTAS='1TH/5:13-24'  PARALELO=4
//           AUTOPRUEBA=1 (esconde a propósito los halos de más y corre la flecha, y comprueba que la prueba lo ve)
"use strict";
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const PAGINA = process.argv[2] || "http://127.0.0.1:8766/index.html";
const AUTO = !!process.env.AUTOPRUEBA;
const lista = (v, d) => String(v || d).split(/[ ,]+/).filter(Boolean);
const ANCHOS = lista(process.env.ANCHOS, AUTO ? "412" : "360,412,1280").map(Number);
const TAMS = process.env.TAMS ? lista(process.env.TAMS).map(Number) : null; // por defecto: 1 y 9, y también 5 en 412 px
const VISTAS = lista(process.env.VISTAS, AUTO ? "continuo" : "versos,continuo");
const SESIONES = lista(process.env.SESION, "0,1").map((x) => x === "1");
// 1 Tesalonicenses 5:13–24, versos cortos juntos (hasta tres números en la zona); YÔḥānā́n 11:33–37, uno muy corto entre otros más largos
// (este, solo en 412 px si no se piden otras rutas)
// L79: 1 Corintios 1:5–9, versos largos seguidos (los de la captura de BiEx), también solo en 412 px
const SOLO412 = ["JHN/11", "1CO/1"];
const RUTAS = lista(process.env.RUTAS, AUTO ? "1TH/5:13-24" : "1TH/5:13-24,JHN/11:33-37,1CO/1:5-9").map((r) => {
  const [ruta, t] = r.split(":"), [d, hh] = t.split("-").map(Number);
  return { ruta, d, hh };
});
const PARALELO = +(process.env.PARALELO || 4);
const ESPERA = 240; // la iluminación espera a que el desplazamiento se asiente (160 ms sin sesión, 110 ms con sesión) y un cuadro
const API = "http://127.0.0.1:8766/api/juego", TOK = "eyJrIjoicyIsImoiOiJwcnVlYmEifQ.firmaDePrueba_juego-1";
const FIJO = JSON.parse(fs.readFileSync(path.join(__dirname, "peticiones_juego.json"), "utf8"));
// Casos conocidos que no bloquean (⚠), con su motivo: quien corrija uno lo quita de aquí
const CONOCIDOS = [];
const ROMPER = ".jg-ah .jg-nx, #vista .hoja > .biex-luz-v:not(:last-child) { display: none !important; } .biex-zona-f { margin-top: 12px !important; }";
const listaY = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(", ") + " y " + xs[xs.length - 1] : String(xs[0] || ""));

// ---------------------------------------------------------------- lo que se mide en la página, en cada paso
function medir(ses) {
  const out = { error: "" };
  const Zl = window.__biexZona ? window.__biexZona.zona() : null;
  if (!Zl) { out.error = "el lector no presta su zona (window.__biexZona)"; return out; }
  const L = ses && window.__biexJg ? window.__biexJg.lb() : null;
  const hoja = document.querySelector("#vista .hoja");
  if (!hoja) { out.error = "no hay hoja"; return out; }
  const nums = [];
  for (const el of hoja.querySelectorAll("[id^='v']")) {
    if (!/^v\d+$/.test(el.id)) continue;
    const n = el.querySelector(".vn, sup") || el, tn = [...n.childNodes].reverse().find((x) => x.nodeType === 3) || n;
    const rg = document.createRange(); rg.selectNodeContents(tn);
    const r = rg.getBoundingClientRect();
    const re = el.getBoundingClientRect();
    if (r.width) nums.push({ v: +el.id.slice(1), t: r.top, b: r.bottom, l: r.left, r: r.right, et: re.top, eb: re.bottom });
  }
  const ultimo = [...hoja.querySelectorAll("[id^='v']")].filter((e) => /^v\d+$/.test(e.id)).pop();
  out.txt = [nums.length ? nums[0].t : 0, ultimo ? ultimo.getBoundingClientRect().bottom : 0];
  // los halos a la vista: su centro real (con la transformación)
  const sel = ses ? ".jg-ah:not([hidden]) > .n:not(.oculto)" : "#vista .hoja > .biex-luz-v:not(.biex-luz-oc)";
  out.halos = [...document.querySelectorAll(sel)].filter((x) => getComputedStyle(x).display !== "none").map((x) => { const r = x.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; });
  out.nums = nums;
  out.Z = Zl; out.ZJ = L ? L.Z : null;
  out.act = ses ? (L ? L.v : 0) : window.__biexZona.verso();
  out.T = ses ? (L ? L.T : 0) : window.__biexZona.tope(); out.H = innerHeight; // el tope de las barras que usa cada iluminación
  // la flecha
  const f = document.querySelector(".biex-zona-f");
  if (f) { const r = f.getBoundingClientRect(); out.flecha = { l: r.left, r: r.right, t: r.top, b: r.bottom, op: +getComputedStyle(f).opacity }; }
  // el texto que la toca: renglones de los versos cerca de la zona
  out.choques = [];
  if (f && out.flecha.op > 0.05) {
    const a = out.flecha;
    for (const el of hoja.querySelectorAll("[id^='v']")) {
      if (!/^v\d+$/.test(el.id)) continue;
      const re = el.getBoundingClientRect(); if (re.bottom < a.t - 2 || re.top > a.b + 2) continue;
      const rg = document.createRange(); rg.selectNodeContents(el);
      for (const q of rg.getClientRects()) if (q.width > 0.5 && q.right > a.l + 0.5 && q.left < a.r - 0.5 && q.bottom > a.t + 0.5 && q.top < a.b - 0.5) { out.choques.push(el.id); break; }
    }
  }
  // el «Leído» a la vista (botón fijo o pie del verso)
  const s1 = document.querySelector(".jg-lb:not(.fuera) small"), s2 = document.querySelector(".jg-pie:not([hidden]) .jg-pie-n");
  out.leido = ((s1 && s1.textContent) || (s2 && s2.textContent) || "").trim();
  out.W = innerWidth;
  return out;
}

// el verso activo que manda la regla (AC10 y, sin números en la zona, el que la flecha señala: L79); null: justo en un borde (el de la
// pantalla, el de las barras o los 8 px de holgura), donde cualquiera de los dos vale
const HOLGURA = 8;
function esperado(m, previo, antes, sube) {
  const [a, b] = m.Z, dentro = [], v = m.nums;
  let cruza = 0, bajo = 0, falta = Infinity;
  for (const q of v) { if (q.t >= b) { bajo = q.v; falta = q.t - b; break; } if (q.b > a) dentro.push(q.v); else cruza = q.v; }
  if (dentro.length) {
    const llega = dentro.filter((x) => !antes.includes(x));
    return { e: llega.length ? llega[sube ? 0 : llega.length - 1] : dentro.includes(previo) ? previo : dentro[sube ? 0 : dentro.length - 1], dentro, cruza, bajo };
  }
  // como en las dos iluminaciones: el verso que la zona atraviesa; el de abajo sigue solo mientras su número acaba de salir (la holgura)
  // o si no hay ninguno arriba. Nunca uno que no se ve
  const de = (x) => v.find((n) => n.v === x);
  const seVe = (x) => { const n = de(x); return !!n && n.eb > m.T + 2 && n.et < m.H; };
  const borde = (x) => { const n = de(x); return !!n && (Math.abs(n.eb - m.T - 2) < 3 || Math.abs(n.et - m.H) < 3); };
  if (previo && previo === bajo && cruza && Math.abs(falta - HOLGURA) < 1.5) return { e: null, dentro, cruza, bajo };
  let e = previo && previo === bajo && (falta < HOLGURA || !cruza) ? previo : cruza;
  if (e && borde(e)) return { e: null, dentro, cruza, bajo };
  if (!e || !seVe(e)) {
    const c = cruza || (v[0] ? v[0].v : 0);
    if (c && borde(c)) return { e: null, dentro, cruza, bajo };
    e = seVe(c) ? c : 0;
  }
  return { e, dentro, cruza, bajo };
}

async function recorrer(b, conf, fallos, cuenta) {
  const { ancho, tam, vista, ses, ruta } = conf;
  const nombre = ruta.ruta.replace("/", " ") + ":" + ruta.d + "–" + ruta.hh + " · " + ancho + " px · tamaño " + tam + " · " + (vista === "versos" ? "Textual por versos" : "Lectura continua") + (ses ? " · con sesión" : " · sin sesión");
  const alto = ancho >= 1000 ? 800 : ancho >= 400 ? 915 : 740;
  const ctx = await b.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1, isMobile: ancho < 700, hasTouch: ancho < 700 });
  await ctx.addInitScript(([lorg, disp, tam, ses, api, tok]) => {
    try {
      localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("obraVista", String(Date.now()));
      localStorage.setItem("biex:prefs", JSON.stringify({ lorg, disp }));
      localStorage.setItem("biex:ap", JSON.stringify({ tam, v: 9, rst: 1, rtit: 1, letra: "clara", mov: "no" }));
      if (ses) { window.BIEX_JUEGO_API = api; localStorage.setItem("biex:jg:t", JSON.stringify(tok)); }
    } catch (e) { /* sin almacenamiento */ }
  }, [vista === "continuo", vista, tam, ses, API, TOK]);
  if (ses) {
    await ctx.route(/\/api\/juego\//, (r) => {
      const q = r.request(), rt = new URL(q.url()).pathname.replace(/^.*\/api\/juego/, ""), m = q.method();
      const json = (o) => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
      if (m === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST, PUT" } });
      if (rt === "/config") return json(FIJO.config);
      if (rt === "/yo") return json({ yo: FIJO.yo });
      if (rt === "/sincro") return json({ notas: { n: 0, t: 0, copia: 0, marcas: {}, temas: null }, nube: { ts: 0, planes: null, estudio: null, ajedrez: null, ajustes: { t: 1 } }, leidos: { n: 0, t: 0, copia: 0, leidos: {} } });
      if (rt === "/presentes") return json({ libros: {}, caps: {}, lectores: [], salas: {}, total: 1, t: Date.now() });
      if (rt === "/salas") return json({ salas: [], t: Date.now() });
      return json({ ok: true });
    });
    await ctx.routeWebSocket(/\/presentes\/ws/, (ws) => ws.close({ code: 1011, reason: "sin vivo" }));
  }
  const p = await ctx.newPage(), errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  const mal = (k, m) => fallos.push({ k, m: nombre + ": " + m });
  try {
    await p.goto(PAGINA + "#/" + ruta.ruta, { waitUntil: "load" });
    await p.waitForSelector(".hoja #v" + ruta.hh, { timeout: 30000 });
    if (AUTO) await p.addStyleTag({ content: ROMPER });
    await p.waitForTimeout(ses ? 3000 : 1200);
    if (ses && !(await p.evaluate(() => !!(window.__biexJg && document.querySelector(".jg-ah"))))) { mal("sesion", "la sesión simulada no encendió la iluminación de Escudriña"); return; }
    // arriba del capítulo, la zona no está sobre el texto: la flecha no se ve
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await p.waitForTimeout(ESPERA * 2);
    const m0 = await p.evaluate(medir, ses);
    if (m0.error) { mal("medir", m0.error); return; }
    if (m0.flecha && m0.txt[0] > m0.Z[1] && m0.flecha.op > 0.05) mal("flecha", "arriba del capítulo, con la zona sobre la banda del libro, la flecha se ve");
    // los recorridos: de a 14 px hacia abajo (menos de medio renglón), de golpe (56 px) hacia abajo y de a 14 px hacia arriba
    for (const [paso, sube] of [[14, false], [56, false], [14, true]]) {
      const ini = sube ? ruta.hh : ruta.d;
      await p.evaluate(([v, sube]) => { const el = document.getElementById("v" + v), n = el.querySelector(".vn, sup") || el, r = n.getBoundingClientRect(); scrollTo({ top: scrollY + r.top - innerHeight * (sube ? 0.2 : 0.6), behavior: "instant" }); }, [ini, sube]);
      await p.waitForTimeout(ESPERA * 2);
      // los números que ya están en la zona al empezar no «llegan» en el primer paso (el lector ya los tiene)
      const mi = await p.evaluate(medir, ses);
      let previo = mi.act, antes = mi.error ? [] : esperado(mi, mi.act, [], sube).dentro, fx = null, pasos = 0;
      for (let k = 0; k < 600; k++) {
        await p.evaluate((s) => scrollBy({ top: s, behavior: "instant" }), sube ? -paso : paso);
        await p.waitForTimeout(ESPERA);
        const m = await p.evaluate(medir, ses);
        if (m.error) { mal("medir", m.error); break; }
        pasos++; cuenta.pasos++;
        const { e, dentro } = esperado(m, previo, antes, sube);
        const donde = " (" + (sube ? "subiendo" : "bajando") + " de a " + paso + " px, zona " + Math.round(m.Z[0]) + "–" + Math.round(m.Z[1]) + ", en la zona [" + dentro.join(", ") + "])";
        // 3) el verso activo
        if (e && m.act !== e) mal("activo", "el verso activo es el " + m.act + " y debía ser el " + e + donde);
        if (e === 0 && m.act) mal("activo", "el verso activo es el " + m.act + " y no se ve: no debía haber ninguno" + donde);
        // 2) un halo en cada número de la zona, centrado, y ninguno de más
        const delNum = (hh) => { const q = m.nums.find((n) => Math.abs((n.l + n.r) / 2 - hh.x) <= 2 && Math.abs((n.t + n.b) / 2 - hh.y) <= 2); return q ? q.v : 0; };
        const conHalo = m.halos.map(delNum);
        for (const v of dentro) if (!conHalo.includes(v)) mal("halo", "el número " + v + " está en la zona y no tiene su halo centrado en él" + donde);
        const sobra = conHalo.filter((v) => !dentro.includes(v) && v !== m.act);
        if (sobra.length || conHalo.includes(0)) mal("halo", "hay " + (sobra.length ? "halos de más (" + sobra.join(", ") + ")" : "un halo que no está centrado en ningún número") + donde);
        if (!dentro.length && m.halos.length > 1) mal("halo", "ningún número toca la zona y hay " + m.halos.length + " halos" + donde);
        // 4) con sesión: una sola zona y el «Leído» con todos los de la zona
        if (ses && m.ZJ && (Math.abs(m.ZJ[0] - m.Z[0]) > 0.5 || Math.abs(m.ZJ[1] - m.Z[1]) > 0.5)) mal("zona", "Escudriña usa otra zona (" + m.ZJ.map(Math.round).join("–") + ") que el lector" + donde);
        if (ses && dentro.length > 1 && dentro.includes(m.act) && /^versos /.test(m.leido) && m.leido !== "versos " + listaY(dentro)) mal("leido", "el «Leído» dice «" + m.leido + "» y en la zona están " + listaY(dentro) + donde);
        if (ses && dentro.length > 1 && dentro.includes(m.act) && /^verso \d/.test(m.leido)) mal("leido", "el «Leído» dice «" + m.leido + "» con " + listaY(dentro) + " en la zona" + donde);
        // 1) la flecha
        const sobre = m.txt[0] <= m.Z[1] && m.txt[1] >= m.Z[0];
        if (!m.flecha) mal("flecha", "no hay flecha de la zona");
        else {
          const F = m.flecha, cy = (F.t + F.b) / 2, zc = (m.Z[0] + m.Z[1]) / 2;
          if (sobre && F.op < 0.5) mal("flecha", "la zona está sobre el texto y la flecha no se ve (opacidad " + F.op + ")" + donde);
          if (!sobre && F.op > 0.05) mal("flecha", "la zona ya no está sobre el texto y la flecha se ve" + donde);
          if (Math.abs(cy - zc) > 1) mal("flecha", "la flecha no está centrada en la zona: su centro está en " + cy.toFixed(1) + " y el de la zona en " + zc.toFixed(1) + donde);
          if (F.l < 0 || F.r > m.W) mal("flecha", "la flecha se sale de la pantalla (" + F.l.toFixed(1) + "–" + F.r.toFixed(1) + ")" + donde);
          if (fx == null) fx = F.l; else if (Math.abs(F.l - fx) > 0.5) mal("flecha", "la flecha se movió de lado al desplazar (" + fx.toFixed(1) + " → " + F.l.toFixed(1) + ")" + donde);
          if (m.choques.length) mal("flecha", "la flecha toca el texto de " + m.choques.join(", ") + donde);
        }
        previo = m.act; antes = dentro;
        const fin = sube ? m.nums.find((n) => n.v === ruta.d) : m.nums.find((n) => n.v === ruta.hh);
        if (!fin || (sube ? fin.t > m.Z[1] + 60 : fin.b < m.Z[0] - 60)) break;
      }
      if (pasos < 3) mal("recorrido", "el recorrido no avanzó (" + pasos + " pasos)");
    }
    // 5) en vivo: 3 px cada 30 ms (unos 100 px por segundo, el paso de quien lee), sin detenerse, hacia abajo y hacia arriba. Se mide
    // cuánto tarda el verso activo en ser el que la flecha señala (con margen para una máquina lenta; antes no cambiaba hasta parar)
    for (const sube of [false, true]) {
      await p.evaluate(([v, sube]) => { const el = document.getElementById("v" + v), n = el.querySelector(".vn, sup") || el, r = n.getBoundingClientRect(); scrollTo({ top: scrollY + r.top - innerHeight * (sube ? 0.2 : 0.6), behavior: "instant" }); }, [sube ? ruta.hh : ruta.d, sube]);
      await p.waitForTimeout(ESPERA * 2);
      const r = await p.evaluate(async ([sube, ses, H]) => {
        const nums = () => [...document.querySelectorAll("#vista .hoja [id^='v']")].filter((e) => /^v\d+$/.test(e.id)).map((e) => { const n = e.querySelector(".vn, sup") || e, tn = [...n.childNodes].reverse().find((x) => x.nodeType === 3) || n, g = document.createRange(); g.selectNodeContents(tn); const q = g.getBoundingClientRect(); return { v: +e.id.slice(1), t: q.top, b: q.bottom }; });
        const act = () => (ses ? window.__biexJg.lb().v : window.__biexZona.verso());
        let mal = 0, peor = 0, donde = "", cambios = 0, ant = act();
        for (let k = 0; k < 90; k++) {
          scrollBy({ top: sube ? -3 : 3, behavior: "instant" });
          await new Promise((ok) => setTimeout(ok, 30));
          const [a, b] = window.__biexZona.zona(), ns = nums(), v = act(), t = performance.now();
          if (v !== ant) { cambios++; ant = v; }
          let cruza = 0, falta = Infinity, dentro = 0;
          for (const q of ns) { if (q.t >= b) { falta = q.t - b; break; } if (q.b > a) dentro++; cruza = q.v; }
          if (!dentro && cruza && falta > H + 4 && v !== cruza) { if (!mal) mal = t; if (t - mal > peor) { peor = t - mal; donde = "activo " + v + ", la flecha señala el " + cruza; } } else mal = 0;
        }
        return { peor, donde, cambios };
      }, [sube, ses, HOLGURA]);
      if (r.peor > 600) mal("vivo", "en un desplazamiento lento " + (sube ? "hacia arriba" : "hacia abajo") + " el verso activo tardó " + Math.round(r.peor) + " ms en ser el que la flecha señala (" + r.donde + ")");
    }
    if (errores.length) mal("errores", "errores de la página: " + [...new Set(errores)].slice(0, 3).join(" | "));
  } catch (e) {
    mal("error", "la prueba no pudo seguir: " + e.message.split("\n")[0]);
  } finally { cuenta.conf++; await ctx.close(); }
}

(async () => {
  const b = await chromium.launch();
  const confs = [];
  for (const ruta of RUTAS) for (const ancho of ANCHOS) {
    if (!process.env.RUTAS && SOLO412.includes(ruta.ruta) && ancho !== 412) continue;
    for (const tam of TAMS || (ancho === 412 ? [1, 5, 9] : [1, 9])) for (const vista of VISTAS) for (const ses of SESIONES) confs.push({ ruta, ancho, tam, vista, ses });
  }
  const fallos = [], cuenta = { conf: 0, pasos: 0 };
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(PARALELO, confs.length) }, async () => { while (i < confs.length) { const c = confs[i++]; await recorrer(b, c, fallos, cuenta); } }));
  await b.close();
  const conocido = (f) => CONOCIDOS.some((c) => f.m.includes(c.texto));
  const graves = fallos.filter((f) => !conocido(f)), avisos = fallos.filter(conocido);
  for (const f of avisos) console.log("⚠ " + f.m);
  if (AUTO) {
    const halo = graves.some((f) => f.k === "halo"), flecha = graves.some((f) => f.k === "flecha");
    if (halo && flecha) { console.log("✓ autoprueba: la prueba ve los halos que faltan y la flecha corrida (" + graves.length + " hallazgos, p. ej. " + graves.find((f) => f.k === "halo").m.split(": ").slice(1).join(": ").slice(0, 120) + ")"); process.exit(0); }
    console.log("✗ autoprueba: con los halos de más escondidos y la flecha corrida, la prueba no lo vio (" + (halo ? "" : "halos ") + (flecha ? "" : "flecha") + ")");
    for (const f of graves.slice(0, 10)) console.log("  " + f.m);
    process.exit(1);
  }
  if (graves.length) {
    const vistos = new Set();
    for (const f of graves) { const k = f.m.replace(/\(subiendo.*|\(bajando.*/, ""); if (vistos.has(k)) continue; vistos.add(k); console.log("✗ " + f.m); if (vistos.size >= 40) break; }
    console.log("✗ zona: " + graves.length + " hallazgos en " + cuenta.conf + " configuraciones (" + cuenta.pasos + " pasos)");
    process.exit(1);
  }
  console.log("✓ zona: " + cuenta.conf + " configuraciones y " + cuenta.pasos + " pasos: la flecha centrada en la zona y quieta, sin tocar el texto; cada número de la zona con su halo; el verso activo, el último que la tocó o el que la flecha señala, también en movimiento; con sesión, la misma zona y el «Leído» con todos sus versos");
})();
