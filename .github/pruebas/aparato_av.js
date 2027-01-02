// Comprueba el aparato de la Antigua Voluntad con los datos de cada capítulo y el lector montado.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert/strict");
const datos = path.resolve(__dirname, "../../datos/paralelos");
const esperado = [
  "Tras «καὶ Δαυεὶδ», la primera copia digital añade «ἰδ’»",
  "«τούτῳ»: la segunda copia digital dice «τοὺτῳ»",
  "Solo cambian el acento, la mayúscula, la puntuación o el espacio. La primera copia digital dice «᾿ Αγχοὺς» por «Ἀγχοὺς», «οὐχὶ» por «Οὐχὶ»"
];
const serie = new Map(), signos = new Map(), divisiones = new Map(), fragmentos = new Map();
let ac = 0, acb = 0, mn = 0, restos = 0, versos = 0;
for (const l of fs.readdirSync(datos).filter(x => /^[1-3A-Z]{3}$/.test(x))) {
  for (const arch of fs.readdirSync(path.join(datos, l)).filter(x => /^\d+\.json$/.test(x))) {
    const d = JSON.parse(fs.readFileSync(path.join(datos,l,arch)));
    for (const v of Object.values(d.v)) {
      const lista = (v.ap || []).filter(x => x[0] === "lxx");
      const grupos = lista.filter(x => x[2] === "mn");
      assert(grupos.length <= 1, l + "/" + arch);
      for (const z of lista) {
        const [,i,clase,x] = z;
        if (["sig","div","imp","tra"].includes(clase)) {
          const meta=z[4];
          assert(v.lxx[i].p && x && Array.isArray(meta));
          if (clase === "imp") {
            const [pid,n,t,pub,pri,imp]=meta, [b,k]=pid.split(".").map(Number);
            assert.equal(i,b);assert.equal(v.lxx[i].p[k][0],t==="acento"?imp:pub);
            assert(x.includes(pub)&&x.includes(imp)&&x.includes(pri)&&!serie.has(n));serie.set(n,t);
          }
          if (clase === "sig") {assert.equal(Array.from(meta[7])[meta[5]],meta[6]);assert(!signos.has(meta[0]));signos.set(meta[0],meta[6]);}
          if (clase === "div") {assert(x.includes(meta[3])&&!divisiones.has(meta[0]));divisiones.set(meta[0],meta[3]);}
          if (clase === "tra") for(const n of meta[0]){assert(!fragmentos.has(n));fragmentos.set(n,JSON.stringify([l,arch,i,meta]));}
        }
        if (clase === "mn") {
          assert.equal(z,lista.at(-1));
          assert(Array.isArray(x) && x.length);
          for (const [a,b,bloque=i] of x) {
            assert(typeof a === "string" && a && typeof b === "string" && b && v.lxx[bloque]?.p);
          }
          versos++; mn += x.length;
        }
        if (clase === "ac") { assert(!v.lxx[i].br && x.includes("segunda copia digital")); ac++; }
        if (clase === "acb") { assert(v.lxx[i].br && x.includes("Brenton") && !x.includes("segunda copia")); acb++; }
        if (clase === "cp" && x.includes(", la primera copia digital añade «")) restos++;
      }
    }
  }
}
assert.deepEqual([restos,mn,ac,acb],[578,14226,152,1]);
const cuenta=(m,k)=>[...m.values()].filter(x=>x===k).length;
assert.deepEqual([serie.size,cuenta(serie,"acento"),cuenta(serie,"puntuación"),cuenta(serie,"coincide"),cuenta(signos,"§"),cuenta(signos,"¶"),divisiones.size,fragmentos.size,new Set(fragmentos.values()).size],[290,280,8,2,146,133,633,39,30]);
console.log({restos,mn,ac,acb,versos});
async function lector(url) {
  const b = await require("playwright").chromium.launch(), fallos = [];
  try {
    for(const width of [360,1280]) {
      const p = await b.newPage({viewport:{width,height:810},locale:"es-CO",serviceWorkers:"block",isMobile:width===360,hasTouch:width===360});
      await p.route("**/*",r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort());
      p.on("pageerror",e=>fallos.push(e.message));
      for(const [ref,muestra] of [
        ["GEN/10/25",["Se corrige el acento de «καί» a «καὶ»."]],
        ["1SA/1/23",["p. 547. Palabra 16.", "p. 547. Palabra 38."]],
        ["1SA/12/17",["Se conserva «βασιλέα.¶»."]],
        ["1SA/14/9",["Se conserva «§»."]],
        ["1SA/17/5",["La primera copia inicia 17:6 antes de la palabra 15 de 17:5."]],
        ["1SA/17/6",["la primera copia digital repite «ἀσπὶς»", "ἀσπὶς ἀσπὶς χαλκὴ", "ἀσπὶς χαλκῆ ἀνὰ μέσον"]],
        ["PSA/77/14",["⟨77:15⟩", "ποιῶν θαυμάσια,"]],
        ["EST/1/2",["Se conserva «βασιλεὺς,». En el impreso se lee «βασιλεὺς»."]],
        ["LEV/24/8",["El impreso confirma «Ἰσραήλ»."]],
        ["1SA/21/12",esperado],["ISA/20/2",["«λέγων»: la segunda copia digital dice «λὲγων»"]],["ECC/6/10",["«ἰσχυροτέρου»: la copia digital de Brenton dice «ἰσχυροτὲρου»"]],["DAN/3/23",["«εὗ» por «εὖ»"]]]) {
        const v = ref.split("/")[2];
        await p.goto(url.split("#")[0]+"#/paralelos/"+ref,{waitUntil:"domcontentloaded"});
        const fila = p.locator("#kp-v"+v);
        const boton = fila.locator("button[title^='Aparato crítico: diferencias']").first();
        await boton.waitFor({timeout:12000});
        if(await boton.getAttribute("aria-expanded")==="false") await boton.click({timeout:12000});
        await fila.locator(".kp-ap:not([hidden])").first().waitFor({timeout:8000});
        const texto = await fila.locator(".kp-ap-tec").allTextContents();
        for(const s of muestra)assert(texto.some(x=>x.includes(s)),ref+" · "+s);
        if (ref === "1SA/12/17" || ref === "1SA/14/9") {
          const detalle = await fila.locator(".kp-ap").first().textContent();
          assert(detalle.includes(ref === "1SA/12/17" ? "El testimonio de A se interrumpe aquí." : "Aquí se reanuda el testimonio de A,"));
        }
        const menores = fila.locator(".kp-ap-cat-mn");
        if(ref.startsWith("DAN")||ref==="1SA/21/12") assert.equal(await menores.count(),1);
        const desborde = await fila.locator(".kp-ap").first().evaluate(el=>el.scrollWidth-el.clientWidth);
        assert(desborde<=1,ref+" "+desborde);
        console.log(width, ref, "✓");
      }
      await p.close();
    }
    assert.deepEqual(fallos,[]);
  } finally { await b.close(); }
}
if (process.argv[2] !== "--datos") lector(process.argv[2]||"http://127.0.0.1:8766/").catch(e=>{console.error(e);process.exitCode=1;});
