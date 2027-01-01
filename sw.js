/* BiEx · trabajador de servicio (service worker) para leer sin conexión.
   Estrategia: con conexión, todo se pide a la red (siempre lo más reciente) y se guarda una copia; sin conexión,
   se sirve la última copia guardada. Las copias se guardan con una clave que no depende de la versión publicada
   (sin «@commit» ni «?v=»), así una actualización no deja sin lectura a quien está desconectado.
   Cada copia lleva su huella (cabecera x-biex-h: los 10 primeros caracteres del SHA-1 de su contenido, la misma que
   wix/sellar.py anota en datos/archivos.json): así se sabe qué cambió en una publicación nueva y solo eso se baja.
   La copia se actualiza sola: el lector compara y baja lo cambiado al abrirse y al volver tras una hora («comparar»);
   y, si el navegador lo concede a la app instalada, también en segundo plano (periodicsync «biex-actualizar»). */
"use strict";
const CACHE = "biex-v1";
const FUENTES = "biex-fuentes-v1";
// De dónde carga el lector sus archivos: el mismo sitio, jsDelivr fijado a un commit, githack o GitHub Pages
const BASES = [
  /^https:\/\/cdn\.jsdelivr\.net\/gh\/[^/]+\/biex-lector@[^/]+\//,
  /^https:\/\/rawcdn\.githack\.com\/[^/]+\/biex-lector\/[^/]+\//,
  /^https:\/\/raw\.githack\.com\/[^/]+\/biex-lector\/[^/]+\//,
  /^https:\/\/[^/]+\.github\.io\/biex-lector\//,
];
const ALCANCE = new URL(self.registration.scope);
// Clave estable: la ruta del archivo dentro del lector (p. ej., «datos/libros/MRK.json»)
function ruta(url) {
  const u = new URL(url);
  if (u.origin === ALCANCE.origin && u.pathname.startsWith(ALCANCE.pathname)) return u.pathname.slice(ALCANCE.pathname.length) || "index.html";
  const s = u.origin + u.pathname;
  for (const re of BASES) { const m = s.match(re); if (m) return s.slice(m[0].length); }
  return null;
}
const claveDe = (r) => new Request(new URL("__copia__/" + r, ALCANCE).href);
const ESTADO = "__estado__.json"; // estado de la copia (no es un archivo del lector)
const esFuenteGoogle = (u) => u.hostname === "fonts.googleapis.com" || u.hostname === "fonts.gstatic.com";
const esVoz = (r) => /^voz\/.+\.(mp4|ogg)$/.test(r);
// Pistas del sonido ambiente (BiEx, 7-dic-2026: que prácticamente no gasten datos): la copia primero (una vez guardada, no vuelve a
// bajarse) y, con datos móviles o «Ahorro de datos», la puesta al día automática no las baja (solo con Wi-Fi)
const esAudioAmb = (r) => /^datos\/audio\/.+\.(mp3|ogg|opus|webm|m4a)$/.test(r);
const conDatosMoviles = () => { const n = self.navigator && self.navigator.connection; return !!(n && (n.saveData || n.type === "cellular")); };

// ------------------------------------------------------------------ huellas y estado de la copia
const huella = async (buf) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-1", buf)).slice(0, 5), (b) => b.toString(16).padStart(2, "0")).join("");
// gen: publicación aplicada por completo · listaGen y esperados: huellas de la lista más reciente · completa: se pidió
// «Descargar todo» · voz: formato de la narración que reproduce el navegador · base y revisado: última revisión
let EST = null;
async function estado() {
  if (EST) return EST;
  try { const r = await (await caches.open(CACHE)).match(claveDe(ESTADO)); EST = r ? await r.json() : {}; } catch (e) { EST = {}; }
  if (!EST || typeof EST !== "object") EST = {};
  return EST;
}
async function anotar(cambios) {
  const e = Object.assign(await estado(), cambios);
  await (await caches.open(CACHE)).put(claveDe(ESTADO), new Response(JSON.stringify(e), { headers: { "content-type": "application/json" } }));
  return e;
}
// La lista más reciente (por su fecha) fija las huellas vigentes; una lista anterior no la reemplaza
async function vigentes(L) {
  const e = await estado();
  if (!L || !Array.isArray(L.archivos) || !L.gen || e.listaGen === L.gen) return e;
  if (e.fecha && L.fecha && L.fecha < e.fecha) return e;
  return anotar({ listaGen: L.gen, fecha: L.fecha || e.fecha || "", esperados: Object.fromEntries(L.archivos.filter((a) => a[2]).map((a) => [a[0], a[2]])) });
}
// Guarda una copia con su huella. No pisa la versión vigente con otra anterior (p. ej., la que pide una página
// que quedó abierta desde antes de una publicación nueva).
async function guardar(c, r, resp) {
  const buf = await resp.arrayBuffer();
  const h = await huella(buf);
  const clave = claveDe(r);
  const esp = ((await estado()).esperados || {})[r];
  if (esp && h !== esp) { const ant = await c.match(clave); if (ant && ant.headers.get("x-biex-h") === esp) return esp; }
  const cab = { "x-biex-h": h };
  const tipo = resp.headers.get("content-type"); if (tipo) cab["content-type"] = tipo;
  await c.put(clave, new Response(buf, { status: 200, headers: cab }));
  return h;
}
async function enTandas(lista, n, fn) {
  const out = new Array(lista.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, lista.length) }, async () => { while (i < lista.length) { const k = i++; out[k] = await fn(lista[k], k); } }));
  return out;
}
// Qué hay que (volver a) bajar de una lista [ruta, bytes, huella]: lo guardado con otra huella y, si la copia es
// completa, lo que nunca se guardó (de la narración, solo el formato elegido). Las copias de antes de las huellas
// se miden aquí mismo, sin volver a bajarlas.
async function comparar(lista, completa, voz, auto) {
  const c = await caches.open(CACHE);
  const sinAudio = (auto || !completa) && conDatosMoviles();
  const res = await enTandas(lista, 8, async ([r, b, h]) => {
    if (sinAudio && esAudioAmb(r)) return null;
    const m = await c.match(claveDe(r));
    // una pista de ambiente que nunca se guardó no la baja la puesta al día automática (no sabe qué formato reproduce el
    // navegador, Opus o MP3): se guarda al oírla, al adelantarla la página con Wi-Fi o con «Descargar todo»
    if (!m) return completa && !(auto && esAudioAmb(r)) && (!esVoz(r) || (voz && r.endsWith("." + voz))) ? { r } : null;
    let hm = m.headers.get("x-biex-h");
    if (!hm) { try { hm = await guardar(c, r, m); } catch (e) { hm = ""; } }
    return h && hm !== h ? { r, cambia: true } : { r, b: b || 0, ok: true };
  });
  const faltan = []; let hay = 0, guardados = 0, cambian = 0;
  for (const x of res) {
    if (!x) continue;
    if (x.ok) { hay += x.b; guardados++; } else { faltan.push(x.r); if (x.cambia) { cambian++; guardados++; } }
  }
  return { faltan, cambian, hay, guardados };
}

// ------------------------------------------------------------------ actualización en segundo plano
// Publicación vigente: la página de inicio del sitio dice de dónde carga el lector (BIEX_BASES); si no, de aquí mismo
function basesDe(html) {
  let b = [];
  const m = /BIEX_BASES\s*=\s*(\[[^\]]*\])/.exec(html);
  try { if (m) b = JSON.parse(m[1]).filter((u) => typeof u === "string" && /^https:\/\/[^\s"'<>]+\/$/.test(u)); } catch (e) { b = []; }
  return b.length ? b : [ALCANCE.href];
}
let refrescando = null;
function refrescar() {
  if (refrescando) return refrescando;
  refrescando = (async () => {
    const con = self.navigator && self.navigator.connection;
    if (con && con.saveData) return { omitido: "ahorro de datos" };
    const e = await estado();
    const c = await caches.open(CACHE);
    if (!e.completa && (await c.keys()).length < 2) return { omitido: "sin copia" };
    const pag = await fetch(new Request(ALCANCE.href, { cache: "no-store", credentials: "same-origin" }));
    if (!pag.ok) throw new Error("inicio " + pag.status);
    const html = await pag.text();
    let L = null, base = null;
    for (const b of basesDe(html)) {
      try { const x = await fetch(new Request(b + "datos/archivos.json", { mode: "cors", credentials: "omit", cache: "no-store" })); if (x.ok) { L = await x.json(); base = b; break; } } catch (er) { /* la siguiente */ }
    }
    if (!L || !Array.isArray(L.archivos)) throw new Error("sin lista de archivos");
    await vigentes(L);
    const cmp = await comparar(L.archivos, !!e.completa, e.voz, true);
    let fallos = 0;
    await enTandas(cmp.faltan, 4, async (r) => {
      try { const x = await fetch(new Request(base + r, { mode: "cors", credentials: "omit", cache: "no-cache" })); if (!x.ok) throw new Error(x.status); await guardar(c, r, x); }
      catch (er) { fallos++; }
    });
    const fin = { revisado: Date.now(), base };
    if (!fallos) {
      fin.gen = L.gen;
      // la página de inicio nueva, al final: sin conexión se abre ya la versión que quedó completa
      await guardar(c, "index.html", new Response(html, { headers: { "content-type": pag.headers.get("content-type") || "text/html; charset=utf-8" } }));
    }
    await anotar(fin);
    const aviso = { biex: "copia", bajados: cmp.faltan.length - fallos, fallos, gen: L.gen };
    for (const cl of await self.clients.matchAll({ type: "window" })) cl.postMessage(aviso);
    return aviso;
  })().finally(() => { refrescando = null; });
  return refrescando;
}

// ------------------------------------------------------------------ ciclo de vida y peticiones
self.addEventListener("install", () => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("biex-") && k !== CACHE && k !== FUENTES) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Red primero, con plazo (BiEx, 11-nov-2026: tras un rato largo sin usarla, la app no respondía ni dejaba recargar). Con la
// conexión a medias (la red del teléfono despertando, un wifi sin salida) una petición puede quedarse colgada minutos y,
// con ella, la página y el gesto de recargar. Si hay copia guardada, la red tiene un plazo: pasado ese plazo se responde con
// la copia y la respuesta de la red, cuando llegue, se guarda igual para la próxima vez. Sin copia, se espera a la red.
// (21-nov-2026: «al volver tras un rato se recarga y se pierde tiempo») con la red lenta, la copia guardada entra antes; la red sigue y pone al día la copia
const PLAZO_NAV = 1500, PLAZO_RED = 2200;
async function redPrimero(e, req, r, esNavegacion) {
  const c = await caches.open(CACHE);
  // los archivos de otros sitios se piden con CORS para poder guardarlos completos (no opacos)
  const pedido = req.mode === "navigate" || new URL(req.url).origin === self.location.origin ? req : new Request(req.url, { mode: "cors", credentials: "omit", headers: req.headers.get("Range") ? {} : undefined });
  let paraGuardar = null, reloj = 0;
  const red = fetch(pedido).then((resp) => {
    if (resp && resp.ok && resp.status === 200 && (resp.type === "basic" || resp.type === "cors" || resp.type === "default")) paraGuardar = resp.clone();
    return resp;
  });
  e.waitUntil(red.then(() => paraGuardar && guardar(c, r, paraGuardar)).catch(() => {}));
  const guardada = async () => (await c.match(claveDe(r))) || (esNavegacion ? await c.match(claveDe("index.html")) : null) || null;
  try {
    const tarde = new Promise((ok) => { reloj = setTimeout(ok, esNavegacion ? PLAZO_NAV : PLAZO_RED, null); });
    const resp = await Promise.race([red, tarde]);
    if (resp) return resp;
    return (await guardada()) || (await red); // la red tarda: la copia si la hay; si no, se sigue esperando a la red
  } catch (err) {
    const copia = await guardada();
    if (copia) return copia;
    throw err;
  } finally { clearTimeout(reloj); }
}

// La pista de ambiente que ya se oyó una vez sale de la copia, sin red (si cambia en una publicación, la puesta al día de la copia la
// renueva por su huella); la primera vez, de la red, y se guarda
async function copiaPrimero(e, req, r) {
  try { const m = await (await caches.open(CACHE)).match(claveDe(r)); if (m) return m; } catch (er) { /* a la red */ }
  return redPrimero(e, req, r, false);
}

async function fuentes(req) {
  const c = await caches.open(FUENTES);
  const copia = await c.match(req.url);
  if (copia) return copia;
  const r = await fetch(new Request(req.url, { mode: "cors", credentials: "omit" }));
  if (r.ok) c.put(req.url, r.clone()).catch(() => {});
  return r;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const u = new URL(req.url);
  if (u.protocol !== "https:" && u.hostname !== "localhost") return;
  if (esFuenteGoogle(u)) { e.respondWith(fuentes(req).catch(() => fetch(req))); return; }
  if (u.origin === self.location.origin && u.pathname.startsWith(ALCANCE.pathname + "api/")) return; // el juego: siempre a la red, sin copia
  if (req.mode === "navigate") {
    if (u.origin !== self.location.origin) return;
    // Solo la página del lector (y su dirección con #/…) se guarda como «index.html». Las demás páginas del sitio (las
    // invitaciones /e/…, /escudrina, privacidad) van directo a la red: antes se guardaban encima de la página del lector y,
    // sin conexión, la app instalada podía abrir una de ellas en su lugar.
    const resto = u.pathname.startsWith(ALCANCE.pathname) ? u.pathname.slice(ALCANCE.pathname.length) : null;
    if (resto !== "" && resto !== "index.html") return;
    e.respondWith(redPrimero(e, req, "index.html", true));
    return;
  }
  if (u.searchParams.has("biex-consulta")) return; // consulta de la versión vigente: directo a la red, sin copia
  const r = ruta(req.url);
  if (!r || r.startsWith("__") || r.startsWith("wix/")) return;
  if (esAudioAmb(r) && !req.headers.get("range")) { e.respondWith(copiaPrimero(e, req, r)); return; }
  e.respondWith(redPrimero(e, req, r, false));
});

// El lector pregunta por la copia (estado, qué falta o cambió), anota lo aplicado, pide revisar o borra la copia
self.addEventListener("message", (e) => {
  const d = e.data || {};
  const puerto = e.ports && e.ports[0];
  const responder = (x) => { if (puerto) puerto.postMessage(x); };
  e.waitUntil((async () => {
    if (d.tipo === "estado") {
      const est = await estado();
      const ks = await (await caches.open(CACHE)).keys();
      responder({ gen: est.gen || null, completa: !!est.completa, voz: est.voz || null, revisado: est.revisado || 0, guardados: ks.filter((k) => !k.url.endsWith("/__copia__/" + ESTADO)).length });
    } else if (d.tipo === "comparar" && Array.isArray(d.lista)) {
      await vigentes({ archivos: d.lista, gen: d.gen, fecha: d.fecha });
      responder(await comparar(d.lista, !!d.completa, d.voz));
    } else if (d.tipo === "aplicada") {
      const cambios = { revisado: Date.now() };
      if (d.gen) cambios.gen = d.gen;
      if (d.completa) cambios.completa = true;
      if (d.voz === "ogg" || d.voz === "mp4") cambios.voz = d.voz;
      if (typeof d.base === "string") cambios.base = d.base;
      await anotar(cambios); responder({ ok: true });
    } else if (d.tipo === "refrescar") {
      responder(await refrescar().catch((er) => ({ error: String((er && er.message) || er) })));
    } else if (d.tipo === "guardados") { // lectores anteriores a las huellas
      const ks = await (await caches.open(CACHE)).keys(); const pref = new URL("__copia__/", ALCANCE).href;
      responder({ rutas: ks.map((k) => (k.url.startsWith(pref) ? k.url.slice(pref.length) : null)).filter((x) => x && x !== ESTADO) });
    } else if (d.tipo === "borrar") {
      await caches.delete(CACHE); await caches.delete(FUENTES); EST = null; responder({ ok: true });
    } else if (d.tipo === "widgetDatos") {
      await guardarWidgetDatos(d);
      await actualizarWidget("biex-diario");
      responder({ ok: true });
    } else if (d.tipo === "notifConfig") {
      await guardarNotifConfig(d);
      responder({ ok: true });
    } else if (d.tipo === "notifCupo") { // L45: ¿cabe un aviso más hoy en este aparato? (si cabe, queda contado)
      responder({ ok: await tomarCupoNotif(false) });
    } else if (d.tipo === "notifDevolver") { // el aviso contado no llegó a mostrarse
      await devolverCupoNotif();
      responder({ ok: true });
    } else if (d.tipo === "notifPodar") { // L80: la página mostró un aviso; que no queden más de 2 a la vista
      await podarNotif(String(d.tag || ""));
      responder({ ok: true });
    } else if (d.tipo === "avisoLee" && d.carga) { // L80: «Probar un aviso con versos»
      await mostrarPush(d.carga);
      responder({ ok: true });
    }
  })().catch(() => responder(null)));
});

// ------------------------------------------------------------------ AA12: widget de escritorio (Windows 11 / Edge)
const WIDGET_TAG = "biex-diario";
const WIDGET_DATOS = "__widget__.json";
const WIDGET_FALLBACK = {
  fecha: "BiEx",
  griego: "Ἐν ἀρχῇ ἦν ὁ λόγος,",
  texto: "En iniciación estaba siendo el discurso,",
  ref: "YÔḥānā́n [Juan] 1:1",
  ruta: "#/JHN/1/l/1",
};

async function leerWidgetDatos() {
  try {
    const r = await (await caches.open(CACHE)).match(claveDe(WIDGET_DATOS));
    return r ? await r.json() : null;
  } catch (e) { return null; }
}
async function guardarWidgetDatos(d) {
  const limpio = {
    nivel: Number(d.nivel) || 0,
    rango: String(d.rango || "").slice(0, 40),
    pers: Number(d.pers) || 0,
    hoyV: Number(d.hoyV) || 0,
    apodo: String(d.apodo || "").slice(0, 40),
    t: Date.now(),
  };
  await (await caches.open(CACHE)).put(claveDe(WIDGET_DATOS), new Response(JSON.stringify(limpio), { headers: { "content-type": "application/json" } }));
  return limpio;
}
function glosaSimple(tr) {
  let s = String(tr || "").trim();
  if (!s) return "";
  s = s.replace(/\s*\[[^\]]*\]/g, "").replace(/\s*<[^>]*>/g, "").replace(/[*ᵐᶠⁿᵖ]/g, "").replace(/\s+/g, " ").trim();
  return s;
}
async function obtenerJsonLocal(r) {
  const c = await caches.open(CACHE);
  const loc = await c.match(claveDe(r));
  if (loc) { try { return await loc.json(); } catch (e) { /* reintentar red */ } }
  try {
    const resp = await fetch(new Request(new URL(r, ALCANCE).href, { credentials: "same-origin" }));
    if (resp && resp.ok) {
      await guardar(c, r, resp.clone());
      return await resp.json();
    }
  } catch (e) { /* sin red */ }
  return null;
}
async function versoDelDia() {
  const lista = await obtenerJsonLocal("datos/destacados.json");
  const hoy = new Date();
  const fecha = hoy.toLocaleDateString("es", { day: "numeric", month: "short" });
  if (!Array.isArray(lista) || !lista.length) return Object.assign({}, WIDGET_FALLBACK, { fecha });
  const dia = Math.floor(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate()) / 864e5);
  const item = lista[Math.abs(dia) % lista.length] || lista[0];
  const ps = Array.isArray(item.p) ? item.p : [];
  const griego = ps.map((w) => String(w.g || "") + String(w.pu || "").replace(/¶/g, "")).join(" ").trim() || WIDGET_FALLBACK.griego;
  const texto = ps.map((w) => glosaSimple(w.lo || w.tr) + String(w.pu || "").replace(/¶/g, "")).filter(Boolean).join(" ").trim() || WIDGET_FALLBACK.texto;
  const nom = item.t ? item.t + (item.n ? " [" + item.n + "]" : "") : (item.n || item.c || "");
  const ref = nom + " " + item.cap + ":" + item.v;
  return { fecha, griego, texto, ref, ruta: "#/" + item.c + "/" + item.cap + "/l/" + item.v };
}
async function actualizarWidget(tag) {
  if (!self.widgets || !self.widgets.updateByTag) return;
  const t = tag || WIDGET_TAG;
  try {
    const tplObj = await obtenerJsonLocal("widgets/verso-dia.json");
    if (!tplObj) return;
    const v = await versoDelDia();
    const yo = await leerWidgetDatos();
    const estado = yo && yo.nivel
      ? "Nivel " + yo.nivel + (yo.rango ? " · " + yo.rango : "") + (yo.apodo ? " (" + yo.apodo + ")" : "")
      : "Escudriña · Estudio diario";
    const sub = yo && yo.nivel
      ? (yo.pers ? "Perseverancia: " + yo.pers + (yo.pers === 1 ? " día" : " días") : "Sigue tu lectura diaria") + (yo.hoyV ? " · Hoy: " + yo.hoyV + (yo.hoyV === 1 ? " verso" : " versos") : "")
      : "Toca abajo para leer este pasaje y continuar tu avance.";
    const datos = Object.assign({}, v, { estado, sub });
    await self.widgets.updateByTag(t, { template: JSON.stringify(tplObj), data: JSON.stringify(datos) });
  } catch (e) { /* widget no instalado o sin soporte */ }
}
self.addEventListener("widgetinstall", (e) => { e.waitUntil(actualizarWidget(e.widget && e.widget.definition && e.widget.definition.tag)); });
self.addEventListener("widgetresume", (e) => { e.waitUntil(actualizarWidget(e.widget && e.widget.definition && e.widget.definition.tag)); });
self.addEventListener("widgetuninstall", () => {});
self.addEventListener("widgetclick", (e) => {
  e.waitUntil((async () => {
    const act = e.action || "";
    const data = (e.data && typeof e.data === "object") ? e.data : {};
    if (act === "actualizar") { await actualizarWidget(WIDGET_TAG); return; }
    let rutaIr = typeof data.ruta === "string" && /^#\/[A-Za-z0-9/_-]{1,80}$/.test(data.ruta) ? data.ruta : "";
    if (!rutaIr) rutaIr = act === "abrir-escudrina" ? "#/escudrina" : (await versoDelDia()).ruta;
    const url = new URL("./" + rutaIr, ALCANCE).href;
    const cls = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const cl of cls) {
      if (cl.url.startsWith(ALCANCE.href) && "focus" in cl) {
        try { await cl.navigate(url); } catch (er) { /* mantener pestaña */ }
        await cl.focus();
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(url);
  })());
});

// ------------------------------------------------------------------ PR #14 · Notificaciones nativas (app instalada / navegador)
const NOTIF_DATOS = "__notif__.json";
async function leerNotifConfig() {
  try {
    const r = await (await caches.open(CACHE)).match(claveDe(NOTIF_DATOS));
    return r ? await r.json() : null;
  } catch (e) { return null; }
}
async function escribirNotifConfig(cfg) {
  await (await caches.open(CACHE)).put(claveDe(NOTIF_DATOS), new Response(JSON.stringify(cfg), { headers: { "content-type": "application/json" } }));
}
// L45 (BiEx, 15-dic-2026, «haz el tope de 2»): los avisos que salen del propio aparato (la cosecha, la sala, el evento en vivo y la
// lectura de hoy) son como mucho 2 al día por aparato, contados hasta su medianoche; mientras la lectura de hoy no haya salido, los
// demás le dejan el último lugar. Los avisos del servidor tienen su propio tope (biex-juego). Todo lo que escribe este registro pasa
// por una cola, para que dos pestañas no tomen el mismo lugar ni se borren la cuenta.
const NOTIF_TOPE_DIA = 2;
const diaLocal = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
let colaNotif = Promise.resolve();
const enColaNotif = (f) => { const p = colaNotif.then(f, f); colaNotif = p.catch(() => {}); return p; };
// L80: con los avisos de misiones encendidos (llegan del servidor, con los versos para leer), la lectura de hoy no se repite desde aquí
const conMisiones = (cfg) => !!(cfg && cfg.misiones && cfg.push);
async function lecturaPendiente(cfg, hoy) {
  if (!cfg || !cfg.on || !cfg.lectura || cfg.ultDia === hoy || conMisiones(cfg)) return false;
  try {
    const ps = self.registration && self.registration.periodicSync;
    return !!ps && (await ps.getTags()).includes("biex-actualizar");
  } catch (e) { return false; }
}
function tomarCupoNotif(lectura) {
  return enColaNotif(async () => {
    const cfg = (await leerNotifConfig()) || {};
    const hoy = diaLocal();
    const n = cfg.loc && cfg.loc.d === hoy ? cfg.loc.n | 0 : 0;
    const reservado = !lectura && (await lecturaPendiente(cfg, hoy)) ? 1 : 0;
    if (n + reservado >= NOTIF_TOPE_DIA) return false;
    await escribirNotifConfig(Object.assign(cfg, { loc: { d: hoy, n: n + 1 } }));
    return true;
  });
}
function devolverCupoNotif() {
  return enColaNotif(async () => {
    const cfg = await leerNotifConfig();
    if (!cfg || !cfg.loc || cfg.loc.d !== diaLocal() || !(cfg.loc.n > 0)) return;
    cfg.loc.n -= 1;
    await escribirNotifConfig(cfg);
  });
}
function guardarNotifConfig(d) {
  return enColaNotif(async () => {
    const cur = (await leerNotifConfig()) || {};
    const limpio = {
      on: !!d.on,
      coloso: d.coloso !== false,
      lectura: d.lectura !== false,
      cosecha: d.cosecha !== false,
      misiones: d.misiones !== false,
      push: !!d.push,
      ultDia: cur.ultDia || "",
      loc: cur.loc || null,
      t: Date.now(),
    };
    await escribirNotifConfig(limpio);
    return limpio;
  });
}
async function abrirRutaCliente(rutaDestino) {
  const rutaOk = typeof rutaDestino === "string" && /^#\/[A-Za-z0-9/_?.=&-]{0,120}$/.test(rutaDestino) ? rutaDestino : "#/";
  const url = new URL("./" + rutaOk, ALCANCE).href;
  const cls = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const cl of cls) {
    if (cl.url.startsWith(ALCANCE.href) && "focus" in cl) {
      try { await cl.navigate(url); } catch (er) { /* mantener pestaña */ }
      await cl.focus();
      return;
    }
  }
  if (self.clients.openWindow) await self.clients.openWindow(url);
}
async function revisarNotifSegundoPlano() {
  if (!self.registration || !self.registration.showNotification) return;
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const cfg = await leerNotifConfig();
  if (!cfg || !cfg.on) return;
  const hoy = diaLocal();
  if (cfg.ultDia === hoy || !cfg.lectura || conMisiones(cfg)) return;
  if (!(await tomarCupoNotif(true))) return;
  let v = null;
  try { v = await versoDelDia(); } catch (e) { v = null; }
  const icono = new URL("icono/icon-192.png", ALCANCE).href;
  const titulo = "BiEx · Tu lectura de hoy";
  const cuerpo = v && v.texto ? "«" + v.texto.slice(0, 110) + "» — " + v.ref : "Continúa tu lectura diaria en Biblia Exacta.";
  const rutaIr = (v && v.ruta) || "#/seguir";
  try {
    await mostrarNotif(titulo, {
      body: cuerpo,
      icon: icono,
      badge: icono,
      tag: "biex-dia-" + hoy,
      renotify: false,
      data: { ruta: rutaIr },
    });
  } catch (e) { await devolverCupoNotif(); throw e; }
  await enColaNotif(async () => { await escribirNotifConfig(Object.assign((await leerNotifConfig()) || cfg, { ultDia: hoy })); });
}
// L80 (BiEx, 23-dic-2026: «deben aparecer máximo 2 notificaciones activas enviadas al dispositivo del usuario»): todo aviso pasa por aquí.
// Tras mostrarlo, si hay más de 2 a la vista se cierran los más antiguos; los de la cuenta (alguien pidió recuperarla) se cierran al final
const NOTIF_ACTIVAS = 2;
const DE_CUENTA = /^biex-(recuperar|respuesta)/;
async function podarNotif(tag) {
  if (!self.registration.getNotifications) return;
  const hay = await self.registration.getNotifications();
  let sobran = hay.length - NOTIF_ACTIVAS; if (sobran <= 0) return;
  const edad = (n) => (n.data && Number(n.data.t)) || n.timestamp || 0;
  const orden = hay.filter((n) => n.tag !== tag).sort((a, b) => (DE_CUENTA.test(a.tag) - DE_CUENTA.test(b.tag)) || edad(a) - edad(b));
  for (const n of orden) { if (sobran-- <= 0) break; n.close(); }
}
async function mostrarNotif(titulo, op) {
  const o = Object.assign({}, op, { data: Object.assign({}, op.data, { t: Date.now() }) });
  await self.registration.showNotification(titulo, o);
  await podarNotif(o.tag || "").catch(() => {});
}

// ------------------------------------------------------------------ L80 · leer unos versos dentro del aviso
// BiEx, 23-dic-2026: «notificaciones que en ellas mismas por ejemplo vayan X cantidad de versos bíblicos y que se puedan leer desde esa
// notificación y desde esa misma notificación marcar si se leyó pero habilitando el marcado únicamente si pasan los segundos de seguro».
// El aviso trae el tramo (capítulo y versos), su tiempo de seguridad y una ficha firmada de un solo uso; el texto sale de la copia del
// lector. «Leer aquí» abre el texto en el mismo aviso y ahí empieza el reloj (también en el servidor, que es quien decide); un texto largo
// va por páginas, porque el teléfono recorta los avisos largos. Donde los avisos no llevan botones (iPhone, iPad, Firefox), tocarlo abre
// esos versos en la página.
const PAG_AVISO = 300;
const conBotones = () => typeof Notification !== "undefined" && (Notification.maxActions | 0) >= 2;
const ICONO_AVISO = () => new URL("icono/icon-192.png", ALCANCE).href;
// El texto de la Lectura de un verso con «solo la palabra base»: las mismas reglas que rasgos() y oculto() de app.js (sin las ampliaciones
// entre corchetes, salvo el significado de un nombre en su primera aparición, ni las marcas voladas). avisos_lectura.js compara los dos
// en todos los versos
const VOLADA_AVISO = /(?![ʾʿʼᵃᵉᵒᵘ])[ʰ-˿ᴬ-ᶿ⁰-₟]/; // ʾ, ʿ, ʼ y las vocales breves (ᵉ…) son letras de los nombres, no marcas
function textoAviso(V) {
  const t = String((V.o || V.t) || ""), n = t.length, fuera = new Uint8Array(n), sig = new Uint8Array(n);
  for (const [a, z] of (V.o ? V.os : V.s) || []) for (let i = a; i < z && i < n; i++) sig[i] = 1;
  if (!V.g || (V.a && V.o)) { // negritas y cursivas de la redacción: fuera solo sus asteriscos
    let t2 = t;
    for (const m of t.matchAll(/\*\*(?=\S)([^*]+?)(?<=\S)\*\*/g)) {
      const k = m.index, z = k + m[0].length; fuera[k] = fuera[k + 1] = fuera[z - 2] = fuera[z - 1] = 1;
      t2 = t2.slice(0, k) + "\u0000\u0000" + t2.slice(k + 2, z - 2) + "\u0000\u0000" + t2.slice(z);
    }
    for (const m of t2.matchAll(/(^|[\s«“‘(\[])\*(?=[^\s*])([^*]+?)(?<=[^\s*])\*(?=$|[\s»”’).,;:!?\]])/g)) { fuera[m.index + m[1].length] = 1; fuera[m.index + m[0].length - 1] = 1; }
  }
  const pila = [];
  for (let i = 0; i < n; i++) {
    if (t[i] === "⟪") { const z = t.indexOf("⟫", i); if (z > 0) { i = z; continue; } }
    if (t[i] === "[") pila.push(i);
    else if (t[i] === "]" && pila.length) { let a = pila.pop(); if (a > 0 && t[a - 1] === " ") a--; for (let k = a; k <= i; k++) if (!sig[k]) fuera[k] = 1; }
  }
  let r = "";
  for (let i = 0; i < n; i++) {
    if (t[i] === "⟪") { const z = t.indexOf("⟫", i); if (z > 0) { if (!fuera[i]) r += t.slice(i + 1, z); i = z; continue; } }
    if (fuera[i] || VOLADA_AVISO.test(t[i]) || t[i] === "*") continue;
    r += t[i];
  }
  return r.replace(/[⟪⟫]/g, "").replace(/\s+/g, " ").trim();
}
// páginas de hasta PAG_AVISO letras, cortadas entre versos o, en un verso largo, entre palabras
function paginasAviso(versos) {
  const pags = []; let p = "";
  const cerrar = () => { if (p) pags.push(p); p = ""; };
  for (const [v, txt] of versos) {
    let x = v + " " + txt;
    if (p && p.length + 1 + x.length > PAG_AVISO) cerrar();
    while (x.length > PAG_AVISO) { let k = x.lastIndexOf(" ", PAG_AVISO - 2); if (k < 80) k = PAG_AVISO - 2; pags.push(x.slice(0, k) + " …"); x = "… " + x.slice(k + 1); }
    p = p ? p + "\n" + x : x;
  }
  cerrar(); return pags;
}
// el libro, de la copia si es la vigente; si no, de la red (y sin red, la copia que haya)
async function libroAviso(lib) {
  const r = "datos/libros/" + lib + ".json", c = await caches.open(CACHE), m = await c.match(claveDe(r)), esp = ((await estado()).esperados || {})[r];
  if (m && esp && m.headers.get("x-biex-h") === esp) return m.json();
  try {
    let reloj = 0; const tarde = new Promise((ok) => { reloj = setTimeout(ok, 8000, null); });
    const resp = await Promise.race([fetch(new Request(new URL(r, ALCANCE).href, { credentials: "same-origin", cache: "no-cache" })), tarde]).finally(() => clearTimeout(reloj));
    if (resp && resp.ok) { const copia = resp.clone(); await guardar(c, r, resp); return await copia.json(); }
  } catch (e) { /* sin red */ }
  if (m) return m.json();
  throw new Error("sin libro");
}
async function prepararLee(d) {
  const x = d.lee, m = /^([1-3A-Z]{3})\.(\d{1,3})$/.exec(String(x.lc || "")), a = Number(x.vs && x.vs[0]), b = Number(x.vs && x.vs[1]);
  if (!m || !(a > 0) || !(b >= a) || b - a > 11 || typeof x.f !== "string") throw new Error("tramo");
  const lib = await libroAviso(m[1]), cap = (lib.caps && lib.caps[m[2]]) || [], vs = cap.filter((v) => v.v >= a && v.v <= b).map((v) => [v.v, textoAviso(v)]).filter((v) => v[1]);
  if (!vs.length) throw new Error("sin texto");
  return { tipo: "lee", f: x.f, seg: Math.max(1, Number(x.seg) || 1), m: String(x.m || "").slice(0, 60), ref: (lib.t || lib.n || m[1]) + " " + m[2] + ":" + (b > a ? a + "–" + b : a), n: vs.length, pags: paginasAviso(vs), k: -1, t0: 0,
    titulo: String(d.title || "Tu misión de hoy").slice(0, 90), ruta: "#/" + m[1] + "/" + m[2] + "/l/" + a, tag: String(d.tag || "biex-mision").slice(0, 64) };
}
function mostrarLee(d, dice) {
  const ini = d.k < 0, ult = d.k >= d.pags.length - 1, base = { icon: ICONO_AVISO(), badge: ICONO_AVISO(), tag: d.tag, data: d };
  if (ini) {
    const muestra = d.pags[0].length > 150 ? d.pags[0].slice(0, d.pags[0].lastIndexOf(" ", 150)) + " …" : d.pags[0];
    return mostrarNotif(d.titulo, Object.assign(base, { body: d.ref + " · unos " + d.seg + " s\n" + muestra, renotify: true }, conBotones() ? { actions: [{ action: "leer", title: "Leer aquí" }, { action: "abrir", title: "Abrir en la página" }] } : null));
  }
  return mostrarNotif(dice || d.ref + (d.pags.length > 1 ? " · " + (d.k + 1) + " de " + d.pags.length : ""), Object.assign(base, { body: d.pags[d.k], silent: true, requireInteraction: true,
    actions: [ult ? { action: "leido", title: "Leído" } : { action: "seguir", title: "Seguir (" + (d.k + 2) + " de " + d.pags.length + ")" }, { action: "abrir", title: "Abrir en la página" }] }));
}
async function pedirJuego(ruta, cuerpo) {
  try {
    const r = await fetch(new URL("api/juego" + ruta, ALCANCE).href, { method: "POST", headers: { "content-type": "application/json" }, credentials: "omit", body: JSON.stringify(cuerpo) });
    return await r.json();
  } catch (e) { return null; }
}
const segundos = (n) => (n === 1 ? "Falta 1 segundo" : "Faltan " + n + " segundos");
async function accionLee(d, accion) {
  if (accion === "otro" && d.sigue) { d = await prepararLee({ lee: d.sigue, tag: d.tag }); accion = "leer"; }
  if (accion === "leer") {
    d = Object.assign({}, d, { k: 0, t0: Date.now() });
    await mostrarLee(d); await pedirJuego("/aviso/abrir", { f: d.f }); return;
  }
  if (accion === "seguir") { await mostrarLee(Object.assign({}, d, { k: Math.min(d.pags.length - 1, d.k + 1) })); return; }
  // «Leído»: aquí se mira el reloj del aviso, para decirlo sin esperar a la red; quien decide es el servidor, con el suyo
  let falta = Math.ceil(d.seg - (Date.now() - d.t0) / 1000);
  if (falta > 0) { await mostrarLee(d, segundos(falta) + " para marcarlo"); return; }
  const r = await pedirJuego("/aviso/leido", { f: d.f });
  if (!r) { await mostrarLee(d, "Sin conexión: toca «Leído» otra vez al volver"); return; }
  if (r.error === "pronto") { falta = Math.max(1, r.falta | 0); await mostrarLee(Object.assign({}, d, { t0: Date.now() - (d.seg - falta) * 1000 }), segundos(falta) + " para marcarlo"); return; }
  const base = { icon: ICONO_AVISO(), badge: ICONO_AVISO(), tag: d.tag, silent: true };
  if (r.error === "ritmo") { await mostrarLee(d, "Aún no se puede marcar: espera un momento"); return; }
  if (r.error || !r.ok) { await mostrarNotif(r.error === "usada" ? "Ya estaba marcado" : "Este aviso ya venció", Object.assign(base, { body: d.ref + " · Ábrelo en la página para seguir leyendo.", data: { ruta: d.ruta } })); return; }
  const que = [r.xp ? "+" + r.xp + " de experiencia" : "", r.dia ? "Completaste las misiones de hoy" : r.cumplidas ? (r.cumplidas === 1 ? "Misión cumplida" : r.cumplidas + " misiones cumplidas") : "", !r.dia && r.avance ? "Sigue: " + r.avance : ""].filter(Boolean).join(" · ");
  await mostrarNotif("Leído: " + d.ref, Object.assign(base, { body: que || "Queda en tu avance.", data: { tipo: "leido", sigue: r.sigue || null, ruta: "#/escudrina", tag: d.tag },
    actions: [...(r.sigue ? [{ action: "otro", title: "Seguir leyendo" }] : []), { action: "abrir", title: "Ver mis misiones" }] }));
  for (const cl of await self.clients.matchAll({ type: "window" })) cl.postMessage({ biex: "avisoLeido" });
}

// PR #16 · Web Push real en segundo plano (muestra avisos de El Coloso o salas incluso con la app cerrada)
async function mostrarPush(d) {
  if (d.lee) { try { await mostrarLee(await prepararLee(d)); return; } catch (e) { /* sin el texto: el aviso de siempre, que abre esos versos */ } }
  const titulo = typeof d.title === "string" && d.title.trim() ? d.title.trim().slice(0, 90) : "Biblia Exacta";
  const cuerpo = d.lee ? "Tócalo para leerlos en la página." : typeof d.body === "string" && d.body.trim() ? d.body.trim().slice(0, 220) : "Tienes una novedad en Biblia Exacta.";
  const rutaRaw = typeof d.ruta === "string" ? d.ruta : (typeof d.url === "string" ? d.url : "#/");
  const rutaOk = /^#\/[A-Za-z0-9/_?.=&-]{0,120}$/.test(rutaRaw) ? rutaRaw : "#/escudrina";
  const tag = typeof d.tag === "string" && d.tag.trim() ? d.tag.trim().slice(0, 64) : "biex-push";
  await mostrarNotif(titulo, { body: cuerpo, icon: ICONO_AVISO(), badge: ICONO_AVISO(), tag, renotify: !!d.renotify, data: { ruta: rutaOk } });
}
self.addEventListener("push", (e) => {
  if (!self.registration || !self.registration.showNotification) return;
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch (err) {
    try { d = { body: e.data ? e.data.text() : "" }; } catch (er2) { d = {}; }
  }
  e.waitUntil(mostrarPush(d && typeof d === "object" ? d : {}).catch(() => {}));
});

self.addEventListener("notificationclick", (e) => {
  const data = (e.notification && e.notification.data && typeof e.notification.data === "object") ? e.notification.data : {};
  // los botones de lectura cambian el mismo aviso (misma etiqueta): no se cierra ni se abre la página
  if ((data.tipo === "lee" && /^(leer|seguir|leido)$/.test(e.action)) || (data.tipo === "leido" && e.action === "otro")) {
    e.waitUntil(accionLee(data, e.action).catch(() => abrirRutaCliente(data.ruta || "#/")));
    return;
  }
  e.notification.close();
  e.waitUntil(abrirRutaCliente(data.ruta || "#/"));
});

// Actualización en segundo plano (Chrome/Edge la concede a la app instalada; como mucho, una vez al día)
self.addEventListener("periodicsync", (e) => {
  if (e.tag === "biex-actualizar") e.waitUntil(Promise.all([refrescar().catch(() => {}), actualizarWidget(WIDGET_TAG), revisarNotifSegundoPlano().catch(() => {})]));
});
