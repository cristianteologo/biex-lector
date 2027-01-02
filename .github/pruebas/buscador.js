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
// Los nombres originales («Ἀnτιόχεια», «Ἀκύlας»…) se hallan también escritos con un teclado común. Si fallan, el índice se quedó atrás de busqueda.js (pasó del 27 al 31-dic-2026): se rehace
for (const [q, r] of [["Aiguptos", "ACT 7:17"], ["Antiocheia", "ACT 11:27"], ["Akúlas", "ROM 16:3"], ["Andréas", "JHN 12:22"]])
  debe(refs(q, 30).includes(r), "«" + q + "» no halla " + r + ": rehacer datos/busqueda/indice.json");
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
  const cat = J("apocrifos/catalogo.json");
  const obras = (k,q = "",literal = false) => S.catalogo(cat,k,q,literal);
  const ap = obras("apo"), gn = obras("gnos");
  debe(gn.total >= 30 && ap.total + gn.total === cat.cats.flatMap((g) => g.obras).length,"colecciones incompletas");
  const codigos = new Set([...ap.libros,...gn.libros]);
  for (const {o,g,texto} of [...ap.fichas,...gn.fichas]) {
    const k = g.k === "gnos" ? "gnos" : "apo";
    debe(obras(k,o.c).fichas.some((x) => x.o.c === o.c),"obra por código " + o.c);
    const tramo = meta.tramos.some(([t,c]) => t === "apo" && c === o.c);
    debe(texto === tramo && texto === !!o.caps,"disponibilidad " + o.c);
    if (!texto) continue;
    const base = J("apocrifos/textos/" + o.c + ".json");
    debe(o.cl.join() === Object.keys(base.caps).join(),"capítulos de " + o.c);
    const filas = S.filas("apo",o.c,base,{nombres:meta.nombres});
    debe(filas.length && filas.every((x) => x.ruta.startsWith("#/apocrifos/" + o.c + "/")),"destino de " + o.c);
  }
  debe(meta.tramos.every(([t,c]) => !["apo","extra"].includes(t) || codigos.has(c)),"texto ausente del catálogo");
  debe(obras("gnos","Evangelio de Tomás").fichas[0]?.o.c === "GTO","título usual");
  debe(!obras("gnos",'"Evangelio de Tomás"').fichas.length,"alias en frase exacta");
  debe(obras("gnos","Nag Hammadi").fichas.length > 10,"manuscritos de la colección");
  debe(obras("apo","Sirácida 1:1").cita?.v === 1 && obras("apo","SIR 0").cita?.cap === 0,"verso y prólogo");
  debe(S.ambitoObras("literatura gnóstica","",false)?.k === "gnos" && !S.ambitoObras("gnósticos","",true),"colección y modo literal");
  debe(S.ambitoObras("amor en los apócrifos","",false)?.q === "amor","texto dentro de una colección");
  const pasajes = await consulta("amor",ap.libros);
  debe(pasajes.obras?.length && Object.keys(pasajes).length === 2 &&
    pasajes.obras.every(([b]) => ap.libros.includes(meta.tramos[b][1])),"mezcla de colecciones");
  // Simular una incorporación solo en memoria. Las fichas sin capítulos no ofrecen pasajes.
  const futuro = {cats:[{k:"gnos",t:"Colección",obras:[{c:"ZZZ",es:"Obra de prueba"}]}]};
  debe(!S.catalogo(futuro,"gnos","",false).libros.length,"ficha sin texto");
  futuro.cats[0].obras[0].cl = [1];
  debe(S.catalogo(futuro,"gnos","",false).libros[0] === "ZZZ","incorporación de texto sin cambiar la selección");

  // Ejecutar el historial real sin navegador, con claves y consultas desechables.
  const fuente = fs.readFileSync(path.join(RAIZ,"app.js"),"utf8");
  const codigo = fuente.slice(fuente.indexOf("  const memoriaConsultas ="),fuente.indexOf("  function inicioBusqueda("));
  let usuario = "", bloqueado = false;
  const datos = new Map(), acceso = (k) => {
    if (bloqueado) throw Error("sin almacenamiento");
    if (!k.startsWith("consultas-biex:")) throw Error("no se debe incluir en el traspaso");
  };
  const iniciar = require("node:vm").runInNewContext(codigo + "\nhistorialBq",{
    conSesionJg:() => !!usuario,store:{get:() => ({inv:usuario})},LIBROS_REF:["EZK","MRK"],
    localStorage:{getItem(k) { acceso(k); return datos.get(k); },setItem(k,v) { acceso(k); datos.set(k,v); },
      removeItem(k) { acceso(k); datos.delete(k); }}
  });
  const hist = iniciar(), alc = {soloLibros:false,libs:new Set(["EZK"]),literal:false,coleccion:""};
  hist.guardar("  ",alc);
  debe(!datos.size,"se guardó una búsqueda vacía");
  for (let i=0;i<25;i++) hist.guardar("consulta " + i,alc);
  hist.guardar("  CONSULTA   24  ",alc);
  const clave = [...datos.keys()][0], lista = () => JSON.parse(datos.get(clave)).lista;
  debe(lista().length === 20 && lista()[1].q === "consulta 23","límite y repetidas");
  hist.guardar("consulta 24",{...alc,soloLibros:true,literal:true});
  debe(lista()[0].libros.join() === "EZK" && lista()[0].literal,"conservar filtros");
  usuario = "prueba1";
  hist.guardar("otra sesión",alc);
  iniciar().guardar("resurrección",{...alc,coleccion:"gnos"});
  debe(datos.size === 2 && lista()[0].literal && JSON.parse([...datos.values()][1]).lista[0].coleccion === "gnos","perfiles separados");
  usuario = "";
  datos.set(clave,JSON.stringify({pausa:true,lista:[]}));
  hist.guardar("ignorar",alc);
  debe(!lista().length,"pausa del historial");
  datos.set(clave,"{");
  hist.guardar("recuperar",alc);
  bloqueado = true;
  hist.guardar("sin espacio",alc);
  debe(lista()[0].q === "recuperar","historial no disponible");
  console.log("✓ historial local, filtros, catálogo y aislamiento de colecciones");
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
