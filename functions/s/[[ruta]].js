// N1 (BiEx, 30-nov-2026) · enlace compartido: https://bibliaexacta.pages.dev/s/<ruta del lector>?i=<código de quien comparte>
// Los buscadores y las aplicaciones (WhatsApp, Telegram, Facebook, X…) no leen lo que va después de «#»: esta ruta les sirve la
// vista previa propia de la sección (título, descripción y miniatura de 1200 × 630 de img/og/) y lleva a quien la abre a la vista
// del lector, #/escudrina/i/<código>/<ruta>, donde la página guarda la invitación (la primera que llega a un aparato vale para
// siempre) y avisa la visita al juego con la huella anónima del aparato. Esta función no llama al servidor del juego: los robots
// de vista previa no ejecutan la página, así que no cuentan como visitas.
// Un tramo de versos va con su rango (/s/MAT/5/l/3-12): la vista previa lo cita y el lector abre en su primer verso.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const IMG = (k) => "/img/og/" + k + ".jpg";
const NV = "La Nueva Voluntad traducida palabra por palabra del griego al español, en el orden de los acontecimientos.";
// clave → [miniatura, título, descripción]
const SEC = {
  inicio: ["/og.jpg", "Biblia Exacta · La Nueva Voluntad palabra por palabra", NV + " Lee, analiza cada palabra y juega a Escudriña: cada verso que lees de verdad cuenta."],
  lectura: [IMG("lectura"), "Lectura · Biblia Exacta", NV + " Cada palabra con su análisis, sus manuscritos y su familia."],
  atlas: [IMG("atlas"), "Atlas bíblico interactivo · Biblia Exacta", "Los lugares de la Nueva Voluntad con las transliteraciones de BiEx, los viajes de Pαῦlος [Pablo] y las 7 asambleas."],
  constelacion: [IMG("constelacion"), "Constelación del léxico · Biblia Exacta", "Cómo una familia de palabras recorre la Nueva Voluntad: toca una estrella y se abre su ficha, con su familia y sus versos."],
  sinopsis: [IMG("sinopsis"), "Mesa sinóptica libre · Biblia Exacta", "Dos versos cualesquiera de la Nueva Voluntad, lado a lado en griego: los lemas compartidos brillan en oro y las raíces comunes en azul."],
  raices: [IMG("raices"), "Diccionario de raíces · Biblia Exacta", "Cada palabra griega de la Nueva Voluntad con toda su familia, y tarjetas de raíces de un minuto al día."],
  concordancia: [IMG("concordancia"), "Concordancia · Biblia Exacta", "Cada palabra griega de la Nueva Voluntad con todos sus versos, su análisis y su búsqueda por rasgos gramaticales."],
  cronologia: [IMG("cronologia"), "Línea del tiempo · Biblia Exacta", "La Nueva Voluntad en el orden de los acontecimientos: lo que ocurrió y cuándo se escribió cada libro, de c. 7 a.H.D. a 70 d.H.D."],
  "fuente-q": [IMG("fuente-q"), "La fuente Q · Biblia Exacta", "Mattáy, Μᾶrκος y Lουκᾶς: el problema sinóptico, con los dichos que comparten uno al lado del otro."],
  estudios: [IMG("estudios"), "Estudios BiEx · Biblia Exacta", "Datos, fechas y falacias: lo que dicen los manuscritos y la historia, explicado paso a paso."],
  ranking: [IMG("ranking"), "Ranking de BiEx · Biblia Exacta", "Las 16 ediciones bíblicas menos mal traducidas al español."],
  planes: [IMG("planes"), "Planes de lectura · Biblia Exacta", "Planes para leer la Nueva Voluntad a tu ritmo, con tu avance guardado día a día."],
  paralelos: [IMG("paralelos"), "Textos en paralelo · Antigua Voluntad · Biblia Exacta", "El Texto Masorético, la Septuaginta, el Pentateuco samaritano y los rollos de Qumrā́n, verso por verso, con Jünemann en español."],
  apocrifos: [IMG("apocrifos"), "Literatura apócrifa y gnóstica · Biblioteca · Biblia Exacta", "Las obras antiguas que quedaron fuera del canon: su nombre, su fecha aproximada y sus manuscritos."],
  escudrina: ["/escudrina/og.jpg", "Escudriña · El Códice Viviente", "El juego de Biblia Exacta: cada verso que lees de verdad cuenta. Misiones diarias, los doce cantos [bloques], clasificaciones y lectura en compañía."],
  coloso: [IMG("coloso"), "El Coloso de la Tradición · Escudriña", "Únete en comunidad durante las incursiones y recibe tu parte de las recompensas."],
  ajedrez: [IMG("ajedrez"), "Ajedrez bíblico · Escudriña", "Cada figura con su enseñanza: vence a las figuras y recibe su premio."],
  juntos: [IMG("juntos"), "Leer en compañía · Escudriña", "Abre una sala, invita a quien quieras y escudriñen juntos el mismo capítulo."],
  mundo: [IMG("mundo"), "Mundo · Escudriña", "Quién está leyendo, la liga de la semana y la clasificación por ciudad, región y país."],
  tesoro: [IMG("tesoro"), "Tesoro · Escudriña", "Los doce cantos [bloques], los lauros y los hallazgos de cada verso que lees de verdad."],
  arbol: [IMG("arbol"), "Árbol de la siembra · Escudriña", "Quienes llegaron por tu enlace y quienes llegaron por el de ellos."],
};
// primer tramo de la ruta → sección (lo que no está aquí usa la portada)
const DE = { "": "inicio", libros: "lectura", niveles: "lectura", mapa: "atlas", constelacion: "constelacion", sinopsis: "sinopsis", raices: "raices", raiz: "raices",
  lema: "concordancia", analizar: "concordancia", buscar: "concordancia", cronologia: "cronologia", "fuente-q": "fuente-q", datos: "estudios", fechas: "estudios",
  falacias: "estudios", ranking: "ranking", planes: "planes", paralelos: "paralelos", apocrifos: "apocrifos", escudrina: "escudrina" };
const DE_JUEGO = { coloso: "coloso", ajedrez: "ajedrez", juntos: "juntos", sala: "juntos", c: "juntos", compania: "juntos", companias: "juntos", mundo: "mundo",
  clasificacion: "mundo", liga: "mundo", prestigio: "mundo", tesoro: "tesoro", arbol: "arbol" };
// página estática canónica equivalente a cada sección (para que los buscadores indexen el contenido real y no el puente /s/)
const CANON = { inicio: "/", lectura: "/biblia/", atlas: "/atlas-biblico/", constelacion: "/constelacion-lexica/", sinopsis: "/sinopsis-evangelios/",
  raices: "/raices-griegas/", concordancia: "/concordancia-strong/", cronologia: "/cronologia-biblica/", "fuente-q": "/fuente-q/", estudios: "/manuscritos/",
  ranking: "/ranking-traducciones/", planes: "/planes-de-lectura/", paralelos: "/paralelos-antigua-voluntad/", apocrifos: "/apocrifos-y-gnosticos/",
  escudrina: "/escudrina/", coloso: "/escudrina/", ajedrez: "/escudrina/", juntos: "/comunidad/", mundo: "/comunidad/", tesoro: "/escudrina/", arbol: "/escudrina/" };
const SLUG_LIBRO = { MAT: "mateo", MRK: "marcos", LUK: "lucas", JHN: "juan", ACT: "hechos", ROM: "romanos", "1CO": "1-corintios", "2CO": "2-corintios",
  GAL: "galatas", EPH: "efesios", PHP: "filipenses", COL: "colosenses", "1TH": "1-tesalonicenses", "2TH": "2-tesalonicenses", "1TI": "1-timoteo",
  "2TI": "2-timoteo", TIT: "tito", PHM: "filemon", HEB: "hebreos", JAS: "jacobo", "1PE": "1-pedro", "2PE": "2-pedro", "1JN": "1-juan",
  "2JN": "2-juan", "3JN": "3-juan", JUD: "judas", REV: "revelacion" };
const dec = (x) => { try { return decodeURIComponent(x); } catch (e) { return x; } };
// los nombres de los libros, de los mismos datos del lector (46 KB): «Mattáy [Mateo]»
let LIBROS = null;
async function nombreLibro(env, url, c) {
  try {
    if (!LIBROS && env.ASSETS) { const r = await env.ASSETS.fetch(new URL("/datos/avance.json", url)); if (r.ok) LIBROS = Object.fromEntries(((await r.json()).libros || []).map((b) => [b.c, b])); }
    const b = LIBROS && LIBROS[c]; return b ? (b.t ? b.t + " [" + b.n + "]" : b.n) : "";
  } catch (e) { return ""; }
}
// el guion que lleva a la vista es siempre el mismo (su huella va en la política de seguridad)
const GUION = 'location.replace(document.getElementById("ir").getAttribute("href"))';
let HUELLA = null;
const huella = async () => HUELLA || (HUELLA = "sha256-" + btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(GUION))))));

export async function onRequest({ request, env }) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
  const url = new URL(request.url);
  let ruta = url.pathname.replace(/^\/s\/?/, "").replace(/\/+$/, "");
  if (ruta.length > 300 || !/^[A-Za-z0-9._~%:,;=+\-\/]*$/.test(ruta)) ruta = "";
  const cod = String(url.searchParams.get("i") || "").toLowerCase(), conCod = /^[a-z0-9]{4,12}$/.test(cod);
  const partes = ruta.split("/").filter(Boolean).map(dec);
  const p0 = String(partes[0] || "").split("?")[0];
  let k = DE[p0.toLowerCase()] || "inicio";
  if (k === "escudrina") k = DE_JUEGO[String(partes[1] || "").split("?")[0].toLowerCase()] || "escudrina";
  let [img, titulo, desc] = SEC[k];
  let canon = url.origin + (CANON[k] || "/");
  if (p0.toLowerCase() === "falacias") canon = url.origin + "/falacias-logicas/";
  else if (p0.toLowerCase() === "fechas") canon = url.origin + "/cronologia-biblica/";
  else if (p0.toLowerCase() === "analizar") canon = url.origin + "/griego-koine/";
  // un libro, un capítulo, un verso o un tramo: «Mattáy [Mateo] 5:3–12 · Biblia Exacta»
  if (/^[1-3A-Z]{3}$/.test(p0)) {
    [img, , desc] = SEC.lectura;
    const n = await nombreLibro(env, url, p0), cap = /^\d{1,3}$/.test(partes[1] || "") ? partes[1] : "", p2v = /^\d{1,3}(-\d{1,3})?$/.test(partes[2] || ""), v = (p2v ? partes[2] : (/^\d{1,3}(-\d{1,3})?$/.test(partes[3] || "") ? partes[3] : "")).replace("-", "–");
    titulo = n ? n + (cap ? " " + cap + (v ? ":" + v : "") : "") + " · Biblia Exacta" : SEC.lectura[1];
    desc = "Léelo palabra por palabra del griego en Biblia Exacta: cada palabra con su análisis, sus manuscritos y su familia.";
    if (SLUG_LIBRO[p0]) canon = url.origin + "/biblia/" + SLUG_LIBRO[p0] + "/" + (cap ? cap + "/" : "");
  }
  // al lector: la ruta tal cual (ya codificada); con código, por la invitación. Un tramo «3-12» abre en su primer verso.
  const r2 = ruta.replace(/^([1-3A-Z]{3}\/\d{1,3}(?:\/[loa])?\/\d{1,3})-\d{1,3}$/, "$1");
  const destino = "/#/" + (conCod ? "escudrina/i/" + cod + "/" + (r2 || "inicio") : r2);
  const propia = url.origin + "/s/" + ruta + (conCod ? "?i=" + cod : "");
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(titulo)}</title><meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#09090a">
<meta name="robots" content="noindex, follow"><link rel="canonical" href="${esc(canon)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Biblia Exacta"><meta property="og:locale" content="es_LA">
<meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(propia)}">
<meta property="og:image" content="${esc(url.origin + img)}"><meta property="og:image:secure_url" content="${esc(url.origin + img)}"><meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(titulo)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(titulo)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(url.origin + img)}">
<link rel="icon" href="/favicon.ico">
<style>html,body{margin:0;min-height:100vh;background:#07070a;color:#ece5d6;font:17px/1.5 Georgia,serif}body{display:grid;place-items:center}a{color:#e8cf94;letter-spacing:.04em}</style>
</head><body><a id="ir" href="${esc(destino)}">Abrir en Biblia Exacta</a><script>${GUION}</script></body></html>`;
  return new Response(request.method === "HEAD" ? null : html, { headers: {
    "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=600", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin",
    "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src '" + (await huella()) + "'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  } });
}
