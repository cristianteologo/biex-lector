// Encabezado del libro (L43, BiEx, 13-dic-2026, ante el capítulo 1 en su teléfono: «se ve horrible de angosto, era perfecto como estaba
// antes … A ver cómo solucionas a dejar usando bien el ancho del encabezado en los distintos dispositivos y pantallas»; por tarjeta:
// «B · Con el rótulo corto»). En el capítulo 1, que conserva la banda entera, de 280 a 760 px, con los tamaños de letra 1, 5 y 9 y las
// letras Lectura clara, Para dislexia y Tinta (la de --kl mayor):
//   1) usa el ancho: las cifras ocupan al menos el 70 % del contenido de la banda hasta 430 px (el 72 % de 360 a 430), el 55 % hasta 600 y
//      el 50 % hasta 760, con las cifras y el anillo grandes (de 352 px en adelante, cifras de 26 px por la letra y anillo de 88 px; de 601
//      en adelante, 32 y 108), y nada de eso cambia con el tamaño de lectura;
//   2) ninguna palabra partida entre dos renglones: el rótulo, el nombre del libro, el nombre en español, la fecha, las cifras, sus
//      etiquetas y el nombre corto del anillo; y el número del libro nunca solo en su renglón («1» de «1 Tesalonicenses»);
//   3) nada se sale del contenido de la banda, nada se encima con otra pieza, ningún texto cortado en su caja, ningún desborde lateral de
//      la página, y el rótulo en dos renglones como mucho (tres con «Para dislexia» por debajo de 344 px).
// Y desde el capítulo 2, en el teléfono, la banda sigue plegada y nada de ella se parte, se sale ni se encima.
// L43 (2) · la barra del capítulo (auditoría, hallazgo 2: «que ninguno se corte ni se parta, en los 9 tamaños y todas las letras»), de 280
// a 412 px, con los 9 tamaños y las letras Lectura clara, Para dislexia y Tinta, en 1 Tesalonicenses 2 (el nombre más largo) y Revelación 2:
//   4) el título del libro (.bh-tit) y la ficha del filtro («Todos · 878») sin puntos suspensivos, sin recorte, sin palabras partidas, sin el
//      número del libro solo en su renglón y sin salirse de la pantalla; el filtro siempre en un renglón (si no cabe, quita la cuenta y luego
//      el nombre, y deja el embudo);
//   5) y en el texto del capítulo (Textual, Lectura y Análisis, tamaños 1, 4, 5 y 9 a 360 y 412 px), ningún texto cortado en su caja
//      (cortes() de solapes.js) ni con puntos suspensivos: también el griego con «Para dislexia».
// Los tamaños de lectura se cambian en la página como lo hace aplicarAp() en app.js (data-tam y --k, con los valores de K_TAM que se leen
// de app.js); cada letra se carga de nuevo, como al elegirla.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/encabezado.js [url]
// Opcional: ANCHOS=280,412  TAMS=1,9  LETRAS=clara,dislexia  RUTAS='#/MAT/1'  SOLO=capitulo1|plegada|barra
//           AUTOPRUEBA=1 (pone a propósito la banda angosta del 12-dic, con etiquetas que crecen con el tamaño, y comprueba que la prueba la ve)
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const { cortes } = require("./solapes"); // L43 (2): la misma medida de texto cortado de solapes.js
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";
const AUTO = !!process.env.AUTOPRUEBA;
const lista = (v, d) => (v || d).split(/[ ,]+/).filter(Boolean);
const ANCHOS = lista(process.env.ANCHOS, AUTO ? "360,412" : "280,320,360,412,480,600,680,760").map(Number);
const TAMS = lista(process.env.TAMS, AUTO ? "1,9" : "1,5,9").map(Number);
const LETRAS = lista(process.env.LETRAS, AUTO ? "clara" : "clara,dislexia,tinta");
// el de Jacobo es el de BiEx (cifras cortas: el que menos ancho ocupa); Mateo, la etiqueta más larga («con traducción completa») y la fecha
// más larga; Lucas, la cifra más ancha (19.481); 1 Tesalonicenses, el nombre más largo
const RUTAS = lista(process.env.RUTAS, AUTO ? "#/JAS/1 #/MAT/1" : "#/JAS/1 #/MAT/1 #/LUK/1 #/1TH/1");
const PLEGADA = { rutas: ["#/1TH/2", "#/MAT/2"], anchos: [280, 360, 412], tams: [1, 9], letras: ["clara", "dislexia"] };
// L43 (2): la barra en todos los tamaños; el texto del capítulo, en cuatro (el griego con «Para dislexia» se cortaba)
const BARRA = { rutas: ["#/1TH/2", "#/REV/2/o", "#/1TH/2/a"], anchos: [280, 360, 390, 412], tams: [1, 2, 3, 4, 5, 6, 7, 8, 9], letras: ["clara", "dislexia", "tinta"],
  vista: { anchos: [360, 412], tams: [1, 4, 5, 9] } };
// el título de la barra como estaba antes de L43 (2): en un renglón, con puntos suspensivos (la autoprueba comprueba que se ve)
const BARRA_VIEJA = ".bh-tit, .bh-tit .bh-lib { flex-wrap: nowrap !important; } " +
  ".bh-tit .tr, .bh-tit .bh-lib .es { white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; min-width: 0 !important; flex: 0 1 auto !important; }";
const SOLO = process.env.SOLO || "";
const K_TAM = (() => {
  const m = fs.readFileSync(path.join(__dirname, "..", "..", "app.js"), "utf8").match(/const K_TAM = \[([^\]]+)\]/);
  if (!m) throw new Error("no encuentro K_TAM en app.js");
  return m[1].split(",").map(Number);
})();
// Casos conocidos que no bloquean (⚠), con su motivo: quien corrija uno lo quita de aquí
const CONOCIDOS = [];
// La banda angosta del 12-dic (antes de este arreglo): cifras de 19 a 24 px, anillo de 70, columnas juntas y etiquetas en rem
const ANGOSTA = ".banda:not(.banda-plegada) .bc b { font-size: clamp(19px, 5.8vw, 24px) !important; } " +
  ".banda:not(.banda-plegada) .banda-ani svg { width: 70px !important; height: 70px !important; } " +
  ".banda:not(.banda-plegada) .in.banda-g { column-gap: 12px !important; } " +
  ".banda:not(.banda-plegada) .bc, .banda:not(.banda-plegada) .banda-ani p { font-size: .74rem !important; letter-spacing: .1em !important; }";

// ---------------------------------------------------------------- lo que se mide en la página
function medir(plegada) {
  const bd = document.querySelector(".banda");
  if (!bd) return { error: "no hay banda del libro" };
  const inn = bd.querySelector(".in"), cs = getComputedStyle(inn), ri = inn.getBoundingClientRect();
  const cIzq = ri.left + parseFloat(cs.paddingLeft), cDer = ri.right - parseFloat(cs.paddingRight);
  const R = (e) => e.getBoundingClientRect();
  const vis = (e) => { const r = R(e); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== "hidden"; };
  const nom = (e) => (e.closest(".bc") ? "cifra «" + e.closest(".bc").innerText.replace(/\s+/g, " ").trim() + "» " : "") +
    (e instanceof SVGElement ? "anillo" : e.matches(".eyebrow") ? "rótulo" : e.matches(".tr") ? "nombre del libro" : e.matches(".es") ? "nombre en español" :
      e.matches(".banda-fecha") ? "fecha" : e.matches(".bc b") ? "número" : e.matches(".bc span") ? "etiqueta" : e.matches(".banda-ani p, .banda-ani p span") ? "nombre del anillo" : e.matches(".bc") ? "" : e.className);
  const out = { problemas: [] };
  const mal = (k, m) => out.problemas.push({ k, m });
  if (plegada !== bd.classList.contains("banda-plegada")) mal("plegada", plegada ? "la banda no está plegada" : "la banda está plegada en el capítulo 1");
  // palabras partidas entre dos renglones
  const textos = [".eyebrow", ".banda-lib .tr", ".banda-lib .es", ".banda-fecha", ".bc b", ".bc span", ".banda-ani .ba-corta", ".banda-ani .ba-larga"];
  for (const s of textos) for (const e of bd.querySelectorAll(s)) {
    if (!vis(e)) continue;
    const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) {
      const t = n.textContent, re = /\S+/g;
      let m;
      while ((m = re.exec(t))) {
        const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
        const tops = new Set([...rg.getClientRects()].filter((x) => x.width > .5).map((x) => Math.round(x.top)));
        if (tops.size > 1) mal("partida", nom(e) + ": «" + m[0].replace(/⁠/g, "") + "» partida en " + tops.size + " renglones");
      }
    }
  }
  // el número del libro nunca solo en su renglón («1» de «1 Dsεssαlοnικεῖς» o de «1 Tesalonicenses»)
  for (const e of bd.querySelectorAll(".banda-lib .tr, .banda-lib .es")) {
    const n = e.firstChild, m = n && n.nodeType === 3 && /^«?\d+[\s\u00a0]+\S+/.exec(n.textContent);
    if (!m || !vis(e)) continue;
    const rg = document.createRange(); rg.setStart(n, 0); rg.setEnd(n, m[0].length);
    if (new Set([...rg.getClientRects()].filter((x) => x.width > .5).map((x) => Math.round(x.top))).size > 1) mal("solo", nom(e) + ": el número «" + m[0].split(/[\s\u00a0]/)[0].replace(/^«/, "") + "» queda solo en su renglón");
  }
  // piezas: dentro del contenido de la banda y sin encimarse
  const piezas = [...bd.querySelectorAll(plegada ? ".bc, .banda-ani svg, .banda-lib .tr, .banda-lib .es" : ".bc, .banda-ani svg, .banda-ani p, .eyebrow, .banda-lib .tr, .banda-lib .es, .banda-fecha")].filter(vis);
  for (const e of piezas) {
    const r = R(e);
    if (r.left < cIzq - 1 || r.right > cDer + 1) mal("fuera", nom(e) + " se sale del contenido de la banda (" + Math.round(r.left) + "–" + Math.round(r.right) + " de " + Math.round(cIzq) + "–" + Math.round(cDer) + ")");
  }
  for (let i = 0; i < piezas.length; i++) for (let j = i + 1; j < piezas.length; j++) {
    if (piezas[i].contains(piezas[j]) || piezas[j].contains(piezas[i])) continue;
    const a = R(piezas[i]), c = R(piezas[j]);
    const x = Math.min(a.right, c.right) - Math.max(a.left, c.left), y = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
    if (x > 1 && y > 1) mal("encima", nom(piezas[i]) + " se encima con " + nom(piezas[j]));
  }
  for (const e of bd.querySelectorAll("*")) {
    if (!vis(e)) continue;
    const st = getComputedStyle(e);
    if (/hidden|clip/.test(st.overflowX + st.overflowY) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2)) mal("cortado", nom(e) + " tiene texto cortado dentro de su caja");
  }
  if (document.documentElement.scrollWidth > innerWidth + 1) mal("lateral", "la página se desborda a lo ancho (" + document.documentElement.scrollWidth + " px de " + innerWidth + ")");
  if (!plegada) {
    const bc = [...bd.querySelectorAll(".bc")].map(R);
    out.pct = Math.round((Math.max(...bc.map((x) => x.right)) - Math.min(...bc.map((x) => x.left))) / (cDer - cIzq) * 100);
    const ey = bd.querySelector(".eyebrow"), lh = parseFloat(getComputedStyle(ey).lineHeight) || parseFloat(getComputedStyle(ey).fontSize) * 1.3;
    out.renglones = Math.round(R(ey).height / lh);
    out.num = parseFloat(getComputedStyle(bd.querySelector(".bc b")).fontSize);
    out.aro = Math.round(R(bd.querySelector(".banda-ani svg")).width);
    out.fijos = [".bc b", ".bc span", ".banda-ani p", ".eyebrow", ".banda-fecha"].map((s) => getComputedStyle(bd.querySelector(s)).fontSize).join(" ") + " " + out.aro;
    out.kl = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--kl")) || 1;
  }
  return out;
}

// L43 (2) · la barra del capítulo: el título del libro y la ficha del filtro
function medirBarra() {
  const bh = document.querySelector(".barra-hoja");
  if (!bh) return { error: "no hay barra del capítulo" };
  const W = document.documentElement.clientWidth, R = (e) => e.getBoundingClientRect();
  const vis = (e) => { const r = R(e); return r.width > 1 && r.height > 1 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const nom = (e) => e.matches(".bh-tit .tr") ? "título del libro" : e.matches(".bh-tit .es") ? "nombre en español del título" :
    e.closest(".bh-cap") ? "capítulo del título" : e.closest(".filtro-niv") ? "filtro «" + (e.closest(".filtro-niv").querySelector(".mm-tx") || e).textContent + "»" :
    e.tagName.toLowerCase() + [...e.classList].slice(0, 2).map((c) => "." + c).join("");
  const out = { problemas: [], filtro: "" };
  const mal = (k, m) => out.problemas.push({ k, m });
  const tops = (rg) => new Set([...rg.getClientRects()].filter((x) => x.width > .5).map((x) => Math.round(x.top)));
  // a) nada recortado ni con puntos suspensivos en la barra
  for (const e of bh.querySelectorAll("*")) {
    if (e.ownerSVGElement || /^(SELECT|OPTION|svg)$/i.test(e.tagName) || !e.textContent.trim() || !vis(e)) continue;
    const st = getComputedStyle(e);
    if (/hidden|clip/.test(st.overflowX) && e.scrollWidth > e.clientWidth + 1) mal("cortado", nom(e) + (st.textOverflow === "ellipsis" ? " con puntos suspensivos" : " cortado") + " (" + e.scrollWidth + " px en " + e.clientWidth + ")");
  }
  // b) ninguna palabra partida entre dos renglones, ni el número del libro solo, ni el filtro en dos renglones
  for (const e of bh.querySelectorAll(".bh-tit .tr, .bh-tit .es, .bh-tit .bh-cap > span, .filtro-niv .mm-tx, .seg-modo .lbl")) {
    if (!vis(e)) continue;
    const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const re = /\S+/g; let m;
      while ((m = re.exec(n.textContent))) {
        const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
        if (tops(rg).size > 1) mal("partida", nom(e) + ": «" + m[0] + "» partida en dos renglones");
      }
    }
    if (e.matches(".tr, .es")) {
      const n = e.firstChild, m = n && n.nodeType === 3 && /^«?\d+[\s ]+\S+/.exec(n.textContent);
      if (m) { const rg = document.createRange(); rg.setStart(n, 0); rg.setEnd(n, m[0].length); if (tops(rg).size > 1) mal("solo", nom(e) + ": el número queda solo en su renglón"); }
    }
    if (e.matches(".mm-tx")) { const rg = document.createRange(); rg.selectNodeContents(e); if (tops(rg).size > 1) mal("filtro2", "el filtro va en dos renglones"); }
  }
  // c) el título dentro de la pantalla
  for (const e of bh.querySelectorAll(".bh-tit .tr, .bh-tit .es, .bh-tit .bh-cap")) {
    if (!vis(e)) continue;
    const r = R(e);
    if (r.left < -1 || r.right > W + 1) mal("fuera", nom(e) + " se sale de la pantalla (" + Math.round(r.left) + "–" + Math.round(r.right) + " de " + W + ")");
  }
  if (document.documentElement.scrollWidth > innerWidth + 1) mal("lateral", "la página se desborda a lo ancho (" + document.documentElement.scrollWidth + " px de " + innerWidth + ")");
  const fb = bh.querySelector(".filtro-niv .mm-btn");
  if (fb) out.filtro = fb.classList.contains("mm-sin-tx") ? "embudo" : fb.classList.contains("mm-sin-cuenta") ? "sin cuenta" : "completo";
  return out;
}
// L43 (2) · el texto del capítulo con puntos suspensivos (los demás cortes los mide cortes() de solapes.js)
function suspensivos() {
  const out = [], raiz = document.getElementById("vista");
  if (!raiz) return out;
  for (const e of raiz.querySelectorAll("*")) {
    if (e.ownerSVGElement || e.closest(".barra-hoja, [aria-hidden=true], [inert], [hidden]") || !e.textContent.trim()) continue;
    if (e.scrollWidth <= e.clientWidth + 1 || e.clientWidth <= 0) continue;
    const st = getComputedStyle(e);
    if (st.textOverflow !== "ellipsis" || st.overflowX === "visible") continue;
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    out.push({ k: "suspensivos · " + e.tagName.toLowerCase() + [...e.classList].slice(0, 2).map((c) => "." + c).join(""), m: "texto con puntos suspensivos: «" + e.textContent.trim().slice(0, 24) + "»" });
    if (out.length >= 8) break;
  }
  return out;
}

// ---------------------------------------------------------------- recorrido
(async () => {
  const b = await chromium.launch();
  const hallazgos = new Map(); // clave → { m, en: [] }
  let configs = 0;
  const anotar = (k, m, donde) => { const v = hallazgos.get(k) || { m, en: [] }; v.en.push(donde); hallazgos.set(k, v); };
  const pasar = async (w, rutas, tams, letras, plegada) => {
    const movil = w <= 600;
    const ctx = await b.newContext({ viewport: { width: w, height: movil ? Math.round(w * 2.17) : 1000 }, deviceScaleFactor: 1, isMobile: movil, hasTouch: movil, colorScheme: "dark" });
    const p = await ctx.newPage();
    const errores = [];
    p.on("pageerror", (e) => errores.push(e.message));
    for (const letra of letras) for (const ruta of rutas) {
      await p.goto(URL);
      await p.evaluate((letra) => { localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:ap", JSON.stringify({ tam: 5, v: 9, rst: 1, letra, inter: "normal", mov: "no" })); }, letra);
      await p.goto("about:blank");
      await p.goto(URL + ruta);
      await p.waitForSelector(".banda .bc", { timeout: 20000 });
      if (AUTO) await p.addStyleTag({ content: ANGOSTA });
      const fijos = new Map();
      for (const tam of tams) {
        await p.evaluate(([tam, k]) => { const r = document.documentElement; r.setAttribute("data-tam", String(tam)); r.style.setProperty("--k", String(k)); }, [tam, K_TAM[tam - 1]]);
        await p.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
        const m = await p.evaluate(medir, plegada);
        configs++;
        const donde = w + " px " + ruta + " tamaño " + tam + " " + letra;
        if (m.error) { anotar("error · " + m.error, m.error, donde); continue; }
        for (const x of m.problemas) anotar(x.k + " · " + x.m.replace(/\d+(–\d+)? de \d+–\d+\)/, "…)").replace(/\(\d+ px de \d+\)/, ""), x.m, donde);
        if (plegada) continue;
        const minPct = w < 360 ? 70 : w <= 430 ? 72 : w <= 600 ? 55 : 50;
        if (m.pct < minPct) anotar("angosta · pct", "las cifras ocupan " + m.pct + " % del ancho de la banda (mínimo " + minPct + " %)", donde);
        const minNum = (w > 600 ? 32 : w >= 352 ? 26 : 20) * m.kl - .5, minAro = w > 600 ? 108 : w >= 352 ? 88 : 68;
        if (m.num < minNum) anotar("angosta · cifras", "las cifras miden " + m.num + " px (mínimo " + Math.round(minNum) + ")", donde);
        if (m.aro < minAro) anotar("angosta · anillo", "el anillo mide " + m.aro + " px (mínimo " + minAro + ")", donde);
        const maxRen = letra === "dislexia" && w < 344 ? 3 : 2;
        if (m.renglones > maxRen) anotar("rótulo", "el rótulo va en " + m.renglones + " renglones (máximo " + maxRen + ")", donde);
        fijos.set(tam, m.fijos);
      }
      if (new Set(fijos.values()).size > 1) anotar("crece · " + w + " " + letra, "las cifras, sus etiquetas, el anillo, el rótulo o la fecha cambian con el tamaño de lectura (" + [...fijos].map(([t, f]) => "tamaño " + t + ": " + f).join(" · ") + ")", w + " px " + ruta + " " + letra);
    }
    if (errores.length) anotar("errores", "errores de la página: " + [...new Set(errores)].join(" | "), w + " px");
    await ctx.close();
    console.log("· " + w + " px repasado" + (plegada ? " (capítulo 2)" : ""));
  };
  // L43 (2) · la barra del capítulo, en cada ancho, letra, capítulo y tamaño (y el texto del capítulo en algunos)
  const niveles = new Map(); // cómo quedó el filtro: «completo», «sin cuenta» o «embudo», por ancho y letra
  const pasarBarra = async (w, rutas, tams, letras, auto) => {
    const ctx = await b.newContext({ viewport: { width: w, height: Math.round(w * 2.17) }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: "dark" });
    const p = await ctx.newPage();
    const errores = [];
    p.on("pageerror", (e) => errores.push(e.message));
    for (const letra of letras) for (const ruta of rutas) {
      await p.goto(URL);
      await p.evaluate((letra) => { localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:ap", JSON.stringify({ tam: 5, v: 9, rst: 1, letra, inter: "normal", mov: "no" })); }, letra);
      await p.goto("about:blank");
      await p.goto(URL + ruta);
      await p.waitForSelector(".barra-hoja .bh-tit", { timeout: 20000 });
      await p.waitForFunction(() => !document.querySelector("#vista .cargando"), null, { timeout: 8000 }).catch(() => {});
      if (auto) await p.addStyleTag({ content: BARRA_VIEJA });
      for (const tam of tams) {
        // como aplicarAp() en app.js: el tamaño, su --k y el aviso «biex:vista-escala» (el filtro se vuelve a medir con él)
        await p.evaluate(([tam, k]) => { const r = document.documentElement; r.setAttribute("data-tam", String(tam)); r.style.setProperty("--k", String(k)); document.dispatchEvent(new CustomEvent("biex:vista-escala", { detail: { zoom: 1, tam } })); }, [tam, K_TAM[tam - 1]]);
        await p.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))));
        const m = await p.evaluate(medirBarra);
        configs++;
        const donde = w + " px " + ruta + " tamaño " + tam + " " + letra;
        if (m.error) { anotar("barra · error · " + m.error, m.error, donde); continue; }
        for (const x of m.problemas) anotar("barra · " + x.k + " · " + x.m.replace(/\s*\(\d+(–\d+)? (px en|de) \d+(–\d+)?( de \d+)?\)/, ""), "barra del capítulo: " + x.m, donde);
        if (m.filtro) { const k = w + " px " + letra; niveles.set(k, (niveles.get(k) || new Set()).add(m.filtro + " desde el tamaño " + tam)); }
        if (!auto && BARRA.vista.anchos.includes(w) && BARRA.vista.tams.includes(tam)) {
          for (const x of [...(await p.evaluate(cortes, null)), ...(await p.evaluate(suspensivos))]) anotar("texto · " + x.k, "texto del capítulo: " + x.m, donde);
        }
      }
    }
    if (errores.length) anotar("errores", "errores de la página: " + [...new Set(errores)].join(" | "), w + " px (barra)");
    await ctx.close();
    console.log("· " + w + " px repasado (barra del capítulo)");
  };
  // dos anchos a la vez: cada uno con su propio contexto
  const tareas = [];
  if (SOLO !== "plegada") for (const w of ANCHOS) tareas.push(() => pasar(w, RUTAS, TAMS, LETRAS, false));
  if (SOLO !== "capitulo1" && !AUTO) for (const w of PLEGADA.anchos.filter((x) => !process.env.ANCHOS || ANCHOS.includes(x))) tareas.push(() => pasar(w, PLEGADA.rutas, PLEGADA.tams, PLEGADA.letras, true));
  if (SOLO === "barra") tareas.length = 0;
  if (AUTO) tareas.push(() => pasarBarra(412, ["#/1TH/2"], [5], ["clara"], true));
  else if (!SOLO || SOLO === "barra") for (const w of BARRA.anchos.filter((x) => !process.env.ANCHOS || ANCHOS.includes(x))) {
    tareas.push(() => pasarBarra(w, process.env.RUTAS ? RUTAS : BARRA.rutas, process.env.TAMS ? TAMS : BARRA.tams, process.env.LETRAS ? LETRAS : BARRA.letras, false));
  }
  const cola = tareas.slice();
  await Promise.all([0, 1].map(async () => { while (cola.length) await cola.shift()(); }));
  await b.close();

  if (AUTO) {
    const ve = (re) => [...hallazgos.keys()].some((k) => re.test(k));
    const ok = ve(/^angosta/) && ve(/^partida|^crece/);
    console.log((ok ? "✓" : "✗") + " autoprueba: la banda angosta del 12-dic " + (ok ? "se ve (" + [...hallazgos.keys()].length + " hallazgos, p. ej. " + [...hallazgos.values()].slice(0, 2).map((v) => v.m).join("; ") + ")" : "no se ve: la prueba no sirve"));
    // L43 (2): el título de la barra en un renglón con puntos suspensivos (como antes) en 1 Tesalonicenses 2 a 412 px, tamaño 5
    const okB = ve(/^barra · cortado · título del libro|^barra · cortado · nombre en español/);
    console.log((okB ? "✓" : "✗") + " autoprueba: el título de la barra cortado como antes de L43 (2) " + (okB ? "se ve" : "no se ve: la prueba no sirve") + " (" + [...hallazgos.keys()].filter((k) => /^barra/.test(k)).join("; ").slice(0, 300) + ")");
    process.exit(ok && okB ? 0 : 1);
  }
  let fallos = 0;
  for (const [k, v] of hallazgos) {
    const c = CONOCIDOS.find((c) => c.que.test(k));
    if (!c) fallos++;
    console.log((c ? "⚠ " : "✗ ") + v.m + " — " + v.en.length + " vez(ces), p. ej. " + v.en.slice(0, 3).join("; ") + (c ? " [conocido: " + c.motivo + "]" : ""));
  }
  for (const [k, v] of niveles) console.log("· filtro a " + k + ": " + [...v].filter((x, i, a) => a.findIndex((y) => y.split(" desde")[0] === x.split(" desde")[0]) === i).join(", "));
  console.log(fallos ? "✗ encabezado: " + fallos + " problema(s) en " + configs + " configuraciones" : "✓ encabezado: " + configs + " configuraciones (capítulo 1 de 280 a 760 px, la banda plegada y la barra del capítulo) usan el ancho, sin palabras partidas, sin textos cortados, sin salirse ni encimarse");
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
