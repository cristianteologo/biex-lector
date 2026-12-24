// Pantallas (BiEx, 28-nov-2026): ninguna barra de desplazamiento ni contenido salido por los lados. Anchos de 280, 390, 412×915
// y 1280 px, los 9 tamaños de letra en tema Oscuro y los tamaños 1, 4 y 9 en Pergamino; páginas y ventanas.
// La página recorta lo que se sale (overflow-x: clip en html y body), así que medir el ancho del documento no basta: se busca
// cada texto, botón o imagen que quede fuera de la pantalla sin un contenedor propio que lo recorte, y cada barra horizontal.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/pantallas.js [url]
// También: ningún texto recortado con puntos suspensivos (5-dic-2026) ni salido de su tarjeta (11-dic-2026).
// Opcional: ANCHOS=280,390  RUTAS='#/planes'  (para repasar solo una parte)
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";
const RUTAS = (process.env.RUTAS || "#/ #/libros #/MRK/1 #/MRK/1/a #/JHN/3/o #/cronologia #/datos #/fechas #/falacias #/planes #/planes/anual " +
  "#/lema #/lema/8 #/raices #/raices/repaso #/mapa #/constelacion #/sinopsis/EPH.2.8 #/marcadores #/app #/niveles #/fuente-q " +
  "#/analizar #/ranking #/escudrina #/escudrina/ajedrez").split(" ");
const VISTAS = [[280, 653, true], [390, 844, true], [412, 915, true], [1280, 800, false]]
  .filter((v) => !process.env.ANCHOS || process.env.ANCHOS.split(",").includes(String(v[0])));
const PASES = [...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((t) => [t, "dark"]), ...[1, 4, 9].map((t) => [t, "light"])];
// Casos conocidos que no bloquean (⚠), con su motivo. Quien corrija uno lo quita de aquí.
const CONOCIDOS = [];

function medir(raizSel) {
  const W = document.documentElement.clientWidth, malos = [];
  const raiz = raizSel ? document.querySelector(raizSel) : document.body;
  if (!raiz) return malos;
  const nombre = (e) => e.tagName.toLowerCase() + [...e.classList].slice(0, 2).map((c) => "." + c).join("");
  const cadena = (e) => { const a = [nombre(e)]; for (let p = e.parentElement; p && p !== document.body && a.length < 3; p = p.parentElement) a.unshift(nombre(p)); return a.join(" > "); };
  const recortado = (e) => {
    // dentro de un contenedor propio (no html ni body) que recorta o desplaza y que sí cabe en la pantalla
    for (let p = e.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      if (getComputedStyle(p).overflowX !== "visible") { const r = p.getBoundingClientRect(); if (r.left >= -1.5 && r.right <= W + 1.5) return true; }
    }
    return false;
  };
  const oculto = (e) => {
    if (e.closest("[aria-hidden=true], [inert], [hidden]")) return true;
    return !e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
  };
  for (const e of raiz.querySelectorAll("*")) {
    if (e.ownerSVGElement) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    // 1) barra de desplazamiento horizontal
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0) {
      const ox = getComputedStyle(e).overflowX;
      if ((ox === "auto" || ox === "scroll") && getComputedStyle(e).scrollbarWidth !== "none" && !oculto(e) &&
          getComputedStyle(e, "::-webkit-scrollbar").display !== "none") malos.push("barra horizontal · " + cadena(e) + " (+" + (e.scrollWidth - e.clientWidth) + " px)");
    }
    // 3) texto recortado con puntos suspensivos (BiEx, 5-dic-2026: «REVISI…», «REORDENAM…», «Todos los v…»): lo que se ve se lee entero
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && getComputedStyle(e).textOverflow === "ellipsis" && getComputedStyle(e).overflowX !== "visible" &&
        e.textContent.trim() && !oculto(e)) malos.push("texto recortado · " + cadena(e) + " «" + e.textContent.trim().slice(0, 28) + "»");
    // 4) texto que se sale de su tarjeta (11-dic-2026): un botón o una tarjeta con borde visible y sin recorte, y un renglón de su texto
    // que pasa el borde. En el teléfono, «2 Dsεssαlοnικεῖς» salía de su tarjeta en la ventana del capítulo y nada lo veía: la página
    // no se desbordaba
    if (/^(BUTTON|A|LI)$/.test(e.tagName) || /chip|card|tarj/.test(e.className || "")) {
      const c = getComputedStyle(e), tx = (e.textContent || "").trim();
      if (tx && tx.length <= 160 && c.overflowX === "visible" && parseFloat(c.borderRightWidth) >= 1 && c.borderRightStyle !== "none" &&
          !/, 0\)$|transparent/.test(c.borderRightColor) && !oculto(e)) {
        const izq = r.left + parseFloat(c.borderLeftWidth), der = r.right - parseFloat(c.borderRightWidth);
        let sale = 0;
        const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        for (let n = tw.nextNode(); n; n = tw.nextNode()) {
          if (!n.textContent.trim() || !n.parentElement || oculto(n.parentElement)) continue;
          // lo que va fuera a propósito (posición absoluta o fija, o dentro de algo que recorta) no cuenta
          let q = n.parentElement, aparte = false;
          for (; q && q !== e; q = q.parentElement) { const cq = getComputedStyle(q); if (cq.position === "absolute" || cq.position === "fixed" || cq.overflowX !== "visible") { aparte = true; break; } }
          if (aparte) continue;
          const rg = document.createRange(); rg.selectNodeContents(n);
          for (const x of rg.getClientRects()) if (x.width > 1) sale = Math.max(sale, x.right - der, izq - x.left);
        }
        if (sale > 1) malos.push("texto fuera de su tarjeta · " + cadena(e) + " «" + tx.slice(0, 24) + "» (" + Math.round(sale) + " px)");
      }
    }
    // 2) contenido fuera de la pantalla
    if (r.right <= W + 1.5 && r.left >= -1.5) continue;
    const conTexto = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!conTexto && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA|IMG|CANVAS|svg)$/.test(e.tagName)) continue;
    if (r.right <= 0 || r.left >= W) continue; // guardado del todo fuera de la pantalla (menús cerrados, carruseles)
    if (oculto(e) || recortado(e)) continue;
    malos.push("fuera de la pantalla · " + cadena(e) + " (" + Math.round(r.left) + "…" + Math.round(r.right) + " de " + W + ")");
  }
  return [...new Set(malos)].slice(0, 6);
}

(async () => {
  const b = await chromium.launch(); const hallazgos = new Map(); let vistas = 0;
  const anotar = (donde, lista) => { vistas++; for (const m of lista) { const k = m.replace(/ \(.*\)$/, ""); if (!hallazgos.has(k)) hallazgos.set(k, { m, en: [] }); hallazgos.get(k).en.push(donde); } };
  const pasar = async ([w, h, movil]) => {
    for (const [tam, tema] of PASES) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: movil, hasTouch: movil, reducedMotion: "reduce" });
      await ctx.addInitScript(([tam, tema]) => {
        try {
          localStorage.setItem("biex:intro:visto", "1");
          localStorage.setItem("biex:ap", JSON.stringify({ tam, v: 9, rst: 1, letra: "clara", inter: "normal", mov: "no" }));
          localStorage.setItem("biex:tema", JSON.stringify(tema));
          // rotación semanal del tema (BiEx, 5-dic-2026): lo elegido vale para la semana UTC en curso
          const w = Math.floor((Date.now() - Date.UTC(2026, 11, 13)) / 604800000); localStorage.setItem("biex:temaCiclo", JSON.stringify("sem:" + (w < 0 ? -1 : w)));
        } catch (e) {}
      }, [tam, tema]);
      const p = await ctx.newPage(); const et = w + " px · tamaño " + tam + (tema === "light" ? " · Pergamino" : "");
      p.on("pageerror", (e) => anotar(et, ["error de la página · " + e.message]));
      await p.goto(URL + "#/"); await p.waitForSelector("#vista > *");
      const puesto = await p.evaluate(() => [document.documentElement.dataset.tam, document.documentElement.getAttribute("data-theme") || "dark"]);
      if (puesto[0] !== String(tam) || puesto[1] !== tema) throw new Error("la preferencia no se aplicó: " + puesto + " en " + et);
      const asentar = async () => {
        await p.waitForFunction(() => !document.querySelector("#vista .cargando") && !document.documentElement.classList.contains("volviendo"), null, { timeout: 8000 }).catch(() => {});
        await p.waitForTimeout(450);
      };
      for (const r of RUTAS) {
        await p.evaluate((r) => { location.hash = r; }, r); await asentar();
        anotar(et + " " + r, await p.evaluate(medir, null));
      }
      // ventanas
      const ventana = async (nom, ruta, abrir, ademas) => {
        await p.evaluate((r) => { location.hash = r; }, ruta); await asentar();
        if (!(await p.evaluate(abrir))) { anotar(et, ["no se pudo abrir la ventana · " + nom]); return; }
        await p.waitForSelector("dialog.modal[open]", { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(600);
        if (!(await p.$("dialog.modal[open]"))) { anotar(et, ["no se pudo abrir la ventana · " + nom]); return; }
        anotar(et + " ventana " + nom, await p.evaluate(medir, "dialog.modal[open]"));
        if (ademas) await ademas();
        await p.keyboard.press("Escape"); await p.waitForTimeout(350);
      };
      const clic = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`;
      await ventana("Libros", "#/MRK/2", clic(".btn-libros"));
      await ventana("capítulo", "#/2TH/1", clic(".btn-cap"));
      await ventana("verso", "#/EPH/2", clic("#vista .vl, #vista .vs"));
      await ventana("palabra", "#/EPH/2/a", clic("#vista .av .pal"));
      await ventana("Aa", "#/MRK/3", clic(".btn-aa"), async () => {
        // L86: con la letra para dislexia, el control de volumen ensanchaba la ventana por dentro (280 px desde el tamaño 6), y como la
        // ventana recorta lo que se sale, medir() no lo veía
        await p.evaluate(() => document.documentElement.setAttribute("data-letra", "dislexia"));
        await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(250);
        const s = await p.evaluate(() => { const c = document.querySelector("dialog.modal[open] .m-cuerpo"); return c.scrollWidth - c.clientWidth; });
        anotar(et + " ventana Aa · Para dislexia", s > 1 ? ["la ventana se sale hacia el lado (+" + s + " px)"] : []);
        await p.evaluate(() => document.documentElement.setAttribute("data-letra", "clara"));
      });
      await ventana("buscar", "#/MRK/4", clic(".btn-buscar"));
      await ctx.close();
    }
    console.log("· " + w + " px repasado");
  };
  await Promise.all(VISTAS.map(pasar));
  await b.close();
  let fallos = 0;
  for (const [k, v] of hallazgos) {
    const c = CONOCIDOS.find((c) => c.que.test(k));
    if (!c) fallos++;
    console.log((c ? "⚠ " : "✗ ") + v.m + " — " + v.en.length + " vez(ces), p. ej. " + v.en.slice(0, 3).join("; ") + (c ? " [conocido: " + c.motivo + "]" : ""));
  }
  console.log(fallos ? "✗ pantallas: " + fallos + " problema(s) en " + vistas + " vistas" : "✓ pantallas: " + vistas + " vistas sin barras ni desbordes laterales");
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
