// Capítulo ligero (L77 (2), BiEx, 23-dic-2026): los versos fuera de la pantalla no se calculan ([data-cvlig], app.js LIGERO) y los puntos de las
// variantes llegan con el texto. Exige, en 412 px, con los tamaños de letra 1, 5 y 9:
//   1. que al encenderse ningún verso cambie de lugar ni de alto (0,1 px) ni cambie el alto de la página;
//   2. que en la vista continua no se encienda nunca (ahí corría medio píxel algunos renglones);
//   3. que, al cambiar el ancho de la pantalla, los versos queden igual que en una página recién abierta con ese ancho;
//   4. que a 280 px, con la letra más grande, ninguna palabra que sale de su verso quede recortada;
//   5. que, al pasar al capítulo siguiente con sus datos ya traídos, los puntos estén en el primer cuadro.
// Puerto 8766. AUTOPRUEBA=1 hace que encenderse cambie el alto de los versos y comprueba que la prueba lo ve.
require("./aislar");
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html", AUTO = process.env.AUTOPRUEBA === "1";
(async () => {
  const b = await chromium.launch(), fallos = []; const mal = (x) => { fallos.push(x); console.error("✗ " + x); };
  const abrir = async (ancho, tam, ruta) => {
    const ctx = await b.newContext({ bypassCSP: true, viewport: { width: ancho, height: 915 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(([t]) => { try { localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:ap", JSON.stringify({ v: 9, rst: 1, letra: "clara", tam: t })); } catch (e) { /* nada */ } }, [tam]);
    const p = await ctx.newPage(); p.on("pageerror", (e) => mal("error de la página: " + e.message));
    await p.goto(URL + "#/" + ruta); await p.waitForSelector("#vista .vl, #vista .continuo", { timeout: 20000 }); await p.evaluate(() => document.fonts.ready); return { ctx, p };
  };
  const MED = () => { if (window.__falso) document.head.append(window.__falso); return { l: [...document.querySelectorAll("#vista .lectura > .vl")].map((e) => { const r = e.getBoundingClientRect(); return [r.top + scrollY - document.querySelector("#vista .lectura").getBoundingClientRect().top - scrollY, r.height]; }), alto: document.querySelector("#vista .lectura").offsetHeight }; };
  const medidas = (p) => p.evaluate(MED);
  const dif = (a, c) => a.l.length !== c.l.length ? 1e6 : a.l.reduce((m, x, i) => Math.max(m, Math.abs(x[0] - c.l[i][0]), Math.abs(x[1] - c.l[i][1])), Math.abs(a.alto - c.alto));
  const encendido = (p) => p.waitForSelector("#vista .lectura[data-cvlig]", { timeout: 15000, state: "attached" });
  const LISTO = "#vista .vm-w";
  for (const [tam, ruta] of AUTO ? [[5, "MRK/2"]] : [[1, "LUK/1"], [5, "MRK/2"], [9, "ROM/8"]]) {
    const et = ruta + ", tamaño " + tam; const { ctx, p } = await abrir(412, tam, ruta); await p.waitForSelector(LISTO, { timeout: 15000, state: "attached" });
    await encendido(p); await p.waitForTimeout(400);
    // (en la autoprueba, la medida va en el mismo paso: si no, la página nota el cambio de alto y suelta los versos ella sola)
    if (AUTO) await p.evaluate(() => { window.__falso = document.createElement("style"); window.__falso.textContent = "#vista .lectura[data-cvlig] > .vl{padding-bottom:5px!important}"; });
    const con = await p.evaluate(MED); await p.evaluate(() => document.querySelector("#vista .lectura").removeAttribute("data-cvlig")); const sin = await medidas(p);
    const d = dif(con, sin); if (d > 0.1) mal(et + ": al encenderse, un verso cambia " + d.toFixed(2) + " px");
    if (!AUTO) {
      // otro ancho: igual que recién abierto
      await p.evaluate(() => document.querySelector("#vista .lectura").setAttribute("data-cvlig", "")); await p.setViewportSize({ width: 360, height: 800 }); await p.waitForTimeout(3200);
      const otra = await abrir(360, tam, ruta); await otra.p.waitForSelector(LISTO, { timeout: 15000, state: "attached" }); await otra.p.waitForTimeout(600);
      const d2 = dif(await medidas(p), await medidas(otra.p)); if (d2 > 0.6) mal(et + ": tras cambiar el ancho, los versos difieren " + d2.toFixed(2) + " px de una página recién abierta"); await otra.ctx.close();
    }
    await ctx.close();
  }
  if (!AUTO) {
    // a 280 px con la letra más grande, una palabra que no cabe en su verso no se recorta: su verso queda fuera
    const an = await abrir(280, 9, "JHN/3"); await an.p.evaluate(() => { document.querySelector("#vista .vl .vtx").append(Object.assign(document.createElement("span"), { textContent: "palabralarguisimaquenocabeenninguncaso", style: "white-space:nowrap;hyphens:none;overflow-wrap:normal" })); });
    await encendido(an.p); await an.p.waitForTimeout(400);
    const rec = await an.p.evaluate(() => { const l = [...document.querySelectorAll("#vista .lectura > .vl")]; return { corta: l.filter((x) => x.scrollWidth > x.clientWidth && getComputedStyle(x).contentVisibility === "auto").length, lig: l.filter((x) => getComputedStyle(x).contentVisibility === "auto").length, salen: l.filter((x) => x.scrollWidth > x.clientWidth).length, n: l.length }; });
    if (!rec.salen) mal("280 px: la palabra puesta a propósito no se sale (la prueba no mira nada)"); if (rec.corta) mal("280 px: " + rec.corta + " verso(s) recortarían una palabra que sale de su caja"); if (rec.lig < rec.n / 2) mal("280 px: solo " + rec.lig + " de " + rec.n + " versos se aligeran"); await an.ctx.close();
    const { ctx, p } = await abrir(412, 4, "MRK/1"); await p.waitForSelector(LISTO, { timeout: 15000, state: "attached" });
    // los datos del capítulo siguiente llegan en calma
    await p.waitForFunction(() => performance.getEntriesByType("resource").some((r) => /manuscritos\/MRK\/2\.json/.test(r.name) && r.responseEnd), null, { timeout: 15000 }).catch(() => mal("las variantes del capítulo siguiente no se traen en calma")); await p.waitForTimeout(500);
    const n = await p.evaluate(() => new Promise((ok) => { const v0 = document.querySelector("#vista .btn-cap"); const f = () => { const v = document.querySelector("#vista .btn-cap"); if (v && v !== v0 && document.querySelector("#vista .vl")) return ok(document.querySelectorAll("#vista .vm-w").length); requestAnimationFrame(f); }; document.querySelector('#vista button[aria-label="Capítulo siguiente"]').click(); requestAnimationFrame(f); }));
    if (!n) mal("MRK/2: los puntos de las variantes no estaban en el primer cuadro");
    await p.evaluate(() => { [...document.querySelectorAll("#vista button")].find((x) => /^Continuo/i.test(x.getAttribute("aria-label") || x.title || x.textContent)).click(); }); await p.waitForSelector("#vista .continuo"); await p.waitForTimeout(3500);
    if (await p.evaluate(() => !!document.querySelector("#vista [data-cvlig]"))) mal("vista continua: se encendió");
    await ctx.close();
  }
  await b.close();
  if (AUTO) { if (!fallos.length) { console.error("✗ autoprueba: no vio el alto falso"); process.exit(1); } console.log("✓ autoprueba: la prueba ve un verso que cambia de alto"); return; }
  if (fallos.length) { console.error("✗ ligero: " + fallos.length + " fallos"); process.exit(1); }
  console.log("✓ ligero: ningún verso se mueve, la vista continua queda como estaba y los puntos llegan con el texto");
})();
