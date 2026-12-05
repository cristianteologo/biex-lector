// Prueba del buscador (lector #138 y entrada #30 de la sesión del dueño): «voluntad» y «nueva», palabras vacías a medias
// (SEMI_VACIAS_ES de busqueda.js), se buscan cuando son lo buscado, y el índice (datos/busqueda/indice.json) las guarda.
// «Voluntad» es el término de BiEx: la consulta tiene que hallar los versos del texto BiEx que la llevan.
// Uso: node .github/pruebas/buscador.js (sin servidor; lee los datos del repositorio).
"use strict";
const fs = require("fs"), path = require("path");
const RAIZ = path.resolve(__dirname, "..", "..");
const BQ = require(path.join(RAIZ, "busqueda.js"));
const J = (f) => JSON.parse(fs.readFileSync(path.join(RAIZ, "datos", f), "utf8"));
const I = J("busqueda/indice.json");
BQ.fijarNombres(I.n || []);
const R = BQ.preparar(I);
const refs = (q, n) => BQ.versos(R, q, {}).res.slice(0, n).map((x) => { const [l, c, v] = R.versos[x.d]; return l + " " + c + ":" + v; });
// versos del texto BiEx que dicen «voluntad» (se cuentan en los datos publicados, sin las palabras sin traducir ⟪ ⟫)
const conVoluntad = new Set();
for (const b of J("avance.json").libros) {
  const L = J("libros/" + b.c + ".json");
  for (const [c, vs] of Object.entries(L.caps)) for (const x of vs) if (/voluntad/i.test(String(x.t || "").replace(/⟪[^⟫]*⟫/g, " "))) conVoluntad.add(b.c + " " + c + ":" + x.v);
}
const fallos = [];
const debe = (ok, msg) => { if (!ok) fallos.push(msg); };
const r1 = refs("voluntad", 200);
const hallados = [...conVoluntad].filter((r) => r1.includes(r));
debe(conVoluntad.size >= 20, "el texto BiEx tiene solo " + conVoluntad.size + " versos con «voluntad» (¿cambió la traducción?)");
debe(hallados.length === conVoluntad.size, "«voluntad» halla " + hallados.length + " de " + conVoluntad.size + " versos del texto BiEx; faltan: " + [...conVoluntad].filter((r) => !r1.includes(r)).slice(0, 8).join(", "));
const r2 = refs("nueva voluntad", 8);
for (const r of ["2CO 3:6", "LUK 22:20", "HEB 8:8", "1CO 11:25"]) debe(r2.includes(r), "«nueva voluntad» no trae " + r + " entre los 8 primeros: " + r2.join(", "));
// con otras palabras, «voluntad» y «nueva» se siguen saltando (no cambian el orden de lo demás)
debe(JSON.stringify(refs("la nueva voluntad en mi sangre", 10)) === JSON.stringify(refs("sangre", 10)), "«la nueva voluntad en mi sangre» ya no ordena como «sangre»");
if (fallos.length) { for (const f of fallos) console.error("✗ " + f); process.exit(1); }
console.log("✓ buscador: «voluntad» halla los " + conVoluntad.size + " versos del texto BiEx que la llevan; «nueva voluntad» trae 2 Co 3:6, Lc 22:20, Heb 8:8 y 1 Co 11:25");
