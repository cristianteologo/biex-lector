// El primer acceso y el regreso a la portada deben llevar al pasaje y modo ofrecidos.
const assert = require("node:assert/strict");
module.exports = async function entrada(b, base) {
  for (const ultimo of [null, { c: "JHN", cap: 1, m: "a", v: 9 }, { c: "MRK", cap: 2, m: "l", v: 12 }]) {
    const p = await b.newPage({ isMobile: true, hasTouch: true, viewport: { width: 360, height: 640 }, reducedMotion: "reduce" });
    await p.addInitScript(u => {
      if (u && !localStorage.getItem("biex:ultimo")) localStorage.setItem("biex:ultimo", JSON.stringify(u));
    }, ultimo);
    await p.goto(base + "#/");
    const boton = p.locator(".hero .acciones > a").first();
    await boton.waitFor();
    await p.evaluate(() => document.fonts.ready);
    const caja = await boton.boundingBox();
    assert.ok(caja.y >= 0 && caja.y + caja.height <= 640, "Leer queda fuera de pantalla");
    if (ultimo) {
      const href = "#/" + ultimo.c + "/" + ultimo.cap + "/" + ultimo.m + "/" + ultimo.v;
      assert.equal(await boton.getAttribute("href"), href);
      await boton.tap();
      await p.waitForSelector("#v" + ultimo.v);
      assert.equal(await p.evaluate(() => location.hash), href);
      await p.goBack();
      await boton.waitFor();
      const u = await p.evaluate(() => JSON.parse(localStorage.getItem("biex:ultimo")));
      assert.equal(await boton.getAttribute("href"), "#/" + u.c + "/" + u.cap + "/" + u.m + "/" + u.v);
    } else {
      const ejemplo = p.locator(".hero-muestra");
      if (await ejemplo.count()) {
        const forma = await ejemplo.locator("[lang=grc]").innerText();
        await ejemplo.tap();
        assert.equal(await p.locator("dialog[open] .fp-g").innerText(), forma);
      }
    }
    console.log("✓ Portada · " + (ultimo ? ultimo.m : "primera visita") + " · botón completo hasta " + Math.ceil(caja.y + caja.height) + " px");
    await p.close();
  }
};
if (require.main === module) {
  require("./aislar");
  require("playwright").chromium.launch().then(async b => {
    try { await module.exports(b, process.argv[2]); } finally { await b.close(); }
  }).catch(e => { console.error(e); process.exitCode = 1; });
}
