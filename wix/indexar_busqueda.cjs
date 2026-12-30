// Índice de posiciones de los textos públicos. Se regenera al sellar el lector.
// Sin red. El fragmento que se muestra se obtiene del mismo archivo y con el mismo extractor.
"use strict";
const fs = require("node:fs"), path = require("node:path");
const S = require("../busqueda.js").integral;
const base = path.join(__dirname, ".."), datos = path.join(base,"datos");
const salida = path.join(datos,"busqueda","textos");
const leer = (ruta) => JSON.parse(fs.readFileSync(path.join(datos, ruta + ".json"), "utf8"));
const lista = (dir) => fs.readdirSync(path.join(datos,dir)).filter((s) => s.endsWith(".json")).sort().map((s) => s.slice(0,-5));
const guardar = (f, x) => {
  const ruta = path.join(salida, f + ".json"), raw = JSON.stringify(x);
  if (!fs.existsSync(ruta) || fs.readFileSync(ruta,"utf8") !== raw) fs.writeFileSync(ruta,raw);
};
const nombres = {}, mapa = {}, tramos = [], posiciones = new Map(), codigos = new Map(), totales = {};
let pos = 0;
const av = leer("paralelos/libros").libros, nv = leer("avance").libros, ap = leer("apocrifos/catalogo");
const ctx = { nombres, mapa, T: leer("tablas"), ms: leer("manuscritos/testigos").testigos, siglas: leer("lexicos/abrev").k };
for (const [cod,b] of Object.entries(av)) nombres[cod] = b.tl + " [" + b.n + "]";
for (const b of nv) nombres[b.c] = b.t ? b.t + " [" + b.n + "]" : b.n;
for (const g of ap.cats) for (const o of g.obras) nombres[o.c] = [o.tl || o.or, o.es].filter(Boolean).join(" · ");
function indexar(tipo, cod, ruta, cap = 0, archivo = leer(ruta)) {
  const filas = S.filas(tipo,cod,archivo,{ ...ctx, cap });
  if (!filas.length) return;
  const inicio = pos;
  let largos = "";
  for (const fila of filas) {
    const antes = pos;
    for (const [,s] of fila.partes) {
      for (const palabra of S.formas(s)) {
        const prev = posiciones.get(palabra) || 0;
        posiciones.set(palabra, ++pos);
        codigos.set(palabra, (codigos.get(palabra) || "") + S.entero(pos - prev));
      }
      pos++; // impide juntar dos citas o dos ediciones en una búsqueda entre comillas
    }
    largos += S.entero(pos - antes);
  }
  tramos.push([tipo, cod, ruta, cap, inicio, largos]);
  totales[tipo] = (totales[tipo] || 0) + filas.length;
}
const equipos = [], refs = new Set(), rollos = {}, ms = {};
for (const [cod,b] of Object.entries(av)) for (let c = 1; c <= b.caps; c++) {
  const ruta = "paralelos/" + cod + "/" + c, d = leer(ruta);
  for (const [v,x] of Object.entries(d.v)) {
    // Misma correspondencia que espanol() en paralelos.js. Un título no ocupa el verso 1.
    const ref = /^(\d+):(\d+)/.exec(x.n?.e ?? c + ":" + v);
    if (ref) {
      const k = cod + "/" + ref[1] + "/" + ref[2];
      refs.add(k);
      if (+ref[1] !== c || +ref[2] !== +v) mapa[k] = [c,+v];
    }
    for (const q of x.q || []) if (!rollos[q.r]) rollos[q.r] = "#/paralelos/" + cod + "/" + c + "/" + v;
  }
  indexar("par",cod,ruta,c,d);
}
for (const cod of lista("av/jnm")) {
  const ruta = "av/jnm/" + cod, d = leer(ruta);
  if (av[cod]) for (const [c,vs] of Object.entries(d.c)) vs.forEach((s, i) => {
    const k = cod + "/" + c + "/" + (i + 1);
    if (s && !refs.has(k)) mapa[k] = 0;
  });
  indexar(av[cod] ? "av" : "extra",cod,ruta,0,d);
}
for (const {c} of nv) {
  const lectura = leer("libros/" + c), edicion = leer("nv/jnm/" + c);
  // La edición de Jünemann conserva algunos números sin fila propia en BiEx.
  for (const [cap,vs] of Object.entries(edicion.c)) {
    const filas = new Set(lectura.caps[cap].map((x) => x.v)), inverso = new Map();
    for (const [v,ns] of Object.entries(edicion.u?.[cap] || {})) for (const n of ns) inverso.set(n,+v);
    vs.forEach((t,i) => {
      if (t && !filas.has(inverso.get(i+1) || i+1)) mapa[c + "/" + cap + "/" + (i+1)] = 0;
    });
  }
  indexar("nv",c,"libros/" + c,0,lectura);
  indexar("jn",c,"nv/jnm/" + c,0,edicion);
  indexar("gr",c,"analisis/" + c);
  for (const cap of lista("manuscritos/" + c)) {
    const ruta = "manuscritos/" + c + "/" + cap, d = leer(ruta);
    for (const [v,x] of Object.entries(d)) for (const [n] of x.w || []) if (!ms[n]) ms[n] = "#/" + c + "/" + cap + "/l/" + v + "/m";
    indexar("ms",c,ruta,+cap,d);
  }
}
for (const c of lista("apocrifos/textos")) indexar("apo",c,"apocrifos/textos/" + c);
for (const f of lista("lexicos").filter((f) => /^l\d+$/.test(f))) indexar("dic","","lexicos/" + f);
for (const f of lista("paralelos/strong_av")) indexar("h","","paralelos/strong_av/" + f);
for (const [tipo, ruta] of Object.entries({g:"strong_nv", cat:"apocrifos/catalogo", q:"fuente_q", est:"estudios", cro:"cronologia", fuentes:"paralelos/fuentes", ayuda:"busqueda/ayuda"})) indexar(tipo,"",ruta);
for (const [key, x] of Object.entries(leer("paralelos/rollos"))) equipos.push([[key,x.s].filter(Boolean).join(" · "), rollos[key] || "#/paralelos", "Rollos", [key, x.s, x.l].join(" · ")]);
ctx.ms.forEach((x,i) => equipos.push([x.n, ms[i] || "#/libros", "Manuscritos", [x.id, x.s, x.n, x.f, x.co, x.in, x.tipo].join(" · ")]));
const app = fs.readFileSync(path.join(base,"app.js"),"utf8");
function bloque(nom) {
  const i = app.indexOf("const " + nom + " = ["), j = app.indexOf(nom === "RANKING" ? "]];" : "\n  ];",i);
  if (i < 0 || j < 0) throw Error(nom);
  return app.slice(i,j).split("\n").slice(1);
}
const campo = (s, k) => {
  s = s.replace(/"([a-z]+)":/g, '$1:');
  const x = s.match(new RegExp("\\b" + k + ': (?:\\(\\) => )?("(?:[^"\\\\]|\\\\.)*")'));
  return x ? JSON.parse(x[1]) : "";
};
for (const k of ["ATLAS_LUGARES","FARO_TIPS","PASOS_GUIA","PLANES"]) {
  let i = 0;
  for (const l of bloque(k)) {
    if (!l.trim().startsWith("{")) continue;
    const c = (key) => campo(l,key);
    const [nombre, ruta, tag, tx] = k === "ATLAS_LUGARES" ? [c("n") + " [" + c("tr") + "]","#/mapa/" + c("id"),"Atlas",c("reg") + " · " + c("desc")] :
      k === "FARO_TIPS" ? [c("t"), "#/" + (({lectura:"libros",analisis:"analizar",ui:"libros",arbol:"escudrina/arbol",ajedrez:"escudrina/ajedrez",repaso:"raices/repaso",juntos:"escudrina",coloso:"escudrina/coloso"})[c("sec")] || c("sec")), "Ayuda del lector", c("d")] :
      k === "PASOS_GUIA" ? [c("t"), "#/guia/" + i, "Guía del lector", c("d")] : [c("t"),"#/planes/" + c("id"),"Planes de lectura",c("d")];
    if (!nombre) throw Error("Sin título en " + k);
    equipos.push([nombre,ruta,tag,nombre + " · " + tx]); i++;
  }
}
for (const l of bloque("RANKING")) {
  if (!/^\s*\[\d+,/.test(l)) continue;
  const a = [...l.matchAll(/"(?:[^"\\]|\\.)*"/g)].map((m) => JSON.parse(m[0])).filter(Boolean);
  equipos.push([a[0],"#/ranking","Ranking de traducciones",a.join(" · ")]);
}
const html = JSON.parse(fs.readFileSync(0,"utf8"));
const librosAV = leer("paralelos/libros"), dh = leer("paralelos/dh/friedman"), testigo = leer("manuscritos/vaticano");
for (const tx of Object.values(librosAV.criterios)) equipos.push(["Orden de los libros","#/paralelos","Antigua Voluntad",tx]);
equipos.push(["Hipótesis documental","#/paralelos/GEN/1","Fuentes del Pentateuco",[dh.autor,dh.obra,dh.division,...Object.values(dh.fuentes)].join(" · ")]);
equipos.push([testigo.codice,"#/JHN/1/l/1/m","Manuscritos",testigo.codice + " · " + testigo.fuentes]);
equipos.push(...html);
fs.mkdirSync(salida,{recursive:true});
guardar("guias",equipos);
indexar("guias","","busqueda/textos/guias",0,equipos);
const puntuacion = leer("puntuacion");
for (const {c} of nv) {
  indexar("punt",c,"puntuacion",0,puntuacion);
  indexar("notas",c,"libros/" + c);
}
for (const c of Object.keys(av)) indexar("entrada",c,"paralelos/libros",0,librosAV);
for (const f of lista("paralelos/griego")) indexar("lxx","","paralelos/griego/" + f);
const partes = Array.from({length:112}, () => Object.create(null));
for (const [w, delta] of codigos) {
  const ra = S.raiz(w), p = partes[S.parte(ra)];
  (p[ra] ||= []).push(w.startsWith(ra) ? w.slice(ra.length) : "!" + w, delta);
}
// La versión del mapa comprueba la estructura. La de cada parte también cubre
// cambios de palabras que no modifican el número de posiciones de una fila.
const huella = (dato) => require("node:crypto").createHash("sha256").update(JSON.stringify(dato)).digest("hex").slice(0,16);
const version = "p1-" + huella(tramos), versiones = partes.map(huella);
for (let i = 0; i < partes.length; i++) guardar(i,[versiones[i],partes[i]]);
guardar("mapa",{version,versiones,nombres,mapa,tramos,totales});
console.log("Búsqueda · posiciones",pos,"formas",codigos.size,"registros",JSON.stringify(totales));
