// Calidad de cada vista (AO4 D, BiEx, 28-nov-2026), en teléfono (412×915) y escritorio (1280×800), a 3× de densidad, en tema
// Oscuro y Pergamino: ningún archivo propio que falte (404), ninguna imagen ni lienzo ampliado (HD de verdad) y las reglas
// WCAG 2.x A y AA que axe-core puede comprobar solo (etiquetas wcag2a, wcag2aa, wcag21a y wcag21aa).
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/calidad.js [url]
// Necesita playwright y axe-core. Opcional: PASES="412 dark,1280 light"  RUTAS='#/planes'  (para repasar solo una parte)
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const fs = require("fs");
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"), AXE_V = require("axe-core/package.json").version;
const URL_ = process.argv[2] || "http://127.0.0.1:8766/index.html", ORIGEN = new URL(URL_).origin;
const RUTAS = (process.env.RUTAS || "#/ #/libros #/MRK/1 #/MRK/1/a #/JHN/1 #/JHN/3/o #/EPH/2 #/cronologia #/datos #/fechas #/falacias #/planes " +
  "#/planes/anual #/lema #/lema/8 #/raices #/raices/repaso #/mapa #/constelacion #/sinopsis/EPH.2.8 #/marcadores #/app #/niveles " +
  "#/fuente-q #/analizar #/ranking #/escudrina #/escudrina/arbol #/escudrina/mundo #/escudrina/juntos #/escudrina/mas " +
  "#/escudrina/guia #/escudrina/clasificacion #/escudrina/companias #/escudrina/coloso #/escudrina/ajedrez #/escudrina/prestigio " +
  "#/escudrina/cuenta #/escudrina/propuestas #/escudrina/sala #/escudrina/liga").split(" ");
const PASES = [[412, 915, true, "dark"], [412, 915, true, "light"], [1280, 800, false, "dark"], [1280, 800, false, "light"]]
  .filter((v) => !process.env.PASES || process.env.PASES.split(",").includes(v[0] + " " + v[3]));
// Casos conocidos que no bloquean (⚠), con su motivo. Quien corrija uno lo quita de aquí.
const CONOCIDOS = [
  { tipo: "axe", que: /^label-content-name-mismatch$/, motivo: "pendiente en el tablero: el nombre accesible de logotipo, libros, versos y palabras no contiene el texto visible (WCAG 2.5.3)" },
  { tipo: "imagen", que: /^canvas\.vivo-halo/, motivo: "resplandor difuso del fondo, sin bordes ni detalle" },
];

// En la página: imágenes rasterizadas y lienzos que se dibujan más grandes que sus puntos reales
async function medirImagenes() {
  const dpr = devicePixelRatio, malos = []; let medidas = 0;
  const memo = (window.__medidas = window.__medidas || new Map());
  const cargar = (u) => { if (!memo.has(u)) memo.set(u, new Promise((ok) => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok(null); i.src = u; })); return memo.get(u); };
  for (const e of document.querySelectorAll("*")) {
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) continue;
    const r = e.getBoundingClientRect(), w = e.offsetWidth || r.width, h = e.offsetHeight || r.height;
    if (w < 2 || h < 2) continue;
    const donde = e.tagName.toLowerCase() + [...e.classList].slice(0, 2).map((c) => "." + c).join("");
    if (e.tagName === "CANVAS") {
      medidas++;
      const falta = (w * Math.min(dpr, 3)) / e.width;
      if (falta > 1.02) malos.push([donde, e.width + " puntos para " + Math.round(w) + " px", falta]);
      continue;
    }
    const fuentes = [];
    if (e.tagName === "IMG" && e.currentSrc) fuentes.push([e.currentSrc, getComputedStyle(e).objectFit, w, h]);
    if (e.tagName === "image") fuentes.push([e.href.baseVal, "contain", r.width, r.height]);
    for (const ps of [null, "::before", "::after"]) {
      const s = getComputedStyle(e, ps);
      if (ps && (s.content === "none" || s.content === "normal")) continue;
      for (const m of (s.backgroundImage || "").matchAll(/url\("([^"]+)"\)/g)) fuentes.push([m[1], "bg " + s.backgroundSize.split(",")[0], (ps && parseFloat(s.width)) || w, (ps && parseFloat(s.height)) || h]);
    }
    for (const [src, ajuste, bw, bh] of fuentes) {
      if (/\.svg(\?|#|$)|^data:image\/svg/i.test(src)) continue;
      const n = await cargar(src); if (!n || !n[0]) continue;
      medidas++;
      const ex = (bw * dpr) / n[0], ey = (bh * dpr) / n[1];
      let escala = Math.max(ex, ey);                                                    // cover, fill y lo que no se reconozca
      if (/(^| )(contain|scale-down)$/.test(ajuste)) escala = Math.min(ex, ey);
      else if (ajuste.startsWith("bg ") && !/cover/.test(ajuste)) {
        const [a, c] = ajuste.slice(3).split(" ").map((t, i) => (/%$/.test(t) ? ((i ? bh : bw) * parseFloat(t)) / 100 : /px$/.test(t) ? parseFloat(t) : null));
        escala = a != null ? (a * dpr) / n[0] : c != null ? (c * dpr) / n[1] : dpr;     // «auto»: cada punto, un px de estilo
      }
      if (escala > 1.02) malos.push([donde + " " + src.split("/").pop().slice(0, 60), n.join("×") + " para " + Math.round(bw) + "×" + Math.round(bh) + " px", escala]);
    }
  }
  return { malos, medidas };
}

(async () => {
  const b = await chromium.launch();
  const hallazgos = new Map(); let vistas = 0, medidas = 0;
  const anotar = (tipo, clave, detalle, donde) => {
    const k = tipo + " · " + clave;
    if (!hallazgos.has(k)) hallazgos.set(k, { tipo, clave, detalle, en: new Set() });
    hallazgos.get(k).en.add(donde);
  };
  await Promise.all(PASES.map(async ([w, h, movil, tema]) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, deviceScaleFactor: 3, reducedMotion: "reduce" });
    await ctx.addInitScript((t) => { try { localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:tema", JSON.stringify(t)); const w = Math.floor((Date.now() - Date.UTC(2026, 11, 13)) / 604800000); localStorage.setItem("biex:temaCiclo", JSON.stringify("sem:" + (w < 0 ? -1 : w))); } catch (e) {} }, tema);
    const p = await ctx.newPage(), et = w + " px" + (tema === "light" ? " · Pergamino" : "");
    const propio = (u) => u.startsWith(ORIGEN + "/") && !u.startsWith(ORIGEN + "/api/");   // sin servidor del juego aquí
    p.on("response", (r) => { if (r.status() >= 400 && propio(r.url())) anotar("404", r.url().slice(ORIGEN.length), "estado " + r.status(), et + " " + p.url().replace(/^[^#]*/, "")); });
    p.on("requestfailed", (r) => { if (propio(r.url()) && !/ERR_ABORTED/.test((r.failure() || {}).errorText || "")) anotar("404", r.url().slice(ORIGEN.length), (r.failure() || {}).errorText, et); });
    p.on("pageerror", (e) => anotar("error", e.message, "", et));
    await p.goto(URL_ + "#/"); await p.waitForSelector("#vista > *");
    await p.evaluate(AXE);
    const revisar = async (nom) => {
      const donde = et + " " + nom; vistas++;
      const r = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }, resultTypes: ["violations"] }))
        .violations.map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target.join(" ") + ": " + ((n.any[0] || n.all[0] || n.none[0] || {}).message || "").slice(0, 170))]));
      for (const [id, nodos] of r) anotar("axe", id, nodos.join(" | "), donde);
      const im = await p.evaluate(medirImagenes); medidas += im.medidas;
      for (const [clave, detalle, escala] of im.malos) anotar("imagen", clave, detalle + " (" + escala.toFixed(2) + "×)", donde);
    };
    const asentar = async (ms) => {
      await p.waitForFunction(() => !document.querySelector("#vista .cargando") && !document.documentElement.classList.contains("volviendo"), null, { timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(ms);
    };
    for (const r of RUTAS) {
      await p.evaluate((r) => { location.hash = r; }, r); await asentar(900);
      // se recorre la vista entera para que se pida y se pinte lo que aparece al bajar
      await p.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight && y < 40000; y += innerHeight) { scrollTo(0, y); await new Promise((o) => setTimeout(o, 40)); } scrollTo(0, 0); });
      await asentar(400); await revisar(r);
    }
    for (const [nom, ruta, sel] of process.env.RUTAS ? [] : [["Libros", "#/MRK/2", ".btn-libros"], ["verso", "#/EPH/2", "#vista .vl, #vista .vs"], ["palabra", "#/EPH/2/a", "#vista .av .pal"], ["Aa", "#/MRK/3", ".btn-aa"], ["buscar", "#/MRK/4", ".btn-buscar"]]) {
      await p.evaluate((r) => { location.hash = r; }, ruta); await asentar(900);
      await p.evaluate((s) => { const e = document.querySelector(s); if (e) e.click(); }, sel);
      await p.waitForSelector("dialog.modal[open]", { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(800);
      if (!(await p.$("dialog.modal[open]"))) { anotar("error", "no se pudo abrir la ventana " + nom, "", et); continue; }
      await revisar("ventana " + nom); await p.keyboard.press("Escape"); await p.waitForTimeout(400);
    }
    await ctx.close(); console.log("· " + et + " repasado");
  }));
  await b.close();
  let fallos = 0; const usados = new Set();
  for (const v of hallazgos.values()) {
    const c = CONOCIDOS.find((c) => c.tipo === v.tipo && c.que.test(v.clave));
    if (c) usados.add(c); else fallos++;
    const en = [...v.en];
    console.log(`${c ? "⚠" : "✗"} ${v.tipo} · ${v.clave} — ${c ? "conocido: " + c.motivo : v.detalle} · ${en.length} vista(s), p. ej. ${en.slice(0, 3).join("; ")}`);
  }
  if (!process.env.RUTAS) for (const c of CONOCIDOS) if (!usados.has(c)) console.log(`aviso: el caso conocido ${c.que} ya no aparece; quítalo`);
  if (!vistas || !medidas) { fallos++; console.log("✗ no se midió nada (" + vistas + " vistas, " + medidas + " imágenes)"); }
  console.log(fallos ? `✗ calidad: ${fallos} problema(s) en ${vistas} vistas` : `✓ calidad: ${vistas} vistas, ${medidas} imágenes y lienzos, axe-core ${AXE_V} sin faltas nuevas`);
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
