// La barra de colores en ordenador (L79; BiEx, 23-dic-2026: «cuando se quiere marcar algún verso cuando se despliega la barra de colores, es
// bueno que no se desmarque sola por el hecho de mover el puntero fuera de esa sección, debemos permitir desactivarla haciendo un toque o clic
// por fuera de esa área, y además es bueno poder dejarle mostrar el nombre de cada etiqueta asociada a un color en esa barra») y la guía de
// lectura («es muy invasiva esa línea debajo del texto si se activa "suave"»). Con el ratón de verdad, en Lectura continua y por versos:
//   1) al ir del verso a la barra, la barra no se va con el verso que se cruza en el camino;
//   2) abierta, sigue abierta y en su verso al pasar el puntero por otros versos, sacarlo de la hoja o girar la rueda;
//   3) cada color dice su nombre, a la vista y sin cortar; la ficha no tapa el verso que se marca y nada fijo queda encima de ella;
//   4) elegir un color marca ese verso y no la cierra; ↓ pasa al siguiente y las teclas 1 a 9 eligen;
//   5) un clic fuera la cierra y no abre la palabra de debajo; Esc también la cierra;
//   6) la guía viene apagada; «Suave» no pone ninguna línea y «Foco» atenúa los demás versos, no el activo.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/marcas.js [url]
"use strict";
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const PAGINA = process.argv[2] || "http://127.0.0.1:8766/index.html";
const fallos = [];
const ok = (c, m) => { if (!c) fallos.push(m); };

async function abrir(b, ancho, alto, disp, guia) {
  const ctx = await b.newContext({ viewport: { width: ancho, height: alto } });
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
  await b.close();
  if (fallos.length) { for (const f of fallos) console.log("✗ " + f); console.log("✗ marcas: " + fallos.length + " fallos"); process.exit(1); }
  console.log("✓ marcas: la barra de colores se queda en su verso hasta un clic fuera o Esc, con el nombre de cada etiqueta; la guía de lectura, apagada de fábrica y sin líneas");
})();
