// Prueba de la puerta del juego en Cloudflare Pages (functions/api/juego/[[ruta]].js), sin navegador ni servidor:
// la clave del buzón (x-biex-admin) llega al servidor; la red, el lugar y las preguntas solo los pone la puerta.
// Uso: node .github/pruebas/puerta.mjs
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const tmp = join(mkdtempSync(join(tmpdir(), "puerta-")), "puerta.mjs");
writeFileSync(tmp, readFileSync(join(raiz, "functions/api/juego/[[ruta]].js"), "utf8"));
const { onRequest } = await import(tmp);

let fallos = 0;
const ok = (c, m) => { if (c) console.log("✓ " + m); else { fallos++; console.log("✗ " + m); } };
const llegadas = [];
const env = {
  JUEGO: { fetch: async (req) => { llegadas.push(req); return new Response('{"ok":true}', { headers: { "content-type": "application/json" } }); } },
};
const pedir = async (ruta, cab, extra) => {
  llegadas.length = 0;
  const request = new Request("https://bibliaexacta.pages.dev/api/juego" + ruta, Object.assign({ headers: cab }, extra || {}));
  Object.defineProperty(request, "cf", { value: { country: "EC", city: "Daule", timezone: "America/Guayaquil" } });
  const r = await onRequest({ request, env });
  return { r, h: llegadas[0] ? llegadas[0].headers : null };
};

const clave = "Frase.De*Prueba.2026";
let { h } = await pedir("/buzon", { "x-biex-admin": clave, "cf-connecting-ip": "190.1.2.3" });
ok(h && h.get("x-biex-admin") === clave, "la clave del buzón llega intacta al servidor");
ok(h && decodeURIComponent(h.get("x-biex-ip") || "") === "190.1.2.3", "la red la pone la puerta");
ok(h && decodeURIComponent(h.get("x-biex-pais") || "") === "EC", "el país lo pone la puerta");

({ h } = await pedir("/buzon", { "x-biex-ip": "1.1.1.1", "x-biex-pais": "XX", "x-biex-filas": "1", "x-biex-otra": "a", "cf-connecting-ip": "190.1.2.3" }));
ok(h && decodeURIComponent(h.get("x-biex-ip") || "") === "190.1.2.3", "una red falsa del navegador no pasa");
ok(h && decodeURIComponent(h.get("x-biex-pais") || "") === "EC", "un país falso del navegador no pasa");
ok(h && !h.has("x-biex-filas") && !h.has("x-biex-otra"), "las demás cabeceras x-biex-* del navegador no pasan");
ok(h && !h.has("x-biex-admin"), "sin clave no aparece ninguna");

({ h } = await pedir("/admin/errores", { "x-biex-admin": clave }));
ok(h && h.get("x-biex-admin") === clave, "la clave llega también a las rutas del equipo (/admin/…)");

const s = await pedir("/salud", { "x-biex-admin": clave });
const cuerpo = await s.r.json();
ok(cuerpo.enlace === "servicio" && cuerpo.ok === true, "/salud sigue respondiendo con el diagnóstico del enlace");

console.log(fallos ? "✗ " + fallos + " fallos" : "✓ puerta del juego correcta");
process.exit(fallos ? 1 : 0);
