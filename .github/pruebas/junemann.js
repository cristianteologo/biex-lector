// L19 (BiEx, 23-dic-2026: «Alinear con nota»; «esa parte se respeta […] y en todo caso dejar la nota crítica acerca del hallazgo, y dejar
// saber como la dejó la UNAM») · guarda de la Nueva Voluntad de Jünemann (datos/nv/jnm).
// La copia digital de la UNAM divide unos versos en dos y sigue contando: durante un mes, 76 versos mostraron el pasaje del anterior y el
// final de cada capítulo no se veía. Aquí se recorre cada verso griego con las funciones reales de app.js y se exige que:
// 1) NADA SE PIERDE NI SE REPITE: cada verso de la UNAM sale en un verso griego y solo en uno.
// 2) CON SU NÚMERO: donde la cuenta es otra, el pasaje lleva a la vista su número de la UNAM, y el capítulo, su nota crítica.
// 3) TODO SE VE: la ventana de alguna perícopa del capítulo enseña cada pasaje, también el último.
// 4) EN SU SITIO: siete pasajes conocidos, comprobados contra el griego, siguen donde deben.
// Uso: node .github/pruebas/junemann.js   (necesita acorn; sin navegador ni servidor)
"use strict";
const fs = require("fs"), path = require("path"), acorn = require("acorn");
const R = path.resolve(__dirname, "..", "..");
const json = (f) => JSON.parse(fs.readFileSync(path.join(R, f), "utf8"));
let fallos = 0; const mal = (m) => { fallos++; console.log("✗ " + m); };

// las funciones reales de la ventana, sacadas de app.js
const app = fs.readFileSync(path.join(R, "app.js"), "utf8"), hacen = ["jnmMovido", "jnmPartes", "notaJnm", "jnmPasaje", "PER_MAX", "INI_PER", "iniciosPericopa", "tramoJnm"], trozos = {};
(function ver(n) {
  if (!n || typeof n !== "object") return;
  if (Array.isArray(n)) return n.forEach(ver);
  if (n.type === "VariableDeclaration") for (const d of n.declarations) if (hacen.includes(d.id.name)) trozos[d.id.name] = "const " + app.slice(d.start, d.end) + ";";
  if (n.type === "FunctionDeclaration" && hacen.includes(n.id.name)) trozos[n.id.name] = app.slice(n.start, n.end);
  for (const k in n) if (k !== "type") ver(n[k]);
})(acorn.parse(app, { ecmaVersion: "latest", sourceType: "script", allowHashBang: true }).body);
const faltan = hacen.filter((x) => !trozos[x]);
if (faltan.length) { console.log("✗ app.js ya no tiene " + faltan.join(", ") + ": poner al día esta guarda"); process.exit(1); }
const F = new Function("h", "notaFuente", hacen.map((x) => trozos[x]).join("\n") + "\nreturn { jnmMovido, jnmPartes, jnmPasaje, iniciosPericopa, tramoJnm };")((tag, a) => ({ tag, clase: a.class, texto: a.text }),
  (t, titulo, et) => [{ clase: "dic-ef-m", texto: titulo }, { clase: "dic-ef-inline", texto: et + t }]);

// versos que Jünemann traduce y el texto griego del lector no trae, y que caen justo entre dos perícopas: hoy no se ven en ninguna ventana.
// Anotados el 23-dic-2026, a la espera de lo que decida BiEx; ninguno más puede sumarse
const ENTRE = new Set(["ACT 15:34", "MAT 17:21", "MAT 23:14", "MRK 9:44", "MRK 11:26"]);
let versos = 0, movidos = 0, capitulos = 0;
const D = {};
for (const f of fs.readdirSync(path.join(R, "datos/nv/jnm")).sort()) {
  const cod = f.slice(0, -5), d = D[cod] = json("datos/nv/jnm/" + f), libro = json("datos/libros/" + cod + ".json").caps;
  for (const cap of Object.keys(d.u || {})) if (!d.n || !d.n[cap] || !/UNAM/.test(d.n[cap])) mal(`${cod} ${cap}: cuenta distinta y sin la nota crítica que diga cómo lo dejó la UNAM`);
  for (const [cap, lista] of Object.entries(libro)) {
    const unam = d.c[cap] || [], fin = Math.max(...lista.map((x) => x.v)), sale = new Map(), visto = new Set();
    if (d.u && d.u[cap]) capitulos++;
    for (let v = 1; v <= fin; v++) for (const [n, t] of F.jnmPartes(d, cap, v)) {
      if (t !== unam[n - 1]) mal(`${cod} ${cap}:${v}: el pasaje no es el verso ${n} de la UNAM`);
      if (sale.has(n)) mal(`${cod} ${cap}: el verso ${n} de la UNAM sale dos veces (${sale.get(n)} y ${v})`);
      sale.set(n, v);
    }
    unam.forEach((t, i) => { if (t) { versos++; if (!sale.has(i + 1)) mal(`${cod} ${cap}: el verso ${i + 1} de la UNAM no sale en ninguno`); } });
    for (const x of lista) {
      const [a, z] = F.tramoJnm(lista, x.v); if (x.v < a || x.v > z) mal(`${cod} ${cap}:${x.v}: queda fuera de su propia perícopa`);
      for (let i = a; i <= z; i++) for (const [n] of F.jnmPartes(d, cap, i)) visto.add(n);
      if (F.jnmMovido(d, cap, x.v)) {
        movidos++; const p = F.jnmPasaje(d, cap, x.v), num = p.filter((y) => y && y.clase === "jnm-u").map((y) => y.texto);
        const deben = F.jnmPartes(d, cap, x.v).map(([n]) => `${cap}:${n} en la UNAM`);
        if (!deben.length || num.join() !== deben.join()) mal(`${cod} ${cap}:${x.v}: falta a la vista el número de la UNAM`);
      }
    }
    unam.forEach((t, i) => { if (t && !visto.has(i + 1) && !ENTRE.has(`${cod} ${cap}:${i + 1}`)) mal(`${cod} ${cap}: el verso ${i + 1} de la UNAM no se ve en la ventana de ninguna perícopa: «${t.slice(0, 60)}»`); });
  }
}
const pasaje = (cod, cap, v) => F.jnmPartes(D[cod], cap, v).map(([n, t]) => n + " " + t).join(" ");
for (const [cod, cap, v, debe] of [["JHN", 6, 51, /^51 Yo soy el pan.* 52 si alguno comiere/], ["JHN", 6, 52, /^53 Contendían, pues,/], ["JHN", 6, 71, /^72 Y decía de Judas/],
  ["JHN", 11, 41, /^41 Alzaron.* 42 Y \S+ alzó los ojos/], ["LUK", 5, 11, /^12 .*barcas/], ["LUK", 13, 35, /^35 He aquí.* 36 Y dígoles/], ["LUK", 17, 27, /^27 comían.*diluvio 28 y perdió a todos\.$/],
  ["LUK", 17, 37, /^37 Y, respondiendo.* 38 Y él díjoles/]]) if (!debe.test(pasaje(cod, cap, v))) mal(`${cod} ${cap}:${v}: no es el pasaje que le toca: «${pasaje(cod, cap, v).slice(0, 90)}»`);
// Toda errata corregida y toda referencia del margen que se sacó del texto lleva su nota crítica junto al verso, en las dos Voluntades (BiEx,
// 31-dic-2026: «siempre toda corrección de erratas debe dejar el registro crítico de esos detalles»): la nota cae en un verso que existe, dice
// qué trae la copia, y se ve. Y ninguna referencia del margen vuelve a quedar dentro del texto («escrito está. Dt. 25,4. No amordazarás»)
let notas = 0; const MARGEN = /(?<![\p{L}])(?:Gn|Gen|Éx|Ex|Lev|Lv|Nm|Dt|Deut|Sl|Sal|Salmo|Prov|Is|Jer|Ez|Dan|Os|Ag|Ml|Mal|Flp|Tim|Cor|R)\.?\s?\d+\s?[,-]/u;
for (const dr of ["av", "nv"]) for (const f of fs.readdirSync(path.join(R, "datos", dr, "jnm")).sort()) {
  const cod = f.slice(0, -5), d = json("datos/" + dr + "/jnm/" + f);
  for (const [cap, vs] of Object.entries(d.c)) vs.forEach((t, i) => { const m = t && MARGEN.exec(t); if (m) mal(`${cod} ${cap}:${i + 1}: quedó una referencia del margen dentro del texto: «${t.slice(Math.max(0, m.index - 20), m.index + 25)}»`); });
  for (const [cap, vs] of Object.entries(d.e || {})) for (const [v, nota] of Object.entries(vs)) {
    notas++;
    if (!(d.c[cap] || [])[v - 1]) { mal(`${cod} ${cap}:${v}: nota crítica de un verso que no está`); continue; }
    if (!/^(La copia digital de la UNAM|Las (?:dos )?copias digitales)/.test(nota) || !/«[^»]+»/.test(nota)) mal(`${cod} ${cap}:${v}: la nota no dice qué trae la copia: «${nota.slice(0, 80)}»`);
    const suyo = Object.entries((d.u || {})[cap] || {}).find(([, ns]) => ns.includes(+v)), ve = F.jnmPasaje(d, cap, suyo ? +suyo[0] : +v);
    if (!ve.some((x) => x && x.clase === "dic-ef-inline" && x.texto === "Nota crítica: " + nota)) mal(`${cod} ${cap}:${v}: la nota crítica no se ve junto a su verso`);
  }
}
if (!((D["1CO"].e || {})[1] || {})[14]) mal("1CO 1:14: «Crispo» está corregido y sin su nota crítica");
if (fallos) { console.log(fallos + " fallos en la edición de Jünemann"); process.exit(1); }
console.log(`✓ Jünemann: los ${versos} versos de la copia de la UNAM salen una sola vez y se ven (menos ${ENTRE.size} que el griego no trae, anotados); ${movidos} van con su número a la vista, en ${capitulos} capítulos con nota crítica; ${notas} versos corregidos llevan la suya`);
