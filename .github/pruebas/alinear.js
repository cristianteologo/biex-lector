// Alineación palabra griega ↔ texto del verso: la palabra tocada en Lectura y en Textual abre esa palabra en el análisis.
// Usa el mismo código de app.js (extraído tal cual, de «const nucleoPieza» a «// carácter bajo el dedo») sobre todos los versos:
// ninguna palabra toma el tramo de otra (choques), en Textual todas se hallan (también en Marcos 1–13, donde BiEx redactó la Lectura:
// marca «a»; su redacción no va por piezas y no se mide aquí) y en Lectura faltan a lo más 690 (las que la Lectura
// quita, como artículos ante nombres; eran 839 tras los datos del 5-dic-2026 y 687 con la concordancia de los artículos).
// El subrayado de las palabras casi exóticas (`r` en Textual, `or` en Lectura; su lema sale 3 veces o menos) cae justo sobre su palabra: se mide
// sobre el texto terminado, y en 23 versos había quedado corrido porque el texto cambió después (1-ene-2027).
// Casos fijos: Lc 1:22 (ὀπτασίαν → «visión ocular»), 1Co 1:20, 1Ti 1:1, Jn 15:26 (un «[» suelto) y Hch 17:3 («Ungido»).
// Uso: node .github/pruebas/alinear.js (sin servidor; lee los datos del repositorio).
"use strict";
const fs = require("fs"), path = require("path");
const RAIZ = path.resolve(__dirname, "..", "..");
const J = (f) => JSON.parse(fs.readFileSync(path.join(RAIZ, f), "utf8"));
const TOPE_LECTURA = 690;
const LIBROS = "MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ");
const fuente = fs.readFileSync(path.join(RAIZ, "app.js"), "utf8"), T = J("datos/tablas.json"), prefs = { lorg: true };
const ini = fuente.indexOf("  const nucleoPieza"), fin = fuente.indexOf("  // carácter bajo el dedo");
if (ini < 0 || fin < 0) { console.error("✗ no se halló alinearTokens en app.js"); process.exit(1); }
const crudoVerso = (L) => String((prefs.lorg && L.o ? L.o : L.t) || "");
const alinear = new Function("T", "prefs", "crudoVerso", fuente.slice(ini, fin) + "\nreturn alinearTokens;")(T, prefs, crudoVerso);
const choques = (r) => { let c = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (r[i] && r[j] && r[i][0] < r[j][1] && r[j][0] < r[i][1]) c++; return c; };
const n = { versos: 0, organizados: 0, faltaT: 0, choqueT: 0, faltaO: 0, choqueO: 0, raras: 0 }, V = {}, sinT = [], corridos = [];
const subrayado = (al, toks) => al.flatMap((x, i) => (x && x[1] > x[0] && T.LN[toks[i][1]] > 0 && T.LN[toks[i][1]] <= 3 ? [[x[0], x[1]]] : [])).sort((a, b) => a[0] - b[0]);
for (const lib of LIBROS) {
  const D = J("datos/libros/" + lib + ".json"), A = J("datos/analisis/" + lib + ".json");
  for (const [cap, cd] of Object.entries(D.caps || {})) {
    const ac = new Map(((A.caps || {})[cap] || []).map((x) => [x[0], x[1]]));
    for (const L of Array.isArray(cd) ? cd : cd.v || []) {
      const toks = ac.get(L.v); if (!toks || !L.g) continue; const id = lib + " " + cap + ":" + L.v; n.versos++; V[id] = [L, toks];
      prefs.lorg = false; const rt = alinear(L, toks); const ft = rt.filter((x, i) => !x && T.TR[toks[i][3] || 0]).length;
      for (const [k, al] of [["r", rt], ["or", L.o ? (prefs.lorg = true, alinear(L, toks)) : []]]) { const q = subrayado(al, toks); n.raras += q.length; if (JSON.stringify(q) !== JSON.stringify(L[k] || [])) corridos.push(id); }
      if (ft) sinT.push(id); n.faltaT += ft; n.choqueT += choques(rt);
      if (!L.o || L.a) continue; n.organizados++; prefs.lorg = true; const ro = alinear(L, toks);
      n.faltaO += ro.filter((x, i) => !x && rt[i] && T.TR[toks[i][3] || 0]).length; n.choqueO += choques(ro);
    }
  }
}
let f = 0; const ver = (ok, txt) => { if (!ok) f++; console.log((ok ? "✓ " : "✗ ") + txt); };
ver(n.choqueT === 0 && n.choqueO === 0, `choques: Textual ${n.choqueT} · Lectura ${n.choqueO}`);
ver(n.faltaT === 0, `Textual: palabras sin tramo ${n.faltaT} en ${n.versos} versos${sinT.length ? " (" + sinT.slice(0, 8).join(", ") + ")" : ""}`);
ver(n.faltaO <= TOPE_LECTURA, `Lectura: palabras sin tramo ${n.faltaO} en ${n.organizados} versos (tope ${TOPE_LECTURA})`);
ver(!corridos.length && n.raras > 5000, `palabras casi exóticas: ${n.raras} subrayadas, ${corridos.length} verso(s) con el subrayado corrido${corridos.length ? " (" + corridos.slice(0, 8).join(", ") + "): node tools/post/raras.js y sellar" : ""}`);
const tramo = (id, lorg, gr, k = 0) => { const [L, toks] = V[id]; prefs.lorg = lorg; const r = alinear(L, toks), raw = crudoVerso(L); const is = toks.map((t, i) => (T.F[t[0]] === gr ? i : -1)).filter((i) => i >= 0); const i = is[k]; return i == null || !r[i] ? "∅" : raw.slice(r[i][0], r[i][1]); };
for (const [id, lorg, gr, k, esp] of [["LUK 1:22", true, "ὀπτασίαν", 0, "visión ocular"], ["LUK 1:22", true, "τῷ", 0, "el [lo] [quien]ⁿᵐ"], ["1CO 1:20", true, "τούτου", 0, "ese [este]ᵐⁿ"], ["1CO 1:20", true, "τοῦ", 0, "del [de lo]ᵐⁿ"],
  ["1TI 1:1", false, "Ἰησοῦ", 0, "de יֵשׁוּעַ [YēshŪ́aʿ] [Salvado-Salvador de YHVH]"], ["JHN 15:26", false, "μαρτυρήσει", 0, "declarará"], ["ACT 17:3", false, "χριστὸς", 0, "Ungido"],
  ["LUK 1:47", true, "τὸ", 0, "elⁿ"], ["MAT 28:19", true, "τὰ", 0, "a las [esas]ⁿ"], ["MAT 28:19", true, "τὸ", 0, "elⁿ"]]) {
  const t = tramo(id, lorg, gr, k); ver(t === esp, `${id} ${lorg ? "Lectura" : "Textual"} ${gr} → «${t}»`);
}
if (f) { console.error(f + " fallo(s) de alineación"); process.exit(1); }
console.log("alineación correcta");
