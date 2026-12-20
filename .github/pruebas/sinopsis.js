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
  for (const tema of ["dark", "light"]) await regresarMesa(b, base, tema);
  console.log("✓ Mesa · " + total + " apariciones, siete pares, fichas, enlaces, Atrás y datos de prueba");
}
// Abrir de verdad el capítulo desmonta la Mesa. Al regresar se debe reconstruir
// tanto la ficha como la selección de la columna y la altura de las secciones abiertas.
async function regresarMesa(b, base, tema) {
  const p = await b.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  p.setDefaultTimeout(9000);
  const ruta = "#/sinopsis/MAT.5.17/JHN.13.34";
  const anterior = { diario: { a: { id: "a", t: 100, txt: "Ensayo de reflexión" } },
    pares: { a: { id: "a", t: 50, a: { c: "JHN", cap: 1, v: 3 }, b: { c: "JHN", cap: 1, v: 9 } } }, repasoRaices: { r: 7 } };
  try {
    await p.addInitScript(({ anterior, tema }) => {
      const semana = Math.floor((Date.now() - Date.UTC(2026, 11, 13)) / 604800000);
      localStorage.setItem("biex:temaCiclo", JSON.stringify("sem:" + semana));
      localStorage.setItem("biex:tema", JSON.stringify(tema));
      if (!localStorage.getItem("biex:estudio")) localStorage.setItem("biex:estudio", JSON.stringify(anterior));
    }, { anterior, tema });
    await p.goto(base + ruta);
    await p.locator(".sn-w").first().waitFor();
    assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), tema);
    await p.locator(".sn-ejemplos summary").tap();
    const dialogo = p.locator("dialog[open]"), enlace = dialogo.locator('.m-pie a[href*="/a/"]');
    for (const [lado, forma, destino, v, idx] of [[0, "ἦλθον", "MAT/5", 17, [3, 11]], [1, "ἀγαπᾶτε", "JHN/13", 34, [5, 13]]]) {
      const col = p.locator(".sn-col").nth(lado);
      const dos = col.locator(".sn-w").filter({ has: p.getByText(forma, { exact: true }) });
      assert.deepEqual(await dos.evaluateAll(els => els.map(e => +e.dataset.i)), idx);
      await dos.last().evaluate(e => e.scrollIntoView({ block: "center", behavior: "instant" }));
      await p.waitForTimeout(300);
      const y = await p.evaluate(() => scrollY), i = idx[1];
      await dos.last().tap();
      const comprobar = async k => {
        await enlace.waitFor();
        assert.equal(await enlace.getAttribute("href"), "#/" + destino + "/a/" + v + "/" + k);
      };
      await comprobar(i);
      await p.keyboard.press("ArrowLeft"); await comprobar(i - 1);
      await p.keyboard.press("ArrowRight"); await comprobar(i);
      await enlace.tap();
      await p.locator('.pal.destello[data-v="' + v + '"][data-i="' + i + '"]').waitFor();
      await p.goBack(); await comprobar(i);
      await dialogo.getByRole("button", { name: "Palabra anterior", exact: true }).tap();
      await comprobar(i - 1);
      await p.goBack();
      await dialogo.waitFor({ state: "hidden" });
      await col.locator('.sn-w[aria-current="true"]').waitFor();
      assert.equal(await p.locator(".sn-w[aria-current]").count(), 1);
      assert.equal(await col.locator(".sn-w[aria-current]").getAttribute("data-i"), String(i - 1));
      assert.equal(await p.locator(".sn-ejemplos").evaluate(el => el.open), true);
      await p.waitForTimeout(950);
      assert.ok(Math.abs(await p.evaluate(() => scrollY) - y) <= 1, "Posición al volver a la Mesa");
    }
    const guardar = p.locator(".sn-resumen > .sn-acc button").last();
    await guardar.tap(); await guardar.tap();
    await p.evaluate(() => { location.hash = "#/marcadores"; });
    await p.locator('.di-tabs [data-m="diario"]').tap();
    const par = p.locator('.di-par[href="' + ruta + '"]');
    await par.waitFor();
    assert.equal(await p.locator(".di-par").count(), 2);
    await par.tap();
    await p.locator(".sn-w").first().waitFor();
    assert.equal(await p.locator(".sn-w[aria-current]").count(), 0, "Otra visita no hereda la selección");
    const st = await p.evaluate(() => JSON.parse(localStorage.getItem("biex:estudio")));
    assert.deepEqual(st.diario, anterior.diario);
    assert.deepEqual(st.pares.a, anterior.pares.a);
    assert.deepEqual(st.repasoRaices, anterior.repasoRaices);
    assert.ok(st.pares["MAT.5.17_JHN.13.34"]);
    console.log("✓ Mesa · " + tema + " · dos repeticiones en cada columna, Análisis, doble regreso y Diario");
  } finally { await p.close(); }
}

module.exports = verificarMesa;

if (require.main === module) {
  require("./aislar");
  require("playwright").chromium.launch().then(async b => {
    try { await verificarMesa(b, process.argv[2] || "http://127.0.0.1:8766/index.html"); } finally { await b.close(); }
  }).catch(e => { console.error(e); process.exitCode = 1; });
}
