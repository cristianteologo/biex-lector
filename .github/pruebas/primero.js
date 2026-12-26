// Al tocar un ícono de Escudriña sale primero lo que se ve (L97; BiEx, 25-dic-2026: «empeoró la respuesta al cambiar entre íconos, así que sigue
// habiendo algo que arruina la inmediatez»). Cada sección mide de dos a siete pantallas y se armaba y se dibujaba entera antes de mostrarse. En un
// teléfono de 412 px, de la segunda vez en adelante (cuando ya se conoce el alto de cada tarjeta), esta prueba exige que:
//   1. en el primer cuadro de la sección esté todo lo que cabe en la pantalla y falte lo de más abajo;
//   2. al terminar estén las mismas tarjetas, en el mismo orden, que cuando se armaba de una vez, y no quede ningún hueco reservado;
//   3. al llegar cada tarjeta que faltaba, lo que ya se veía siga en su sitio y el alto de la página no salte;
//   4. si se toca otro ícono antes de terminar, lo que faltaba de la anterior no se arme;
//   5. la luz de la barra vaya al ícono al poner el dedo, y vuelva si el dedo se va sin tocar;
//   6. la insignia del ícono siga llevando a su tarjeta, aunque esté más abajo;
//   7. cada cifra, barra y tarjeta, y el árbol de la siembra, hagan su entrada al llegar a la pantalla (BiEx, 25-dic-2026: «que se activen las
//      animaciones a medida que se van mostrando en pantalla por demanda»): antes de llegar no gastan nada y su número verdadero está en el texto;
//      al llegar nunca se ve el valor final antes de contar; una sola vez; si se pasan de largo quedan en su valor final; si se sale sin verlas, la
//      siguen debiendo; y con Atrás, «Sin animaciones» o movimiento reducido, nada espera;
//   8. y en el resto de la página, que pasar a la portada, a Libros o a un capítulo no vuelva a interpretar lo ya leído verso por verso.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/primero.js [url]
// AUTOPRUEBA=1 vuelve a armar cada sección entera, a leer lo guardado verso por verso y a hacer las entradas donde nadie las ve, como antes, y
// comprueba que la prueba lo ve.
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html", AUTO = process.env.AUTOPRUEBA === "1";
// la sesión simulada es la de escudrina_muelle.js: una sola copia
const src = fs.readFileSync(path.join(__dirname, "escudrina_muelle.js"), "utf8");
const { mockRespuesta, YO_BASE } = new Function(src.slice(src.indexOf("const YO_BASE"), src.indexOf("async function probarVista")) + "; return { mockRespuesta, YO_BASE };")();
YO_BASE.frag = { n: 24, c: 0, meta: 70, pf: 9, pd: 4, pz: 30, za: 0 };
const SECC = ["mundo", "tesoro", "arbol", "juntos", "hoy"], LARGAS = ["tesoro", "arbol", "juntos"]; // las que siempre pasan de pantalla y media

(async () => {
  let mal = 0, n = 0, mal7 = 0;
  const juzga = (ok, que) => { n++; if (!ok) mal++; console[ok ? "log" : "error"]((ok ? "✓ " : "✗ ") + que); };
  const b = await chromium.launch();
  const ctx = await b.newContext({ bypassCSP: true, viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
  await ctx.route("**/api/juego/**", async (r) => { const d = mockRespuesta(r.request().url()); await new Promise((ok) => setTimeout(ok, 60)); return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(d) }).catch(() => {}); });
  // la autoprueba devuelve los tres defectos: la sección armada entera, lo guardado leído verso por verso y las entradas hechas donde nadie las ve
  const DEFECTOS = [["juego.js", "ventana()[1] * 1.35", "Infinity"], ["juego.js", '"1000000px 0px 0px 0px"', '"1000000px 0px 1000000px 0px"'],
    ["app.js", "progresoCapLocal(b, i + 1, F)", "Array.from({ length: (b.caps[i] || {}).total || 0 }, (_, j) => lecturaVersoNivel(b.c, i + 1, j + 1)) && progresoCapLocal(b, i + 1, F)"]];
  const rompe = async (c) => { if (AUTO) for (const f of ["juego.js", "app.js"]) {
    let js = fs.readFileSync(path.join(__dirname, "../..", f), "utf8"); for (const [g, es, era] of DEFECTOS) if (g === f) { if (!js.includes(es)) { console.error("✗ autoprueba: ya no está «" + es + "» en " + f + ": ponla al día"); process.exit(1); } js = js.replace(es, era); }
    await c.route(new RegExp("/" + f.replace(".", "\\.") + "(\\?|$)"), (r) => r.fulfill({ status: 200, contentType: "text/javascript", body: js })); } };
  await rompe(ctx);
  await ctx.addInitScript((yo) => {
    try {
      localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba-123")); localStorage.setItem("biex:jg:yo", JSON.stringify(yo)); localStorage.setItem("biex:jg:guia", "1");
      localStorage.setItem("biex:dsl2", JSON.stringify({ t: Date.now(), k: 9, an: Date.now() }));
    } catch (e) { /* nada */ }
    // cuántas veces se saca de lo guardado lo ya leído
    window.__lee = 0; const dame = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { if (/^biex:jg:(cf|rp|rep)$/.test(k)) window.__lee++; return dame.call(this, k); };
    // las tarjetas de la sección que está a la vista: su firma y dónde empiezan en la página. El Árbol lleva las suyas dentro de su zona
    window.__tarjetas = () => { const l = []; const s = document.querySelector("#vista .panel.jg"); if (!s) return l;
      for (const e of s.children) for (const x of e.matches(".jg.ap") ? e.children : [e]) if (!x.matches(".jg-resto")) { const r = x.getBoundingClientRect(); l.push([x.tagName + "." + String(x.className).split(" ").filter((c) => !/^jg-(reserva|resalta|llega|llega-t)$/.test(c)).slice(0, 2).join(".") + "|" + ((x.querySelector("h2") || {}).textContent || "").slice(0, 24), Math.round(r.top + scrollY), Math.round(r.bottom + scrollY)]); } return l; };
    // cuadro a cuadro desde que cambia la sección
    window.__mira = () => { const viejo = document.querySelector("#vista .panel.jg"), Q = window.__Q = []; const paso = () => { const s = document.querySelector("#vista .panel.jg"); if (s && s !== viejo) Q.push({ l: window.__tarjetas(), h: document.documentElement.scrollHeight, y: scrollY }); if (window.__Q === Q && Q.length < 400) requestAnimationFrame(paso); }; requestAnimationFrame(paso); };
  }, YO_BASE);
  const p = await ctx.newPage(), errores = []; p.on("pageerror", (e) => errores.push(e.message));
  await p.goto(URL + "#/escudrina"); await p.waitForSelector(".jg-muelle a[data-s='mundo']", { timeout: 60000 }); await p.waitForTimeout(3500);
  const quieta = async () => { await p.waitForFunction(() => !document.querySelector("#vista .jg-resto, #vista .jg-reserva"), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(700); };
  const toca = async (s) => { await p.evaluate(() => { scrollTo(0, 0); window.__mira(); }); await p.tap(`.jg-muelle a[data-s="${s}"]`); };
  // la primera vez cada sección se arma entera: es la referencia
  const REF = {}; for (const s of SECC) { await toca(s); await p.waitForTimeout(1500); await quieta(); REF[s] = (await p.evaluate(() => window.__tarjetas())).map((x) => x[0]); }
  let faltaba = 0;
  for (const s of SECC) {
    await toca(s); await p.waitForTimeout(1200); await quieta();
    const { Q, fin } = await p.evaluate(() => ({ Q: window.__Q, fin: window.__tarjetas() })), uno = Q[0], alto = 915;
    if (!uno || !uno.l.length) { juzga(false, s + ": no se vio llegar"); continue; }
    const abajo = Math.max(...uno.l.map((x) => x[2])), ultimo = Math.max(...fin.map((x) => x[2])), falta = fin.length - uno.l.length; faltaba += falta;
    juzga(abajo >= Math.min(alto, ultimo - 2) && (falta > 0 || !LARGAS.includes(s)), `${s}: el primer cuadro trae ${uno.l.length} de ${fin.length} tarjetas, hasta ${abajo} px de ${ultimo} (la pantalla mide ${alto})`);
    juzga(JSON.stringify(fin.map((x) => x[0])) === JSON.stringify(REF[s]), `${s}: al terminar están las mismas ${fin.length} tarjetas, en su orden${JSON.stringify(fin.map((x) => x[0])) === JSON.stringify(REF[s]) ? "" : "; había " + REF[s].join(" · ") + " y hay " + fin.map((x) => x[0]).join(" · ")}`);
    // al llegar cada tarjeta que faltaba, lo que ya se veía sigue en su sitio y la página, de su alto (lo que crece al llegar datos del servidor es otra cosa)
    let peor = 0, cual = "", salto = 0;
    for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], z = Q[i]; if (z.l.length === a.l.length) continue; const D = new Map(a.l.map((x) => [x[0], x[1]])); for (const x of z.l) if (x[1] < alto && D.has(x[0])) { const d = Math.abs(x[1] - D.get(x[0])); if (d > peor) { peor = d; cual = x[0]; } } salto = Math.max(salto, Math.abs(z.h - a.h)); }
    juzga(peor <= 1, `${s}: lo que se ve no cambia de lugar al llegar el resto (${peor} px${peor > 1 ? ", " + cual : ""})`);
    juzga(salto <= 24, `${s}: el alto de la página se conserva (${salto} px)`);
  }
  // otro ícono antes de terminar: de la anterior no se arma nada más
  await toca("hoy"); await p.waitForTimeout(1500); await quieta();
  const corte = await p.evaluate(async () => {
    const ico = (s) => document.querySelector(`.jg-muelle a[data-s="${s}"]`), cuadro = () => new Promise((ok) => requestAnimationFrame(ok)); ico("tesoro").click();
    for (let i = 0; i < 120 && !document.querySelector("#vista .jg-resto"); i++) await cuadro();
    const s = document.querySelector("#vista .jg-resto") ? document.querySelector("#vista .panel.jg") : null; if (!s) return { no: true };
    ico("mundo").click(); for (let i = 0; i < 120 && s.isConnected; i++) await cuadro(); const n = s.children.length; await new Promise((ok) => setTimeout(ok, 1500)); return { antes: n, luego: s.children.length, sigue: s.isConnected };
  });
  juzga(!corte.no && !corte.sigue && corte.antes === corte.luego, corte.no ? "tesoro: no quedó nada por armar al tocar otro ícono" : `al tocar otro ícono, lo que faltaba del Tesoro no se arma (${corte.antes} y ${corte.luego} partes)`);
  await quieta(); const m = (await p.evaluate(() => window.__tarjetas())).map((x) => x[0]); juzga(JSON.stringify(m) === JSON.stringify(REF.mundo), "y Mundo queda completo");
  // la luz de la barra, con el dedo puesto y sin soltar
  const luz = async () => p.evaluate(() => { const m = document.querySelector(".jg-muelle"); return (m.querySelectorAll("a")[+m.style.getPropertyValue("--i")] || { dataset: {} }).dataset.s; }), c = await ctx.newCDPSession(p);
  const [x, y] = await p.evaluate(() => { const r = document.querySelector('.jg-muelle a[data-s="juntos"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] }); await p.waitForTimeout(80); const puesto = await luz();
  await c.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] }); await p.waitForTimeout(1100); const vuelta = await luz();
  juzga(puesto === "juntos", `la luz va al ícono al poner el dedo (${puesto})`); juzga(vuelta === "mundo", `y vuelve si el dedo se va sin tocar (${vuelta})`);
  // el resto de la página: lo ya leído se lee una vez por repaso (con 27 libros, un tope holgado), no una por verso
  for (const [que, h] of [["la portada", "#/"], ["Libros", "#/libros"], ["un capítulo", "#/MRK/2"]]) {
    await p.evaluate(() => { location.hash = "#/escudrina/mas"; }); await p.waitForTimeout(1200); await p.evaluate((h) => { window.__lee = 0; location.hash = h; }, h); await p.waitForTimeout(2500);
    const v = await p.evaluate(() => window.__lee); juzga(v <= 400, `al pasar a ${que}, lo ya leído se saca de lo guardado ${v} veces (tope 400)`);
  }
  // 7: las entradas, al llegar. Una sesión nueva, para que ninguna sección se haya abierto todavía
  {
    const nodos = Array.from({ length: 14 }, (_, i) => ({ c: "p" + i, p: i < 4 ? "" : "p" + (i % 4), k: i < 4 ? 1 : 2, a: "Persona " + i, ok: i % 2, d: 0, h: 0, nv: 3 }));
    const abre = async (op) => {
      const { ap, ...de } = op || {}, c2 = await b.newContext(Object.assign({ bypassCSP: true, viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true }, de));
      await c2.route("**/api/juego/**", async (r) => { const u = r.request().url(), d = /\/arbol(\?|$)/.test(u) ? { raiz: { propia: true, a: "LectorPrueba", d: 14, dc: 7, c: "abc123" }, gens: [[1, 4, 2], [2, 10, 5]], nodos } : mockRespuesta(u); await new Promise((ok) => setTimeout(ok, 40)); return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(d) }).catch(() => {}); });
      await rompe(c2);
      await c2.addInitScript(([yo, ap]) => { try { localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba-123")); localStorage.setItem("biex:jg:yo", JSON.stringify(yo)); localStorage.setItem("biex:jg:guia", "1"); localStorage.setItem("biex:jg:insig", "{}"); localStorage.setItem("biex:dsl2", JSON.stringify({ t: Date.now(), k: 9, an: Date.now() })); if (ap) localStorage.setItem("biex:ap", JSON.stringify(ap)); } catch (e) { /* nada */ }
        // cada pieza con entrada: qué enseña, si se ve y si le queda pendiente
        window.__piezas = () => [...document.querySelectorAll("#vista .panel.jg [data-cifra]")].filter((e) => +e.getAttribute("data-cifra") > 0).map((e) => { const r = e.getBoundingClientRect(); return { e, fin: e.textContent, ve: e.hasAttribute("data-conteo") ? e.getAttribute("data-conteo") : e.textContent, espera: e.classList.contains("jg-llega"), a: r.bottom > 1 && r.top < innerHeight - 1 && r.height > 0, arriba: r.bottom <= 0 }; });
        window.__num = (t) => +String(t).replace(/[^\d,]/g, "").replace(",", ".");
        window.__quien = (e) => e.tagName.toLowerCase() + "." + String((e.className || {}).baseVal !== undefined ? e.className.baseVal : e.className).trim().split(/\s+/).slice(0, 3).join(".") + " en «" + (((e.closest(".jg-tarjeta, .jg-campana, .jg-heroe, .ap-heroe") || e).querySelector("h2") || {}).textContent || "").slice(0, 24) + "»"; }, [YO_BASE, ap || null]);
      const q = await c2.newPage(); q.on("pageerror", (e) => errores.push(e.message)); await q.goto(URL + "#/escudrina/mas"); await q.waitForSelector(".jg-muelle a[data-s='mundo']", { timeout: 60000 }); await q.waitForTimeout(2500); return { c2, q };
    };
    const va = async (q, s) => { await q.tap(`.jg-muelle a[data-s="${s}"]`); await q.waitForTimeout(2600); };
    const antes7 = mal, { c2, q } = await abre(); let nCif = 0;
    for (const s of ["arbol", "mundo", "tesoro"]) {
      await va(q, s);
      const a = await q.evaluate(() => { const l = window.__piezas(), esp = [...document.querySelectorAll("#vista .jg-llega")], an = document.getAnimations().filter((x) => { const t = x.effect && x.effect.target; return t && t.matches && x.playState === "running" && (t.matches(".jg-llega") || t.closest(".jg-llega-r .jg-arbol-mov")); }); return { lejos: l.filter((x) => !x.a).length, esperan: l.filter((x) => !x.a && x.espera).length, texto: l.filter((x) => Math.round(window.__num(x.fin)) !== +x.e.getAttribute("data-cifra")).map((x) => x.fin + "/" + x.e.getAttribute("data-cifra")), an: an.map((x) => (x.animationName || "guion") + " " + window.__quien(x.effect.target)), quietas: l.filter((x) => x.a && (x.espera || x.ve !== x.fin)).length, mide: (() => {
          // esperar no cambia el lugar de nada: con y sin las clases de espera, el mismo alto y la misma forma
          const cl = /^jg-(llega|conteo)/, m = () => [document.querySelector("#vista .panel.jg").getBoundingClientRect().height].concat(esp.map((e) => { const c = getComputedStyle(e), q = e.getBoundingClientRect(); return [c.display, c.filter, c.position, Math.round(q.top), Math.round(q.height)].join(); }));
          const x = m(), ant = esp.map((e) => e.getAttribute("class")); esp.forEach((e) => e.setAttribute("class", ant[esp.indexOf(e)].split(" ").filter((k) => !cl.test(k)).join(" "))); const y = m(); esp.forEach((e, i) => e.setAttribute("class", ant[i])); return x.map((v, i) => (v === y[i] ? 0 : v + " → " + y[i])).filter(Boolean).slice(0, 3); })(), todas: esp.length }; });
      nCif += a.lejos; juzga(a.esperan === a.lejos && !a.an.length && !a.texto.length && !a.quietas && !a.mide.length && a.todas > 0, `${s}: lo que no ha llegado a la pantalla espera su entrada sin gastar nada (${a.esperan} de ${a.lejos} cifras, ${a.todas} piezas, ${a.an.length} animaciones) y el número verdadero está en el texto${a.an.length || a.texto.length || a.quietas || a.mide.length ? " · " + a.an.concat(a.texto, a.mide).slice(0, 4).join(" · ") + " · quietas " + a.quietas : ""}`);
      // bajando despacio, cuadro a cuadro: al llegar arranca de cero, y nunca se ve antes el valor final
      const d = await q.evaluate(async () => {
        const V = new Map(), fallos = [], cuadro = () => new Promise((ok) => requestAnimationFrame(ok)); let max = document.documentElement.scrollHeight - innerHeight;
        const arbol = document.querySelector("#vista .jg-arbol-vivo"), oculto = () => !!arbol && [...arbol.querySelectorAll(".jg-nodo")].every((e) => getComputedStyle(e).opacity === "0"); let crecio = 0; const esperaba = !!arbol && arbol.classList.contains("jg-llega-r") && oculto();
        const mira = () => { if (arbol) crecio = Math.max(crecio, document.getAnimations().filter((x) => x.effect.target && x.effect.target.matches && x.effect.target.matches(".jg-arbol-vivo .jg-nodo")).length); for (const x of window.__piezas()) { let v = V.get(x.e); if (!v) V.set(x.e, v = { visto: x.a && !x.espera, l: [] }); if (x.a) v.l.push(window.__num(x.ve)); } };
        mira(); for (let y = scrollY; y < max; y += 24) { scrollTo({ top: y, behavior: "instant" }); await cuadro(); mira(); max = document.documentElement.scrollHeight - innerHeight; }
        for (let i = 0; i < 140; i++) { await cuadro(); mira(); }
        let n = 0; for (const [e, v] of V) { if (v.visto || !v.l.length) continue; n++; const fin = +e.getAttribute("data-cifra"), t = e.parentNode.textContent.slice(0, 30); if (Math.round(v.l[0]) === fin) fallos.push(t + ": se ve " + fin + " antes de contar"); for (let i = 1; i < v.l.length; i++) if (v.l[i] < v.l[i - 1]) { fallos.push(t + ": baja de " + v.l[i - 1] + " a " + v.l[i]); break; } if (e.isConnected && Math.round(window.__num(e.textContent)) !== fin) fallos.push(t + ": queda en " + e.textContent); }
        const nodos = document.querySelectorAll("#vista .jg-arbol-vivo .jg-nodo").length, crece = document.querySelectorAll("#vista .jg-llega-r").length, visto = [...document.querySelectorAll("#vista .jg-arbol-vivo .jg-nodo")].every((e) => getComputedStyle(e).opacity === "1");
        // (lo que sigue oculto, como la otra vista de la Clasificación, espera a que se abra) · subir y bajar otra vez: nada se repite
        const antes = [...document.querySelectorAll("#vista .jg-llega")].filter((e) => e.getClientRects().length).map((e) => { const q = e.getBoundingClientRect(); return window.__quien(e) + " " + [q.left, q.top, q.width, q.height].map(Math.round).join(","); }); let otra = 0; for (const y of [0, 0.3, 0.6, 1]) { scrollTo({ top: max * y, behavior: "instant" }); for (let i = 0; i < 6; i++) { await cuadro(); otra += document.querySelectorAll("#vista [data-conteo]").length; } }
        return { n, fallos: fallos.slice(0, 4), nodos, crece, antes, otra, arbol: !arbol || (nodos > 0 && esperaba && crecio === nodos && visto) ? "" : JSON.stringify({ nodos, esperaba, crecio, visto }) };
      });
      juzga(!d.fallos.length && !d.antes.length && !d.otra && !d.crece && !d.arbol && (s !== "arbol" || d.nodos > 0), `${s}: bajando, ${d.n} cifras cuentan al llegar, sin enseñar antes el final, y no se repite${d.nodos ? "; el árbol crece al llegar a él (" + d.nodos + " personas)" : ""}${d.arbol ? " · el árbol no: " + d.arbol : ""}${d.fallos.length ? ": " + d.fallos.join(" · ") : ""}${d.antes.length || d.otra || d.crece ? " · quedan " + d.antes.length + " (" + d.antes.slice(0, 3).join(" · ") + "), repite " + d.otra + ", sin crecer " + d.crece : ""}`);
    }
    mal7 = mal - antes7;
    juzga(nCif >= 4, `hubo cifras lejos de la pantalla que mirar (${nCif})`);
    await c2.close();
    // de golpe hasta el final: lo que se pasa de largo queda con su valor final, y lo que se deja sin ver sigue debiendo su entrada al volver
    { const { c2, q } = await abre(); await va(q, "arbol"); const a = await q.evaluate(async () => { const n = document.querySelectorAll("#vista .jg-llega").length; scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }); await new Promise((ok) => setTimeout(ok, 2600)); const l = window.__piezas(); return { n, quedan: document.querySelectorAll("#vista .jg-llega").length, mal: l.filter((x) => x.espera || x.ve !== x.fin).length, r: !!document.querySelector("#vista .jg-llega-r") }; });
      juzga(a.n > 0 && !a.quedan && !a.mal && !a.r, `árbol: de golpe hasta el final, nada queda en cero, vacío ni a medias (esperaban ${a.n}, quedan ${a.quedan})`);
      await va(q, "mundo"); const m1 = await q.evaluate(() => document.querySelectorAll("#vista .jg-llega").length); await va(q, "mas"); await va(q, "mundo"); const m2 = await q.evaluate(() => [document.querySelectorAll("#vista .jg-llega").length, window.__piezas().filter((x) => x.a && x.ve !== x.fin).length]);
      juzga(m1 > 0 && m2[0] > 0 && !m2[1], `mundo: lo que se dejó sin ver sigue esperando al volver (${m1} y ${m2[0]}), y lo ya visto no se repite`);
      await va(q, "mas"); await q.evaluate(() => history.back()); await q.waitForTimeout(2600); const v = await q.evaluate(() => [document.querySelectorAll("#vista .jg-llega, #vista [data-conteo]").length, location.hash]);
      juzga(!v[0] && /mundo/.test(v[1]), `con Atrás todo vuelve como estaba, sin esperar ni contar (${v[0]} en ${v[1]})`); await c2.close(); }
    for (const [que, op] of [["movimiento reducido", { reducedMotion: "reduce" }], ["«Sin animaciones»", { ap: { v: 9, rst: 1, letra: "clara", tam: 5, mov: "no" } }]]) { const { c2, q } = await abre(op); await va(q, "arbol"); const n = await q.evaluate(() => document.querySelectorAll("#vista .jg-llega, #vista [data-conteo]").length); juzga(!n, `con ${que}, nada espera (${n})`); await c2.close(); }
  }
  // la insignia lleva a su tarjeta: las misiones de Hoy, con la página recién abierta
  const p2 = await ctx.newPage(); p2.on("pageerror", (e) => errores.push(e.message)); await p2.goto(URL + "#/escudrina/tesoro"); await p2.evaluate(() => localStorage.removeItem("biex:jg:insig")); await p2.reload();
  const hay = await p2.waitForSelector('.jg-muelle a[data-s="hoy"][data-n]', { timeout: 30000 }).then(() => true, () => false);
  if (!hay) juzga(false, "la insignia de Hoy no aparece"); else {
    await p2.waitForTimeout(1200); await p2.tap('.jg-muelle a[data-s="hoy"]'); await p2.waitForTimeout(2200);
    const v = await p2.evaluate(() => { const t = [...document.querySelectorAll(".jg .jg-tarjeta")].find((e) => /Misiones de hoy/i.test((e.querySelector("h2") || {}).textContent || "")); if (!t) return null; const r = t.getBoundingClientRect(); return { top: Math.round(r.top), aviso: !!t.querySelector(".jg-aviso-foco") }; });
    juzga(v && v.aviso && v.top > -40 && v.top < 915, `la insignia de Hoy lleva a sus misiones (${JSON.stringify(v)})`);
  }
  juzga(!errores.length, "sin errores de la página" + (errores.length ? ": " + errores.slice(0, 3).join(" · ") : ""));
  await b.close();
  if (AUTO) { if (mal === mal7 || !mal7) { console.error("✗ autoprueba: con " + (mal7 ? "la sección armada entera" : "las entradas hechas fuera de la vista") + ", la prueba no se queja"); process.exit(1); } console.log("✓ autoprueba: con los defectos de antes, la prueba los ve (" + mal + " de " + n + "; " + mal7 + " de las entradas)"); process.exit(0); }
  console.log(mal ? `✗ ${mal} de ${n} comprobaciones fallan` : `${n} comprobaciones, todas bien (${faltaba} tarjetas llegaron después de lo que se ve)`); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error("✗ " + (e && e.stack || e)); process.exit(1); });
