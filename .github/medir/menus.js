// Menús: del toque a lo pintado, en frío y tras visitar Árbol, Tesoro, Coloso y la arena; dos versiones en rondas alternadas
const B = require("./base"), CPU = +(process.env.CPU || 1), { espera, med } = B;
const act = (s) => "(document.querySelector('#vista .panel.jg .jg-cab2 h1') || {}).textContent === '" + { hoy: "Hoy", mundo: "Mundo", tesoro: "Tesoro", arbol: "Tu Árbol", juntos: "Juntos", mas: "Más" }[s] + "'"; // la sección nueva, no solo el ícono encendido
const VEN = [["Libros", ".btn-libros"], ["Buscar", ".btn-buscar"], ["Herramientas", ".btn-herr"], ["Apariencia", ".btn-aa"]];
(async () => { await B.servidor(8766); const R = {}, otros = {}, F = process.env.FASES || "1234";
  const orden = (process.env.ORDEN || "antes ahora ahora antes").split(" ");
  for (const v of orden) { B.E.v = v; const s = await B.abrir({ ser: true }), { p } = s; await p.goto("http://127.0.0.1:8766/index.html#/escudrina"); await p.waitForSelector(".jg-muelle a[data-s='mundo']", { timeout: 60000 }); await espera(4000); await s.cpu(CPU);
    const pasa = async (et) => { const G = R[et] = R[et] || {}; const an = (k, r) => { if (!r) return; ((G[k] = G[k] || {})[v] = G[k][v] || []).push(r); };
      for (const x of ["mundo", "tesoro", "arbol", "juntos", "mas", "hoy"]) an("barra: " + x, await s.toque('.jg-muelle a[data-s="' + x + '"]', act(x), 1000 + 300 * CPU));
      for (const [n, q] of VEN) { an(n, await s.toque("header " + q, "document.querySelector('dialog[open]')", 900 + 200 * CPU)); await p.evaluate(() => { if (document.querySelector("dialog[open]")) history.back(); }); await espera(700); } };
    if (F.includes("1")) await pasa("1 en frío"); if (F.includes("2")) await pasa("2 segunda vuelta");
    // tras visitar lo que más trabaja, con el ser en 3D
    if (F.includes("3")) { await s.cpu(1); await s.ir("#/escudrina/arbol", 9000); await s.ir("#/escudrina/tesoro", 3000); await p.evaluate(() => scrollTo(0, 900)); await espera(1500); await s.ir("#/escudrina/coloso", 3000); await s.ir("#/escudrina", 2500); await p.evaluate(() => scrollTo(0, 0)); await s.cpu(CPU); await pasa("3 tras Árbol, Tesoro y Coloso"); }
    let en = "no tocaba"; if (F.includes("4")) { await s.cpu(1); await s.ir("#/escudrina/coloso", 2500); en = "no se ofreció"; const bt = await p.$(".jg-col-3d .btn"); if (bt) { await bt.evaluate((e) => e.click()); en = await p.waitForSelector("#jg-arena3d .bc-ini.ve", { timeout: 100000 }).then(() => "abrió", () => "no abrió"); await espera(1500); await p.evaluate(() => history.back()); await espera(2500); }
    await s.ir("#/escudrina", 2500); await p.evaluate(() => scrollTo(0, 0)); await s.cpu(CPU); await pasa("4 tras entrar y salir de la arena"); } otros[v] = (otros[v] || []).concat("arena: " + en + (s.err.length ? " · errores: " + s.err.slice(0, 2).join("; ") : "")); await s.cerrar(); }
  console.log("MEDIDA menús · procesador ×" + CPU + " · mediana de ms del toque a lo pintado [respuesta / vista nueva] · antes = " + (process.env.ANTES || "").slice(0, 8) + ", ahora = " + (process.env.AHORA || "esta rama").slice(0, 8));
  for (const et in R) { console.log("== " + et); for (const k in R[et]) { const f = (v) => { const l = (R[et][k][v] || []); return med(l.map((x) => x.inp)) + " / " + med(l.map((x) => x.vista)); }; console.log(k.padEnd(18), "antes", f("antes").padEnd(12), "ahora", f("ahora")); } }
  console.log(JSON.stringify(otros)); process.exit(0); })().catch((e) => { console.log("CAYÓ", e.stack.slice(0, 600)); process.exit(1); });
