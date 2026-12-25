// Una cuenta simulada con mucho avance (nivel 60, todos los capítulos con marcas, 60 días de historia, árbol de 41 personas): las secciones
// pesan más que con la cuenta mínima de las pruebas. Las formas son las que lee la página; los datos, inventados.
const fs = require("fs"), B = require("./base"), { M, E, ids } = B;
const AV = JSON.parse(fs.readFileSync(B.RAIZ + "/datos/avance.json")), cf = {}; let total = 0; const H = [0, 0, 0, 0, 0];
for (const b of AV.libros) for (const c of b.caps || []) { let s = ""; for (let v = 0; v < c.total; v++) { const x = (v * 7 + c.c) % 11 === 0 ? 1 : 2; s += x; H[x]++; total++; } cf[b.c + "." + c.c] = s; }
const D = 864e5, f = (n) => new Date(Date.now() - n * D).toISOString().slice(0, 10);
const Y = M.YO_BASE; Object.assign(Y, { xp: 1840500, xpNivel: 41200, xpSig: 72000, nivel: 60, nv: 60, rangoNombre: "Sembrador", dr: 1840.5, pers: 41, persViva: 41, persMejor: 52, desc: 3, vt: 9200, vc: 7957, vs: 9200, renMed: 1, asegurado: true, tz: "America/Bogota", emb: { l: "α", c: 2 },
  hoy: { f: f(0), versos: 64, v: 64, cc: 2, ccL: ["MAT.5", "MRK.2"], c: 2, xp: 5400, ms: 2.4e6, mr: 2.6e6, k: 3, caps: 4, aciertos: 5, libros: ["MAT", "MRK"], pend: [] },
  mis: [["versos", 40, 40], ["capitulo", 2, 2], ["repaso", 30, 12], ["preguntas", 5, 3], ["minutos", 30, 21]].map(([tipo, meta, prog]) => ({ tipo, meta, prog, hecha: prog >= meta, xp: 400, dr: 4 })),
  piedras: [3, 1, 2, 0, 1, 4, 1, 0, 2, 1, 1, 1], lauros: { doce: false, trenzado: 3, libros: ["MRK", "PHM"], lecturas: [{ n: 1, f: Date.now() - 9 * D }] }, lauroP: 0.21,
  lk: { k: 1, faltan: H[1], total, h: H }, frag: { n: 224, c: 34, meta: 70, pf: 9, pd: 4, pz: 30, za: 0 }, lugar: { pais: "CO", ciudad: "Bogotá", region: "Bogotá", cont: "SA" },
  avisos: Array.from({ length: 24 }, (_, i) => ({ t: Date.now() - (i + 1) * 5400e3, k: ["verso", "nivel", "mision", "adelantaste"][i % 4], a: "Ana", n: i + 1, xp: 120, dr: 2 })), comp: null, invi: { unidos: 9, leyeron: 6, conf: 5 } });
delete Y.liga;
const gente = Array.from({ length: 41 }, (_, i) => { const k = i < 9 ? 1 : i < 23 ? 2 : 3, p = k === 1 ? "abc123" : k === 2 ? "n" + (i - 9) % 9 : "n" + (9 + (i - 23) % 14); return { c: "n" + i, p, k, a: "Persona " + (i + 1), ok: i % 3 ? 1 : 0, d: k < 3 ? 3 : 0, h: k < 3 ? 2 : 0, nv: 3 + i % 20, f: f(i), pa: "CO" }; });
const hist = Array.from({ length: 60 }, (_, i) => ({ f: f(60 - i), xp: 3000 + (i * 911) % 5000, v: 30 + (i * 37) % 90, m: 20 + (i * 13) % 50, a: i % 6, c: i % 4, n: i % 9, mi: [["versos", 40, 40, 1], ["capitulo", 1, 1, 1]] }));
const fila = (i, x) => Object.assign({ p: i + 1, a: i === 11 ? Y.apodo : "Lector " + (i + 1), nv: 70 - i, xp: 90000 - i * 1400, e: "α" + (i % 7 + 1), pa: ["CO", "MX", "AR", "ES", "PE"][i % 5], yo: i === 11 }, x);
E.ls = { "biex:jg:cf": JSON.stringify(cf), "biex:jg:insig": JSON.stringify({}) };
E.api = (url) => {
  const p = url.replace(/^.*\/api\/juego/, "").split("?")[0], d = B.api(url);
  if (p === "/yo") return { yo: JSON.parse(JSON.stringify(Y)) };
  if (p === "/poder") { Object.assign(d, { hist, dr: Y.dr, piedras: Y.piedras, nivel: 60 }); Object.assign(d.av, { poder: 7420, tot: 120, inv: ids.slice(0, 40), eq: { cinto: 5, coraza: 5, calzado: 4, escudo: 5, yelmo: 4, espada: 5 } }); for (const i of ids.slice(0, 40)) d.av.pzs[i] = { q: 60, il: 0 }; for (const k in d.av.fr) d.av.fr[k] = { p: 9, n: 4, a: 0, b: 10 }; return d; }
  if (p === "/arbol") return { raiz: { propia: true, a: Y.apodo, d: 41, dc: 27, c: "abc123" }, gens: [[1, 9, 6], [2, 14, 9], [3, 18, 12]], nodos: gente };
  if (p === "/arbol/vivo") return { activos: [], estados: { n1: ["MRK", 40], n4: ["", 600] } };
  if (p === "/liga") return { nv: 2, puesto: 12, xp: 5200, suben: 5, enGrupo: true, lista: Array.from({ length: 30 }, (_, i) => fila(i)) };
  if (p === "/clasificacion") return { lista: Array.from({ length: 50 }, (_, i) => fila(i)), yo: { p: 12 } };
  if (p === "/salas") return { salas: Array.from({ length: 5 }, (_, i) => ({ c: "AB12C" + i, nombre: "Estudio " + (i + 1), lc: "MRK." + (i + 1), anf: "Esteban", emb: "β2", n: 3, conectados: 3 })) };
  if (p === "/presentes") return { total: 24, libros: { MAT: 8, MRK: 9, JHN: 7 }, caps: { "MRK.2": 3 }, lectores: Array.from({ length: 18 }, (_, i) => ({ a: "Lector " + i, e: "β2", nv: 8 + i, l: "MRK." + (i % 16 + 1) })) };
  return d;
};
module.exports = B;
