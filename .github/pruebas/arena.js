// La arena del Coloso (L74; BiEx, 22-dic-2026). Vigila que:
//   1) desde la página del Coloso se entre, todo lo de detrás quede quieto y Atrás la cierre dejando la página como estaba;
//   2) unir una palabra griega y cortar lleguen al servidor con lo que él lee, y la palabra muestre su traducción tal como está en los datos,
//      suene en koiné una vez y quede apuntada para repasarla;
//   3) el sensor de movimiento llegue a la arena y se suelte al salir;
//   4) al salir, un libro se abra y se vea (BiEx, 23-dic-2026: «la pantalla se puso negra»), y en la tarjeta final cada palabra se oiga otra vez;
//   5) la Arena (Mateo 7:24) entre por su calendario: su tarjeta avise de la brecha que resbala, la brecha resbale y se quede quieta sobre la peña,
//      el golpe dado allí llegue al servidor y la tarjeta final muestre su verso, el de los datos;
//   6) donde no puede ir (sin WebGL2, con otro Coloso, sin cargas, con «Sin animaciones» o si su archivo no llega) quede el combate de siempre.
//   7) las manos de los tres Colosos tengan cinco dedos articulados sin caras que los unan.
//   8) al alzar la espada, el codo y la muñeca se mantengan unidos y en un intervalo natural.
// El juego va simulado: nada llega al servidor. Los límites con que él juzga cada ataque no se prueban aquí.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/arena.js [url]
// Opcional: SOLO=pelea|pena|casos|manos  CAPTURAS=carpeta  AUTOPRUEBA=1 (no deja llegar el archivo de la arena y comprueba que la prueba lo ve)
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";
const SOLO = process.env.SOLO || "", CAPTURAS = process.env.CAPTURAS || "", AUTOPRUEBA = !!process.env.AUTOPRUEBA;
if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });
// la primera palabra del Coloso del Ruido y su traducción, leídas de los datos: si la traducción cambia, la arena tiene que mostrar la nueva
const TABLAS = JSON.parse(fs.readFileSync(path.join(__dirname, "../../datos/tablas.json"), "utf8")), PALABRA = "ἀκοῦσαι";
const SIGNIFICA = new Set((TABLAS.LP || []).flatMap((fs2) => (fs2 || []).filter((q) => TABLAS.F[q[0]] === PALABRA).map((q) => TABLAS.TR[q[3] || 0])).filter(Boolean));

const YO = {
  apodo: "LectorPrueba", inv: "abc123", nv: 24, nivel: 24, rangoNombre: "Brote", xp: 1420, xpNivel: 220, xpSig: 600, dr: 1840.5, pers: 12, persMejor: 19, desc: 2, renMed: 1,
  dob: 0, asegurado: true, emb: { l: "α", c: 2 }, vc: 420, vt: 420, hoy: { f: "2026-12-01", v: 14, m: 18, c: 1, xp: 180 }, mis: [], piedras: [], lauros: 1, avisos: [], invi: { unidos: 2, conf: 1 },
};
const HABILIDADES = { golpe: { cargas: 1, dano: 100 }, palabra: { cargas: 2, dano: 260 }, fuerza: { cargas: 4, dano: 620 } };
const JEFES = { ruido: "El Coloso del Ruido", arena: "El Coloso de la Arena", cansancio: "El Coloso del Cansancio" }, CITAS = { arena: "MAT 7:24" };
const PENA = JSON.parse(fs.readFileSync(path.join(__dirname, "../../datos/libros/MAT.json"), "utf8")).caps[7].find((v) => v.v === 24);

async function abrir(b, { jefe = "ruido", cargas = 6, quieto = false, sinGL = false, sinArchivo = false } = {}) {
  const E = { vida: 182000, cargas, golpes: [] };
  const coloso = () => ({
    estado: "activo", jefe: { id: jefe, nombre: JEFES[jefe], cita: CITAS[jefe] || "Santiago 1:19" }, vida: E.vida, vidaMax: 250000, cargas: E.cargas, cargasMax: 6, cargaEn: E.cargas < 6 ? Date.now() + 108e5 : 0, habilidades: HABILIDADES,
    participantes: 31, miAporte: 4210, fin: Date.now() + 2592e5, semana: "4", top: [], premio: {},
  });
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, bypassCSP: true, isMobile: true, hasTouch: true, reducedMotion: quieto ? "reduce" : "no-preference" });
  await ctx.route("**/api/juego/**", (r) => {
    const p = r.request().url().replace(/^.*\/api\/juego/, "").split("?")[0]; let q = { ok: true };
    if (p === "/config") q = { abierto: true, orden: ["MAT", "MRK", "LUK", "JHN", "ACT", "ROM"], micro: { 2: 15, 3: 5 }, rangos: [{ id: 1, n: "Semilla" }, { id: 2, n: "Brote" }] };
    else if (p === "/yo") q = { yo: Object.assign({}, YO, { ts: Date.now() }) };
    else if (p === "/coloso") q = coloso();
    else if (p === "/coloso/accion") { const c = r.request().postDataJSON(), h = HABILIDADES[c.hab]; E.golpes.push(c); E.cargas -= h.cargas; E.vida -= h.dano; q = Object.assign(coloso(), { dano: h.dano, hab: c.hab, bono: { mult: 1.2 } }); }
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(q) });
  });
  if (sinArchivo || AUTOPRUEBA) await ctx.route("**/coloso3d.js*", (r) => r.abort());
  await ctx.addInitScript(([yo, sinGL]) => {
    window.__biexSer3D = true; if (sinGL) delete window.WebGL2RenderingContext;
    try {
      const pon = (k, v) => localStorage.setItem("biex:" + k, JSON.stringify(v));
      localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:jg:guia", "1");
      pon("jg:t", "tok-prueba-123"); pon("jg:yo", yo); pon("dsl2", { t: Date.now(), k: 9, an: Date.now() });
      // la calidad más ligera: aquí la gráfica va por programa
      for (const k of ["arena:cal6", "ser:cal6"]) pon(k, { i: 4, modo: "auto", R: [30, 20, 15, 12, 8] });
    } catch (e) { /* nada */ }
  }, [YO, sinGL]);
  const p = await ctx.newPage(), errores = []; p.on("pageerror", (e) => errores.push(e.message));
  await p.goto(URL + "#/escudrina/mundo", { waitUntil: "domcontentloaded" }); await p.waitForTimeout(3000);
  await p.evaluate(() => { location.hash = "#/escudrina/coloso"; }); await p.waitForSelector(".jg-col-escena", { timeout: 60000 }); await p.waitForTimeout(900);
  return { p, E, errores, cerrar: () => ctx.close() };
}
// Probar los dos archivos distribuidos en el mismo orden que el hilo de la arena.
// Cada vértice empaquetado lleva los dos huesos en los bytes 16 y 17 de 20.
// Solo la palma puede servir de unión. Una cara entre dos dedos se estira al cerrar el puño.
function manos(juzga) {
  const vm = require("node:vm");
  const fuente = (f) => fs.readFileSync(path.join(__dirname, "../..", f), "utf8");
  let respuesta;
  const hilo = vm.createContext({ postMessage: (r) => { respuesta = r; } });
  hilo.self = hilo;
  hilo.importScripts = () => vm.runInContext(fuente("coloso3d.js"), hilo, { timeout: 5000 });
  vm.runInContext(fuente("ser3d.js"), hilo, { timeout: 5000 });
  for (const id of ["ruido", "credulidad", "arena"]) {
    respuesta = null;
    hilo.onmessage({ data: { id: 1, que: "coloso", semilla: 7, op: { id, fuente: "coloso3d.js" } } });
    if (!respuesta?.D?.M) throw Error(respuesta?.mal || "No llegó la figura de " + id);
    const { M, DED } = respuesta.D;
    for (const i of [0, 1]) {
      const g = M.grupos["mano" + i], inicio = g.i / 2, huesos = new Set();
      let puentes = 0, dorso = 0;
      const vertices = new Set(M.ib.subarray(inicio, inicio + g.n));
      const vista = new DataView(M.vb.buffer, M.vb.byteOffset + g.v);
      const padres = new Map([...vertices].map((x) => [x, x]));
      function raiz(x) {
        while (x !== padres.get(x)) { padres.set(x, padres.get(padres.get(x))); x = padres.get(x); }
        return x;
      }
      for (let k = inicio; k < inicio + g.n; k += 3) {
        // Una misma superficie entre palma, base del pulgar y dedos.
        const r = raiz(M.ib[k]);
        padres.set(raiz(M.ib[k + 1]), r);
        padres.set(raiz(M.ib[k + 2]), r);
        let dedo = -1;
        for (let j = 0; j < 3; j++) {
          const v = g.v + M.ib[k + j] * 20;
          for (const h of [M.vb[v + 16], M.vb[v + 17]]) {
            if (h < 8) continue;
            const d = Math.floor((h - 8 - 10 * i) / 2);
            if (d < 0 || d > 4) throw Error("Hueso ajeno a la mano");
            if (dedo >= 0 && dedo !== d) puentes++;
            dedo = d;
            huesos.add(h);
          }
        }
      }
      juzga(DED[i].D.length === 5 && huesos.size === 10 && !puentes,
        id + " · mano " + (i ? "izquierda" : "derecha") + " con cinco dedos y sin caras entre dedos distintos");
      const separadas = new Set([...vertices].map(raiz)).size;
      const dist = (a, b) => Math.hypot(...a.map((x, k) => x - b[k]));
      const largo = (j) => {
        const { n, m } = DED[i].D[j];
        let max = 0;
        for (const x of vertices) {
          const v = 20 * x;
          if (vista.getUint8(v + 16) !== 9 + 10 * i + 2 * j || vista.getUint8(v + 18) !== 255) continue;
          const p = [0, 2, 4].map((k) => vista.getInt16(v + k, true) * M.ep / 32767);
          max = Math.max(max, dist(m, p));
        }
        if (!max) throw Error("Falta el extremo del dedo " + j);
        return dist(n, m) + max;
      };
      const proporcion = largo(4) / largo(0);
      for (const x of vertices) {
        const marca = vista.getInt16(x * 20 + 6, true) * 4 / 32767;
        if (marca > .12 && marca < .29) dorso++;
      }
      juzga(separadas === 1 && proporcion > .70 && proporcion < .90 && dorso >= 80 && g.n <= 3036 * 3,
        id + " · " + (i ? "izquierda" : "derecha") + " con pulgar unido, más corto que el índice y relieve dorsal");
    }
  }
}

const mira = (p) => p.evaluate(() => {
  const b = document.querySelector(".jg-col-3d .btn"), c = document.querySelector(".jg-col-comb");
  return { ruta: location.hash, arena: !!document.getElementById("jg-arena3d"), entrar: b ? (b.disabled ? "apagado" : "sí") : "no", siempre: !!c && !c.hidden, quietos: [...document.body.children].filter((e) => e.inert).length, clases: /jg-arena3d|con-modal/.test(document.documentElement.className) };
});

(async () => {
  let mal = 0, vistas = 0;
  const juzga = (ok, que) => { vistas++; if (!ok) mal++; console[ok ? "log" : "error"]((ok ? "✓ " : "✗ ") + que); };
  const foto = async (p, n) => { if (CAPTURAS) await p.screenshot({ path: path.join(CAPTURAS, n + ".png") }); };
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
  try {
    if (!AUTOPRUEBA && (!SOLO || SOLO === "manos")) manos(juzga);
    if (!SOLO || SOLO === "pelea") {
      const s = await abrir(b, { cargas: 3 }), p = s.p, $ = (q) => "#jg-arena3d " + q; const antes = await mira(p); juzga(antes.entrar === "sí" && !antes.siempre, "la página del Coloso ofrece la arena");
      await p.click(".jg-col-3d .btn"); const abre = await p.waitForSelector($(".bc-ini.ve"), { timeout: 120000 }).then(() => true, () => false); const a = await mira(p);
      juzga(abre && a.ruta === "#/escudrina/coloso/arena" && a.quietos > 0, `la arena abre con su propia dirección y lo de detrás queda quieto (${a.quietos})`);
      if (abre) {
        await foto(p, "arena_inicio");
        const g = await p.evaluate(async () => {
          const G = window.BiExSer3D.motor.Marcha.Giro, manda = async (de, a) => { for (let i = 0; i < 30; i++) { dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 180, beta: 45, gamma: de + (a - de) * Math.min(1, i / 12) })); await new Promise((r) => setTimeout(r, 16)); } let v; for (let i = 0; i < 40; i++) v = G.lee(0.05); return v[0]; };
          await manda(0, 0); const d = await manda(0, 14); await manda(14, 0); return [d, await manda(0, -14)];
        });
        juzga(g[0] * g[1] < 0 && Math.min(Math.abs(g[0]), Math.abs(g[1])) > 0.08, `el sensor llega a la arena (${g.map((x) => x.toFixed(2)).join(" y ")})`);
        // el combate avanza por cuadros y la gráfica va por programa: la máquina más lenta tarda más del doble en abrir la brecha (25-dic-2026: de 76 a 184 s)
        const brecha = async () => { for (const fin = Date.now() + 300000; Date.now() < fin;) { if (await p.evaluate((q) => document.querySelector(q).classList.contains("ve"), $(".bc-mo"))) return true; await p.waitForTimeout(150); } return false; };
        const llega = async (n) => { for (let i = 0; i < 400 && s.E.golpes.length < n; i++) await p.waitForTimeout(100); await p.waitForTimeout(1200); return s.E.golpes[n - 1]; };
        const sano = (c, h) => !!c && c.hab === h && c.calidad >= 0 && c.calidad <= 1 && typeof c.brecha === "boolean" && !!c.resumen && ["n", "ap", "ms"].every((k) => typeof c.resumen[k] === "number") && Array.isArray(c.resumen.g) && c.resumen.g.length > 0;
        await p.click($(".bc-iB")); await brecha(); await p.click($(".bc-mo [data-h=palabra]")); await p.waitForSelector($(".bc-lt i"), { timeout: 60000 }); await p.waitForTimeout(500); await foto(p, "arena_palabra");
        const letras = await p.evaluate((q) => { document.querySelector(q[1]).focus(); return [...document.querySelectorAll(q[0])].map((i) => i.querySelector("u").textContent).join(""); }, [$(".bc-lt i"), $(".bc-lz")]);
        for (const _ of letras) { await p.keyboard.press(" "); await p.waitForTimeout(230); }
        const c1 = await llega(1); juzga(sano(c1, "palabra"), `la palabra unida (${letras}) llega al servidor: ${JSON.stringify(c1 || null)}`);
        const sig = await p.evaluate((q) => { const e = document.querySelector(q); return e.classList.contains("ve") ? { g: e.querySelector("b").textContent, s: (e.querySelector("strong") || {}).textContent || "" } : {}; }, $(".bc-sig")); await foto(p, "arena_significado");
        juzga(sig.g === PALABRA && SIGNIFICA.has(sig.s), `muestra su significado, el de los datos: ${sig.g || "nada"} · «${sig.s || ""}»`);
        await p.waitForTimeout(1500); const v = await p.evaluate(() => ({ dicho: window.BiExKoine && window.BiExKoine.ultimo(), sabe: Object.keys(JSON.parse(localStorage.getItem("biex:jg:griego") || "{}")).length }));
        juzga(!!v.dicho && v.dicho.forma === PALABRA && v.dicho.repetir === 1 && v.sabe === 1, "la dice en koiné, una vez, y la apunta para repasarla");
        await brecha(); await p.click($(".bc-mo [data-h=golpe]")); await p.waitForTimeout(1200);
        await p.evaluate(() => { window.__suena = 0; const f = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.__suena++; return f.apply(this, a); }; });
        for (const an of [0.4, 2.2, -1.2, 1.2, 3.0]) { const x = Math.cos(an) * 85, y = Math.sin(an) * 85; await p.mouse.move(206 - x, 330 - y); await p.mouse.down(); await p.mouse.move(206 + x, 330 + y, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(60); }
        const suenan = await p.evaluate(() => window.__suena); juzga(suenan >= 4, `cada tajo suena y golpea (${suenan} sonidos en cinco tajos)`); // del 23 al 25-dic-2026 los tajos no sonaban ni empujaban al Coloso
        const c2 = await llega(2); juzga(sano(c2, "golpe"), `los tajos llegan al servidor: ${JSON.stringify(c2 || null)}`); await foto(p, "arena_golpe");
        const final = await p.waitForSelector($(".bc-fin.ve .bc-oye"), { timeout: 90000 }).then(() => true, () => false); let veces = 0;
        if (final) { await p.waitForTimeout(900); await p.evaluate(() => { window.__suena = 0; }); for (let i = 0; i < 2; i++) { await p.click($(".bc-fin .bc-oye")); await p.waitForTimeout(1700); } veces = await p.evaluate(() => window.__suena); }
        juzga(final && veces >= 2 && (await mira(p)).arena, `en la tarjeta final, tocar la palabra la dice otra vez y no sale de la arena (${veces} de 2)`);
        // Con la partida ya terminada, usar el esqueleto del motor distribuido.
        // Las dos primeras cargas reproducen posturas que plegaban el brazo sobre sí mismo.
        const brazo = await p.evaluate(() => {
          const { S, B } = window.BiExArena.abre().X, { J, CORTE } = window.BiExSer3D.motor.SerForma;
          const punto = (h, v, t = 1) => {
            const m = S.hueso(h);
            return [0, 1, 2].map((j) => m[j] * v[0] + m[4 + j] * v[1] + m[8 + j] * v[2] + t * m[12 + j]);
          };
          const resta = (a, b) => a.map((x, j) => x - b[j]);
          const angulo = (a, b) => Math.acos(Math.max(-1, Math.min(1,
            a.reduce((s, x, j) => s + x * b[j], 0) / (Math.hypot(...a) * Math.hypot(...b))))) * 180 / Math.PI;
          const cargas = [[[-.13, 1.66, .12], [.10, .98, .10]], [[-.30, 1.42, -.06], [.16, .30, .92]],
            [[-.33, 1.79, .27], [.10, .98, .10]], [[-.46, 1.68, .20], [-.42, .88, .05]]];
          let codo = 0, mano = 0, union = 0, altura = 1;
          Object.assign(B.meta, { modo: "carga", k: 1, g: 0, d: 1, h: 1, flota: 1 });
          for (const car of cargas) {
            B.car = car;
            for (let i = 0; i < 90; i++) {
              S.avanzar(1 / 60);
              if (i < 30) continue;
              const a = punto(3, J.hd), e = punto(3, J.cd), w = punto(4, J.md), f = resta(w, e);
              codo = Math.max(codo, angulo(resta(e, a), f));
              mano = Math.max(mano, angulo(f, punto(9, CORTE.d, 0)));
              union = Math.max(union, Math.hypot(...resta(e, punto(4, J.cd))), Math.hypot(...resta(w, punto(9, J.md))));
              if (i === 89 && car[0][1] > 1.6) altura = Math.min(altura, w[1] - e[1]);
            }
          }
          return { codo, mano, union, altura };
        });
        juzga(brazo.mano < 39 && brazo.codo < 130 && brazo.union < .00001 && brazo.altura > .05,
          "al levantar la espada la muñeca sigue el antebrazo y queda por encima del codo " + JSON.stringify(brazo));
        await p.goBack(); await p.waitForTimeout(1800); const f = await mira(p), quieto = await p.evaluate(() => window.BiExSer3D.motor.Marcha.Giro.lee(0.05)[0]);
        juzga(!f.arena && !f.quietos && !f.clases && f.ruta === "#/escudrina/coloso" && quieto === 0, "Atrás la cierra, suelta el sensor y deja la página como estaba");
        await p.evaluate(() => { location.hash = "#/MAT/2/1"; }); await p.waitForSelector("main .vl, main .vs", { timeout: 60000 }).catch(() => 0); await p.waitForTimeout(2500); await foto(p, "arena_libro_despues");
        const t = await p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => { const c = getComputedStyle(e), q = e.getBoundingClientRect(); return c.position === "fixed" && q.width >= innerWidth && q.height >= innerHeight * 0.9 && c.visibility !== "hidden" && +c.opacity > 0.5 && c.pointerEvents !== "none" && !/rgba\(0, 0, 0, 0\)/.test(c.backgroundColor); }).map((e) => e.tagName.toLowerCase() + "." + e.className));
        const centro = await p.evaluate(() => { const e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!e && !!e.closest("main") && getComputedStyle(e).position !== "fixed"; });
        juzga(!t.length && centro, "después se abre un libro y se ve" + (t.length ? ": lo tapa " + t.join(", ") : ""));
      }
      if (s.errores.length) juzga(false, "errores: " + s.errores.slice(0, 2).join("; ")); await s.cerrar();
    }
    if (!AUTOPRUEBA && (!SOLO || SOLO === "pena")) {
      const s = await abrir(b, { jefe: "arena", cargas: 1 }), p = s.p, $ = (q) => "#jg-arena3d " + q; juzga((await mira(p)).entrar === "sí", "el Coloso de la Arena ofrece su arena"); await p.click(".jg-col-3d .btn");
      if (await p.waitForSelector($(".bc-ini.ve"), { timeout: 120000 }).then(() => true, () => false)) {
        const c = await p.evaluate((q) => { const v = (x) => { const e = document.querySelector("#jg-arena3d " + x); return !!e && !!e.offsetParent; }, d = document.querySelector("#jg-arena3d .bc-ini > div"); return { n: document.querySelector("#jg-arena3d .bc-iT").textContent, pena: v(".bc-iP"), sellos: v(".bc-iS"), ancho: d.scrollWidth <= d.clientWidth + 1 }; }); await foto(p, "pena_inicio");
        juzga(c.n === JEFES.arena && c.pena && !c.sellos && c.ancho, `su tarjeta explica la brecha que resbala (${JSON.stringify(c)})`);
        await p.evaluate(() => { window.__dT = []; const e = document.querySelector("#jg-arena3d .bc-dT"); new MutationObserver(() => { const t = e.textContent; if (window.__dT[window.__dT.length - 1] !== t) window.__dT.push(t); }).observe(e, { childList: true, characterData: true, subtree: true }); });
        await p.click($(".bc-iB")); const dicho = (t) => p.waitForFunction((t2) => window.__dT.includes(t2), t, { timeout: 300000, polling: 60 }).then(() => true, () => false), ahora = (t) => p.waitForFunction((t2) => document.querySelector("#jg-arena3d .bc-dT").textContent === t2, t, { timeout: 60000, polling: 30 }).then(() => true, () => false);
        await p.waitForSelector($(".bc-mo.ve"), { timeout: 300000 }).catch(() => 0); await p.click($(".bc-mo [data-h=golpe]")); const resbala = await dicho("La brecha resbala"); await foto(p, "pena_resbala"); const quieta = await ahora("Quieta sobre la peña"); await foto(p, "pena_quieta");
        juzga(resbala && quieta, "la brecha resbala y luego se queda quieta sobre la peña");
        for (const an of [0.4, 2.2, -1.2, 1.2, 3.0]) { const x = Math.cos(an) * 85, y = Math.sin(an) * 85; await p.mouse.move(206 - x, 330 - y); await p.mouse.down(); await p.mouse.move(206 + x, 330 + y, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(60); }
        for (let i = 0; i < 400 && !s.E.golpes.length; i++) await p.waitForTimeout(100); const g = s.E.golpes[0]; juzga(!!g && g.hab === "golpe" && g.calidad > 0 && g.calidad <= 1 && !!g.resumen && g.resumen.g.length > 0, `el golpe dado allí llega al servidor: ${JSON.stringify(g || null)}`);
        const fin = await p.waitForSelector($(".bc-fin.ve"), { timeout: 90000 }).then(() => true, () => false); await p.waitForTimeout(1500); await foto(p, "pena_final"); const v = await p.evaluate(() => ({ c: document.querySelector("#jg-arena3d .bc-fC").textContent, v: document.querySelector("#jg-arena3d .bc-fV").textContent.replace(/\s+/g, " ").trim() }));
        juzga(fin && /7:24/.test(v.c) && v.v.includes((PENA.o || PENA.t).slice(0, 24)), `al final muestra su verso, el de los datos: ${v.c} · «${v.v.slice(0, 60)}…»`);
      } else juzga(false, "la Arena no abrió");
      if (s.errores.length) juzga(false, "errores: " + s.errores.slice(0, 2).join("; ")); await s.cerrar();
    }
    if (!AUTOPRUEBA && (!SOLO || SOLO === "casos")) for (const [nombre, o, espera] of [
      ["sin WebGL2", { sinGL: true }, ["no", true]], ["otro Coloso, que aún no tiene arena", { jefe: "cansancio" }, ["no", true]], ["«Sin animaciones»", { quieto: true }, ["no", true]], ["sin cargas", { cargas: 0 }, ["apagado", false]], ["si su archivo no llega", { sinArchivo: true }, ["no", true]],
    ]) {
      const s = await abrir(b, o); if (o.sinArchivo) { await s.p.click(".jg-col-3d .btn"); await s.p.waitForTimeout(3000); } const x = await mira(s.p);
      juzga(!x.arena && !x.quietos && x.ruta === "#/escudrina/coloso" && x.entrar === espera[0] && x.siempre === espera[1] && !s.errores.length, `${nombre}: ${espera[1] ? "queda el combate de siempre" : "el botón espera la próxima carga"}`); await s.cerrar();
    }
  } finally { await b.close(); }
  if (AUTOPRUEBA) { if (mal) { console.log(`✓ autoprueba: sin su archivo, la prueba ve que la arena no abre (${mal} de ${vistas})`); return; } console.error("✗ autoprueba: la prueba no vio que la arena no abría"); process.exit(1); }
  if (mal) { console.error(`✗ arena: ${mal} fallos`); process.exit(1); }
  console.log(`✓ la arena del Coloso funciona (${vistas} comprobaciones)`);
})().catch((e) => { console.error(e); process.exit(1); });
