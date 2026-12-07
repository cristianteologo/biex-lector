// Guarda de acceso de Wix (L2 #14 · BiEx, 4-dic-2026): comprueba que wix/acceso.plantilla.js conserve:
// 1) espera tras load >= 4500 ms (evita caer a copia vieja durante arranque en frío de Cloudflare Pages);
// 2) el orden de vías: COMPLETO -> srcdoc (documento(inicio)) -> RESPALDO (Wix headless), nunca RESPALDO antes que srcdoc;
// 3) tiempo máximo por vía >= 10000 ms.
// Uso: node .github/pruebas/wix_acceso.js (sin servidor ni navegador)
"use strict";
const fs = require("fs");
const path = require("path");

const RAIZ = path.resolve(__dirname, "..", "..");
const ARCH = path.join(RAIZ, "wix", "acceso.plantilla.js");
const fallos = [];
const debe = (ok, msg) => { if (!ok) fallos.push(msg); };

debe(fs.existsSync(ARCH), "no existe wix/acceso.plantilla.js");
if (fs.existsSync(ARCH)) {
  const src = fs.readFileSync(ARCH, "utf8");
  const mVias = /var\s+vias\s*=\s*\[([\s\S]*?)\];/.exec(src);
  debe(!!mVias, "no se halló «var vias = [...]» en wix/acceso.plantilla.js");
  if (mVias) {
    const cuerpo = mVias[1];
    const iComp = cuerpo.indexOf("COMPLETO");
    const iSrcdoc = cuerpo.indexOf("srcdoc");
    const iResp = cuerpo.indexOf("RESPALDO");
    debe(iComp >= 0 && iSrcdoc >= 0 && iResp >= 0, "faltan vías en var vias (COMPLETO, srcdoc, RESPALDO)");
    debe(iComp < iSrcdoc && iSrcdoc < iResp, "el orden de vías cambió: debe ser COMPLETO -> srcdoc -> RESPALDO");
  }
  const mLoad = /addEventListener\(\s*["']load["']\s*,\s*function\s*\(\)\s*\{\s*setTimeout\(\s*siguiente\s*,\s*(\d+)\s*\)/.exec(src);
  debe(!!mLoad, "no se halló setTimeout(siguiente, N) dentro del listener load de wix/acceso.plantilla.js");
  if (mLoad) {
    const ms = Number(mLoad[1]);
    debe(ms >= 4500, "la espera tras load es " + ms + " ms (mínimo acordado: 4500 ms)");
  }
  const mReloj = /reloj\s*=\s*setTimeout\(\s*siguiente\s*,\s*(\d+)\s*\)/.exec(src);
  debe(!!mReloj, "no se halló reloj = setTimeout(siguiente, N) en wix/acceso.plantilla.js");
  if (mReloj) {
    const ms = Number(mReloj[1]);
    debe(ms >= 10000, "el tiempo tope por vía es " + ms + " ms (mínimo seguro: 10000 ms)");
  }
}

if (fallos.length) {
  console.error("✗ guarda wix/acceso.plantilla.js:\n" + fallos.map((x) => "  - " + x).join("\n"));
  process.exit(1);
}
console.log("✓ guarda wix/acceso.plantilla.js: orden COMPLETO → srcdoc → RESPALDO y espera tras load >= 4500 ms");
