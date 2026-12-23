// Avisos con versos y 2 avisos a la vista como mucho (L80; BiEx, 23-dic-2026: «deben aparecer máximo 2 notificaciones activas», «que se puedan
// leer desde esa notificación y desde esa misma notificación marcar si se leyó pero habilitando el marcado únicamente si pasan los segundos de
// seguro»), con el trabajador de servicio de verdad en Chromium y el servidor simulado:
//   1) el texto del aviso es el de la Lectura con «solo la palabra base», letra por letra, en los 27 libros (el del lector, rasgos());
//   2) un empuje con versos muestra el aviso con «Leer aquí»; al abrirlo empieza el reloj; las páginas traen los versos enteros, ninguna
//      pasa de 300 letras; «Leído» antes de tiempo no marca y dice cuánto falta; después marca una vez y ofrece el tramo siguiente;
//   3) nunca hay más de 2 avisos a la vista; el que protege la cuenta no se cierra para dejar lugar a otro;
//   4) sin red no se pierde: vuelve a ofrecer «Leído»; un aviso sin el texto cae al aviso de siempre, que abre esos versos.
// Uso: python3 -m http.server 8766 (en la raíz del repositorio) y node .github/pruebas/avisos_lectura.js [url]
"use strict";
require("./aislar"); // ninguna prueba llama al servidor real del juego ni al sitio publicado (aislar.js)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const PAGINA = process.argv[2] || "http://127.0.0.1:8766/index.html", ORIGEN = new URL(PAGINA).origin;
const RAIZ = path.join(__dirname, "..", "..");
const fallos = []; const ok = (c, m) => { if (!c) fallos.push(m); };
(async () => {
  // el Chromium entero (channel): el de las capturas («headless shell») no muestra avisos
  const b = await chromium.launch({ channel: "chromium" }), ctx = await b.newContext({ permissions: ["notifications"] }); await ctx.grantPermissions(["notifications"], { origin: ORIGEN });
  const p = await ctx.newPage(); await p.goto(PAGINA + "#/JUD/1"); await p.waitForSelector(".hoja #v25", { timeout: 30000 });
  await p.evaluate(async () => { await navigator.serviceWorker.register("sw.js"); await navigator.serviceWorker.ready; });
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
  // 1) el texto, contra el del lector
  const libros = fs.readdirSync(path.join(RAIZ, "datos/libros")).filter((f) => f.endsWith(".json"));
  let n = 0; const mal = [];
  for (const f of libros) {
    const L = JSON.parse(fs.readFileSync(path.join(RAIZ, "datos/libros", f), "utf8")), vs = Object.entries(L.caps).flatMap(([c, l]) => l.map((v) => [f.slice(0, 3) + " " + c + ":" + v.v, v]));
    const solo = vs.map((x) => x[1]), a = await sw.evaluate((l) => l.map((v) => textoAviso(v)), solo), q = await p.evaluate((l) => l.map((v) => window.__biexTextoBase(v)), solo);
    a.forEach((t, i) => { n++; if (t !== q[i]) mal.push(vs[i][0] + ": «" + t.slice(0, 90) + "» y en el lector «" + q[i].slice(0, 90) + "»"); if (/[\[\]⟪⟫ⁿᵐᶠ]/.test(t) && !(solo[i].os || solo[i].s)) mal.push(vs[i][0] + ": queda una marca en «" + t.slice(0, 80) + "»"); });
  }
  // y ninguna palabra pierde una letra: cada una está tal cual en el texto publicado, quitadas solo sus marcas (ʾ, ʿ y ᵉ son letras: la
  // primera versión daba «YēshŪ́a» por «YēshŪ́aʿ», y el lector también con las marcas voladas apagadas)
  for (const f of libros) for (const [c, l] of Object.entries(JSON.parse(fs.readFileSync(path.join(RAIZ, "datos/libros", f), "utf8")).caps)) {
    const T = await sw.evaluate((l) => l.map((v) => textoAviso(v)), l);
    l.forEach((v, i) => { const crudo = String(v.o || v.t || "").replace(/[ⁿᵐᶠᵖʳᵈˢᵛ*⟪⟫]/g, "").replace(/(\p{L}) ?(\[[^\[\]]*\])(?=-)/gu, "$1"); for (const w of T[i].split(/[\s/—]/)) if (w && !crudo.includes(w.replace(/^[^\p{L}\p{M}ʾʿʼ῾᾿]+|[^\p{L}\p{M}ʾʿʼ]+$/gu, ""))) { mal.push(f.slice(0, 3) + " " + c + ":" + v.v + ": «" + w + "» no está en el texto"); break; } });
  }
  ok(n > 7900, "solo se compararon " + n + " versos"); ok(!mal.length, mal.length + " versos con otro texto que el de la Lectura: " + mal.slice(0, 4).join(" | "));
  // el servidor, simulado dentro del trabajador
  await sw.evaluate(() => {
    self.__est = { pedidos: [], red: true, ab: 0 }; const f0 = self.fetch.bind(self);
    self.fetch = async (r, o) => {
      const u = typeof r === "string" ? r : r.url; if (!/\/api\/juego\//.test(u)) return f0(r, o);
      if (!self.__est.red) throw new TypeError("sin red"); const E = self.__est, ruta = u.replace(/^.*\/api\/juego/, ""); E.pedidos.push(ruta);
      const js = (x) => new Response(JSON.stringify(x), { headers: { "content-type": "application/json" } });
      if (ruta === "/aviso/abrir") { E.ab = E.ab || Date.now(); return js({ ok: true, falta: 2 }); }
      return js({ ok: true, n: 4, xp: 120, cumplidas: 0, dia: false, faltan: 1, avance: "7 de 8 versos", sigue: { lc: "1CO.1", vs: [11, 12], seg: 2, f: "otra.ficha", m: "" } });
    };
  });
  const ver = () => sw.evaluate(async () => (await self.registration.getNotifications()).map((x) => ({ tag: x.tag, t: x.title, b: x.body, k: x.data && x.data.k, pags: x.data && x.data.pags, a: (x.actions || []).map((y) => y.action) })));
  const empuje = (d) => sw.evaluate((d) => mostrarPush(d), d);
  const tocar = (tag, accion) => sw.evaluate(async ([tag, accion]) => {
    const x = (await self.registration.getNotifications({ tag }))[0]; if (!x) throw new Error("no hay aviso " + tag);
    let fin = null; const e = new NotificationEvent("notificationclick", { notification: x, action: accion }); e.waitUntil = (q) => { fin = q; }; self.dispatchEvent(e); await fin;
  }, [tag, accion]);
  // 2) leer y marcar
  const carga = { title: "Tu misión de hoy: 4 versos", body: "x", tag: "biex-mision", ruta: "#/1CO/1/l/7", lee: { lc: "1CO.1", vs: [7, 10], seg: 2, f: "una.ficha", m: "3 de 8 versos" } };
  await empuje(carga); let v = (await ver())[0];
  ok(v && v.t === carga.title && v.a.join() === "leer,abrir" && /1:7–10/.test(v.b), "el aviso con versos no ofrece leer: " + JSON.stringify(v));
  ok(!(await sw.evaluate(() => self.__est.pedidos.length)), "el reloj empezó antes de abrir el texto");
  await tocar("biex-mision", "leer"); v = (await ver())[0];
  ok(v.k === 0 && v.pags.every((x) => x.length <= 304), "páginas de más de 300 letras: " + v.pags.map((x) => x.length)); ok((await sw.evaluate(() => self.__est.pedidos.join())) === "/aviso/abrir", "abrir el texto no avisó al servidor");
  const L = JSON.parse(fs.readFileSync(path.join(RAIZ, "datos/libros/1CO.json"), "utf8")).caps["1"].filter((x) => x.v >= 7 && x.v <= 10), junto = (await sw.evaluate((l) => l.map((x) => x.v + " " + textoAviso(x)).join(" "), L));
  ok(v.pags.join(" ").replace(/ … … /g, " ").replace(/\s+/g, " ") === junto, "las páginas no traen los 4 versos enteros");
  await tocar("biex-mision", "leido"); v = (await ver())[0];
  ok(/^Faltan? \d+ segundos? para marcarlo$/.test(v.t) && !(await sw.evaluate(() => self.__est.pedidos.includes("/aviso/leido"))), "«Leído» antes de tiempo se mandó o no dijo cuánto falta: " + v.t);
  for (let k = 1; k < v.pags.length; k++) { ok((await ver())[0].a[0] === "seguir", "la página " + k + " no ofrece seguir"); await tocar("biex-mision", "seguir"); }
  v = (await ver())[0]; ok(v.k === v.pags.length - 1 && v.a[0] === "leido", "la última página no ofrece «Leído»");
  await p.waitForTimeout(2200); await sw.evaluate(() => { self.__est.red = false; }); await tocar("biex-mision", "leido"); v = (await ver())[0];
  ok(/^Sin conexión/.test(v.t) && v.a[0] === "leido", "sin red se perdió el aviso: " + v.t); await sw.evaluate(() => { self.__est.red = true; });
  await tocar("biex-mision", "leido"); v = (await ver())[0];
  ok(/^Leído: /.test(v.t) && /120 de experiencia/.test(v.b) && v.a[0] === "otro", "no confirmó lo leído: " + JSON.stringify(v));
  await tocar("biex-mision", "otro"); v = (await ver())[0]; ok(v.k === 0 && /^11 /.test(v.pags[0]), "«Seguir leyendo» no trajo el tramo siguiente");
  // 3) 2 a la vista
  await empuje({ title: "Alguien pidió recuperar tu cuenta", body: "x", tag: "biex-recuperar" });
  for (const t of ["biex-cosecha-llena", "biex-coloso", "biex-sala-AAAA"]) { await empuje({ title: t, body: "x", tag: t }); await p.waitForTimeout(30); }
  v = (await ver()).map((x) => x.tag).sort(); ok(v.join() === "biex-recuperar,biex-sala-AAAA", "a la vista: " + v.join(", ") + " (debían ser 2: el de la cuenta y el más nuevo)");
  // 4) sin el texto
  await empuje(Object.assign({}, carga, { lee: Object.assign({}, carga.lee, { lc: "XXX.1" }) })); v = (await ver()).find((x) => x.tag === "biex-mision");
  ok(v && v.t === carga.title && !v.a.length && /página/.test(v.b), "sin el texto no quedó un aviso que abra la página: " + JSON.stringify(v)); ok((await ver()).length <= 2, "quedaron más de 2 avisos");
  await b.close();
  if (fallos.length) { for (const f of fallos) console.log("✗ " + f); console.log("✗ avisos con versos: " + fallos.length + " fallos"); process.exit(1); }
  console.log("✓ avisos con versos: el texto de " + n + " versos igual al de la Lectura; se leen por páginas y «Leído» espera su tiempo; como mucho 2 a la vista");
})().catch((e) => { console.log("✗ avisos con versos: " + e.message.split("\n")[0]); process.exit(1); });
