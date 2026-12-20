// La vista previa, su invitación y el lector deben conservar el mismo intervalo.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
module.exports = async function tramos(b, url) {
  const fn = fs.readFileSync(path.join(__dirname, "../../functions/s/[[ruta]].js"));
  const { onRequest } = await import("data:text/javascript;base64," + fn.toString("base64"));
  const avance = fs.readFileSync(path.join(__dirname, "../../datos/avance.json"));
  const env = { ASSETS: { fetch: async () => new Response(avance) } };
  const destino = async ruta => {
    const r = await onRequest({ request: new Request(new URL("/s/" + ruta, url)), env });
    return (await r.text()).match(/id="ir" href="\/([^"]+)"/)[1];
  };
  assert.equal(await destino("JHN/1/a/9/7"), "#/JHN/1/a/9/7");
  assert.equal(await destino("JHN/1/l/3"), "#/JHN/1/l/3");
  assert.equal(await destino("sinopsis/JHN.1.3/JHN.1.9/forma"), "#/sinopsis/JHN.1.3/JHN.1.9/forma");
  for (const invitacion of ["", "?i=ejemplobex"]) {
    const p = await b.newPage({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    const ruta = await destino("JHN/1/l/3-5" + invitacion);
    assert.equal(ruta, "#/" + (invitacion ? "escudrina/i/ejemplobex/" : "") + "JHN/1/l/3-5");
    const notas = { "JHN-1-4": { c: "JHN", cap: 1, v: 4, nota: "nota privada", col: 1, f: 1000 } };
    await p.addInitScript(([m, continuo]) => {
      localStorage.setItem("biex:marcas", JSON.stringify(m));
      if (continuo) localStorage.setItem("biex:prefs", JSON.stringify({ disp: "continuo" }));
    }, [notas, !!invitacion]);
    await p.goto(url + ruta);
    const tramo = p.locator(".tramo-compartido");
    await tramo.first().waitFor({ timeout: 8000 });
    assert.deepEqual(await tramo.evaluateAll(xs => xs.map(x => x.id)), ["v3", "v4", "v5"]);
    assert.equal(await p.locator((invitacion ? ".vs" : ".vl") + ".tramo-compartido").count(), 3);
    assert.equal(await p.locator(".tramo-contexto a").getAttribute("href"), "#/JHN/1/l/3");
    const quitar = p.getByRole("link", { name: "Quitar resaltado", exact: true });
    await quitar.tap();
    await tramo.first().waitFor({ state: "detached", timeout: 5000 });
    assert.equal(await p.locator(invitacion ? ".hoja .vs[id]" : ".hoja .vl[id]").count(), 51);
    assert.equal(await quitar.count(), 0);
    assert.equal(await p.evaluate(() => location.hash), "#/JHN/1/l/3");
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem("biex:marcas"))), notas);
    await p.goBack();
    await tramo.first().waitFor({ timeout: 5000 });
    assert.equal(await tramo.count(), 3);
    for (const intervalo of ["5-3", "3-999", "3"]) {
      await p.evaluate(i => { location.hash = "#/JHN/1/l/" + i; }, intervalo);
      await p.locator(".tramo-contexto").waitFor({ state: "detached" });
      assert.equal(await tramo.count(), 0);
    }
    await p.close();
  }
  console.log("✓ Tramos con y sin invitación, contexto, regreso y marcas");
};
if (require.main === module) {
  require("./aislar");
  require("playwright").chromium.launch().then(async b => {
    try { await module.exports(b, process.argv[2]); } finally { await b.close(); }
  }).catch(e => { console.error(e); process.exitCode = 1; });
}
