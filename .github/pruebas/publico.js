// Lo que se puede bajar del sitio (BiEx, 22-dic-2026, decisión 73): Cloudflare Pages publica la raíz entera del repositorio, así que
// todo archivo de trabajo que se guarde aquí queda a la vista de cualquiera si nadie lo impide. Esta guarda falla si:
// 1) hay un archivo de trabajo (guiones de Python o de consola, plantillas, documentos, configuración, parches, copias…) o cualquier
//    cosa de wix/ que no sea acceso.js, y su dirección no lleva a la portada en _redirects. Lo de .github/ ya va entero a la portada.
// 2) un archivo que se sirve, o una herramienta, lleva escrito el nombre de la cuenta dueña del repositorio. El nombre no se escribe
//    aquí: sale de la revisión automática (DUENO o GITHUB_REPOSITORY_OWNER) o del origen de esta copia. .github/CODEOWNERS es la única
//    excepción: GitHub lo exige para pedir la revisión, y no se sirve.
// Uso: node .github/pruebas/publico.js   (sin navegador, sin servidor y sin dependencias)
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const RAIZ = path.resolve(__dirname, "..", "..");
const TRABAJO = /(?:\.(?:py|pyc|ipynb|sh|bash|bat|ps1|md|markdown|ya?ml|toml|ini|cfg|conf|env|lock|patch|diff|sql|log|bak|old|orig|swp|tmp|zip|tar|gz|7z|docx?|xlsx?|pptx?|psd|ts|tsx|jsx|mjs)|\.plantilla\.[a-z0-9]+)$|(?:^|\/)(?:package(?:-lock)?\.json|Makefile|Dockerfile|node_modules\/.*)$/i;
const SE_SIRVEN_DE_WIX = new Set(["wix/acceso.js"]); // la carga la página oficial
const TEXTO = /\.(?:js|mjs|css|html|json|txt|xml|svg|webmanifest|py|md|ya?ml)$|^[^.]+$|^_/i;

// las direcciones con que Pages sirve un archivo: «x.html» también responde en «x», e «index.html» en su carpeta
const direcciones = (f) => ["/" + f].concat(/\.html$/i.test(f) ? ["/" + f.replace(/\.html$/i, "")] : []);
const reglas = (t) => t.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l) => { const [de, a] = l.split(/\s+/); return { a, re: new RegExp("^" + de.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$") }; });
const tapado = (f, rs) => direcciones(f).every((u) => { const r = rs.find((x) => x.re.test(u)); return r && r.a === "/"; });
const deTrabajo = (f) => !f.startsWith("functions/") && !["_redirects", "_headers"].includes(f) && (TRABAJO.test(f) || (f.startsWith("wix/") && !SE_SIRVEN_DE_WIX.has(f)));
const aLaVista = (archivos, rs) => archivos.filter((f) => deTrabajo(f) && !tapado(f, rs));

{ // muestras: la guarda tiene que ver cada caso
  const rs = reglas("/.github/* / 301\n/README.md / 301\n/wix/sellar.py / 301\n/wix/x.plantilla.html / 301\n/wix/y.plantilla* / 301\n/otro.py /mesa/ 301");
  const casos = [["app.js", false], ["wix/acceso.js", false], ["wix/sellar.py", false], ["wix/nuevo.py", true], ["wix/nuevo.js", true], ["notas.md", true], ["README.md", false],
    [".github/pruebas/x.js", false], ["wix/x.plantilla.html", true], ["wix/y.plantilla.html", false], ["otro.py", true], ["datos/avance.json", false], ["datos/copia.json.bak", true], ["functions/s/x.js", false], ["biblia/index.html", false]];
  const mal = casos.filter(([f, si]) => (aLaVista([f], rs).length > 0) !== si);
  if (mal.length) { console.log("✗ la guarda juzga mal: " + JSON.stringify(mal)); process.exit(1); }
  console.log("✓ " + casos.length + " muestras bien juzgadas");
}

const archivos = cp.execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: RAIZ, encoding: "utf8", maxBuffer: 1 << 26 }).split("\0").filter((f) => f && fs.existsSync(path.join(RAIZ, f)));
const fallos = [];
const vista = aLaVista(archivos, reglas(fs.readFileSync(path.join(RAIZ, "_redirects"), "utf8")));
for (const f of vista) fallos.push(f + ": es un archivo de trabajo y se puede bajar del sitio. Si no hace falta aquí, llévalo al repositorio privado; si hace falta, añade su línea en _redirects");

let dueno = process.env.DUENO || process.env.GITHUB_REPOSITORY_OWNER || "";
if (!dueno) { try { const m = /([\w.-]+)\/[\w.-]+?(?:\.git)?\/?$/.exec(cp.execFileSync("git", ["remote", "get-url", "origin"], { cwd: RAIZ, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()); dueno = m ? m[1] : ""; } catch (e) { /* sin origen */ } }
let leidos = 0;
if (dueno.length < 4) fallos.push("no se sabe la cuenta dueña del repositorio: da DUENO=<cuenta> para comprobar que no está escrita");
else for (const f of archivos) {
  if (f === ".github/CODEOWNERS" || !TEXTO.test(path.basename(f))) continue;
  leidos++;
  const i = fs.readFileSync(path.join(RAIZ, f), "latin1").toLowerCase().indexOf(dueno.toLowerCase());
  if (i >= 0) fallos.push(f + ": lleva escrito el nombre de la cuenta (posición " + i + ")");
}
if (fallos.length) { console.log("✗ " + fallos.join("\n✗ ")); console.log("✗ lo público: " + fallos.length + " fallo(s)"); process.exit(1); }
console.log("✓ lo público: de " + archivos.length + " archivos, ninguno de trabajo se puede bajar del sitio y ninguno de los " + leidos + " de texto lleva el nombre de la cuenta");
