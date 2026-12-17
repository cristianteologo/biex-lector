// Guarda de acceso de Wix. Desde el 16-dic-2026 (BiEx: «cuando se toque el Lector en la pagina de Wix siempre tiene que abrir pages, no
// una versión contenida en Wix»; antes, L2 #14 del 4-dic-2026 cuidaba el orden de las vías del marco). Comprueba que
// wix/acceso.plantilla.js conserve:
// 1) el acceso va siempre a la página propia: abrir() reúne el avance guardado (recoger) y en su respuesta llama a aPages, sin condición;
// 2) ningún lector armado ni enmarcado en Wix: ni ?incrustado=1, ni srcdoc, ni vías de respaldo;
// 3) el avance viaja con la persona (traspaso/#ir= en aPages);
// 4) en el navegador, Wix no se ofrece como app (BiEx, 16-dic-2026: «sí hay que quitar que se pueda instalar desde Wix»): se quita el
//    enlace al manifiesto solo fuera de una app ya instalada (!EN_APP).
// 5) dentro de la app instalada desde Wix (EN_APP), y solo allí, el aviso de la app nueva (L62, BiEx, 17-dic-2026: «Tenemos que hacer un
//    mensaje invitando a instalar la App de BiEx para que todos queden actualizados y puedan recibir las notificaciones de Biblia
//    Exacta»): lleva a #/app de la página propia, dice cómo borrar la app vieja, sale como mucho una vez al día y «Ahora no» lo aparta.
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
  const mAbrir = /function\s+abrir\s*\(\s*ruta\s*\)\s*\{([\s\S]*?)\n  \}\n/.exec(src);
  debe(!!mAbrir, "no se halló function abrir(ruta) en wix/acceso.plantilla.js");
  if (mAbrir) {
    const cuerpo = mAbrir[1];
    debe(/recoger\(\s*function\s*\(\s*c\s*\)\s*\{[^}]*aPages\(\s*pg\[0\]\s*,\s*c\s*\|\|\s*""\s*\)/.test(cuerpo),
      "abrir() ya no va siempre a la página propia: falta recoger(function (c) { … aPages(pg[0], c || \"\") })");
    debe(!/responde\(|intentar\(/.test(cuerpo), "abrir() vuelve a preguntar si la página responde o a armar el marco");
  }
  debe(!/incrustado=1/.test(src), "wix/acceso.plantilla.js vuelve a abrir el lector enmarcado (?incrustado=1)");
  debe(!/\.srcdoc\s*=/.test(src), "wix/acceso.plantilla.js vuelve a armar el lector dentro de Wix (srcdoc)");
  debe(!/var\s+vias\s*=/.test(src), "wix/acceso.plantilla.js vuelve a tener vías de respaldo (var vias)");
  const mPages = /function\s+aPages\s*\([^)]*\)\s*\{([\s\S]*?)\n  \}\n/.exec(src);
  debe(!!mPages && /traspaso\/#ir=/.test(mPages[1]), "aPages ya no lleva el avance guardado (traspaso/#ir=)");
  debe(/if\s*\(\s*!EN_APP\s*\)\s*\{[\s\S]{0,400}link\[rel="manifest"\][\s\S]{0,200}removeChild/.test(src),
    "en el navegador, Wix vuelve a ofrecerse como app: falta quitar el enlace al manifiesto fuera de la app instalada (!EN_APP)");
  const mNueva = /function\s+avisoAppNueva\s*\(\s*\)\s*\{([\s\S]*?)\n  \}\n/.exec(src);
  debe(!!mNueva, "falta el aviso de la app nueva dentro de la app instalada desde Wix (function avisoAppNueva)");
  if (mNueva) {
    const cuerpo = mNueva[1];
    debe(/^\s*if\s*\(\s*!EN_APP\b/.test(cuerpo), "el aviso de la app nueva ya no se limita a la app instalada desde Wix (if (!EN_APP …) return)");
    debe(/COMPLETO\s*\+\s*"#\/app"/.test(cuerpo), "el aviso de la app nueva ya no lleva a #/app de la página propia");
    debe(/Desinstalar|Eliminar app/.test(cuerpo), "el aviso de la app nueva ya no dice cómo borrar la app vieja");
    debe(/NUEVA_DIA/.test(cuerpo) && /NUEVA_NO/.test(cuerpo), "el aviso de la app nueva ya no cuida «una vez al día» y «Ahora no»");
  }
  debe(/else if \(EN_APP\) setTimeout\(avisoAppNueva/.test(src), "el aviso de la app nueva ya no se llama al abrir la app instalada desde Wix");
}

if (fallos.length) {
  console.error("✗ guarda wix/acceso.plantilla.js:\n" + fallos.map((x) => "  - " + x).join("\n"));
  process.exit(1);
}
console.log("✓ guarda wix/acceso.plantilla.js: siempre a la página propia con el avance, sin marco, y Wix no se ofrece como app en el navegador");
