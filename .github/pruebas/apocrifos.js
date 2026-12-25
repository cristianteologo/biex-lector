// Los libros de la Septuaginta fuera del canon hebreo (datos/apocrifos): capítulos seguidos, versos en orden, el griego sin restos del escaneo
// (números, letras latinas, § y ¶) y el catálogo de acuerdo con cada texto. Vigila lo que pasaba hasta el 25-dic-2026: Sabiduría saltaba del
// capítulo 14 al 16 y perdía 3:5–17, a Bel le faltaba el final y 1 Esdras tenía un verso «145».
// Uso: node .github/pruebas/apocrifos.js [carpeta datos/apocrifos]     AUTOPRUEBA=1 estropea un texto a propósito y comprueba que lo ve
"use strict";
const fs = require("fs"), path = require("path");
const DIR = process.argv[2] || path.join(__dirname, "..", "..", "datos", "apocrifos");
const leer = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
const DOS_NUEVES = "ODE 4"; // las dos odas de Isaías que Swete numera IV α y β tienen cada una su verso 9

function revisar(c, T, o) {
  const F = [], K = Object.keys(T.caps).map(Number).sort((a, b) => a - b);
  K.forEach((k, i) => { if (k !== i + 1) F.push(c + ": tras el capítulo " + (K[i - 1] || 0) + " viene el " + k); });
  let n = 0;
  for (const k of K) {
    let ant = 0;
    for (const [v, t] of T.caps[k]) {
      n++;
      if (v < ant || (v === ant && c + " " + k !== DOS_NUEVES)) F.push(c + " " + k + ":" + v + " va después del " + ant);
      if (v - ant > 60 && c !== "ODE") F.push(c + " " + k + ": del verso " + ant + " salta al " + v);
      const raro = t.match(/[A-Za-z0-9§¶*#?⁰¹²³⁴-⁹ª]+/);
      if (raro) F.push(c + " " + k + ":" + v + " trae «" + raro[0] + "»");
      if (!t.trim()) F.push(c + " " + k + ":" + v + " está vacío");
      ant = v;
    }
  }
  if (o.versos !== n || o.caps !== K.length || String(o.cl) !== String(K)) F.push(c + ": el catálogo dice " + o.caps + " capítulos y " + o.versos + " versos, y el texto trae " + K.length + " y " + n);
  return F;
}

const cat = {};
for (const g of leer("catalogo.json").cats) for (const o of g.obras) cat[o.c] = o;
const T = {};
for (const f of fs.readdirSync(path.join(DIR, "textos"))) { const t = leer("textos/" + f); if (/Cotejado palabra por palabra/.test(t.fuente)) T[t.c] = t; }
const fallos = Object.keys(T).flatMap((c) => revisar(c, T[c], cat[c]));
if (Object.keys(T).length < 14) fallos.push("solo " + Object.keys(T).length + " textos cotejados; son 14");

if (process.env.AUTOPRUEBA) {
  const copia = () => JSON.parse(JSON.stringify(T.WIS)), ve = (que, f, señal) => {
    const x = copia(); f(x); const r = revisar("WIS", x, cat.WIS).filter((s) => señal.test(s));
    console.log((r.length ? "  ✓ autoprueba: ve " : "✗ AUTOPRUEBA: no ve ") + que); if (!r.length) fallos.push("autoprueba: " + que);
  };
  ve("un capítulo saltado", (x) => { x.caps[20] = x.caps[19]; delete x.caps[19]; }, /tras el capítulo 18 viene el 20/);
  ve("versos perdidos", (x) => { x.caps[3] = x.caps[3].filter(([v]) => v < 5 || v > 17); }, /el catálogo dice/);
  ve("un verso fuera de orden", (x) => { x.caps[5].reverse(); }, /va después/);
  ve("un número de verso imposible", (x) => { x.caps[5][x.caps[5].length - 1][0] = 145; }, /salta al 145/);
  ve("restos del escaneo", (x) => { x.caps[1][0][1] += " §4 ¶"; }, /trae «/);
}
if (fallos.length) { console.log("✗ " + fallos.length + " fallos en datos/apocrifos:\n  " + fallos.slice(0, 40).join("\n  ")); process.exit(1); }
console.log("✓ " + Object.keys(T).length + " libros de la Septuaginta fuera del canon hebreo: capítulos seguidos, versos en orden y griego sin restos del escaneo");
