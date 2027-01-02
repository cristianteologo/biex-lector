// El movimiento del teléfono no detiene la página (L96; BiEx, 25-dic-2026: «el giroscopio cuando hace que las imágenes de los accesorios se
// muevan, o el fruto que está en el árbol […] parecen entrecortando FPS, se ven con movimientos cortados»). La inclinación se escribía en la raíz
// y, al heredarse, en cada cuadro se calculaba otra vez el estilo de toda la página; encima, el fruto llevaba una transición que volvía a empezar en
// cada cuadro y lo dejaba clavado. Con el teléfono moviéndose, en la portada, el Atlas, el Tesoro, el Árbol y el Coloso, esta prueba exige que:
//   1. la inclinación no se escriba en la raíz y cada cálculo de estilo toque pocos elementos, no la página entera;
//   2. todo lo que usa la inclinación en sus estilos (se lee de las hojas de estilo, no de una lista) la reciba, también dentro de una ventana;
//   3. nada de eso lleve una transición propia: el movimiento ya viene suavizado y cada pieza está en su sitio en el mismo cuadro;
//   4. lo que estaba fuera de la vista la reciba al llegar a ella;
//   5. lo que se pinta con el teléfono quieto llegue ya con la inclinación del momento, y no derecho para saltar al primer movimiento.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/movimiento.js [url]
// Opcional: RUTAS='#/mapa' repasa una parte. AUTOPRUEBA=1 vuelve a poner los dos defectos y comprueba que la prueba los ve.
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html", AUTO = process.env.AUTOPRUEBA === "1";
// la sesión simulada es la de escudrina_muelle.js: una sola copia
const src = fs.readFileSync(path.join(__dirname, "escudrina_muelle.js"), "utf8");
const { mockRespuesta, YO_BASE } = new Function(src.slice(src.indexOf("const YO_BASE"), src.indexOf("async function probarVista")) + "; return { mockRespuesta, YO_BASE };")();
YO_BASE.frag = { n: 24, c: 0, meta: 70, pf: 9, pd: 4, pz: 30, za: 0 };
const COLOSO = { estado: "activo", jefe: { id: "ruido", nombre: "El Coloso del Ruido", cita: "JAS 1:19" }, vida: 182000, vidaMax: 250000, cargas: 6, cargasMax: 6, cargaEn: 0, habilidades: { golpe: { cargas: 1, dano: 100 }, palabra: { cargas: 2, dano: 260 }, fuerza: { cargas: 4, dano: 620 } }, participantes: 31, miAporte: 4210, fin: Date.now() + 2592e5, semana: "4", top: [], premio: {} };
// cada vista, qué se deja a la vista y cuánto puede calcularse otra vez en cada cuadro (la página entera tiene de 400 a 3700 elementos)
const VISTAS = [["Portada", "#/", ".hero", 160], ["Atlas", "#/mapa", ".mp-marco", 160], ["Tesoro", "#/escudrina/tesoro", ".jg-piedra.tiene", 240], ["Árbol, el fruto en la copa", "#/escudrina/arbol", ".ap-gr-b", 240], ["Árbol, el fruto grande", "#/escudrina/arbol", ".fr-gr", 240], ["Coloso", "#/escudrina/coloso", ".jg-col-25d", 160]]
  .filter((v) => !process.env.RUTAS || process.env.RUTAS.split(" ").includes(v[1]));

// Una vista opaca puede ocultar el cielo y las letras aunque el navegador siga animándolos.
// Comprobar la composición de las dos capas debajo de la cabecera de cada sección.
async function comprobarCielo(b, juzga) {
  const c = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true,
    deviceScaleFactor: 3, serviceWorkers: "block", reducedMotion: "no-preference" });
  try {
    await c.route("**/api/juego/**", (r) => r.fulfill({ json: mockRespuesta(r.request().url()) }));
    await c.addInitScript((yo) => {
      if (!/^https?:$/.test(location.protocol)) return;
      window.BIEX_JUEGO_API = location.origin + "/api/juego";
      const poner = (k, v) => localStorage.setItem("biex:" + k, JSON.stringify(v));
      poner("tema", "cosmos");
      poner("temaCiclo", "sem:" + Math.floor((Date.now() - Date.UTC(2026, 11, 13)) / 604800000));
      poner("intro:visto", 1); poner("jg:yo", yo); poner("jg:t", "prueba"); poner("jg:guia", 1); poner("obraVista", Date.now());
    }, YO_BASE);
    const p = await c.newPage();
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => juzga(false, "Constelación · " + e.message));
    await p.goto(URL + "#/escudrina");
    const activas = () => document.querySelector(".fondo-vivo").getAnimations({ subtree: true }).filter((a) => a.playState === "running").length;
    for (const k of ["hoy", "mundo", "tesoro", "arbol", "juntos", "mas"]) {
      if (k !== "hoy") await p.locator(".jg-muelle [data-s=" + k + "]").tap();
      await p.waitForSelector(".jg-muelle [data-s=" + k + "].act");
      await p.waitForTimeout(560);
      const { y, cielo } = await p.evaluate(() => {
        const y = Math.round(Math.max(document.querySelector("#vista").getBoundingClientRect().top,
          document.querySelector(".barra").getBoundingClientRect().bottom)) + 6;
        // Dos marcas temporales en una zona libre, sin cambiar el orden de las capas.
        [".fondo-vivo", ".meteoros"].forEach((s, i) => {
          const marca = document.createElement("span");
          marca.dataset.sondaCielo = "1";
          marca.style.cssText = "position:absolute;top:" + y + "px;left:" + (179 + i * 27) +
            "px;width:22px;height:8px;background:" + (i ? "#00ff00" : "#ff00ff");
          document.querySelector(s).append(marca);
        });
        return { y, cielo: document.documentElement.dataset.theme === "cosmos" &&
          document.querySelectorAll(".vivo-halo").length === 3 && document.querySelectorAll(".vivo-motas i").length === 10 };
      });
      const recorte = await p.screenshot({ clip: { x: 179, y, width: 49, height: 8 }, scale: "css" });
      const visible = await p.evaluate(async (datos) => {
        document.querySelectorAll("[data-sonda-cielo]").forEach((m) => m.remove());
        const bytes = Uint8Array.from(atob(datos), (s) => s.charCodeAt(0));
        const img = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
        const ctx = new OffscreenCanvas(img.width, img.height).getContext("2d");
        ctx.drawImage(img, 0, 0); img.close();
        const [r, g, a] = ctx.getImageData(10, 4, 1, 1).data;
        const [rojo, verde, azul] = ctx.getImageData(38, 4, 1, 1).data;
        return r > g + 75 && a > g + 75 && verde > rojo + 65 && verde > azul + 65;
      }, recorte.toString("base64"));
      juzga(cielo && visible && (await p.evaluate(activas)) === 13, "Constelación · " + k + " · luces en movimiento y capa de letras visibles");
    }
    for (const valor of ["reduce", "no-preference"]) {
      await p.emulateMedia({ reducedMotion: valor });
      juzga((await p.evaluate(activas)) === (valor === "reduce" ? 0 : 13), "Constelación · preferencia de movimiento del sistema " + valor);
    }
    for (const valor of ["no", "si"]) {
      await p.evaluate((v) => { document.documentElement.dataset.mov = v; }, valor);
      juzga((await p.evaluate(activas)) === (valor === "no" ? 0 : 13), "Constelación · animaciones " + valor);
    }
  } finally {
    await c.close();
  }
}

(async () => {
  let mal = 0, vistas = 0;
  const juzga = (ok, que) => { vistas++; if (!ok) mal++; console[ok ? "log" : "error"]((ok ? "✓ " : "✗ ") + que); };
  const b = await chromium.launch();
  const ctx = await b.newContext({ bypassCSP: true, viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
  await ctx.route("**/api/juego/**", (r) => { const u = r.request().url(); return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(/\/coloso(\?|$)/.test(u) ? COLOSO : mockRespuesta(u)) }); });
  await ctx.addInitScript(([yo, auto]) => {
    try {
      localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba-123")); localStorage.setItem("biex:jg:yo", JSON.stringify(yo)); localStorage.setItem("biex:jg:guia", "1");
      localStorage.setItem("biex:dsl2", JSON.stringify({ t: Date.now(), k: 9, an: Date.now() }));
    } catch (e) { /* nada */ }
    let id = 0; window.__mueve = (si) => { clearInterval(id); if (!si) return; const t0 = performance.now(); id = setInterval(() => { const t = (performance.now() - t0) / 1000; dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, beta: 45 + 7 * Math.sin(t * 2.3), gamma: 12 * Math.sin(t * 3.1) })); if (auto) { const v = window.BiEx25D.leer(); document.documentElement.style.setProperty("--px25", v.x.toFixed(3)); document.documentElement.style.setProperty("--py25", v.y.toFixed(3)); } }, 16); };
    try { delete window.DeviceOrientationEvent.requestPermission; } catch (e) { /* no estaba */ }
    // las reglas que usan la inclinación, leídas de todas las hojas de estilo de la página
    window.__usan = () => {
      const out = []; const ver = (l) => { for (const r of l) { if (r.cssRules && r.cssRules.length) ver(r.cssRules); if (r.style && r.selectorText && /var\(--p[xy]25/.test(r.style.cssText)) out.push(r.selectorText); } };
      for (const h of document.styleSheets) { try { ver(h.cssRules); } catch (e) { /* de otro sitio */ } } return [...new Set(out)];
    };
    // quien no la recibe, o lleva una transición encima. «dentro»: solo lo que está en esa parte de la página
    window.__repasa = (dentro) => {
      const v = window.BiEx25D.leer(), sin = [], tran = []; let n = 0;
      for (const regla of window.__usan()) for (const sel of regla.split(/,(?![^(]*\))/)) {
        const m = /^(.*?)(::?(?:before|after))?$/.exec(sel.trim()), ps = m[2] ? m[2].replace(/^:(?!:)/, "::") : null; let l = []; try { l = document.querySelectorAll(m[1] || "*"); } catch (e) { continue; }
        for (const e of l) {
          if (dentro && !e.closest(dentro)) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
          n++; const c = getComputedStyle(e, ps), x = parseFloat(c.getPropertyValue("--px25")), y = parseFloat(c.getPropertyValue("--py25"));
          if (!(Math.abs(x - v.x) < 0.0011 && Math.abs(y - v.y) < 0.0011)) sin.push(sel.trim() + " (" + c.getPropertyValue("--px25") + ")");
          const d = c.transitionDuration.split(",").map(parseFloat); if (c.transitionProperty.split(",").some((q, i) => /^\s*(all|transform|background|background-image)\s*$/.test(q) && d[i % d.length] > 0)) tran.push(sel.trim());
        }
      }
      return { n, sin: [...new Set(sin)], tran: [...new Set(tran)] };
    };
  }, [YO_BASE, AUTO]);
  const p = await ctx.newPage(), c = await ctx.newCDPSession(p), errores = []; p.on("pageerror", (e) => errores.push(e.message));
  await p.goto(URL + "#/escudrina"); await p.waitForSelector(".jg-muelle a[data-s='mundo']", { timeout: 60000 }); await p.waitForFunction(() => window.BiEx25D); await p.waitForTimeout(1200);
  if (AUTO) await p.addStyleTag({ content: "@property --px25{syntax:'<number>';inherits:true;initial-value:0}@property --py25{syntax:'<number>';inherits:true;initial-value:0}.ap-gr-b,.fr-gr,.mp-marco,.jg-pd-tilt,.jg-col-25d,.hero .acciones{transition:transform .14s ease-out!important}" });
  for (const [nombre, h, sel, tope] of VISTAS) {
    // con el teléfono quieto en otra inclinación, lo que llega ya la trae (5)
    await p.evaluate((h) => { window.BiEx25D.fijar(-0.3, 0.6); location.hash = h; }, h); const esta = await p.waitForSelector(sel, { state: "attached", timeout: 30000 }).then(() => true, () => false);
    if (!esta) { juzga(false, nombre + ": no está " + sel); continue; }
    await p.waitForTimeout(1500); await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "center", behavior: "instant" }), sel); await p.waitForTimeout(700);
    const nace = await p.evaluate(() => { const v = window.BiEx25D.leer(); return Object.assign(window.__repasa(""), { quieto: Math.abs(v.x + 0.3) < 0.001 }); });
    juzga(nace.quieto && nace.n > 0 && !nace.sin.length, `${nombre}: ${nace.n} piezas llegan con la inclinación del momento${nace.sin.length ? "; sin ella: " + nace.sin.slice(0, 6).join(" · ") : ""}`);
    // 1: con el teléfono en movimiento, cuántos elementos se calculan otra vez en cada paso
    await p.evaluate(() => window.__mueve(true)); await p.waitForTimeout(500); const ev = [], oye = (e) => ev.push(...e.value); c.on("Tracing.dataCollected", oye);
    await c.send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { includedCategories: ["devtools.timeline"] } }); await p.waitForTimeout(1500);
    const fin = new Promise((ok) => c.once("Tracing.tracingComplete", ok)); await c.send("Tracing.end"); await fin; c.off("Tracing.dataCollected", oye);
    const l = ev.filter((e) => e.name === "UpdateLayoutTree").map((e) => (e.args && (e.args.elementCount || (e.args.beginData && e.args.beginData.elementCount))) || 0).sort((a, b) => a - b), medio = l[l.length >> 1] || 0, todos = await p.evaluate(() => document.querySelectorAll("*").length);
    const raiz = await p.evaluate(() => { window.__mueve(false); return document.documentElement.style.getPropertyValue("--px25"); });
    juzga(l.length > 5 && medio <= tope, `${nombre}: ${medio} elementos por cuadro de los ${todos} de la página (tope ${tope}; ${l.length} cálculos)`);
    juzga(!raiz, `${nombre}: la inclinación ${raiz ? "se escribe en la raíz de la página" : "no se escribe en la raíz"}`);
    // 2 y 3: lo que la usa la recibe y no lleva otra transición encima
    await p.waitForTimeout(500); const r = await p.evaluate(() => { window.BiEx25D.fijar(0.5, -0.4); return window.__repasa(""); });
    juzga(r.n > 0 && !r.sin.length, `${nombre}: ${r.n} piezas a la vista la siguen${r.sin.length ? ", y no la reciben: " + r.sin.slice(0, 6).join(" · ") : ""}`);
    juzga(!r.tran.length, `${nombre}: ${r.tran.length ? "llevan una transición encima: " + r.tran.slice(0, 6).join(" · ") : "ninguna lleva una transición encima"}`);
  }
  if (!process.env.RUTAS) {
    // 4: lo que está lejos la recibe al llegar a la vista (pantalla más baja, para que quede lejos de verdad)
    await p.setViewportSize({ width: 412, height: 480 }); await p.evaluate(() => { location.hash = "#/escudrina/arbol"; }); await p.waitForSelector(".fr-gr"); await p.waitForTimeout(1200);
    const lejos = await p.evaluate(async () => {
      const d = (ms) => new Promise((r) => setTimeout(r, ms)), e = document.querySelector(".fr-gr"), falta = () => { const r = e.getBoundingClientRect(); return Math.round(Math.max(r.top - innerHeight, -r.bottom)); };
      scrollTo(0, 0); await d(300); if (falta() < 300) { scrollTo(0, document.documentElement.scrollHeight); await d(300); } // arriba del todo o abajo del todo, donde quede más lejos
      const f = falta(); window.BiEx25D.fijar(-0.6, 0.3); await d(200); e.scrollIntoView({ block: "center", behavior: "instant" }); await d(400); return [f, window.__repasa("#jg-fruto, .fr-c")];
    });
    juzga(lejos[0] > 160 && lejos[1].n > 0 && !lejos[1].sin.length, `el fruto grande, a ${lejos[0]} px de la vista y luego en ella: ${lejos[1].n} piezas${lejos[1].sin.length ? ", sin recibirla: " + lejos[1].sin.join(" · ") : ""}`);
    await p.setViewportSize({ width: 412, height: 915 });
    // 2, en una ventana: nace con la última inclinación de la página
    await p.evaluate(() => { location.hash = "#/escudrina/tesoro"; }); await p.waitForSelector(".jg-piedra.tiene"); await p.waitForTimeout(1200);
    await p.evaluate(() => { window.BiEx25D.fijar(0.4, 0.2); const e = document.querySelector(".jg-piedra.tiene"); e.scrollIntoView({ block: "center", behavior: "instant" }); e.click(); }); await p.waitForSelector("dialog[open] .jg-pd-tilt", { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(500);
    const ven = await p.evaluate(() => window.__repasa("dialog")); juzga(ven.n > 0 && !ven.sin.length, `en una ventana del Tesoro: ${ven.n} piezas${ven.sin.length ? ", sin recibirla: " + ven.sin.join(" · ") : ""}`);
  }
  if (errores.length) juzga(false, "errores de la página: " + errores.slice(0, 2).join("; "));
  if (!AUTO && !process.env.RUTAS) await comprobarCielo(b, juzga);
  await b.close();
  if (AUTO) { const ok = mal >= VISTAS.length * 2; console.log(ok ? `autoprueba: vio los defectos puestos a propósito (${mal})` : `autoprueba: solo vio ${mal} de los defectos puestos a propósito`); process.exit(ok ? 0 : 1); }
  console.log(mal ? `${mal} fallos en ${vistas} comprobaciones` : `${vistas} comprobaciones, todas bien`); process.exit(mal ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
