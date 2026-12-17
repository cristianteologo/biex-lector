/* BiEx · Lector y analizador dentro del sitio oficial (wix/acceso.js; lo carga el cargador corto de Wix, 15-nov-2026, A2): en todas
   las páginas aparece un acceso discreto (en cada libro, a ese libro) que abre, a pantalla completa, el griego y el análisis. La vista
   móvil de Wix se dibuja a 320 px ampliados; el lector se contraescala para verse al tamaño real del teléfono. Desde el 11-dic-2026
   (L35) el acceso y los enlaces ?lector= llevan, en la misma pestaña, a la página propia del lector si responde; si no, el marco con
   sus vías: página propia del lector → lector armado aquí → copia de respaldo → aviso con enlace. Desde el 11-dic-2026 (rescate del
   avance) lo que el lector guardó en esas vías viaja con la persona a la página propia, que lo une sin borrar nada (traspaso/ del
   lector). Desde el 16-dic-2026 (BiEx: «cuando se toque el Lector en la pagina de Wix siempre tiene que abrir pages, no una versión
   contenida en Wix») el acceso y los enlaces ?lector= van siempre a la página propia, sin preguntar antes si responde y sin armar el
   marco. Este archivo se genera con generar_insercion.py --acceso. */
(function () {
  if (window.__biexLector) return; window.__biexLector = true;
  // Direcciones: las que trae el cargador de Wix (window.BIEX_ACCESO) o las de siempre
  var C = window.BIEX_ACCESO || {}, B1 = C.base || "__BASE__", B2 = C.base2 || "__BASE2__" || B1;
  var BASES = [B1, B2], COMPLETO = C.completo || "__COMPLETO__", RESPALDO = C.respaldo || "__RESPALDO__";
  var LIB = { "blank": ["MAT", "Mateo", "Mattáy"], "2mm": ["MRK", "Marcos", "Μᾶrκος"], "3ll": ["LUK", "Lucas", "Lουκᾶς"], "blank-3": ["JHN", "Juan", "YÔḥānā́n"], "5mh": ["ACT", "Hechos", "Prάc̅ṣεις"], "blank-17": ["ROM", "Romanos", "῾Hrōmαῖοι"],
    "7q1c": ["1CO", "1 Corintios", "1 Κοrίndsιοι"], "8q2c": ["2CO", "2 Corintios", "2 Κοrίndsιοι"], "9gg": ["GAL", "Gálatas", "Gαlάται"], "10ee": ["EPH", "Efesios", "Ἐfέsιοι"], "1ff": ["PHP", "Filipenses", "Fιlιppḗsιοι"], "12qc": ["COL", "Colosenses", "Κοlοssαεῖς"],
    "13t1t": ["1TH", "1 Tesalonicenses", "1 Dsεssαlοnικεῖς"], "blank-1": ["2TH", "2 Tesalonicenses", "2 Dsεssαlοnικεῖς"], "15t1t": ["1TI", "1 Timoteo", "1 Τιmόdsεος"], "16t2t": ["2TI", "2 Timoteo", "2 Τιmόdsεος"], "17tt": ["TIT", "Tito", "Τίτος"], "blank-15": ["PHM", "Filemón", "Fιlḗmōn"],
    "19ih": ["HEB", "Hebreos", "ʿIḇrî́m"], "blank-2": ["JAS", "Jacobo", "Yaʿăqṓḇ"], "21k1p": ["1PE", "1 Pedro", "1 Pέτrος"], "22k2p": ["2PE", "2 Pedro", "2 Pέτrος"], "1yj": ["1JN", "1 Juan", "1 YÔḥānā́n"], "24yb": ["2JN", "2 Juan", "2 YÔḥānā́n"], "25yg": ["3JN", "3 Juan", "3 YÔḥānā́n"],
    "blank-13": ["JUD", "Judas", "Yᵉhūḏā́h"], "27jhr": ["REV", "Revelación", "Ḥāzṓn Hiṯgallū́ṯ"] };
  var OTRAS = { "nueva-voluntad": ["#/libros", "Los 27 libros en griego"] };
  // Enlace compartido desde el lector: ?lector=JHN/3/a/16 abre el lector ahí mismo
  var PEDIDO = (function () {
    var m = /[?&#]lector=([^&#]+)/.exec(location.search + location.hash), r;
    try { r = m ? "#/" + decodeURIComponent(m[1]).replace(/^#?\/?/, "") : null; } catch (e) { r = null; }
    return r && /^#\/[A-Za-z0-9\/._-]{0,80}$/.test(r) ? r : null;
  })();
  var FUENTES = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=Gentium+Book+Plus:ital,wght@0,400;0,700;1,400&family=Jost:wght@400;500&display=swap";
  function pagina() {
    var p = location.pathname.replace(/\/+$/, "").split("/").pop();
    if (LIB[p]) return ["#/" + LIB[p][0] + "/1", LIB[p][2] + " [" + LIB[p][1] + "] en griego", LIB[p][2] + " [" + LIB[p][1] + "]"];
    return OTRAS[p] ? [OTRAS[p][0], OTRAS[p][1], ""] : ["#/", "La Nueva Voluntad en griego", ""];
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // Cuánto amplía el navegador la página (vista móvil de Wix a 320 px); 1 en escritorio
  // Solo la vista móvil de Wix (página dibujada a un ancho fijo, p. ej. 320 px) se contraescala; en una página de ancho
  // del dispositivo (escritorio) la ampliación es de la persona (pellizco del panel táctil, Ctrl + rueda) y no se toca
  var FIJA = /width=\s*\d/.test((document.querySelector('meta[name="viewport"]') || {}).content) || document.documentElement.clientWidth < 331 && screen.width > 360;
  function escala() {
    if (!FIJA) return 1;
    var vv = window.visualViewport, k = (vv && vv.scale) || 1, w = document.documentElement.clientWidth || innerWidth;
    if (k < 1.05 && screen.width) k = (innerWidth > innerHeight ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height)) / w;
    return k > 1.05 && k < 4 ? k : 1;
  }

  var f = document.createElement("link"); f.rel = "stylesheet"; f.href = FUENTES; document.head.appendChild(f);
  var anfitrion = document.createElement("div"); anfitrion.id = "biex-lector";
  anfitrion.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;z-index:2147483000;";
  document.body.appendChild(anfitrion);
  var raiz = anfitrion.attachShadow ? anfitrion.attachShadow({ mode: "open" }) : anfitrion;
  raiz.innerHTML = '<style>' +
    ':host{all:initial}' +
    '.p{position:fixed;z-index:2147483000;right:max(18px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));display:flex;align-items:center;gap:10px;padding:5px 16px 5px 5px;border-radius:999px;border:1px solid rgba(201,168,101,.75);background:rgba(9,9,10,.93);color:#ece5d6;cursor:pointer;box-shadow:0 10px 28px rgba(0,0,0,.42);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);text-align:left;font:inherit;transition:padding .3s,gap .3s,box-shadow .2s;animation:biexEntra .5s ease-out both}' +
    '.p[hidden]{display:none}.p:hover{box-shadow:0 12px 32px rgba(0,0,0,.5),0 0 0 3px rgba(201,168,101,.2)}.p:focus-visible{outline:2px solid #e8cf94;outline-offset:3px}' +
    '.s{width:32px;height:32px;flex:none;border-radius:50%;border:1px solid #c9a865;display:grid;place-items:center;font:400 19px/1 "Gentium Book Plus",Georgia,serif;color:#e8cf94;background:radial-gradient(circle at 50% 35%,rgba(201,168,101,.22),transparent 70%)}' +
    '.t{display:grid;gap:1px;max-width:24em;overflow:hidden;transition:max-width .3s,opacity .25s}' +
    '.t small{font:500 8.5px/1.25 Jost,system-ui,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#c9a865;white-space:nowrap}' +
    '.t b{font:400 15px/1.25 "Gentium Book Plus",Georgia,serif;letter-spacing:.01em;color:#ece5d6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.p.min{padding:5px;gap:0}.p.min .t{max-width:0;opacity:0}' +
    '@media (max-width:640px){.p{right:0;left:0;margin:0 auto;width:max-content;bottom:max(14px,env(safe-area-inset-bottom))}}' +
    '.v{position:fixed;inset:0;z-index:2147483001;background:#09090a;display:none;opacity:0;transition:opacity .25s;font:400 16px/1.5 Jost,system-ui,sans-serif;color:#ece5d6;overflow:hidden}' +
    '.v.a{display:block}.v.b{opacity:1}' +
    '.v iframe{position:absolute;left:0;top:0;width:100%;height:100%;border:0;display:block;background:transparent;z-index:1;transform-origin:0 0}' +
    '.e{position:absolute;inset:0;z-index:2;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;text-align:center;pointer-events:none}.e a{pointer-events:auto}' +
    '.c{font:400 15px/1.4 "Cormorant Garamond",Georgia,serif;letter-spacing:.2em;text-transform:uppercase;color:#9d968a}' +
    '.g{width:32px;height:32px;border-radius:50%;border:1px solid rgba(201,168,101,.26);border-top-color:#c9a865;animation:biexGiro 1s linear infinite}' +
    '.m{max-width:34em;display:grid;gap:14px;justify-items:center;font-size:15px;color:#d6cebd}.m[hidden],.k[hidden]{display:none}' +
    '.m a,.k a{display:inline-block;padding:11px 20px;border-radius:999px;background:#c9a865;color:#0b0a08;text-decoration:none;font-weight:500;letter-spacing:.08em;font-size:13px;text-transform:uppercase}' +
    '.k a{background:none;color:#c9a865;border:1px solid rgba(201,168,101,.4)}.m small{color:#9d968a;font-size:12px;word-break:break-all}' +
    '.x{position:absolute;z-index:3;top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));width:40px;height:40px;border-radius:50%;border:1px solid rgba(201,168,101,.4);background:rgba(9,9,10,.9);color:#ece5d6;font:300 24px/1 system-ui,sans-serif;cursor:pointer}' +
    '.v.listo .x,.v.listo .e{display:none}' +
    // L62: el aviso de la app nueva, dentro de la app instalada desde aquí (encima del acceso, sin taparlo)
    '.n{position:fixed;z-index:2147483000;left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));bottom:calc(max(18px,env(safe-area-inset-bottom)) + 62px);margin:0 auto;box-sizing:border-box;max-width:400px;display:grid;gap:8px;padding:16px 18px 18px;border-radius:18px;border:1px solid rgba(201,168,101,.6);background:rgba(9,9,10,.96);box-shadow:0 14px 34px rgba(0,0,0,.5);color:#d6cebd;font:400 14px/1.5 Jost,system-ui,sans-serif;text-align:left;animation:biexEntra .5s ease-out both}' +
    '.n b{font:400 18px/1.25 "Gentium Book Plus",Georgia,serif;color:#ece5d6}.n p{margin:0}.n .d{font-size:13px;color:#9d968a}' +
    '.n .b{display:flex;flex-wrap:wrap;gap:10px;margin-top:6px}.n .b>*{flex:1 1 15.5em;box-sizing:border-box;min-height:44px;display:inline-flex;align-items:center;justify-content:center;padding:10px 16px;border-radius:999px;font:500 12px/1.3 Jost,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;text-align:center;text-decoration:none;cursor:pointer}' +
    '.n .b a{background:#c9a865;color:#0b0a08;border:1px solid #c9a865}.n .b button{background:none;color:#c9a865;border:1px solid rgba(201,168,101,.4)}' +
    '.n .b>*:focus-visible{outline:2px solid #e8cf94;outline-offset:3px}' +
    '@keyframes biexEntra{from{opacity:0}to{opacity:1}}@keyframes biexGiro{to{transform:rotate(360deg)}}' +
    '@media (prefers-reduced-motion:reduce){.p,.g,.n{animation:none}}@media print{.p,.v,.n{display:none!important}}' +
    '</style>' +
    '<button class="p" type="button" hidden><span class="s" aria-hidden="true">α</span><span class="t"><small>Lector y analizador · BiEx</small><b></b></span></button>' +
    '<div class="v" role="dialog" aria-modal="true" aria-label="Lector y analizador de BiEx">' +
    '<div class="e"><div class="g"></div><div class="c">Abriendo el códice…</div><div class="k" hidden><a target="_blank" rel="noopener">Abrir en una pestaña nueva</a></div>' +
    '<div class="m" hidden><span>No se pudo abrir el lector dentro de esta página.</span><a target="_blank" rel="noopener">Abrir el lector en una pestaña nueva</a><small></small></div></div>' +
    '<button class="x" type="button" aria-label="Cerrar">×</button></div>';
  var pastilla = raiz.querySelector(".p"), velo = raiz.querySelector(".v"), titulo = raiz.querySelector(".t b");
  var estado = raiz.querySelector(".c"), giro = raiz.querySelector(".g"), atajo = raiz.querySelector(".k"), aviso = raiz.querySelector(".m");
  var marco = null, actual = null, listo = false, reloj = null, reloj2 = null, errores = [], desborde = "";
  // AC16 (15-nov-2026): en iPhone (WebKit) y en Brave, lo que guarda el lector dentro del marco (otro dominio) se borra al cerrar
  // el navegador. Esta página es de primer nivel: guarda una copia del token de Escudriña que el lector manda al entrar y se la
  // devuelve si al arrancar no la tiene. Se atiende solo al marco propio desde los orígenes del lector (y el lector, a su vez,
  // solo habla con los orígenes del sitio oficial).
  var SES = "biex:sesionLector";
  function origen(u) { try { return new URL(u, location.href).origin; } catch (e) { return ""; } }
  var ORIGENES = [COMPLETO, RESPALDO, B1, B2, location.href].map(origen).filter(function (o) { return o && o !== "null"; });
  function sesion(e) {
    var d = e.data, g = null;
    if (d.biex === "sesion") {
      try { if (typeof d.t === "string" && d.t.length > 8 && d.t.length < 2000) localStorage.setItem(SES, JSON.stringify({ t: d.t, f: Date.now() })); else if (d.t === null) localStorage.removeItem(SES); } catch (er) { /* sin almacenamiento */ }
      return;
    }
    try { g = JSON.parse(localStorage.getItem(SES) || "null"); } catch (er) { g = null; }
    try { e.source.postMessage({ biex: "sesion", t: g && typeof g.t === "string" ? g.t : null }, e.origin); } catch (er) { /* ignorar */ }
  }

  // Tamaño real: el acceso y el aviso se reducen con zoom; el marco se agranda y se reduce con una transformación
  function escalar() {
    var k = escala(), z = k === 1 ? "" : String(1 / k);
    pastilla.style.zoom = z; raiz.querySelector(".e").style.zoom = z; raiz.querySelector(".x").style.zoom = z; if (nueva) nueva.style.zoom = z;
    if (marco) { marco.style.width = marco.style.height = k === 1 ? "" : (100 * k) + "%"; marco.style.transform = k === 1 ? "" : "scale(" + (1 / k) + ")"; }
  }
  function mostrarEstado(t) { estado.textContent = t; estado.hidden = false; giro.hidden = false; aviso.hidden = true; }
  var AB = "biex:lectorAbierto", EN_APP = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  function recordar(si) { try { if (si) { sessionStorage[AB] = 1; localStorage[AB] = Date.now(); } else { delete sessionStorage[AB]; delete localStorage[AB]; } } catch (e) { } }
  // (16-dic-2026, BiEx: «sí hay que quitar que se pueda instalar desde Wix») en el navegador, estas páginas no se ofrecen como app: se
  // quita el enlace del manifiesto (también si vuelve a aparecer) y la app se instala desde la página propia del lector, donde llegan
  // los avisos de Escudriña. En una app ya instalada desde aquí no se toca nada, y ningún archivo se borra.
  if (!EN_APP) {
    var sinManifiesto = function () { var m = document.querySelectorAll('link[rel="manifest"]'); for (var i = 0; i < m.length; i++) m[i].parentNode.removeChild(m[i]); };
    sinManifiesto();
    try { new MutationObserver(sinManifiesto).observe(document.head, { childList: true }); } catch (e) { /* ignorar */ }
    window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); });
  }
  // L62 (17-dic-2026, BiEx: «Tenemos que hacer un mensaje invitando a instalar la App de BiEx para que todos queden actualizados y puedan
  // recibir las notificaciones de Biblia Exacta»). La app instalada desde estas páginas no recibe los avisos de Escudriña, y la de la
  // página propia no la reemplaza sola: son sitios distintos (decisión 95). Dentro de ella, como mucho una vez al día, un aviso invita a
  // instalar la nueva (su página se abre aparte, donde se instala) y dice cómo borrar esta; «Ahora no» lo aparta una semana.
  var NUEVA_NO = "biex:appNuevaNo", NUEVA_DIA = "biex:appNuevaDia", nueva = null;
  function quitarNueva() { if (nueva) { nueva.remove(); nueva = null; } }
  function avisoAppNueva() {
    if (!EN_APP || nueva || velo.classList.contains("a")) return;
    var hoy = new Date().toDateString();
    try {
      if (Date.now() - (+localStorage.getItem(NUEVA_NO) || 0) < 6048e5 || localStorage.getItem(NUEVA_DIA) === hoy) return;
      localStorage.setItem(NUEVA_DIA, hoy);
    } catch (e) { return; }
    var ios = /iP(hone|ad|od)/.test(navigator.userAgent || "") || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    nueva = document.createElement("div"); nueva.className = "n"; nueva.setAttribute("role", "dialog"); nueva.setAttribute("aria-label", "La app nueva de BiEx");
    nueva.innerHTML = '<b>Instala la app nueva de BiEx</b>' +
      '<p>Esta app se instaló desde el sitio oficial y no recibe los avisos de Escudriña. La nueva sí, y se lee sin internet.</p>' +
      '<p class="d">Después puedes borrar esta: ' + (ios ? 'mantén presionado su ícono y elige «Eliminar app».' :
        'en el teléfono, mantén presionado su ícono y elige «Desinstalar»; en la computadora, desde el menú ⋮ de su ventana.') + '</p>' +
      '<div class="b"><a target="_blank" rel="noopener">Instalar la nueva</a><button type="button">Ahora no</button></div>';
    var ir = nueva.querySelector("a"); ir.href = COMPLETO + "#/app";
    ir.addEventListener("click", function () { setTimeout(quitarNueva, 300); });
    nueva.querySelector("button").addEventListener("click", function () { try { localStorage.setItem(NUEVA_NO, String(Date.now())); } catch (e) { /* ignorar */ } quitarNueva(); });
    raiz.appendChild(nueva); escalar();
  }
  // La sesión de Escudriña guardada aquí (AC16: la de quien jugó dentro del marco, que el navegador guarda aparte) viaja una sola vez,
  // al final del fragmento, que no sale del navegador; el lector la quita de la dirección al arrancar y la toma solo si allá no hay sesión.
  var PASADA = "biex:sesionPasada", VUELTA = "biex:aPages";
  function traspaso() {
    try {
      var g = JSON.parse(localStorage.getItem(SES) || "null"), t = g && g.t;
      if (typeof t === "string" && /^[\w.-]{9,1999}$/.test(t) && localStorage.getItem(PASADA) !== t.slice(-16)) { localStorage.setItem(PASADA, t.slice(-16)); return "&biex-sesion=" + t; }
    } catch (e) { /* sin almacenamiento */ }
    return "";
  }
  // Rescate del avance (11-dic-2026, BiEx: «Nadie puede perder ni un solo verso marcado ni una letra de las notas, nada de sus avances»).
  // Lo que el lector guardó aquí antes de L35 está en tres lugares que la página propia no ve (el navegador lo guarda aparte por sitio):
  // el marco de pages y el de la copia headless (se lo pide traspaso/?exportar=1 en un marco oculto, que solo lo entrega a este sitio) y
  // el lector armado aquí (el almacenamiento de esta página). Viaja en el fragmento a traspaso/ de pages, que guarda una copia íntegra y
  // lo une sin borrar nada. Va una vez por cada estado distinto (huella en biex:traspasoH); ?biex-traspaso=1 lo manda de nuevo.
  var TH = "biex:traspasoH", PROPIAS = { "biex:lectorAbierto": 1, "biex:sesionLector": 1, "biex:sesionPasada": 1, "biex:aPages": 1, "biex:traspasoH": 1, "biex:primerNivel": 1 };
  var FORZAR = /[?&#]biex-traspaso=1(?:&|$)/.test(location.search + location.hash), TOPE_URL = 1900000;
  var ESENCIALES = ["biex:leidos", "biex:leidosApartados", "biex:marcas", "biex:marcasTemas", "biex:marcasColores", "biex:marcasTemasF", "biex:planes", "biex:estudio", "biex:ajedrez", "biex:historial", "biex:ultimo", "biex:jg:t", "biex:jg:cola"];
  function huellaTx(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return (h >>> 0).toString(36) + "." + s.length; }
  function deAqui() {
    var d = {}, n = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf("biex:") === 0 && !PROPIAS[k] && k.indexOf("biex:intro:") !== 0) { d[k] = localStorage.getItem(k); n++; }
      }
    } catch (e) { /* sin almacenamiento */ }
    // solo si el lector armado aquí guardó algo suyo (no basta el tema que lee la presentación)
    for (var k2 in d) if (k2 !== "biex:tema" && k2 !== "biex:vista") return d;
    return null;
  }
  function b64url(u8) {
    var s = "", i, PASO = 0x8000;
    for (i = 0; i < u8.length; i += PASO) s += String.fromCharCode.apply(null, u8.subarray(i, i + PASO));
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function codificar(txt, listo) {
    var u8 = new TextEncoder().encode(txt);
    if (window.CompressionStream && window.Response && window.Blob) {
      try {
        new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer().then(function (b) { listo("z" + b64url(new Uint8Array(b))); }, function () { listo("j" + b64url(u8)); });
        return;
      } catch (e) { /* sin compresión */ }
    }
    listo("j" + b64url(u8));
  }
  function empaquetar(fuentes, listo) {
    if (!fuentes.length) return listo("");
    var txt = ""; try { txt = JSON.stringify({ v: 1, f: fuentes }); } catch (e) { return listo(""); }
    // la versión de las reglas de la unión va en la huella: si mejoran (v2, 11-dic-2026: también las novedades y las listas), todo se
    // manda una vez más y se une con las reglas nuevas (unir dos veces lo mismo no cambia nada)
    var hh = huellaTx("v2|" + txt), antes = ""; try { antes = localStorage.getItem(TH) || ""; } catch (e) { /* sin almacenamiento */ }
    if (hh === antes && !FORZAR) return listo("");
    codificar(txt, function (p) {
      if (p.length > TOPE_URL) {
        // demasiado para una dirección: solo lo esencial (lo demás sigue guardado aquí)
        var f2 = fuentes.map(function (f) { var d = {}; ESENCIALES.forEach(function (k) { if (k in f.d) d[k] = f.d[k]; }); return { de: f.de, d: d }; });
        return codificar(JSON.stringify({ v: 1, f: f2 }), function (p2) { if (p2.length > TOPE_URL) return listo(""); try { localStorage.setItem(TH, hh); } catch (e) { /* ignorar */ } listo("&d=" + p2); });
      }
      try { localStorage.setItem(TH, hh); } catch (e) { /* ignorar */ }
      listo("&d=" + p);
    });
  }
  function recoger(listo) {
    var fuentes = [], marcos = [], pend = 0, fin = false, aqui = deAqui();
    function cerrarTodo() {
      if (fin) return; fin = true; window.removeEventListener("message", al);
      for (var i = 0; i < marcos.length; i++) try { marcos[i].remove(); } catch (e) { /* ignorar */ }
      // primero lo del marco de pages (la vía principal), luego la copia headless y el lector armado aquí
      fuentes.sort(function (a, b) { return ["pages", "headless", "wix"].indexOf(a.de) - ["pages", "headless", "wix"].indexOf(b.de); });
      if (aqui) fuentes.push({ de: "wix", d: aqui });
      empaquetar(fuentes, listo);
    }
    function al(e) {
      for (var i = 0; i < marcos.length; i++) {
        var m = marcos[i];
        if (e.source !== m.contentWindow || e.origin !== m.getAttribute("data-o") || !e.data || e.data.biex !== "traspaso" || m.getAttribute("data-ok")) continue;
        m.setAttribute("data-ok", "1");
        if (e.data.n > 0 && e.data.d && typeof e.data.d === "object") fuentes.push({ de: m.getAttribute("data-de"), d: e.data.d });
        if (--pend <= 0) cerrarTodo();
      }
    }
    window.addEventListener("message", al);
    // Wix headless quita la barra final (traspaso/ → /traspaso, que allí no existe): a la copia se le pide el archivo por su nombre
    [[COMPLETO, "pages", "traspaso/"], [RESPALDO, "headless", "traspaso/index.html"]].forEach(function (x) {
      var o = x[0] && origen(x[0]); if (!o || o === "null") return;
      var m = document.createElement("iframe");
      m.setAttribute("data-o", o); m.setAttribute("data-de", x[1]); m.setAttribute("aria-hidden", "true"); m.tabIndex = -1; m.title = "";
      m.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;border:0";
      m.src = x[0] + x[2] + "?exportar=1&de=" + x[1];
      // un marco que cargó y no respondió (una página de error, un bloqueo) no hace esperar: al poco cuenta como vacío
      m.addEventListener("load", function () {
        setTimeout(function () { if (fin || m.getAttribute("data-ok")) return; m.setAttribute("data-ok", "1"); if (--pend <= 0) cerrarTodo(); }, 1500);
      });
      marcos.push(m); pend++; raiz.appendChild(m);
    });
    if (!pend) return cerrarTodo();
    setTimeout(cerrarTodo, 5000);
  }
  function aPages(ruta, carga) {
    try { sessionStorage[VUELTA] = location.pathname + "|" + (PEDIDO || ""); } catch (e) { /* ignorar */ }
    // Un enlace propio (dentro de la sombra, fuera del enrutador de Wix) que dice de dónde se viene: solo el origen de este sitio
    var url = carga ? COMPLETO + "traspaso/#ir=" + encodeURIComponent(ruta) + carga + traspaso() : COMPLETO + ruta + traspaso();
    // con ?biex-traspaso=1 (se llegó desde el lector solo para traer el avance) esta página no queda en el historial: Atrás vuelve al lector
    if (FORZAR) { try { location.replace(url); } catch (e) { location.href = url; } return; }
    var a = document.createElement("a"); a.target = "_self"; a.referrerPolicy = "origin"; a.hidden = true;
    a.href = url;
    raiz.appendChild(a); a.click(); a.remove();
  }
  var turno = 0;
  function mostrar() {
    quitarNueva();
    if (!velo.classList.contains("a")) { desborde = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden"; }
    velo.classList.add("a");
    escalar();
    requestAnimationFrame(function () { velo.classList.add("b"); try { marco && marco.focus(); } catch (e) { /* ignorar */ } });
  }
  function abrir(ruta) {
    var pg = pagina(); if (typeof ruta === "string") pg = [ruta, pg[1], pg[2]];
    var enlace = (COMPLETO || RESPALDO) + pg[0];
    atajo.querySelector("a").href = enlace; aviso.querySelector("a").href = enlace;
    if (marco && listo) {
      recordar(true);
      if (pg[0] !== actual) { try { marco.contentWindow.postMessage({ biex: "ir", hash: pg[0] }, "*"); } catch (e) { /* ignorar */ } }
      actual = pg[0]; mostrar(); return;
    }
    var mio = ++turno;
    clearTimeout(reloj); clearTimeout(reloj2);
    if (marco) { marco.remove(); marco = null; }
    velo.classList.remove("listo"); mostrarEstado("Abriendo el códice…"); atajo.hidden = true;
    mostrar();
    // (16-dic-2026) siempre a la página propia del lector, en la misma pestaña (Atrás vuelve a esta página): solo se espera a reunir el
    // avance guardado aquí (rescate), que viaja con la persona
    recoger(function (c) { if (mio !== turno) return; recordar(false); aPages(pg[0], c || ""); });
  }
  function cerrar() {
    turno++;
    recordar(false);
    try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {}); } catch (e) { /* ignorar */ }
    velo.classList.remove("b");
    setTimeout(function () { velo.classList.remove("a"); }, 250);
    document.documentElement.style.overflow = desborde;
    if (!listo) { clearTimeout(reloj); clearTimeout(reloj2); if (marco) { marco.remove(); marco = null; } }
    try { pastilla.focus({ preventScroll: true }); } catch (e) { /* ignorar */ }
  }
  pastilla.addEventListener("click", abrir);
  raiz.querySelector(".x").addEventListener("click", cerrar);
  window.addEventListener("message", function (e) {
    if (!marco || e.source !== marco.contentWindow || !e.data) return;
    if (e.data.biex === "listo") { listo = true; clearTimeout(reloj); clearTimeout(reloj2); velo.classList.add("listo"); }
    else if (e.data.biex === "cerrar") cerrar();
    // AC16: copia de la sesión de Escudriña (solo del marco propio y de los orígenes del lector)
    else if ((e.data.biex === "sesion" || e.data.biex === "sesion?") && ORIGENES.indexOf(e.origin) >= 0) sesion(e);
    else if (e.data.biex === "error" && !/fonts\.googleapis/.test(e.data.m)) errores.push(String(e.data.m));
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && velo.classList.contains("a")) cerrar(); else if (e.key === "Escape") quitarNueva(); });
  window.addEventListener("resize", escalar);
  document.addEventListener("fullscreenchange", function () { setTimeout(escalar, 60); });
  if (window.visualViewport) visualViewport.addEventListener("resize", escalar);
  // Al bajar por la página el acceso se recoge en su sello; al subir se despliega
  var yAnt = window.scrollY || 0;
  window.addEventListener("scroll", function () {
    var y = window.scrollY || 0;
    if (y > yAnt + 6 && y > 140) pastilla.classList.add("min"); else if (y < yAnt - 6 || y < 80) pastilla.classList.remove("min");
    yAnt = y;
  }, { passive: true });

  var ultima = null;
  function revisar() {
    var ruta = location.pathname;
    if (ruta === ultima) return;
    ultima = ruta;
    var pg = pagina();
    if (velo.classList.contains("a")) cerrar();
    if (!pg) { pastilla.hidden = true; return; }
    titulo.innerHTML = esc(pg[1]);
    pastilla.setAttribute("aria-label", pg[2] ? "Abrir el griego y el análisis de " + pg[2] : "Abrir el lector y analizador de la Nueva Voluntad");
    pastilla.classList.remove("min");
    pastilla.hidden = false;
    escalar();
  }
  revisar();
  setInterval(revisar, 700);
  // Sin recargas que pierdan la lectura: si el lector estaba abierto (recarga de la pestaña, o la app instalada que el sistema
  // cerró en segundo plano), vuelve a abrirse en el verso donde se leía («#/seguir» lo resuelve el lector con su memoria)
  var SEGUIR = false;
  try { SEGUIR = sessionStorage[AB] == 1 || EN_APP && localStorage[AB] > Date.now() - 2592e6; } catch (e) { }
  // L35: quien vuelve con Atrás desde la página propia del lector se queda en esta página (sin ir otra vez allá); si el navegador
  // la devuelve congelada, se cierra el velo que quedó abierto
  var volvio = false;
  try { volvio = !FORZAR && sessionStorage[VUELTA] === location.pathname + "|" + (PEDIDO || ""); delete sessionStorage[VUELTA]; } catch (e) { }
  window.addEventListener("pageshow", function (e) { if (e.persisted && velo.classList.contains("a") && !marco) cerrar(); });
  // ?biex-traspaso=1 (el botón «Traer mi avance del sitio oficial» del lector): abre solo y manda de nuevo lo de aquí
  if ((PEDIDO || SEGUIR || FORZAR) && !volvio) setTimeout(function () { abrir(PEDIDO || "#/seguir"); }, 300);
  else if (EN_APP) setTimeout(avisoAppNueva, 1200);
})();
