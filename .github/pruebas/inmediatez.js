// Inmediatez (L77; BiEx, 22-dic-2026: «encontrar qué arruinó la inmediatez en el cambio entre íconos de la barra inferior de Escudriña y
// de otras partes»). El 5-dic-2026 una transición de página del navegador (startViewTransition) pasó todas las pruebas: miraban que nada
// saltara, pero tocaban con click() de guion y esperaban 750 ms, y nadie veía que la pantalla quedaba detenida y que un segundo toque se
// perdía. Esta prueba toca con el dedo (toque real del navegador) y exige, al cambiar de vista:
//   1. que el segundo toque, 150 ms después del primero, llegue a su botón y mande (barra de Escudriña y barra de arriba del lector);
//   2. que, tras el cambio, lo que hay bajo el dedo sea la página y nunca una imagen de ella (ninguna transición de página en marcha);
//   3. que la entrada de la vista mueva solo opacidad y traslado, dure 250 ms o menos y no deje nada puesto al terminar;
//   4. que con Atrás y con «Sin animaciones» no haya entrada: la vista está en su sitio desde el primer cuadro.
// Puerto 8766. AUTOPRUEBA=1 vuelve a poner la transición de página y comprueba que la prueba la ve.
require("./aislar");
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html", AUTO = process.env.AUTOPRUEBA === "1";
// la sesión simulada es la de escudrina_muelle.js: una sola copia
const src = fs.readFileSync(path.join(__dirname, "escudrina_muelle.js"), "utf8");
const { mockRespuesta, YO_BASE } = new Function(src.slice(src.indexOf("const YO_BASE"), src.indexOf("async function probarVista")) + "; return { mockRespuesta, YO_BASE };")();
// «frag» como lo manda el servidor (jugador.js): la sesión compartida lo trae como número y el capítulo lo lee como objeto
YO_BASE.frag = { n: 24, c: 0, meta: 70, pf: 9, pd: 4, pz: 30, za: 0 };
const LAT = +(process.env.LATENCIA || 120), DT = 150;

(async () => {
  const b = await chromium.launch(); const fallos = [];
  const mal = (x) => { fallos.push(x); console.error("✗ " + x); };
  for (const mov of ["si", "no"]) {
    const ctx = await b.newContext({ bypassCSP: true, viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
    await ctx.route("**/api/juego/**", async (r) => { const d = mockRespuesta(r.request().url()); await new Promise((f) => setTimeout(f, LAT)); await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(d) }); });
    await ctx.addInitScript(([yo, mov, auto]) => {
      try {
        localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba-123")); localStorage.setItem("biex:jg:yo", JSON.stringify(yo)); localStorage.setItem("biex:jg:guia", "1");
        localStorage.setItem("biex:dsl2", JSON.stringify({ t: Date.now(), k: 9, an: Date.now() }));
      } catch (e) { /* nada */ }
      const I = window.__inm = { clics: [], vt: 0, entradas: [] };
      addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("a,button"); I.clics.push(a ? a.dataset.s || a.getAttribute("aria-label") || a.textContent : e.target.tagName); }, true);
      const svt = document.startViewTransition;
      if (svt) document.startViewTransition = function (f) { I.vt++; return svt.call(document, f); };
      // cada cuadro: las animaciones propias de #vista
      const paso = () => { const v = document.getElementById("vista"); if (v) for (const a of v.getAnimations()) if (!I.entradas.some((x) => x.a === a)) I.entradas.push({ a, ms: a.effect.getComputedTiming().endTime, q: [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)))].filter((k) => !/^(offset|computedOffset|easing|composite)$/.test(k)) }); requestAnimationFrame(paso); };
      requestAnimationFrame(paso);
      window.__autoVT = auto && svt ? () => { addEventListener("hashchange", (e) => { if (e.__ya) return; e.stopImmediatePropagation(); const n = new HashChangeEvent("hashchange", e); n.__ya = 1; document.startViewTransition(() => { window.dispatchEvent(n); }).ready.catch(() => {}); }, true); } : null;
      if (window.__autoVT) window.__autoVT();
    }, [YO_BASE, mov, AUTO]);
    const p = await ctx.newPage(), c = await ctx.newCDPSession(p);
    p.on("pageerror", (e) => mal("error de la página: " + e.message));
    const centro = (sel) => p.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
    const toca = async (q) => { await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: q[0], y: q[1] }] }); await p.waitForTimeout(40); await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
    await p.goto(URL + "#/escudrina"); await p.waitForSelector(".jg-muelle a[data-s='mundo']");
    if (mov === "no") await p.evaluate(() => document.documentElement.setAttribute("data-mov", "no"));
    await p.waitForTimeout(1500);
    const dos = async (nom, s1, s2, llego) => {
      const q1 = await centro(s1), q2 = await centro(s2); if (!q1 || !q2) return mal(nom + ": no está " + (q1 ? s2 : s1));
      await p.evaluate(() => { const I = window.__inm; I.clics = []; I.vt = 0; I.entradas = []; });
      await toca(q1); await p.waitForTimeout(DT - 40); await toca(q2);
      const enc = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName : "nada"; }, q2);
      await p.waitForTimeout(1200);
      const r = await p.evaluate((f) => ({ clics: window.__inm.clics, vt: window.__inm.vt, ok: !!new Function("return (" + f + ")")(), ent: window.__inm.entradas.map((x) => [x.ms, x.q]), queda: getComputedStyle(document.getElementById("vista")).transform + " " + getComputedStyle(document.getElementById("vista")).opacity }), llego);
      const et = nom + (mov === "no" ? " (sin animaciones)" : "");
      if (!r.ok) mal(et + ": el segundo toque, a los " + DT + " ms, se perdió (llegaron: " + r.clics.join(" · ") + ")");
      if (r.vt) mal(et + ": una transición de página detuvo la pantalla (" + r.vt + ")");
      if (enc === "HTML" || enc === "nada") mal(et + ": bajo el dedo no estaba la página (" + enc + ")");
      for (const [ms, q] of r.ent) { if (mov === "no") mal(et + ": entrada con «Sin animaciones»"); if (ms > 250) mal(et + ": la entrada dura " + ms + " ms"); if (q.some((k) => !/^(opacity|transform)$/.test(k))) mal(et + ": la entrada anima " + q.join(", ")); }
      if (r.queda !== "none 1") mal(et + ": la vista quedó con " + r.queda);
    };
    const act = (s) => "document.querySelector('.jg-muelle a.act') && document.querySelector('.jg-muelle a.act').dataset.s === '" + s + "' && !!document.querySelector('#vista .panel.jg')", ico = (s) => '.jg-muelle a[data-s="' + s + '"]';
    for (const [x, y] of [["mundo", "mas"], ["hoy", "juntos"], ["tesoro", "arbol"], ["mas", "mundo"], ["juntos", "tesoro"], ["arbol", "hoy"]]) await dos("Escudriña, " + x + " y enseguida " + y, ico(x), ico(y), act(y));
    // en el lector: de un capítulo o de las raíces al inicio y, enseguida, los libros
    for (const r of ["#/MRK/2", "#/raices"]) {
      await p.evaluate((r) => { location.hash = r; }, r); await p.waitForTimeout(2200);
      await dos("lector, " + r + " → inicio y enseguida Libros", "header .marca", "header .btn-libros", "document.querySelector('dialog[open]')");
      await p.evaluate(() => history.back()); await p.waitForTimeout(900);
    }
    // Atrás: en su sitio desde el primer cuadro
    await p.evaluate(() => { location.hash = "#/MRK/3"; }); await p.waitForTimeout(1500); await p.evaluate(() => { location.hash = "#/raices"; }); await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__inm.entradas = []; history.back(); }); await p.waitForTimeout(1000);
    if (await p.evaluate(() => window.__inm.entradas.length)) mal("Atrás: la vista entró con animación");
    await ctx.close();
  }
  await b.close();
  if (AUTO) { const ve = fallos.filter((x) => /se perdió|detuvo la pantalla/.test(x)).length; if (ve < 6) { console.error("✗ autoprueba: la transición de página puesta a propósito no se vio (" + ve + ")"); process.exit(1); } console.log("✓ autoprueba: la prueba ve la transición de página (" + ve + " avisos)"); return; }
  if (fallos.length) { console.error("✗ inmediatez: " + fallos.length + " fallos"); process.exit(1); }
  console.log("✓ inmediatez: todo segundo toque llega, ninguna imagen tapa la página y la entrada solo mueve opacidad y traslado");
})();
