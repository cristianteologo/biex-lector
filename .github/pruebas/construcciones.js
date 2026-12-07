// Prueba CI permanente · L2 #15: búsqueda por construcciones sintácticas
"use strict";
const fs = require("fs"), path = require("path");
const RAIZ = path.resolve(__dirname, "..", "..");
const BQ = require(path.join(RAIZ, "busqueda.js"));
const J = (f) => JSON.parse(fs.readFileSync(path.join(RAIZ, "datos", f), "utf8"));
const T = J("tablas.json"), JHN = J("analisis/JHN.json"), ROM = J("analisis/ROM.json"), fallos = [];
const debe = (ok, msg) => { if (!ok) fallos.push(msg); };
const r1 = BQ.buscarConstruccion(JHN.caps, [{ lema: "ἐν", pos: "PREP" }, { pos: "N", case: "D", maxDist: 2 }], T, { orden: "seguido" });
debe(r1.some((x) => x.cap === 1 && x.v === 1), "«ἐν + dativo» no halló JHN 1:1");
const rDist1 = BQ.buscarConstruccion(JHN.caps, [{ lema: "ἐν", pos: "PREP" }, { pos: "N", case: "D", maxDist: 1 }], T, { orden: "seguido" });
const rDist3 = BQ.buscarConstruccion(JHN.caps, [{ lema: "ἐν", pos: "PREP" }, { pos: "N", case: "D", maxDist: 3 }], T, { orden: "seguido" });
debe(rDist3.length >= rDist1.length && rDist1.length > 0, "dist <= 3 debe cubrir >= dist <= 1");
for (const h of rDist1) if (h.indices[1] - h.indices[0] !== 1) fallos.push("dist 1 violada en JHN " + h.cap + ":" + h.v);
const rPart = BQ.buscarConstruccion(ROM.caps, [{ pos: "T" }, { pos: "V", mood: "P", maxDist: 1 }], T, { orden: "seguido" });
debe(rPart.length >= 10, "artículo + participio en ROM halló muy pocos (" + rPart.length + ")");
const rLibre = BQ.buscarConstruccion(ROM.caps, [{ lema: "πίστις" }, { lema: "θεός", maxDist: 5 }], T, { orden: "cualquiera" });
debe(rLibre.length >= 1, "orden libre πίστις + θεός en ROM vacío");
if (fallos.length) { console.error("✗ construcciones:\n" + fallos.join("\n")); process.exit(1); }
console.log("✓ construcciones sintácticas: ἐν+dativo (" + r1.length + "), dist 1/3 (" + rDist1.length + "/" + rDist3.length + "), art+part (" + rPart.length + "), orden libre (" + rLibre.length + ")");
