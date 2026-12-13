// Aislar (L43; BiEx, 13-dic-2026, por tarjeta: «Sí, con «acordado»»): ninguna prueba con navegador llama al servidor real del juego
// ni al sitio publicado. Cada prueba lo carga al empezar (require("./aislar")) y, desde ahí, cada contexto que abra nace con el juego
// simulado ANTES que sus propias rutas, que mandan sobre estas (Playwright prueba primero la última ruta registrada):
//   · /api/juego/config responde la configuración guardada en peticiones_juego.json (la misma que da el servidor);
//   · cualquier otra ruta de /api/ responde como el servidor a una sesión de prueba: 401 si lleva sesión, 404 si no;
//   · la conexión en vivo de quién lee se cierra al abrirse (la página sigue con su consulta de reserva, que también cae aquí);
//   · lo demás del sitio publicado no se pide: se corta y, al terminar, la prueba dice qué se cortó.
// Antes, cada carga de la página en una prueba pedía /config a producción y, con sesión simulada, algunas abrían la conexión en vivo.
"use strict";
const pw = require("playwright");
const fs = require("fs"), path = require("path");
const CONFIG = JSON.parse(fs.readFileSync(path.join(__dirname, "peticiones_juego.json"), "utf8")).config;
const SITIO = /^https:\/\/bibliaexacta\.pages\.dev\//, VIVO = /^wss:\/\/bibliaexacta\.pages\.dev\//;
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS" };
const cortadas = new Set();

async function aislar(ctx) {
  if (!ctx || ctx.__biexAislado) return ctx;
  ctx.__biexAislado = true;
  await ctx.route(SITIO, (r) => {
    const q = r.request(), u = new URL(q.url());
    if (!u.pathname.startsWith("/api/")) { cortadas.add(u.pathname); return r.abort(); }
    if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: CORS });
    const json = (status, o) => r.fulfill({ status, contentType: "application/json", headers: CORS, body: JSON.stringify(o) });
    if (u.pathname === "/api/juego/config") return json(200, CONFIG);
    return q.headers().authorization ? json(401, { error: "sesión de prueba: sin servidor" }) : json(404, { error: "sin servidor en las pruebas" });
  });
  await ctx.routeWebSocket(VIVO, (ws) => ws.close({ code: 4001, reason: "sin servidor en las pruebas" }));
  return ctx;
}

// cada navegador que se abra en la prueba: sus contextos y sus páginas sueltas (newPage abre su propio contexto)
const lanzar = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async (...a) => {
  const b = await lanzar(...a);
  const nuevoCtx = b.newContext.bind(b), nuevaPag = b.newPage.bind(b);
  b.newContext = async (...o) => aislar(await nuevoCtx(...o));
  b.newPage = async (...o) => { const p = await nuevaPag(...o); await aislar(p.context()); return p; };
  return b;
};
process.on("exit", () => { if (cortadas.size) console.log("· aislar: se cortaron " + cortadas.size + " pedidos al sitio publicado: " + [...cortadas].slice(0, 6).join(", ")); });

module.exports = { aislar };
