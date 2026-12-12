/* BiEx · traspaso del avance de lectura (11-dic-2026, BiEx: «Nadie puede perder ni un solo verso marcado ni una letra de las notas,
   nada de sus avances»). El navegador guarda aparte lo que el lector guardó dentro de otro sitio (Chrome, Safari y Firefox dividen el
   almacenamiento por el sitio de arriba): quien leía dentro del sitio oficial de Wix (en su marco, en el lector armado allí o en la copia
   headless) llegaba aquí sin su avance. Este archivo tiene dos modos:
   · exportar (?exportar=1, dentro de un marco del sitio oficial): entrega a ese sitio, y solo a él, lo que el lector guardó en ese marco;
   · importar (página de arriba, con #ir=…&d=… desde el sitio oficial o la copia headless): guarda una copia íntegra de lo que llega
     (IndexedDB «biex-traspaso»), lo une con lo de aquí sin borrar nada y abre el lector donde se pidió.
   Reglas de la unión: los versos leídos se suman (con su día más antiguo); los marcadores y las notas se suman y, si una misma nota tiene
   dos versiones distintas, queda la más reciente con la otra debajo; los planes, el estudio y el ajedrez se unen como en la nube; el
   historial se junta; lo demás se completa solo si aquí falta. Nada de lo que ya hay aquí se borra. */
(function () {
  "use strict";
  var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // Quien puede pedir la exportación (el sitio de arriba del marco) y desde dónde se acepta lo que llega
  var ANFITRIONES = ["https://bibliaexacta.wixsite.com"].concat(LOCAL ? ["http://localhost:8768", "http://127.0.0.1:8768"] : []);
  var DESDE = ["https://bibliaexacta.wixsite.com", "https://headless-acyvpvsbblb-bibliaexacta-140c.wix-site-host.com"]
    .concat(LOCAL ? ["http://localhost:8768", "http://127.0.0.1:8768", "http://127.0.0.1:8769"] : []);

  function claves() {
    var d = {}, n = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf("biex:") === 0) { d[k] = localStorage.getItem(k); n++; }
      }
    } catch (e) { /* sin almacenamiento */ }
    return { d: d, n: n };
  }

  if (/[?&]exportar=1(?:&|$)/.test(location.search)) {
    if (window.parent === window) return;
    var c = claves();
    // un navegador que no divide el almacenamiento ve aquí lo mismo que la página propia: no hay nada que traer (la marca la pone el
    // lector abierto arriba y el traspaso al importar)
    if (/[?&]de=pages(?:&|$)/.test(location.search) && c.d["biex:primerNivel"]) c = { d: {}, n: 0 };
    var msg = { biex: "traspaso", v: 1, n: c.n, d: c.d };
    // postMessage con el origen exacto: el navegador lo entrega solo si el sitio de arriba es el oficial
    for (var j = 0; j < ANFITRIONES.length; j++) try { window.parent.postMessage(msg, ANFITRIONES[j]); } catch (e) { /* ignorar */ }
    return;
  }

  // ------------------------------------------------------------------ importar
  var H = location.hash.slice(1), ses = null, par = {};
  var mS = /&biex-sesion=([\w.-]{9,1999})$/.exec(H);
  if (mS) { ses = mS[1]; H = H.slice(0, H.length - mS[0].length); }
  H.split("&").forEach(function (x) { var i = x.indexOf("="); if (i > 0) par[x.slice(0, i)] = x.slice(i + 1); });
  var ir = "#/";
  try { var r0 = decodeURIComponent(par.ir || ""); if (/^#\/[A-Za-z0-9\/._-]{0,80}$/.test(r0)) ir = r0; } catch (e) { /* ruta por defecto */ }
  // Lo que llega no se queda en la dirección (ni se repite al recargar)
  try { history.replaceState(null, "", location.pathname); } catch (e) { /* ignorar */ }
  // traspaso/ vive en una carpeta del lector: el lector está un nivel arriba
  var destino = new URL("../" + ir, location.href).href, fuera = false;
  function abrirLector() { if (fuera) return; fuera = true; location.replace(destino); }
  var de = ""; try { de = new URL(document.referrer).origin; } catch (e) { /* sin origen */ }
  var fiable = DESDE.indexOf(de) >= 0;
  // Pase lo que pase, el lector se abre (como mucho a los 9 s)
  var tope = setTimeout(abrirLector, 9000);

  function leer(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function poner(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function js(v) { if (v == null) return undefined; try { return JSON.parse(v); } catch (e) { return undefined; } }
  function esObj(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function huella(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return (h >>> 0).toString(36) + "." + s.length; }

  function bytes64(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
    var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u;
  }
  function decodificar(p) {
    var u = bytes64(p.slice(1));
    if (p.charAt(0) === "z") {
      if (!window.DecompressionStream) return Promise.reject(new Error("sin DecompressionStream"));
      return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text().then(JSON.parse);
    }
    return Promise.resolve(JSON.parse(new TextDecoder().decode(u)));
  }
  // Copia íntegra de lo que llega y de lo que había aquí en las claves que la unión toca: nada se pierde aunque la unión elija
  function archivar(reg) {
    return new Promise(function (ok) {
      var listo = false, fin = function (x) { if (!listo) { listo = true; ok(x); } };
      setTimeout(function () { fin(false); }, 4000);
      try {
        var q = indexedDB.open("biex-traspaso", 1);
        q.onupgradeneeded = function () { try { q.result.createObjectStore("llegadas", { keyPath: "h" }); } catch (e) { /* ya existe */ } };
        q.onerror = function () { fin(false); };
        q.onsuccess = function () {
          try {
            var db = q.result, tx = db.transaction("llegadas", "readwrite");
            tx.objectStore("llegadas").put(reg);
            tx.oncomplete = function () { db.close(); fin(true); };
            tx.onerror = tx.onabort = function () { db.close(); fin(false); };
          } catch (e) { fin(false); }
        };
      } catch (e) { fin(false); }
    });
  }

  // ---------------------------------------------------------------- reglas de la unión (a: lo de aquí, b: lo que llega)
  function unirLeidos(a, b, cuenta) {
    var out = {}, k, v;
    for (k in a) if (esObj(a[k])) out[k] = Object.assign({}, a[k]);
    for (k in b) {
      if (!esObj(b[k])) continue;
      var m = out[k] || (out[k] = {});
      for (v in b[k]) {
        var x = b[k][v]; if (!x) continue;
        if (!m[v]) { m[v] = x; cuenta.v++; } else if (+x < +m[v]) m[v] = x;
      }
    }
    return out;
  }
  var SEP = "\n\n— Versión anterior de esta nota —\n";
  function unirMarcas(a, b, cuenta) {
    var out = Object.assign({}, a);
    for (var k in b) {
      var y = b[k], x = out[k];
      if (!esObj(y)) continue;
      if (!esObj(x)) { out[k] = y; cuenta.m++; continue; }
      if (JSON.stringify(x) === JSON.stringify(y)) continue;
      var nuevo = (+y.f || 0) > (+x.f || 0) ? y : x, viejo = nuevo === y ? x : y;
      var z = Object.assign({}, nuevo), tn = String(nuevo.nota || ""), tv = String(viejo.nota || "").trim();
      // ni una letra de las notas se pierde: si la otra versión dice algo que esta no dice, queda debajo
      if (tv && tn.indexOf(tv) < 0) { z.nota = tn.trim() ? tn + SEP + tv : tv; cuenta.n++; }
      if (JSON.stringify(z) !== JSON.stringify(x)) { out[k] = z; cuenta.m++; }
    }
    return out;
  }
  // Como en la nube del lector (app.js, NUBE_DAT.unirPlanes y unirObj), con lo de aquí en el papel de lo local
  function unirPlanes(srv, loc) {
    var a = esObj(srv) ? srv : {}, b = esObj(loc) ? loc : {};
    var out = { act: b.act != null ? b.act : (a.act || null), hechos: {}, ini: Object.assign({}, a.ini || {}, b.ini || {}), fechas: {}, ranking: b.ranking !== undefined ? !!b.ranking : !!a.ranking };
    var ids = {}, id;
    for (id in (a.hechos || {})) ids[id] = 1; for (id in (b.hechos || {})) ids[id] = 1;
    for (id in ids) {
      var s = {}, l1 = Array.isArray((a.hechos || {})[id]) ? a.hechos[id] : [], l2 = Array.isArray((b.hechos || {})[id]) ? b.hechos[id] : [];
      l1.concat(l2).forEach(function (x) { s[x] = x; });
      out.hechos[id] = Object.keys(s).map(function (x) { return s[x]; }).sort(function (x, y) { return x - y; });
    }
    var fIds = {};
    for (id in (a.fechas || {})) fIds[id] = 1; for (id in (b.fechas || {})) fIds[id] = 1;
    for (id in fIds) out.fechas[id] = Object.assign({}, (a.fechas || {})[id] || {}, (b.fechas || {})[id] || {});
    if (b.rk || a.rk) out.rk = b.rk || a.rk;
    // lo que el lector guarde además en los planes (otros campos) se conserva
    for (var k in a) if (!(k in out)) out[k] = a[k];
    for (var k2 in b) if (!(k2 in out)) out[k2] = b[k2];
    return out;
  }
  function unirObj(srv, loc) {
    if (!esObj(srv)) return loc || null;
    if (!esObj(loc)) return srv;
    var out = Object.assign({}, srv, loc);
    for (var k in srv) {
      var a = srv[k], b = loc[k];
      if (esObj(a) && esObj(b)) {
        var m = Object.assign({}, a);
        for (var id in b) m[id] = (!m[id] || ((b[id] && b[id].t) || 0) >= ((m[id] && m[id].t) || 0)) ? b[id] : m[id];
        out[k] = m;
      }
    }
    return out;
  }
  function unirHistorial(a, b) {
    var porClave = {}, l = (Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : []);
    l.forEach(function (x) {
      if (!esObj(x)) return;
      var k = x.c + "|" + x.cap + "|" + (x.v == null ? "" : x.v);
      if (!porClave[k] || (+x.t || 0) > (+porClave[k].t || 0)) porClave[k] = x;
    });
    return Object.keys(porClave).map(function (k) { return porClave[k]; }).sort(function (x, y) { return (+y.t || 0) - (+x.t || 0); }).slice(0, 24);
  }
  function unirNovedades(a, b) {
    var ahora = Date.now(), vistos = {}, out = [];
    (Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : []).forEach(function (x) {
      if (!esObj(x) || !x.k || !x.t || ahora - x.t > 3 * 864e5) return;
      var c = x.k + "|" + Math.round(x.t / 1000); if (vistos[c]) return; vistos[c] = 1; out.push(x);
    });
    return out.sort(function (x, y) { return y.t - x.t; }).slice(0, 120);
  }
  function unirPorT(a, b, max) {
    var por = {}; a.concat(b).forEach(function (x) { if (esObj(x) && x.t) por[x.t] = x; });
    var l = Object.keys(por).map(function (t) { return por[t]; }).sort(function (x, y) { return x.t - y.t; });
    return l.length > max ? [l[0]].concat(l.slice(-(max - 1))) : l;
  }
  // cadenas por capítulo con un «1» por verso (repasos): queda marcado lo marcado en cualquiera de las dos
  function unirCadenas(a, b) {
    if (!esObj(a) || !esObj(b)) return a;
    var out = Object.assign({}, b, a);
    for (var k in b) if (typeof a[k] === "string" && typeof b[k] === "string") {
      var n = Math.max(a[k].length, b[k].length), r = "";
      for (var i = 0; i < n; i++) r += a[k][i] === "1" || b[k][i] === "1" ? "1" : (a[k][i] || b[k][i] || "0");
      out[k] = r;
    }
    return out;
  }
  function unirLista(a, b, max) {
    var out = (Array.isArray(a) ? a : []).slice();
    (Array.isArray(b) ? b : []).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    return max ? out.slice(0, max) : out;
  }
  // Claves que no viajan: las del acceso del sitio oficial y las de este traspaso
  var NO = { "biex:lectorAbierto": 1, "biex:sesionLector": 1, "biex:sesionPasada": 1, "biex:aPages": 1, "biex:traspasoH": 1, "biex:traspasoAviso": 1, "biex:primerNivel": 1 };
  // Contabilidad de la nube: se completa solo si la cuenta es la misma
  var NUBE = { "biex:marcasN": 1, "biex:marcasNube": 1, "biex:nubeTs": 1 };
  // Se quedan como están aquí: lo del momento o lo que la página rehace sola (tema de la semana, vista, estado de la copia, la cuenta de la
  // subida de versos)
  var QUEDA = { "biex:tema": 1, "biex:temaCiclo": 1, "biex:vista": 1, "biex:sinConexion": 1, "biex:revisionCopia": 1, "biex:ajustesT": 1, "biex:leidosCuenta": 1, "biex:marcasSucio": 1, "biex:nubeSucio": 1 };
  // Del juego (de la misma cuenta) se juntan las novedades, el historial del poder, los repasos y lo que espera confirmación; lo demás del
  // juego lo rehace el servidor
  var JUNTAR_JG = { "biex:jg:novL": 1, "biex:jg:nov3d": 1, "biex:jg:poderHist": 1, "biex:jg:rp": 1, "biex:jg:rep": 1, "biex:jg:pend": 1, "biex:jg:insig": 1, "biex:jg:cola": 1 };

  function unirFuente(d, cuenta, antes) {
    var tAqui = js(leer("biex:jg:t")), tLlega = js(d["biex:jg:t"]);
    if (typeof tLlega !== "string" || tLlega.length < 9) tLlega = null;
    if (typeof tAqui !== "string" || tAqui.length < 9) tAqui = null;
    // La sesión de Escudriña: si aquí no hay, se toma la de allá; si son distintas, la de allá se guarda (una cuenta de invitado solo
    // se recupera con su código: nunca se tira)
    if (tLlega && !tAqui) { recordar(antes, "biex:jg:t"); poner("biex:jg:t", JSON.stringify(tLlega)); tAqui = tLlega; cuenta.s = 1; }
    // lo del juego y la contabilidad de la nube solo se completan si es la misma cuenta
    var misma = !!tLlega && tLlega === tAqui;
    if (tLlega && !misma) {
      var otras = js(leer("biex:jg:tOtras")); if (!Array.isArray(otras)) otras = [];
      if (otras.indexOf(tLlega) < 0) { otras.push(tLlega); recordar(antes, "biex:jg:tOtras"); poner("biex:jg:tOtras", JSON.stringify(otras)); }
    }
    var tocoMarcas = false, tocoNube = false;
    Object.keys(d).forEach(function (k) {
      if (k.indexOf("biex:") !== 0 || NO[k] || k === "biex:jg:t") return;
      var vb = d[k]; if (typeof vb !== "string") return;
      var va = leer(k);
      if (k.indexOf("biex:jg:") === 0 && !misma) return; // lo del juego de otra cuenta no se mezcla
      if (NUBE[k]) { if (va === null && misma) { poner(k, vb); } return; }
      if (va === null) {
        recordar(antes, k);
        if (poner(k, vb)) {
          cuenta.c++;
          if (k === "biex:leidos") { var lb = js(vb); if (esObj(lb)) for (var kk in lb) if (esObj(lb[kk])) cuenta.v += Object.keys(lb[kk]).length; }
          if (k === "biex:marcas") { var mb = js(vb); if (esObj(mb)) cuenta.m += Object.keys(mb).length; tocoMarcas = true; }
          if (k === "biex:planes" || k === "biex:estudio" || k === "biex:ajedrez") tocoNube = true;
        } else cuenta.e.push(k);
        return;
      }
      if (va === vb) return;
      var a = js(va), b = js(vb), z;
      if (a === undefined || b === undefined) return; // lo de aquí se queda; lo de allá sigue en la copia íntegra
      switch (k) {
        case "biex:leidos": z = unirLeidos(esObj(a) ? a : {}, esObj(b) ? b : {}, cuenta); break;
        case "biex:leidosApartados": z = unirLeidos(esObj(a) ? a : {}, esObj(b) ? b : {}, { v: 0 }); break; // (lo apartado no se cuenta como leído)
        case "biex:marcas": z = unirMarcas(esObj(a) ? a : {}, esObj(b) ? b : {}, cuenta); tocoMarcas = true; break;
        case "biex:marcasTemas": case "biex:marcasColores": case "biex:marcasTemasF": z = Object.assign({}, esObj(b) ? b : {}, esObj(a) ? a : {}); break;
        case "biex:planes": z = unirPlanes(b, a); tocoNube = true; break;
        case "biex:estudio": case "biex:ajedrez": z = unirObj(b, a); tocoNube = true; break;
        case "biex:historial": z = unirHistorial(a, b); break;
        case "biex:lemasVistos": z = unirLista(a, b, 12); break;
        case "biex:ultimo": z = esObj(b) && (+b.t || 0) > (+(esObj(a) ? a.t : 0) || 0) ? b : a; break;
        case "biex:jg:cola":
          if (esObj(a) && esObj(b) && Array.isArray(a.c) && Array.isArray(b.c)) {
            var ya = {}; a.c.forEach(function (x) { ya[JSON.stringify(x)] = 1; });
            z = { t: Math.max(+a.t || 0, +b.t || 0), c: a.c.concat(b.c.filter(function (x) { return !ya[JSON.stringify(x)]; })) };
          } else z = a;
          break;
        // Novedades (los últimos 3 días, como en el juego): se juntan sin repetir, la más reciente primero
        case "biex:jg:novL": case "biex:jg:nov3d": z = unirNovedades(a, b); break;
        case "biex:jg:poderHist":
          z = esObj(a) && esObj(b) && Array.isArray(a.l) && Array.isArray(b.l) && a.inv === b.inv ? Object.assign({}, a, { l: unirPorT(a.l, b.l, 36) }) : a;
          break;
        case "biex:jg:rp": z = unirCadenas(a, b); break;
        case "biex:jg:rep": z = esObj(a) && esObj(b) && a.f === b.f && Array.isArray(a.k) && Array.isArray(b.k) ? { f: a.f, k: unirLista(a.k, b.k).slice(-600) } : a; break;
        case "biex:leidosPend":
          z = esObj(a) && esObj(b) ? { poner: unirLeidos(esObj(a.poner) ? a.poner : {}, esObj(b.poner) ? b.poner : {}, { v: 0 }), quitar: Object.assign({}, esObj(b.quitar) ? b.quitar : {}, esObj(a.quitar) ? a.quitar : {}) } : a;
          break;
        default:
          // lo que el servidor rehace solo, o es del momento, se queda como está aquí; lo demás se completa sin quitar nada de aquí:
          // listas, juntas sin repetir; objetos, con lo que falte
          if (QUEDA[k] || (k.indexOf("biex:jg:") === 0 && !JUNTAR_JG[k])) z = a;
          else if (Array.isArray(a) && Array.isArray(b)) z = unirLista(a, b);
          else if (esObj(a) && esObj(b)) z = Object.assign({}, b, a);
          else z = a;
      }
      var s = JSON.stringify(z);
      if (s !== va) { recordar(antes, k); if (poner(k, s)) cuenta.c++; else cuenta.e.push(k); }
    });
    // lo que cambió en los marcadores y en la nube sube a la cuenta en la próxima sincronización del lector
    if (tocoMarcas && cuenta.m) poner("biex:marcasSucio", "1");
    if (tocoNube) poner("biex:nubeSucio", "1");
  }
  function recordar(antes, k) { if (!(k in antes)) antes[k] = leer(k); }
  // La limpieza de las marcas de la lectura automática (P20, 9 al 12-nov) apartaba también lo marcado a mano después, la primera vez que
  // una cuenta entraba en un navegador: lo apartado desde el 13-nov vuelve a «Leído» con su día (app.js hace lo mismo una vez por aparato)
  function devolverApartados(cuenta) {
    var ap = js(leer("biex:leidosApartados")); if (!esObj(ap)) return;
    var d = js(leer("biex:leidos")); if (!esObj(d)) d = {};
    var n = 0;
    for (var kk in ap) {
      var m = ap[kk]; if (!esObj(m)) continue;
      for (var v in m) if (+m[v] >= 20261113) { var x = d[kk] || (d[kk] = {}); if (!x[v]) cuenta.v++; if (!x[v] || +m[v] < +x[v]) x[v] = m[v]; delete m[v]; n++; }
      if (!Object.keys(m).length) delete ap[kk];
    }
    if (n && poner("biex:leidos", JSON.stringify(d))) poner("biex:leidosApartados", JSON.stringify(ap));
  }

  function terminar(aviso) {
    poner("biex:primerNivel", "1");
    if (aviso) poner("biex:traspasoAviso", JSON.stringify(aviso));
    clearTimeout(tope); abrirLector();
  }
  function tomarSesion() {
    // como la sesión que pasa sola (app.js, L35): solo si aquí no hay una; si hay otra, se guarda aparte
    if (!fiable || !ses) return;
    var t = js(leer("biex:jg:t"));
    if (typeof t !== "string" || t.length < 9) { poner("biex:jg:t", JSON.stringify(ses)); return; }
    if (t !== ses) {
      var otras = js(leer("biex:jg:tOtras")); if (!Array.isArray(otras)) otras = [];
      if (otras.indexOf(ses) < 0) { otras.push(ses); poner("biex:jg:tOtras", JSON.stringify(otras)); }
    }
  }

  if (!fiable || !/^[zj][\w-]{4,}$/.test(par.d || "")) { tomarSesion(); return terminar(null); }
  var crudo = par.d;
  decodificar(crudo).then(function (datos) {
    var fuentes = datos && Array.isArray(datos.f) ? datos.f.filter(function (f) { return f && esObj(f.d); }) : [];
    var cuenta = { v: 0, m: 0, n: 0, c: 0, s: 0, e: [] }, antes = {};
    // primero la copia de lo que había aquí en todas las claves que llegan, luego la unión
    fuentes.forEach(function (f) { Object.keys(f.d).forEach(function (k) { recordar(antes, k); }); });
    ["biex:jg:t", "biex:jg:tOtras", "biex:marcasSucio", "biex:nubeSucio", "biex:leidos", "biex:leidosApartados"].forEach(function (k) { recordar(antes, k); });
    return archivar({ h: huella(crudo), t: Date.now(), de: de, fuentes: fuentes, antes: antes }).then(function (guardada) {
      fuentes.forEach(function (f) { unirFuente(f.d, cuenta, antes); });
      devolverApartados(cuenta);
      tomarSesion();
      // llegaron versos: la próxima sincronización sube a la cuenta todo lo de aquí, no solo lo pendiente
      if (cuenta.v) try { localStorage.removeItem("biex:leidosCuenta"); } catch (e) { /* ignorar */ }
      var hubo = cuenta.v || cuenta.m || cuenta.c;
      terminar(hubo ? { t: Date.now(), v: cuenta.v, m: cuenta.m, n: cuenta.n, c: cuenta.c, copia: guardada ? 1 : 0, e: cuenta.e.slice(0, 20) } : null);
    });
  }).catch(function () {
    // no se pudo leer lo que llegó: queda guardado tal cual para recuperarlo, y nada de aquí se toca
    archivar({ h: huella(crudo), t: Date.now(), de: de, crudo: crudo }).then(function () { tomarSesion(); terminar(null); });
  });
})();
