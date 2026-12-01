// Proporciones (BiEx, 11-nov-2026, auditoría M9; hecha prueba el 1-dic-2026): en cada vista y con los 9 tamaños de letra, nada
// desproporcionado entre lo que va junto: el griego frente a la letra base (por la altura de la «o», no por el número de píxeles),
// los botones (ni diminutos ni desmedidos, los de una misma fila iguales, los de solo ícono cuadrados), las etiquetas (chips) y
// los títulos (cada nivel menor que el anterior, ninguno más chico que el texto ni de más de 4 renglones).
// Las otras pruebas vigilan el desborde lateral (pantallas.js) y la calidad (calidad.js); esta vigila que todo guarde la medida.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/proporciones.js [url]
// Opcional: ANCHOS=412  TAMS=1,5,9  RUTAS='#/planes'  (repasar solo una parte) · EXPLORAR=1 (guarda cada medida, para calibrar) ·
// AUTOPRUEBA=1 (pone a propósito lo desproporcionado y comprueba que la prueba lo ve)
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";
const RUTAS = (process.env.RUTAS || "#/ #/libros #/MRK/1 #/MRK/1/a #/JHN/3/o #/cronologia #/datos #/fechas #/falacias #/planes #/planes/anual " +
  "#/lema #/lema/8 #/raices #/raices/repaso #/mapa #/constelacion #/sinopsis/EPH.2.8 #/marcadores #/app #/niveles #/fuente-q " +
  "#/analizar #/ranking #/escudrina #/escudrina/ajedrez").split(" ");
const VISTAS = [[412, 915, true], [1280, 800, false]]
  .filter((v) => !process.env.ANCHOS || process.env.ANCHOS.split(",").includes(String(v[0])));
const TAMS = (process.env.TAMS || "1,2,3,4,5,6,7,8,9").split(",").map(Number);
const EXPLORAR = !!process.env.EXPLORAR;

// Límites (calibrados con el lector del 1-dic-2026; cada uno con su porqué).
const LIM = {
  // altura de la «o» griega entre la de la «o» latina de la letra base de su renglón: la fuente del griego (var(--f-griego)) debe
  // verse del mismo tamaño que el texto que la rodea, ni encogida ni inflada
  griego: [0.8, 1.3],
  // botón: lado menor mínimo (objetivo táctil de WCAG 2.2 AA, 24 px), y alto máximo respecto de su letra cuando es de un renglón
  botonMin: 24, botonAltoMax: 4.4,
  // botón de solo ícono: debe ser casi cuadrado (ancho/alto)
  iconoRazon: [0.8, 1.25],
  // botones y chips de una misma fila: diferencia de alto permitida (px)
  filaDif: 2.5,
  // chip: alto entre su letra (renglón + relleno)
  chipAlto: [1.15, 3.4],
  // título: respecto del texto base; renglones máximos
  // (los rótulos en mayúsculas o con mucha separación de letras —las «cejas»— pueden ser menores que el texto, pero no de menos de 9 px)
  tituloBase: [1.0, 5.0], tituloRenglones: 4, tituloMin: 9,
};
// Casos conocidos que no bloquean (⚠), con su motivo. Quien corrija uno lo quita de aquí. (1-dic-2026: los de «botón diminuto» y la
// fila desigual son de tamaño 1 (la letra más chica); app.css y app.js tenían propuestas abiertas, así que no se tocaron al crear la prueba.)
const CONOCIDOS = [
  { que: /^botón diminuto · .*(aj-panel > summary|est-fuentes > summary|cred-pleg > summary)$/,
    motivo: "los plegables «Fuentes», «Créditos» y los del panel del ajedrez miden menos de 24 px de alto con la letra más chica: darles zona de toque (relleno vertical) sin cambiar su aspecto" },
  { que: /^botón diminuto · .*(button\.bh-tit|button\.mm-btn)$/,
    motivo: "los botones del título y del filtro de la barra de la hoja miden 22 px de alto en tamaño 1; la barra ya tiene altura: hacerlos llenarla" },
  { que: /^botón diminuto · .*(contexto > button|button\.cc-info|button\.m-tit-btn|button\.mk-ir|button\.fp-pron-i)$/,
    motivo: "botones de ventana y de cifras de 16 a 23 px en tamaño 1: ampliar la zona de toque a 24 px (relleno o ::after)" },
  { que: /^fila desigual · .*bh-franja$/,
    motivo: "en la barra de la hoja, a 1280 px y con los tamaños 1 a 3, un botón mide 25 px y otro 30: igualar alturas" },
  { que: /^griego grande · .*est-resp$/,
    motivo: "en «Falacias» la respuesta en griego se ve hasta un 33 % más alta que la letra base del renglón (límite 30 %): bajar un punto la letra del griego de .est-resp" },
  { que: /^chip alto · .*button\.q-chip$/,
    motivo: "los chips de la fuente Q miden de 42 a 49 px de alto (zona de toque) con letra de 10 a 12 px, unas 4 veces la letra (las demás etiquetas, de 1,3 a 3,4): bajar el alto visible y dejar la zona de toque con ::after, o subir la letra" },
  { que: /^fila desigual · .*app-botones$/,
    motivo: "en «Instalar» el botón principal mide 43 px y el de «Borrar la copia» 35 px, lado a lado (a 1280 px): igualarlos o anotar aquí que es a propósito" },
  { que: /^título invertido · .*q-visor-cab > h3$/,
    motivo: "en la fuente Q el h3 del visor (21.7 px) es 1 px mayor que los h2 de la página: igualar o bajar el h3" },
];

function medir([raizSel, LIM]) {
  const W = document.documentElement.clientWidth, hall = [], datos = [];
  const raiz = raizSel ? document.querySelector(raizSel) : document.querySelector("#vista") || document.body;
  if (!raiz) return { hall, datos };
  const nombre = (e) => e.tagName.toLowerCase() + [...e.classList].slice(0, 2).map((c) => "." + c).join("");
  const cadena = (e) => { const a = [nombre(e)]; for (let p = e.parentElement; p && p !== document.body && a.length < 3; p = p.parentElement) a.unshift(nombre(p)); return a.join(" > "); };
  const visible = (e) => {
    if (e.closest("[aria-hidden=true], [inert], [hidden]")) return false;
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return false;
    const r = e.getBoundingClientRect();
    return r.width >= 2 && r.height >= 2 && r.right > 0 && r.left < W;
  };
  const fs = (e) => parseFloat(getComputedStyle(e).fontSize);
  const lh = (e) => { const c = getComputedStyle(e); const n = parseFloat(c.lineHeight); return isNaN(n) ? parseFloat(c.fontSize) * 1.25 : n; };
  const mal = (clave, texto) => hall.push({ k: clave, m: texto });
  const cv = document.createElement("canvas").getContext("2d");
  const altO = (cs, ch) => { cv.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; return cv.measureText(ch).actualBoundingBoxAscent; };

  const renglones = (e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top / 3))).size; };

  // 1) Griego frente a la letra base de su renglón
  const GR = /[Ͱ-Ͽἀ-῿]{2,}/, LAT = /[A-Za-zÁÉÍÓÚáéíóúñÑüÜ]{3,}/, HAY_GR = /[Ͱ-Ͽἀ-῿]/;
  const tw = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
  const vistos = new Set();
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const t = n.textContent; if (!GR.test(t)) continue;
    const el = n.parentElement; if (!el || /^(SCRIPT|STYLE|OPTION|TITLE)$/.test(el.tagName) || !visible(el)) continue;
    // el bloque que lo contiene
    let b = el; while (b && b !== raiz && getComputedStyle(b).display.startsWith("inline")) b = b.parentElement;
    if (!b || vistos.has(b)) continue; vistos.add(b);
    // la letra base: el texto latino más largo del mismo bloque que no lleve griego (de 12 caracteres o más: un rótulo suelto no es base)
    let base = null, largo = 11;
    const tw2 = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    for (let m = tw2.nextNode(); m; m = tw2.nextNode()) {
      const tx = m.textContent.trim();
      if (tx.length > largo && LAT.test(tx) && !HAY_GR.test(tx) && m.parentElement && visible(m.parentElement)) { base = m.parentElement; largo = tx.length; }
    }
    if (!base || base === el) continue;
    const cg = getComputedStyle(el), cb = getComputedStyle(base);
    const xg = altO(cg, "ο"), xb = altO(cb, "o");
    if (!xg || !xb) continue;
    const razon = xg / xb;
    datos.push({ tipo: "griego", v: +razon.toFixed(2), en: cadena(el), fsG: +fs(el).toFixed(1), fsB: +fs(base).toFixed(1) });
    if (razon < LIM.griego[0] || razon > LIM.griego[1])
      mal("griego " + (razon < 1 ? "chico" : "grande") + " · " + cadena(el), "griego " + (razon < 1 ? "más chico" : "más grande") + " que la letra base (x" + razon.toFixed(2) + ") · " + cadena(el));
  }

  // 2) Botones
  // marcas de gráficos densos (línea de tiempo, tira de capítulos, mapa): cada una es un punto de datos con su propia zona de toque
  const DENSAS = ".tl-lienzo, .tt-tira, .mp-svg";
  // un botón dentro de un renglón de texto (enlace en una frase) mide lo que mide la letra: no se le exige 24 px
  const enTexto = (e) => getComputedStyle(e).display.startsWith("inline") && !!e.parentElement &&
    [...e.parentElement.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 2);
  const botones = [...raiz.querySelectorAll("button, [role=button], a[class*=btn], summary")]
    .filter((e) => visible(e) && !e.ownerSVGElement && !e.closest(DENSAS) && (e.textContent || "").trim().length <= 40);
  for (const e of botones) {
    const r = e.getBoundingClientRect(), f = fs(e), texto = (e.textContent || "").trim();
    datos.push({ tipo: "boton", w: Math.round(r.width), h: Math.round(r.height), f, t: texto.slice(0, 18), en: cadena(e) });
    if (Math.min(r.width, r.height) < LIM.botonMin && !enTexto(e)) mal("botón diminuto · " + cadena(e), "botón diminuto (" + Math.round(r.width) + "×" + Math.round(r.height) + " px) · " + cadena(e));
    // una tarjeta-botón (con gráfico, o con título y descripción) y una etiqueta (que tiene su propia regla) no son botones de texto
    const tarjeta = !!e.querySelector("svg, img, canvas, b, strong, small, h1, h2, h3, h4, p") || /chip|pill/.test(e.className || "");
    if (texto && !tarjeta && renglones(e) <= 1 && r.height > Math.max(56, f * LIM.botonAltoMax))
      mal("botón desmedido · " + cadena(e), "botón desmedido para su letra (" + Math.round(r.height) + " px de alto con letra de " + f + " px) · " + cadena(e));
    if (!texto && r.width > 0) {
      const z = r.width / r.height;
      if (z < LIM.iconoRazon[0] || z > LIM.iconoRazon[1]) mal("ícono no cuadrado · " + cadena(e), "botón de solo ícono no cuadrado (" + Math.round(r.width) + "×" + Math.round(r.height) + " px) · " + cadena(e));
    }
  }
  // 3) Chips (etiquetas)
  const chips = [...raiz.querySelectorAll('[class*="chip"], [class*="pill"], [class*="-tag"], [class*="badge"]')]
    .filter((e) => visible(e) && !e.querySelector('[class*="chip"], [class*="pill"]') && (e.textContent || "").trim().length > 0 && (e.textContent || "").trim().length < 40);
  for (const e of chips) {
    const r = e.getBoundingClientRect(), f = fs(e), z = r.height / f;
    if (r.width > W * 0.9) continue; // un chip que ocupa todo el ancho es una fila, no una etiqueta
    const n = renglones(e);
    datos.push({ tipo: "chip", h: Math.round(r.height), f, z: +z.toFixed(2), n, t: e.textContent.trim().slice(0, 18), en: cadena(e) });
    // solo se mide el alto de las etiquetas de un renglón: una de dos renglones (nombre y dato) es más alta por diseño
    if (n <= 1 && (z < LIM.chipAlto[0] || z > LIM.chipAlto[1]))
      mal("chip " + (z < 1 ? "ajustado" : "alto") + " · " + cadena(e), "etiqueta con alto fuera de medida (" + Math.round(r.height) + " px con letra de " + f + " px) · " + cadena(e));
  }
  // 3b) Filas: botones o chips hermanos en el mismo renglón con alturas distintas
  const filas = new Map();
  for (const e of [...botones, ...chips]) {
    if (!e.parentElement) continue;
    // un botón ancho de texto y uno de solo ícono a su lado no se comparan: se comparan los de la misma clase
    const clase = chips.includes(e) ? "etiqueta" : (e.textContent || "").trim() ? "texto" : "ícono";
    const k = e.parentElement;
    if (!filas.has(k)) filas.set(k, new Map());
    if (!filas.get(k).has(clase)) filas.get(k).set(clase, []);
    filas.get(k).get(clase).push(e);
  }
  for (const [p, porClase] of filas) for (const hijos of porClase.values()) {
    if (hijos.length < 2) continue;
    // un renglón = los que se solapan en vertical (centrados o alineados por la base, empiezan a distinta altura)
    const rengs = [];
    for (const e of hijos) {
      const r = e.getBoundingClientRect(), c = r.top + r.height / 2;
      const g = rengs.find((g) => Math.abs(c - g.c) <= Math.max(g.h, r.height) / 2);
      if (g) { g.hs.push(r.height); g.h = Math.max(g.h, r.height); } else rengs.push({ c, h: r.height, hs: [r.height] });
    }
    for (const { hs } of rengs) {
      if (hs.length < 2) continue;
      const d = Math.max(...hs) - Math.min(...hs);
      datos.push({ tipo: "fila", d: +d.toFixed(1), n: hs.length, en: cadena(p) });
      if (d > LIM.filaDif) mal("fila desigual · " + cadena(p), "botones o etiquetas de una fila con alturas distintas (" + Math.round(Math.min(...hs)) + "–" + Math.round(Math.max(...hs)) + " px) · " + cadena(p));
    }
  }
  // 4) Títulos
  const baseF = fs(document.body);
  const tit = [...raiz.querySelectorAll("h1, h2, h3, h4")].filter(visible);
  const porNivel = {};
  for (const e of tit) {
    const f = fs(e), nivel = +e.tagName[1], r = e.getBoundingClientRect();
    const reng = Math.round(r.height / lh(e));
    const rotulo = getComputedStyle(e).textTransform === "uppercase" || parseFloat(getComputedStyle(e).letterSpacing) / f >= 0.06;
    datos.push({ tipo: "titulo", nivel, f: +f.toFixed(1), razon: +(f / baseF).toFixed(2), reng, rotulo, t: e.textContent.trim().slice(0, 24), en: cadena(e) });
    (porNivel[nivel] = porNivel[nivel] || []).push([f, e]);
    if (f < LIM.tituloMin) mal("título ilegible · " + cadena(e), "título de solo " + f.toFixed(1) + " px · " + cadena(e));
    else if (!rotulo && f / baseF < LIM.tituloBase[0]) mal("título chico · " + cadena(e), "título más chico que el texto (" + f.toFixed(1) + " px frente a " + baseF + " px) · " + cadena(e));
    if (f / baseF > LIM.tituloBase[1]) mal("título enorme · " + cadena(e), "título desmedido (" + (f / baseF).toFixed(1) + "× el texto) · " + cadena(e));
    if (reng > LIM.tituloRenglones) mal("título largo · " + cadena(e), "título de " + reng + " renglones · " + cadena(e));
  }
  const niveles = Object.keys(porNivel).map(Number).sort();
  for (let i = 1; i < niveles.length; i++) {
    const mayor = Math.max(...porNivel[niveles[i - 1]].map((x) => x[0])), menor = Math.min(...porNivel[niveles[i - 1]].map((x) => x[0]));
    for (const [f, e] of porNivel[niveles[i]]) if (f > mayor + 0.5) mal("título invertido · " + cadena(e), "título de nivel " + niveles[i] + " más grande (" + f.toFixed(1) + " px) que los de nivel " + niveles[i - 1] + " (" + mayor.toFixed(1) + " px) · " + cadena(e));
  }
  return { hall, datos };
}

// Autoprueba (AUTOPRUEBA=1): se pone a propósito lo desproporcionado y se comprueba que la prueba lo ve; si no lo ve, la prueba no sirve.
async function autoprueba() {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  await p.addInitScript(() => { try { localStorage.setItem("biex:intro:visto", "1"); } catch (e) {} });
  await p.goto(URL + "#/"); await p.waitForSelector("#vista > *");
  await p.evaluate(() => {
    const c = document.createElement("div"); c.id = "ap-prueba";
    c.innerHTML = `<p style="font:16px/1.4 Georgia,serif;margin:0">Esta es una frase latina larga para la letra base <span style="font:500 30px Georgia,serif">ἀγάπη λόγος</span></p>
      <button type="button" style="display:block;height:90px;font:14px sans-serif;padding:0 20px">Aceptar</button>
      <button type="button" style="display:block;width:12px;height:12px"></button>
      <button type="button" style="display:block;width:90px;height:34px"></button>
      <div><button type="button" style="height:30px;font:14px sans-serif">Uno</button><button type="button" style="height:44px;font:14px sans-serif">Dos</button></div>
      <span class="x-chip" style="display:inline-block;font:12px/60px sans-serif;height:60px;padding:0 10px">Etiqueta</span>
      <h2 style="font-size:20px;margin:0">Nivel dos</h2><h3 style="font-size:30px;margin:0">Nivel tres mayor</h3><h4 style="font-size:7px;text-transform:none;margin:0">Diminuto</h4>`;
    document.querySelector("#vista").prepend(c);
  });
  await p.evaluate(() => document.fonts && document.fonts.ready);
  const r = await p.evaluate(medir, ["#ap-prueba", LIM]); await b.close();
  const esperadas = ["griego más grande", "botón desmedido", "botón diminuto", "botón de solo ícono no cuadrado", "botones o etiquetas de una fila con alturas distintas",
    "etiqueta con alto fuera de medida", "título de nivel 3 más grande", "título de solo"];
  let faltan = 0;
  for (const e of esperadas) { const ok = r.hall.some((x) => x.m.includes(e)); if (!ok) faltan++; console.log((ok ? "✓ ve: " : "✗ NO ve: ") + e); }
  console.log(faltan ? "✗ autoprueba: " + faltan + " caso(s) que la prueba no detecta" : "✓ autoprueba: la prueba detecta los " + esperadas.length + " casos puestos a propósito");
  process.exit(faltan ? 1 : 0);
}

if (process.env.AUTOPRUEBA) autoprueba().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
else (async () => {
  const b = await chromium.launch(); const hallazgos = new Map(); let vistas = 0; const todos = [];
  const anotar = (donde, lista) => {
    vistas++;
    for (const { k, m } of lista) { if (!hallazgos.has(k)) hallazgos.set(k, { m, en: [] }); hallazgos.get(k).en.push(donde); }
  };
  const pasar = async ([w, h, movil]) => {
    for (const tam of TAMS) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, reducedMotion: "reduce" });
      await ctx.addInitScript((tam) => {
        try {
          localStorage.setItem("biex:intro:visto", "1");
          localStorage.setItem("biex:ap", JSON.stringify({ tam, v: 9, rst: 1, letra: "clara", inter: "normal", mov: "no" }));
          localStorage.setItem("biex:tema", JSON.stringify("dark"));
        } catch (e) {}
      }, tam);
      const p = await ctx.newPage(); const et = w + " px · tamaño " + tam;
      p.on("pageerror", (e) => anotar(et, [{ k: "error de la página · " + e.message, m: "error de la página · " + e.message }]));
      await p.goto(URL + "#/"); await p.waitForSelector("#vista > *");
      const puesto = await p.evaluate(() => document.documentElement.dataset.tam);
      if (puesto !== String(tam)) throw new Error("la preferencia no se aplicó: " + puesto + " en " + et);
      const asentar = async () => {
        await p.waitForFunction(() => !document.querySelector("#vista .cargando") && !document.documentElement.classList.contains("volviendo"), null, { timeout: 8000 }).catch(() => {});
        await p.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
        await p.waitForTimeout(450);
      };
      const registrar = (donde, r) => { anotar(donde, r.hall); if (EXPLORAR) for (const d of r.datos) todos.push({ donde, ...d }); };
      for (const r of RUTAS) {
        await p.evaluate((r) => { location.hash = r; }, r); await asentar();
        registrar(et + " " + r, await p.evaluate(medir, [null, LIM]).catch((e) => ({ hall: [{ k: "no se pudo medir " + r, m: "no se pudo medir " + r + ": " + e.message }], datos: [] })));
      }
      const ventana = async (nom, ruta, abrir) => {
        await p.evaluate((r) => { location.hash = r; }, ruta); await asentar();
        if (!(await p.evaluate(abrir))) { anotar(et, [{ k: "no se pudo abrir la ventana · " + nom, m: "no se pudo abrir la ventana · " + nom }]); return; }
        await p.waitForSelector("dialog.modal[open]", { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(600);
        if (!(await p.$("dialog.modal[open]"))) { anotar(et, [{ k: "no se pudo abrir la ventana · " + nom, m: "no se pudo abrir la ventana · " + nom }]); return; }
        await p.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
        registrar(et + " ventana " + nom, await p.evaluate(medir, ["dialog.modal[open]", LIM]));
        await p.keyboard.press("Escape"); await p.waitForTimeout(350);
      };
      const clic = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`;
      await ventana("Libros", "#/MRK/2", clic(".btn-libros"));
      await ventana("verso", "#/EPH/2", clic("#vista .vl, #vista .vs"));
      await ventana("palabra", "#/EPH/2/a", clic("#vista .av .pal"));
      await ventana("Aa", "#/MRK/3", clic(".btn-aa"));
      await ventana("buscar", "#/MRK/4", clic(".btn-buscar"));
      await ctx.close();
    }
    console.log("· " + w + " px repasado");
  };
  // medir() corre dentro de la página: recibe [raíz, límites]
  await Promise.all(VISTAS.map(pasar));
  await b.close();
  if (EXPLORAR) require("fs").writeFileSync(process.env.EXPLORAR === "1" ? "/tmp/proporciones_datos.json" : process.env.EXPLORAR, JSON.stringify(todos));
  let fallos = 0;
  for (const [k, v] of [...hallazgos].sort((a, b) => a[0].localeCompare(b[0]))) {
    const c = CONOCIDOS.find((c) => c.que.test(k));
    if (!c) fallos++;
    console.log((c ? "⚠ " : "✗ ") + v.m + " — " + v.en.length + " vez(ces), p. ej. " + v.en.slice(0, 3).join("; ") + (c ? " [conocido: " + c.motivo + "]" : ""));
  }
  console.log(fallos ? "✗ proporciones: " + fallos + " problema(s) en " + vistas + " vistas" : "✓ proporciones: " + vistas + " vistas con medidas en proporción");
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
