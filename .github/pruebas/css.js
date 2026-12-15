// CSS seguro (AO4 F, BiEx, 28-nov-2026), sin navegador:
//   1) ninguna clase nueva compartida entre app.css y el CSS de juego.js (un nombre repetido cambia las dos partes);
//   2) nunca :has() sobre html, body, :root o #vista (obliga a repasar la página entera en cada cambio);
//   3) las animaciones (@keyframes) mueven solo transform y opacity (translate, rotate y scale son transform), que no repintan;
//   4) ningún nombre de animación definido dos veces (la última pisa a la anterior en toda la página).
// Uso: node .github/pruebas/css.js          (necesita css-tree@3, acorn y acorn-walk)
const fs = require("fs"), path = require("path"), cp = require("child_process"), acorn = require("acorn"), walk = require("acorn-walk"), csstree = require("css-tree");
const RAIZ = path.resolve(__dirname, "..", "..");
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), "utf8");

// Clases que hoy usan las dos hojas, a propósito: piezas del lector que Escudriña reutiliza y ajustes del lector sobre ella.
// Una clase nueva lleva prefijo propio; si de verdad debe compartirse, se suma aquí.
const COMPARTIDAS = new Set(("act activo adelante an-parcial anadido ap barra bloq btn cargando cero chico col con-modal contemplar continuo dos en-pie en-vuelta eyebrow " +
  "faro-btn fin-leido fuera g hecho hoja jg-arbol-vivo jg-col-inm jg-con-muelle jg-lb jg-lbp jg-med jg-pres jg-sala-p m-cuerpo marcado mk mm-btn n n2 num ok on oculto oro p " +
  "p1 p2 panel panel-cab pulso ref rx-av-f s saltos-rap sel si sig sin t tab-oculta trad vl vn vs x").split(" "));
// Animaciones que hoy cambian otra propiedad (⚠). Quien pase una a transform u opacity la quita de aquí.
const CONOCIDAS = {
  tinta: "filter, una sola vez al entrar", "g-entra": "filter, una sola vez al cambiar de escena", "g-sale": "filter, una sola vez al cambiar de escena",
  "g-texto": "filter, una sola vez al cambiar de texto", "pu-resplandor": "filter, en la presentación de apertura",
  destello: "box-shadow, destello breve", palHalo: "box-shadow, destello breve", selHalo: "box-shadow, destello breve", msLate: "box-shadow, destello breve",
  msBrillo: "box-shadow, destello breve", faroResaltar: "box-shadow, destello breve", "marcado-sale": "fondo y box-shadow, una sola vez",
  aroLlena: "trazo del aro, una sola vez", brilloHe: "pendiente de corregir: background-position sin fin en el hebreo del encabezado",
  "pu-holo": "background-position, en la presentación de apertura", "pu-barre": "background-position, en la presentación de apertura",
  "ap-savia": "offset-distance: puntos que recorren el árbol; en pausa fuera de la pantalla y ocultos con «Sin animaciones»",
};
const COMPOSITOR = /^(transform|opacity|translate|rotate|scale|animation-timing-function)$/;

function revisar(hojas, fallos, avisos) {
  const nombres = new Map(); let animaciones = 0;
  const clases = {};
  for (const h of hojas) {
    const ast = csstree.parse(h.css, { positions: true });
    const donde = (n) => h.archivo + ":" + (h.linea + n.loc.start.line - 1);
    csstree.walk(ast, (n) => {
      if (n.type === "ClassSelector") (clases[h.archivo] = clases[h.archivo] || new Set()).add(n.name);
      if (n.type === "Atrule" && /keyframes$/.test(n.name) && n.block) {
        const nombre = csstree.generate(n.prelude); animaciones++;
        if (!nombres.has(nombre)) nombres.set(nombre, []); nombres.get(nombre).push(donde(n));
        const otras = new Set();
        csstree.walk(n.block, (d) => { if (d.type === "Declaration" && !COMPOSITOR.test(d.property)) otras.add(d.property); });
        if (otras.size) {
          if (CONOCIDAS[nombre]) avisos.add(`⚠ ${nombre} anima ${[...otras].join(", ")} [conocido: ${CONOCIDAS[nombre]}]`);
          else fallos.push(`✗ ${donde(n)}: la animación «${nombre}» cambia ${[...otras].join(", ")}; solo transform y opacity`);
        }
      }
      if (n.type === "Selector") {
        // cada compuesto (entre combinadores) que nombra la raíz de la página no puede llevar :has()
        let comp = [];
        const ver = () => {
          const raiz = comp.some((p) => (p.type === "TypeSelector" && /^(html|body)$/i.test(p.name)) || (p.type === "PseudoClassSelector" && p.name === "root") || (p.type === "IdSelector" && p.name === "vista"));
          if (raiz && comp.some((p) => p.type === "PseudoClassSelector" && p.name === "has")) fallos.push(`✗ ${donde(n)}: :has() sobre la raíz de la página → ${csstree.generate(n).slice(0, 120)}`);
          comp = [];
        };
        n.children.forEach((p) => { if (p.type === "Combinator") ver(); else comp.push(p); }); ver();
      }
    });
  }
  for (const [k, v] of nombres) if (v.length > 1) fallos.push(`✗ la animación «${k}» está definida ${v.length} veces: ${v.join(", ")}`);
  return { clases, animaciones, nombres };
}
// Muestra propia: si una regla deja de ver sus casos, la revisión lo dice antes de mirar la página
{
  const f = [];
  revisar([{ archivo: "muestra", linea: 1, css: "html.a:has(.b){color:red} body:not(.x):has(i) p{top:0} #vista:has(b){top:0} :root:has(b){top:0} @keyframes m{to{width:2px}} @keyframes m{to{opacity:0}} .c:has(> d){top:0} .cuerpo:has(b){top:0}" }], f, new Set());
  if (f.filter((x) => x.includes(":has()")).length !== 4 || !f.some((x) => x.includes("cambia width")) || !f.some((x) => x.includes("definida 2 veces"))) { console.log("✗ la prueba de CSS no ve sus muestras:\n" + f.join("\n")); process.exit(1); }
}
// Las hojas: los .css del repositorio y las que los scripts escriben como texto
const hojas = cp.execFileSync("git", ["ls-files", "-z", "*.css"], { cwd: RAIZ, encoding: "utf8" }).split("\0").filter(Boolean).map((f) => ({ archivo: f, linea: 1, css: leer(f) }));
const fallos = [], avisos = new Set(); let enScripts = 0, juego = null;
for (const f of ["app.js", "juego.js", "busqueda.js", "paralelos.js", "intro.js", "intro-cargador.js"]) {
  const src = leer(f);
  walk.full(acorn.parse(src, { ecmaVersion: "latest", locations: true }), (n) => {
    if (n.type === "VariableDeclarator" && f === "juego.js" && n.id.name === "CSS" && n.init && n.init.type === "TemplateLiteral") juego = { archivo: f, linea: n.init.loc.start.line, css: n.init.quasis.map((q) => q.value.cooked).join("0") };
    else {
      const t = n.type === "Literal" && typeof n.value === "string" ? n.value : n.type === "TemplateElement" ? n.value.cooked : null;
      if (t && t.includes("@keyframes") && !(f === "juego.js" && t.length > 20000)) { hojas.push({ archivo: f, linea: n.loc.start.line, css: t }); enScripts++; }
    }
  });
}
if (!juego) fallos.push("✗ no se halló la hoja de estilos de juego.js (const CSS): revisa la prueba");
else hojas.push(juego);
const { clases, animaciones } = revisar(hojas, fallos, avisos);
const app = clases["app.css"] || new Set(), jg = clases["juego.js"] || new Set();
const cruce = [...jg].filter((c) => app.has(c));
for (const c of cruce) if (!COMPARTIDAS.has(c)) fallos.push(`✗ la clase «.${c}» ahora está en app.css y en el CSS de juego.js: usa un nombre con prefijo propio`);
const sobran = [...COMPARTIDAS].filter((c) => !cruce.includes(c));
if (sobran.length) console.log("aviso: ya no se comparten (quítalas de la lista): " + sobran.join(" "));
for (const k of Object.keys(CONOCIDAS)) if (![...avisos].some((a) => a.startsWith("⚠ " + k + " "))) console.log(`aviso: la animación conocida «${k}» ya no hace falta en la lista`);
// ninguna animación de las hojas se queda sin leer
const escritas = ["app.css", "juego.js", "intro.js"].reduce((s, f) => s + (leer(f).match(/@keyframes\s+[\w-]+\s*\{/g) || []).length, 0);
if (animaciones < escritas) fallos.push(`✗ se leyeron ${animaciones} animaciones y hay ${escritas} escritas: revisa la prueba`);
// Regla 6 (L43, 15-dic-2026, auditoría estética, hallazgo 6: «halos de sombra grandes y borrosos en los botones»): nada borroso
// alrededor de los botones. En las reglas de .btn, cada sombra exterior (box-shadow sin inset) desenfoca 18 px como mucho.
function sombrasBoton(hs, fs) {
  const partes = (v) => { const out = []; let d = 0, cur = ""; for (const ch of v) { if (ch === "(") d++; if (ch === ")") d--; if (ch === "," && !d) { out.push(cur); cur = ""; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()); };
  for (const h of hs) {
    csstree.walk(csstree.parse(h.css, { positions: true }), { visit: "Rule", enter(r) {
      const sel = csstree.generate(r.prelude); if (!/\.btn(?![\w-])/.test(sel)) return;
      r.block.children.forEach((d) => {
        if (d.type !== "Declaration" || d.property !== "box-shadow") return;
        for (const s of partes(csstree.generate(d.value))) {
          if (/inset/.test(s)) continue;
          const n = s.replace(/[\w-]+\((?:[^()]|\([^()]*\))*\)/g, "C").match(/-?[\d.]+px|(?<![\w.])0(?![\w.])/g) || [];
          if (n[2] && parseFloat(n[2]) > 18) fs.push(`✗ ${h.archivo}:${h.linea + d.loc.start.line - 1}: «${sel.slice(0, 60)}» tiene una sombra de ${n[2]} de desenfoque (${s.slice(0, 70)}); nada borroso alrededor de los botones: 18 px como mucho`);
        }
      });
    } });
  }
}
{
  const f = []; sombrasBoton([{ archivo: "muestra", linea: 1, css: ".btn{box-shadow:inset 0 -14px 22px -16px red,0 16px 30px -18px color-mix(in srgb,red 85%,transparent)} .x .btn.oro{box-shadow:0 6px 16px -9px rgba(0,0,0,.7)}" }], f);
  if (f.length !== 1 || !f[0].includes("30px")) { console.log("✗ la regla 6 de css.js no ve su muestra:\n" + f.join("\n")); process.exit(1); }
}
sombrasBoton(hojas, fallos);
for (const a of avisos) console.log(a);
if (fallos.length) { console.log(fallos.join("\n") + `\n✗ CSS: ${fallos.length} problema(s)`); process.exit(1); }
console.log(`✓ CSS: ${animaciones} animaciones, ${cruce.length} clases compartidas ya acordadas, ningún :has() sobre la raíz`);
