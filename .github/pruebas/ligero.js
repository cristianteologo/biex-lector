// Capítulo ligero (L77 (2), BiEx, 23-dic-2026): los versos fuera de la pantalla no se calculan ([data-cvlig], app.js LIGERO) y los puntos de las
// variantes llegan con el texto. Exige, en 412 px, con los tamaños de letra 1, 5 y 9:
//   1. que al encenderse ningún verso cambie de lugar ni de alto (0,1 px) ni cambie el alto de la página;
//   2. que en la vista continua (L82) se encienda sin que cambie un solo píxel, pantalla por pantalla: ahí la posición medida no basta, porque
//      el corrimiento de medio píxel solo se ve en lo pintado; y que la capitular quede fuera;
//   3. que, al cambiar el ancho de la pantalla, los versos queden igual que en una página recién abierta con ese ancho;
//   4. que a 280 px, con la letra más grande, ninguna palabra que sale de su verso quede recortada;
//   5. que, al pasar al capítulo siguiente con sus datos ya traídos, los puntos lleguen solos y todos en menos de un segundo. (Hasta L87 se
//      pedían en el primer cuadro, y el texto tenía que esperarlos: que el texto vaya primero lo vigila inmediatez.js.)
//   6. que, en la vista continua y tras leer un rato el anterior, ningún verso cambie de renglón después de verse (L87): ahí la palabra con punto no
//      se parte con guion, así que sus puntos llegan con el texto, con las cuentas ya hechas.
// Puerto 8766. AUTOPRUEBA=1 hace que encenderse cambie el alto de los versos y, en la continua, quita el aislamiento de origen, y comprueba que ve las dos cosas.
require("./aislar");
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html", AUTO = process.env.AUTOPRUEBA === "1";
(async () => {
  const b = await chromium.launch(), fallos = []; const mal = (x) => { fallos.push(x); console.error("✗ " + x); };
  const abrir = async (ancho, tam, ruta, disp) => {
    const ctx = await b.newContext({ bypassCSP: true, viewport: { width: ancho, height: 915 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(([t, d]) => { try { if (d) localStorage.setItem("biex:prefs", JSON.stringify({ disp: d })); localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:ap", JSON.stringify({ v: 9, rst: 1, letra: "clara", tam: t })); } catch (e) { /* nada */ } }, [tam, disp]);
    const p = await ctx.newPage(); p.on("pageerror", (e) => mal("error de la página: " + e.message));
    await p.goto(URL + "#/" + ruta); await p.waitForSelector("#vista .vl, #vista .continuo", { timeout: 20000 }); await p.evaluate(() => document.fonts.ready); return { ctx, p };
  };
  const MED = () => { if (window.__falso) document.head.append(window.__falso); return { l: [...document.querySelectorAll("#vista .lectura > .vl")].map((e) => { const r = e.getBoundingClientRect(); return [r.top + scrollY - document.querySelector("#vista .lectura").getBoundingClientRect().top - scrollY, r.height]; }), alto: document.querySelector("#vista .lectura").offsetHeight }; };
  // la continua: cada pantalla del capítulo, encendida y suelta, comparada píxel a píxel en el propio navegador
  const continua = async (ancho, dens, tam, letra, ruta) => {
    const et = "continua, " + ruta + ", " + ancho + " px, tamaño " + tam + ", " + letra;
    const ctx = await b.newContext({ bypassCSP: true, viewport: { width: ancho, height: 900 }, deviceScaleFactor: dens, isMobile: ancho < 800, hasTouch: true, reducedMotion: "reduce" });
    await ctx.addInitScript(([t, l]) => { try { localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:ap", JSON.stringify({ v: 9, rst: 1, letra: l, tam: t, mov: "no" })); localStorage.setItem("biex:prefs", JSON.stringify({ disp: "continuo" })); } catch (e) { /* nada */ } }, [tam, letra]);
    const p = await ctx.newPage(); p.on("pageerror", (e) => mal("error de la página: " + e.message));
    await p.goto(URL + "#/" + ruta); await p.waitForSelector("#vista .continuo", { timeout: 20000 }); await p.evaluate(() => document.fonts.ready);
    if (!(await p.waitForSelector("#vista .continuo[data-cvlig]", { timeout: 15000, state: "attached" }).catch(() => null))) { mal(et + ": no se enciende"); await ctx.close(); return; }
    // solo el texto del capítulo: el halo del número activo y la cuenta regresiva del pie cambian solos entre foto y foto; en la autoprueba, sin el aislamiento de origen (como habría sido antes de L82)
    await p.addStyleTag({ content: "body *:not(.continuo, .continuo *) { visibility: hidden !important } .continuo { visibility: visible !important } .continuo sup { color: #888 !important; text-shadow: none !important } header.barra, .barra-hoja { position: static !important }" + (AUTO ? " #vista .continuo:not([data-cvlig]) > .peri { contain: none !important }" : "") });
    const n = await p.evaluate(() => { const l = [...document.querySelectorAll("#vista .continuo > .peri")]; return { l: l.length, lig: l.filter((x) => getComputedStyle(x).contentVisibility === "auto").length, cap: l.filter((x) => x.classList.contains("cod-p1") && getComputedStyle(x).contain !== "none").length }; });
    if (!n.lig) mal(et + ": ningún párrafo se aligera"); if (n.cap) mal(et + ": el párrafo de la capitular quedó aislado");
    const caja = await p.evaluate(() => { const r = document.querySelector("#vista .continuo").getBoundingClientRect(); return [Math.floor(r.top + scrollY), Math.min(5000, r.height)]; });
    const fotos = async (on) => { await p.evaluate((on) => document.querySelector("#vista .continuo").toggleAttribute("data-cvlig", on), on); const l = []; for (let y = caja[0]; y < caja[0] + caja[1]; y += 800) { await p.evaluate((y) => new Promise((ok) => { scrollTo(0, y); requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(ok))); }), y); l.push((await p.screenshot()).toString("base64")); } return l; };
    const con = await fotos(true), sin = await fotos(false); let dist = 0;
    for (let i = 0; i < con.length; i++) if (con[i] !== sin[i]) dist += await p.evaluate(async (par) => {
      const [x, y] = await Promise.all(par.map(async (q) => { const m = await createImageBitmap(await (await fetch("data:image/png;base64," + q)).blob()), k = new OffscreenCanvas(m.width, m.height).getContext("2d"); k.drawImage(m, 0, 0); return k.getImageData(0, 0, m.width, m.height).data; }));
      let t = 0; for (let j = 0; j < x.length; j++) if (Math.abs(x[j] - y[j]) > 8) t++; return t; }, [con[i], sin[i]]);
    if (dist) mal(et + ": al encenderse cambian " + dist + " puntos de lo pintado");
    await ctx.close();
  };
  for (const x of AUTO ? [[412, 2, 5, "clara", "MRK/2"]] : [[412, 2.625, 1, "clara", "LUK/1"], [412, 3, 5, "calamo", "MRK/2"], [280, 2, 9, "dislexia", "JHN/3"], [1280, 1, 5, "tinta", "MRK/2"]]) await continua(...x);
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
    await p.evaluate(() => { document.querySelector('#vista button[aria-label="Capítulo siguiente"]').click(); }); await p.waitForTimeout(1000);
    const n = await p.evaluate(() => document.querySelectorAll("#vista .vm-w").length); await p.waitForTimeout(1500);
    const tot = await p.evaluate(() => document.querySelectorAll("#vista .vm-w").length);
    if (!n || n !== tot) mal("MRK/2: al segundo de pasar de capítulo había " + n + " puntos de variantes de " + tot);
    await ctx.close();
    // 6 · en la continua, al pasar de capítulo tras leer un rato, ningún renglón cambia después del primer cuadro
    const k = await abrir(412, 4, "MRK/1", "continuo"); await k.p.waitForSelector("#vista .continuo .vm-w", { timeout: 15000, state: "attached" });
    for (const cap of [2, 3, 4]) {
      await k.p.waitForTimeout(4200);
      const x = await k.p.evaluate(() => new Promise((ok) => {
        const v0 = document.querySelector("#vista #v1"), mide = () => [...document.querySelectorAll("#vista .continuo .vs")].map((e) => { const r = e.getBoundingClientRect(); return (r.top + scrollY).toFixed(1) + "/" + r.height.toFixed(1) + "/" + r.width.toFixed(1); });
        const f = () => { const v = document.querySelector("#vista #v1"); if (!v || v === v0) return requestAnimationFrame(f); const base = document.querySelector("#vista"); base.getAnimations().forEach((a) => a.finish()); const a = mide(); setTimeout(() => { const z = mide(); ok([a.length, a.filter((q, i) => q !== z[i]).length, document.querySelectorAll("#vista .vm-w").length]); }, 1000); };
        document.querySelector('#vista button[aria-label="Capítulo siguiente"]').click(); requestAnimationFrame(f);
      }));
      if (!x[0] || !x[2]) mal("continua, MRK/" + cap + ": la prueba no mira nada"); if (x[1]) mal("continua, MRK/" + cap + ": " + x[1] + " de " + x[0] + " versos cambian de renglón después de verse");
    }
    await k.ctx.close();
  }
  await b.close();
  if (AUTO) { if (!fallos.some((x) => /un verso cambia/.test(x)) || !fallos.some((x) => /puntos de lo pintado/.test(x))) { console.error("✗ autoprueba: no vio el alto falso o el corrimiento en la continua"); process.exit(1); } console.log("✓ autoprueba: la prueba ve un verso que cambia de alto y un renglón corrido en la continua"); return; }
  if (fallos.length) { console.error("✗ ligero: " + fallos.length + " fallos"); process.exit(1); }
  console.log("✓ ligero: ningún verso se mueve, en la continua no cambia un píxel y los puntos llegan enseguida del texto");
})();
