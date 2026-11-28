// Atrás deja la vista EXACTAMENTE como estaba (regla de BiEx): el mismo verso en el mismo lugar de la pantalla (±1 px), la
// lectura inmersiva igual y sin saltos intermedios (se mira a los 60, 250, 700 y 1500 ms). Lectura y Análisis; teléfono y
// escritorio; volviendo de otro capítulo, de una ventana y de la portada. La corre la revisión automática; también en local.
// BiEx (28-nov-2026): una herramienta abierta desde una ventana (Libros › Mesa sinóptica, verso › Sinopsis): Atrás reabre la
// ventana tal como estaba y otro Atrás la cierra sobre la página exacta. Las ventanas se abren tocando lo que se ve en la
// pantalla, como una persona (un clic en un verso fuera de la pantalla obligaba a dibujarlo y corría la página: el «⚠» de antes).
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/atras.js [url]
const { chromium, devices } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";
(async () => {
  const b = await chromium.launch(); let fallos = 0;
  for (const [nom, opt] of [["móvil", { ...devices["Pixel 5"] }], ["escritorio", { viewport: { width: 1366, height: 768 } }]]) {
    for (const ruta of ["#/EPH/2", "#/EPH/2/a"]) {
      const ctx = await b.newContext(opt); const p = await ctx.newPage();
      p.on("pageerror", (e) => { console.log("✗ error de la página: " + e.message); fallos++; });
      await p.goto(URL + ruta, { waitUntil: "networkidle" }); await p.waitForTimeout(1200);
      const foto = () => p.evaluate(() => {
        const bs = document.querySelector(".barra-hoja"); const top = bs ? bs.getBoundingClientRect().bottom : 0;
        for (const e of document.querySelectorAll("#vista [id^=v]")) {
          if (!/^v\d+$/.test(e.id)) continue;
          const r = e.getBoundingClientRect(); if (r.bottom > top) return [e.id, r.top, document.documentElement.classList.contains("inmersivo")];
        }
        return [null, 0, false];
      });
      const caso = async (et, ir) => {
        const y0 = await p.evaluate(() => Math.round(document.documentElement.scrollHeight * 0.37));
        await p.evaluate((y) => window.scrollTo({ top: y - 400, behavior: "instant" }), y0); await p.waitForTimeout(300);
        for (let k = 0; k < 4; k++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(60); }
        await p.waitForTimeout(1400);
        const f0 = await foto();
        await ir(); await p.waitForTimeout(1300); await p.goBack();
        const fs = []; let t = 0;
        for (const ms of [60, 250, 700, 1500]) { await p.waitForTimeout(ms - t); t = ms; fs.push(await foto()); }
        const ok = fs.every((f) => f[0] === f0[0] && Math.abs(f[1] - f0[1]) <= 1 && f[2] === f0[2]);
        if (!ok) fallos++;
        console.log((ok ? "✓ " : "✗ ") + nom + " " + ruta + " · " + et + " · " + f0[0] + "@" + f0[1].toFixed(1) +
          (f0[2] ? " inmersiva" : "") + " → " + fs.map((f) => f[0] + "@" + f[1].toFixed(1) + (f[2] ? " inm" : "")).join(" | "));
      };
      // toca (como una persona) lo primero que se ve entre las barras y el borde inferior
      const tocarVisible = async (sel) => {
        const xy = await p.evaluate((sel) => {
          const bs = document.querySelector(".barra-hoja"); const top = bs ? bs.getBoundingClientRect().bottom : 0;
          for (const e of document.querySelectorAll(sel)) { const r = e.getBoundingClientRect(); if (r.width > 4 && r.top > top + 12 && r.bottom < innerHeight - 60) return [r.left + Math.min(r.width / 2, 40), r.top + Math.min(r.height / 2, 12)]; }
          return null;
        }, sel);
        if (!xy) throw new Error("nada visible para tocar: " + sel);
        await p.mouse.click(xy[0], xy[1]);
      };
      const ventana = () => p.evaluate(() => { const m = document.querySelector("dialog.modal"); const t = m && m.querySelector(".m-tit b"); return m && m.open ? (t ? t.textContent : "(sin título)") : null; });
      const casoReabre = async (et, abrir, boton) => {
        const y0 = await p.evaluate(() => Math.round(document.documentElement.scrollHeight * 0.37));
        await p.evaluate((y) => window.scrollTo({ top: y - 400, behavior: "instant" }), y0); await p.waitForTimeout(300);
        for (let k = 0; k < 4; k++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(60); }
        await p.waitForTimeout(1400);
        // la vista de donde se viene es la página tal como queda con la ventana abierta sobre ella
        await abrir(); await p.waitForTimeout(900);
        const t0 = await ventana(), f0 = await foto();
        await p.locator("dialog.modal[open] button", { hasText: boton }).first().click(); await p.waitForTimeout(1500);
        const tFuera = await ventana();
        await p.goBack(); await p.waitForTimeout(1200);
        const t1 = await ventana(), f1 = await foto();
        await p.goBack();
        const fs = []; let t = 0;
        for (const ms of [60, 250, 700, 1500]) { await p.waitForTimeout(ms - t); t = ms; fs.push(await foto()); }
        const t2 = await ventana();
        const reabre = !!t0 && !tFuera && t1 === t0, cierra = t2 === null;
        const exacto = fs.every((f) => f[0] === f0[0] && Math.abs(f[1] - f0[1]) <= 1 && f[2] === f0[2]);
        const ok = reabre && cierra && exacto;
        if (!ok) fallos++;
        console.log((ok ? "✓ " : "✗ ") + nom + " " + ruta + " · " + et + " · ventana «" + t0 + "» → herramienta" + (tFuera ? " (¡la ventana sigue abierta!)" : "") +
          " → Atrás: " + (t1 ? "«" + t1 + "»" : "sin ventana") + " (página " + f1[0] + "@" + f1[1].toFixed(1) + ") → Atrás: " + (t2 ? "«" + t2 + "» sigue" : "cerrada") +
          " · " + f0[0] + "@" + f0[1].toFixed(1) + " → " + fs.map((f) => f[0] + "@" + f[1].toFixed(1) + (f[2] ? " inm" : "")).join(" | "));
      };
      await caso("otro capítulo", () => p.evaluate((r) => { location.hash = r.replace("/2", "/3"); }, ruta));
      await caso("ventana", () => tocarVisible("#vista .vl, #vista .vs, #vista [id^=v] button"));
      await caso("portada", () => p.evaluate(() => { location.hash = "#/"; }));
      await casoReabre("Libros › Mesa sinóptica", () => p.evaluate(() => document.querySelector(".btn-libros").click()), "Mesa sinóptica");
      if (!ruta.endsWith("/a")) await casoReabre("verso › Sinopsis", () => tocarVisible("#vista .vl, #vista .vs"), "Sinopsis");
      await ctx.close();
    }
  }
  await b.close();
  console.log(fallos ? "✗ Atrás no vuelve exacto en " + fallos + " caso(s)" : "✓ Atrás vuelve exacto");
  process.exit(fallos ? 1 : 0);
})();
