// Numeración de la Antigua Voluntad (L88, 24-dic-2026): en los textos en paralelo, el griego que sale junto a cada verso hebreo es el de ese
// verso. Hasta esa fecha, en 45 capítulos salía el de otro: la edición de Swete no numera como la tabla con que se pasaba a la hebrea, y nada lo
// avisaba, porque todo verso tenía su griego (Mîḵā́h [Miqueas] 5:1 nombra Bēṯ-léḥem [Belén] y llevaba al lado el griego de 4:14).
// La prueba no trae ninguna lista de versos: aprende de los propios datos qué palabra griega suele responder a cada lema hebreo (razón de
// verosimilitud en toda la Antigua Voluntad), puntúa cada verso hebreo con su griego y con el de los demás a 60 versos de distancia, y falla si
// tres o más versos cercanos encajan mucho mejor con el griego que está a la misma distancia: eso es un tramo corrido.
// Desde L91 (24-dic-2026) mira igual el español de Jünemann (1928), en las dos partes: en la Antigua Voluntad, contra el lema hebreo de cada
// verso (salían corridos Salmos 118 y otros 33 capítulos); en la Nueva, contra el griego (YÔḥānā́n [Juan] 6 y 11, Lucas 5 y 17…).
// Uso: node .github/pruebas/numeracion_av.js [carpeta de datos]     AUTOPRUEBA=1 corre a propósito ocho tramos y comprueba que los ve
const fs = require("fs"), path = require("path");
const DATOS = process.argv[2] || path.join(__dirname, "..", "..", "datos"), DIR = path.join(DATOS, "paralelos");
const VENTANA = 60;
// Tramos que la medida señala y se leyeron uno por uno: el griego está bien puesto. Si uno deja de salir, se quita de aquí.
const LEIDOS = {
  "1KI 14": "Codex Vaticanus no trae este relato aquí: su griego está en la adición de 12:24",
  "1CH 1": "Codex Vaticanus no trae 1:11–23: son los mismos nombres que repiten 1:24 y siguientes",
  "JER 33": "la Septuaginta no trae 33:14–26, que repite palabras de 31:35–37 y de otros pasajes",
  "JER 51": "la Septuaginta no trae 51:44–49, que repite palabras de los versos cercanos",
  "LEV 14": "fórmulas repetidas de la purificación",
  "1SA 17": "Codex Vaticanus no trae 17:12–31",
  "DAN 3": "la misma lista de nombres e instrumentos en todo el capítulo",
};
const LEIDOS_ESP = {
  "DAN 3": "Jünemann traduce el griego antiguo de Daniel, con las mismas fórmulas en todo el capítulo",
  "DAN 4": "ídem", "DAN 5": "ídem",
  "PRO 16": "la Septuaginta da 16:6–8 en 15:27–29 y pone aquí otros proverbios; Jünemann la sigue",
};
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ς/g, "σ").replace(/[^\p{L}\p{N}_]/gu, "");
const ids = new Map(), id = (x) => { let n = ids.get(x); if (n === undefined) ids.set(x, (n = ids.size)); return n; };

function cargar(dir) {
  const libros = new Map();
  for (const lib of fs.readdirSync(dir).filter((d) => /^[1-3]?[A-Z]{2,3}$/.test(d)).sort()) {
    const vs = [];
    for (const f of fs.readdirSync(path.join(dir, lib)).filter((x) => /^\d+\.json$/.test(x)).sort((a, b) => parseInt(a) - parseInt(b))) {
      const j = JSON.parse(fs.readFileSync(path.join(dir, lib, f), "utf8"));
      for (const [v, V] of Object.entries(j.v)) {
        const H = new Set(), G = new Set(), va = [];
        for (const t of V.tm || []) for (const m of String(t[1]).match(/\d+/g) || []) H.add(id("h" + m));
        for (const b of V.lxx || []) if (b.ver) va.push(b.ver); // «el griego de este pasaje va con el verso…»
        for (const b of V.lxx || []) for (const t of b.p || []) { const k = norm(t[0]); if (k.length >= 3) G.add(id("g" + [...k].slice(0, 5).join(""))); }
        vs.push({ c: j.c, v: +v, H: [...H], G, va });
      }
    }
    // lo que se ve junto a un verso que remite a otro es el griego de ese otro
    const por = new Map(vs.map((x) => [x.c + ":" + x.v, x]));
    for (const x of vs) x.ve = x.va.length ? new Set([...x.G, ...x.va.flatMap((k) => [...((por.get(k) || {}).G || [])])]) : null;
    libros.set(lib, vs);
  }
  return libros;
}
// h → Map(g → peso) con los pares que aparecen juntos mucho más de lo que tocaría por aleatoriedad
function pesos(libros) {
  const ch = new Map(), cg = new Map(), par = new Map(), mas = (m, k) => m.set(k, (m.get(k) || 0) + 1); let N = 0;
  for (const vs of libros.values()) for (const x of vs) {
    if (!x.H.length || !x.G.size) continue;
    N++; for (const g of x.G) mas(cg, g);
    for (const h of x.H) { mas(ch, h); let m = par.get(h); if (!m) par.set(h, (m = new Map())); for (const g of x.G) mas(m, g); }
  }
  const ll = (k, n, p) => (p > 0 && p < 1 ? k * Math.log(p) + (n - k) * Math.log(1 - p) : 0), W = new Map();
  for (const [h, m] of par) for (const [g, k] of m) {
    const a = ch.get(h), b = cg.get(g);
    if (k < 3 || k * N <= 1.5 * a * b) continue;
    const p = b / N, p1 = k / a, p2 = N > a ? (b - k) / (N - a) : 0;
    if (2 * (ll(k, a, p1) + ll(b - k, N - a, p2) - ll(k, a, p) - ll(b - k, N - a, p)) <= 12) continue;
    let w = W.get(h); if (!w) W.set(h, (w = new Map())); w.set(g, Math.min(6, Math.log((k * N) / (a * b))));
  }
  return W;
}
function puntos(W, x, y) {
  if (!x || !y || !x.H.length || !y.G.size) return 0;
  const mejor = new Map();
  for (const h of x.H) {
    const w = W.get(h); if (!w) continue;
    const ve = (g) => { const p = w.get(g); if (p && p > (mejor.get(g) || 0)) mejor.set(g, p); };
    if (y.G.size < w.size) { for (const g of y.G) ve(g); } else for (const g of w.keys()) if (y.G.has(g)) ve(g);
  }
  let s = 0; for (const p of mejor.values()) s += p;
  return s / Math.sqrt(y.G.size * x.H.length);
}
function tramos(libros, W, solo) {
  const out = [];
  for (const [lib, vs] of libros) {
    if (solo && !solo.has(lib)) continue;
    const propio = vs.map((x) => puntos(W, x, x.ve ? { H: x.H, G: x.ve } : x)), dist = new Map();
    vs.forEach((x, i) => {
      const c = [];
      for (let s = -VENTANA; s <= VENTANA; s++) { if (!s || !vs[i + s]) continue; const p = puntos(W, x, vs[i + s]); if (p > 1 && p > propio[i] + 0.5) c.push([p, s]); }
      c.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
      for (const [, s] of c.slice(0, 4)) (dist.get(s) || dist.set(s, []).get(s)).push(i);
    });
    for (const [s, ix] of dist) {
      let g = [ix[0]];
      for (const i of [...ix.slice(1), 1e9]) {
        if (i - g[g.length - 1] <= 3) { g.push(i); continue; }
        if (g.length >= 3) {
          const a = g[0], z = g[g.length - 1], m = z - a + 1; let A = 0, B = 0;
          for (let j = a; j <= z; j++) { A += propio[j]; B += puntos(W, vs[j], vs[j + s]); }
          if (B / m > 1.3 && B > A * 1.35) out.push({ lib, a: vs[a], z: vs[z], s, n: g.length, m, A: A / m, B: B / m });
        }
        g = [i];
      }
    }
  }
  return out.sort((x, y) => y.n - x.n);
}
const di = (t) => `${t.lib} ${t.a.c}:${t.a.v}–${t.z.c}:${t.z.v}: ${t.n} de ${t.m} versos encajan con el griego que está ${Math.abs(t.s)} ${t.s < 0 ? "antes" : "después"} (${t.A.toFixed(2)} → ${t.B.toFixed(2)})`;

// el español de Jünemann junto a cada verso: en la Antigua Voluntad, por el lema hebreo; en la Nueva, por el griego
const leer = (...p) => JSON.parse(fs.readFileSync(path.join(DATOS, ...p), "utf8"));
const raices = (t) => new Set((t || "").split(/\s+/).map(norm).filter((k) => k.length >= 4).map((k) => id("e" + [...k].slice(0, 5).join(""))));
function espanolAV(libros) {
  const out = new Map();
  for (const lib of libros.keys()) {
    const { c: J, u: U = {}, n: N = {} } = leer("av", "jnm", lib + ".json"), vs = [];
    for (const [c, m] of Object.entries(U)) for (const [v, de] of Object.entries(m)) if (!(J[c] || [])[v - 1] || !de.length || !/UNAM/.test(N[c] || "")) sinNota.push(`${lib} ${c}:${v}: numerado de otra manera que la UNAM y sin su número o su nota crítica`);
    for (const f of fs.readdirSync(path.join(DIR, lib)).filter((x) => /^\d+\.json$/.test(x)).sort((a, b) => parseInt(a) - parseInt(b))) {
      const j = leer("paralelos", lib, f);
      for (const [v, V] of Object.entries(j.v)) {
        const e = V.n && V.n.e != null ? V.n.e : j.c + ":" + v, m = /^(\d+):(\d+)/.exec(e), H = new Set();
        for (const t of V.tm || []) for (const k of String(t[1]).match(/\d+/g) || []) H.add(id("h" + k));
        vs.push({ c: j.c, v: +v, H: [...H], G: raices(m && (J[m[1]] || [])[m[2] - 1]), va: [], ve: null });
      }
    }
    out.set(lib, vs);
  }
  return out;
}
function espanolNV() {
  const out = new Map();
  for (const f of fs.readdirSync(path.join(DATOS, "analisis")).filter((x) => /^[1-3]?[A-Z]{2,3}\.json$/.test(x)).sort()) {
    const j = leer("analisis", f), { c: J, u: U = {} } = leer("nv", "jnm", f), vs = []; // u: qué números de la UNAM forman el verso (junemann.js lo vigila)
    for (const [c, V] of Object.entries(j.caps)) for (const [v, ws] of V) vs.push({ c: +c, v, H: [...new Set(ws.map((w) => id("l" + w[1])))], G: raices((((U[c] || {})[v]) || [v]).map((n) => (J[c] || [])[n - 1] || "").join(" ")), va: [], ve: null });
    out.set(j.c, vs);
  }
  return out;
}
const sinNota = [];
const libros = cargar(DIR), W = pesos(libros); let mal = 0;
const total = [...libros.values()].reduce((n, x) => n + x.length, 0);
if (libros.size !== 39 || total < 23000) { console.log(`✗ solo ${libros.size} libros y ${total} versos: faltan datos en ${DIR}`); process.exit(1); }
const T = tramos(libros, W), vistos = new Set();
for (const t of T) { const k = t.lib + " " + t.a.c; if (LEIDOS[k]) { vistos.add(k); continue; } mal++; console.log("✗ griego corrido · " + di(t)); }
for (const k of Object.keys(LEIDOS)) if (!vistos.has(k)) console.log(`· ${k} ya no sale: se puede quitar de LEIDOS`);
const ESP = [["la Antigua Voluntad", espanolAV(libros), 39, 23000, [["PSA", 118, 20, 28, 1], ["1KI", 22, 43, 53, 1]]], ["la Nueva Voluntad", espanolNV(), 27, 7900, [["JHN", 6, 51, 71, -1], ["LUK", 5, 11, 39, -1]]]];
for (const [donde, L, nl, nv, corridos] of ESP) {
  const n = [...L.values()].reduce((k, x) => k + x.length, 0), P = pesos(L); let m = 0;
  if (L.size !== nl || n < nv) { mal++; console.log(`✗ español de Jünemann en ${donde}: solo ${L.size} libros y ${n} versos`); continue; }
  for (const t of tramos(L, P)) { if (LEIDOS_ESP[t.lib + " " + t.a.c]) continue; m++; console.log(`✗ español corrido · ${di(t).replace("griego", "español")}`); }
  mal += m;
  if (process.env.AUTOPRUEBA) for (const [lib, c, a, z, s] of corridos) {
    const vs = L.get(lib), copia = vs.map((x) => ({ ...x }));
    copia.forEach((x, i) => { if (x.c === c && x.v >= a && x.v <= z && vs[i + s]) x.G = vs[i + s].G; });
    const r = tramos(new Map([[lib, copia]]), P).some((t) => t.a.c === c || t.z.c === c); if (!r) mal++;
    console.log(`${r ? "✓" : "✗"} autoprueba: español de ${lib} ${c} corrido ${s} ${r ? "se ve" : "NO se ve"}`);
  }
  if (!m) console.log(`✓ español de Jünemann en ${donde}: ${n} versos, cada uno con el suyo`);
}
for (const x of sinNota) { mal++; console.log("✗ " + x); }
if (process.env.AUTOPRUEBA) {
  for (const [lib, c, a, z, s] of [["MIC", 5, 1, 14, -1], ["ISA", 9, 1, 20, -1], ["JOL", 4, 1, 21, -5], ["2CH", 27, 1, 9, 1]]) {
    const vs = libros.get(lib), copia = vs.map((x) => ({ ...x }));
    copia.forEach((x, i) => { if (x.c === c && x.v >= a && x.v <= z && vs[i + s]) { x.G = vs[i + s].G; x.ve = null; } });
    const r = tramos(new Map([[lib, copia]]), W).some((t) => t.a.c === c || t.z.c === c);
    if (!r) mal++;
    console.log(`${r ? "✓" : "✗"} autoprueba: ${lib} ${c} corrido ${s} ${r ? "se ve" : "NO se ve"}`);
  }
}
console.log(`${mal ? "✗" : "✓"} ${total} versos de 39 libros · ${mal ? mal + " fallo(s)" : "cada verso hebreo con su griego"} · ${T.length - 0} tramo(s) señalados, ${vistos.size} capítulo(s) ya leídos`);
process.exit(mal ? 1 : 0);
