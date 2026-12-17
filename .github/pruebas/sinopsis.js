// La misma grafía puede tener dos análisis. Probar el verso y la posición exactos, también en repeticiones.
const assert = require("node:assert/strict");
const pares = [
  ["JHN.1.3", "JHN.1.9", "πάντα", "plural", "singular"],
  ["MAT.4.8", "MAT.4.23", "βασιλείας", "acusativo", "genitivo"],
  ["MAT.5.17", "MAT.7.25", "ἦλθον", "singular", "plural"],
  ["MAT.3.16", "MAT.10.20", "πνεῦμα", "acusativo", "nominativo"],
  ["MAT.10.21", "MRK.10.24", "τέκνα", "nominativo", "vocativo"],
  ["MRK.11.22", "MRK.11.25", "ἔχετε", "imperativo", "indicativo"],
  ["LUK.6.27", "JHN.13.34", "ἀγαπᾶτε", "imperativo", "subjuntivo"],
];

async function verificarMesa(b, base) {
  const p = await b.newPage({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  const errores = [];
  p.on("pageerror", e => errores.push(e.message));
  p.setDefaultTimeout(6000);
  const previos = {
    ultimo: { c: "MRK", cap: 2, v: 12, m: "l" },
    marcas: { "MRK-2-12": { c: "MRK", cap: 2, v: 12, nota: "prueba privada", col: 1, f: 123456789 } },
    leidos: { "MRK.2": { 12: 20261201 } },
    estudio: { diario: { anterior: { texto: "prueba privada" } }, pares: {}, repasoRaices: {} },
  };
  await p.addInitScript(datos => {
    localStorage.setItem("biex:intro:visto", "1");
    for (const [k, v] of Object.entries(datos)) localStorage.setItem("biex:" + k, JSON.stringify(v));
    Object.defineProperty(navigator, "share", { value: async x => { window.envioPrueba = x; } });
  }, previos);
  await p.goto(base + "#/sinopsis");
  await p.locator(".sn-w").first().waitFor();
  await p.locator(".sn-ejemplos summary").tap();
  assert.equal(await p.locator(".sn-formas button").count(), pares.length);
  await p.locator(".sn-formas button").first().tap();
  let total = 0;
  for (const par of pares) {
    const [a, c, forma] = par, ruta = "#/sinopsis/" + a + "/" + c + "/forma";
    await p.waitForFunction(r => location.hash === r && document.querySelector(".sn-misma"), ruta);
    await p.evaluate(() => document.fonts.ready);
    if (!total) {
      assert.equal(await p.locator('.sn-col:first-child select[aria-label="Verso"] option').count(), 51);
      const filas = await p.locator(".sn-acc:visible").evaluateAll(grupos => grupos.map(g => Array.from(g.children, x =>
        [x.offsetWidth, x.offsetHeight, x.querySelector("svg").getBoundingClientRect().width])));
      for (const [x, y] of filas) {
        assert.ok(x[1] >= 44 && x[2] === 18 && Math.abs(x[0] - y[0]) <= 1 && x[1] === y[1] && y[2] === 18, "acciones desiguales");
      }
      await p.locator(".sn-estudio .sn-acc button").first().tap();
      await p.waitForFunction(() => window.envioPrueba);
      const envio = await p.evaluate(() => window.envioPrueba);
      assert.ok(envio.url.includes(ruta.slice(1)) && !JSON.stringify(envio).includes("privada"), "enlace de la pregunta");
      await p.locator(".sn-chip").first().tap();
      assert.ok(await p.locator(".sn-w.foco").count() >= 2);
    }
    await p.locator(".sn-explica summary").tap();
    for (const k of [0, 1]) {
      const [libro, cap, v] = par[k].split(".");
      const palabras = p.locator(".sn-col").nth(k).locator(".sn-misma");
      const n = await palabras.count();
      assert.equal(n, (a === "MAT.5.17" && !k) || (c === "JHN.13.34" && k) ? 2 : 1, forma + " en " + par[k]);
      assert.ok((await p.locator(".sn-explica p").nth(k).innerText()).toLowerCase().includes(par[k + 3]), "explicación " + par[k]);
      for (let j = 0; j < n; j++) {
        const boton = palabras.nth(j);
        const i = await boton.evaluate(el => {
          el.scrollIntoView({ block: "center", behavior: "instant" });
          return Array.from(el.parentElement.children).indexOf(el);
        });
        await p.waitForTimeout(180);
        const y = await p.evaluate(() => scrollY);
        await boton.tap();
        const dialogo = p.locator("dialog[open]");
        assert.equal(await dialogo.locator(".fp-g").innerText(), forma);
        assert.equal(await dialogo.locator('.m-pie a[href*="/a/"]').getAttribute("href"), "#/" + libro + "/" + cap + "/a/" + v + "/" + i);
        assert.ok((await dialogo.locator(".fp-pal .chips").first().innerText()).toLowerCase().includes(par[k + 3]), "ficha " + par[k]);
        await p.goBack();
        await dialogo.waitFor({ state: "hidden" });
        await p.waitForFunction(antes => Math.abs(scrollY - antes) <= 1, y);
        assert.equal(await p.evaluate(() => location.hash), ruta);
        assert.equal(await boton.getAttribute("aria-current"), "true");
        if (a === "JHN.1.3") assert.ok(await p.locator(".sn-w.foco").count() >= 2);
        total++;
      }
    }
    await p.locator(".sn-estudio .sn-acc button").last().tap();
  }
  await p.waitForFunction(() => location.hash.startsWith("#/sinopsis/JHN.1.3"));
  const datos = await p.evaluate(campos => Object.fromEntries(campos.map(k => [k, JSON.parse(localStorage.getItem("biex:" + k))])), Object.keys(previos));
  assert.deepEqual(datos, previos);
  await p.locator(".sn-resumen > .sn-acc button").last().tap();
  const estudio = await p.evaluate(() => JSON.parse(localStorage.getItem("biex:estudio")));
  assert.deepEqual(estudio.diario, previos.estudio.diario);
  assert.ok(estudio.pares["JHN.1.3_JHN.1.9"]);
  assert.deepEqual(errores, []);
  await p.close();
  console.log("✓ Mesa · " + total + " apariciones, siete pares, fichas, enlaces, Atrás y datos de prueba");
}
module.exports = verificarMesa;

if (require.main === module) {
  require("./aislar");
  require("playwright").chromium.launch().then(async b => {
    try { await verificarMesa(b, process.argv[2] || "http://127.0.0.1:8766/index.html"); } finally { await b.close(); }
  }).catch(e => { console.error(e); process.exitCode = 1; });
}
