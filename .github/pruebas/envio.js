// Contrato de envío (M1, BiEx, 29-nov-2026): todo nombre que la página MANDA al servidor del juego en el cuerpo de un POST o un
// PUT lo lee esa ruta del servidor. El contrato de datos (contrato.js) vigila lo que la página lee; este, lo que manda: así se
// perdieron todas las victorias del ajedrez del 23 al 29-nov (la página mandaba { rival, elo } y la ruta leía { figura, turnos,
// modo }). Un nombre que la ruta no lee, o una ruta que el servidor no tiene, hace fallar la revisión automática.
// Uso: node .github/pruebas/envio.js                                   revisión (solo lee el código de la página)
//      node .github/pruebas/envio.js --servidor <carpeta de biex-juego>   rehace .github/contrato/envio.json
// envio.json guarda, de cada ruta que la página usa, solo los nombres del cuerpo que el servidor lee (nada más del código
// privado). Se rehace con el código real del servidor cuando la página manda algo nuevo; si no se tiene acceso, se pide.
const fs = require("fs"), path = require("path"), acorn = require("acorn"), walk = require("acorn-walk");
const RAIZ = path.resolve(__dirname, "..", ".."), DIR = path.join(RAIZ, ".github", "contrato");
const ARCH = path.join(DIR, "envio.json"), EXC = path.join(DIR, "envio_excepciones.json");
const PAGINA = ["juego.js", "app.js"], METODOS = new Set(["POST", "PUT", "DELETE"]);
const parse = (src, modulo) => acorn.parse(src, { ecmaVersion: "latest", sourceType: modulo ? "module" : "script", allowHashBang: true, allowReturnOutsideFunction: true, locations: true });
const clave = (k) => (k.type === "Identifier" ? k.name : k.type === "Literal" && typeof k.value === "string" ? k.value : null);

// ---------------------------------------------------------------- la página: pedir("/ruta", { metodo: "POST", cuerpo: {…} })
// La ruta escrita como texto, o con partes variables («"/auth/" + prov + "/preparar"» → «/auth/*/preparar»).
function rutaDe(n) {
  if (n.type === "Literal" && typeof n.value === "string") return n.value;
  if (n.type === "TemplateLiteral") return n.quasis.map((q) => q.value.cooked).join("*");
  if (n.type === "BinaryExpression" && n.operator === "+") { const a = rutaDe(n.left), b = rutaDe(n.right); return (a == null ? "*" : a) + (b == null ? "*" : b); }
  return null;
}
// Nombres de un cuerpo: objeto literal, condicional entre objetos, Object.assign de objetos o una variable con un objeto literal
// en la misma función. Devuelve { nombres, completo } (completo = false si hay partes que no se pueden leer: «...x», un parámetro).
function nombresDe(n, objetos) {
  const out = new Set(); let completo = true;
  const ir = (x) => {
    if (!x) return;
    if (x.type === "ObjectExpression") { for (const p of x.properties) { if (p.type === "SpreadElement") { completo = false; continue; } const k = !p.computed && clave(p.key); if (k) out.add(k); else completo = false; } return; }
    if (x.type === "ConditionalExpression") { ir(x.consequent); ir(x.alternate); return; }
    if (x.type === "LogicalExpression") { ir(x.left); ir(x.right); return; }
    if (x.type === "CallExpression" && x.callee.type === "MemberExpression" && x.callee.object.name === "Object" && x.callee.property.name === "assign") { x.arguments.forEach(ir); return; }
    if (x.type === "Identifier" && objetos.has(x.name)) { ir(objetos.get(x.name)); return; }
    completo = false;
  };
  ir(n);
  return { nombres: out, completo };
}
function envios() {
  const lista = [];
  for (const f of PAGINA) {
    const src = fs.readFileSync(path.join(RAIZ, f), "utf8"), ast = parse(src, false);
    // variables con un objeto literal (const cuerpo = { … }): basta su nombre, se resuelven en la llamada
    const objetos = new Map();
    walk.full(ast, (n) => { if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init && n.init.type === "ObjectExpression") objetos.set(n.id.name, n.init); });
    walk.full(ast, (n) => {
      if (n.type !== "CallExpression" || n.arguments.length < 1) return;
      const c = n.callee, nom = c.type === "Identifier" ? c.name : c.type === "MemberExpression" && !c.computed ? c.property.name : null;
      // accionPoder(ruta, cuerpo, …) (juego.js: comprar en la tienda, equipar, repartir…) manda su cuerpo con POST por pedir
      if (nom === "accionPoder") {
        const ruta = rutaDe(n.arguments[0]); if (!ruta || !ruta.startsWith("/")) return;
        const r = nombresDe(n.arguments[1], objetos);
        lista.push({ ruta, metodo: "POST", nombres: [...r.nombres], completo: r.completo, donde: f + ":" + n.loc.start.line });
        return;
      }
      if (nom !== "pedir" || n.arguments.length < 2) return;
      const ruta = rutaDe(n.arguments[0]), op = n.arguments[1]; if (!ruta || !ruta.startsWith("/") || op.type !== "ObjectExpression") return;
      let metodo = "GET", cuerpo = null;
      for (const p of op.properties) { const k = p.type === "Property" && !p.computed && clave(p.key); if (k === "metodo" && p.value.type === "Literal") metodo = String(p.value.value).toUpperCase(); if (k === "cuerpo") cuerpo = p.value; }
      if (!METODOS.has(metodo) || !cuerpo) return;
      const r = nombresDe(cuerpo, objetos);
      lista.push({ ruta, metodo, nombres: [...r.nombres], completo: r.completo, donde: f + ":" + n.loc.start.line });
    });
  }
  return lista;
}

// ---------------------------------------------------------------- el servidor: qué nombres del cuerpo lee cada ruta
// En src/index.js: if (ruta === "/x" && M === "POST") { const b = await cuerpo(req…); … b.nombre … J.metodo(…, b) }. Se leen
// los b.nombre del bloque, lo desestructurado de b y, si b pasa entero a un método de un objeto (J.ajedrezVictoria(ses.s, b)),
// lo que ese método lee de su parámetro. Si el método lo pasa a su vez a otra función o método del servidor (L29: el Registro lo pasa a
// muro.compartir, y esta a validarAporte), también se lee lo que esa lee.
function leidosServidor(dirJuego) {
  const src = (f) => fs.readFileSync(path.join(dirJuego, "src", f), "utf8");
  const archivos = fs.readdirSync(path.join(dirJuego, "src")).filter((f) => f.endsWith(".js"));
  const metodos = new Map(); // nombre → [{ params, body }]
  const funciones = new Map(); // funciones sueltas (export function compartir…): nombre → [{ params, body }]
  for (const f of archivos) {
    walk.full(parse(src(f), true), (n) => {
      if (n.type === "MethodDefinition" && !n.computed && n.key.type === "Identifier") { const l = metodos.get(n.key.name) || []; l.push(n.value); metodos.set(n.key.name, l); }
      if (n.type === "FunctionDeclaration" && n.id) { const l = funciones.get(n.id.name) || []; l.push(n); funciones.set(n.id.name, l); }
    });
  }
  const miembros = (nodo, nombre, out, vistos = new Set()) => {
    walk.full(nodo, (n) => {
      // el parámetro pasa entero a otra función o método del servidor: lo que esa lee de él (una vez cada una)
      if (n.type === "CallExpression") {
        const i = n.arguments.findIndex((a) => a.type === "Identifier" && a.name === nombre);
        const c = n.callee, fn = c.type === "Identifier" ? c.name : c.type === "MemberExpression" && !c.computed && c.property.type === "Identifier" ? c.property.name : null;
        if (i >= 0 && fn) for (const g of [...(funciones.get(fn) || []), ...(metodos.get(fn) || [])]) {
          if (vistos.has(g)) continue; vistos.add(g);
          const p = g.params[i]; if (p && p.type === "Identifier") miembros(g.body, p.name, out, vistos);
        }
      }
      if (n.type === "MemberExpression" && !n.computed && n.object.type === "Identifier" && n.object.name === nombre && n.property.type === "Identifier") out.add(n.property.name);
      if (n.type === "VariableDeclarator" && n.init && n.init.type === "Identifier" && n.init.name === nombre && n.id.type === "ObjectPattern") for (const p of n.id.properties) { const k = p.type === "Property" && clave(p.key); if (k) out.add(k); }
    });
  };
  const rutas = new Map(); // ruta → Set de nombres
  const sumar = (lista, leidos) => { for (const r of lista) { const s = rutas.get(r) || new Set(); for (const k of leidos) s.add(k); rutas.set(r, s); } };
  // lo que un bloque lee del cuerpo: const b = await cuerpo(req…) y sus b.nombre, o el cuerpo pasado directo a un método
  const leidosBloque = (bloque) => {
    const leidos = new Set();
    const esCuerpo = (x) => { const y = x && x.type === "AwaitExpression" ? x.argument : x; return !!y && y.type === "CallExpression" && y.callee.type === "Identifier" && y.callee.name === "cuerpo"; };
    const alMetodo = (c, i) => { for (const fn of metodos.get(c.callee.property.name) || []) { const p = fn.params[i]; if (p && p.type === "Identifier") miembros(fn.body, p.name, leidos); } };
    walk.full(bloque, (d) => {
      if (d.type === "VariableDeclarator" && d.id.type === "Identifier" && esCuerpo(d.init)) {
        const b = d.id.name; miembros(bloque, b, leidos);
        walk.full(bloque, (c) => {
          if (c.type !== "CallExpression" || c.callee.type !== "MemberExpression" || c.callee.computed) return;
          const i = c.arguments.findIndex((a) => a.type === "Identifier" && a.name === b); if (i >= 0) alMetodo(c, i);
        });
      }
      if (d.type === "CallExpression" && d.callee.type === "MemberExpression" && !d.callee.computed) { const i = d.arguments.findIndex(esCuerpo); if (i >= 0) alMetodo(d, i); }
    });
    return leidos;
  };
  // comparaciones «nombre === "texto"» de una condición
  const iguales = (test) => { const l = []; walk.full(test, (t) => { if (t.type === "BinaryExpression" && t.operator === "===" && t.left.type === "Identifier" && t.right.type === "Literal") l.push([t.left.name, t.right.value]); }); return l; };
  // rutas de una expresión sencilla (/^\/auth\/(google)\/(preparar|vuelta)$/ → /auth/google/preparar, /auth/google/vuelta)
  const expandir = (re) => {
    let l = [re.replace(/^\^|\$$/g, "").replace(/\\\//g, "/")];
    for (;;) { const m = l.find((x) => /\(([^()]*)\)/.test(x)); if (!m) break; l = l.flatMap((x) => { const g = /\(([^()]*)\)/.exec(x); return g ? g[1].split("|").map((o) => x.slice(0, g.index) + o + x.slice(g.index + g[0].length)) : [x]; }); }
    return l.every((x) => /^\/[\w/-]+$/.test(x)) ? l : [];
  };
  const ast = parse(src("index.js"), true);
  const regex = new Map(); // variable → rutas posibles
  walk.full(ast, (n) => {
    if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init && n.init.type === "CallExpression" && n.init.callee.type === "MemberExpression" && n.init.callee.object.regex && n.init.callee.property.name === "exec" && n.init.arguments[0] && n.init.arguments[0].name === "ruta") regex.set(n.id.name, expandir(n.init.callee.object.regex.pattern));
  });
  walk.full(ast, (n) => {
    if (n.type !== "IfStatement") return;
    const eq = iguales(n.test), lits = eq.filter(([a, v]) => a === "ruta" && typeof v === "string").map(([, v]) => v);
    if (lits.length) { sumar(lits, leidosBloque(n.consequent)); return; }
    // if (ma) { … if (paso === "preparar" && M === "POST") { … } }: el último tramo de la ruta es el texto comparado
    if (n.test.type === "Identifier" && regex.has(n.test.name)) {
      const posibles = regex.get(n.test.name);
      walk.full(n.consequent, (m) => {
        if (m.type !== "IfStatement") return;
        const e2 = iguales(m.test); if (!e2.some(([a, v]) => a === "M" && METODOS.has(v))) return;
        const tramos = e2.filter(([a, v]) => a !== "M" && typeof v === "string").map(([, v]) => v);
        const rs = posibles.filter((r) => tramos.some((t) => r.endsWith("/" + t))); if (rs.length) sumar(rs, leidosBloque(m.consequent));
      });
    }
  });
  return rutas;
}

const coincide = (patron, ruta) => new RegExp("^" + patron.split("*").map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[^/]+") + "$").test(ruta);

if (process.argv[2] === "--servidor") {
  const dir = path.resolve(process.argv[3] || "../biex-juego"), rutas = leidosServidor(dir), E = envios(), out = {};
  for (const e of E) {
    const reales = [...rutas.keys()].filter((r) => coincide(e.ruta, r));
    if (!reales.length) continue;
    const s = new Set(); for (const r of reales) for (const k of rutas.get(r)) s.add(k);
    out[e.ruta] = [...new Set([...(out[e.ruta] || []), ...[...s].filter((k) => e.nombres.includes(k) || !e.completo)])].sort();
  }
  const antes = fs.existsSync(ARCH) ? JSON.parse(fs.readFileSync(ARCH, "utf8")) : {};
  fs.writeFileSync(ARCH, JSON.stringify(Object.fromEntries(Object.keys(out).sort().map((k) => [k, out[k]])), null, 1) + "\n");
  const nuevas = Object.keys(out).filter((k) => !antes[k]);
  console.log("envio.json: " + Object.keys(out).length + " rutas" + (nuevas.length ? " · nuevas: " + nuevas.join(" ") : ""));
  process.exit(0);
}

const S = JSON.parse(fs.readFileSync(ARCH, "utf8")), X = fs.existsSync(EXC) ? JSON.parse(fs.readFileSync(EXC, "utf8")) : {};
const E = envios(), malos = [], avisos = [];
for (const e of E) {
  const exc = (k) => X[e.ruta + " " + k] || X[e.ruta + " *"];
  if (!S[e.ruta]) { if (!exc("*")) malos.push("· " + e.metodo + " " + e.ruta + " (" + e.donde + "): el servidor no tiene esa ruta"); else avisos.push("⚠ " + e.ruta + " [conocido: " + exc("*") + "]"); continue; }
  for (const k of e.nombres) {
    if (S[e.ruta].includes(k)) continue;
    if (exc(k)) { avisos.push("⚠ " + e.ruta + " «" + k + "» [conocido: " + exc(k) + "]"); continue; }
    malos.push("· " + e.metodo + " " + e.ruta + " manda «" + k + "» (" + e.donde + ") y el servidor no lo lee");
  }
  if (!e.completo && !exc("?")) avisos.push("⚠ " + e.ruta + " (" + e.donde + "): parte del cuerpo no se puede leer aquí (variable o «...»)");
}
for (const a of [...new Set(avisos)]) console.log(a);
if (malos.length) {
  console.log("✗ La página manda " + malos.length + " nombre(s) o ruta(s) que el servidor no lee:\n" + malos.join("\n"));
  console.log("Comprueba el nombre exacto en biex-juego y rehaz envio.json; si es a propósito, anótalo con su motivo en .github/contrato/envio_excepciones.json.");
  process.exit(1);
}
console.log("✓ contrato de envío: " + E.length + " envíos a " + new Set(E.map((e) => e.ruta)).size + " rutas, todo lo que se manda se lee");
