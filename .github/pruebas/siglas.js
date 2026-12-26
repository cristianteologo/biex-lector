// Las siglas de los manuscritos en las notas de Swete (26-dic-2026). La copia digital de Swete trae, donde el impreso pone ℵ (Codex [Códice]
// Sinaiticus), el código «U+05D0»: salía así 18 113 veces, en 420 capítulos de los textos en paralelo, y nada lo avisaba. La prueba falla si:
//   1. en los textos en paralelo o en los demás libros antiguos queda escrito el código de un carácter («U+» y cuatro cifras) en vez del carácter;
//   2. la explicación de la nota («Donde el texto impreso lee…») no reconoce la sigla sola, con su mano o su corrector, o junto a otras.
// Los casos de la segunda parte se miraron en el impreso (tomo 3, páginas 59 y 112).
// Uso: node .github/pruebas/siglas.js     AUTOPRUEBA=1 estropea a propósito una nota y una explicación, y comprueba que las ve
const fs = require("fs"), path = require("path");
const RAIZ = path.join(__dirname, "..", ".."), DATOS = path.join(RAIZ, "datos");
// Aquí el código no está por ℵ (mirado en el impreso; tomo 2, páginas 435 y 437; tomo 3, página 75): en los tres primeros tapa el principio de una
// palabra, que en el escaneo cae en el doblez de la página; en el último, sobra. Al corregirlos, se quitan de la lista.
const TAPAN = {
  "PRO 10:17": "om U+05D0κοιας ", // el impreso: om δικαιας
  "PRO 10:19": "εκ- U+05D0ευξη αμαρτιαν]", // εκφευξη αμαρτιαν]
  "PRO 11:12": "| U+05D0ρονιμος]", // φρονιμος]
  "ZEC 1:17": "+ U+05D0κς A", // + κς A
};
const CASOS = [
  ["θεου] pr του ℵ", ["ℵ antepone «του»"]],
  ["μεινη] εμμινη ℵ* εμμεινῃ ℵc.b AQΓ αυτη η βουλη ℵ", ["ℵ (lo que escribió primero el copista) lee «εμμινη»", "ℵ (un corrector), A, Q y Γ leen «εμμεινῃ»", "ℵ lee «αυτη η βουλη»"]],
  ["ειπεν ℵAQΓ Ιασσουβ ℵ", ["ℵ, A, Q y Γ leen «ειπεν»", "ℵ lee «Ιασσουβ»"]],
  ["om τυραννοι Q* (hab Qmg) βαλλι ℵ* (βαλει ℵc.b)", ["Q (al margen) lo tiene", "ℵ (un corrector) lee «βαλει»"]],
  ["om η καρδια αυτου ℵ¹ (postea restit) θυσει] θυμιασει Q", ["ℵ (un corrector) omite «η καρδια αυτου»", "Donde el texto impreso lee «θυσει», Q lee «θυμιασει»"]],
];

function codigos(leer) {
  const malos = [], vistos = new Set(); let archivos = 0;
  const mira = (x, f, v) => {
    if (typeof x === "string") {
      let s = x;
      const k = f.replace(/^paralelos\/|\.json$/g, "").replace("/", " ") + ":" + v, t = TAPAN[k];
      if (t && s.includes(t)) { vistos.add(k); s = s.replace(t, ""); }
      const m = /U\+[0-9A-Fa-f]{4,6}/.exec(s);
      if (m) malos.push(`${f} ${v}: «…${s.slice(Math.max(0, m.index - 20), m.index + 24)}…»`);
    } else if (x && typeof x === "object") for (const [k, y] of Object.entries(x)) mira(y, f, v || (/^\d/.test(k) && !Array.isArray(x) ? k : ""));
  };
  const baja = (d) => { for (const e of fs.readdirSync(path.join(DATOS, d), { withFileTypes: true })) {
    const f = d + "/" + e.name;
    if (e.isDirectory()) baja(f); else if (f.endsWith(".json")) { archivos++; const s = leer(f); if (s.includes("U+")) mira(JSON.parse(s), f, ""); }
  } };
  baja("paralelos"); baja("apocrifos");
  for (const k of Object.keys(TAPAN)) if (!vistos.has(k)) malos.push(`${k}: ya no trae «${TAPAN[k]}»; quítalo de la lista TAPAN`);
  return { malos, archivos };
}
function explicaciones(codigo) {
  const a = codigo.indexOf("  function siglaManuscrito("), b = codigo.indexOf("  function aparato(ctx, v, V)");
  if (a < 0 || b < a) return ["no encuentro siglaManuscrito y explicarSwete en paralelos.js"];
  const D = { fuentes: JSON.parse(fs.readFileSync(path.join(DATOS, "paralelos", "fuentes.json"), "utf8")) };
  const explicar = new Function("D", codigo.slice(a, b) + "; return explicarSwete;")(D);
  const malos = [];
  for (const [nota, frases] of CASOS) { const e = explicar(nota); for (const f of frases) if (!e.includes(f)) malos.push(`«${nota}»: falta «${f}» en «${e}»`); }
  return malos;
}
const leer = (f) => fs.readFileSync(path.join(DATOS, f), "utf8"), codigo = fs.readFileSync(path.join(RAIZ, "paralelos.js"), "utf8");
if (process.env.AUTOPRUEBA) {
  const sucio = codigos((f) => (f === "paralelos/ISA/7.json" ? leer(f).replace("ℵ", "U+05D0") : leer(f))).malos;
  const sorda = explicaciones(codigo.replace(/ABCDFGMOQRTUΓℵ/, "ABCDFGMOQRTUΓ"));
  if (sucio.length !== 1 || !sorda.length) { console.error("AUTOPRUEBA: no vio el código puesto a propósito o la sigla sin reconocer", sucio, sorda); process.exit(1); }
  console.log("Autoprueba: ve el código en vez del carácter y la sigla sin reconocer.");
}
const { malos, archivos } = codigos(leer), sin = explicaciones(codigo);
for (const m of [...malos.slice(0, 30), ...sin]) console.error("✗ " + m);
if (malos.length || sin.length) { console.error(`${malos.length} códigos en vez de su carácter y ${sin.length} explicaciones sin la sigla.`); process.exit(1); }
console.log(`Siglas de los manuscritos: ${archivos} archivos sin códigos en vez de su carácter; la explicación reconoce ℵ sola, con su mano y junto a otras.`);
