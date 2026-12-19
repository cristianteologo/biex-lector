// Cola de lecturas de Escudriña sin pérdidas ni duplicados (L40 y L41, 18-dic-2026; BiEx: «Ningún lector debe perder información»).
// Prueba sin navegador: toma de juego.js el código REAL de la cola (guardarCola, recuperarCola, enviar y lo que usan) y lo corre en
// pestañas simuladas que comparten el almacenamiento, con la red bajo control (cae antes del servidor, se pierde la respuesta, la
// página se cierra a medio envío). Comprueba que cada lectura llega y se cuenta UNA sola vez:
//   1. control: con red, se cuenta una vez y la cola queda vacía;
//   2. la página se cierra (o se recarga) con la tanda en camino y sin respuesta: al volver, se manda y se cuenta una vez, en
//      segundos tras una recarga y al vencer el plazo de 15 s si la pestaña se cerró sin avisar;
//   3. abrir en Análisis con una lectura guardada: no se borra antes de recuperarla;
//   4. el servidor contó la tanda y se perdió su respuesta: al reintentar no se cuenta otra vez;
//   5. dos pestañas: ninguna pisa lo de la otra y lo mismo no se manda dos veces;
//   6. dos lecturas de verdad del mismo verso se cuentan las dos;
//   7. al salir de la cuenta, lo pendiente se aparta y vuelve al entrar la misma cuenta, nunca a otra.
// Uso: node .github/pruebas/cola.js [ruta/a/juego.js]      (servidor simulado, que reconoce la marca de envío como el real)
//      JUEGO=<carpeta de biex-juego> node .github/pruebas/cola.js   (el Jugador real del servidor, con SQLite en memoria)
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert/strict");
const RAIZ = path.resolve(__dirname, "..", "..");
const ARCH = process.argv[2] ? path.resolve(process.argv[2]) : path.join(RAIZ, "juego.js");
const SRC = fs.readFileSync(ARCH, "utf8").split("\n");

// ---------------------------------------------------------------- el código real de la cola, por sus marcas en juego.js
function tramo(desde, hasta) {
  const i = SRC.findIndex((l) => desde.some((d) => l.startsWith(d)));
  if (i < 0) throw new Error("no encuentro en juego.js: " + desde.join(" | "));
  const j = SRC.findIndex((l, k) => k > i && l.startsWith(hasta));
  if (j < 0) throw new Error("no encuentro en juego.js el final: " + hasta);
  return SRC.slice(i, j).join("\n");
}
const CODIGO = [
  tramo(["  const sumaTl = ", "  const totalTlPend = "], "  let PAL = null;"),
  tramo(["  // L40 y L41 (18-dic-2026): la cola", "  let tGuardar = 0;"], "  // BiEx (10-nov-2026): dejar un pasaje abierto no es leerlo"),
  tramo(["  const REINT = new Map();"], "  // Presencia: cuántas personas leen ahora"),
  tramo(["  function olvidarSesion("], "  async function config()"),
].join("\n");
const NOMBRES = ["guardarCola", "recuperarCola", "enviar", "olvidarSesion", "encolar"];

// ---------------------------------------------------------------- el servidor
const MIN = 60e3;
let reloj = Date.parse("2026-12-18T15:00:00Z");
async function servidor() {
  if (process.env.JUEGO) {
    const { pathToFileURL } = require("url");
    const { arnes } = await import(pathToFileURL(path.join(path.resolve(process.env.JUEGO), "pruebas", "arnes.mjs")).href);
    const A = await arnes(path.join(path.resolve(process.env.JUEGO), "src"), { inicio: new Date(reloj).toISOString() });
    return {
      real: true,
      ir: (t) => A.ir(t),
      tanda: (b) => A.J.tanda(A.s, b.t, b.donde, b.fin === true, null, b.tl, typeof b.id === "string" ? b.id : null),
      // cuántas veces se contó cada verso hoy (el servidor guarda una cifra por verso en el día)
      veces: (lc, v) => +((A.e.d.m[lc] || "")[v - 1] || 0),
    };
  }
  const vistos = [], dia = new Map();
  return {
    real: false,
    ir: () => {},
    async tanda(b) {
      if (!Array.isArray(b.t) || b.t.length > 400) return { error: "datos" };
      if (typeof b.id === "string" && /^[A-Za-z0-9_-]{8,40}$/.test(b.id)) {
        if (vistos.includes(b.id)) return { xp: 0, caps: {}, rechazados: [], repetida: true };
        vistos.push(b.id);
      }
      const caps = {};
      for (const x of b.t) { const lc = x[0] + "." + x[1], k = lc + ":" + x[2]; dia.set(k, (dia.get(k) || 0) + 1); (caps[lc] = caps[lc] || { a: [] }).a.push(x[2]); }
      return { xp: b.t.length, caps: {}, ok: caps, rechazados: [] };
    },
    veces: (lc, v) => dia.get(lc + ":" + v) || 0,
  };
}

// ---------------------------------------------------------------- pestañas que comparten el almacenamiento
const ALMACEN = new Map(), PESTANAS = new Set();
function bloqueos() { // navigator.locks con «ifAvailable», compartido entre las pestañas
  const tomados = new Set();
  return { async request(nombre, o, f) { if (tomados.has(nombre)) return f(null); tomados.add(nombre); try { return await f({ name: nombre }); } finally { tomados.delete(nombre); } } };
}
const LOCKS = bloqueos();
function pestana(srv, red) {
  const oyentes = [], timers = [];
  const store = {
    get(k, d) { const v = ALMACEN.get("biex:" + k); return v == null ? d : JSON.parse(v); },
    set(k, v) {
      const clave = "biex:" + k, antes = ALMACEN.get(clave), nuevo = v == null ? null : JSON.stringify(v);
      if (nuevo == null) ALMACEN.delete(clave); else ALMACEN.set(clave, nuevo);
      if (antes !== nuevo) for (const p of PESTANAS) if (p !== P) for (const f of p.oyentes) f({ key: clave });
    },
  };
  const S = { token: "sesion-de-prueba", yo: { j: "jcuentaprueba0001" } };
  const R = { cola: [], tl: {}, tlc: {}, lib: null, cap: 0, enviando: false, ultEnvio: 0, recuperada: false, pend: new Map(), hechos: new Set(), acc: new Map(), accA: new Map() };
  const llamadas = [];
  async function pedir(ruta, o) {
    assert.equal(ruta, "/lectura/tanda");
    const b = JSON.parse(JSON.stringify(o.cuerpo)); llamadas.push(b);
    const modo = red.modo;
    if (modo === "cae") return { error: "red" };
    if (modo === "cuelga") return new Promise(() => {}); // la página se cerró antes de saber nada
    srv.ir(reloj);
    const r = await srv.tanda(b);
    if (modo === "pierde") return { error: "red" }; // el servidor la contó; la respuesta no llegó
    if (modo === "cuelgaTras") return new Promise(() => {});
    return r;
  }
  const finas = { // lo que enviar() toca después de la respuesta: aquí no importa
    actividadDeRuta: () => ({}), PRES: {}, espejo: () => ({ m: {}, p: [], f: "" }), guardarSie() {}, guardarMarcas() {}, pintarMarcados() {},
    estadoSellos() {}, actualizarYo() {}, pintarMedidor() {}, ULT: new Map(), MED: {}, pulsoMedidor() {}, hitoNivel() {}, pintarPresencia() {},
    celebrar() {}, SL: {}, marcaPrueba() {}, salirSala() {}, salir() {}, cerrarVivo() {}, PV: {}, PRES_P: {}, marcarPresenciaGlobal() {}, repintar() {},
  };
  const P = { oyentes, timers, R, S, llamadas };
  const base = {
    A: { store, avisar() {}, marcarLeido() {} }, S, R, pedir,
    window: { addEventListener: (ev, f) => { if (ev === "storage") oyentes.push(f); } },
    navigator: { locks: process.env.SIN_BLOQUEOS ? undefined : LOCKS, onLine: true }, // SIN_BLOQUEOS=1: navegadores sin navigator.locks
    setTimeout: (f, ms) => { timers.push({ f, en: reloj + (ms || 0) }); return timers.length; }, clearTimeout: () => {},
    Date: { now: () => reloj }, ...finas,
  };
  const globales = new Set(["Object", "Array", "Math", "JSON", "Number", "String", "Boolean", "Promise", "Map", "Set", "Uint8Array", "crypto", "Error", "console", "Infinity", "NaN", "undefined", "isFinite", "parseInt"]);
  const caja = new Proxy(base, {
    has: (t, k) => typeof k === "string" && !globales.has(k),
    get: (t, k) => (k === Symbol.unscopables ? undefined : k in t ? t[k] : Object.assign(() => undefined, { falsa: true })), // lo demás de la página: no hace nada
    set: (t, k, v) => { t[k] = v; return true; },
  });
  const f = new Function("caja", "with (caja) {\n" + CODIGO + "\nreturn { " + NOMBRES.map((n) => n + ": typeof " + n + " === 'function' && !" + n + ".falsa ? " + n + " : null").join(", ") + " };\n}");
  Object.assign(P, f(caja));
  // lo que hace la página con la cola: leer un verso (acreditar), salir del capítulo, ocultarse, cerrarse
  P.leer = (lib, cap, v, ms) => {
    const it = [lib, cap, v, ms, 0];
    if (P.encolar) P.encolar(it); else R.cola.push(it); // antes de L40 y L41 se sumaba directo a R.cola
    P.guardarCola(false);
  };
  P.abrir = (modo) => { if (modo === "a") P.guardarCola(true); P.recuperarCola(); }; // en Análisis, capitulo() llama primero a salir()
  // corre los temporizadores en orden y adelanta el reloj hasta cada uno (como pasa el tiempo en la página)
  P.temporizadores = async () => {
    for (let i = 0; timers.length && i < 60; i++) {
      timers.sort((a, b) => a.en - b.en); const t = timers.shift();
      if (t.en > reloj) reloj = t.en;
      await t.f(); await espera();
    }
  };
  P.cerrar = () => { P.guardarCola(true); P.enviar(true); PESTANAS.delete(P); }; // pagehide
  P.matar = () => { PESTANAS.delete(P); }; // el sistema la cierra sin avisar
  PESTANAS.add(P);
  return P;
}
const espera = () => new Promise((ok) => setImmediate(ok));
const pendiente = () => { const c = ALMACEN.get("biex:jg:cola"); return c ? JSON.parse(c).c.length : 0; };

// ---------------------------------------------------------------- casos
async function caso(nombre, f) {
  ALMACEN.clear(); PESTANAS.clear(); reloj += 3 * 3600e3;
  const srv = await servidor(), red = { modo: "ok" };
  try { await f(srv, red); console.log("✓ " + nombre); return 0; }
  catch (e) { console.log("✗ FALLA " + nombre + ": " + e.message); return 1; }
}
(async () => {
  let fallos = 0;
  fallos += await caso("control: con red, la lectura se cuenta una vez y la cola queda vacía", async (srv, red) => {
    const t = pestana(srv, red); t.abrir("l");
    reloj += 30 * MIN; t.leer("JHN", 11, 35, 15000); t.guardarCola(true); await t.enviar(false); await espera();
    assert.equal(srv.veces("JHN.11", 35), 1); assert.equal(pendiente(), 0, "la cola quedó con algo");
  });
  fallos += await caso("se cierra la página con la tanda en camino: al volver se manda y se cuenta una vez", async (srv, red) => {
    const t = pestana(srv, red); t.abrir("l");
    reloj += 30 * MIN; t.leer("JHN", 11, 35, 15000); t.guardarCola(true);
    red.modo = "cuelga"; t.enviar(false); await espera(); t.matar();
    assert.equal(pendiente(), 1, "la lectura en camino desapareció de lo guardado");
    red.modo = "cae"; const r = pestana(srv, red); r.abrir("l"); await r.temporizadores(); await espera(); r.cerrar(); await espera();
    assert.equal(pendiente(), 1, "un envío rechazado y el cierre de la página la borraron");
    red.modo = "ok"; reloj += 5 * MIN; const u = pestana(srv, red); u.abrir("l"); await u.temporizadores(); await espera();
    assert.equal(srv.veces("JHN.11", 35), 1, "contada " + srv.veces("JHN.11", 35) + " veces"); assert.equal(pendiente(), 0);
  });
  fallos += await caso("al recargar con el envío de despedida sin respuesta, sale en segundos al volver la red (Neon II, 18-dic)", async (srv, red) => {
    const t = pestana(srv, red); t.abrir("l"); reloj += 30 * MIN; t.leer("JHN", 11, 35, 15000); t.guardarCola(true);
    red.modo = "cae"; await t.enviar(false); await espera();
    red.modo = "cuelga"; t.cerrar(); await espera(); // la recarga: el envío de despedida sale y la página se va sin respuesta
    assert.equal(pendiente(), 1, "la recarga la borró");
    red.modo = "ok"; const desde = reloj;
    const u = pestana(srv, red); u.abrir("l"); await u.temporizadores(); await espera();
    assert.equal(srv.veces("JHN.11", 35), 1, "contada " + srv.veces("JHN.11", 35) + " veces");
    assert.equal(pendiente(), 0, "sigue esperando");
    assert.ok(reloj - desde <= 5000, "tardó " + Math.round((reloj - desde) / 1000) + " s en salir");
  });
  fallos += await caso("si la otra pestaña se cierra sin avisar con la tanda en camino, esta la manda al vencer su plazo", async (srv, red) => {
    const t = pestana(srv, red); t.abrir("l"); reloj += 30 * MIN; t.leer("JHN", 11, 40, 15000); t.guardarCola(true);
    red.modo = "cuelga"; t.enviar(false); await espera(); t.matar();
    red.modo = "ok"; const desde = reloj;
    const u = pestana(srv, red); u.abrir("l"); await u.temporizadores(); await espera();
    assert.equal(srv.veces("JHN.11", 40), 1, "contada " + srv.veces("JHN.11", 40) + " veces"); assert.equal(pendiente(), 0);
    assert.ok(reloj - desde <= 20000, "tardó " + Math.round((reloj - desde) / 1000) + " s en salir");
  });
  fallos += await caso("abrir en Análisis con una lectura guardada no la borra", async (srv, red) => {
    const t = pestana(srv, red); t.abrir("l"); reloj += 30 * MIN; t.leer("JHN", 11, 35, 15000); t.guardarCola(true); t.matar();
    red.modo = "cae"; const a = pestana(srv, red); a.abrir("a"); await a.temporizadores(); await espera(); a.matar();
    assert.equal(pendiente(), 1, "desapareció antes de intentar el envío");
    red.modo = "ok"; const u = pestana(srv, red); u.abrir("l"); await u.temporizadores(); await espera();
    assert.equal(srv.veces("JHN.11", 35), 1); assert.equal(pendiente(), 0);
  });
  fallos += await caso("el servidor la contó y se perdió la respuesta: el reintento no la cuenta otra vez", async (srv, red) => {
    const t = pestana(srv, red); t.abrir("l"); reloj += 30 * MIN; t.leer("JHN", 11, 35, 15000); t.guardarCola(true);
    red.modo = "pierde"; await t.enviar(false); await espera();
    assert.equal(srv.veces("JHN.11", 35), 1); assert.equal(pendiente(), 1, "sin respuesta, debe seguir guardada");
    red.modo = "ok"; reloj += 5 * MIN; await t.enviar(false); await espera();
    assert.equal(srv.veces("JHN.11", 35), 1, "contada " + srv.veces("JHN.11", 35) + " veces"); assert.equal(pendiente(), 0);
    // y si la página se cierra justo después de que el servidor la contó
    t.leer("JHN", 11, 36, 15000); t.guardarCola(true); red.modo = "cuelgaTras"; t.enviar(false); await espera(); t.matar();
    red.modo = "ok"; reloj += 5 * MIN; const u = pestana(srv, red); u.abrir("l"); await u.temporizadores(); await espera();
    assert.equal(srv.veces("JHN.11", 36), 1, "contada " + srv.veces("JHN.11", 36) + " veces"); assert.equal(pendiente(), 0);
  });
  fallos += await caso("dos pestañas: ninguna pisa lo de la otra y nada se manda dos veces", async (srv, red) => {
    red.modo = "cae";
    const a = pestana(srv, red), b = pestana(srv, red); a.abrir("l"); b.abrir("l"); await a.temporizadores(); await b.temporizadores();
    reloj += 30 * MIN; a.leer("JHN", 11, 35, 15000); a.guardarCola(true);
    b.leer("JHN", 11, 40, 15000); b.guardarCola(true); b.guardarCola(true); // la otra pestaña escribe lo suyo (antes borraba lo de la primera)
    assert.equal(pendiente(), 2, "una pestaña pisó lo guardado por la otra");
    a.matar(); // la primera se cierra sin avisar
    red.modo = "ok"; const c = pestana(srv, red); c.abrir("l"); await c.temporizadores();
    await Promise.all([b.enviar(false), c.enviar(false)]); await espera(); await b.enviar(false); await c.enviar(false); await espera();
    assert.equal(srv.veces("JHN.11", 35), 1, "35 contada " + srv.veces("JHN.11", 35) + " veces");
    assert.equal(srv.veces("JHN.11", 40), 1, "40 contada " + srv.veces("JHN.11", 40) + " veces");
    assert.equal(pendiente(), 0);
  });
  fallos += await caso("dos lecturas de verdad del mismo verso se cuentan las dos", async (srv, red) => {
    const t = pestana(srv, red); t.abrir("l");
    reloj += 30 * MIN; t.leer("JHN", 11, 35, 15000); t.guardarCola(true); await t.enviar(false); await espera();
    reloj += 30 * MIN; t.leer("JHN", 11, 35, 15000); t.guardarCola(true); await t.enviar(false); await espera();
    assert.equal(srv.veces("JHN.11", 35), 2); assert.equal(pendiente(), 0);
  });
  fallos += await caso("al salir de la cuenta, lo pendiente se aparta y vuelve con la misma cuenta, nunca con otra", async (srv, red) => {
    red.modo = "cae";
    const t = pestana(srv, red); t.abrir("l"); reloj += 30 * MIN; t.leer("JHN", 11, 35, 15000); t.guardarCola(true);
    await t.enviar(false); await espera();
    t.olvidarSesion(false);
    assert.ok([...ALMACEN.keys()].some((k) => k.startsWith("biex:jg:cola")) && ALMACEN.get("biex:jg:cola@jcuentaprueba0001"), "la lectura sin enviar se borró al salir");
    red.modo = "ok"; const o = pestana(srv, red); o.S.yo = { j: "jotracuenta00002" }; o.abrir("l"); await o.temporizadores(); await o.enviar(false); await espera();
    assert.equal(srv.veces("JHN.11", 35), 0, "se mandó con otra cuenta");
    o.matar();
    const m = pestana(srv, red); m.abrir("l"); await m.temporizadores(); await m.enviar(false); await espera();
    assert.equal(srv.veces("JHN.11", 35), 1, "contada " + srv.veces("JHN.11", 35) + " veces al volver la cuenta");
  });
  console.log(fallos ? "✗ cola: " + fallos + " caso(s) fallan" : "✓ cola: ninguna lectura se pierde ni se cuenta dos veces (" + (process.env.JUEGO ? "Jugador real" : "servidor simulado") + ")");
  process.exit(fallos ? 1 : 0);
})();
