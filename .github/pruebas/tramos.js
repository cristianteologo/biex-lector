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
  for (const modo of ["", "l/", "o/", "a/"]) {
    const tramo = "JHN/1/" + modo + "3-5";
    assert.equal(await destino(tramo), "#/" + tramo);
    assert.equal(await destino(tramo + "?i=ejemplobex"), "#/escudrina/i/ejemplobex/" + tramo);
  }
  for (const invitacion of ["", "?i=ejemplobex"]) {
    const p = await b.newPage({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    const ruta = await destino("JHN/1/l/3-5" + invitacion);
    assert.equal(ruta, "#/" + (invitacion ? "escudrina/i/ejemplobex/" : "") + "JHN/1/l/3-5");
    const notas = { "JHN-1-4": { c: "JHN", cap: 1, v: 4, nota: "nota privada", col: 1, f: 1000 } };
    await p.addInitScript(([m, continuo]) => {
      localStorage.setItem("biex:intro:visto", "1");
      localStorage.setItem("biex:marcas", JSON.stringify(m));
      if (continuo) localStorage.setItem("biex:prefs", JSON.stringify({ disp: "continuo" }));
    }, [notas, !!invitacion]);
    await p.goto(url + ruta);
    await p.waitForFunction(() => location.hash === "#/JHN/1/l/3-5" && document.querySelector("#v51"), null, { timeout: 12000 });
    await p.waitForFunction(() => {
      const r = document.querySelector("#v3")?.getBoundingClientRect();
      return r && r.top < innerHeight && r.bottom > 0;
    }, null, { timeout: 8000 });
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("biex:jg:inv"))?.c), invitacion ? "ejemplobex" : undefined);
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem("biex:marcas"))), notas);
    await p.close();
  }
  console.log("✓ Enlaces de tramos con y sin invitación, destino completo y marcas intactas");
};
