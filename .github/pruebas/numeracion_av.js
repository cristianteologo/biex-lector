// Numeración de la Antigua Voluntad (L88, 24-dic-2026): en los textos en paralelo, el griego que sale junto a cada verso hebreo es el de ese
// verso. Hasta esa fecha, en 45 capítulos salía el de otro: la edición de Swete no numera como la tabla con que se pasaba a la hebrea, y nada lo
// avisaba, porque todo verso tenía su griego (Mîḵā́h [Miqueas] 5:1 nombra Bēṯ-léḥem [Belén] y llevaba al lado el griego de 4:14).
// La prueba no trae ninguna lista de versos: aprende de los propios datos qué palabra griega suele responder a cada lema hebreo (razón de
// verosimilitud en toda la Antigua Voluntad), puntúa cada verso hebreo con su griego y con el de los demás a 60 versos de distancia, y falla si
// tres o más versos cercanos encajan mucho mejor con el griego que está a la misma distancia: eso es un tramo corrido.
// Uso: node .github/pruebas/numeracion_av.js [carpeta de datos/paralelos]     AUTOPRUEBA=1 corre a propósito cuatro tramos y comprueba que los ve
const fs = require("fs"), path = require("path");
const DIR = process.argv[2] || path.join(__dirname, "..", "..", "datos", "paralelos");
const VENTANA = 60;
// Tramos que la medida señala y se leyeron uno por uno: el griego está bien puesto. Si uno deja de salir, se quita de aquí.
const LEIDOS = {
  "1KI 14": "Codex Vaticanus no trae este relato aquí: su griego está en la adición de 12:24",
  "EXO 24": "versos finales que la digitalización dejó unidos al anterior",
  "LEV 14": "fórmulas repetidas de la purificación",
  "1SA 17": "Codex Vaticanus no trae 17:12–31",
  "DAN 3": "la misma lista de nombres e instrumentos en todo el capítulo",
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

const libros = cargar(DIR), W = pesos(libros); let mal = 0;
const total = [...libros.values()].reduce((n, x) => n + x.length, 0);
if (libros.size !== 39 || total < 23000) { console.log(`✗ solo ${libros.size} libros y ${total} versos: faltan datos en ${DIR}`); process.exit(1); }
const T = tramos(libros, W), vistos = new Set();
for (const t of T) { const k = t.lib + " " + t.a.c; if (LEIDOS[k]) { vistos.add(k); continue; } mal++; console.log("✗ griego corrido · " + di(t)); }
for (const k of Object.keys(LEIDOS)) if (!vistos.has(k)) console.log(`· ${k} ya no sale: se puede quitar de LEIDOS`);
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
