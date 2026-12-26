// Los libros de la Septuaginta fuera del canon hebreo (datos/apocrifos): capítulos seguidos, versos en orden, el griego sin restos del escaneo
// (números, letras latinas, § y ¶) y el catálogo de acuerdo con cada texto. Vigila lo que pasaba hasta el 25-dic-2026: Sabiduría saltaba del
// capítulo 14 al 16 y perdía 3:5–17, a Bel le faltaba el final y 1 Esdras tenía un verso «145».
// Y que no se pierda nada (BiEx, 25-dic-2026): el texto que se leía antes tiene que salir entero, palabra por palabra, del de ahora y su aparato.
//   T.ap[capítulo][verso] = entradas en el orden de las palabras (i, el lugar en el verso): ["h", i, n, "lectura"] en lugar de n palabras;
//   ["o", i, "palabra"] la misma con otro acento o puntuación; ["n", i, "c:v"] ahí empieza ese verso suyo (["n", 0, ""], aquí no empieza ninguno).
// Uso: node .github/pruebas/apocrifos.js [carpeta datos/apocrifos]     AUTOPRUEBA=1 estropea un texto a propósito y comprueba que lo ve
"use strict";
const fs = require("fs"), path = require("path");
const DIR = process.argv[2] || path.join(__dirname, "..", "..", "datos", "apocrifos");
const leer = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
const DOS_NUEVES = "ODE 4"; // las dos odas de Isaías que Swete numera IV α y β tienen cada una su verso 9

function revisar(c, T, o) {
  const F = [], K = Object.keys(T.caps).map(Number).filter(Boolean).sort((a, b) => a - b);   // el 0 es el prólogo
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
  if (o.versos !== n || o.caps !== K.length || String(o.cl.filter(Boolean)) !== String(K) || o.cl.includes(0) !== ("0" in T.caps)) F.push(c + ": el catálogo dice " + o.caps + " capítulos y " + o.versos + " versos, y el texto trae " + K.length + " y " + n);
  return F;
}

// lo que se leía hasta el 25-dic-2026: versos, palabras y huella del texto (sin contar la forma del apóstrofo ni cómo se codifica un acento)
const ANTES = {
  "1ES": [430, 8809, "1ec5c9d0174ae965"],
  "1MA": [921, 18298, "f6976bd091a79533"],
  "2MA": [553, 11853, "53dace420bfc2765"],
  "3MA": [227, 5062, "5450d861f544e819"],
  "4MA": [481, 7910, "98181664f6870dc5"],
  "BAR": [141, 2592, "547da7d8a16b4fdb"],
  "BEL": [36, 763, "c194bd9e7e592d3a"],
  "JDT": [339, 9082, "aa02462813d42b72"],
  "LJE": [72, 1262, "a52323b849659ac3"],
  "ODE": [207, 3502, "49d2b770947f77cf"],
  "PSS": [332, 4829, "0b6aee6c32e5abf5"],
  "SIR": [1400, 19646, "fc0941237d3ee593"],
  "SUS": [64, 1141, "768654beaf77c6c8"],
  "TOB": [243, 5449, "6822c196d2e55d37"],
  "WIS": [424, 6733, "949d18f7d6bb9753"],
};
const forma = (w) => w.replace(/^[᾿ʼ’](?=[ΑΕΗΙΟΥΩ])/, "\u0313").replace(/^\u0313(.)/, "$1\u0313").replace(/[’᾽'᾿]/g, "ʼ").normalize("NFC");
const huella = (V) => { // {"c:v": [palabras]}
  const K = Object.keys(V).sort((a, b) => { const [x, y] = a.split(":").map(Number), [z, w] = b.split(":").map(Number); return x - z || y - w; });
  const t = K.map((k) => k + " " + V[k].map(forma).join(" ")).join("\n");
  return [K.length, K.reduce((n, k) => n + V[k].length, 0), require("crypto").createHash("sha256").update(t).digest("hex").slice(0, 16)];
};
function rehacer(T) {
  const V = {}; let act = null;
  const abre = (cv) => { act = cv; V[cv] = V[cv] || []; };
  const pon = (t) => { for (const w of t.split(" ")) { const m = /^⟨(\d+:\d+)⟩$/.exec(w); if (m) abre(m[1]); else if (w) V[act].push(w); } };
  for (const c of Object.keys(T.caps).map(Number).sort((a, b) => a - b)) for (const [v, t] of c ? T.caps[c] : []) {
    const W = t.split(" "), es = ((T.ap || {})[c] || {})[v] || [];
    if (!es.some((e) => e[0] === "n" && !e[2])) abre(c + ":" + v);
    let i = 0;
    for (const e of es) {
      if (e[0] === "n" && !e[2]) continue;
      pon(W.slice(i, e[1]).join(" ")); i = Math.max(i, e[1]);
      if (e[0] === "n") abre(e[2]); else if (e[0] === "o") { pon(e[2]); i += e[3] || 1; } else { pon(e[3]); i += e[2]; }
    }
    pon(W.slice(i).join(" "));
  }
  return V;
}
function perdido(c, T) {
  if (!ANTES[c]) return [c + ": falta la huella de lo que se leía antes"];
  const h = huella(rehacer(T));
  return String(h) === String(ANTES[c]) ? [] : [c + ": del texto y su aparato no sale el que se leía antes (" + h.join(", ") + "; tenía que dar " + ANTES[c].join(", ") + ")"];
}

const cat = {};
for (const g of leer("catalogo.json").cats) for (const o of g.obras) cat[o.c] = o;
const T = {};
for (const f of fs.readdirSync(path.join(DIR, "textos"))) { const t = leer("textos/" + f); if (/Cotejado palabra por palabra/.test(t.fuente)) T[t.c] = t; }
// lo que trae la página de Swete donde las dos copias digitales no se ponían de acuerdo (visto en el libro el 26-dic-2026): que no se deshaga
const IMPRESO = { "1ES": { "2:14": "Σαμανασσάρου", "5:8": "τὴν", "5:15": "ἑξήκοντα", "5:37": "ἑξακόσιοι", "5:54": "Ἰερουσαλὴμ", "8:7": "Ἀψάρας", "9:22": "Ναθανάηλος", "8:23": "σύ," },
  JDT: { "5:16": "Χαναναῖον", "2:21": "Βαικτειλαὶθ" }, "4MA": { "17:9": "ἐνκεκήδευνται" }, WIS: { "18:7": "ἀπωλία·" }, SUS: { "1:55": "Δανιήλ" }, "1MA": { "8:4": "μακροθυμίᾳ—καὶ" },
  BEL: { "1:35": "Κύριε," }, ODE: { "10:58": "ἄγγελοι", "10:59": "οὐρανοί," }, SIR: { "8:15": "συναπολῇ.", "38:34": "Ὑψίστου,", "20:27": "παραβολῶν." } };
const segunImpreso = (c, x) => (/Hart|tomo/.test(x.fuente) ? Object.entries(IMPRESO[c] || {}) : []).flatMap(([r, w]) => {
  const [k, v] = r.split(":"), t = ((x.caps[k] || []).find((y) => y[0] === +v) || [0, ""])[1];
  return t.normalize("NFC").replace(/\u0387/g, "·").split(" ").includes(w.normalize("NFC")) ? [] : [c + " " + r + ": el impreso trae «" + w + "» y el texto dice «" + t.slice(0, 80) + "»"];
});
const fallos = Object.keys(T).flatMap((c) => [...revisar(c, T[c], cat[c]), ...perdido(c, T[c]), ...segunImpreso(c, T[c])]);
if (Object.keys(T).length < 15) fallos.push("solo " + Object.keys(T).length + " textos cotejados; son 15");

if (process.env.AUTOPRUEBA) {
  const copia = () => JSON.parse(JSON.stringify(T.WIS)), ve = (que, f, señal) => {
    const x = copia(); f(x); const r = revisar("WIS", x, cat.WIS).filter((s) => señal.test(s));
    console.log((r.length ? "  ✓ autoprueba: ve " : "✗ AUTOPRUEBA: no ve ") + que); if (!r.length) fallos.push("autoprueba: " + que);
  };
  ve("un capítulo saltado", (x) => { x.caps[20] = x.caps[19]; delete x.caps[19]; }, /tras el capítulo 18 viene el 20/);
  ve("versos perdidos", (x) => { x.caps[3] = x.caps[3].filter(([v]) => v < 5 || v > 17); }, /el catálogo dice/);
  ve("un verso fuera de orden", (x) => { x.caps[5].reverse(); }, /va después/);
  ve("un número de verso imposible", (x) => { x.caps[5][x.caps[5].length - 1][0] = 145; }, /salta al 145/);
  const pierde = (que, f) => { const x = copia(); f(x); const r = perdido("WIS", x); console.log((r.length ? "  ✓ autoprueba: ve " : "✗ AUTOPRUEBA: no ve ") + que); if (!r.length) fallos.push("autoprueba: " + que); };
  pierde("una nota borrada del aparato", (x) => { const v = Object.keys(x.ap[1])[0]; delete x.ap[1][v]; });
  pierde("una palabra cambiada en el texto sin tocar el aparato", (x) => { x.caps[2][0][1] = x.caps[2][0][1].replace(/^\S+/, "καὶ"); });
  const im = copia(); im.caps[18] = im.caps[18].map(([v, t]) => [v, t.replace(/ἀπωλία./, "ἀπωλία.")]);
  const visto = segunImpreso("WIS", im); console.log((visto.length ? "  ✓ autoprueba: ve " : "✗ AUTOPRUEBA: no ve ") + "un signo distinto del impreso"); if (!visto.length) fallos.push("autoprueba: el impreso");
  ve("restos del escaneo", (x) => { x.caps[1][0][1] += " §4 ¶"; }, /trae «/);
}
if (fallos.length) { console.log("✗ " + fallos.length + " fallos en datos/apocrifos:\n  " + fallos.slice(0, 40).join("\n  ")); process.exit(1); }
console.log("✓ " + Object.keys(T).length + " libros de la Septuaginta fuera del canon hebreo: capítulos seguidos, versos en orden, griego sin restos del escaneo y, con su aparato, ni una palabra perdida de las " + Object.keys(T).reduce((n, c) => n + ANTES[c][1], 0) + " que se leían antes");
