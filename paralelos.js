/* Textos en paralelo (encargo K): el Texto Masorético, la Septuaginta, el Pentateuco samaritano y los rollos de Qumrā́n,
   verso por verso. Módulo propio: el lector lo carga solo al abrir #/paralelos (cargarScript("paralelos")).
   Los datos los genera el Taller (tools/paralelos/) en datos/paralelos/; la página no compara nada: solo pinta lo calculado.
   Clases y variables con prefijo kp-; solo se animan transform y opacity, y nada se mide al desplazar. */
(() => {
  "use strict";
  let X = null;
  const LIBS = ["GEN", "EXO", "LEV", "NUM", "DEU"];
  const RAIZ = "datos/paralelos/";
  const D = { fuentes: null, indice: null, rollos: null, strong: null, tramos: new Map(), caps: new Map() };
  const PREF0 = { dif: "lec", esc: "cuad", rec: "ten", cot: "si", ap: "no" };
  let P = Object.assign({}, PREF0);
  const COLS = [
    ["lxx", "Septuaginta", "grc", "ltr"],
    ["q", "Qumrā́n", "he", "rtl"],
    ["sp", "Pentateuco samaritano", "he", "rtl"],
    ["tm", "Texto Masorético", "he", "rtl"],
  ];
  const NOMBRE_COL = { tm: "Texto Masorético", lxx: "Septuaginta", sp: "Pentateuco samaritano", q: "Qumrā́n" };
  const CLASE = { 1: "ortografía", 2: "lectura distinta", 3: "de más", 9: "no se puede comparar" };

  function iniciar(ctx) {
    X = ctx;
    try { P = Object.assign({}, PREF0, X.store.get("kp:pref", null) || {}); } catch (e) { P = Object.assign({}, PREF0); }
    if (!document.getElementById("kp-estilo")) document.head.append(X.h("style", { id: "kp-estilo" }, CSS));
  }
  const guardar = () => { try { X.store.set("kp:pref", P); } catch (e) { /* sin almacenamiento */ } };
  const h = (...a) => X.h(...a);
  const nf = (n) => Number(n || 0).toLocaleString("es-CO");
  const pc = (x) => (x == null ? "—" : String(x).replace(".", ",") + " %");
  const nombreLibro = (c, corto) => {
    const i = X.LIBROS_REF.indexOf(c), n = X.AV_NOMBRES[i];
    return n ? h("span", { class: "kp-nl" }, h("bdi", { lang: "he", dir: "rtl", class: "kp-he", text: n[0] }), corto ? null : " [" + n[1] + "]") : c;
  };
  const nombreTexto = (c) => { const i = X.LIBROS_REF.indexOf(c), n = X.AV_NOMBRES[i]; return n ? n[0] + " [" + n[1] + "]" : c; };

  // ------------------------------------------------------------------ escrituras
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

  // ------------------------------------------------------------------ datos
  const leer = (r) => X.cargar(RAIZ + r);
  async function base() {
    if (!D.indice) [D.indice, D.fuentes, D.rollos] = await Promise.all([leer("indice.json"), leer("fuentes.json"), leer("rollos.json")]);
  }
  async function capitulo(lib, c) {
    const k = lib + "/" + c;
    if (!D.caps.has(k)) D.caps.set(k, leer(k + ".json").catch((e) => { D.caps.delete(k); throw e; }));
    return D.caps.get(k);
  }
  async function lema(num) {
    if (!D.strong) D.strong = await leer("strong_av.json");
    const t = Math.floor(parseInt(num, 10) / 1000);
    if (!D.tramos.has(t)) D.tramos.set(t, leer("strong_av/" + t + ".json").catch((e) => { D.tramos.delete(t); throw e; }));
    return ((await D.tramos.get(t)).lemas || {})[num] || null;
  }

  // ------------------------------------------------------------------ entrada
  async function mostrar(partes) {
    const vis = X.vista();
    try { await base(); } catch (e) { vis.replaceChildren(h("div", { class: "in" }, X.fallo("No se pudieron cargar los textos en paralelo."))); return; }
    if (!X.enRuta()) return;
    const lib = String(partes[0] || "").toUpperCase();
    if (!LIBS.includes(lib)) { document.title = "Textos en paralelo · BiEx"; vis.replaceChildren(portada()); X.alTope(); return; }
    const caps = D.indice.libros[lib].caps;
    const c = Math.max(1, Math.min(caps, parseInt(partes[1], 10) || 1));
    const v = parseInt(partes[2], 10) || 0;
    document.title = nombreTexto(lib) + " " + c + " · Textos en paralelo · BiEx";
    vis.replaceChildren(h("div", { class: "in kp" }, X.cargando("Reuniendo los cuatro textos de " + nombreTexto(lib) + " " + c + "…")));
    let d;
    try { d = await capitulo(lib, c); } catch (e) { vis.replaceChildren(h("div", { class: "in" }, X.fallo("No se pudo cargar este capítulo."))); return; }
    if (!X.enRuta()) return;
    vis.replaceChildren(vistaCap(lib, c, d));
    // con content-visibility las filas lejanas tienen un alto estimado: se vuelve a centrar cuando las cercanas ya tienen el real
    if (v) requestAnimationFrame(() => { irVerso(v, true); requestAnimationFrame(() => requestAnimationFrame(() => irVerso(v, true, true))); }); else X.alTope();
  }

  // ------------------------------------------------------------------ estado de la revisión (lo que el público debe saber)
  function estado(compacto) {
    const F = D.fuentes, M = F.medida.total, R = F.revision;
    const filas = [
      ["tm", "Coincide con otra digitalización del códice (BHSA)", M.tm.cotejo[0].iguales],
      ["lxx", "Coincide con otra digitalización griega (Brenton, 1851)", M.lxx.iguales],
      ["sp", "Sin otra digitalización del mismo manuscrito: se coteja a mano", null],
      ["q", "Letras que se conservan en los rollos (el resto lo reconstruye el editor)", M.q.letras_conservadas],
    ];
    const barra = (x, cls) => h("span", { class: "kp-bar " + (cls || ""), role: "presentation" }, h("i", { style: "transform:scaleX(" + Math.max(0, Math.min(1, (x || 0) / 100)).toFixed(4) + ")" }));
    if (compacto) {
      return h("div", { class: "kp-banda", role: "note" },
        h("span", { class: "kp-banda-sello", text: "En preparación" }),
        h("span", { class: "kp-banda-t" }, "Revisado a mano: ", h("b", { text: pc(R.a_mano.tm) }), " · cotejo automático hecho · ", h("b", { text: nf(R.diferencias_por_revisar) }), " diferencias por revisar"),
        h("button", { type: "button", class: "kp-banda-b", onclick: fichaFuentes }, X.svg(X.ICO.info), "Fuentes y fidelidad"));
    }
    return h("section", { class: "kp-estado", "aria-label": "Estado de la revisión" },
      h("div", { class: "kp-estado-cab" }, h("span", { class: "kp-banda-sello", text: "En preparación" }), h("p", { text: F.estado })),
      h("div", { class: "kp-estado-rej" }, filas.map(([k, t, x]) => h("div", { class: "kp-estado-f" },
        h("b", { class: "kp-estado-n", text: NOMBRE_COL[k] }),
        h("span", { class: "kp-estado-l" }, h("span", { text: t }), h("em", { text: x == null ? "" : pc(x) })),
        x == null ? h("span", { class: "kp-bar kp-bar-vacia" }) : barra(x, k === "q" ? "kp-bar-q" : ""),
        h("span", { class: "kp-estado-l" }, h("span", { text: "Revisado a mano, palabra por palabra" }), h("em", { text: pc(R.a_mano[k]) })),
        barra(R.a_mano[k], "kp-bar-mano")))),
      h("p", { class: "kp-estado-pie" }, "Diferencias halladas por el cotejo y por revisar: ", h("b", { text: nf(R.diferencias_por_revisar) }),
        ". Tasa de error: por medir con una muestra aleatoria de ", nf(R.muestra.palabras), " palabras por texto (semilla publicada: ", h("code", { text: R.muestra.semilla }), ")."),
      h("button", { type: "button", class: "kp-btn", onclick: fichaFuentes }, X.svg(X.ICO.info), "Fuentes y fidelidad"));
  }

  // ------------------------------------------------------------------ portada de la sección
  function portada() {
    const I = D.indice.libros, M = D.fuentes.medida.total;
    const cifras = [[nf(M.tm.palabras), "palabras hebreas"], [nf(M.lxx.palabras), "palabras griegas"], [nf(Object.keys(D.rollos).length), "rollos y fragmentos"], [nf(M.q.versos), "versos con testimonio de los rollos"]];
    return h("div", { class: "in kp kp-portada" },
      h("header", { class: "kp-cab" },
        h("span", { class: "eyebrow", text: "Historia del texto" }),
        h("h1", { class: "kp-h1", text: "Textos en paralelo" }),
        h("p", { class: "kp-lead", text: "El Texto Masorético, la Septuaginta, el Pentateuco samaritano y los rollos de Qumrā́n, verso por verso: sus diferencias a la vista, lo que se conserva separado de lo reconstruido y el aparato de cada texto." }),
        h("ul", { class: "kp-cifras" }, cifras.map(([n, t]) => h("li", {}, h("b", { text: n }), h("span", { text: t }))))),
      estado(false),
      h("section", { class: "kp-libros", "aria-label": "Libros" }, LIBS.map((lib) => {
        const L = I[lib];
        return h("article", { class: "kp-libro" },
          h("h2", { class: "kp-libro-t" }, nombreLibro(lib)),
          h("p", { class: "kp-libro-s", text: L.caps + " capítulos" }),
          h("nav", { class: "kp-caps", "aria-label": "Capítulos de " + nombreTexto(lib) }, Array.from({ length: L.caps }, (_, i) => {
            const q = (L.c[i + 1] || {}).q || [];
            return h("a", { class: "kp-capn" + (q.length ? " kp-capn-q" : ""), href: "#/paralelos/" + lib + "/" + (i + 1), title: q.length ? "Con " + q.length + " rollo" + (q.length > 1 ? "s" : "") + " de Qumrā́n" : null, text: String(i + 1) });
          })));
      })),
      h("p", { class: "kp-nota" }, h("i", { class: "kp-punto" }), "Capítulo con testimonio de los rollos. El resto de la Antigua Voluntad entra por fases."),
      pie());
  }
  function pie() {
    const F = D.fuentes.fuentes;
    return h("footer", { class: "kp-pie" },
      h("p", { text: [F.tm, F.lxx, F.sp, F.q].map((f) => f.nombre + ": " + f.licencia).join(" · ") + " · Versificación: STEPBible TVTMS, CC BY 4.0." }),
      h("p", { text: D.fuentes.aviso }));
  }

  // ------------------------------------------------------------------ capítulo
  function vistaCap(lib, c, d) {
    const caps = D.indice.libros[lib].caps;
    const ir = (l, k) => { location.hash = "#/paralelos/" + l + "/" + k; };
    const sLib = h("select", { class: "kp-sel", "aria-label": "Libro", onchange: (e) => ir(e.target.value, 1) }, LIBS.map((l) => h("option", { value: l, selected: l === lib ? true : null, text: nombreTexto(l) })));
    const sCap = h("select", { class: "kp-sel", "aria-label": "Capítulo", onchange: (e) => ir(lib, e.target.value) }, Array.from({ length: caps }, (_, i) => h("option", { value: String(i + 1), selected: i + 1 === c ? true : null, text: "Capítulo " + (i + 1) })));
    const flecha = (ico, et, k) => k ? h("a", { class: "kp-flecha", href: "#/paralelos/" + lib + "/" + k, "aria-label": et, title: et }, X.svg(ico)) : h("span", { class: "kp-flecha kp-flecha-no", "aria-hidden": "true" }, X.svg(ico));
    const tabla = h("div", { class: "kp-tabla" });
    const raiz = h("div", { class: "in kp kp-capv" + clasesPref() },
      h("header", { class: "kp-cab kp-cab-cap" },
        h("a", { class: "eyebrow kp-volver", href: "#/paralelos", text: "Textos en paralelo" }),
        h("h1", { class: "kp-h1" }, nombreLibro(lib), " ", h("span", { class: "kp-h1-c", text: String(c) })),
        h("div", { class: "kp-nav" }, flecha(X.ICO.izq, "Capítulo anterior", c > 1 ? c - 1 : 0), sLib, sCap, flecha(X.ICO.der, "Capítulo siguiente", c < caps ? c + 1 : 0))),
      estado(true),
      controles(() => { raiz.className = "in kp kp-capv" + clasesPref(); pintar(tabla, lib, c, d); }),
      leyenda(),
      tabla,
      pie());
    pintar(tabla, lib, c, d);
    return raiz;
  }
  const clasesPref = () => " kp-dif-" + P.dif + " kp-rec-" + P.rec + " kp-cot-" + P.cot + " kp-esc-" + P.esc;

  function controles(alCambiar) {
    const grupo = (k, et, ops) => h("div", { class: "kp-grupo", role: "radiogroup", "aria-label": et },
      h("span", { class: "kp-grupo-t", text: et }),
      h("span", { class: "kp-fichas" }, ops.map(([v, t]) => h("button", { type: "button", role: "radio", class: "kp-ficha", "aria-checked": String(P[k] === v),
        onclick: (e) => { P[k] = v; guardar(); for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-checked", String(b === e.currentTarget)); alCambiar(); } }, t))));
    return h("div", { class: "kp-ctrl" },
      grupo("dif", "Diferencias", [["lec", "Lecturas"], ["tod", "Con ortografía"], ["nin", "Ninguna"]]),
      grupo("esc", "Escritura", [["cuad", "Cuadrada"], ["ms", "Del manuscrito"]]),
      grupo("rec", "Reconstrucciones", [["ten", "Tenues"], ["ocu", "Ocultas"]]),
      grupo("cot", "Por cotejar", [["si", "Señalar"], ["no", "No señalar"]]),
      grupo("ap", "Aparato", [["no", "Cerrado"], ["si", "Abierto"]]));
  }
  function leyenda() {
    const it = (cls, t) => h("li", {}, h("span", { class: "kp-mu " + cls, text: "אבג" }), h("span", { text: t }));
    return h("ul", { class: "kp-ley", "aria-label": "Leyenda" },
      it("kp-k1", "ortografía (solo una letra de apoyo)"), it("kp-k2", "lectura distinta"), it("kp-k3", "de más"), it("kp-falta", "falta en otro texto"),
      it("kp-r", "reconstruido por el editor"), it("kp-f16", "por cotejar"));
  }

  // ------------------------------------------------------------------ pintar el capítulo (todo de una vez; content-visibility cuida el costo)
  function pintar(tabla, lib, c, d) {
    const filas = [h("div", { class: "kp-fila kp-fila-cab", "aria-hidden": "true" },
      h("span", { class: "kp-num", text: "v." }),
      COLS.map(([k, t]) => h("span", { class: "kp-c kp-c-" + k + " kp-colcab" },
        h("b", { text: t }), h("small", { text: subtitulo(k) }),
        h("button", { type: "button", class: "kp-i", tabindex: "-1", title: "Fuentes y fidelidad", onclick: () => fichaFuentes(k) }, X.svg(X.ICO.info)))))];
    for (const [v, V] of Object.entries(d.v)) filas.push(fila(lib, c, +v, V));
    tabla.replaceChildren(...filas);
  }
  function subtitulo(k) {
    const f = D.fuentes.fuentes[k];
    return { tm: "Leningrado, " + f.fecha, lxx: "Vaticanus según Swete", sp: "Chester Beatty 751", q: "rollos bíblicos" }[k];
  }

  function fila(lib, c, v, V) {
    const faltan = {};
    for (const [src, idx] of Object.entries(V.fm || {})) for (const i of idx) (faltan[i] = faltan[i] || []).push(src);
    const nAp = (V.ap || []).length + (V.q || []).length;
    const ap = h("div", { class: "kp-ap", hidden: P.ap === "si" ? null : true });
    let apListo = false;
    const abrirAp = (abrir) => {
      if (abrir && !apListo) { ap.append(...aparato(lib, c, v, V)); apListo = true; }
      ap.hidden = !abrir; btn.setAttribute("aria-expanded", String(abrir));
    };
    const btn = h("button", { type: "button", class: "kp-apb", "aria-expanded": "false", "aria-label": "Aparato " + nAp + " · verso " + v, title: "Aparato del verso", onclick: () => abrirAp(ap.hidden) },
      h("span", { text: "Aparato" }), h("b", { text: String(nAp) }));
    const celda = (k, kids, lang, dir) => h("div", { class: "kp-c kp-c-" + k + (k === "q" && !V.q ? " kp-c-vacia" : ""), "data-et": NOMBRE_COL[k], lang, dir }, h("span", { class: "kp-sr", lang: "es", dir: "ltr", text: NOMBRE_COL[k] + ": " }), kids);
    const el = h("div", { class: "kp-fila", role: "group", "aria-label": "Verso " + v, id: "kp-v" + v, "data-v": v },
      h("div", { class: "kp-fv" },
        h("div", { class: "kp-num" }, h("a", { href: "#/paralelos/" + lib + "/" + c + "/" + v, class: "kp-numv", "aria-label": "Verso " + v, text: String(v), onclick: (e) => { e.preventDefault(); history.replaceState(history.state, "", "#/paralelos/" + lib + "/" + c + "/" + v); irVerso(v); } }), btn),
        celda("lxx", lxx(V), "grc", "ltr"),
        celda("q", qumran(V), "he", "rtl"),
        celda("sp", V.sp ? palabrasHeb(V.sp, (t) => P.esc === "ms" ? samaritano(t[0]) : t[0], "sp", V) : h("span", { class: "kp-vacio", text: "sin este verso" }), "he", "rtl"),
        celda("tm", tm(V, faltan, lib, c, v), "he", "rtl")),
      ap);
    if (P.ap === "si") abrirAp(true);
    return el;
  }

  function tm(V, faltan, lib, c, v) {
    const caja = h("span", { class: "kp-txt", tabindex: "0", "aria-label": "Texto Masorético, verso " + v + ": toca una palabra para su ficha" });
    V.tm.forEach((t, i) => {
      const fl = t[3];
      if (fl & 256) { caja.append(h("span", { class: "kp-par", title: t[0] === "פ" ? "Párrafo abierto (petuḥā)" : "Párrafo cerrado (setumā)", text: t[0] }), " "); return; }
      const cls = ["kp-w"];
      if (fl & 16) cls.push("kp-f16");
      if (fl & 32) cls.push("kp-ketiv");
      if (fl & 64) cls.push("kp-qere");
      if (faltan[i]) cls.push("kp-falta");
      const w = h("span", { class: cls.join(" "), "data-i": i, title: faltan[i] ? "Falta en: " + faltan[i].map((x) => NOMBRE_COL[x] || x).join(", ") : null }, fl & 64 ? h("small", { class: "kp-qere-et", text: "qere " }) : null, t[0]);
      caja.append(w, fl & 128 ? "" : " ");
    });
    const abrir = (e) => { const w = e.target.closest(".kp-w"); if (w) fichaPalabra(lib, c, v, V, +w.dataset.i); };
    caja.addEventListener("click", abrir);
    caja.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); palabrasDelVerso(lib, c, v, V); } });
    return caja;
  }

  function palabrasHeb(toks, texto, src, V) {
    const caja = h("span", { class: "kp-txt" });
    for (const t of toks) {
      const k = t[2], cls = ["kp-w"];
      if (k) cls.push("kp-k" + k);
      if (t[1] & 512) cls.push("kp-n6");
      caja.append(h("span", { class: cls.join(" "), title: k ? CLASE[k] : null }, texto(t)), t[1] & 128 ? "" : " ");
    }
    return caja;
  }

  function lxx(V) {
    if (!V.lxx.length) return h("span", { class: "kp-vacio", text: V.lxn || "sin equivalente en la Septuaginta" });
    return h("span", { class: "kp-txt" }, V.lxx.map((b) => {
      if (b.ver) return h("span", { class: "kp-bl kp-bl-ver" }, h("small", { class: "kp-bl-r", text: "Septuaginta " + b.r }), "el griego de este pasaje va con el verso " + b.ver.split(":")[1] + (b.ver.split(":")[0] !== b.r.split(":")[0] ? " (capítulo " + b.ver.split(":")[0] + ")" : ""));
      return h("span", { class: "kp-bl" + (b.mas ? " kp-bl-mas" : "") },
        b.r ? h("small", { class: "kp-bl-r", text: (b.mas ? "de más en la Septuaginta · " : "Septuaginta ") + b.r }) : null,
        b.p.map((t) => [h("span", { class: "kp-w" + (t[1] & 16 ? " kp-f16" : "") }, t[0]), " "]));
    }));
  }

  function qumran(V) {
    if (!V.q) return h("span", { class: "kp-vacio kp-vacio-q", "aria-label": "Sin rollo para este verso", text: "·" });
    return h("span", { class: "kp-qs" }, V.q.map((q) => {
      const R = D.rollos[q.r] || {};
      return h("span", { class: "kp-rollo" },
        h("small", { class: "kp-rollo-r", dir: "ltr" }, h("b", { text: q.r }), R.s ? " " + R.s : "", " · " + q.u),
        h("span", { class: "kp-txt" }, q.p.map((t) => [palabraRollo(t), t[3] & 128 ? "" : " "])));
    }));
  }
  function palabraRollo(t) {
    const [txt, mas, k, fl] = t;
    if (fl & 8) return h("span", { class: "kp-vacat", text: "vacat" });
    const paleo = fl & 1024 && P.esc === "ms";
    const cls = "kp-w" + (k && k !== 9 ? " kp-k" + k : "") + (paleo ? " kp-paleo" : "");
    if (!mas) return h("span", { class: cls, title: k ? CLASE[k] : null }, paleo ? fenicio(txt) : txt);
    const letras = Array.from(txt), ms = Array.from(mas);
    const todoRec = ms.every((m) => m === "r" || m === "m");
    if (todoRec && P.rec === "ocu") return h("span", { class: "kp-w kp-r kp-oculto", "aria-hidden": "true", text: "" });
    const w = h("span", { class: cls + (todoRec ? " kp-wr" : ""), title: k ? CLASE[k] : null });
    let i = 0;
    while (i < letras.length) {
      let j = i; while (j < letras.length && ms[j] === ms[i]) j++;
      const trozo = letras.slice(i, j).join(""), m = ms[i];
      const tx = paleo ? fenicio(trozo) : trozo;
      if (m === "r") w.append(h("span", { class: "kp-r" }, P.rec === "ocu" ? "…" : "[" + tx + "]"));
      else if (m === ".") w.append(tx);
      else w.append(h("span", { class: "kp-m-" + m, title: { m: "letra perdida", u: "lectura dudosa", c: "corregida por el editor", a: "corrección antigua", x: "borrada en el rollo" }[m] }, tx));
      i = j;
    }
    return w;
  }

  // ------------------------------------------------------------------ aparato del verso
  function aparato(lib, c, v, V) {
    const por = { tm: [], lxx: [], sp: [] };
    for (const a of V.ap || []) (por[a[0]] || (por[a[0]] = [])).push(a);
    const CAT = { wlc: "Nota de la WLC", qk: "Ketiv y qere", acc: "Acentos", var: "Otros manuscritos y ediciones", cot: "Cotejo por revisar", sw: "Aparato de Swete", mg: "Impreso", nab: "Nablus 6" };
    const bloque = (k, kids) => kids.length ? h("section", { class: "kp-ap-b" }, h("h3", { class: "kp-ap-t", text: NOMBRE_COL[k] }), h("ul", { class: "kp-ap-l" }, kids)) : null;
    const pal = (k, i) => {
      if (k === "tm" && i >= 0 && V.tm[i]) return h("bdi", { lang: "he", dir: "rtl", class: "kp-ap-w", text: V.tm[i][0] });
      if (k === "sp" && i >= 0 && V.sp && V.sp[i]) return h("bdi", { lang: "he", dir: "rtl", class: "kp-ap-w", text: V.sp[i][0] });
      return null;
    };
    const tmL = por.tm.map((a) => h("li", {}, h("span", { class: "kp-ap-cat", text: CAT[a[2]] || a[2] }), pal("tm", a[1]), " ", texto(a[3])));
    const F = D.fuentes.fuentes.lxx, lx = [];
    V.lxx.forEach((b, bi) => {
      if (!b.p) return;
      const pags = (b.pg || []).map((p) => h("a", { href: F.escaneo.url.replace("{n}", p + F.escaneo.desfase), target: "_blank", rel: "noopener", text: "p. " + p }));
      lx.push(h("li", {}, h("span", { class: "kp-ap-cat", text: "Swete" + (b.r ? " " + b.r : "") }), "Escaneo del impreso: ", pags.length ? pags.flatMap((a, i) => i ? [", ", a] : [a]) : "—",
        b.w ? " · manuscritos que cita el aparato en esta página: " + b.w : "", b.m ? " · al margen: " + b.m : ""));
      for (const a of por.lxx.filter((x) => x[1] === bi)) lx.push(h("li", {}, h("span", { class: "kp-ap-cat", text: CAT[a[2]] || a[2] }), h("span", { lang: a[2] === "sw" ? "grc" : null, text: a[3] })));
    });
    const spL = por.sp.map((a) => h("li", {}, h("span", { class: "kp-ap-cat", text: CAT[a[2]] || a[2] }), pal("sp", a[1]), " ", texto(a[3])));
    const qL = (V.q || []).map((q) => {
      const R = D.rollos[q.r] || {}, letras = q.p.reduce((s, t) => s + Array.from(t[0]).length, 0);
      const cons = q.p.reduce((s, t) => s + (t[1] ? Array.from(t[1]).filter((m) => ".ucax".includes(m)).length : Array.from(t[0]).length), 0);
      return h("li", {}, h("span", { class: "kp-ap-cat", text: q.r }), (R.s ? R.s + " · " : "") + (R.l ? R.l + " · " : "") + q.u + " · se conservan " + cons + " de " + letras + " signos",
        R.paleo >= 0.5 ? " · escrito en letra paleohebrea" : "", " · ", h("a", { href: D.fuentes.fuentes.q.foto.url, target: "_blank", rel: "noopener", text: "fotos (Leon Levy)" }));
    });
    const out = [bloque("tm", tmL), bloque("lxx", lx), bloque("sp", spL), bloque("q", qL)].filter(Boolean);
    if (V.lxn) out.push(h("p", { class: "kp-ap-nota", text: "Septuaginta: " + V.lxn + "." }));
    return out.length ? out : [h("p", { class: "kp-ap-nota", text: "Sin notas en este verso." })];
  }
  // las palabras hebreas de una nota, aisladas para que no desordenen la línea
  const texto = (s) => String(s).split(/(«[^»]*»)/).map((p) => /^«[֐-׿\s־]+»$/.test(p) ? ["«", h("bdi", { lang: "he", dir: "rtl", class: "kp-he", text: p.slice(1, -1) }), "»"] : p);

  // ------------------------------------------------------------------ ir a un verso: centrado entre las barras
  function irVerso(v, marcar, sinDestello) {
    const el = document.getElementById("kp-v" + v);
    if (!el) return;
    const hb = document.querySelector("header.barra"), tope = hb ? hb.offsetHeight : 0, disp = Math.max(120, window.innerHeight - tope - 20), r = el.getBoundingClientRect();
    const margen = r.height <= disp * 0.85 ? Math.round((disp - r.height) / 2) : 14;
    const y = Math.max(0, r.top + window.scrollY - tope - Math.max(14, margen));
    try { window.scrollTo({ top: y, left: 0, behavior: X.quieto() || marcar ? "auto" : "smooth" }); } catch (e) { window.scrollTo(0, y); }
    if (!sinDestello) { el.classList.remove("kp-foco"); void el.offsetWidth; el.classList.add("kp-foco"); }
  }

  // ------------------------------------------------------------------ ficha de una palabra del TM (Strong base y traducción de BiEx)
  const MORF = {
    pos: { A: "adjetivo", C: "conjunción", D: "adverbio", N: "sustantivo", P: "pronombre", R: "preposición", S: "sufijo", T: "partícula", V: "verbo" },
    N: { c: "común", g: "gentilicio", p: "nombre propio" }, A: { a: "", c: "número cardinal", g: "gentilicio", o: "número ordinal" },
    P: { d: "demostrativo", f: "indefinido", i: "interrogativo", p: "personal", r: "relativo" },
    S: { d: "he de dirección", h: "he paragógica", n: "nun paragógica", p: "pronominal" },
    T: { a: "afirmativa", d: "artículo", e: "exhortativa", i: "interrogativa", j: "interjección", m: "demostrativa", n: "negación", o: "marca del objeto directo", r: "relativa" },
    gen: { m: "masculino", f: "femenino", c: "común", b: "masculino o femenino" }, num: { s: "singular", p: "plural", d: "dual" },
    est: { a: "absoluto", c: "constructo", d: "determinado" },
    raiz: { q: "qal", N: "nifal", p: "piel", P: "pual", h: "hifil", H: "hofal", t: "hitpael", o: "polel", O: "polal", r: "hitpolel", m: "poel", M: "poal", k: "palel", K: "pulal", Q: "qal pasivo", l: "pilpel", L: "polpal", f: "hitpalpel", D: "nitpael", j: "pealal", i: "pilel", u: "hotpaal", c: "tifil", v: "hishtafel", w: "nitpalel", y: "nitpoel", z: "hitpoel" },
    tiempo: { p: "perfecto", q: "perfecto con ו consecutiva", i: "imperfecto", w: "imperfecto con ו consecutiva", h: "cohortativo", j: "yusivo", v: "imperativo", r: "participio activo", s: "participio pasivo", a: "infinitivo absoluto", c: "infinitivo constructo" },
  };
  function morfologia(cod) {
    if (!cod) return "";
    const lengua = cod[0] === "A" ? "arameo · " : "";
    return lengua + cod.slice(1).split("/").map((p) => {
      const t = p[0], r = p.slice(1), out = [MORF.pos[t] || t];
      const g = (x) => MORF.gen[x], n = (x) => MORF.num[x], e = (x) => MORF.est[x];
      if (t === "N") out.push(MORF.N[r[0]], g(r[1]), n(r[2]), e(r[3]));
      else if (t === "A") out.push(MORF.A[r[0]], g(r[1]), n(r[2]), e(r[3]));
      else if (t === "V") { out.push(MORF.raiz[r[0]], MORF.tiempo[r[1]]); if ("rs".includes(r[1])) out.push(g(r[2]), n(r[3]), e(r[4])); else out.push(r[2] && /\d/.test(r[2]) ? r[2] + ".ª persona" : g(r[2]), /\d/.test(r[2] || "") ? g(r[3]) : n(r[3]), /\d/.test(r[2] || "") ? n(r[4]) : null); }
      else if (t === "P" || t === "S") out.push((t === "P" ? MORF.P : MORF.S)[r[0]], r[1] && /\d/.test(r[1]) ? r[1] + ".ª persona" : null, g(r[2]), n(r[3]));
      else if (t === "T") out.push(MORF.T[r[0]]);
      else if (t === "R" && r[0] === "d") out.push("con artículo");
      return out.filter(Boolean).join(", ");
    }).join(" + ");
  }
  async function fichaPalabra(lib, c, v, V, i) {
    const t = V.tm[i]; if (!t) return;
    const num = t[4] || ((t[1] || "").split("/").pop().match(/\d+/) || [""])[0];
    const cuerpo = h("div", { class: "kp-ficha-c" }, X.cargando("Buscando la palabra…"));
    X.abrirModal(() => X.cajaModal(X.cabModal(h("bdi", { lang: "he", dir: "rtl", class: "kp-he kp-ficha-w", text: t[0] }), nombreTexto(lib) + " " + c + ":" + v + " · palabra " + (i + 1)), cuerpo));
    let e = null;
    try { e = num ? await lema(num) : null; } catch (er) { cuerpo.replaceChildren(X.fallo("No se pudo cargar el Strong.")); return; }
    const s = (e && e.s) || {}, filas = [];
    const sec = (t1, ...kids) => h("section", { class: "kp-fs" }, h("h3", { class: "kp-fs-t", text: t1 }), ...kids);
    filas.push(sec("Lema", h("p", { class: "kp-fs-lema" }, h("bdi", { lang: "he", dir: "rtl", class: "kp-he", text: (e && e.l) || s.l || "—" }), h("small", { text: num ? " · Strong " + num : "" })),
      h("p", { class: "kp-fs-morf" }, h("span", { class: "kp-fs-et", text: "Morfología: " }), morfologia(t[2]) || "—"),
      t[3] & 32 ? h("p", { class: "kp-fs-nota", text: "Ketiv: así está escrito en el códice; a su lado va el qere, lo que se lee." }) : null,
      t[3] & 64 ? h("p", { class: "kp-fs-nota", text: "Qere: así se lee según la nota de los masoretas." }) : null));
    filas.push(sec("Traducción de BiEx", h("p", { class: "kp-fs-pend", text: "Por traducir. Esta entrada es parte del Strong de BiEx en preparación, corregido por morfología y raíces; la traducción, la raíz y los morfemas, las opciones evaluadas y las precisiones se publican aquí al aprobarse." })));
    if (e) {
      filas.push(sec("Uso en la Torá", h("p", {}, nf(e.n) + " veces · " + Object.entries(e.lib || {}).map(([l, n]) => nombreTexto(l) + ": " + n).join(" · ")),
        h("p", { class: "kp-fs-vs" }, (e.vs || []).map((r) => { const m = /^(\w+) (\d+):(\d+)$/.exec(r); return m ? h("a", { href: "#/paralelos/" + m[1] + "/" + m[2] + "/" + m[3], onclick: () => X.cerrarModal(), text: nombreTexto(m[1]) + " " + m[2] + ":" + m[3] }) : null; }).flatMap((a, k) => k ? [" · ", a] : [a]))));
      filas.push(sec("Base (sin revisar, en inglés)",
        e.g ? h("p", { class: "kp-fs-base" }, h("span", { class: "kp-fs-et", text: "Glosa breve (STEPBible): " }), h("span", { lang: "en", text: e.g })) : null,
        s.d ? h("p", { class: "kp-fs-base" }, h("span", { class: "kp-fs-et", text: "Strong (1890): " }), h("span", { lang: "en", text: s.d })) : null,
        s.de ? h("p", { class: "kp-fs-base" }, h("span", { class: "kp-fs-et", text: "Formación según Strong: " }), h("span", { lang: "en" }, texto(s.de))) : null,
        s.u ? h("p", { class: "kp-fs-base" }, h("span", { class: "kp-fs-et", text: "Opciones de Strong (King James): " }), h("span", { lang: "en", text: s.u })) : null,
        h("p", { class: "kp-fs-cred", text: "Strong (1890), dominio público · número extendido y glosa: STEPBible, CC BY 4.0 · lema y morfología: OSHB, CC BY 4.0. La base no explica el sentido: lo decide la revisión de BiEx." })));
    } else filas.push(sec("Base", h("p", { text: "Sin entrada de Strong para esta palabra." })));
    cuerpo.replaceChildren(...filas);
  }
  function palabrasDelVerso(lib, c, v, V) {
    X.abrirModal(() => X.cajaModal(X.cabModal("Palabras del verso " + v, nombreTexto(lib) + " " + c), h("ol", { class: "kp-lista-p" }, V.tm.map((t, i) => t[3] & 256 ? null :
      h("li", {}, h("button", { type: "button", class: "kp-btn kp-btn-p", onclick: () => fichaPalabra(lib, c, v, V, i) }, h("bdi", { lang: "he", dir: "rtl", class: "kp-he", text: t[0] }), h("small", { text: " " + morfologia(t[2]) })))))));
  }

  // ------------------------------------------------------------------ Fuentes y fidelidad
  function fichaFuentes(foco) {
    const F = D.fuentes, M = F.medida.total;
    const enlace = (u, t) => u ? h("a", { href: u, target: "_blank", rel: "noopener", text: t || u }) : null;
    const fila = (et, ...v) => v.some((x) => x != null && x !== "") ? h("div", { class: "kp-ff-f" }, h("dt", { text: et }), h("dd", {}, ...v)) : null;
    const med = {
      tm: () => M.tm.cotejo.map((x) => h("p", {}, x.con + ": coincide en " + pc(x.iguales) + " de las palabras · difieren " + nf(x.consonantes) + " en consonantes, " + nf(x.vocales) + " en vocales y " + nf(x.acentos) + " en acentos (todas en la cola de revisión)")),
      lxx: () => [h("p", { text: "Brenton (1851): coincide en " + pc(M.lxx.iguales) + " de " + nf(M.lxx.cotejadas) + " palabras cotejadas; " + nf(M.lxx.por_cotejar) + " señaladas por cotejar con el escaneo; " + nf(M.lxx.sin_cotejo) + " sin cotejo automático; " + nf(M.lxx.aparato) + " entradas del aparato de Swete." })],
      sp: () => [h("p", { text: nf(M.sp.palabras) + " palabras · frente al Texto Masorético: " + nf(M.sp.iguales) + " iguales, " + nf(M.sp.ortografia) + " de ortografía, " + nf(M.sp.lectura) + " lecturas distintas, " + nf(M.sp.de_mas) + " de más y " + nf(M.sp.de_menos) + " de menos · " + nf(M.sp.nablus6) + " lecturas de Nablus 6 anotadas." })],
      q: () => [h("p", { text: nf(M.q.palabras) + " palabras en " + nf(M.q.versos) + " versos · se conservan " + pc(M.q.letras_conservadas) + " de los signos; las diferencias se calculan solo con letras conservadas: " + nf(M.q.iguales) + " iguales, " + nf(M.q.ortografia) + " de ortografía, " + nf(M.q.lectura) + " lecturas distintas, " + nf(M.q.de_mas) + " de más, " + nf(M.q.no_comparables) + " sin letras suficientes." })],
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
          fila("Medida", ...med[k]()),
          fila("Revisado a mano", pc(F.revision.a_mano[k]) + " · muestra aleatoria: " + nf(F.revision.muestra.revisadas) + " de " + nf(F.revision.muestra.palabras) + " palabras revisadas · tasa de error: " + (F.revision.tasa_de_error == null ? "por medir" : pc(F.revision.tasa_de_error))),
          f.foto ? fila("Fotos", enlace(f.foto.url, f.foto.nombre), " (" + f.foto.licencia + ")") : null,
          k === "lxx" ? fila("Rahlfs", f.rahlfs) : null,
          k === "lxx" ? fila("Siglas del aparato", h("ul", { class: "kp-ff-clave" }, f.clave.map(([a, b]) => h("li", {}, h("b", { text: a }), " " + b)))) : null,
          k === "q" ? fila("Signos", h("ul", { class: "kp-ff-clave" }, Object.entries(f.mascara).map(([a, b]) => h("li", {}, h("span", { class: a === "r" ? "kp-r" : a === "." ? "" : "kp-m-" + a, lang: "he", text: a === "r" ? "[א]" : "א" }), " " + b)))) : null));
    };
    const cuerpo = h("div", { class: "kp-ff" },
      h("p", { class: "kp-ff-int", text: F.estado + " El cotejo compara cada texto con otra digitalización independiente; cada diferencia va a una cola de revisión y se decide observando el impreso o la foto. Las columnas conservan su licencia." }),
      ["tm", "lxx", "sp", "q"].map(bloque),
      h("section", { class: "kp-ff-b" }, h("h3", { class: "kp-ff-t", text: "Versificación y letras" }),
        h("p", {}, enlace(F.versificacion.url, F.versificacion.nombre), " (" + F.versificacion.version + ", " + F.versificacion.licencia + "): " + F.versificacion.nota + "."),
        h("p", { text: F.letras.map((x) => x.nombre + " (" + x.licencia + ")").join(" · ") })),
      h("p", { class: "kp-ff-aviso", text: F.aviso }));
    X.abrirModal(() => X.cajaModal(X.cabModal("Fuentes y fidelidad", "Textos en paralelo · versión del " + F.generado), cuerpo));
    if (typeof foco === "string") setTimeout(() => { const s = document.getElementById("kp-ff-" + foco); const cu = s && s.closest(".m-cuerpo"); if (cu) cu.scrollTop += s.getBoundingClientRect().top - cu.getBoundingClientRect().top - 12; }, 60);
  }

  // ------------------------------------------------------------------ estilo (solo para esta sección)
  const CSS = `
.kp { --kp-he: "KP Hebreo", "KP Samaritano", "KP Fenicio", "Noto Serif Hebrew", "SBL Hebrew", "Ezra SIL", serif; --kp-k1: color-mix(in srgb, var(--oro) 70%, var(--tinta)); --kp-k2: var(--oro-vivo); --kp-k3: color-mix(in srgb, #3f8f6b 80%, var(--tinta)); }
.kp .kp-he, .kp [lang="he"], .kp-ficha-c .kp-he, .kp-lista-p .kp-he, .m-tit .kp-he { font-family: var(--kp-he); }
.kp-cab { text-align: center; margin: 6px auto 22px; max-width: 760px; }
.kp-h1 { font-family: var(--f-display); font-weight: 400; font-size: min(clamp(2rem, 1.4rem + 2.6vw, 3.1rem), 10.5vw); line-height: 1.1; margin: 6px 0 10px; overflow-wrap: anywhere; }
.kp-h1 .kp-he { font-size: .92em; } .kp-h1-c { color: var(--oro); }
.kp-lead { color: var(--tinta-2); font-size: 1.08rem; line-height: 1.55; margin: 0 auto 18px; max-width: 640px; }
.kp-cifras { list-style: none; padding: 0; margin: 0 auto; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1px; background: var(--linea-2); border: 1px solid var(--linea-2); border-radius: var(--radio); overflow: hidden; max-width: 720px; }
.kp-cifras li { background: var(--hoja); padding: 14px 8px; display: grid; gap: 4px; }
.kp-cifras b { font: 400 1.5rem/1 var(--f-display); color: var(--oro); } .kp-cifras span { font: .78rem/1.3 var(--f-ui); color: var(--tenue); }
.kp-estado { max-width: 860px; margin: 0 auto 26px; border: 1px solid color-mix(in srgb, var(--oro) 40%, transparent); border-radius: var(--radio); background: var(--hoja); padding: 18px 20px; }
.kp-estado-cab { display: flex; gap: 12px; align-items: baseline; flex-wrap: wrap; margin-bottom: 12px; } .kp-estado-cab p { margin: 0; flex: 1 1 260px; color: var(--tinta-2); font-size: .95rem; line-height: 1.45; }
.kp-banda-sello { font: 600 .72rem/1 var(--f-ui); letter-spacing: .1em; text-transform: uppercase; color: var(--sobre-oro); background: var(--oro); padding: 6px 10px; border-radius: 999px; white-space: nowrap; }
.kp-estado-rej { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 22px; }
.kp-estado-f { display: grid; gap: 5px; min-width: 0; } .kp-estado-n { font: 400 1.12rem/1.2 var(--f-display); }
.kp-estado-l { display: flex; justify-content: space-between; gap: 10px; font: .8rem/1.3 var(--f-ui); color: var(--tenue); } .kp-estado-l em { font-style: normal; color: var(--tinta); font-variant-numeric: tabular-nums; white-space: nowrap; }
.kp-bar { display: block; height: 6px; border-radius: 99px; background: var(--linea-2); overflow: hidden; } .kp-bar i { display: block; height: 100%; background: var(--oro); transform-origin: left center; border-radius: inherit; }
.kp-bar-q i { background: color-mix(in srgb, var(--oro) 55%, var(--tenue)); } .kp-bar-mano i { background: #3f8f6b; } .kp-bar-vacia { background: repeating-linear-gradient(90deg, var(--linea-2) 0 6px, transparent 6px 10px); }
.kp-estado-pie { font: .82rem/1.45 var(--f-ui); color: var(--tenue); margin: 14px 0 12px; } .kp-estado-pie code { font-size: .78rem; }
.kp-btn, .kp-banda-b { display: inline-flex; align-items: center; gap: 8px; font: 500 .86rem/1 var(--f-ui); color: var(--tinta); background: var(--hoja-2); border: 1px solid var(--linea); border-radius: 999px; padding: 9px 14px; cursor: pointer; }
.kp-btn svg, .kp-banda-b svg, .kp-i svg { width: 18px; height: 18px; color: var(--oro); flex: none; }
.kp-libros { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 16px; max-width: 1180px; margin: 0 auto; }
.kp-libro { background: var(--hoja); border: 1px solid var(--linea-2); border-radius: var(--radio); padding: 18px 18px 16px; }
.kp-libro-t { font: 400 1.45rem/1.2 var(--f-display); margin: 0; } .kp-libro-s { margin: 2px 0 12px; font: .8rem/1.3 var(--f-ui); color: var(--tenue); }
.kp-caps { display: grid; grid-template-columns: repeat(auto-fill, minmax(38px, 1fr)); gap: 6px; }
.kp-capn { position: relative; display: grid; place-items: center; height: 38px; border-radius: 10px; border: 1px solid var(--linea-2); text-decoration: none; color: var(--tinta); font: 500 .9rem/1 var(--f-ui); font-variant-numeric: tabular-nums; }
.kp-capn:hover, .kp-capn:focus-visible { border-color: var(--oro); color: var(--oro); }
.kp-capn-q::after, .kp-punto { content: ""; position: absolute; top: 5px; right: 5px; width: 5px; height: 5px; border-radius: 50%; background: var(--oro); }
.kp-nota { position: relative; text-align: center; font: .8rem/1.4 var(--f-ui); color: var(--tenue); margin: 14px 0; } .kp-nota .kp-punto { position: static; display: inline-block; margin: 0 6px 1px 0; vertical-align: middle; }
.kp-pie { max-width: 860px; margin: 34px auto 10px; text-align: center; font: .74rem/1.5 var(--f-ui); color: var(--tenue); } .kp-pie p { margin: 4px 0; }
.kp-cab-cap { margin-bottom: 14px; } .kp-volver { text-decoration: none; }
.kp-nav { display: grid; grid-template-columns: 40px minmax(0, 15rem) minmax(0, 11rem) 40px; justify-content: center; align-items: center; gap: 8px; }
.kp-sel { font: 500 .92rem/1.2 var(--f-ui); color: var(--tinta); background: var(--hoja); border: 1px solid var(--linea); border-radius: 10px; padding: 8px 10px; max-width: 100%; min-width: 0; }
.kp-flecha { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 50%; border: 1px solid var(--linea); color: var(--tinta); }
.kp-flecha svg { width: 20px; height: 20px; } .kp-flecha-no { opacity: .3; }
.kp-banda { display: flex; align-items: center; justify-content: center; gap: 10px 14px; flex-wrap: wrap; max-width: 1180px; margin: 0 auto 14px; padding: 10px 14px; border-radius: var(--radio); background: color-mix(in srgb, var(--oro) 8%, var(--hoja)); border: 1px solid color-mix(in srgb, var(--oro) 30%, transparent); }
.kp-banda-t { font: .84rem/1.4 var(--f-ui); color: var(--tinta-2); text-align: center; } .kp-banda-b { padding: 7px 12px; font-size: .8rem; }
.kp-ctrl { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px 18px; max-width: 1180px; margin: 0 auto 10px; }
.kp-grupo { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: center; } .kp-grupo-t { font: .76rem/1 var(--f-ui); color: var(--tenue); letter-spacing: .02em; }
.kp-fichas { display: inline-flex; border: 1px solid var(--linea); border-radius: 999px; overflow: hidden; }
.kp-ficha { font: 500 .8rem/1 var(--f-ui); color: var(--tinta-2); background: transparent; border: 0; padding: 8px 11px; cursor: pointer; }
.kp-ficha + .kp-ficha { border-left: 1px solid var(--linea); } .kp-ficha[aria-checked="true"] { background: var(--oro); color: var(--sobre-oro); }
.kp-ley { list-style: none; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 16px; padding: 0; margin: 4px auto 16px; max-width: 1180px; font: .78rem/1.3 var(--f-ui); color: var(--tenue); }
.kp-ley li { display: inline-flex; align-items: center; gap: 6px; } .kp-mu { font-family: var(--kp-he); font-size: 1rem; color: var(--tinta); }
.kp-tabla { max-width: 1240px; margin: 0 auto; border-top: 1px solid var(--linea-2); }
.kp-fila { border-bottom: 1px solid var(--linea-2); content-visibility: auto; contain-intrinsic-size: auto 160px; position: relative; }
.kp-fila-cab { content-visibility: visible; }
.kp-fv, .kp-fila-cab { display: grid; grid-template-columns: 54px repeat(4, minmax(0, 1fr)); gap: 0 18px; padding: 14px 6px; align-items: start; }
.kp-colcab { display: grid; gap: 2px; justify-items: center; text-align: center; position: relative; padding-right: 22px; padding-left: 22px; }
.kp-colcab b { font: 400 1.08rem/1.2 var(--f-display); } .kp-colcab small { font: .74rem/1.2 var(--f-ui); color: var(--tenue); }
.kp-i { position: absolute; top: -2px; right: 0; width: 26px; height: 26px; display: grid; place-items: center; border: 0; background: none; padding: 0; cursor: pointer; opacity: .75; }
.kp-num { display: grid; gap: 8px; justify-items: center; font: 500 .9rem/1 var(--f-ui); color: var(--oro); }
.kp-numv { color: var(--oro); text-decoration: none; font: 400 1.25rem/1 var(--f-display); }
.kp-apb { display: inline-flex; flex-direction: column; align-items: center; gap: 2px; border: 1px solid var(--linea); background: transparent; color: var(--tenue); border-radius: 9px; padding: 5px 4px; font: .62rem/1 var(--f-ui); cursor: pointer; min-width: 44px; }
.kp-apb b { font: 600 .72rem/1 var(--f-ui); color: var(--tinta-2); } .kp-apb[aria-expanded="true"] { border-color: var(--oro); color: var(--oro); }
.kp-c { min-width: 0; overflow-wrap: anywhere; }
.kp-c[lang="he"] { font-family: var(--kp-he); font-size: 1.32rem; line-height: 1.85; text-align: right; }
.kp-c-lxx { font-family: var(--f-griego); font-size: 1.02rem; line-height: 1.75; }
.kp-c-sp .kp-w, .kp-c-q .kp-w { letter-spacing: .01em; }
.kp-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.kp-txt { display: block; } .kp-txt:focus-visible { outline: 2px solid var(--oro); outline-offset: 4px; border-radius: 6px; }
.kp-c-tm .kp-w { cursor: pointer; border-radius: 4px; } .kp-c-tm .kp-w:hover { background: color-mix(in srgb, var(--oro) 14%, transparent); }
.kp-par { font-size: .7em; color: var(--tenue); vertical-align: .15em; }
.kp-qere { color: var(--tinta-2); } .kp-qere-et { font: .6rem/1 var(--f-ui); color: var(--tenue); vertical-align: .55em; direction: ltr; unicode-bidi: isolate; }
.kp-ketiv { color: var(--tinta); }
.kp-vacio { font: .78rem/1.4 var(--f-ui); color: var(--tenue); display: block; text-align: center; direction: ltr; }
.kp-vacio-q { font-size: 1.4rem; line-height: 1; opacity: .5; }
.kp-bl { display: block; } .kp-bl + .kp-bl { margin-top: 8px; } .kp-bl-r { display: block; font: .7rem/1.3 var(--f-ui); color: var(--oro); letter-spacing: .02em; }
.kp-bl-ver { font: .82rem/1.4 var(--f-ui); color: var(--tenue); } .kp-bl-mas { border-left: 2px solid var(--kp-k3); padding-left: 8px; }
.kp-rollo { display: block; } .kp-rollo + .kp-rollo { margin-top: 10px; padding-top: 8px; border-top: 1px dashed var(--linea-2); }
.kp-rollo-r { display: block; text-align: left; font: .7rem/1.35 var(--f-ui); color: var(--tenue); unicode-bidi: isolate; } .kp-rollo-r b { color: var(--oro); font-weight: 600; }
.kp-r { opacity: .42; } .kp-rec-ocu .kp-r { opacity: .5; } .kp-oculto { display: none; }
.kp-m-u { text-decoration: underline dotted; text-underline-offset: .35em; } .kp-m-m { opacity: .45; } .kp-m-x { text-decoration: line-through; opacity: .75; }
.kp-m-c, .kp-m-a { color: var(--tinta-2); text-decoration: underline; text-decoration-style: double; text-underline-offset: .35em; }
.kp-vacat { font: italic .78rem/1 var(--f-ui); color: var(--tenue); direction: ltr; unicode-bidi: isolate; }
.kp-paleo { font-family: "KP Fenicio", var(--kp-he); }
.kp-capv.kp-dif-lec .kp-k2, .kp-capv.kp-dif-tod .kp-k2 { background: color-mix(in srgb, var(--kp-k2) 24%, transparent); box-shadow: inset 0 -2px 0 var(--kp-k2); border-radius: 3px; }
.kp-capv.kp-dif-lec .kp-k3, .kp-capv.kp-dif-tod .kp-k3 { box-shadow: inset 0 0 0 1px var(--kp-k3); border-radius: 4px; color: var(--kp-k3); }
.kp-capv.kp-dif-tod .kp-k1 { box-shadow: inset 0 -1.5px 0 var(--kp-k1); }
.kp-capv:not(.kp-dif-nin) .kp-c-tm .kp-falta { text-decoration: underline dashed var(--kp-k3); text-underline-offset: .4em; text-decoration-thickness: 1.5px; }
.kp-ley .kp-k1 { box-shadow: inset 0 -1.5px 0 var(--kp-k1); } .kp-ley .kp-k2 { background: color-mix(in srgb, var(--kp-k2) 24%, transparent); box-shadow: inset 0 -2px 0 var(--kp-k2); } .kp-ley .kp-k3 { box-shadow: inset 0 0 0 1px var(--kp-k3); color: var(--kp-k3); border-radius: 4px; }
.kp-ley .kp-falta { text-decoration: underline dashed var(--kp-k3); text-underline-offset: .4em; } .kp-ley .kp-r { opacity: .42; }
.kp-capv.kp-cot-si .kp-f16, .kp-ley .kp-f16 { text-decoration: underline dotted color-mix(in srgb, var(--tenue) 80%, transparent); text-underline-offset: .32em; text-decoration-thickness: 1.5px; }
.kp-n6 { text-decoration: overline dotted color-mix(in srgb, var(--tenue) 70%, transparent); }
.kp-ap { padding: 2px 6px 16px 72px; }
.kp-ap-b { margin: 8px 0 0; } .kp-ap-t { font: 600 .82rem/1.3 var(--f-ui); letter-spacing: .03em; color: var(--oro); margin: 10px 0 4px; }
.kp-ap-l { list-style: none; padding: 0; margin: 0; display: grid; gap: 5px; font: .86rem/1.5 var(--f-ui); color: var(--tinta-2); }
.kp-ap-cat { display: inline-block; font: 600 .68rem/1.2 var(--f-ui); color: var(--tenue); background: var(--hoja-2); border: 1px solid var(--linea-2); border-radius: 6px; padding: 3px 6px; margin-right: 6px; vertical-align: .08em; }
.kp-ap-w { font-family: var(--kp-he); font-size: 1.08rem; } .kp-ap-l [lang="grc"] { font-family: var(--f-griego); font-size: .95rem; }
.kp-ap-nota { font: .84rem/1.45 var(--f-ui); color: var(--tenue); margin: 8px 0 0; }
.kp-fila::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: color-mix(in srgb, var(--oro) 12%, transparent); opacity: 0; }
.kp-foco::before { animation: kp-foco 2.4s ease-out both; }
html[data-mov="no"] .kp-foco::before { animation: none; opacity: 0; }
@keyframes kp-foco { 0% { opacity: 1; } 100% { opacity: 0; } }
.kp-ficha-c { display: grid; gap: 4px; } .kp-ficha-w { font-size: 1.5rem; }
.kp-fs { padding: 12px 0; border-bottom: 1px solid var(--linea-2); } .kp-fs:last-child { border-bottom: 0; }
.kp-fs-t { font: 600 .82rem/1.3 var(--f-ui); letter-spacing: .03em; color: var(--oro); margin: 0 0 8px; }
.kp-fs p { margin: 4px 0; line-height: 1.5; } .kp-fs-lema .kp-he { font-size: 1.7rem; } .kp-fs-lema small { font: .8rem/1 var(--f-ui); color: var(--tenue); }
.kp-fs-et { color: var(--tenue); font: .82rem/1.4 var(--f-ui); } .kp-fs-morf, .kp-fs-base { font: .9rem/1.5 var(--f-ui); }
.kp-fs-pend { font-style: italic; color: var(--tinta-2); } .kp-fs-base { color: var(--tinta-2); font-size: .84rem; } .kp-fs-cred { font: .72rem/1.45 var(--f-ui); color: var(--tenue); }
.kp-fs-nota { font: .84rem/1.45 var(--f-ui); color: var(--tinta-2); }
.kp-lista-p { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; } .kp-btn-p { width: 100%; justify-content: flex-start; border-radius: 12px; }
.kp-btn-p .kp-he { font-size: 1.3rem; } .kp-btn-p small { color: var(--tenue); text-align: left; }
.kp-ff { display: grid; gap: 6px; } .kp-ff-int { color: var(--tinta-2); line-height: 1.5; margin: 0 0 6px; }
.kp-ff-b { border-top: 1px solid var(--linea-2); padding-top: 12px; } .kp-ff-t { font: 400 1.25rem/1.2 var(--f-display); margin: 0 0 8px; }
.kp-ff-dl { margin: 0; display: grid; gap: 8px; } .kp-ff-f { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 10px; }
.kp-ff-f dt { font: .78rem/1.45 var(--f-ui); color: var(--tenue); } .kp-ff-f dd { margin: 0; font: .86rem/1.5 var(--f-ui); color: var(--tinta-2); overflow-wrap: anywhere; } .kp-ff-f dd p { margin: 0 0 4px; }
.kp-ff-clave { list-style: none; padding: 0; margin: 0; display: grid; gap: 3px; } .kp-ff-clave b { display: inline-block; min-width: 2.4em; color: var(--tinta); }
.kp-ff-aviso { font: .76rem/1.5 var(--f-ui); color: var(--tenue); border-top: 1px solid var(--linea-2); padding-top: 12px; }
@media (max-width: 1023px) {
  .kp-fila-cab { display: none; }
  .kp-fv { grid-template-columns: 48px minmax(0, 1fr) minmax(0, 1fr); grid-template-areas: "n tm lxx" "n sp lxx" "n q lxx"; gap: 10px 16px; }
  .kp-fv > .kp-num { grid-area: n; } .kp-fv > .kp-c-tm { grid-area: tm; } .kp-fv > .kp-c-sp { grid-area: sp; } .kp-fv > .kp-c-q { grid-area: q; } .kp-fv > .kp-c-lxx { grid-area: lxx; }
  .kp-c::before { content: attr(data-et); display: block; font: 600 .74rem/1.3 var(--f-ui); letter-spacing: .03em; color: var(--tenue); text-align: left; direction: ltr; margin-bottom: 2px; }
  .kp-c-vacia { display: none; }
  .kp-ap { padding-left: 62px; }
  .kp-estado-rej { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 759px) {
  .kp-fv { grid-template-columns: 40px minmax(0, 1fr); grid-template-areas: "n tm" "n sp" "n q" "n lxx"; gap: 10px 10px; padding: 12px 2px; }
  .kp-c[lang="he"] { font-size: 1.22rem; line-height: 1.8; }
  .kp-ap { padding: 2px 2px 14px 50px; }
  .kp-cifras { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .kp-ff-f { grid-template-columns: minmax(0, 1fr); gap: 2px; }
  .kp-grupo { flex-direction: column; gap: 5px; }
  .kp-ficha { padding: 8px 9px; }
  .kp-nav { grid-template-columns: 40px minmax(0, 1fr) minmax(0, .8fr) 40px; gap: 6px; }
}
`;

  window.BiExParalelos = { iniciar, mostrar };
})();
