// Letra capitular (BiEx, 5-dic-2026): la letra grande del verso 1 es SOLO la primera letra del texto. Antes se tomaba el primer
// nodo de texto que empezara con letra, y en 22 capítulos la capitular caía en medio del verso 1 (p. ej. «…[prestando atención]
// Para» en 1 YÔḥānā́n 1). Recorre todos los capítulos y comprueba, en cada vista:
//  · si hay capitular (.cod-ini): una sola, dentro del texto del verso 1, sin nada antes salvo espacios, y hecha de los signos de
//    apertura (¿ ¡ « “ ‘ ( —) y una letra latina;
//  · si el verso 1 no es añadido y su texto empieza con esos signos y una letra latina, la capitular está (no se pierde sin aviso).
// Por defecto: Textual en versos y Lectura en continuo (las dos a la vez). TODO=1 repasa las 4 combinaciones; LIBROS='JHN 1JN'
// repasa solo esos libros.
// Uso: node .github/pruebas/capitular.js [http://127.0.0.1:8766/index.html]
"use strict";
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const URL0 = process.argv[2] || "http://127.0.0.1:8766/index.html";
const RAIZ = path.resolve(__dirname, "..", "..");
const DIR = path.join(RAIZ, "datos", "libros");
const solo = (process.env.LIBROS || "").split(/[\s,]+/).filter(Boolean);
const caps = [];
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith(".json")).sort()) {
  const lib = f.slice(0, -5);
  if (solo.length && !solo.includes(lib)) continue;
  const d = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
  for (const c of Object.keys(d.caps || {}).map(Number).sort((a, b) => a - b)) caps.push([lib, c]);
}
const COMBOS = process.env.TODO ? [[false, "versos"], [false, "continuo"], [true, "versos"], [true, "continuo"]] : [[false, "versos"], [true, "continuo"]];
const nombre = (lorg, disp) => (lorg ? "Lectura" : "Textual") + " en " + disp;

async function barrer(b, lorg, disp, fallos, cuenta) {
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(([lorg, disp]) => {
    try { localStorage.setItem("biex:prefs", JSON.stringify({ lorg, disp })); localStorage.setItem("biex:intro", "{}"); } catch (e) {}
  }, [lorg, disp]);
  const p = await ctx.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(String(e.message || e)));
  await p.goto(URL0 + "#/" + caps[0][0] + "/" + caps[0][1], { waitUntil: "load" });
  for (const [lib, cap] of caps) {
    await p.evaluate(([lib, cap]) => { location.hash = "#/" + lib + "/" + cap; }, [lib, cap]);
    try {
      await p.waitForFunction(([cap]) => {
        const v = document.querySelector("#vista");
        return v && new RegExp("cap[íi]tulo\\s+" + cap + "\\s+de", "i").test(v.textContent) && document.getElementById("v1");
      }, [cap], { timeout: 15000 });
    } catch (e) { fallos.push(lib + " " + cap + " (" + nombre(lorg, disp) + "): el capítulo no cargó"); continue; }
    const r = await p.evaluate(() => {
      const v1 = document.getElementById("v1"), tx = v1.querySelector(".vtx") || v1;
      const inis = document.querySelectorAll("#vista .cod-ini"), ini = inis[0] || null;
      const texto = tx.textContent || "", anadido = v1.classList.contains("anadido") || v1.classList.contains("an-parcial");
      if (!ini) return { hay: false, cuantas: 0, texto: texto.trim().slice(0, 40), anadido };
      if (!tx.contains(ini)) return { hay: true, cuantas: inis.length, fuera: true, letra: ini.textContent, texto: texto.trim().slice(0, 40), anadido };
      const rg = document.createRange(); rg.setStart(tx, 0); rg.setEndBefore(ini);
      return { hay: true, cuantas: inis.length, antes: rg.toString(), letra: ini.textContent, texto: texto.trim().slice(0, 40), anadido };
    });
    cuenta.vistas++;
    const ref = lib + " " + cap + " (" + nombre(lorg, disp) + ")";
    const empiezaConLetra = /^\s*[¿¡«“‘(—]*\p{Script=Latin}/u.test(r.texto);
    if (r.hay) {
      cuenta.con++;
      if (r.cuantas > 1) fallos.push(ref + ": " + r.cuantas + " capitulares en el capítulo");
      if (r.fuera) fallos.push(ref + ": la capitular «" + r.letra + "» está fuera del texto del verso 1");
      else if (/\S/.test(r.antes)) fallos.push(ref + ": la capitular «" + r.letra + "» cae en medio del verso 1, tras «" + r.antes.trim().slice(-30) + "»");
      if (!/^[¿¡«“‘(—]*\p{Script=Latin}$/u.test(r.letra)) fallos.push(ref + ": la capitular no es una sola letra latina con sus signos de apertura: «" + r.letra + "»");
    } else if (empiezaConLetra && !r.anadido) fallos.push(ref + ": el verso 1 empieza con letra («" + r.texto.slice(0, 20) + "…») y no tiene capitular");
  }
  if (errores.length) fallos.push(nombre(lorg, disp) + ": errores de la página: " + [...new Set(errores)].slice(0, 3).join(" | "));
  await ctx.close();
}

(async () => {
  if (!caps.length) { console.log("✗ no hay capítulos que repasar"); process.exit(1); }
  const b = await chromium.launch();
  const fallos = [], cuenta = { vistas: 0, con: 0 };
  await Promise.all(COMBOS.map(([lorg, disp]) => barrer(b, lorg, disp, fallos, cuenta)));
  await b.close();
  if (cuenta.con === 0) fallos.push("ninguna vista tiene capitular (¿se perdió del todo?)");
  if (fallos.length) {
    for (const f of fallos.slice(0, 40)) console.log("✗ " + f);
    if (fallos.length > 40) console.log("… y " + (fallos.length - 40) + " más");
    process.exit(1);
  }
  console.log("✓ capitular: " + cuenta.vistas + " vistas (" + COMBOS.map((c) => nombre(...c)).join(", ") + "), " + cuenta.con + " con capitular, todas en la primera letra del verso 1");
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
