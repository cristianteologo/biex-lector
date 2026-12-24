// Regresión automática de navegación cálida (alTope), Pulso léxico + Atrás, visibilidad de «Leído» bajo zoom/tamaño,
// flotantes laterales y tope de «Leído» multi-pantalla + iframe Wix cross-origin, Formas del lema (iluminación múltiple + Atrás) y Novedades.
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const http = require("http");
const { URL: NodeURL } = require("url");
const { chromium } = require("playwright");

const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";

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
  hoy: { f: "2026-12-06", v: 14, m: 18, c: 1, xp: 180 },
  mis: [
    { id: "m1", t: "Lee 10 versos", p: 10, n: 10, hecha: true, xp: 80, dr: 1 },
    { id: "m2", t: "Lee 15 minutos", p: 12, n: 15, hecha: false, xp: 100, dr: 1.5 },
  ],
  piedras: [0, 2, 5],
  lauros: 1,
  frag: { n: 0, c: 5, meta: 70, pz: 5, za: 2 },
  lk: { k: 1, v: 420, tot: 7957 },
  liga: { r: 2, nom: "Zafiro", pos: 4, tot: 20, xp: 520 },
  mision: { k: "MRK", e: 0, titulo: "Evangelio según Μᾶrκος", p: 14200, meta: 25000, pers: 312, fin: Date.now() + 864e5 * 3 },
  misAporte: 42,
  avisos: [
    { id: "a1", t: Date.now() - 1800e3, k: "verso", txt: "Hallaste 0,3 dracmas leyendo Μᾶrκος 2" },
  ],
  comp: null,
  invi: { unidos: 2, conf: 1 },
};

function mockJuego(ruta) {
  const path = ruta.replace(/^.*\/api\/juego/, "").split("?")[0];
  if (path === "/config") return { abierto: true, misMin: 10, orden: ["MAT", "MRK", "LUK", "JHN", "ACT", "ROM"], micro: { 2: 15, 3: 5 }, rangos: [{ id: 1, n: "Semilla" }, { id: 2, n: "Brote" }] };
  if (path === "/yo") return { yo: Object.assign({}, YO_BASE, { ts: Date.now() }) };
  if (path === "/vivo") return { total: 7, hoy: 42, mision: { k: "MRK", e: 0, tipo: "versos", total: 14200, meta: 25000, part: 312, ok: false, fin: Date.now() + 864e5 * 3, relevos: 3 } };
  if (path === "/presencia") return { ok: true, cap: 0, libro: 0, total: 7 };
  if (path === "/presentes") return { total: 7, libros: { JHN: 3 }, caps: { "JHN.2": 2 }, lectores: [] };
  if (path === "/lectura/pendientes") return { pendientes: [] };
  if (path === "/cap/estado") return { leido: false, seg: 0, marcas: [] };
  return { ok: true };
}

// La conexión en vivo de quién lee (/presentes/ws) también se simula (L46): ctx.route no toca las conexiones WebSocket, y sin esto la
// prueba abría una a producción y la píldora salía o no según quién leyera en ese momento. Llega a los 300 ms de abrir, cuando el
// capítulo ya se dibujó (como la que se veía un cuadro sobre la cabecera), con tres personas leyendo.
const PRES_VIVO = JSON.stringify({ t: "pres", p: { total: 3, libros: { LUK: 3 }, caps: { "LUK.1": 3 }, lectores: [] }, salas: [] });
async function silenciarJuego(ctx) {
  await ctx.route("**/api/juego/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(mockJuego(route.request().url())),
    });
  });
  await ctx.routeWebSocket(/\/presentes\/ws/, (ws) => {
    ws.onMessage((m) => { if (m === "ping") ws.send("pong"); });
    setTimeout(() => { try { ws.send(PRES_VIVO); } catch (e) { /* ya cerrada */ } }, 300);
  });
}

// En cada cuadro (L46), ningún ícono flotante visible queda sobre la cabecera del capítulo (arriba del primer verso): un solo cuadro ya
// se ve como un destello y mirar cada 200 ms no lo atrapa (así pasó la píldora de quién lee recién llegada, un cuadro con el acople viejo).
// Se mira justo después de pintar cada cuadro (con un setTimeout pedido desde el cuadro): lo que se vio, no un paso intermedio que el
// observador de tamaños corrige antes de pintar. Se pone con addInitScript y se lee con exigirCuadrosLimpios al terminar cada caso.
function vigilarCuadros() {
  const cab = (window.__flCab = []);
  const SEL = "body > .adelante.vis:not(.m-adelante), .faro-btn, .jnm-fl, .jg-med, .saltos-rap.vis, .jg-pres-pill";
  const visible = (e) => {
    if (e.hidden || e.classList.contains("en-pie")) return false;
    let op = 1;
    for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
      const cs = getComputedStyle(x);
      if (cs.display === "none" || cs.visibility === "hidden") return false;
      op *= +cs.opacity;
    }
    const r = e.getBoundingClientRect();
    return op > 0.3 && r.bottom > 0 && r.top < innerHeight && r.width > 2;
  };
  const paso = () => {
    try {
      const v = [...document.querySelectorAll("#vista .hoja .vl, #vista .hoja .vs")].find((e) => e.getBoundingClientRect().height > 0);
      if (v && cab.length < 12) {
        const v1 = v.getBoundingClientRect().top;
        const els = [...document.querySelectorAll(SEL)].filter(visible);
        const bo = document.querySelector(".jg-med:not(.en-pie) .jg-bonos");
        if (bo && bo.childElementCount && els.some((e) => e.matches(".jg-med"))) els.push(bo);
        for (const e of els) {
          const t = e.getBoundingClientRect().top;
          if (t < v1 - 2) cab.push(`${e.className.split(" ")[0]} sobre la cabecera en un cuadro (arriba ${Math.round(t)}, primer verso ${Math.round(v1)}, y=${Math.round(scrollY)}, ${Math.round(performance.now())} ms)`);
        }
      }
    } catch (e) { /* la vista cambia */ }
    requestAnimationFrame(() => setTimeout(paso, 0));
  };
  requestAnimationFrame(() => setTimeout(paso, 0));
}
async function exigirCuadrosLimpios(target, etiqueta) {
  const cab = await target.evaluate(() => window.__flCab || []);
  if (cab.length) throw new Error(`Íconos flotantes sobre la cabecera en ${etiqueta}:\n  ` + cab.slice(0, 6).join("\n  "));
}

async function esperarCapituloJhn2(page) {
  await page.waitForSelector("#vista .hoja #v1", { timeout: 15000 });
  await page.waitForSelector("#vista .hoja .ps-cap", { timeout: 15000 });
}

async function abrirPulsoYEsperar(page) {
  await page.evaluate(() => {
    const det = document.querySelector("#vista .hoja .ps-cap");
    if (det) det.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await page.waitForTimeout(150);
  const yaAbierto = await page.evaluate(() => {
    const det = document.querySelector("#vista .hoja .ps-cap");
    return !!(det && det.open);
  });
  if (!yaAbierto) {
    await page.click("#vista .hoja .ps-cap summary");
  }
  await page.waitForFunction(() => {
    const det = document.querySelector("#vista .hoja .ps-cap");
    return !!(det && det.open && det.dataset.psListo === "2" && det.querySelector(".ps-raices a"));
  }, { timeout: 15000 });
  await page.waitForTimeout(120);
}

async function probarNavegacionYAlTope(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, bypassCSP: true });
  await ctx.addInitScript(() => {
    try { localStorage.setItem("biex:intro:visto", "1"); } catch (e) { /* nada */ }
  });
  const p = await ctx.newPage();
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));

  await p.goto(URL + "#/JHN/2", { waitUntil: "domcontentloaded" });
  await esperarCapituloJhn2(p);
  await abrirPulsoYEsperar(p);

  const enlaces = await p.evaluate(() => {
    const det = document.querySelector("#vista .hoja .ps-cap");
    const raiz = det.querySelector('.ps-raices a[href^="#/raiz/"]');
    const rara = det.querySelector('.ps-rara a[href], a[href^="#/lema/"]');
    return {
      raizHref: raiz ? raiz.getAttribute("href") : null,
      raraHref: rara ? rara.getAttribute("href") : null,
    };
  });
  if (!enlaces.raizHref || !enlaces.raraHref) {
    throw new Error("No se encontraron enlaces .ps-raices / .ps-rara en #/JHN/2: " + JSON.stringify(enlaces));
  }

  // 1) Barrido alTope() con caché caliente (primera y segunda visita desde JHN/2 scrolleado)
  const rutas = [
    enlaces.raizHref,
    enlaces.raraHref,
    "#/raices",
    "#/lema",
    "#/analizar",
    "#/buscar",
    "#/raices/repaso",
    "#/constelacion",
    "#/sinopsis",
    "#/paralelos/GEN/1",
    "#/cronologia",
    "#/mapa",
    // Segunda visita con caché léxica/corpus caliente
    "#/raices",
    "#/lema",
    "#/analizar",
    "#/buscar",
    "#/raices/repaso",
    enlaces.raizHref,
    enlaces.raraHref,
  ];

  for (let i = 0; i < rutas.length; i++) {
    const ruta = rutas[i];
    await p.evaluate(() => {
      location.hash = "#/JHN/2";
    });
    await esperarCapituloJhn2(p);
    await p.evaluate(() => {
      window.scrollTo({ top: Math.max(400, document.documentElement.scrollHeight - window.innerHeight), left: 0, behavior: "instant" });
    });
    await p.waitForTimeout(120);
    const antesY = await p.evaluate(() => window.scrollY);
    if (antesY < 100) throw new Error("Precondición fallida: #/JHN/2 no se desplazó antes de ir a " + ruta + " (scrollY=" + antesY + ")");

    await p.evaluate((r) => { location.hash = r; }, ruta);
    await p.waitForFunction((r) => {
      const h = location.hash;
      return (h === r || h.startsWith(r.split("?")[0])) && !document.querySelector("#vista .hoja") && !!document.querySelector("#vista > *");
    }, ruta, { timeout: 15000 });
    await p.waitForTimeout(350);

    const sy = await p.evaluate(() => Math.round(window.scrollY));
    if (sy > 4) {
      throw new Error(`Fallo alTope() en ${ruta} (paso ${i + 1}): scrollY=${sy}`);
    }
  }

  // 2) Ida y vuelta desde Pulso léxico (.ps-raices y .ps-rara) sin recarga y conservando .ps-cap.open + scrollY
  await p.goto(URL + "#/JHN/2", { waitUntil: "domcontentloaded" });
  await esperarCapituloJhn2(p);
  await p.evaluate(() => { window.__navGuard = 1; });
  await abrirPulsoYEsperar(p);

  const probarIdaYVuelta = async (selector, destinoPrefijo, etiqueta) => {
    const y0 = await p.evaluate((sel) => {
      const a = document.querySelector(sel);
      if (a) a.scrollIntoView({ block: "center", behavior: "instant" });
      return Math.round(window.scrollY);
    }, selector);
    await p.waitForTimeout(220);
    const y0Estable = await p.evaluate(() => Math.round(window.scrollY));

    await Promise.all([
      p.waitForFunction((pref) => location.hash.startsWith(pref), destinoPrefijo, { timeout: 12000 }),
      p.click(selector),
    ]);
    await p.waitForTimeout(320);

    const dest = await p.evaluate(() => ({ y: Math.round(window.scrollY), guard: window.__navGuard }));
    if (dest.y > 4) throw new Error(`Fallo scrollY<=4 al entrar desde ${etiqueta}: ${dest.y}`);
    if (dest.guard !== 1) throw new Error(`Recarga inesperada al entrar desde ${etiqueta}`);

    await Promise.all([
      p.waitForFunction(() => location.hash.startsWith("#/JHN/2") && !!document.querySelector("#vista .hoja .ps-cap"), null, { timeout: 12000 }),
      p.goBack(),
    ]);
    await p.waitForFunction(() => {
      const det = document.querySelector("#vista .hoja .ps-cap");
      return !!(det && det.dataset.psListo === "2");
    }, null, { timeout: 12000 });
    await p.waitForTimeout(750);

    const regreso = await p.evaluate(() => {
      const det = document.querySelector("#vista .hoja .ps-cap");
      return {
        guard: window.__navGuard,
        abierto: !!(det && det.open),
        y: Math.round(window.scrollY),
      };
    });
    if (regreso.guard !== 1) throw new Error(`Atrás desde ${etiqueta} recargó la página`);
    if (!regreso.abierto) throw new Error(`Atrás desde ${etiqueta} cerró .ps-cap`);
    if (Math.abs(regreso.y - y0Estable) > 14) {
      throw new Error(`Atrás desde ${etiqueta} perdió posición: esperado≈${y0Estable} (±14), obtenido=${regreso.y} (pre=${y0})`);
    }
  };

  await probarIdaYVuelta('#vista .hoja .ps-cap .ps-raices a[href^="#/raiz/"]', "#/raiz/", "Pulso .ps-raices");
  await probarIdaYVuelta('#vista .hoja .ps-cap .ps-rara a[href], #vista .hoja .ps-cap a[href^="#/lema/"]', "#/lema/", "Pulso .ps-rara");

  await ctx.close();
  if (errores.length) throw new Error("Errores JS en navegación/Pulso: " + errores.join("; "));
  console.log("✓ regresión alTope (19 visitas cálidas/frías) y Atrás en Pulso léxico (.ps-raices + .ps-rara)");
}

async function verificarLeidoEnPantalla(p, etiqueta) {
  await p.evaluate(() => {
    const v = document.getElementById("v2") || document.getElementById("v1");
    if (v) v.scrollIntoView({ block: "center", behavior: "instant" });
    window.dispatchEvent(new Event("scroll"));
  });
  await p.waitForFunction(() => {
    const pie = document.querySelector(".jg-pie");
    const lb = document.querySelector(".jg-lb");
    const okPie = pie && !pie.hidden && pie.getBoundingClientRect().width > 20;
    const okLb = lb && !lb.classList.contains("fuera") && lb.getBoundingClientRect().width > 20;
    return !!(okPie || okLb);
  }, { timeout: 10000 });
  await p.waitForTimeout(180);

  const est = await p.evaluate(() => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const medir = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
    };
    const pie = document.querySelector(".jg-pie");
    const lb = document.querySelector(".jg-lb");
    const pieVis = !!(pie && !pie.hidden);
    const lbVis = !!(lb && !lb.classList.contains("fuera"));
    return {
      vw, vh,
      zoom: document.getElementById("vista") ? document.getElementById("vista").style.zoom : "",
      pieVis, lbVis,
      pieRect: pieVis ? medir(pie) : null,
      lbRect: lbVis ? medir(lb) : null,
    };
  });

  const comprobarCaja = (caja, nombre) => {
    const ok = caja && caja.w > 20 && caja.h >= 12 && caja.l >= -1 && caja.t >= -1 && caja.r <= est.vw + 1 && caja.b <= est.vh + 1;
    if (!ok) {
      throw new Error(`«Leído» (${nombre}) fuera de pantalla en ${etiqueta}: caja=${JSON.stringify(caja)} viewport=${est.vw}x${est.vh} zoom="${est.zoom}"`);
    }
  };

  if (!est.pieVis && !est.lbVis) {
    throw new Error(`Ni .jg-pie ni .jg-lb visibles en ${etiqueta}`);
  }
  if (est.lbVis) comprobarCaja(est.lbRect, ".jg-lb");
  if (est.pieVis) comprobarCaja(est.pieRect, ".jg-pie");
}

async function probarLeidoTamZoomYNovedades(browser) {
  const errores = [];

  // 1) Móvil: tamaños 1, 5, 9
  for (const tam of [1, 5, 9]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, bypassCSP: true });
    await silenciarJuego(ctx);
    await ctx.addInitScript(({ yo, t }) => {
      try {
        localStorage.setItem("biex:intro:visto", "1");
        localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba-123"));
        localStorage.setItem("biex:jg:yo", JSON.stringify(yo));
        localStorage.setItem("biex:jg:guia", "1");
        localStorage.setItem("biex:ap", JSON.stringify({ tam: t, v: 9, rst: 1 }));
      } catch (e) { /* nada */ }
    }, { yo: YO_BASE, t: tam });
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errores.push(`móvil tam=${tam}: ${e.message}`));
    await p.goto(URL + "#/JHN/2", { waitUntil: "domcontentloaded" });
    await esperarCapituloJhn2(p);
    await verificarLeidoEnPantalla(p, `móvil tam=${tam}`);
    await ctx.close();
  }

  // 2) Escritorio: tamaños 1, 5, 9 + Ctrl+rueda zoom (1×, 1.5×, 2×, 2.5×) + Auditoría de Novedades
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, bypassCSP: true });
  await silenciarJuego(ctx);
  await ctx.addInitScript((yo) => {
    try {
      localStorage.setItem("biex:intro:visto", "1");
      localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba-123"));
      localStorage.setItem("biex:jg:yo", JSON.stringify(yo));
      localStorage.setItem("biex:jg:guia", "1");
      localStorage.setItem("biex:ap", JSON.stringify({ tam: 1, v: 9, rst: 1 }));
    } catch (e) { /* nada */ }
  }, YO_BASE);
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errores.push(`escritorio: ${e.message}`));

  const elegirTam = async (nuevoTam) => {
    await p.click("button.btn-aa");
    await p.waitForSelector(".modal[open] .ap-tams button", { timeout: 8000 });
    const btns = p.locator(".modal[open] .ap-tams button");
    await btns.nth(nuevoTam - 1).click();
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => !document.querySelector(".modal[open]"), { timeout: 8000 });
    await p.waitForTimeout(200);
  };

  await p.goto(URL + "#/JHN/2", { waitUntil: "domcontentloaded" });
  await esperarCapituloJhn2(p);

  for (const tam of [1, 5, 9]) {
    if (tam !== 1) await elegirTam(tam);
    await verificarLeidoEnPantalla(p, `escritorio tam=${tam}`);
  }

  // Restablecer tamaño 5 antes de probar zoom por pellizco (Ctrl + rueda)
  await elegirTam(5);
  await verificarLeidoEnPantalla(p, "escritorio zoom=1x");

  await p.mouse.move(640, 400);
  for (const objetivo of [1.5, 2.0, 2.5]) {
    await p.keyboard.down("Control");
    for (let pasos = 0; pasos < 12; pasos++) {
      const actual = await p.evaluate(() => parseFloat(document.getElementById("vista").style.zoom || "1") || 1);
      if (actual >= objetivo - 0.08) break;
      await p.mouse.wheel(0, -180);
      await p.waitForTimeout(60);
    }
    await p.keyboard.up("Control");
    await p.waitForTimeout(320);
    const zReal = await p.evaluate(() => parseFloat(document.getElementById("vista").style.zoom || "1") || 1);
    if (zReal < objetivo - 0.25) {
      throw new Error(`Ctrl+wheel no elevó el zoom de #vista hacia ${objetivo}x (obtenido=${zReal})`);
    }
    await verificarLeidoEnPantalla(p, `escritorio zoom≈${zReal.toFixed(2)}x (meta ${objetivo}x)`);
  }

  // 3) Auditoría de Novedades en window.__biexJg.novedades
  const novAudit = await p.evaluate(() => {
    const nov = window.__biexJg && window.__biexJg.novedades;
    if (!nov) return { ok: false, err: "Falta window.__biexJg.novedades" };
    const req = ["cofre", "prueba", "raro", "misionHoy", "diaCompleto", "capLeido", "destello", "frag", "drl", "recupera", "mision", "liga", "coloso", "ajedrez", "cosecha", "sorpresa"];
    const faltan = req.filter((k) => typeof nov.NOVEDAD[k] !== "function");
    const sinc = nov.sincronizarNov3d([{ k: "futuro_prueba", t: Date.now(), txt: "Prueba futura", dr: 5 }]);
    const retenido = sinc.find((x) => x.k === "futuro_prueba");
    const texto = nov.textoNovedad({ k: "futuro_prueba", t: Date.now(), txt: "Prueba futura", dr: 5 });
    return { ok: true, faltan, tieneRetenido: !!retenido, texto };
  });
  if (!novAudit.ok) throw new Error(novAudit.err);
  if (novAudit.faltan.length) throw new Error("Faltan claves en NOVEDAD: " + novAudit.faltan.join(", "));
  if (!novAudit.tieneRetenido) throw new Error("sincronizarNov3d descartó clave futura desconocida (futuro_prueba)");
  if (!novAudit.texto || !novAudit.texto.includes("Prueba futura")) {
    throw new Error("textoNovedad no formateó clave futura desconocida: " + JSON.stringify(novAudit.texto));
  }

  await ctx.close();
  if (errores.length) throw new Error("Errores JS en Leído/zoom/Novedades: " + errores.join("; "));
  console.log("✓ Visibilidad de «Leído» (tam 1/5/9 móvil+escritorio, zoom 1×..2.5×) y auditoría de Novedades");
}

async function verificarEstadoEnScroll(target, etiqueta) {
  const medirFlot = async (pasoNom) => {
    await target.waitForTimeout(340);
    return target.evaluate((paso) => {
      const leer = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return { existe: false };
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return {
          existe: true,
          hidden: !!el.hidden,
          enPie: el.classList.contains("en-pie"),
          fuera: el.classList.contains("fuera"),
          op: parseFloat(cs.opacity || "0"),
          t: Math.round(r.top),
          b: Math.round(r.bottom),
          l: Math.round(r.left),
          r: Math.round(r.right),
        };
      };
      let barBottom = 0;
      for (const q of ["header.barra", ".barra-hoja"]) {
        const el = document.querySelector(q);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (q === ".barra-hoja" && !el.classList.contains("bh-pegada") && r.top > 96) continue;
        if (r.top < 240 && r.bottom > barBottom) barBottom = r.bottom;
      }
      const fin = document.querySelector("#vista .fin-leido");
      return {
        paso,
        sy: Math.round(window.scrollY),
        vh: window.innerHeight,
        maxS: Math.max(0, Math.round(document.documentElement.scrollHeight - window.innerHeight)),
        barBottom: Math.round(barBottom),
        finTop: fin ? Math.round(fin.getBoundingClientRect().top) : null,
        jnm: leer(".jnm-fl"),
        faro: leer(".faro-btn"),
        med: leer(".jg-med"),
        sr: leer(".saltos-rap"),
        lb: leer(".jg-lb"),
      };
    }, pasoNom);
  };

  const exigirVisibles = (snap, lista) => {
    for (const k of lista) {
      const it = snap[k];
      if (!it || !it.existe || it.hidden) continue;
      if (it.enPie || it.op <= 0.5) {
        throw new Error(`Icono ${k} oculto indebidamente en ${etiqueta} (${snap.paso}): ${JSON.stringify(it)} (sy=${snap.sy}, vh=${snap.vh}, finTop=${snap.finTop})`);
      }
    }
  };

  const exigirLbSinSolape = (snap) => {
    const lb = snap.lb;
    if (!lb || !lb.existe) throw new Error(`Falta .jg-lb en ${etiqueta} (${snap.paso})`);
    const oculto = lb.enPie || lb.fuera || lb.op < 0.05;
    if (!oculto && lb.t < snap.barBottom + 4) {
      throw new Error(`SOLAPE de .jg-lb con barras superiores en ${etiqueta} (${snap.paso}): lbTop=${lb.t}, barBottom=${snap.barBottom}, lb=${JSON.stringify(lb)}`);
    }
  };

  const esperarVisibles = async (sels) => {
    await target.waitForFunction((lista) => {
      for (const s of lista) {
        const el = document.querySelector(s);
        if (!el || el.hidden) continue;
        if (s === ".saltos-rap" && !el.classList.contains("vis")) return false;
        if (el.classList.contains("en-pie") || parseFloat(getComputedStyle(el).opacity || "0") <= 0.5) return false;
      }
      return true;
    }, sels, { timeout: 5000 });
  };

  // y = 0: cada lado espera al primer verso (BiEx, 7-dic-2026): lo comprueba exigirLlegadaConElTexto

  await target.evaluate(() => {
    const v1 = document.getElementById("v1");
    const yV1 = v1 ? Math.max(420, Math.round(window.scrollY + v1.getBoundingClientRect().top - window.innerHeight * 0.4)) : 420;
    window.scrollTo(0, yV1);
  });
  await target.waitForFunction(() => {
    const lb = document.querySelector(".jg-lb");
    return !!(lb && !lb.classList.contains("fuera") && !lb.classList.contains("en-pie") && parseFloat(getComputedStyle(lb).opacity || "0") > 0.5);
  }, null, { timeout: 15000 });
  await esperarVisibles([".jnm-fl", ".faro-btn", ".jg-med", ".saltos-rap"]);
  const s420 = await medirFlot("y=420");
  exigirVisibles(s420, ["jnm", "faro", "med", "sr"]);
  if (s420.lb.fuera || s420.lb.enPie || s420.lb.op < 0.5) {
    throw new Error(`«Leído» (.jg-lb) no visible en lectura inicial (${etiqueta}): ${JSON.stringify(s420.lb)}`);
  }

  await target.evaluate(() => window.scrollTo(0, 2200));
  await esperarVisibles([".jnm-fl", ".faro-btn", ".jg-med", ".saltos-rap"]);
  const s2200 = await medirFlot("y=2200");
  exigirVisibles(s2200, ["jnm", "faro", "med", "sr"]);

  // Antes de entrar .fin-leido y justo al asomar en el borde inferior (vh - 50): .jnm-fl sigue arriba y visible
  await target.evaluate(() => {
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, Math.max(0, max - 950));
  });
  await target.waitForTimeout(180);
  const sAntesFin = await medirFlot("max-950");
  if (sAntesFin.finTop == null || sAntesFin.finTop > sAntesFin.vh) {
    await esperarVisibles([".jnm-fl", ".faro-btn", ".jg-med", ".saltos-rap"]);
    const sAntesFin2 = await medirFlot("max-950");
    exigirVisibles(sAntesFin2, ["jnm", "faro", "med", "sr"]);
  }

  await target.evaluate(() => {
    const fin = document.querySelector("#vista .fin-leido");
    if (!fin) return;
    const dy = fin.getBoundingClientRect().top - (window.innerHeight - 50);
    window.scrollBy(0, Math.round(dy));
  });
  await target.waitForTimeout(180);
  // Cada lado se aparta entero (BiEx, 7-dic-2026): Jünemann y el Faro van con el escudo, nunca uno a la vista y otro apartado
  // (antes se exigía que Jünemann siguiera visible aunque el escudo se apartara: el lado quedaba partido sobre el texto)
  const sFinAsoma = await medirFlot("fin-en-vh-50");
  for (const k of ["jnm", "faro"]) {
    const a = sFinAsoma[k], m = sFinAsoma.med;
    if (!a || !m || !a.existe || !m.existe || a.hidden || m.hidden) continue;
    if ((a.enPie || a.op <= 0.5) !== (m.enPie || m.op <= 0.5)) {
      throw new Error(`Lado izquierdo partido en ${etiqueta} (fin-en-vh-50): ${k}=${JSON.stringify(a)} med=${JSON.stringify(m)}`);
    }
  }

  // Al pie completo: .jg-lb no puede solapar .barra-hoja ni header.barra
  await target.evaluate(() => {
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, max);
  });
  await target.waitForFunction(() => {
    const lb = document.querySelector(".jg-lb");
    if (!lb) return false;
    const cs = getComputedStyle(lb);
    const oculto = (lb.classList.contains("en-pie") || lb.classList.contains("fuera")) && parseFloat(cs.opacity || "0") < 0.05;
    if (oculto) return true;
    let barBottom = 0;
    for (const q of ["header.barra", ".barra-hoja"]) {
      const el = document.querySelector(q);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (q === ".barra-hoja" && !el.classList.contains("bh-pegada") && r.top > 96) continue;
      if (r.top < 240 && r.bottom > barBottom) barBottom = r.bottom;
    }
    return lb.getBoundingClientRect().top >= barBottom + 4;
  }, null, { timeout: 5000 });
  const sFondo = await medirFlot("fondo");
  exigirLbSinSolape(sFondo);

  // Al subir de nuevo a y=420, los flotantes laterales vuelven a mostrarse (no quedan atrapados en .en-pie)
  await target.evaluate(() => window.scrollTo(0, 420));
  await esperarVisibles([".jnm-fl", ".faro-btn", ".jg-med", ".saltos-rap"]);
  const sVuelta = await medirFlot("vuelta-420");
  exigirVisibles(sVuelta, ["jnm", "faro", "med", "sr"]);
}

// Íconos flotantes de abajo al final del capítulo (BiEx, 7-dic-2026): cada lado se aparta ENTERO (nunca el escudo sí y el Faro y
// Jünemann no), ningún ícono visible queda encima de lo que sigue al último verso (el botón y su nota, el pulso, la presencia, los
// capítulos vecinos, el pie) y ningún lado se aparta sin nada a menos de 60 px. Recorre el final del capítulo de 24 en 24 px.
// Con el acople (BiEx, 7-dic-2026: «desaparecen muy rápido al final de la página»), lo que sigue al último verso empuja cada lado
// hacia arriba y el lado se aparta solo cuando lo alto de su franja llegó al 40 % de la pantalla: nunca antes.
async function exigirLadosEnteros(target, etiqueta) {
  const ICON = { izq: ["body > .adelante.vis:not(.m-adelante)", ".jnm-fl", ".faro-btn", ".jg-med"], der: [".saltos-rap"], libre: [".jg-pres-pill"] };
  const acople = await target.evaluate(() => typeof ScrollTimeline === "function");
  const info = await target.evaluate(() => {
    const f = document.querySelector("#vista .fin-leido");
    return f ? { max: document.documentElement.scrollHeight - innerHeight, finY: scrollY + f.getBoundingClientRect().top, vh: innerHeight } : null;
  });
  if (!info) throw new Error(`Falta .fin-leido en ${etiqueta}`);
  const fallos = [];
  for (let y = Math.max(0, Math.round(info.finY - info.vh - 40)); y <= info.max + 1; y += 24) {
    await target.evaluate((y) => window.scrollTo(0, y), y);
    await target.waitForTimeout(240);
    const m = await target.evaluate((ICON) => {
      const vh = innerHeight;
      const visible = (e) => {
        if (e.classList.contains("en-pie")) return false; // apartado: se difumina en medio segundo (L75); que termine de irse se mira al final
        let op = 1;
        for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
          const cs = getComputedStyle(x);
          if (cs.display === "none" || cs.visibility === "hidden") return false;
          op *= +cs.opacity;
        }
        return op > 0.3;
      };
      const caja = (e) => { const r = e.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right }; };
      // su borde de arriba sin lo que lo mueve y lo achica al irse (.en-pie)
      const arriba = (e) => { const r = e.getBoundingClientRect(), tr = getComputedStyle(e).transform, m = tr && tr !== "none" ? new DOMMatrixReadOnly(tr) : null; return m && m.d ? r.top - m.f - (r.height / m.d) * (1 - m.d) / 2 : r.top; };
      const obst = [];
      for (const f of document.querySelectorAll("#vista .fin-leido")) { if (!f.children.length) obst.push(f); else for (const c of f.children) obst.push(c); }
      for (const e of document.querySelectorAll("#vista .ps-cap, #vista nav.fin-cap, #vista .jg-pres, footer.pie-a")) obst.push(e);
      const ob = obst.map((e) => Object.assign(caja(e), { n: (e.className || e.tagName).toString().split(" ")[0] })).filter((r) => r.b > 0 && r.t < vh && r.r - r.l > 2);
      const out = { sy: Math.round(scrollY), lados: {} };
      for (const lado of ["izq", "der"]) {
        const els = ICON[lado].map((s) => document.querySelector(s)).filter((e) => e && !e.hidden);
        out.lados[lado] = els.map((e) => ({ n: e.className.split(" ")[0], v: visible(e), c: caja(e), t0: arriba(e) }));
      }
      // la presencia va con el lado donde está (como en el lector) o sola, si va al centro
      for (const e of ICON.libre.map((s) => document.querySelector(s)).filter((e) => e && !e.hidden)) {
        const c = caja(e), cx = (c.l + c.r) / 2, lado = cx < innerWidth * 0.36 ? "izq" : cx > innerWidth * 0.64 ? "der" : "centro";
        (out.lados[lado] = out.lados[lado] || []).push({ n: e.className.split(" ")[0], v: visible(e), c, t0: arriba(e) });
      }
      out.vh = vh;
      out.ob = ob;
      return out;
    }, ICON);
    for (const lado of Object.keys(m.lados)) {
      const st = m.lados[lado];
      if (!st.length) continue;
      const nv = st.filter((x) => x.v).length;
      if (nv && nv < st.length) fallos.push(`lado ${lado} partido en y=${m.sy}: ` + st.map((x) => x.n + (x.v ? "✓" : "✗")).join(" "));
      for (const x of st) {
        if (!x.v) continue;
        const o = m.ob.find((o) => o.t < x.c.b && o.b > x.c.t && o.l < x.c.r && o.r > x.c.l);
        if (o) fallos.push(`${x.n} visible encima de ${o.n} en y=${m.sy}`);
      }
      const t = Math.min(...st.map((x) => x.t0)), b = Math.max(...st.map((x) => x.c.b));
      const l = Math.min(...st.map((x) => x.c.l)), r = Math.max(...st.map((x) => x.c.r));
      // (un lado que el final ya empujó fuera de la pantalla, por arriba, no cuenta: no se ve)
      if (!nv && b > 0 && !m.ob.some((o) => o.t < b + 60 && o.b > t - 60 && o.l < r + 24 && o.r > l - 24)) fallos.push(`lado ${lado} apartado sin nada cerca en y=${m.sy}`);
      // con el acople, apartado mientras lo alto de su franja sigue abajo del 40 % de la pantalla: se fue antes de tiempo
      if (acople && !nv && lado !== "centro" && t > m.vh * 0.4 + 16) fallos.push(`lado ${lado} apartado demasiado pronto en y=${m.sy} (arriba de la franja en ${Math.round(t)}, 40 % = ${Math.round(m.vh * 0.4)})`);
    }
    if (fallos.length >= 6) break;
  }
  await target.waitForTimeout(700);
  const quedan = await target.evaluate(() => [...document.querySelectorAll(".faro-btn.en-pie, .jnm-fl.en-pie, .jg-med.en-pie, .saltos-rap.en-pie, .jg-pres-pill.en-pie")].filter((e) => !e.hidden && +getComputedStyle(e).opacity > 0.02).map((e) => e.className.split(" ")[0]));
  if (quedan.length) fallos.push(`no terminan de irse: ${quedan.join(", ")}`);
  if (fallos.length) throw new Error(`Íconos flotantes al final del capítulo en ${etiqueta}:\n  ` + fallos.join("\n  "));
}

// Arriba de la página (BiEx, 7-dic-2026: «los íconos laterales aparecen muy rápido al principio de la página y se solapan»): mientras
// el capítulo empieza, ningún ícono flotante visible queda sobre la cabecera (encima del primer verso) ni encima de otro; cada lado
// llega con el texto. Recorre desde y = 0 hasta que el primer verso pasa la mitad de la pantalla, de 24 en 24 px, y luego exige
// que en plena lectura todos estén a la vista.
async function exigirLlegadaConElTexto(target, etiqueta) {
  const fallos = [];
  const hasta = await target.evaluate(() => {
    const v = [...document.querySelectorAll("#vista .hoja .vl, #vista .hoja .vs")].find((e) => e.getBoundingClientRect().height > 0);
    return v ? Math.max(0, Math.round(scrollY + v.getBoundingClientRect().top - innerHeight * 0.5)) : 0;
  });
  for (let y = 0; y <= hasta + 24; y += 24) {
    await target.evaluate((y) => window.scrollTo(0, y), Math.min(y, hasta));
    await target.waitForTimeout(200);
    const m = await target.evaluate(() => {
      const vh = innerHeight;
      const visible = (e) => {
        if (e.hidden || e.classList.contains("en-pie")) return false;
        let op = 1;
        for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
          const cs = getComputedStyle(x);
          if (cs.display === "none" || cs.visibility === "hidden") return false;
          op *= +cs.opacity;
        }
        const r = e.getBoundingClientRect();
        return op > 0.3 && r.bottom > 0 && r.top < vh && r.width > 2;
      };
      const v = [...document.querySelectorAll("#vista .hoja .vl, #vista .hoja .vs")].find((e) => e.getBoundingClientRect().height > 0);
      const v1 = v ? v.getBoundingClientRect().top : -Infinity;
      const ic = [...document.querySelectorAll("body > .adelante.vis:not(.m-adelante), .faro-btn, .jnm-fl, .jg-med, .saltos-rap.vis, .jg-pres-pill")].filter(visible)
        .map((e) => { const r = e.getBoundingClientRect(); return { n: e.className.split(" ")[0], t: r.top, b: r.bottom, l: r.left, r: r.right }; });
      const bo = document.querySelector(".jg-med:not(.en-pie) .jg-bonos");
      if (bo && bo.childElementCount && ic.some((x) => x.n === "jg-med")) { const r = bo.getBoundingClientRect(); ic.push({ n: "bonos", t: r.top, b: r.bottom, l: r.left, r: r.right }); }
      const out = [];
      for (const x of ic) if (x.t < v1 - 2) out.push(`${x.n} sobre la cabecera (arriba ${Math.round(x.t)}, primer verso ${Math.round(v1)})`);
      for (let i = 0; i < ic.length; i++) for (let j = i + 1; j < ic.length; j++) {
        const a = ic[i], c = ic[j];
        if ((a.n === "jg-med" && c.n === "bonos") || (a.n === "bonos" && c.n === "jg-med")) continue;
        if (a.l < c.r - 1 && a.r > c.l + 1 && a.t < c.b - 1 && a.b > c.t + 1) out.push(`${a.n} encima de ${c.n}`);
      }
      return { sy: Math.round(scrollY), out };
    });
    for (const f of m.out) fallos.push(`${f} en y=${m.sy}`);
    if (fallos.length >= 6) break;
  }
  // en plena lectura (el primer verso ya pasó la mitad de la pantalla) todos están a la vista
  await target.evaluate((y) => window.scrollTo(0, y + Math.round(innerHeight * 0.6)), hasta);
  await target.waitForTimeout(400);
  const ocultos = await target.evaluate(() => [...document.querySelectorAll(".jnm-fl:not([hidden]), .faro-btn:not([hidden]), .jg-med")]
    .filter((e) => e.classList.contains("en-pie") || +getComputedStyle(e).opacity <= 0.5 || e.getBoundingClientRect().bottom > innerHeight + 1).map((e) => e.className.split(" ")[0]));
  if (ocultos.length) fallos.push(`en plena lectura siguen sin verse: ${ocultos.join(", ")}`);
  if (fallos.length) throw new Error(`Íconos flotantes al principio del capítulo en ${etiqueta}:\n  ` + fallos.join("\n  "));
}

async function probarLeidoYFlotantesMultiPantalla(browser) {
  const errores = [];
  const initLector = ({ yo, origen }) => {
    try {
      if (origen && location.origin !== origen) return;
      localStorage.setItem("biex:intro:visto", "1");
      localStorage.setItem("biex:jg:t", JSON.stringify("tok-prueba-123"));
      localStorage.setItem("biex:jg:yo", JSON.stringify(yo));
      localStorage.setItem("biex:jg:guia", "1");
      localStorage.setItem("biex:ap", JSON.stringify({ tam: 4, v: 9, rst: 1 }));
      localStorage.setItem("biex:prefs", JSON.stringify({ disp: "continuo" }));
    } catch (e) { /* nada */ }
  };

  // 1) Multi-pantalla standalone: móvil compacto (360), móvil Android (412) y escritorio (1280)
  for (const vp of [
    { width: 360, height: 780, movil: true },
    { width: 412, height: 915, movil: true },
    { width: 1280, height: 800, movil: false },
  ]) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.movil,
      hasTouch: vp.movil,
      bypassCSP: true,
    });
    await silenciarJuego(ctx);
    await ctx.addInitScript(initLector, { yo: YO_BASE, origen: null });
    await ctx.addInitScript(vigilarCuadros);
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errores.push(`viewport ${vp.width}: ${e.message}`));
    await p.goto(URL + "#/LUK/1", { waitUntil: "domcontentloaded" });
    await p.waitForSelector("#vista .hoja #v80", { state: "attached", timeout: 15000 });
    await p.waitForSelector("#vista .hoja .fin-leido", { state: "attached", timeout: 15000 });
    await p.waitForSelector(".jg-med", { timeout: 15000 });
    await p.waitForSelector(".jnm-fl:not([hidden])", { timeout: 15000 });
    await exigirLlegadaConElTexto(p, `standalone ${vp.width}×${vp.height}`);
    await verificarEstadoEnScroll(p, `standalone ${vp.width}×${vp.height}`);
    await exigirLadosEnteros(p, `standalone ${vp.width}×${vp.height}`);
    await exigirCuadrosLimpios(p, `standalone ${vp.width}×${vp.height}`);
    await ctx.close();
  }

  // 1b) Más tamaños (BiEx, 7-dic-2026): teléfono angosto y bajo, teléfono con la barra del navegador, tableta vertical y horizontal
  for (const vp of [
    { width: 280, height: 653, movil: true },
    { width: 390, height: 664, movil: true },
    { width: 768, height: 1024, movil: true },
    { width: 1024, height: 768, movil: false },
  ]) {
    for (const ruta of ["#/LUK/1", "#/PHM/1"]) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.movil, hasTouch: vp.movil, bypassCSP: true });
      await silenciarJuego(ctx);
      await ctx.addInitScript(initLector, { yo: YO_BASE, origen: null });
      await ctx.addInitScript(vigilarCuadros);
      const p = await ctx.newPage();
      p.on("pageerror", (e) => errores.push(`viewport ${vp.width} ${ruta}: ${e.message}`));
      await p.goto(URL + ruta, { waitUntil: "domcontentloaded" });
      await p.waitForSelector("#vista .hoja .fin-leido", { state: "attached", timeout: 15000 });
      await p.waitForSelector(".jg-med", { timeout: 15000 });
      await p.waitForTimeout(600);
      await exigirLlegadaConElTexto(p, `standalone ${vp.width}×${vp.height} ${ruta}`);
      await exigirLadosEnteros(p, `standalone ${vp.width}×${vp.height} ${ruta}`);
      await exigirCuadrosLimpios(p, `standalone ${vp.width}×${vp.height} ${ruta}`);
      await ctx.close();
    }
  }

  // 1c) Sin ScrollTimeline (Firefox y Safari anteriores): sin acople, cada lado espera al texto y se aparta entero al final
  for (const ruta of ["#/LUK/1", "#/PHM/1"]) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, bypassCSP: true });
    await silenciarJuego(ctx);
    await ctx.addInitScript(() => { try { delete window.ScrollTimeline; } catch (e) { /* nada */ } });
    await ctx.addInitScript(initLector, { yo: YO_BASE, origen: null });
    await ctx.addInitScript(vigilarCuadros);
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errores.push(`sin ScrollTimeline ${ruta}: ${e.message}`));
    await p.goto(URL + ruta, { waitUntil: "domcontentloaded" });
    await p.waitForSelector("#vista .hoja .fin-leido", { state: "attached", timeout: 15000 });
    await p.waitForSelector(".jg-med", { timeout: 15000 });
    await p.waitForTimeout(600);
    await exigirLlegadaConElTexto(p, `sin ScrollTimeline 412×915 ${ruta}`);
    await exigirLadosEnteros(p, `sin ScrollTimeline 412×915 ${ruta}`);
    await exigirCuadrosLimpios(p, `sin ScrollTimeline 412×915 ${ruta}`);
    await ctx.close();
  }

  // 2) Iframe Wix cross-origin real (?incrustado=1 con transform: scale(0.7767)) en móvil 412×915
  const lectorUrl = new NodeURL(URL);
  const origenLector = lectorUrl.origin;
  const hostSrv = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(
      `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
      `<style>html,body{margin:0;height:100%;overflow:hidden;background:#09090a}` +
      `iframe{border:0;width:128.75%;height:128.75%;transform:scale(0.7767);transform-origin:0 0;display:block}</style></head>` +
      `<body><iframe src="${URL}?incrustado=1#/LUK/1" title="BiEx"></iframe></body></html>`
    );
  });
  await new Promise((resolve) => hostSrv.listen(0, "127.0.0.1", resolve));
  try {
    const port = hostSrv.address().port;
    const hostUrl = `http://127.0.0.1:${port}/`;
    const ctx = await browser.newContext({
      viewport: { width: 412, height: 915 },
      isMobile: true,
      hasTouch: true,
      bypassCSP: true,
    });
    await silenciarJuego(ctx);
    await ctx.addInitScript(initLector, { yo: YO_BASE, origen: origenLector });
    await ctx.addInitScript(vigilarCuadros);
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errores.push(`wix-iframe: ${e.message}`));
    await p.goto(hostUrl, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => window.frames.length > 0, { timeout: 10000 });
    const frame = p.frames().find((f) => f !== p.mainFrame());
    if (!frame) throw new Error("No se halló el iframe del lector en la prueba cross-origin");
    await frame.waitForSelector("#vista .hoja #v80", { state: "attached", timeout: 15000 });
    await frame.waitForSelector("#vista .hoja .fin-leido", { state: "attached", timeout: 15000 });
    await frame.waitForSelector(".jg-med", { timeout: 15000 });
    await frame.waitForSelector(".jnm-fl:not([hidden])", { timeout: 15000 });
    await exigirLlegadaConElTexto(frame, "Wix iframe cross-origin 412×915");
    await verificarEstadoEnScroll(frame, "Wix iframe cross-origin 412×915");
    await exigirLadosEnteros(frame, "Wix iframe cross-origin 412×915");
    await exigirCuadrosLimpios(frame, "Wix iframe cross-origin 412×915");
    await ctx.close();
  } finally {
    await new Promise((resolve) => hostSrv.close(resolve));
  }

  if (errores.length) throw new Error("Errores JS en flotantes/Leído multi-pantalla: " + errores.join("; "));
  console.log("✓ Flotantes laterales (llegan con el texto, cada lado entero y empujado por el final, de 280 a 1280 px, sin ScrollTimeline y en el marco de Wix) y tope superior de «Leído»");
}

// L43 (1) · auditoría estética, hallazgo 1 («Instalar BiEx» fijo sobre el contenido a 1280 y 1440 px), alternativa B: cuando el navegador
// ofrece instalar (se simula su aviso «beforeinstallprompt»), la invitación sale en su sitio, al pie del título del inicio, se desplaza
// con la página y no se encima con nada; en el capítulo sale al final, después de los capítulos vecinos, y nada flota encima de ella
// (ni los íconos de los lados ni «Leído»). En 412, 1280 y 1440 px. L62 (17-dic-2026, BiEx eligió esta invitación): va debajo de los
// botones del inicio, sus botones nunca parten su texto en dos renglones (a 412 px «Instalar BiEx» se partía), al final del capítulo
// guarda el margen de los capítulos vecinos (tocaba los bordes) y también sale, con «Ahora no», en los avisos que entran por los lados.
async function probarInstalarEnSuSitio(browser) {
  // nada se pinta encima de la caja: en 9 puntos de su interior, lo que el navegador ve arriba es la misma caja
  const tapada = (sel) => {
    const c = document.querySelector(sel); if (!c) return ["falta"];
    const r = c.getBoundingClientRect(), mal = [];
    for (const fx of [0.08, 0.5, 0.92]) for (const fy of [0.12, 0.5, 0.88]) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      if (y < 0 || y > innerHeight) continue;
      const e = document.elementFromPoint(x, y);
      if (e && !c.contains(e)) mal.push(e.tagName.toLowerCase() + "." + [...e.classList].join("."));
    }
    return mal;
  };
  for (const [w, hgt, movil] of [[412, 915, true], [1280, 800, false], [1440, 900, false]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: hgt }, isMobile: movil, hasTouch: movil, bypassCSP: true, reducedMotion: "reduce" });
    await silenciarJuego(ctx);
    await ctx.addInitScript(() => { try { localStorage.setItem("biex:intro:visto", "1"); } catch (e) { /* nada */ } });
    const p = await ctx.newPage();
    const errores = [];
    p.on("pageerror", (e) => errores.push(e.message));
    await p.goto(URL + "#/", { waitUntil: "domcontentloaded" });
    await p.waitForSelector("#vista .hero", { timeout: 20000 });
    await p.evaluate(() => { const e = new Event("beforeinstallprompt", { cancelable: true }); e.prompt = () => {}; e.userChoice = Promise.resolve({ outcome: "dismissed" }); window.dispatchEvent(e); });
    await p.waitForSelector(".inst-inv.inst-ve", { timeout: 6000 }).catch(() => {});
    const m = await p.evaluate(() => {
      const c = document.querySelector(".inst-inv");
      if (!c) return { falta: true };
      const pos = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) { const st = getComputedStyle(x).position; if (st === "fixed" || st === "sticky" || st === "absolute") return st; } return "static"; };
      const r = c.getBoundingClientRect();
      // nada se encima con la invitación: ningún otro texto del inicio ocupa su lugar
      const encima = [];
      for (const e of document.querySelectorAll("#vista .hero *")) {
        if (c.contains(e) || e.contains(c) || e.ownerSVGElement || !e.textContent.trim()) continue;
        const q = e.getBoundingClientRect();
        if (q.width < 2 || q.height < 2) continue;
        if (Math.min(q.right, r.right) - Math.max(q.left, r.left) > 1 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 1) encima.push(e.tagName.toLowerCase() + "." + [...e.classList].join("."));
      }
      // L62: cada botón en un solo renglón y, si van en fila, del mismo ancho
      const renglones = [...c.querySelectorAll(".inst-acc .btn > span")].map((s) => { const rg = document.createRange(); rg.selectNodeContents(s); return new Set([...rg.getClientRects()].map((q) => Math.round(q.top))).size; });
      const bs = [...c.querySelectorAll(".inst-acc .btn")].map((b) => b.getBoundingClientRect()), fila = bs.length === 2 && Math.abs(bs[0].top - bs[1].top) < 2;
      const acc = document.querySelector("#vista .hero .acciones");
      return { dentro: !!c.closest("#vista .hero"), trasBotones: !!acc && acc.nextElementSibling === c, pos: pos(c), top: Math.round(r.top + scrollY), encima: encima.slice(0, 4),
        renglones, iguales: !fila || Math.abs(bs[0].width - bs[1].width) < 2 };
    });
    if (m.falta) throw new Error("L43 (1) " + w + " px: con la oferta del navegador no sale la invitación a instalar en el inicio");
    if (!m.dentro || m.pos !== "static") throw new Error("L43 (1) " + w + " px: la invitación a instalar no está en su sitio del inicio (" + JSON.stringify(m) + ")");
    if (m.encima.length) throw new Error("L43 (1) " + w + " px: la invitación a instalar se encima con " + m.encima.join(", "));
    if (!m.trasBotones) throw new Error("L62 " + w + " px: la invitación a instalar no va debajo de los botones del inicio");
    if (m.renglones.some((n) => n !== 1) || !m.iguales) throw new Error("L62 " + w + " px: un botón de la invitación parte su texto o los de la fila no miden lo mismo (" + JSON.stringify(m) + ")");
    // se desplaza con la página: al bajar 400 px, sube 400 px
    await p.evaluate(() => window.scrollTo(0, 400)); await p.waitForTimeout(300);
    const top2 = await p.evaluate(() => { const c = document.querySelector(".inst-inv"); return c ? Math.round(c.getBoundingClientRect().top + scrollY) : null; });
    if (top2 !== m.top) throw new Error("L43 (1) " + w + " px: la invitación a instalar no se desplaza con la página (" + m.top + " → " + top2 + ")");
    await p.evaluate(() => document.querySelector(".inst-inv").scrollIntoView({ block: "center" }));
    await p.waitForTimeout(300);
    const mi = await p.evaluate(`(${tapada.toString()})(".inst-ini")`);
    if (mi.length) throw new Error("L43 (1) " + w + " px: en el inicio, algo flota encima de la invitación a instalar: " + mi.join(", "));
    // en el capítulo: al final, después de los capítulos vecinos, y nada encima ni al pasar
    await p.evaluate(() => { location.hash = "#/JHN/2"; });
    await p.waitForSelector("#vista .vl, #vista .vs", { timeout: 20000 }); await p.waitForTimeout(800);
    const cap = await p.evaluate(() => { const c = document.querySelector("#vista .inst-cap"), f = document.querySelector("#vista nav.fin-cap"), r = c && c.getBoundingClientRect();
      return { hay: !!c, tras: !!(c && f && (f.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)), izq: r ? Math.round(r.left) : null, der: r ? Math.round(innerWidth - r.right) : null }; });
    if (!cap.hay || !cap.tras) throw new Error("L43 (1) " + w + " px: en el capítulo la invitación a instalar no está al final, después de los capítulos vecinos (" + JSON.stringify(cap) + ")");
    if (cap.izq < 11 || cap.der < 11) throw new Error("L62 " + w + " px: al final del capítulo la invitación a instalar toca los bordes (" + JSON.stringify(cap) + ")");
    // L62: en los avisos que entran por los lados, la invitación va primero, con «Instalar» y «Ahora no» (la página ofrece __biexDsl para
    // las pruebas; sola espera 90 s de lectura tranquila)
    await p.evaluate(() => window.__biexDsl.mostrar()); await p.waitForTimeout(400);
    const dsl = await p.evaluate(() => { const e = document.querySelector('.dsl[data-k="inst"]'); return e ? { ir: !!e.querySelector("button.dsl-ir"), no: !!e.querySelector("button.dsl-no") } : null; });
    if (!dsl || !dsl.ir || !dsl.no) throw new Error("L62 " + w + " px: la invitación a instalar no sale en los avisos de los lados con «Instalar» y «Ahora no» (" + JSON.stringify(dsl) + ")");
    await p.evaluate(() => { const x = document.querySelector('.dsl[data-k="inst"] .dsl-x'); if (x) x.click(); }); await p.waitForTimeout(800);
    for (const bloque of ["end", "center", "start"]) {
      await p.evaluate((b) => document.querySelector("#vista .inst-cap").scrollIntoView({ block: b }), bloque); await p.waitForTimeout(700);
      const mc = await p.evaluate(`(${tapada.toString()})("#vista .inst-cap")`);
      if (mc.length) throw new Error("L43 (1) " + w + " px: en el capítulo (" + bloque + "), algo flota encima de la invitación a instalar: " + mc.join(", "));
    }
    // «Ahora no» la quita de la vista y no vuelve en una semana
    await p.click("#vista .inst-cap .inst-no");
    await p.evaluate(() => { location.hash = "#/JHN/3"; });
    await p.waitForSelector("#vista .vl, #vista .vs", { timeout: 20000 }); await p.waitForTimeout(800);
    if (await p.$(".inst-inv")) throw new Error("L43 (1) " + w + " px: tras «Ahora no», la invitación a instalar vuelve en el capítulo siguiente");
    await ctx.close();
    if (errores.length) throw new Error("Errores JS L43 (1): " + errores.join("; "));
  }
  console.log("✓ L43 (1) y L62: la invitación a instalar va debajo de los botones del inicio y al final del capítulo (con margen), sin encimarse, con botones de un renglón y desplazándose con la página; sale también en los avisos de los lados; «Ahora no» la aparta (412, 1280 y 1440 px)");
}

// Una misma grafía y un mismo lema pueden tener varios casos, incluso en el mismo verso.
async function probarReferenciasPorAnalisis(browser) {
  const p = await browser.newPage({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
  try {
    await p.addInitScript(() => localStorage.setItem("biex:intro:visto", "1"));
    await p.goto(URL + "#/1CO/13/a", { waitUntil: "domcontentloaded" });
    const fila = p.locator(".modal[open] .fl-it.esta");
    const caja = p.locator(".modal[open] .fl-lugares");
    const citas = caja.locator(".fl-ref");
    for (const [verso, i, caso, primera] of [[13, 6, "nominativo", "#/MAT/6/a/32/3"], [11, 16, "acusativo", "#/MAT/2/a/18/10"]]) {
      await p.locator('#v' + verso + ' .pal[data-i="' + i + '"]').click();
      const glosa = await p.locator(".modal[open] .fp-tr").evaluate((el) => el.lastChild.textContent);
      if (!((await fila.locator(".fl-m").textContent()).endsWith(" · " + glosa))) throw new Error("τὰ: la fila no conserva la glosa de 1CO 13:" + verso);
      await fila.locator(".fl-b").click();
      if (await citas.first().getAttribute("href") !== primera) throw new Error("τὰ: primera referencia de " + caso + " incorrecta");
      if (verso === 13) {
        // En JHN 10:4 la primera τὰ es acusativo y la segunda es nominativo.
        const mixta = caja.locator('[data-ref="JHN:10:4"]');
        while (true) {
          await p.waitForFunction(() => !document.querySelector(".modal[open] .fl-lugares")?.textContent.includes("Reuniendo"));
          if (await mixta.count() || !await caja.locator("button.fl-todas").count()) break;
          await caja.locator("button.fl-todas").click();
        }
        if (!(await mixta.count()) || await mixta.getAttribute("href") !== "#/JHN/10/a/4/9" || await mixta.locator("small").count()) throw new Error("τὰ: se mezclaron las dos posiciones de JHN 10:4");
        await mixta.click();
        await p.waitForSelector('#v4 .pal.destello[data-i="9"]');
        if (await p.locator('#v4 .pal.destello[data-i="1"]').count()) throw new Error("τὰ: se iluminó también el acusativo");
        await p.goBack();
        await caja.locator('[data-ref="JHN:10:4"].sel').waitFor();
      }
      await p.goBack();
      await fila.waitFor({ state: "hidden" });
    }
    console.log("✓ Dónde aparece: τὰ por caso, glosa de la ficha, posición exacta y regreso");
  } finally { await p.close(); }
}

async function probarFormasDelLemaMultiYVolver(browser) {
  const errores = [];
  const ctx = await browser.newContext({
    viewport: { width: 412, height: 915 },
    isMobile: true,
    hasTouch: true,
    bypassCSP: true,
  });
  await ctx.addInitScript(() => {
    try { localStorage.setItem("biex:intro:visto", "1"); } catch (e) { /* nada */ }
  });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errores.push(e.message));

  await p.goto(URL + "#/LUK/1/a", { waitUntil: "domcontentloaded" });
  await p.waitForSelector('#vista #v7 .pal[data-v="7"][data-i="2"]', { timeout: 15000 });
  await p.click('#vista #v7 .pal[data-v="7"][data-i="2"]');
  await p.waitForSelector(".modal[open] .fl-it.esta .fl-b", { timeout: 10000 });
  await p.locator(".modal[open] .fl-it.esta .fl-b").click();
  await p.waitForSelector(".modal[open] .fl-lugares:not([hidden]) .fl-ref small", { timeout: 15000 });

  const infoRef = await p.evaluate(() => {
    const links = [...document.querySelectorAll(".modal[open] .fl-lugares .fl-ref")];
    const mul = links.find((a) => a.querySelector("small"));
    if (!mul) return null;
    mul.scrollIntoView({ block: "center", behavior: "instant" });
    const m = /^×(\d+)/.exec((mul.querySelector("small") || {}).textContent || "");
    return {
      ref: mul.dataset.ref || "",
      href: mul.getAttribute("href") || "",
      n: m ? +m[1] : 2,
    };
  });
  if (!infoRef || !infoRef.ref) {
    throw new Error("No se halló enlace .fl-ref con ×2+ en «Dónde aparece»");
  }
  const [bookDest, capDest, vStr] = infoRef.ref.split(":");
  const vDest = +(vStr || 0);
  await p.waitForTimeout(100);
  await p.click(`.modal[open] .fl-lugares .fl-ref[data-ref="${infoRef.ref}"]`);

  await p.waitForFunction(({ b, c, v, minN }) => {
    const h = (location.hash || "").toUpperCase();
    const vEl = document.getElementById("v" + v);
    return h.includes(`#/${b}/${c}/A/${v}`) && !!(vEl && vEl.querySelectorAll(".pal.destello").length >= minN && !document.querySelector(".modal[open]"));
  }, { b: bookDest, c: capDest, v: vDest, minN: infoRef.n }, { timeout: 15000 });

  const destCount = await p.evaluate((v) => document.querySelectorAll(`#v${v} .pal.destello`).length, vDest);
  if (destCount < infoRef.n) {
    throw new Error(`Solo se iluminaron ${destCount} palabras (esperadas >= ${infoRef.n}) en verso ${vDest}`);
  }

  // Primer Atrás: vuelve exactamente a la ventana abierta con «Dónde aparece» desplegado y el verso tocado marcado
  await p.goBack();
  await p.waitForFunction((ref) => {
    const mod = document.querySelector(".modal[open]");
    const lug = mod && mod.querySelector(".fl-lugares");
    const ab = mod && mod.querySelector(".fl-it.abierta");
    const sel = mod && mod.querySelector(`.fl-ref.sel[aria-current="true"][data-ref="${ref}"]`);
    return !!(mod && lug && !lug.hidden && ab && sel);
  }, infoRef.ref, { timeout: 15000 });
  await p.waitForTimeout(220);

  const visibleEnModal = await p.evaluate((ref) => {
    const mc = document.querySelector(".modal[open] .m-cuerpo");
    const sel = document.querySelector(`.modal[open] .fl-ref.sel[data-ref="${ref}"]`);
    if (!mc || !sel) return false;
    const rm = mc.getBoundingClientRect(), rs = sel.getBoundingClientRect();
    return rs.bottom > rm.top && rs.top < rm.bottom;
  }, infoRef.ref);
  if (!visibleEnModal) {
    throw new Error(`Tras Atrás, el verso marcado (${infoRef.ref}) quedó fuera de la vista de .m-cuerpo`);
  }

  // Segundo Atrás: cierra la ventana sin reabrirla ni provocar parpadeo
  await p.goBack();
  await p.waitForFunction(() => !document.querySelector(".modal[open]"), null, { timeout: 10000 });
  await p.waitForTimeout(250);
  const sigueAbierta = await p.evaluate(() => !!document.querySelector(".modal[open]"));
  if (sigueAbierta) throw new Error("El segundo Atrás no mantuvo la ventana cerrada");

  await ctx.close();
  if (errores.length) throw new Error("Errores JS en Formas del lema + Atrás: " + errores.join("; "));
  console.log("✓ Formas del lema → Dónde aparece: iluminación de todas las apariciones y retorno exacto con Atrás");
}


async function probarVariantesTextuales(browser) {
  const errores = [];
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, bypassCSP: true });
  await ctx.addInitScript(() => { try { localStorage.setItem("biex:intro:visto", "1"); } catch (e) {} });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errores.push(e.message));
  await p.goto(URL + "#/MRK/1", { waitUntil: "domcontentloaded" });
  await p.waitForSelector("#vista #v2 .vm-w", { timeout: 15000 });
  await p.evaluate(() => { location.hash = "#/MRK/16"; });
  await p.waitForSelector("#vista #v9 .ta", { timeout: 15000 });
  await p.evaluate(() => { location.hash = "#/MRK/1/a"; });
  await p.waitForSelector("#vista #v2 .pal.vm-pal .vm-pts", { timeout: 15000 });
  await p.evaluate(() => { location.hash = "#/MRK/1"; });
  await p.waitForSelector("#vista #v2 .vm-w", { timeout: 15000 });
  await p.click(".btn-aa");
  await p.waitForSelector("dialog.modal[open]", { timeout: 8000 });
  await p.locator("dialog.modal[open] button", { hasText: "Opciones del texto" }).click();
  await p.waitForSelector("dialog.modal[open] .vm-ley", { timeout: 8000 });
  const filaVar = p.locator("dialog.modal[open] .ap-fila", { hasText: "Variantes de manuscritos" });
  await filaVar.locator("button", { hasText: "Ocultar" }).click();
  if (!(await p.evaluate(() => document.documentElement.classList.contains("sin-var-ms")))) throw new Error("Bug A Aa: Ocultar falló");
  await filaVar.locator("button", { hasText: "Mostrar" }).click();
  if (await p.evaluate(() => document.documentElement.classList.contains("sin-var-ms"))) throw new Error("Bug A Aa: Mostrar falló");
  await ctx.close();
  if (errores.length) throw new Error("Errores JS Bug A: " + errores.join("; "));
  console.log("✓ Bug A: variantes textuales •/•• activas en Lectura, Textual y Análisis, .ta preservada y apagable en Aa");
}


(async () => {
  const b = await chromium.launch();
  try {
    await probarNavegacionYAlTope(b);
    await probarLeidoTamZoomYNovedades(b);
    await probarInstalarEnSuSitio(b);
    await probarLeidoYFlotantesMultiPantalla(b);
    await probarFormasDelLemaMultiYVolver(b);
    await probarReferenciasPorAnalisis(b);
    await probarVariantesTextuales(b);
  } finally {
    await b.close();
  }
})();

