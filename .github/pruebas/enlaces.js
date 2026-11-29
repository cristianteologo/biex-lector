// Cero 404 propios (AO4 D, BiEx, 28-nov-2026): todo archivo del sitio que se nombra en las páginas, las hojas de estilo, los
// manifiestos, el mapa del sitio, la lista de archivos y los scripts existe. Sin navegador y sin red; lo que se pide al abrir
// cada vista lo repasa calidad.js.
// Uso: node .github/pruebas/enlaces.js          (necesita acorn y acorn-walk)
const fs = require("fs"), path = require("path"), cp = require("child_process"), acorn = require("acorn"), walk = require("acorn-walk");
const RAIZ = path.resolve(__dirname, "..", "..");
const PROPIO = "https://bibliaexacta.pages.dev/";
const CARPETAS = "biblia|comunidad|datos|escudrina|fuentes|icono|iconos|img|plantillas|voz|widgets|wix";
// Casos conocidos que no bloquean (⚠), con su motivo. Quien corrija uno lo quita de aquí.
const CONOCIDOS = [
  { en: "sw.js", ruta: "iconos/icon-192.png", motivo: "la carpeta es icono/; sw.js se cambia solo de acuerdo con BiEx" },
  { en: "app.js", ruta: "datos/koine-audio.json", motivo: "audio opcional: solo se pide si aparece en datos/archivos.json" },
];
const seguidos = new Set(cp.execFileSync("git", ["ls-files", "-z"], { cwd: RAIZ, encoding: "utf8", maxBuffer: 1 << 26 }).split("\0").filter(Boolean));
const carpetas = new Set([...seguidos].flatMap((f) => { const p = f.split("/"); return p.slice(0, -1).map((_, i) => p.slice(0, i + 1).join("/")); }));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), "utf8");
const fallos = [], avisos = new Set(); let vistos = 0;

function revisar(ref, desde, base) {
  let u = ref.trim().replace(/&amp;/g, "&");
  if (u.startsWith(PROPIO)) u = "/" + u.slice(PROPIO.length);
  if (!u || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u) || /[{}<>$*|\\]/.test(u)) return;   // externas, anclas y plantillas
  u = u.split(/[?#]/)[0];
  if (!u || u.startsWith("/api/") || u.startsWith("api/")) return;                          // las responde la puerta del juego
  let r = u.startsWith("/") ? u.slice(1) : path.posix.join(base, u);
  try { r = decodeURIComponent(r); } catch (e) { /* tal cual */ }
  r = path.posix.normalize(r || ".").replace(/\/$/, "");
  vistos++;
  const existe = r === "." || seguidos.has(r) || seguidos.has(r + "/index.html") || seguidos.has(r + ".html") || (u.endsWith("/") && carpetas.has(r) && seguidos.has(r + "/index.html"));
  if (existe) return;
  const c = CONOCIDOS.find((c) => c.en === desde && c.ruta === r);
  if (c) avisos.add(`⚠ ${desde}: ${r} no existe [conocido: ${c.motivo}]`);
  else fallos.push(`✗ ${desde}: «${ref}» → ${r} no existe`);
}
const lista = [...seguidos].filter((f) => !f.startsWith(".github/"));
for (const f of lista) {
  const base = path.posix.dirname(f);
  if (f.endsWith(".html")) {
    // el <script> en línea no es marcado: sus cadenas se revisan como las de los demás scripts
    const t = leer(f).replace(/(<script\b[^>]*>)[\s\S]*?(<\/script>)/gi, "$1$2");
    // las plantillas de wix/ se insertan en otro sitio: sus direcciones relativas no son de este
    if (f.startsWith("wix/")) continue;
    for (const m of t.matchAll(/\s(?:href|src|poster|data-src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) revisar(m[1] ?? m[2], f, base);
    for (const m of t.matchAll(/\ssrcset\s*=\s*"([^"]*)"/gi)) for (const s of m[1].split(",")) revisar(s.trim().split(/\s+/)[0], f, base);
    for (const m of t.matchAll(/<meta[^>]+content="(https:\/\/bibliaexacta\.pages\.dev\/[^"]*)"/gi)) revisar(m[1], f, base);
  } else if (f.endsWith(".css")) {
    for (const m of leer(f).matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]+))\s*\)/g)) revisar(m[1] ?? m[2] ?? m[3], f, base);
  } else if (f.endsWith(".webmanifest")) {
    const w = (o) => { if (Array.isArray(o)) o.forEach(w); else if (o && typeof o === "object") for (const k of Object.keys(o)) { if ((k === "src" || k === "url" || k === "start_url") && typeof o[k] === "string") revisar(o[k], f, base); else w(o[k]); } };
    w(JSON.parse(leer(f)));
  } else if (f === "sitemap.xml") {
    for (const m of leer(f).matchAll(/<loc>([^<]+)<\/loc>/g)) revisar(m[1], f, base);
  } else if (f === "datos/archivos.json") {
    for (const a of JSON.parse(leer(f)).archivos) revisar("/" + a[0], f, "");
  } else if (f.endsWith(".js") && !f.startsWith("wix/")) {
    // direcciones completas escritas en el código («icono/icon-192.png»); las que se arman por trozos se ven en el navegador
    const ast = acorn.parse(leer(f), { ecmaVersion: "latest", sourceType: f.startsWith("functions/") ? "module" : "script", allowHashBang: true, allowReturnOutsideFunction: true });
    const completa = new RegExp(`^(?:\\.?/)?(?:${CARPETAS})/[^\\s?#]*\\.[a-z0-9]{2,11}(?:[?#].*)?$`, "i");
    walk.full(ast, (n) => { if (n.type === "Literal" && typeof n.value === "string" && completa.test(n.value)) revisar(n.value.replace(/^\.?\//, "/").replace(/^(?!\/)/, "/"), f, ""); });
  }
}
for (const a of avisos) console.log(a);
for (const c of CONOCIDOS) if (![...avisos].some((a) => a.includes(c.en + ": " + c.ruta))) console.log(`aviso: el caso conocido ${c.en} → ${c.ruta} ya no aparece; quítalo`);
if (vistos < 1000) fallos.push("✗ se revisaron muy pocas direcciones (" + vistos + "): la lista de archivos está mal");
if (fallos.length) { console.error(fallos.slice(0, 60).join("\n") + `\n✗ enlaces: ${fallos.length} archivo(s) propios que no existen`); process.exit(1); }
console.log(`✓ enlaces: ${vistos} direcciones propias revisadas`);
