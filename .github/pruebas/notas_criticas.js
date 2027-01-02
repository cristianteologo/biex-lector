// Notas críticas de la Nueva Voluntad (BiEx, 31-dic-2026: «la doble morfología hay que documentarla en las notas críticas, que se sepa que eso pasa en
// esos versos» y «siempre toda corrección de erratas debe dejar el registro crítico de esos detalles») · `nc` en datos/libros/<LIB>.json. Se exige que:
// 1) CADA NOTA ES DE SU PALABRA: la palabra que señala existe, está traducida y lleva la forma griega que dice la nota.
// 2) LA DOBLE MORFOLOGÍA ES VERDAD: la forma griega de esa nota sale en la Nueva Voluntad con las dos lecturas que se cuentan.
// 3) SE VE: la marca «nota» junto al verso de dos lecturas, y la nota entera en la ventana del verso y en la ficha de la palabra, con las funciones de app.js.
// 4) LO CORREGIDO NO VUELVE: ningún «yo» sale como «ellos», ninguna afirmación con βλέπετε sale como orden y ninguna de las erratas corregidas reaparece.
// Uso: node .github/pruebas/notas_criticas.js   (necesita acorn; sin navegador ni servidor)
"use strict";
const fs = require("fs"), path = require("path"), acorn = require("acorn");
const R = path.resolve(__dirname, "..", ".."), json = (f) => JSON.parse(fs.readFileSync(path.join(R, f), "utf8"));
let fallos = 0; const mal = (m) => { fallos++; if (fallos <= 40) console.log("✗ " + m); };
const T = json("datos/tablas.json"), libros = fs.readdirSync(path.join(R, "datos/libros")).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));

// las funciones reales de app.js
const app = fs.readFileSync(path.join(R, "app.js"), "utf8"), hacen = ["notasCriticas", "marcaNota"], trozos = {};
(function ver(n) {
  if (!n || typeof n !== "object") return;
  if (Array.isArray(n)) return n.forEach(ver);
  if (n.type === "VariableDeclaration") for (const d of n.declarations) if (hacen.includes(d.id.name)) trozos[d.id.name] = "const " + app.slice(d.start, d.end) + ";";
  if (n.type === "FunctionDeclaration" && hacen.includes(n.id.name)) trozos[n.id.name] = app.slice(n.start, n.end);
  for (const k in n) if (k !== "type") ver(n[k]);
})(acorn.parse(app, { ecmaVersion: "latest", sourceType: "script", allowHashBang: true }).body);
const faltan = hacen.filter((x) => !trozos[x]);
if (faltan.length) { console.log("✗ app.js ya no tiene " + faltan.join(", ") + ": poner al día esta guarda"); process.exit(1); }
const F = new Function("h", hacen.map((x) => trozos[x]).join("\n") + "\nreturn { notasCriticas, marcaNota };")((tag, a, ...x) => ({ clase: a.class, texto: a.text || x.flat().map((y) => (typeof y === "string" ? y : y && y.texto) || "").join("") }));
// dónde se ponen: la marca, en las dos disposiciones de la lectura; la nota, en la ventana del verso y en la ficha de la palabra
for (const [que, rx, veces] of [["la marca junto al texto del verso", /marcaNota\(b, cap, x\)/g, 3], ["la nota en la ventana del verso", /\[fvEs, \.\.\.notasCriticas\(L\)/g, 1], ["la nota en la ficha de la palabra", /notasCriticas\(ctx\.L, ctx\.i\)/g, 1]])
  if ((app.match(rx) || []).length !== veces) mal(`app.js: falta ${que}`);

const ERRATAS = /siguente|tropeza(?!\p{L})|satisfacid|reventa(?!\p{L})|reventan(?!\p{L})|desconcerta(?!\p{L})|\[\]|\(atemático\)|\(confirmado\)/u;
const DOS = new Set(["1CO 1:26"]); // βλέπετε al comienzo de la frase, sin nada que descarte la orden
const equilibrado = (t) => { let c = 0, p = 0; for (const x of t) { if (x === "[") c++; else if (x === "]") c--; else if (x === "(") p++; else if (x === ")") p--; if (c < 0 || p < 0) return false; } return !c && !p; };
const lecturas = new Map(); let versos = 0, notas = 0, dobles = 0, palabras = 0; const pendientes = [];
for (const l of libros) {
  const A = new Map(Object.entries(json("datos/analisis/" + l + ".json").caps).flatMap(([c, vs]) => vs.map(([v, ws]) => [c + ":" + v, ws])));
  for (const [c, vs] of Object.entries(json("datos/libros/" + l + ".json").caps)) for (const x of vs) {
    const ref = `${l} ${c}:${x.v}`, ws = A.get(c + ":" + x.v) || [];
    ws.forEach((w, i) => {
      const g = T.F[w[0]], m = T.M[w[2]], t = (w[3] && T.TR[w[3]]) || ""; palabras++;
      if (!lecturas.has(g)) lecturas.set(g, new Set()); lecturas.get(g).add(m);
      if (!t) return;
      if (/^V.*-1S$/.test(m) && /^(?:se |¡)?\p{L}+(?:ron|ban)(?!\p{L})/u.test(t)) mal(`${ref}: ${g} es «yo» y sale «${t}»`);
      if (g.toLowerCase() === "βλέπετε" && m === "V-PAI-2P" && t.startsWith("¡") && !DOS.has(ref)) mal(`${ref}: ${g} afirma y sale como orden, «${t}»`);
      if (ERRATAS.test(t) || (/-3P$/.test(m) && /estuvieron oculto(?!\p{L})/u.test(t))) mal(`${ref}: volvió una errata ya corregida en ${g}: «${t}»`);
      if (!equilibrado(t)) mal(`${ref}: corchetes o paréntesis sin cerrar en la ficha de ${g}: «${t}»`);
    });
    for (const k of ["t", "o"]) if (x[k] && ERRATAS.test(x[k])) mal(`${ref}: volvió una errata ya corregida en el texto (${k === "t" ? "Textual" : "Lectura"}): «${ERRATAS.exec(x[k])[0]}»`);
    if (!x.nc) continue;
    versos++;
    for (const n of x.nc) {
      notas++; if (n.d) { dobles++; pendientes.push([ref, n]); }
      if (!Array.isArray(n.i) || !n.i.length || !n.t) { mal(`${ref}: nota crítica sin palabra o sin texto`); continue; }
      for (const i of n.i) if (!ws[i] || T.F[ws[i][0]] !== n.g || !ws[i][3]) mal(`${ref}: la nota es de ${n.g} y la palabra ${i + 1} es ${ws[i] ? T.F[ws[i][0]] : "ninguna"}`);
      if (!n.t.includes(n.g) || !/«[^»]+»/.test(n.t) || !/\.$/.test(n.t)) mal(`${ref}: la nota no dice de qué palabra habla o qué traducción llevaba: «${n.t.slice(0, 90)}»`);
      const texto = "Nota crítica. " + n.t;
      if (!F.notasCriticas(x).some((y) => y.texto === texto)) mal(`${ref}: la nota no se ve en la ventana del verso`);
      for (const i of n.i) if (!F.notasCriticas(x, i).some((y) => y.texto === texto)) mal(`${ref}: la nota no se ve en la ficha de ${n.g}`);
    }
    const marca = F.marcaNota({}, +c, x), debe = x.nc.some((n) => n.d);
    if (!!marca !== debe) mal(`${ref}: ${debe ? "falta" : "sobra"} la marca «nota» junto al verso`);
  }
}
// la doble morfología, en los datos: la misma forma sale con otra persona («yo» y «ellos») o con otro modo (afirma y ordena)
for (const [ref, n] of pendientes) {
  const ms = [...(lecturas.get(n.g) || [])], si = n.g === "βλέπετε" ? ms.includes("V-PAI-2P") && ms.includes("V-PAM-2P") : ms.some((m) => /I-1S$/.test(m)) && ms.some((m) => /I-3P$/.test(m));
  if (!si || !/^Doble morfología: /.test(n.t)) mal(`${ref}: ${n.g} no sale con dos lecturas en los datos (${ms.join(", ")})`);
}
if (versos < 150 || dobles < 41) mal(`hay menos notas críticas de las publicadas: ${versos} versos y ${dobles} de doble morfología`);
if (fallos) { console.log(fallos + " fallo(s) en las notas críticas"); process.exit(1); }
console.log(`✓ notas críticas: ${notas} en ${versos} versos, cada una de su palabra y a la vista; ${dobles} de doble morfología, con su marca; ${palabras} palabras sin «yo» por «ellos» ni erratas ya corregidas`);
