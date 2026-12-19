// La barra del capítulo pegada arriba no deja leer el texto que pasa detrás (L43, 18-dic-2026). En la corrida v2 de las capturas,
// a 640 × 900, 768 × 1024 y 844 × 390, con la barra pegada y retirada al leer, los versos se leían nítidos detrás de ella: su cristal
// era del 70 % y el desenfoque no se pintaba en ese navegador (pasa también en aparatos sin composición por la tarjeta gráfica). Desde
// entonces, pegada, la barra es casi opaca (90 %) y su desenfoque queda como adorno, no como lo único que tapa el texto.
// La prueba abre capítulos en tablet, en el teléfono acostado y de pie, con los tamaños de letra 1, 5 y 9 y en Oscuro y Pergamino,
// baja hasta media página para que la barra se pegue y comprueba que:
//   1) la barra está pegada (.bh-pegada) y sigue a la vista, arriba;
//   2) la última capa de su fondo (el color, debajo del brillo) tapa al menos el 88 %.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/banda.js [url]
// Opcional: VISTAS=768x1024,844x390  TAMS=1,9  TEMAS=dark  RUTAS='#/TIT/1'
//           AUTOPRUEBA=1 (vuelve a poner el cristal del 70 % y comprueba que la prueba lo ve)
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const URL = process.argv[2] || "http://127.0.0.1:8766/index.html";
const AUTO = !!process.env.AUTOPRUEBA;
const lista = (v, d) => (v || d).split(/[ ,]+/).filter(Boolean);
const VISTAS = lista(process.env.VISTAS, AUTO ? "768x1024" : "640x900,768x1024,844x390,412x915").map((x) => x.split("x").map(Number));
const TAMS = lista(process.env.TAMS, AUTO ? "5" : "1,5,9").map(Number);
const TEMAS = lista(process.env.TEMAS, AUTO ? "dark" : "dark,light");
const RUTAS = lista(process.env.RUTAS, AUTO ? "#/TIT/1" : "#/TIT/1 #/JHN/3/o");
const MINIMO = 0.88;
const K_TAM = (() => {
  const m = fs.readFileSync(path.join(__dirname, "..", "..", "app.js"), "utf8").match(/const K_TAM = \[([^\]]+)\]/);
  if (!m) throw new Error("no encuentro K_TAM en app.js");
  return m[1].split(",").map(Number);
})();
// El cristal de antes (hasta el 18-dic-2026), para la autoprueba
const CRISTAL_70 = ".barra-hoja.bh-pegada { background: linear-gradient(180deg, var(--vidrio-luz), transparent 65%), color-mix(in srgb, var(--hoja) 70%, transparent) !important; }";

function medir() {
  const bh = document.querySelector(".barra-hoja");
  if (!bh) return { error: "no hay barra del capítulo" };
  const cs = getComputedStyle(bh), r = bh.getBoundingClientRect(), c = cs.backgroundColor;
  // «rgb(…)», «rgba(…, a)» o «color(srgb … / a)»: sin alfa es opaco
  const m = /\/\s*([\d.]+%?)\s*\)$/.exec(c) || /^rgba\([^)]*,\s*([\d.]+%?)\s*\)$/.exec(c);
  const alfa = m ? (m[1].endsWith("%") ? parseFloat(m[1]) / 100 : parseFloat(m[1])) : (c === "transparent" ? 0 : 1);
  return { pegada: bh.classList.contains("bh-pegada"), alfa, color: c, arriba: Math.round(r.top), abajo: Math.round(r.bottom) };
}

(async () => {
  const b = await chromium.launch();
  const fallos = [];
  let configs = 0;
  for (const [w, h] of VISTAS) {
    const movil = w <= 900;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: movil, hasTouch: movil, colorScheme: "dark" });
    const p = await ctx.newPage();
    const errores = [];
    p.on("pageerror", (e) => errores.push(e.message));
    await p.goto(URL);
    await p.evaluate(() => { localStorage.setItem("biex:intro:visto", "1"); localStorage.setItem("biex:ap", JSON.stringify({ tam: 5, v: 9, rst: 1, letra: "clara", inter: "normal", mov: "no" })); });
    for (const ruta of RUTAS) {
      await p.goto("about:blank");
      await p.goto(URL + ruta);
      await p.waitForSelector(".barra-hoja", { timeout: 20000 });
      if (AUTO) await p.addStyleTag({ content: CRISTAL_70 });
      for (const tema of TEMAS) for (const tam of TAMS) {
        await p.evaluate(([tema, tam, k]) => { const r = document.documentElement; r.setAttribute("data-theme", tema); r.setAttribute("data-tam", String(tam)); r.style.setProperty("--k", String(k)); }, [tema, tam, K_TAM[tam - 1]]);
        await p.evaluate(() => window.scrollTo(0, 0));
        await p.waitForTimeout(150);
        // a media página, en dos pasos (como quien lee), para que la barra se pegue y se retire
        await p.evaluate(() => window.scrollTo(0, Math.round((document.documentElement.scrollHeight - innerHeight) * 0.25)));
        await p.waitForTimeout(250);
        await p.evaluate(() => window.scrollTo(0, Math.round((document.documentElement.scrollHeight - innerHeight) * 0.45)));
        await p.waitForTimeout(900);
        const m = await p.evaluate(medir);
        configs++;
        const donde = w + "×" + h + " " + ruta + " tamaño " + tam + " " + (tema === "light" ? "Pergamino" : "Oscuro");
        if (m.error) { fallos.push(donde + ": " + m.error); continue; }
        if (!m.pegada) { fallos.push(donde + ": la barra no se pegó al bajar a media página (arriba " + m.arriba + " px)"); continue; }
        if (m.abajo <= 0) { fallos.push(donde + ": la barra pegada no se ve (abajo " + m.abajo + " px)"); continue; }
        if (m.alfa < MINIMO) fallos.push(donde + ": el fondo de la barra pegada tapa el " + Math.round(m.alfa * 100) + " % (mínimo " + Math.round(MINIMO * 100) + " %; " + m.color + ")");
      }
    }
    if (errores.length) fallos.push(w + "×" + h + ": errores de la página: " + [...new Set(errores)].join(" | "));
    await ctx.close();
    console.log("· " + w + "×" + h + " repasado");
  }
  await b.close();
  if (AUTO) {
    const ok = fallos.some((f) => /tapa el 70 %/.test(f));
    console.log((ok ? "✓" : "✗") + " autoprueba: el cristal del 70 % " + (ok ? "se ve (" + fallos[0] + ")" : "no se ve: la prueba no sirve" + (fallos.length ? " (" + fallos[0] + ")" : "")));
    process.exit(ok ? 0 : 1);
  }
  for (const f of fallos) console.log("✗ " + f);
  console.log(fallos.length ? "✗ banda: " + fallos.length + " problema(s) en " + configs + " configuraciones" : "✓ banda: " + configs + " configuraciones con la barra del capítulo pegada y su fondo que tapa al menos el " + Math.round(MINIMO * 100) + " %");
  process.exit(fallos.length ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
