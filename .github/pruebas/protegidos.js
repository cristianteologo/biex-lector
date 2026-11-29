// Archivos protegidos (AO4 E, BiEx, 28-nov-2026): una propuesta que toca datos/, wix/, sw.js, _headers, functions/ o .github/
// solo pasa si lleva la etiqueta «acordado», puesta por la cuenta dueña del repositorio. datos/archivos.json no cuenta: lo
// escribe wix/sellar.py y la revisión ya comprueba que sea exactamente el suyo.
// La revisión corre la copia de este archivo que está en la rama base, no la de la propuesta.
// Uso en la revisión: REPO=dueño/nombre PR=número DUENO=dueño node protegidos.js      (usa gh con GH_TOKEN)
// Solo las muestras:  node .github/pruebas/protegidos.js --muestras
const cp = require("child_process");
const ETIQUETA = "acordado";
const PROTEGIDO = /^(?:(?:datos|wix|functions|\.github)\/|(?:sw\.js|_headers)$)/;
const LIBRE = new Set(["datos/archivos.json"]);

// archivos: [{filename, previous_filename}] · etiquetas: [nombre] · eventos: [{event, label, actor}] en orden
function juzgar({ archivos, etiquetas, eventos, dueno }) {
  const tocados = [...new Set(archivos.flatMap((a) => [a.filename, a.previous_filename]).filter(Boolean))].filter((f) => PROTEGIDO.test(f) && !LIBRE.has(f)).sort();
  if (!tocados.length) return { ok: true, tocados, razon: "no toca archivos protegidos" };
  if (!etiquetas.includes(ETIQUETA)) return { ok: false, tocados, razon: `falta la etiqueta «${ETIQUETA}»: se pone cuando el cambio está acordado` };
  const puesta = eventos.filter((e) => e.event === "labeled" && e.label && e.label.name === ETIQUETA).pop();
  if (!puesta || !puesta.actor || puesta.actor.login.toLowerCase() !== dueno.toLowerCase()) return { ok: false, tocados, razon: `la etiqueta «${ETIQUETA}» la pone la cuenta dueña del repositorio` };
  return { ok: true, tocados, razon: `acordado (etiqueta puesta por ${puesta.actor.login})` };
}
function muestras() {
  const ev = (login) => [{ event: "labeled", label: { name: ETIQUETA }, actor: { login } }];
  const f = (...n) => n.map((filename) => ({ filename }));
  const casos = [
    [f("app.js", "datos/archivos.json", "index.html"), [], [], true],
    [f("sw.js"), [], [], false], [f("_headers"), [], [], false], [f("datos/estudios.json"), [], [], false],
    [f("wix/sellar.py"), [], [], false], [f("functions/api/x.js"), [], [], false], [f(".github/workflows/revision.yml"), [], [], false],
    [[{ filename: "otro.js", previous_filename: "sw.js" }], [], [], false],
    [f("img/sw.js", "docs/_headers"), [], [], true],
    [f("sw.js"), [ETIQUETA], ev("Dueno"), true], [f("sw.js"), [ETIQUETA], ev("otra"), false], [f("sw.js"), [ETIQUETA], [], false],
    [f("sw.js"), [], ev("dueno"), false], [f("sw.js"), [ETIQUETA], [...ev("dueno"), ...ev("otra")], false],
  ];
  const mal = casos.filter(([archivos, etiquetas, eventos, ok]) => juzgar({ archivos, etiquetas, eventos, dueno: "dueno" }).ok !== ok);
  if (mal.length) { console.log("✗ protegidos: " + mal.length + " muestra(s) mal juzgada(s): " + JSON.stringify(mal)); process.exit(1); }
  console.log(`✓ protegidos: ${casos.length} muestras bien juzgadas`);
}
muestras();
if (!process.argv.includes("--muestras")) {
  const { REPO, PR, DUENO } = process.env;
  if (!REPO || !PR || !DUENO) { console.log("✗ faltan REPO, PR o DUENO"); process.exit(1); }
  // se pregunta en el momento (no al abrirse la revisión): así vale también al repetirla después de poner la etiqueta
  const pedir = (ruta) => JSON.parse(cp.execFileSync("gh", ["api", "--paginate", "--slurp", `repos/${REPO}/${ruta}`], { encoding: "utf8", maxBuffer: 1 << 26 })).flat();
  const r = juzgar({ archivos: pedir(`pulls/${PR}/files?per_page=100`), etiquetas: pedir(`issues/${PR}/labels?per_page=100`).map((l) => l.name), eventos: pedir(`issues/${PR}/events?per_page=100`), dueno: DUENO });
  if (r.tocados.length) console.log("Archivos protegidos de la propuesta:\n  " + r.tocados.join("\n  "));
  console.log((r.ok ? "✓ " : "✗ ") + r.razon);
  process.exit(r.ok ? 0 : 1);
}
