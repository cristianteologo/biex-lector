/* BiEx · motor del buscador (navegador y Node). Sin dependencias.
   Reconoce citas, libros, escenas, nombres, palabras griegas, preguntas de ayuda y texto libre. El texto libre se busca en
   la traducción de BiEx y, sin mostrarlo nunca, en el vocabulario de otras traducciones (para encontrar un verso aunque
   se recuerde con otras palabras), además de por conceptos (palabras griegas de la idea buscada). */
(function (raiz) {
  "use strict";
  const BQ = {};

  // ---------------------------------------------------------------- normalización y tolerancia a homógrafos/diacríticos/erratas
  const MARCAS = /[̀-ͯ͂̓᷀ͅ-᷿]/g;
  const MODIF = /[ʰ-˿⁰-ⁿᵃ-ᶿ`´῾᾿'’]/g;
  BQ.sinMarcas = (s) => String(s || "").normalize("NFD").replace(MARCAS, "").normalize("NFC");
  BQ.norm = (s) => BQ.sinMarcas(String(s || "").toLowerCase()).replace(/ñ/g, "n").replace(/ŋ/g, "n").replace(/ς/g, "σ");
  const LETRA = /[a-z0-9α-ω]+/g;
  BQ.palabras = (s) => (BQ.norm(s).replace(MODIF, "").match(LETRA) || []);
  BQ.griego = (s) => /[Ͱ-Ͽἀ-῿]/.test(String(s || ""));
  BQ.esMixto = (w) => /[a-z]/.test(String(w || "")) && /[α-ω]/.test(String(w || ""));
  const TL_GR = { α: "a", β: "b", γ: "g", δ: "d", ε: "e", ζ: "z", η: "e", θ: "th", ι: "i", κ: "k", λ: "l", μ: "m", ν: "n", ξ: "x", ο: "o", π: "p", ρ: "r", σ: "s", τ: "t", υ: "u", φ: "f", χ: "ch", ψ: "ps", ω: "o" };
  const LAT_A_GR = { a: "α", b: "β", c: "κ", d: "δ", e: "ε", f: "φ", g: "γ", h: "", i: "ι", k: "κ", l: "λ", m: "μ", n: "ν", o: "ο", p: "π", q: "κ", r: "ρ", s: "σ", t: "τ", u: "υ", v: "υ", w: "ω", x: "ξ", y: "υ", z: "ζ" };
  // Pliega griego, formas híbridas (Prompt B) y homógrafos griego/latino a latino plano sin marcas
  BQ.aLatino = (s) => {
    let x = BQ.norm(s).replace(MODIF, "");
    x = x.replace(/γ([γκξχ])/g, "n$1");
    let out = "";
    for (const ch of x) out += TL_GR[ch] != null ? TL_GR[ch] : ch;
    return out;
  };
  // Convierte una forma griega o mixta (homógrafos latinos o híbrido Prompt B) a griego normalizado
  BQ.aGriego = (s) => {
    let x = BQ.norm(s).replace(MODIF, "");
    x = x.replace(/ds/g, "θ").replace(/cs/g, "ξ").replace(/ps/g, "ψ").replace(/ch/g, "χ").replace(/th/g, "θ").replace(/ph/g, "φ").replace(/rh/g, "ρ");
    let out = "";
    for (const ch of x) out += LAT_A_GR[ch] != null ? LAT_A_GR[ch] : ch;
    return out;
  };
  const vocalGr = (s) => String(s || "").replace(/η/g, "ε").replace(/ω/g, "ο");
  const pliegaTokenEs = (w) => (BQ.esMixto(w) ? BQ.aLatino(w).replace(/[^a-z0-9]/g, "") : w);

  const VACIAS_ES = new Set(("a al ante bajo cabe con contra de del desde durante e el ella ellas ello ellos en entre era eran eres es esa esas ese eso esos esta estas este esto estos fue fueron ha han has hasta he la las le les lo los mas me mi mis muy ni no nos nosotros o os para pero por que quien se si sin sino so sobre su sus te ti tu tus u un una uno unos unas y ya yo cual cuales como cuando donde porque pues tambien incluso aun asi esto aquel aquella aquellos aquellas otro otra otros otras todo toda todos todas cada mismo misma hay ser estar sea son estan estaba estaban fue habia han hemos haber tiene tienen tenia dijo dice decia dicho entonces luego mientras ser cosa cosas algo alguien alguno alguna nada nadie quiero busco buscar donde dice habla texto verso versiculo versiculos pasaje pasajes cita biblia parte capitulo libro necesito acerca significa explica explicame saber entender puedo debo hacer siento estoy tengo consejo biblico biblica nueva voluntad").split(" "));
  const VACIAS_EN = new Set(("a an and are as at be but by for from had has have he her him his i in into is it its me my not of on or our out shall she so than that the their them then there these they this those thou thee thy to unto up us was we were what when which who whom will with ye you your yea also said say says saith").split(" "));
  BQ.vaciaEs = (w) => VACIAS_ES.has(w);

  // Sinónimos cotidianos del español actual (peso secundario: ayudan a encontrar pasajes cuando se busca con vocabulario moderno)
  const SINONIMOS = {
    ansiedad: ["afanar", "preocupar", "angustia", "inquietud", "ansioso"],
    ansioso: ["afanar", "preocupar", "angustia", "inquietud"],
    estres: ["fatiga", "carga", "descanso", "preocupar", "angustia"],
    depresion: ["tristeza", "angustia", "abatido", "consuelo", "animo"],
    deprimido: ["tristeza", "angustia", "abatido", "consuelo"],
    tristeza: ["triste", "llorar", "dolor", "consuelo", "gozo"],
    triste: ["tristeza", "llorar", "consuelo", "gozo"],
    soledad: ["solo", "abandonar", "desamparar", "consuelo"],
    solo: ["soledad", "abandonar", "desamparar"],
    miedo: ["temor", "temer", "espanto", "valor", "animo"],
    temor: ["miedo", "temer", "confianza"],
    dinero: ["riqueza", "plata", "tesoro", "codicia", "avaricia"],
    finanzas: ["riqueza", "tesoro", "dinero", "administrar", "deuda"],
    economia: ["riqueza", "tesoro", "dinero", "trabajo", "sustento"],
    trabajo: ["obra", "labor", "trabajar", "salario", "diligente"],
    matrimonio: ["marido", "esposo", "esposa", "mujer", "casar", "boda"],
    pareja: ["marido", "esposo", "esposa", "mujer", "casar"],
    divorcio: ["repudiar", "divorciar", "separar", "marido", "mujer"],
    familia: ["casa", "hijos", "padre", "madre", "hermanos"],
    amistad: ["amigo", "hermano", "companero", "amor"],
    orgullo: ["soberbia", "altivo", "arrogante", "humildad"],
    soberbia: ["orgullo", "altivo", "arrogante", "humildad"],
    humildad: ["humilde", "manso", "sencillo", "pequeno"],
    paciencia: ["paciente", "perseverancia", "aguantar", "longanimidad"],
    perdon: ["perdonar", "remision", "misericordia", "compasion"],
    perdonar: ["perdon", "remision", "misericordia", "ofensa"],
    oracion: ["orar", "ruego", "suplica", "peticion", "clamar"],
    orar: ["oracion", "ruego", "suplica", "pedir", "clamar"],
    rezar: ["oracion", "orar", "ruego", "suplica"],
    milagro: ["senal", "prodigio", "maravilla", "sanar", "poder"],
    sanidad: ["sanar", "curar", "enfermo", "salud"],
    enfermedad: ["enfermo", "dolencia", "sanar", "curar"],
    curar: ["sanar", "sanidad", "enfermo"],
    ayuno: ["ayunar", "abstener", "oracion"],
    bautismo: ["bautizar", "inmersion", "agua"],
    inmersion: ["bautizar", "bautismo", "agua"],
    resurreccion: ["resucitar", "levantar", "vida"],
    gratitud: ["gracias", "agradecer", "alabanza"],
    agradecimiento: ["gracias", "agradecer", "alabanza"],
    alegria: ["gozo", "alegre", "regocijar"],
    gozo: ["alegria", "alegre", "regocijar"],
    enojo: ["ira", "enojar", "colera", "furor", "airar"],
    rabia: ["ira", "enojo", "furor"],
    envidia: ["envidiar", "celos", "codicia"],
    celos: ["envidia", "rivalidad"],
    tentacion: ["tentar", "prueba", "pecado"],
    duda: ["dudar", "incredulo", "fe", "confianza"],
    sufrimiento: ["padecer", "sufrir", "afliccion", "tribulacion", "dolor"],
    dolor: ["padecer", "afliccion", "sufrir", "consuelo"],
    liderazgo: ["pastor", "anciano", "servir", "guiar"],
    lider: ["pastor", "anciano", "servir", "guiar"],
    autoestima: ["valor", "hijo", "amado", "hechura", "humilde"],
    esperanza: ["esperar", "confianza", "promesa"],
    sabiduria: ["sabio", "entendimiento", "discernimiento", "prudencia"],
    mentira: ["mentir", "engano", "falso", "verdad"],
    chisme: ["murmurar", "calumnia", "lengua", "detractor"],
    pecado: ["pecar", "transgresion", "iniquidad", "arrepentimiento"],
    arrepentimiento: ["arrepentir", "conversion", "volver", "perdon"],
    cielo: ["reino", "gloria", "trono"],
    infierno: ["gehena", "hades", "fuego", "juicio", "condenacion"],
    demonio: ["espiritu", "inmundo", "satanas"],
    diablo: ["satanas", "enemigo", "tentador"],
    angel: ["mensajero", "cielo"],
    juicio: ["juzgar", "tribunal", "justicia"],
    justicia: ["justo", "recto", "equidad"],
    misericordia: ["compasion", "piedad", "gracia"],
    libertad: ["libre", "esclavo", "yugo"],
    servicio: ["servir", "siervo", "ministerio", "diacono"],
    generosidad: ["generoso", "ofrenda", "limosna", "compartir"],
    diezmo: ["ofrenda", "primicia"],
    ayuda: ["ayudar", "socorrer", "auxilio", "amparo"],
    proteccion: ["guardar", "proteger", "librar", "refugio", "escudo"]
  };

  // Raíces del español (ligeras: plurales, género, terminaciones verbales frecuentes)
  const SUF_ES = ["aciones", "acion", "amientos", "amiento", "imientos", "imiento", "aremos", "eremos", "iremos", "abamos", "iamos", "aramos", "ieramos", "ieron", "aron", "asteis", "isteis", "aban", "abas", "aran", "eran", "iran", "arian", "erian", "irian", "arais", "ando", "iendo", "yendo", "ados", "adas", "idos", "idas", "ado", "ada", "ido", "ida", "aba", "amos", "emos", "imos", "ar", "er", "ir", "an", "en"];
  BQ.raizEs = function (w) {
    if (w.length <= 3 || /^\d+$/.test(w)) return w;
    if (w.endsWith("ces") && w.length > 4) w = w.slice(0, -3) + "z";
    else if (/[^aeiou]es$/.test(w) && w.length > 4) w = w.slice(0, -2);
    else if (w.endsWith("s") && w.length > 3) w = w.slice(0, -1);
    if (w.endsWith("mente") && w.length > 7) w = w.slice(0, -5);
    for (const s of SUF_ES) if (w.length - s.length >= 3 && w.endsWith(s)) { w = w.slice(0, -s.length); break; }
    if (w.length > 3 && /[aeo]$/.test(w)) w = w.slice(0, -1);
    return w;
  };
  BQ.raizEn = function (w) {
    if (w.length <= 3 || /^\d+$/.test(w)) return w;
    if (w.endsWith("ies") && w.length > 4) w = w.slice(0, -3) + "y";
    else if (w.endsWith("sses")) w = w.slice(0, -2);
    else if (/(ch|sh|x|z|ss)es$/.test(w)) w = w.slice(0, -2);
    else if (w.endsWith("s") && !w.endsWith("ss") && w.length > 3) w = w.slice(0, -1);
    for (const s of ["ingly", "edly", "ing", "eth", "est", "ed", "ly"]) if (w.length - s.length >= 3 && w.endsWith(s)) { w = w.slice(0, -s.length); break; }
    if (/([bdfgmnprt])\1$/.test(w)) w = w.slice(0, -1);
    if (w.endsWith("e") && w.length > 4) w = w.slice(0, -1);
    return w;
  };
  // Nombres propios: no se reducen a raíz («Tomás» no es «tomar»). La lista viaja dentro del índice (campo n).
  let NOMBRES = new Set();
  BQ.fijarNombres = (lista) => { NOMBRES = new Set((lista || []).map((w) => BQ.norm(w))); };
  BQ.esNombre = (w) => NOMBRES.has(w);
  BQ.raizEsN = (w) => (NOMBRES.has(w) ? w : BQ.raizEs(w));
  const SEMI_VACIAS_ES = new Set(["nueva", "voluntad"]);
  BQ.terminosEs = (s) => {
    const ps = BQ.palabras(s).filter((w) => !BQ.griego(w) || BQ.esMixto(w)).map(pliegaTokenEs).filter(Boolean);
    const fin = ps.filter((w) => !VACIAS_ES.has(w));
    return (fin.length ? fin : ps.filter((w) => SEMI_VACIAS_ES.has(w))).map(BQ.raizEsN);
  };
  BQ.terminosEn = (s) => BQ.palabras(s).filter((w) => !VACIAS_EN.has(w) && !BQ.griego(w)).map(BQ.raizEn);
  // Clave fonética del español (para errores de escritura: b/v, c/s/z, ll/y, h muda, qu/k, g/j)
  BQ.fonetica = (w) => w.replace(/h/g, "").replace(/v/g, "b").replace(/z/g, "s").replace(/c([ei])/g, "s$1").replace(/qu/g, "k").replace(/c/g, "k").replace(/ll/g, "y").replace(/g([ei])/g, "j$1").replace(/(.)\1/g, "$1");

  // ---------------------------------------------------------------- índice (formato compacto)
  const desB64 = (s) => {
    if (typeof atob === "function") { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
    return new Uint8Array(Buffer.from(s, "base64"));
  };
  function leerVarints(u) { const out = []; let x = 0, sh = 0; for (const b of u) { x |= (b & 127) << sh; if (b & 128) sh += 7; else { out.push(x >>> 0); x = 0; sh = 0; } } return out; }
  function campo(c) {
    const terminos = c.t ? c.t.split("\n") : null;
    const off = leerVarints(desB64(c.o));
    let acc = 0; const ini = off.map((d) => (acc += d));
    const post = desB64(c.p);
    const lens = c.l ? desB64(c.l) : null;
    let suma = 0; if (lens) for (const x of lens) suma += x;
    const mapa = new Map();
    if (terminos) terminos.forEach((t, i) => mapa.set(t, i));
    return { terminos, ini, post, lens, media: lens ? suma / Math.max(1, lens.length) : 1, mapa, n: off.length };
  }
  function postings(C, i) {
    const a = C.ini[i], z = i + 1 < C.ini.length ? C.ini[i + 1] : C.post.length;
    const out = []; let x = 0, sh = 0, prev = -1, esperaTf = false, ult = null;
    for (let k = a; k < z; k++) {
      const b = C.post[k]; x |= (b & 127) << sh;
      if (b & 128) { sh += 7; continue; }
      if (esperaTf) { ult[1] = x + 1; esperaTf = false; }
      else { const d = x >>> 1, tf = x & 1; prev = prev + d + 1; ult = [prev, 1]; out.push(ult); if (tf) esperaTf = true; }
      x = 0; sh = 0;
    }
    return out;
  }
  BQ.preparar = function (I) {
    const R = { versos: [], porRef: new Map(), campos: {} };
    for (const [lib, caps] of I.v) for (const [cap, a, z, falta] of caps) for (let v = a; v <= z; v++) {
      if (falta && falta.includes(v)) continue;
      R.porRef.set(lib + " " + cap + ":" + v, R.versos.length);
      R.versos.push([lib, cap, v]);
    }
    for (const [k, c] of Object.entries(I.c)) R.campos[k] = campo(c);
    R.N = R.versos.length;
    if (I.n) BQ.fijarNombres(I.n);
    return R;
  };
  // Conceptos: [[palabras], [lemas], propio?] → palabras sueltas por raíz y frases completas
  BQ.conceptos = function (lista) {
    const pal = new Map(), frases = [], nombres = [];
    // (12-nov-2026) los nombres propios (tercer valor) se guardan también enteros, para hallarlos por su comienzo («Jac» → Jacobo, Jacob)
    for (const [palabras, lemas, propio] of lista || []) if (propio) for (const p of palabras) { const ws = BQ.palabras(p); if (ws.length === 1 && ws[0].length >= 3) nombres.push([ws[0], lemas]); }
    for (const [palabras, lemas] of lista || []) for (const p of palabras) {
      const ws = BQ.palabras(p);
      if (!ws.length) continue;
      if (ws.length === 1) {
        const k = BQ.raizEsN(ws[0]);
        const a = pal.get(k) || []; for (const l of lemas) if (!a.includes(l)) a.push(l); pal.set(k, a);
      } else frases.push([" " + ws.join(" ") + " ", lemas]);
    }
    return { pal, frases, nombres };
  };
  BQ.postingsDe = (R, campoK, termino) => {
    const C = R.campos[campoK]; if (!C) return [];
    const i = typeof termino === "number" ? termino : C.mapa.get(termino);
    return i == null || i < 0 || i >= C.n ? [] : postings(C, i);
  };

  // ---------------------------------------------------------------- libros y citas
  // ctx.libros: [{c, n, t, he?, alias: [...], caps: [{c, total}]}]
  const ORD = { primera: "1", primero: "1", primer: "1", "1a": "1", "1ra": "1", i: "1", segunda: "2", segundo: "2", "2a": "2", "2da": "2", ii: "2", tercera: "3", tercero: "3", "3a": "3", "3ra": "3", iii: "3" };
  BQ.aliasLibros = {
    MAT: ["mt", "mat", "mtt", "mateo", "matthew", "matt", "matityahu", "mattityahu", "mattay", "evangelio de mateo"],
    MRK: ["mc", "mr", "mar", "mrc", "mk", "mrk", "marcos", "marco", "mark", "markos", "evangelio de marcos"],
    LUK: ["lc", "lu", "luc", "lk", "luk", "lucas", "luke", "loukas", "evangelio de lucas"],
    JHN: ["jn", "jua", "joh", "jhn", "yoh", "juan", "john", "yohanan", "evangelio de juan"],
    ACT: ["hch", "hech", "hec", "hc", "act", "hechos", "hechos de los apostoles", "acts", "actos", "praxeis", "pracseis", "hechos del espiritu santo"],
    ROM: ["ro", "rom", "rm", "rms", "romanos", "romans", "hromaioi", "romaioi", "carta a los romanos"],
    "1CO": ["1co", "1cor", "1c", "1 corintios", "1 corinthians", "1 korinthioi", "1 corintioi", "1 korinthios"],
    "2CO": ["2co", "2cor", "2c", "2 corintios", "2 corinthians", "2 korinthioi", "2 corintioi", "2 korinthios"],
    GAL: ["ga", "gal", "galatas", "galatians", "galatai"],
    EPH: ["ef", "efe", "efs", "eph", "efesios", "ephesians", "efesioi"],
    PHP: ["flp", "fil", "filip", "fp", "php", "phil", "filipenses", "philippians", "filippesioi"],
    COL: ["col", "cl", "cls", "colosenses", "colossians", "kolossaeis"],
    "1TH": ["1ts", "1tes", "1th", "1tess", "1 tesalonicenses", "1 thessalonians", "1 thessalonikeis", "1 tesalonikeis"],
    "2TH": ["2ts", "2tes", "2th", "2tess", "2 tesalonicenses", "2 thessalonians", "2 thessalonikeis", "2 tesalonikeis"],
    "1TI": ["1ti", "1tim", "1tm", "1 timoteo", "1 timothy", "1 timotheos", "1 timodseos"],
    "2TI": ["2ti", "2tim", "2tm", "2 timoteo", "2 timothy", "2 timotheos", "2 timodseos"],
    TIT: ["tit", "tt", "tito", "titus", "titos"],
    PHM: ["flm", "fm", "phm", "filem", "filemon", "philemon"],
    HEB: ["heb", "hb", "hebreos", "hebrews", "ivrim", "ibrim"],
    JAS: ["stg", "st", "sgo", "stgo", "sant", "jc", "jac", "jas", "jm", "jms", "santiago", "jacobo", "james", "yaaqov", "yaaqob"],
    "1PE": ["1p", "1pe", "1ped", "1pd", "1pt", "1pet", "1 pedro", "1 peter", "1 petros", "1 kefa"],
    "2PE": ["2p", "2pe", "2ped", "2pd", "2pt", "2pet", "2 pedro", "2 peter", "2 petros", "2 kefa"],
    "1JN": ["1jn", "1jua", "1jo", "1j", "1 juan", "1 john", "1 yohanan", "1 ioannes"],
    "2JN": ["2jn", "2jua", "2jo", "2j", "2 juan", "2 john", "2 yohanan", "2 ioannes"],
    "3JN": ["3jn", "3jua", "3jo", "3j", "3 juan", "3 john", "3 yohanan", "3 ioannes"],
    JUD: ["jud", "jd", "jds", "judas", "jude", "yehudah"],
    REV: ["ap", "apoc", "apc", "rv", "apocalipsis", "apokalupsis", "rev", "revelacion", "revelation", "hazon", "hitgalut"],
  };
  function claveLibro(s) {
    const sinTipo = (x) => x.replace(/^(evangelio|carta|epistola|libro) (segun |de |a |del )?(san |los |las |el |la )?/, "");
    let k = BQ.aLatino(s).replace(/ds/g, "th").replace(/cs/g, "x").replace(/[.,;:]/g, " ").replace(/\s+/g, " ").trim();
    k = sinTipo(k.replace(/^(el |la |los |las )/, ""));
    const m = k.match(/^(primera|primero|primer|segunda|segundo|tercera|tercero|1a|1ra|2a|2da|3a|3ra|iii|ii|i)\s+(de |a )?(.*)$/);
    if (m) k = ORD[m[1]] + " " + sinTipo(m[3]).replace(/^(los |las |el |la )/, "");
    k = k.replace(/^([123])\s*/, "$1 ");
    return k;
  }
  const clavesLibro = new Map();
  BQ.libroPorNombre = function (s, libros) {
    const kk = claveLibro(s).replace(/\s+/g, "");
    if (!kk) return null;
    let mejor = null, md = 9;
    for (const b of libros) {
      let nombres = clavesLibro.get(b.c);
      if (!nombres) { nombres = [b.c, b.n, b.t || "", ...(BQ.aliasLibros[b.c] || [])].map((x) => claveLibro(x).replace(/\s+/g, "")).filter(Boolean); clavesLibro.set(b.c, nombres); }
      for (const nn of nombres) {
        if (nn === kk) return b;
        if (kk.length >= 4 && nn.length >= 4 && /^[123]?[a-z]/.test(kk)) {
          const d = BQ.distancia(kk, nn, 2);
          if (d < md && d <= (kk.length >= 9 ? 2 : 1)) { md = d; mejor = b; }
        }
      }
    }
    return mejor;
  };
  // Cita: «Jn 3:16», «Juan 3», «1 Co 13:4-7», «primera de corintios 13», «Mc 1,1»
  BQ.cita = function (q, libros) {
    const s = String(q || "").trim();
    const m = s.match(/^\s*((?:[123]|i{1,3}|primera|segunda|tercera|primer[oa]?|segund[oa]|tercer[oa]?)?\s*[^\d:]+?)\.?\s*(\d{1,3})(?:\s*[:.,]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?\s*$/i);
    if (!m) { const b = BQ.libroPorNombre(s, libros); return b ? { b, cap: null, v: null } : null; }
    const b = BQ.libroPorNombre(m[1], libros);
    if (!b) return null;
    const cap = Math.max(1, Math.min(+m[2], b.caps.length));
    return { b, cap, v: m[3] ? +m[3] : null, hasta: m[4] ? +m[4] : null };
  };
  BQ.distancia = function (a, b, tope) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > (tope == null ? 99 : tope)) return 99;
    let prev2 = null, prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i]; let mn = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          const tr = prev2[j - 2] + 1;
          if (tr < v) v = tr;
        }
        cur[j] = v;
        if (v < mn) mn = v;
      }
      if (tope != null && mn > tope) return 99;
      prev2 = prev; prev = cur;
    }
    return prev[b.length];
  };

  // ---------------------------------------------------------------- texto libre
  // Pesos de cada campo: b (traducción BiEx), e (otras traducciones en español), i (en inglés), g (palabras griegas)
  // (1-nov-2026) el texto de BiEx ya cubre casi todas las palabras: pesa más que las otras traducciones
  const PESO = { b: 1.5, e: 0.9, i: 0.8, g: 1.1 };
  function bm25(C, posts, N) {
    const df = posts.length || 1;
    const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
    const k1 = 1.2, bb = 0.75;
    const out = new Map();
    for (const [d, tf] of posts) {
      const len = C.lens ? C.lens[d] || C.media : C.media;
      out.set(d, idf * (tf * (k1 + 1)) / (tf + k1 * (1 - bb + bb * len / C.media)));
    }
    return out;
  }
  // Corrige una palabra que no está en el vocabulario (distancia de edición o clave fonética)
  BQ.corregir = function (R, k, t) {
    const C = R.campos[k]; if (!C || !C.terminos || C.mapa.has(t) || t.length < 4) return null;
    const tope = t.length >= 8 ? 2 : 1;
    const fo = BQ.fonetica(t);
    let mejor = null, md = 9, mdf = 0;
    for (let i = 0; i < C.terminos.length; i++) {
      const x = C.terminos[i];
      if (Math.abs(x.length - t.length) > tope || x[0] !== t[0] && BQ.fonetica(x[0]) !== fo[0]) continue;
      const d = BQ.fonetica(x) === fo ? 0.5 : BQ.distancia(t, x, tope);
      if (d > tope) continue;
      const df = (C.ini[i + 1] || C.post.length) - C.ini[i];
      if (d < md || (d === md && df > mdf)) { md = d; mdf = df; mejor = x; }
    }
    return mejor;
  };
  // Respaldo ligero por prefijo (raíces de >= 5 letras que comparten el inicio en b/e) cuando una palabra no tiene coincidencia exacta
  function prefijoEs(R, t) {
    if (!t || t.length < 5) return [];
    const out = [], p = t.slice(0, Math.min(t.length, 6));
    for (const k of ["b", "e"]) {
      const C = R.campos[k]; if (!C || !C.terminos) continue;
      for (const x of C.terminos) {
        if (x.startsWith(p) && !out.includes(x)) { out.push(x); if (out.length >= 4) return out; }
      }
    }
    return out;
  }
  // conceptos: Map(raíz española → [índices de lema]); lemas de la consulta griega directa en ctx.lemasGriegos
  BQ.versos = function (R, q, ctx) {
    ctx = ctx || {};
    const crudo = BQ.palabras(q).filter((w) => !BQ.griego(w) || BQ.esMixto(w)).map(pliegaTokenEs).filter(Boolean);
    // «voluntad» y «nueva» (SEMI_VACIAS_ES) se buscan cuando son lo buscado, como en BQ.terminosEs; el índice ya las guarda
    const hayLlenas = crudo.some((w) => !VACIAS_ES.has(w) && !VACIAS_EN.has(w));
    // cada palabra de la consulta es una «idea»; todo lo que la representa (raíz española, inglesa, lemas) cuenta para ella
    const terminosB = new Map(), terminosSin = new Map(), terminosI = new Map(), lemas = new Map(), correcciones = [];
    let ideas = 0;
    crudo.forEach((w, i) => {
      if ((VACIAS_ES.has(w) && (hayLlenas || !SEMI_VACIAS_ES.has(w))) || VACIAS_EN.has(w)) return;
      const re = BQ.raizEsN(w), ri = BQ.raizEn(w);
      let tE = re, tI = ri;
      const enEs = tE && (R.campos.b.mapa.has(tE) || R.campos.e.mapa.has(tE));
      const enEn = tI && R.campos.i.mapa.has(tI);
      const latin = ctx.latin && w.length >= 4 ? (enEs || enEn ? (ctx.latin.getExact ? ctx.latin.getExact(w) : ctx.latin.get(w)) : ctx.latin.get(w)) : null; // palabra griega escrita con letras latinas («agape», «logos», «markos»)
      // (12-nov-2026) el comienzo de un nombre lleva al nombre exacto: «jac» → Jacobo y Jacob (Yaʿăqṓḇ), «sant» → Santiago
      const nombres = ctx.conceptos && ctx.conceptos.nombres;
      if (nombres && w.length >= 3 && !enEs && !enEn && !latin && !(tE && (ctx.conceptos.pal.get(tE) || []).length)) {
        const pref = nombres.filter(([k]) => k.length > w.length && k.startsWith(w)).slice(0, 8);
        if (pref.length) {
          correcciones.push([w, pref.map(([k]) => k)]);
          for (const [, ls] of pref) for (const li of ls) if (!lemas.has(li)) lemas.set(li, [0.85, i]);
          return;
        }
      }
      // Expansión por sinónimos del español cotidiano (peso secundario para ampliar la cobertura sin desplazar coincidencias exactas)
      const sins = SINONIMOS[w] || SINONIMOS[re];
      if (sins) {
        for (const s of sins) {
          const rs = BQ.raizEsN(s);
          if (rs && rs !== tE && !terminosSin.has(rs)) terminosSin.set(rs, [enEs ? 0.55 : 0.78, i]);
          if (ctx.conceptos && rs) for (const li of ctx.conceptos.pal.get(rs) || []) if (!lemas.has(li)) lemas.set(li, [enEs ? 0.55 : 0.72, i]);
        }
      }
      if (tE && !enEs && !enEn) {
        if (latin) tE = null;
        else if (!(ctx.vocab && ctx.vocab.has(tE)) && !sins) {
          const c = BQ.corregir(R, "e", tE) || BQ.corregir(R, "b", tE);
          if (c) { correcciones.push([w, c]); tE = c; }
          else { for (const pf of prefijoEs(R, tE)) if (!terminosSin.has(pf)) terminosSin.set(pf, [0.65, i]); }
        }
      }
      if (latin) for (const li of latin) if (!lemas.has(li)) lemas.set(li, [enEs || enEn ? 0.7 : 1.0, i]);
      if (!tE && !tI && !latin && !sins) return;
      if (tE && !terminosB.has(tE)) terminosB.set(tE, i);
      if (tI && (enEn || !enEs) && !terminosI.has(tI)) terminosI.set(tI, i);
      if (ctx.conceptos && tE) for (const li of ctx.conceptos.pal.get(tE) || []) if (!lemas.has(li)) lemas.set(li, [BQ.esNombre(tE) ? 1.0 : 0.8, i]);
    });
    if (ctx.conceptos) {
      const frase = " " + crudo.join(" ") + " ";
      for (const [f, ls] of ctx.conceptos.frases) {
        const at = frase.indexOf(f);
        if (at < 0) continue;
        const primera = frase.slice(0, at + 1).trim().split(" ").filter(Boolean).length; // índice de la primera palabra de la frase
        for (const li of ls) if (!lemas.has(li)) lemas.set(li, [0.9, primera]);
      }
    }
    for (const li of ctx.lemas || []) lemas.set(li, [1.0, "g" + li]);
    const total = new Map(), cubiertas = new Map(), porCampo = new Map(), conHallazgo = new Set();
    const sumar = (k, posts, peso, idea) => {
      if (posts.length) conHallazgo.add(idea);
      const sc = bm25(R.campos[k], posts, R.N);
      for (const [d, s] of sc) {
        total.set(d, (total.get(d) || 0) + PESO[k] * peso * s);
        let st = cubiertas.get(d); if (!st) cubiertas.set(d, (st = new Set()));
        st.add(idea);
        let pc = porCampo.get(d); if (!pc) porCampo.set(d, (pc = new Set()));
        pc.add(k);
      }
    };
    for (const [t, i] of terminosB) { sumar("b", BQ.postingsDe(R, "b", t), 1, i); sumar("e", BQ.postingsDe(R, "e", t), 1, i); }
    for (const [t, [p, i]] of terminosSin) { sumar("b", BQ.postingsDe(R, "b", t), p, i); sumar("e", BQ.postingsDe(R, "e", t), p, i); }
    for (const [t, i] of terminosI) sumar("i", BQ.postingsDe(R, "i", t), 1, i);
    for (const [li, [p, i]] of lemas) sumar("g", BQ.postingsDe(R, "g", li), p, i);
    // solo cuentan las ideas que aparecen en algún verso (una palabra sin ningún hallazgo no castiga a los demás)
    ideas = Math.max(1, conHallazgo.size);
    const res = [];
    for (const [d, s] of total) {
      const cubre = Math.min(1, cubiertas.get(d).size / ideas);
      res.push({ d, s: s * Math.pow(0.35 + cubre, 2), cubre, campos: porCampo.get(d) });
    }
    res.sort((a, b) => b.s - a.s);
    return { res, correcciones, terminos: [...terminosB.keys()], ingles: [...terminosI.keys()], ideas, lemas: [...lemas.keys()] };
  };

  // ---------------------------------------------------------------- escenas, ayuda y nombres (coincidencia por palabras)
  BQ.puntuarListas = function (q, items, campos) {
    const t = new Set(BQ.terminosEs(q));
    if (!t.size) return [];
    const out = [];
    for (const it of items) {
      if (!it._t) it._t = new Set(BQ.terminosEs(campos.map((c) => it[c] || "").join(" ")));
      let n = 0; for (const x of t) if (it._t.has(x)) n++;
      if (!n) continue;
      const s = Math.pow(n / t.size, 1.5) + (n / Math.max(4, it._t.size)) * 0.3;
      out.push({ it, s, n });
    }
    out.sort((a, b) => b.s - a.s);
    return out;
  };
  BQ.esPregunta = (q) => /[¿?]/.test(q) || /^\s*(como|que|que es|que son|que significa|por que|para que|donde|cual|cuales|quien|puedo|se puede|hay|ayuda|explica|explicame)\b/.test(BQ.norm(q));

  // ---------------------------------------------------------------- griego y búsqueda inteligente tolerante (homógrafos, diacríticos y erratas)
  const TL = TL_GR;
  // clave latina simple de una palabra griega o híbrida (sin marcas; homógrafos griego/latino plegados; ds=th, cs/ks=x, ph=f, y/v=u, k=c, j=ch)
  BQ.claveLatina = (w) => BQ.aLatino(w)
    .replace(/[^a-z0-9]/g, "")
    .replace(/ds/g, "th")
    .replace(/cs|ks/g, "x")
    .replace(/ph/g, "f")
    .replace(/qu/g, "k")
    .replace(/c(?!h)/g, "k")
    .replace(/j/g, "ch")
    .replace(/y/g, "u")
    .replace(/v/g, "u")
    .replace(/([ct])h/g, "$1\u0001")
    .replace(/h/g, "")
    .replace(/\u0001/g, "h")
    .replace(/ou/g, "u")
    .replace(/(.)\1/g, "$1");
  BQ.translit = (g) => {
    let s = BQ.sinMarcas(String(g).toLowerCase()).replace(/ς/g, "σ");
    s = s.replace(/γ([γκξχ])/g, "n$1");
    let out = ""; for (const ch of s) out += TL[ch] != null ? TL[ch] : /[a-z]/.test(ch) ? ch : "";
    return out.replace(/ou/g, "u");
  };
  // Clave tolerante a alfabeto (griego/latino/híbrido), homógrafos (Μ/M, Α/A, Ν/N…), diacríticos y dígrafos
  BQ.claveTolerante = (s) => (BQ.aLatino(s).match(/[a-z0-9]+/g) || [])
    .map((w) => BQ.claveLatina(w).replace(/th/g, "t").replace(/ch/g, "x"))
    .filter(Boolean);
  // Coincidencia inteligente entre un nombre/título (p. ej. «Μέnαnδrος [Menandro]») y la consulta de quien busca
  BQ.coincideTolerante = function (objetivo, consulta) {
    const qToks = BQ.claveTolerante(consulta);
    if (!qToks.length) return false;
    const oToks = BQ.claveTolerante(objetivo);
    if (!oToks.length) return false;
    for (const qt of qToks) {
      let ok = false;
      const tope = qt.length >= 8 ? 2 : 1;
      for (const ot of oToks) {
        if (ot === qt) { ok = true; break; }
        if (qt.length >= 3 && (ot.startsWith(qt) || (ot.length >= 4 && qt.startsWith(ot)))) { ok = true; break; }
        if (qt.length >= 4 && ot.length >= 4 && BQ.distancia(qt, ot, tope) <= tope) { ok = true; break; }
      }
      if (!ok) return false;
    }
    return true;
  };
  function agregarPorLen(mapaLen, k, li) {
    let arr = mapaLen.get(k.length);
    if (!arr) mapaLen.set(k.length, (arr = []));
    arr.push([k, li]);
  }
  function buscarAprox(mapaExacto, mapaLen, k, topeMax) {
    if (!k || k.length < 4) return null;
    const tope = Math.min(topeMax, k.length >= 8 ? 2 : 1);
    let mejor = null, md = tope + 1;
    const ini = k[0];
    for (let dl = -tope; dl <= tope; dl++) {
      const lista = mapaLen.get(k.length + dl);
      if (!lista) continue;
      for (let i = 0; i < lista.length; i++) {
        const cand = lista[i][0];
        if (cand[0] !== ini && tope === 1) continue;
        const d = BQ.distancia(k, cand, tope);
        if (d < md) {
          md = d;
          mejor = mapaExacto.get(cand);
          if (d === 1 && cand[0] === ini) break;
        }
      }
    }
    return mejor;
  }
  BQ.prepararGriego = function (T) {
    const porNorm = new Map(), porVocal = new Map(), latin = new Map();
    const porNormLen = new Map(), latinLen = new Map();
    const poner = (m, k, li) => { if (!k) return; const a = m.get(k); if (!a) m.set(k, [li]); else if (!a.includes(li)) a.push(li); };
    (T.L || []).forEach((l, li) => {
      for (const parte of String(l).split(/,\s*/)) {
        const ng = BQ.norm(parte);
        poner(porNorm, ng, li);
        poner(porVocal, vocalGr(ng), li);
        const t = BQ.translit(parte);
        if (t.length >= 3 && (T.LN ? T.LN[li] >= 1 : true)) poner(latin, BQ.claveLatina(t), li);
      }
    });
    (T.LP || []).forEach((lst, li) => { for (const e of lst || []) { const f = (T.F || [])[e[0]]; if (f) { const nf = BQ.norm(f); poner(porNorm, nf, li); poner(porVocal, vocalGr(nf), li); } } });
    for (const [k, ls] of porNorm) if (k.length >= 4) agregarPorLen(porNormLen, k, ls);
    for (const [k, ls] of latin) if (k.length >= 4) agregarPorLen(latinLen, k, ls);
    // Consulta latina tolerante a homógrafos, Prompt B, diacríticos y erratas leves (p. ej. «agapee», «Μᾶrκος», «Fortunato»)
    const latinConsulta = {
      getExact: (w) => {
        const k = BQ.claveLatina(w);
        if (!k || k.length < 3) return null;
        return latin.get(k) || (k.length >= 5 && /[oe]$/.test(k) ? (latin.get(k + "s") || null) : null);
      },
      get: (w) => {
        const k = BQ.claveLatina(w);
        if (!k || k.length < 3) return null;
        const ex = latin.get(k) || (k.length >= 5 && /[oe]$/.test(k) ? latin.get(k + "s") : null);
        if (ex) return ex;
        if (k.length >= 5) {
          const ap = buscarAprox(latin, latinLen, k, 2);
          if (ap) return ap;
        }
        return null;
      },
    };
    // Consulta griega/mixta: exacta → homógrafos/híbrido Prompt B → vocalización (η/ε, ω/ο) → errata leve
    const buscar = (w) => {
      const nw = BQ.norm(w);
      const ex = porNorm.get(nw);
      if (ex) return ex;
      if (BQ.esMixto(nw)) {
        const gr = BQ.aGriego(nw);
        const mGr = porNorm.get(gr) || porVocal.get(vocalGr(gr));
        if (mGr) return mGr;
        const mLat = latinConsulta.get(nw);
        if (mLat) return mLat;
      }
      const mv = porVocal.get(vocalGr(nw));
      if (mv) return mv;
      if (nw.length >= 4) {
        const ap = buscarAprox(porNorm, porNormLen, nw, 2);
        if (ap) return ap;
      }
      return [];
    };
    return { porNorm, latin: latinConsulta, buscar };
  };

  // ---------------------------------------------------------------- rangos «LIB c:v-c:v»
  BQ.rangos = function (txt) {
    const out = [];
    for (const parte of String(txt || "").split(";")) {
      const m = parte.trim().match(/^([1-3]?[A-Z]{2,3})\s+(\d+)(?::(\d+))?(?:\s*-\s*(\d+)(?::(\d+))?)?$/);
      if (!m) continue;
      const lib = m[1], c1 = +m[2];
      const v1 = m[3] ? +m[3] : 1;
      let c2 = c1, v2 = m[3] ? v1 : 999;
      if (m[4] && m[5]) { c2 = +m[4]; v2 = +m[5]; } else if (m[4]) { if (m[3]) v2 = +m[4]; else { c2 = +m[4]; v2 = 999; } }
      out.push([lib, c1, v1, c2, v2]);
    }
    return out;
  };
  BQ.enRango = (r, lib, c, v) => lib === r[0] && (c > r[1] || (c === r[1] && v >= r[2])) && (c < r[3] || (c === r[3] && v <= r[4]));

  // ---------------------------------------------------------------- consulta completa
  // ctx: { libros, conceptos (BQ.conceptos), griego (BQ.prepararGriego), escenas: [{t, r, k, s}], ayuda: [{p, r, k, a}] }
  BQ.buscar = function (R, q, ctx) {
    ctx = ctx || {};
    const out = { q, cita: null, strong: null, libros: [], escenas: [], ayuda: [], versos: null, filtro: null, griego: [] };
    const limpio = String(q || "").replace(/\s+/g, " ").trim();
    if (!limpio) return out;
    const libros = ctx.libros || [];
    // 1. cita o libro
    const stQ = BQ.strong(limpio);
    if (stQ) out.strong = stQ;
    const c = stQ ? null : BQ.cita(limpio, libros);
    if (c && (c.cap || BQ.palabras(limpio).length <= 4)) out.cita = c;
    // libros por prefijo («cor» → 1 y 2 Corintios)
    const nq = claveLibro(limpio).replace(/\s+/g, "");
    if (nq.length >= 3 && !/\d{1,3}\s*$/.test(limpio.replace(/^[123]\s*/, ""))) {
      for (const b of libros) {
        const nombres = [b.n, b.t || "", ...(BQ.aliasLibros[b.c] || [])].map((x) => claveLibro(x).replace(/\s+/g, ""));
        if (nombres.some((x) => x.startsWith(nq) || (nq.length >= 5 && x.includes(nq)))) out.libros.push(b);
      }
    }
    if (out.cita && !out.cita.cap && !out.libros.includes(out.cita.b)) out.libros.unshift(out.cita.b);
    // 2. filtro por libro al final: «amor en juan», «fe en romanos»
    let consulta = limpio;
    const mf = limpio.match(/^(.+?)\s+(?:en|de|del libro de|en el libro de)\s+((?:[123]\s*)?[^\s].*)$/i);
    if (mf) {
      const b = BQ.libroPorNombre(mf[2], libros);
      if (b && BQ.palabras(mf[1]).length) { out.filtro = b; consulta = mf[1]; }
    }
    if (ctx.filtro) out.filtro = ctx.filtro;
    const selSet = ctx.librosSel && ctx.librosSel.size ? ctx.librosSel : null;
    if (selSet) out.libros = out.libros.filter((b) => selSet.has(b.c));
    // 3. griego escrito en griego o en forma híbrida/homógrafos (p. ej. «Μᾶrκος», «Mάρκος», «aγάπη», «ἀgάpē»)
    const lemas = [];
    if (ctx.griego) for (const w of BQ.palabras(consulta).filter(BQ.griego)) {
      const ls = ctx.griego.buscar ? ctx.griego.buscar(w) : (ctx.griego.porNorm.get(w) || []);
      for (const li of ls) if (!lemas.includes(li)) lemas.push(li);
      out.griego.push([w, ls]);
    }
    // 4. versos
    if (!ctx._vocab) {
      ctx._vocab = new Set();
      for (const it of (ctx.escenas || []).concat(ctx.ayuda || [])) for (const t of BQ.terminosEs([it.t, it.k, it.p].filter(Boolean).join(" "))) ctx._vocab.add(t);
    }
    if (!(out.cita && out.cita.cap)) {
      const v = BQ.versos(R, consulta, { conceptos: ctx.literal ? null : ctx.conceptos, lemas, latin: ctx.griego && ctx.griego.latin, vocab: ctx._vocab });
      if (out.filtro) v.res = v.res.filter((x) => R.versos[x.d][0] === out.filtro.c);
      if (selSet) v.res = v.res.filter((x) => selSet.has(R.versos[x.d][0]));
      out.versos = v;
    }
    // 5. escenas: por sus palabras y por los versos encontrados dentro de ellas
    if (ctx.escenas && ctx.escenas.length) {
      const porEscena = new Map();
      for (const { it, s } of BQ.puntuarListas(consulta, ctx.escenas, ["t", "k"])) porEscena.set(it, { kw: s, v: 0 });
      if (out.versos && out.versos.res.length) {
        const top = out.versos.res.slice(0, 40), max = top[0].s || 1;
        for (const it of ctx.escenas) {
          if (!it._r) it._r = BQ.rangos(it.r);
          let sv = 0;
          top.forEach((x, k) => { const [lib, cc, vv] = R.versos[x.d]; if (it._r.some((r) => BQ.enRango(r, lib, cc, vv))) sv += (x.s / max) * x.cubre / (1 + k * 0.08); });
          if (sv > 0) { const e = porEscena.get(it) || { kw: 0, v: 0 }; e.v = sv; porEscena.set(it, e); }
        }
      }
      const lista = [];
      for (const [it, e] of porEscena) {
        if (out.filtro && !(it._r || (it._r = BQ.rangos(it.r))).some((r) => r[0] === out.filtro.c)) continue;
        if (selSet && !(it._r || (it._r = BQ.rangos(it.r))).some((r) => selSet.has(r[0]))) continue;
        const s = e.kw + 0.4 * Math.min(1.5, e.v);
        if (s >= 0.45) lista.push({ it, s });
      }
      lista.sort((a, b) => b.s - a.s);
      out.escenas = lista.slice(0, 6);
    }
    // 6. ayuda sobre el uso de la página
    if (ctx.ayuda && ctx.ayuda.length) {
      const pregunta = BQ.esPregunta(limpio);
      out.ayuda = BQ.puntuarListas(limpio, ctx.ayuda, ["p", "k"]).filter((x) => x.s >= (pregunta ? 0.34 : 0.6)).slice(0, pregunta ? 3 : 1);
    }
    return out;
  };

  // ---------------------------------------------------------------- síntesis comparativa y dseológica automática (Argon, 23-nov-2026)
  const AUTORES_CORPUS = [
    { id: "pablo", t: "Pαῦlος [Pablo]", k: ["pablo", "paulos", "saulo", "paulina", "paulino", "paulinas"], libs: ["ROM", "1CO", "2CO", "GAL", "EPH", "PHP", "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM"] },
    { id: "juan", t: "YÔḥānā́n [Juan]", k: ["juan", "yohanan", "joanico", "joanica"], libs: ["JHN", "1JN", "2JN", "3JN", "REV"] },
    { id: "pedro", t: "Kêfáʾ — Pέτrος [Pedrusco]", k: ["pedro", "kefa", "cefas", "petros", "simon pedro"], libs: ["1PE", "2PE"] },
    { id: "jacobo", t: "Yaʿăqṓḇ [Jacobo]", k: ["jacobo", "santiago", "yaaqob"], libs: ["JAS"] },
    { id: "lucas", t: "Lουκᾶς [Lucas]", k: ["lucas", "loukas"], libs: ["LUK", "ACT"] },
    { id: "mateo", t: "Mattáy [Mateo]", k: ["mateo", "mattay", "matias"], libs: ["MAT"] },
    { id: "marcos", t: "Μᾶrκος [Marcos]", k: ["marcos", "markos"], libs: ["MRK"] },
    { id: "hebreos", t: "ʿIḇrî́m [Hebreos]", k: ["hebreos", "ibrim"], libs: ["HEB"] },
    { id: "judas", t: "Yᵉhūḏā́h [Judas]", k: ["judas", "yehudah"], libs: ["JUD"] },
    { id: "sinopticos", t: "Sinópticos (Mattáy, Μᾶrκος, Lουκᾶς)", k: ["sinopticos", "sinoptico"], libs: ["MAT", "MRK", "LUK"] }
  ];
  const VERBOS_COMP = new Set(["compara", "comparar", "comparacion", "diferencia", "diferencias", "distincion", "contraste", "contrasta", "ensena", "ensenan", "ensenanza", "dice", "dicen", "habla", "hablan", "sobre", "acerca", "entre", "frente", "contra", "versus", "vs", "segun", "perspectiva", "dseologia", "doctrina", "postura", "vision"]);
  BQ.comparar = function (R, q, ctx) {
    ctx = ctx || {};
    const limpio = String(q || "").replace(/\s+/g, " ").trim();
    if (!limpio || BQ.palabras(limpio).length < 3) return null;
    const nq = BQ.norm(limpio);
    const esCompExplicita = /\b(compara\w*|diferencia\w*|distincion\w*|contrast\w*|frente a|versus|vs)\b/.test(nq);
    const esEnsenanza = /\b(ensen\w*|dice\w*|doctrina|dseologi\w*|segun|perspectiva|postura|pensamiento)\b/.test(nq);
    if (!esCompExplicita && !esEnsenanza) return null;
    const T = ctx.T;
    const glosaDe = (li) => {
      if (!T || !T.LP || !T.TR) return "";
      const trs = (T.LP[li] || []).map((x) => x[3]).filter(Boolean);
      if (!trs.length || !T.TR[trs[0]]) return "";
      return String(T.TR[trs[0]]).replace(/\s*\[[^\]]*\]/g, "").replace(/\s*\([^)]*\)/g, "").split(/[,;]/)[0].trim();
    };
    const docsLema = (li) => {
      const posts = BQ.postingsDe(R, "g", li) || [];
      const s = new Map();
      for (const [d, tf] of posts) s.set(d, tf);
      return s;
    };
    const lemasParaDocs = (candLemas, docSet, qTema) => {
      if (!T) return [];
      const cands = Array.isArray(candLemas) ? candLemas.slice() : [];
      const ws = qTema ? BQ.palabras(qTema).filter((w) => !BQ.griego(w) && !VACIAS_ES.has(w) && w.length >= 3) : [];
      if (cands.length < 4 && (T.TRk || T.TR) && T.TL && ws.length) {
        const trk = T.TRk || (T.TRk = (T.TR || []).map(BQ.norm));
        const re = new RegExp("(^|[^a-zñ])(" + ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")([^a-zñ]|$)");
        trk.forEach((x, ti) => { if (ti && re.test(x)) for (const li of T.TL[ti] || []) if (!cands.includes(li)) cands.push(li); });
      }
      if (!cands.length) return [];
      const out = [];
      for (const li of cands) {
        const dm = docsLema(li);
        let n = 0;
        for (const d of docSet) n += dm.get(d) || 0;
        if (n > 0) out.push({ li, n, glosa: glosaDe(li) });
      }
      out.sort((a, b) => b.n - a.n);
      return out.slice(0, 4);
    };
    const buscarEstudios = (consulta) => {
      if (!ctx.secciones || !ctx.secciones.length) return [];
      const ts = new Set(BQ.terminosEs(consulta));
      if (!ts.size) return [];
      return BQ.puntuarListas(consulta, ctx.secciones, ["t", "k"]).slice(0, 2).map(({ it }) => {
        const oracion = it.k.split(/(?<=[.!?»])\s+/).find((f) => BQ.terminosEs(f).some((t2) => ts.has(t2))) || it.k;
        return { t: it.s + " › " + it.t, ruta: it.ruta, extracto: oracion.length > 220 ? oracion.slice(0, 217) + "…" : oracion };
      });
    };
    // 1. Detectar si hay autores/corpus involucrados
    const autoresHallados = [];
    const tokensAutor = new Set();
    for (const au of AUTORES_CORPUS) {
      for (const kw of au.k) {
        const re = new RegExp("(^|[^a-z])" + kw + "([^a-z]|$)");
        if (re.test(nq)) {
          if (!autoresHallados.includes(au)) autoresHallados.push(au);
          for (const p of kw.split(" ")) tokensAutor.add(p);
        }
      }
    }
    const palabrasTema = BQ.palabras(limpio).filter((w) => !VACIAS_ES.has(w) && !VERBOS_COMP.has(w) && !tokensAutor.has(w));
    // Caso A: 1 o más autores + un tema doctrinal
    if (autoresHallados.length >= 1 && palabrasTema.length >= 1) {
      const temaQ = palabrasTema.join(" ");
      const vTema = BQ.versos(R, temaQ, { conceptos: ctx.conceptos, latin: ctx.griego && ctx.griego.latin, vocab: ctx._vocab });
      if (!vTema.res.length) return null;
      const polos = [];
      const usados = new Set();
      for (const au of autoresHallados.slice(0, 3)) {
        const setLibs = new Set(au.libs);
        for (const l of au.libs) usados.add(l);
        const filtrados = vTema.res.filter((x) => setLibs.has(R.versos[x.d][0]));
        const docSet = new Set(filtrados.map((x) => x.d));
        polos.push({
          titulo: au.t,
          total: filtrados.length,
          lemas: lemasParaDocs(vTema.lemas, docSet, temaQ),
          versos: filtrados.slice(0, 3)
        });
      }
      if (autoresHallados.length === 1) {
        const resto = vTema.res.filter((x) => !usados.has(R.versos[x.d][0]));
        if (resto.length) {
          const docSet = new Set(resto.map((x) => x.d));
          polos.push({
            titulo: "Resto de la Nueva Voluntad",
            total: resto.length,
            lemas: lemasParaDocs(vTema.lemas, docSet, temaQ),
            versos: resto.slice(0, 3)
          });
        }
      }
      if (!polos.some((p) => p.total > 0)) return null;
      const nomAutores = autoresHallados.slice(0, 3).map((a) => a.t).join(" y ");
      return {
        titulo: nomAutores + " sobre «" + temaQ + "»",
        etiqueta: autoresHallados.length > 1 ? "Comparación de autores" : "Enseñanza en la Nueva Voluntad",
        resumen: "Comparación basada en las palabras griegas base (lemas) y los pasajes de cada grupo de escritos en la traducción de BiEx.",
        estudios: buscarEstudios(temaQ + " " + autoresHallados.map((a) => a.k[0]).join(" ")),
        polos
      };
    }
    // Caso B: Comparación entre dos conceptos («diferencia entre alma y espíritu», «compara fe y obras»)
    if (esCompExplicita) {
      const m = nq.match(/(?:compara\w*|diferencia\w*|distincion\w*|contrast\w*)\s+(?:entre\s+|de\s+|la\s+|el\s+|los\s+|las\s+)*(.+?)\s+(?:y|e|frente a|contra|versus|vs)\s+(.+)$/) ||
                nq.match(/^(.+?)\s+(?:frente a|versus|vs)\s+(.+)$/);
      if (m) {
        const limpPolo = (s) => BQ.palabras(s).filter((w) => !VACIAS_ES.has(w) && !VERBOS_COMP.has(w)).join(" ");
        const c1 = limpPolo(m[1]), c2 = limpPolo(m[2]);
        if (c1 && c2 && c1 !== c2) {
          const v1 = BQ.versos(R, c1, { conceptos: ctx.conceptos, latin: ctx.griego && ctx.griego.latin, vocab: ctx._vocab });
          const v2 = BQ.versos(R, c2, { conceptos: ctx.conceptos, latin: ctx.griego && ctx.griego.latin, vocab: ctx._vocab });
          if (v1.res.length && v2.res.length) {
            const d1 = new Map(v1.res.map((x) => [x.d, x.s])), d2 = new Map(v2.res.map((x) => [x.d, x.s]));
            const inter = [];
            for (const [d, s1] of d1) if (d2.has(d)) inter.push({ d, s: s1 + d2.get(d) });
            inter.sort((a, b) => b.s - a.s);
            const setInter = new Set(inter.slice(0, 3).map((x) => x.d));
            return {
              titulo: "«" + c1 + "» frente a «" + c2 + "»",
              etiqueta: "Contraste de conceptos · BiEx",
              resumen: "Diferencias entre las palabras griegas base (lemas), cuántas veces aparece cada una y en qué versos de la Nueva Voluntad van separadas o juntas.",
              estudios: buscarEstudios(c1 + " " + c2),
              polos: [
                { titulo: "«" + c1 + "»", total: v1.res.length, lemas: lemasParaDocs(v1.lemas, new Set(v1.res.map((x) => x.d)), c1), versos: v1.res.filter((x) => !setInter.has(x.d)).slice(0, 3) },
                { titulo: "«" + c2 + "»", total: v2.res.length, lemas: lemasParaDocs(v2.lemas, new Set(v2.res.map((x) => x.d)), c2), versos: v2.res.filter((x) => !setInter.has(x.d)).slice(0, 3) }
              ],
              interseccion: inter.slice(0, 3),
              totalInter: inter.length
            };
          }
        }
      }
    }
    return null;
  };


  // L2 #15 · construcciones sintácticas (palabra + rasgos + distancia)
  BQ.parseM = function (code) {
    const m = { code: code || "", pos: "" };
    if (!code) return m;
    const p = String(code).split("-"), hd = p[0]; m.pos = hd;
    if (hd === "V") {
      let t = p[1] || ""; if (t[0] === "2") { m.second = true; t = t.slice(1); }
      m.tense = t[0]; m.voice = t[1]; m.mood = t[2];
      const c = p[2] || "";
      if (m.mood === "P" || m.mood === "R") { m.case = c[0]; m.number = c[1]; m.gender = c[2]; }
      else if (m.mood !== "N") { m.person = c[0]; m.number = c[1]; }
    } else if (["N", "A", "T", "R", "C", "D", "K", "I", "X", "Q"].includes(hd)) {
      const c = p[1] || ""; if (!/^(PRI|NUI|LI|OI)$/.test(c)) { m.case = c[0]; m.number = c[1]; m.gender = c[2]; }
      m.propio = p.includes("P") && hd === "N";
    } else if (hd === "P" || hd === "F") {
      const c = p[1] || ""; if (/^[123]/.test(c)) { m.person = c[0]; m.case = c[1]; m.number = c[2]; m.gender = c[3]; } else { m.case = c[0]; m.number = c[1]; m.gender = c[2]; }
    } else if (hd === "S") { const c = p[1] || ""; m.person = c[0]; m.case = c[2]; m.number = c[3]; m.gender = c[4]; }
    return m;
  };
  BQ.prepararMorf = function (T) {
    if (!T) return T;
    if (!T.P && Array.isArray(T.M)) T.P = T.M.map(BQ.parseM);
    if (!T._Lnorm && Array.isArray(T.L)) T._Lnorm = T.L.map((l) => String(l).split(/,\s*/).map(BQ.norm));
    return T;
  };
  BQ.lemasDeConsulta = function (T, q) {
    const s = BQ.norm(String(q || "").trim()); if (!s || !T) return null;
    BQ.prepararMorf(T); const out = new Set();
    (T._Lnorm || []).forEach((partes, li) => { if (partes.includes(s)) out.add(li); });
    if (!out.size) { const lat = BQ.claveLatina(s); (T.L || []).forEach((l, li) => { for (const p of String(l).split(/,\s*/)) if (BQ.claveLatina(BQ.translit(p)) === lat) out.add(li); }); }
    return out;
  };
  BQ.coincidePieza = function (tok, pieza, T) {
    if (!tok || !pieza || !T) return false;
    if (pieza._lemas && !pieza._lemas.has(tok[1])) return false;
    const mi = tok[2], m = (T.P && T.P[mi]) || {}, cl = (T.MC && T.MC[mi]) || m.pos;
    if (pieza.pos && cl !== pieza.pos) return false;
    if (pieza.tense && m.tense !== pieza.tense) return false;
    if (pieza.mood && m.mood !== pieza.mood) return false;
    if (pieza.voice && String(tok[8] || "") !== String(pieza.voice)) return false;
    if (pieza.case && m.case !== pieza.case) return false;
    if (pieza.number && m.number !== pieza.number) return false;
    if (pieza.gender && m.gender !== pieza.gender) return false;
    if (pieza.person && m.person !== pieza.person) return false;
    if (pieza.aor && String(tok[7] || "") !== String(pieza.aor)) return false;
    return true;
  };
  BQ.buscarConstruccionVerso = function (toks, piezas, T, opts) {
    if (!Array.isArray(toks) || !toks.length || !Array.isArray(piezas) || piezas.length < 2) return null;
    BQ.prepararMorf(T); const ord = !opts || opts.orden !== "cualquiera";
    const prep = piezas.map((p) => p._prep ? p : Object.assign({}, p, { _prep: true, _lemas: typeof p.lema === "string" && p.lema ? BQ.lemasDeConsulta(T, p.lema) : (p.lema instanceof Set ? p.lema : null) }));
    const cands = prep.map((p) => { const a = []; for (let i = 0; i < toks.length; i++) if (BQ.coincidePieza(toks[i], p, T)) a.push(i); return a; });
    if (cands.some((a) => !a.length)) return null;
    const usados = new Set(), elegidos = [];
    const rec = (k) => {
      if (k === prep.length) return true;
      const distMax = Math.max(1, Math.min(25, Number(prep[k].maxDist != null ? prep[k].maxDist : (opts && opts.maxDist) || 3)));
      const prev = k > 0 ? elegidos[k - 1] : -1;
      for (const idx of cands[k]) {
        if (usados.has(idx)) continue;
        if (k > 0) { const d = ord ? (idx - prev) : Math.abs(idx - prev); if (d < 1 || d > distMax) continue; }
        usados.add(idx); elegidos.push(idx);
        if (rec(k + 1)) return true;
        elegidos.pop(); usados.delete(idx);
      }
      return false;
    };
    return rec(0) ? elegidos.slice() : null;
  };
  BQ.buscarConstruccion = function (capsObj, piezas, T, opts) {
    BQ.prepararMorf(T); const tope = (opts && opts.tope) || 200;
    const prep = piezas.map((p) => Object.assign({}, p, { _prep: true, _lemas: typeof p.lema === "string" && p.lema ? BQ.lemasDeConsulta(T, p.lema) : (p.lema instanceof Set ? p.lema : null) }));
    const out = [];
    for (const [cap, vs] of Object.entries(capsObj || {})) {
      for (const [v, toks] of vs || []) {
        const hit = BQ.buscarConstruccionVerso(toks, prep, T, opts);
        if (hit) { out.push({ cap: +cap, v, indices: hit, toks }); if (out.length >= tope) return out; }
      }
    }
    return out;
  };

  // ---------------------------------------------------------------- códigos Strong (G/H) · L53
  BQ.strong = function (q) {
    let s = BQ.norm(String(q || "").trim());
    if (!s) return null;
    // limpia fórmulas breves de consulta sin dejar que un texto largo pase por código Strong
    s = s.replace(/^[¿?\s]+|[¿?\s.]+$/g, "");
    s = s.replace(/^(?:que\s+significa|significado\s+de|busca(?:r)?|ver|muestra|ficha\s+de|codigo|palabra|diccionario|lexico|numero)\s+(?:el\s+|la\s+|de\s+|del\s+)?/g, "");
    s = s.replace(/^(?:que\s+significa|significado\s+de)\s+/g, "");
    const tienePrefStrong = /\bstrong\b/.test(s);
    const esComp = /\b(?:vs\.?|versus|contra|frente\s+a)\b/.test(s);
    const sLim = s.replace(/\b(?:strong|griego|hebreo|codigo|numero|en\s+griego|en\s+hebreo)\b/g, " ")
      .replace(/\b(?:frente\s+a|versus|vs\.?|contra|con|y|e|o)\b/g, ",")
      .replace(/[;/+|]+/g, ",")
      .replace(/\s*,\s*/g, ",")
      .replace(/^,+|,+$/g, "")
      .trim();
    if (!sLim) return null;
    const partes = sLim.split(",").map((p) => p.trim()).filter(Boolean);
    if (!partes.length || partes.length > 4) return null;
    const codigos = [], vistos = new Set();
    let ultLang = "", ultSinLetra = false;
    for (const p of partes) {
      const m = /^([gh])?\s*0*(\d{1,4})([a-z])?$/i.exec(p);
      if (!m) return null;
      const letraExplicita = m[1] ? m[1].toUpperCase() : "";
      const num = parseInt(m[2], 10);
      const ext = m[3] ? m[3].toUpperCase() : "";
      if (!num || num < 1) return null;
      let lang = letraExplicita;
      let sinLetra = false;
      if (!lang) {
        if (!tienePrefStrong && !ultLang) return null;
        if (ultLang) { lang = ultLang; sinLetra = ultSinLetra; }
        else if (num > 5624) lang = "H";
        else { lang = "G"; sinLetra = true; }
      }
      if (lang === "G" && num > 5999) return null;
      if (lang === "H" && num > 8999) return null;
      ultLang = lang;
      ultSinLetra = sinLetra;
      const cod = lang + num + ext;
      if (vistos.has(cod)) continue;
      vistos.add(cod);
      codigos.push({ cod, lang, num, ext, sinLetra });
    }
    if (!codigos.length) return null;
    return { codigos, comparar: esComp && codigos.length >= 2, conector: esComp ? "vs" : "y" };
  };

  // ---------------------------------------------------------------- preguntas históricas y comparativas · L53
  const RE_SUPER_CRONO = /[ʰ-˿⁰-ⁿᵃ-ᶿʿʾʼʹ`´'’"]/g;
  const claveEntidad = (s) => BQ.sinMarcas(String(s || "").toLowerCase()).replace(/ñ/g, "n").replace(RE_SUPER_CRONO, "").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
  BQ.difAnios = function (a, b) {
    const x = Math.round(Number(a)), y = Math.round(Number(b));
    if (!isFinite(x) || !isFinite(y)) return 0;
    if (x === y) return 0;
    // Sin año cero entre 1 a.H.D. (-1) y 1 d.H.D. (+1)
    if ((x < 0 && y > 0) || (x > 0 && y < 0)) return Math.abs(y - x) - 1;
    return Math.abs(y - x);
  };
  BQ.fmtAnio = function (y, aprox) {
    const n = Math.round(Number(y));
    if (!isFinite(n)) return "";
    const pre = aprox ? "c. " : "";
    return n < 0 ? pre + Math.abs(n) + " a.H.D." : pre + n + " d.H.D.";
  };
  const fmtRangoCrono = (a, z, aprox) => {
    const n1 = Math.round(a), n2 = Math.round(z);
    if (n1 === n2) return BQ.fmtAnio(n1, aprox);
    const pre = aprox ? "c. " : "";
    if (n1 < 0 && n2 < 0) return pre + Math.abs(n1) + "–" + Math.abs(n2) + " a.H.D.";
    if (n1 > 0 && n2 > 0) return pre + n1 + "–" + n2 + " d.H.D.";
    return BQ.fmtAnio(n1, aprox) + " – " + BQ.fmtAnio(n2, false);
  };
  function parseRangoCrono(txt, eraDef) {
    const s = String(txt || "").replace(/\s+/g, " ").trim();
    if (!s) return null;
    const aprox = /\bc\.|\bhacia\b/i.test(s);
    const normEra = (e) => (/a\.?\s*H\.?\s*D\.?/i.test(e || "") ? -1 : /d\.?\s*H\.?\s*D\.?/i.test(e || "") ? 1 : eraDef || 1);
    const dosEras = /(\d{1,4})\s*(a\.?\s*H\.?\s*D\.?|d\.?\s*H\.?\s*D\.?)\s*[–—-]\s*(?:c\.\s*)?(\d{1,4})\s*(a\.?\s*H\.?\s*D\.?|d\.?\s*H\.?\s*D\.?)/i.exec(s);
    if (dosEras) {
      const a = +dosEras[1] * normEra(dosEras[2]), z = +dosEras[3] * normEra(dosEras[4]);
      return { a: Math.min(a, z), z: Math.max(a, z), aprox };
    }
    const unaEra = /(\d{1,4})\s*[–—-]\s*(?:c\.\s*)?(\d{1,4})\s*(a\.?\s*H\.?\s*D\.?|d\.?\s*H\.?\s*D\.?)?/i.exec(s);
    if (unaEra) {
      const sg = normEra(unaEra[3]), a = +unaEra[1] * sg, z = +unaEra[2] * sg;
      return { a: Math.min(a, z), z: Math.max(a, z), aprox };
    }
    const uno = /(\d{1,4})\s*(a\.?\s*H\.?\s*D\.?|d\.?\s*H\.?\s*D\.?)?/i.exec(s);
    if (uno) {
      const y = +uno[1] * normEra(uno[2]);
      return { a: y, z: y, aprox };
    }
    return null;
  }
  BQ.esPreguntaCrono = function (q) {
    const nq = BQ.norm(String(q || ""));
    if (!nq || nq.length < 4) return false;
    return /\b(mas\s+antigu\w*|mas\s+viej\w*|vivio\s+antes|vivieron|nacio\s+antes|nacio\s+primero|escribio\s+antes|escribio\s+primero|fue\s+antes|anterior|posterior|primero|cuantos\s+anos|anos\s+separan|diferencia\s+de\s+anos|tiempo\s+entre|contemporane\w*|coincidieron|antes\s+o\s+despues|cuando\s+vivio|cuando\s+nacio|cuando\s+fallecio|cuando\s+se\s+escribio|cuando\s+escribio|en\s+que\s+epoca|en\s+que\s+siglo|en\s+que\s+ano|fechas?\s+de|de\s+que\s+ano|quien\s+escribio)\b/.test(nq) || /\bmuri[oó]\b/i.test(String(q || ""));
  };
  // Referentes clásicos e históricos verificados contra Encyclopaedia Britannica (y datos/cronologia.json donde coincide)
  const REFERENTES_CLASICOS = [
    { id: "socrates", nombre: "Sócrates", tipo: "Referente clásico", rol: "Filósofo de Atenas", a: -470, z: -399, aprox: true, periodo: "c. 470–399 a.H.D.", fuente: "Encyclopaedia Britannica", atlas: "atenas", alias: ["socrates", "sokrates"] },
    { id: "platon", nombre: "Platón", tipo: "Referente clásico", rol: "Filósofo de Atenas", a: -427, z: -347, aprox: true, periodo: "428/427–348/347 a.H.D.", fuente: "Encyclopaedia Britannica", atlas: "atenas", alias: ["platon", "plato", "platonis"] },
    { id: "aristoteles", nombre: "Aristóteles", tipo: "Referente clásico", rol: "Filósofo griego", a: -384, z: -322, aprox: false, periodo: "384–322 a.H.D.", fuente: "Encyclopaedia Britannica", atlas: "atenas", alias: ["aristoteles", "aristotle"] },
    { id: "alejandro", nombre: "Alejandro Magno", tipo: "Referente clásico", rol: "Rey de Macedonia", a: -356, z: -323, aprox: false, periodo: "356–323 a.H.D.", fuente: "Encyclopaedia Britannica", atlas: "atenas", alias: ["alejandro magno", "alejandro iii", "alexander the great", "alejandro"] },
    { id: "ciro", nombre: "Kṓresh [Ciro] el Grande", tipo: "Referente histórico", rol: "Fundador del Imperio persa", a: -585, z: -529, aprox: true, periodo: "c. 590/580–529 a.H.D.", nota: "Decreto de regreso del exilio: 538 a.H.D. (2 Crónicas).", fuente: "Encyclopaedia Britannica · cronología de BiEx", alias: ["ciro", "ciro el grande", "ciro ii", "koresh", "cyrus"] },
    { id: "nabucodonosor", nombre: "Nabucodonosor II", tipo: "Referente histórico", rol: "Rey de Babilonia", a: -630, z: -561, aprox: true, periodo: "c. 630–561 a.H.D.", nota: "Reinado c. 605–561 a.H.D.; caída de Yᵉrūshāláyim [Jerusalén] en 586 a.H.D.", fuente: "Encyclopaedia Britannica", alias: ["nabucodonosor", "nabucodonosor ii", "nebuchadnezzar"] },
    { id: "augusto", nombre: "Αὔgουsτος [Augusto]", tipo: "Referente histórico", rol: "Primer emperador romano", a: -63, z: 14, aprox: false, periodo: "63 a.H.D. – 14 d.H.D.", nota: "Su censo se menciona en Lουκᾶς [Lucas] 2:1 (c. 6–4 a.H.D.).", fuente: "Encyclopaedia Britannica · cronología de BiEx", atlas: "roma", alias: ["augusto", "cesar augusto", "octavio", "octaviano", "augustus"] },
    { id: "herodes", nombre: "῾Hērṓͅiδēς [Herodes] el Grande", tipo: "Referente histórico", rol: "Rey de Yehudā́h [Judea]", a: -73, z: -4, aprox: false, periodo: "73–4 a.H.D.", nota: "Reinado 37–4 a.H.D.; falleció en 4 a.H.D.", fuente: "Encyclopaedia Britannica · cronología de BiEx", atlas: "jerusalen", alias: ["herodes", "herodes el grande", "herodes i", "herods"] },
    { id: "tiberio", nombre: "Τιβέrιος [Tiberio]", tipo: "Referente histórico", rol: "Emperador romano", a: -42, z: 37, aprox: false, periodo: "42 a.H.D. – 37 d.H.D.", nota: "Gobernó 14–37 d.H.D.; año 15 de su mandato en Lουκᾶς 3:1 (28–29 d.H.D.).", fuente: "Encyclopaedia Britannica · cronología de BiEx", atlas: "roma", alias: ["tiberio", "tiberius"] },
    { id: "filon", nombre: "Filón de Alejandría", tipo: "Referente histórico", rol: "Filósofo judío helenístico", a: -15, z: 50, aprox: true, periodo: "c. 15/10 a.H.D. – 45/50 d.H.D.", fuente: "Encyclopaedia Britannica", alias: ["filon", "filon de alejandria", "philo", "philo judaeus"] },
    { id: "josefo", nombre: "Φλάβιος Ἰώσηπος [Flavio Josefo]", tipo: "Referente histórico", rol: "Historiador judío", a: 37, z: 100, aprox: true, periodo: "37/38 – c. 100 d.H.D.", nota: "Obras clave: Guerra judía (75–79 d.H.D.) y Antigüedades (93 d.H.D.).", fuente: "Encyclopaedia Britannica · cronología de BiEx", atlas: "jerusalen", alias: ["josefo", "flavio josefo", "josephus", "flavius josephus"] },
    { id: "neron", nombre: "Νέrōn [Nerón]", tipo: "Referente histórico", rol: "Emperador romano", a: 37, z: 68, aprox: false, periodo: "37–68 d.H.D.", nota: "Gobernó 54–68 d.H.D.; incendio de ῾Hrṓmē [Roma] en 64 d.H.D.", fuente: "Encyclopaedia Britannica · cronología de BiEx", atlas: "roma", alias: ["neron", "nero"] },
    { id: "tito", nombre: "Τίτος [Tito]", tipo: "Referente histórico", rol: "General y emperador romano", a: 39, z: 81, aprox: false, periodo: "39–81 d.H.D.", nota: "Dirigió el asedio de Yᵉrūshāláyim [Jerusalén] en 70 d.H.D.; emperador 79–81 d.H.D.", fuente: "Encyclopaedia Britannica · cronología de BiEx", atlas: "jerusalen", alias: ["tito", "titus flavius"] },
  ];
  // Figuras bíblicas cuyas fechas salen directamente de datos/paralelos/libros.json y datos/cronologia.json
  const FIGURAS_AV_DEF = [
    { id: "fig-mosheh", av: "EXO", nombre: "Mṓsheh [Moisés]", rol: "Profeta y legislador", campo: "et", alias: ["moises", "mosheh", "moses", "moshe"], atlas: "jerusalen" },
    { id: "fig-yehoshua", av: "JOS", nombre: "YᵉHŌshū́aʿ [Josué]", rol: "Sucesor de Mṓsheh [Moisés]", campo: "et", alias: ["josue", "yehoshua", "joshua"] },
    { id: "fig-shemuel", av: "JDG", nombre: "Shᵉmūʾḗl [Samuel]", rol: "Profeta y juez", campo: "et", alias: ["samuel", "shemuel", "shmuel"] },
    { id: "fig-david", av: "2SA", nombre: "Dāvî́ḏ [David]", rol: "Rey de Yiśrāʾḗl [Israel]", campo: "narra", alias: ["david", "dawid", "rey david"], atlas: "belen" },
    { id: "fig-shelomoh", av: "1KI", nombre: "Shᵉlōmṓh [Salomón]", rol: "Rey de Yiśrāʾḗl [Israel]", campo: "narra", rangoFijo: { a: -970, z: -930, aprox: true, periodo: "c. 970–930 a.H.D." }, alias: ["salomon", "shelomoh", "shlomo", "solomon"], atlas: "jerusalen" },
    { id: "fig-yeshayahu", av: "ISA", nombre: "YᵉshaʿYā́HŪ [Isaías]", rol: "Profeta en Yehudā́h [Judea]", campo: "et", alias: ["yeshayahu", "yesayahu", "ishayahu", "isaias", "isaiah", "profeta isaias"], atlas: "jerusalen" },
    { id: "fig-yirmeyahu", av: "JER", nombre: "YirmᵉYā́HŪ [Jeremías]", rol: "Profeta en Yehudā́h [Judea]", campo: "et", alias: ["jeremias", "yirmeyahu", "yirmiyahu", "jeremiah"], atlas: "jerusalen" },
    { id: "fig-yehezqel", av: "EZK", nombre: "Yᵉḥezqḗʾl [Ezequiel]", rol: "Profeta en el exilio", campo: "et", alias: ["ezequiel", "yehezqel", "ezekiel"] },
    { id: "fig-daniyyel", av: "DAN", nombre: "Dāniyyḗʾl [Daniel]", rol: "Profeta en Bāḇél [Babilonia]", campo: "narra", rangoFijo: { a: -605, z: -530, aprox: true, periodo: "c. 605–530 a.H.D." }, alias: ["daniel", "daniyyel"] },
    { id: "fig-ezra", av: "EZR", nombre: "ʿEzrā́ʾ [Esdras]", rol: "Escriba tras el exilio", campo: "et", rangoFijo: { a: -458, z: -430, aprox: true, periodo: "c. 458–430 a.H.D." }, alias: ["esdras", "ezra"] },
    { id: "fig-nehemyah", av: "NEH", nombre: "NᵉḥemYā́H [Nehemías]", rol: "Gobernador de Yehudā́h [Judea]", campo: "narra", alias: ["nehemias", "nehemyah", "nehemiah"], atlas: "jerusalen" },
    { id: "fig-hosea", av: "HOS", nombre: "HŌshḗaʿ [Oseas]", rol: "Profeta", campo: "narra", alias: ["oseas", "hoshea", "hosea"] },
    { id: "fig-amos", av: "AMO", nombre: "ʿĀmṓs [Amós]", rol: "Profeta", campo: "narra", alias: ["amos"] },
    { id: "fig-mikhah", av: "MIC", nombre: "Mîḵā́h [Miqueas]", rol: "Profeta", campo: "narra", alias: ["miqueas", "mikhah", "micah"] },
    { id: "fig-malakhi", av: "MAL", nombre: "Malʾāḵî́ [Malaquías]", rol: "Profeta", campo: "et", alias: ["malaquias", "malakhi", "malachi"] },
  ];
  const FIGURAS_NV_DEF = [
    { id: "fig-yeshua", nombre: "YēshŪ́aʿ", rol: "Figura central de la Nueva Voluntad", a: -6, z: 30, aprox: true, periodo: "c. 6–4 a.H.D. – 30 d.H.D.", nota: "Según la cronología de BiEx: nacimiento c. 6–4 a.H.D., resurrección c. 30 d.H.D.", fuente: "Cronología de BiEx", ruta: "#/cronologia", atlas: "jerusalen", alias: ["yeshua", "yeshua de nazaret"] },
    { id: "fig-paulos", nombre: "Pαῦlος [Pablo] (Shāʾū́l)", rol: "Enviado y autor de cartas", a: 33, z: 62, aprox: true, periodo: "Actividad c. 33–62 d.H.D.", nota: "Cartas fechadas en BiEx entre 50 y 58 d.H.D. (J. A. T. Robinson).", fuente: "Cronología de BiEx", ruta: "#/ROM/1", atlas: "tarso", alias: ["pablo", "paulos", "saulo", "shaul", "paul"] },
    { id: "fig-yaaqov", nombre: "Yaʿăqṓḇ [Jacobo]", rol: "Autor de carta y dirigente en Yᵉrūshāláyim", a: 47, z: 62, aprox: true, periodo: "Carta c. 47–48 · fallecimiento 62 d.H.D.", nota: "Fallecimiento registrado en 62 d.H.D. por Flavio Josefo.", fuente: "Cronología de BiEx", ruta: "#/JAS/1", atlas: "jerusalen", alias: ["jacobo", "santiago", "yaaqov", "yaaqob"] },
    { id: "fig-yohanan", nombre: "YÔḥānā́n [Juan]", rol: "Autor de relato, cartas y Ἀpοκάlυpsις", a: 40, z: 68, aprox: true, periodo: "Escritos c. 40–68 d.H.D.", nota: "Distinto de YÔḥānā́n el inmersor (nacido c. 6–5 a.H.D., proclama 28–29 d.H.D.).", fuente: "Cronología de BiEx", ruta: "#/JHN/1", atlas: "patmos", alias: ["juan", "yohanan", "ioannes"] },
    { id: "fig-petros", nombre: "Pέτrος [Pedrusco] (Kēfā́ʾ)", rol: "Enviado y autor de cartas", a: 30, z: 65, aprox: true, periodo: "Actividad c. 30–65 d.H.D.", nota: "Cartas fechadas en BiEx entre 61 y 65 d.H.D.", fuente: "Cronología de BiEx", ruta: "#/1PE/1", atlas: "jope", alias: ["pedro", "petros", "kefa", "cefas", "simon pedro"] },
    { id: "fig-loukas", nombre: "Lουκᾶς [Lucas]", rol: "Autor de relato y Prάc̅ṣεις", a: 57, z: 62, aprox: true, periodo: "Escritos c. 57–62 d.H.D.", fuente: "Cronología de BiEx", ruta: "#/LUK/1", atlas: "antioquia", alias: ["lucas", "loukas", "luke"] },
    { id: "fig-markos", nombre: "Μᾶrκος [Marcos]", rol: "Autor del relato de Μᾶrκος", a: 45, z: 60, aprox: true, periodo: "Escrito c. 45–60 d.H.D.", fuente: "Cronología de BiEx", ruta: "#/MRK/1", atlas: "jerusalen", alias: ["marcos", "markos", "mark"] },
    { id: "fig-mattay", nombre: "Mattáy [Mateo]", rol: "Autor del relato de Mattáy", a: 40, z: 60, aprox: true, periodo: "Escrito c. 40–60 d.H.D.", fuente: "Cronología de BiEx", ruta: "#/MAT/1", atlas: "capernaum", alias: ["mateo", "mattay", "matthew"] },
  ];
  BQ.entidadesCrono = function (crono, librosNV, librosAV) {
    const lista = [];
    const avMap = (librosAV && librosAV.libros) || {};
    const crLib = (crono && crono.libros) || {};
    // 1. Referentes clásicos verificados
    for (const r of REFERENTES_CLASICOS) lista.push(Object.assign({}, r, { esLibro: false, _claves: r.alias.map(claveEntidad).filter(Boolean) }));
    // 2. Figuras de la Antigua Voluntad (leídas de datos/paralelos/libros.json)
    for (const f of FIGURAS_AV_DEF) {
      const av = avMap[f.av];
      if (!av) continue;
      const rg = f.rangoFijo || parseRangoCrono(av[f.campo] || av.et || av.narra, -1);
      if (!rg) continue;
      const nota = f.av === "ISA" && av.ea ? "Datación del libro en el ámbito académico: " + av.ea + "." : (av.ea ? "Datación en el ámbito académico: " + av.ea + "." : "");
      lista.push({
        id: f.id,
        nombre: f.nombre,
        tipo: "Figura de la Antigua Voluntad",
        rol: f.rol,
        a: rg.a,
        z: rg.z,
        aprox: rg.aprox,
        periodo: rg.periodo || fmtRangoCrono(rg.a, rg.z, rg.aprox),
        nota,
        fuente: "Historia de la Antigua Voluntad (BiEx)",
        ruta: "#/paralelos/" + f.av + "/1",
        rutaEt: (av.tl ? av.tl + " [" + av.n + "]" : av.n),
        atlas: f.atlas || "",
        esLibro: false,
        _claves: [...new Set([claveEntidad(f.nombre), ...(f.alias || []).map(claveEntidad)])].filter(Boolean),
      });
    }
    // 3. Figuras de la Nueva Voluntad (leídas de datos/cronologia.json)
    for (const f of FIGURAS_NV_DEF) {
      lista.push(Object.assign({}, f, {
        tipo: "Figura de la Nueva Voluntad",
        esLibro: false,
        _claves: [...new Set([claveEntidad(f.nombre), ...(f.alias || []).map(claveEntidad)])].filter(Boolean),
      }));
    }
    // 4. Libros de la Nueva Voluntad (datos/cronologia.json)
    for (const b of librosNV || []) {
      const info = crLib[b.c];
      if (!info || !info.e) continue;
      const rg = parseRangoCrono(info.e, 1);
      if (!rg) continue;
      const nom = b.t ? b.t + " [" + b.n + "]" : b.n;
      const als = [...new Set([b.n, b.t || "", ...(BQ.aliasLibros[b.c] || [])].map(claveEntidad))].filter((k) => k && k.length >= 3);
      lista.push({
        id: "nv-" + b.c,
        nombre: nom,
        tipo: "Libro de la Nueva Voluntad",
        rol: "Escrito de la Nueva Voluntad",
        a: rg.a,
        z: rg.z,
        aprox: /c\./i.test(info.e) || rg.aprox,
        periodo: "escrito " + (/^c\./i.test(info.e) ? info.e : "c. " + info.e) + " d.H.D.",
        nota: info.n ? "Período narrado: " + info.n : "",
        fuente: "Cronología de BiEx",
        ruta: "#/" + b.c + "/1",
        rutaEt: nom,
        esLibro: true,
        _claves: als,
      });
    }
    // 5. Libros de la Antigua Voluntad (datos/paralelos/libros.json)
    for (const [cod, av] of Object.entries(avMap)) {
      const rg = parseRangoCrono(av.et || av.narra, -1);
      if (!rg) continue;
      const nom = av.tl ? av.tl + " [" + av.n + "]" : av.n;
      const als = [...new Set(["libro de " + av.n, av.tl || "", av.n].map(claveEntidad))].filter((k) => k && k.length >= 3);
      lista.push({
        id: "av-" + cod,
        nombre: nom,
        tipo: "Libro de la Antigua Voluntad",
        rol: av.narra || "Escrito de la Antigua Voluntad",
        a: rg.a,
        z: rg.z,
        aprox: rg.aprox,
        periodo: fmtRangoCrono(rg.a, rg.z, rg.aprox),
        nota: av.ea ? "Datación en el ámbito académico: " + av.ea : "",
        fuente: "Historia de la Antigua Voluntad (BiEx)",
        ruta: "#/paralelos/" + cod + "/1",
        rutaEt: nom,
        esLibro: true,
        _claves: als,
      });
    }
    return lista;
  };
  BQ.preguntaCrono = function (q, ctx) {
    ctx = ctx || {};
    const limpio = String(q || "").replace(/\s+/g, " ").trim();
    if (!limpio) return null;
    const nq = BQ.norm(limpio);
    const esComp = /\b(mas\s+antigu\w*|mas\s+viej\w*|vivio\s+antes|nacio\s+antes|nacio\s+primero|escribio\s+antes|escribio\s+primero|fue\s+antes|anterior|posterior|cuantos\s+anos|anos\s+separan|diferencia\s+de\s+anos|tiempo\s+entre|contemporane\w*|coincidieron|antes\s+o\s+despues|vs\.?|versus|frente\s+a)\b/.test(nq);
    const esCuando = /\b(cuando\s+vivio|cuando\s+nacio|cuando\s+fallecio|en\s+que\s+epoca|en\s+que\s+siglo|en\s+que\s+ano|cuando\s+se\s+escribio|cuando\s+escribio|fechas?\s+de|de\s+que\s+ano|quien\s+escribio)\b/.test(nq) || /\bmuri[oó]\b/i.test(limpio);
    if (!esComp && !esCuando) return null;
    const entidades = ctx.entidadesCrono || BQ.entidadesCrono(ctx.crono, ctx.libros, ctx.librosAV);
    const qCl = " " + claveEntidad(limpio) + " ";
    const preguntaPorLibro = /\b(libro|carta|epistola|escribio|escrito|redact\w*|compus\w*)\b/.test(nq);
    // Buscar menciones exactas por límite de palabra, priorizando figuras salvo que se pregunte por libros
    const cands = [];
    for (const ent of entidades) {
      for (const cl of ent._claves || []) {
        if (!cl || cl.length < 3) continue;
        const pos = qCl.indexOf(" " + cl + " ");
        if (pos < 0) continue;
        const pesoLibro = ent.esLibro === preguntaPorLibro ? 2 : 0;
        const pesoLen = cl.length * 10;
        cands.push({ ent, cl, ini: pos, fin: pos + cl.length, score: pesoLen + pesoLibro });
      }
    }
    if (!cands.length) return null;
    cands.sort((x, y) => y.score - x.score || x.ini - y.ini);
    const hallados = [], rangos = [], ids = new Set();
    for (const c of cands) {
      if (ids.has(c.ent.id)) continue;
      if (rangos.some(([a, z]) => !(c.fin <= a || c.ini >= z))) continue;
      rangos.push([c.ini, c.fin]);
      ids.add(c.ent.id);
      hallados.push(c);
    }
    hallados.sort((x, y) => x.ini - y.ini);
    const armarEje = (ents) => {
      const minRaw = Math.min(...ents.map((e) => e.a));
      const maxRaw = Math.max(...ents.map((e) => e.z));
      const span = Math.max(20, maxRaw - minRaw);
      const pad = Math.round(span * 0.08);
      const min = minRaw - pad, max = maxRaw + pad;
      return { min, max, cruzaEra: min < 0 && max > 0 };
    };
    const preguntaContemp = /\b(contemporane\w*|coincidieron)\b/.test(nq);
    if (esComp && hallados.length >= 2) {
      const a = hallados[0].ent, b = hallados[1].ent;
      const primero = a.a <= b.a ? a : b;
      const segundo = primero === a ? b : a;
      const difInicio = BQ.difAnios(primero.a, segundo.a);
      const difFin = BQ.difAnios(primero.z, segundo.z);
      const solapeIni = Math.max(primero.a, segundo.a);
      const solapeFin = Math.min(primero.z, segundo.z);
      const contemporaneos = solapeIni <= solapeFin;
      const brecha = contemporaneos ? 0 : BQ.difAnios(primero.z, segundo.a);
      const solape = contemporaneos ? BQ.difAnios(solapeIni, solapeFin) : 0;
      const titular = contemporaneos && preguntaContemp
        ? "Sí: " + primero.nombre + " y " + segundo.nombre + " coincidieron en el tiempo"
        : difInicio === 0
          ? primero.nombre + " y " + segundo.nombre + " pertenecen a la misma época"
          : primero.nombre + " es más antiguo que " + segundo.nombre;
      const resumen = difInicio === 0
        ? "Ambos se sitúan en la misma época (" + primero.periodo + " y " + segundo.periodo + ")."
        : contemporaneos
          ? primero.nombre + " (" + primero.periodo + ") comenzó unos " + difInicio + " años antes que " + segundo.nombre + " (" + segundo.periodo + "), y llegaron a coincidir en el tiempo" + (solape > 0 ? " durante unos " + solape + " años." : ".")
          : primero.nombre + " (" + primero.periodo + ") se sitúa unos " + difInicio + " años antes que " + segundo.nombre + " (" + segundo.periodo + "), con unos " + brecha + " años entre el cierre del primero y el inicio del segundo.";
      return {
        tipo: "comparar",
        titular,
        resumen,
        a,
        b,
        primero,
        segundo,
        contemporaneos,
        difInicio,
        difFin,
        brecha,
        solape,
        eje: armarEje([a, b]),
      };
    }
    if (hallados.length >= 1) {
      const a = hallados[0].ent;
      const nTxt = a.nota ? a.nota.replace(/\.$/, "") : "";
      const rTxt = a.rol ? a.rol.replace(/\.$/, "") : "";
      return {
        tipo: "cuando",
        titular: a.nombre + " · " + a.periodo,
        resumen: [rTxt, nTxt].filter(Boolean).join(". ") + ".",
        a,
        eje: armarEje([a]),
      };
    }
    return null;
  };

  // ---------------------------------------------------------------- Mesa de Estudio Dinámico BiEx · L54
  const RE_PREF_ESTUDIO = /^(?:por\s+favor\s+)?(?:(?:arma(?:r)?|haz(?:me)?|crea(?:r)?|prepara(?:r)?|monta(?:r)?|dame|quiero(?:\s+un)?)\s+)?(?:(?:un(?:a)?\s+)?(?:estudio|cuaderno(?:\s+de\s+estudio)?|guia(?:\s+de\s+estudio)?|panorama(?:\s+de\s+estudio)?)(?:\s+completo|\s+dinamico|\s+biblico)?\s+(?:sobre|acerca\s+de|de|del|para)|profundizar\s+(?:en|sobre)|estudiar\s+(?:el\s+tema\s+de\s+|sobre\s+|la\s+|el\s+|los\s+|las\s+)?)\s+(.+)$/i;
  BQ.temaEstudio = function (q) {
    const limpio = String(q || "").replace(/\s+/g, " ").trim().replace(/^[¿?\s]+|[?!.\s]+$/g, "");
    if (!limpio || limpio.length < 4) return "";
    const nq = BQ.norm(limpio);
    const m = RE_PREF_ESTUDIO.exec(nq);
    if (!m || !m[1]) return "";
    let tema = m[1].trim();
    // conservar tildes/mayúsculas del original buscando la cola aproximada
    const palabrasM = tema.split(/\s+/).filter(Boolean);
    if (palabrasM.length) {
      const origPal = limpio.split(/\s+/);
      const cola = origPal.slice(Math.max(0, origPal.length - palabrasM.length)).join(" ");
      if (BQ.norm(cola) === tema) tema = cola;
    }
    tema = tema.replace(/^(?:el\s+tema\s+(?:de\s+|del\s+|sobre\s+)?|la\s+idea\s+de\s+|el\s+|la\s+|los\s+|las\s+|un\s+|una\s+)/i, "").trim();
    return tema.length >= 2 ? tema : "";
  };
  BQ.esEstudio = (q) => Boolean(BQ.temaEstudio(q));

  // Agrupación editorial por corpus/autor conforme al vocabulario de BiEx
  const CORPUS_ESTUDIO = [
    { id: "relatos", t: "Relatos de la vida de YēshŪ́aʿ", desc: "Lουκᾶς, Mattáy, Μᾶrκος y YÔḥānā́n", libs: ["LUK", "MAT", "MRK", "JHN"] },
    { id: "hechos", t: "Primera comunidad (Prάc̅ṣεις)", desc: "Hechos del espíritu Santo", libs: ["ACT"] },
    { id: "pablo", t: "Cartas de Pαῦlος [Pablo]", desc: "Escritos paulinos", libs: ["ROM", "1CO", "2CO", "GAL", "EPH", "PHP", "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM"] },
    { id: "yohanan", t: "Cartas y Ἀpοκάlυpsις de YÔḥānā́n", desc: "Escritos joánicos", libs: ["1JN", "2JN", "3JN", "REV"] },
    { id: "generales", t: "Cartas generales y ʿIḇrî́m", desc: "Yaʿăqṓḇ [Jacobo], Pέτrος [Pedrusco], Yᵉhūḏā́h y ʿIḇrî́m", libs: ["JAS", "1PE", "2PE", "JUD", "HEB"] },
  ];
  BQ.CORPUS_ESTUDIO = CORPUS_ESTUDIO;

  // Enlaces verificados contra datos/paralelos/strong_av/*.json (G → H)
  const RAICES_HE_G = {
    25: [157, 160, 2617], // ἀγαπάω → אָהֵב, אַהֲבָה, חֶסֶד
    26: [160, 2617],      // ἀγάπη → אַהֲבָה, חֶסֶד
    5368: [157],          // φιλέω → אָהֵב
    4151: [7307],         // πνεῦμα → רוּחַ
    4152: [7307],         // πνευματικός → רוּחַ
    5590: [5315, 2416, 7307], // ψυχή → נֶפֶשׁ, חַי, רוּחַ (coincide con strong_nv.json h)
    4561: [1320],         // σάρξ → בָּשָׂר
    859: [5547, 5545],    // ἄφεσις → סְלִיחָה, סָלַח
    863: [5545, 5375],    // ἀφίημι → סָלַח, נָשָׂא
    5483: [2603, 5545],   // χαρίζομαι → חָנַן, סָלַח
    5485: [2580, 2603],   // χάρις → חֵן, חָנַן
    4102: [530, 539],     // πίστις → אֱמוּנָה, אָמַן
    1515: [7965],         // εἰρήνη → שָׁלוֹם
    1514: [7965],         // εἰρηνεύω → שָׁלוֹם
    1518: [7965],         // εἰρηνοποιός → שָׁלוֹם
    3056: [1697],         // λόγος → דָּבָר
    386: [6965, 2416],    // ἀνάστασις → קוּם, חַי
    450: [6965],          // ἀνίστημι → קוּם
    1453: [6965],         // ἐγείρω → קוּם
    2198: [2416],         // ζάω → חַי
    2222: [2416],         // ζωή → חַי
    1343: [6666, 6664],   // δικαιοσύνη → צְדָקָה, צֶדֶק
    2920: [4941],         // κρίσις → מִשְׁפָּט
    1653: [7355, 2603],   // ἐλεέω → רָחַם, חָנַן
    1656: [7356, 2617],   // ἔλεος → רַחֲמִים, חֶסֶד
    3628: [7356, 7355],   // οἰκτιρμός → רַחֲמִים, רָחַם
    4697: [7356],         // σπλαγχνίζομαι → רַחֲמִים
    266: [2403, 2398],    // ἁμαρτία → חַטָּאת, חָטָא
    3341: [7725],         // μετάνοια → שׁוּב
    4678: [2451],         // σοφία → חׇכְמָה
    225: [571],           // ἀλήθεια → אֱמֶת
    1680: [8615],         // ἐλπίς → תִּקְוָה
    5479: [8057],         // χαρά → שִׂמְחָה
    3115: [750],          // μακροθυμία → אָרֵךְ
    4335: [8605],         // προσευχή → תְּפִלָּה
    932: [4438],          // βασιλεία → מַלְכוּת
    4991: [3444],         // σωτηρία → יְשׁוּעָה
    629: [1350],          // ἀπολύτρωσις → גָּאַל
    5457: [216],          // φῶς → אוֹר
  };
  BQ.RAICES_HE_G = RAICES_HE_G;

  // Contrastes léxicos verificados contra datos/strong_nv.json (cada par se resuelve con los datos reales del lector)
  const PARES_CONTRASTE = [
    [26, 5368, "Distingue la benevolencia voluntaria y firme (G26) del afecto de amistad o aprecio cercano (G5368)."],
    [26, 5360, "Relaciona la benevolencia amplia (G26) con el afecto fraternal entre miembros de una familia (G5360)."],
    [4151, 5590, "No confundas espíritu o soplo (G4151) con alma o ser vivo (G5590)."],
    [4151, 4561, "Contrasta lo espiritual (G4151) con la carne o condición perecedera (G4561)."],
    [859, 5483, "Compara el perdón como soltar una deuda (G859) con el gesto gratuito de conceder favor (G5483)."],
    [863, 3341, "Relaciona el soltar o perdonar (G863) con el cambio de mentalidad (G3341)."],
    [5485, 1656, "Distingue favor inmerecido (G5485) de compasión activa ante la necesidad (G1656)."],
    [4102, 2041, "Compara confiabilidad o convicción firme (G4102) con la obra visible en la práctica (G2041)."],
    [4102, 1680, "Diferencia la confiabilidad presente (G4102) de la expectativa firme hacia lo venidero (G1680)."],
    [1515, 5479, "Contrasta la placidez integral (G1515) con la alegría serena (G5479)."],
    [1515, 3115, "Relaciona la placidez (G1515) con la longanimidad serena ante la prueba (G3115)."],
    [1343, 2920, "Distingue rectitud equitativa (G1343) de discernimiento o sentencia judicial (G2920)."],
    [1343, 1656, "Contrasta la justicia exigida (G1343) con la compasión que socorre (G1656)."],
    [386, 2222, "Relaciona la puesta en pie arriba (G386) con la vida continua que brota de ella (G2222)."],
    [3056, 4487, "Distingue el discurso o razón completa (G3056) del dicho concreto pronunciado (G4487)."],
    [225, 4678, "Contrasta lo verdadero y veraz (G225) con la sabiduría práctica (G4678)."],
    [4678, 1108, "Diferencia sabiduría aplicada (G4678) de comprensión informada (G1108)."],
    [266, 3900, "Distingue la falta o desvío de fondo (G266) del tropiezo o paso en falso (G3900)."],
    [4335, 1162, "Compara la oración general (G4335) con la súplica por una necesidad precisa (G1162)."],
    [932, 1849, "Relaciona la realeza efectiva (G932) con la autoridad o potestad concedida (G1849)."],
    [4991, 629, "Distingue el rescate o salvación (G4991) de la liberación mediante pago pleno (G629)."],
    [5457, 4655, "Contrasta la luz reveladora (G5457) con la oscuridad que oculta (G4655)."],
    [3628, 1656, "Compara la compasión entrañable (G3628) con la piedad activa hacia otro (G1656)."],
  ];

  // Número Strong limpio sin dependencias externas
  const strongNumBq = (s) => {
    const m = /^[GH]0*(\d+)/i.exec(String(s || ""));
    return m ? parseInt(m[1], 10) : 0;
  };
  const strongCodBq = (s) => {
    const m = /^([GH])0*(\d+)/i.exec(String(s || ""));
    return m ? m[1].toUpperCase() + parseInt(m[2], 10) : "";
  };

  BQ.armarEstudio = function (R, temaCrudo, ctx) {
    ctx = ctx || {};
    const tema = String(temaCrudo || "").replace(/\s+/g, " ").trim();
    if (!tema) return null;
    const T = ctx.T || null;
    const LX = ctx.LX || null;
    const strongD = (ctx.strongNV && ctx.strongNV.d) || null;
    const crono = ctx.crono || null;
    const libros = ctx.libros || [];
    const libroMap = new Map(libros.map((b) => [b.c, b]));
    const stQ = BQ.strong(tema);
    const vRes = ctx.versosRes || BQ.versos(R, tema, {
      conceptos: ctx.conceptos,
      latin: ctx.griego && ctx.griego.latin,
      vocab: ctx._vocab,
    });
    const resLista = (vRes && vRes.res) ? vRes.res.filter((x, k) => k < 12 || x.cubre >= 0.34) : [];
    const docSet = new Set(resLista.map((x) => x.d));
    const docTop = new Set(resLista.slice(0, 60).map((x) => x.d));

    const limpiarGlosa = (s) => String(s || "").replace(/\s*\[[^\]]*\]/g, "").replace(/\s*\([^)]*\)/g, "").replace(/[ⁿᵐᵇˢʰ]+/g, "").replace(/[¡!]/g, "").split(/[,;]/)[0].replace(/[\[\]]/g, "").replace(/\s+/g, " ").trim();
    const glosaDe = (li) => {
      if (!T || !T.LP || !T.TR) return "";
      const formas = (T.LP[li] || []).filter((x) => x[3] && T.TR[x[3]]).slice().sort((a, b) => (b[2] || 0) - (a[2] || 0));
      if (!formas.length) return "";
      const limpia = formas.map((x) => limpiarGlosa(T.TR[x[3]])).filter(Boolean);
      const neutra = limpia.find((g) => !/^(?:de|a|en|para|por|con|sin|al|del|habiendo|siendo|se\s)/i.test(g));
      return neutra || limpia[0] || "";
    };
    const strongDeLi = (li) => (LX && LX.S && LX.S[li]) ? strongCodBq(LX.S[li]) : "";
    const liDeStrong = (num) => {
      if (!LX || !Array.isArray(LX.S)) return -1;
      return LX.S.findIndex((s) => s && strongNumBq(s) === num);
    };
    const contarEn = (li, setDocs) => {
      let n = 0;
      for (const [d, tf] of BQ.postingsDe(R, "g", li)) if (setDocs.has(d)) n += tf;
      return n;
    };

    // --- BLOQUE 1: Lemas originarios G/H ---
    const candsLi = new Set();
    if (stQ) {
      for (const c of stQ.codigos) if (c.lang === "G") {
        const li = liDeStrong(c.num);
        if (li >= 0) candsLi.add(li);
      }
    }
    if (vRes && Array.isArray(vRes.lemas)) for (const li of vRes.lemas) if (typeof li === "number") candsLi.add(li);
    if (ctx.griego && ctx.griego.latin) {
      for (const w of BQ.palabras(tema)) if (w.length >= 4 && !BQ.griego(w)) {
        for (const li of ctx.griego.latin.get(w) || []) candsLi.add(li);
      }
    }
    if (T && T.TL && (T.TRk || T.TR)) {
      const trk = T.TRk || (T.TRk = (T.TR || []).map(BQ.norm));
      const ws = BQ.palabras(tema).filter((w) => !BQ.griego(w) && !VACIAS_ES.has(w) && w.length >= 3);
      if (ws.length) {
        const esc = ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
        const re = new RegExp("(^|[^a-zñ])(" + esc.join("|") + ")([^a-zñ]|$)");
        trk.forEach((x, ti) => { if (ti && re.test(x)) for (const li of T.TL[ti] || []) candsLi.add(li); });
      }
    }
    const lemasB1 = [];
    for (const li of candsLi) {
      if (!T || !T.L || !T.L[li]) continue;
      const totalLema = (T.LN && T.LN[li]) || 0;
      const enTema = docSet.size ? contarEn(li, docSet) : totalLema;
      if (enTema <= 0 && !stQ) continue;
      const sCod = strongDeLi(li);
      const sNum = sCod ? strongNumBq(sCod) : 0;
      const hSet = new Set();
      if (sNum && RAICES_HE_G[sNum]) {
        for (const hn of RAICES_HE_G[sNum]) hSet.add(hn);
      } else if (sNum && strongD && strongD[String(sNum)] && Array.isArray(strongD[String(sNum)].h)) {
        for (const hn of strongD[String(sNum)].h) hSet.add(Number(hn));
      }
      lemasB1.push({
        li,
        lema: T.L[li],
        tl: (T.LT && T.LT[li]) || "",
        glosa: glosaDe(li),
        strongG: sCod,
        strongNum: sNum,
        totalLema,
        enTema: enTema || totalLema,
        heNums: [...hSet].slice(0, 3),
      });
    }
    const nqRaiz = new Set(BQ.terminosEs(tema));
    lemasB1.sort((a, b) => {
      const aDir = a.glosa && BQ.terminosEs(a.glosa).some((t) => nqRaiz.has(t)) ? 1 : 0;
      const bDir = b.glosa && BQ.terminosEs(b.glosa).some((t) => nqRaiz.has(t)) ? 1 : 0;
      return (bDir - aDir) || (b.enTema - a.enTema) || (b.totalLema - a.totalLema);
    });
    const b1_lemas = lemasB1.slice(0, 6);
    const heUnicos = [];
    const heVistos = new Set();
    if (stQ) for (const c of stQ.codigos) if (c.lang === "H" && !heVistos.has(c.num)) { heVistos.add(c.num); heUnicos.push(c.num); }
    for (const l of b1_lemas) for (const hn of l.heNums) {
      if (!heVistos.has(hn) && heUnicos.length < 4) { heVistos.add(hn); heUnicos.push(hn); }
    }

    // --- BLOQUE 2: Desarrollo cronológico (orden de escritura en datos/cronologia.json) ---
    const crLib = (crono && crono.libros) || {};
    const ordenCrono = (crono && crono.ordenes && crono.ordenes.crono) || libros.map((b) => b.c);
    const posCrono = new Map(ordenCrono.map((c, i) => [c, i]));
    const porLibro = new Map();
    for (const x of resLista) {
      const [lib] = R.versos[x.d];
      const e = porLibro.get(lib) || { cod: lib, n: 0, ej: null, fecha: "", ea: 999 };
      e.n++;
      if (!e.ej) e.ej = x.d;
      porLibro.set(lib, e);
    }
    for (const [lib, e] of porLibro) {
      const inf = crLib[lib];
      e.ea = inf && inf.ea != null ? inf.ea : 50 + (posCrono.get(lib) ?? 50);
      e.fecha = inf && inf.e ? ((/^c\./i.test(inf.e) ? inf.e : "c. " + inf.e) + " d.H.D.") : "";
    }
    const librosOrden = [...porLibro.values()].sort((a, b) => a.ea - b.ea || b.n - a.n);
    const maxLibN = Math.max(1, ...librosOrden.map((x) => x.n));
    const gruposCronoDef = (crono && crono.grupos && crono.grupos.crono) || [];
    const b2_grupos = [];
    for (const [tit, rango, libsG] of gruposCronoDef) {
      const ls = libsG.map((c) => porLibro.get(c)).filter(Boolean).sort((a, b) => a.ea - b.ea);
      const tot = ls.reduce((s, x) => s + x.n, 0);
      if (tot > 0) b2_grupos.push({ titulo: tit, rango, total: tot, libros: ls });
    }
    const totalCrono = Math.max(1, resLista.length);

    // --- BLOQUE 3: Versos agrupados por corpus/autor ---
    const b3_corpus = [];
    for (const cp of CORPUS_ESTUDIO) {
      const sLib = new Set(cp.libs);
      const vs = resLista.filter((x) => sLib.has(R.versos[x.d][0]));
      if (!vs.length) continue;
      b3_corpus.push({
        id: cp.id,
        titulo: cp.t,
        desc: cp.desc,
        total: vs.length,
        pct: Math.round((vs.length / totalCrono) * 100),
        versos: vs.slice(0, 3),
      });
    }

    // --- BLOQUE 4: Contraste de conceptos cercanos ---
    const b1Nums = new Set(b1_lemas.map((x) => x.strongNum).filter(Boolean));
    const topNums = new Set(b1_lemas.slice(0, 2).map((x) => x.strongNum).filter(Boolean));
    const b4_cands = [];
    const paresVistos = new Set();
    const armarPol = (num) => {
      const li = liDeStrong(num);
      if (li < 0 || !T || !T.L || !T.L[li]) return null;
      return { li, strong: "G" + num, lema: T.L[li], tl: (T.LT && T.LT[li]) || "", glosa: glosaDe(li), total: (T.LN && T.LN[li]) || 0 };
    };
    for (const [ga, gb, nota] of PARES_CONTRASTE) {
      if (!b1Nums.has(ga) && !b1Nums.has(gb)) continue;
      const pk = ga + "-" + gb;
      if (paresVistos.has(pk)) continue;
      const pa = armarPol(ga), pb = armarPol(gb);
      if (!pa || !pb) continue;
      paresVistos.add(pk);
      const pri = (topNums.has(ga) || topNums.has(gb) ? 3 : 0) + (b1Nums.has(ga) ? 1 : 0) + (b1Nums.has(gb) ? 1 : 0);
      b4_cands.push({ tipo: "par", a: pa, b: pb, nota, pri });
    }
    b4_cands.sort((x, y) => y.pri - x.pri);
    const b4_contrastes = b4_cands.slice(0, 3).map(({ pri, ...rest }) => rest);
    // También conceptos vecinos presentes en los versos del tema (sin inventar nada)
    const b1LiSet = new Set(b1_lemas.map((x) => x.li));
    const vecinos = [];
    if (b4_contrastes.length < 2 && T && T.LN && docTop.size && ctx.conceptos && ctx.conceptos.pal) {
      const candVec = new Set();
      for (const ls of ctx.conceptos.pal.values()) for (const li of ls) {
        if (!b1LiSet.has(li) && T.LN[li] && T.LN[li] < 1200) candVec.add(li);
      }
      for (const li of candVec) {
        const nTop = contarEn(li, docTop);
        if (nTop >= 2) vecinos.push({ li, strong: strongDeLi(li), lema: T.L[li], tl: (T.LT && T.LT[li]) || "", glosa: glosaDe(li), enTema: nTop, total: T.LN[li] });
      }
      vecinos.sort((a, b) => b.enTema - a.enTema || a.total - b.total);
    }

    // --- BLOQUE 5: Escenarios del Atlas + estudios y manuscritos ---
    const librosTop = [...porLibro.values()].sort((a, b) => b.n - a.n).slice(0, 4);
    const topLibSet = new Set(librosTop.map((x) => x.cod));
    const topCaps = new Set(resLista.slice(0, 25).map((x) => { const [l, c] = R.versos[x.d]; return l + ":" + c; }));
    const atlas = [];
    const nqTema = BQ.norm(tema);
    for (const lug of ctx.atlas || []) {
      let pt = 0;
      if (nqTema.length >= 3 && (BQ.norm(lug.n).includes(nqTema) || BQ.norm(lug.tr).includes(nqTema))) pt += 10;
      for (const [lc, lcap] of lug.citas || []) {
        if (topCaps.has(lc + ":" + lcap)) pt += 4;
        else if (topLibSet.has(lc)) pt += 1.5;
      }
      if (pt > 0) atlas.push({ lug, pt });
    }
    atlas.sort((a, b) => b.pt - a.pt || (b.lug.pri || 0) - (a.lug.pri || 0));

    const escenas = [];
    if (ctx.escenas && ctx.escenas.length) {
      const porEsc = new Map();
      for (const { it, s } of BQ.puntuarListas(tema, ctx.escenas, ["t", "k"])) porEsc.set(it, { kw: s, v: 0 });
      if (resLista.length) {
        const top = resLista.slice(0, 30), mx = top[0].s || 1;
        for (const it of ctx.escenas) {
          if (!it._r) it._r = BQ.rangos(it.r);
          let sv = 0;
          top.forEach((x, k) => { const [l, cc, vv] = R.versos[x.d]; if (it._r.some((r) => BQ.enRango(r, l, cc, vv))) sv += (x.s / mx) / (1 + k * 0.1); });
          if (sv > 0) { const e = porEsc.get(it) || { kw: 0, v: 0 }; e.v = sv; porEsc.set(it, e); }
        }
      }
      for (const [it, e] of porEsc) {
        const sc = e.kw + 0.45 * Math.min(1.5, e.v);
        if (sc >= 0.42) escenas.push({ it, sc });
      }
      escenas.sort((a, b) => b.sc - a.sc);
    }

    const estudios = [];
    if (ctx.secciones && ctx.secciones.length) {
      for (const x of BQ.puntuarListas(tema, ctx.secciones, ["t", "k"]).slice(0, 4)) estudios.push(x.it);
    }

    // --- BLOQUE 6: Guía de reflexión personal (sobria, abierta y basada en los datos encontrados) ---
    const l1 = b1_lemas[0];
    const topCrono = librosTop.slice().sort((a, b) => a.ea - b.ea);
    const libPrimero = topCrono[0] || librosOrden[0];
    const libUltimo = topCrono.length > 1 ? topCrono[topCrono.length - 1] : (librosOrden.length > 1 ? librosOrden[librosOrden.length - 1] : null);
    const par0 = b4_contrastes[0];
    const cp0 = b3_corpus[0];
    const nomL = (cod) => { const b = libroMap.get(cod); return b ? (b.t ? b.t + " [" + b.n + "]" : b.n) : cod; };
    const preguntas = [
      l1
        ? "Al observar el término griego «" + l1.lema + "»" + (l1.tl ? " (" + l1.tl + ")" : "") + (l1.glosa ? " —que suele resumirse como «" + l1.glosa + "»—" : "") + ", ¿qué matiz nuevo descubres frente a lo que suele pensarse sobre «" + tema + "»?"
        : "¿Qué llama más la atención en la forma en que estos versos hablan de «" + tema + "»?",
      libPrimero && libUltimo && libPrimero.cod !== libUltimo.cod
        ? "Si lees lado a lado " + nomL(libPrimero.cod) + (libPrimero.fecha ? " (" + libPrimero.fecha + ")" : "") + " y " + nomL(libUltimo.cod) + (libUltimo.fecha ? " (" + libUltimo.fecha + ")" : "") + ", ¿qué ángulo distinto aporta cada libro a este tema?"
        : cp0
          ? "¿Por qué se concentra este tema sobre todo en " + cp0.titulo + " (" + cp0.total + " de " + resLista.length + " versos)?"
          : "¿Con qué situación concreta de la lectura diaria conectas estos pasajes?",
      par0
        ? "¿En qué cambia la lectura práctica distinguir " + par0.a.lema + " (" + par0.a.strong + ") de " + par0.b.lema + " (" + par0.b.strong + ") dentro de los versos revisados?"
        : "Con estos pasajes a la vista, ¿qué idea o paso práctico te deja pensando hoy?",
    ];

    return {
      tema,
      totalVersos: resLista.length,
      res: resLista,
      b1_lemas,
      heNums: heUnicos,
      b2_crono: { grupos: b2_grupos, librosOrden, maxLibN },
      b3_corpus,
      b4_contrastes: { pares: b4_contrastes, vecinos: vecinos.slice(0, 6) },
      b5_contexto: { atlas: atlas.slice(0, 5).map((x) => x.lug), escenas: escenas.slice(0, 4).map((x) => x.it), estudios, librosTop },
      b6_reflexion: { preguntas },
    };
  };

  BQ.exportarEstudioTexto = function (est, extras) {
    extras = extras || {};
    const lineas = [];
    lineas.push("# Mesa de Estudio · BiEx · " + est.tema);
    lineas.push("Cuaderno reunido en Biblia Exacta sobre " + est.totalVersos + " versos de la traducción y sus léxicos.");
    lineas.push("");
    lineas.push("## 1. Palabras clave en griego y hebreo (lemas)");
    if (est.b1_lemas.length) for (const l of est.b1_lemas) {
      lineas.push("- " + l.lema + (l.tl ? " (" + l.tl + ")" : "") + (l.strongG ? " · " + l.strongG : "") + (l.glosa ? " — " + l.glosa : "") + " (" + l.enTema + " en el tema)");
    } else lineas.push("- No hay palabras griegas directas asociadas a esta consulta.");
    if (extras.hebreos && extras.hebreos.length) {
      lineas.push("Raíces hebreas relacionadas:");
      for (const hr of extras.hebreos) lineas.push("- " + hr.cod + " " + hr.lema + (hr.glosa ? " — " + hr.glosa : "") + (hr.n ? " (" + hr.n + "×)" : ""));
    }
    lineas.push("");
    lineas.push("## 2. Desarrollo en el orden del tiempo (a.H.D. / d.H.D.)");
    for (const g of est.b2_crono.grupos) {
      lineas.push("- " + g.titulo + " (" + g.rango + "): " + g.total + " versos");
    }
    lineas.push("");
    lineas.push("## 3. Versos por autor y colección");
    for (const cp of est.b3_corpus) {
      lineas.push("### " + cp.titulo + " (" + cp.total + " versos, " + cp.pct + " %)");
      for (const v of cp.versos) {
        const ref = extras.refDe ? extras.refDe(v.d) : String(v.d);
        const tx = extras.textoDe ? extras.textoDe(v.d) : "";
        lineas.push("- " + ref + (tx ? ": «" + tx + "»" : ""));
      }
    }
    lineas.push("");
    lineas.push("## 4. Contraste de conceptos cercanos");
    if (est.b4_contrastes.pares.length) for (const p of est.b4_contrastes.pares) {
      lineas.push("- " + p.a.lema + " (" + p.a.strong + ") frente a " + p.b.lema + " (" + p.b.strong + "): " + p.nota);
    } else if (est.b4_contrastes.vecinos.length) for (const v of est.b4_contrastes.vecinos) {
      lineas.push("- " + v.lema + (v.strong ? " (" + v.strong + ")" : "") + (v.glosa ? " — " + v.glosa : ""));
    } else lineas.push("- No hay pares de términos cercanos registrados para este tema.");
    lineas.push("");
    lineas.push("## 5. Escenarios del Atlas y fuentes relacionadas");
    if (est.b5_contexto.atlas.length) lineas.push("Atlas: " + est.b5_contexto.atlas.map((l) => l.n + " [" + l.tr + "]").join(" · "));
    if (est.b5_contexto.escenas.length) lineas.push("Escenas: " + est.b5_contexto.escenas.map((e) => e.t).join(" · "));
    if (est.b5_contexto.estudios.length) lineas.push("Estudios: " + est.b5_contexto.estudios.map((s) => s.t).join(" · "));
    if (extras.manuscritos && extras.manuscritos.length) lineas.push("Manuscritos: " + extras.manuscritos.join(" · "));
    lineas.push("");
    lineas.push("## 6. Guía de reflexión personal");
    est.b6_reflexion.preguntas.forEach((pr, idx) => {
      lineas.push((idx + 1) + ". " + pr);
      const nt = (extras.notas && extras.notas[idx]) ? String(extras.notas[idx]).trim() : "";
      if (nt) lineas.push("   Nota personal: " + nt);
    });
    lineas.push("");
    lineas.push("— Biblia Exacta (BiEx) · Mesa de Estudio");
    return lineas.join("\n");
  };

  if (typeof module !== "undefined" && module.exports) module.exports = BQ;
  else raiz.BiExBusqueda = BQ;
})(typeof window !== "undefined" ? window : globalThis);
