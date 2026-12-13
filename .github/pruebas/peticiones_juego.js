// Presupuesto de peticiones del juego (L41; BiEx, 11-dic-2026: «¿Cómo podemos hacer para que cada marca o interacción con el servidor no
// gasten innecesariamente cuota de las acciones gratuitas al día?» y «seamos eficientes y eficaces, nuestro principio, sin sacrificar
// excelencia, calidad»; 12-dic-2026: «quisiera que eso mostrara en tiempo real, no con retraso»). Hermana de peticiones.js (la cuenta).
// Con una sesión de prueba, servidor simulado y el reloj de la página adelantado, mide lo que se pide para ver quién está (lo que más
// gastaba: 161 de 187 peticiones por hora de lectura):
//   · en vivo (la conexión de /presentes/ws, simulada): una hora leyendo abre una sola conexión y no consulta /presentes ni /salas; lo
//     que el servidor reparte cambia la píldora y su ventana en el acto; el latido (/presencia) cada 4 min o ninguno si la tanda ya
//     renovó la presencia; con la pestaña quieta, la conexión se cierra a los 10 min sin gestos; al volver, un latido con su boleto y
//     una conexión;
//   · de reserva (la conexión no abre): la píldora consulta cada 30 s mientras se lee (L42) y casi nada con la pestaña quieta.
// Si una propuesta gasta más, la revisión falla y dice cuánto y dónde. Las respuestas de /config y /yo vienen de peticiones_juego.json.
// Uso: node .github/pruebas/peticiones_juego.js (sirve el repositorio en el puerto 8793; necesita playwright 1.48 o posterior).
"use strict";
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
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
// (sin manejador de «upgrade»: una conexión que no se simula se corta antes de abrir, como un servidor que no la tiene)
// Presupuestos por hora (con el margen de un ciclo)
const VIVO_LEYENDO = { "GET /presentes": 1, "GET /salas": 1, "POST /presencia": 16, "WS /presentes/ws": 2 };
const VIVO_QUIETA = 4; // todo lo de ver quién está junto, en una hora sin gestos
// L42 (BiEx, 12-dic-2026: «Acerca del respaldo, deberías dejar que en vez de 3 minutos sea cada 30 segundos»): de reserva, la píldora
// consulta cada 30 s mientras hay gestos en los últimos 5 min (como mucho 120 en una hora)
const RESERVA_LEYENDO = { "GET /presentes": 121, "GET /salas": 121, "POST /presencia": 16, "WS /presentes/ws": 16 };
const RESERVA_QUIETA = 26; // los primeros 5 min consulta cada 30 s (unas 10 de cada una), más los intentos de conexión de los primeros 10 min
const VER = ["GET /presentes", "GET /salas", "POST /presencia", "WS /presentes/ws"];
const lector = (a, l) => ({ a, e: "", f: "", nv: 3, m: 0, l, act: "Leyendo", hace: 0 });
const estado = (lectores) => ({ t: "pres", p: { libros: {}, caps: {}, lectores, salas: {}, total: lectores.length + 1, t: Date.now() }, salas: [] });

async function escenario(b, vivo, ok) {
  const ctx = await b.newContext({ ...devices["Pixel 5"] });
  await ctx.addInitScript(([api, t]) => { window.BIEX_JUEGO_API = api; try { localStorage.setItem("biex:intro:visto", "1"); if (!localStorage.getItem("biex:jg:t")) localStorage.setItem("biex:jg:t", JSON.stringify(t)); } catch (e) {} }, [API, TOK]);
  const pedidas = [], conexiones = [];
  await ctx.route(/\/api\/juego\//, (r) => {
    const q = r.request(), ruta = new URL(q.url()).pathname.replace(/^.*\/api\/juego/, ""), m = q.method();
    if (m !== "OPTIONS") pedidas.push(m + " " + ruta);
    const json = (o) => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*", "cache-control": "no-store" }, body: JSON.stringify(o) });
    if (m === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST, PUT" } });
    const ahora = Date.now();
    if (ruta === "/config") return json(FIJO.config);
    if (ruta === "/yo") return json({ yo: FIJO.yo });
    if (ruta === "/sincro") return json({ notas: { n: 0, t: 0, copia: 0, marcas: {}, temas: null }, nube: { ts: 0, planes: null, estudio: null, ajedrez: null, ajustes: { t: 1 } }, leidos: { n: 0, t: 0, copia: 0, leidos: {} } });
    if (ruta === "/presentes") return json({ libros: { JHN: 2 }, caps: { "JHN.3": 2 }, lectores: [lector("Otra lectora", "JHN.3")], salas: {}, total: 2, t: ahora });
    if (ruta === "/salas") return json({ salas: [], t: ahora });
    if (ruta === "/presencia") { let c = {}; try { c = JSON.parse(q.postData() || "{}"); } catch (e) { /* vacío */ } return json(c.ws === 1 ? { ok: true, b: "boleto.deprueba" } : { ok: true }); }
    return json({ error: "prueba" });
  });
  await ctx.routeWebSocket(/\/presentes\/ws/, (ws) => {
    pedidas.push("WS /presentes/ws");
    if (!vivo) { ws.close({ code: 1011, reason: "sin vivo" }); return; }
    const c = { ws, url: ws.url(), abierta: true }; conexiones.push(c);
    ws.onMessage((m) => { if (m === "ping") ws.send("pong"); });
    ws.onClose(() => { c.abierta = false; });
    ws.send(JSON.stringify(estado([lector("Otra lectora", "JHN.3")])));
  });
  const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const cuenta = (desde) => { const c = {}; for (const x of pedidas.slice(desde)) c[x] = (c[x] || 0) + 1; return c; };
  const pasar = async (min, leer) => { for (let s = 0; s < min * 60; s += 20) { if (leer) { await p.mouse.move(200, 400); await p.mouse.wheel(0, 120); } await p.clock.runFor(20000); await p.waitForTimeout(40); } };
  const pildora = () => p.evaluate(() => { const e = document.querySelector(".jg-pres-pill"); return e && !e.hidden ? e.textContent.trim() : ""; });
  const nom = vivo ? "En vivo" : "De reserva (la conexión no abre)";

  await p.clock.install();
  await p.goto(U + "/#/JHN/3", { waitUntil: "load" }); await p.waitForTimeout(5000);
  await pasar(2, true);
  if (vivo) {
    const abierta = conexiones.find((c) => c.abierta);
    ok(!!abierta && /[?&]b=boleto\.deprueba/.test(abierta.url), nom + ": al abrir el capítulo se abre la conexión con el boleto del latido");
    ok((await pildora()) === "1", nom + ": la píldora muestra lo que trae la conexión (" + JSON.stringify(await pildora()) + ")");
    // lo que reparte el servidor cambia la píldora en el acto, sin consultar nada
    const n = pedidas.length;
    if (abierta) abierta.ws.send(JSON.stringify(estado([lector("Otra lectora", "JHN.3"), lector("Un lector", "MRK.1"), lector("Alguien más", "LUK.2")])));
    await p.waitForTimeout(300);
    ok((await pildora()) === "3", nom + ": un cambio repartido se ve en el acto (" + JSON.stringify(await pildora()) + ") y sin peticiones (" + (pedidas.length - n) + ")");
    // la ventana de quién lee también en vivo
    await p.evaluate(() => document.querySelector(".jg-pres-pill").click()); await p.waitForTimeout(300);
    const antes = await p.evaluate(() => document.querySelectorAll(".jg-pres-mod li").length);
    await p.evaluate(() => { if (document.activeElement) document.activeElement.blur(); });
    if (abierta) abierta.ws.send(JSON.stringify(estado([lector("Otra lectora", "JHN.3")])));
    await p.waitForTimeout(300);
    const despues = await p.evaluate(() => document.querySelectorAll(".jg-pres-mod li").length);
    ok(despues < antes, nom + ": la ventana de quién lee abierta se pone al día sola (" + antes + " → " + despues + " filas)");
    await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  }
  // 1) una hora leyendo, con un gesto cada 20 s
  let n0 = pedidas.length; await pasar(60, true);
  const c1 = cuenta(n0), PL = vivo ? VIVO_LEYENDO : RESERVA_LEYENDO;
  for (const [k, max] of Object.entries(PL)) ok((c1[k] || 0) <= max, nom + ", una hora leyendo: " + k + " " + (c1[k] || 0) + " (presupuesto " + max + "; antes de L41: presentes 60, salas 60 y presencia 41)");
  if (!vivo) ok((c1["GET /presentes"] || 0) >= 10, nom + ": la píldora se sigue poniendo al día mientras se lee (" + (c1["GET /presentes"] || 0) + " en una hora)");
  // 2) la pestaña queda abierta y quieta una hora
  n0 = pedidas.length; await pasar(60, false);
  const c2 = cuenta(n0), q = VER.reduce((s, k) => s + (c2[k] || 0), 0), PQ = vivo ? VIVO_QUIETA : RESERVA_QUIETA;
  ok(q <= PQ, nom + ", una hora con la pestaña quieta: " + q + " peticiones para ver quién está (presupuesto " + PQ + "; antes de L41, 161) " + JSON.stringify(c2));
  if (vivo) ok(!conexiones.some((c) => c.abierta), nom + ": tras 10 min sin gestos la conexión se cierra");
  // 3) al volver con un gesto: al día en el acto
  n0 = pedidas.length; await p.mouse.move(200, 400); await p.mouse.wheel(0, 120); await p.waitForTimeout(2500);
  const c3 = cuenta(n0);
  if (vivo) ok(c3["POST /presencia"] === 1 && c3["WS /presentes/ws"] === 1 && !c3["GET /presentes"] && conexiones.some((c) => c.abierta), nom + ": al volver con un gesto, un latido con su boleto y la conexión otra vez " + JSON.stringify(c3));
  else ok(c3["POST /presencia"] === 1 && c3["GET /presentes"] === 1, nom + ": al volver con un gesto, la presencia y la píldora se ponen al día en el acto " + JSON.stringify(c3));
  ok(!errs.length, nom + ": sin errores de la página " + (errs.length ? JSON.stringify(errs.slice(0, 3)) : ""));
  await ctx.close();
}

(async () => {
  await new Promise((ok) => servidor.listen(PTO, ok));
  const b = await chromium.launch(); let f = 0;
  const ok = (c, m) => { console.log((c ? "✓ " : "✗ FALLA ") + m); if (!c) f++; };
  await escenario(b, true, ok);
  await escenario(b, false, ok);
  await b.close(); servidor.close();
  console.log(f ? "\n✗ peticiones del juego: " + f + " comprobación(es) fallaron" : "\n✓ peticiones del juego: ver quién está, en vivo y de reserva, gasta solo lo justo");
  process.exit(f ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
