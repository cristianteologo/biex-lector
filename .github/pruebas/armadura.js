// La armadura forjada se ve (BiEx, 22-dic-2026). Del 20 al 22-dic la figura del Árbol salía igual con las seis piezas que con ninguna y
// ninguna prueba lo notó: las sesiones simuladas nombraban tres piezas que no existen («cinta», «peto» y «celada»). Esta vigila que:
//   1) toda sesión simulada de .github/pruebas nombre las seis piezas como el servidor (.github/contrato/servidor.json);
//   2) cada pieza, forjada sola, cambie la figura del Árbol;
//   3) la armadura completa la cambie a fondo, de 280 a 1366 px, en Oscuro y en Pergamino;
//   4) en la ventana de la forja también se vea.
// Compara la figura pintada, no cómo está hecha por dentro: sirve igual si cambia de técnica. Todo simulado: nada va al servidor del juego.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/armadura.js [url]
// Con ESCENA=1 mira la figura en 3D (L73), con la semilla y el reloj fijos para que dos cargas iguales den la misma imagen; sin él, el dibujo que
// queda para los aparatos que no pueden con ella.
// Opcional: SOLO=nombres|igual|piezas|completa|forja  CAPTURAS=carpeta  AUTOPRUEBA=1 (tapa la armadura a propósito y comprueba que la prueba lo ve)
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";
const SOLO = process.env.SOLO || "", CAPTURAS = process.env.CAPTURAS || "", AUTOPRUEBA = !!process.env.AUTOPRUEBA, ESCENA = !!process.env.ESCENA;
if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });

const PIEZAS = [["cinto", "Cinta", "v"], ["coraza", "Peto", "j"], ["calzado", "Calzado", "p"], ["escudo", "Escudo", "c"], ["yelmo", "Celada", "b"], ["espada", "Espada", "r"]];
const NINGUNA = Object.fromEntries(PIEZAS.map(([k]) => [k, 0])), TODAS = Object.fromEntries(PIEZAS.map(([k]) => [k, 4]));
// parte de la figura que debe cambiar, en tanto por uno: la mitad de lo medido el 22-dic-2026 (la pieza que menos se nota, el calzado, 0,2 %; las
// seis, 10 %; en la forja, 4,6 %). Dos cargas iguales no difieren en ningún píxel.
const MINIMO = { pieza: 0.001, completa: 0.05, forja: 0.02 };
const TAMANOS = [[280, 640], [412, 915], [1366, 768]];

// ---------------------------------------------------------------- 1) los nombres de las piezas en las sesiones simuladas
function nombres(fuentes) {
  const reales = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, "../contrato/servidor.json"), "utf8")).nombres);
  const mal = [], faltan = PIEZAS.map(([k]) => k).filter((k) => !reales.has(k));
  if (faltan.length) mal.push("el servidor ya no nombra así estas piezas: " + faltan.join(", ") + " (poner al día PIEZAS, en esta prueba)");
  const buenas = new Set(PIEZAS.map(([k]) => k));
  for (const [archivo, texto] of fuentes) {
    const vistas = new Set();
    for (const m of texto.matchAll(/\beq:\s*\{([^{}]*)\}/g)) for (const k of m[1].matchAll(/([\w-]+)\s*:/g)) vistas.add(k[1]);
    for (const m of texto.matchAll(/\[\s*"([\w-]+)"\s*,\s*"(?:Cinta|Peto|Calzado|Escudo|Celada|Espada)"/g)) vistas.add(m[1]);
    const raras = [...vistas].filter((k) => !buenas.has(k));
    if (raras.length) mal.push(archivo + " nombra piezas que no existen: " + raras.join(", ") + " (son " + [...buenas].join(", ") + ")");
  }
  // los atributos y los grados, igual: con otras claves salen sin su color, y sin «Sin forjar» todo se nombra un grado arriba
  const atr = new Set(PIEZAS.map((q) => q[2]));
  for (const [f, t] of fuentes) {
    for (const m of t.matchAll(/\batrib: \[([\s\S]*?)\]\s*,?\s*\]/g)) for (const k of (m[1] + "]").matchAll(/\["([a-z]+)", "/g)) if (!atr.has(k[1])) mal.push(`${f}: el atributo «${k[1]}» no existe en el servidor (son ${[...atr].join(", ")})`);
    for (const m of t.matchAll(/\bgrados: \["([^"]+)"/g)) if (m[1] !== "Sin forjar") mal.push(`${f}: los grados empiezan en «${m[1]}» y no en «Sin forjar»`);
  }
  return mal;
}
const propias = () => fs.readdirSync(__dirname).filter((f) => /\.m?js$/.test(f) && f !== path.basename(__filename)).map((f) => [f, fs.readFileSync(path.join(__dirname, f), "utf8")]);

// ---------------------------------------------------------------- el juego, simulado, con los nombres y las formas del servidor
const YO = {
  apodo: "LectorPrueba", inv: "abc123", nv: 24, nivel: 24, rangoNombre: "Brote", xp: 1420, xpNivel: 220, xpSig: 600, dr: 1840.5, pers: 12, persMejor: 19, desc: 2, renMed: 1,
  dob: 0, asegurado: true, emb: { l: "α", c: 2 }, vc: 420, vt: 420, hoy: { f: "2026-12-01", v: 14, m: 18, c: 1, xp: 180 }, mis: [], piedras: [], lauros: 1, avisos: [], invi: { unidos: 2, conf: 1 },
};
const poder = (eq) => ({
  dr: 1840.5, piedras: [3, 3, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0],
  av: { poder: 1840, pts: 0, tot: 60, sem: "2026-W48", precioPunto: 60, etapa: 4, ef: { v: 18, c: 20, j: 22, p: 12, r: 24, b: 16 }, fr: {}, eq, acc: {}, inv: [] },
  def: {
    ptsNivel: 3, fruto: [], ranuras: ["aura", "manto", "corona", "sello"], acc: [], uso: [], piezas: PIEZAS,
    atrib: [["v", "Veracidad", "Más experiencia"], ["c", "Confiabilidad", "Más dracmas"], ["j", "Justicia", "Más pruebas"], ["p", "Placidez", "Más bonos"], ["r", "Dicho", "Más repasos"], ["b", "Salvífico", "Más cosecha"]],
    grados: ["Sin forjar", "Lino", "Bronce", "Plata", "Oro", "Bloque precioso"],
    forja: [null, { dr: 40, cantos: 0 }, { dr: 90, cantos: 0 }, { dr: 160, cantos: 1 }, { dr: 260, cantos: 2 }, { dr: 400, cantos: 3 }],
  },
});
function juego(url, estado) {
  const p = url.replace(/^.*\/api\/juego/, "").split("?")[0];
  if (p === "/config") return { abierto: true, orden: ["MAT", "MRK", "LUK", "JHN", "ACT", "ROM"], micro: { 2: 15, 3: 5 }, rangos: [{ id: 1, n: "Semilla" }, { id: 2, n: "Brote" }] };
  if (p === "/yo") return { yo: Object.assign({}, YO, { ts: Date.now() }) };
  if (p === "/poder") return poder(estado.eq);
  if (p === "/tienda/comprar") { estado.eq = Object.assign({}, estado.eq, { escudo: estado.eq.escudo + 1 }); return { ok: true, av: poder(estado.eq).av, yo: YO }; }
  if (p === "/arbol") return { raiz: { propia: true, a: "LectorPrueba", d: 0, dc: 0, c: "abc123" }, gens: [], nodos: [] };
  if (p === "/arbol/vivo") return { activos: [] };
  return { ok: true };
}
async function abrir(b, [w, h], tema, eq) {
  const estado = { eq: Object.assign({}, eq) };
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, bypassCSP: true, isMobile: w < 500, hasTouch: w < 500, reducedMotion: "reduce" });
  await ctx.route("**/api/juego/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(juego(r.request().url(), estado)) }));
  await ctx.addInitScript(([yo, tema, escena]) => {
    if (escena) window.__biexSer3D = "fija";
    try {
      const pon = (k, v) => localStorage.setItem("biex:" + k, JSON.stringify(v));
      localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:jg:guia", "1");
      pon("jg:t", "tok-prueba-123"); pon("jg:yo", yo); pon("dsl2", { t: Date.now(), k: 9, an: Date.now() }); pon("tema", tema);
    } catch (e) { /* nada */ }
  }, [YO, tema, ESCENA]);
  const p = await ctx.newPage(), errores = []; p.on("pageerror", (e) => errores.push(e.message));
  await p.goto(URL + "#/escudrina/arbol", { waitUntil: "domcontentloaded" });
  await p.waitForSelector("#jg-ser-interior .ser-in", { timeout: 60000 });
  await p.evaluate((t) => { document.documentElement.dataset.theme = t; return document.fonts && document.fonts.ready; }, tema === "claro" ? "light" : "dark");
  // autoprueba: una figura fija encima de todo, como la que tapó la armadura
  if (AUTOPRUEBA) await p.addStyleTag({ content: ".ser-in::after{content:\"\";position:absolute;inset:0;z-index:99;background:#c9b48a}" });
  return { p, errores, cerrar: () => ctx.close() };
}

// ---------------------------------------------------------------- comparar dos figuras
const cuanto = (p, A, B) => p.evaluate(async ([a, b]) => {
  const leer = async (d) => { const i = new Image(); i.src = "data:image/png;base64," + d; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d"); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
  const u = await leer(a), v = await leer(b); if (u.width !== v.width || u.height !== v.height) return 1;
  let n = 0; for (let i = 0; i < u.data.length; i += 4) if (Math.abs(u.data[i] - v.data[i]) + Math.abs(u.data[i + 1] - v.data[i + 1]) + Math.abs(u.data[i + 2] - v.data[i + 2]) > 36) n++;
  return n / (u.data.length / 4);
}, [A.toString("base64"), B.toString("base64")]);
// la figura, quieta: dos capturas seguidas iguales (hasta 12 intentos)
async function figura(p, sel, nombre) {
  const e = await p.waitForSelector(sel, { timeout: 20000 }); await e.scrollIntoViewIfNeeded();
  if (ESCENA) await p.waitForFunction((s) => { const q = document.querySelector(s); return q && q.classList.contains("s3d-on"); }, sel, { timeout: 90000 });
  await p.waitForTimeout(500);
  let a = await e.screenshot(), quieta = false;
  for (let i = 0; i < 12 && !quieta; i++) { await p.waitForTimeout(250); const c = await e.screenshot(); quieta = await cuanto(p, a, c) < 0.0005; a = c; }
  if (CAPTURAS) fs.writeFileSync(path.join(CAPTURAS, nombre + ".png"), a);
  return a;
}
const ARBOL = "#jg-ser-interior .ser-in", FORJA = ".jg-fj .ser-in";

(async () => {
  let mal = 0, vistas = 0; const pct = (x) => (100 * x).toFixed(1).replace(".", ",") + " %";
  const juzga = (que, d, min, errores) => {
    vistas++; const ok = d >= min && !(errores && errores.length); if (!ok) mal++;
    console[ok ? "log" : "error"]((ok ? "✓ " : "✗ ") + que + ": cambia el " + pct(d) + " de la figura" + (d >= min ? "" : " (al menos " + pct(min) + ")") + (errores && errores.length ? " · errores: " + errores.slice(0, 2).join("; ") : ""));
  };
  if (!SOLO || SOLO === "nombres") {
    const m = nombres(AUTOPRUEBA ? [["ejemplo.js", "eq: { cinta: 1, coraza: 1 }"], ["otro.js", "piezas: [[\"celada\", \"Celada\", \"b\"]]"]] : propias());
    m.forEach((x) => console.error("✗ " + x)); vistas += AUTOPRUEBA ? 2 : 1; mal += m.length; if (!m.length) console.log("✓ las sesiones simuladas nombran las piezas como el servidor");
  }
  const b = SOLO === "nombres" ? null : await chromium.launch(ESCENA ? { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] } : {});
  try {
    if (ESCENA && !AUTOPRUEBA && (!SOLO || SOLO === "igual")) {
      const x = await abrir(b, [412, 915], "oscuro", TODAS), A = await figura(x.p, ARBOL, "igual_a"); await x.cerrar();
      const y = await abrir(b, [412, 915], "oscuro", TODAS), d = await cuanto(y.p, A, await figura(y.p, ARBOL, "igual_b")); await y.cerrar();
      vistas++; if (d > 0.0005) mal++; console[d > 0.0005 ? "error" : "log"]((d > 0.0005 ? "✗" : "✓") + " dos cargas iguales: cambia el " + pct(d) + " de la figura");
    }
    if (!SOLO || SOLO === "piezas") {
      const v = await abrir(b, [412, 915], "oscuro", NINGUNA), base = await figura(v.p, ARBOL, "ninguna"); await v.cerrar();
      for (const [k, n] of PIEZAS) { const s = await abrir(b, [412, 915], "oscuro", Object.assign({}, NINGUNA, { [k]: 4 })); juzga(n + " (" + k + "), forjada sola", await cuanto(s.p, base, await figura(s.p, ARBOL, "sola_" + k)), MINIMO.pieza, s.errores); await s.cerrar(); }
    }
    if (!SOLO || SOLO === "completa") for (const t of TAMANOS) for (const tema of ["oscuro", "claro"]) {
      const v = await abrir(b, t, tema, NINGUNA), base = await figura(v.p, ARBOL, `ninguna_${t[0]}_${tema}`); await v.cerrar();
      const s = await abrir(b, t, tema, TODAS); juzga(`las seis, ${t[0]}×${t[1]}, ${tema === "claro" ? "Pergamino" : "Oscuro"}`, await cuanto(s.p, base, await figura(s.p, ARBOL, `todas_${t[0]}_${tema}`)), MINIMO.completa, s.errores); await s.cerrar();
    }
    if (!SOLO || SOLO === "forja") for (const t of [TAMANOS[1], TAMANOS[2]]) {
      const forjar = async (eq, nombre) => {
        const s = await abrir(b, t, "oscuro", eq);
        await s.p.click('#jg-ser-interior .ap-pz[aria-label^="Escudo"]'); await s.p.click("#jg-ser-interior .ap-forja .btn"); return Object.assign(s, { f: await figura(s.p, FORJA, nombre) });
      };
      const v = await forjar(NINGUNA, `forja_ninguna_${t[0]}`); await v.cerrar();
      const s = await forjar(Object.assign({}, TODAS, { escudo: 0 }), `forja_todas_${t[0]}`); juzga(`la ventana de la forja, ${t[0]}×${t[1]}`, await cuanto(s.p, v.f, s.f), MINIMO.forja, s.errores); await s.cerrar();
    }
  } finally { if (b) await b.close(); }
  if (AUTOPRUEBA) {
    if (mal === vistas) { console.log(`✓ autoprueba: con la armadura tapada y los nombres cambiados, la prueba lo ve (${mal} de ${vistas})`); return; }
    console.error(`✗ autoprueba: la prueba solo vio ${mal} de ${vistas}`); process.exit(1);
  }
  if (mal) { console.error(`✗ armadura: ${mal} fallos`); process.exit(1); }
  console.log(`✓ la armadura forjada se ve (${vistas} comprobaciones)`);
})().catch((e) => { console.error(e); process.exit(1); });
