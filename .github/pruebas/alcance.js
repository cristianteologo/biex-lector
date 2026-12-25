// Alcance conservador de la revisión automática (BiEx, 25-dic-2026).
// Cuando una propuesta cambia solo datos puros (textos en paralelo, apócrifos, Jünemann, léxicos,
// manuscritos o medios), evita correr trabajos de interfaz o 3D que no dependen de esos archivos.
// Ante cualquier archivo de código, estilos, configuración, pruebas o ruta desconocida, corre la
// revisión completa (criterio cerrado por defecto: ante la duda, nunca se omite nada).
//
// La revisión corre la copia de este archivo que está en la rama base, para que una propuesta no
// pueda rebajar el criterio que la juzga.
//
// Uso:
//   node .github/pruebas/alcance.js --autoprueba
//   REPO=dueño/nombre PR=número node .github/pruebas/alcance.js   (escribe salidas en GITHUB_OUTPUT)
const cp = require("child_process");
const fs = require("fs");

// Subcarpetas y archivos de datos puros de estudio/paralelos que no alteran la interfaz ni las escenas 3D
const SOLO_ESTUDIO = [
  /^datos\/paralelos\/.+/,
  /^datos\/av\/.+/,
  /^datos\/nv\/jnm\/.+/,
  /^datos\/apocrifos\/.+/,
  /^datos\/lexicos\/.+/,
  /^datos\/manuscritos\/.+/,
  /^datos\/refs\/.+/,
  /^datos\/fuente_q\/.+/,
  /^datos\/(?:cronologia|estudios|lugares|archivos)\.json$/,
  /^biblia\/.+/,
  /^sitemap(?:[-_a-z0-9]*)?\.xml$/,
  /^README\.md$/,
];

// Datos del texto bíblico principal, análisis y búsqueda: sí pueden afectar capitular, variantes, portada, avisos y maquetación
const DATOS_LIBROS = [
  /^datos\/libros\/.+/,
  /^datos\/analisis\/.+/,
  /^datos\/busqueda\/.+/,
  /^datos\/(?:tablas|destacados|avance)\.json$/,
];

// Recursos multimedia e imágenes: requieren comprobación de 404 y alta definición (calidad) además de base
const SOLO_MEDIA = [
  /^img\/.+/,
  /^voz\/.+/,
  /^koine\/.+/,
  /^datos\/audio\/.+/,
  /^datos\/koine-audio\.json$/,
  /^datos\/archivos\.json$/,
];

const coincide = (ruta, patrones) => patrones.some((re) => re.test(ruta));

function clasificar(archivos) {
  const rutas = [...new Set((archivos || []).flatMap((a) => (typeof a === "string" ? [a] : [a.filename, a.previous_filename])).filter(Boolean))];
  const completo = {
    modo: "completo",
    completo: true,
    base_libros: true,
    ui_libros: true,
    ui_completa: true,
    calidad: true,
    escenas: true,
    razon: "toca código, estilos, configuración, pruebas o rutas fuera de datos puros",
  };
  if (!rutas.length) return { ...completo, razon: "lista vacía: se corre todo por seguridad" };

  if (rutas.every((r) => coincide(r, SOLO_ESTUDIO))) {
    return {
      modo: "solo_datos_estudio",
      completo: false,
      base_libros: false,
      ui_libros: false,
      ui_completa: false,
      calidad: false,
      escenas: false,
      razon: "solo datos de estudio/paralelos/apócrifos/páginas fijas y sello",
    };
  }
  if (rutas.every((r) => coincide(r, SOLO_MEDIA))) {
    return {
      modo: "solo_media",
      completo: false,
      base_libros: false,
      ui_libros: false,
      ui_completa: false,
      calidad: true,
      escenas: false,
      razon: "solo imágenes o audios y sello (corre base + calidad 3x/404)",
    };
  }
  if (rutas.every((r) => coincide(r, SOLO_ESTUDIO) || coincide(r, DATOS_LIBROS))) {
    return {
      modo: "solo_datos_libros",
      completo: false,
      base_libros: true,
      ui_libros: true,
      ui_completa: false,
      calidad: true,
      escenas: false,
      razon: "solo datos de libros/análisis/búsqueda y sello (corre base completa de libros, pantallas, solapes, calidad, portada y traspaso)",
    };
  }
  return completo;
}

function autoprueba() {
  const casos = [
    ["vacío -> completo", [], "completo"],
    ["solo paralelos + archivos.json", ["datos/paralelos/GEN/1.json", "datos/archivos.json"], "solo_datos_estudio"],
    ["solo Jünemann + apócrifos + biblia", ["datos/nv/jnm/JHN.json", "datos/apocrifos/TOB.json", "biblia/JHN/1/index.html", "datos/archivos.json"], "solo_datos_estudio"],
    ["solo README", ["README.md"], "solo_datos_estudio"],
    ["solo datos/libros + tablas", ["datos/libros/MRK.json", "datos/tablas.json", "datos/archivos.json"], "solo_datos_libros"],
    ["datos/libros + paralelos mezclados -> solo_datos_libros", ["datos/libros/JHN.json", "datos/paralelos/ISA/9.json", "datos/archivos.json"], "solo_datos_libros"],
    ["solo imágenes WebP + archivos.json", ["img/ola7/pieza.webp", "datos/archivos.json"], "solo_media"],
    ["solo audio koiné + manifiesto", ["koine/001.ogg", "datos/koine-audio.json", "datos/archivos.json"], "solo_media"],
    ["paralelos + paralelos.js -> completo", ["datos/paralelos/GEN/1.json", "paralelos.js", "datos/archivos.json"], "completo"],
    ["libros + app.js -> completo", ["datos/libros/MRK.json", "app.js"], "completo"],
    ["app.css -> completo", ["app.css"], "completo"],
    ["juego.js -> completo", ["juego.js"], "completo"],
    ["coloso3d.js -> completo", ["coloso3d.js"], "completo"],
    ["ser3d.js -> completo", ["ser3d.js"], "completo"],
    ["sw.js -> completo", ["sw.js"], "completo"],
    ["index.html -> completo", ["index.html"], "completo"],
    ["_headers -> completo", ["_headers"], "completo"],
    ["wix/sellar.py -> completo", ["wix/sellar.py"], "completo"],
    ["functions/s/[[ruta]].js -> completo", ["functions/s/[[ruta]].js"], "completo"],
    [".github/workflows/revision.yml -> completo", [".github/workflows/revision.yml"], "completo"],
    [".github/pruebas/alcance.js -> completo", [".github/pruebas/alcance.js"], "completo"],
    ["ruta desconocida -> completo", ["datos/nuevo_formato/algo.json"], "completo"],
    ["renombrado desde app.js a README.md -> completo", [{ filename: "README.md", previous_filename: "app.js" }], "completo"],
    ["datos + media mezclados -> completo (conservador)", ["datos/paralelos/GEN/1.json", "img/x.webp"], "completo"],
  ];
  const fallos = [];
  for (const [nombre, entrada, esperado] of casos) {
    const r = clasificar(entrada);
    if (r.modo !== esperado) fallos.push(`${nombre}: dio ${r.modo}, esperado ${esperado}`);
  }
  if (fallos.length) {
    console.log("✗ alcance: " + fallos.length + " caso(s) mal clasificados:\n  " + fallos.join("\n  "));
    process.exit(1);
  }
  console.log(`✓ alcance: ${casos.length} casos de autoprueba correctos`);
}

autoprueba();

if (!process.argv.includes("--autoprueba")) {
  const { REPO, PR, GITHUB_OUTPUT } = process.env;
  let r;
  if (!REPO || !PR) {
    r = clasificar([]);
  } else {
    try {
      const archivos = JSON.parse(cp.execFileSync("gh", ["api", "--paginate", "--slurp", `repos/${REPO}/pulls/${PR}/files?per_page=100`], { encoding: "utf8", maxBuffer: 1 << 26 })).flat();
      r = clasificar(archivos);
      console.log(`Archivos analizados: ${archivos.length}`);
    } catch (e) {
      console.log("⚠ no se pudo leer la lista de archivos; se corre la revisión completa:", (e.message || "").slice(0, 160));
      r = clasificar([]);
    }
  }
  console.log(`Modo de revisión: ${r.modo} (${r.razon})`);
  const pares = [
    ["modo", r.modo],
    ["completo", String(r.completo)],
    ["base_libros", String(r.base_libros)],
    ["ui_libros", String(r.ui_libros)],
    ["ui_completa", String(r.ui_completa)],
    ["calidad", String(r.calidad)],
    ["escenas", String(r.escenas)],
  ];
  for (const [k, v] of pares) console.log(`  ${k}=${v}`);
  if (GITHUB_OUTPUT) {
    fs.appendFileSync(GITHUB_OUTPUT, pares.map(([k, v]) => `${k}=${v}\n`).join(""));
  }
}
