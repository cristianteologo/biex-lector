// Atrás deja la vista EXACTAMENTE como estaba (regla de BiEx): el mismo verso en el mismo lugar de la pantalla (±1 px), la
// lectura inmersiva igual y sin saltos intermedios (se mira a los 60, 250, 700 y 1500 ms). Lectura y Análisis; teléfono y
// escritorio; volviendo de otro capítulo, de una ventana y de la portada. La corre la revisión automática; también en local.
// BiEx (28-nov-2026): una herramienta abierta desde una ventana (Libros › Mesa sinóptica, verso › Sinopsis): Atrás reabre la
// ventana tal como estaba y otro Atrás la cierra sobre la página exacta. Las ventanas se abren tocando lo que se ve en la
// pantalla, como una persona (un clic en un verso fuera de la pantalla obligaba a dibujarlo y corría la página: el «⚠» de antes).
// Una ventana reabierta por Atrás cuya página espera (Buscar) se cierra, aun tras un rato o tras moverse dentro, sobre la
// página exacta. También: las cuatro herramientas de «Libros», los enlaces de la ventana del verso y de la palabra, Escudriña y la vista
// incrustada del sitio oficial (?incrustado=1, sola y dentro de un marco). SOLO=texto repasa solo los casos que lo contienen y VISTA=móvil,escritorio,
// «móvil incrustado», «móvil en un marco» o escudriña, solo esas vistas (la revisión las reparte en trabajos paralelos).
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/atras.js [url]
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium, devices } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";
(async () => {
  const b = await chromium.launch(); let fallos = 0;
  const movil = { ...devices["Pixel 5"] }, escritorio = { viewport: { width: 1366, height: 768 } };
  const conVista = (n) => !process.env.VISTA || process.env.VISTA.split(",").includes(n);
  // El verso y la forma elegida conservan el lugar de estudio en la misma pestaña de la app.
  if (conVista("móvil") && (!process.env.SOLO || "Constelación".includes(process.env.SOLO))) {
    const p = await b.newPage({ ...movil, reducedMotion: "reduce" });
    p.on("pageerror", (e) => { console.log("✗ error de la página: " + e.message); fallos++; });
    await p.addInitScript(() => localStorage.setItem("biex:intro:visto", "1"));
    const ruta = "#/constelacion?punto=v2025", destino = "#/LUK/6/a/32";
    // Las variantes pueden llegar después de que se haya asentado el verso en la pantalla.
    let mostrar;
    const variantes = new Promise((resolver) => { mostrar = resolver; });
    await p.route("**/datos/manuscritos/LUK/6.json*", async (r) => { await variantes; await r.continue(); });
    await p.goto(URL + ruta);
    await p.locator("#summary").filter({ hasText: "lemas" }).waitFor({ state: "attached" });
    await p.locator("#handle").tap();
    const verso = p.locator("#detail .traduccion p"), ficha = p.locator("#modal[open]");
    await verso.waitFor();
    const forma = p.locator("#greek [data-a=token]").filter({ hasText: "ἁμαρτωλοὶ" });
    await forma.tap();
    const i = await forma.getAttribute("data-k");
    const enlace = ficha.getByRole("link", { name: "Ver el análisis del verso en BiEx" });
    await enlace.waitFor();
    const posicion = () => p.locator("#panel.open").evaluate((el) => el.scrollTop);
    const y = await posicion(), texto = await verso.textContent();
    const glosa = await ficha.locator(".glosa-verso p").textContent();
    if (await enlace.getAttribute("href") !== destino || await enlace.getAttribute("target") === "_blank")
      throw Error("El Análisis de Constelación debe abrirse en el mismo lector");
    await enlace.tap();
    const tarjeta = p.locator('#v32.av .pal[data-i="' + i + '"] .tr');
    await tarjeta.waitFor();
    const traduccion = await tarjeta.textContent();
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(450);
    const alto = () => p.locator("#v32").evaluate((el) => el.getBoundingClientRect().top);
    const antes = await alto();
    mostrar();
    await p.locator("#vista .av .vm-pts").first().waitFor({ state: "attached" });
    const despues = await alto();
    const visible = despues >= 0 && despues < await p.evaluate(() => innerHeight) && Math.abs(antes - despues) <= 1;
    if (!visible) console.log("✗ Salto del verso tras las variantes", antes, despues);
    const misma = p.context().pages().length === 1 && await p.evaluate(() => location.hash) === destino;
    await p.goBack();
    await ficha.locator("#mt").waitFor();
    await verso.waitFor();
    const ok = visible && misma && await p.evaluate(() => location.hash) === ruta && await ficha.locator("#mt").textContent() === "ἁμαρτωλοὶ"
      && glosa === traduccion && !!glosa && await ficha.locator(".glosa-verso p").textContent() === glosa
      && !!texto.trim() && await verso.textContent() === texto && Math.abs(await posicion() - y) <= 1;
    console.log((ok ? "✓ " : "✗ ") + "Constelación · Lc 6:32 · Análisis y regreso a la forma, la traducción y la posición");
    if (!ok) fallos++;
    await p.close();
  }
  // Al volver a la portada se reutiliza el botón. Comprobar el enlace y el capítulo que abre al tocarlo otra vez.
  if (conVista("móvil") && (!process.env.SOLO || "Seguir leyendo".includes(process.env.SOLO))) {
    for (const [u, destino] of [[{ c: "JHN", cap: 1, m: "a", v: 9 }, "#/JHN/1/a/9"], [{ c: "MRK", cap: 2, m: "l", v: 12 }, "#/MRK/2/l/12"], [{ c: "JHN", cap: 1, modo: "a", v: 17 }, "#/JHN/1/a/17"]]) {
      const p = await b.newPage({ ...movil, reducedMotion: "reduce" });
      p.on("pageerror", (e) => { console.log("✗ error de la página: " + e.message); fallos++; });
      await p.addInitScript((u) => {
        localStorage.setItem("biex:intro:visto", "1");
        if (!localStorage.getItem("biex:ultimo")) localStorage.setItem("biex:ultimo", JSON.stringify(u));
      }, u);
      await p.goto(URL + "#/");
      const boton = p.locator(".hero .btn.seguir");
      const enlaces = [];
      for (let i = 0; i < 2; i++) {
        await boton.waitFor();
        enlaces.push(await boton.getAttribute("href"));
        await boton.tap();
        await p.waitForSelector("#vista .av, #vista .vl");
        enlaces.push(await p.evaluate(() => location.hash));
        if (!i) await p.goBack();
      }
      const ok = enlaces.every((e) => e === destino) && await p.locator("#v" + u.v + ((u.m || u.modo) === "a" ? ".av" : ".vl")).isVisible();
      if (!ok) fallos++;
      console.log((ok ? "✓ " : "✗ ") + "Seguir leyendo " + destino + " · " + enlaces.join(" → "));
      await p.close();
    }
  }
  // [nombre, pantalla, parámetros, dentro de un marco] · «incrustado» es como lo abre el sitio oficial (?incrustado=1)
  for (const [nom, opt, consulta, enMarco] of [["móvil", movil, "", false], ["escritorio", escritorio, "", false],
      ["móvil incrustado", movil, "?incrustado=1", false], ["móvil en un marco", movil, "?incrustado=1", true]]) {
    if (!conVista(nom)) continue;
    for (const ruta of consulta ? ["#/EPH/2"] : ["#/EPH/2", "#/EPH/2/a"]) {
      const ctx = await b.newContext(opt); const p = await ctx.newPage();
      await ctx.addInitScript(() => { try { localStorage.setItem("biex:intro:visto", "1"); } catch (e) {} });
      p.on("pageerror", (e) => { console.log("✗ error de la página: " + e.message); fallos++; });
      // m: donde vive el lector (la página o el marco); el ratón y «Atrás» son siempre de la página
      let m = p;
      if (enMarco) {
        const anfitrion = new global.URL("marco-de-prueba.html", URL).href;
        await p.route(anfitrion, (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%;display:block}</style><iframe src="' + URL + consulta + ruta + '"></iframe>' }));
        await p.goto(anfitrion, { waitUntil: "networkidle" });
        m = await (await p.waitForSelector("iframe")).contentFrame();
      } else await p.goto(URL + consulta + ruta, { waitUntil: "networkidle" });
      await p.waitForTimeout(1200);
      if (consulta && !(await m.evaluate(() => document.documentElement.classList.contains("incrustado")))) { console.log("✗ " + nom + ": no entró en modo incrustado"); fallos++; }
      const atras = () => (enMarco ? p.evaluate(() => history.back()) : p.goBack());
      const foto = () => m.evaluate(() => {
        const bs = document.querySelector(".barra-hoja"); const top = bs ? bs.getBoundingClientRect().bottom : 0;
        for (const e of document.querySelectorAll("#vista [id^=v]")) {
          if (!/^v\d+$/.test(e.id)) continue;
          const r = e.getBoundingClientRect(); if (r.bottom > top) return [e.id, r.top, document.documentElement.classList.contains("inmersivo")];
        }
        return [null, 0, false];
      });
      const toca = (et) => !process.env.SOLO || et.includes(process.env.SOLO);
      const caso = async (et, ir) => {
        if (!toca(et)) return;
        const y0 = await m.evaluate(() => Math.round(document.documentElement.scrollHeight * 0.37));
        await m.evaluate((y) => window.scrollTo({ top: y - 400, behavior: "instant" }), y0); await p.waitForTimeout(300);
        for (let k = 0; k < 4; k++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(60); }
        await p.waitForTimeout(1400);
        const f0 = await foto();
        await ir(); await p.waitForTimeout(1300); await atras();
        const fs = []; let t = 0;
        for (const ms of [60, 250, 700, 1500]) { await p.waitForTimeout(ms - t); t = ms; fs.push(await foto()); }
        const ok = fs.every((f) => f[0] === f0[0] && Math.abs(f[1] - f0[1]) <= 1 && f[2] === f0[2]);
        if (!ok) fallos++;
        console.log((ok ? "✓ " : "✗ ") + nom + " " + ruta + " · " + et + " · " + f0[0] + "@" + f0[1].toFixed(1) +
          (f0[2] ? " inmersiva" : "") + " → " + fs.map((f) => f[0] + "@" + f[1].toFixed(1) + (f[2] ? " inm" : "")).join(" | "));
      };
      // toca (como una persona) lo primero que se ve entre las barras y el borde inferior
      const tocarVisible = async (sel) => {
        const xy = await m.evaluate((sel) => {
          const bs = document.querySelector(".barra-hoja"); const top = bs ? bs.getBoundingClientRect().bottom : 0;
          for (const e of document.querySelectorAll(sel)) { const r = e.getBoundingClientRect(); if (r.width > 4 && r.top > top + 12 && r.bottom < innerHeight - 60) return [r.left + Math.min(r.width / 2, 40), r.top + Math.min(r.height / 2, 12)]; }
          return null;
        }, sel);
        if (!xy) throw new Error("nada visible para tocar: " + sel);
        await p.mouse.click(xy[0], xy[1]);
      };
      const ventana = () => m.evaluate(() => { const m = document.querySelector("dialog.modal"); const t = m && m.querySelector(".m-tit b"); return m && m.open ? (t ? t.textContent : "(sin título)") : null; });
      const casoReabre = async (et, abrir, destino) => {
        if (!toca(et)) return;
        const y0 = await m.evaluate(() => Math.round(document.documentElement.scrollHeight * 0.37));
        await m.evaluate((y) => window.scrollTo({ top: y - 400, behavior: "instant" }), y0); await p.waitForTimeout(300);
        for (let k = 0; k < 4; k++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(60); }
        await p.waitForTimeout(1400);
        // la vista de donde se viene es la página tal como queda con la ventana abierta sobre ella
        await abrir(); await p.waitForTimeout(900);
        const t0 = await ventana(), f0 = await foto();
        // destino: el texto de un botón de la ventana o { css } de un enlace suyo
        const el = (typeof destino === "string" ? m.locator("dialog.modal[open] button", { hasText: destino }) : m.locator("dialog.modal[open] " + destino.css)).first();
        const desp = () => m.evaluate(() => { const c = document.querySelector("dialog.modal[open] .m-cuerpo"); return c ? Math.round(c.scrollTop) : null; });
        await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
        const s0 = await desp();
        await el.click(); await p.waitForTimeout(1500);
        const tFuera = await ventana();
        await atras(); await p.waitForTimeout(1200);
        await p.waitForTimeout(600);
        const t1 = await ventana(), f1 = await foto(), s1 = await desp();
        await atras();
        const fs = []; let t = 0;
        for (const ms of [60, 250, 700, 1500]) { await p.waitForTimeout(ms - t); t = ms; fs.push(await foto()); }
        const t2 = await ventana();
        const reabre = !!t0 && !tFuera && t1 === t0, cierra = t2 === null;
        const exacto = fs.every((f) => f[0] === f0[0] && Math.abs(f[1] - f0[1]) <= 1 && f[2] === f0[2]);
        const enSitio = s1 !== null && Math.abs(s1 - s0) <= 2;
        const ok = reabre && cierra && exacto && enSitio;
        if (!ok) fallos++;
        console.log((ok ? "✓ " : "✗ ") + nom + " " + ruta + " · " + et + " · ventana «" + t0 + "» → herramienta" + (tFuera ? " (¡la ventana sigue abierta!)" : "") +
          " → Atrás: " + (t1 ? "«" + t1 + "»" : "sin ventana") + (enSitio ? "" : " ¡desplazamiento " + s0 + " → " + s1 + "!") + " (página " + f1[0] + "@" + f1[1].toFixed(1) + ") → Atrás: " + (t2 ? "«" + t2 + "» sigue" : "cerrada") +
          " · " + f0[0] + "@" + f0[1].toFixed(1) + " → " + fs.map((f) => f[0] + "@" + f[1].toFixed(1) + (f[2] ? " inm" : "")).join(" | "));
      };
      // una ventana reabierta por Atrás que deja la página de debajo en espera hasta cerrarse (Buscar): moverse dentro de ella
      // y cerrarla con Esc, o dejarla abierta un rato y cerrarla con ×, devuelve la página exacta
      const casoEspera = async (et, antesDeCerrar, cerrar) => {
        if (!toca(et)) return;
        const y0 = await m.evaluate(() => Math.round(document.documentElement.scrollHeight * 0.37));
        await m.evaluate((y) => window.scrollTo({ top: y - 400, behavior: "instant" }), y0); await p.waitForTimeout(300);
        for (let k = 0; k < 4; k++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(60); }
        await p.waitForTimeout(1400);
        await m.evaluate(() => document.querySelector(".btn-buscar").click()); await p.waitForTimeout(900);
        const t0 = await ventana(), f0 = await foto();
        await m.locator("dialog.modal[open] input").first().fill("Juan 3:16"); await p.waitForTimeout(1200);
        await m.locator("dialog.modal[open] a.btn.oro").first().click(); await p.waitForTimeout(1500);
        const tFuera = await ventana();
        await atras(); await p.waitForTimeout(1200);
        const t1 = await ventana();
        await antesDeCerrar(); await cerrar();
        const fs = []; let t = 0;
        for (const ms of [700, 1500]) { await p.waitForTimeout(ms - t); t = ms; fs.push(await foto()); }
        const t2 = await ventana();
        const ok = !!t0 && !tFuera && t1 === t0 && t2 === null && fs.every((f) => f[0] === f0[0] && Math.abs(f[1] - f0[1]) <= 1);
        if (!ok) fallos++;
        console.log((ok ? "✓ " : "✗ ") + nom + " " + ruta + " · " + et + " · ventana «" + t0 + "» → cita → Atrás: " + (t1 ? "«" + t1 + "»" : "sin ventana") + " → cerrada: " + (t2 ? "no" : "sí") +
          " · " + f0[0] + "@" + f0[1].toFixed(1) + " → " + fs.map((f) => f[0] + "@" + f[1].toFixed(1)).join(" | "));
      };
      await casoEspera("Buscar › desplazar dentro y Esc", async () => {
        const c = await m.locator("dialog.modal[open] .m-cuerpo").boundingBox();
        await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await p.mouse.wheel(0, 200); await p.waitForTimeout(400);
      }, () => p.keyboard.press("Escape"));
      await casoEspera("Buscar › esperar y ×", () => p.waitForTimeout(5600), () => m.locator("dialog.modal[open] .m-cab .btn-icono").last().click());
      await caso("otro capítulo", () => m.evaluate((r) => { location.hash = r.replace("/2", "/3"); }, ruta));
      await caso("ventana", () => tocarVisible("#vista .vl, #vista .vs, #vista [id^=v] button"));
      await caso("portada", () => m.evaluate(() => { location.hash = "#/"; }));
      await casoReabre("Libros › Mesa sinóptica", () => m.evaluate(() => document.querySelector(".btn-libros").click()), "Mesa sinóptica");
      for (const [et, boton] of [["Constelación", "Constelación"], ["Atlas bíblico", "Atlas bíblico"], ["Repaso", "Repaso · 1 min"]])
        await casoReabre("Libros › " + et, () => m.evaluate(() => document.querySelector(".btn-libros").click()), boton);
      if (!ruta.endsWith("/a")) {
        const verso = () => tocarVisible("#vista .vl, #vista .vs");
        await casoReabre("verso › Sinopsis", verso, "Sinopsis");
        await casoReabre("verso › lugar en el Atlas", verso, { css: "a.fv-lugar" });
        await casoReabre("verso › Mis marcadores", verso, { css: "a.mk-ir[href='#/marcadores']" });
        await casoReabre("verso › Escudriña", verso, { css: "a[href='#/escudrina']" });
        await casoReabre("verso › referencia cruzada", verso, { css: "a.rx-ir" });
      } else {
        const palabra = () => tocarVisible("#vista .av .pal");
        await casoReabre("palabra › raíz", palabra, { css: "a[href^='#/raiz/']" });
        await casoReabre("palabra › concordancia del lema", palabra, { css: "a.btn[href^='#/lema/']" });
      }
      await ctx.close();
    }
  }
  // Escudriña (sin servidor del juego): al volver de la lectura o de otra sección, la misma parte de la página en el mismo lugar
  for (const [nom, opt] of conVista("escudriña") ? [["móvil", movil], ["escritorio", escritorio]] : []) {
    const ctx = await b.newContext(opt); const p = await ctx.newPage();
    await ctx.addInitScript(() => { try { localStorage.setItem("biex:intro:visto", "1"); } catch (e) {} });
    p.on("pageerror", (e) => { console.log("✗ error de la página: " + e.message); fallos++; });
    const foto = () => p.evaluate(() => {
      const bar = document.querySelector(".barra"); const top = bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
      for (const e of document.querySelectorAll("#vista :is(h1,h2,h3,h4,p,li,button,a)")) {
        const r = e.getBoundingClientRect(); if (r.height > 4 && r.top > top + 4 && r.top < innerHeight) return [e.tagName + " «" + e.textContent.trim().slice(0, 24) + "»", r.top, Math.round(scrollY)];
      }
      return [null, 0, Math.round(scrollY)];
    });
    for (const [desde, hacia] of [["#/escudrina", "#/MRK/1"], ["#/escudrina", "#/escudrina/ajedrez"], ["#/escudrina/ajedrez", "#/ACT/12/l/12"], ["#/escudrina/ajedrez", "#/"]]) {
      const et = "Escudriña · " + desde + " → " + hacia; if (process.env.SOLO && !et.includes(process.env.SOLO)) continue;
      await p.goto(URL + "#/libros", { waitUntil: "networkidle" }); await p.waitForTimeout(500);
      await p.evaluate((r) => { location.hash = r; }, desde); await p.waitForTimeout(2600);
      await p.evaluate(() => window.scrollTo({ top: Math.round((document.documentElement.scrollHeight - innerHeight) * 0.55), behavior: "instant" })); await p.waitForTimeout(300);
      for (let k = 0; k < 3; k++) { await p.mouse.wheel(0, 80); await p.waitForTimeout(60); }
      await p.waitForTimeout(1600);
      const f0 = await foto();
      await p.evaluate((r) => { location.hash = r; }, hacia); await p.waitForTimeout(1800); await p.goBack();
      await p.waitForTimeout(1500); const f1 = await foto(); await p.waitForTimeout(800); const f2 = await foto();
      const ok = f0[2] > 40 && [f1, f2].every((f) => f[0] === f0[0] && Math.abs(f[1] - f0[1]) <= 1);
      if (!ok) fallos++;
      console.log((ok ? "✓ " : "✗ ") + nom + " " + et + " · " + f0[0] + "@" + f0[1].toFixed(1) + " (y " + f0[2] + ") → " + [f1, f2].map((f) => f[0] + "@" + f[1].toFixed(1) + " (y " + f[2] + ")").join(" | "));
    }
    // 2-dic-2026: Antigua Voluntad («Citado en la Nueva Voluntad:» aterriza en el verso exacto y Atrás vuelve al mismo kp-vN) y Apócrifos
    {
      const et = "Antigua Voluntad · cita exacta y Atrás";
      if (!process.env.SOLO || et.includes(process.env.SOLO)) {
        await p.goto(URL + "#/paralelos/DEU/32/35", { waitUntil: "networkidle" });
        await p.waitForSelector("#kp-v35 .kp-ins-nv a", { timeout: 8000 });
        await p.waitForTimeout(800);
        await p.evaluate(() => { const a = document.querySelector("#kp-v35 .kp-ins-nv a"); if (a) a.scrollIntoView({ block: "center", behavior: "instant" }); });
        await p.waitForTimeout(450);
        const y0 = await p.evaluate(() => { const el = document.getElementById("kp-v35"); return el ? el.getBoundingClientRect().top : null; });
        const href = await p.locator("#kp-v35 .kp-ins-nv a").first().getAttribute("href");
        const mHref = /^#\/([1-3A-Z]{3})\/(\d+)\/l\/(\d+)$/.exec(href || "");
        await p.locator("#kp-v35 .kp-ins-nv a").first().click();
        await p.waitForTimeout(1600);
        const destOk = mHref ? await p.evaluate((v) => {
          const el = document.getElementById("v" + v);
          if (!el) return false;
          const r = el.getBoundingClientRect();
          return r.bottom > 40 && r.top < window.innerHeight - 40;
        }, mHref[3]) : false;
        await p.goBack();
        const ys = []; let t = 0;
        for (const ms of [350, 800, 1500]) { await p.waitForTimeout(ms - t); t = ms; ys.push(await p.evaluate(() => { const el = document.getElementById("kp-v35"); return el ? el.getBoundingClientRect().top : null; })); }
        const ok = !!mHref && destOk && y0 !== null && ys.every((y) => y !== null && Math.abs(y - y0) <= 2);
        if (!ok) fallos++;
        console.log((ok ? "✓ " : "✗ ") + nom + " " + et + " · enlace " + href + (destOk ? " (verso exacto)" : " (NO enfocó el verso)") + " · kp-v35@" + (y0 == null ? "null" : y0.toFixed(1)) + " → " + ys.map((y) => (y == null ? "null" : y.toFixed(1))).join(" | "));
      }
      const etApo = "Apócrifos · Atrás exacto";
      if (!process.env.SOLO || etApo.includes(process.env.SOLO)) {
        await p.goto(URL + "#/apocrifos/1CL/1", { waitUntil: "networkidle" });
        await p.waitForSelector(".kp-obra-v li", { timeout: 8000 });
        await p.waitForTimeout(500);
        await p.evaluate(() => window.scrollTo({ top: Math.max(80, Math.round((document.documentElement.scrollHeight - innerHeight) * 0.5)), behavior: "instant" }));
        await p.waitForTimeout(400);
        const s0 = await p.evaluate(() => Math.round(window.scrollY));
        await p.evaluate(() => { location.hash = "#/apocrifos"; });
        await p.waitForTimeout(900);
        await p.goBack();
        await p.waitForTimeout(1000);
        const s1 = await p.evaluate(() => Math.round(window.scrollY));
        const okApo = s0 >= 40 && Math.abs(s1 - s0) <= 2;
        if (!okApo) fallos++;
        console.log((okApo ? "✓ " : "✗ ") + nom + " " + etApo + " · y " + s0 + " → " + s1);
      }

      const etAv = "Antigua Voluntad · Análisis de palabra (brillo, Atrás y Adelante)";
      if (!process.env.SOLO || etAv.includes(process.env.SOLO)) {
        await p.goto(URL + "#/paralelos/GEN/1", { waitUntil: "networkidle" });
        await p.waitForSelector('#kp-v7 .kp-txt[data-src="tm"] .kp-w', { timeout: 8000 });
        await p.evaluate(() => {
          for (const f of document.querySelectorAll(".kp-fila[data-v]")) {
            if (+f.dataset.v <= 8) f.classList.add("cv-vis");
          }
        });
        const w7 = p.locator('#kp-v7 .kp-txt[data-src="tm"] .kp-w').filter({ has: p.locator('rt[data-s="H853"], rt[data-s="853"]') }).first();
        await w7.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
        await p.waitForTimeout(350);
        const y0 = await p.evaluate(() => Math.round(window.scrollY));
        await w7.click();
        await p.waitForSelector('dialog.modal[open] .kp-fctx-w.pal-sel', { timeout: 6000 });
        await p.waitForSelector('dialog.modal[open] .kp-fvs-a[href*="/H853/2"]', { timeout: 6000 });
        await p.waitForTimeout(300);

        const link2 = p.locator('dialog.modal[open] .kp-fvs-a[href*="/H853/2"]').first();
        await link2.scrollIntoViewIfNeeded();
        await p.waitForTimeout(250);

        const iniModal = await p.evaluate(() => {
          const dlg = document.querySelector("dialog.modal[open]");
          const mc = dlg ? dlg.querySelector(".m-cuerpo") : null;
          const tit = dlg ? dlg.querySelector(".kp-ficha-tit") : null;
          const sel = dlg ? dlg.querySelector(".kp-fctx-w.pal-sel") : null;
          const act7 = document.querySelector('#kp-v7 .kp-txt[data-src="tm"] .kp-w.kp-w-act');
          const chips = [...(dlg ? dlg.querySelectorAll('.kp-fvs-a[href*="/GEN/1/1/H853"]') : [])].map((a) => ({
            href: a.getAttribute("href") || "",
            txt: (a.textContent || "").trim(),
          }));
          return {
            tit: tit ? (tit.textContent || "").trim() : "",
            sel: !!sel,
            act7: !!act7,
            chips,
            s0: mc ? Math.round(mc.scrollTop) : -1,
          };
        });

        await link2.click();
        await p.waitForFunction(() => !document.querySelector("dialog.modal[open]") && location.hash.includes("/GEN/1/1/H853/2"), null, { timeout: 6000 });
        await p.waitForSelector('#kp-v1 .kp-txt[data-src="tm"] .kp-w[data-i="5"].kp-w-act', { timeout: 6000 });
        await p.waitForTimeout(950);
        const yDest = await p.evaluate(() => Math.round(window.scrollY));

        await p.goBack();
        await p.waitForSelector('dialog.modal[open] .kp-fctx-w.pal-sel', { timeout: 6000 });
        await p.waitForTimeout(450);
        const trasAtras1 = await p.evaluate(() => {
          const dlg = document.querySelector("dialog.modal[open]");
          const mc = dlg ? dlg.querySelector(".m-cuerpo") : null;
          const ad = dlg ? dlg.querySelector(".m-adelante") : null;
          const act7 = document.querySelector('#kp-v7 .kp-txt[data-src="tm"] .kp-w.kp-w-act');
          return {
            s1: mc ? Math.round(mc.scrollTop) : -1,
            adelanteVis: !!(ad && !ad.hidden && ad.offsetParent !== null),
            act7: !!act7,
          };
        });

        await p.goBack();
        await p.waitForFunction(() => !document.querySelector("dialog.modal[open]"), null, { timeout: 6000 });
        const muestrasY = [];
        let prevT = 0;
        for (const ms of [60, 250, 600, 1000, 1500]) {
          await p.waitForTimeout(ms - prevT);
          prevT = ms;
          muestrasY.push(await p.evaluate(() => Math.round(window.scrollY)));
        }
        const actTrasAtras2 = await p.evaluate(() => !!document.querySelector(".kp-w-act"));

        await p.goForward();
        await p.waitForSelector('dialog.modal[open] .kp-fctx-w.pal-sel', { timeout: 6000 });
        await p.waitForTimeout(450);
        const trasFwd1 = await p.evaluate(() => {
          const dlg = document.querySelector("dialog.modal[open]");
          const mc = dlg ? dlg.querySelector(".m-cuerpo") : null;
          const ad = dlg ? dlg.querySelector(".m-adelante") : null;
          const sel = dlg ? dlg.querySelector(".kp-fctx-w.pal-sel") : null;
          return {
            s2: mc ? Math.round(mc.scrollTop) : -1,
            adelanteVis: !!(ad && !ad.hidden && ad.offsetParent !== null),
            sel: !!sel,
          };
        });

        await p.goForward();
        await p.waitForFunction(() => !document.querySelector("dialog.modal[open]") && location.hash.includes("/GEN/1/1/H853/2"), null, { timeout: 6000 });
        await p.waitForSelector('#kp-v1 .kp-txt[data-src="tm"] .kp-w[data-i="5"].kp-w-act', { timeout: 6000 });
        await p.waitForTimeout(950);
        const yFwd = await p.evaluate(() => Math.round(window.scrollY));
        const actFwd2 = await p.evaluate(() => !!document.querySelector('#kp-v1 .kp-txt[data-src="tm"] .kp-w[data-i="5"].kp-w-act'));

        const dupDistintos = iniModal.chips.length >= 2 && new Set(iniModal.chips.map((c) => c.txt)).size >= 2 && new Set(iniModal.chips.map((c) => c.href)).size >= 2;
        const okYBack = muestrasY.every((y) => Math.abs(y - y0) <= 2);
        const okAv = !!iniModal.tit && iniModal.sel && iniModal.act7 && dupDistintos && iniModal.s0 >= 0
          && Math.abs(trasAtras1.s1 - iniModal.s0) <= 2 && trasAtras1.adelanteVis && trasAtras1.act7
          && okYBack && !actTrasAtras2
          && Math.abs(trasFwd1.s2 - iniModal.s0) <= 2 && trasFwd1.adelanteVis && trasFwd1.sel
          && Math.abs(yFwd - yDest) <= 2 && actFwd2;
        if (!okAv) fallos++;
        const diagAv = okAv ? "" : " fail=" + JSON.stringify({ ini: !!iniModal.tit && iniModal.sel && iniModal.act7 && dupDistintos && iniModal.s0 >= 0, a1: [Math.abs(trasAtras1.s1 - iniModal.s0) <= 2, trasAtras1.adelanteVis, trasAtras1.act7], a2: [okYBack, !actTrasAtras2], f1: [Math.abs(trasFwd1.s2 - iniModal.s0) <= 2, trasFwd1.adelanteVis, trasFwd1.sel], f2: [Math.abs(yFwd - yDest) <= 2, actFwd2] });
        console.log((okAv ? "✓ " : "✗ ") + nom + " " + etAv + " · y0=" + y0 + "→[" + muestrasY.join(",") + "] s0=" + iniModal.s0 + "→(" + trasAtras1.s1 + "," + trasFwd1.s2 + ") yDest=" + yDest + "→" + yFwd + " chips=" + iniModal.chips.length + " fwdBtn=" + trasAtras1.adelanteVis + "/" + trasFwd1.adelanteVis + diagAv);
      }
    }
    await ctx.close();
  }
  await b.close();
  console.log(fallos ? "✗ Atrás no vuelve exacto en " + fallos + " caso(s)" : "✓ Atrás vuelve exacto");
  process.exit(fallos ? 1 : 0);
})();
