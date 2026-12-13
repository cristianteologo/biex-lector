// Letra capitular (BiEx, 5-dic-2026): la letra grande del verso 1 es SOLO la primera letra del texto. Antes se tomaba el primer
// nodo de texto que empezara con letra, y en 22 capítulos la capitular caía en medio del verso 1 (p. ej. «…[prestando atención]
// Para» en 1 YÔḥānā́n 1). Recorre todos los capítulos y comprueba, en cada vista:
//  · si hay capitular (.cod-ini): una sola, dentro del texto del verso 1, sin nada antes salvo espacios, y hecha de los signos de
//    apertura (¿ ¡ « “ ‘ ( —) y una letra latina;
//  · si el verso 1 no es añadido y su texto empieza con esos signos y una letra latina, la capitular está (no se pierde sin aviso).
// Por defecto: Textual en versos y Lectura en continuo (las dos a la vez). TODO=1 repasa las 4 combinaciones; LIBROS='JHN 1JN'
// repasa solo esos libros. Con cada letra, interlineado y los tamaños 1, 4, 6 y 9, además: la capitular ocupa 2 renglones (L42) y su
// tinta (trazos y letra) pisa el tercer renglón a lo sumo un 5 % (L46; DEP=1 muestra cuánto en cada combinación).
// Uso: node .github/pruebas/capitular.js [http://127.0.0.1:8766/index.html]
"use strict";
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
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

// L42 (BiEx, 12-dic-2026: «la letra especial al inicio de los capítulos debe ocupar en su tamaño 2 líneas únicamente en vez de 3 … y revisar
// para que en ninguna parte se ocupe 3 o más líneas»): con cada letra que la muestra, los dos interlineados y los tamaños 1, 4, 6 y 9, la
// capitular (con sus márgenes, que guardan los trazos) termina dentro de los dos primeros renglones del párrafo.
async function renglones(b, fallos, cuenta) {
  const lib = caps.some((c) => c[0] === "MRK" && c[1] === 16) ? ["MRK", 16] : caps[0];
  for (const letra of ["clara", "calamo", "calamo-suave", "tinta"]) for (const inter of ["normal", "amplio"]) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, deviceScaleFactor: 1 });
    const p = await ctx.newPage();
    for (const tam of [1, 4, 6, 9]) {
      await ctx.addInitScript(([tam, letra, inter]) => {
        try { localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("obraVista", String(Date.now())); localStorage.setItem("biex:prefs", JSON.stringify({ lorg: true, disp: "continuo" })); localStorage.setItem("biex:ap", JSON.stringify({ tam, v: 9, rst: 1, rtit: 1, letra, inter, mov: "no" })); } catch (e) {}
      }, [tam, letra, inter]);
      await p.goto("about:blank"); // la misma dirección con # no recarga: así cada tamaño abre la página de nuevo
      await p.goto(URL0 + "#/" + lib[0] + "/" + lib[1], { waitUntil: "load" });
      const r = await p.waitForFunction(() => {
        const c = document.querySelector("#vista .cod-ini"); if (!c || !document.fonts || document.fonts.status !== "loaded") return null;
        const par = c.closest("p"), cs = getComputedStyle(par), lh = parseFloat(cs.lineHeight), rc = c.getBoundingClientRect(), rp = par.getBoundingClientRect();
        // L46 (BiEx, 12-dic-2026: «En vez de que la capitular quede rozando el 10% de la tercera fila, mejor dejemos en 5%»): el borde de
        // la tinta, no la caja. Los trazos son contornos rellenos (su rectángulo es su tinta; los halos son del color de la hoja y no
        // cuentan); la letra, por sus métricas en un lienzo, con cada mayúscula posible sobre su línea base. El tercer renglón empieza,
        // a la vista, en la altura de las mayúsculas de su texto: la «H» de la letra del párrafo sobre la línea base real del renglón (el
        // rango de uno de sus caracteres, abajo, menos el descendente de su letra; la cuenta con el interlineado la deja ~3 % más abajo).
        let trazos = -1e9;
        for (const pa of c.querySelectorAll("svg.capx-tr path:not(.capx-halo)")) { const q = pa.getBoundingClientRect(); if (q.height) trazos = Math.max(trazos, q.bottom); }
        const cv = document.createElement("canvas").getContext("2d"), l = c.querySelector(".cod-ini-l"), ls = getComputedStyle(l);
        const rg = document.createRange(); rg.selectNodeContents(l); const rl = rg.getBoundingClientRect();
        cv.font = ls.fontStyle + " " + ls.fontWeight + " " + parseFloat(ls.fontSize) * 0.935 + "px " + ls.fontFamily; // ::first-line, al 93,5 %
        const baseL = rl.bottom - cv.measureText(l.textContent).fontBoundingBoxDescent;
        let letraFin = -1e9, letraPeor = "";
        for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZÁÉÍÓÚÑ") { const d = baseL + cv.measureText(ch).actualBoundingBoxDescent; if (d > letraFin) { letraFin = d; letraPeor = ch; } }
        const arriba = rp.top + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth), w = document.createTreeWalker(par, NodeFilter.SHOW_TEXT);
        let base3 = null;
        for (let t = w.nextNode(); t && base3 == null; t = w.nextNode()) {
          if (t.parentElement.closest(".cod-ini, sup")) continue;
          for (let i = 0; i < t.nodeValue.length && base3 == null; i++) {
            if (!/\S/.test(t.nodeValue[i])) continue;
            const r3 = document.createRange(); r3.setStart(t, i); r3.setEnd(t, i + 1); const q = r3.getBoundingClientRect(), mitad = q.top + q.height / 2;
            if (!q.height || mitad < arriba + 2 * lh || mitad > arriba + 3 * lh) continue;
            const es = getComputedStyle(t.parentElement); cv.font = es.fontStyle + " " + es.fontWeight + " " + es.fontSize + " " + es.fontFamily;
            base3 = q.bottom - cv.measureText(t.nodeValue[i]).fontBoundingBoxDescent;
          }
        }
        if (base3 == null) return { lh, fondo: rc.bottom + parseFloat(getComputedStyle(c).marginBottom) - rp.top, pisa: null, letra: document.documentElement.dataset.letra, tam: document.documentElement.dataset.tam };
        cv.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
        const tinta = Math.max(trazos, letraFin), pisa = tinta - (base3 - cv.measureText("H").actualBoundingBoxAscent);
        return { lh, fondo: rc.bottom + parseFloat(getComputedStyle(c).marginBottom) - rp.top, pisa, deLetra: letraFin > trazos ? letraPeor : "", letra: document.documentElement.dataset.letra, tam: document.documentElement.dataset.tam };
      }, null, { timeout: 15000 }).then((h) => h.jsonValue()).catch(() => null);
      const et = letra + " · " + inter + " · tamaño " + tam;
      cuenta.renglones++;
      if (!r) { fallos.push("capitular en 2 renglones (" + et + "): no apareció"); continue; }
      const n = Math.ceil((r.fondo - 0.5) / r.lh);
      if (r.tam !== String(tam) || r.letra !== letra) fallos.push("capitular en 2 renglones (" + et + "): la preferencia no se aplicó (" + r.letra + ", " + r.tam + ")");
      else if (n !== 2) fallos.push("capitular en 2 renglones (" + et + "): ocupa " + n + " (fondo " + r.fondo.toFixed(1) + " px, renglón " + r.lh.toFixed(1) + " px)");
      else if (r.pisa == null) fallos.push("capitular (" + et + "): no se halló el tercer renglón del párrafo para medir su tinta");
      else {
        const pct = (100 * r.pisa) / r.lh;
        if (process.env.DEP) console.log("  " + et + ": pisa " + pct.toFixed(1) + " %" + (r.deLetra ? " (letra " + r.deLetra + ")" : ""));
        cuenta.pisaMax = Math.max(cuenta.pisaMax == null ? -1e9 : cuenta.pisaMax, pct);
        if (r.pisa > 0.05 * r.lh + 0.5) fallos.push("capitular (" + et + "): su tinta" + (r.deLetra ? " (la «" + r.deLetra + "»)" : " (los trazos)") + " pisa el tercer renglón un " + pct.toFixed(1) + " % (a lo sumo 5 %)");
      }
    }
    await ctx.close();
  }
}

(async () => {
  if (!caps.length) { console.log("✗ no hay capítulos que repasar"); process.exit(1); }
  const b = await chromium.launch();
  const fallos = [], cuenta = { vistas: 0, con: 0, renglones: 0 };
  await Promise.all([...COMBOS.map(([lorg, disp]) => barrer(b, lorg, disp, fallos, cuenta)), renglones(b, fallos, cuenta)]);
  await b.close();
  if (cuenta.con === 0) fallos.push("ninguna vista tiene capitular (¿se perdió del todo?)");
  if (fallos.length) {
    for (const f of fallos.slice(0, 40)) console.log("✗ " + f);
    if (fallos.length > 40) console.log("… y " + (fallos.length - 40) + " más");
    process.exit(1);
  }
  console.log("✓ capitular: " + cuenta.vistas + " vistas (" + COMBOS.map((c) => nombre(...c)).join(", ") + "), " + cuenta.con + " con capitular, todas en la primera letra del verso 1; en 2 renglones en " + cuenta.renglones + " combinaciones de letra, interlineado y tamaño; su tinta pisa el tercer renglón a lo sumo un " + (cuenta.pisaMax == null ? "?" : Math.max(0, cuenta.pisaMax).toFixed(1)) + " % (límite 5 %)");
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
