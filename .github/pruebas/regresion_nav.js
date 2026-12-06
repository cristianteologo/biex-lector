// Regresión automática de navegación cálida (alTope), Pulso léxico + Atrás, visibilidad de «Leído» bajo zoom/tamaño y Novedades.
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

async function silenciarJuego(ctx) {
  await ctx.route("**/api/juego/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(mockJuego(route.request().url())),
    });
  });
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

(async () => {
  const b = await chromium.launch();
  try {
    await probarNavegacionYAlTope(b);
    await probarLeidoTamZoomYNovedades(b);
  } finally {
    await b.close();
  }
})();
