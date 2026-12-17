// Arranque sin «Descargar todo». Servir por HTTP local y ejecutar con node .github/pruebas/primera-copia.js [url].
"use strict";
require("./aislar");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
async function primeraCopia(b, raiz) {
  const u = new URL(raiz);
  if (!["127.0.0.1", "localhost"].includes(u.hostname)) throw Error("Se necesita el servidor local del lector");
  u.hostname = "localhost"; // también admitido por sw.js para HTTP sin TLS
  const casos = [["./#/JHN/1/l/3", ".vm-w"], ["index.html#/JHN/1/a/3", ".av"]];
  for (const [ruta, vista] of casos) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: "allow" });
    const cd = await p.context().newCDPSession(p);
    await cd.send("Network.enable");
    // Mantener activa la caché HTTP en esta prueba y bloquear cualquier conexión externa del documento.
    await cd.send("Network.setBlockedURLs", { urls: ["https://*", "wss://*"] });
    // La intercepción de Playwright desactiva la caché y puede interceptar la propia navegación sin red.
    // El bloqueo de HTTPS y WSS anterior permanece activo en Chromium.
    await p.context().unrouteAll({ behavior: "wait" });
    await cd.send("Network.setCacheDisabled", { cacheDisabled: false });
    const url = new URL(ruta, u).href;
    await p.goto(url);
    await p.waitForSelector("#v51");
    await p.waitForFunction(async () => {
      const c = await caches.open("biex-v1");
      const claves = (await c.keys()).map(r => r.url.split("/__copia__/")[1]);
      return ["index.html", "app.js", "app.css", "datos/avance.json", "datos/tablas.json", "datos/analisis/JHN.json",
        "datos/libros/JHN.json", "datos/manuscritos/JHN/1.json"].every(x => claves.includes(x));
    }, null, { timeout: 12000 });
    await p.waitForSelector("#vista " + vista);
    const antes = await p.locator("#vista " + vista).count();
    const originales = await p.evaluate(async () => {
      const c = await caches.open("biex-v1");
      const claves = (await c.keys()).map(r => r.url);
      const guardado = { marcas: { "JHN-1-3": { c: "JHN", cap: 1, v: 3, nota: "nota local", f: 1000 } }, leidos: { "JHN.1": { 3: 20261215 } } };
      for (const [k, v] of Object.entries(guardado)) localStorage.setItem("biex:" + k, JSON.stringify(v));
      const dup = performance.getEntriesByType("resource").filter(e => e.transferSize && new URL(e.name).origin === location.origin).map(e => e.name);
      return { guardado, claves, repetidas: dup.filter((x, i) => dup.indexOf(x) !== i) };
    });
    assert.ok(antes > 0);
    assert.deepEqual(originales.repetidas, []);
    assert.ok(originales.claves.every(k => !k.includes("/api/") && !k.includes("datos/libros/MAT.json")));
    await p.context().setOffline(true);
    const r = await p.reload({ waitUntil: "domcontentloaded" });
    assert.equal(r.status(), 200);
    await p.waitForSelector("#v51");
    await p.waitForFunction(([sel, n]) => document.querySelectorAll("#vista " + sel).length === n, [vista, antes], { timeout: 8000 });
    const despues = await p.evaluate(() => ({
      marcas: JSON.parse(localStorage.getItem("biex:marcas")), leidos: JSON.parse(localStorage.getItem("biex:leidos")),
    }));
    assert.deepEqual(despues, originales.guardado);
    console.log("✓ Primera copia sin red · " + ruta + " · " + antes + " elementos, marcas y lectura conservadas");
    await p.close();
  }
}
module.exports = primeraCopia;
if (require.main === module) chromium.launch().then(async b => {
  try { await primeraCopia(b, process.argv[2] || "http://localhost:8766/index.html"); } finally { await b.close(); }
}).catch(e => { console.error(e); process.exitCode = 1; });
