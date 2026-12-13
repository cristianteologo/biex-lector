// El punto de las variantes bajo su palabra (BiEx, 11-dic-2026: en Juan 3:8 el punto de «πνεῦμα» caía bajo las comillas de
// «[corriente]"» y en Juan 3:5 el de θεοῦ quedaba suelto abajo a la derecha). El punto (.vm-w::after) se centra bajo su caja: si
// la palabra se parte entre dos renglones, cae donde no es. Recorre todos los capítulos y comprueba, en cada vista:
//  · cada .vm-w (salvo el resumen del verso, .vm-res, y el de la capitular, .vm-cap, dentro de su caja) es una sola caja (no se parte), lleva una palabra (no solo signos o índices
//    voladitos ⁿ ᵐ) y no está dentro de una glosa entre [ ] (una .tk que empieza con «[»;
//    las ampliaciones de la edición BiEx, sin corchetes, también son .tk y sí pueden llevarlo);
//  · L24 (2) (BiEx, 11-dic-2026, Juan 3:24): cuenta los tramos vacíos (la palabra griega de la variante no tiene palabra en esa
//    vista, como el artículo «el [lo]» que la Lectura no traduce): su punto va pegado a la palabra vecina (.vm-w[data-vm-vec]) y su
//    título dice dónde está la palabra («en Textual: …» en la Lectura, en los versos que la tienen; si la palabra griega no tiene
//    traducción propia, lo dice); ningún punto suelto al final del verso (.vm-res) si alguna
//    palabra del verso tiene tramo;
//  · en la ficha del verso (la primera que se abre al tocarlo), el primer verso con variantes de cada capítulo tiene el punto en
//    sus contenedores (.pal .vm-pts), y ninguno con «sin variantes».
// Por defecto: Textual en versos y Lectura en continuo, a 412 px. TODO=1 repasa las 4 combinaciones; LIBROS='JHN 1JN' repasa solo
// esos libros; ANCHO=320 cambia el ancho.
// Uso: node .github/pruebas/variantes.js [http://127.0.0.1:8766/index.html]
"use strict";
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const URL0 = process.argv[2] || "http://127.0.0.1:8766/index.html";
const RAIZ = path.resolve(__dirname, "..", "..");
const DIR = path.join(RAIZ, "datos", "libros");
const ANCHO = +process.env.ANCHO || 412;
const solo = (process.env.LIBROS || "").split(/[\s,]+/).filter(Boolean);
const caps = [], conLectura = {}; // conLectura["LIB.cap"]: los versos con Lectura organizada («o»); los demás se ven en Textual aunque se elija la Lectura
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith(".json")).sort()) {
  const lib = f.slice(0, -5);
  if (solo.length && !solo.includes(lib)) continue;
  const d = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
  for (const c of Object.keys(d.caps || {}).map(Number).sort((a, b) => a - b)) {
    caps.push([lib, c]);
    conLectura[lib + "." + c] = (d.caps[c] || []).filter((L) => L && L.o).map((L) => String(L.v));
  }
}
const COMBOS = process.env.TODO ? [[false, "versos"], [false, "continuo"], [true, "versos"], [true, "continuo"]] : [[false, "versos"], [true, "continuo"]];
const nombre = (lorg, disp) => (lorg ? "Lectura" : "Textual") + " en " + disp;

async function barrer(b, lorg, disp, fallos, cuenta, conFicha) {
  const ctx = await b.newContext({ viewport: { width: ANCHO, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(([lorg, disp]) => {
    try { localStorage.setItem("biex:prefs", JSON.stringify({ lorg, disp })); localStorage.setItem("biex:intro", "{}"); } catch (e) {}
  }, [lorg, disp]);
  const p = await ctx.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(String(e.message || e)));
  await p.goto(URL0 + "#/" + caps[0][0] + "/" + caps[0][1], { waitUntil: "load" });
  for (const [lib, cap] of caps) {
    const ref = lib + " " + cap + " (" + nombre(lorg, disp) + ")";
    await p.evaluate(([lib, cap]) => { location.hash = "#/" + lib + "/" + cap; }, [lib, cap]);
    try {
      await p.waitForFunction(([cap]) => {
        const v = document.querySelector("#vista");
        return v && new RegExp("cap[íi]tulo\\s+" + cap + "\\s+de", "i").test(v.textContent) && document.getElementById("v1");
      }, [cap], { timeout: 15000 });
    } catch (e) { fallos.push(ref + ": el capítulo no cargó"); continue; }
    // las variantes se ponen después de pintar el capítulo (piden sus datos): se espera a que estén y a que dejen de cambiar
    await p.waitForFunction(() => document.querySelector("#vista [data-vm-ok]"), null, { timeout: 6000 }).catch(() => {});
    await p.waitForTimeout(250);
    const r = await p.evaluate((conO) => {
      const RX = /(?:(?![ᴬ-ᶿ⁰-₟])[\p{L}\p{M}])+/u;
      const mal = [];
      let n = 0, primerV = 0, vec = 0;
      const lorg = !!(JSON.parse(localStorage.getItem("biex:prefs") || "{}").lorg);
      for (const w of document.querySelectorAll("#vista .vm-w[data-vm-vec]")) {
        vec++;
        const vl = w.closest("[id^=v]"), v = vl ? vl.id.slice(1) : "?";
        // solo en la Lectura (un verso sin Lectura organizada, como todo Marcos hoy, se ve en Textual aunque se elija la Lectura)
        // (o que su palabra griega no tiene traducción propia: entonces no está en ninguna de las dos)
        if (lorg && conO.includes(v) && !/ · (?:en Textual: |su palabra griega no tiene traducción propia)/.test(w.title || "")) mal.push("v" + v + ": el punto pegado a la vecina «" + w.textContent + "» no dice dónde está su palabra («en Textual: …»)");
      }
      for (const w of document.querySelectorAll("#vista .vm-res")) {
        const vl = w.closest("[id^=v]"), v = vl ? vl.id.slice(1) : "?";
        // queda solo donde ninguna palabra del verso tiene tramo (en Marcos 3:18 y 13:13 no se halla ninguna): ahí no hay vecina posible
        if (vl && vl.querySelector(".vtx .vm-w:not(.vm-res)")) mal.push("v" + v + ": un punto suelto al final del verso, aunque otra palabra tiene el suyo");
      }
      for (const w of document.querySelectorAll("#vista .vm-w:not(.vm-res)")) {
        if (w.classList.contains("vm-cap")) { n++; if (!w.closest(".cod-ini")) mal.push("un punto de capitular fuera de la capitular"); continue; }
        n++;
        const vl = w.closest("[id^=v]"), v = vl ? vl.id.slice(1) : "?";
        if (!primerV && /^\d+$/.test(v)) primerV = +v;
        const t = w.textContent;
        const cajas = [...w.getClientRects()].filter((x) => x.width > 0.5);
        if (cajas.length !== 1) mal.push("v" + v + ": «" + t + "» se parte en " + cajas.length + " renglones");
        if (!RX.test(t)) mal.push("v" + v + ": el punto va bajo «" + t + "», que no es una palabra");
        const tk = w.closest(".tk");
        if (tk && /^\s*\[/.test(tk.textContent)) mal.push("v" + v + ": el punto va bajo una glosa entre [ ] («" + t + "»)");
      }
      return { n, mal, primerV, vec };
    }, conLectura[lib + "." + cap] || []);
    cuenta.vistas++; cuenta.puntos += r.n; cuenta.vacios[nombre(lorg, disp)] = (cuenta.vacios[nombre(lorg, disp)] || 0) + r.vec;
    for (const m of r.mal) fallos.push(ref + " " + m);
    if (conFicha && r.primerV) {
      // la ficha se abre como la abre quien lee: tocando el verso
      await p.click("#v" + r.primerV, { timeout: 8000 }).catch(() => {});
      const ok = await p.waitForFunction(() => document.querySelector(".m-caja .palabras .pal .vm-pts"), null, { timeout: 8000 }).then(() => true, () => false);
      cuenta.fichas++;
      if (!ok) fallos.push(ref + " v" + r.primerV + ": la ficha del verso no tiene el punto de la variante en sus contenedores");
      await p.keyboard.press("Escape");
      await p.waitForFunction(() => !document.querySelector("dialog[open] .m-caja, .modal[open] .m-caja"), null, { timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(300);
    }
  }
  if (errores.length) fallos.push(nombre(lorg, disp) + ": errores de la página: " + [...new Set(errores)].slice(0, 3).join(" | "));
  await ctx.close();
}

async function sinVariantes(b, fallos) {
  // con «sin variantes» (prefs.varMs = false) no hay ningún punto, ni en el texto ni en la ficha
  const ctx = await b.newContext({ viewport: { width: ANCHO, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { try { localStorage.setItem("biex:prefs", JSON.stringify({ varMs: false })); localStorage.setItem("biex:intro", "{}"); } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(URL0 + "#/JHN/3/l/8", { waitUntil: "load" });
  await p.waitForFunction(() => document.querySelector(".m-caja .palabras .pal"), null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const n = await p.evaluate(() => [...document.querySelectorAll(".vm-w, .pal .vm-pts")].filter((x) => getComputedStyle(x).display !== "none" && (x.classList.contains("vm-pts") || getComputedStyle(x, "::after").display !== "none")).length);
  if (n) fallos.push("con «sin variantes» quedan " + n + " puntos a la vista (JHN 3:8)");
  await ctx.close();
}

(async () => {
  if (!caps.length) { console.log("✗ no hay capítulos que repasar"); process.exit(1); }
  const b = await chromium.launch();
  const fallos = [], cuenta = { vistas: 0, puntos: 0, fichas: 0, vacios: {} };
  await Promise.all([...COMBOS.map(([lorg, disp], i) => barrer(b, lorg, disp, fallos, cuenta, i === 0)), sinVariantes(b, fallos)]);
  await b.close();
  if (cuenta.puntos === 0) fallos.push("ninguna vista tiene puntos de variantes (¿se perdieron del todo?)");
  if (fallos.length) {
    for (const f of fallos.slice(0, 40)) console.log("✗ " + f);
    if (fallos.length > 40) console.log("… y " + (fallos.length - 40) + " más");
    process.exit(1);
  }
  console.log("✓ variantes: " + cuenta.vistas + " vistas a " + ANCHO + " px (" + COMBOS.map((c) => nombre(...c)).join(", ") + "), " + cuenta.puntos + " puntos, todos bajo su palabra; tramos vacíos con su punto en la vecina: " + Object.entries(cuenta.vacios).map(([k, x]) => k + " " + x).join(", ") + "; " + cuenta.fichas + " fichas con su punto");
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
