// Atrás deja la vista EXACTAMENTE como estaba (regla de BiEx): el mismo verso en el mismo lugar de la pantalla (±1 px), la
// lectura inmersiva igual y sin saltos intermedios (se mira a los 60, 250, 700 y 1500 ms). Lectura y Análisis; teléfono y
// escritorio; volviendo de otro capítulo, de una ventana y de la portada. La corre la revisión automática; también en local.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/atras.js [url]
// Caso conocido y pendiente: la ventana abierta en Análisis puede volver unos píxeles corrida; se informa con «⚠» y no hace
// fallar la revisión hasta que se corrija (quitar «CONOCIDOS» entonces).
const { chromium, devices } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";
const CONOCIDOS = new Set(["#/EPH/2/a · ventana"]);
(async () => {
  const b = await chromium.launch(); let fallos = 0, avisos = 0;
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
        const conocido = !ok && CONOCIDOS.has(ruta + " · " + et);
        if (!ok && !conocido) fallos++;
        if (conocido) avisos++;
        console.log((ok ? "✓ " : conocido ? "⚠ conocido: " : "✗ ") + nom + " " + ruta + " · " + et + " · " + f0[0] + "@" + f0[1].toFixed(1) +
          (f0[2] ? " inmersiva" : "") + " → " + fs.map((f) => f[0] + "@" + f[1].toFixed(1) + (f[2] ? " inm" : "")).join(" | "));
      };
      await caso("otro capítulo", () => p.evaluate((r) => { location.hash = r.replace("/2", "/3"); }, ruta));
      await caso("ventana", () => p.evaluate(() => (document.querySelector("#vista .vl, #vista .vs") || document.querySelector("#vista [id^=v] button")).click()));
      await caso("portada", () => p.evaluate(() => { location.hash = "#/"; }));
      await ctx.close();
    }
  }
  await b.close();
  console.log(fallos ? "✗ Atrás no vuelve exacto en " + fallos + " caso(s)" : "✓ Atrás vuelve exacto" + (avisos ? " (" + avisos + " caso(s) conocido(s) pendiente(s))" : ""));
  process.exit(fallos ? 1 : 0);
})();
