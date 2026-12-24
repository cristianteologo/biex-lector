// Cada ícono flotante en su puesto (L79; BiEx, 23-dic-2026: «dejar el faro en esa parte superior es todo un desacierto, ¿podríamos dejarlo en
// la parte izquierda de la pantalla como solía estar?», «deja que el ícono de compartir y de historial que estaba en la parte inferior derecha
// también vuelvan a quedar disponibles» y «quiero que pasemos el indicador de tiempo y de versos restantes al lado izquierdo»). Con una
// sesión simulada, en 280, 360, 412, 844 × 390, 1280 y 1366 px:
//   1) en las seis secciones de Escudriña, el Faro está abajo a la izquierda y Compartir y el Historial abajo a la derecha: se ven, se pueden
//      tocar (nada los tapa) y no se enciman con la barra de secciones ni entre ellos; ninguno queda en la cabecera;
//   2) al leer, el tiempo y los versos que faltan van a la izquierda, sin encimarse con el resto de la columna, y se van en reposo;
//   3) sus cifras: los versos que quedan por debajo de la línea de lectura; el tiempo baja al avanzar y sigue el ritmo guardado de cada quien.
//   4) por debajo de 1280 px los dos lados cambian de forma a la vez (L75; BiEx, 24-dic-2026: «dos de los íconos de la izquierda no se
//      normalizan»): pestañas en el borde en reposo, también en Escudriña, y redondos al desplazar en la Lectura.
//   5) el movimiento (L75; BiEx, 24-dic-2026: «que tenga algún efecto ligeramente elástico … y no se detenga de golpe»): al final del capítulo
//      los íconos frenan poco a poco, se pasan un poco y vuelven, sin tocar lo que sigue; al recogerse y al salir se mueven (no cambian de
//      golpe) y no queda nada del movimiento cuando acaba; con «Sin animaciones», ninguno se mueve.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/puestos.js [url]      Opcional: ANCHOS=360
"use strict";
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const PAGINA = process.argv[2] || "http://127.0.0.1:8766/index.html", API = new URL(PAGINA).origin + "/api/juego";
const FIJO = JSON.parse(fs.readFileSync(path.join(__dirname, "peticiones_juego.json"), "utf8"));
const DATOS = JSON.parse(fs.readFileSync(path.join(__dirname, "puestos_datos.json"), "utf8")); // lo que el servidor responde a una cuenta nueva en /poder y /arbol
const TAM = [[280, 653, true], [360, 800, true], [412, 915, true], [844, 390, true], [1280, 800, false], [1366, 768, false]].filter((v) => !process.env.ANCHOS || process.env.ANCHOS.split(",").includes(String(v[0])));
const fallos = []; const ok = (c, m) => { if (!c) fallos.push(m); };
const caja = (p, s) => p.evaluate((s) => {
  const e = [...document.querySelectorAll(s)].find((x) => { const r = x.getBoundingClientRect(); return r.width > 2; }); if (!e) return null;
  const r = e.getBoundingClientRect(); let o = 1; for (let x = e; x && x.nodeType === 1; x = x.parentElement) o *= +getComputedStyle(x).opacity;
  const q = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
  return { l: r.left, r: r.right, t: r.top, b: r.bottom, o, toca: !!q && (e === q || e.contains(q)), txt: e.textContent };
}, s);
const pestana = (x, w) => x.r - x.l < 13 && (x.l < 1 || x.r > w - 1), redondo = (x) => x.r - x.l > 24 && Math.abs(x.r - x.l - (x.b - x.t)) < 2;
const pisa = (a, b) => !!a && !!b && a.o > 0.05 && b.o > 0.05 && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1.5;
(async () => {
  const nav = await chromium.launch();
  for (const [w, hh, movil] of TAM) {
    const ctx = await nav.newContext({ viewport: { width: w, height: hh }, isMobile: movil, hasTouch: movil });
    await ctx.addInitScript(([api]) => { try {
      window.BIEX_JUEGO_API = api; if (localStorage.getItem("__ya")) return; localStorage.setItem("__ya", "1");
      localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("obraVista", String(Date.now())); localStorage.setItem("biex:prefs", JSON.stringify({ lorg: true, disp: "continuo" }));
      localStorage.setItem("biex:jg:t", JSON.stringify("eyJrIjoicyIsImoiOiJwcnVlYmEifQ.firmaDePrueba_juego-1")); localStorage.setItem("biex:jg:coloso_snap", JSON.stringify({ estado: "activo", vida: 100, cargas: 2 }));
    } catch (e) { /* sin almacenamiento */ } }, [API]);
    await ctx.route(/\/api\/juego\//, (r) => { const rt = new URL(r.request().url()).pathname.replace(/^.*\/api\/juego/, ""); return r.fulfill({ contentType: "application/json", body: JSON.stringify(rt === "/config" ? FIJO.config : rt === "/yo" ? { yo: FIJO.yo } : rt === "/poder" ? DATOS.poder : rt === "/arbol" ? DATOS.arbol : rt === "/salas" ? { salas: [] } : { ok: true }) }); });
    await ctx.routeWebSocket(/\/presentes\/ws/, (ws) => ws.close({ code: 1011, reason: "sin vivo" }));
    const p = await ctx.newPage(), errores = []; p.on("pageerror", (e) => errores.push(e.message));
    for (const sec of process.env.SECS ? process.env.SECS.split(",") : ["", "/mundo", "/tesoro", "/arbol", "/juntos", "/mas"]) {
      const n = w + " px · Escudriña" + (sec || "/hoy") + ": ";
      await p.goto(PAGINA + "#/escudrina" + sec, { waitUntil: "load" }); await p.waitForSelector(".jg-muelle", { timeout: 20000 }); await p.waitForTimeout(1300);
      await p.evaluate(() => scrollTo({ top: 120, behavior: "instant" })); await p.waitForTimeout(3600); // en reposo
      const f = await caja(p, ".faro-btn"), c = await caja(p, ".sr-comp"), hi = await caja(p, ".sr-hist"), m = await caja(p, ".jg-muelle");
      for (const [e, x, lado] of [["el Faro", f, "izq"], ["Compartir", c, "der"], ["el Historial", hi, "der"]]) {
        if (!x || x.o < 0.5) { fallos.push(n + e + " no se ve"); continue; }
        ok(lado === "izq" ? x.r < w * 0.3 : x.l > w * 0.7, n + e + " no está a la " + (lado === "izq" ? "izquierda" : "derecha")); ok(x.t > hh * 0.4, n + e + " no está abajo (" + Math.round(x.t) + " px)");
        ok(x.toca, n + "algo tapa " + e); ok(!pisa(x, m), n + e + " se encima con la barra de secciones");
      }
      if (w < 1280) for (const [e, x] of [["el Faro", f], ["Compartir", c], ["el Historial", hi]]) if (x) ok(pestana(x, w), n + "en reposo, " + e + " no es una pestaña en el borde (" + Math.round(x.l) + " a " + Math.round(x.r) + " px)");
      ok(!pisa(f, c) && !pisa(c, hi), n + "los íconos se enciman"); ok(!(await p.$(".panel-cab .faro-cnt, .panel-cab [class*=faro]")), n + "el Faro sigue en la cabecera");
    }
    // 2) y 3) al leer
    await p.goto(PAGINA + "#/1CO/1"); await p.waitForSelector(".hoja #v31", { timeout: 30000 }); await p.waitForTimeout(2200);
    const n = w + " px · al leer: ", lee = async (y) => { for (let k = 6; k >= 0; k--) { await p.evaluate(([y, k]) => scrollTo({ top: y - k * 25, behavior: "instant" }), [y, k]); await p.waitForTimeout(40); } await p.waitForTimeout(420); };
    const alto = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight); let ant = 1e9;
    for (const parte of [0.35, 0.6]) {
      await lee(alto * parte); const x = await caja(p, ".falta-izq");
      if (!x || x.o < 0.9) { fallos.push(n + "no se ve el tiempo que falta"); break; }
      ok(x.l >= 0 && x.l < 90 && x.r < Math.max(150, w * 0.3), n + "el tiempo no va a la izquierda"); ok(x.toca, n + "algo tapa el tiempo");
      for (const s of [".faro-btn", ".jnm-fl", ".jg-med", ".jg-pres-pill", ".saltos-rap", ".jg-lb:not(.fuera)", ".biex-zona-f"]) ok(!pisa(x, await caja(p, s)), n + "el tiempo se encima con " + s);
      const d = await p.evaluate(() => { const max = document.documentElement.scrollHeight - innerHeight, li = innerHeight * Math.min(1, scrollY / max); return { m: parseInt(document.querySelector(".falta-t").textContent.replace(/\D+/g, ""), 10), v: +document.querySelector(".falta-v").textContent, debajo: [...document.querySelectorAll(".hoja [id^='v']")].filter((e) => /^v\d+$/.test(e.id) && e.getBoundingClientRect().top >= li).length }; });
      ok(Math.abs(d.v - d.debajo) <= 1, n + "dice " + d.v + " versos y faltan " + d.debajo); ok(d.m >= 1 && d.m < ant, n + "el tiempo no baja al avanzar (" + ant + " → " + d.m + ")"); ant = d.m;
    }
    const lados = async (que, bien) => { for (const [e, sel] of [["el Faro", ".faro-btn"], ["Jünemann", ".jnm-fl"], ["Compartir", ".sr-comp"], ["el Historial", ".sr-hist"]]) { const x = await caja(p, sel); if (x && x.o > 0.05) ok(bien(x, w), n + que + ", " + e + " mide " + Math.round(x.r - x.l) + " × " + Math.round(x.b - x.t) + " px y va de " + Math.round(x.l) + " a " + Math.round(x.r)); else if (e !== "el Faro") fallos.push(n + que + ", " + e + " no se ve"); } };
    await p.waitForTimeout(500); await lados("al desplazar", redondo);
    await p.waitForTimeout(3400); const q = await caja(p, ".falta-izq"); ok(!q || q.o < 0.05, n + "en reposo, el tiempo sigue sobre el texto");
    if (w < 1280) await lados("en reposo", pestana);
    if (w === 412 || w === 1280) { // 5) el movimiento
      const fr = await p.evaluate(async () => {
        const o = { hueco: [], morf: 0, resto: 0 }, cuadro = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), pausa = (ms) => new Promise((r) => setTimeout(r, ms));
        const vivos = () => document.getAnimations().filter((a) => !(a instanceof CSSTransition) && !(a instanceof CSSAnimation) && a.playState === "running" && a.timeline === document.timeline && a.effect.target.closest(".saltos-rap, .faro-btn, .jnm-fl, .flot-fan, .canto-luz")).length;
        // al despertar y al recogerse
        scrollBy(0, 30); await cuadro(); o.morf = vivos(); await pausa(1300); o.resto = vivos() + document.querySelectorAll(".mov-pest, .canto-luz, .flot-fan > *").length;
        // el freno: de 10 en 10 px, a cuánto queda la columna de la derecha de lo que sigue al último verso
        const e = document.querySelector(".saltos-rap"), er = e.getBoundingClientRect(), f0 = document.querySelector("#vista .fin-leido");
        const fin = [...(f0.children.length ? f0.children : [f0]), ...document.querySelectorAll("#vista .jg-relee, #vista .ps-cap, #vista nav.fin-cap, #vista .jg-pres, #vista .inst-cap, footer.pie-a")].filter((x) => { const r = x.getBoundingClientRect(); return r.height > 2 && r.right > er.left - 8 && r.left < er.right + 8; }).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
        const y0 = scrollY + fin.getBoundingClientRect().top - innerHeight - 60;
        for (let d = 0; d <= 460; d += 10) { scrollTo({ top: y0 + d, behavior: "instant" }); await cuadro(); if (e.classList.contains("en-pie")) break; o.hueco.push(Math.round((fin.getBoundingClientRect().top - e.getBoundingClientRect().bottom) * 10) / 10); }
        return o;
      });
      await p.emulateMedia({ reducedMotion: "reduce" }); await p.evaluate(() => scrollTo(0, 2600)); await p.waitForTimeout(3300);
      const mudo = await p.evaluate(async () => { scrollBy(0, 40); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return document.getAnimations().filter((a) => !(a instanceof CSSTransition) && !(a instanceof CSSAnimation) && a.timeline === document.timeline && a.effect.target.closest(".saltos-rap, .faro-btn, .jnm-fl, .flot-fan, .canto-luz")).length; });
      ok(mudo === 0, n + "sin animaciones, los botones se mueven igual (" + mudo + ")"); await p.emulateMedia({ reducedMotion: null });
      const paso = fr.hueco.slice(1).map((x, i) => fr.hueco[i] - x), brusco = Math.max(...paso.slice(1).map((x, i) => Math.abs(x - paso[i]))), min = Math.min(...fr.hueco), ult = fr.hueco[fr.hueco.length - 1];
      ok(brusco <= 5.5, n + "los íconos se detienen de golpe al final (el paso cambia " + brusco.toFixed(1) + " px de 10): " + fr.hueco.join(" ")); ok(min >= 1, n + "al frenar tocan lo que sigue (" + min + " px)"); ok(ult - min >= 5, n + "el freno no es elástico (" + min + " → " + ult + " px)");
      if (process.env.VER) console.log(n + fr.hueco.join(" ") + " · " + fr.morf + " animaciones, quedan " + fr.resto + ", mudo " + mudo);
      ok(fr.morf >= 4, n + "los botones cambian de golpe al desplazar (" + fr.morf + " animaciones)"); ok(fr.resto === 0, n + "queda algo del movimiento cuando ya acabó (" + fr.resto + ")");
    }
    if (w === 412) { // a otro ritmo, otro tiempo
      const min = async (r) => { await p.evaluate((r) => localStorage.setItem("biex:ritmo", JSON.stringify(r)), r); await p.reload(); await p.waitForSelector(".hoja #v31"); await p.waitForTimeout(1800); await lee(alto * 0.35); return parseInt(await p.textContent(".falta-t").then((t) => t.replace(/\D+/g, "")), 10); };
      const a = await min({ m: 100, n: 20 }), b2 = await min({ m: 300, n: 20 }), c = await min({ m: 300, n: 3 }); ok(a > b2 * 2 && c > b2, n + "el tiempo no sigue el ritmo del lector (" + [a, b2, c].join(", ") + ")");
    }
    if (errores.length) fallos.push(w + " px: errores de la página: " + [...new Set(errores)].slice(0, 2).join(" | "));
    await ctx.close();
  }
  await nav.close();
  if (fallos.length) { for (const f of fallos.slice(0, 40)) console.log("✗ " + f); console.log("✗ puestos: " + fallos.length + " fallos"); process.exit(1); }
  console.log("✓ puestos: el Faro abajo a la izquierda y Compartir y el Historial abajo a la derecha en todo Escudriña; el tiempo y los versos que faltan, a la izquierda al leer");
})();
