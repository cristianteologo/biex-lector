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

// Control cruzado del índice distribuido, las fuentes publicadas y las rutas de lectura.
async function verificarBusqueda() {
  const S = BQ.integral, av = S.libros(J("paralelos/libros.json").libros);
  const meta = J("busqueda/textos/mapa.json"), conceptos = J("busqueda/conceptos.json");
  const leer = async (s) => J(s+".json");
  let turno = 0;
  const motor = S.motor(leer);
  const consulta = async (q, libros, literal = false, servicio = motor) => {
    const plan = S.plan(q,literal,conceptos);
    const r = await servicio.buscar({plan,libros,turno:++turno});
    debe(!r.fallos.length, "particiones incompletas al buscar " + q);
    return {plan,...r.resultados};
  };
  debe(av.length === 39, "faltan libros de la Antigua Voluntad");
  for (const b of av) {
    for (const q of [b.n,b.he,b.t,b.c]) debe(S.referencia(q,av)?.b.c === b.c, b.c + " por " + q);
    for (let c = 1; c <= b.caps; c++) {
      const ref = S.referencia(b.n + " " + c,av);
      debe(!ref?.erronea && ref?.cap === c && ref?.b.c === b.c, "capítulo de " + b.n + " " + c);
      debe(meta.tramos.some((x) => x[0] === "par" && x[1] === b.c && x[3] === c), "falta paralelo " + b.c + c);
    }
    debe(meta.tramos.some((x) => x[0] === "av" && x[1] === b.c), "falta lectura de " + b.c);
  }
  for (const b of J("avance.json").libros) for (const t of ["nv","jn","gr","ms"])
    debe(meta.tramos.some((x) => x[0] === t && x[1] === b.c), "falta " + t + " de " + b.c);
  for (const t of ["apo","cat","g","h","guias","est","cro","q","fuentes","dic","extra","ayuda"])
    debe(meta.totales[t] > 0, "faltan textos de " + t);
  debe(meta.totales.punt === Object.keys(J("puntuacion.json").entradas).length, "aparato de puntuación incompleto");
  debe(meta.totales.entrada === av.length && meta.totales.notas && meta.totales.lxx, "introducciones, notas o léxico incompletos");
  for (let i = 0; i < 112; i++) debe(J("busqueda/textos/"+i+".json")[0] === meta.versiones[i], "versión de la partición " + i);
  for (const q of ["Ezequiel","YEHEZQEL","Ezeqiel","Ez. 37:1","Ezequiel capítulo 37 verso 1"]) {
    const ref = S.referencia(q,av);
    debe(ref?.b.c === "EZK" && ref.b.caps === 48 && !ref.erronea && (!q.includes("37") || ref.cap === 37 && ref.v === 1), q);
  }
  debe(S.referencia("Ezequiel 49:1",av)?.erronea && S.referencia("Ez 37:4-2",av)?.erronea, "cita imposible");
  debe(String(meta.mapa["PSA/3/1"]) === "3,2", "correspondencia del Salmo 3");
  debe(S.formas("todoⁿ")[0] === "todo" && S.marcador(S.plan("todo",true))("todoⁿ") === 3, "indicador morfológico");
  debe(!S.referencia("Salmo 151",av).erronea && !S.referencia("Malaquías 4",av).erronea, "capítulos con otra numeración");
  const ctx = {nombres:meta.nombres,mapa:meta.mapa};
  const carta = S.filas("extra","BAR",J("av/jnm/BAR.json"),ctx).filter((x) => x.cap === 6);
  debe(carta.length && carta.every((x) => x.ruta === "#/apocrifos/LJE/1"), "la Carta se cataloga por separado");
  debe(J("busqueda/textos/guias.json").every(([t]) => t && !/\b(null|undefined)\b/.test(t)), "título incompleto en las guías");
  for (const b of J("avance.json").libros) {
    const caps = J("libros/" + b.c + ".json").caps;
    for (const f of S.filas("jn",b.c,J("nv/jnm/" + b.c + ".json"),ctx)) {
      const [,cod,c,,v] = f.ruta.split("/");
      debe(cod === b.c && caps[c] && (!v || caps[c].some((x) => x.v === +v)), "cita fuera de la numeración publicada " + f.ruta);
    }
  }
  const ruta = "#/paralelos/LEV/19/28";
  for (const q of ["tatuajes","¿Qué dice la Biblia sobre los tatuajes?","marcas en la piel","tatuarme"]) {
    const plan = S.plan(q,false,conceptos), g = plan.guias[0];
    debe(g?.cod === "LEV" && g.c === 19 && g.v === 28, "pista de " + q);
    const puntuar = S.marcador(plan,g?.indicios);
    debe(puntuar("señales") === 1 && puntuar("impresas") === 1 && !puntuar("muerto"), "marca temática de " + q);
  }
  debe(!S.plan("tatuajes",true,conceptos).guias.length, "se expandió la búsqueda literal");
  for (const [q,k,enlace] of [['"señales impresas"',"av",ruta],["קַעֲקַע","av",ruta],["λόγος","nv","#/JHN/1/a/1"],["falacia del hombre de paja","estudios","#/falacias/f2"]]) {
    const r = await consulta(q), indices = (r[k] || []).slice(0,8);
    const xs = await motor.leer({indices,plan:r.plan});
    debe(xs.some((x) => x.ruta === enlace && x.extracto && S.formas(x.extracto).some(S.marcador(r.plan))), "texto, marca y enlace de " + q);
  }
  const huesos = await consulta("huesos secos",["EZK"]);
  debe(huesos.av?.length && huesos.av.every(([b]) => meta.tramos[b][1] === "EZK") && !huesos.nv, "filtro de libro");
  debe(!(await consulta('"impresas señales"')).av, "frase en orden inverso");
  const todas = await consulta("amor");
  for (const k of ["av","nv","estudios","obras","lexico","guias"]) debe(todas[k]?.length,"sin resultados en " + k);
  let falla = true;
  const parcial = S.motor(async (s) => {
    if (falla && /textos\/\d+$/.test(s)) { falla = false; throw Error("sin conexión"); }
    return leer(s);
  });
  const plan = S.plan("señales",true);
  debe((await parcial.buscar({plan,turno:++turno})).fallos.length === 1,"fallo de red silencioso");
  debe((await consulta("señales",null,true,parcial)).av?.length,"reintento sin recargar");
  const estudio = BQ.armarEstudio(R,"tatuajes",{libros:J("avance.json").libros});
  const cita = J("av/jnm/LEV.json").c[19][27];
  estudio.complementos = [{t:meta.nombres.LEV + " 19:28",fuente:"Jünemann",texto:cita,motivo:"Por concepto · Marcas en el cuerpo"}];
  const cuaderno = BQ.exportarEstudioTexto(estudio);
  debe(!cuaderno.includes(" 0 versos") && cuaderno.includes("19:28 · Jünemann") &&
    cuaderno.includes("«" + cita + "»") && cuaderno.includes("Por concepto"),"el cuaderno separa la relación de la cita");
  const incompatible = S.motor(async (s) => /textos\/\d+$/.test(s) ? ["anterior",{}] : leer(s));
  debe((await incompatible.buscar({plan,turno:++turno})).fallos.length === 1,"mezcla de versiones del índice");
  const anterior = motor.buscar({plan,turno:++turno});
  await motor.cancelar({turno:++turno}).catch(() => debe(false,"cancelar sin hilo auxiliar"));
  debe((await anterior).cancelado,"una consulta obsoleta reemplazaría a la nueva");
  if (fallos.length) throw Error(fallos.join("\n"));
  console.log("✓ búsqueda integral · libros y capítulos, texto original, conceptos, marcado, documentos, filtros, reintentos y cancelación");
}
verificarBusqueda().catch((e) => { console.error(e); process.exitCode = 1; });
