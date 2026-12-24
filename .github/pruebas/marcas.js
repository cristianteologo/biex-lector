// La barra de colores en ordenador (L79; BiEx, 23-dic-2026: «cuando se quiere marcar algún verso cuando se despliega la barra de colores, es
// bueno que no se desmarque sola por el hecho de mover el puntero fuera de esa sección, debemos permitir desactivarla haciendo un toque o clic
// por fuera de esa área, y además es bueno poder dejarle mostrar el nombre de cada etiqueta asociada a un color en esa barra») y la guía de
// lectura («es muy invasiva esa línea debajo del texto si se activa "suave"»). Con el ratón de verdad, en Lectura continua y por versos:
//   1) al ir del verso a la barra, la barra no se va con el verso que se cruza en el camino;
//   2) abierta, sigue abierta y en su verso al pasar el puntero por otros versos, sacarlo de la hoja o girar la rueda;
//   3) cada color dice su nombre, a la vista y sin cortar; la ficha no tapa el verso que se marca y nada fijo queda encima de ella;
//   4) elegir un color marca ese verso y no la cierra; ↓ pasa al siguiente y las teclas 1 a 9 eligen;
//   5) un clic fuera la cierra y no abre la palabra de debajo; Esc también la cierra;
//   6) la guía viene apagada; «Suave» no pone ninguna línea y «Foco» atenúa los demás versos, no el activo;
//   7) L85 (BiEx, 23-dic-2026: «seleccionado suave o apagada, generan exactamente el mismo efecto esas 2 opciones»): cada opción que
//      ofrece «Lectura y apariencia» se ve distinta de las demás, comparando los píxeles de los versos, sin sesión y con una sesión
//      simulada, en las dos vistas; con sesión no se ofrece «Suave», y quien la tenía guardada ve «Normal» y la recupera al salir;
//   8) L85 («En ajustes no veo "avisos y notificaciones"»): desde esa ventana y desde Herramientas se llega a la tarjeta de los avisos, y
//      Atrás vuelve a la ventana.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/marcas.js [url]
"use strict";
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const PAGINA = process.argv[2] || "http://127.0.0.1:8766/index.html";
const fallos = [];
const ok = (c, m) => { if (!c) fallos.push(m); };

// la sesión simulada (sin servidor), como en zona.js
const API = new URL("/api/juego", PAGINA).href, TOK = "eyJrIjoicyIsImoiOiJwcnVlYmEifQ.firmaDePrueba_juego-1";
const FIJO = JSON.parse(fs.readFileSync(path.join(__dirname, "peticiones_juego.json"), "utf8"));
async function simular(ctx) {
  await ctx.route(/\/api\/juego\//, (r) => {
    const rt = new URL(r.request().url()).pathname.replace(/^.*\/api\/juego/, ""), json = (o) => r.fulfill({ contentType: "application/json", body: JSON.stringify(o) });
    if (rt === "/config") return json(FIJO.config);
    if (rt === "/yo") return json({ yo: FIJO.yo });
    if (rt === "/sincro") return json({ notas: { n: 0, t: 0, copia: 0, marcas: {}, temas: null }, nube: { ts: 0, planes: null, estudio: null, ajedrez: null, ajustes: { t: 1 } }, leidos: { n: 0, t: 0, copia: 0, leidos: {} } });
    if (rt === "/presentes") return json({ libros: {}, caps: {}, lectores: [], salas: {}, total: 1, t: Date.now() });
    if (rt === "/salas") return json({ salas: [], t: Date.now() });
    return json({ ok: true });
  });
  await ctx.routeWebSocket(/\/presentes\/ws/, (ws) => ws.close({ code: 1011, reason: "sin vivo" }));
}

async function abrir(b, ancho, alto, disp, guia, ses) {
  const ctx = await b.newContext({ viewport: { width: ancho, height: alto } });
  if (ses) { await simular(ctx); await ctx.addInitScript(([api, tok]) => { window.BIEX_JUEGO_API = api; try { if (!sessionStorage.getItem("l85")) { sessionStorage.setItem("l85", "1"); localStorage.setItem("biex:jg:t", JSON.stringify(tok)); } } catch (e) { /* sin almacenamiento */ } }, [API, TOK]); }
  await ctx.addInitScript(([disp, guia]) => {
    try {
      localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("obraVista", String(Date.now()));
      localStorage.setItem("biex:prefs", JSON.stringify({ lorg: true, disp }));
      localStorage.setItem("biex:ap", JSON.stringify(Object.assign({ tam: 4, v: 9, rst: 1, rtit: 1, letra: "clara", mov: "no" }, guia ? { guia } : {})));
    } catch (e) { /* sin almacenamiento */ }
  }, [disp, guia]);
  const p = await ctx.newPage(); p.errores = [];
  p.on("pageerror", (e) => p.errores.push(e.message));
  await p.goto(PAGINA + "#/1CO/1", { waitUntil: "load" });
  await p.waitForSelector(".hoja #v31", { timeout: 30000 }); await p.waitForTimeout(900);
  return { ctx, p };
}
// un punto del texto del verso (el centro de uno de sus renglones a la vista)
const punto = (p, v) => p.evaluate((v) => {
  const el = document.getElementById("v" + v), rs = [...(el.querySelector(".vt") || el).getClientRects()].filter((r) => r.width > 60 && r.top > 170 && r.bottom < innerHeight - 20);
  const r = rs[Math.min(1, rs.length - 1)]; return r ? [r.left + r.width / 2, r.top + r.height / 2] : null;
}, v);
const estado = (p) => p.evaluate(() => {
  const bar = document.querySelector(".vq-bar"), pal = document.querySelector(".vq-pal"), t = pal && pal.querySelector(".sr-mk-tit b");
  return { barra: !!bar && !bar.hidden, abierta: !!pal && !pal.hidden, verso: t ? +(/:(\d+)$/.exec(t.textContent) || [])[1] : 0, ventana: !!document.querySelector("dialog[open]"), marcas: JSON.parse(localStorage.getItem("biex:marcas") || "{}") };
});

(async () => {
  const b = await chromium.launch();
  for (const [ancho, alto, disp] of [[1280, 800, "continuo"], [1366, 768, "versos"]]) {
    const n = ancho + " px · " + (disp === "continuo" ? "continua" : "por versos") + ": ";
    const { ctx, p } = await abrir(b, ancho, alto, disp);
    await p.evaluate(() => { const r = document.getElementById("v9").getBoundingClientRect(); scrollTo({ top: scrollY + r.top - 330, behavior: "instant" }); });
    await p.waitForTimeout(500);
    const a = await punto(p, 9); await p.mouse.move(a[0], a[1]); await p.waitForTimeout(250);
    const mk = await p.locator(".vq-mk").boundingBox();
    if (!mk) { fallos.push(n + "la barra no aparece al pasar el puntero por el verso"); await ctx.close(); continue; }
    // 1) hacia la barra, cruzando el verso de arriba
    await p.mouse.move(mk.x + mk.width / 2, mk.y + mk.height / 2, { steps: 14 }); await p.waitForTimeout(350);
    await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(250);
    let e = await estado(p);
    ok(e.abierta && e.verso === 9, n + "al ir hacia la barra se abrió para el verso " + e.verso + " y no para el 9");
    // 3) nombres, tapados y cortes
    const v = await p.evaluate(() => {
      const pal = document.querySelector(".vq-pal"), r = pal.getBoundingClientRect(), out = { sin: 0, cortes: [], fichas: 0, tapa: 0, encima: [], dentro: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight };
      for (const c of pal.querySelectorAll(".sr-mk-chip")) { out.fichas++; const s = c.querySelector("span"); if (!s || !s.textContent.trim()) out.sin++; else if (s.scrollWidth > s.clientWidth + 1) out.cortes.push(s.textContent); }
      for (const q of document.getElementById("v9").getClientRects()) if (Math.min(q.right, r.right) - Math.max(q.left, r.left) > 2 && Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 2) out.tapa++;
      for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) { const x = document.elementFromPoint(r.left + r.width * i / 6, r.top + r.height * j / 6); if (x && !pal.contains(x)) out.encima.push(x.className || x.tagName); }
      return out;
    });
    ok(v.fichas >= 8 && !v.sin, n + v.sin + " de " + v.fichas + " colores sin su nombre");
    ok(!v.cortes.length, n + "nombres cortados: " + v.cortes.join(", "));
    ok(v.dentro, n + "la ficha se sale de la pantalla"); ok(!v.tapa, n + "la ficha tapa el verso que se marca");
    ok(!v.encima.length, n + "algo queda encima de la ficha: " + [...new Set(v.encima)].join(", "));
    // 2) el puntero se va
    for (const o of [7, 8]) { const q = await punto(p, o); if (q) { await p.mouse.move(q[0], q[1], { steps: 5 }); await p.waitForTimeout(250); } }
    await p.mouse.move(3, alto / 2, { steps: 5 }); await p.waitForTimeout(500); e = await estado(p);
    ok(e.abierta && e.verso === 9, n + "al sacar el puntero se cerró o cambió de verso (" + JSON.stringify([e.abierta, e.verso]) + ")");
    await p.mouse.move(ancho / 2, 250); await p.mouse.wheel(0, 60); await p.waitForTimeout(450); e = await estado(p);
    ok(e.abierta && e.verso === 9, n + "la rueda la cerró");
    // 4) elegir y teclado
    await p.locator(".vq-pal .sr-mk-chip").nth(2).click(); await p.waitForTimeout(200); e = await estado(p);
    ok(e.abierta && e.marcas["1CO-1-9"] && e.marcas["1CO-1-9"].col, n + "elegir un color no marcó el verso 9 o cerró la barra");
    await p.keyboard.press("ArrowDown"); await p.waitForTimeout(300); await p.keyboard.press("5"); await p.waitForTimeout(200); e = await estado(p);
    ok(e.abierta && e.verso === 10 && e.marcas["1CO-1-10"], n + "↓ y la tecla 5 no marcaron el verso 10");
    // 5) clic fuera, sobre el texto: la cierra y no abre la palabra
    const fuera = await p.evaluate(() => { const r = document.querySelector(".vq-pal").getBoundingClientRect(), bar = document.querySelector(".vq-bar").getBoundingClientRect(); for (const el of document.querySelectorAll("[id^='v']")) for (const q of (el.querySelector(".vt") || el).getClientRects()) { const x = q.left + 40, y = q.top + q.height / 2; if (q.width > 80 && y > 190 && y < innerHeight - 90 && !(x > r.left - 6 && x < r.right + 6 && y > r.top - 6 && y < r.bottom + 6) && !(x > bar.left - 6 && y > bar.top - 6 && y < bar.bottom + 6)) return [x, y]; } return null; });
    await p.mouse.move(fuera[0], fuera[1]); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(500); e = await estado(p);
    ok(!e.abierta, n + "un clic fuera no la cerró"); ok(!e.ventana, n + "el clic que la cierra abrió además una ventana");
    await p.mouse.move(3, 3); await p.waitForTimeout(400);
    const c = await punto(p, 8) || await punto(p, 9); await p.mouse.move(c[0], c[1]); await p.waitForTimeout(250); await p.locator(".vq-mk").click(); await p.waitForTimeout(200);
    ok((await estado(p)).abierta, n + "no volvió a abrirse"); await p.keyboard.press("Escape"); await p.waitForTimeout(200); ok(!(await estado(p)).abierta, n + "Esc no la cerró");
    if (p.errores.length) fallos.push(n + "errores de la página: " + p.errores.slice(0, 2).join(" | "));
    await ctx.close();
  }
  // 6) la guía de lectura
  for (const guia of ["", "si", "foco"]) {
    const { ctx, p } = await abrir(b, 412, 915, "continuo", guia), n = "guía «" + (guia || "de fábrica") + "»: ";
    await p.evaluate(() => { const r = document.getElementById("v7").getBoundingClientRect(); scrollTo({ top: scrollY + r.top - innerHeight * 0.4, behavior: "instant" }); });
    await p.waitForTimeout(900);
    const g = await p.evaluate(() => { const act = document.querySelector(".vs.guia-act"), o = [...document.querySelectorAll(".continuo .vs")].filter((x) => x !== act); return { attr: document.documentElement.getAttribute("data-guia"), act: !!act, linea: act ? getComputedStyle(act).boxShadow : "none", fondo: act ? getComputedStyle(act).backgroundColor : "", opA: act ? +getComputedStyle(act).opacity : 1, opO: Math.min(...o.map((x) => +getComputedStyle(x).opacity)) }; });
    if (!guia) ok(!g.attr && !g.act, n + "no viene apagada");
    else { ok(g.act, n + "ningún verso señalado"); ok(g.linea === "none", n + "el verso lleva una línea (" + g.linea + ")"); ok(g.opA > 0.8, n + "el verso activo está atenuado (" + g.opA + ")"); ok(guia === "foco" ? g.opO < 0.6 : g.opO > 0.8, n + "la opacidad de los demás versos es " + g.opO); if (guia === "si") ok(!/, 0\)$|\/ 0\)$/.test(g.fondo), n + "el verso no lleva su fondo tenue"); }
    await ctx.close();
  }
  // 7) cada opción ofrecida se ve distinta de las demás, con sesión y sin ella
  const lienzo = await (await b.newContext()).newPage(); // aparte: compara dos capturas y cuenta los píxeles que cambian
  const distintos = (a, c) => lienzo.evaluate(async ([a, c]) => {
    const px = async (d) => { const m = await createImageBitmap(await (await fetch("data:image/png;base64," + d)).blob()), k = new OffscreenCanvas(m.width, m.height).getContext("2d"); k.drawImage(m, 0, 0); return k.getImageData(0, 0, m.width, m.height).data; };
    const x = await px(a), y = await px(c); let n = 0; for (let i = 0; i < x.length; i += 4) if (Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])) > 3) n++; return n;
  }, [a.toString("base64"), c.toString("base64")]);
  const grupoGuia = (p) => p.locator(".ap-fila", { has: p.locator("h4", { hasText: "Guía de lectura" }) }).locator("button");
  // el botón se toca por guion: con la barra recogida al bajar, Playwright subiría la página hasta el principio para alcanzarlo
  const ventana = async (p) => { await p.evaluate(() => document.querySelector('button[title="Lectura y apariencia"]').click()); await p.waitForSelector("dialog[open] .ap-fila"); };
  const ofrece = (p) => grupoGuia(p).evaluateAll((l) => l.map((x) => [x.querySelector("b").textContent, x.getAttribute("aria-pressed") === "true"]));
  // la franja de versos alrededor del activo, sin lo que se mueve o flota encima
  const QUIETO = ".jg-ah, .biex-luz-v, .biex-zona-f, .jg-lb, .jg-pb, .jg-pie, .faro, [class*='faro-'], .pila-f, .jg-prueba-tag, .aviso { visibility: hidden !important; } *, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }";
  for (const ses of [false, true]) for (const disp of ["continuo", "versos"]) {
    const n = (ses ? "con sesión" : "sin sesión") + " · " + (disp === "continuo" ? "continua" : "por versos") + ": ";
    const { ctx, p } = await abrir(b, 412, 915, disp, "si", ses);
    if (ses) { await p.waitForFunction(() => window.__biexJg && document.querySelector(".jg-ah"), null, { timeout: 20000 }).catch(() => fallos.push(n + "la sesión simulada no encendió Escudriña")); }
    await p.addStyleTag({ content: QUIETO });
    await p.evaluate(() => { const r = document.getElementById("v7").getBoundingClientRect(); scrollTo({ top: scrollY + r.top - innerHeight * 0.4, behavior: "instant" }); });
    await p.waitForTimeout(ses ? 1800 : 900);
    const y0 = await p.evaluate(() => Math.round(scrollY));
    const foto = async () => { await p.mouse.move(2, 2); await p.waitForTimeout(650); const y = await p.evaluate(() => Math.round(scrollY)); ok(y0 > 300 && Math.abs(y - y0) <= 1, n + "la página no quedó en su sitio al cerrar la ventana (" + y0 + " → " + y + ")"); return p.screenshot({ clip: { x: 0, y: 230, width: 412, height: 420 } }); };
    await ventana(p); const L = await ofrece(p), nombres = L.map((x) => x[0]).join(", "), fotos = [];
    ok(nombres === (ses ? "Normal, Foco" : "Normal, Suave, Foco"), n + "la guía ofrece «" + nombres + "»");
    ok(L.filter((x) => x[1]).map((x) => x[0]).join() === (ses ? "Normal" : "Suave"), n + "con «Suave» guardada, la opción marcada es «" + L.filter((x) => x[1]).map((x) => x[0]).join() + "»");
    await p.keyboard.press("Escape"); await p.waitForTimeout(500);
    const guardada = await foto();
    for (let i = 0; i < L.length; i++) { await ventana(p); await grupoGuia(p).nth(i).click(); await p.waitForTimeout(150); await p.keyboard.press("Escape"); await p.waitForTimeout(500); fotos.push(await foto()); }
    const ruido = await distintos(fotos[L.length - 1], await foto());
    ok(ruido < 40, n + "la misma opción cambia sola entre dos capturas (" + ruido + " píxeles): la comparación no vale");
    for (let i = 0; i < fotos.length; i++) for (let j = i + 1; j < fotos.length; j++) { const d = await distintos(fotos[i], fotos[j]); ok(d > 400, n + "«" + L[i][0] + "» y «" + L[j][0] + "» se ven iguales (" + d + " píxeles distintos)"); }
    const g = await distintos(guardada, fotos[ses ? 0 : 1]); ok(g < 40, n + "«Suave» guardada no se ve como «" + (ses ? "Normal" : "Suave") + "» (" + g + " píxeles)");
    // autoprueba: una opción sin ningún estilo tiene que verse igual que «Normal» en esta comparación
    await p.evaluate(() => document.documentElement.setAttribute("data-guia", "nada"));
    const nada = await distintos(fotos[0], await foto()); ok(nada < 400, n + "la prueba no ve una opción que no hace nada (" + nada + " píxeles)");
    if (p.errores.length) fallos.push(n + "errores de la página: " + p.errores.slice(0, 2).join(" | "));
    await ctx.close();
  }
  { // al salir de la cuenta vuelve «Suave»; al entrar, se aparta. Sin recargar
    const { ctx, p } = await abrir(b, 412, 915, "continuo", "si", true), attr = () => p.evaluate(() => document.documentElement.getAttribute("data-guia"));
    await p.waitForTimeout(1200); const a = [await attr()];
    for (const t of [null, TOK]) { await p.evaluate((t) => window.__biexSes.set(t), t); a.push(await attr()); }
    ok(JSON.stringify(a) === '[null,"si",null]', "«Suave» guardada, con sesión, al salir y al volver a entrar: " + JSON.stringify(a));
    await ctx.close();
  }
  // 8) la puerta a los avisos
  for (const [cual, boton, enlace] of [["Lectura y apariencia", "Lectura y apariencia", "Elegir qué avisos recibir"], ["Herramientas", "Herramientas", "Avisos y notificaciones"]]) {
    const { ctx, p } = await abrir(b, 412, 915, "continuo"), n = "avisos desde «" + cual + "»: ";
    await p.locator('button[aria-label^="' + boton + '"], button[title^="' + boton + '"]').first().click(); await p.waitForSelector("dialog[open] .m-cuerpo"); await p.waitForTimeout(400);
    const e = p.locator("dialog[open] :is(button, a)", { hasText: enlace }).first();
    if (!(await e.count())) { fallos.push(n + "no está"); await ctx.close(); continue; }
    await e.click(); await p.waitForSelector("#app-avisos", { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1500);
    const v = await p.evaluate(() => { const c = document.getElementById("app-avisos"), r = c && c.getBoundingClientRect(); return { modal: !!document.querySelector("dialog[open]"), ve: !!r && r.top >= 0 && r.top < innerHeight * 0.6 }; });
    ok(!v.modal && v.ve, n + "no se llega a la tarjeta de los avisos (" + JSON.stringify(v) + ")");
    await p.goBack(); await p.waitForTimeout(1200);
    const t = await p.evaluate(() => { const d = document.querySelector("dialog[open] .m-tit"); return (d ? d.textContent : "") + "|" + location.hash; });
    ok(t.includes(cual) && t.includes("1CO/1"), n + "Atrás no vuelve a la ventana (" + t + ")");
    if (p.errores.length) fallos.push(n + "errores de la página: " + p.errores.slice(0, 2).join(" | "));
    await ctx.close();
  }
  await b.close();
  if (fallos.length) { for (const f of fallos) console.log("✗ " + f); console.log("✗ marcas: " + fallos.length + " fallos"); process.exit(1); }
  console.log("✓ marcas: la barra de colores se queda en su verso hasta un clic fuera o Esc, con el nombre de cada etiqueta; la guía de lectura, apagada de fábrica, sin líneas y con cada opción distinta de las demás, con sesión y sin ella; los avisos, a un toque desde «Lectura y apariencia» y desde Herramientas");
})();
