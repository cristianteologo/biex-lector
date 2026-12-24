// El renglón vivo de la portada (L75; BiEx, 22-dic-2026: un renglón de códice cuyas palabras se alzan y se vuelven español). Exige, a 412 px:
//   1. que lo que muestra sea, letra por letra, la Lectura de ese verso con «solo la palabra base», y cada palabra griega, la suya (la alineación
//      de alinear.js), en cada cita de la lista: una traducción que cambia no deja la portada diciendo la de antes;
//   2. que el hebreo (el Nombre) nunca se parta en letras: cada una en su caja, se leería al revés;
//   3. que con una ventana encima, fuera de la vista o en pausa nada siga en marcha, y que después continúe; que entre versos no haya animaciones;
//   4. que tocar una palabra abra su análisis y que Atrás vuelva a la portada;
//   6. que ningún verso, por largo que sea o por larga que sea su cita, mueva lo que hay debajo (280, 360, 412, 860 y 1366 px), y que nada se salga de la hoja, tampoco al cambiar
//      el ancho sin recargar;
//   5. que con «Sin animaciones» el verso esté completo y quieto; y que en 20 cambios de verso no quede nada suelto en la hoja.
// Puerto 8766. AUTOPRUEBA=1 pone a propósito un texto cambiado, el Nombre partido en letras, un renglón que no se detiene y una hoja sin altura
// fija, y comprueba que la prueba ve los cuatro.
"use strict";
require("./aislar");
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html", AUTO = process.env.AUTOPRUEBA === "1";
const FALLOS_APP = [["t: txt.slice(x.a, x.z).trim() }))", "t: txt.slice(x.a, x.z).trim() + \"s\" }))"], ["lig || /[\\u0590-\\u05ff]/.test(txt) ? [txt]", "lig ? [txt]"], ["const si = R.visto && !document.hidden && !modal.open && !R.quieta;", "const si = R.visto || !!R.V;"]], FALLO_CSS = ["align-content: center; gap: 12px; height: calc(", "align-content: center; gap: 12px; --alto-puesto: calc("];
(async () => {
  const b = await chromium.launch(), fallos = []; const mal = (x) => { fallos.push(x); console.error("✗ " + x); };
  const abrir = async (mov) => {
    const ctx = await b.newContext({ bypassCSP: true, viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
    if (AUTO) await ctx.route(/\/app\.(js|css)(\?|$)/, async (x) => {
      const q = await x.fetch(); let t = await q.text(); // la hoja sin altura fija, solo donde se mide lo de abajo («Sin animaciones»)
      for (const [de, a] of /\.js/.test(x.request().url()) ? FALLOS_APP : mov === "no" ? [FALLO_CSS] : []) { if (!t.includes(de)) mal("autoprueba: no se halló «" + de + "»"); t = t.replace(de, a); }
      await x.fulfill({ response: q, body: t });
    });
    await ctx.addInitScript((mov) => { try { localStorage.setItem("biex:intro:visto", "1"); if (mov) localStorage.setItem("biex:ap", JSON.stringify({ rst: 1, rtit: 1, mov })); } catch (e) { /* nada */ } }, mov);
    const p = await ctx.newPage(); p.on("pageerror", (e) => mal("error de la página: " + e.message)); await p.goto(URL + "#/"); await p.waitForSelector(mov ? ".rgl-toda" : ".rgl-lista", { timeout: 20000 }); return { ctx, p };
  };
  const { ctx, p } = await abrir("");
  // 1 · todas las citas
  const R = await p.evaluate(() => window.__biexRenglon.revisar());
  if (R.length < 45) mal("solo " + R.length + " citas");
  const no = R.filter((x) => !x.ok); if (no.length > 6) mal(no.length + " citas ya no calzan (se saltan): " + no.map((x) => x.cita).join(" ")); else if (no.length) console.log("· citas que hoy se saltan: " + no.map((x) => x.cita).join(" "));
  for (const x of R) if (x.ok && x.muestra !== x.lectura) mal(x.cita + ": la portada dice «" + x.muestra + "» y la Lectura, «" + x.lectura + "»");
  const marcha = () => p.evaluate(() => document.querySelector(".rgl").getAnimations({ subtree: true }).filter((a) => a.playState === "running").length);
  // 2 · el Nombre
  await p.evaluate(() => window.__biexRenglon.poner("1CO.10.26")); let partido = 0, visto = 0;
  for (let i = 0; i < 60; i++) { const r = await p.evaluate(() => [...document.querySelectorAll(".rgl-ve")].map((n) => [...n.children].map((s) => s.textContent)).filter((l) => /[\u0590-\u05ff]/.test(l.join("")))); for (const l of r) { visto++; if (l.length > 1) partido++; } await p.waitForTimeout(80); }
  if (!visto) mal("el Nombre no se vio volar (la prueba no mira nada)"); if (partido) mal("el Nombre voló partido en letras");
  // 3 · se detiene y sigue
  await p.evaluate(() => window.__biexRenglon.poner("LUK.1.46")); await p.waitForFunction(() => document.querySelectorAll(".rgl-puesta").length >= 2 && document.querySelectorAll(".rgl-carro").length > 0, null, { timeout: 12000 }).catch(() => mal("las palabras no vuelan"));
  if (!(await marcha())) mal("a mitad del verso no hay nada en marcha");
  await p.click(".rgl-mandos button:nth-child(2)"); await p.waitForTimeout(150); const q1 = await p.evaluate(() => document.querySelectorAll(".rgl-puesta").length); if (await marcha()) mal("en pausa sigue en marcha"); await p.waitForTimeout(1500);
  if ((await p.evaluate(() => document.querySelectorAll(".rgl-puesta").length)) !== q1) mal("en pausa siguen llegando palabras");
  await p.click(".rgl-mandos button:nth-child(2)"); await p.waitForTimeout(700); await p.evaluate(() => scrollTo(0, 3000)); await p.waitForTimeout(500); if (await marcha()) mal("fuera de la vista sigue en marcha");
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForFunction(() => document.querySelectorAll(".rgl-puesta").length === document.querySelectorAll(".rgl-e").length, null, { timeout: 12000 }).catch(() => mal("al volver a la vista no terminó el verso"));
  await p.waitForTimeout(2600); if (await marcha()) mal("con el verso completo sigue algo en marcha");
  // 4 · tocar una palabra
  await p.click(".rgl-g:nth-child(3)"); await p.waitForSelector("dialog[open] .m-tit", { timeout: 6000 }).catch(() => mal("tocar una palabra no abre su análisis")); await p.waitForTimeout(500);
  const g = await p.evaluate(() => [document.querySelector("dialog[open]").textContent.includes("Μαριάμ"), document.querySelector(".rgl").getAnimations({ subtree: true }).filter((a) => a.playState === "running").length]);
  if (!g[0]) mal("se abrió el análisis de otra palabra"); if (g[1]) mal("con la ventana encima sigue en marcha");
  await p.evaluate(() => history.back()); await p.waitForTimeout(700); if (await p.evaluate(() => !!document.querySelector("dialog[open]") || !/^#?\/?$/.test(location.hash.replace("#/", "")))) mal("Atrás no volvió a la portada");
  // en pausa y con otro ancho: el verso se ve entero, no una hoja en blanco; y al seguir, vuelve a moverse
  await p.evaluate(() => scrollTo(0, 0)); await p.click(".rgl-mandos button:nth-child(2)"); await p.setViewportSize({ width: 700, height: 900 }); await p.waitForTimeout(500);
  if (await p.evaluate(() => [...document.querySelectorAll(".rgl-e")].some((x) => getComputedStyle(x).opacity !== "1"))) mal("en pausa y con otro ancho, la hoja queda sin su verso");
  await p.click(".rgl-mandos button:nth-child(2)"); await p.waitForTimeout(500); if (!(await marcha())) mal("al quitar la pausa tras cambiar el ancho, no sigue"); await p.setViewportSize({ width: 412, height: 915 }); await p.waitForTimeout(400);
  // 5 · nada suelto
  for (let i = 0; i < 20; i++) { await p.click(".rgl-otro"); await p.waitForTimeout(i % 3 ? 160 : 1500); }
  await p.waitForTimeout(400); const s = await p.evaluate(() => [document.querySelectorAll(".rgl-aire > *").length, document.querySelectorAll(".rgl-es").length]); if (s[0] > 40) mal("quedaron " + s[0] + " piezas sueltas en la hoja"); await ctx.close();
  // 6 · nada se mueve debajo
  const m = await abrir("no");
  for (const [w, hh] of [[1366, 768], [860, 900], [412, 915], [360, 800], [280, 653]]) {
    await m.p.setViewportSize({ width: w, height: hh }); await m.p.waitForTimeout(400); const y = new Map(); let fuera = "";
    // el verso que ya estaba, al cambiar el ancho de la ventana sin recargar (así lo vio recortes.js)
    const corta = await m.p.evaluate(() => { const H = document.querySelector(".rgl-hoja").getBoundingClientRect(); return [...document.querySelectorAll(".rgl-e, .rgl-g")].filter((n) => { const r = n.getBoundingClientRect(), c = n.parentElement.getBoundingClientRect(); return r.bottom > c.bottom + 1 || r.top < c.top - 1 || r.bottom > H.bottom + 1 || r.right > H.right; }).length; }); if (corta) mal(w + " px: al cambiar el ancho, " + corta + " palabras quedan cortadas");
    for (const x of R.filter((x) => x.ok)) {
      await m.p.evaluate((x) => window.__biexRenglon.poner(x), x.cita);
      const [t, f] = await m.p.evaluate(() => { const H = document.querySelector(".rgl-hoja").getBoundingClientRect(); return [Math.round(document.querySelector(".hero .acciones").getBoundingClientRect().top + scrollY), [...document.querySelectorAll(".rgl-e, .rgl-g")].some((n) => { const r = n.getBoundingClientRect(); return r.left < H.left || r.right > H.right || r.top < H.top || r.bottom > H.bottom + 1; })]; });
      if (!y.has(t)) y.set(t, x.cita); if (f) fuera += " " + x.cita;
    }
    const pega = await m.p.evaluate(() => { const c = document.querySelector(".rgl-cita"), t = c.querySelector(".trad"); if (!t) return ""; const r = document.createRange(); r.selectNodeContents(c.firstChild); const n = [...r.getClientRects()].pop(), z = t.getClientRects()[0]; const g = document.createRange(); const i = t.textContent.indexOf("["); g.setStart(t.firstChild, i); g.setEnd(t.firstChild, i + 1); const k = g.getBoundingClientRect(); return n && z && Math.abs(k.top - n.top) < 8 && k.left - n.right < 2 ? c.textContent : ""; }); if (pega) mal(w + " px: la cita sale pegada: " + pega);
    if (y.size > 1) mal(w + " px: lo de abajo se mueve al cambiar de verso (" + [...y].map(([t, c]) => c + " → " + t).join(", ") + ")"); if (fuera) mal(w + " px: se salen de la hoja:" + fuera);
  }
  await m.ctx.close();
  const q = await abrir("no"); const e = await q.p.evaluate(() => [document.querySelector(".rgl").getAnimations({ subtree: true }).length, [...document.querySelectorAll(".rgl-e")].every((x) => getComputedStyle(x).opacity === "1"), document.querySelector(".rgl-es").textContent]); await q.p.waitForTimeout(1500);
  if (e[0]) mal("«Sin animaciones»: " + e[0] + " animaciones"); if (!e[1]) mal("«Sin animaciones»: el verso no está completo"); if ((await q.p.evaluate(() => document.querySelector(".rgl-es").textContent)) !== e[2]) mal("«Sin animaciones»: el verso cambió solo"); await q.ctx.close();
  await b.close();
  if (AUTO) {
    const ve = [["un texto cambiado", /la portada dice/], ["el Nombre partido", /voló partido/], ["lo que no se detiene", /sigue en marcha|siguen llegando/], ["lo de abajo moviéndose", /lo de abajo se mueve/], ["algo sin hallar", /no se halló/]].map(([n, x]) => [n, fallos.filter((f) => x.test(f)).length]);
    if (ve.slice(0, 4).some((x) => !x[1]) || ve[4][1]) { console.error("✗ autoprueba: " + ve.map((x) => x.join(": ")).join(" · ")); process.exit(1); }
    console.log("✓ autoprueba: la prueba ve " + ve.slice(0, 4).map((x) => x[0] + " (" + x[1] + ")").join(", ")); return;
  }
  if (fallos.length) { console.error("✗ renglón: " + fallos.length + " fallos"); process.exit(1); }
  console.log("✓ renglón: " + (R.length - no.length) + " versos iguales a la Lectura, el Nombre siempre entero y nada en marcha donde no se ve");
})();
