// Presupuesto de peticiones de la cuenta (BiEx, 11-dic-2026: «¿Cómo podemos hacer para que cada marca o interacción con el servidor no
// gasten innecesariamente cuota de las acciones gratuitas al día?»; el plan gratis de Cloudflare da 100 000 peticiones al día entre el
// juego y las funciones de pages). Con una cuenta (sesión de prueba, servidor simulado y sin el juego, para medir solo esto):
//   · al abrir, una sola petición trae notas, nube y versos leídos (GET /sincro); la primera vez en el aparato sube además lo de aquí;
//   · marcar versos no manda nada en el momento (se junta y sube como mucho una vez cada 10 min);
//   · al salir de la pestaña sube lo pendiente en una sola petición; al volver antes de 15 min no se pide nada;
//   · al abrir otra vez, solo GET /sincro.
// Si una propuesta gasta más, la revisión falla y dice cuánto y dónde. Uso: node .github/pruebas/peticiones.js (sirve el repositorio en
// el puerto 8792; necesita playwright).
"use strict";
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium, devices } = require("playwright");
const RAIZ = path.resolve(__dirname, "..", ".."), PTO = 8792, U = "http://127.0.0.1:" + PTO;
const TOK = "eyJrIjoicyIsImoiOiJwcnVlYmEifQ.firmaDePrueba_presupuesto-1";
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".mp4": "video/mp4", ".ogg": "audio/ogg" };
const servidor = http.createServer((req, res) => {
  let f = path.join(RAIZ, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!f.startsWith(RAIZ)) { res.writeHead(403); return res.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); } catch (e) { /* no existe */ }
  fs.readFile(f, (err, b) => { if (err) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" }); res.end(b); });
});

(async () => {
  await new Promise((ok) => servidor.listen(PTO, ok));
  const b = await chromium.launch(); let f = 0;
  const ok = (c, m) => { console.log((c ? "✓ " : "✗ FALLA ") + m); if (!c) f++; };
  const ctx = await b.newContext({ ...devices["Pixel 5"] });
  await ctx.addInitScript((t) => { try { localStorage.setItem("biex:intro:visto", "1"); if (!localStorage.getItem("biex:jg:t")) localStorage.setItem("biex:jg:t", JSON.stringify(t)); } catch (e) {} }, TOK);
  // sin el juego: aquí se mide solo lo que la página pide a la cuenta (el juego ya junta lo suyo: tandas cada 5 min o al ocurrir algo)
  await ctx.route("**/juego.js*", (r) => r.fulfill({ contentType: "text/javascript", body: "/* sin el juego en esta prueba */" }));
  const pedidas = [];
  let leidosSrv = {};
  await ctx.route(/\/api\/juego\//, async (r) => {
    const q = r.request(), ruta = new URL(q.url()).pathname.replace(/^.*\/api\/juego/, ""), m = q.method();
    pedidas.push(m + " " + ruta);
    const json = (o) => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
    if (m === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST, PUT" } });
    if (ruta === "/sincro") return json({ notas: { n: 0, t: 0, copia: 0, marcas: {}, temas: null }, nube: { ts: 0, planes: null, estudio: null, ajedrez: null, ajustes: { t: 1 } }, leidos: { n: 0, t: 0, copia: 0, leidos: leidosSrv } });
    if (ruta === "/leidos" && m === "POST") {
      let cuerpo = {}; try { cuerpo = JSON.parse(q.postData() || "{}"); } catch (e) { /* vacío */ }
      for (const [k, mm] of Object.entries(cuerpo.poner || {})) for (const [v, d] of Object.entries(mm)) (leidosSrv[k] || (leidosSrv[k] = {}))[v] = d;
      return json({ ok: true, n: 1, t: Date.now(), copia: 0, leidos: leidosSrv });
    }
    return json({ error: "prueba" });
  });
  const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const nuevas = (desde) => pedidas.slice(desde);
  const ocultar = (si) => p.evaluate((si) => { Object.defineProperty(document, "visibilityState", { value: si ? "hidden" : "visible", configurable: true }); Object.defineProperty(document, "hidden", { value: si, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, si);

  // 1) Al abrir por primera vez en este aparato: GET /sincro y la subida de lo de aquí (una vez)
  await p.goto(U + "/#/JHN/1", { waitUntil: "load" }); await p.waitForTimeout(9000);
  let l = nuevas(0);
  ok(l.filter((x) => x === "GET /sincro").length === 1 && !l.some((x) => /GET \/(notas|nube|leidos)$/.test(x)), "Al abrir, una sola petición trae notas, nube y versos leídos: " + JSON.stringify(l));
  ok(l.length <= 2, "Al abrir por primera vez en el aparato, como mucho 2 peticiones de la cuenta (" + l.length + ")");
  // 2) Marcar 12 versos, uno tras otro: nada en el momento
  let n0 = pedidas.length;
  for (let v = 1; v <= 12; v++) { await p.evaluate((v) => window.__biexLei.marcar("JHN", 1, [v], true), v); await p.waitForTimeout(150); }
  await p.waitForTimeout(6000);
  const pend = await p.evaluate(() => window.__biexLei.pend());
  ok(nuevas(n0).length === 0 && Object.keys((pend.poner || {})["JHN.1"] || {}).length === 12, "Marcar 12 versos no manda nada en el momento: quedan juntos para la próxima subida (" + JSON.stringify(nuevas(n0)) + ")");
  // 3) Al salir de la pestaña: una sola petición con todo lo pendiente
  n0 = pedidas.length; await ocultar(true); await p.waitForTimeout(2500);
  const pend2 = await p.evaluate(() => window.__biexLei.pend());
  ok(JSON.stringify(nuevas(n0)) === JSON.stringify(["POST /leidos"]) && !Object.keys(pend2.poner || {}).length && Object.keys(leidosSrv["JHN.1"] || {}).length === 12, "Al salir, una sola petición sube los 12 versos: " + JSON.stringify(nuevas(n0)));
  // 4) Volver antes de 15 min: nada
  n0 = pedidas.length; await ocultar(false); await p.waitForTimeout(4000);
  ok(nuevas(n0).length === 0, "Al volver antes de 15 min no se pide nada (" + JSON.stringify(nuevas(n0)) + ")");
  // 5) Abrir otra vez: solo GET /sincro (lo de aquí ya está en la cuenta)
  n0 = pedidas.length; await p.reload({ waitUntil: "load" }); await p.waitForTimeout(9000);
  ok(JSON.stringify(nuevas(n0)) === JSON.stringify(["GET /sincro"]), "Al abrir otra vez, una sola petición: " + JSON.stringify(nuevas(n0)));
  // 6) Lo de la cuenta llega a este aparato (otro navegador marcó un verso)
  leidosSrv["ROM.8"] = { 28: 20261211 };
  n0 = pedidas.length; await p.reload({ waitUntil: "load" }); await p.waitForTimeout(9000);
  ok(await p.evaluate(() => window.__biexLei.es("ROM", 8, 28)) && nuevas(n0).length === 1, "Un verso marcado en otro navegador llega con la misma única petición");
  ok(!errs.length, "Sin errores de la página " + (errs.length ? JSON.stringify(errs.slice(0, 3)) : ""));
  await b.close(); servidor.close();
  console.log(f ? "\n✗ peticiones: " + f + " comprobación(es) fallaron" : "\n✓ peticiones: abrir, marcar, salir y volver gastan solo lo justo");
  process.exit(f ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
