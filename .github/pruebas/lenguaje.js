// Lenguaje público (AO4 C, BiEx, 28-nov-2026): reglas que ya son públicas y valen para todo texto de la página, sus avisos y
// su puerta: «verso», «Nueva Voluntad», fechas a.H.D. y d.H.D., nunca «sorteo», ningún posesivo ante «poder», ningún
// «Maestro» como título o rango y «originario» (no «original») para el texto, el idioma y los manuscritos.
// No se revisa la traducción (datos/libros, datos/nv, datos/juego, datos/tablas.json… y los versos de biblia/): es el texto.
// Uso: node .github/pruebas/lenguaje.js          (necesita acorn y acorn-walk; no necesita servidor ni navegador)
const fs = require("fs"), path = require("path"), cp = require("child_process"), acorn = require("acorn"), walk = require("acorn-walk");
const RAIZ = path.resolve(__dirname, "..", "..");
const L = "(?<![\\p{L}\\p{M}])", F = "(?![\\p{L}\\p{M}])";   // límite de palabra que entiende tildes
const re = (s, f = "giu") => new RegExp(s, f);
const REGLAS = {
  verso: { re: re(L + "vers[ií]culos?" + F), di: "«verso», no «versículo»" },
  voluntad: { re: re(L + "(?:nuevo|antiguo|viejo)\\s+testamento" + F), di: "«Nueva Voluntad» y «Antigua Voluntad»", entreCorchetes: true },
  azar: { re: re(L + "sorte(?:os?|a[ns]?|ar(?:on|án?|se)?|ad[oa]s?|ando|amos|ó|é)" + F), di: "nunca «sorteo»: «aleatoriamente», «aleatoriedad»" },
  fechas: { re: re(L + "[ad]\\.\\s?C\\.|" + L + "a\\.\\s?e\\.\\s?c\\.|(?:[Aa]ntes|[Dd]espués) de Cristo", "gu"), di: "fechas a.H.D. y d.H.D." },
  poder: { re: re(L + "(?:tu|tus|mi|mis|su|sus|nuestr[oa]s?|vuestr[oa]s?)\\s+(?:propios?\\s+)?poder(?:es)?" + F), di: "ningún posesivo ante «poder»" },
  maestro: { re: re(L + "maestr[oa]s?" + F), di: "ningún «Maestro» en títulos, rangos ni textos de la interfaz" },
  originario: { re: re(L + "(?:idiomas?|lenguas?|textos?|manuscritos?)\\s+original(?:es)?" + F), di: "«originario» (o «texto base»), no «original»" },
  interno: { re: re(L + "prompt\\s+[a-z]" + F), di: "ninguna mención interna de prompts en textos públicos" },
  muerte: { re: re(L + "(?:muert[eo]s?|mortal(?:es)?)" + F), di: "nunca «muerte/muerto/mortal»: «fallecimiento», «fallecido», «letal/perecedero» (salvo «mar Muerto»)", sinMarMuerto: true },
};
// Cada excepción: archivo, regla, un trozo exacto del texto y su motivo.
const EXCEPCIONES = [
  { en: "busqueda.js", regla: "verso", texto: "verso versiculo versiculos pasaje", motivo: "palabras que el buscador pasa por alto cuando el lector las escribe" },
  { en: "datos/estudios.json", regla: "maestro", texto: "maestro de teología en Paris [París]", motivo: "grado académico histórico de Stephen [Esteban] Langton, no un título de la interfaz" },
  { en: "datos/estudios.json", regla: "originario", texto: "el texto original, la gramática, los manuscritos", motivo: "pendiente: se corrige en la herramienta que genera datos/, no a mano" },
  { en: "datos/lugares.json", regla: "muerte", texto: "San Ignacio Río Muerto", motivo: "nombre legal oficial de municipio en Sonora, México (GeoNames; BiEx, 3-dic-2026: nombres legales de ciudades se conservan)" },
];
// Muestras que la prueba debe señalar y dejar pasar: si una regla se rompe, la revisión lo dice antes de mirar la página.
const DEBE = { verso: "Lee un Versículo", voluntad: "El Nuevo Testamento", azar: "Sorteo semanal", fechas: "en el año 70 d.C.", poder: "Tu poder crece", maestro: "Gran Maestro", originario: "Idioma original", interno: "regla del Prompt B", muerte: "Tras su muerte mortal" };
const PASA = ["Washington, D.C.", "[Instituto para la Investigación del Nuevo Testamento]", "El poder en el ser interior", "para que se pueda poder", "70 d.H.D.", "versos de la Nueva Voluntad", "texto originario", "amaestrar", "suerte", "pronto volverá", "Yā́m hammélaḥ [mar Muerto]", "al fallecimiento de Shāʾū́l", "cuerpo perecedero"];

function hallar(texto) {
  const t = String(texto).normalize("NFC"), r = [];
  for (const [nombre, regla] of Object.entries(REGLAS)) {
    for (const m of t.matchAll(regla.re)) {
      // dentro de [ ] se traduce el nombre de una institución u obra («… [Centro … del Nuevo Testamento]»)
      if (regla.entreCorchetes && t.lastIndexOf("[", m.index) > t.lastIndexOf("]", m.index)) continue;
      // «mar Muerto» se admite: es el nombre histórico del lugar (BiEx, 3-dic-2026)
      if (regla.sinMarMuerto && /\bmar\s+$/i.test(t.slice(Math.max(0, m.index - 8), m.index))) continue;
      r.push({ regla: nombre, trozo: t.slice(Math.max(0, m.index - 60), m.index + m[0].length + 60).replace(/\s+/g, " ") });
    }
  }
  return r;
}
const fallos = [], usadas = new Set();
for (const [n, s] of Object.entries(DEBE)) if (!hallar(s).some((x) => x.regla === n)) fallos.push(`la regla «${n}» no señala «${s}»`);
for (const s of PASA) { const x = hallar(s); if (x.length) fallos.push(`la regla «${x[0].regla}» señala sin motivo «${s}»`); }
let textos = 0;
function ver(texto, archivo, donde) {
  textos++;
  const t = String(texto).normalize("NFC");
  for (const h of hallar(t)) {
    const i = EXCEPCIONES.findIndex((e) => e.en === archivo && e.regla === h.regla && t.includes(e.texto) && h.trozo.includes(e.texto.slice(0, 20)));
    if (i >= 0) { usadas.add(i); continue; }
    fallos.push(`${archivo}${donde}: ${REGLAS[h.regla].di} → …${h.trozo}…`);
  }
}
const lista = (...patrones) => cp.execFileSync("git", ["ls-files", "-z", "--", ...patrones], { cwd: RAIZ, encoding: "utf8", maxBuffer: 1 << 26 }).split("\0").filter(Boolean);
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), "utf8");

// 1) Todo texto escrito en los scripts (cadenas y plantillas; los comentarios no llegan al lector)
for (const f of lista("*.js").filter((f) => !f.startsWith(".github/"))) {
  const ast = acorn.parse(leer(f), { ecmaVersion: "latest", sourceType: f.startsWith("functions/") ? "module" : "script", allowHashBang: true, allowReturnOutsideFunction: true, locations: true });
  walk.full(ast, (n) => {
    if (n.type === "Literal" && typeof n.value === "string") ver(n.value, f, ":" + n.loc.start.line);
    else if (n.type === "TemplateElement") ver(n.value.cooked || "", f, ":" + n.loc.start.line);
  });
}
// 2) Páginas, manifiestos y textos sueltos (sin el texto de los versos: ni los renglones ni la muestra de los resúmenes)
const sinVersos = (l) => l.replace(/<p class="b-v"[\s\S]*?<\/p>/g, "").replace(/(traducido del griego palabra por palabra: )(?:\\.|[^"\\])*/g, "$1");
for (const f of lista("*.html", "*.webmanifest", "*.txt", "*.xml")) {
  leer(f).split("\n").forEach((l, i) => ver(sinVersos(l), f, ":" + (i + 1)));
}
// 3) Datos que son texto de la página, no traducción
function recorrer(o, archivo, ruta, solo) {
  if (typeof o === "string") { if (!solo || solo.includes(ruta.split(".").pop())) ver(o, archivo, " " + ruta); }
  else if (o && typeof o === "object") for (const k of Object.keys(o)) recorrer(o[k], archivo, ruta + "." + k, solo);
}
for (const f of lista("datos/estudios.json", "datos/cronologia.json", "datos/avance.json", "datos/lugares.json", "datos/puntuacion.json", "datos/paralelos/libros.json", "datos/paralelos/fuentes.json", "datos/apocrifos/catalogo.json", "datos/ambiente-audio.json", "datos/manuscritos", "widgets/*.json", "plantillas/*.json")) {
  if (f.endsWith(".json")) recorrer(JSON.parse(leer(f)), f, "", null);
}
// de la ayuda del buscador se muestra la respuesta («r»); «k» son las palabras que el lector puede escribir
recorrer(JSON.parse(leer("datos/busqueda/ayuda.json")), "datos/busqueda/ayuda.json", "", ["r", "t"]);

// 4) L43 (15-dic-2026): Escudriña dice lo mismo que el lector y que su propio menú
{
  const jg = leer("juego.js"), ap = leer("app.js");
  const secc = (jg.match(/const SECC = (\[\[[^\n]+\]\]);/) || [])[1];
  const nombres = secc ? JSON.parse(secc).map((x) => x[1]) : [];
  const guia = (jg.match(/"El menú del juego", "([^"]+)"/) || [])[1] || "";
  const orden = nombres.map((n) => guia.indexOf(n + " ("));
  if (!nombres.length || !guia) fallos.push("juego.js: no se halló el menú (SECC) o la guía «El menú del juego»: revisa la prueba");
  else if (orden.some((i) => i < 0) || orden.some((i, k) => k && i < orden[k - 1])) fallos.push("juego.js: la guía «El menú del juego» no nombra las secciones en el orden del menú (" + nombres.join(", ") + ")");
  const aviso = (t) => (t.match(/se construye semana a semana\. " \}\),\s*"([^"]+)"/) || [])[1];
  if (!aviso(ap) || aviso(ap) !== aviso(jg)) fallos.push("juego.js: el aviso «Biblia Exacta se construye semana a semana» de Escudriña no dice lo mismo que el del lector (app.js)");
}
EXCEPCIONES.forEach((e, i) => { if (!usadas.has(i)) console.log(`aviso: la excepción de ${e.en} («${e.texto}») ya no hace falta; quítala`); });
if (textos < 1000) fallos.push("se revisaron muy pocos textos (" + textos + "): la lista de archivos está mal");
if (fallos.length) { console.error("Lenguaje público: " + fallos.length + " falla(s)\n" + fallos.join("\n")); process.exit(1); }
console.log(`lenguaje público: ${textos} textos, ${Object.keys(REGLAS).length} reglas, ${usadas.size} excepciones con motivo ✓`);
