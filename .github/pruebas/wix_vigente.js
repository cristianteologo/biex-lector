// L67 · los respaldos de Wix buscan solos la versión vigente (BiEx, 20-dic-2026, decisión 100). La copia headless y la inserción del
// lector del sitio oficial se generan con un commit fijo (wix/generar_insercion.py --sha) y se quedaban en él hasta que alguien con Wix
// las ponía al día. Ahora, cuando hace falta la vía de jsDelivr (Cloudflare Pages no responde), preguntan a GitHub el último commit de
// main (2 s como mucho) y cargan todo de ese commit; si GitHub no contesta, el fijo, como último recurso. Esta guarda falla si el
// respaldo vuelve a depender solo del commit fijo. Comprueba:
// 1) sin navegador: las dos plantillas generadas preguntan a GitHub por el repositorio de generar_insercion.py (REPO), con su tope, y
//    arman la vía de jsDelivr con el commit que responde (nunca @main ni @gh-pages); la copia no fija app.js ni app.css al commit; el
//    lector (vigente() de app.js) usa la versión que dice la copia para su aviso de versión nueva; la apertura carga intro.js sin ?v=
//    fijo y _headers no le da caché larga; con bases dadas a mano (las pruebas de traspaso) no se pregunta nada.
// 2) con navegador, en un teléfono de 412 px, con Pages, GitHub, jsDelivr y githack simulados (aquí no sale nada a la red):
//    · copia headless: con Pages alcanzable va allí sin preguntar a GitHub ni pedir nada a jsDelivr, y la sesión de Escudriña pasa una
//      sola vez; con Pages caída, el lector sale del commit vigente (todo de ese commit), sin aviso de versión nueva, y el aviso aparece si
//      main avanza; con GitHub caído, lento, con respuesta rara o sin cupo, del commit fijo; con jsDelivr caído, de githack, del vigente;
//    · sitio oficial (páginas con width=device-width y con width=320): con Pages alcanzable, el acceso sale de allí sin preguntar a
//      GitHub; con Pages caída, del commit vigente o, sin GitHub, del fijo; el acceso aparece en la pantalla y lleva a la página propia
//      con la ruta.
//    Y ningún error de consola (los cortes de red que la prueba provoca a propósito no cuentan).
// Uso: node .github/pruebas/wix_vigente.js (necesita playwright y python3; puertos 8794 y 8795 libres).
"use strict";
require("./aislar");
const fs = require("fs"), path = require("path"), http = require("http"), cp = require("child_process");
const RAIZ = path.resolve(__dirname, "..", "..");
const fallos = [];
const ok = (c, m) => { console.log((c ? "✓ " : "✗ FALLA ") + m); if (!c) fallos.push(m); };
const gen = (args) => cp.execFileSync("python3", [path.join(RAIZ, "wix", "generar_insercion.py"), ...args], { cwd: RAIZ, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const REPO = (/^REPO\s*=\s*"([^"]+)"/m.exec(fs.readFileSync(path.join(RAIZ, "wix", "generar_insercion.py"), "utf8")) || [])[1];
const FIJO = "f1".repeat(20), NUEVO = "a7".repeat(20), OTRO = "c3".repeat(20);
const P = "https://bibliaexacta.pages.dev/";

// ------------------------------------------------------------------ 1) sin navegador
ok(!!REPO, "generar_insercion.py dice el repositorio en una sola línea (REPO = \"" + REPO + "\")");
const INS = gen(["--sha", FIJO]), HL = gen(["--cargador", "--sha", FIJO]), INTRO = gen(["--intro"]);
const API = 'https://api.github.com/repos/" + R + "/git/ref/heads/main';
for (const [n, t] of [["inserción del lector", INS], ["copia headless", HL]]) {
  ok(t.includes('R = "' + REPO + '"') && t.includes(API), n + ": pregunta a GitHub el último commit de main de " + REPO);
  ok(/setTimeout\(function \(\) \{[^\n]*?\},\s*2000\)/.test(t), n + ": la pregunta tiene un tope de 2 s");
  ok(/"https:\/\/cdn\.jsdelivr\.net\/gh\/" \+ R \+ "@" \+ s \+ "\/"/.test(t), n + ": la vía de jsDelivr se arma con el commit que responde GitHub");
  ok(t.includes(FIJO), n + ": el commit fijo sigue como último recurso");
  // (en el código, no en los comentarios que lo explican)
  const codigo = t.split("\n").filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l)).join("\n");
  ok(!/@(main|gh-pages|master)["\/]|githack\.com\/[^"]*\/(main|gh-pages|master)\//.test(codigo), n + ": nunca @main ni @gh-pages (mezclaría versiones)");
}
ok(!new RegExp(FIJO + "/app\\.(js|css)").test(HL), "copia headless: app.js y app.css ya no van fijados al commit (salen del vigente)");
ok(/window\.BIEX_VIGENTE\s*=/.test(HL), "copia headless: le dice al lector cuál es la versión vigente (BIEX_VIGENTE)");
{
  const app = fs.readFileSync(path.join(RAIZ, "app.js"), "utf8");
  const m = /async function vigente\(\) \{([\s\S]*?)\n  \}\n/.exec(app);
  ok(!!m && /window\.BIEX_VIGENTE\(\)/.test(m[1]), "app.js: vigente() usa la versión que dice la copia headless (sin aviso de versión nueva de más)");
}
ok(/intro\.js"/.test(INTRO) && !/intro\.js\?v=/.test(INTRO), "apertura: carga intro.js sin ?v= fijo");
{
  // _headers: ninguna regla que alcance a /intro.js le da caché (si la tuviera, el ?v= volvería a hacer falta)
  const bloques = fs.readFileSync(path.join(RAIZ, "_headers"), "utf8").split(/\n(?=\S)/);
  const malo = bloques.find((b) => { const pat = b.split("\n")[0].trim(); const re = new RegExp("^" + pat.split("*").map(esc).join(".*") + "$"); return re.test("/intro.js") && /max-age=[1-9]|immutable/.test(b); });
  ok(!malo, "_headers no le da caché larga a intro.js" + (malo ? ": " + malo.split("\n")[0] : ""));
}
{
  const a = gen(["--sha", FIJO, "--base2", "http://localhost:8766/"]), b = gen(["--cargador", "--base", "http://127.0.0.1:8770/", "--base2", "http://127.0.0.1:8770/"]);
  ok(a.includes('R = ""') && b.includes('R = ""'), "con bases dadas a mano (pruebas de traspaso), no se pregunta a GitHub");
}

// ------------------------------------------------------------------ 2) con navegador
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".webmanifest": "application/manifest+json", ".mp4": "video/mp4", ".ogg": "audio/ogg", ".mp3": "audio/mpeg" };
const CORS = { "access-control-allow-origin": "*" };
const archivo = (rel) => { const f = path.join(RAIZ, rel); if (!f.startsWith(RAIZ + path.sep)) return null; try { const st = fs.statSync(f); return st.isDirectory() ? (fs.existsSync(path.join(f, "index.html")) ? path.join(f, "index.html") : null) : f; } catch (e) { return null; } };
function servir(puerto, paginas) {
  const s = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x"), b = paginas[u.pathname];
    if (b === undefined) { res.writeHead(404); return res.end("404"); }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }); res.end(b);
  });
  return new Promise((r, m) => { s.once("error", m); s.listen(puerto, "127.0.0.1", () => r(s)); });
}
const wixPag = (vp) => '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="' + vp + '"><title>Wix simulado</title></head><body style="background:#fff;margin:0"><h1 style="font:20px sans-serif;padding:20px">Página de Wix</h1><p style="height:1400px"></p>' + INS + "</body></html>";
const W = "http://127.0.0.1:8794", H = "http://127.0.0.1:8795";
const TOK = "eyJrIjoicyIsImoiOiJwcnVlYmEifQ.firmaDePrueba_123-abc";

(async () => {
  const srv = [await servir(8794, { "/biex/blank-3/": wixPag("width=device-width, initial-scale=1"), "/biex/nueva-voluntad/": wixPag("width=320, user-scalable=yes") }),
    await servir(8795, { "/": HL, "/vacio.html": "<!doctype html><title>vacío</title>" })];
  const { chromium, devices } = require("playwright");
  const b = await chromium.launch();
  // estado de la red simulada, que cada caso cambia
  const red = { pages: "caida", gh: "ok", sha: NUEVO, jsd: "ok" };
  let pedidos = [];
  async function contexto() {
    const c = await b.newContext({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, userAgent: devices["Pixel 7"].userAgent });
    const servirRaiz = (r, rel) => { const f = archivo(rel); if (!f) { pedidos.push({ falta: rel }); return r.fulfill({ status: 404, headers: CORS, body: "404" }); } return r.fulfill({ status: 200, headers: { ...CORS, "content-type": TIPOS[path.extname(f)] || "application/octet-stream" }, body: fs.readFileSync(f) }); };
    await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (r) => r.fulfill({ status: 200, headers: { ...CORS, "content-type": "text/css" }, body: "" }));
    await c.route(/^https:\/\/headless-[^/]*\.wix-site-host\.com\//, (r) => r.fulfill({ status: 404, contentType: "text/html", body: "<!doctype html><title>404</title>" }));
    await c.route("https://api.github.com/**", async (r) => {
      const u = r.request().url(); pedidos.push({ gh: u });
      if (u !== "https://api.github.com/repos/" + REPO + "/git/ref/heads/main") return r.fulfill({ status: 404, headers: CORS, body: "{}" });
      if (red.gh === "caida") return r.abort();
      if (red.gh === "limite") return r.fulfill({ status: 403, headers: { ...CORS, "content-type": "application/json" }, body: '{"message":"API rate limit exceeded"}' });
      if (red.gh === "lenta") await new Promise((x) => setTimeout(x, 3000));
      const sha = red.gh === "rara" ? "main" : red.sha;
      try { await r.fulfill({ status: 200, headers: { ...CORS, "content-type": "application/json" }, body: JSON.stringify({ ref: "refs/heads/main", object: { sha, type: "commit" } }) }); } catch (e) { /* ya abortada por el tope */ }
    });
    const cdn = (re, via) => c.route(re, (r) => {
      const m = re.exec(r.request().url()); pedidos.push({ via, sha: m[1], ruta: m[2] });
      if (red.jsd === "caida" && via === "jsd") return r.abort();
      return servirRaiz(r, decodeURIComponent(m[2].split("?")[0]));
    });
    await cdn(new RegExp("^https://cdn\\.jsdelivr\\.net/gh/" + esc(REPO) + "@([^/]+)/([^#]*)"), "jsd");
    await cdn(new RegExp("^https://rawcdn\\.githack\\.com/" + esc(REPO) + "/([^/]+)/([^#]*)"), "gh");
    await c.route(P + "**", (r) => {
      const q = r.request(), u = new URL(q.url());
      if (u.pathname.startsWith("/api/")) return r.fallback(); // el juego simulado de aislar.js
      pedidos.push({ pages: u.pathname + u.search + u.hash, nav: q.isNavigationRequest() && q.frame() === q.frame().page().mainFrame() });
      // la llegada a la página propia (el destino del acceso y de la copia) se sirve siempre: lo que se prueba es lo de antes
      if (q.isNavigationRequest() && q.frame() === q.frame().page().mainFrame()) return r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>página propia simulada</title>" });
      if (red.pages === "caida") return r.abort();
      return servirRaiz(r, decodeURIComponent(u.pathname.slice(1)) || "index.html");
    });
    const p = await c.newPage(), errs = [];
    p.on("pageerror", (e) => errs.push(e.message));
    p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::ERR|accelerometer|api\/juego/.test(m.text())) errs.push(m.text()); });
    return { c, p, errs };
  }
  const shas = () => [...new Set(pedidos.filter((x) => x.via).map((x) => x.sha))];
  const de = (ruta) => pedidos.filter((x) => x.via && x.ruta === ruta).map((x) => x.via + "@" + x.sha.slice(0, 6));
  const lectorListo = (p) => p.waitForFunction(() => { const v = document.getElementById("vista"); return !!v && !!v.firstElementChild && !/Abriendo el códice/.test(document.getElementById("app").textContent); }, null, { timeout: 25000 }).then(() => true, () => false);
  const hayAviso = (p) => p.evaluate(() => !!document.querySelector(".aviso-version"));
  const sinErrores = (errs, n) => ok(!errs.length, n + ": sin errores de consola" + (errs.length ? " " + JSON.stringify(errs.slice(0, 3)) : ""));

  // ---- copia headless
  {
    // a) Pages alcanzable: allí, sin preguntar a GitHub ni pedir nada a jsDelivr; la sesión de Escudriña pasa una sola vez
    red.pages = "ok"; red.gh = "ok"; pedidos = [];
    const { c, p, errs } = await contexto();
    await p.goto(H + "/vacio.html"); await p.evaluate((t) => localStorage.setItem("biex:jg:t", JSON.stringify(t)), TOK);
    // (la dirección de una petición no lleva el fragmento: se lee la de la página al llegar)
    await p.goto(H + "/#/JHN/3"); await p.waitForURL(P + "**", { timeout: 8000 }).catch(() => {});
    const u1 = p.url();
    ok(u1.startsWith(P) && (u1.match(/biex-sesion=/g) || []).length === 1 && u1.includes(TOK) && /JHN%2F3|JHN\/3/.test(u1), "copia headless, Pages alcanzable: va a la página propia con la ruta y la sesión, una vez (" + u1.slice(0, 90) + "…)");
    ok(!pedidos.some((x) => x.gh) && !pedidos.some((x) => x.via), "copia headless, Pages alcanzable: no pregunta a GitHub ni pide nada a jsDelivr o githack");
    await p.goto(H + "/vacio.html"); await p.goto(H + "/#/JHN/3"); await p.waitForURL(P + "**", { timeout: 8000 }).catch(() => {});
    const u2 = p.url();
    ok(u2.startsWith(P) && !u2.includes("biex-sesion="), "copia headless, segunda vez: la sesión ya no viaja (" + u2.slice(0, 70) + ")");
    sinErrores(errs, "copia headless, Pages alcanzable"); await c.close();
  }
  const casoHL = async (n, cfg, esperado, extra) => {
    Object.assign(red, { pages: "caida", gh: "ok", sha: NUEVO, jsd: "ok" }, cfg); pedidos = [];
    const { c, p, errs } = await contexto();
    const t0 = Date.now(); await p.goto(H + "/#/JHN/1");
    const listo = await lectorListo(p);
    ok(listo, "copia headless, " + n + ": el lector arranca aquí");
    ok(shas().length === 1 && shas()[0] === esperado.sha, "copia headless, " + n + ": todo sale del commit " + (esperado.sha === NUEVO ? "vigente" : "fijo") + " (" + shas().map((s) => s.slice(0, 6)).join(", ") + ")");
    const js = de("app.js"), css = de("app.css");
    ok(js.length && js.every((x) => x.startsWith(esperado.via)) && css.length && css.every((x) => x.startsWith(esperado.via)), "copia headless, " + n + ": app.js y app.css de " + esperado.via + " (" + js.concat(css).join(", ") + ")");
    if (extra) await extra(p, t0);
    // la revisión de versión del lector corre a los 5 s de abrir
    await p.waitForTimeout(Math.max(0, 7000 - (Date.now() - t0)));
    ok(!(await hayAviso(p)), "copia headless, " + n + ": sin aviso de versión nueva");
    const faltan = pedidos.filter((x) => x.falta).map((x) => x.falta);
    ok(!faltan.length, "copia headless, " + n + ": ningún archivo pedido que no exista" + (faltan.length ? " " + JSON.stringify(faltan.slice(0, 4)) : ""));
    sinErrores(errs, "copia headless, " + n);
    return { c, p };
  };
  {
    // b) Pages caída y GitHub responde: el vigente; si main avanza, aparece el aviso de versión nueva
    const { c, p } = await casoHL("Pages caída y GitHub responde", {}, { sha: NUEVO, via: "jsd" });
    red.sha = OTRO; await p.evaluate(() => window.dispatchEvent(new Event("online")));
    await p.waitForSelector(".aviso-version", { timeout: 8000 }).catch(() => {});
    ok(await hayAviso(p), "copia headless: si main avanza, el lector avisa que hay una versión nueva");
    await c.close();
  }
  await (await casoHL("Pages y GitHub caídos", { gh: "caida" }, { sha: FIJO, via: "jsd" })).c.close();
  await (await casoHL("GitHub lento (3 s)", { gh: "lenta" }, { sha: FIJO, via: "jsd" }, async (p, t0) => {
    const tJs = await p.evaluate(() => { const e = performance.getEntriesByType("resource").find((x) => /\/app\.js$/.test(x.name)); return e ? e.startTime : -1; });
    ok(tJs > 0 && tJs < 2800, "copia headless, GitHub lento: no espera más de 2 s (app.js pedido a los " + Math.round(tJs) + " ms)");
  })).c.close();
  await (await casoHL("GitHub con respuesta rara", { gh: "rara" }, { sha: FIJO, via: "jsd" })).c.close();
  await (await casoHL("GitHub sin cupo (403)", { gh: "limite" }, { sha: FIJO, via: "jsd" })).c.close();
  {
    // jsDelivr caído: githack, del mismo commit vigente
    Object.assign(red, { pages: "caida", gh: "ok", sha: NUEVO, jsd: "caida" }); pedidos = [];
    const { c, p, errs } = await contexto(); await p.goto(H + "/#/JHN/1");
    ok(await lectorListo(p), "copia headless, jsDelivr caído: el lector arranca aquí");
    const js = de("app.js"), css = de("app.css");
    ok(js.includes("gh@" + NUEVO.slice(0, 6)) && css.includes("gh@" + NUEVO.slice(0, 6)) && shas().every((s) => s === NUEVO), "copia headless, jsDelivr caído: app.js y app.css de githack, del commit vigente (" + js.concat(css).join(", ") + ")");
    sinErrores(errs, "copia headless, jsDelivr caído"); await c.close();
  }

  // ---- sitio oficial: la inserción del lector
  for (const [pag, vp] of [["/biex/blank-3/", "width=device-width"], ["/biex/nueva-voluntad/", "width=320"]]) {
    for (const [n, cfg, esperado] of [["Pages alcanzable", { pages: "ok" }, "pages"], ["Pages caída y GitHub responde", { pages: "caida" }, NUEVO], ["Pages y GitHub caídos", { pages: "caida", gh: "caida" }, FIJO]]) {
      Object.assign(red, { pages: "caida", gh: "ok", sha: NUEVO, jsd: "ok" }, cfg); pedidos = [];
      const { c, p, errs } = await contexto(), nombre = "sitio oficial (" + vp + "), " + n;
      await p.goto(W + pag, { waitUntil: "load" });
      const visto = await p.waitForFunction(() => { const h = document.getElementById("biex-lector"), e = h && h.shadowRoot && h.shadowRoot.querySelector(".p"); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.top >= -1 ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null; }, null, { timeout: 10000 }).then((h) => h.jsonValue(), () => null);
      ok(!!visto, nombre + ": el acceso aparece dentro de la pantalla " + JSON.stringify(visto));
      const acc = pedidos.filter((x) => (x.via && x.ruta === "wix/acceso.js") || (x.pages && x.pages.startsWith("/wix/acceso.js")));
      if (esperado === "pages") ok(acc.length === 1 && !!acc[0].pages && !pedidos.some((x) => x.gh) && !pedidos.some((x) => x.via), nombre + ": el acceso sale de la página propia, sin preguntar a GitHub");
      else {
        const base2 = await p.evaluate(() => window.BIEX_ACCESO && window.BIEX_ACCESO.base2);
        ok(acc.some((x) => x.via === "jsd" && x.sha === esperado) && !acc.some((x) => x.via && x.sha !== esperado) && base2 === "https://cdn.jsdelivr.net/gh/" + REPO + "@" + esperado + "/", nombre + ": el acceso sale de jsDelivr, del commit " + (esperado === NUEVO ? "vigente" : "fijo"));
      }
      // tocarlo lleva a la página propia con la ruta
      if (visto) await p.evaluate(() => document.getElementById("biex-lector").shadowRoot.querySelector(".p").click());
      await p.waitForURL(P + "**", { timeout: 8000 }).catch(() => {});
      const u = p.url();
      ok(/#\/JHN|%23%2FJHN|#ir=%23%2F/.test(u) || (pag.includes("nueva-voluntad") && /#\/libros|%23%2Flibros/.test(u)), nombre + ": tocarlo lleva a la página propia con la ruta (" + u.slice(0, 80) + ")");
      sinErrores(errs, nombre); await c.close();
    }
  }

  await b.close(); for (const s of srv) s.close();
  if (fallos.length) { console.error("\n✗ " + fallos.length + " fallas en los respaldos de Wix (L67)"); process.exit(1); }
  console.log("\n✓ los respaldos de Wix cargan la versión vigente de main y, sin GitHub, la fija");
})().catch((e) => { console.error(e); process.exit(1); });
