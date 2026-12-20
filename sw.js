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
// L44, solo para una copia antigua conocida que no se pudo actualizar.
// Generar la tabla tras sellar. Sin tabla o si algo difiere se conserva la respuesta original.
const RELEVO = {"app.js":["c3921f5c0a","490f66195c91ca18e765559051d1fabe6104851449a6d52013139c7057d379c3","a56fbaf749","be23b1d6106338eb950a03dfa4c00f15917966ae7c90e86b75708dbcb23c21b9",[[89863,89956,"        btnS.setAttribute(\"href\", enlaceUltimo(u));\n        const et = $(\".seg-modo\", btnS);\n        if (et) et.textContent = (u.m || u.modo) === \"a\" ? \"Seguir en Análisis\" : \"Seguir leyendo\";\n"],[93428,93428,"  // Una pantalla de espera o de error no es una nueva posición de lectura.\n  const faltaCapitulo = (h) => /^#\\/[1-3A-Z]{3}\\/\\d+/.test(h) && !document.querySelector(\"#vista .vl, #vista .vs, #vista .av\");\n"],[93726,93726,"    if (!a && faltaCapitulo(hh)) return;\n"],[94682,94682,"  function enlaceUltimo(u) {\n    const modo = (u.m || u.modo) === \"a\" ? \"/a\" : (u.v ? \"/l\" : \"\");\n    return \"#/\" + u.c + \"/\" + u.cap + modo + (u.v ? \"/\" + u.v : \"\");\n  }\n"],[94820,94820,"    if (faltaCapitulo(location.hash)) return;\n"],[95903,95989,"      if (V.a && V.a.v != null) RP.anclaSig = V.a; else if (Number.isFinite(V.y) && V.y >= 0) RP.forzar = V.y;\n"],[119965,120218,"    if (max >= y - 2) {\n      clearTimeout(RP.ts);\n      RP.ts = setTimeout(() => {\n        const a = RP.ancla;\n        // Al reanudar, una fuente tardía puede cambiar las alturas tras 650 ms de quietud.\n        // Se conserva el límite de cinco segundos y se abandona si ya se movió la persona.\n        if (a && a === RP.anclaArranque && document.fonts && document.fonts.status === \"loading\") {\n          document.fonts.ready.then(() => { if (RP.ancla === a && RP.objetivo != null) intentarRestaurar(); });\n          return;\n        }\n        if (a) { const yb = yDeAncla(a); if (yb != null) saltarA(yb); terminarRestauracion(); }\n        else if (RP.objetivo === y) { saltarA(y); terminarRestauracion(); }\n      }, 650);\n    }\n"],[120580,120743,"  for (const ev of [\"wheel\", \"touchstart\", \"keydown\"]) window.addEventListener(ev, (e) => {\n    if (RP.objetivo == null) return;\n    // «Entrar» y «Saltar» actúan sobre la presentación, sin cancelar la vuelta al verso.\n    if (RP.ancla && RP.ancla === RP.anclaArranque && e.target && e.target.id === \"biex-intro\") return;\n    terminarRestauracion();\n  }, { passive: true });\n"],[120836,120873,"  function prepararPos(esArranque, siguiendo) {\n"],[121622,121622,"    RP.anclaArranque = esArranque && siguiendo ? ancla : null;\n"],[121905,122012,"    // Al retomar desde el ícono, la cita en la dirección puede estar varios versos atrás.\n    // Un enlace abierto expresamente sigue llevando a su cita, aunque haya una vista guardada.\n    const retomarCita = siguiendo && citaDirecta && (ancla || RP.forzar != null);\n    if (citaDirecta && !retomarCita) { RP.objetivo = null; RP.inm = null; RP.guardar = true; clearTimeout(RP.t); return; }\n"],[122925,122966,"    RP.objetivo = y > 0 || (retomarCita && y === 0) ? y : null;\n"],[221506,221506,"    const ejemplo = P.p.findIndex(w => w.g && w.g.length >= 4 && w.g.length <= 12);\n"],[226232,226453,"          h(\"p\", { text: \"Lee cada libro en su estado actual de traducción y abre cualquier palabra para ver su forma, su transliteración, su lema, su análisis morfológico completo y todas las veces que aparece.\" })),\n        // BiEx (21-nov-2026, con la propuesta de Neon): las acciones antes del códice, para que «Leer» o «Seguir leyendo» se vean\n        // sin desplazar (a 1440 × 900 quedaban debajo del pliegue)\n        h(\"div\", { class: \"acciones\" },\n          // BiEx (10-nov-2026): «Seguir leyendo» en dos renglones centrados (el libro ya no se parte de forma asimétrica)\n          ub ? h(\"a\", { class: \"btn oro seguir\", href: enlaceUltimo(ult) },\n            h(\"span\", { class: \"seg-t\" }, h(\"small\", {}, svg(ICO.seguir), h(\"span\", { class: \"seg-modo\", text: (ult.m || ult.modo) === \"a\" ? \"Seguir en Análisis\" : \"Seguir leyendo\" })),\n              h(\"span\", { class: \"seg-l\" }, etLibro(ub, ult.cap + (ult.v ? \":\" + ult.v : \"\"))))) : null,\n          h(\"a\", { class: \"btn\" + (ub ? \"\" : \" oro\"), href: \"#/\" + P.c + \"/\" + P.cap + \"/l/\" + P.v }, svg(ICO.libro), h(\"span\", {}, \"Leer \", etLibro(lb, String(P.cap)))),\n          h(\"a\", { class: \"btn\", href: \"#/\" + P.c + \"/\" + P.cap + \"/a/\" + P.v }, svg(ICO.lupa), \"Analizar palabra por palabra\"),\n          h(\"a\", { class: \"btn\", href: \"#/libros\" }, svg(ICO.rejilla), \"Los 27 libros\"),\n          h(\"a\", { class: \"btn\", href: \"#/escudrina\" }, svg(ICO.juego), \"Escudriña · el juego\")),\n        h(\"div\", { class: \"hero-tit\" },\n          !ub && ejemplo >= 0 ? h(\"button\", { type: \"button\", class: \"btn hero-muestra\", onclick: () => abrirPalabraPortada(ejemplo) },\n            svg(ICO.lupa), \"Explora \", h(\"span\", { lang: \"grc\", text: P.p[ejemplo].g })) : null,\n"],[227266,228469,""],[252459,252509,"  // Un tramo compartido es una indicación temporal. Nunca se escribe en las marcas del lector.\n  function destacarTramo(c, cap, inicio, fin) {\n    const hoja = $(\".libro .hoja\", vista());\n    if (!hoja) return;\n    for (const el of $$(\".tramo-compartido\", hoja)) el.classList.remove(\"tramo-compartido\");\n    $(\".tramo-contexto\", hoja)?.remove();\n    if (!inicio || !fin || fin <= inicio) return;\n    const versos = $$(\".vl[id], .vs[id]\", hoja).filter(el => {\n      const n = +el.id.slice(1);\n      return n >= inicio && n <= fin;\n    });\n    if (!versos.length || versos[0].id !== \"v\" + inicio || versos[versos.length - 1].id !== \"v\" + fin) return;\n    for (const el of versos) el.classList.add(\"tramo-compartido\");\n    versos[versos.length - 1].after(h(\"span\", { class: \"tramo-contexto\" },\n      h(\"span\", { text: \"Versos \" + inicio + \"–\" + fin }),\n      h(\"a\", { class: \"btn chico\", href: \"#/\" + c + \"/\" + cap + \"/l/\" + inicio }, svg(ICO.cerrar), \"Quitar resaltado\")));\n  }\n  async function vistaLibro(c, cap, modo, v, i, fin) {\n"],[253323,253584,"    const yaEnRam = !!DATOS_MEM[\"datos/libros/\" + c + \".json\"] && (modo !== \"a\" || (!!T && !!DATOS_MEM[\"datos/analisis/\" + c + \".json\"]));\n    const sinVeloCarga = enSitio || yaEnRam || mismoCap;\n"],[253825,253825,"      if (modo === \"l\") destacarTramo(c, cap, v, fin);\n"],[254982,255219,"      // Escuchar también los fallos de Análisis mientras todavía llega la lectura.\n      const [texto, datos] = await Promise.all([lectura(c), pA, cargarPuntuacion()]);\n      Lc = texto;\n      if (datos) [A] = datos;\n    } catch (e) {\n      clearTimeout(tCarga);\n      if (esc.libro !== c || esc.cap !== cap || esc.modo !== modo) return;\n      vista().replaceChildren(fallo(\"No se pudo cargar \" + nombreLibro(b) + \".\"));\n      velar(false);\n      return;\n    }\n"],[255600,255600,"    if (modo === \"l\" && fin) destacarTramo(c, cap, v, fin);\n"],[878081,878081,"  // Antes de que el trabajador tomara el control ya llegó parte del lector.\n  // Enviar solo direcciones públicas de esta sesión, nunca la lista de consultas ni los datos de la cuenta.\n  function completarPrimeraLectura() {\n    const sw = navigator.serviceWorker.controller;\n    if (!sw) return;\n    const base = new URL(\"./\", sw.scriptURL);\n    const vistos = new Set();\n    const avisar = (nombres) => {\n      const rutas = [];\n      for (const nombre of nombres) {\n        const u = new URL(nombre, base);\n        if (u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) continue;\n        const ruta = u.pathname.slice(base.pathname.length);\n        if (!/^(?:$|index\\.html$|app\\.css$|[\\w-]+\\.js$|fuentes\\/|datos\\/)/.test(ruta)) continue;\n        if (u.search && !/^\\?v=[a-f\\d]{10}$/.test(u.search)) continue;\n        const dir = ruta + u.search;\n        if (!vistos.has(dir)) { vistos.add(dir); rutas.push(dir); }\n      }\n      if (rutas.length && navigator.serviceWorker.controller === sw) sw.postMessage({ tipo: \"primeraLectura\", rutas });\n    };\n    avisar([location.href, ...performance.getEntriesByType(\"resource\").map(x => x.name)]);\n    // Las peticiones empezadas antes de la activación pueden seguir en vuelo.\n    for (const [ruta, promesa] of Object.entries(cache)) promesa.then(() => avisar([ruta])).catch(() => {});\n  }\n"],[878144,878144,"      if (!navigator.serviceWorker.controller) {\n        navigator.serviceWorker.addEventListener(\"controllerchange\", () => {\n          try { completarPrimeraLectura(); } catch (e) { /* sigue la carga normal */ }\n        }, { once: true });\n      }\n"],[1135625,1135625,"  // Las preguntas identifican dos citas y una grafía. Cada respuesta se lee de la aparición en el corpus.\n  const SN_FORMAS = [\n    [\"JHN.1.3\", \"JHN.1.9\", \"πάντα\", \"¿Por qué es plural en un verso y singular en el otro?\", \"Observa el sujeto de ἐγένετο y la concordancia con ἄνθρωπον.\"],\n    [\"MAT.4.8\", \"MAT.4.23\", \"βασιλείας\", \"¿Qué revela el artículo sobre el caso y el número?\", \"Compara τὰς con τῆς. El sustantivo sigue siendo femenino en ambos casos.\"],\n    [\"MAT.5.17\", \"MAT.7.25\", \"ἦλθον\", \"¿Quién realiza la acción?\", \"En el primer pasaje habla una sola persona. En el segundo, el sujeto es οἱ ποταμοὶ.\"],\n    [\"MAT.3.16\", \"MAT.10.20\", \"πνεῦμα\", \"¿Qué cambia si el artículo es el mismo?\", \"En el primero es objeto de εἶδεν. En el segundo identifica a quien habla, en contraste con ὑμεῖς.\"],\n    [\"MAT.10.21\", \"MRK.10.24\", \"τέκνα\", \"¿De quién se habla y a quién se habla?\", \"Busca el sujeto de ἐπαναστήσονται y la forma de dirigirse a los presentes.\"],\n    [\"MRK.11.22\", \"MRK.11.25\", \"ἔχετε\", \"¿Dónde aparece una instrucción y dónde una condición?\", \"Busca εἴ τι ἔχετε y compara el modo de los dos verbos.\"],\n    [\"LUK.6.27\", \"JHN.13.34\", \"ἀγαπᾶτε\", \"¿Cómo influye ἵνα en el modo verbal?\", \"En el primer pasaje se da una instrucción directa. En el segundo, ἵνα precede a ambas apariciones.\"],\n  ];\n  const snCita = (r) => r.c + \".\" + r.cap + \".\" + r.v;\n"],[1135902,1135943,"  // La Mesa se reconstruye al volver del capítulo. Una ficha reabierta puede seguir\n  // moviéndose mientras su columna está desmontada. Recordar solo datos de esta visita.\n  const mesasVisitadas = new Map();\n  function recordarPalabraMesa(visita, lado, i) {\n    visita.actual = { lado, i };\n    const grid = document.querySelector(\".sn-grid\");\n    if (!grid || mesasVisitadas.get(RP.clave) !== visita) return;\n    for (const el of grid.querySelectorAll(\".sn-w[aria-current]\")) el.removeAttribute(\"aria-current\");\n    grid.children[lado]?.querySelectorAll(\".sn-w\")[i]?.setAttribute(\"aria-current\", \"true\");\n  }\n  function movimientoMesa(visita, lado) {\n    return i => {\n      recordarPalabraMesa(visita, lado, i);\n      // Al cambiar de palabra se reemplaza la cabecera y se pierde el teclado.\n      const control = document.activeElement?.getAttribute(\"aria-label\");\n      queueMicrotask(() => {\n        if (!modal.open || !modal.querySelector(\".fp-g\")) return;\n        const botones = [...modal.querySelectorAll(\".m-cab button:not(:disabled)\")];\n        const elegido = botones.find(b => control && b.getAttribute(\"aria-label\") === control);\n        (elegido || modal.querySelector(\".m-cab button[aria-label^='Palabra ']:not(:disabled)\") || modal).focus({ preventScroll: true });\n      });\n    };\n  }\n  async function vistaSinopsis(p1, p2, forma) {\n"],[1136024,1136024,"    const rutaInicial = location.hash;\n"],[1136128,1136279,"    try { await Promise.all([tablas(), lexico()]); } catch (e) {\n      if (location.hash === rutaInicial) vista().replaceChildren(fallo(\"No se pudieron cargar los datos griegos.\"));\n      return;\n    }\n    if (location.hash !== rutaInicial) return;\n"],[1136486,1136513,"    const claveMesa = RP.clave;\n    const visita = mesasVisitadas.get(claveMesa) || {};\n    mesasVisitadas.set(claveMesa, visita);\n    if (mesasVisitadas.size > 64) mesasVisitadas.delete(mesasVisitadas.keys().next().value);\n    let focoClave = null, turno = 0;\n"],[1136621,1136903,"    const estudio = h(\"div\", { class: \"sn-estudio\", hidden: true });\n    const elegir = (a, b, comparar) => {\n      A0 = parseSinRef(a, A0); B0 = parseSinRef(b, B0);\n      ejemplos.open = false;\n      cargarPar(comparar);\n    };\n    const ejemplos = h(\"details\", { class: \"sn-ejemplos\" },\n      h(\"summary\", { text: \"Explorar comparaciones\" }),\n      h(\"h3\", { text: \"Una forma, dos análisis\" }),\n      h(\"div\", { class: \"sn-formas\" }, SN_FORMAS.map(([a, b, w]) => h(\"button\", {\n        type: \"button\", class: \"cn-pre\", onclick: () => elegir(a, b, true),\n      }, h(\"span\", { lang: \"grc\", text: w })))),\n      h(\"h3\", { text: \"Por tema\" }),\n      h(\"div\", { class: \"sn-presets\" }, SN_PRESETS.map(([a, b, et]) => h(\"button\", {\n        type: \"button\", class: \"cn-pre\", text: et, onclick: () => elegir(a, b, false),\n      }))));\n    ejemplos.open = !!visita.ejemplos;\n    ejemplos.addEventListener(\"toggle\", () => { if (ejemplos.isConnected) visita.ejemplos = ejemplos.open; });\n    const rutaPar = () => \"#/sinopsis/\" + snCita(A0) + \"/\" + snCita(B0) + (forma ? \"/forma\" : \"\");\n"],[1136937,1137105,"      try { history.replaceState(history.state, \"\", urlHash(rutaPar())); } catch (e) {}\n"],[1137112,1137160,"    const crearSelector = (ref, versos) => {\n      const alCambiar = () => cargarPar(false);\n"],[1137601,1137874,"      const sVer = h(\"select\", { \"aria-label\": \"Verso\" }, versos.map(({ v }) => h(\"option\", { value: String(v), selected: v === ref.v, text: \"v. \" + v })));\n"],[1138362,1138398,"    const cargarPar = async (comparar, inicial = false) => {\n      const id = ++turno;\n      zonaGrid.inert = true;\n      zonaGrid.setAttribute(\"aria-busy\", \"true\");\n      estudio.hidden = true;\n      focoClave = null;\n"],[1138518,1138668,"        const [lA, lB, anaA, anaB] = await Promise.all([lectura(A0.c), lectura(B0.c), analisis(A0.c), analisis(B0.c)]);\n        if (id !== turno || !zonaGrid.isConnected) return;\n"],[1138860,1138910,"        if (!LA || !LB) throw new Error(\"Falta el pasaje\");\n        // Resolver primero la cita real, incluso cuando en el capítulo se salta un número.\n        const corregida = A0.v !== LA.v || B0.v !== LB.v;\n        A0.v = LA.v; B0.v = LB.v;\n        const tA = (anaA.caps[A0.cap] || []).find(x => x[0] === A0.v)?.[1] || [];\n        const tB = (anaB.caps[B0.cap] || []).find(x => x[0] === B0.v)?.[1] || [];\n"],[1138964,1138964,"        const par = SN_FORMAS.find(([a, b]) => a === snCita(A0) && b === snCita(B0));\n        const buscar = ts => par && ts.find(t => T.F[t[0]] === par[2]);\n        const pa = buscar(tA), pb = buscar(tB);\n        forma = !!(comparar && pa && pb);\n        if (!inicial || corregida || (comparar && !forma)) actualizarUrl();\n        if (!inicial || visita.par !== rutaPar()) {\n          Object.assign(visita, { par: rutaPar(), actual: null, foco: null, explica: false });\n        }\n        focoClave = visita.foco;\n        let mostrarEstudio;\n        if (pa && pb) {\n          const [, , palabra, pregunta, pista] = par;\n          const explicacion = h(\"details\", { class: \"sn-explica\" }, h(\"summary\", { text: \"Ver por qué\" }),\n            h(\"p\", {}, h(\"b\", { text: refCorta(bA, A0.cap, A0.v) }), \" · \", mdTok(pa)),\n            h(\"p\", {}, h(\"b\", { text: refCorta(bB, B0.cap, B0.v) }), \" · \", mdTok(pb)),\n            h(\"p\", { text: pista }));\n          explicacion.open = visita.explica;\n          explicacion.addEventListener(\"toggle\", () => { if (explicacion.isConnected) visita.explica = explicacion.open; });\n          const siguiente = SN_FORMAS[(SN_FORMAS.indexOf(par) + 1) % SN_FORMAS.length];\n          const abrir = h(\"button\", { type: \"button\", class: \"cn-pre\", text: \"Comparar la forma \" + palabra, onclick: () => {\n            forma = true; actualizarUrl(); visita.par = rutaPar(); mostrarEstudio();\n          } });\n          mostrarEstudio = () => {\n            estudio.hidden = false;\n            estudio.replaceChildren(...(forma ? [\n              h(\"p\", {}, h(\"b\", { lang: \"grc\", text: palabra }), \" · \", pregunta), explicacion,\n              h(\"div\", { class: \"sn-acc\" },\n                h(\"button\", { class: \"btn chico\", type: \"button\", \"aria-label\": \"Compartir pregunta\", onclick: () => compartir(palabra + \" · Biblia Exacta\", pregunta, rutaPar()) }, svg(ICO.compartir), h(\"span\", { text: \"Compartir\" })),\n                h(\"button\", { class: \"btn chico\", type: \"button\", onclick: () => elegir(siguiente[0], siguiente[1], true) }, h(\"span\", { text: \"Otra forma\" }), svg(ICO.adelante)))\n            ] : [abrir]));\n            zonaGrid.querySelectorAll(\".sn-w\").forEach(bt => bt.classList.toggle(\"sn-misma\", forma && bt.firstElementChild.textContent === palabra));\n          };\n        }\n"],[1140821,1141087,"        const toggleFoco = (k) => { focoClave = focoClave === k ? null : k; visita.foco = focoClave; aplicarFoco(); };\n        const colDe = (ref, b, L, toks, otro, versos) => h(\"article\", { class: \"sn-col\", \"aria-label\": refCorta(b, ref.cap, ref.v) },\n          crearSelector(ref, versos),\n"],[1141295,1141468,"          h(\"p\", { class: \"sn-es\" }, txtVerso(L)),\n          h(\"div\", { class: \"sn-gr\" }, toks.map((t, i) => {\n"],[1141864,1141997,"              title: lemaCorto(li) + \" (\" + tlCorta(li) + \") · Abrir análisis morfológico\",\n              \"aria-haspopup\": \"dialog\", \"data-i\": i,\n              \"aria-label\": T.F[t[0]] + (tr ? \" · \" + tr : \"\") + \" · Análisis morfológico · \" + refCorta(b, ref.cap, ref.v) + \" · \" + (i + 1),\n              onclick: () => {\n                const lado = ref === A0 ? 0 : 1;\n                const marcar = movimientoMesa(visita, lado);\n                recordarPalabraMesa(visita, lado, i);\n                abrirModal(vistaPalabra({ b, cap: ref.cap, v: L.v, toks, i, L, desde: \"sinopsis\", alMover: marcar }));\n              },\n"],[1143874,1144254,"            h(\"button\", { class: \"btn chico\", type: \"button\", onclick: () => { [A0, B0] = [B0, A0]; cargarPar(false); } }, svg(ICO.sinopsis), h(\"span\", { text: \"Intercambiar\" })),\n            h(\"button\", { class: \"btn chico oro\", type: \"button\", onclick: guardarPar }, svg(ICO.marcador), h(\"span\", { text: \"Guardar en diario\" }))));\n"],[1144288,1144421,"          colDe(A0, bA, LA, tA, { lemas: setLB, raices: setRB }, vsA),\n          colDe(B0, bB, LB, tB, { lemas: setLA, raices: setRA }, vsB));\n        if (mostrarEstudio) mostrarEstudio();\n"],[1144444,1144444,"        if (visita.actual) recordarPalabraMesa(visita, visita.actual.lado, visita.actual.i);\n"],[1144464,1144555,"        if (id !== turno) return;\n        estudio.hidden = true;\n        zonaGrid.replaceChildren();\n        zonaRes.replaceChildren(fallo(\"No se pudieron cargar los versos seleccionados.\"),\n          h(\"button\", { type: \"button\", class: \"btn chico\", text: \"Volver a intentar\", onclick: () => cargarPar(comparar) }));\n      } finally {\n        if (id === turno) { zonaGrid.inert = false; zonaGrid.removeAttribute(\"aria-busy\"); }\n"],[1144859,1145091,"        h(\"p\", { class: \"q-lead\", text: \"Toca una palabra griega para abrir su análisis. Toca un lema en oro o una raíz en azul para resaltarlos en ambos versos.\" })),\n"],[1145122,1145137,"      ejemplos, estudio,\n"],[1145171,1145188,"    cargarPar(forma, true);\n"],[1168209,1168418,"    { sec: \"sinopsis\", t: \"Compara dos apariciones\", d: \"Toca una palabra para ver su análisis, o un lema o raíz para seguirlo en ambos versos. En «Explorar comparaciones» puedes descubrir cómo cambia el análisis de una misma forma.\" },\n"],[1288357,1288469,"    if (partes[0] === \"sinopsis\") { esc.libro = null; return vistaSinopsis(partes[1] || \"\", partes[2] || \"\", partes[3] === \"forma\"); }\n"],[1290959,1291002,"    const fin = modo === \"l\" && /^\\d{1,3}-\\d{1,3}$/.test(vRaw) ? +vRaw.split(\"-\")[1] : null;\n    return vistaLibro(c, cap, modo, v, i, fin);\n"],[1310691,1310736,"    const siguiendo = resolverSeguir();\n    prepararPos(true, siguiendo);\n"]]],"app.css":["76c34f99ff","38a9de9ea5264b3fe61dcc6a52e9cfbc6cbf84428f1a6e04d176a4b029829b7b","13e14fb447","d1c5cf92dbaa8f30b42163c084d0162535a08f9a6e7027818b1ba82fe1877447",[[21723,21723,"/* El pie y las acciones del capítulo esperan fuera de la pantalla hasta que llegue su texto. */\n.libro .hoja > .cargando { min-height: 100vh; min-height: 100dvh; }\n"],[24531,24531,".hero .hero-muestra { min-height: 44px; padding: 8px 16px; font-size: .94rem; text-transform: none; letter-spacing: .02em; }\n.hero .hero-muestra [lang=\"grc\"] { font: 500 1.14rem/1.2 var(--f-griego); overflow-wrap: anywhere; }\n.hero .seguir .seg-modo { min-width: 0; white-space: normal; letter-spacing: .12em; }\n"],[49170,49170,"/* Cita compartida. Conservar a la vista colores y notas personales. */\n.hoja .vl.tramo-compartido > .vn { box-shadow: inset 3px 0 var(--oro-vivo); }\n.hoja .vs.tramo-compartido > sup { outline: 1px solid var(--oro-vivo); outline-offset: 2px; border-radius: 3px; }\n.hoja .tramo-contexto { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 8px 14px; padding: 12px 0; font: 500 .88rem/1.4 var(--f-ui); color: var(--oro-vivo); }\n.hoja .tramo-contexto .btn { min-height: 44px; text-align: center; letter-spacing: .03em; text-transform: none; font-size: .86rem; }\n\n"],[407281,407281,"/* En la Mesa el ancho disponible lo decide cada columna, también con letra grande. */\n.sn-pag { grid-template-columns: minmax(0, 1fr); overflow-wrap: anywhere; }\n.sn-pag .sn-col, .sn-pag .sn-resumen, .sn-estudio, .sn-ejemplos { container-type: inline-size; grid-template-columns: minmax(0, 1fr); }\n.sn-pag .sn-acc { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: 1fr; width: min(100%, 32rem); margin-inline: auto; }\n.sn-pag .sn-acc > .btn { min-width: 0; min-height: 44px; padding: 8px; gap: 7px; text-align: center; font: 600 .83rem/1.22 var(--f-ui); letter-spacing: .015em; text-transform: none; }\n.sn-pag .sn-acc > .btn svg { flex: none; width: 18px; height: 18px; }\n.sn-pag .sn-ficha { width: 100%; }\n.sn-pag .sn-ficha[hidden], .sn-estudio[hidden] { display: none; }\n.sn-pag .sn-chip, .sn-pag .cn-pre, .sn-pag .sn-w { min-height: 44px; min-width: 0; max-width: 100%; justify-content: center; }\n.sn-pag .sn-gr { align-items: stretch; }\n.sn-pag .sn-w { text-align: center; align-items: center; gap: 3px; padding: 7px 10px; }\n.sn-pag .sn-w span[lang=\"grc\"] { font-size: 1.02rem; }\n.sn-w.sn-misma { box-shadow: inset 0 -3px var(--oro-vivo); }\n.sn-w[aria-current] { outline: 2px solid var(--oro-vivo); outline-offset: 1px; }\n.sn-pag :is(button, summary, a):focus-visible { outline: 2px solid var(--tinta); outline-offset: 2px; }\n.sn-pag .sn-sel-bar .mm-btn, .sn-pag .sn-sel-bar select { min-height: 44px; }\n.sn-pag .sn-sel-bar .mm-tx { white-space: normal; overflow: visible; line-height: 1.65; }\n.sn-pag .sn-sel-bar .mm-btn svg { width: 16px; height: 16px; }\n.sn-ejemplos, .sn-estudio { border: 1px solid var(--linea-2); border-radius: 16px; background: var(--hoja-2); padding-inline: 16px; }\n.sn-ejemplos[open] { padding-bottom: 16px; }\n.sn-pag :is(.sn-ejemplos, .sn-explica) summary { padding-block: 12px; min-height: 44px; cursor: pointer; color: var(--oro-vivo); font: 600 .88rem/1.45 var(--f-ui); }\n.sn-ejemplos h3 { font: 500 1.1rem/1.35 var(--f-display); margin: 12px 0 8px; color: var(--tinta); }\n.sn-ejemplos .cn-pre { font-size: .86rem; }\n.sn-formas, .sn-ejemplos .sn-presets { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 7rem), 1fr)); gap: 7px; }\n.sn-formas .cn-pre { font-size: 1rem; }\n.sn-estudio { padding-block: 14px; font: 400 .98rem/1.55 var(--f-texto); }\n.sn-estudio p { margin: 0; }\n.sn-estudio b[lang=\"grc\"] { color: var(--oro-vivo); font: 500 1.25rem/1.2 var(--f-griego); }\n.sn-explica p { margin-bottom: 10px; }\nhtml[data-letra=\"dislexia\"] .sn-explica { line-height: 1.8; padding-bottom: 4px; }\n@container (max-width: 25rem) {\n  .sn-sel-bar { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n  .sn-sel-bar > :first-child { grid-column: 1 / -1; }\n}\n@container (max-width: 16rem) {\n  .sn-pag .sn-acc { grid-template-columns: minmax(0, 1fr); }\n}\n\n"]]],"intro-cargador.js":["fc11f9d695","ba9ac877f569571b2f6ef51e0740489ae6871529c4ff72a483123cd495fc6c4e","7fa9cf0bac","48e7c75051d1b2c608d9be4cfe07ea2fe9616fd89663ff0df60b4ec9ab812e64",[[1182,1455,"   página se prepara, el halo respira. La marca conserva el centro y la escala hasta que aparece el texto o se abre la puerta.\n   La posición de la pantalla del sistema depende del aparato. Para ver la parte de la página: ?arranque. */\n"],[8340,8414,"    \"#biex-cortina.bxa-sale .bxa-logo{opacity:0}\" +\n"],[9608,9608,"    // El sistema puede seguir retirando su propia imagen cuando la web ya dibuja.\n    // Primero solo el fondo. Si la vista está lista, salir sin encender otro sello.\n    // Si sigue cargando, la puerta y la cortina comparten el mismo instante de entrada.\n    if (app && arranque) {\n      var logo = c.querySelector(\".bxa-logo\");\n      logo.style.opacity = \"0\";\n      c.biexRelevo = function (puerta) {\n        if (puerta) {\n          puerta.style.opacity = \"0\";\n          c.biexSello = puerta;\n        }\n      };\n      requestAnimationFrame(function () { requestAnimationFrame(function () {\n        setTimeout(function () {\n          c.biexRelevo = null;\n          if (!fuera && c.isConnected) logo.style.removeProperty(\"opacity\");\n          if (c.biexSello && c.biexSello.isConnected) {\n            c.biexSello.style.transition = matchMedia(\"(prefers-reduced-motion: reduce)\").matches ||\n              document.documentElement.dataset.mov === \"no\" ? \"none\" : \"opacity .4s\";\n            c.biexSello.style.removeProperty(\"opacity\");\n          }\n        }, modo ? 550 : 1200);\n      }); });\n    }\n"],[10559,10749,"        return !!p && !p.classList.contains(\"cargando\") && !v.querySelector(\".libro .cargando\") &&\n          !document.documentElement.classList.contains(\"volviendo\") && (t >= 1200 || !document.fonts || document.fonts.status === \"loaded\");\n"],[11418,11492,"    // El rescate de pageshow también corre mientras se descarga intro.js. No debe destapar el lector entre dos escenas.\n    c.setAttribute(\"data-hasta\", String(Date.now() + 5500));\n    setTimeout(function () { if (!window.__biexIntro) { s.setAttribute(\"data-cancelada\", \"1\"); quitar(); } }, 4500);\n"],[11699,11736,"    s.src = \"intro.js?v=f7459fe0ae\";\n"],[12182,12182,"      // Quien llega a un pasaje o comparación compartidos puede leerlos de inmediato.\n      if (/^#\\/(?:escudrina\\/i\\/[a-z0-9]{4,12}\\/)?(?:[1-3A-Z]{3}\\/\\d+|sinopsis\\/[1-3A-Z]{3}\\.\\d+\\.\\d+)(?:\\/|$)/i.test(location.hash)) return null;\n"]]],"intro.js":["a8f36990d2","88c194c72905d0cfc301159692ee7179bf6a24d3847e5a970ead969d32530153","f7459fe0ae","238666ff26cce3feb919b5ac0e5fcbdbfd86b294186dc106e478191e08990f55",[[1224,1258,"  // Si la red tardó y el lector ya está abierto, no volver a taparlo.\n  if (window.__biexIntro || document.currentScript?.hasAttribute(\"data-cancelada\")) return;\n"],[6405,6597,"  // cortina se quita cuando la escena ya la cubre, incluso si un cuadro tardó más que el fundido.\n"],[6649,6672,"    const cubierta = () => {\n      if (!host.isConnected) return;\n      if (parseFloat(getComputedStyle(host).opacity) < .99 && !fin) { requestAnimationFrame(cubierta); return; }\n"],[6833,6846,"    };\n    setTimeout(cubierta, 480);\n"],[8747,8811,"    \".ui{z-index:4;pointer-events:none}.ui.v{opacity:1}.ui.v .sal{pointer-events:auto}.ui.f{opacity:0;transition:opacity .3s}.ui.f .sal{pointer-events:none}\" +\n"],[10296,10296,"    // La marca queda anclada al centro. El título, la música y el botón no intervienen en su posición.\n    \".pu-fija .pu-in{position:absolute;inset:0;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0}\" +\n    \".pu-fija .pu-sello{position:absolute;left:50%;top:50%;width:128px;height:128px;margin:-64px 0 0 -64px;border:0}\" +\n    // Reservar el centro en ambas capas de letras, también durante el fundido.\n    \".pu-fija .pu-capa{mask-image:radial-gradient(ellipse max(168px,18vw) 208px at center,transparent 74%,black 100%)}\" +\n    \".pu-fija .pu-sello svg{display:block;width:100%;height:100%;border-radius:50%;mask-image:radial-gradient(circle closest-side,black 76%,transparent 100%)}\" +\n    \".pu-fija .pu-tit{position:absolute;bottom:calc(50% + 76px);font-size:clamp(16px,5.5vw,32px);letter-spacing:.3em;margin:0;padding-left:.3em}\" +\n    \".pu-fija .pu-in .pu-btn{position:absolute;top:calc(50% + 54px);margin:0;max-width:96vw}\" +\n    \".pu-fija .pu-nota{position:absolute;top:calc(50% + 170px)}\" +\n    \"@media(max-height:460px){.pu-fija .pu-in .pu-btn{top:calc(50% + 48px);height:74px}.pu-fija .pu-nota{top:calc(50% + 121px)}.pu-fija .pu-tit{bottom:calc(50% + 64px);font-size:18px}}\" +\n    \"@media(max-height:335px){.pu-fija .pu-nota{top:calc(50% - 125px)}.pu-fija .pu-in .pu-btn{height:62px}}\" +\n"],[18984,18984,"  // La lectura puede llegar después de la presentación. Mientras el lector restaura\n  // el verso, no deshacer sus ajustes. Al terminar, fijar la posición que recuperó.\n  const restaurando = () => document.documentElement.classList.contains(\"restaurando\");\n  const vuelta = new MutationObserver(cambios => {\n    if (restaurando() || !cambios.some(m => /(?:^|\\s)restaurando(?:\\s|$)/.test(m.oldValue || \"\"))) return;\n    PXY[0] = window.scrollX; PXY[1] = window.scrollY;\n    if (document.scrollingElement) PEL.set(document.scrollingElement, PXY);\n  });\n  vuelta.observe(document.documentElement, { attributeFilter: [\"class\"], attributeOldValue: true });\n"],[19034,19034,"    if ((el === document || el === window || el === document.scrollingElement) && restaurando()) return;\n"],[19798,19798,"    vuelta.disconnect();\n"],[21801,21826,"  let MOVIL = W < 640;\n"],[63843,63843,"    // Sin otra insignia de texto ni un segundo centro. Usar los mismos trazos en el árbol de sombra.\n    const marca = cortina()?.querySelector(\".bxa-logo svg\");\n    if (marca && raiz !== host) {\n      puerta.querySelector(\".pu-sello\").replaceChildren(marca.cloneNode(true));\n      puerta.classList.add(\"pu-fija\");\n      cortina().biexRelevo?.(puerta.querySelector(\".pu-sello\"));\n    }\n"],[80305,80383,"      if (cerrada || (Math.abs(w - W) <= 40 && Math.abs(h - H) <= H * 0.25)) return;\n      if (empezada) { terminar(true); return; }\n      // Antes del gesto de entrada se puede recomponer sin cortar la presentación.\n      medir(); MOVIL = W < 640;\n      if (PLAN) { sembrar(); componer(); planear(); }\n"],[80638,80638,"      if (cerrada || fin) return;\n"]]],"index.html":["b024302451","ba79aa3928435b1fdd449a6b2139ed21109d52a750d7e3ff64de9344837cae61","2c8c3ca7d6","863c4889c61664ebcf9440647dd725f0415b916ffcd27d386f1655bfe57f320b",[[8568,8620,"<link rel=\"stylesheet\" href=\"app.css?v=13e14fb447\">\n"],[9540,9595,"<script src=\"intro-cargador.js?v=7fa9cf0bac\"></script>\n"],[11483,11527,"<script src=\"app.js?v=a56fbaf749\"></script>\n"]]]};
async function suplir(copia, r, req) {
  if (!copia || !Object.prototype.hasOwnProperty.call(RELEVO, r) || new URL(req.url).origin !== ALCANCE.origin) return copia;
  const [h0, origen, h1, meta, cambios] = RELEVO[r];
  if (copia.headers.get("x-biex-h") !== h0) return copia;
  const pedido = new URL(req.url).searchParams.get("v");
  if (pedido && pedido !== h0 && pedido !== h1) return copia;
  try {
    const firma = async b => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)),
      x => x.toString(16).padStart(2, "0")).join("");
    const viejo = new Uint8Array(await copia.clone().arrayBuffer());
    if (await firma(viejo) !== origen) return copia;
    const trozos = [];
    let i = 0;
    for (const [desde, hasta, texto] of cambios) {
      trozos.push(viejo.subarray(i, desde), texto);
      i = hasta;
    }
    trozos.push(viejo.subarray(i));
    const nuevo = await new Blob(trozos).arrayBuffer();
    if (await firma(nuevo) !== meta) return copia;
    const cab = new Headers(copia.headers);
    cab.delete("content-length");
    cab.set("x-biex-h", h1);
    return new Response(nuevo, { headers: cab });
  } catch { return copia; }
}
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
  const guardada = async () => suplir((await c.match(claveDe(r))) ||
    (esNavegacion ? await c.match(claveDe("index.html")) : null) || null, r, req);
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

// L44 · Un ícono de instalación identifica su contenido. El trabajador anterior ve
// «biex-consulta» y deja pasar la petición, sin sustituir el PNG por otro de la misma ruta.
// Conservamos la clave de siempre. Si no hay espacio, el ícono válido aún llega al navegador.
async function iconoDeInstalacion(req, r, version) {
  const clave = claveDe(r);
  let c;
  try {
    c = await caches.open(CACHE);
    const copia = await c.match(clave);
    if (copia && await huella(await copia.clone().arrayBuffer()) === version) return copia;
  } catch (e) { /* queda la red */ }
  const resp = await fetch(req);
  if (resp.status !== 200 || await huella(await resp.clone().arrayBuffer()) !== version) return Response.error();
  if (c) {
    try { await guardar(c, r, resp.clone()); } catch (e) { /* conservar la copia anterior */ }
  }
  return resp;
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
  if (u.origin === ALCANCE.origin && u.searchParams.get("biex-consulta") === "icono" && !req.headers.has("range")) {
    const png = ruta(req.url), v = u.searchParams.get("v");
    if (/^icono\/icon-(?:96|192|1024|maskable-1024)\.png$/.test(png) && /^[a-f0-9]{10}$/.test(v)) {
      e.respondWith(iconoDeInstalacion(req, png, v));
      return;
    }
  }
  if (u.searchParams.has("biex-consulta")) return; // consulta de la versión vigente: directo a la red, sin copia
  const r = ruta(req.url);
  if (!r || r.startsWith("__") || r.startsWith("wix/")) return;
  if (esAudioAmb(r) && !req.headers.get("range")) { e.respondWith(copiaPrimero(e, req, r)); return; }
  e.respondWith(redPrimero(e, req, r, false));
});

// El lector pregunta por la copia (estado, qué falta o cambió), anota lo aplicado, pide revisar o borra la copia
// Completar la primera lectura solo con archivos públicos ya presentes en la caché HTTP.
// Si falta uno se omite. No hay descarga de red, sustitución de copias ni cambios en el estado de la instalación.
async function primeraLectura(rutas) {
  const opciones = { mode: "same-origin", cache: "only-if-cached", redirect: "error" };
  if (new Request(ALCANCE, opciones).cache !== opciones.cache) return;
  const c = await caches.open(CACHE);
  await enTandas(rutas.slice(0, 64), 3, async nombre => {
    try {
      if (typeof nombre !== "string" || nombre.length > 180) return;
      const u = new URL(nombre, ALCANCE);
      if (u.origin !== ALCANCE.origin || u.username || u.password || u.hash || (u.search && !/^\?v=[a-f\d]{10}$/.test(u.search))) return;
      const r = ruta(u.href);
      if (!/^(?:index\.html|app\.css|(?:app|intro-cargador|intro|busqueda|juego)\.js|fuentes\/[\w.-]+\.woff2|datos\/(?:avance|cronologia|destacados|puntuacion|tablas|lexico|(?:libros|analisis)\/[1-3A-Z]{3}|manuscritos\/[1-3A-Z]{3}\/\d+)\.json)$/.test(r)) return;
      const clave = claveDe(r);
      if (await c.match(clave)) return;
      const resp = await fetch(u, opciones);
      if (resp.status === 200 && resp.type === "basic" && !(await c.match(clave))) await guardar(c, r, resp);
    } catch (e) { /* archivo no almacenado o caché no disponible */ }
  });
}

self.addEventListener("message", (e) => {
  const d = e.data || {};
  const puerto = e.ports && e.ports[0];
  const responder = (x) => { if (puerto) puerto.postMessage(x); };
  e.waitUntil((async () => {
    if (d.tipo === "primeraLectura" && Array.isArray(d.rutas)) {
      await primeraLectura(d.rutas).catch(() => {});
    } else if (d.tipo === "estado") {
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
async function lecturaPendiente(cfg, hoy) {
  if (!cfg || !cfg.on || !cfg.lectura || cfg.ultDia === hoy) return false;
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
  if (cfg.ultDia === hoy || !cfg.lectura) return;
  if (!(await tomarCupoNotif(true))) return;
  let v = null;
  try { v = await versoDelDia(); } catch (e) { v = null; }
  const icono = new URL("icono/icon-192.png", ALCANCE).href;
  const titulo = "BiEx · Tu lectura de hoy";
  const cuerpo = v && v.texto ? "«" + v.texto.slice(0, 110) + "» — " + v.ref : "Continúa tu lectura diaria en Biblia Exacta.";
  const rutaIr = (v && v.ruta) || "#/seguir";
  try {
    await self.registration.showNotification(titulo, {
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
// PR #16 · Web Push real en segundo plano (muestra avisos de El Coloso o salas incluso con la app cerrada)
self.addEventListener("push", (e) => {
  if (!self.registration || !self.registration.showNotification) return;
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch (err) {
    try { d = { body: e.data ? e.data.text() : "" }; } catch (er2) { d = {}; }
  }
  const titulo = typeof d.title === "string" && d.title.trim() ? d.title.trim().slice(0, 90) : "Biblia Exacta";
  const cuerpo = typeof d.body === "string" && d.body.trim() ? d.body.trim().slice(0, 220) : "Tienes una novedad en Biblia Exacta.";
  const rutaRaw = typeof d.ruta === "string" ? d.ruta : (typeof d.url === "string" ? d.url : "#/");
  const rutaOk = /^#\/[A-Za-z0-9/_?.=&-]{0,120}$/.test(rutaRaw) ? rutaRaw : "#/escudrina";
  const icono = new URL("icono/icon-192.png", ALCANCE).href;
  const tag = typeof d.tag === "string" && d.tag.trim() ? d.tag.trim().slice(0, 64) : "biex-push";
  e.waitUntil(self.registration.showNotification(titulo, {
    body: cuerpo,
    icon: icono,
    badge: icono,
    tag,
    renotify: !!d.renotify,
    data: { ruta: rutaOk },
  }).catch(() => {}));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const data = (e.notification && e.notification.data && typeof e.notification.data === "object") ? e.notification.data : {};
  e.waitUntil(abrirRutaCliente(data.ruta || "#/"));
});

// Actualización en segundo plano (Chrome/Edge la concede a la app instalada; como mucho, una vez al día)
self.addEventListener("periodicsync", (e) => {
  if (e.tag === "biex-actualizar") e.waitUntil(Promise.all([refrescar().catch(() => {}), actualizarWidget(WIDGET_TAG), revisarNotifSegundoPlano().catch(() => {})]));
});
