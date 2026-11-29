// Nombres sin declarar (AO4 G, BiEx, 28-nov-2026): ningún script usa un nombre que nadie declara (ESLint «no-undef»). Así
// fallaron en los teléfonos «swReg» y «sinMovimiento», que ninguna otra prueba tocaba.
// Uso: node .github/pruebas/nombres.js          (necesita eslint@9 y globals)
const path = require("path"), fs = require("fs"), cp = require("child_process");
const { ESLint } = require("eslint"), globals = require("globals");
const RAIZ = path.resolve(__dirname, "..", "..");
// Nombres que un script toma de otro o de fuera del navegador. Cada uno con su motivo; el que otro script define se comprueba.
const AJENOS = [
  { en: "app.js", nombre: "BiExJuego", loDefine: "juego.js", motivo: "lo publica juego.js; app.js pregunta antes por window.BiExJuego" },
  { en: "busqueda.js", nombre: "module", motivo: "solo si el archivo corre en Node (se pregunta con typeof)" },
  { en: "busqueda.js", nombre: "Buffer", motivo: "solo en Node, cuando no existe atob" },
];
const archivos = cp.execFileSync("git", ["ls-files", "-z", "*.js"], { cwd: RAIZ, encoding: "utf8" }).split("\0").filter((f) => f && !f.startsWith(".github/"));
const ajenos = (f) => Object.fromEntries(AJENOS.filter((a) => a.en === f).map((a) => [a.nombre, "readonly"]));
const de = (f) => (f === "sw.js" ? globals.serviceworker : f.startsWith("functions/") ? globals.serviceworker : globals.browser);
(async () => {
  let fallos = 0;
  for (const a of AJENOS) {
    if (a.loDefine && !new RegExp(`window\\.${a.nombre}\\s*=`).test(fs.readFileSync(path.join(RAIZ, a.loDefine), "utf8"))) { fallos++; console.log(`✗ ${a.loDefine} ya no define ${a.nombre}`); }
  }
  for (const f of archivos) {
    const eslint = new ESLint({
      cwd: RAIZ, overrideConfigFile: true, allowInlineConfig: false,
      overrideConfig: [{ files: ["**/*.js"], languageOptions: { ecmaVersion: "latest", sourceType: f.startsWith("functions/") ? "module" : "script", globals: { ...de(f), ...ajenos(f) } }, rules: { "no-undef": "error" } }],
    });
    const [r] = await eslint.lintFiles([f]);
    for (const m of r.messages) { fallos++; console.log(`✗ ${f}:${m.line}:${m.column} ${m.message}`); }
  }
  if (archivos.length < 6) { fallos++; console.log("✗ se revisaron muy pocos scripts"); }
  console.log(fallos ? `✗ nombres: ${fallos} problema(s)` : `✓ nombres: ${archivos.length} scripts sin nombres sin declarar`);
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.log("✗ " + e.message); process.exit(1); });
