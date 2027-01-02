// L16 (BiEx, 22-dic-2026: «todas ya, pero siempre y cuando no gastemos la cuota de cloudflare») · guarda de las páginas fijas de
// biblia/ (capítulos y versos) y de sus mapas.
// 1) CUOTA: ninguna de esas direcciones, ni nada de lo que cargan al abrirse, pasa por una función. Cloudflare Pages arma las rutas
//    desde la carpeta functions/ (o desde _routes.json, si existe): aquí se arman igual y se prueba dirección por dirección. Tampoco
//    pasan por una redirección ni llevan guiones que pidan algo al servidor. Así el alojamiento solo entrega archivos ya escritos, que
//    es gratis y sin límite; solo cuentan para la cuota las peticiones que corren una función.
// 2) CABEN: el total de archivos del sitio queda por debajo del tope con margen (el plan gratis admite 20 000 por sitio, de hasta 25 MiB).
// 3) AL DÍA: cada página dice exactamente lo que dicen los datos hoy (wix/versos.py --comprobar), y el aviso «Texto base, sin
//    revisar» está en las descripciones de los versos sin revisar y en ninguna otra.
// 4) IGUAL QUE EL LECTOR: el texto de cada verso es el que pinta la Lectura, comparado con el código real de app.js.
// 5) NOMBRES: los de lugar escritos a mano en las páginas de presentación son los del Atlas.
// Uso: node .github/pruebas/paginas_fijas.js   (necesita acorn y python3; sin navegador ni servidor)
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), acorn = require("acorn");
const R = path.resolve(__dirname, "..", ".."), SITIO = "https://bibliaexacta.pages.dev";
const TOPE = 20000, MARGEN = 1500, PESO = 25 * 1048576;
let fallos = 0;
const mal = (m) => { fallos++; console.log("✗ " + m); };
const bien = (m) => console.log("✓ " + m);
const leer = (f) => fs.readFileSync(path.join(R, f), "utf8");
const seguidos = cp.execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: R, encoding: "utf8", maxBuffer: 1 << 26 }).split("\0").filter((f) => f && fs.existsSync(path.join(R, f)));
const hay = new Set(seguidos);

// --- 1) las rutas que corren una función, como las arma Cloudflare Pages
const esc = (s) => s.replace(/[.+?^${}()|\\/]/g, "\\$&");
// functions/a/[b].js → /a/<algo>; functions/a/[[b]].js → /a y todo lo de debajo; index.js → la carpeta; _middleware.js → la carpeta entera
function rutaDe(archivo) {
  const p = archivo.replace(/^functions\//, "").replace(/\.(?:js|mjs|ts|jsx|tsx)$/, "").split("/");
  const ultimo = p[p.length - 1];
  if (ultimo === "_middleware") { const d = p.slice(0, -1); return { archivo, re: new RegExp("^" + d.map((x) => "/" + trozo(x)).join("") + "(?:/.*)?$") }; }
  if (ultimo === "index") p.pop();
  let re = "";
  for (const x of p) re += /^\[\[.+\]\]$/.test(x) ? "(?:/.*)?" : "/" + trozo(x);
  return { archivo, re: new RegExp("^" + re + "/?$") };
}
const trozo = (x) => (/^\[.+\]$/.test(x) ? "[^/]+" : x.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"));
const comodin = (p) => new RegExp("^" + esc(p).replace(/\[/g, "\\[").replace(/\]/g, "\\]").replace(/\*/g, ".*").replace(/:[A-Za-z]\w*/g, "[^/]+") + "$");
function cobradas(archivos, rutas) {
  const f = archivos.filter((x) => x.startsWith("functions/") && /\.(?:js|mjs|ts|jsx|tsx|wasm)$/.test(x)).map(rutaDe);
  if (archivos.includes("_worker.js") || archivos.some((x) => x.startsWith("_worker.js/"))) f.push({ archivo: "_worker.js", re: /^\/.*$/ });
  if (rutas) for (const i of rutas.include || []) f.push({ archivo: "_routes.json (" + i + ")", re: comodin(i) });
  return f;
}
const quien = (u, fn) => fn.find((x) => x.re.test(u));
{
  // muestras: la guarda tiene que ver cada manera de que una dirección pase por una función
  const casos = [
    [["functions/s/[[ruta]].js"], null, "/biblia/marcos/3/16/", false], [["functions/s/[[ruta]].js"], null, "/s/MRK/3/l/16", true],
    [["functions/_middleware.js"], null, "/biblia/marcos/3/16/", true], [["functions/biblia/_middleware.js"], null, "/biblia/marcos/3/16/", true],
    [["functions/[[todo]].js"], null, "/biblia/biblia.css", true], [["functions/biblia/[libro]/[cap]/[verso].js"], null, "/biblia/marcos/3/16/", true],
    [["functions/[x]/[y].js"], null, "/biblia/biblia.css", true], [["functions/e/[codigo].js"], null, "/e/abc", true],
    [["functions/sitemaps/index.js"], null, "/sitemaps/versos.xml", false], [["_worker.js"], null, "/biblia/", true],
    [["functions/s/[[ruta]].js"], { version: 1, include: ["/*"], exclude: [] }, "/biblia/marcos/3/16/", true],
  ];
  const errados = casos.filter(([a, r, u, si]) => !!quien(u, cobradas(a, r)) !== si);
  if (errados.length) { mal("la guarda juzga mal " + errados.length + " muestra(s): " + JSON.stringify(errados)); process.exit(1); }
  bien(casos.length + " muestras de rutas bien juzgadas (la guarda ve un _middleware, un comodín, un _worker.js y un _routes.json abierto)");
}
const funciones = cobradas(seguidos, hay.has("_routes.json") ? JSON.parse(leer("_routes.json")) : null);
const desvios = leer("_redirects").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l) => { const [de, a] = l.split(/\s+/); return { de, a, re: comodin(de) }; });
const paginas = seguidos.filter((f) => /^biblia\/.*index\.html$/.test(f)), versos = paginas.filter((f) => f.split("/").length === 5);
const mapas = seguidos.filter((f) => /^sitemaps\/.*\.xml$/.test(f));
{
  const pedidas = new Map(); // dirección → quién la pide
  const pedir = (u, por) => { u = u.replace(SITIO, "").split(/[?#]/)[0]; if (u.startsWith("/") && !pedidas.has(u)) pedidas.set(u, por); };
  const guion = [], externas = new Set(), hojas = new Set();
  for (const f of paginas) {
    pedir("/" + f.replace(/index\.html$/, ""), f);
    pedir("/" + f.replace(/\/index\.html$/, ""), f); // sin la barra final: el propio alojamiento la añade
    const t = leer(f);
    for (const m of t.matchAll(/<script\b([^>]*)>/g)) if (!/type="application\/ld\+json"/.test(m[1])) guion.push(f);
    if (/<(?:iframe|form|object|embed|video|audio)\b|\son\w+\s*=|http-equiv="refresh"/i.test(t)) guion.push(f);
    // lo que el navegador pide solo al abrir la página (no los enlaces que alguien toca)
    for (const m of t.matchAll(/<link\b[^>]*>/g)) if (/rel="(?:stylesheet|icon|apple-touch-icon|preload|manifest|modulepreload|prefetch|prerender|preconnect)"/.test(m[0])) { const h = /href="([^"]+)"/.exec(m[0])[1]; if (/^https?:/.test(h) && !h.startsWith(SITIO)) externas.add(h); else { pedir(h, f); if (/rel="stylesheet"/.test(m[0])) hojas.add(h.split("?")[0].slice(1)); } }
    for (const m of t.matchAll(/\s(?:src|srcset|poster)="([^"]+)"/g)) pedir(m[1].split(/\s/)[0], f);
    for (const m of t.matchAll(/<meta property="og:image" content="([^"]+)"/g)) pedir(m[1], f); // la pide quien arma una vista previa
  }
  for (const h of hojas) for (const m of leer(h).matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) pedir(m[1].startsWith("/") ? m[1] : "/" + path.posix.join(path.posix.dirname(h), m[1]), h);
  for (const f of mapas.concat(["sitemap.xml", "robots.txt", "favicon.ico"])) pedir("/" + f, f);
  const enMapas = new Set(mapas.concat(["sitemap.xml"]).flatMap((f) => [...leer(f).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])));
  for (const u of enMapas) pedir(u, "los mapas del sitio");
  const cobra = [], desvia = [], falta = [];
  for (const [u, por] of pedidas) {
    const fn = quien(u, funciones); if (fn) cobra.push(u + " → " + fn.archivo + " (" + por + ")");
    const d = desvios.find((x) => x.re.test(u)); if (d) desvia.push(u + " → " + d.de + " (" + por + ")");
    const r = u.slice(1); if (!(hay.has(r) || hay.has(r + "index.html") || hay.has(r + "/index.html") || r === "")) falta.push(u + " (" + por + ")");
  }
  for (const [l, q] of [[cobra, "pasa por una función y gastaría la cuota"], [desvia, "pasa por una redirección"], [falta, "no es un archivo del sitio"], [guion, "lleva un guion, un formulario o un marco"], [[...externas], "se pide a otro sitio"]])
    if (l.length) mal(l.length + " dirección(es): " + q + ":\n    " + l.slice(0, 5).join("\n    "));
  if (!cobra.length && !desvia.length && !falta.length && !guion.length && !externas.size)
    bien("cuota: " + pedidas.size + " direcciones (" + paginas.length + " páginas, " + mapas.length + " mapas y todo lo que cargan) son archivos fijos; ninguna pasa por las " + funciones.length + " funciones del sitio");
  const sinMapa = versos.filter((f) => !enMapas.has(SITIO + "/" + f.replace(/index\.html$/, "")));
  if (sinMapa.length) mal(sinMapa.length + " verso(s) no están en los mapas: " + sinMapa[0]); else bien("los " + versos.length + " versos están en los mapas de sitemaps/");
  if (!leer("robots.txt").includes("Sitemap: " + SITIO + "/sitemaps/versos.xml")) mal("robots.txt ya no anuncia sitemaps/versos.xml");
}

// --- 2) caben
{
  const n = seguidos.length, pesados = seguidos.filter((f) => fs.statSync(path.join(R, f)).size > PESO);
  if (n > TOPE - MARGEN) mal("el sitio tiene " + n + " archivos: quedan menos de " + MARGEN + " para el tope de " + TOPE); else bien("archivos: " + n + " de " + TOPE + " (quedan " + (TOPE - n) + ")");
  if (pesados.length) mal("archivo(s) de más de 25 MiB: " + pesados.join(", "));
}

// --- 3) al día
{
  const c = cp.spawnSync("python3", ["wix/versos.py", "--comprobar"], { cwd: R, encoding: "utf8" });
  if (c.status) mal("hay páginas que no dicen lo que dicen los datos\n" + (c.stdout + c.stderr).trim()); else console.log(c.stdout.trim());
  const libros = {}, slug = JSON.parse(cp.execFileSync("python3", ["-c", "import sys,json; sys.dont_write_bytecode=True; sys.path.insert(0,'wix'); import versos; print(json.dumps({v:k for k,v in versos.SLUG.items()}))"], { cwd: R, encoding: "utf8" }));
  let base = 0, otros = 0, errados = [];
  for (const f of versos) {
    const [, s, cap, v] = f.split("/"), b = (libros[s] = libros[s] || JSON.parse(leer("datos/libros/" + slug[s] + ".json")));
    const L = b.caps[cap].find((x) => x.v === +v), t = leer(f), d = (/<meta name="description" content="([^"]*)"/.exec(t) || [])[1] || "";
    const avisa = d.startsWith("Texto base, sin revisar. ") && t.includes('<p class="bv-estado">Texto base, sin revisar</p>');
    if (avisa !== (L.n === "base") || (L.n !== "base" && /sin revisar/.test(d))) errados.push(f); else if (avisa) base++; else otros++;
  }
  if (errados.length) mal(errados.length + " verso(s) con el aviso equivocado: " + errados.slice(0, 5).join(", ")); else bien("aviso «Texto base, sin revisar»: en los " + base + " versos sin revisar y en ninguno de los otros " + otros);
}

// --- 4) igual que el lector: el código real de la Lectura de app.js, con las opciones de fábrica
{
  const app = leer("app.js"), ast = acorn.parse(app, { ecmaVersion: "latest", sourceType: "script", allowHashBang: true }), trozos = {};
  (function recorrer(n) {
    if (!n || typeof n !== "object") return;
    if (n.type === "FunctionDeclaration" && n.id && ["rasgos", "oculto", "textoLectura"].includes(n.id.name) && !trozos[n.id.name]) trozos[n.id.name] = app.slice(n.start, n.end);
    if (n.type === "VariableDeclarator" && n.id && n.id.type === "Identifier" && ["F", "VOLADA", "LETRA_VOLADA", "OTRA_PAS", "OTRA_REF", "otraLectura", "CLASES", "corAct"].includes(n.id.name) && !trozos[n.id.name]) trozos[n.id.name] = "const " + app.slice(n.start, n.end) + ";";
    for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(recorrer); else if (v && typeof v.type === "string") recorrer(v); }
  })(ast);
  const piezas = ["F", "VOLADA", "LETRA_VOLADA", "OTRA_PAS", "OTRA_REF", "otraLectura", "rasgos", "corAct", "oculto", "CLASES", "textoLectura"], faltan = piezas.filter((k) => !trozos[k]);
  if (faltan.length) { mal("app.js ya no tiene " + faltan.join(", ") + ": pon al día esta prueba y wix/versos.py"); process.exit(1); }
  // un DOM mínimo: lo justo para textoLectura (h, fragmentos, spanGk)
  const nodo = (cls) => ({ cls, hijos: [], append(...x) { this.hijos.push(...x); } });
  const h = (tag, a) => { const n = nodo(a && a.class); if (a && a.text != null) n.hijos.push(String(a.text)); return n; };
  const spanGk = (s) => { const n = nodo("gr"); n.gr = true; n.hijos.push(s); n.textContent = s; return n; };
  const prefs = { lorg: true, cor: "todas", par: true, ang: true, sup: true }; // las de fábrica (app.js: prefs y OPC0)
  const lectura = new Function("h", "document", "spanGk", "prefs", "let corForzado = null, ampTodasLectura = false, opcForzado = null;\n" + piezas.map((k) => trozos[k]).join("\n") + "\nreturn textoLectura;")(h, { createDocumentFragment: () => nodo("") }, spanGk, prefs);
  const delLector = (L) => (L.o ? lectura(L.o, !!L.g && !L.a, { m: L.om, c: L.oc, x: L.ox, s: L.os, r: L.or, rl: true, g: L.g, n: L.n, v: L.v, sel: undefined }) : lectura(L.t, !!L.g, Object.assign({}, L, { sel: undefined, rl: true })));
  const unir = (lista) => { const out = []; for (const [cls, s, gr] of lista) { const u = out[out.length - 1]; if (u && u[0] === cls && !u[2] && !gr) u[1] += s; else if (s !== "") out.push([cls, s, gr]); } return JSON.stringify(out); };
  const tramosLector = (frag) => unir(frag.hijos.flatMap((x) => {
    if (typeof x === "string") return [["", x, false]];
    if (x.gr) return [["", x.textContent, true]];
    const cls = (x.cls || "").split(" ").filter(Boolean).sort().join(" ");
    return x.hijos.map((y) => (typeof y === "string" ? [cls, y, false] : [cls, y.hijos.join(""), true]));
  }));
  // la cursiva de una cita («*…*») llega hasta su final aunque lleve dentro el asterisco de las dos lecturas, y ese asterisco se ve (Marcos 1:17)
  {
    const tr = JSON.parse(tramosLector(lectura("Dijo: «*Vengan, y haré [haya hecho [constituido]]* a ustedes*». Fin", false, {})));
    const it = tr.filter(([c]) => c.split(" ").includes("it")).map(([, x]) => x).join("");
    if (it !== "Vengan, y haré [haya hecho [constituido]]* a ustedes") mal("la cursiva de una cita se corta en el asterisco de las dos lecturas: «" + it + "»");
    else bien("la cursiva de una cita llega hasta su final aunque lleve dentro el asterisco de las dos lecturas");
  }
  // la otra lectura de una palabra (otra voz u otro modo) se ve siempre en la Lectura; los sinónimos, solo el primero (BiEx, 30-dic-2026: «Siempre a la vista»)
  {
    const ve = (t) => JSON.parse(tramosLector(lectura(t, false, {}))).map(([, x]) => x).join("");
    const casos = [
      ["(ellos) se aproximan [vienen] [son aproximados] hacia", "(ellos) se aproximan [vienen] [son aproximados] hacia"],
      ["(que) les haya hecho [constituido] [haré [constituiré]]*?", "(que) les haya hecho [constituido] [haré [constituiré]]*?"],
      ["sentándose [residiéndose] [asentándose] [siendo sentado [residenciado] [asentado]],", "sentándose [residiéndose] [siendo sentado [residenciado]],"],
      ["ha estado siendo grabado [escrito] [ha estado grabándose [escribiéndose]]:", "ha estado siendo grabado [escrito] [ha estado grabándose [escribiéndose]]:"],
      ["he glorificado [honrado] [estimado] [considerado valioso]", "he glorificado [honrado]"], ["¡contamina [profana] [haz inmundo [común]]!", "¡contamina [profana]!"], ["abajo [según] [contra]* a", "abajo [según]* a"],
    ].filter(([t, q]) => ve(t) !== q);
    for (const [t, q] of casos) mal("la Lectura recorta mal: «" + t + "» sale «" + ve(t) + "» y debe salir «" + q + "»");
    // censo: toda alternativa que trae sus propias ampliaciones es otra lectura o uno de estos sinónimos; una nueva se clasifica aquí o en otraLectura
    const otra = new Function([trozos.OTRA_PAS, trozos.OTRA_REF, trozos.otraLectura].join("\n") + "\nreturn otraLectura;")(), VOL = /[ʰ-˿ᴬ-ᶿ⁰-₟ *]/;
    const SINONIMOS = /^(?:ha(?:z|ciendo) inmundo|hechos? inmundo|disrupción|región de diez|estimar|se [a-záéíóú ]+ \[(?:son|eran) )/; let vistas = 0; const dudas = new Set();
    for (const f of fs.readdirSync(path.join(R, "datos", "libros")).filter((x) => x.endsWith(".json"))) for (const vs of Object.values(JSON.parse(leer("datos/libros/" + f)).caps)) for (const v of vs) {
      const t = v.o || v.t || "", pila = []; let cierre = -2, prof = -1;
      for (let i = 0; i < t.length; i++) {
        if (t[i] === "⟪") { const z = t.indexOf("⟫", i); if (z > 0) { i = z; continue; } }
        if (t[i] === "[") { let j = i - 1; while (j >= 0 && VOL.test(t[j])) j--; pila.push([i, j >= 0 && j === cierre && prof === pila.length]); }
        else if (t[i] === "]" && pila.length) { const [a, alt] = pila.pop(), g = t.slice(a + 1, i); if (alt && !pila.length) { if (otra(g, t[i + 1])) vistas++; else if (g.includes("[") && !SINONIMOS.test(g)) dudas.add(g); } cierre = i; prof = pila.length; }
      }
    }
    for (const g of dudas) mal("alternativa sin clasificar (¿otra lectura o sinónimo?): [" + g + "]");
    if (vistas < 1500) mal("el censo de la otra lectura miró muy poco: " + vistas);
    if (!casos.length && !dudas.size && vistas >= 1500) bien("la otra lectura de una palabra se ve siempre en la Lectura (" + vistas + "); los sinónimos, solo el primero");
  }
  const pagina = new Map(cp.execFileSync("python3", ["wix/versos.py", "--tramos"], { cwd: R, encoding: "utf8", maxBuffer: 1 << 28, env: Object.assign({}, process.env, { PYTHONIOENCODING: "utf-8" }) }).trim().split("\n").map((l) => { const [c, cap, v, tr] = JSON.parse(l); return [c + " " + cap + ":" + v, unir(tr)]; }));
  let n = 0, distintos = 0;
  for (const f of fs.readdirSync(path.join(R, "datos", "libros")).filter((x) => x.endsWith(".json")).sort()) {
    const L = JSON.parse(leer("datos/libros/" + f));
    for (const [cap, vs] of Object.entries(L.caps)) for (const v of vs) {
      n++; const ref = L.c + " " + cap + ":" + v.v, a = tramosLector(delLector(v)), b = pagina.get(ref);
      if (a !== b && ++distintos <= 5) mal(ref + " no sale igual que en el lector\n    lector: " + a.slice(0, 400) + "\n    página: " + String(b).slice(0, 400));
    }
  }
  if (n !== versos.length) mal("hay " + n + " versos en los datos y " + versos.length + " páginas");
  if (distintos) mal(distintos + " de " + n + " versos no salen igual que en el lector (pon al día wix/versos.py)"); else bien("la Lectura de las " + n + " páginas es la misma del lector (texto y estilos de cada tramo)");
}
// --- 5) los nombres de lugar escritos a mano en las páginas de presentación son los del Atlas (salían «Ἀnτιόχεiα» y cinco más, 30-dic-2026)
{
  const app = leer("app.js"), i = app.indexOf("ATLAS_LUGARES ="), lug = new Map();
  for (const m of app.slice(i, app.indexOf("];", i)).matchAll(/\{"id"[^{}]*\}/g)) { const d = JSON.parse(m[0]); lug.set(d.tr.replace(/ de .*/, ""), d.n.replace(/ \(.*/, "").normalize("NFC")); }
  let vistos = 0; const malos = new Set();
  for (const f of seguidos.filter((x) => /^[a-z0-9-]+\/index\.html$/.test(x))) for (const m of leer(f).replace(/<[^>]*>/g, " ").matchAll(/([^\s[\]«»(){}",]+) \[([A-ZÁÉÍÓÚ][a-záéíóúñü]+)\]/g)) {
    const debe = lug.get(m[2]); if (!debe) continue; vistos++; if (m[1].normalize("NFC") !== debe) malos.add(f + ": «" + m[1] + " [" + m[2] + "]», y el Atlas dice «" + debe + "»");
  }
  if (lug.size < 40 || vistos < 10) mal("la comprobación de nombres miró muy poco: " + lug.size + " lugares y " + vistos + " menciones");
  if (malos.size) for (const x of malos) mal(x); else bien(vistos + " nombres de lugar de las páginas de presentación son los del Atlas");
}
if (fallos) { console.error("✗ páginas fijas: " + fallos + " fallo(s)"); process.exit(1); }
console.log("✓ páginas fijas: no gastan cuota, caben, están al día y dicen lo mismo que el lector");
