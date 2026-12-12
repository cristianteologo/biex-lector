/* BiEx · acceso al lector en el sitio oficial (generado con wix/generar_insercion.py --acceso; no editar a mano) */
(function () {
if (window.__biexLector) return; window.__biexLector = true;
var C = window.BIEX_ACCESO || {}, B1 = C.base || "https://bibliaexacta.pages.dev/", B2 = C.base2 || "" || B1;
var BASES = [B1, B2], COMPLETO = C.completo || "https://bibliaexacta.pages.dev/", RESPALDO = C.respaldo || "https://headless-acyvpvsbblb-bibliaexacta-140c.wix-site-host.com/";
var LIB = { "blank":["MAT","Mateo","Mattáy"],"2mm":["MRK","Marcos","Μᾶrκος"],"3ll":["LUK","Lucas","Lουκᾶς"],"blank-3":["JHN","Juan","YÔḥānā́n"],"5mh":["ACT","Hechos","Prάc̅ṣεις"],"blank-17":["ROM","Romanos","῾Hrōmαῖοι"],
"7q1c":["1CO","1 Corintios","1 Κοrίndsιοι"],"8q2c":["2CO","2 Corintios","2 Κοrίndsιοι"],"9gg":["GAL","Gálatas","Gαlάται"],"10ee":["EPH","Efesios","Ἐfέsιοι"],"1ff":["PHP","Filipenses","Fιlιppḗsιοι"],"12qc":["COL","Colosenses","Κοlοssαεῖς"],
"13t1t":["1TH","1 Tesalonicenses","1 Dsεssαlοnικεῖς"],"blank-1":["2TH","2 Tesalonicenses","2 Dsεssαlοnικεῖς"],"15t1t":["1TI","1 Timoteo","1 Τιmόdsεος"],"16t2t":["2TI","2 Timoteo","2 Τιmόdsεος"],"17tt":["TIT","Tito","Τίτος"],"blank-15":["PHM","Filemón","Fιlḗmōn"],
"19ih":["HEB","Hebreos","ʿIḇrî́m"],"blank-2":["JAS","Jacobo","Yaʿăqṓḇ"],"21k1p":["1PE","1 Pedro","1 Pέτrος"],"22k2p":["2PE","2 Pedro","2 Pέτrος"],"1yj":["1JN","1 Juan","1 YÔḥānā́n"],"24yb":["2JN","2 Juan","2 YÔḥānā́n"],"25yg":["3JN","3 Juan","3 YÔḥānā́n"],
"blank-13":["JUD","Judas","Yᵉhūḏā́h"],"27jhr":["REV","Revelación","Ḥāzṓn Hiṯgallū́ṯ"] };
var OTRAS = { "nueva-voluntad":["#/libros","Los 27 libros en griego"] };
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
'@keyframes biexEntra{from{opacity:0}to{opacity:1}}@keyframes biexGiro{to{transform:rotate(360deg)}}' +
'@media (prefers-reduced-motion:reduce){.p,.g{animation:none}}@media print{.p,.v{display:none!important}}' +
'</style>' +
'<button class="p" type="button" hidden><span class="s" aria-hidden="true">α</span><span class="t"><small>Lector y analizador · BiEx</small><b></b></span></button>' +
'<div class="v" role="dialog" aria-modal="true" aria-label="Lector y analizador de BiEx">' +
'<div class="e"><div class="g"></div><div class="c">Abriendo el códice…</div><div class="k" hidden><a target="_blank" rel="noopener">Abrir en una pestaña nueva</a></div>' +
'<div class="m" hidden><span>No se pudo abrir el lector dentro de esta página.</span><a target="_blank" rel="noopener">Abrir el lector en una pestaña nueva</a><small></small></div></div>' +
'<button class="x" type="button" aria-label="Cerrar">×</button></div>';
var pastilla = raiz.querySelector(".p"), velo = raiz.querySelector(".v"), titulo = raiz.querySelector(".t b");
var estado = raiz.querySelector(".c"), giro = raiz.querySelector(".g"), atajo = raiz.querySelector(".k"), aviso = raiz.querySelector(".m");
var marco = null, actual = null, listo = false, reloj = null, reloj2 = null, errores = [], desborde = "";
var SES = "biex:sesionLector";
function origen(u) { try { return new URL(u, location.href).origin; } catch (e) { return ""; } }
var ORIGENES = [COMPLETO, RESPALDO, B1, B2, location.href].map(origen).filter(function (o) { return o && o !== "null"; });
function sesion(e) {
var d = e.data, g = null;
if (d.biex === "sesion") {
try { if (typeof d.t === "string" && d.t.length > 8 && d.t.length < 2000) localStorage.setItem(SES, JSON.stringify({ t: d.t, f: Date.now() })); else if (d.t === null) localStorage.removeItem(SES); } catch (er) { }
return;
}
try { g = JSON.parse(localStorage.getItem(SES) || "null"); } catch (er) { g = null; }
try { e.source.postMessage({ biex: "sesion", t: g && typeof g.t === "string" ? g.t : null }, e.origin); } catch (er) { }
}
function documento(inicio) {
var q = JSON.stringify;
return '<!doctype html><html lang="es" data-theme="dark"><head><meta charset="utf-8">' +
'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><base href="about:srcdoc">' +
'<title>BiEx · Lector y analizador</title>' +
'<script>function biexAvisa(m){try{parent.postMessage({biex:"error",m:String(m).slice(0,240)},"*")}catch(e){}}' +
'addEventListener("error",function(e){var t=e.target;biexAvisa(t&&t!==window&&(t.src||t.href)?"No cargó "+(t.src||t.href):(e.message||"error")+" "+(e.filename||"")+":"+(e.lineno||""))},true);' +
'addEventListener("unhandledrejection",function(e){biexAvisa("Promesa: "+(e.reason&&e.reason.message||e.reason))});' +
'window.BIEX_BASE=' + q(BASES[0]) + ';window.BIEX_BASES=' + q(BASES) + ';window.BIEX_EMBED=true;window.BIEX_COMPLETO=' + q(COMPLETO) + ';' +
'try{var t=localStorage.getItem("biex:tema");if(t){t=JSON.parse(t);if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}}catch(e){}' +
'try{history.replaceState(null,"",location.href.split("#")[0]+' + q(inicio) + ')}catch(e){location.hash=' + q(inicio) + '}<\/script>' +
'<link rel="stylesheet" href="' + FUENTES + '">' +
'<link rel="stylesheet" href="' + BASES[0] + 'app.css" onerror="this.onerror=null;this.href=' + esc(q(BASES[1] + 'app.css')) + '">' +
'</head><body><div id="app"></div>' +
'<script src="' + BASES[0] + 'app.js" onerror="var s=document.createElement(&quot;script&quot;);s.src=' + esc(q(BASES[1] + 'app.js')) + ';document.body.appendChild(s)"><\/script></body></html>';
}
function escalar() {
var k = escala(), z = k === 1 ? "" : String(1 / k);
pastilla.style.zoom = z; raiz.querySelector(".e").style.zoom = z; raiz.querySelector(".x").style.zoom = z;
if (marco) { marco.style.width = marco.style.height = k === 1 ? "" : (100 * k) + "%"; marco.style.transform = k === 1 ? "" : "scale(" + (1 / k) + ")"; }
}
function mostrarEstado(t) { estado.textContent = t; estado.hidden = false; giro.hidden = false; aviso.hidden = true; }
function intentar(n, inicio) {
listo = false; velo.classList.remove("listo");
clearTimeout(reloj); clearTimeout(reloj2);
if (marco) { marco.remove(); marco = null; }
var vias = [COMPLETO && function (m) { m.src = COMPLETO + "?incrustado=1" + inicio; }, function (m) { m.srcdoc = documento(inicio); }, RESPALDO && function (m) { m.src = RESPALDO + "?incrustado=1" + inicio; }];
while (n < vias.length && !vias[n]) n++;
if (n >= vias.length) return fallo();
marco = document.createElement("iframe");
marco.title = "Lector y analizador de BiEx";
marco.setAttribute("allow", "clipboard-write; web-share; fullscreen; publickey-credentials-get; publickey-credentials-create"); marco.setAttribute("allowfullscreen", "");
vias[n](marco);
var este = marco;
function siguiente() { if (!listo && marco === este) intentar(n + 1, inicio); }
marco.addEventListener("load", function () { setTimeout(siguiente, 4500); });
velo.appendChild(marco);
escalar();
mostrarEstado(n ? "Abriendo por otra vía…" : "Abriendo el códice…");
atajo.hidden = true;
reloj2 = setTimeout(function () { if (!listo) atajo.hidden = false; }, 3500);
reloj = setTimeout(siguiente, 15000);
}
function fallo() {
clearTimeout(reloj); clearTimeout(reloj2);
if (marco) { marco.remove(); marco = null; }
estado.hidden = true; giro.hidden = true; atajo.hidden = true; aviso.hidden = false;
aviso.querySelector("small").textContent = errores.length ? "Detalle: " + errores.slice(-4).join(" · ") : "";
}
var AB = "biex:lectorAbierto", EN_APP = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
function recordar(si) { try { if (si) { sessionStorage[AB] = 1; localStorage[AB] = Date.now(); } else { delete sessionStorage[AB]; delete localStorage[AB]; } } catch (e) { } }
function responde(si, no) {
if (!COMPLETO || !window.fetch) return no();
var fin = false, ctl = window.AbortController ? new AbortController() : null;
var t = setTimeout(function () { if (fin) return; fin = true; try { ctl && ctl.abort(); } catch (e) { } no(); }, 2500);
fetch(COMPLETO + "robots.txt", { method: "HEAD", cache: "no-store", credentials: "omit", signal: ctl ? ctl.signal : undefined }).then(function (r) {
if (fin) return; fin = true; clearTimeout(t); if (r.ok) si(); else no();
}, function () { if (fin) return; fin = true; clearTimeout(t); no(); });
}
var PASADA = "biex:sesionPasada", VUELTA = "biex:aPages";
function traspaso() {
try {
var g = JSON.parse(localStorage.getItem(SES) || "null"), t = g && g.t;
if (typeof t === "string" && /^[\w.-]{9,1999}$/.test(t) && localStorage.getItem(PASADA) !== t.slice(-16)) { localStorage.setItem(PASADA, t.slice(-16)); return "&biex-sesion=" + t; }
} catch (e) { }
return "";
}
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
} catch (e) { }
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
} catch (e) { }
}
listo("j" + b64url(u8));
}
function empaquetar(fuentes, listo) {
if (!fuentes.length) return listo("");
var txt = ""; try { txt = JSON.stringify({ v: 1, f: fuentes }); } catch (e) { return listo(""); }
var hh = huellaTx("v2|" + txt), antes = ""; try { antes = localStorage.getItem(TH) || ""; } catch (e) { }
if (hh === antes && !FORZAR) return listo("");
codificar(txt, function (p) {
if (p.length > TOPE_URL) {
var f2 = fuentes.map(function (f) { var d = {}; ESENCIALES.forEach(function (k) { if (k in f.d) d[k] = f.d[k]; }); return { de: f.de, d: d }; });
return codificar(JSON.stringify({ v: 1, f: f2 }), function (p2) { if (p2.length > TOPE_URL) return listo(""); try { localStorage.setItem(TH, hh); } catch (e) { } listo("&d=" + p2); });
}
try { localStorage.setItem(TH, hh); } catch (e) { }
listo("&d=" + p);
});
}
function recoger(listo) {
var fuentes = [], marcos = [], pend = 0, fin = false, aqui = deAqui();
function cerrarTodo() {
if (fin) return; fin = true; window.removeEventListener("message", al);
for (var i = 0; i < marcos.length; i++) try { marcos[i].remove(); } catch (e) { }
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
[[COMPLETO, "pages", "traspaso/"], [RESPALDO, "headless", "traspaso/index.html"]].forEach(function (x) {
var o = x[0] && origen(x[0]); if (!o || o === "null") return;
var m = document.createElement("iframe");
m.setAttribute("data-o", o); m.setAttribute("data-de", x[1]); m.setAttribute("aria-hidden", "true"); m.tabIndex = -1; m.title = "";
m.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;border:0";
m.src = x[0] + x[2] + "?exportar=1&de=" + x[1];
m.addEventListener("load", function () {
setTimeout(function () { if (fin || m.getAttribute("data-ok")) return; m.setAttribute("data-ok", "1"); if (--pend <= 0) cerrarTodo(); }, 1500);
});
marcos.push(m); pend++; raiz.appendChild(m);
});
if (!pend) return cerrarTodo();
setTimeout(cerrarTodo, 5000);
}
function aPages(ruta, carga) {
try { sessionStorage[VUELTA] = location.pathname + "|" + (PEDIDO || ""); } catch (e) { }
var url = carga ? COMPLETO + "traspaso/#ir=" + encodeURIComponent(ruta) + carga + traspaso() : COMPLETO + ruta + traspaso();
if (FORZAR) { try { location.replace(url); } catch (e) { location.href = url; } return; }
var a = document.createElement("a"); a.target = "_self"; a.referrerPolicy = "origin"; a.hidden = true;
a.href = url;
raiz.appendChild(a); a.click(); a.remove();
}
var turno = 0;
function mostrar() {
if (!velo.classList.contains("a")) { desborde = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden"; }
velo.classList.add("a");
escalar();
requestAnimationFrame(function () { velo.classList.add("b"); try { marco && marco.focus(); } catch (e) { } });
}
function abrir(ruta) {
var pg = pagina(); if (typeof ruta === "string") pg = [ruta, pg[1], pg[2]];
var enlace = (RESPALDO || COMPLETO) + pg[0];
atajo.querySelector("a").href = enlace; aviso.querySelector("a").href = enlace;
if (marco && listo) {
recordar(true);
if (pg[0] !== actual) { try { marco.contentWindow.postMessage({ biex: "ir", hash: pg[0] }, "*"); } catch (e) { } }
actual = pg[0]; mostrar(); return;
}
var mio = ++turno, carga = null, ok = null, hecho = false;
clearTimeout(reloj); clearTimeout(reloj2);
if (marco) { marco.remove(); marco = null; }
velo.classList.remove("listo"); mostrarEstado("Abriendo el códice…"); atajo.hidden = true;
mostrar();
function seguir() {
if (hecho || mio !== turno || ok === null) return;
if (!ok) { hecho = true; recordar(true); errores = []; actual = pg[0]; intentar(0, pg[0]); return; }
if (carga === null) return;
hecho = true; recordar(false); aPages(pg[0], carga);
}
recoger(function (c) { carga = c || ""; seguir(); });
responde(function () { ok = true; seguir(); }, function () { ok = false; seguir(); });
}
function cerrar() {
turno++;
recordar(false);
try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {}); } catch (e) { }
velo.classList.remove("b");
setTimeout(function () { velo.classList.remove("a"); }, 250);
document.documentElement.style.overflow = desborde;
if (!listo) { clearTimeout(reloj); clearTimeout(reloj2); if (marco) { marco.remove(); marco = null; } }
try { pastilla.focus({ preventScroll: true }); } catch (e) { }
}
pastilla.addEventListener("click", abrir);
raiz.querySelector(".x").addEventListener("click", cerrar);
window.addEventListener("message", function (e) {
if (!marco || e.source !== marco.contentWindow || !e.data) return;
if (e.data.biex === "listo") { listo = true; clearTimeout(reloj); clearTimeout(reloj2); velo.classList.add("listo"); }
else if (e.data.biex === "cerrar") cerrar();
else if ((e.data.biex === "sesion" || e.data.biex === "sesion?") && ORIGENES.indexOf(e.origin) >= 0) sesion(e);
else if (e.data.biex === "error" && !/fonts\.googleapis/.test(e.data.m)) errores.push(String(e.data.m));
});
document.addEventListener("keydown", function (e) { if (e.key === "Escape" && velo.classList.contains("a")) cerrar(); });
window.addEventListener("resize", escalar);
document.addEventListener("fullscreenchange", function () { setTimeout(escalar, 60); });
if (window.visualViewport) visualViewport.addEventListener("resize", escalar);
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
var SEGUIR = false;
try { SEGUIR = sessionStorage[AB] == 1 || EN_APP && localStorage[AB] > Date.now() - 2592e6; } catch (e) { }
var volvio = false;
try { volvio = !FORZAR && sessionStorage[VUELTA] === location.pathname + "|" + (PEDIDO || ""); delete sessionStorage[VUELTA]; } catch (e) { }
window.addEventListener("pageshow", function (e) { if (e.persisted && velo.classList.contains("a") && !marco) cerrar(); });
if ((PEDIDO || SEGUIR || FORZAR) && !volvio) setTimeout(function () { abrir(PEDIDO || "#/seguir"); }, 300);
})();
