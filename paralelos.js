/* Textos en paralelo (encargo K): el Texto Masorético, la Septuaginta, el Pentateuco samaritano, los rollos de Qumrā́n y la
   Septuaginta en español de Jünemann, verso por verso y perícopa por perícopa, en toda la Antigua Voluntad.
   Módulo propio: el lector lo carga solo al abrir #/paralelos (cargarScript("paralelos")).
   Los datos los genera el Taller (tools/paralelos/) en datos/paralelos/; la página no compara nada: solo pinta lo calculado.
   Clases y variables con prefijo kp-; solo se animan transform y opacity, y nada se mide al desplazar. */
(() => {
  "use strict";
  let X = null;
  let mantenerAct = false;
  const RAIZ = "datos/paralelos/";
  const D = { fuentes: null, indice: null, rollos: null, strong: null, tramos: new Map(), griego: new Map(), caps: new Map(), jnm: new Map(), capsSync: new Map(), tramosSync: new Map(), griegoSync: new Map() };
  const PREF0 = { cols: "tm,lxx,sp,q,es", strong: "si", dif: "lec", esc: "cuad", rec: "ten", cot: "si", ap: "no", capas: "num,nv,nombres,letras,hapax", tl: "no",
    morf: "no", enf: "no", dh: "friedman", avorden: "crono", avescr: "escritura", kpv: 2 };
  const TORA = ["GEN", "EXO", "LEV", "NUM", "DEU"];
  let P = Object.assign({}, PREF0);
  // el canon hebreo: tŌrā́H, Nᵉḇîʾîm y Kᵉṯūḇîm (la tŌrā́H con las letras del Nombre en mayúscula, según la guía de BiEx)
  const CANON = [
    ["תּוֹרָה", "tŌrā́H", "Enseñanza (de) YHVH", ["GEN", "EXO", "LEV", "NUM", "DEU"]],
    ["נְבִיאִים", null, "Profetas", ["JOS", "JDG", "1SA", "2SA", "1KI", "2KI", "ISA", "JER", "EZK", "HOS", "JOL", "AMO", "OBA", "JON", "MIC", "NAM", "HAB", "ZEP", "HAG", "ZEC", "MAL"]],
    ["כְּתוּבִים", null, "Escritos", ["PSA", "PRO", "JOB", "SNG", "RUT", "LAM", "ECC", "EST", "DAN", "EZR", "NEH", "1CH", "2CH"]],
  ];
  const LIBS = CANON.flatMap((x) => x[3]);
  const COLS = [
    ["lxx", "Septuaginta", "grc", "ltr"],
    ["q", "Qumrā́n", "he", "rtl"],
    ["sp", "Pentateuco samaritano", "he", "rtl"],
    ["tm", "Texto Masorético", "he", "rtl"],
  ];
  const NOMBRE_COL = { tm: "Texto Masorético", lxx: "Septuaginta", sp: "Pentateuco samaritano", q: "Qumrā́n", es: "Jünemann (español)" };
  const CORTO_COL = { tm: "Masorético", lxx: "Septuaginta", sp: "Samaritano", q: "Qumrā́n", es: "Jünemann" };
  const CLASE = { 0: "igual al Texto Masorético", 1: "ortografía: solo cambia una letra de apoyo", 2: "lectura distinta", 3: "de más frente al Texto Masorético", 9: "no se puede comparar (faltan letras)" };

  const guardar = () => { try { X.store.set("kp:pref", P); } catch (e) { /* sin almacenamiento */ } };
  // (Neon, 2-dic-2026) migra una sola vez los aparatos con los valores anteriores (capas parciales / dh "no") a todas las capas + Friedman por defecto
  function leerPref() {
    let g = null;
    try { g = X.store.get("kp:pref", null); } catch (e) { g = null; }
    P = Object.assign({}, PREF0, g || {});
    if (g && (g.kpv | 0) < 2) {
      if (!g.capas || g.capas === "num,nv,letras") P.capas = PREF0.capas;
      if (!g.dh || g.dh === "no") P.dh = PREF0.dh;
      P.kpv = 2;
      guardar();
    }
  }
  function iniciar(ctx) {
    X = ctx;
    leerPref();
    if (!document.getElementById("kp-estilo")) document.head.append(X.h("style", { id: "kp-estilo" }, CSS));
    if (!iniciar.puesto) {
      iniciar.puesto = true;
      document.addEventListener("close", (e) => {
        if (!e.target || e.target.tagName !== "DIALOG" || mantenerAct) return;
        if (!/^#\/paralelos\//.test(location.hash || "")) return;
        const ps = String(location.hash || "").replace(/^#\/paralelos\/?/, "").split("/").filter(Boolean);
        if (ps[0] && ps[2] && ps[3]) return;
        marcarActivaAV(null);
      }, true);
    }
  }
  // (30-nov-2026) la Biblioteca también elige los textos: se relee lo guardado cada vez que se abre una vista
  const releer = () => leerPref();
  const h = (...a) => X.h(...a);
  const nf = (n) => Number(n || 0).toLocaleString("es-CO");
  const pc = (x, dec) => (x == null ? "—" : (dec != null ? Number(x).toFixed(dec) : String(x)).replace(".", ",") + " %");
  const tiene = (lista, k) => String(P[lista] || "").split(",").includes(k);
  const alternar = (lista, k) => { const s = new Set(String(P[lista] || "").split(",").filter(Boolean)); if (s.has(k)) s.delete(k); else s.add(k); P[lista] = [...s].join(","); guardar(); };
  // (BiEx, 30-nov-2026) el nombre del libro en su transliteración y luego el usual entre [ ]; el hebreo, aparte (encabezados)
  const nombreLibro = (c, corto) => {
    const i = X.LIBROS_REF.indexOf(c), n = X.AV_NOMBRES[i];
    return n ? h("span", { class: "kp-nl", title: n[0] }, n[2] || n[0], corto ? null : h("span", { class: "kp-nl-t", text: " [" + n[1] + "]" })) : c;
  };
  const nombreTexto = (c) => { const i = X.LIBROS_REF.indexOf(c), n = X.AV_NOMBRES[i]; return n ? (n[2] || n[0]) + " [" + n[1] + "]" : c; };
  const hebreoLibro = (c) => { const i = X.LIBROS_REF.indexOf(c), n = X.AV_NOMBRES[i]; return n ? n[0] : ""; };
  const he = (t, cls) => h("bdi", { lang: "he", dir: "rtl", class: "kp-he" + (cls ? " " + cls : ""), text: t });
  const sinAcentos = (t) => String(t).normalize("NFD").replace(/[֑-ֽ֯׀׃]/g, "").normalize("NFC");
  // la sigla de un rollo: «4QDeut^j» → 4QDeut con la j volada
  const sigla = (s) => { if (!s) return null; const m = /^(.*?)\^(\S+)(.*)$/.exec(s); return m ? h("span", { class: "kp-sig" }, m[1], h("sup", { text: m[2] }), m[3]) : h("span", { class: "kp-sig", text: s }); };

  // ------------------------------------------------------------------ transliteración inicial generada (grafema por grafema)
  // Primera versión, hecha por código: el dueño la afina. Se usa en las fichas y en los términos técnicos; los textos no se transliteran.
  function tlHe(entrada, opc) {
    opc = opc || {};
    const s = String(entrada || "").normalize("NFD").replace(/[׃׀־]/g, (c) => (c === "־" ? "-" : ""));
    const LET = /[א-ת]/;
    const BGDKPT = "בגדכפת";
    const CONS = { "א": "ʾ", "ב": ["b", "ḇ"], "ג": ["g", "g"], "ד": ["d", "ḏ"], "ה": "h", "ו": "v", "ז": "z", "ח": "ḥ", "ט": "ṭ", "י": "y", "כ": ["k", "ḵ"], "ך": ["k", "ḵ"],
      "ל": "l", "מ": "m", "ם": "m", "נ": "n", "ן": "n", "ס": "s", "ע": "ʿ", "פ": ["p", "f"], "ף": ["p", "f"], "צ": "ṫz", "ץ": "ṫz", "ק": "q", "ר": "r", "ת": ["t", "ṯ"] };
    const LARGAS = { "ā": "ā́", "ē": "ḗ", "ī": "ī́", "ō": "ṓ", "ū": "ū́", "î": "î́", "ê": "ế", "a": "á", "e": "é", "i": "í", "o": "ó", "u": "ú", "ŭ": "ŭ́", "ă": "ắ", "ĕ": "ĕ́", "ŏ": "ŏ́" };
    // 1) grafemas: letra + sus marcas
    const g = [];
    for (const ch of s) {
      if (LET.test(ch)) g.push({ l: ch, m: "" });
      else if (g.length && /[֑-ׇ]/.test(ch)) g[g.length - 1].m += ch;
      else g.push({ l: ch, m: "", otro: true });
    }
    // palabras separadas por espacio o maqaf
    const out = [];
    let palabra = [];
    // en un texto acentuado, una palabra sin acento (proclítica) no lleva tilde; en un término suelto sin acentos, la última sílaba
    const otrosEnFrase = !opc.terminoSuelto && /[\u0591-\u05AF]/.test(s);
    const cerrar = (procl) => { if (palabra.length) out.push(unaPalabra(palabra, procl)); palabra = []; };
    for (const x of g) {
      if (x.otro) { cerrar(x.l === "-"); out.push(x.l === " " ? " " : x.l); continue; }
      palabra.push(x);
    }
    cerrar();
    let r = out.join("");
    if (opc.mayuscula) r = r.replace(/^([ʾʿ]?)(.)/u, (m, a, b) => a + b.toUpperCase());
    return r;

    function unaPalabra(P, proclitica) {
      // el Nombre: siempre YHVH (las vocales que lleva en el códice son las de otra palabra)
      if (P.map((x) => x.l).join("") === "יהוה") return "YHVH";
      const V = (m) => {
        if (m.includes("ָ")) return "ā"; if (m.includes("ׇ")) return "o"; if (m.includes("ֵ")) return "ē"; if (m.includes("ֶ")) return "e";
        if (m.includes("ִ")) return "i"; if (m.includes("ַ")) return "a"; if (m.includes("ֻ")) return "ŭ"; if (m.includes("ֹ") || m.includes("ֺ")) return "ō";
        if (m.includes("ֲ")) return "ă"; if (m.includes("ֱ")) return "ĕ"; if (m.includes("ֳ")) return "ŏ"; if (m.includes("ְ")) return "ᵉ"; return "";
      };
      // ◌ֽ es silluq (tónica) si la palabra no lleva otro acento; si lo lleva, es meteg (acento secundario)
      const otros = P.some((x) => /[\u0591-\u05AF]/.test(x.m));
      // los acentos pospositivos (pashṭa, segolta, telisha qetanna, zinor) y prepositivos (telisha gedola, yetiv) no marcan la tónica:
      // van siempre al final o al comienzo de la palabra
      const POS = /[\u0599\u0592\u05A9\u05AE\u05A0\u059A]/g;
      const tieneAcento = (m) => /[\u0591-\u05AF]/.test(m.replace(POS, "")) || (!otros && m.includes("\u05BD"));
      // 2) unidades: consonante + vocal (las letras de apoyo se funden con la vocal anterior)
      const U = [];
      for (let i = 0; i < P.length; i++) {
        const { l, m } = P[i];
        const dag = m.includes("ּ");
        const sig = P[i + 1];
        // ו con ḥolem o con dagesh y sin otra vocal: letra de apoyo
        if (l === "ו" && U.length && !U[U.length - 1].v) {
          if (m.includes("ֹ") && !/[ְ-ֻ]/.test(m.replace("ֹ", ""))) { U[U.length - 1].v = "ō"; U[U.length - 1].mater = true; if (tieneAcento(m)) U[U.length - 1].t = true; continue; }
          if (dag && !/[ְ-ׇֻ]/.test(m)) { U[U.length - 1].v = "ū"; U[U.length - 1].mater = true; if (tieneAcento(m)) U[U.length - 1].t = true; continue; }
        }
        if (l === "ו" && m.includes("ֹ") && U.length && U[U.length - 1].v === "" && !/[ְ-ֻ]/.test(m.replace("ֹ", ""))) { U[U.length - 1].v = "ō"; continue; }
        if (l === "ו" && dag && !/[ְ-ׇֻ]/.test(m) && !U.length) { U.push({ c: "", v: "ū", dag: false, t: tieneAcento(m) }); continue; }
        // י sin vocal tras ḥireq, tsere o segol: letra de apoyo
        if (l === "י" && U.length && !/[ְ-ׇֻ]/.test(m) && !dag && /^[iēe]$/.test(U[U.length - 1].v) && (!sig || !/[ְ-ׇֻ]/.test(sig.m) || sig.l === "ו")) {
          const p = U[U.length - 1]; p.v = p.v === "i" ? "î" : "ê"; p.mater = true; if (tieneAcento(m)) p.t = true; continue;
        }
        // ה final sin mappiq tras vocal: se escribe h (Mṓsheh, Yehudā́h)
        let c;
        const base = CONS[l];
        if (l === "ש") c = m.includes("ׂ") ? "ś" : "sh";
        else if (Array.isArray(base)) c = base[0];
        else c = base || l;
        let v = V(m);
        U.push({ c, l, v, dag, t: tieneAcento(m), meteg: otros && m.includes("ֽ"), m, final: i === P.length - 1 });
      }
      // 3) begadkefat, dagesh fuerte, shevas, pataḥ furtivo
      for (let i = 0; i < U.length; i++) {
        const u = U[i], prev = U[i - 1];
        if (!u.l) continue;
        const tras = prev && prev.v && prev.v !== "ᵉ" && !prev.silente;
        if (BGDKPT.includes(u.l) || "ךף".includes(u.l)) {
          const par = CONS[u.l];
          if (u.dag) { u.c = par[0]; if (tras) u.c = u.c + u.c; }
          else u.c = par[1];
        } else if (u.dag && tras && !"אהחער".includes(u.l) && !(u.l === "ה" && u.final)) u.c = u.c.repeat(u.l === "ש" || "צץ".includes(u.l) ? 1 : 2) === u.c ? (u.l === "ש" ? (u.c === "sh" ? "shsh" : "śś") : "ṫzṫz") : u.c + u.c;
        // sheva: móvil al comienzo, bajo letra doblada, tras vocal larga o tras otra sheva; silenciosa al final o tras vocal breve
        if (u.v === "ᵉ") {
          const movil = i === 0 || (u.c.length > 1 && u.c[0] === u.c[1] && !/^(sh|ṫz)$/.test(u.c)) || (prev && (prev.v === "ᵉ" ? prev.silente : /[āēōūîê]/.test(prev.v)) && !prev.t) || u.meteg;
          if (i === U.length - 1 || !movil) { u.v = ""; u.silente = true; }
          if (prev && prev.v === "ᵉ" && !prev.silente && !(i === U.length - 1)) { /* dos shevas: la primera silenciosa, la segunda móvil */ }
        }
      }
      // dos shevas seguidas en medio de palabra: la primera silenciosa, la segunda móvil
      for (let i = 1; i < U.length - 1; i++) if (U[i - 1].v === "ᵉ" && U[i].silente) { U[i - 1].v = ""; U[i - 1].silente = true; U[i].v = "ᵉ"; U[i].silente = false; }
      const ult = U[U.length - 1];
      if (ult && "חעה".includes(ult.l || "") && ult.v === "a" && !(ult.l === "ה" && !ult.dag)) { ult.furtivo = true; }
      // 4) sílaba tónica: la que lleva el acento masorético; sin acento, la última con vocal
      let ti = -1;
      for (let i = U.length - 1; i >= 0; i--) if (U[i].t) { ti = i; break; }
      if (ti >= 0 && !U[ti].v) { for (let j = ti - 1; j >= 0; j--) if (U[j].v && U[j].v !== "ᵉ") { ti = j; break; } }
      if (ti < 0 && !proclitica && (!otrosEnFrase || P.some((x) => /[\u0591-\u05AF\u05BD]/.test(x.m)))) for (let i = U.length - 1; i >= 0; i--) if (U[i].v && U[i].v !== "ᵉ" && !U[i].furtivo) { ti = i; break; }
      // 5) ensamblar
      let r = "";
      U.forEach((u, i) => {
        let v = u.v;
        if (i === ti && v) v = LARGAS[v] || v;
        if (u.furtivo) { r += v + u.c; return; }
        if (u.l === "ה" && !u.dag && u.final && !u.v) { r += "h"; return; }
        r += u.c + v + (u.meteg && u.v ? "ˌ" : "");
      });
      return r;
    }
  }

  const TL = (t) => tlHe(t, { terminoSuelto: true });
  // términos técnicos hebreos: el hebreo y su transliteración (calculada aquí mismo, con la misma regla)
  const T = (heb, extra) => h("span", { class: "kp-term" }, he(heb), " (", h("i", { class: "kp-tl", text: TL(heb) }), ")", extra || null);

  // ------------------------------------------------------------------ datos
  const leer = (r) => X.cargar(RAIZ + r);
  async function base() {
    if (!D.indice) [D.indice, D.fuentes, D.rollos] = await Promise.all([leer("indice.json"), leer("fuentes.json"), leer("rollos.json")]);
  }
  async function capitulo(lib, c) {
    const k = lib + "/" + c;
    if (!D.caps.has(k)) D.caps.set(k, leer(k + ".json").then((d) => { D.capsSync.set(k, d); return d; }).catch((e) => { D.caps.delete(k); throw e; }));
    return D.caps.get(k);
  }
  function lemaHeSync(num) {
    if (!num) return null;
    const t = Math.floor(parseInt(num, 10) / 1000), tr = D.tramosSync.get(t);
    return tr ? ((tr.lemas || {})[num] || null) : undefined;
  }
  async function lemaHe(num) {
    if (!num) return null;
    if (!D.strong) D.strong = await leer("strong_av.json");
    const t = Math.floor(parseInt(num, 10) / 1000);
    if (!D.tramos.has(t)) D.tramos.set(t, leer("strong_av/" + t + ".json").then((d) => { D.tramosSync.set(t, d); return d; }).catch((e) => { D.tramos.delete(t); throw e; }));
    return ((await D.tramos.get(t)).lemas || {})[num] || null;
  }
  function lemaGrSync(num) {
    if (!num) return null;
    const t = Math.floor(parseInt(num, 10) / 1000), tr = D.griegoSync.get(t);
    return tr ? ((tr.lemas || {})[num] || null) : undefined;
  }
  async function lemaGr(num) {
    if (!num) return null;
    const t = Math.floor(parseInt(num, 10) / 1000);
    if (!D.griego.has(t)) D.griego.set(t, leer("griego/" + t + ".json").then((d) => { D.griegoSync.set(t, d); return d; }).catch((e) => { D.griego.delete(t); throw e; }));
    return ((await D.griego.get(t)).lemas || {})[num] || null;
  }
  // la Septuaginta en español de Jünemann que ya usa el lector (numeración de las Biblias en español)
  function junemann(lib) {
    if (!D.jnm.has(lib)) D.jnm.set(lib, X.cargar("datos/av/jnm/" + lib + ".json").catch((e) => { D.jnm.delete(lib); throw e; }));
    return D.jnm.get(lib);
  }
  let DHP = null;
  const hipotesis = () => DHP || (DHP = leer("dh/friedman.json").catch((e) => { DHP = null; throw e; }));
  const numTM = (t) => t[4] || (((t[1] || "").split("/").pop() || "").replace(/\s/g, "").match(/^\d+[a-z]?/) || [""])[0];

  // ------------------------------------------------------------------ entrada
  async function mostrar(partes) {
    const vis = X.vista();
    releer();
    if (partes[0] === "apocrifos") return mostrarObra(String(partes[1] || "").toUpperCase(), parseInt(partes[2], 10) || 0);
    try { await base(); } catch (e) { vis.replaceChildren(h("div", { class: "in" }, X.fallo("No se pudieron cargar los textos en paralelo."))); return; }
    if (!X.enRuta()) return;
    const lib = String(partes[0] || "").toUpperCase();
    if (!LIBS.includes(lib) || !D.indice.libros[lib]) { document.title = "Textos en paralelo · BiEx"; vis.replaceChildren(portada()); if (X.restaurando && X.restaurando()) X.intentarRestaurar(); else X.alTope(); return; }
    const caps = D.indice.libros[lib].caps;
    const c = Math.max(1, Math.min(caps, parseInt(partes[1], 10) || 1));
    const v = parseInt(partes[2], 10) || 0;
    const focoStrong = partes[3] ? String(partes[3]).trim() : "";
    const focoOrd = parseInt(partes[4], 10) || 1;
    document.title = nombreTexto(lib) + " " + c + " · Textos en paralelo · BiEx";
    const yaCap = D.caps.has(lib + "/" + c);
    if (!yaCap && !(X.restaurando && X.restaurando())) vis.replaceChildren(h("div", { class: "in kp" }, X.cargando("Reuniendo los textos de " + nombreTexto(lib) + " " + c + "…")));
    let d, J = null;
    let DH = null;
    try { [d, J, DH] = await Promise.all([capitulo(lib, c), junemann(lib).catch(() => null), P.dh === "friedman" && TORA.includes(lib) ? hipotesis().catch(() => null) : null]); } catch (e) { vis.replaceChildren(h("div", { class: "in" }, X.fallo("No se pudo cargar este capítulo."))); return; }
    d.dh = DH && DH.libros[lib] ? (DH.libros[lib][c] || {}) : null;
    if (!X.enRuta()) return;
    vis.replaceChildren(vistaCap(lib, c, d, J));
    const focoHit = v && focoStrong && d.v[v] ? buscarPalabraStrong(d.v[v], focoStrong, focoOrd) : null;
    if (X.restaurando && X.restaurando()) {
      X.intentarRestaurar();
      if (focoHit) marcarActivaAV(v, focoHit.src, focoHit.pid, true);
      else if (X.alMostrarModal) X.alMostrarModal();
    } else if (v) {
      let movio = false;
      const centrar = (sinD) => {
        if (movio || !X.enRuta() || (X.restaurando && X.restaurando())) return;
        if (focoHit) irPalabra(v, focoHit.src, focoHit.pid, !sinD);
        else irVerso(v, true, sinD);
      };
      const enFuente = () => requestAnimationFrame(() => centrar(true));
      const parar = () => { movio = true; if (document.fonts && document.fonts.removeEventListener) document.fonts.removeEventListener("loadingdone", enFuente); };
      window.addEventListener("pointerdown", parar, { once: true, passive: true });
      window.addEventListener("wheel", parar, { once: true, passive: true });
      requestAnimationFrame(() => { centrar(false); requestAnimationFrame(() => requestAnimationFrame(() => centrar(true))); });
      if (document.fonts) {
        if (document.fonts.ready) document.fonts.ready.then(enFuente);
        if (document.fonts.addEventListener) { document.fonts.addEventListener("loadingdone", enFuente); setTimeout(parar, 2200); }
      }
      if (!focoHit && X.alMostrarModal) X.alMostrarModal();
    }
    else { X.alTope(); if (X.alMostrarModal) X.alMostrarModal(); }
  }

  // ------------------------------------------------------------------ literatura apócrifa y gnóstica (en construcción)
  let CATAPO = null;
  const catalogo = () => CATAPO || (CATAPO = X.cargar("datos/apocrifos/catalogo.json").catch((e) => { CATAPO = null; throw e; }));
  async function mostrarObra(c, cap) {
    const vis = X.vista();
    let C;
    try { C = await catalogo(); } catch (e) { vis.replaceChildren(h("div", { class: "in" }, X.fallo("No se pudo abrir el catálogo."))); return; }
    if (!X.enRuta()) return;
    let o = null, g = null;
    for (const x of C.cats) for (const y of x.obras) if (y.c === c) { o = y; g = x; }
    if (!o) {
      document.title = "Literatura apócrifa y gnóstica · BiEx";
      vis.replaceChildren(h("div", { class: "in kp kp-portada" },
        h("header", { class: "kp-cab" }, h("span", { class: "eyebrow", text: "Biblioteca" }), h("h1", { class: "kp-h1", text: "Literatura apócrifa y gnóstica" }),
          h("p", { class: "kp-lead", text: "Las obras antiguas que quedaron fuera del canon: su nombre, su fecha aproximada, sus manuscritos y, poco a poco, su texto base sin traducir." })),
        X.panelApo(X.abrirModal)));
      if (X.restaurando && X.restaurando()) X.intentarRestaurar(); else X.alTope();
      return;
    }
    const lista = o.cl || [];
    if (!lista.length) { vis.replaceChildren(h("div", { class: "in kp" }, h("p", { class: "kp-lead", text: "El texto base de esta obra está en construcción." }))); return; }
    cap = lista.includes(cap) ? cap : lista[0];
    document.title = o.es + " " + (cap || "Prólogo") + " · BiEx";
    if (!(X.restaurando && X.restaurando())) vis.replaceChildren(h("div", { class: "in kp" }, X.cargando("Abriendo " + o.es + "…")));
    let T;
    try { T = await X.cargar("datos/apocrifos/textos/" + c + ".json"); } catch (e) { vis.replaceChildren(h("div", { class: "in" }, X.fallo("No se pudo cargar esta obra."))); return; }
    if (!X.enRuta()) return;
    const i = lista.indexOf(cap), ir = (k) => "#/apocrifos/" + c + "/" + k;
    const nomCap = (k) => (k ? "Capítulo " + k : "Prólogo");   // el 0 es el prólogo (Sirácida)
    const flecha = (ico, et, k) => k != null ? h("a", { class: "kp-flecha", href: ir(k), "aria-label": et, title: et }, X.svg(ico)) : h("span", { class: "kp-flecha kp-flecha-no", "aria-hidden": "true" }, X.svg(ico));
    const sCap = h("select", { class: "kp-sel", "aria-label": "Capítulo", onchange: (e) => { location.hash = ir(e.target.value); } }, lista.map((k) => h("option", { value: String(k), selected: k === cap ? true : null, text: nomCap(k) })));
    vis.replaceChildren(h("div", { class: "in kp kp-obra" },
      h("header", { class: "kp-cab kp-cab-cap" },
        h("a", { class: "eyebrow kp-volver", href: "#/apocrifos", text: g.t }),
        // el título como en el catálogo: transliterado (o en su lengua) y, debajo, el nombre usual en la forma de BiEx (ya trae sus [ ])
        h("h1", { class: "kp-h1" }, h("span", { class: "kp-obra-or", text: o.tl || o.or || o.es }), " ", h("span", { class: "kp-h1-c", text: cap ? String(cap) : "Prólogo" })),
        o.tl || o.or ? h("p", { class: "kp-obra-es", text: o.es }) : null,
        h("div", { class: "kp-nav kp-nav-obra" }, flecha(X.ICO.izq, "Capítulo anterior", lista[i - 1]), sCap, flecha(X.ICO.der, "Capítulo siguiente", lista[i + 1]))),
      h("div", { class: "kp-banda", role: "note" }, h("span", { class: "kp-banda-sello", text: "En construcción" }), h("span", { class: "kp-banda-t", text: "Texto base " + (o.lengua.split(" (")[0]) + ", sin traducir · " + o.fecha + " · capítulos y versos de la edición; las perícopas se sumarán" })),
      h("ol", { class: "kp-obra-v", lang: "grc" }, (T.caps[String(cap)] || []).map(([v, t]) => h("li", { value: String(v), id: "kp-v" + v }, h("span", { class: "kp-numv", "aria-hidden": "true", text: v ? String(v) : "" }), h("span", { class: "kp-obra-t", text: t }), ...aparatoObra(T, cap, v, t)))), // el verso 0 es el saludo de la carta, antes del verso 1 (sin número)
      T.nc && T.nc[cap] ? h("p", { class: "jnm-nota kp-nota-jnm", role: "note" }, h("b", { text: "Nota crítica." }), " " + T.nc[cap]) : null,
      h("footer", { class: "kp-pie" }, h("p", { text: T.fuente }))));
    if (X.restaurando && X.restaurando()) X.intentarRestaurar(); else X.alTope();
  }
  // El aparato de cada verso (BiEx, 25-dic-2026: «que no se pierda nada, todas esas diferencias siempre tienen que quedar registradas en el
  // aparato crítico»): con el texto y estas notas se rehace, palabra por palabra, el que se leía antes. Qué es cada entrada, en la prueba apocrifos.js.
  const OTRO = {
    copia: { cat: "Corregido con la segunda copia", cl: "cp", el: "la primera copia digital", dice: "dice", llano: "Hay dos copias digitales del impreso de Swete, hechas por separado. La primera, leída por una máquina, se equivocaba o perdía palabras; la segunda las trae, y así se muestra. Aquí queda lo que decía la primera." },
    hart: { cat: "Hart (1909)", cl: "var", el: "Hart", dice: "lee", llano: "Este texto es el de Swete, que sigue el Codex [Códice] Vaticanus (s. IV d.H.D.). J. H. A. Hart publicó en 1909 d.H.D. el de otro manuscrito, el códice 248, copiado muchos siglos después (s. XIII–XIV d.H.D.), que añade versos y frases y cambia palabras. Aquí queda todo lo que Hart dice de otra manera, según su copia digital." },
  };
  // lo que quiere decir una nota, debajo de ella: el rótulo se escribe solo aquí (BiEx, 25-dic-2026: el de antes «se ve absolutamente antinatural»)
  const significa = (...x) => h("div", { class: "kp-ap-llano" }, h("span", { class: "kp-ap-ll-t", text: "Qué significa: " }), ...x);
  function aparatoObra(T, cap, v, t) {
    const es = ((T.ap || {})[cap] || {})[v], O = OTRO[T.apt];
    if (!es || !O) return [];
    const W = t.split(" "), M = O.el[0].toUpperCase() + O.el.slice(1), gr = (x) => h("span", { lang: "grc", text: "«" + x + "»" });
    // ⟨2:8⟩ dentro de una lectura: ahí empieza ese verso en el otro texto
    const lee = (x) => h("span", { lang: "grc" }, "«", x.split(/(⟨\d+:\d+⟩) ?/).map((p) => (p[0] === "⟨" ? h("b", { class: "kp-ap-n", text: p.slice(1, -1) + " " }) : p)), "»");
    const notas = [], meras = [], cuenta = [];
    let suelto = false;
    for (const [k, i, n, x, errata, sitio] of es) {
      if (k === "o") { const m = x || 1; meras.push([W.slice(i, i + m).join(" "), n]); continue; }
      if (k === "n") {
        if (!n) suelto = true;
        else if (!i) { suelto = false; cuenta.push(["En " + O.el + ", este verso es el " + n + "."]); }
        else cuenta.push(["En " + O.el + ", desde ", gr(W[i]), " es el verso " + n + "."]);
        continue;
      }
      const lema = W.slice(i, i + n).join(" "), tras = i ? ["Tras ", gr(W[i - 1]), ", "] : ["Al principio, "];
      if (!i && /^⟨/.test(x)) suelto = false;
      notas.push(n && x ? [gr(lema), ": " + O.el + " " + O.dice + " ", lee(x), errata ? (/ /.test(x) ? ". Su copia digital trae ahí alguna errata." : ". Parece una errata de su copia digital.") : "."]
        : n && sitio ? [gr(lema), ": " + O.el + " lo trae en otro lugar, en su verso " + sitio + "."]
          : n && errata ? [gr(lema), ": falta en la copia digital de " + O.el + "; el libro sí lo trae."]
          : n ? (n === W.length ? ["Este verso no está en " + O.el + "."] : [gr(lema), ": no está en " + O.el + "."])
            : [...tras, O.el + (sitio ? " trae " : " añade "), lee(x), sitio ? ", que aquí es " + sitio + "." : errata ? ". Parece una errata de su copia digital." : "."]);
    }
    if (suelto && !(notas.length === 1 && es.some((e) => e[0] === "h" && e[2] === W.length))) cuenta.unshift(["En " + O.el + ", este verso va dentro del anterior."]);
    if (meras.length) notas.push(["Solo cambian el acento, la mayúscula, la puntuación o el espacio. " + M + " " + O.dice + " ", meras.flatMap(([a, b], j) => [j ? ", " : "", gr(b), " por ", gr(a)]), "."]);
    const L = [...notas, ...cuenta];
    const caja = h("div", { class: "kp-ap kp-obra-ap", lang: "es", hidden: true });
    let listo = false;
    const btn = h("button", { type: "button", class: "kp-vb", "aria-expanded": "false", title: "Aparato crítico: en qué se aparta " + O.el, onclick: () => {
      if (!listo) { listo = true; caja.append(h("ul", { class: "kp-ap-l" }, L.map((x) => h("li", { class: "kp-ap-e" }, h("div", { class: "kp-ap-tec" }, h("span", { class: "kp-ap-cat kp-ap-cat-" + O.cl, text: O.cat }), x)))), significa(O.llano)); }
      caja.hidden = !caja.hidden; btn.setAttribute("aria-expanded", String(!caja.hidden));
    } }, h("span", { text: "Aparato" }), h("b", { text: String(L.length) }));
    return [h("div", { class: "kp-obra-b", lang: "es" }, btn), caja];
  }

  // ------------------------------------------------------------------ estado de la revisión (lo que el público debe saber)
  function medidaDe(lib) { const F = D.fuentes.medida; return (lib && F.libros[lib]) || F.total; }
  const barra = (x, cls) => h("span", { class: "kp-bar " + (cls || ""), role: "presentation" }, h("i", { style: "transform:scaleX(" + Math.max(0, Math.min(1, (x || 0) / 100)).toFixed(4) + ")" }));
  function estado(lib, compacto) {
    const M = medidaDe(lib), R = D.fuentes.revision, am = M.a_mano || {}, rv = M.revisadas || {};
    const donde = lib ? nombreTexto(lib) : "toda la Antigua Voluntad";
    if (compacto) {
      return h("div", { class: "kp-banda", role: "note" },
        h("span", { class: "kp-banda-sello", text: "En preparación" }),
        h("span", { class: "kp-banda-t" }, "En " + donde + ": revisado uno por uno ", h("b", { text: pc(am.tm, 2) }), " del Masorético; la Septuaginta, cotejada palabra por palabra con dos copias de su impreso · cotejo automático hecho"),
        h("button", { type: "button", class: "kp-banda-b", onclick: () => fichaFuentes(null, lib) }, X.svg(X.ICO.info), "Cómo se revisa"));
    }
    const filas = [
      ["tm", "Coincide con otra digitalización del mismo códice (BHSA)", M.tm.cotejo[0].iguales, "Dos equipos copiaron por separado el mismo manuscrito; donde no coinciden, una de las dos copias tiene un error, y esa palabra va a la cola de revisión."],
      ["lxx", "Coincide con otra digitalización griega (Brenton, 1851)", M.lxx.iguales, "Swete y Brenton imprimen casi el mismo griego. El de Swete ya está cotejado con dos copias digitales de su impreso: lo que difiere de Brenton es de las ediciones, no del escaneo."],
      ["sp", "Sin otra digitalización del mismo manuscrito: se coteja a mano", null, "Del manuscrito Chester Beatty 751 solo hay una transcripción digital; sus diferencias con el Masorético son reales y no errores de copia moderna."],
      ["q", "Letras que se ven hoy en los rollos de estos versos", M.q.letras_conservadas, null],
    ];
    return h("section", { class: "kp-estado", "aria-label": "Estado de la revisión" },
      h("div", { class: "kp-estado-cab" }, h("span", { class: "kp-banda-sello", text: "En preparación" }), h("p", { text: D.fuentes.estado + " Estas cifras son de " + donde + "." })),
      h("div", { class: "kp-estado-rej" }, filas.map(([k, t, x, ex]) => h("div", { class: "kp-estado-f" },
        h("b", { class: "kp-estado-n", text: NOMBRE_COL[k] }),
        h("span", { class: "kp-estado-l" }, h("span", { text: t }), h("em", { text: x == null ? "" : pc(x) })),
        x == null ? h("span", { class: "kp-bar kp-bar-vacia" }) : barra(x, k === "q" ? "kp-bar-q" : ""),
        h("span", { class: "kp-estado-l" }, h("span", { text: "Revisado uno por uno, con su evidencia" }), h("em", { text: pc(am[k], 2) + (rv[k] ? " · " + nf(rv[k]) + " palabras" : "") })),
        barra(Math.max(am[k] || 0, am[k] ? 0.6 : 0), "kp-bar-mano"),
        k === "q" ? explicaRollos(M.q, true) : h("p", { class: "kp-estado-ex", text: ex })))),
      h("p", { class: "kp-estado-pie" }, "Diferencias halladas por el cotejo: ", h("b", { text: nf(R.diferencias_halladas || R.diferencias_por_revisar) }),
        " · revisadas: ", h("b", { text: nf(R.diferencias_revisadas || 0) }), " · por revisar: ", h("b", { text: nf(R.diferencias_por_revisar) }),
        ". La tasa de error se medirá con una muestra aleatoria de ", nf(R.muestra.palabras), " palabras por texto (semilla publicada: ", h("code", { text: R.muestra.semilla }), ")."),
      h("button", { type: "button", class: "kp-btn", onclick: () => fichaFuentes(null, lib) }, X.svg(X.ICO.info), "Fuentes y fidelidad"));
  }
  // «En los rollos se conserva el 34,9 % de las letras»: qué quiere decir, con las cifras a la vista
  function explicaRollos(q, breve) {
    const cons = q.conservadas || 0, tot = q.letras || 0, rec = tot - cons;
    const de100 = tot ? Math.round(100 * cons / tot) : 0;
    const p = [
      h("p", {}, "Los rollos tienen más de dos mil años: casi todos llegaron rotos en pedazos, con bordes comidos y tinta borrada. En los ", nf(q.versos), " versos que tienen algún fragmento, de cada 100 letras que el verso necesita se ven hoy unas ", h("b", { text: String(de100) }),
        " (" + nf(cons) + " de " + nf(tot) + "); las otras " + nf(rec) + " ocupaban espacios que se perdieron."),
    ];
    if (!breve) p.push(
      h("p", {}, "El editor de cada rollo repone esas letras perdidas entre corchetes ", h("span", { class: "kp-r", lang: "he", dir: "rtl", text: "[אבג]" }), ", casi siempre copiando el Texto Masorético y midiendo cuántas letras caben en el hueco de la línea. Esas letras repuestas ayudan a leer, pero no son testimonio del rollo: por eso aquí se muestran tenues (o se ocultan, si lo prefieres) y ",
        h("b", { text: "las diferencias se calculan solo con las letras que se conservan" }), ". Una letra repuesta nunca crea ni oculta una diferencia."),
      h("p", {}, "Además, ", h("span", { class: "kp-traza", "aria-hidden": "true" }), " marca un trazo de tinta que se ve pero no se puede identificar (", nf(q.trazas), " en total), y una letra con línea de puntos debajo es una lectura dudosa: se ve en parte y el editor propone cuál es."));
    return h("div", { class: "kp-rollos-ex" }, p);
  }

  // ------------------------------------------------------------------ portada de la sección
  // (BiEx, 30-nov-2026) portada serena: qué son los cinco textos (cada uno con su color), elegir el libro con el mismo formato de la
  // Biblioteca y, plegado, cómo se revisan. Nada de listas interminables: cada cosa a su tiempo.
  const DESC_TX = {
    tm: "El texto hebreo que copiaron los masoretas; aquí, el Codex [Códice] Leningradensis (1008 d.H.D.), el manuscrito completo más antiguo.",
    lxx: "La traducción griega hecha en Alejandría desde el s. III a.H.D.; la que citan casi siempre los escritos de la Nueva Voluntad.",
    sp: "La tŌrā́H que conservaron los samaritanos, en su propia escritura; solo los cinco primeros libros.",
    q: "Los rollos hallados junto al Yā́m hammélaḥ [mar Muerto]: mil años más antiguos que el Codex [Códice] Leningradensis.",
    es: "La Septuaginta traducida al español por Jünemann (1928) y adaptada por BiEx a sus palabras, mientras BiEx traduce la Antigua Voluntad.",
  };
  function portada() {
    const M = D.fuentes.medida.total;
    const cifras = [[nf(M.tm.palabras), "palabras hebreas"], [nf(M.lxx.palabras + (M.lxx.brenton || 0)), "palabras griegas"], [nf(Object.keys(D.rollos).length), "rollos y fragmentos"], [nf(M.q.versos), "versos en los rollos"]];
    return h("div", { class: "in kp kp-portada" },
      h("header", { class: "kp-cab" },
        h("span", { class: "eyebrow", text: "Historia del texto" }),
        h("h1", { class: "kp-h1", text: "Textos en paralelo" }),
        h("p", { class: "kp-lead", text: "Los textos más antiguos de la Antigua Voluntad, uno al lado del otro, verso por verso: lo que dicen igual, en qué difieren y qué se conserva de cada uno." }),
        h("ul", { class: "kp-cifras" }, cifras.map(([n, t]) => h("li", {}, h("b", { text: n }), h("span", { text: t })))),
        h("p", { class: "kp-guia-l" }, h("button", { type: "button", class: "kp-btn", onclick: () => guia() }, X.svg(X.ICO.guia || X.ICO.info), "Cómo leer esta página"))),
      h("section", { class: "kp-paso", "aria-label": "Los cinco textos" },
        h("h2", { class: "kp-paso-t" }, h("span", { class: "kp-paso-n", text: "1" }), "Los cinco textos"),
        h("ul", { class: "kp-cinco" }, ["tm", "lxx", "sp", "q", "es"].map((k) => h("li", { class: "kp-cinco-i kp-tx-" + k },
          h("i", { class: "kp-pt kp-pt-" + k, "aria-hidden": "true" }), h("b", { text: NOMBRE_COL[k] }), h("span", { text: DESC_TX[k] }))))),
      h("section", { class: "kp-paso", "aria-label": "Elige un libro" },
        h("h2", { class: "kp-paso-t" }, h("span", { class: "kp-paso-n", text: "2" }), "Elige qué textos ver y un libro"),
        X.panelAV(X.abrirModal)),
      h("details", { class: "kp-paso kp-paso-d" }, h("summary", {}, h("span", { class: "kp-paso-n", text: "3" }), "Cómo se revisan estos textos"), estado(null, false)),
      pie());
  }
  function pie() {
    const F = D.fuentes.fuentes;
    return h("footer", { class: "kp-pie" },
      h("details", { class: "kp-cred" },
        h("summary", { text: "Créditos de los datos" }),
        h("div", { class: "kp-cred-c" },
          h("p", {}, [F.tm, F.lxx, F.sp, F.q].map((f) => f.nombre + ": " + f.licencia).join(" · ") + " · Versificación: STEPBible TVTMS, CC BY 4.0 · Análisis griego: STEPBible TAGNT y TBESG, CC BY 4.0 · Español: Septuaginta de Wilhelm [Guillermo] Jünemann Beckschäfer (1928, dominio público) —una de las 16 ediciones bíblicas menos mal traducidas según el ",
            h("a", { href: "#/ranking", text: "ranking" }), " de BiEx—, adaptada por BiEx a sus palabras."),
          h("p", { text: D.fuentes.aviso }))));
  }

  // ------------------------------------------------------------------ capítulo
  // la nota crítica de cada capítulo de Jünemann donde la copia de la UNAM numera de otra manera algún verso que se ve aquí (L91)
  function notasJunemann(c, d, J) {
    const s = new Set();
    if (J && J.u) for (const [v, V] of Object.entries(d.v)) { const m = /^(\d+):(\d+)/.exec(V.n && V.n.e != null ? V.n.e : c + ":" + v); if (m && (J.u[m[1]] || {})[m[2]]) s.add(J.n[m[1]]); }
    return [...s];
  }
  function vistaCap(lib, c, d, J) {
    const caps = D.indice.libros[lib].caps;
    const ir = (l, k) => { location.hash = "#/paralelos/" + l + "/" + k; };
    const sLib = h("select", { class: "kp-sel", "aria-label": "Libro", onchange: (e) => ir(e.target.value, 1) },
      CANON.map(([heb, tl, tr, libs]) => h("optgroup", { label: (tl || TL(heb)) + " [" + tr + "]" }, libs.filter((l) => D.indice.libros[l]).map((l) => h("option", { value: l, selected: l === lib ? true : null, text: nombreTexto(l) })))));
    const sCap = h("select", { class: "kp-sel", "aria-label": "Capítulo", onchange: (e) => ir(lib, e.target.value) }, Array.from({ length: caps }, (_, i) => h("option", { value: String(i + 1), selected: i + 1 === c ? true : null, text: "Capítulo " + (i + 1) })));
    const flecha = (ico, et, k) => k ? h("a", { class: "kp-flecha", href: "#/paralelos/" + lib + "/" + k, "aria-label": et, title: et }, X.svg(ico)) : h("span", { class: "kp-flecha kp-flecha-no", "aria-hidden": "true" }, X.svg(ico));
    const tabla = h("div", { class: "kp-tabla" });
    const bosq = h("nav", { class: "kp-bosq", "aria-label": "Bosquejo del capítulo: sus perícopas" });
    const aviso = h("div", { class: "kp-aviso-tx", role: "note", hidden: true });
    const ctx = { lib, c, d, J, tabla, bosq, aviso };
    const refrescar = async () => {
      if (P.dh === "friedman" && TORA.includes(lib)) {
        try { const DH = await hipotesis(); d.dh = DH && DH.libros[lib] ? (DH.libros[lib][c] || {}) : null; } catch (e) { d.dh = null; }
      } else d.dh = null;
      raiz.className = "in kp kp-capv" + clasesPref(d);
      const leyAct = raiz.querySelector(".kp-ley-d");
      if (leyAct) leyAct.replaceWith(leyenda(lib));
      pintar(ctx);
    };
    const raiz = h("div", { class: "in kp kp-capv" + clasesPref(d) },
      h("header", { class: "kp-cab kp-cab-cap" },
        h("a", { class: "eyebrow kp-volver", href: "#/paralelos", text: "Textos en paralelo" }),
        h("h1", { class: "kp-h1" }, nombreLibro(lib), " ", h("span", { class: "kp-h1-c", text: String(c) })),
        h("p", { class: "kp-h1-he" }, he(hebreoLibro(lib))),
        h("div", { class: "kp-nav" }, flecha(X.ICO.izq, "Capítulo anterior", c > 1 ? c - 1 : 0), sLib, sCap, flecha(X.ICO.der, "Capítulo siguiente", c < caps ? c + 1 : 0))),
      barraHerr(ctx, refrescar),
      aviso, bosq,
      leyenda(lib),
      tabla,
      estado(lib, true),
      ...notasJunemann(c, d, J).map((t) => h("p", { class: "jnm-nota kp-nota-jnm", role: "note" }, h("b", { text: "Nota crítica sobre Jünemann." }), " " + t)),
      h("p", { class: "kp-cita-jnm" }, "Las líneas en español son de otra traducción, adaptada por BiEx a sus palabras: la Septuaginta en español de Wilhelm [Guillermo] Jünemann Beckschäfer (1928, dominio público) —una de las 16 ediciones bíblicas menos mal traducidas según el ",
        h("a", { href: "#/ranking", text: "ranking" }), " de BiEx—, con la numeración de las Biblias en español, mientras BiEx traduce la Antigua Voluntad."),
      pie());
    ctx.raiz = raiz;
    pintar(ctx);
    activarSeleccion(tabla);
    return raiz;
  }
  // qué textos se ven (y cuántas columnas), y las capas activas
  function visibles(d) {
    const hay = { tm: true, lxx: true, sp: Object.values(d.v).some((V) => V.sp), q: Object.values(d.v).some((V) => V.q) };
    return COLS.filter(([k]) => hay[k] && tiene("cols", k)).map((x) => x[0]);
  }
  const clasesPref = (d) => " kp-dif-" + P.dif + " kp-rec-" + P.rec + " kp-cot-" + P.cot + " kp-esc-" + P.esc + (P.strong === "si" ? " kp-con-strong" : "") +
    (P.morf === "si" ? " kp-con-morf" : "") + (P.enf === "si" ? " kp-enf" : "") + (d.dh ? " kp-con-dh" : "") +
    ["nombres", "hapax", "letras"].map((k) => tiene("capas", k) ? " kp-capa-" + k : "").join("") + " kp-n" + Math.max(1, visibles(d).length);

  // barra de herramientas: los textos a la vista, plegar y desplegar, configuración y guía
  // barra de herramientas (30-nov-2026, serena): arriba los cinco textos con su color; abajo, pocas herramientas, cada una con su ícono
  function barraHerr(ctx, alCambiar) {
    const conmutar = (k, et, ico, titulo, despues) => h("button", { type: "button", class: "kp-btn kp-btn-s kp-sw", "data-sw": k, "aria-pressed": String(P[k] === "si"), title: titulo,
      onclick: (e) => { P[k] = P[k] === "si" ? "no" : "si"; guardar(); e.currentTarget.setAttribute("aria-pressed", String(P[k] === "si")); if (despues) despues(); else alCambiar(); } }, X.svg(ico), et);
    const todosAbiertos = () => { const xs = [...ctx.tabla.querySelectorAll(".kp-per-c")]; return xs.length > 0 && xs.every((x) => !x.hidden); };
    const bEnf = conmutar("enf", "Enfoque", X.ICO.contemplar || X.ICO.libro, "Una perícopa (párrafo del códice) a la vez: al abrir una, las demás se pliegan");
    const bPleg = h("button", { type: "button", class: "kp-btn kp-btn-s", onclick: () => {
      const abrir = !todosAbiertos();
      if (abrir && P.enf === "si") {
        P.enf = "no"; guardar();
        bEnf.setAttribute("aria-pressed", "false");
        if (ctx.raiz) ctx.raiz.classList.remove("kp-enf");
      }
      for (const s of ctx.tabla.querySelectorAll(".kp-per")) abrirPer(s, abrir);
      syncPleg();
    } }, X.svg(X.ICO.subir), h("span", { text: "Plegar todo" }));
    const syncPleg = () => { bPleg.lastChild.textContent = todosAbiertos() ? "Plegar todo" : "Desplegar todo"; };
    ctx.syncPleg = syncPleg;
    return h("div", { class: "kp-herr" },
      X.elegirTextos(P, () => { releer(); alCambiar(); }),
      h("div", { class: "kp-herr-d" },
        conmutar("morf", "Interlineal", X.ICO.lista, "Muestra sobre cada palabra su clase gramatical en colores y su número de diccionario Strong"),
        bEnf,
        bPleg,
        h("button", { type: "button", class: "kp-btn kp-btn-s", onclick: () => configuracion(alCambiar) }, X.svg(X.ICO.opciones), "Configuración"),
        h("button", { type: "button", class: "kp-btn kp-btn-s", onclick: () => guia() }, X.svg(X.ICO.guia || X.ICO.info), "Cómo leer")));
  }
  // la configuración de la sección (se recuerda en este aparato)
  function configuracion(alCambiar) {
    const grupo = (k, et, ops, nota) => h("div", { class: "kp-grupo", role: "radiogroup", "aria-label": et },
      h("span", { class: "kp-grupo-t", text: et }),
      h("span", { class: "kp-fichas" }, ops.map(([v, t]) => h("button", { type: "button", role: "radio", class: "kp-ficha", "aria-checked": String(P[k] === v),
        onclick: (e) => { P[k] = v; guardar(); for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-checked", String(b === e.currentTarget)); alCambiar(); } }, t))),
      nota ? h("small", { class: "kp-grupo-n", text: nota }) : null);
    const capa = (k, t, nota) => h("label", { class: "kp-capa" }, h("input", { type: "checkbox", checked: tiene("capas", k) ? true : null, onchange: () => { alternar("capas", k); alCambiar(); } }),
      h("span", {}, h("b", { text: t }), h("small", { text: nota })));
    const cuerpo = h("div", { class: "kp-conf" },
      h("section", {}, h("h3", { class: "kp-fs-t", text: "Lectura" }),
        grupo("strong", "Números de Strong sobre cada palabra", [["si", "Ver"], ["no", "Ocultar"]], "El número de diccionario de cada palabra hebrea (H) y griega (G), útil para buscarla en concordancias y léxicos."),
        grupo("morf", "Interlineal (análisis sobre cada palabra)", [["no", "Ocultar"], ["si", "Ver"]], "Muestra encima de cada palabra su categoría gramatical por color (verbo, sustantivo, preposición…) y, debajo, su número Strong."),
        grupo("enf", "Enfoque", [["no", "Todas las perícopas"], ["si", "Una perícopa a la vez"]], "Para leer sin distracciones: al abrir una perícopa (sección del códice), las demás se pliegan."),
        grupo("ap", "Aparato crítico de cada verso", [["no", "Cerrado"], ["si", "Abierto"]], "Notas que explican de dónde proviene el texto y en qué difieren otros manuscritos antiguos."),
        grupo("esc", "Escritura del hebreo", [["cuad", "Cuadrada"], ["ms", "Del manuscrito"]], "«Del manuscrito»: el Pentateuco samaritano en su alfabeto y los pasajes paleohebreos de los rollos en letra fenicia."),
        grupo("tl", "Transliteración en las fichas", [["no", "Solo en las fichas"], ["si", "También en «Palabras»"]])),
      h("section", {}, h("h3", { class: "kp-fs-t", text: "Crítica textual" }),
        grupo("dif", "Diferencias frente al Texto Masorético", [["lec", "Lecturas"], ["tod", "Con ortografía"], ["nin", "Ninguna"]]),
        grupo("rec", "Letras reconstruidas en los rollos", [["ten", "Tenues"], ["ocu", "Ocultas"]]),
        grupo("cot", "Palabras por cotejar", [["si", "Señalar"], ["no", "No señalar"]])),
      h("section", {}, h("h3", { class: "kp-fs-t", text: "Capas de estudio" }),
        capa("num", "Numeración de los versos", "Cuando la Septuaginta o las Biblias en español numeran distinto que el hebreo, se indica al lado del verso."),
        capa("nv", "Citas en la Nueva Voluntad", "Los versos que la Nueva Voluntad cita expresamente, con el enlace a cada cita."),
        capa("nombres", "El Nombre y los títulos de Dios", "Resalta el Nombre, YHVH, y Yā́H, su forma abreviada, con un trazo dorado, y los títulos " + TITULOS.map(([x]) => tlHe(x, { mayuscula: true, terminoSuelto: true })).join(", ") + ", cada uno con su color: la alternancia entre el Nombre y el título ʾĔlōhî́m fue el primer indicio de la hipótesis documentaria (Jean Astruc, 1753 d.H.D.)."),
        capa("letras", "Letras y signos especiales del códice", "Letras grandes, pequeñas y suspendidas, puntos extraordinarios y la נ invertida que copiaron los escribas."),
        capa("hapax", "Palabras únicas (hapax)", "Lemas (palabras base) que aparecen una sola vez en toda la Antigua Voluntad."),
        grupo("dh", "Hipótesis documentaria (en la tŌrā́H)", [["no", "Sin marcar"], ["friedman", "Friedman"], ["driver", "Driver"]], "Cada fuente con su color y su forma, como en la Biblia Latinoamérica: J (Yahvista), E (Elohísta), P (Sacerdotal), R (Redactor) y las deuteronomistas. Friedman (1997), con la división de los versos partidos de Kimball; la de Driver (1891–1913) está en preparación.")),
      h("div", { class: "kp-conf-pie" }, h("button", { type: "button", class: "kp-btn", onclick: () => { P = Object.assign({}, PREF0); guardar(); alCambiar(); X.cerrarModal(); } }, "Restablecer")));
    X.abrirModal(() => X.cajaModal(X.cabModal("Configuración", "Textos en paralelo"), cuerpo));
  }
  function leyenda(lib) {
    const it = (cls, t, txt) => h("li", {}, h("span", { class: "kp-mu " + cls, lang: "he", text: txt || "אבג" }), h("span", { text: t }));
    const conDH = P.dh !== "no" && TORA.includes(lib);
    return h("details", { class: "kp-ley-d" }, h("summary", {}, conDH ? "Leyenda de las marcas y fuentes (" + (P.dh === "driver" ? "Driver" : "Friedman") + ")" : "Leyenda de las marcas"),
      h("ul", { class: "kp-ley", "aria-label": "Leyenda" },
        it("kp-k1", "ortografía (solo una letra de apoyo)"), it("kp-k2", "lectura distinta"), it("kp-k3", "de más"), it("kp-falta", "falta en otro texto"),
        it("kp-r", "reconstruido por el editor", "[אבג]"), h("li", {}, h("span", { class: "kp-traza", "aria-hidden": "true" }), h("span", { text: "trazo de una letra que no se puede leer" })),
        it("kp-m-u", "letra dudosa"), it("kp-f16", "por cotejar"), it("kp-rev", "revisado uno por uno")),
      P.morf === "si" || P.strong === "si" ? h("ul", { class: "kp-ley kp-ley-morf", "aria-label": "Colores del análisis" },
        P.strong === "si" ? h("li", {}, h("span", { class: "kp-mu kp-sn-m", text: "H1234" }), h("span", { text: "número de Strong" })) : null,
        P.morf === "si" ? [["V", "verbo"], ["N", "sustantivo"], ["A", "adjetivo"], ["P", "pronombre"], ["R", "preposición"], ["C", "conjunción"], ["T", "artículo o partícula"], ["D", "adverbio"]].map(([k, t]) => h("li", {}, h("span", { class: "kp-mu kp-mt kp-pos-" + k, text: k }), h("span", { text: t }))) : null) : null,
      conDH ? leyendaDH() : null);
  }
  const DH_FUENTES = [["J", "Yahvista: llama a Dios por su Nombre, YHVH"], ["E", "Elohísta: lo llama ʾĔlōhî́m"], ["P", "Sacerdotal"], ["R", "Redactor"], ["Dtr1", "Deuteronomista 1"], ["Dtr2", "Deuteronomista 2"], ["Dtn", "Código deuteronómico"], ["Otro", "Otros textos"]];
  function leyendaDH() {
    if (P.dh === "driver") return h("p", { class: "kp-dh-nota", role: "note", text: "La división de Driver está en preparación: mientras tanto, elige Friedman en la configuración." });
    return h("div", { class: "kp-dh-ley" }, h("b", { text: "Fuentes según Friedman" }), h("ul", { class: "kp-ley" }, DH_FUENTES.map(([k, t]) => h("li", {}, h("span", { class: "kp-dh-ins kp-dh-" + k, text: k }), h("span", { text: t })))));
  }

  // ------------------------------------------------------------------ perícopas: los párrafos del códice (פ abierto, ס cerrado)
  function pericopas(d) {
    const vs = Object.keys(d.v).map(Number).sort((a, b) => a - b), out = [];
    let cur = null;
    for (const v of vs) {
      if (!cur) { cur = { a: v, z: v, fin: null }; out.push(cur); }
      cur.z = v;
      const tm = d.v[v].tm || [], marca = tm.filter((t) => t[3] & 256 && !(t[3] & 4096)).pop();
      if (marca) { cur.fin = marca[0]; cur = null; }
    }
    return out;
  }
  function abrirPer(sec, abrir, opc) {
    const b = sec.querySelector(".kp-per-b"), cu = sec.querySelector(".kp-per-c");
    if (!b || !cu) return;
    const tabla = sec.parentNode;
    let cerroArriba = false;
    cu.hidden = !abrir; b.setAttribute("aria-expanded", String(abrir));
    if (abrir) {
      const filas = cu.querySelectorAll(".kp-fila");
      for (let i = 0; i < Math.min(6, filas.length); i++) filas[i].classList.add("cv-vis");
      if (P.enf === "si" && tabla) {
        let antes = true;
        for (const o of tabla.querySelectorAll(".kp-per")) {
          if (o === sec) { antes = false; continue; }
          const ob = o.querySelector(".kp-per-b"), oc = o.querySelector(".kp-per-c");
          if (oc && !oc.hidden) {
            oc.hidden = true;
            if (ob) ob.setAttribute("aria-expanded", "false");
            const obq = document.querySelector('.kp-bosq [data-per="' + o.dataset.per + '"]');
            if (obq) obq.setAttribute("aria-current", "false");
            if (antes) cerroArriba = true;
          }
        }
      }
    }
    const bq = document.querySelector('.kp-bosq [data-per="' + sec.dataset.per + '"]');
    if (bq) bq.setAttribute("aria-current", String(abrir));
    // (Neon, 2-dic-2026) en Enfoque, plegar una perícopa superior encoge el documento y dejaba la perícopa recién abierta fuera de pantalla (vista vacía)
    if (abrir && opc && opc.enfocar) {
      const hb = document.querySelector("header.barra"), tope = hb ? hb.offsetHeight : 0, r = sec.getBoundingClientRect();
      if (cerroArriba || r.top < tope + 4 || r.top > window.innerHeight - 90) {
        const y = Math.max(0, window.scrollY + r.top - tope - 10);
        try { window.scrollTo({ top: y, left: 0, behavior: "instant" }); } catch (e) { window.scrollTo(0, y); }
      }
    }
  }
  function pintar(ctx) {
    const { lib, c, d, tabla } = ctx;
    let vis = visibles(d);
    // ningún texto elegido existe aquí (p. ej., solo el Samaritano fuera de la tŌrā́H): se avisa y se muestra el Masorético
    const faltan = String(P.cols).split(",").filter((k) => k === "sp" ? !Object.values(d.v).some((V) => V.sp) : k === "q" ? !Object.values(d.v).some((V) => V.q) : false);
    ctx.aviso.hidden = !faltan.length;
    if (faltan.length) ctx.aviso.replaceChildren(X.svg(X.ICO.info), h("span", { text: (faltan.includes("sp") ? "El Pentateuco samaritano solo trae los cinco libros de la tŌrā́H. " : "") + (faltan.includes("q") ? "Los rollos de Qumrā́n no conservan nada de este capítulo. " : "") + (!vis.length && !tiene("cols", "es") ? "Por eso se muestra el Texto Masorético." : "") }));
    if (!vis.length && !tiene("cols", "es")) vis = ["tm"];
    tabla.style.setProperty("--kp-n", String(Math.max(1, vis.length)));
    const cab = h("div", { class: "kp-fila kp-fila-cab", "aria-hidden": "true" },
      h("div", { class: "kp-fv" }, h("span", { class: "kp-num", text: "v." }),
        vis.map((k) => h("span", { class: "kp-c kp-c-" + k + " kp-colcab" }, h("b", { text: NOMBRE_COL[k] }), h("small", { text: subtitulo(k, lib) }),
          h("button", { type: "button", class: "kp-i", tabindex: "-1", title: "Fuentes y fidelidad", onclick: () => fichaFuentes(k, lib) }, X.svg(X.ICO.info))))));
    const secciones = pericopas(d).map((p, n) => {
      const V0 = d.v[p.a], inc = (V0.tm || []).filter((t) => !(t[3] & 256)).slice(0, 3).map((t) => sinAcentos(t[0])).join(" ");
      const tipo = p.fin === "ס" ? "párrafo cerrado" : p.fin === "פ" ? "párrafo abierto" : p.z === Math.max(...Object.keys(d.v).map(Number)) ? "sigue en el capítulo siguiente" : "";
      const cuerpo = h("div", { class: "kp-per-c" });
      for (let v = p.a; v <= p.z; v++) if (d.v[v]) cuerpo.append(fila(ctx, v, d.v[v], vis));
      const b = h("button", { type: "button", class: "kp-per-b", "aria-expanded": "true", onclick: (e) => { const s = e.currentTarget.closest(".kp-per"); abrirPer(s, s.querySelector(".kp-per-c").hidden, { enfocar: true }); if (ctx.syncPleg) ctx.syncPleg(); } },
        h("span", { class: "kp-per-par", "aria-hidden": "true", text: "§" }),
        h("span", { class: "kp-per-r", text: p.a === p.z ? "verso " + p.a : "versos " + p.a + "–" + p.z }),
        he(inc, "kp-per-inc"),
        tipo ? h("small", { class: "kp-per-tipo" }, p.fin ? he(p.fin, "kp-per-m") : null, " " + tipo) : null,
        h("span", { class: "kp-per-fl", "aria-hidden": "true" }, X.svg(X.ICO.abajo)));
      b.querySelector(".kp-per-par").textContent = "§" + (n + 1);
      return h("section", { class: "kp-per", "data-per": String(n + 1), "aria-label": "Perícopa " + (n + 1) + ": versos " + p.a + " a " + p.z }, b, cuerpo);
    });
    tabla.replaceChildren(...(vis.length ? [cab] : []), ...secciones);
    // el bosquejo: las perícopas del capítulo como una tira proporcional; tocar una la abre y lleva a ella
    const pers = pericopas(d);
    ctx.bosq.replaceChildren(h("span", { class: "kp-bosq-t", text: "Bosquejo" }), h("div", { class: "kp-bosq-l" }, pers.map((p, n) => h("button", { type: "button", class: "kp-bosq-b", "data-per": String(n + 1), "aria-current": "false",
      style: "flex-grow:" + Math.max(1, p.z - p.a + 1), title: "§" + (n + 1) + " · " + (p.a === p.z ? "verso " + p.a : "versos " + p.a + "–" + p.z),
      onclick: () => { const sc = tabla.querySelector('.kp-per[data-per="' + (n + 1) + '"]'); if (sc) { abrirPer(sc, true); if (ctx.syncPleg) ctx.syncPleg(); irVerso(p.a); } } },
      h("b", { text: "§" + (n + 1) }), h("small", { text: p.a === p.z ? String(p.a) : p.a + "–" + p.z })))));
    if (P.enf === "si") secciones.forEach((sc, i) => abrirPer(sc, i === 0));
    else secciones.forEach((sc) => abrirPer(sc, true));
    if (ctx.syncPleg) ctx.syncPleg();
  }
  function subtitulo(k, lib) {
    const f = D.fuentes.fuentes[k], m = (D.fuentes.medida.libros || {})[lib] || {};
    if (k === "lxx" && m.lxx && !m.lxx.palabras && m.lxx.brenton) return "Brenton (Swete no digitalizado)";
    return { tm: "Codex [Códice] Leningradensis, " + f.fecha, lxx: lib === "JDG" ? "Codex [Códice] Alexandrinus según Swete" : lib === "DAN" ? "Teodoción según Swete" : "Codex [Códice] Vaticanus según Swete", sp: "Chester Beatty 751", q: "rollos bíblicos" }[k];
  }

  // ------------------------------------------------------------------ un verso
  function fila(ctx, v, V, vis) {
    const { lib, c } = ctx;
    const faltan = {};
    for (const [src, idx] of Object.entries(V.fm || {})) for (const i of idx) (faltan[i] = faltan[i] || []).push(src);
    const nAp = (V.ap || []).length + (V.q || []).length;
    const ap = h("div", { class: "kp-ap", hidden: true });
    const pal = h("div", { class: "kp-palv", hidden: true });
    let apListo = false, palListo = false;
    const btnAp = h("button", { type: "button", class: "kp-vb", "aria-expanded": "false", title: "Aparato crítico: diferencias entre manuscritos antiguos", onclick: () => abrirAp(ap.hidden) }, h("span", { text: "Aparato" }), h("b", { text: String(nAp) }));
    const btnPal = h("button", { type: "button", class: "kp-vb", "aria-expanded": "false", title: "Análisis de cada palabra", onclick: () => abrirPal(pal.hidden) }, h("span", { text: "Palabras" }));
    function abrirAp(abrir) { if (abrir && !apListo) { ap.append(...aparato(ctx, v, V)); apListo = true; } ap.hidden = !abrir; btnAp.setAttribute("aria-expanded", String(abrir)); }
    function abrirPal(abrir) { if (abrir && !palListo) { pal.append(...tarjetas(ctx, v, V)); palListo = true; } pal.hidden = !abrir; btnPal.setAttribute("aria-expanded", String(abrir)); }
    const celda = (k, kids, lang, dir) => h("div", { class: "kp-c kp-c-" + k + (k === "q" && !V.q ? " kp-c-vacia" : ""), "data-et": NOMBRE_COL[k], "data-k": k }, h("div", { class: "kp-txtc", lang, dir }, kids));
    const cel = {
      lxx: () => celda("lxx", lxx(ctx, v, V), "grc", "ltr"),
      q: () => celda("q", qumran(ctx, v, V), "he", "rtl"),
      sp: () => celda("sp", V.sp ? palabrasHeb(ctx, v, V, "sp") : h("span", { class: "kp-vacio", text: "sin este verso" }), "he", "rtl"),
      tm: () => celda("tm", tm(ctx, v, V, faltan), "he", "rtl"),
    };
    const insignias = [];
    if (tiene("capas", "num") && V.n) {
      const t = [];
      if (V.n.e != null) t.push(V.n.e ? "español " + V.n.e : "sin este verso en español");
      if (V.n.g != null) t.push(V.n.g ? "Septuaginta " + V.n.g : "sin este verso en la Septuaginta");
      if (t.length) insignias.push(h("button", { type: "button", class: "kp-ins kp-ins-num", title: "Por qué cambia la numeración", onclick: () => guia("numeracion") }, X.svg(X.ICO.lista), "En otras Biblias: " + t.join(" · ")));
    }
    if (tiene("capas", "nv") && V.nv && V.nv.length) {
      insignias.push(h("span", { class: "kp-ins kp-ins-nv" }, X.svg(X.ICO.refs), "Citado en la Nueva Voluntad: ", V.nv.map((r, i) => {
        const b = X.libroDe && X.libroDe(r[0]);
        return [i ? " · " : "", h("a", { href: "#/" + r[0] + "/" + r[1] + "/l/" + r[2], text: (b ? (b.t || b.n) : r[0]) + " " + r[1] + ":" + r[2] })];
      })));
    }
    const es = tiene("cols", "es") ? espanol(ctx, v, V) : null;
    const fdv = fuentesVerso(ctx, v);
    // (30-nov-2026) un verso compartido por dos o más fuentes: la línea en español (traducción, no se puede partir palabra por
    // palabra) queda en letra normal, con el filo en los colores de sus fuentes y sus siglas; el hebreo sí va palabra por palabra
    if (es && fdv.length === 1) es.classList.add("kp-es-dh", "kp-dh-" + fdv[0]);
    else if (es && fdv.length > 1) {
      es.classList.add("kp-es-mixto");
      es.style.setProperty("--kp-dh-a", "var(--kp-dh-" + ({ Dtr1: "D", Dtr2: "D", Dtn: "D", Otro: "O" }[fdv[0]] || fdv[0]) + ")");
      es.style.setProperty("--kp-dh-b", "var(--kp-dh-" + ({ Dtr1: "D", Dtr2: "D", Dtn: "D", Otro: "O" }[fdv[1]] || fdv[1]) + ")");
      es.querySelector(".kp-es-et").after(h("span", { class: "kp-es-mixto-et", title: "Verso compartido: el hebreo muestra, palabra por palabra, qué parte es de cada fuente" }, "verso compartido " + fdv.join(" + ") + " · "));
    }
    const el = h("div", { class: "kp-fila", role: "group", "aria-label": "Verso " + v, id: "kp-v" + v, "data-v": v },
      h("div", { class: "kp-fv" },
        h("div", { class: "kp-num" }, h("a", { href: "#/paralelos/" + lib + "/" + c + "/" + v, class: "kp-numv", "aria-label": "Verso " + v, text: String(v), onclick: (e) => { e.preventDefault(); history.replaceState(history.state, "", "#/paralelos/" + lib + "/" + c + "/" + v); irVerso(v); } }),
          fdv.length ? h("span", { class: "kp-dh-v", title: "Fuente según Friedman: " + fdv.join(" y ") }, fdv.map((f) => h("span", { class: "kp-dh-ins kp-dh-" + f, text: f }))) : null),
        vis.map((k) => cel[k]())),
      es,
      h("div", { class: "kp-vpie" }, btnAp, btnPal, h("button", { type: "button", class: "kp-vb", title: "Crear tarjeta compartible HD", onclick: () => abrirTarjetaAV(ctx, v, V) }, h("span", { text: "Tarjeta HD" })), insignias),
      pal, ap);
    if (P.ap === "si") abrirAp(true);
    return el;
  }
  function espanol(ctx, v, V) {
    const J = ctx.J, r = V.n && V.n.e != null ? V.n.e : ctx.c + ":" + v;
    let txt = null, u = null, nota = [];
    if (J && r) {
      const m = /^(\d+):(\d+)/.exec(r);
      if (m) { txt = ((J.c || {})[m[1]] || [])[+m[2] - 1] || null; u = ((J.u || {})[m[1]] || {})[m[2]] || null; nota = X.notaJnm(J, m[1], m[2]); }
    }
    return h("p", { class: "kp-es", lang: "es" }, h("span", { class: "kp-es-et", text: "Jünemann" + (V.n && V.n.e ? " " + V.n.e : "") }), txt && u ? [h("span", { class: "jnm-u", text: u.join(" y ") + " en la UNAM" }), " "] : null, txt ? txt : h("span", { class: "kp-vacio-in", text: "Este verso no figura en la edición de Jünemann." }), nota.length ? [" ", ...nota] : null);
  }

  // ------------------------------------------------------------------ las palabras de cada texto
  // Cada palabra es un <span> en línea (nunca inline-block) para que el texto se seleccione de corrido; el número de Strong va en
  // ::before (no se selecciona ni se copia). Tocar una palabra abre su ficha, salvo que se esté seleccionando texto.
  // la palabra va en <ruby>: el número de Strong es su anotación (en <rt>, con el número en ::before, que no se selecciona ni se
  // copia) y la palabra se ensancha lo necesario para que los números nunca se encimen
  const sinLetra = (n) => String(n || "").replace(/[A-Za-z]$/, "");
  // s: el número de Strong, o { s, m, gr } con el código morfológico (Interlineal): el código va arriba, en el color de su clase
  function pw(attrs, s, ...kids) {
    const o = s && typeof s === "object" ? s : { s };
    const m = P.morf === "si" && o.m ? codMorf(o.m, o.gr) : null;
    if (!o.s && !m) return h("ruby", attrs, ...kids);
    return h("ruby", attrs, ...kids, h("rt", { "data-s": o.s || "", "data-m": m ? m[0] : null, class: m ? "kp-pos-" + m[1] : null, "aria-hidden": "true" }));
  }
  function codMorf(m, gr) {
    if (gr) { const p = String(m).split("-")[0]; return [m, { V: "V", N: "N", A: "A", P: "P", R: "P", D: "P", PREP: "R", CONJ: "C", T: "T", ADV: "D", INJ: "D", PRT: "T" }[p] || "T"]; }
    const c = String(m).replace(/^[HA]/, ""), ult = c.split("/").pop();
    return [c, { V: "V", N: "N", A: "A", P: "P", R: "R", C: "C", T: "T", D: "D", S: "T" }[ult[0]] || "T"];
  }
  // (BiEx, 30-nov-2026) YHVH es el Nombre y Yā́H su forma abreviada; ʾĔlōhî́m, ʾḖl, Shaddáy, ʾĂḏōnā́y y ʿElyṓn son títulos (no nombres)
  const NOMBRES_DIOS = { 3068: "yhvh", 3069: "yhvh", 430: "elohim", 410: "el", 433: "elohim", 7706: "shadday", 136: "adonay", 3050: "yah", 5945: "elyon" };
  const TITULOS = [["אֱלֹהִים", "elohim"], ["אֵל", "el"], ["שַׁדַּי", "shadday"], ["אֲדֹנָי", "adonay"], ["עֶלְיוֹן", "elyon"]];
  function caja(ctx, v, V, src, etiqueta, hijos) {
    const cj = h("span", { class: "kp-txt", tabindex: "0", "data-src": src, "aria-label": NOMBRE_COL[src] + ", verso " + v + ": toca una palabra para su ficha; Intro para la lista de palabras" }, hijos);
    cj.addEventListener("click", (e) => {
      const w = e.target.closest(".kp-w[data-i]");
      if (!w) return;
      const sel = window.getSelection && window.getSelection();
      if (sel && !sel.isCollapsed && String(sel).trim()) return; // seleccionando texto: no se abre nada
      marcarActivaAV(v, src, w.dataset.i, true);
      ficha(ctx, v, V, src, w.dataset.i);
    });
    cj.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirTarjetas(ctx, v, V, src); } });
    return cj;
  }
  // la fuente de cada palabra según la hipótesis documentaria: palabras ortográficas contadas desde 1 (sin los signos de párrafo
  // ni las lecturas del margen), como en los datos de Friedman y Kimball; 99 = hasta el final del verso
  function fuenteDH(ctx, v) {
    const x = ctx.d.dh && ctx.d.dh[v];
    if (!x) return null;
    return typeof x === "string" ? () => x : (w) => { const sg = x.find((g) => w >= g[1] && w <= g[2]); return sg ? sg[0] : x[x.length - 1][0]; };
  }
  const fuentesVerso = (ctx, v) => { const x = ctx.d.dh && ctx.d.dh[v]; return !x ? [] : typeof x === "string" ? [x] : [...new Set(x.map((g) => g[0]))]; };
  function tm(ctx, v, V, faltan) {
    const hijos = [], fdh = fuenteDH(ctx, v);
    let nw = 0;
    V.tm.forEach((t, i) => {
      const fl = t[3];
      if (fl & 256) {
        hijos.push(h("span", { class: "kp-par" + (fl & 4096 ? " kp-esp" : ""), title: fl & 4096 ? "נ invertida: signo de los escribas que enmarca un pasaje" : (t[0] === "פ" ? "Párrafo abierto" : "Párrafo cerrado") + " del códice: aquí termina una perícopa", text: t[0] }), " ");
        return;
      }
      const cls = ["kp-w"], num = numTM(t), nd = NOMBRES_DIOS[parseInt(num, 10)];
      if (fl & 16) cls.push("kp-f16");
      if (fl & 8192) cls.push("kp-rev");
      if (fl & 32) cls.push("kp-ketiv");
      if (fl & 64) cls.push("kp-qere");
      if (fl & 2048) cls.push("kp-hapax");
      if (fl & 4096) cls.push("kp-esp");
      if (nd) cls.push("kp-dios", "kp-dios-" + nd, nd === "yhvh" || nd === "yah" ? "kp-nombre" : "kp-titulo");
      if (!(fl & 64)) nw++;
      if (fdh) cls.push("kp-dh-" + fdh(nw));
      if (faltan[i]) cls.push("kp-falta");
      hijos.push(pw({ class: cls.join(" "), "data-i": i, title: faltan[i] ? "Falta en: " + faltan[i].map((x) => NOMBRE_COL[x] || x).join(", ") : null }, { s: num ? "H" + sinLetra(num) : null, m: t[2] },
        fl & 64 ? h("small", { class: "kp-qere-et", text: TL("קְרֵי") + " " }) : null, t[0]), fl & 128 ? "" : " ");
    });
    return caja(ctx, v, V, "tm", "Texto Masorético", hijos);
  }
  // Pentateuco samaritano: cada palabra lleva el índice de la palabra del TM con que se alinea (para el Strong y la ficha)
  function palabrasHeb(ctx, v, V, src) {
    const hijos = [];
    V.sp.forEach((t, i) => {
      const k = t[2], cls = ["kp-w"], ti = t[3], tt = ti >= 0 ? V.tm[ti] : null, num = tt ? numTM(tt) : "";
      if (k) cls.push("kp-k" + k);
      if (t[1] & 512) cls.push("kp-n6");
      hijos.push(pw({ class: cls.join(" "), "data-i": i, title: k ? CLASE[k] : null }, { s: num ? "H" + sinLetra(num) : null, m: tt ? tt[2] : null }, P.esc === "ms" ? samaritano(t[0]) : t[0]), t[1] & 128 ? "" : " ");
    });
    return caja(ctx, v, V, src, NOMBRE_COL[src], hijos);
  }
  function lxx(ctx, v, V) {
    if (!V.lxx.length) {
      if (V.lxf) return h("span", { class: "kp-bl kp-bl-falta" }, h("small", { class: "kp-bl-r", text: "El texto de Swete no trae este verso · Brenton (1851) lee:" }), h("span", { lang: "grc", text: V.lxf }));
      return h("span", { class: "kp-vacio", text: V.lxn || "sin equivalente en la Septuaginta" });
    }
    const hijos = V.lxx.map((b, bi) => {
      if (b.ver) return h("span", { class: "kp-bl kp-bl-ver" }, h("small", { class: "kp-bl-r", text: "Septuaginta " + b.r }), "el griego de este pasaje va con el verso " + b.ver.split(":")[1] + (b.ver.split(":")[0] !== b.r.split(":")[0] ? " (capítulo " + b.ver.split(":")[0] + ")" : ""));
      return h("span", { class: "kp-bl" + (b.mas ? " kp-bl-mas" : "") + (b.br ? " kp-bl-br" : "") },
        b.r || b.br ? h("small", { class: "kp-bl-r", text: (b.mas ? "de más en la Septuaginta · " : b.br ? "Brenton (1851) · " : "Septuaginta ") + (b.r || "") }) : null,
        b.lag && b.lag.i ? h("span", { class: "kp-lag", title: "Posible laguna de la digitalización: lo trae Brenton (1851); por cotejar con el escaneo del impreso" }, "⟦" + b.lag.i + "⟧ ") : null,
        b.p.map((t, i) => [pw({ class: "kp-w" + (t[1] & 16 ? " kp-f16" : "") + (t[1] & 8192 ? " kp-rev" : ""), "data-i": bi + "." + i }, { s: t[2] ? "G" + sinLetra(t[2]) : null, m: t[3], gr: true }, t[0]), " "]),
        b.lag && b.lag.f ? h("span", { class: "kp-lag", title: "Posible laguna de la digitalización: lo trae Brenton (1851)" }, " ⟦" + b.lag.f + "⟧") : null);
    });
    return caja(ctx, v, V, "lxx", "Septuaginta", hijos);
  }
  function qumran(ctx, v, V) {
    if (!V.q) return h("span", { class: "kp-vacio kp-vacio-q", "aria-label": "Sin rollo para este verso", text: "·" });
    return h("span", { class: "kp-qs" }, V.q.map((q, qi) => {
      const R = D.rollos[q.r] || {};
      const letras = q.p.reduce((s, t) => s + Array.from(t[0]).filter((ch) => ch !== "־" && ch !== "׃").length, 0);
      const cons = q.p.reduce((s, t) => { const ch = Array.from(t[0]), ms = t[1] ? Array.from(t[1]) : ch.map(() => "."); return s + ch.filter((x, i) => x !== "־" && x !== "׃" && x !== "◌" && ".ucax".includes(ms[i])).length; }, 0);
      return h("span", { class: "kp-rollo" },
        h("small", { class: "kp-rollo-r", dir: "ltr", lang: "es" }, h("b", { text: q.r }), R.s ? [" ", sigla(R.s)] : null, " · " + q.u,
          h("span", { class: "kp-rollo-c", title: "Letras que se ven hoy en el rollo, de las que el verso necesita" }, " · se ven " + cons + " de " + letras + " letras")),
        caja(ctx, v, V, "q", "Qumrā́n", q.p.map((t, i) => [palabraRollo(t, qi + "." + i, V), t[3] & 128 ? "" : " "])));
    }));
  }
  function palabraRollo(t, id, V) {
    const [txt, mas, k, fl, ti] = t;
    if (fl & 8) return h("span", { class: "kp-vacat", title: "Espacio que el escriba dejó en blanco a propósito", text: "vacat" });
    const tt = ti >= 0 ? V.tm[ti] : null, num = tt ? numTM(tt) : "";
    const paleo = fl & 1024 && P.esc === "ms";
    const cls = "kp-w" + (k && k !== 9 ? " kp-k" + k : "") + (paleo ? " kp-paleo" : "");
    const base = { "data-i": id, title: k ? CLASE[k] : null }, st = { s: num ? "H" + sinLetra(num) : null, m: tt ? tt[2] : null };
    const letra = (ch) => ch === "◌" ? h("span", { class: "kp-traza", title: "Trazo de una letra que no se puede identificar" }) : ch;
    if (!mas) return pw(Object.assign({ class: cls }, base), st, paleo ? fenicio(txt) : txt);
    const letras = Array.from(txt), ms = Array.from(mas);
    const todoRec = ms.every((m) => m === "r" || m === "m");
    if (todoRec && P.rec === "ocu") return h("span", { class: "kp-w kp-r kp-oculto", "aria-hidden": "true", text: "" });
    const w = h("span", { class: "kp-wi" });
    let i = 0;
    while (i < letras.length) {
      let j = i; while (j < letras.length && ms[j] === ms[i]) j++;
      const trozo = letras.slice(i, j), m = ms[i];
      const tx = (s) => (paleo ? fenicio(s.join("")) : s.join(""));
      if (m === "r") w.append(h("span", { class: "kp-r" }, P.rec === "ocu" ? "…" : "[" + tx(trozo) + "]"));
      else if (m === ".") w.append(...trozo.map(letra));
      else w.append(h("span", { class: "kp-m-" + m, title: { m: "letra perdida", u: "lectura dudosa", c: "corregida por el editor", a: "corrección antigua", x: "borrada en el rollo" }[m] }, ...trozo.map(letra)));
      i = j;
    }
    return pw(Object.assign({ class: cls + (todoRec ? " kp-wr" : "") }, base), st, w);
  }
  // escrituras: el Pentateuco samaritano en su alfabeto y el paleohebreo en letra fenicia
  const SAM = "ࠀࠁࠂࠃࠄࠅࠆࠇࠈࠉࠊࠋࠌࠍࠎࠏࠐࠑࠒࠓࠔࠕ";
  const HEB = "אבגדהוזחטיכלמנסעפצקרשת", FIN = { "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" };
  const FEN = Array.from({ length: 22 }, (_, i) => String.fromCodePoint(0x10900 + i));
  const convertir = (t, tabla) => Array.from(t.normalize("NFD")).map((ch) => {
    const b = FIN[ch] || ch, i = HEB.indexOf(b);
    if (i >= 0) return tabla[i];
    return /[֑-ׇ]/.test(ch) ? "" : ch === "־" ? " " : ch === "׃" ? (tabla === FEN ? "\u{1091F}" : "࠽") : ch;
  }).join("");
  const samaritano = (t) => convertir(t, Array.from(SAM));
  const fenicio = (t) => convertir(t, FEN);

  // seleccionar el hebreo sin que el cursor salte a las otras columnas: mientras se selecciona dentro de un texto, los demás textos
  // no se pueden seleccionar (vuelven a poder hacerlo al tocar fuera)
  function activarSeleccion(tabla) {
    const raiz = document.documentElement;
    const soltar = () => { raiz.classList.remove("kp-selec"); for (const x of document.querySelectorAll(".kp-selact")) x.classList.remove("kp-selact"); };
    const fijar = (e) => {
      const txt = e.target.closest && e.target.closest(".kp-txt, .kp-es");
      if (!txt || !tabla.contains(txt)) { soltar(); return; }
      for (const x of document.querySelectorAll(".kp-selact")) if (x !== txt) x.classList.remove("kp-selact");
      txt.classList.add("kp-selact"); raiz.classList.add("kp-selec");
    };
    // mientras se selecciona dentro de un texto, nada más de la página se puede seleccionar: el cursor no salta a otra columna
    document.addEventListener("pointerdown", fijar, true);
    if (!activarSeleccion.puesto) {
      activarSeleccion.puesto = true;
      // si el dedo o el ratón salen del texto, la selección se queda en su borde (no salta al resto de la página)
      document.addEventListener("selectionchange", () => {
        if (!raiz.classList.contains("kp-selec")) return;
        const act = document.querySelector(".kp-selact"), s = window.getSelection();
        if (!act || !s || !s.rangeCount || s.isCollapsed || !act.contains(s.anchorNode) || act.contains(s.focusNode)) return;
        const r = document.createRange(); r.selectNodeContents(act);
        const antes = s.focusNode && (act.compareDocumentPosition(s.focusNode) & Node.DOCUMENT_POSITION_PRECEDING);
        try { if (antes) s.setBaseAndExtent(s.anchorNode, s.anchorOffset, r.startContainer, r.startOffset); else s.setBaseAndExtent(s.anchorNode, s.anchorOffset, r.endContainer, r.endOffset); } catch (e) { /* sin selección */ }
      });
    }
    const limpiar = () => { if (!document.body.contains(tabla)) { document.removeEventListener("pointerdown", fijar, true); window.removeEventListener("hashchange", limpiar); soltar(); } };
    window.addEventListener("hashchange", limpiar);
  }

  // ------------------------------------------------------------------ ir a un verso: centrado entre las barras
  function irVerso(v, marcar, sinDestello) {
    const el = document.getElementById("kp-v" + v);
    if (!el) return;
    const per = el.closest(".kp-per");
    if (per && per.querySelector(".kp-per-c").hidden) abrirPer(per, true);
    // (Neon, 2-dic-2026) materializar alturas hasta el verso destino evita que content-visibility:auto desplace #kp-vN miles de px al abrir enlaces directos
    const tabla = el.closest(".kp-tabla");
    if (tabla) {
      for (const f of tabla.querySelectorAll(".kp-fila[data-v]")) {
        const fv = +f.dataset.v;
        if (fv <= v + 2) f.classList.add("cv-vis"); else break;
      }
    }
    const hb = document.querySelector("header.barra"), tope = hb ? hb.offsetHeight : 0, disp = Math.max(120, window.innerHeight - tope - 20), r = el.getBoundingClientRect();
    const margen = r.height <= disp * 0.85 ? Math.round((disp - r.height) / 2) : 14;
    const y = Math.max(0, r.top + window.scrollY - tope - Math.max(14, margen));
    try { window.scrollTo({ top: y, left: 0, behavior: X.quieto() || marcar ? "instant" : "smooth" }); } catch (e) { window.scrollTo(0, y); }
    if (!sinDestello) { el.classList.remove("kp-foco"); void el.offsetWidth; el.classList.add("kp-foco"); }
  }
  function destelloAV(el) {
    if (!el || !el.isConnected) return;
    const tok = (el._kpDestTok = (el._kpDestTok || 0) + 1);
    const limpiar = () => {
      el.classList.remove("destello");
      for (const x of el.querySelectorAll(":scope > .chispas")) x.remove();
      if (el._kpChispas) { for (const c of el._kpChispas) c.remove(); el._kpChispas = null; }
    };
    limpiar();
    void el.offsetWidth;
    el.classList.add("destello");
    if (!(X.quieto && X.quieto())) {
      const grupo = (n) => h("span", { class: "chispas", "aria-hidden": "true" }, Array.from({ length: n }, (_, k) => h("i", { style: "--k:" + k })));
      if (el.classList.contains("kp-w")) {
        const fila = el.closest(".kp-fila");
        if (fila) {
          const rf = fila.getBoundingClientRect(), r = el.getBoundingClientRect();
          if (r.width > 2 && r.height > 2) {
            const ch = grupo(7);
            ch.classList.add("suelta", "kp-chispas-av");
            Object.assign(ch.style, {
              left: Math.round(r.left - rf.left - 10) + "px",
              top: Math.round(r.top - rf.top - 10) + "px",
              width: Math.round(r.width + 20) + "px",
              height: Math.round(r.height + 20) + "px",
            });
            fila.append(ch);
            el._kpChispas = [ch];
          }
        }
      } else {
        const ch = grupo(7);
        el.append(ch);
        el._kpChispas = [ch];
      }
    }
    setTimeout(() => { if (el._kpDestTok === tok) limpiar(); }, 2600);
  }
  function marcarActivaAV(v, src, id, conDestello) {
    const root = document.getElementById("vista") || document;
    for (const x of root.querySelectorAll(".kp-w-act")) {
      x.classList.remove("kp-w-act", "destello");
      x.removeAttribute("aria-current");
      if (x._kpChispas) { for (const c of x._kpChispas) c.remove(); x._kpChispas = null; }
    }
    for (const x of root.querySelectorAll('.kp-pal[aria-pressed="true"]')) {
      x.setAttribute("aria-pressed", "false");
      x.classList.remove("destello");
      for (const c of x.querySelectorAll(":scope > .chispas")) c.remove();
    }
    if (v == null || !src || id == null) return null;
    const fila = document.getElementById("kp-v" + v);
    if (!fila) return null;
    const wEl = fila.querySelector('.kp-txt[data-src="' + src + '"] .kp-w[data-i="' + id + '"]');
    if (wEl) {
      wEl.classList.add("kp-w-act");
      wEl.setAttribute("aria-current", "true");
      if (conDestello) destelloAV(wEl);
    }
    const pEl = fila.querySelector('.kp-palv .kp-pal[data-src="' + src + '"][data-i="' + id + '"]');
    if (pEl) {
      pEl.setAttribute("aria-pressed", "true");
      if (conDestello && pEl.offsetParent !== null) destelloAV(pEl);
    }
    return wEl || pEl;
  }
  function buscarPalabraStrong(V, strongCod, ord) {
    const m = /^([HG])(.+)$/i.exec(String(strongCod || "").trim());
    if (!m || !V) return null;
    const esGr = m[1].toUpperCase() === "G", cod = m[2].toUpperCase(), baseCod = sinLetra(cod);
    let src = "tm";
    if (esGr) src = "lxx";
    else if (tiene("cols", "tm") && V.tm && V.tm.length) src = "tm";
    else if (tiene("cols", "sp") && V.sp && V.sp.length) src = "sp";
    else if (tiene("cols", "q") && V.q && V.q.length) src = "q";
    const ps = piezas(V, src), exact = [], aprox = [];
    for (const [pid, tok] of ps) {
      const dd = datosPieza(V, src, tok), nTok = String(dd.num || "").toUpperCase();
      if (!nTok) continue;
      if (nTok === cod) exact.push([pid, tok]);
      if (sinLetra(nTok) === baseCod) aprox.push([pid, tok]);
    }
    const lista = exact.length >= (ord || 1) ? exact : aprox.length ? aprox : exact;
    if (!lista.length) return null;
    const idx = Math.min(lista.length - 1, Math.max(0, ((ord || 1) | 0) - 1));
    return { src, pid: lista[idx][0], tok: lista[idx][1] };
  }
  function irPalabra(v, src, pid, conDestello) {
    const fila = document.getElementById("kp-v" + v);
    if (!fila) return;
    const per = fila.closest(".kp-per");
    if (per && per.querySelector(".kp-per-c").hidden) abrirPer(per, true);
    const tabla = fila.closest(".kp-tabla");
    if (tabla) {
      for (const f of tabla.querySelectorAll(".kp-fila[data-v]")) {
        const fv = +f.dataset.v;
        if (fv <= v + 2) f.classList.add("cv-vis"); else break;
      }
    }
    const wEl = src && pid != null ? fila.querySelector('.kp-txt[data-src="' + src + '"] .kp-w[data-i="' + pid + '"]') : null;
    const obj = wEl || fila;
    const centrar = () => {
      if (!obj.isConnected) return;
      const hb = document.querySelector("header.barra"), tope = hb ? hb.offsetHeight : 0;
      const disp = Math.max(120, window.innerHeight - tope - 20), r = obj.getBoundingClientRect();
      const margen = r.height <= disp * 0.85 ? Math.round((disp - r.height) / 2) : 14;
      const y = Math.max(0, r.top + window.scrollY - tope - Math.max(14, margen));
      try { window.scrollTo({ top: y, left: 0, behavior: "instant" }); } catch (e) { window.scrollTo(0, y); }
    };
    centrar();
    const t0 = performance.now(); let quieto = 0, parar = false;
    const corta = () => { parar = true; };
    for (const ev of ["pointerdown", "wheel", "keydown"]) window.addEventListener(ev, corta, { once: true, passive: true });
    const sostener = () => {
      if (parar || !obj.isConnected || performance.now() - t0 > 900 || quieto > 5) return;
      const hb = document.querySelector("header.barra"), tope = hb ? hb.offsetHeight : 0;
      const r = obj.getBoundingClientRect(), disp = Math.max(120, window.innerHeight - tope - 20);
      const meta = r.height <= disp * 0.85 ? tope + Math.round((disp - r.height) / 2) : tope + 14;
      if (Math.abs(r.top - meta) > 3) { centrar(); quieto = 0; } else quieto++;
      requestAnimationFrame(sostener);
    };
    requestAnimationFrame(sostener);
    if (conDestello || !(wEl && wEl.classList.contains("kp-w-act"))) marcarActivaAV(v, src, pid, conDestello);
  }
  function alRestaurar(ruta, conModal) {
    const ps = String(ruta || "").replace(/^#\/paralelos\/?/, "").split("/").filter(Boolean);
    const lib = String(ps[0] || "").toUpperCase();
    const c = parseInt(ps[1], 10) || 0, v = parseInt(ps[2], 10) || 0;
    const focoStrong = ps[3] ? String(ps[3]).trim() : "", focoOrd = parseInt(ps[4], 10) || 1;
    if (!lib || !c || !v || !focoStrong) {
      if (!conModal) marcarActivaAV(null);
      return;
    }
    const d = D.capsSync.get(lib + "/" + c);
    if (!d || !d.v || !d.v[v]) return;
    const hit = buscarPalabraStrong(d.v[v], focoStrong, focoOrd);
    if (hit) marcarActivaAV(v, hit.src, hit.pid, true);
  }

  // ------------------------------------------------------------------ aparato del verso: erudito y explicado
  const CAT = { wlc: "Nota de la WLC", uxlc: "Nota de la UXLC", qk: "Lo escrito y lo leído", acc: "Acentos", var: "Otros manuscritos y ediciones", cot: "Cotejo por revisar", rev: "Revisado", sw: "Aparato de Swete",
    mg: "Impreso", nab: "Nablus 6", lag: "Laguna por cotejar", cp: "Corregido con la segunda copia", mn: "Cambios menores", imp: "Cotejo del impreso", tra: "Lecturas del tramo", div: "Numeración", sig: "Signo de la primera copia", ac: "Acento corregido", acb: "Acento corregido", br: "Brenton (1851)" };
  // lo que quiere decir cada nota
  const LLANO = {
    "1": "La edición de Stuttgart (BHS) siguió aquí el códice aunque la forma es discutible; se conserva.",
    "4": "Los escribas pusieron puntos sobre (o bajo) estas letras: así señalaban, desde antiguo, que dudaban de ellas o que se leían con cuidado especial.",
    "5": "En el códice esta letra se escribió más grande, por tradición de los escribas (suele marcar un comienzo o un centro).",
    "6": "En el códice esta letra se escribió más pequeña, por tradición de los escribas.",
    "7": "En el códice esta letra va colgada por encima de la línea, por tradición de los escribas.",
    "8": "La נ invertida es un signo de los escribas: enmarca un pasaje que se consideraba fuera de su lugar o aparte.",
  };
  function lecturaNota(a, V) {
    if (a[0] !== "lxx" || a[2] !== "mn") return a[3];
    const partes = a[3].map(([nueva, otra, bloque]) => {
      const b = V.lxx[bloque === undefined ? a[1] : bloque];
      const lugar = V.lxx.length > 1 && b && b.r ? " (" + b.r + ")" : "";
      return "«" + otra + "» por «" + nueva + "»" + lugar;
    });
    return "Solo cambian el acento, la mayúscula, la puntuación o el espacio. La primera copia digital dice " + partes.join(", ");
  }
  function explicar(a, V) {
    const [src, i, cat, tx] = a, s = String(tx);
    if (cat === "qk") return ["El códice escribe una forma en el texto (lo escrito, ", T("כְּתִיב"), ") y en el margen pide leer otra (lo leído, ", T("קְרֵי"), "). Las dos se conservan: la primera es lo que copiaban los escribas; la segunda, lo que se leía en voz alta."];
    if (cat === "wlc") {
      for (const [cod, t] of Object.entries(LLANO)) if (s.startsWith((NOTA_COD[cod] || "").slice(0, 20))) return [t];
      if (/BHQ|BHS/.test(s)) return ["Los editores de la Westminster (WLC) comprobaron aquí el códice frente a las ediciones impresas de Stuttgart (BHS) y la nueva Biblia Hebraica Quinta (BHQ); la nota dice en qué se apartan."];
      return null;
    }
    if (cat === "uxlc") {
      const m = /^Nota UXLC «([^»]+)»/.exec(s);
      if (m) {
        if (LLANO[m[1]]) return [LLANO[m[1]]];
        if (m[1] === "c") return ["Los editores de la UXLC comprobaron esta forma en las fotografías del Codex [Códice] Leningradensis y confirman que el códice escribe así, aunque otras ediciones impriman distinto."];
        if (m[1] === "t") return ["En la fotografía del códice este signo no se distingue con certeza completa; se anota para revisarlo con lupa."];
        if (m[1] === "q") return ["El códice o la tradición masorética anotan aquí una lectura marginal (lo leído, ", T("קְרֵי"), ") que la UXLC registra con una forma distinta a la habitual."];
        if (m[1] === "d" || m[1] === "m") return ["Marca un matiz de acentuación masorética entre la UXLC y otras ediciones impresas, sin cambiar las consonantes ni las vocales."];
        if (m[1] === "y") return ["La tradición masorética señala que la consonante anterior es «sobrante» (yatir): se conserva escrita en el códice, aunque no se pronuncia en la lectura tradicional."];
        if (m[1] === "X") return ["Este verso no aparece en el códice; se conserva la numeración para no desfasar los versos que siguen."];
        return ["Nota textual de la edición UXLC 2.6 sobre la transcripción del códice."];
      }
      if (/^UXLC 2\.6, corrección/.test(s)) return ["La edición UXLC 2.6 corrige aquí la transcripción digital anterior tras comprobar las fotografías del Codex [Códice] Leningradensis; se conserva el registro exacto de esa corrección."];
      if (/^Tramo no alineado/.test(s)) return ["En este punto la UXLC 2.6 y la WLC/OSHB dividen o agrupan las palabras de modo distinto; mientras se revisa una por una contra la fotografía del códice, se conserva el texto y la morfología de OSHB."];
      return ["Nota textual de la edición UXLC 2.6 frente al códice."];
    }
    if (cat === "acc") return ["Los acentos masoréticos marcan la melodía de la lectura y cómo se agrupan las palabras; aquí el códice admite otra lectura de ellos, sin cambiar las letras."];
    if (cat === "var") return ["Otros manuscritos masoréticos (el códice de Alepo, del siglo X d.H.D.) o ediciones impresas (la BHS, la segunda Biblia rabínica de 1524–1525 d.H.D.) leen así. Si dice «cambia el sentido», la diferencia altera lo que se entiende."];
    if (cat === "cot") return [/Brenton/.test(s) ? "Dos digitalizaciones del griego no coinciden en esta palabra. Puede ser un error de una de ellas (al escanear o al teclear) o una diferencia real entre las ediciones; se decide observando el escaneo del impreso de Swete." :
      /códice/.test(s) ? "Dos digitalizaciones del mismo códice hebreo no coinciden. Una de las dos se equivocó al copiarlo; se decide observando la foto del códice." : "Diferencia hallada por el cotejo automático, por revisar."];
    // L92: la Septuaginta sale de dos copias digitales del mismo impreso, cotejadas palabra por palabra
    if (cat === "cp" && /, la primera copia digital añade «/.test(s)) return ["Aquí se indica lo que figuraba en la primera copia digital y en qué lugar aparecía."];
    if (cat === "acb") return ["Este libro se lee en la edición de Brenton. Se conserva la lectura digital anterior junto a la corrección del acento."];
    if (cat === "ac") return ["En esta palabra el acento grave aparece antes de la última sílaba. Se restituye el agudo y se registra la forma digital."];
    if (cat === "sig") {
      if (a[4][0] === 1 && a[4][6] === "¶") return ["El testimonio de A se interrumpe aquí. La nota de Swete precisa que solo se lee el comienzo de la última palabra en A. Se reanuda en 14:9 (tomo I, pp. 567 y 570)."];
      if (a[4][0] === 2 && a[4][6] === "§") return ["Aquí se reanuda el testimonio de A, interrumpido en 12:17 (Swete, tomo I, pp. 567 y 570)."];
      return ["En Swete estos signos indican dónde empieza o se interrumpe el testimonio de un manuscrito (tomo I, p. xvi). La posición se conserva según la primera copia. Para identificar el manuscrito se cotejan el margen y las notas."];
    }
    if (cat === "div") return ["El enlace compara los límites de los versos en las dos copias digitales. Se mantiene la numeración del lector."];
    if (cat === "tra") return ["La alineación compara tramos que pueden tener longitudes distintas. Las cifras entre ⟨ ⟩ señalan un cambio de verso en la primera copia."];
    if (cat === "mn") return ["La primera forma de cada par procede de la primera copia digital. La segunda corresponde a la lectura digital previa al cotejo del impreso."];
    if (cat === "cp") return [/última tirada/.test(s) ? "Swete corrigió su edición al reimprimirla: aquí la primera tirada y la última no dicen lo mismo. Se muestra la última." :
      "Hay dos copias digitales del impreso de Swete, hechas por separado. Aquí la primera, leída por una máquina, se equivocó o perdió la palabra; la segunda la trae, y así se muestra."];
    if (cat === "br") return ["Las dos copias digitales de Swete dicen lo mismo en este lugar, así que la diferencia con Brenton es de las ediciones, no un error de copia: Brenton (1851) sigue la edición sixtina de 1587 d.H.D., y Swete, el Codex [Códice] Vaticanus."];
    if (cat === "rev") return ["Esta diferencia ya se revisó una por una: la nota dice qué se decidió y con qué evidencia."];
    if (cat === "lag") return ["La digitalización de Swete parece haber perdido estas palabras (por ejemplo, al pasar de una línea o de una página a otra del impreso): Brenton, que imprime casi el mismo texto, sí las trae. Se muestran entre ⟦ ⟧ y se confirman en el escaneo."];
    if (cat === "mg") return ["Número que el impreso pone en el margen (capítulo o sección) y que la digitalización dejó pegado al texto; no es parte del griego."];
    if (cat === "nab") return ["Nablus 6 es otro manuscrito del Pentateuco samaritano (editado por Tal y Florentin, 2010 d.H.D.); aquí lee distinto que el Chester Beatty 751 de la columna."];
    if (cat === "sw") return [explicarSwete(s)];
    return null;
  }
  const NOTA_COD = {
    "4": "Puntos extraordinarios", "5": "Letra grande", "6": "Letra pequeña", "7": "Letra suspendida", "8": "Nun invertida", "1": "La BHS fue fiel al códice",
  };
  // el aparato de Swete, leído en voz alta: «η γη] om η AF» → «Donde el texto lee η γη, A y F omiten η»
  function siglaManuscrito(t) {
    const base = t.replace(/[*?]/g, "").replace(/^Α/, "A").replace(/^Β/, "B").replace(/^Ε/, "E").replace(/^Μ/, "M").replace(/^Ζ/, "Z").replace(/^Η/, "H").replace(/^Κ/, "K").replace(/^Ν/, "N");
    const m = /^([A-Zℵ])(.*)$/.exec(base);
    if (!m) return null;
    const clave = (D.fuentes.fuentes.lxx.clave || []).find(([a]) => a === m[1]);
    const mano = /\*/.test(t) ? " (lo que escribió primero el copista)" : /^[a-z]+$/.test(m[2]) || /^\d$/.test(m[2]) ? " (un corrector)" : m[2] === "mg" ? " (al margen)" : "";
    return clave ? m[1] + mano : null;
  }
  // en las notas que citan el Sinaítico, además: las siglas con su corrector («ℵc.a», «Bᵃᵇ», «Qᵐᵍ») y las que van pegadas («ℵAQΓ»)
  const CODICE = "[ABCDFGMOQRTUΓℵ]", MANO = "(?:[*?¹²³ᵃᵇᶜᵈᵐᵍᵛⁱ⁽⁾]|c(?:\\.?[abcᵃᵇᶜ])?(?:[.,]+c\\.?[abcᵃᵇᶜ])*|d\\.?[abᵃᵇ]?|[ab1-3]|\\((?:vid|mg|fort|\\?)\\)|vid|mg)*";
  const SIGLAS = new RegExp("^(?:" + CODICE + MANO + ")+$"), CADA_SIGLA = new RegExp("(" + CODICE + ")(" + MANO + ")", "g"), LATINA = { "Α": "A", "Β": "B", "Μ": "M", "Ρ": "R", "Τ": "T" };
  const cuenta = (t, c) => t.split(c).length - 1;
  function testigos(t) {
    if (/^.\.$/.test(t)) return null; // «M.» abrevia un nombre
    let x = t.replace(/^[([]+/, "").replace(/[\].,:;]+$/, "").replace(/[ΑΒΜΡΤ]/g, (g) => LATINA[g]);
    if (cuenta(x, ")") > cuenta(x, "(")) x = x.replace(/\)$/, "").replace(/[.,]+$/, "");
    if (!SIGLAS.test(x)) return null;
    return [...x.matchAll(CADA_SIGLA)].map(([, sigla, mano]) => sigla + (mano.includes("*") ? " (lo que escribió primero el copista)" : /mg|ᵐᵍ/.test(mano) ? " (al margen)" : /[abcd1-3ᵃᵇᶜᵈ¹²³]/.test(mano.replace(/vid|ᵛⁱᵈ/g, "")) ? " (un corrector)" : ""));
  }
  // la copia digital perdió muchas barras «|» entre una entrada y la siguiente: el lema siguiente («…]») empieza tras las últimas siglas
  function separar(ent) {
    const sale = []; let desde = -1, dentro = 0;
    for (const t of ent.split(/\s+/)) {
      dentro = Math.max(0, dentro + cuenta(t, "(") - cuenta(t, ")"));
      const lema = t.endsWith("]");
      if (lema && desde >= 0) { sale.splice(desde, 0, "|"); desde = -1; }
      sale.push(t);
      if (!lema && !dentro && (testigos(t) || (desde >= 0 && t.endsWith(")") && sale[desde].startsWith("(")))) desde = sale.length;
    }
    return sale.join(" ").split(/\s*\|\s*/);
  }
  function explicarSwete(s) {
    const sina = s.includes("ℵ");
    const partes = s.split(/\s*\|\s*/).filter(Boolean).slice(0, 6).flatMap((e) => (sina ? separar(e) : [e])).map((ent) => {
      const m = /^(.*?)\]\s*(.*)$/.exec(ent);
      const lema = m ? m[1].trim() : "", resto = (m ? m[2] : ent).trim();
      const toks = resto.split(/\s+/);
      const seg = [];
      let lect = [], mss = [], op = "";
      const cerrar = () => { if (lect.length || (mss.length && (op || !sina))) seg.push({ op, lect: lect.join(" "), mss }); lect = []; mss = []; op = ""; };
      for (let t of toks) {
        if (sina) { // «(hab ℵc.a)»: el paréntesis encierra lo que lee el corrector
          if (/^[^A-Za-zͰ-Ͽἀ-῿ℵ+>\d-]*$/.test(t) || (mss.length && /^[cd]\.?[abcᵃᵇᶜ][).,]*$/.test(t))) continue; // «ℵc.a, c.b»: dos correctores
          if (t[0] === "(" && !t.includes(")")) t = t.slice(1);
        }
        if (/^(om|pr|\+|mg|hab|vid|ras|sup|inf|txt|al|>)$/.test(t)) { if (mss.length) cerrar(); op = op || t; continue; }
        const sm = sina ? testigos(t) : /^[ABDEFGMℵΑΒΔΕΖΗΜ][*?]?[a-z0-9]{0,3}[*?]?$/.test(t) ? siglaManuscrito(t) : null;
        if (sm) { mss.push(...[].concat(sm)); continue; }
        if (mss.length) cerrar();
        lect.push(t);
      }
      cerrar();
      if (!seg.length) return null;
      const quien = (ms) => (ms.length ? (ms.length === 1 ? ms[0] : ms.slice(0, -1).join(", ") + " y " + ms[ms.length - 1]) : "algunos manuscritos");
      const VERBO = { "": ["lee", "leen"], om: ["omite", "omiten"], pr: ["antepone", "anteponen"], "+": ["añade", "añaden"], hab: ["tiene", "tienen"], mg: ["anota al margen", "anotan al margen"] };
      const frases = seg.map((x) => {
        const vb = VERBO[x.op] || [x.op, x.op];
        return quien(x.mss) + (x.op === "hab" && !x.lect ? " lo " : " ") + vb[x.mss.length === 1 ? 0 : 1] + (x.lect ? " «" + x.lect + "»" : "");
      });
      const dicho = (lema ? "Donde el texto impreso lee «" + lema + "», " : "") + frases.join("; ") + ".";
      return dicho[0].toUpperCase() + dicho.slice(1);
    }).filter(Boolean);
    if (!partes.length) return "Nota del aparato crítico: compara el texto con otros manuscritos griegos (las letras mayúsculas son las siglas de los códices; ver «Cómo leer»).";
    return partes.join(" ") + " Las letras son siglas de los códices: A Alexandrinus, B Vaticanus, F Ambrosianus, ℵ Sinaiticus…";
  }
  function aparato(ctx, v, V) {
    const { lib, c } = ctx;
    const por = { tm: [], lxx: [], sp: [] };
    for (const a of V.ap || []) (por[a[0]] || (por[a[0]] = [])).push(a);
    const pal = (k, i) => {
      if (k === "tm" && i >= 0 && V.tm[i]) return he(V.tm[i][0], "kp-ap-w");
      if (k === "sp" && i >= 0 && V.sp && V.sp[i]) return he(V.sp[i][0], "kp-ap-w");
      return null;
    };
    const entrada = (a, k) => {
      const ex = explicar(a, V);
      return h("li", { class: "kp-ap-e" },
        h("div", { class: "kp-ap-tec" }, h("span", { class: "kp-ap-cat kp-ap-cat-" + a[2], text: CAT[a[2]] || a[2] }), pal(k, a[1]), " ", k === "lxx" && a[2] === "sw" ? h("span", { lang: "grc", text: a[3] }) : texto(lecturaNota(a, V))),
        ex ? significa(ex) : null);
    };
    const bloque = (k, kids, extra) => kids.length ? h("section", { class: "kp-ap-b" }, h("h3", { class: "kp-ap-t", text: NOMBRE_COL[k] }), extra || null, h("ul", { class: "kp-ap-l" }, kids)) : null;
    const F = D.fuentes.fuentes.lxx, lx = [];
    V.lxx.forEach((b, bi) => {
      if (!b.p) return;
      const E = (F.escaneos || {})[lib];
      const pags = E && E.desfase != null ? (b.pg || []).map((p) => h("a", { href: F.escaneo.url.replace("{id}", E.id).replace("{n}", p + E.desfase), target: "_blank", rel: "noopener", text: "p. " + p })) : (b.pg || []).map((p) => "p. " + p);
      lx.push(h("li", { class: "kp-ap-e" }, h("div", { class: "kp-ap-tec" }, h("span", { class: "kp-ap-cat", text: (b.br ? "Brenton" : "Swete") + (b.r ? " " + b.r : "") }),
        b.br ? "Swete no está digitalizado para este libro: el griego es el de Brenton (1851), sin cotejo." : ["Escaneo del impreso: ", pags.length ? pags.flatMap((a, i) => (i ? [", ", a] : [a])) : "—"],
        b.w ? " · manuscritos que cita el aparato en esta página: " + b.w : "", b.m ? " · al margen: " + b.m : "")));
      for (const a of por.lxx.filter((x) => x[1] === bi)) lx.push(entrada(a, "lxx"));
    });
    const qL = (V.q || []).map((q) => {
      const R = D.rollos[q.r] || {};
      return h("li", { class: "kp-ap-e" }, h("div", { class: "kp-ap-tec" }, h("span", { class: "kp-ap-cat", text: q.r }), R.s ? [sigla(R.s), " · "] : null, R.o ? [h("span", { class: "kp-olim" }, "(olim ", sigla(R.o), ")"), " · "] : null, (R.l ? R.l + " · " : "") + q.u,
        R.paleo >= 0.5 ? " · escrito en letra paleohebrea" : "", " · ", h("a", { href: D.fuentes.fuentes.q.foto.url, target: "_blank", rel: "noopener", text: "fotos (Leon Levy)" })), R.sn && R.sn.length ? h("div", { class: "kp-ap-sn", text: R.sn.join(" ") }) : null,
        significa("«" + q.r + "» es el número del manuscrito: rollo " + q.r.replace(/^(\d+)Q.*/, "de la cueva $1 de Qumrā́n") + (R.s ? "; su sigla tradicional dice la cueva, el libro y, con la letra volada, qué copia es de ese libro" : "") + ". «frg.» es el fragmento y «l.» la línea donde está el verso."));
    });
    const out = [
      h("p", { class: "kp-ap-guia" }, h("button", { type: "button", class: "kp-btn kp-btn-s", onclick: () => guia("aparato") }, X.svg(X.ICO.guia || X.ICO.info), "Cómo leer el aparato")),
      bloque("tm", por.tm.map((a) => entrada(a, "tm"))),
      bloque("lxx", lx),
      bloque("sp", por.sp.map((a) => entrada(a, "sp"))),
      bloque("q", qL, V.q ? h("p", { class: "kp-ap-nota", text: "Lo que va entre [ ] lo repuso el editor; las diferencias con el Masorético se calcularon solo con las letras que se conservan." }) : null),
    ].filter(Boolean);
    if (V.lxn) out.push(h("p", { class: "kp-ap-nota", text: "Septuaginta: " + V.lxn + "." }));
    return out.length > 1 ? out : [h("p", { class: "kp-ap-nota", text: "Sin notas en este verso." })];
  }
  // las palabras hebreas de una nota, aisladas para que no desordenen la línea
  const texto = (s) => String(s).split(/(«[^»]*»)/).map((p) => /^«[֐-׿\s־]+»$/.test(p) ? ["«", he(p.slice(1, -1)), "»"] : p);

  // ------------------------------------------------------------------ «Palabras»: el análisis de cada palabra del verso, en tarjetas
  // (el mismo formato que el Análisis de palabras de la Nueva Voluntad: palabra, transliteración, lema y morfología abreviada)
  function piezas(V, src) {
    if (src === "tm") return V.tm.map((t, i) => [String(i), t]).filter(([, t]) => !(t[3] & 256));
    if (src === "sp") return (V.sp || []).map((t, i) => [String(i), t]);
    if (src === "q") return (V.q || []).flatMap((q, qi) => q.p.map((t, i) => [qi + "." + i, t])).filter(([, t]) => !(t[3] & 8));
    return V.lxx.flatMap((b, bi) => (b.p || []).map((t, i) => [bi + "." + i, t]));
  }
  function colorHe(m) { const pos = (m || "").replace(/^[HA]/, "").split("/").pop()[0]; return { V: "var(--kp-c-v)", N: "var(--kp-c-n)", A: "var(--kp-c-a)", P: "var(--kp-c-p)", R: "var(--kp-c-r)", C: "var(--kp-c-c)", T: "var(--kp-c-t)", D: "var(--kp-c-d)" }[pos] || null; }
  function colorGr(m) { const pos = (m || "").split("-")[0]; return { V: "var(--kp-c-v)", N: "var(--kp-c-n)", A: "var(--kp-c-a)", P: "var(--kp-c-p)", R: "var(--kp-c-p)", D: "var(--kp-c-p)", PREP: "var(--kp-c-r)", CONJ: "var(--kp-c-c)", T: "var(--kp-c-t)", ADV: "var(--kp-c-d)" }[pos] || null; }
  function tarjetas(ctx, v, V) {
    const fuentes = ["tm", "lxx", "sp", "q"].filter((k) => k === "tm" || (k === "lxx" && V.lxx.some((b) => b.p)) || (k === "sp" && V.sp) || (k === "q" && V.q));
    return fuentes.map((src) => {
      const ps = piezas(V, src);
      return h("div", { class: "kp-pal-g" }, h("h4", { class: "kp-pal-t", text: NOMBRE_COL[src] }),
        h("div", { class: "palabras kp-palabras", dir: src === "lxx" ? "ltr" : "rtl" }, (() => {
          const tot = new Map(), visto = new Map();
          for (const [, t0] of ps) { const tx = String(t0[0] || ""); tot.set(tx, (tot.get(tx) || 0) + 1); }
          return ps.map(([id, t], idx) => {
            const tx = String(t[0] || ""), rep = (tot.get(tx) || 0) > 1, ord = (visto.get(tx) || 0) + 1;
            visto.set(tx, ord);
            return tarjeta(ctx, v, V, src, id, t, rep ? ord : 0, idx + 1);
          });
        })()));
    });
  }
  // Propuesta J (Neon II) · Tarjeta compartible HD 3× (4:5 y 9:16) para versos de la Antigua Voluntad
  function abrirTarjetaAV(ctx, v, V) {
    const heTxt = (V.tm || []).map((t) => t[0]).join(" ").trim();
    const refTit = nombreTexto(ctx.lib) + " " + ctx.c + ":" + v;
    const TEMAS = {
      obsidiana: { nom: "Obsidiana", bg1: "#0c0b09", bg2: "#050506", marco: "#d0af6b", tinta: "#f6f0e4", tenue: "#cfc2a8", oro: "#f4dea8" },
      pergamino: { nom: "Pergamino", bg1: "#fbf6ea", bg2: "#efe6d3", marco: "#8e6a26", tinta: "#16120c", tenue: "#544838", oro: "#7a5718" },
      indigo: { nom: "Códice índigo", bg1: "#080c15", bg2: "#0d1321", marco: "#dcba72", tinta: "#f3efe4", tenue: "#a5b0c7", oro: "#f5dea6" },
    };
    X.abrirModal(() => {
      let tema = "obsidiana", fmt = "4:5";
      const cv = h("canvas", { class: "tc-canvas", width: "1080", height: "1350", "aria-label": "Vista previa de tarjeta HD de Antigua Voluntad" });
      const dividir = (cx, txt, maxW) => {
        const ps = String(txt || "").split(/\s+/).filter(Boolean), out = [];
        let act = "";
        for (const w of ps) { const pr = act ? act + " " + w : w; if (cx.measureText(pr).width > maxW && act) { out.push(act); act = w; } else act = pr; }
        if (act) out.push(act);
        return out;
      };
      const pintar = () => {
        const cx = cv.getContext("2d"); if (!cx) return;
        const W = 1080, H = fmt === "9:16" ? 1920 : 1350, P = TEMAS[tema] || TEMAS.obsidiana;
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
        const bg = cx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, P.bg1); bg.addColorStop(1, P.bg2);
        cx.fillStyle = bg; cx.fillRect(0, 0, W, H);
        cx.strokeStyle = P.marco; cx.globalAlpha = 0.56; cx.lineWidth = 2.4; cx.strokeRect(54, 54, W - 108, H - 108);
        cx.globalAlpha = 0.25; cx.lineWidth = 1.3; cx.strokeRect(72, 72, W - 144, H - 144); cx.globalAlpha = 1;
        cx.textAlign = "center"; cx.textBaseline = "middle";
        cx.fillStyle = P.oro; cx.font = "500 24px 'BiEx Interfaz', system-ui, sans-serif";
        cx.fillText("B i E x   ·   A N T I G U A   V O L U N T A D", W / 2, 148);
        let fs = heTxt.length > 140 ? 44 : 54;
        cx.font = "400 " + fs + "px 'KP Hebreo', 'BiEx Texto', Georgia, serif";
        const ls = dividir(cx, heTxt, W - 210).slice(0, 10);
        let y = Math.max(290, (H - 180 - ls.length * fs * 1.6) / 2 + 80);
        cx.fillStyle = P.tinta;
        for (const ln of ls) { cx.fillText(ln, W / 2, y); y += fs * 1.6; }
        cx.fillStyle = P.oro; cx.font = "600 38px 'BiEx Titular', Georgia, serif";
        cx.fillText("— " + refTit, W / 2, Math.min(H - 190, y + 48));
        cx.fillStyle = P.tenue; cx.font = "400 21px 'BiEx Interfaz', system-ui, sans-serif";
        cx.fillText("Texto Masorético · bibliaexacta.pages.dev", W / 2, H - 110);
      };
      const descargar = () => cv.toBlob((bl) => {
        if (!bl) return;
        const a = h("a", { href: URL.createObjectURL(bl), download: "biex-av-" + ctx.lib.toLowerCase() + "-" + ctx.c + "-" + v + ".png" });
        document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        X.avisar("Tarjeta HD (" + cv.width + " × " + cv.height + ") descargada");
      }, "image/png", 1);
      requestAnimationFrame(pintar);
      return X.cajaModal(X.cabModal("Tarjeta compartible HD", refTit + " · Antigua Voluntad"),
        h("div", { class: "tc-wrap" },
          h("div", { class: "tc-prev-box" }, cv),
          h("div", { class: "tc-temas", role: "group", "aria-label": "Acabado" },
            Object.entries(TEMAS).map(([k, d]) => h("button", { type: "button", class: "tc-tema", "aria-pressed": String(k === tema), onclick: (ev) => {
              tema = k; for (const bt of ev.currentTarget.parentNode.children) bt.setAttribute("aria-pressed", String(bt === ev.currentTarget)); pintar();
            } }, h("span", { text: d.nom })))),
          h("div", { class: "tc-temas tc-fmts", role: "group", "aria-label": "Formato" },
            [["4:5", "4:5 Publicación"], ["9:16", "9:16 Historia"]].map(([fk, fn]) => h("button", { type: "button", class: "tc-tema", "aria-pressed": String(fk === fmt), onclick: (ev) => {
              fmt = fk; for (const bt of ev.currentTarget.parentNode.children) bt.setAttribute("aria-pressed", String(bt === ev.currentTarget)); pintar();
            } }, h("span", { text: fn })))),
          h("div", { class: "tc-acc" },
            h("button", { class: "btn oro", type: "button", onclick: descargar }, X.svg(X.ICO.descargar), h("span", { text: "Descargar PNG HD" })))));
    });
  }
  function abrirTarjetas(ctx, v, V, src) {
    const ps = piezas(V, src);
    X.abrirModal(() => X.cajaModal(X.cabModal("Palabras del verso " + v, NOMBRE_COL[src] + " · " + nombreTexto(ctx.lib) + " " + ctx.c),
      h("div", { class: "palabras kp-palabras", dir: src === "lxx" ? "ltr" : "rtl" }, (() => {
          const tot = new Map(), visto = new Map();
          for (const [, t0] of ps) { const tx = String(t0[0] || ""); tot.set(tx, (tot.get(tx) || 0) + 1); }
          return ps.map(([id, t], idx) => {
            const tx = String(t[0] || ""), rep = (tot.get(tx) || 0) > 1, ord = (visto.get(tx) || 0) + 1;
            visto.set(tx, ord);
            return tarjeta(ctx, v, V, src, id, t, rep ? ord : 0, idx + 1);
          });
        })())));
  }
  function datosPieza(V, src, t) {
    if (src === "tm") return { txt: t[0], num: numTM(t), morf: t[2], he: true };
    if (src === "lxx") return { txt: t[0], num: t[2] ? t[2] : "", morf: t[3], he: false, aprox: !!(t[1] & 4096) };
    const ti = src === "sp" ? t[3] : t[4], tt = ti >= 0 ? V.tm[ti] : null;
    return { txt: t[0], num: tt ? numTM(tt) : "", morf: tt ? tt[2] : "", he: true, tm: tt, clase: t[2] };
  }
  function tarjeta(ctx, v, V, src, id, t, repOrd, posV) {
    const d = datosPieza(V, src, t);
    const k = d.he ? colorHe(d.morf) : colorGr(d.morf);
    const txLimpio = src === "q" ? t[0].replace(/◌/g, "◦") : t[0];
    const b = h("button", { type: "button", class: "pal kp-pal" + (d.clase ? " kp-k" + d.clase : ""), "aria-pressed": "false",
      "aria-label": txLimpio + (repOrd ? " (" + repOrd + ".ª aparición en el verso, palabra " + posV + ")" : ""),
      "data-src": src,
      "data-i": String(id),
      "data-pos": posV ? String(posV) : null,
      onclick: (ev) => {
        const cont = ev.currentTarget.closest(".kp-palabras");
        if (cont) for (const x of cont.querySelectorAll('.kp-pal[aria-pressed="true"]')) x.setAttribute("aria-pressed", "false");
        marcarActivaAV(v, src, id, true);
        ev.currentTarget.setAttribute("aria-pressed", "true");
        ficha(ctx, v, V, src, id);
      } },
      h("span", { class: "g", lang: d.he ? "he" : "grc", dir: d.he ? "rtl" : "ltr", text: txLimpio }),
      repOrd ? h("span", { class: "kp-rep-n", "aria-hidden": "true", text: "#" + repOrd }) : null,
      d.he && (P.tl === "si") ? h("span", { class: "tl", text: tlHe(t[0]) }) : null,
      h("span", { class: "tr kp-pal-s", text: d.num ? (d.he ? "H" : "G") + d.num : "·" }),
      h("span", { class: "mo", text: d.he ? morfCorta(d.morf) : morfGrCorta(d.morf) }));
    if (k) b.style.setProperty("--k", k);
    return b;
  }

  // ------------------------------------------------------------------ morfología en español (con los nombres hebreos transliterados)
  const MORF = {
    pos: { A: "adjetivo", C: "conjunción", D: "adverbio", N: "sustantivo", P: "pronombre", R: "preposición", S: "sufijo", T: "partícula", V: "verbo" },
    N: { c: "común", g: "gentilicio", p: "nombre propio" }, A: { a: "", c: "número cardinal", g: "gentilicio", o: "número ordinal" },
    P: { d: "demostrativo", f: "indefinido", i: "interrogativo", p: "personal", r: "relativo" },
    S: { d: ["ה", "de dirección"], h: ["ה", "paragógica"], n: ["נ", "paragógica"], p: "pronominal" },
    T: { a: "afirmativa", d: "artículo", e: "exhortativa", i: "interrogativa", j: "interjección", m: "demostrativa", n: "negación", o: "marca del objeto directo", r: "relativa" },
    gen: { m: "masculino", f: "femenino", c: "común", b: "masculino o femenino" }, num: { s: "singular", p: "plural", d: "dual" },
    est: { a: "absoluto", c: "constructo", d: "determinado" },
    tiempo: { p: "perfecto", q: "perfecto con ו consecutiva", i: "imperfecto", w: "imperfecto con ו consecutiva", h: "cohortativo", j: "yusivo", v: "imperativo", r: "participio activo", s: "participio pasivo", a: "infinitivo absoluto", c: "infinitivo constructo" },
  };
  // las formas verbales (binyanim) por su nombre hebreo, transliterado con la misma regla, y qué expresan
  const BIN_HE = { q: ["קַל", "simple"], N: ["נִפְעַל", "pasiva o reflexiva de la simple"], p: ["פִּעֵל", "intensiva"], P: ["פֻּעַל", "intensiva pasiva"], h: ["הִפְעִיל", "causativa"],
    H: ["הׇפְעַל", "causativa pasiva"], t: ["הִתְפַּעֵל", "intensiva reflexiva"], o: ["פּוֹלֵל", "intensiva"], O: ["פּוֹלַל", "intensiva pasiva"], r: ["הִתְפּוֹלֵל", "intensiva reflexiva"],
    m: ["פּוֹעֵל", "intensiva"], M: ["פּוֹעַל", "intensiva pasiva"], k: ["פַּלֵל", "intensiva"], K: ["פֻּלַל", "intensiva pasiva"], Q: ["קַל", "simple pasiva"], l: ["פִּלְפֵּל", "reduplicada"],
    L: ["פׇּלְפַּל", "reduplicada pasiva"], f: ["הִתְפַּלְפֵּל", "reduplicada reflexiva"], D: ["נִתְפַּעֵל", "intensiva reflexiva pasiva"], j: ["פְּעַלְעַל", "reduplicada"], i: ["פִּלֵּל", "intensiva"],
    u: ["הׇתְפַּעַל", "reflexiva pasiva"], c: ["תִּפְעִיל", "causativa"], v: ["הִשְׁתַּפְעֵל", "causativa reflexiva"], w: ["נִתְפַּלֵּל", "intensiva reflexiva"], y: ["נִתְפּוֹעֵל", "intensiva reflexiva"], z: ["הִתְפּוֹעֵל", "intensiva reflexiva"] };
  const BIN_AR = { q: ["פְּעַל", "simple"], Q: ["פְּעִיל", "simple pasiva"], u: ["הִתְפְּעֵל", "simple reflexiva"], p: ["פַּעֵל", "intensiva"], P: ["אִתְפַּעַל", "intensiva reflexiva"],
    M: ["הִתְפַּעַל", "intensiva reflexiva"], a: ["אַפְעֵל", "causativa"], h: ["הַפְעֵל", "causativa"], e: ["שַׁפְעֵל", "causativa"], H: ["הֻפְעַל", "causativa pasiva"], i: ["אִתְפְּעֵל", "simple reflexiva"], N: ["נִפְעַל", "pasiva"] };
  const binyan = (aram, k) => { const b = (aram ? BIN_AR : BIN_HE)[k]; return b ? [TL(b[0]), b[1], b[0]] : [k, "", ""]; };
  function morfologia(cod, nodo) {
    if (!cod) return "";
    const aram = cod[0] === "A";
    const partes = cod.slice(1).split("/").map((p) => {
      const t = p[0], r = p.slice(1), out = [MORF.pos[t] || t];
      const g = (x) => MORF.gen[x], n = (x) => MORF.num[x], e = (x) => MORF.est[x];
      if (t === "N") out.push(MORF.N[r[0]], g(r[1]), n(r[2]), e(r[3]));
      else if (t === "A") out.push(MORF.A[r[0]], g(r[1]), n(r[2]), e(r[3]));
      else if (t === "V") {
        const [tl, sig] = binyan(aram, r[0]);
        out.push(tl + (sig ? " (" + sig + ")" : ""), MORF.tiempo[r[1]]);
        if ("rs".includes(r[1])) out.push(g(r[2]), n(r[3]), e(r[4])); else out.push(r[2] && /\d/.test(r[2]) ? r[2] + ".ª persona" : g(r[2]), /\d/.test(r[2] || "") ? g(r[3]) : n(r[3]), /\d/.test(r[2] || "") ? n(r[4]) : null);
      } else if (t === "P" || t === "S") {
        const x = (t === "P" ? MORF.P : MORF.S)[r[0]];
        out.push(Array.isArray(x) ? x.join(" ") : x, r[1] && /\d/.test(r[1]) ? r[1] + ".ª persona" : null, g(r[2]), n(r[3]));
      } else if (t === "T") out.push(MORF.T[r[0]]);
      else if (t === "R" && r[0] === "d") out.push("con artículo");
      return out.filter(Boolean).join(", ");
    });
    return (aram ? "arameo · " : "") + partes.join(" + ");
  }
  function morfCorta(cod) {
    if (!cod) return "";
    const p = cod.slice(1).split("/").pop(), t = p[0], r = p.slice(1);
    if (t === "V") return TL((cod[0] === "A" ? BIN_AR : BIN_HE)[r[0]] ? (cod[0] === "A" ? BIN_AR : BIN_HE)[r[0]][0] : "") + " " + ({ p: "perf.", q: "perf. ו", i: "imperf.", w: "imperf. ו", h: "cohort.", j: "yus.", v: "imper.", r: "part.", s: "part. pas.", a: "inf. abs.", c: "inf. constr." }[r[1]] || "");
    return ({ N: "sust.", A: "adj.", C: "conj.", D: "adv.", P: "pron.", R: "prep.", S: "suf.", T: "part." }[t] || t) + (t === "N" && r[0] === "p" ? " propio" : "");
  }
  // la morfología griega de STEPBible (códigos de Robinson)
  const GR = {
    pos: { N: "sustantivo", A: "adjetivo", T: "artículo", P: "pronombre personal", R: "pronombre relativo", D: "pronombre demostrativo", C: "pronombre recíproco", X: "pronombre indefinido",
      I: "pronombre interrogativo", F: "pronombre reflexivo", S: "pronombre posesivo", K: "pronombre correlativo", Q: "pronombre correlativo o interrogativo", V: "verbo",
      CONJ: "conjunción", PREP: "preposición", ADV: "adverbio", PRT: "partícula", INJ: "interjección", HEB: "palabra hebrea", ARAM: "palabra aramea", COND: "conjunción condicional" },
    caso: { N: "nominativo", G: "genitivo", D: "dativo", A: "acusativo", V: "vocativo" }, num: { S: "singular", P: "plural" }, gen: { M: "masculino", F: "femenino", N: "neutro" },
    tiempo: { P: "presente", I: "imperfecto", F: "futuro", A: "aoristo", R: "perfecto", L: "pluscuamperfecto", "2A": "aoristo segundo", "2F": "futuro segundo", "2R": "perfecto segundo", "2L": "pluscuamperfecto segundo" },
    voz: { A: "activa", M: "media", P: "pasiva", E: "media o pasiva", D: "media deponente", O: "pasiva deponente", N: "media o pasiva deponente" },
    modo: { I: "indicativo", S: "subjuntivo", O: "optativo", M: "imperativo", N: "infinitivo", P: "participio" },
  };
  function morfGr(cod) {
    if (!cod) return "";
    const [pos, a, b] = cod.split("-");
    const out = [GR.pos[pos] || pos];
    const cng = (x) => { if (!x) return; const m = /^([NGDAV])([SP])([MFN])?/.exec(x); if (m) out.push(GR.caso[m[1]], GR.num[m[2]], m[3] ? GR.gen[m[3]] : null); };
    if (pos === "V" && a) {
      const m = /^(2?[PIFARL])([AMPEDON])([ISOMNP])$/.exec(a);
      if (m) out.push(GR.tiempo[m[1]], GR.voz[m[2]], GR.modo[m[3]]);
      if (b) { const pm = /^([123])([SP])$/.exec(b); if (pm) out.push(pm[1] + ".ª persona", GR.num[pm[2]]); else cng(b); }
    } else if (/^[PSFRDCXIKQ]$/.test(pos) && a && /^[123]/.test(a)) { out.push(a[0] + ".ª persona"); cng(a.slice(1)); }
    else cng(a);
    if (/-P$/.test(cod)) out.push("nombre propio");
    return out.filter(Boolean).join(", ");
  }
  const morfGrCorta = (cod) => { if (!cod) return ""; const [pos, a] = cod.split("-"); return ({ N: "sust.", A: "adj.", T: "art.", V: "verbo", CONJ: "conj.", PREP: "prep.", ADV: "adv.", PRT: "part." }[pos] || "pron.") + (pos === "V" && a ? " " + (GR.tiempo[a.replace(/[AMPEDON][ISOMNP]$/, "")] || "") : ""); };

  // ------------------------------------------------------------------ ficha de una palabra (de cualquiera de los textos)
  function ficha(ctx, v, V, src, id) {
    const ps = piezas(V, src), k = ps.findIndex(([x]) => x === String(id));
    if (k < 0) return;
    const alCerrar = () => { if (!mantenerAct) marcarActivaAV(null); };
    const pintarF = (j) => {
      const fn = () => {
        const [pid, t] = ps[j], d = datosPieza(V, src, t);
        const cuerpo = h("div", { class: "kp-ficha-c" });
        const enVerso = (idx) => X.abrirModal(pintarF(idx), alCerrar);
        const pie = h("div", { class: "m-pie" },
          h("button", { type: "button", class: "btn chico oro", onclick: () => {
            mantenerAct = true;
            X.cerrarModal();
            setTimeout(() => { mantenerAct = false; irPalabra(v, src, pid, true); }, 60);
          } }, X.svg(X.ICO.lupa), "Ver palabra en el verso"));
        llenarFicha(cuerpo, ctx, v, V, src, pid, t, d, ps, j, enVerso);
        const nav = { prev: j > 0 ? () => X.abrirModal(pintarF(j - 1), alCerrar) : null, next: j < ps.length - 1 ? () => X.abrirModal(pintarF(j + 1), alCerrar) : null, etiqueta: ["Palabra anterior", "Palabra siguiente"] };
        return X.cajaModal(X.cabModal(h("b", { class: "kp-ficha-tit" }, d.he ? he(src === "q" ? t[0].replace(/◌/g, "◦") : t[0], "kp-ficha-w") : h("span", { lang: "grc", class: "kp-ficha-w", text: t[0] })),
          NOMBRE_COL[src] + " · " + nombreTexto(ctx.lib) + " " + ctx.c + ":" + v + " · palabra " + (j + 1) + " de " + ps.length, nav), cuerpo, pie);
      };
      fn.alMostrar = () => { marcarActivaAV(v, src, ps[j][0], false); };
      return fn;
    };
    X.abrirModal(pintarF(k), alCerrar);
  }
  // (Neon, 2-dic-2026) análisis visual intuitivo y mnemotécnico: jerarquía clara, color por clase gramatical y bloques fáciles de escanear
  const POS_NOM = { V: "Verbo", N: "Sustantivo", A: "Adjetivo", P: "Pronombre", R: "Preposición", C: "Conjunción", T: "Partícula", D: "Adverbio" };
  function posClave(d) {
    if (!d.morf) return "";
    if (d.he) { const p = String(d.morf).replace(/^[HA]/, "").split("/").pop()[0]; return POS_NOM[p] ? p : ""; }
    const p = String(d.morf).split("-")[0];
    return { V: "V", N: "N", A: "A", P: "P", R: "P", D: "P", C: "P", X: "P", I: "P", F: "P", S: "P", K: "P", Q: "P", PREP: "R", CONJ: "C", COND: "C", T: "T", PRT: "T", ADV: "D", INJ: "D" }[p] || "";
  }
  function morfPiezas(d) {
    if (!d.morf) return [];
    if (d.he) {
      const aram = d.morf[0] === "A";
      const out = [];
      if (aram) out.push({ k: "T", pos: "Arameo", rasgos: ["lengua del pasaje"] });
      for (const p of d.morf.slice(1).split("/")) {
        const t = p[0], r = p.slice(1), rasgos = [];
        const g = (x) => MORF.gen[x], n = (x) => MORF.num[x], e = (x) => MORF.est[x];
        if (t === "N") rasgos.push(MORF.N[r[0]], g(r[1]), n(r[2]), e(r[3]));
        else if (t === "A") rasgos.push(MORF.A[r[0]], g(r[1]), n(r[2]), e(r[3]));
        else if (t === "V") {
          const [tl, sig] = binyan(aram, r[0]);
          rasgos.push(tl + (sig ? " (" + sig + ")" : ""), MORF.tiempo[r[1]]);
          if ("rs".includes(r[1])) rasgos.push(g(r[2]), n(r[3]), e(r[4]));
          else rasgos.push(r[2] && /\d/.test(r[2]) ? r[2] + ".ª persona" : g(r[2]), /\d/.test(r[2] || "") ? g(r[3]) : n(r[3]), /\d/.test(r[2] || "") ? n(r[4]) : null);
        } else if (t === "P" || t === "S") {
          const x = (t === "P" ? MORF.P : MORF.S)[r[0]];
          rasgos.push(Array.isArray(x) ? x.join(" ") : x, r[1] && /\d/.test(r[1]) ? r[1] + ".ª persona" : null, g(r[2]), n(r[3]));
        } else if (t === "T") rasgos.push(MORF.T[r[0]]);
        else if (t === "R" && r[0] === "d") rasgos.push("con artículo");
        const k = POS_NOM[t] ? t : "T";
        out.push({ k, pos: MORF.pos[t] || t, rasgos: rasgos.filter(Boolean) });
      }
      return out;
    }
    const partes = morfGr(d.morf).split(", ").filter(Boolean);
    if (!partes.length) return [];
    return [{ k: posClave(d) || "T", pos: partes[0], rasgos: partes.slice(1) }];
  }
  async function llenarFicha(cuerpo, ctx, v, V, src, pid, t, d, ps, idx, alElegir) {
    const sec = (cls, t1, ...kids) => h("section", { class: "kp-fs" + (cls ? " " + cls : "") }, h("h3", { class: "kp-fs-t", text: t1 }), ...kids);
    const filas = [];
    let e = d.num ? (d.he ? lemaHeSync(d.num) : lemaGrSync(d.num)) : null;
    if (e === undefined) {
      cuerpo.replaceChildren(X.cargando("Buscando la palabra…"));
      try { e = d.he ? await lemaHe(d.num) : await lemaGr(d.num); } catch (er) { e = null; }
    }
    const pk = posClave(d), posEt = POS_NOM[pk] || (d.he ? "Hebreo" : "Griego");
    const colorPos = pk ? "var(--kp-c-" + pk.toLowerCase() + ")" : "var(--oro)";
    cuerpo.style.setProperty("--kp-fc", colorPos);
    const strongNum = d.num ? (d.he ? "H" + sinLetra(d.num) : "G" + d.num) : "";
    const strongExt = d.he && /[A-Z]$/.test(String(d.num || "")) ? "extendido H" + d.num : "";
    const nd = d.he && d.num ? NOMBRES_DIOS[parseInt(d.num, 10)] : null;

    // 1. Tarjeta de identidad (resumen visual inmediato con código de color mnemotécnico)
    const chips = [
      h("span", { class: "kp-fchip kp-fchip-pos" }, h("i", { "aria-hidden": "true" }), posEt),
      strongNum ? h("span", { class: "kp-fchip kp-fchip-st", title: strongExt ? "Código Strong " + strongExt : "Número de diccionario Strong" }, strongNum, strongExt ? h("small", { text: " · " + strongExt }) : null) : null,
      h("span", { class: "kp-fchip kp-fchip-src kp-tx-" + src }, h("i", { class: "kp-pt kp-pt-" + src, "aria-hidden": "true" }), CORTO_COL[src] || NOMBRE_COL[src]),
      nd ? h("span", { class: "kp-fchip kp-fchip-dios" }, nd === "yhvh" || nd === "yah" ? "El Nombre · YHVH" : "Título divino") : null,
      d.he && src === "tm" && t[3] & 2048 ? h("span", { class: "kp-fchip kp-fchip-hapax", text: "Hapax · única" }) : null,
      d.he && src === "tm" && t[3] & 32 ? h("span", { class: "kp-fchip kp-fchip-esp", text: "Lo escrito (Kᵉṯî́ḇ)" }) : null,
      d.he && src === "tm" && t[3] & 64 ? h("span", { class: "kp-fchip kp-fchip-esp", text: "Lo leído (Qᵉrḗ)" }) : null,
      d.he && src === "tm" && t[3] & 4096 ? h("span", { class: "kp-fchip kp-fchip-esp", text: "Signo del códice" }) : null,
    ].filter(Boolean);
    const sHe = (e && e.s) || {};
    const lemaTxt = d.he ? ((e && e.l) || sHe.l || "—") : ((e && e.l) || "—");
    const celdaLema = h("div", { class: "kp-fh-cel" },
      h("span", { class: "kp-fh-et", text: "Lema (raíz de diccionario)" }),
      h("div", { class: "kp-fh-val" },
        d.he ? he(lemaTxt, "kp-fh-orig") : h("span", { lang: "grc", class: "kp-gr kp-fh-orig", text: lemaTxt }),
        d.he && lemaTxt !== "—" ? h("i", { class: "kp-tl kp-fh-tl", text: tlHe(sinAcentos(lemaTxt), { terminoSuelto: true }) }) : null));
    const celdaSonido = d.he
      ? h("div", { class: "kp-fh-cel" },
          h("span", { class: "kp-fh-et", text: "Cómo suena (transliteración)" }),
          h("div", { class: "kp-fh-val" },
            h("i", { class: "kp-tl kp-fh-pron", text: tlHe(src === "q" ? t[0].replace(/◌/g, "") : t[0]) }),
            h("small", { class: "kp-fs-nota2", text: "guía provisional de lectura" })))
      : h("div", { class: "kp-fh-cel" },
          h("span", { class: "kp-fh-et", text: "Forma en el verso" }),
          h("div", { class: "kp-fh-val" },
            h("span", { lang: "grc", class: "kp-gr kp-fh-orig", text: t[0] }),
            d.num ? h("small", { class: "kp-fs-nota2", text: d.aprox ? "análisis orientativo (varias opciones)" : "análisis orientativo por la forma" }) : null));
    filas.push(h("section", { class: "kp-fh", "aria-label": "Identidad de la palabra" },
      h("div", { class: "kp-fchips" }, chips),
      h("div", { class: "kp-fh-rej" }, celdaLema, celdaSonido)));

    let actBtn = null;
    if (ps && ps.length && alElegir) {
      const ctxLista = h("div", { class: "kp-fctx", dir: d.he ? "rtl" : "ltr" }, ps.map(([pId, tok], k) => {
        const esAct = k === idx;
        const tx = src === "q" ? tok[0].replace(/◌/g, "◦") : tok[0];
        const bt = h("button", {
          type: "button",
          class: "kp-fctx-w" + (esAct ? " pal-sel" : ""),
          "aria-current": esAct ? "true" : "false",
          "aria-label": tx + " (palabra " + (k + 1) + " de " + ps.length + ")",
          onclick: () => { if (k !== idx) alElegir(k); },
        }, d.he ? he(tx) : h("span", { lang: "grc", text: tx }));
        if (esAct) actBtn = bt;
        return bt;
      }));
      filas.push(sec("kp-fctx-s", "En el verso", ctxLista));
    }

    // 2. Morfología visual paso a paso (cada morfema con su color y rasgos en pastillas)
    const mp = morfPiezas(d);
    const morfNodos = [];
    if (mp.length) {
      morfNodos.push(h("div", { class: "kp-fm-lista" }, mp.map((m, idxM) => h("div", { class: "kp-fm-fila kp-pos-" + m.k },
        mp.length > 1 ? h("span", { class: "kp-fm-paso", "aria-hidden": "true", text: String(idxM + 1) }) : null,
        h("span", { class: "kp-fm-pos", text: m.pos }),
        m.rasgos.length ? h("span", { class: "kp-fm-rasgos" }, m.rasgos.map((r) => h("span", { class: "kp-fm-tag", text: r }))) : null))));
    } else {
      morfNodos.push(h("p", { class: "kp-fs-nota", text: !d.he && d.num ? "La forma coincide sin acentos con una de la Nueva Voluntad; todavía no tiene análisis gramatical seguro." : "Todavía sin análisis gramatical." }));
    }
    if (d.he && src === "tm") {
      if (t[3] & 32) morfNodos.push(h("p", { class: "kp-fcall" }, "Lo escrito (", T("כְּתִיב"), "): así está escrito en el códice; a su lado va lo que se lee."));
      if (t[3] & 64) morfNodos.push(h("p", { class: "kp-fcall" }, "Lo leído (", T("קְרֵי"), "): así se lee, según la nota de los escribas en el margen."));
      if (t[3] & 2048) morfNodos.push(h("p", { class: "kp-fcall kp-fcall-hapax", text: "Palabra única (hapax): su lema (palabra base) aparece una sola vez en toda la Antigua Voluntad." }));
      if (t[3] & 4096) morfNodos.push(h("p", { class: "kp-fcall", text: "Lleva una letra o un signo especial del códice: ver el aparato crítico del verso." }));
    }
    if (d.he && src !== "tm") morfNodos.push(...comparaTM(V, src, t, d));
    if (!d.he) {
      morfNodos.push(h("p", { class: "kp-fcall", text: d.num ? (d.aprox ? "Análisis orientativo: esta forma admite más de una lectura en la Nueva Voluntad o coincide sin acentos; mostramos la más frecuente." : "Análisis orientativo por la forma: coincide con el análisis de esta misma palabra en la Nueva Voluntad.") + " La Septuaginta aún espera su análisis propio revisado." : "Forma sin análisis todavía: no aparece en la Nueva Voluntad y se sumará con el análisis propio de la Septuaginta." }));
    }
    filas.push(sec("kp-fmorf", "Estructura gramatical", ...morfNodos));

    if (!d.he && e && e.h && e.h.length) {
      filas.push(sec("kp-fheq", "En la Septuaginta suele traducir",
        h("div", { class: "kp-fheq-l" }, e.h.map((x) => h("span", { class: "kp-fheq-c" }, he(x)))),
        h("small", { class: "kp-fs-cred", text: "Según el léxico de Abbott-Smith (1922 d.H.D., dominio público), en la edición de STEPBible." })));
    }

    // 3. Traducción de BiEx (destacada en oro)
    filas.push(sec("kp-fbiex", "Traducción de BiEx",
      h("div", { class: "kp-fbiex-c" },
        h("span", { class: "kp-fbiex-sello", text: "En preparación · Diccionario de BiEx" }),
        h("p", { class: "kp-fs-pend", text: "En marcha. Esta entrada forma parte del diccionario propio de BiEx, revisado desde la raíz y la gramática; en cuanto quede aprobada verás aquí su sentido exacto y sus matices." }))));

    // 4. Notas del aparato sobre esta palabra (evidencia textual antes de la base en inglés)
    const notas = (V.ap || []).filter((a) => {
      if (a[0] !== src) return false;
      if (src !== "lxx") return String(a[1]) === String(pid);
      if (a[2] === "imp") return a[4][0] === String(pid);
      if (["tra", "div", "sig"].includes(a[2])) return false;
      return String(lecturaNota(a, V)).includes("«" + t[0] + "»");
    });
    if (notas.length) filas.push(sec("kp-fap", "Notas del aparato crítico", h("ul", { class: "kp-ap-l" }, notas.map((a) => { const ex = explicar(a, V); return h("li", { class: "kp-ap-e" }, h("div", { class: "kp-ap-tec" }, h("span", { class: "kp-ap-cat", text: CAT[a[2]] || a[2] }), texto(lecturaNota(a, V))), ex ? h("div", { class: "kp-ap-llano" }, ex) : null); }))));

    // 5. Uso y frecuencia (barras visuales + chips de versos navegables sin romper el modal)
    if (e && d.he) {
      const libsTop = Object.entries(e.lib || {}).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const maxL = libsTop.length ? Math.max(1, libsTop[0][1]) : 1;
      const totR = new Map(), vistoR = new Map();
      for (const r of e.vs || []) totR.set(r, (totR.get(r) || 0) + 1);
      const vsNodos = (e.vs || []).map((r) => {
        const m = /^(\w+) (\d+):(\d+)$/.exec(r);
        if (!m) return null;
        const ord = (vistoR.get(r) || 0) + 1;
        vistoR.set(r, ord);
        const dup = (totR.get(r) || 0) > 1;
        const stCod = (d.he ? "H" : "G") + d.num;
        const dest = "#/paralelos/" + m[1] + "/" + m[2] + "/" + m[3] + "/" + stCod + "/" + ord;
        const refBase = nombreTexto(m[1]) + " " + m[2] + ":" + m[3];
        const a = h("a", {
          class: "kp-fvs-a",
          href: dest,
          "aria-label": dup ? refBase + " · " + ord + ".ª aparición" : refBase,
          onclick: (ev) => {
            ev.preventDefault();
            if ((location.hash || "") === dest) {
              const capD = m[1] === ctx.lib && +m[2] === ctx.c ? ctx.d : D.capsSync.get(m[1] + "/" + m[2]);
              const Vd = capD && capD.v && capD.v[+m[3]];
              const hit = Vd ? buscarPalabraStrong(Vd, stCod, ord) : null;
              mantenerAct = true;
              X.cerrarModal();
              setTimeout(() => { mantenerAct = false; if (hit) irPalabra(+m[3], hit.src, hit.pid, true); else irVerso(+m[3], false, false); }, 60);
              return;
            }
            X.irDesdeModal(dest, { reabrir: true });
          },
        });
        const ponerTexto = (capD) => {
          const Vd = capD && capD.v && capD.v[+m[3]];
          const hit = dup && Vd ? buscarPalabraStrong(Vd, stCod, ord) : null;
          if (hit && hit.tok) {
            const tx = String(hit.tok[0] || "");
            let repMisma = 0;
            for (const [, t2] of piezas(Vd, hit.src)) {
              const dd2 = datosPieza(Vd, hit.src, t2);
              if (sinLetra(String(dd2.num || "").toUpperCase()) === sinLetra(String(d.num || "").toUpperCase()) && String(t2[0] || "") === tx) repMisma++;
            }
            a.replaceChildren(refBase + " · ", he(tx, "kp-fvs-w"), repMisma > 1 ? " (" + ord + ".ª)" : "");
            a.setAttribute("aria-label", refBase + " · " + tx + " (" + ord + ".ª aparición)");
          } else {
            a.textContent = dup ? refBase + " · " + ord + ".ª" : refBase;
          }
        };
        const capYa = m[1] === ctx.lib && +m[2] === ctx.c ? ctx.d : D.capsSync.get(m[1] + "/" + m[2]);
        ponerTexto(capYa);
        if (dup && !capYa) capitulo(m[1], +m[2]).then((dc) => { if (a.isConnected) ponerTexto(dc); }).catch(() => {});
        return a;
      }).filter(Boolean);
      filas.push(sec("kp-fuso", "Uso en la Antigua Voluntad",
        h("p", { class: "kp-fuso-tot" }, h("b", { text: nf(e.n) }), h("span", { text: e.n === 1 ? " vez en toda la Antigua Voluntad" : " veces en toda la Antigua Voluntad" })),
        libsTop.length ? h("ul", { class: "kp-fbar-l" }, libsTop.map(([l, n]) => h("li", { class: "kp-fbar-i" },
          h("span", { class: "kp-fbar-n", text: nombreTexto(l) }),
          h("span", { class: "kp-fbar-t", role: "presentation" }, h("i", { style: "transform:scaleX(" + Math.max(0.06, n / maxL).toFixed(3) + ")" })),
          h("b", { class: "kp-fbar-c", text: nf(n) })))) : null,
        vsNodos.length ? h("div", { class: "kp-fvs-l", "aria-label": "Pasajes de ejemplo" }, vsNodos) : null));
    } else if (e && !d.he) {
      filas.push(sec("kp-fuso", "Frecuencia en los textos",
        h("div", { class: "kp-fuso-gr" },
          h("div", { class: "kp-fuso-k" }, h("b", { text: nf(e.n) }), h("span", { text: "en la Septuaginta" })),
          h("div", { class: "kp-fuso-k" }, h("b", { text: nf(e.nv) }), h("span", { text: "en la Nueva Voluntad" })))));
    }

    // 6. Base léxica de referencia (Strong 1890 en español + edición original en inglés)
    const RE_SUP_NP_AV = /(Yᵉrūshāláyim|\[Jerusalén\]|Sᵉḏṓm|\[Sodoma\]|Gεdssēmαnē̂|\[Getsemaní\]|Sarepta|Salim|Gabatá|Aceldama|Sînáy|Ἰκόnιοn|\[Iconio\]|Dsυάτειrα|\[Tiatira\]|Pátara|Mira|Regio|Foro|Ilírico|ἄlfα|\[Alfa\]|ʼō̂|\[Omega\]|Armagedón)(ⁿ)/g;
    const glosaAv = (t) => {
      if (!t || !RE_SUP_NP_AV.test(t)) return t;
      RE_SUP_NP_AV.lastIndex = 0;
      const out = [];
      let ult = 0, m;
      while ((m = RE_SUP_NP_AV.exec(t))) {
        if (m.index > ult) out.push(t.slice(ult, m.index));
        out.push(m[1], h("span", { class: "dic-sup-np", text: m[2] }));
        ult = m.index + m[0].length;
      }
      if (ult < t.length) out.push(t.slice(ult));
      return out;
    };
    const icoEfAv = () => {
      const ns = "http://www.w3.org/2000/svg";
      const s = document.createElementNS(ns, "svg");
      s.setAttribute("viewBox", "0 0 16 16"); s.setAttribute("fill", "none"); s.setAttribute("aria-hidden", "true");
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", "M7.14 2.45a1 1 0 0 1 1.72 0l5.42 9.15A1 1 0 0 1 13.42 13H2.58a1 1 0 0 1-.86-1.4z");
      p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", "1.4"); p.setAttribute("stroke-linejoin", "round");
      const l = document.createElementNS(ns, "path");
      l.setAttribute("d", "M8 6v3.2M8 11.1v.3"); l.setAttribute("stroke", "currentColor"); l.setAttribute("stroke-width", "1.5"); l.setAttribute("stroke-linecap", "round");
      s.append(p, l);
      return s;
    };
    const cajaEfAv = (ef) => {
      if (!Array.isArray(ef) || !ef.length) return null;
      return h("div", { class: "dic-ef-box", role: "note", "aria-label": "Error en documento fuente" },
        h("p", { class: "dic-ef-cab" }, icoEfAv(), "Error en documento fuente — verificar nota crítica completa"),
        ...ef.map((it) => h("p", { class: "dic-ef-p" }, h("span", { class: "dic-ef-amb", text: "Referencia (Strong / STEPBible) · " }), Array.isArray(it) ? it[1] : String(it))));
    };
    if (e && d.he) {
      const s = e.s || {};
      const filaB = (et, val, lang) => val ? h("div", { class: "kp-fbase-f" }, h("dt", { text: et }), h("dd", { lang: lang || "es" }, val)) : null;
      const tieneEs = Boolean(s.ds || s.us);
      const items = [
        filaB("Glosa breve (significado resumido)", glosaAv(e.g), e.g_es === 1 ? "es" : "en"),
        tieneEs && s.ds ? filaB("Strong (1890, español)", texto(s.ds), "es") : null,
        s.des ? filaB("Origen y formación (español)", texto(s.des), "es") : null,
        tieneEs && s.us ? filaB("Traducciones clásicas (referencia histórica)", s.us, "es") : null,
        !tieneEs && s.d ? filaB("Strong (1890, inglés)", texto(s.d), "en") : null,
        !tieneEs && !s.des && s.de ? filaB("Origen y formación (inglés)", texto(s.de), "en") : null,
        !tieneEs && s.u ? filaB("Traducciones clásicas en inglés", s.u, "en") : null,
      ].filter(Boolean);
      const origItems = tieneEs ? [
        filaB("Definición (inglés)", s.d ? texto(s.d) : null, "en"),
        filaB("Origen y formación (inglés)", s.de ? texto(s.de) : null, "en"),
        filaB("Traducciones clásicas en inglés", s.u, "en"),
      ].filter(Boolean) : [];
      const origDet = origItems.length ? h("details", { class: "kp-fbase-orig" },
        h("summary", { text: "Ver edición original en inglés (1890)" }),
        h("dl", { class: "kp-fbase-dl" }, origItems)) : null;
      const avisoEd = (tieneEs || e.g_es === 1) ? h("p", { class: "kp-fbase-aviso",
        text: "Nota editorial: BiEx traduce fielmente al español las referencias léxicas, corrigiendo únicamente los términos prohibidos innegociables y los ajustes morfológicos documentados en la nota crítica; la edición original en inglés (1890) se conserva íntegra para cotejo." }) : null;
      let notaCritAv = null;
      if (Array.isArray(e.bx) && e.bx.length) {
        const gs = e.bx.map((it) => "«" + it[1] + "» donde Strong dice «" + it[0] + "»" + (it[2] ? " (literalmente «" + it[2] + "»)" : ""));
        const lista = gs.length > 1 ? gs.slice(0, -1).join(", ") + " y " + gs[gs.length - 1] : gs[0];
        notaCritAv = h("p", { class: "kp-fbase-bx" }, h("b", { text: "Nota crítica de BiEx: " }),
          "en esta traducción al español, BiEx escribe " + lista + ". Lo demás conserva fielmente lo escrito por el autor en su edición original en inglés.");
      }
      const titBase = tieneEs ? "Referencia léxica (Strong 1890 en español)"
        : (e.g_es === 1 || s.des) ? "Referencia léxica (glosa en español · Strong 1890)"
        : "Referencia léxica (Strong 1890, edición original en inglés)";
      filas.push(sec("kp-fbase", titBase,
        items.length ? h("dl", { class: "kp-fbase-dl" }, items) : null,
        cajaEfAv(e.ef),
        avisoEd,
        notaCritAv,
        origDet,
        h("p", { class: "kp-fs-cred", text: "Strong (1890), dominio público · código extendido y glosa: STEPBible, CC BY 4.0 · lema y morfología: OSHB, CC BY 4.0. Esta base no fija el sentido: lo decide la revisión de BiEx." })));
    } else if (e && !d.he) {
      filas.push(sec("kp-fbase", "Referencia léxica (glosa breve en español)",
        e.g ? h("dl", { class: "kp-fbase-dl" }, h("div", { class: "kp-fbase-f" }, h("dt", { text: "Glosa breve (significado resumido)" }), h("dd", { lang: "es" }, glosaAv(e.g)))) : null,
        h("p", { class: "kp-fs-cred", text: "Traducción de BiEx al español sobre la referencia de STEPBible (CC BY 4.0)." })));
    }
    cuerpo.replaceChildren(...filas);
    if (actBtn) requestAnimationFrame(() => { if (actBtn.isConnected) destelloAV(actBtn); });
  }
  // una palabra del Pentateuco samaritano o de un rollo frente al Masorético
  function comparaTM(V, src, t, d) {
    const out = [];
    out.push(h("div", { class: "kp-fcall kp-fcall-cmp" },
      h("b", { text: "Frente al Texto Masorético: " }),
      d.tm ? [he(d.tm[0]), d.clase ? [" · ", CLASE[d.clase]] : " · igual"] : (d.clase === 3 ? "sin pareja en el Texto Masorético (palabra de más)." : "sin pareja segura en el Texto Masorético.")));
    if (src === "q" && t[1]) {
      const letras = Array.from(t[0]), ms = Array.from(t[1]);
      const nom = { ".": "se conserva", r: "repuesta", m: "perdida", u: "dudosa", c: "corregida (editor)", a: "corregida (escriba)", x: "borrada" };
      out.push(h("div", { class: "kp-flet-l" }, letras.map((ch, i) => h("span", { class: "kp-flet kp-flet-" + (ch === "◌" ? "t" : ms[i] || "o") },
        ch === "◌" ? h("span", { class: "kp-traza" }) : he(ch),
        h("small", { text: ch === "◌" ? "trazo" : nom[ms[i]] || "" })))));
    }
    return out;
  }

  // ------------------------------------------------------------------ cómo leer esta página (para quien empieza y para quien estudia)
  function guia(foco) {
    const sec = (id, t, ...kids) => h("section", { class: "kp-gu-b", id: "kp-gu-" + id }, h("h3", { class: "kp-ff-t", text: t }), ...kids);
    const p = (...k) => h("p", {}, ...k);
    const dl = (pares) => h("dl", { class: "kp-gu-dl" }, pares.map(([a, b]) => [h("dt", {}, a), h("dd", {}, b)]));
    const cuerpo = h("div", { class: "kp-ff kp-gu" },
      sec("vista", "La página de un vistazo",
        p("Cada texto tiene su color, el mismo en todas partes: ", ["tm", "lxx", "sp", "q", "es"].map((k, i) => [i ? " · " : "", h("i", { class: "kp-pt kp-pt-" + k, "aria-hidden": "true" }), " " + CORTO_COL[k]]), ". Arriba eliges cuáles ver, en cualquier combinación (también desde la Biblioteca); si un texto no existe en el libro, la página lo dice."),
        p(h("b", { text: "Bosquejo. " }), "La tira de § muestra las perícopas (párrafos antiguos del códice) del capítulo y su extensión: toca una para ir directo a ella. ", h("b", { text: "Enfoque: " }), "muestra una sola perícopa a la vez para leer sin distracciones. ", h("b", { text: "Interlineal: " }), "coloca sobre cada palabra su clase gramatical con un color propio (verbo, sustantivo, preposición…) y su número de diccionario Strong; al tocarla se abre su ficha completa.")),
      sec("hipotesis", "La hipótesis documentaria",
        p("Propone que la tŌrā́H se formó uniendo varias fuentes: J, que llama a Dios por su Nombre, YHVH; E, que lo llama ʾĔlōhî́m; P, la sacerdotal; D, la deuteronómica (con sus capas deuteronomistas), y R, la mano del redactor que las unió. Al elegirla en la configuración, cada palabra hebrea toma el color de su fuente, cada verso lleva su sigla y la línea en español cambia de forma (cursiva para E, versalitas para P, subrayado para R, negrita para las deuteronómicas), como en la Biblia Latinoamérica."),
        p("La división es la de Richard Elliott Friedman (Who Wrote the Bible?, 2.ª ed., 1997); en los versos partidos entre dos fuentes, el punto exacto lo propuso Christopher V. Kimball, de forma provisional. Es una hipótesis académica, discutida y revisada desde los años setenta; aquí se muestra como herramienta de estudio, no como un hecho.")),
      sec("textos", "Los textos",
        p(h("b", { text: "Texto Masorético. " }), "El texto hebreo que copiaron con extremo cuidado los masoretas (escribas de los siglos VI al X d.H.D.), que añadieron las vocales, los acentos y las notas al margen. Aquí, según el ", "Codex [Códice] Leningradensis", " (1008 d.H.D.), el manuscrito completo más antiguo."),
        p(h("b", { text: "Septuaginta. " }), "La traducción griega hecha en Alejandría entre los siglos III y I a.H.D.; la que más citan los escritores de la Nueva Voluntad. A veces traduce un hebreo distinto del Masorético: por eso sus diferencias importan. Aquí, en la edición de Swete, que sigue el Codex [Códice] Vaticanus (siglo IV d.H.D.)."),
        p(h("b", { text: "Pentateuco samaritano. " }), "Los cinco primeros libros tal como los conservó la comunidad samaritana, en su propio alfabeto, derivado del hebreo antiguo. Tiene unas seis mil diferencias con el Masorético, casi todas de ortografía."),
        p(h("b", { text: "Qumrā́n. " }), "Los rollos hallados entre 1947 y 1956 d.H.D. en cuevas del desierto de Yᵉhūḏā́h [Judá], a orillas del Yā́m hammélaḥ (", he("יָם הַמֶּלַח"), ") [mar de la Sal] [mar Muerto] (por eso se los llama también «rollos del mar Muerto»), copiados entre el siglo III a.H.D. y el I d.H.D.: mil años más antiguos que el Codex [Códice] Leningradensis. Son la prueba material más antigua del texto hebreo."),
        p(h("b", { text: "Jünemann. " }), "La Septuaginta traducida al español por Wilhelm [Guillermo] Jünemann Beckschäfer (1928 d.H.D.) y adaptada por BiEx a sus palabras, para seguir el sentido mientras BiEx traduce la Antigua Voluntad.")),
      sec("diferencias", "Las diferencias",
        dl([[h("span", { class: "kp-mu kp-k1", lang: "he", text: "אבג" }), "Ortografía: la palabra es la misma y solo cambia una letra de apoyo (ו o י, que ayudan a leer las vocales). No cambia el sentido."],
          [h("span", { class: "kp-mu kp-k2", lang: "he", text: "אבג" }), "Lectura distinta: otra palabra, otra forma o un cambio de letras que puede cambiar el sentido."],
          [h("span", { class: "kp-mu kp-k3", lang: "he", text: "אבג" }), "De más: el texto tiene una palabra que el Masorético no tiene."],
          [h("span", { class: "kp-mu kp-falta", lang: "he", text: "אבג" }), "En el Masorético: la palabra falta en otro de los textos."],
          [h("span", { class: "kp-mu kp-f16", lang: "he", text: "אבג" }), "Por cotejar: dos digitalizaciones de este mismo texto no coinciden; puede ser un error moderno de copia, no del manuscrito."]])),
      sec("rollos", "Los rollos: lo que se conserva y lo que se repone", explicaRollos(D.fuentes.medida.total.q, false),
        dl([[h("span", { class: "kp-r", lang: "he", text: "[אבג]" }), "Repuesto por el editor: no se ve en el rollo."],
          [h("span", { class: "kp-traza" }), "Trazo de una letra que no se puede identificar."],
          [h("span", { class: "kp-mu kp-m-u", lang: "he", text: "אבג" }), "Letra dudosa: se ve en parte."],
          [h("span", { class: "kp-mu kp-m-c", lang: "he", text: "אבג" }), "Corregida: por el editor o por un escriba antiguo."],
          [h("i", { text: "vacat" }), "Espacio que el escriba dejó en blanco a propósito (marca un párrafo)."]])),
      sec("aparato", "El aparato crítico",
        p("El aparato crítico reúne las notas que muestran de dónde viene el texto y qué leen otros manuscritos antiguos. Cada nota conserva su notación académica y, justo debajo, explica qué significa."),
        dl([[h("b", { text: "]" }), "Separa la palabra del texto impreso (a la izquierda) de lo que leen otros manuscritos (a la derecha)."],
          [h("b", { text: "om" }), "omite: esos manuscritos no tienen la palabra."], [h("b", { text: "pr" }), "antepone: la ponen antes."], [h("b", { text: "+" }), "añade."],
          [h("b", { text: "A, B, F, ℵ…" }), "Siglas de los códices griegos: A Alexandrinus (siglo V), B Vaticanus (siglo IV), F Ambrosianus (siglo V), ℵ Sinaiticus (siglo IV)…"],
          [h("b", { text: "B*, Bᵃᵇ, mg" }), "Lo que escribió primero el copista; un corrector posterior; al margen."],
          [T("כְּתִיב"), "Lo escrito en el texto del códice."], [T("קְרֵי"), "Lo que los escribas mandan leer, anotado al margen."],
          [h("b", { text: "WLC, BHS, BHQ" }), "La transcripción de Westminster del Codex [Códice] Leningradensis y las dos ediciones impresas de Stuttgart (Biblia Hebraica Stuttgartensia y Quinta)."]])),
      sec("perícopas", "Las perícopas",
        p("Las perícopas son los párrafos que ya trae el códice: un espacio que deja abierta la línea (párrafo abierto, ", T("פְּתוּחָה"), ", marcado ", he("פ"), ") o un espacio dentro de la línea (párrafo cerrado, ", T("סְתוּמָה"), ", marcado ", he("ס"), "). Son la división más antigua del texto, anterior a los capítulos (siglo XIII d.H.D.) y a los versos numerados (siglo XVI d.H.D.). Cada una lleva el signo § y sus primeras palabras en hebreo, como se nombraban antiguamente; se pliega y se despliega con un toque.")),
      sec("numeracion", "Por qué cambia la numeración de los versos",
        p("Los capítulos y los versos se numeraron mucho después de escritos los textos, y no todas las tradiciones cortaron igual. La Biblia hebrea cuenta como verso 1 el título de muchos salmos (las Biblias en español no lo numeran); termina Joel en el capítulo 4 y Malaquías en el 3; en Éxodo 7–8 y en otros pasajes corta los versos en otro lugar. La Septuaginta numera los salmos uno menos desde el 10 hasta el 147, reordena la segunda mitad de Jeremías y los capítulos finales de Éxodo, y tiene versos que el hebreo no tiene."),
        p("Aquí cada verso va en la numeración hebrea; al lado, si difiere, se indica cómo se numera en la Septuaginta y en las Biblias en español. La línea de Jünemann se busca con la numeración española.")),
      sec("capas", "Las capas de estudio",
        p(h("b", { text: "El Nombre y los títulos de Dios. " }), "YHVH (", he("יהוה"), ") es el Nombre propio de Dios, y Yā́H (", he("יָהּ"), ") su forma abreviada (contracta), que aparece sobre todo en los cantos; ", TITULOS.map(([x], k) => [k ? (k === TITULOS.length - 1 ? " y " : ", ") : "", he(x), " (", h("i", { class: "kp-tl", text: tlHe(x, { mayuscula: true, terminoSuelto: true }) }), ")"]), " son títulos que lo describen, no nombres. En 1753 d.H.D. Jean Astruc observó que unos pasajes de Bᵉrēʾshî́ṯ [Génesis] llaman a Dios por su Nombre y otros por el título ʾĔlōhî́m: de ahí nació la hipótesis documentaria, que reparte el Pentateuco en fuentes (J, E, P y D). La capa subraya el Nombre con un trazo dorado y cada título con su propio color."),
        p(h("b", { text: "Números de Strong. " }), "El número de cada palabra en el diccionario de James Strong (1890 d.H.D.): H para el hebreo y el arameo, G para el griego. Se ocultan en la configuración."),
        p(h("b", { text: "Hapax (palabras únicas). " }), "Palabras cuyo lema (forma de diccionario) aparece una sola vez en toda la Antigua Voluntad: su sentido se deduce del contexto y de las lenguas hermanas.")),
      sec("revision", "La revisión y sus porcentajes",
        p("Cada texto se cotejó por computadora con otra digitalización independiente; cada diferencia va a una cola y se revisa una por una con evidencia (la foto del códice, el escaneo del impreso o el sentido gramatical). «Revisado uno por uno» cuenta las palabras ya decididas así; crece con cada tanda. Mientras tanto, la sección queda «En preparación»."),
        h("p", { class: "kp-ff-aviso", text: D.fuentes.aviso })));
    X.abrirModal(() => X.cajaModal(X.cabModal("Cómo leer esta página", "Textos en paralelo"), cuerpo));
    if (foco) setTimeout(() => { const s = document.getElementById("kp-gu-" + foco); const cu = s && s.closest(".m-cuerpo"); if (cu) cu.scrollTop += s.getBoundingClientRect().top - cu.getBoundingClientRect().top - 12; }, 60);
  }

  // ------------------------------------------------------------------ Fuentes y fidelidad
  function fichaFuentes(foco, lib) {
    const F = D.fuentes, M = medidaDe(lib), R = F.revision;
    const enlace = (u, t) => u ? h("a", { href: u, target: "_blank", rel: "noopener", text: t || u }) : null;
    const fila = (et, ...v) => v.some((x) => x != null && x !== "") ? h("div", { class: "kp-ff-f" }, h("dt", { text: et }), h("dd", {}, ...v)) : null;
    const med = {
      tm: () => M.tm.cotejo.map((x) => h("p", {}, x.con + ": coincide en " + pc(x.iguales) + " de las palabras · difieren " + nf(x.consonantes) + " en consonantes, " + nf(x.vocales) + " en vocales y " + nf(x.acentos) + " en acentos (todas en la cola de revisión)")),
      lxx: () => [h("p", { text: "Dos copias digitales del impreso, cotejadas palabra por palabra: " + nf(M.lxx.corregidas || 0) + " palabras corregidas o restituidas" + (M.lxx.por_cotejar ? "; " + nf(M.lxx.por_cotejar) + " por cotejar todavía con el escaneo" : "") + "." }), h("p", { text: "Brenton (1851): coincide en " + pc(M.lxx.iguales) + " de " + nf(M.lxx.cotejadas) + " palabras cotejadas; " + nf(M.lxx.sin_cotejo) + " sin cotejar con él (numeración distinta o libro sin Brenton); " + nf(M.lxx.aparato) + " entradas del aparato de Swete; análisis por la forma: " + pc(M.lxx.analizadas) + " de las palabras (" + pc(M.lxx.seguras) + " con un solo análisis)." })],
      sp: () => M.sp.palabras ? [h("p", { text: nf(M.sp.palabras) + " palabras · frente al Texto Masorético: " + nf(M.sp.iguales) + " iguales, " + nf(M.sp.ortografia) + " de ortografía, " + nf(M.sp.lectura) + " lecturas distintas, " + nf(M.sp.de_mas) + " de más y " + nf(M.sp.de_menos) + " de menos · " + nf(M.sp.nablus6) + " lecturas de Nablus 6 anotadas." })] : [h("p", { text: "Solo los cinco primeros libros." })],
      q: () => [h("p", { text: nf(M.q.palabras) + " palabras en " + nf(M.q.versos) + " versos · se ven " + pc(M.q.letras_conservadas) + " de las letras; las diferencias se calculan solo con letras conservadas: " + nf(M.q.iguales) + " iguales, " + nf(M.q.ortografia) + " de ortografía, " + nf(M.q.lectura) + " lecturas distintas, " + nf(M.q.de_mas) + " de más, " + nf(M.q.no_comparables) + " sin letras suficientes." })],
    };
    const bloque = (k) => {
      const f = F.fuentes[k];
      return h("section", { class: "kp-ff-b", id: "kp-ff-" + k },
        h("h3", { class: "kp-ff-t", text: f.nombre }),
        h("dl", { class: "kp-ff-dl" },
          fila("Manuscrito", f.testigo + (f.fecha ? " · " + f.fecha : "")),
          fila("Edición", f.edicion), fila("Digitalización", f.cadena),
          fila("Conjunto", enlace(f.url, f.conjunto), " · " + f.version),
          fila("Licencia", enlace(f.licencia_url, f.licencia)), fila("Atribución", h("span", { lang: "en", text: f.atribucion })),
          fila("Cotejo", ...(f.cotejo || []).map((x) => h("p", {}, enlace(x.url, x.nombre), " (" + x.version + ", " + x.licencia + "): " + x.nota))),
          fila("Medida" + (lib ? " en " + nombreTexto(lib) : ""), ...med[k]()),
          fila("Revisado uno por uno", pc((M.a_mano || {})[k], 2) + " de las palabras" + ((M.revisadas || {})[k] ? " (" + nf(M.revisadas[k]) + ")" : "") + " · muestra aleatoria: " + nf(R.muestra.revisadas) + " de " + nf(R.muestra.palabras) + " palabras revisadas · tasa de error: " + (R.tasa_de_error == null ? "por medir" : pc(R.tasa_de_error))),
          f.foto ? fila("Fotos", enlace(f.foto.url, f.foto.nombre), " (" + f.foto.licencia + ")") : null,
          k === "lxx" && lib && (f.escaneos || {})[lib] ? fila("Escaneo", "La página impresa p de este libro se abre en la imagen n = p + " + f.escaneos[lib].desfase + " del escaneo de Internet Archive (", enlace("https://archive.org/details/" + f.escaneos[lib].id, f.escaneos[lib].id), "). Comprobado imagen por imagen con los números de página que Internet Archive leyó en el escaneo: el desfase es el mismo en todo el volumen.") : null,
          k === "lxx" ? fila("Siglas del aparato", h("ul", { class: "kp-ff-clave" }, f.clave.map(([a, b]) => h("li", {}, h("b", { text: a }), " " + b)))) : null,
          k === "q" ? fila("Signos", h("ul", { class: "kp-ff-clave" }, Object.entries(f.mascara).map(([a, b]) => h("li", {}, h("span", { class: a === "r" ? "kp-r" : a === "." ? "" : "kp-m-" + a, lang: "he", text: a === "r" ? "[א]" : "א" }), " " + b)))) : null));
    };
    const cuerpo = h("div", { class: "kp-ff" },
      h("p", { class: "kp-ff-int", text: F.estado + " El cotejo compara cada texto con otra digitalización independiente; cada diferencia va a una cola de revisión y se decide observando el impreso o la foto. Cada texto conserva su licencia." }),
      ["tm", "lxx", "sp", "q"].map(bloque),
      h("section", { class: "kp-ff-b" }, h("h3", { class: "kp-ff-t", text: "Versificación, análisis y letras" }),
        h("p", {}, enlace(F.versificacion.url, F.versificacion.nombre), " (" + F.versificacion.version + ", " + F.versificacion.licencia + "): lleva cada verso a la numeración de la Septuaginta y de las Biblias en español."),
        h("p", { text: "Análisis de las palabras griegas por su forma: STEPBible TAGNT y TBESG (CC BY 4.0). Citas de la Nueva Voluntad: las referencias del lector de BiEx." }),
        h("p", { text: F.letras.map((x) => x.nombre + " (" + x.licencia + ")").join(" · ") })),
      h("p", { class: "kp-ff-aviso", text: F.aviso }));
    X.abrirModal(() => X.cajaModal(X.cabModal("Fuentes y fidelidad", "Textos en paralelo · versión del " + F.generado), cuerpo));
    if (typeof foco === "string") setTimeout(() => { const s = document.getElementById("kp-ff-" + foco); const cu = s && s.closest(".m-cuerpo"); if (cu) cu.scrollTop += s.getBoundingClientRect().top - cu.getBoundingClientRect().top - 12; }, 60);
  }

  // ------------------------------------------------------------------ estilo (solo para esta sección)
  // Las letras siguen los ajustes del lector: tamaño (rem y --t-verso), interlineado (--lh) y letra del texto (--f-texto, --f-griego).
  const CSS = `
:root, .kp { --kp-he: "KP Hebreo", "KP Samaritano", "KP Fenicio", "Noto Serif Hebrew", "SBL Hebrew", "Ezra SIL", serif; --kp-k1: color-mix(in srgb, var(--oro) 70%, var(--tinta)); --kp-k2: var(--oro-vivo); --kp-k3: color-mix(in srgb, #3f8f6b 80%, var(--tinta));
  --kp-t-he: calc(var(--t-verso) * 1.32); --kp-t-gr: calc(var(--t-verso) * 1.02); --kp-sn: #8cc2ff; --kp-c-v: #c9a865; --kp-c-n: #7fa7d9; --kp-c-a: #8fbf8a; --kp-c-p: #c48fd0; --kp-c-r: #d99b6c; --kp-c-c: #9d968a; --kp-c-t: #b9b19f; --kp-c-d: #6cc0c0; }
:root[data-theme="light"], :root[data-theme="light"] .kp { --kp-sn: #1d5fb8; --kp-c-v: #8c6a1f; --kp-c-n: #2f5d97; --kp-c-a: #3c7a37; --kp-c-p: #7a3d88; --kp-c-r: #9a5524; --kp-c-c: #6f665a; --kp-c-t: #6f665a; --kp-c-d: #1f7676; }
:root:is([data-dal="rv"], [data-dal="az"]):not([data-theme="light"]) { --kp-c-v: #eedd88; --kp-c-n: #77aadd; --kp-c-a: #44bb99; --kp-c-p: #ee8866; --kp-c-r: #bbcc33; --kp-c-c: #99ddff; --kp-c-t: #dddddd; --kp-c-d: #ffaabb; }
:root:is([data-dal="rv"], [data-dal="az"])[data-theme="light"] { --kp-c-v: #8c6a00; --kp-c-n: #1c5394; --kp-c-a: #007755; --kp-c-p: #a84222; --kp-c-r: #667300; --kp-c-c: #2b6d8a; --kp-c-t: #5c564c; --kp-c-d: #9a3355; }
.kp .kp-he, .kp [lang="he"], .kp-ficha-c .kp-he, .kp-ff .kp-he, .kp-gu .kp-he, .m-tit .kp-he, .kp-conf .kp-he, .kp-palabras [lang="he"] { font-family: var(--kp-he); }
.kp-tl { font-family: var(--f-texto); font-style: italic; }
.kp-term .kp-he { font-size: 1.08em; }
.kp-cab { text-align: center; margin: 6px auto 22px; max-width: 760px; }
.kp-h1 { font-family: var(--f-display); font-weight: 400; font-size: min(clamp(2rem, 1.4rem + 2.6vw, 3.1rem), 10.5vw); line-height: 1.1; margin: 6px 0 10px; overflow-wrap: anywhere; }
.kp-h1 .kp-he { font-size: .92em; } .kp-h1-c { color: var(--oro); }
.kp-lead { color: var(--tinta-2); font-size: 1.08rem; line-height: calc(1.55 * var(--lh)); margin: 0 auto 18px; max-width: 680px; }
.kp-cifras { list-style: none; padding: 0; margin: 0 auto; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1px; background: var(--linea-2); border: 1px solid var(--linea-2); border-radius: var(--radio); overflow: hidden; max-width: 720px; }
.kp-cifras li { background: var(--hoja); padding: 14px 8px; display: grid; gap: 4px; }
.kp-cifras b { font: 400 1.5rem/1 var(--f-display); color: var(--oro); } .kp-cifras span { font: .78rem/1.3 var(--f-ui); color: var(--tenue); }
.kp-guia-l { margin: 16px 0 0; }
.kp-estado { max-width: 900px; margin: 0 auto 26px; border: 1px solid color-mix(in srgb, var(--oro) 40%, transparent); border-radius: var(--radio); background: var(--hoja); padding: 18px clamp(12px, 4vw, 20px); min-width: 0; }
.kp-estado-cab { display: flex; gap: 12px; align-items: baseline; flex-wrap: wrap; margin-bottom: 12px; } .kp-estado-cab p { margin: 0; flex: 1 1 260px; color: var(--tinta-2); font-size: .95rem; line-height: 1.45; }
.kp-banda-sello { font: 600 .72rem/1 var(--f-ui); letter-spacing: .1em; text-transform: uppercase; color: var(--sobre-oro); background: var(--oro); padding: 6px 10px; border-radius: 999px; white-space: nowrap; }
.kp-estado-rej { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 24px; }
.kp-estado-f { display: grid; gap: 5px; min-width: 0; align-content: start; } .kp-estado-n { font: 400 1.12rem/1.2 var(--f-display); }
.kp-estado-l { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 10px; font: .8rem/1.3 var(--f-ui); color: var(--tenue); min-width: 0; } .kp-estado-l > span { min-width: 0; overflow-wrap: anywhere; } .kp-estado-l em { font-style: normal; color: var(--tinta); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.kp-estado-ex, .kp-rollos-ex p { font: .8rem/1.5 var(--f-ui); color: var(--tinta-2); margin: 4px 0 0; overflow-wrap: anywhere; min-width: 0; }
.kp-bar { display: block; height: 6px; border-radius: 99px; background: var(--linea-2); overflow: hidden; } .kp-bar i { display: block; height: 100%; background: var(--oro); transform-origin: left center; border-radius: inherit; }
.kp-bar-q i { background: color-mix(in srgb, var(--oro) 55%, var(--tenue)); } .kp-bar-mano i { background: #3f8f6b; } .kp-bar-vacia { background: repeating-linear-gradient(90deg, var(--linea-2) 0 6px, transparent 6px 10px); }
.kp-estado-pie { font: .82rem/1.45 var(--f-ui); color: var(--tenue); margin: 14px 0 12px; } .kp-estado-pie code { font-size: .78rem; }
.kp-btn, .kp-banda-b { display: inline-flex; align-items: center; gap: 8px; font: 500 .86rem/1 var(--f-ui); color: var(--tinta); background: var(--hoja-2); border: 1px solid var(--linea); border-radius: 999px; padding: 9px 14px; cursor: pointer; }
.kp-btn-s { padding: 7px 12px; font-size: .8rem; }
.kp-btn svg, .kp-banda-b svg, .kp-i svg, .kp-ins svg { width: 18px; height: 18px; color: var(--oro); flex: none; }
.kp-canon { max-width: 1180px; margin: 26px auto 0; } .kp-canon-t { font: 400 1.35rem/1.3 var(--f-display); text-align: center; margin: 0 0 14px; } .kp-canon-t .kp-he { font-size: 1.1em; }
.kp-libros { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 16px; }
.kp-libro { background: var(--hoja); border: 1px solid var(--linea-2); border-radius: var(--radio); padding: 18px 18px 16px; min-width: 0; }
.kp-libro-t { font: 400 1.3rem/1.25 var(--f-display); margin: 0; overflow-wrap: anywhere; } .kp-libro-s { margin: 2px 0 12px; font: .8rem/1.35 var(--f-ui); color: var(--tenue); }
.kp-caps { display: grid; grid-template-columns: repeat(auto-fill, minmax(38px, 1fr)); gap: 6px; }
.kp-capn { position: relative; display: grid; place-items: center; height: 38px; border-radius: 10px; border: 1px solid var(--linea-2); text-decoration: none; color: var(--tinta); font: 500 .9rem/1 var(--f-ui); font-variant-numeric: tabular-nums; }
.kp-capn:hover, .kp-capn:focus-visible { border-color: var(--oro); color: var(--oro); }
.kp-capn-q::after, .kp-punto { content: ""; position: absolute; top: 5px; right: 5px; width: 5px; height: 5px; border-radius: 50%; background: var(--oro); }
.kp-nota { position: relative; text-align: center; font: .8rem/1.4 var(--f-ui); color: var(--tenue); margin: 14px 0; } .kp-nota .kp-punto { position: static; display: inline-block; margin: 0 6px 1px 0; vertical-align: middle; }
.kp-pie { max-width: 900px; margin: 34px auto 10px; text-align: center; font: .74rem/1.5 var(--f-ui); color: var(--tenue); } .kp-pie p { margin: 4px 0; }
.kp-nota-jnm { max-width: 900px; margin: 18px auto 0; }
.kp-cita-jnm { max-width: 900px; margin: 18px auto 0; text-align: center; font: .76rem/1.5 var(--f-ui); color: var(--tenue); }
.kp-cab-cap { margin-bottom: 14px; } .kp-volver { text-decoration: none; }
.kp-nav { display: grid; grid-template-columns: 40px minmax(0, 15rem) minmax(0, 11rem) 40px; justify-content: center; align-items: center; gap: 8px; }
.kp-sel { font: 500 .92rem/1.2 var(--f-ui); color: var(--tinta); background: var(--hoja); border: 1px solid var(--linea); border-radius: 10px; padding: 8px 10px; max-width: 100%; min-width: 0; }
/* la letra «Para dislexia» es más alta que el renglón y la caja del nombre la cortaba arriba y abajo: margen por dentro, sin mover nada (como en el filtro) */
.kp-sel .mm-tx { padding-block: .35em; margin-block: -.35em; }
.kp-flecha { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--linea); color: var(--tinta); }
.kp-flecha svg { width: 20px; height: 20px; } .kp-flecha-no { opacity: .3; }
.kp-banda { display: flex; align-items: center; justify-content: center; gap: 10px 14px; flex-wrap: wrap; max-width: 1180px; margin: 0 auto 14px; padding: 10px 14px; border-radius: var(--radio); background: color-mix(in srgb, var(--oro) 8%, var(--hoja)); border: 1px solid color-mix(in srgb, var(--oro) 30%, transparent); }
.kp-banda-t { font: .84rem/1.4 var(--f-ui); color: var(--tinta-2); text-align: center; } .kp-banda-b { padding: 7px 12px; font-size: .8rem; }
.kp-herr { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px 16px; max-width: 1240px; margin: 0 auto 10px; }
.kp-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; } .kp-herr-d { display: flex; flex-wrap: wrap; gap: 6px; }
.kp-chip { font: 500 .8rem/1 var(--f-ui); color: var(--tinta-2); background: transparent; border: 1px solid var(--linea); border-radius: 999px; padding: 8px 12px; cursor: pointer; }
.kp-chip[aria-pressed="true"] { background: var(--oro); color: var(--sobre-oro); border-color: var(--oro); }
.kp-grupo { display: grid; gap: 6px; margin: 0 0 14px; } .kp-grupo-t { font: .78rem/1.2 var(--f-ui); color: var(--tenue); letter-spacing: .02em; } .kp-grupo-n { font: .74rem/1.4 var(--f-ui); color: var(--tenue); }
.kp-fichas { display: inline-flex; flex-wrap: wrap; border: 1px solid var(--linea); border-radius: 14px; overflow: hidden; justify-self: start; }
.kp-ficha { font: 500 .8rem/1 var(--f-ui); color: var(--tinta-2); background: transparent; border: 0; padding: 9px 12px; cursor: pointer; }
.kp-ficha + .kp-ficha { border-left: 1px solid var(--linea); } .kp-ficha[aria-checked="true"] { background: var(--oro); color: var(--sobre-oro); }
.kp-conf section { border-bottom: 1px solid var(--linea-2); padding: 4px 0 8px; margin-bottom: 10px; }
.kp-capa { display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 8px; align-items: start; margin: 0 0 10px; cursor: pointer; } .kp-capa input { margin: 3px 0 0; accent-color: var(--oro); width: 18px; height: 18px; }
.kp-capa span { display: grid; gap: 2px; } .kp-capa b { font: 500 .9rem/1.3 var(--f-ui); } .kp-capa small { font: .76rem/1.45 var(--f-ui); color: var(--tenue); }
.kp-conf-n { font: .78rem/1.45 var(--f-ui); color: var(--tenue); margin: 4px 0 0; } .kp-conf-pie { text-align: right; }
.kp-ley-d { max-width: 1240px; margin: 0 auto 12px; } .kp-ley-d > summary { cursor: pointer; font: .8rem/1.4 var(--f-ui); color: var(--tenue); text-align: center; list-style-position: inside; }
.kp-ley { list-style: none; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 16px; padding: 0; margin: 8px auto 4px; font: .78rem/1.3 var(--f-ui); color: var(--tenue); }
.kp-ley li { display: inline-flex; align-items: center; gap: 6px; } .kp-mu { font-family: var(--kp-he); font-size: 1rem; color: var(--tinta); }
.kp-tabla { max-width: 1240px; margin: 0 auto; border-top: 1px solid var(--linea-2); }
.kp-per { border-bottom: 1px solid var(--linea-2); }
.kp-per-b { width: 100%; display: flex; align-items: center; flex-wrap: wrap; gap: 4px 12px; padding: 12px 8px; background: none; border: 0; color: var(--tinta); cursor: pointer; text-align: left; }
.kp-per-par { font: 400 1.3rem/1 var(--f-display); color: var(--oro); } .kp-per-r { font: 600 .82rem/1.2 var(--f-ui); color: var(--tinta-2); letter-spacing: .02em; }
.kp-per-inc { font-size: 1.12rem; color: var(--tinta); } .kp-per-tipo { font: .74rem/1.2 var(--f-ui); color: var(--tenue); } .kp-per-m { font-size: .95rem; color: var(--oro); }
.kp-per-fl { margin-left: auto; width: 20px; height: 20px; color: var(--tenue); transition: transform .2s; } .kp-per-fl svg { width: 20px; height: 20px; }
.kp-per-b[aria-expanded="false"] .kp-per-fl { transform: rotate(-90deg); }
html[data-mov="no"] .kp-per-fl { transition: none; }
.kp-fila { border-top: 1px solid var(--linea-2); content-visibility: auto; contain-intrinsic-size: auto 200px; position: relative; }
.kp-fila.cv-vis, .kp-fila-cab { content-visibility: visible; }
.kp-fila-cab { border-top: 0; }
.kp-fv { display: grid; grid-template-columns: 46px repeat(var(--kp-n, 4), minmax(0, 1fr)); gap: 0 18px; padding: 14px 6px 6px; align-items: start; }
.kp-colcab { display: grid; gap: 2px; justify-items: center; text-align: center; position: relative; padding-right: 22px; padding-left: 22px; }
.kp-colcab b { font: 400 1.08rem/1.2 var(--f-display); } .kp-colcab small { font: .74rem/1.2 var(--f-ui); color: var(--tenue); }
.kp-i { position: absolute; top: -2px; right: 0; width: 26px; height: 26px; display: grid; place-items: center; border: 0; background: none; padding: 0; cursor: pointer; opacity: .75; }
.kp-num { display: grid; gap: 8px; justify-items: center; font: 500 .9rem/1 var(--f-ui); color: var(--oro); }
.kp-numv { color: var(--oro); text-decoration: none; font: 400 1.25rem/1 var(--f-display); }
.kp-c { min-width: 0; overflow-wrap: anywhere; unicode-bidi: isolate; }
.kp-txtc[lang="he"] { font-family: var(--kp-he); font-size: var(--kp-t-he); line-height: calc(1.85 * var(--lh)); text-align: right; }
.kp-txtc[lang="grc"] { font-family: var(--f-griego); font-size: var(--kp-t-gr); line-height: calc(1.75 * var(--lh)); }
.kp-con-strong .kp-txtc[lang="he"] { line-height: calc(2.45 * var(--lh)); } .kp-con-strong .kp-txtc[lang="grc"] { line-height: calc(2.5 * var(--lh)); }
.kp-txt { display: block; } .kp-txt:focus-visible { outline: 2px solid var(--oro); outline-offset: 4px; border-radius: 6px; }
.kp-w { position: relative; cursor: pointer; border-radius: 4px; }
.kp-w:hover { background: color-mix(in srgb, var(--oro) 12%, transparent); }
ruby.kp-w { ruby-position: over; ruby-align: center; white-space: nowrap; }
.kp-w > rt { font: 500 .44em/1.1 var(--f-ui); color: var(--tenue); letter-spacing: .02em; direction: ltr; unicode-bidi: isolate; padding: 0 .25em; user-select: none; -webkit-user-select: none; pointer-events: none; }
.kp-w > rt::after { content: attr(data-s); color: var(--kp-sn); }
.kp-capv:not(.kp-con-strong):not(.kp-con-morf) .kp-w > rt { display: none; } .kp-capv:not(.kp-con-strong) .kp-w > rt::after { content: none; }
html.kp-selec body { -webkit-user-select: none; user-select: none; }
html.kp-selec .kp-selact, html.kp-selec .kp-selact :not(rt) { -webkit-user-select: text; user-select: text; }
.kp-c-sp .kp-w, .kp-c-q .kp-w { letter-spacing: .01em; }
.kp-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.kp-par { font-size: .7em; color: var(--tenue); vertical-align: .15em; }
.kp-qere { color: var(--tinta-2); } .kp-qere-et { font: italic .5em/1 var(--f-texto); color: var(--tenue); vertical-align: .55em; }
.kp-ketiv { color: var(--tinta); }
.kp-vacio { font: .78rem/1.4 var(--f-ui); color: var(--tenue); display: block; text-align: center; direction: ltr; }
.kp-vacio-q { font-size: 1.4rem; line-height: 1; opacity: .5; } .kp-vacio-in { font: italic .86rem/1.4 var(--f-ui); color: var(--tenue); }
.kp-bl { display: block; } .kp-bl + .kp-bl { margin-top: 8px; } .kp-bl-r { display: block; font: .7rem/1.3 var(--f-ui); color: var(--oro); letter-spacing: .02em; }
.kp-bl-ver { font: .82rem/1.4 var(--f-ui); color: var(--tenue); } .kp-bl-mas { border-left: 2px solid var(--kp-k3); padding-left: 8px; } .kp-bl-br, .kp-bl-falta { border-left: 2px dashed var(--linea); padding-left: 8px; }
.kp-lag { color: var(--tenue); font-style: italic; }
.kp-rollo { display: block; } .kp-rollo + .kp-rollo { margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--linea-2); }
.kp-rollo-r { display: block; text-align: left; font: .7rem/1.35 var(--f-ui); color: var(--tenue); unicode-bidi: isolate; } .kp-rollo-r b { color: var(--oro); font-weight: 600; }
.kp-sig sup { font-size: .72em; line-height: 0; }
.kp-r { opacity: .42; } .kp-rec-ocu .kp-r { opacity: .5; } .kp-oculto { display: none; }
.kp-traza { display: inline-block; width: .36em; height: .36em; border: 1.5px dotted currentColor; border-radius: 50%; margin: 0 .08em; vertical-align: .1em; opacity: .7; }
.kp-m-u { text-decoration: underline dotted; text-underline-offset: .35em; } .kp-m-m { opacity: .45; } .kp-m-x { text-decoration: line-through; opacity: .75; }
.kp-m-c, .kp-m-a { color: var(--tinta-2); text-decoration: underline; text-decoration-style: double; text-underline-offset: .35em; }
.kp-vacat { font: italic .78rem/1 var(--f-ui); color: var(--tenue); unicode-bidi: isolate; }
.kp-paleo { font-family: "KP Fenicio", var(--kp-he); }
.kp-capv.kp-dif-lec .kp-k2, .kp-capv.kp-dif-tod .kp-k2 { background: color-mix(in srgb, var(--kp-k2) 24%, transparent); box-shadow: inset 0 -2px 0 var(--kp-k2); border-radius: 3px; }
.kp-capv.kp-dif-lec .kp-k3, .kp-capv.kp-dif-tod .kp-k3 { box-shadow: inset 0 0 0 1px var(--kp-k3); border-radius: 4px; color: var(--kp-k3); }
.kp-capv.kp-dif-tod .kp-k1 { box-shadow: inset 0 -1.5px 0 var(--kp-k1); }
.kp-capv:not(.kp-dif-nin) .kp-c-tm .kp-falta { text-decoration: underline dashed var(--kp-k3); text-underline-offset: .4em; text-decoration-thickness: 1.5px; }
.kp-ley .kp-k1, .kp-gu .kp-k1 { box-shadow: inset 0 -1.5px 0 var(--kp-k1); } .kp-ley .kp-k2, .kp-gu .kp-k2 { background: color-mix(in srgb, var(--kp-k2) 24%, transparent); box-shadow: inset 0 -2px 0 var(--kp-k2); }
.kp-ley .kp-k3, .kp-gu .kp-k3 { box-shadow: inset 0 0 0 1px var(--kp-k3); color: var(--kp-k3); border-radius: 4px; }
.kp-ley .kp-falta, .kp-gu .kp-falta { text-decoration: underline dashed var(--kp-k3); text-underline-offset: .4em; } .kp-ley .kp-r { opacity: .42; }
.kp-capv.kp-cot-si .kp-f16, .kp-ley .kp-f16, .kp-gu .kp-f16 { text-decoration: underline dotted color-mix(in srgb, var(--tenue) 80%, transparent); text-underline-offset: .32em; text-decoration-thickness: 1.5px; }
.kp-capv.kp-cot-si .kp-rev, .kp-ley .kp-rev { text-decoration: underline solid color-mix(in srgb, #3f8f6b 70%, transparent); text-underline-offset: .32em; text-decoration-thickness: 1.5px; }
.kp-n6 { text-decoration: overline dotted color-mix(in srgb, var(--tenue) 70%, transparent); }
.kp-capa-hapax .kp-hapax { text-decoration: underline wavy color-mix(in srgb, var(--rara, #3568d4) 70%, transparent); text-underline-offset: .4em; }
.kp-capa-letras .kp-esp { color: var(--oro-vivo); }
.kp-capa-nombres .kp-dios { border-radius: 4px; box-shadow: inset 0 -2px 0 var(--kp-d, var(--oro)); }
.kp-capa-nombres .kp-nombre { box-shadow: inset 0 -3px 0 var(--kp-d); background: color-mix(in srgb, var(--oro) 12%, transparent); }
.kp-capa-nombres .kp-titulo { box-shadow: inset 0 -1.5px 0 var(--kp-d); }
.kp-nl-t { color: var(--tenue); font-weight: 400; }
.kp-h1-he { margin: 2px 0 0; font-size: 1.05rem; color: var(--tenue); }
.kp-dios-yhvh { --kp-d: #d4a640; } .kp-dios-yah { --kp-d: #d4a640; } .kp-dios-elohim { --kp-d: #6f9fd8; } .kp-dios-el { --kp-d: #5fb3a5; } .kp-dios-shadday { --kp-d: #c07ad0; } .kp-dios-adonay { --kp-d: #d98a5c; } .kp-dios-elyon { --kp-d: #8fbf8a; }
.kp-es { margin: 0 6px 4px 52px; padding: 6px 12px; border-left: 2px solid var(--linea); font-family: var(--f-texto); font-size: var(--t-verso); line-height: calc(1.6 * var(--lh)); color: var(--tinta-2); }
.kp-es-et { display: inline-block; font: 600 .66rem/1 var(--f-ui); letter-spacing: .06em; text-transform: uppercase; color: var(--tenue); margin-right: 8px; vertical-align: .12em; }
.kp-vpie { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; padding: 0 6px 12px 52px; }
.kp-vb { display: inline-flex; align-items: center; gap: 6px; border: 1px solid var(--linea); background: transparent; color: var(--tenue); border-radius: 999px; padding: 5px 10px; font: .74rem/1 var(--f-ui); cursor: pointer; }
.kp-vb b { font-weight: 600; color: var(--tinta-2); } .kp-vb[aria-expanded="true"] { border-color: var(--oro); color: var(--oro); }
.kp-ins { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 4px; font: .74rem/1.4 var(--f-ui); color: var(--tinta-2); background: var(--hoja-2); border: 1px solid var(--linea-2); border-radius: 10px; padding: 4px 9px; }
.kp-ins svg { width: 15px; height: 15px; } button.kp-ins { cursor: pointer; } .kp-ins a { color: var(--oro); }
.kp-palv { padding: 0 6px 14px 52px; } .kp-pal-g + .kp-pal-g { margin-top: 10px; } .kp-pal-t { font: 600 .76rem/1.3 var(--f-ui); color: var(--oro); margin: 0 0 6px; }
.kp-palabras { padding-left: 0; } .kp-pal .g[lang="he"] { font-size: 1.3rem; } .kp-pal .kp-pal-s { font: .72rem/1.3 var(--f-ui); color: var(--tenue); direction: ltr; }
.kp-ap { padding: 2px 6px 16px 52px; }
.kp-ap-guia { margin: 0 0 6px; }
.kp-ap-b { margin: 8px 0 0; } .kp-ap-t { font: 600 .82rem/1.3 var(--f-ui); letter-spacing: .03em; color: var(--oro); margin: 10px 0 4px; }
.kp-ap-l { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; font: .86rem/1.5 var(--f-ui); color: var(--tinta-2); }
.kp-ap-e { display: grid; gap: 3px; } .kp-ap-llano { font: .82rem/1.5 var(--f-ui); color: var(--tenue); padding-left: 10px; border-left: 2px solid var(--linea-2); } .kp-ap-ll-t { color: var(--tinta-2); font-weight: 500; }
.kp-ap-cat { display: inline-block; font: 600 .68rem/1.2 var(--f-ui); color: var(--tenue); background: var(--hoja-2); border: 1px solid var(--linea-2); border-radius: 6px; padding: 3px 6px; margin-right: 6px; vertical-align: .08em; }
.kp-ap-cat-rev { color: #3f8f6b; border-color: color-mix(in srgb, #3f8f6b 50%, transparent); }
.kp-ap-w { font-family: var(--kp-he); font-size: 1.08rem; } .kp-ap-l [lang="grc"] { font-family: var(--f-griego); font-size: .95rem; }
.kp-ap-nota { font: .84rem/1.45 var(--f-ui); color: var(--tenue); margin: 8px 0 0; }
.kp-fila::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: color-mix(in srgb, var(--oro) 12%, transparent); opacity: 0; }
.kp-foco::before { animation: kp-foco 2.4s ease-out both; }
html[data-mov="no"] .kp-foco::before { animation: none; opacity: 0; }
@keyframes kp-foco { 0% { opacity: 1; } 100% { opacity: 0; } }
.kp-ficha-c { display: grid; gap: 4px; } .kp-ficha-w { font-size: 1.5rem; } .kp-ficha-tit [lang="grc"] { font-family: var(--f-griego); }
.kp-fs { padding: 12px 0; border-bottom: 1px solid var(--linea-2); } .kp-fs:last-child { border-bottom: 0; }
.kp-fs-t { font: 600 .82rem/1.3 var(--f-ui); letter-spacing: .03em; color: var(--oro); margin: 0 0 8px; }
.kp-fs p { margin: 4px 0; line-height: 1.5; } .kp-fs-lema .kp-he { font-size: 1.6rem; } .kp-fs-lema small { font: .8rem/1 var(--f-ui); color: var(--tenue); } .kp-gr { font-family: var(--f-griego); font-size: 1.3rem; }
.kp-fs-et { color: var(--tenue); font: .82rem/1.4 var(--f-ui); } .kp-fs-morf, .kp-fs-base, .kp-fs-tl { font: .9rem/1.5 var(--f-ui); } .kp-fs-nota2 { color: var(--tenue); font: .74rem/1 var(--f-ui); }
.kp-fs-pend { font-style: italic; color: var(--tinta-2); } .kp-fs-base { color: var(--tinta-2); font-size: .84rem; } .kp-fs-cred { font: .72rem/1.45 var(--f-ui); color: var(--tenue); }
.kp-fs-nota { font: .84rem/1.5 var(--f-ui); color: var(--tinta-2); } .kp-fs-heq .kp-he { font-size: 1.2rem; }
.kp-ff, .kp-gu { display: grid; gap: 6px; } .kp-ff-int { color: var(--tinta-2); line-height: 1.5; margin: 0 0 6px; }
.kp-ff-b, .kp-gu-b { border-top: 1px solid var(--linea-2); padding-top: 12px; } .kp-ff-t { font: 400 1.25rem/1.2 var(--f-display); margin: 0 0 8px; }
.kp-gu p { margin: 0 0 8px; line-height: calc(1.55 * var(--lh)); color: var(--tinta-2); }
.kp-gu-dl { display: grid; grid-template-columns: minmax(3.4rem, auto) minmax(0, 1fr); gap: 8px 12px; margin: 6px 0 4px; align-items: baseline; } .kp-gu-dl dt { text-align: center; } .kp-gu-dl dd { margin: 0; font: .88rem/1.5 var(--f-ui); color: var(--tinta-2); }
.kp-ff-dl { margin: 0; display: grid; gap: 8px; } .kp-ff-f { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 10px; }
.kp-ff-f dt { font: .78rem/1.45 var(--f-ui); color: var(--tenue); } .kp-ff-f dd { margin: 0; font: .86rem/1.5 var(--f-ui); color: var(--tinta-2); overflow-wrap: anywhere; } .kp-ff-f dd p { margin: 0 0 4px; }
.kp-ff-clave { list-style: none; padding: 0; margin: 0; display: grid; gap: 3px; } .kp-ff-clave b { display: inline-block; min-width: 2.4em; color: var(--tinta); }
.kp-ff-aviso { font: .76rem/1.5 var(--f-ui); color: var(--tenue); border-top: 1px solid var(--linea-2); padding-top: 12px; }
@media (max-width: 1023px) {
  .kp-fila-cab { display: none; }
  .kp-fv { grid-template-columns: 44px minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: "n tm lxx" "n sp lxx" "n q lxx"; gap: 10px 16px; }
  .kp-fv > .kp-num { grid-area: n; } .kp-fv > .kp-c-tm { grid-area: tm; } .kp-fv > .kp-c-sp { grid-area: sp; } .kp-fv > .kp-c-q { grid-area: q; } .kp-fv > .kp-c-lxx { grid-area: lxx; }
  .kp-c::before { content: attr(data-et); display: block; font: 600 .72rem/1.3 var(--f-ui); letter-spacing: .03em; color: var(--tenue); text-align: left; margin-bottom: 2px; user-select: none; -webkit-user-select: none; }
  .kp-c-vacia { display: none; }
  .kp-estado-rej { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 759px) {
  .kp-fv { grid-template-columns: 34px minmax(0, 1fr); grid-template-areas: "n tm" "n sp" "n q" "n lxx"; gap: 10px 8px; padding: 12px 2px 6px; }
  .kp-ap, .kp-palv, .kp-vpie { padding-left: 38px; } .kp-es { margin-left: 38px; padding: 6px 8px; }
  .kp-cifras { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .kp-ff-f { grid-template-columns: minmax(0, 1fr); gap: 2px; }
  .kp-nav { grid-template-columns: 40px minmax(0, 1fr) minmax(0, .8fr) 40px; gap: 6px; }
  .kp-herr { justify-content: center; } .kp-herr-d { justify-content: center; }
  .kp-per-b { padding: 12px 4px; }
}

/* ---------------------------------------------------------------- K2 (BiEx, 30-nov-2026): serenidad, color de cada texto e interlineal */
.kp { --kp-sn: #8cc2ff; --kp-dh-J: #e0716c; --kp-dh-E: #6b9ee6; --kp-dh-P: #4fb58f; --kp-dh-R: #b88ad9; --kp-dh-D: #d9a24a; --kp-dh-O: #a3a7ab; }
:root[data-theme="light"] .kp { --kp-sn: #1d5fb8; --kp-dh-J: #a8322d; --kp-dh-E: #2a5ea8; --kp-dh-P: #1e7a57; --kp-dh-R: #6f3d9a; --kp-dh-D: #8f5f0f; --kp-dh-O: #5d6266; }
.kp-c-tm, .kp-cinco-i.kp-tx-tm { --kp-x: var(--kp-x-tm); } .kp-c-lxx { --kp-x: var(--kp-x-lxx); } .kp-c-sp { --kp-x: var(--kp-x-sp); } .kp-c-q { --kp-x: var(--kp-x-q); }
.kp-fv > .kp-c-tm, .kp-fv > .kp-c-sp, .kp-fv > .kp-c-q { border-right: 3px solid color-mix(in srgb, var(--kp-x) 60%, transparent); padding-right: 10px; }
.kp-fv > .kp-c-lxx { border-left: 3px solid color-mix(in srgb, var(--kp-x) 60%, transparent); padding-left: 10px; }
.kp-fv > .kp-colcab { border: 0; padding-left: 22px; padding-right: 22px; }
.kp-colcab b { display: inline-flex; align-items: center; gap: 8px; } .kp-colcab b::before { content: ""; width: 10px; height: 10px; border-radius: 50%; background: var(--kp-x); flex: none; }
.kp-colcab { border-bottom: 2px solid color-mix(in srgb, var(--kp-x) 55%, transparent) !important; padding-bottom: 8px; }
.kp-es { border-left-color: color-mix(in srgb, var(--kp-x-es) 70%, transparent); border-left-width: 3px; }
.kp-es-et { color: var(--kp-x-es); }
.kp-herr { display: grid; justify-items: center; gap: 10px; }
.kp-herr .kp-elige { margin: 0; }
.kp-herr-d { justify-content: center; }
.kp-sw[aria-pressed="true"] { border-color: var(--oro); background: color-mix(in srgb, var(--oro) 16%, var(--hoja-2)); }
.kp-aviso-tx { display: flex; align-items: center; justify-content: center; gap: 8px; max-width: 760px; margin: 0 auto 10px; padding: 8px 12px; border-radius: 12px; border: 1px dashed color-mix(in srgb, var(--oro) 45%, var(--linea-2)); font: .82rem/1.45 var(--f-ui); color: var(--tinta-2); text-align: center; }
.kp-aviso-tx svg { width: 18px; height: 18px; color: var(--oro); flex: none; }
.kp-bosq { max-width: 1240px; margin: 0 auto 12px; display: grid; gap: 6px; justify-items: center; }
.kp-bosq-t { font: 500 .66rem/1.2 var(--f-ui); letter-spacing: .14em; text-transform: uppercase; color: var(--oro); }
.kp-bosq-l { display: flex; flex-wrap: wrap; gap: 4px; width: 100%; }
.kp-bosq-b { flex: 1 1 52px; min-width: 52px; display: grid; gap: 1px; justify-items: center; padding: 6px 4px; border-radius: 10px; border: 1px solid var(--linea-2); background: var(--hoja); color: var(--tinta-2); cursor: pointer; }
.kp-bosq-b b { font: 400 .95rem/1 var(--f-display); color: var(--oro); } .kp-bosq-b small { font: 500 .68rem/1.2 var(--f-ui); color: var(--tenue); }
.kp-bosq-b[aria-current="true"] { border-color: color-mix(in srgb, var(--oro) 60%, var(--linea-2)); background: color-mix(in srgb, var(--oro) 10%, var(--hoja)); }
.kp-bosq-b:focus-visible { outline: 2px solid var(--oro-vivo); outline-offset: 2px; }
.kp-per-par { font-size: 1.05rem; min-width: 2.2em; }
.kp-enf .kp-per-b[aria-expanded="false"] { opacity: .78; }
.kp-con-morf .kp-txtc[lang="he"] { line-height: calc(3.2 * var(--lh)); } .kp-con-morf .kp-txtc[lang="grc"] { line-height: calc(3.2 * var(--lh)); }
.kp-con-morf .kp-w > rt[data-m]::before { content: attr(data-m); display: block; margin: 0 auto 1px; width: max-content; padding: 0 .3em; border-radius: 3px; font-weight: 600; color: var(--kp-mc, var(--tenue)); background: color-mix(in srgb, var(--kp-mc, var(--tenue)) 15%, transparent); }
.kp-pos-V { --kp-mc: var(--kp-c-v); } .kp-pos-N { --kp-mc: var(--kp-c-n); } .kp-pos-A { --kp-mc: var(--kp-c-a); } .kp-pos-P { --kp-mc: var(--kp-c-p); }
.kp-pos-R { --kp-mc: var(--kp-c-r); } .kp-pos-C { --kp-mc: var(--kp-c-c); } .kp-pos-T { --kp-mc: var(--kp-c-t); } .kp-pos-D { --kp-mc: var(--kp-c-d); }
.kp-ley .kp-mt { font: 600 .74rem/1.4 var(--f-ui); padding: 0 .4em; border-radius: 4px; color: var(--kp-mc); background: color-mix(in srgb, var(--kp-mc) 15%, transparent); }
.kp-ley .kp-sn-m { font: 600 .74rem/1.4 var(--f-ui); color: var(--kp-sn); }
.kp-ley-morf { margin-top: 8px; }
.kp-dh-J { --kp-dh: var(--kp-dh-J); } .kp-dh-E { --kp-dh: var(--kp-dh-E); } .kp-dh-P { --kp-dh: var(--kp-dh-P); } .kp-dh-R { --kp-dh: var(--kp-dh-R); }
.kp-dh-Dtr1, .kp-dh-Dtr2, .kp-dh-Dtn { --kp-dh: var(--kp-dh-D); } .kp-dh-Otro { --kp-dh: var(--kp-dh-O); }
.kp-con-dh .kp-c-tm .kp-w[class*="kp-dh-"] { background: color-mix(in srgb, var(--kp-dh) 17%, transparent); box-shadow: inset 0 -2px 0 color-mix(in srgb, var(--kp-dh) 70%, transparent); }
.kp-dh-v { display: grid; gap: 3px; justify-items: center; }
.kp-dh-ins { display: inline-grid; place-items: center; min-width: 1.9em; padding: 1px 4px; border-radius: 6px; font: 700 .64rem/1.3 var(--f-ui); letter-spacing: .02em; color: var(--tinta); background: color-mix(in srgb, var(--kp-dh) 24%, var(--hoja)); border: 1px solid color-mix(in srgb, var(--kp-dh) 70%, transparent); }
.kp-es-dh { border-left-color: var(--kp-dh) !important; }
.kp-es-mixto { border-left: 3px solid transparent !important; border-image: linear-gradient(var(--kp-dh-a) 50%, var(--kp-dh-b) 50%) 1; }
.kp-es-mixto-et { font: 600 .66rem/1 var(--f-ui); letter-spacing: .04em; color: var(--tenue); margin-right: 6px; }
.kp-es-dh.kp-dh-E { font-style: italic; } .kp-es-dh.kp-dh-P { font-variant: small-caps; letter-spacing: .01em; }
.kp-es-dh.kp-dh-R { text-decoration: underline dotted color-mix(in srgb, var(--kp-dh) 70%, transparent); text-underline-offset: .3em; }
.kp-es-dh.kp-dh-Dtr1, .kp-es-dh.kp-dh-Dtr2, .kp-es-dh.kp-dh-Dtn { font-weight: 600; }
.kp-dh-ley { display: grid; justify-items: center; gap: 6px; margin-top: 10px; } .kp-dh-ley b { font: 600 .8rem/1.2 var(--f-ui); color: var(--tinta-2); }
.kp-dh-nota { max-width: 640px; margin: 10px auto 0; text-align: center; font: .82rem/1.5 var(--f-ui); color: var(--tinta-2); }
.kp-banda { padding: 8px 12px; gap: 6px 12px; margin-top: 18px; } .kp-banda-t { font-size: .78rem; }
.kp-paso { max-width: 1080px; margin: 22px auto 0; padding: 18px 16px; border: 1px solid var(--linea-2); border-radius: var(--radio); background: color-mix(in srgb, var(--hoja) 70%, transparent); }
.kp-paso-t, .kp-paso-d > summary { display: flex; align-items: center; justify-content: center; gap: 10px; margin: 0 0 14px; font: 400 1.25rem/1.3 var(--f-display); text-align: center; }
.kp-paso-d > summary { margin: 0; cursor: pointer; list-style: none; } .kp-paso-d > summary::-webkit-details-marker { display: none; }
.kp-paso-d[open] > summary { margin-bottom: 14px; }
.kp-paso-n { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: var(--oro); color: var(--sobre-oro); font: 600 .85rem/1 var(--f-ui); flex: none; }
.kp-cinco { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(190px, 100%), 1fr)); gap: 10px; }
.kp-cinco-i { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 10px; align-items: baseline; padding: 12px; border-radius: 12px; border: 1px solid var(--linea-2); border-top: 3px solid var(--kp-x); background: var(--hoja); }
.kp-cinco-i .kp-pt { align-self: center; } .kp-cinco-i b { font: 400 1.02rem/1.25 var(--f-display); } .kp-cinco-i span { grid-column: 1 / -1; font: .8rem/1.5 var(--f-ui); color: var(--tinta-2); }
.kp-paso .bib-av { min-width: 0; } .kp-paso { min-width: 0; }
@media (max-width: 420px) { .kp-paso { padding: 14px 8px; } }
.kp-obra-or { overflow-wrap: anywhere; }
.kp-obra-es { margin: -4px 0 14px; color: var(--tenue); font-size: 1.02rem; line-height: 1.4; overflow-wrap: anywhere; }
.kp-nav-obra { grid-template-columns: 44px minmax(0, 1fr) 44px; max-width: 420px; margin-inline: auto; }
.kp-obra-v { max-width: 860px; margin: 18px auto 0; padding: 0; list-style: none; display: grid; gap: 10px; }
.kp-obra-v > li { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 10px; align-items: baseline; padding-bottom: 10px; border-bottom: 1px solid var(--linea-2); }
.kp-obra-b, .kp-obra-ap { grid-column: 2; } .kp-obra-b { display: flex; margin-top: -2px; } .kp-ap.kp-obra-ap { padding: 2px 0 6px; } .kp-ap.kp-obra-ap[hidden] { display: none; } .kp-obra-ap .kp-ap-llano { margin-top: 10px; }
.kp-ap-n { font: 600 .74rem/1 var(--f-ui); color: var(--oro); }
.kp-obra-t { font-family: var(--f-griego); font-size: var(--kp-t-gr); line-height: calc(1.7 * var(--lh)); color: var(--tinta); overflow-wrap: anywhere; }
@media (max-width: 1023px) { .kp-c::before { color: var(--kp-x, var(--tenue)); } .kp-fv > .kp-c-tm, .kp-fv > .kp-c-sp, .kp-fv > .kp-c-q, .kp-fv > .kp-c-lxx { border-width: 0 0 0 3px; border-style: solid; border-color: color-mix(in srgb, var(--kp-x) 60%, transparent); padding: 0 0 0 10px; } }
/* (Neon, 2-dic-2026) anclaje limpio de perícopas, créditos replegados, enlace al ranking y ficha de análisis mnemotécnica */
.kp-tabla { overflow-anchor: none; }
.kp-cita-jnm a, .kp-cred a { color: var(--oro); text-decoration: underline; text-underline-offset: .22em; }
.kp-cred { max-width: 820px; margin: 0 auto; border: 1px solid var(--linea-2); border-radius: 14px; background: color-mix(in srgb, var(--hoja) 72%, transparent); padding: 8px 14px; text-align: left; }
.kp-cred > summary { cursor: pointer; list-style: none; display: flex; align-items: center; justify-content: center; gap: 8px; font: 500 .78rem/1.3 var(--f-ui); color: var(--tinta-2); letter-spacing: .02em; }
.kp-cred > summary::-webkit-details-marker { display: none; }
.kp-cred > summary::after { content: "▾"; color: var(--oro); font-size: .85em; transition: transform .18s ease; }
.kp-cred[open] > summary::after { transform: rotate(180deg); }
.kp-cred-c { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--linea-2); font: .74rem/1.55 var(--f-ui); color: var(--tenue); text-align: center; display: grid; gap: 6px; }
html[data-mov="no"] .kp-cred > summary::after { transition: none; }
.kp-pal { border-top: 2.5px solid var(--k, var(--linea)) !important; }
.kp-pal:hover, .kp-pal:focus-visible { background: color-mix(in srgb, var(--k, var(--oro)) 10%, var(--hoja-2)) !important; }
.kp-ficha-c { display: grid; gap: 12px; }
.kp-fh { display: grid; gap: 12px; padding: 14px 14px 13px; border-radius: 14px; border: 1px solid color-mix(in srgb, var(--kp-fc, var(--oro)) 38%, var(--linea-2)); border-left: 4px solid var(--kp-fc, var(--oro)); background: linear-gradient(135deg, color-mix(in srgb, var(--kp-fc, var(--oro)) 11%, var(--hoja)) 0%, var(--hoja) 72%); }
.kp-fchips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.kp-fchip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font: 600 .72rem/1.2 var(--f-ui); letter-spacing: .02em; border: 1px solid var(--linea-2); background: var(--hoja-2); color: var(--tinta-2); }
.kp-fchip-pos { color: var(--kp-fc, var(--oro)); border-color: color-mix(in srgb, var(--kp-fc, var(--oro)) 55%, transparent); background: color-mix(in srgb, var(--kp-fc, var(--oro)) 15%, var(--hoja)); text-transform: uppercase; letter-spacing: .06em; }
.kp-fchip-pos i { width: 7px; height: 7px; border-radius: 50%; background: var(--kp-fc, var(--oro)); flex: none; }
.kp-fchip-st { color: var(--kp-sn); border-color: color-mix(in srgb, var(--kp-sn) 48%, transparent); background: color-mix(in srgb, var(--kp-sn) 12%, var(--hoja)); font-variant-numeric: tabular-nums; }
.kp-fchip-st small { font-weight: 400; opacity: .82; }
.kp-fchip-dios { color: var(--oro); border-color: color-mix(in srgb, var(--oro) 58%, transparent); background: color-mix(in srgb, var(--oro) 14%, var(--hoja)); }
.kp-fchip-hapax { color: var(--rara, #6fa3ff); border-color: color-mix(in srgb, var(--rara, #6fa3ff) 50%, transparent); background: color-mix(in srgb, var(--rara, #6fa3ff) 12%, var(--hoja)); }
.kp-fchip-esp { color: var(--oro-vivo); border-color: color-mix(in srgb, var(--oro-vivo) 45%, transparent); }
.kp-fh-rej { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.kp-fh-cel { display: grid; gap: 4px; align-content: start; padding: 9px 11px; border-radius: 10px; background: color-mix(in srgb, var(--hoja-2) 70%, transparent); border: 1px solid var(--linea-2); min-width: 0; }
.kp-fh-et { font: 600 .66rem/1.2 var(--f-ui); letter-spacing: .08em; text-transform: uppercase; color: var(--tenue); }
.kp-fh-val { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; min-width: 0; overflow-wrap: anywhere; }
.kp-fh-orig { font-size: 1.48rem; line-height: 1.25; color: var(--tinta); }
.kp-fh-tl { font-size: .92rem; color: var(--tinta-2); }
.kp-fh-pron { font-size: 1.12rem; color: var(--tinta); font-weight: 500; }
.kp-ficha-c .kp-fs { padding: 12px 13px; border: 1px solid var(--linea-2); border-radius: 12px; background: color-mix(in srgb, var(--hoja) 78%, transparent); }
.kp-ficha-c .kp-fs-t { font: 600 .72rem/1.2 var(--f-ui); letter-spacing: .1em; text-transform: uppercase; color: var(--oro); margin: 0 0 9px; display: flex; align-items: center; gap: 7px; }
.kp-ficha-c .kp-fs-t::before { content: ""; width: 3px; height: 12px; border-radius: 99px; background: var(--kp-fc, var(--oro)); flex: none; }
.kp-fbiex .kp-fs-t::before { background: var(--oro); }
.kp-fm-lista { display: grid; gap: 7px; }
.kp-fm-fila { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 7px 10px; border-radius: 10px; border: 1px solid color-mix(in srgb, var(--kp-mc, var(--linea)) 36%, var(--linea-2)); border-left: 3px solid var(--kp-mc, var(--oro)); background: color-mix(in srgb, var(--kp-mc, var(--oro)) 8%, var(--hoja)); }
.kp-fm-paso { display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; font: 700 .66rem/1 var(--f-ui); color: var(--kp-mc, var(--oro)); background: color-mix(in srgb, var(--kp-mc, var(--oro)) 18%, var(--hoja)); flex: none; }
.kp-fm-pos { font: 600 .8rem/1.2 var(--f-ui); color: var(--kp-mc, var(--tinta)); text-transform: capitalize; padding: 2px 8px; border-radius: 7px; background: color-mix(in srgb, var(--kp-mc, var(--oro)) 16%, transparent); }
.kp-fm-rasgos { display: flex; flex-wrap: wrap; gap: 5px; }
.kp-fm-tag { font: 500 .76rem/1.25 var(--f-ui); color: var(--tinta-2); padding: 2px 8px; border-radius: 7px; background: var(--hoja-2); border: 1px solid var(--linea-2); }
.kp-fcall { margin: 8px 0 0; padding: 8px 10px; border-radius: 9px; border-left: 3px solid var(--oro); background: color-mix(in srgb, var(--oro) 8%, var(--hoja-2)); font: .82rem/1.5 var(--f-ui); color: var(--tinta-2); }
.kp-fcall-hapax { border-left-color: var(--rara, #6fa3ff); background: color-mix(in srgb, var(--rara, #6fa3ff) 9%, var(--hoja-2)); }
.kp-fcall-cmp { border-left-color: var(--kp-k2); }
.kp-flet-l { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; direction: rtl; }
.kp-flet { display: inline-grid; justify-items: center; gap: 2px; padding: 4px 7px; border-radius: 8px; border: 1px solid var(--linea-2); background: var(--hoja-2); min-width: 34px; }
.kp-flet small { font: .62rem/1.1 var(--f-ui); color: var(--tenue); direction: ltr; }
.kp-flet-r { opacity: .62; border-style: dashed; }
.kp-fheq-l { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }
.kp-fheq-c { padding: 4px 10px; border-radius: 9px; border: 1px solid var(--linea-2); background: var(--hoja-2); font-size: 1.18rem; }
.kp-fbiex { border-color: color-mix(in srgb, var(--oro) 44%, var(--linea-2)) !important; background: linear-gradient(180deg, color-mix(in srgb, var(--oro) 9%, var(--hoja)), var(--hoja)) !important; }
.kp-fbiex-c { display: grid; gap: 6px; justify-items: start; }
.kp-fbiex-sello { display: inline-block; padding: 3px 9px; border-radius: 999px; font: 600 .68rem/1.2 var(--f-ui); letter-spacing: .06em; text-transform: uppercase; color: var(--oro); border: 1px solid color-mix(in srgb, var(--oro) 50%, transparent); background: color-mix(in srgb, var(--oro) 12%, transparent); }
.kp-fuso-tot { margin: 0 0 8px; font: .86rem/1.3 var(--f-ui); color: var(--tinta-2); }
.kp-fuso-tot b { font: 400 1.4rem/1 var(--f-display); color: var(--oro); margin-right: 4px; font-variant-numeric: tabular-nums; }
.kp-fbar-l { list-style: none; padding: 0; margin: 0 0 10px; display: grid; gap: 5px; }
.kp-fbar-i { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(56px, 1fr) auto; align-items: center; gap: 8px; font: .76rem/1.3 var(--f-ui); }
.kp-fbar-n { color: var(--tinta-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kp-fbar-t { display: block; height: 6px; border-radius: 99px; background: var(--linea-2); overflow: hidden; }
.kp-fbar-t i { display: block; height: 100%; border-radius: inherit; background: var(--kp-fc, var(--oro)); transform-origin: left center; }
.kp-fbar-c { font: 600 .76rem/1 var(--f-ui); color: var(--tinta); font-variant-numeric: tabular-nums; min-width: 2.2em; text-align: right; }
.kp-fvs-l { display: flex; flex-wrap: wrap; gap: 6px; }
.kp-fvs-a { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px; max-width: 100%; padding: 5px 10px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--oro) 36%, var(--linea-2)); background: var(--hoja-2); color: var(--oro); font: 500 .76rem/1.1 var(--f-ui); text-decoration: none; }
.kp-fvs-a:hover, .kp-fvs-a:focus-visible { border-color: var(--oro); background: color-mix(in srgb, var(--oro) 14%, var(--hoja-2)); }
.kp-fvs-w { font-size: 1.05em; line-height: 1.1; color: var(--tinta); }
.kp-fvs-w[lang="grc"] { font-family: var(--f-griego); }
.kp-ficha-tit { display: inline-flex; align-items: center; gap: 6px; font-weight: 400; }
.kp-w-act { position: relative; border-radius: 4px; background: color-mix(in srgb, var(--oro) 22%, transparent); box-shadow: 0 0 0 1px color-mix(in srgb, var(--oro) 48%, transparent); color: var(--tinta); -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.kp-pal.kp-w-act { background: color-mix(in srgb, var(--oro) 16%, var(--hoja-2)) !important; box-shadow: 0 0 0 1px color-mix(in srgb, var(--oro) 58%, transparent); }
.kp-w.destello, .kp-pal.destello, .kp-fctx-w.destello, .kp-fctx-w.pal-sel.destello { animation: palHalo 2.4s ease-out; position: relative; z-index: 3; overflow: visible; }
.kp-w.destello { -webkit-box-decoration-break: clone; box-decoration-break: clone; }
html[data-mov="no"] .kp-w.destello, html[data-mov="no"] .kp-pal.destello, html[data-mov="no"] .kp-fctx-w.destello, html[data-mov="no"] .kp-fctx-w.pal-sel.destello { animation: none; outline: 2px solid var(--oro); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { .kp-w.destello, .kp-pal.destello, .kp-fctx-w.destello, .kp-fctx-w.pal-sel.destello { animation: none; outline: 2px solid var(--oro); outline-offset: 2px; } }
.kp-fctx { display: flex; flex-wrap: wrap; align-items: stretch; gap: 6px 5px; overflow: visible; }
.kp-fctx-w { appearance: none; display: inline-flex; align-items: center; justify-content: center; min-width: 26px; min-height: 28px; padding: 3px 9px; border-radius: 8px; border: 1px solid var(--linea-2); background: var(--hoja-2); color: var(--tinta-2); font: 400 1.08rem/1.35 var(--f-ui); cursor: pointer; white-space: nowrap; max-width: 100%; position: relative; overflow: visible; }
.kp-fctx-w [lang="grc"] { font-family: var(--f-griego); }
.kp-fctx-w:hover, .kp-fctx-w:focus-visible { border-color: color-mix(in srgb, var(--oro) 55%, var(--linea-2)); color: var(--tinta); }
.kp-fctx-w.pal-sel { background: color-mix(in srgb, var(--oro) 22%, var(--hoja-2)); border-color: color-mix(in srgb, var(--oro) 65%, transparent); color: var(--tinta); box-shadow: 0 0 0 1px color-mix(in srgb, var(--oro) 45%, transparent); }
.kp-fuso-gr { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.kp-fuso-k { display: grid; gap: 2px; padding: 10px; border-radius: 10px; border: 1px solid var(--linea-2); background: var(--hoja-2); text-align: center; }
.kp-fuso-k b { font: 400 1.4rem/1 var(--f-display); color: var(--oro); font-variant-numeric: tabular-nums; }
.kp-fuso-k span { font: .74rem/1.3 var(--f-ui); color: var(--tenue); }
.kp-fbase { background: color-mix(in srgb, var(--hoja-2) 55%, transparent) !important; }
.kp-fbase-dl { margin: 0 0 8px; display: grid; gap: 7px; }
.kp-fbase-f { display: grid; grid-template-columns: minmax(110px, 145px) minmax(0, 1fr); gap: 4px 10px; font: .82rem/1.45 var(--f-ui); }
.kp-fbase-f dt { color: var(--tenue); font-size: .75rem; }
.kp-fbase-f dd { margin: 0; color: var(--tinta-2); overflow-wrap: anywhere; }
.kp-fbase-aviso { margin: 4px 0 8px; padding: 6px 10px; border-left: 2px solid color-mix(in srgb, var(--oro) 45%, transparent); border-radius: 0 6px 6px 0; background: color-mix(in srgb, var(--tinta) 3.5%, transparent); font: .74rem/1.45 var(--f-ui); color: var(--tenue); }
.kp-fbase-bx { margin: 4px 0 8px; padding: 8px 12px; border-left: 2px solid var(--oro-2); background: var(--oro-suave); border-radius: 0 8px 8px 0; font: .8rem/1.48 var(--f-ui); color: var(--tinta-2); overflow-wrap: anywhere; }
.kp-fbase-orig { margin: 6px 0 8px; }
.kp-fbase-orig > summary { cursor: pointer; font: .78rem/1.4 var(--f-ui); color: var(--oro-vivo); padding: 4px 0; }
.kp-fbase-orig[open] > .kp-fbase-dl { margin-top: 6px; padding-left: 10px; border-left: 2px solid var(--linea); }
@media (max-width: 520px) { .kp-fh-rej, .kp-fbase-f { grid-template-columns: minmax(0, 1fr); } .kp-fbar-i { grid-template-columns: minmax(0, 1.5fr) minmax(44px, .9fr) auto; } }
@media (max-width: 340px) { .kp-fctx-w { white-space: normal; overflow-wrap: anywhere; } }
`;

  window.BiExParalelos = { iniciar, mostrar, alRestaurar };
})();
