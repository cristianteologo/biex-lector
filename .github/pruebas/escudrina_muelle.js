// Prueba de regresión automática: cambiar entre las 6 pestañas del muelle inferior de Escudriña estando arriba (scrollY = 0)
// debe ocurrir en un solo intercambio de panel, sin saltos en la cabecera ni en la primera tarjeta, sin desplazamiento
// involuntario ni Layout Shift apreciable (móvil y escritorio, con latencia simulada de red).
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");

const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";
const LATENCIA = +(process.env.LATENCIA || 120);

const YO_BASE = {
  apodo: "LectorPrueba",
  inv: "abc123",
  nv: 7,
  nivel: 7,
  rangoNombre: "Semilla",
  xp: 1420,
  xpNivel: 220,
  xpSig: 600,
  dr: 48.5,
  pers: 12,
  persMejor: 19,
  desc: 2,
  renMed: 1,
  dob: 3600e3,
  asegurado: true,
  emb: { l: "α", c: 2 },
  hoy: { f: "2026-12-01", v: 14, m: 18, c: 1, xp: 180 },
  mis: [
    { id: "m1", t: "Lee 10 versos", p: 10, n: 10, hecha: true, xp: 80, dr: 1 },
    { id: "m2", t: "Lee 15 minutos", p: 12, n: 15, hecha: false, xp: 100, dr: 1.5 },
  ],
  piedras: [0, 2, 5],
  lauros: 1,
  frag: 24,
  lk: { k: 1, v: 420, tot: 7957 },
  liga: { r: 2, nom: "Zafiro", pos: 4, tot: 20, xp: 520 },
  mision: { titulo: "Evangelio según Μᾶrκος", p: 14200, meta: 25000, pers: 312, fin: Date.now() + 864e5 * 3 },
  avisos: [
    { id: "a1", t: Date.now() - 1800e3, k: "verso", txt: "Hallaste 0,3 dracmas leyendo Μᾶrκος 2" },
  ],
  comp: null,
  invi: { unidos: 2, conf: 1 },
};

let yoTick = 0;
function mockRespuesta(ruta) {
  const path = ruta.replace(/^.*\/api\/juego/, "").split("?")[0];
  if (path === "/config") return { abierto: true, orden: ["MAT", "MRK", "LUK", "JHN", "ACT", "ROM"], micro: { 2: 15, 3: 5 }, rangos: [{ id: 1, n: "Semilla" }, { id: 2, n: "Brote" }] };
  if (path === "/yo") {
    yoTick++;
    const yo = JSON.parse(JSON.stringify(YO_BASE));
    yo.hoy.m = 18 + (yoTick % 3);
    yo.ts = Date.now();
    return { yo };
  }
  if (path === "/coloso") return { estado: "activo", nombre: "El Coloso de la Tradición", vida: 64000, vidaMax: 100000, cargas: 3, cargasMax: 5, fase: 2, brecha: "muro", fin: Date.now() + 864e5 * 4, top: [{ a: "Ana", d: 1200, e: "α1" }] };
  if (path === "/salas") return { salas: [{ c: "AB12CD", nombre: "Estudio nocturno", lc: "MRK.2", anf: "Esteban", emb: "β2", n: 3, conectados: 3 }] };
  if (path === "/presentes") return { total: 7, libros: { MAT: 2, MRK: 3, JHN: 2 }, caps: { "MRK.2": 3, "MAT.5": 2 }, lectores: [{ a: "Esteban", e: "β2", nv: 8, l: "MRK.2" }] };
  if (path === "/clasificacion") return { lista: [{ p: 1, a: "Ana", nv: 9, xp: 2400, e: "α1", pa: "CO" }, { p: 2, a: "LectorPrueba", nv: 7, xp: 1420, e: "α2", pa: "CO", yo: true }], yo: { p: 2 } };
  if (path === "/prestigio") return { lista: [{ p: 1, ciu: "Bogotá", pa: "CO", xp: 18500, n: 12 }] };
  if (path === "/liga") return { nv: 2, puesto: 4, xp: 520, suben: 5, enGrupo: true, lista: [{ p: 1, a: "Ana", xp: 940, e: "α1", nv: 9 }, { p: 4, a: "LectorPrueba", xp: 520, e: "α2", nv: 7, yo: true }] };
  if (path === "/vivo") return { total: 7, hoy: 42, mision: { k: "MRK", e: 0, total: 14200, meta: 25000, part: 312, ok: false, fin: Date.now() + 864e5 * 3, relevos: 3 } };
  if (path === "/poder") return {
    dr: 48.5, piedras: [1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0],
    av: {
      poder: 340, pts: 2, tot: 8, sem: "2026-W48", precioPunto: 40,
      ef: { v: 2, c: 2, j: 1, p: 1, r: 1, b: 1 },
      fr: { ag: { p: 4, n: 1, a: 0, b: 10 }, go: { p: 2, n: 0, a: 0, b: 10 }, pl: { p: 1, n: 0, a: 0, b: 10 }, lo: { p: 0, n: 0, a: 0, b: 10 }, be: { p: 0, n: 0, a: 0, b: 10 }, bo: { p: 0, n: 0, a: 0, b: 10 }, cf: { p: 0, n: 0, a: 0, b: 10 }, ma: { p: 0, n: 0, a: 0, b: 10 }, do: { p: 0, n: 0, a: 0, b: 10 } },
      eq: { cinto: 1, coraza: 1, calzado: 0, escudo: 1, yelmo: 0, espada: 1 },
      acc: { aura: "aura-oro" }, inv: ["aura-oro"],
    },
    def: {
      ptsNivel: 2,
      atrib: [["v", "Veracidad", "Más experiencia"], ["c", "Confiabilidad", "Más dracmas"], ["j", "Justicia", "Más pruebas"], ["p", "Placidez", "Más bonos"], ["r", "Dicho", "Más daño"], ["b", "Salvífico", "Más cosecha"]],
      fruto: [["ag", "Benevolencia", "Salas", "Bono", ["GAL", 5, 22, 23]], ["go", "Gozo", "Capítulos", "Bono", ["GAL", 5, 22, 23]], ["pl", "Placidez", "Calma", "Bono", ["GAL", 5, 22, 23]], ["lo", "Longanimidad", "Racha", "Bono", ["GAL", 5, 22, 23]], ["be", "Benignidad", "Siembra", "Bono", ["GAL", 5, 22, 23]], ["bo", "Bondad", "Mundo", "Bono", ["GAL", 5, 22, 23]], ["cf", "Confiabilidad", "Pruebas", "Bono", ["GAL", 5, 22, 23]], ["ma", "Mansedumbre", "Repasos", "Bono", ["GAL", 5, 22, 23]], ["do", "Dominio propio", "Metas", "Bono", ["GAL", 5, 22, 23]]],
      piezas: [["cinto", "Cinta", "v"], ["coraza", "Peto", "j"], ["calzado", "Calzado", "p"], ["escudo", "Escudo", "c"], ["yelmo", "Celada", "b"], ["espada", "Espada", "r"]],
      grados: ["Sin forjar", "Lino", "Bronce", "Plata", "Oro", "Bloque precioso"],
      forja: [null, { dr: 40, cantos: 0 }, { dr: 90, cantos: 0 }, { dr: 160, cantos: 1 }, { dr: 260, cantos: 2 }, { dr: 400, cantos: 3 }],
      ranuras: ["aura", "manto", "corona", "sello"],
      acc: [["aura-oro", "aura", "Aura de oro", 80, ""], ["manto-lino", "manto", "Manto de lino", 90, ""], ["corona-olivo", "corona", "Lauro trenzado de olivo", 110, ""], ["sello-lampara", "sello", "Sello de la lámpara", 95, ""]],
      uso: [["descanso", "Descanso", 30, "Cubre un día sin lectura"], ["renuevo", "Renuevo", 80, "Recupera una perseverancia"]],
    },
  };
  if (path === "/arbol") return { raiz: { propia: true, a: "LectorPrueba", d: 2, dc: 1, c: "abc123" }, gens: [[1, 2, 1]], nodos: [{ c: "n1", p: "abc123", k: 1, a: "Pedro", ok: 1, d: 1, h: 0, nv: 3 }] };
  if (path === "/arbol/vivo") return { activos: [] };
  if (path === "/campana") return { total: 120, meta: 500 };
  if (path === "/campana/mia") return { aperturas: 5, inscritos: 2 };
  if (path === "/designacion") return { lista: [] };
  if (path === "/lectura/pendientes") return { pendientes: [] };
  return { ok: true };
}

async function probarVista(browser, nombre, opts) {
  const ctx = await browser.newContext(Object.assign({ bypassCSP: true }, opts));
  await ctx.route("**/api/juego/**", async (route) => {
    const data = mockRespuesta(route.request().url());
    await new Promise((r) => setTimeout(r, LATENCIA));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(data) });
  });
  await ctx.addInitScript((yo) => {
    try {
      localStorage.setItem("biex:intro:visto", "1");
      localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba-123"));
      localStorage.setItem("biex:jg:yo", JSON.stringify(yo));
      localStorage.setItem("biex:jg:guia", "1");
      localStorage.setItem("biex:dsl2", JSON.stringify({ t: Date.now(), k: 9, an: Date.now() }));
    } catch (e) { /* nada */ }
  }, YO_BASE);

  const p = await ctx.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));

  await p.goto(URL + "#/escudrina");
  await p.waitForSelector(".jg-muelle a[data-s='mundo']");
  await p.waitForTimeout(700);

  await p.evaluate(() => {
    window.__arriba = { on: false, ls: [], cabY: [], card1Y: [], panelSwaps: 0, scrollYMax: 0, prevPan: null };
    new PerformanceObserver((l) => {
      if (!window.__arriba.on) return;
      for (const e of l.getEntries()) {
        if (!e.hadRecentInput && e.value > 0.001) {
          const srcs = (e.sources || []).map((s) => {
            const n = s.node;
            if (!n || n.nodeType !== 1) return "?";
            return n.tagName.toLowerCase() + "." + String(n.className || "").trim().split(/\s+/).slice(0, 2).join(".") + " Δ" + Math.round(s.currentRect.y - s.previousRect.y);
          });
          window.__arriba.ls.push({ t: Math.round(performance.now() - window.__arriba.t0), v: +e.value.toFixed(4), srcs });
        }
      }
    }).observe({ type: "layout-shift", buffered: false });
    const tick = () => {
      const S = window.__arriba;
      if (S.on) {
        const pan = document.querySelector("#vista .panel.jg");
        if (pan && pan !== S.prevPan) { S.panelSwaps++; S.prevPan = pan; }
        if (S.panelSwaps >= 1) {
          const cab = document.querySelector("#vista .panel.jg .jg-cab2");
          if (cab) S.cabY.push(Math.round(cab.getBoundingClientRect().top));
          const c1 = document.querySelector("#vista .panel.jg .jg-coloso, #vista .panel.jg .jg-tarjeta, #vista .panel.jg .ap-heroe, #vista .panel.jg .jg-perfil");
          if (c1) S.card1Y.push(Math.round(c1.getBoundingClientRect().top));
        }
        if (window.scrollY > S.scrollYMax) S.scrollYMax = Math.round(window.scrollY);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  const SECS = ["hoy", "mundo", "tesoro", "arbol", "juntos", "mas"];
  let fallos = 0;
  for (let vuelta = 1; vuelta <= 2; vuelta++) {
    for (let i = 0; i < SECS.length; i++) {
      const de = SECS[i], a = SECS[(i + 1) % SECS.length];
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(100);
      await p.evaluate(() => {
        const S = window.__arriba;
        S.ls = []; S.cabY = []; S.card1Y = []; S.panelSwaps = 0; S.scrollYMax = 0;
        S.prevPan = document.querySelector("#vista .panel.jg");
        S.t0 = performance.now(); S.on = true;
      });
      await p.evaluate((s) => {
        const el = document.querySelector('.jg-muelle a[data-s="' + s + '"]');
        el.removeAttribute("data-n");
        el.click();
      }, a);
      await p.waitForTimeout(750);
      const r = await p.evaluate(() => {
        const S = window.__arriba; S.on = false;
        const rango = (arr) => arr.length ? Math.max(...arr) - Math.min(...arr) : 0;
        const lsTot = +S.ls.reduce((acc, x) => acc + x.v, 0).toFixed(4);
        return { swaps: S.panelSwaps, cabMov: rango(S.cabY), card1Mov: rango(S.card1Y), scrollYMax: S.scrollYMax, lsTot, ls: S.ls.slice(0, 4) };
      });
      const mal = r.swaps > 1 || r.cabMov > 3 || r.card1Mov > 3 || r.lsTot > 0.02 || r.scrollYMax > 3;
      if (mal) {
        fallos++;
        console.error(`✗ [${nombre} v${vuelta}] ${de} → ${a} | swaps=${r.swaps} cabΔ=${r.cabMov}px card1Δ=${r.card1Mov}px scrollMax=${r.scrollYMax}px CLS=${r.lsTot}` + (r.ls.length ? " | " + r.ls.map((x) => `${x.t}ms:${x.v}(${x.srcs.join(",")})`).join("; ") : ""));
      }
    }
  }
  // Al salir la barra está desplegada. Al volver se ha retirado. El bloque tiene que conservar su lugar.
  if (opts.isMobile) {
    const ir = async (s) => {
      await p.tap('.jg-muelle a[data-s="' + s + '"]');
      await p.waitForFunction((s) => document.querySelector("#vista .panel.jg")?.__jgK === s && !document.querySelector("#vista .jg-resto,#vista .jg-reserva"), s);
    };
    await ir("arbol");
    await p.waitForSelector("#vista .ap-dos", { state: "attached" });
    await p.evaluate(() => document.fonts.ready);
    const barra = await p.addStyleTag({ content: "header.barra{transform:none!important;transition:none!important}" });
    await p.evaluate(() => window.scrollTo({ top: Math.round((document.documentElement.scrollHeight - innerHeight) * 0.42), behavior: "instant" }));
    await p.waitForTimeout(450);
    const foto = () => p.evaluate(() => ({
      bloque: document.querySelector("#vista .jg.ap").getBoundingClientRect().top,
      borde: Math.max(0, document.querySelector("header.barra").getBoundingClientRect().bottom), y: scrollY
    }));
    const antes = await foto();
    await ir("tesoro");
    await barra.evaluate((e) => { e.textContent = "header.barra{transform:translateY(-200%)!important;transition:none!important}"; });
    await ir("arbol");
    await p.waitForSelector("#vista .ap-dos", { state: "attached" });
    const despues = await foto(), salto = Math.abs(despues.bloque - antes.bloque);
    const bien = antes.borde > 1 && despues.borde === 0 && antes.y > 100 && salto <= 1;
    if (!bien) fallos++;
    console.log((bien ? "✓ " : "✗ ") + "Árbol con cambio de barra " + antes.borde + " → " + despues.borde + " px, desplazamiento del bloque " + salto + " px");
  }
  await ctx.close();
  if (errores.length) {
    fallos += errores.length;
    console.error(`✗ [${nombre}] Errores JS: ${errores.join("; ")}`);
  }
  return fallos;
}

(async () => {
  const b = await chromium.launch();
  let fallos = 0;
  try {
    fallos += await probarVista(b, "móvil", { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });
    fallos += await probarVista(b, "escritorio", { viewport: { width: 1280, height: 800 } });
  } finally {
    await b.close();
  }
  if (fallos) {
    console.error(`✗ escudrina_muelle: ${fallos} fallos`);
    process.exit(1);
  }
  console.log("✓ Escudriña muelle sin micro-sobresaltos arriba (24 transiciones, móvil y escritorio)");
})();
