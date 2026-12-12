// Presupuesto de peticiones del juego (L41; BiEx, 11-dic-2026: «¿Cómo podemos hacer para que cada marca o interacción con el servidor no
// gasten innecesariamente cuota de las acciones gratuitas al día?» y «seamos eficientes y eficaces, nuestro principio, sin sacrificar
// excelencia, calidad»). Hermana de peticiones.js (la cuenta). Con una sesión de prueba, servidor simulado y el reloj de la página
// adelantado, mide lo que se pide solo para mirar quién está (lo que más gastaba: 161 de 187 peticiones por hora de lectura):
//   · leyendo una hora (un gesto cada 20 s): la píldora de quién lee (/presentes y /salas) cada 3 min y el latido (/presencia) cada 4 min,
//     o ninguno si la tanda de lectura ya renovó la presencia;
//   · con la pestaña abierta y quieta una hora: casi nada (la píldora espera tras 5 min sin gestos y el latido tras 10);
//   · al volver con un gesto, se pone al día en el acto.
// Si una propuesta gasta más, la revisión falla y dice cuánto y dónde. Las respuestas de /config y /yo vienen de peticiones_juego.json.
// Uso: node .github/pruebas/peticiones_juego.js (sirve el repositorio en el puerto 8793; necesita playwright).
"use strict";
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium, devices } = require("playwright");
const RAIZ = path.resolve(__dirname, "..", ".."), PTO = 8793, U = "http://127.0.0.1:" + PTO, API = U + "/api/juego";
const TOK = "eyJrIjoicyIsImoiOiJwcnVlYmEifQ.firmaDePrueba_juego-1";
const FIJO = JSON.parse(fs.readFileSync(path.join(__dirname, "peticiones_juego.json"), "utf8"));
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".mp4": "video/mp4", ".ogg": "audio/ogg" };
const servidor = http.createServer((req, res) => {
  let f = path.join(RAIZ, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!f.startsWith(RAIZ)) { res.writeHead(403); return res.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); } catch (e) { /* no existe */ }
  fs.readFile(f, (err, b) => { if (err) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});
// Presupuesto por hora (con el margen de un ciclo)
const LEYENDO = { "GET /presentes": 21, "GET /salas": 21, "POST /presencia": 16 };
const QUIETA = 8; // las tres juntas, en una hora sin gestos

(async () => {
  await new Promise((ok) => servidor.listen(PTO, ok));
  const b = await chromium.launch(); let f = 0;
  const ok = (c, m) => { console.log((c ? "✓ " : "✗ FALLA ") + m); if (!c) f++; };
  const ctx = await b.newContext({ ...devices["Pixel 5"] });
  await ctx.addInitScript(([api, t]) => { window.BIEX_JUEGO_API = api; try { localStorage.setItem("biex:intro:visto", "1"); if (!localStorage.getItem("biex:jg:t")) localStorage.setItem("biex:jg:t", JSON.stringify(t)); } catch (e) {} }, [API, TOK]);
  const pedidas = [];
  await ctx.route(/\/api\/juego\//, (r) => {
    const q = r.request(), ruta = new URL(q.url()).pathname.replace(/^.*\/api\/juego/, ""), m = q.method();
    if (m !== "OPTIONS") pedidas.push(m + " " + ruta);
    const json = (o) => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*", "cache-control": "no-store" }, body: JSON.stringify(o) });
    if (m === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST, PUT" } });
    const ahora = Date.now();
    if (ruta === "/config") return json(FIJO.config);
    if (ruta === "/yo") return json({ yo: FIJO.yo });
    if (ruta === "/sincro") return json({ notas: { n: 0, t: 0, copia: 0, marcas: {}, temas: null }, nube: { ts: 0, planes: null, estudio: null, ajedrez: null, ajustes: { t: 1 } }, leidos: { n: 0, t: 0, copia: 0, leidos: {} } });
    if (ruta === "/presentes") return json({ libros: { JHN: 2 }, caps: { "JHN.3": 2 }, lectores: [{ a: "Otra lectora", e: "", f: "", nv: 3, m: 0, l: "JHN.3", act: "Leyendo", hace: 30 }], salas: {}, total: 2, t: ahora });
    if (ruta === "/salas") return json({ salas: [], t: ahora });
    if (ruta === "/presencia") return json({ ok: true });
    return json({ error: "prueba" });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const cuenta = (desde) => { const c = {}; for (const x of pedidas.slice(desde)) c[x] = (c[x] || 0) + 1; return c; };
  const pasar = async (min, leer) => { for (let s = 0; s < min * 60; s += 20) { if (leer) { await p.mouse.move(200, 400); await p.mouse.wheel(0, 120); } await p.clock.runFor(20000); await p.waitForTimeout(40); } };

  await p.clock.install();
  await p.goto(U + "/#/JHN/3", { waitUntil: "load" }); await p.waitForTimeout(5000);
  await pasar(2, true);
  // 1) una hora leyendo, con un gesto cada 20 s
  let n0 = pedidas.length; await pasar(60, true);
  const c1 = cuenta(n0);
  for (const [k, max] of Object.entries(LEYENDO)) ok((c1[k] || 0) <= max, "Una hora leyendo: " + k + " " + (c1[k] || 0) + " (presupuesto " + max + "; antes de L41, 60, 60 y 41)");
  ok((c1["GET /presentes"] || 0) >= 10, "La píldora de quién lee se sigue poniendo al día mientras se lee (" + (c1["GET /presentes"] || 0) + " en una hora)");
  // 2) la pestaña queda abierta y quieta una hora
  n0 = pedidas.length; await pasar(60, false);
  const c2 = cuenta(n0), q = (c2["GET /presentes"] || 0) + (c2["GET /salas"] || 0) + (c2["POST /presencia"] || 0);
  ok(q <= QUIETA, "Una hora con la pestaña quieta: " + q + " peticiones para ver quién está (presupuesto " + QUIETA + "; antes de L41, 161) " + JSON.stringify(c2));
  // 3) al volver con un gesto: latido y píldora en el acto
  n0 = pedidas.length; await p.mouse.move(200, 400); await p.mouse.wheel(0, 120); await p.waitForTimeout(2500);
  const c3 = cuenta(n0);
  ok(c3["POST /presencia"] === 1 && c3["GET /presentes"] === 1, "Al volver con un gesto, la presencia y la píldora se ponen al día en el acto " + JSON.stringify(c3));
  ok(!errs.length, "Sin errores de la página " + (errs.length ? JSON.stringify(errs.slice(0, 3)) : ""));
  await b.close(); servidor.close();
  console.log(f ? "\n✗ peticiones del juego: " + f + " comprobación(es) fallaron" : "\n✓ peticiones del juego: mirar quién está gasta solo lo justo, leyendo y con la pestaña quieta");
  process.exit(f ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
