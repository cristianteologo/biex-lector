// Tope de avisos del aparato (L45, BiEx, 15-dic-2026: «haz el tope de 2»), sin navegador: corre sw.js en un contexto aislado con
// la caché, el registro y los avisos simulados, y le habla por mensajes como lo hace la página.
// Comprueba: 2 al día por aparato; la lectura de hoy tiene guardado el último lugar; lo que no se mostró devuelve su lugar;
// cambiar los ajustes no borra la cuenta; dos pedidos a la vez no toman el mismo lugar; el día termina a la medianoche local.
// Uso: node .github/pruebas/avisos_aparato.mjs
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const fuente = readFileSync(join(raiz, "sw.js"), "utf8");
let fallos = 0;
const ok = (c, m) => { if (c) console.log("✓ " + m); else { fallos++; console.log("✗ " + m); } };

// Un aparato nuevo: caché vacía, reloj propio, avisos que se anotan
function aparato({ sincroniza = true, reloj = Date.UTC(2026, 11, 15, 15, 0) } = {}) {
  const almacen = new Map();
  const cache = {
    match: async (req) => { const v = almacen.get(req.url); return v === undefined ? undefined : new Response(v); },
    put: async (req, res) => { almacen.set(req.url, await res.text()); },
    keys: async () => [...almacen.keys()].map((u) => new Request(u)),
    delete: async (req) => almacen.delete(req.url),
  };
  const mostrados = [];
  const oyentes = {};
  let ahora = reloj;
  class FechaFija extends Date {
    constructor(...a) { if (a.length) super(...a); else super(ahora); }
    static now() { return ahora; }
  }
  const self = {
    registration: {
      scope: "https://bibliaexacta.pages.dev/",
      showNotification: async (t, o) => { if (self.fallarAviso) throw new Error("sin aviso"); mostrados.push({ t, tag: o.tag }); },
      periodicSync: sincroniza ? { getTags: async () => ["biex-actualizar"] } : undefined,
    },
    addEventListener: (tipo, f) => { oyentes[tipo] = f; },
    skipWaiting() {},
    clients: { matchAll: async () => [] },
  };
  const ctx = {
    self, caches: { open: async () => cache, delete: async () => true, keys: async () => [] },
    Response, Request, URL, Headers, Notification: { permission: "granted" }, Date: FechaFija, Intl, console,
    fetch: async () => { throw new Error("sin red"); }, setTimeout, clearTimeout,
  };
  vm.createContext(ctx);
  vm.runInContext(fuente, ctx, { filename: "sw.js" });
  const hablar = (msg) => new Promise((listo) => {
    let promesa = null;
    oyentes.message({ data: msg, ports: [{ postMessage: listo }], waitUntil: (p) => { promesa = p; } });
    if (promesa) promesa.catch(() => listo(null));
  });
  return {
    ctx, mostrados, hablar,
    cupo: async () => (await hablar({ tipo: "notifCupo" })).ok,
    lectura: () => ctx.revisarNotifSegundoPlano(),
    ir: (t) => { ahora = t; },
    fallar: (s) => { self.fallarAviso = s; },
    ajustes: (extra) => hablar(Object.assign({ tipo: "notifConfig", on: true, coloso: true, sala: true, lectura: true, cosecha: true }, extra || {})),
  };
}

// 1. Con la lectura de hoy pendiente, los demás avisos tienen 1 lugar; tras la lectura, ninguno más
{
  const a = aparato();
  await a.ajustes();
  ok(await a.cupo(), "el primer aviso del día cabe");
  ok(!(await a.cupo()), "el segundo no: el último lugar es de la lectura de hoy");
  await a.lectura();
  ok(a.mostrados.length === 1 && a.mostrados[0].tag.startsWith("biex-dia-"), "la lectura de hoy sale y toma su lugar");
  ok(!(await a.cupo()), "con 2 en el día, no cabe ninguno más");
  await a.lectura();
  ok(a.mostrados.length === 1, "la lectura sale una sola vez al día");
}
// 2. Sin lectura pendiente (apagada o sin sincronización en segundo plano) caben 2
{
  const a = aparato();
  await a.ajustes({ lectura: false });
  ok((await a.cupo()) && (await a.cupo()) && !(await a.cupo()), "con la lectura apagada: 2 avisos y el tercero no");
  const b = aparato({ sincroniza: false });
  await b.ajustes();
  ok((await b.cupo()) && (await b.cupo()) && !(await b.cupo()), "sin sincronización en segundo plano (la lectura nunca saldría): 2 y no 3");
}
// 3. La lectura sale primero aunque ya hubo un aviso, y nunca se pasa del tope
{
  const a = aparato();
  await a.ajustes();
  await a.lectura();
  ok(await a.cupo(), "tras la lectura cabe 1 aviso más");
  ok(!(await a.cupo()), "y no 2");
}
// 4. Un aviso que no se mostró devuelve su lugar
{
  const a = aparato();
  await a.ajustes({ lectura: false });
  ok(await a.cupo(), "un aviso toma lugar");
  await a.hablar({ tipo: "notifDevolver" });
  ok((await a.cupo()) && (await a.cupo()), "devuelto ese lugar, vuelven a caber 2");
  const b = aparato();
  await b.ajustes();
  b.fallar(true);
  await b.lectura().catch(() => {});
  b.fallar(false);
  ok(await b.cupo(), "si la lectura no se pudo mostrar, su lugar vuelve");
  await b.lectura();
  ok(b.mostrados.length === 1, "y la lectura sale en la siguiente vuelta");
}
// 5. Cambiar los ajustes no borra la cuenta del día
{
  const a = aparato();
  await a.ajustes({ lectura: false });
  await a.cupo(); await a.cupo();
  await a.ajustes({ lectura: false, cosecha: false });
  ok(!(await a.cupo()), "tras guardar los ajustes, la cuenta sigue en 2");
}
// 6. Muchos pedidos a la vez (varias pestañas) no toman el mismo lugar
{
  const a = aparato();
  await a.ajustes({ lectura: false });
  const r = await Promise.all(Array.from({ length: 8 }, () => a.cupo()));
  ok(r.filter(Boolean).length === 2, "8 pedidos a la vez: solo 2 caben (" + r.filter(Boolean).length + ")");
  const b = aparato();
  await b.ajustes();
  const r2 = await Promise.all([...Array.from({ length: 5 }, () => b.cupo()), b.lectura()]);
  ok(r2.slice(0, 5).filter(Boolean).length === 1 && b.mostrados.length === 1, "5 avisos y la lectura a la vez: 1 aviso y la lectura");
}
// 7. El día termina a la medianoche local del aparato
{
  const zona = process.env.TZ || "";
  const a = aparato({ reloj: new Date(2026, 11, 15, 23, 50).getTime() });
  await a.ajustes({ lectura: false });
  await a.cupo(); await a.cupo();
  ok(!(await a.cupo()), "a las 23:50 el día ya tiene sus 2");
  a.ir(new Date(2026, 11, 16, 0, 5).getTime());
  ok(await a.cupo(), "a las 00:05 de su zona" + (zona ? " (" + zona + ")" : "") + " empieza otro día");
}

if (fallos) { console.log(fallos + " fallo(s)"); process.exit(1); }
console.log("tope de avisos del aparato: todo en orden");
