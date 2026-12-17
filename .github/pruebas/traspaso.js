// Rescate del avance (BiEx, 11-dic-2026: «Nadie puede perder ni un solo verso marcado ni una letra de las notas, nada de sus avances.
// Y blinda para que jamás esto nos vuelva a ocurrir»). Lo que el lector guardó dentro del sitio oficial (el navegador lo guarda aparte
// por el sitio de arriba) llega a la página propia sin perder nada: las tres vías de antes (marco de pages, lector armado en Wix y
// copia headless), la unión sin pérdida, las notas con dos versiones, la copia íntegra, la segunda visita sin reenvío, la copia
// headless de primer nivel, que un sitio ajeno no reciba ni plante datos, que el acceso vaya siempre a la página propia, sin armar el
// marco ni preguntar antes si responde, y que en el navegador el sitio de Wix no se ofrezca como app (BiEx, 16-dic-2026).
// Playwright apaga el almacenamiento dividido de Chrome (ThirdPartyStoragePartitioning en su --disable-features) y los teléfonos lo
// tienen encendido desde Chrome 115: aquí se vuelve a encender y la primera comprobación exige que esté dividido de verdad (así una
// prueba de marcos de otro sitio no pasa sin ver el problema, como pasó en L35).
// Prepara sola las páginas simuladas y sus servidores: lector («pages») en localhost:8766, Wix en 127.0.0.1:8768, copia headless en
// 127.0.0.1:8769 (su lector en 8770) y un sitio ajeno en 127.0.0.1:8791. Uso: node .github/pruebas/traspaso.js (necesita playwright
// y python3; los puertos deben estar libres: la revisión la corre en su propio trabajo).
"use strict";
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), cp = require("child_process");
const RAIZ = path.resolve(__dirname, "..", "..");
// ------------------------------------------------------------------ páginas simuladas
function preparar() {
  const S = fs.mkdtempSync(path.join(os.tmpdir(), "traspaso-"));
  const gen = (args) => cp.execFileSync("python3", [path.join(RAIZ, "wix", "generar_insercion.py"), ...args], { cwd: RAIZ, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const ins = gen(["--sha", "0".repeat(40), "--completo", "http://localhost:8766/", "--base", "http://localhost:8766/", "--base2", "http://localhost:8766/", "--respaldo", "http://127.0.0.1:8769/"]);
  for (const [p, vp] of [["blank-3", "width=device-width, initial-scale=1"], ["nueva-voluntad", "width=320, user-scalable=yes"]]) {
    fs.mkdirSync(path.join(S, "wix", "biex", p), { recursive: true });
    fs.writeFileSync(path.join(S, "wix", "biex", p, "index.html"), '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="' + vp + '"><title>Wix simulado</title><link rel="manifest" href="http://localhost:8766/app-oficial.webmanifest"></head><body style="background:#fff"><h1>Página de Wix: ' + p + '</h1><p style="height:1500px">contenido</p>' + ins + "</body></html>");
  }
  fs.mkdirSync(path.join(S, "hl", "traspaso"), { recursive: true });
  fs.writeFileSync(path.join(S, "hl", "index.html"), gen(["--cargador", "--base", "http://127.0.0.1:8770/", "--base2", "http://127.0.0.1:8770/", "--completo", "http://localhost:8766/"]));
  fs.copyFileSync(path.join(RAIZ, "traspaso", "index.html"), path.join(S, "hl", "traspaso", "index.html"));
  fs.copyFileSync(path.join(RAIZ, "traspaso.js"), path.join(S, "hl", "traspaso.js"));
  // como el de Wix headless: un trabajador de servicio que se da de baja
  fs.writeFileSync(path.join(S, "hl", "sw.js"), 'self.addEventListener("install",function(){self.skipWaiting()});self.addEventListener("activate",function(){self.registration.unregister()});\n');
  return S;
}
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".mp4": "video/mp4", ".ogg": "audio/ogg", ".jpg": "image/jpeg", ".ico": "image/x-icon" };
// comoWix: como el alojamiento de Wix headless, que quita la barra final (/traspaso/ → 301 a /traspaso) y no sirve el index.html de una
// carpeta pedida sin él (/traspaso da 404): a la copia hay que pedirle traspaso/index.html
function servir(dir, puerto, comoWix) {
  const s = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    if (comoWix && u.pathname.length > 1 && u.pathname.endsWith("/")) { res.writeHead(301, { Location: u.pathname.replace(/\/+$/, "") + u.search }); return res.end(); }
    let f = path.join(dir, decodeURIComponent(u.pathname));
    if (!f.startsWith(dir)) { res.writeHead(403); return res.end(); }
    let carpeta = false; try { carpeta = fs.statSync(f).isDirectory(); } catch (e) { /* no existe */ }
    if (carpeta && comoWix && u.pathname !== "/") { res.writeHead(404, { "Content-Type": "text/html" }); return res.end("<!doctype html><title>404</title><p>No existe</p>"); }
    if (carpeta) f = path.join(f, "index.html");
    fs.readFile(f, (err, b) => {
      if (err) { res.writeHead(404, { "Access-Control-Allow-Origin": "*" }); return res.end("404"); }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" });
      res.end(req.method === "HEAD" ? undefined : b);
    });
  });
  return new Promise((ok, mal) => { s.once("error", mal); s.listen(puerto, () => ok(s)); });
}
// La lista de funciones que Playwright apaga, leída de su propio paquete, sin ThirdPartyStoragePartitioning
function apagadas() {
  let dir; try { dir = path.dirname(require.resolve("playwright-core/package.json")); } catch (e) { return null; }
  for (const f of ["lib/coreBundle.js", "lib/server/chromium/chromiumSwitches.js"].map((x) => path.join(dir, x)).filter((x) => fs.existsSync(x))) {
    const m = /disabledFeatures\s*=\s*(?:\([^)]*\)|[\w$]+)?\s*(?:=>)?\s*\[([\s\S]*?)\]/.exec(fs.readFileSync(f, "utf8"));
    if (m) return [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1]);
  }
  return null;
}
const { chromium, devices } = require("playwright");
const W = "http://127.0.0.1:8768", P = "http://localhost:8766", H = "http://127.0.0.1:8769", X = "http://127.0.0.1:8791";
const TOK = "eyJrIjoicyIsImoiOiJwcnVlYmEifQ.firmaDePrueba_123-abc";
const J = JSON.stringify;
const VIEJO_PAGES = {
  "biex:leidos": J({ "MAT.1": { 1: 20261120, 2: 20261120, 3: 20261121 }, "JHN.3": { 16: 20261125 } }),
  "biex:marcas": J({ "JHN-3-16": { c: "JHN", cap: 3, v: 16, col: "oro", nota: "Nota vieja escrita dentro de Wix", f: 1000 }, "ROM-8-28": { c: "ROM", cap: 8, v: 28, col: "azul", f: 900 } }),
  "biex:planes": J({ act: "p1", hechos: { p1: [1, 2, 3] }, ini: { p1: 20261101 }, fechas: { p1: { 1: 20261101 } } }),
  "biex:historial": J([{ c: "JHN", cap: 3, v: 16, m: "l", t: 5000 }, { c: "MAT", cap: 1, v: null, m: "l", t: 4000 }]),
  "biex:ultimo": J({ c: "JHN", cap: 3, m: "l", v: 16, t: 5000 }),
  "biex:jg:t": J(TOK),
  "biex:jg:cola": J({ t: 7000, c: [["JHN.3", 16, 1200, "m"]] }),
  "biex:ap": J({ letra: "vieja" }),
  "biex:leidosApartados": J({ "LUK.2": { 1: 20261111, 2: 20261115 } }),
  "biex:jg:leiLimpio": "1",
  "biex:jg:novL": J([{ k: "capLeido", t: Date.now() - 3600e3, lib: "JHN", cap: 3 }, { k: "drl", t: Date.now() - 7200e3, dr: 0.3 }]),
};
const NUEVO_AQUI = {
  "biex:leidos": J({ "MAT.1": { 1: 20261211 }, "MRK.1": { 1: 20261211 } }),
  "biex:marcas": J({ "JHN-3-16": { c: "JHN", cap: 3, v: 16, col: "verde", nota: "Nota nueva de hoy", f: 2000 } }),
  "biex:ultimo": J({ c: "MRK", cap: 1, m: "l", v: 1, t: 9000 }),
  "biex:ap": J({ letra: "nueva" }),
  "biex:leidosApartados": J({ "LUK.1": { 5: 20261110, 6: 20261120 } }),
  "biex:jg:novL": J([{ k: "frag", t: Date.now() - 600e3, n: 1 }]),
};
const WIX_ARMADO = { "biex:leidos": J({ "ACT.2": { 38: 20261105 } }), "biex:sesionLector": J({ t: TOK, f: 1 }), "biex:intro:registro": "1" };
const HEADLESS = { "biex:leidos": J({ "REV.1": { 1: 20261102 } }), "biex:marcas": J({ "PHP-4-13": { c: "PHP", cap: 4, v: 13, nota: "Nota en la copia", f: 500 } }) };

(async () => {
  const S = preparar(), RL = RAIZ + path.sep, servidores = [];
  for (const [d, pto, w] of [[RL, 8766], [path.join(S, "wix") + path.sep, 8768], [path.join(S, "hl") + path.sep, 8769, true], [RL, 8770], [path.join(S, "wix") + path.sep, 8791]]) servidores.push(await servir(d, pto, w));
  const APAGADAS = apagadas();
  if (!APAGADAS || !APAGADAS.includes("ThirdPartyStoragePartitioning")) console.log("⚠ no se halló la lista de Playwright; se prueba con lo que trae el navegador");
  const b = await chromium.launch(APAGADAS ? { ignoreDefaultArgs: ["--disable-features=" + APAGADAS.join(",")], args: ["--disable-features=" + APAGADAS.filter((x) => x !== "ThirdPartyStoragePartitioning").join(",")] } : {}); let f = 0;
  const ok = (c, m) => { console.log((c ? "✓ " : "✗ FALLA ") + m); if (!c) f++; };
  const c = await b.newContext({ ...devices["Pixel 5"] });
  // el token de prueba es falso: el juego lo borra al validarlo; se anota lo que había al cargar el lector
  await c.addInitScript(() => { if (location.port === "8766" && location.pathname === "/") { try { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } sessionStorage.setItem("prueba:inicio", JSON.stringify(o)); sessionStorage.setItem("prueba:t", localStorage.getItem("biex:jg:t") || ""); } catch (e) {}
    // cada aviso que aparece queda anotado (el juego también avisa: la sesión de prueba es falsa y el servidor no existe aquí)
    new MutationObserver(() => { const e = document.querySelector(".aviso-flot"); if (!e) return; const l = JSON.parse(sessionStorage.getItem("prueba:avisos") || "[]"); if (l[l.length - 1] !== e.textContent) { l.push(e.textContent); sessionStorage.setItem("prueba:avisos", JSON.stringify(l)); } }).observe(document, { subtree: true, childList: true, characterData: true }); } });
  const p = await c.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/fonts\.g|accelerometer|net::ERR|Failed to load resource|api\/juego/.test(m.text())) errs.push(m.text()); });
  const poner = (fr, d) => fr.evaluate((d) => { for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, d);
  const marcoEn = async (src) => {
    await p.evaluate((src) => new Promise((r) => { const m = document.createElement("iframe"); m.id = "semilla"; m.src = src; m.onload = r; document.body.appendChild(m); }), src);
    return p.frames().find((x) => x.url().startsWith(src.split("/").slice(0, 3).join("/")) && x !== p.mainFrame());
  };
  const quitarMarco = () => p.evaluate(() => document.getElementById("semilla").remove());
  const pastilla = () => p.evaluate(() => document.getElementById("biex-lector").shadowRoot.querySelector(".p").click());

  // 1) La vida de antes: lo que el lector guardó dentro de Wix (marco de pages), en el lector armado en Wix y en la copia headless
  await p.goto(W + "/biex/blank-3/", { waitUntil: "load" });
  await poner(p.mainFrame(), WIX_ARMADO);
  let fr = await marcoEn(P + "/robots.txt"); await poner(fr, VIEJO_PAGES); await quitarMarco();
  await p.goto(H + "/traspaso/index.html?exportar=1", { waitUntil: "load" }); await poner(p.mainFrame(), HEADLESS);
  // 2) Lo nuevo hecho hoy en la página propia (después de L35)
  await p.goto(P + "/robots.txt", { waitUntil: "load" }); await poner(p.mainFrame(), NUEVO_AQUI);
  const visto = await p.evaluate(() => [localStorage.getItem("biex:leidos"), localStorage.getItem("biex:jg:t")]);
  ok(visto[0] === NUEVO_AQUI["biex:leidos"] && visto[1] === null, "El almacenamiento está dividido: la página propia no ve lo guardado dentro de Wix (como en los teléfonos)");
  if (f) { console.log("✗ sin el almacenamiento dividido esta prueba no ve el problema: se detiene"); process.exit(1); }

  // 3) Desde Wix (la app instalada abre el sitio oficial): el acceso reúne lo de las tres vías, pasa por traspaso/ y une sin borrar nada
  await p.goto(W + "/biex/blank-3/", { waitUntil: "load" }); await p.waitForTimeout(700);
  let nav = []; const alNav = (r) => { if (r.isNavigationRequest() && r.frame() === p.mainFrame()) nav.push(r.url()); }; p.on("request", alNav);
  await pastilla(); await p.waitForURL(P + "/#/**", { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(3600);
  ok(nav.some((u) => u === P + "/traspaso/"), "Va por traspaso/ (el avance viaja en el fragmento, que no sale del navegador): " + J(nav));
  ok(p.url() === P + "/#/JHN/1", "Termina en el lector, en el punto pedido y con la dirección limpia (" + p.url() + ")");
  // lo que quedó al terminar el traspaso (antes de que el lector escriba lo suyo: el capítulo abierto, el historial…)
  const s = await p.evaluate(() => { const o = JSON.parse(sessionStorage.getItem("prueba:inicio") || "{}"); const g = (k) => { try { return JSON.parse(o[k]); } catch (e) { return o[k] === undefined ? null : o[k]; } }; return { leidos: g("biex:leidos"), apartados: g("biex:leidosApartados"), marcas: g("biex:marcas"), planes: g("biex:planes"), historial: g("biex:historial"), ultimo: g("biex:ultimo"), ap: g("biex:ap"), cola: g("biex:jg:cola"), sucio: g("biex:marcasSucio"), aviso: localStorage.getItem("biex:traspasoAviso"), aviso0: o["biex:traspasoAviso"] || null, intro: g("biex:intro:registro"), t: JSON.parse(sessionStorage.getItem("prueba:t") || "null"), ahora: JSON.parse(localStorage.getItem("biex:leidos") || "{}") }; });
  const L = s.leidos || {};
  ok(L["MAT.1"] && L["MAT.1"][1] === 20261120 && L["MAT.1"][2] === 20261120 && L["MAT.1"][3] === 20261121, "Versos de Wix (marco de pages) unidos, con su día más antiguo: " + J(L["MAT.1"]));
  ok(L["JHN.3"] && L["JHN.3"][16] === 20261125 && L["MRK.1"] && L["MRK.1"][1] === 20261211, "Lo marcado hoy en la página propia sigue: " + J(L["MRK.1"]));
  ok(L["ACT.2"] && L["ACT.2"][38] === 20261105, "Versos del lector armado en Wix: " + J(L["ACT.2"]));
  ok(L["REV.1"] && L["REV.1"][1] === 20261102, "Versos de la copia headless (dentro del marco de Wix): " + J(L["REV.1"]));
  const n316 = s.marcas && s.marcas["JHN-3-16"];
  ok(n316 && n316.col === "verde" && n316.nota.startsWith("Nota nueva de hoy") && n316.nota.includes("Nota vieja escrita dentro de Wix"), "Nota con dos versiones: queda la más reciente y la otra debajo, sin perder una letra: " + J(n316 && n316.nota));
  ok(s.marcas && s.marcas["ROM-8-28"] && s.marcas["ROM-8-28"].col === "azul" && s.marcas["PHP-4-13"] && s.marcas["PHP-4-13"].nota === "Nota en la copia", "Marcadores de Wix y de la copia headless, todos");
  ok(s.planes && s.planes.act === "p1" && J(s.planes.hechos.p1) === "[1,2,3]", "Plan de lectura de Wix: " + J(s.planes && s.planes.hechos));
  ok(Array.isArray(s.historial) && s.historial.length === 2 && s.ultimo && s.ultimo.c === "MRK" && s.ap && s.ap.letra === "nueva", "Historial unido; el último punto y los ajustes de hoy se respetan: " + J([s.historial && s.historial.length, s.ultimo, s.ap]));
  ok(s.t === TOK && s.cola && s.cola.c && s.cola.c.length === 1, "La cuenta de Escudriña de Wix llega (no había otra aquí) con su lectura pendiente de enviar");
  ok(s.sucio === 1, "Los marcadores unidos quedan para subir a la cuenta (marcasSucio)");
  const nov = await p.evaluate(() => { const o = JSON.parse(sessionStorage.getItem("prueba:inicio") || "{}"); try { return JSON.parse(o["biex:jg:novL"]); } catch (e) { return null; } });
  ok(Array.isArray(nov) && nov.length === 3 && nov[0].k === "frag" && nov.some((x) => x.k === "capLeido") && nov.some((x) => x.k === "drl"), "Las novedades de Wix y las de aquí se juntan, la más reciente primero: " + JSON.stringify(nov && nov.map((x) => x.k)));
  ok(s.intro === null, "Lo propio de las páginas de Wix (presentación, acceso) no viaja");
  ok(!s.aviso && !!s.aviso0, "El aviso llega al lector, se muestra y se consume");
  ok(s.apartados && s.apartados["LUK.1"] && s.apartados["LUK.1"][5] === 20261110 && !s.apartados["LUK.1"][6] && s.apartados["LUK.2"] && s.apartados["LUK.2"][1] === 20261111 && !s.apartados["LUK.2"][2], "Lo apartado de la lectura automática (9 al 12-nov) sigue aparte: " + J(s.apartados));
  ok(L["LUK.1"] && L["LUK.1"][6] === 20261120 && L["LUK.2"] && L["LUK.2"][2] === 20261115, "Lo marcado a mano después del 12-nov que se había apartado vuelve a «Leído» (de aquí y de Wix): " + J([L["LUK.1"], L["LUK.2"]]));
  const A2 = s.ahora || {};
  ok(A2["MAT.1"] && A2["MAT.1"][2] === 20261120 && A2["MRK.1"] && A2["LUK.1"] && A2["LUK.1"][6], "Con la cuenta ya dentro, el juego no vuelve a apartar nada de lo marcado a mano");
  const txtAviso = await p.evaluate(() => (JSON.parse(sessionStorage.getItem("prueba:avisos") || "[]").find((x) => /Tu avance/.test(x)) || ""));
  ok(/Tu avance ya está aquí/.test(txtAviso) && /\b7 versos leídos/.test(txtAviso) && /\b3 marcadores o notas/.test(txtAviso), "La persona ve lo que llegó: «" + txtAviso + "»");
  const copia = await p.evaluate(() => new Promise((r) => { const q = indexedDB.open("biex-traspaso"); q.onsuccess = () => { const tx = q.result.transaction("llegadas"); const g = tx.objectStore("llegadas").getAll(); g.onsuccess = () => r(g.result.map((x) => ({ de: x.de, n: (x.fuentes || []).length, antes: Object.keys(x.antes || {}).length }))); g.onerror = () => r(null); }; q.onerror = () => r(null); }));
  ok(copia && copia.length === 1 && copia[0].n === 3 && copia[0].antes > 0 && copia[0].de === W, "Copia íntegra en IndexedDB de lo que llegó (3 fuentes) y de lo que había: " + J(copia));
  ok(!errs.length, "Sin errores de consola " + (errs.length ? J(errs.slice(0, 3)) : ""));

  // 4) Otra vez desde Wix: nada nuevo allá, así que va directo al lector, sin traspaso
  await p.goto(W + "/biex/blank-3/", { waitUntil: "load" }); await p.waitForTimeout(700); nav = [];
  let t0 = Date.now(); await pastilla(); await p.waitForURL(P + "/#/**", { timeout: 15000 }).catch(() => {}); const espera = Date.now() - t0; await p.waitForTimeout(800);
  ok(!nav.some((u) => u.includes("traspaso")) && p.url() === P + "/#/JHN/1", "Segunda vez: directo al lector, sin volver a mandar nada (" + nav.join(" ") + ")");
  ok(espera < 3000, "Sin esperas de más: los dos marcos responden y el lector se abre en " + espera + " ms (el tope es de 5 s)");

  // 4b) El botón «Traer mi avance del sitio oficial» (?biex-traspaso=1): abre solo y manda de nuevo, aunque nada haya cambiado allá
  nav = []; await p.goto(W + "/biex/blank-3/?biex-traspaso=1", { waitUntil: "load" }); await p.waitForURL(P + "/#/**", { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1200);
  ok(nav.some((u) => u === P + "/traspaso/") && p.url().startsWith(P + "/#/"), "Con ?biex-traspaso=1 el acceso abre solo, manda todo de nuevo y vuelve al lector donde se leía (" + p.url() + ")");
  // 5) Si lo guardado allá cambia (el marco de antes, abierto por una versión vieja del acceso), lo nuevo viaja la próxima vez
  await p.goto(W + "/biex/blank-3/", { waitUntil: "load" });
  fr = await marcoEn(P + "/robots.txt"); await poner(fr, { "biex:leidos": J({ "MAT.1": { 1: 20261120, 2: 20261120, 3: 20261121 }, "JHN.3": { 16: 20261125 }, "GAL.5": { 22: 20261212 } }) }); await quitarMarco();
  nav = []; await pastilla(); await p.waitForURL(P + "/#/**", { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1500);
  const l2 = await p.evaluate(() => JSON.parse(localStorage.getItem("biex:leidos")));
  ok(nav.some((u) => u.includes("traspaso")) && l2["GAL.5"] && l2["GAL.5"][22] === 20261212 && l2["REV.1"] && l2["MRK.1"], "Lo leído después dentro de Wix también llega, sin quitar nada: " + J(l2["GAL.5"]));

  // 6) La copia headless abierta en su propia pestaña (o instalada): su avance viaja igual
  await p.goto(H + "/traspaso/index.html?exportar=1", { waitUntil: "load" }); await poner(p.mainFrame(), { "biex:leidos": J({ "REV.1": { 1: 20261102 }, "REV.22": { 21: 20261103 } }) });
  nav = []; await p.goto(H + "/#/REV/22", { waitUntil: "load" }); await p.waitForURL(P + "/#/**", { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1500);
  const l3 = await p.evaluate(() => JSON.parse(localStorage.getItem("biex:leidos")));
  ok(p.url() === P + "/#/REV/22" && l3["REV.22"] && l3["REV.22"][21] === 20261103 && l3["GAL.5"], "La copia headless de primer nivel lleva su avance y abre en #/REV/22 (" + p.url() + ")");

  // 7) Un sitio ajeno no recibe nada: ni lo que exporta el marco ni puede plantar datos con un enlace
  await p.goto(X + "/biex/blank-3/", { waitUntil: "domcontentloaded" });
  const recibido = await p.evaluate((src) => new Promise((r) => { let n = 0; addEventListener("message", (e) => { if (e.data && e.data.biex === "traspaso") n++; }); const m = document.createElement("iframe"); m.src = src; document.body.appendChild(m); setTimeout(() => r(n), 2500); }), P + "/traspaso/?exportar=1");
  ok(recibido === 0, "Un sitio ajeno que pone traspaso/?exportar=1 en un marco no recibe nada");
  const plantado = "j" + Buffer.from(J({ v: 1, f: [{ de: "x", d: { "biex:leidos": J({ "JUD.1": { 1: 20990101 } }) } }] })).toString("base64url");
  await p.evaluate((u) => { const a = document.createElement("a"); a.href = u; a.referrerPolicy = "origin"; document.body.appendChild(a); a.click(); }, P + "/traspaso/#ir=%23%2Flibros&d=" + plantado);
  await p.waitForURL(P + "/#/**", { timeout: 10000 }).catch(() => {}); await p.waitForTimeout(800);
  const l4 = await p.evaluate(() => JSON.parse(localStorage.getItem("biex:leidos")));
  ok(!l4["JUD.1"] && p.url() === P + "/#/libros", "Un enlace desde otro sitio no planta nada y solo abre el lector (" + p.url() + ")");
  await c.close();

  // 8) (BiEx, 16-dic-2026: «cuando se toque el Lector en la pagina de Wix siempre tiene que abrir pages, no una versión contenida en
  // Wix») el acceso va siempre a la página propia: no pregunta antes si responde (aunque esa consulta fallara) ni arma ningún marco
  {
    const c2 = await b.newContext({ viewport: { width: 1280, height: 800 } });
    let consultas = 0, incrustados = 0;
    await c2.route(P + "/robots.txt", (r) => { consultas++; r.abort(); });
    c2.on("request", (q) => { if (/[?&]incrustado=1/.test(q.url())) incrustados++; });
    const p2 = await c2.newPage();
    await p2.goto(W + "/biex/blank-3/", { waitUntil: "load" }); await p2.waitForTimeout(700);
    await p2.evaluate(() => document.getElementById("biex-lector").shadowRoot.querySelector(".p").click());
    await p2.waitForURL(P + "/#/**", { timeout: 10000 }).catch(() => {}); await p2.waitForTimeout(500);
    const r = { url: p2.url(), consultas, incrustados };
    ok(r.url === P + "/#/JHN/1" && !consultas && !incrustados, "Siempre a la página propia, sin consulta previa ni marco: " + J(r));
    await c2.close();
  }
  // 9) Si la copia headless no entrega nada (una página de error en su lugar), el acceso no espera el tope de 5 s
  {
    const c3 = await b.newContext({ viewport: { width: 1280, height: 800 } });
    await c3.route(H + "/traspaso/**", (r) => r.fulfill({ status: 404, contentType: "text/html", body: "<!doctype html><title>404</title><p>No existe</p>" }));
    const p3 = await c3.newPage();
    await p3.goto(W + "/biex/blank-3/", { waitUntil: "load" }); await p3.waitForTimeout(700);
    const t1 = Date.now(); await p3.evaluate(() => document.getElementById("biex-lector").shadowRoot.querySelector(".p").click());
    await p3.waitForURL(P + "/#/**", { timeout: 15000 }).catch(() => {}); const e3 = Date.now() - t1;
    ok(p3.url() === P + "/#/JHN/1" && e3 < 4000, "Un marco que no responde (página de error) no hace esperar el tope: lector en " + e3 + " ms (" + p3.url() + ")");
    await c3.close();
  }
  // 10) (BiEx, 16-dic-2026: «sí hay que quitar que se pueda instalar desde Wix») en el navegador, el sitio de Wix no se ofrece como app:
  // su enlace al manifiesto se quita, también si vuelve a aparecer; en una app ya instalada desde allí no se toca nada
  {
    const c4 = await b.newContext({ viewport: { width: 412, height: 800 } });
    const p4 = await c4.newPage();
    await p4.goto(W + "/biex/nueva-voluntad/", { waitUntil: "load" }); await p4.waitForTimeout(700);
    const antes = await p4.evaluate(() => document.querySelectorAll('link[rel="manifest"]').length);
    await p4.evaluate(() => { const l = document.createElement("link"); l.rel = "manifest"; l.href = "/otro.webmanifest"; document.head.appendChild(l); });
    await p4.waitForTimeout(200);
    const despues = await p4.evaluate(() => document.querySelectorAll('link[rel="manifest"]').length);
    ok(antes === 0 && despues === 0, "En el navegador, Wix no se ofrece como app: sin enlace al manifiesto (" + antes + ", y " + despues + " si vuelve a aparecer)");
    await c4.close();
    const c5 = await b.newContext({ viewport: { width: 412, height: 800 } });
    await c5.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => /display-mode:\s*standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q); });
    const p5 = await c5.newPage();
    await p5.goto(W + "/biex/nueva-voluntad/", { waitUntil: "load" }); await p5.waitForTimeout(700);
    const enApp = await p5.evaluate(() => document.querySelectorAll('link[rel="manifest"]').length);
    ok(enApp === 1, "En la app ya instalada desde Wix, el manifiesto sigue en su sitio (" + enApp + ")");
    await c5.close();
  }
  await b.close();
  for (const s of servidores) s.close();
  fs.rmSync(S, { recursive: true, force: true });
  console.log(f ? "\n✗ traspaso: " + f + " comprobación(es) fallaron" : "\n✓ traspaso: el avance llega sin pérdida desde las tres vías del sitio oficial y la copia headless");
  process.exit(f ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
