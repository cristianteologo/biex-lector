// El sensor de movimiento (L76; BiEx, 22-dic-2026: «Él tiene que funcionar en todas las partes de la página donde aporte, pero estar desactivado
// donde no se necesita»; «el giroscopio debería responder bien en todas las direcciones»). Vigila que:
//   1) responda igual en ocho posturas (plano, leyendo, de pie, acostado, de lado…) y cinco giros (a los lados, arriba, abajo y como un volante);
//   2) haya un solo oyente, y solo en las secciones que lo usan: en Lectura, Libros, Hoy y Mundo, ninguno;
//   3) se suelte con una ventana encima y tras un minuto con el teléfono quieto, y vuelva al tocar;
//   4) en Android no se pregunte nada y en iPhone, donde Apple obliga, una sola vez, al terminar un toque y nunca en la portada.
// Todo simulado: el teléfono (sus ángulos se calculan como los manda el navegador) y el juego. Nada va al servidor.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/sensor.js [url]
// Opcional: SOLO=giros|oyentes|apple  AUTOPRUEBA=1 (cambia a propósito lo que lee la página y comprueba que la prueba lo ve)
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html", SOLO = process.env.SOLO || "", AUTOPRUEBA = !!process.env.AUTOPRUEBA;

const YO = {
  apodo: "LectorPrueba", inv: "abc123", nv: 24, nivel: 24, rangoNombre: "Brote", xp: 1420, xpNivel: 220, xpSig: 600, dr: 1840.5, pers: 12, persMejor: 19, desc: 2, renMed: 1,
  dob: 0, asegurado: true, emb: { l: "α", c: 2 }, vc: 420, vt: 420, hoy: { f: "2026-12-01", v: 14, m: 18, c: 1, xp: 180 }, mis: [], piedras: [], lauros: 1, avisos: [], invi: { unidos: 2, conf: 1 },
};
const COLOSO = {
  estado: "activo", jefe: { id: "ruido", nombre: "El Coloso del Ruido", cita: "Santiago 1:19" }, vida: 182000, vidaMax: 250000, cargas: 6, cargasMax: 6, cargaEn: 0, participantes: 31,
  habilidades: { golpe: { cargas: 1, dano: 100 }, palabra: { cargas: 2, dano: 260 }, fuerza: { cargas: 4, dano: 620 } }, miAporte: 4210, fin: Date.now() + 2592e5, semana: "4", top: [], premio: {},
};
const PIEZAS = [["cinto", "Cinta", "v"], ["coraza", "Peto", "j"], ["calzado", "Calzado", "p"], ["escudo", "Escudo", "c"], ["yelmo", "Celada", "b"], ["espada", "Espada", "r"]];
const PODER = {
  dr: 1840.5, piedras: [3, 3, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0],
  av: { poder: 1840, pts: 0, tot: 60, sem: "2026-W48", precioPunto: 60, etapa: 4, ef: { v: 18, c: 20, j: 22, p: 12, r: 24, b: 16 }, fr: {}, eq: { cinto: 4, coraza: 4, calzado: 4, escudo: 4, yelmo: 4, espada: 4 }, acc: {}, inv: [] },
  def: {
    ptsNivel: 3, fruto: [], ranuras: ["aura", "manto", "corona", "sello"], acc: [], uso: [], piezas: PIEZAS,
    atrib: [["v", "Veracidad", "Más experiencia"], ["c", "Confiabilidad", "Más dracmas"], ["j", "Justicia", "Más pruebas"], ["p", "Placidez", "Más bonos"], ["r", "Dicho", "Más repasos"], ["b", "Salvífico", "Más cosecha"]],
    grados: ["Sin forjar", "Lino", "Bronce", "Plata", "Oro", "Bloque precioso"],
    forja: [null, { dr: 40, cantos: 0 }, { dr: 90, cantos: 0 }, { dr: 160, cantos: 1 }, { dr: 260, cantos: 2 }, { dr: 400, cantos: 3 }],
  },
};
function juego(url) {
  const p = url.replace(/^.*\/api\/juego/, "").split("?")[0];
  if (p === "/config") return { abierto: true, orden: ["MAT", "MRK", "LUK", "JHN", "ACT", "ROM"], micro: { 2: 15, 3: 5 }, rangos: [{ id: 1, n: "Semilla" }, { id: 2, n: "Brote" }] };
  if (p === "/yo") return { yo: Object.assign({}, YO, { ts: Date.now() }) };
  if (p === "/poder") return PODER;
  if (p === "/coloso") return COLOSO;
  if (p === "/arbol") return { raiz: { propia: true, a: "LectorPrueba", d: 0, dc: 0, c: "abc123" }, gens: [], nodos: [] };
  if (p === "/arbol/vivo") return { activos: [] };
  if (p === "/tienda") return { piedras: [], cambio: 10, precio: 5, vitrina: [], dr: 1840.5 };
  return { ok: true };
}
// apple: el navegador pide permiso como Safari, que solo lo acepta dentro del final de un toque
async function abrir(b, { apple = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: 392, height: 756 }, deviceScaleFactor: 1, bypassCSP: true, isMobile: true, hasTouch: true });
  await ctx.route("**/api/juego/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(juego(r.request().url())) }));
  await ctx.addInitScript(([yo, apple]) => {
    try {
      const pon = (k, v) => localStorage.setItem("biex:" + k, JSON.stringify(v));
      localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:jg:guia", "1");
      pon("jg:t", "tok-prueba-123"); pon("jg:yo", yo); pon("dsl2", { t: Date.now(), k: 9, an: Date.now() });
    } catch (e) { /* nada */ }
    // los oyentes que hay en cada momento
    const G = window.__oyentes = new Set(), pone = window.addEventListener.bind(window), quita = window.removeEventListener.bind(window);
    window.addEventListener = (t, f, o) => { if (t === "deviceorientation") G.add(f); return pone(t, f, o); };
    window.removeEventListener = (t, f, o) => { if (t === "deviceorientation") G.delete(f); return quita(t, f, o); };
    // el permiso: cuántas veces se pide, y cuántas fuera del final de un toque
    const P = window.__permiso = { pedido: 0, fuera: 0 }; let ahora = "";
    for (const t of ["pointerdown", "touchstart", "pointerup", "touchend", "click"]) pone(t, () => { ahora = t; setTimeout(() => { if (ahora === t) ahora = ""; }, 0); }, true);
    if (window.DeviceOrientationEvent) {
      if (apple) window.DeviceOrientationEvent.requestPermission = async () => { P.pedido++; if (ahora !== "touchend" && ahora !== "click") { P.fuera++; throw new Error("NotAllowedError"); } return "granted"; };
      else try { delete window.DeviceOrientationEvent.requestPermission; } catch (e) { /* no estaba */ }
    }
  }, [YO, apple]);
  const p = await ctx.newPage(), errores = []; p.on("pageerror", (e) => errores.push(e.message));
  await p.goto(URL + "#/", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => window.BiEx25D, null, { timeout: 60000 }); await p.waitForTimeout(2500);
  return { p, errores, cerrar: () => ctx.close() };
}

// ---------------------------------------------------------------- un teléfono: matrices de giro y los ángulos que da el navegador (W3C, Z-X'-Y'')
const R = Math.PI / 180, por = (a, b) => [0, 1, 2].map((i) => [0, 1, 2].map((j) => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j]));
const X = (t) => { const c = Math.cos(t * R), s = Math.sin(t * R); return [[1, 0, 0], [0, c, -s], [0, s, c]]; };
const Y = (t) => { const c = Math.cos(t * R), s = Math.sin(t * R); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; };
const Z = (t) => { const c = Math.cos(t * R), s = Math.sin(t * R); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
const tope = (v) => Math.max(-1, Math.min(1, v));
function angulos(M) {
  let al, be, ga;
  if (M[2][2] > 0) { al = Math.atan2(-M[0][1], M[1][1]); be = Math.asin(tope(M[2][1])); ga = Math.atan2(-M[2][0], M[2][2]); }
  else { al = Math.atan2(M[0][1], -M[1][1]); be = -Math.asin(tope(M[2][1])); be += be >= 0 ? -Math.PI : Math.PI; ga = Math.atan2(M[2][0], -M[2][2]); }
  return { alpha: (al / R + 360) % 360, beta: be / R, gamma: ga / R };
}
const POSTURAS = [["plano sobre la mesa", X(5)], ["leyendo sentado", X(38)], ["más alzado", X(62)], ["casi de pie", X(82)], ["de pie", X(89)], ["acostado boca arriba", X(128)], ["en la cama, de lado", por(Y(70), X(20))], ["girado hacia otro lado", por(Z(140), X(55))]];
const GIROS = [["a la derecha", Y, 1, "x"], ["a la izquierda", Y, -1, "x"], ["arriba", X, 1, "y"], ["abajo", X, -1, "y"], ["como un volante", Z, 1, "z"]];

(async () => {
  let mal = 0, vistas = 0;
  const juzga = (ok, que) => { vistas++; if (!ok) mal++; console[ok ? "log" : "error"]((ok ? "✓ " : "✗ ") + que); };
  const b = await chromium.launch();
  try {
    if (!SOLO || SOLO === "giros") {
      const s = await abrir(b), p = s.p; const signo = {};
      // la autoprueba deja el teléfono como lo leía la página antes: con ángulos sueltos, sin la orientación completa
      const manda = (E) => p.evaluate(async ([E, mal]) => {
        for (const e of E) { dispatchEvent(new DeviceOrientationEvent("deviceorientation", mal ? { alpha: 0, beta: 45, gamma: e.gamma } : e)); await new Promise((r) => setTimeout(r, 16)); }
        await new Promise((r) => setTimeout(r, 650)); return BiEx25D.leer();
      }, [E, AUTOPRUEBA]);
      for (const [nombre, M] of POSTURAS) {
        const fallas = [], dice = [];
        for (const [giro, eje, sen, cual] of GIROS) {
          await p.evaluate(() => BiEx25D.recalibrar()); await manda(Array(24).fill(angulos(M)));
          const E = []; for (let i = 1; i <= 16; i++) E.push(angulos(por(M, eje(sen * 12 * i / 16)))); for (let i = 0; i < 10; i++) E.push(E[15]);
          const v = await manda(E), propio = v[cual], otros = ["x", "y", "z"].filter((k) => k !== cual).map((k) => Math.abs(v[k] || 0));
          dice.push(propio.toFixed(2)); signo[cual] = signo[cual] || Math.sign(propio * sen);
          if (!(Math.abs(propio) > 0.35) || Math.sign(propio * sen) !== signo[cual] || Math.max(...otros) > Math.abs(propio) * 0.6) fallas.push(giro);
        }
        juzga(!fallas.length, `${nombre}: 12° en cinco giros, ${dice.join(" · ")}${fallas.length ? " · no responde bien " + fallas.join(", ") : ""}`);
      }
      if (s.errores.length) juzga(false, "errores: " + s.errores.slice(0, 2).join("; ")); await s.cerrar();
    }
    if (!SOLO || SOLO === "oyentes") {
      const s = await abrir(b), p = s.p, n = () => p.evaluate((x) => window.__oyentes.size + x, AUTOPRUEBA ? 1 : 0);
      for (const [nombre, h, espera] of [["Portada", "#/", 1], ["Lectura", "#/MRK/2", 0], ["Libros", "#/libros", 0], ["Constelación", "#/constelacion", 1], ["Atlas", "#/mapa", 1], ["Hoy", "#/escudrina/hoy", 0], ["Mundo", "#/escudrina/mundo", 0], ["Tesoro", "#/escudrina/tesoro", 1], ["Árbol", "#/escudrina/arbol", 1], ["Coloso", "#/escudrina/coloso", 1]]) {
        await p.evaluate((h) => { location.hash = h; }, h); let c = -1; for (let i = 0; i < 40 && c !== espera; i++) { await p.waitForTimeout(250); c = await n(); }
        await p.waitForTimeout(500); c = await n(); juzga(c === espera, `${nombre}: ${c} oyente${c === 1 ? "" : "s"}${c === espera ? "" : ", se esperaba " + espera}`);
      }
      await p.evaluate(() => { location.hash = "#/mapa"; }); await p.waitForTimeout(2500);
      const clase = (si) => p.evaluate((si) => document.documentElement.classList.toggle("con-modal", si), si); await clase(true); await p.waitForTimeout(250); const con = await n(); await clase(false); await p.waitForTimeout(250); const sin = await n();
      juzga(con === 0 && sin === 1, `Atlas con una ventana encima: ${con}; al cerrarla: ${sin}`);
      if (!AUTOPRUEBA) {
        const q = await p.evaluate(async () => {
          const real = performance.now.bind(performance); let mas = 0; performance.now = () => real() + mas;
          const quieto = (veces) => { for (let i = 0; i < veces; i++) { mas += 100; dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, beta: 1, gamma: 0 })); } };
          quieto(500); const a = window.__oyentes.size; quieto(640); const c = window.__oyentes.size; dispatchEvent(new PointerEvent("pointerdown")); const d = window.__oyentes.size; performance.now = real; return [a, c, d];
        });
        juzga(q.join() === "1,0,1", `quieto sobre la mesa: a los 50 s, ${q[0]}; pasado el minuto, ${q[1]}; al tocar, ${q[2]}`);
      }
      if (s.errores.length) juzga(false, "errores: " + s.errores.slice(0, 2).join("; ")); await s.cerrar();
    }
    if (!AUTOPRUEBA && (!SOLO || SOLO === "apple")) for (const apple of [true, false]) {
      const s = await abrir(b, { apple }), p = s.p, P = () => p.evaluate(() => Object.assign({}, window.__permiso));
      // un sitio sin enlaces ni botones, para que el toque no lleve a otra parte
      const toca = async () => { await p.touchscreen.tap(8, 330); await p.waitForTimeout(450); };
      await toca(); const portada = await P(); await p.evaluate(() => { location.hash = "#/escudrina/arbol"; }); await p.waitForTimeout(3500); await toca(); const uno = await P(); await toca(); await toca(); const fin = await P();
      const ok = apple ? portada.pedido === 0 && uno.pedido === 1 && fin.pedido === 1 && !fin.fuera : fin.pedido === 0;
      juzga(ok, `${apple ? "iPhone" : "Android"}: preguntas en la portada, ${portada.pedido}; en el Árbol, ${uno.pedido}; al seguir tocando, ${fin.pedido}; fuera del toque, ${fin.fuera}`); await s.cerrar();
    }
  } finally { await b.close(); }
  if (AUTOPRUEBA) { if (mal === vistas) { console.log(`✓ autoprueba: con la lectura cambiada, la prueba lo ve (${mal} de ${vistas})`); return; } console.error(`✗ autoprueba: la prueba solo vio ${mal} de ${vistas}`); process.exit(1); }
  if (mal) { console.error(`✗ sensor: ${mal} fallos`); process.exit(1); }
  console.log(`✓ el sensor responde y descansa como debe (${vistas} comprobaciones)`);
})().catch((e) => { console.error(e); process.exit(1); });
