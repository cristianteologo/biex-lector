/* BiEx · Ola 7 · Motor vectorial de arte para los 370 accesorios (166 motivos; los 13 últimos, L28, 16-dic-2026)
 * Función pura: arteOla7(pieza, { tam, uid }) → cadena SVG (sin DOM ni red).
 * Capas de profundidad (.ao7-c0..c3) para parallax/3D en arte_ola7.css.
 * Cero filtros SVG, cero ids fijos, cero cruces, cero estrellas de cinco puntas ni soles con rayos.
 */
(function (raiz) {
  "use strict";

  let _seq = 0;

  const RAREZAS = {
    comun:         { tier: 1, nom: "Común",         metal: "#a69c89", brillo: "#e8dfc9", oscuro: "#4f483d" },
    fino:          { tier: 2, nom: "Fino",          metal: "#6f9fd4", brillo: "#d6e9ff", oscuro: "#2a496e" },
    selecto:       { tier: 3, nom: "Selecto",       metal: "#a57ce0", brillo: "#ebdbff", oscuro: "#462970" },
    excepcional:   { tier: 4, nom: "Excepcional",   metal: "#e0b044", brillo: "#fff1be", oscuro: "#735012" },
    incorruptible: { tier: 5, nom: "Incorruptible", metal: "#49ccb2", brillo: "#d8fff6", oscuro: "#18594e" },
  };

  const RANURAS = {
    reliquia: "Reliquia del fundamento",
    aura:     "Aura",
    manto:    "Manto",
    corona:   "Lauro / Diadema",
    sello:    "Sello",
    codice:   "Códice de mano",
  };

  // --- Utilidades puras de color, hash y formato ---
  function hash(s) {
    let h = 2166136261 >>> 0;
    const t = String(s || "biex");
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function hexRgb(hex) {
    let s = String(hex || "#c9a865").trim().replace(/^#/, "");
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    const n = parseInt(s.slice(0, 6), 16);
    if (Number.isNaN(n)) return [201, 168, 101];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbHex(r, g, b) {
    const c = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
    return "#" + c(r) + c(g) + c(b);
  }

  function mix(a, b, t) {
    const A = hexRgb(a), B = hexRgb(b);
    return rgbHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }

  function luma(hex) {
    const [r, g, b] = hexRgb(hex);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function num(n) {
    return Math.round(n * 10) / 10;
  }

  function construirPaleta(pieza, rar) {
    const sp = (pieza && pieza.svg_params) || {};
    const c1 = sp.color || (pieza && pieza.color) || rar.metal;
    const c2 = sp.color2 || (pieza && pieza.color2) || rar.brillo;
    const L1 = luma(c1);
    const L2 = luma(c2);
    // Protección para piezas muy claras sobre el tema Pergamino (claro): profundizamos sombras e ink
    const ink = mix(c1, "#0d0a07", L1 > 0.65 ? 0.82 : 0.76);
    const deep = mix(c1, "#0f0c09", L1 > 0.65 ? 0.72 : 0.68);
    const dark = mix(c1, "#18130e", L1 > 0.68 ? 0.52 : 0.42);
    const mid = c1;
    const bright = L2 < L1 + 0.08 ? mix(c2, "#fffdf5", 0.32) : c2;
    const hi = mix(bright, "#fffef6", 0.58);
    const warm = mix(c2, "#ffe59e", 0.45);
    // Metal del marco armonizado entre la rareza y el matiz propio de la pieza
    const t = rar.tier;
    const rim = t >= 4 ? mix(rar.metal, c2, 0.22) : mix(rar.metal, c1, 0.34);
    const rimHi = t >= 4 ? mix(rar.brillo, "#fffef5", 0.35) : mix(rar.brillo, c2, 0.38);
    const rimDk = mix(rar.oscuro, ink, 0.45);
    return { c1, c2, ink, deep, dark, mid, bright, hi, warm, rim, rimHi, rimDk, L1, L2 };
  }

  // --- Generador de guirnalda botánica para ranura «corona» (hojas puntiagudas en trazos unificados) ---
  function coronaHojas(p, ctx, cfg) {
    const { lod, tier, u } = ctx;
    const n = cfg.n || (lod === 0 ? 5 : tier === 1 ? 5 : tier <= 3 ? 6 : 7);
    const L = cfg.rx || 5.4, W = cfg.ry || 2.4, rArc = cfg.r || 19.2;
    const v1 = cfg.v1 || p.dark, v2 = cfg.v2 || p.mid, v3 = cfg.v3 || p.bright;
    const stem = cfg.stem || p.rim;
    const sw = lod === 0 ? 1.8 : 1.35;
    const rn = (v) => Math.round(v);
    const hoja = (cx, cy, angDeg, len, wid) => {
      const a = (angDeg * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
      const bx = rn(cx - len * ca), by = rn(cy - len * sa);
      const tx = rn(cx + len * ca), ty = rn(cy + len * sa);
      const lx = rn(cx - wid * sa), ly = rn(cy + wid * ca);
      const rx = rn(cx + wid * sa), ry = rn(cy - wid * ca);
      return {
        full: `M${bx} ${by}Q${lx} ${ly} ${tx} ${ty}Q${rx} ${ry} ${bx} ${by}Z`,
        half: `M${bx} ${by}L${tx} ${ty}Q${rx} ${ry} ${bx} ${by}Z`,
      };
    };
    let dBack = "", dFront = "", dLit = "", c3 = "";
    const step = 136 / (n - 1);
    for (let i = 0; i < n; i++) {
      for (const lado of [-1, 1]) {
        const deg = lado < 0 ? 228 - i * step : -48 + i * step;
        const rad = (deg * Math.PI) / 180;
        const bx = 32 + rArc * Math.cos(rad);
        const by = 33 + rArc * Math.sin(rad);
        const rot = deg + 90 + lado * (cfg.ang || 34);
        // Hoja trasera (plano de profundidad c1)
        const hb = hoja(bx + lado * 2.1, by + 1.2, rot + lado * 16, L * 0.92, W * 0.92);
        dBack += hb.full;
        // Hoja frontal con nervadura central dividida en luz y sombra (c2)
        const hf = hoja(bx, by, rot, L, W);
        dFront += hf.full;
        dLit += hf.half;
        if (lod >= 1 && tier >= 3 && i % 2 === 1) {
          c3 += `<circle cx="${num(bx - lado * 0.6)}" cy="${num(by - 0.7)}" r=".75" fill="${p.hi}" opacity=".88"/>`;
        }
      }
    }
    let c0 = tier >= 4 ? `<circle cx="32" cy="32" r="27" fill="url(#${u}g)" opacity="${tier === 5 ? ".58" : ".32"}"/>` : "";
    let c1 = `<path d="M21 51A20 20 0 0 1 19 13M43 51A20 20 0 0 0 45 13" fill="none" stroke="${p.ink}" stroke-width="${sw + 1.2}" stroke-linecap="round" opacity=".55"/>` +
      `<path d="M21 51A20 20 0 0 1 19 13M43 51A20 20 0 0 0 45 13" fill="none" stroke="${stem}" stroke-width="${sw}" stroke-linecap="round"/>` +
      `<path d="${dBack}" fill="${v1}" stroke="${p.ink}" stroke-width=".5"/>`;
    let c2 = `<path d="${dFront}" fill="${v2}" stroke="${p.ink}" stroke-width=".45"/>` +
      `<path d="${dLit}" fill="${v3}" opacity=".85"/>`;
    // Frutos / flores / cuentas a lo largo de la guirnalda
    if (cfg.fruto === "oliva") {
      for (const [x, y] of [[15, 24], [49, 24], [13.8, 38], [50.2, 38]]) {
        c2 += `<ellipse cx="${x}" cy="${y}" rx="2.1" ry="2.8" fill="${p.deep}" stroke="${p.bright}" stroke-width=".55"/><circle cx="${num(x - 0.6)}" cy="${num(y - 0.8)}" r=".6" fill="${p.hi}"/>`;
      }
    } else if (cfg.fruto === "flor") {
      for (const [x, y] of [[15, 22], [49, 22], [14, 37], [50, 37], [22, 14], [42, 14]]) {
        c2 += `<circle cx="${x}" cy="${y}" r="2.2" fill="#fffdf6" stroke="${p.dark}" stroke-width=".45"/><circle cx="${x}" cy="${y}" r=".85" fill="#e8ba4a"/>`;
      }
    } else if (cfg.fruto === "uva") {
      for (const [x, y] of [[15.5, 27], [48.5, 27], [17, 41], [47, 41]]) {
        c2 += `<circle cx="${num(x - 1)}" cy="${y}" r="1.5" fill="${p.dark}"/><circle cx="${num(x + 1)}" cy="${y}" r="1.5" fill="${p.mid}"/><circle cx="${x}" cy="${num(y + 1.6)}" r="1.5" fill="${p.bright}"/>`;
      }
    } else if (cfg.fruto === "perla" || tier >= 4) {
      for (const [x, y] of [[15, 24], [49, 24], [21, 14], [43, 14]]) {
        c3 += `<circle cx="${x}" cy="${y}" r="1.45" fill="${p.rimHi}" stroke="${p.rimDk}" stroke-width=".4"/>`;
      }
    }
    const broche = cfg.broche || `<path d="M24 51.5q8 3.6 16 0" fill="none" stroke="${p.ink}" stroke-width="3.2" stroke-linecap="round"/><path d="M24 51.5q8 3.6 16 0" fill="none" stroke="${p.rimHi}" stroke-width="2" stroke-linecap="round"/><path d="M32 48.2l3.4 3.4-3.4 3.4-3.4-3.4z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".7"/>`;
    c2 += broche;
    if (cfg.extra) c2 += cfg.extra;
    if (cfg.top) c3 += cfg.top;
    if (tier === 5) {
      c3 += `<path d="M21 51A20 20 0 0 1 19 13M43 51A20 20 0 0 0 45 13" fill="none" stroke="url(#${u}i)" stroke-width="1.2" opacity=".82"/>`;
    }
    return { c0, c1, c2, c3, reemplazaMarco: true };
  }

  // --- Generador de manto esculpido para ranura «manto» ---
  function mantoBase(p, ctx, cfg) {
    const { u, lod, tier } = ctx;
    const sw = lod === 0 ? 1.15 : 0.85;
    // c0: sombra trasera del manto + halo opcional
    let c0 = `<path d="M18 12Q32 7.8 46 12L56.5 54Q32 61 7.5 54Z" fill="${p.ink}" opacity=".45"/>`;
    if (tier >= 4) c0 = `<circle cx="32" cy="33" r="28" fill="url(#${u}g)" opacity="${tier === 5 ? ".56" : ".32"}"/>` + c0;
    // c1: forro oscuro, cuerpo con degradado, caída real amplia y pliegues
    let c1 = `<path d="M19 12Q32 8.2 45 12L55 53Q32 59.8 9 53Z" fill="${p.deep}" stroke="${p.ink}" stroke-width="${sw}"/>` +
      `<path d="M21 12.6Q32 9.2 43 12.6L50 51.6Q32 57.4 14 51.6Z" fill="url(#${u}m)" stroke="${p.dark}" stroke-width=".5"/>` +
      `<path d="M25.2 15.5L21 51.2M38.8 15.5L43 51.2M32 16V53.5" stroke="${p.ink}" stroke-opacity=".34" stroke-width="1.7" fill="none" stroke-linecap="round"/>` +
      `<path d="M28 17L25.2 50M36 17L38.8 50" stroke="${p.hi}" stroke-opacity="${tier >= 2 ? ".38" : ".24"}" stroke-width="1.05" fill="none" stroke-linecap="round"/>`;
    if (tier >= 2 && lod >= 1) {
      c1 += `<path d="M17.5 34q14.5 3.8 29 0M15.5 42q16.5 4.2 33 0" fill="none" stroke="${p.hi}" stroke-opacity=".18" stroke-width=".65" stroke-dasharray="2 2"/>`;
    }
    if (tier >= 3) {
      c1 += `<path d="M21 13.2Q32 19.4 43 13.2" fill="none" stroke="${p.rimHi}" stroke-width="1.4" opacity=".85"/>`;
    }
    if (lod === 2 && tier >= 2) {
      c1 += `<path d="M14.5 49.5Q32 55 49.5 49.5" fill="none" stroke="${p.hi}" stroke-opacity=".35" stroke-width=".7" stroke-dasharray="1.5 2"/>`;
    }
    let c2 = cfg.c2 || "";
    const broche = cfg.broche || `<circle cx="32" cy="14" r="3.7" fill="url(#${u}r)" stroke="${p.ink}" stroke-width=".85"/><circle cx="32" cy="14" r="1.8" fill="${p.bright}"/><circle cx="31" cy="13" r=".7" fill="#fffef6"/>`;
    c2 += broche;
    let c3 = cfg.c3 || "";
    if (tier >= 2) c3 += `<path d="M23 17.5q2 10 0 24.5" fill="none" stroke="#fffef6" stroke-opacity=".3" stroke-width="1.15" stroke-linecap="round"/>`;
    if (tier >= 4) c3 += `<path d="M14 51.6Q32 57.4 50 51.6" fill="none" stroke="${p.rimHi}" stroke-width="1.35" stroke-linecap="round" opacity=".9"/>`;
    if (tier === 5) c3 += `<circle cx="17.5" cy="19" r="1.2" fill="#fffef6" opacity=".88"/><circle cx="46.5" cy="19" r="1.2" fill="${p.rimHi}" opacity=".88"/>`;
    return { c0, c1, c2, c3, reemplazaMarco: true };
  }

  // --- Generador de códice encuadernado para ranura «codice» ---
  function codiceBase(p, ctx, emblema, extraC3) {
    const { u, lod, tier } = ctx;
    const sw = lod === 0 ? 1.15 : 0.85;
    let c0 = tier >= 4 ? `<circle cx="32" cy="32" r="28" fill="url(#${u}g)" opacity="${tier === 5 ? ".56" : ".32"}"/>` : "";
    c0 += `<rect x="14.5" y="11" width="37" height="44" rx="4" fill="${p.ink}" opacity=".42"/>`;
    let c1 = `<rect x="14" y="10" width="36" height="44" rx="3.8" fill="${p.deep}" stroke="${p.ink}" stroke-width="${sw}"/>` +
      `<path d="M46 13h3.2a1.5 1.5 0 0 1 1.5 1.5v35a1.5 1.5 0 0 1-1.5 1.5H46z" fill="#f2e6ca" stroke="${p.ink}" stroke-width=".6"/>` +
      `<path d="M47.4 15v34M49 15v34" stroke="#b89f6d" stroke-width=".55" opacity=".7"/>` +
      `<rect x="14" y="10" width="33" height="44" rx="3.2" fill="url(#${u}m)" stroke="${p.rim}" stroke-width="${tier >= 3 ? 1.3 : 1}"/>` +
      `<rect x="14" y="10" width="6.2" height="44" rx="2" fill="${p.dark}" stroke="${p.ink}" stroke-width=".55"/>` +
      `<path d="M14.6 18h5.2M14.6 26h5.2M14.6 38h5.2M14.6 46h5.2" stroke="${p.rimHi}" stroke-width="1" stroke-linecap="round" opacity=".7"/>` +
      `<rect x="22.5" y="14.5" width="21.5" height="35" rx="2" fill="${p.deep}" fill-opacity="${tier >= 3 ? ".76" : ".58"}" stroke="${p.rimHi}" stroke-opacity=".58" stroke-width=".75"/>`;
    if (tier >= 3 && lod >= 1) {
      c1 += `<path d="M41 11h5v5l-5-5zm0 42h5v-5l-5 5z" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".45"/>`;
    }
    if (lod === 2 && tier >= 2) {
      c1 += `<rect x="24" y="16" width="18.5" height="32" rx="1.2" fill="none" stroke="${p.rimHi}" stroke-opacity=".28" stroke-width=".5" stroke-dasharray="1.5 2"/>`;
    }
    let c2 = emblema || "";
    let c3 = extraC3 || "";
    if (tier >= 2) c3 += `<path d="M22 12.5h22" stroke="#fffef6" stroke-opacity=".45" stroke-width=".9" stroke-linecap="round"/>`;
    if (tier >= 4) c3 += `<rect x="46.2" y="29" width="4.4" height="6" rx="1.2" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".6"/>`;
    return { c0, c1, c2, c3, reemplazaMarco: true };
  }

  // =========================================================================
  // TABLA DE LOS 166 MOTIVOS (100 % cubiertos, sin cruces ni estrellas de 5 puntas ni soles con rayos)
  // Cada función recibe (p, ctx) donde ctx = { ranura, familia, rareza, tier, lod, u, h }
  // =========================================================================
  const MOTIVOS = {
    // --- 1. GEMAS Y PIEDRAS DEL FUNDAMENTO ---
    cabujon(p, ctx) {
      const { u, tier } = ctx;
      const c2 = `<ellipse cx="32" cy="32" rx="12.5" ry="15.5" fill="${p.dark}" stroke="${p.ink}" stroke-width="1"/>` +
        `<ellipse cx="32" cy="32" rx="11.2" ry="14.2" fill="url(#${u}m)"/>` +
        `<ellipse cx="34" cy="37" rx="7.5" ry="6.5" fill="${p.bright}" opacity=".52"/>` +
        `<path d="M24 26c1.5-5.5 5.5-8.5 9.5-8.5-3 2.5-5 6-5.8 10.5z" fill="${p.hi}" opacity=".85"/>` +
        // 4 garras de engaste
        `<path d="M22 21l3 3M42 21l-3 3M22 43l3-3M42 43l-3-3" stroke="${p.rimHi}" stroke-width="1.8" stroke-linecap="round"/>`;
      const c3 = `<ellipse cx="27.5" cy="24" rx="2.4" ry="4.2" transform="rotate(-22 27.5 24)" fill="#fffef8" opacity=".78"/>` +
        (tier >= 4 ? `<circle cx="37" cy="40" r="1.4" fill="${p.hi}" opacity=".9"/>` : "");
      return { c2, c3 };
    },
    ovalo(p) {
      const c2 = `<ellipse cx="32" cy="32" rx="12.2" ry="15.4" fill="${p.dark}" stroke="${p.ink}" stroke-width="1"/>` +
        `<polygon points="32,17 41,23 44,32 41,41 32,47 23,41 20,32 23,23" fill="${p.mid}" stroke="${p.bright}" stroke-width=".6"/>` +
        `<polygon points="32,22 38,26 38,38 32,42 26,38 26,26" fill="${p.bright}" opacity=".82"/>` +
        `<path d="M32 17v5M41 23l-3 3M44 32h-6M41 41l-3-3M32 47v-5M23 41l3-3M20 32h6M23 23l3 3" stroke="${p.hi}" stroke-width=".55" opacity=".7"/>` +
        `<polygon points="32,22 26,26 26,33 32,28" fill="${p.hi}" opacity=".75"/>`;
      return { c2, c3: `<circle cx="28.5" cy="25.5" r="1.5" fill="#fffef8" opacity=".9"/>` };
    },
    bandeado(p) {
      const c2 = `<ellipse cx="32" cy="32" rx="13.5" ry="14.5" fill="${p.dark}" stroke="${p.ink}" stroke-width="1"/>` +
        `<path d="M20 27q12-6 24 0v4q-12-5-24 0z" fill="${p.bright}" opacity=".85"/>` +
        `<path d="M19.5 34q12.5 5.5 25 0v3.5q-12.5 5-25 0z" fill="${p.hi}" opacity=".75"/>` +
        `<path d="M22 22q10-4.5 20 0v2.5q-10-4-20 0z" fill="${p.mid}" opacity=".9"/>` +
        `<path d="M23 41.5q9 3.8 18 0" fill="none" stroke="${p.bright}" stroke-width="1.6" stroke-linecap="round"/>` +
        `<ellipse cx="32" cy="32" rx="13.5" ry="14.5" fill="none" stroke="${p.rimHi}" stroke-width=".9"/>`;
      return { c2, c3: `<path d="M24 23c3-3 7-4 11-3.5" fill="none" stroke="#fffef8" stroke-width="1.3" stroke-linecap="round" opacity=".82"/>` };
    },
    octogono(p, ctx) {
      if (ctx.ranura === "sello") {
        // Sello de los cantos vivos: anillo octogonal de sillares encajados
        const c2 = `<polygon points="26,17 38,17 47,26 47,38 38,47 26,47 17,38 17,26" fill="${p.dark}" stroke="${p.ink}" stroke-width="1"/>` +
          `<polygon points="27.5,20 36.5,20 44,27.5 44,36.5 36.5,44 27.5,44 20,36.5 20,27.5" fill="${p.mid}" stroke="${p.hi}" stroke-width=".7"/>` +
          `<path d="M26 17l3 5.5M38 17l-3 5.5M47 26l-5.5 3M47 38l-5.5-3M38 47l-3-5.5M26 47l3-5.5M17 38l5.5-3M17 26l5.5 3" stroke="${p.ink}" stroke-width=".85"/>` +
          `<polygon points="29,24 35,24 40,29 40,35 35,40 29,40 24,35 24,29" fill="${p.bright}" stroke="${p.hi}" stroke-width=".75"/>` +
          `<circle cx="32" cy="32" r="3" fill="${p.hi}"/>`;
        return { c2, c3: `<circle cx="30.5" cy="30.5" r="1.2" fill="#fffef8" opacity=".85"/>` };
      }
      // Esmeralda talla escalonada octogonal
      const c2 = `<polygon points="24,16 40,16 47,23 47,41 40,48 24,48 17,41 17,23" fill="${p.dark}" stroke="${p.ink}" stroke-width="1"/>` +
        `<polygon points="25.5,19 38.5,19 44,24.5 44,39.5 38.5,45 25.5,45 20,39.5 20,24.5" fill="${p.mid}" stroke="${p.bright}" stroke-width=".7"/>` +
        `<polygon points="27.5,22.5 36.5,22.5 40.5,26.5 40.5,37.5 36.5,41.5 27.5,41.5 23.5,37.5 23.5,26.5" fill="${p.bright}"/>` +
        `<polygon points="24,16 40,16 38.5,19 25.5,19" fill="${p.hi}" opacity=".85"/>` +
        `<polygon points="17,23 24,16 25.5,19 20,24.5" fill="${p.hi}" opacity=".7"/>` +
        `<polygon points="27.5,22.5 36.5,22.5 32,32 23.5,26.5" fill="#fffef8" opacity=".42"/>`;
      return { c2, c3: `<path d="M25.5 21h13" stroke="#fffef8" stroke-width="1.2" stroke-linecap="round" opacity=".85"/>` };
    },
    estratos(p) {
      const c2 = `<rect x="19" y="18" width="26" height="28" rx="4" fill="${p.dark}" stroke="${p.ink}" stroke-width="1"/>` +
        `<rect x="20.5" y="20" width="23" height="4.8" rx="1.2" fill="${p.bright}"/>` +
        `<rect x="20.5" y="26" width="23" height="4.2" fill="${p.hi}" opacity=".85"/>` +
        `<rect x="20.5" y="31.4" width="23" height="5" fill="${p.mid}"/>` +
        `<rect x="20.5" y="37.6" width="23" height="3.4" fill="${p.bright}" opacity=".78"/>` +
        `<rect x="20.5" y="42" width="23" height="2.6" rx="1" fill="${p.dark}"/>` +
        `<rect x="19" y="18" width="26" height="28" rx="4" fill="none" stroke="${p.rimHi}" stroke-width=".9"/>`;
      return { c2, c3: `<path d="M22 21v22" stroke="#fffef8" stroke-width="1.2" stroke-opacity=".55" stroke-linecap="round"/>` };
    },
    gota(p) {
      const c2 = `<path d="M32 15C38 24 44 31 44 38a12 12 0 0 1-24 0c0-7 6-14 12-23z" fill="${p.dark}" stroke="${p.ink}" stroke-width="1"/>` +
        `<path d="M32 18.5C36.8 25.8 41.5 32 41.5 37.5a9.5 9.5 0 0 1-19 0c0-5.5 4.7-11.7 9.5-19z" fill="${p.mid}"/>` +
        `<path d="M32 23.5c3.5 5 6.8 9.5 6.8 13.8a6.8 6.8 0 0 1-13.6 0c0-4.3 3.3-8.8 6.8-13.8z" fill="${p.bright}" opacity=".85"/>` +
        `<ellipse cx="32" cy="39.5" rx="4.5" ry="3.6" fill="${p.hi}" opacity=".78"/>`;
      return { c2, c3: `<path d="M26 35c.5-4.5 2.5-8.5 5-12.5" fill="none" stroke="#fffef8" stroke-width="1.4" stroke-linecap="round" opacity=".82"/>` };
    },
    cojin(p) {
      const c2 = `<rect x="18" y="18" width="28" height="28" rx="8" fill="${p.dark}" stroke="${p.ink}" stroke-width="1"/>` +
        `<rect x="20.5" y="20.5" width="23" height="23" rx="6" fill="${p.mid}" stroke="${p.bright}" stroke-width=".7"/>` +
        `<polygon points="32,21 43,32 32,43 21,32" fill="${p.bright}" stroke="${p.hi}" stroke-width=".65"/>` +
        `<polygon points="32,25 39,32 32,39 25,32" fill="${p.hi}" opacity=".78"/>` +
        `<path d="M21 21l4 4M43 21l-4 4M21 43l4-4M43 43l-4-4" stroke="${p.hi}" stroke-width=".7" opacity=".7"/>`;
      return { c2, c3: `<circle cx="28.5" cy="27" r="1.5" fill="#fffef8" opacity=".9"/>` };
    },
    prisma(p) {
      const c2 = `<polygon points="32,14 42,21 42,43 32,50 22,43 22,21" fill="${p.dark}" stroke="${p.ink}" stroke-width="1"/>` +
        `<polygon points="22,21 28.5,23 28.5,42 22,43" fill="${p.dark}"/>` +
        `<polygon points="28.5,23 36,23 36,42 28.5,42" fill="${p.mid}"/>` +
        `<polygon points="36,23 42,21 42,43 36,42" fill="${p.bright}"/>` +
        `<polygon points="32,14 36,23 28.5,23" fill="${p.hi}"/>` +
        `<polygon points="32,14 42,21 36,23" fill="${p.bright}" opacity=".85"/>` +
        `<polygon points="32,50 36,42 28.5,42" fill="${p.deep}" opacity=".75"/>`;
      return { c2, c3: `<path d="M30 23l6 12" stroke="#fffef8" stroke-width="1.3" stroke-opacity=".75" stroke-linecap="round"/>` };
    },
    radiante(p) {
      // Talla radiante (rectángulo de esquinas achaflanadas con facetas geométricas)
      const c2 = `<polygon points="24,16 40,16 46,22 46,42 40,48 24,48 18,42 18,22" fill="${p.dark}" stroke="${p.ink}" stroke-width="1"/>` +
        `<polygon points="25.5,19 38.5,19 43,23.5 43,40.5 38.5,45 25.5,45 21,40.5 21,23.5" fill="${p.mid}"/>` +
        `<polygon points="26,22 38,22 40.5,25 40.5,39 38,42 26,42 23.5,39 23.5,25" fill="${p.bright}"/>` +
        `<path d="M24 16l4 10M40 16l-4 10M46 22l-8 6M46 42l-8-6M40 48l-4-10M24 48l4-10M18 42l8-6M18 22l8 6" stroke="${p.hi}" stroke-width=".6" opacity=".75"/>` +
        `<polygon points="28,26 36,26 36,38 28,38" fill="${p.hi}" opacity=".8"/>`;
      return { c2, c3: `<polygon points="26,22 38,22 34,28 26,28" fill="#fffef8" opacity=".55"/>` };
    },
    marquesa(p) {
      const c2 = `<path d="M32 14Q46 24 46 32Q46 40 32 50Q18 40 18 32Q18 24 32 14Z" fill="${p.dark}" stroke="${p.ink}" stroke-width="1"/>` +
        `<path d="M32 17Q42 25 42 32Q42 39 32 47Q22 39 22 32Q22 25 32 17Z" fill="${p.mid}"/>` +
        `<polygon points="32,20 38.5,32 32,44 25.5,32" fill="${p.bright}" stroke="${p.hi}" stroke-width=".6"/>` +
        `<polygon points="32,20 25.5,32 32,32" fill="${p.hi}" opacity=".85"/>` +
        `<path d="M18 32h7.5M38.5 32H46" stroke="${p.hi}" stroke-width=".6" opacity=".7"/>`;
      return { c2, c3: `<circle cx="30" cy="27" r="1.4" fill="#fffef8" opacity=".88"/>` };
    },
    drusa(p) {
      // Racimo de cristales de amatista (drusa)
      const c2 = `<path d="M18 44q14 5 28 0l-3-5H21z" fill="${p.deep}" stroke="${p.ink}" stroke-width=".8"/>` +
        // Agujas laterales traseras
        `<polygon points="21,42 18,27 23,23 27,29 26,42" fill="${p.dark}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<polygon points="23,23 27,29 24.5,41 21,41" fill="${p.mid}"/>` +
        `<polygon points="43,42 46,27 41,23 37,29 38,42" fill="${p.dark}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<polygon points="41,23 46,27 43,41 39.5,41" fill="${p.bright}" opacity=".75"/>` +
        // Aguja central protagonista
        `<polygon points="26,43 26,23 32,14.5 38,23 38,43" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<polygon points="32,14.5 38,23 34.5,43 32,43" fill="${p.bright}"/>` +
        `<polygon points="32,14.5 26,23 32,25" fill="${p.hi}" opacity=".9"/>` +
        // Cristales frontales pequeños
        `<polygon points="28,44 25,35 28.5,31 31.5,36 31,44" fill="${p.bright}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<polygon points="36,44 39,35 35.5,31 32.5,36 33,44" fill="${p.hi}" stroke="${p.ink}" stroke-width=".6"/>`;
      return { c2, c3: `<circle cx="32" cy="16.5" r="1.4" fill="#fffef8"/><circle cx="23" cy="24.5" r="1" fill="${p.hi}"/><circle cx="41" cy="24.5" r="1" fill="${p.hi}"/>` };
    },
    canto_ang(p) {
      // Piedra angular isométrica tallada
      const c2 = `<polygon points="32,17 47,25 32,33 17,25" fill="${p.hi}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<polygon points="17,25 32,33 32,48 17,40" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<polygon points="47,25 32,33 32,48 47,40" fill="${p.dark}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<polygon points="32,20 42,25.4 32,30.8 22,25.4" fill="${p.bright}" opacity=".75"/>` +
        `<path d="M32 33v15" stroke="${p.hi}" stroke-width="1" opacity=".8"/>`;
      return { c2, c3: `<circle cx="32" cy="25.2" r="1.4" fill="#fffef8" opacity=".88"/>` };
    },
    aljofar(p) {
      // Puerta arqueada de aljófar con perla iridiscente
      const c2 = `<path d="M20 46V29a12 12 0 0 1 24 0v17" fill="none" stroke="${p.ink}" stroke-width="4.2" stroke-linecap="round"/>` +
        `<path d="M20 46V29a12 12 0 0 1 24 0v17" fill="none" stroke="${p.mid}" stroke-width="2.6" stroke-linecap="round"/>` +
        `<path d="M18 46h28" stroke="${p.rimHi}" stroke-width="1.8" stroke-linecap="round"/>` +
        `<circle cx="32" cy="34" r="8.2" fill="${p.dark}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<circle cx="32" cy="34" r="7.4" fill="${p.bright}"/>` +
        `<ellipse cx="30" cy="31.5" rx="4.5" ry="3.5" fill="#fffef8" opacity=".82"/>` +
        `<path d="M28 38.5q4 2.2 8 0" fill="none" stroke="#c8e6ff" stroke-width="1.2" opacity=".7" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="28.8" cy="30.2" r="1.6" fill="#fffef8"/>` };
    },

    // --- 2. AURAS DE LUZ, CIELO Y ESPÍRITU (cero cruces, cero estrellas de 5 puntas, cero soles con rayos) ---
    orbe_doble(p) {
      const c2 = `<ellipse cx="32" cy="32" rx="18" ry="8" transform="rotate(-28 32 32)" fill="none" stroke="${p.bright}" stroke-width="1.2" opacity=".78"/>` +
        `<ellipse cx="32" cy="32" rx="18" ry="8" transform="rotate(28 32 32)" fill="none" stroke="${p.mid}" stroke-width="1.2" opacity=".78"/>` +
        `<circle cx="25" cy="31" r="7.2" fill="${p.mid}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<circle cx="23.5" cy="29.5" r="3" fill="${p.hi}" opacity=".75"/>` +
        `<circle cx="39" cy="33" r="7.2" fill="${p.bright}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<circle cx="37.5" cy="31.5" r="3" fill="#fffef8" opacity=".82"/>`;
      return { c2, c3: `<circle cx="32" cy="32" r="2.2" fill="#fffef8" opacity=".85"/>` };
    },
    arco_luz(p) {
      const c2 = `<path d="M14 40a18 18 0 0 1 36 0" fill="none" stroke="${p.hi}" stroke-width="3.6" stroke-linecap="round" opacity=".45"/>` +
        `<path d="M16 40a16 16 0 0 1 32 0" fill="none" stroke="${p.mid}" stroke-width="2.6" stroke-linecap="round"/>` +
        `<path d="M20 40a12 12 0 0 1 24 0" fill="none" stroke="${p.bright}" stroke-width="1.8" stroke-linecap="round"/>` +
        `<path d="M24.5 40a7.5 7.5 0 0 1 15 0" fill="none" stroke="#fffef8" stroke-width="1.1" stroke-linecap="round" opacity=".85"/>` +
        `<path d="M15 43.5q17-3.5 34 0" fill="none" stroke="${p.rimHi}" stroke-width="1.5" stroke-linecap="round"/>` +
        `<polygon points="32,27 37,34 32,41 27,34" fill="${p.bright}" stroke="${p.ink}" stroke-width=".7"/><polygon points="32,27 27,34 32,34" fill="#fffef8" opacity=".75"/>`;
      return { c2, c3: `<circle cx="32" cy="23.5" r="1.4" fill="#fffef8"/>` };
    },
    ondas(p) {
      const c2 = `<path d="M14 34q9-4 18 0t18 0" fill="none" stroke="${p.hi}" stroke-width="1.8" stroke-linecap="round"/>` +
        `<path d="M16 40q8-3.5 16 0t16 0" fill="none" stroke="${p.bright}" stroke-width="1.5" stroke-linecap="round"/>` +
        `<path d="M20 45q6-2.5 12 0t12 0" fill="none" stroke="${p.mid}" stroke-width="1.2" stroke-linecap="round" opacity=".85"/>` +
        `<polygon points="32,18 41,28 32,34 23,28" fill="${p.bright}" opacity=".75" stroke="${p.hi}" stroke-width=".7"/>` +
        `<polygon points="32,18 23,28 32,28" fill="#fffef8" opacity=".68"/>`;
      return { c2, c3: `<circle cx="32" cy="26" r="1.8" fill="#fffef8" opacity=".9"/>` };
    },
    filamentos(p) {
      const c2 = `<path d="M24 46c-5-8 1-16 8-22 6-5 9-9 7-13" fill="none" stroke="${p.mid}" stroke-width="2.4" stroke-linecap="round"/>` +
        `<path d="M40 46c5-8-1-16-8-22-6-5-9-9-7-13" fill="none" stroke="${p.bright}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M32 48c-5-9-3-18 0-28 3 10 5 19 0 28z" fill="${p.bright}" opacity=".85"/>` +
        `<path d="M32 43c-2.5-6-1.5-12 0-18 1.5 6 2.5 12 0 18z" fill="#fffef8" opacity=".9"/>`;
      return { c2, c3: `<circle cx="22" cy="24" r="1.3" fill="${p.hi}"/><circle cx="42" cy="26" r="1.2" fill="#fffef8"/><circle cx="32" cy="17" r="1.5" fill="#fffef8"/>` };
    },
    lucero(p) {
      // Lucero de la mañana sobre horizonte crepuscular: orbe perlado + arcos, CERO estrella de 5 puntas ni rayos
      const c2 = `<path d="M13 42q19-6 38 0" fill="none" stroke="${p.mid}" stroke-width="1.8" stroke-linecap="round"/>` +
        `<path d="M18 46q14-3.5 28 0" fill="none" stroke="${p.bright}" stroke-width="1.1" stroke-linecap="round" opacity=".7"/>` +
        `<circle cx="32" cy="28" r="12.5" fill="${p.mid}" opacity=".28"/>` +
        `<circle cx="32" cy="28" r="8.8" fill="${p.bright}" opacity=".55"/>` +
        `<ellipse cx="32" cy="28" rx="16.5" ry="5.2" fill="none" stroke="${p.hi}" stroke-width=".95" opacity=".72"/>` +
        `<circle cx="32" cy="28" r="5.4" fill="#fffef8" stroke="${p.mid}" stroke-width=".7"/>` +
        `<path d="M27.5 27.5a4.8 4.8 0 0 1 8.6-2" fill="none" stroke="${p.mid}" stroke-width=".7" opacity=".45"/>`;
      return { c2, c3: `<circle cx="32" cy="28" r="2.6" fill="#ffffff"/><circle cx="19" cy="22" r="1.2" fill="${p.hi}"/><circle cx="45" cy="23" r="1.1" fill="${p.hi}"/>` };
    },
    alba(p) {
      // Horizonte curvo y domos concéntricos de luz del alba (sin rayos)
      const c2 = `<circle cx="32" cy="36" r="14" fill="${p.mid}" opacity=".32"/>` +
        `<circle cx="32" cy="36" r="9.5" fill="${p.bright}" opacity=".68"/>` +
        `<circle cx="32" cy="36" r="5.2" fill="#fffef8"/>` +
        `<path d="M12 40q20-6 40 0v6H12z" fill="${p.deep}" opacity=".85"/>` +
        `<path d="M12 40q20-6 40 0" fill="none" stroke="${p.hi}" stroke-width="1.7" stroke-linecap="round"/>` +
        `<path d="M17 44q15-3.5 30 0" fill="none" stroke="${p.mid}" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>`;
      return { c2, c3: `<circle cx="32" cy="31" r="1.4" fill="#fffef8" opacity=".88"/>` };
    },
    halo_suave(p) {
      const c2 = `<circle cx="32" cy="32" r="15" fill="none" stroke="${p.mid}" stroke-width="1.8" opacity=".68"/>` +
        `<circle cx="32" cy="32" r="11" fill="${p.mid}" opacity=".32"/>` +
        `<circle cx="32" cy="32" r="7.2" fill="${p.bright}" stroke="${p.hi}" stroke-width=".8"/>` +
        `<circle cx="32" cy="32" r="3.8" fill="#fffef8"/>` +
        `<path d="M22 25a12 12 0 0 1 17-3" fill="none" stroke="#fffef8" stroke-width="1.4" stroke-linecap="round" opacity=".85"/>`;
      return { c2, c3: `<circle cx="29" cy="29" r="1.3" fill="#ffffff"/>` };
    },
    anillos(p) {
      const c2 = `<ellipse cx="32" cy="32" rx="17" ry="7.2" transform="rotate(-34 32 32)" fill="none" stroke="${p.mid}" stroke-width="1.5"/>` +
        `<ellipse cx="32" cy="32" rx="17" ry="7.2" transform="rotate(34 32 32)" fill="none" stroke="${p.bright}" stroke-width="1.4"/>` +
        `<ellipse cx="32" cy="32" rx="16.5" ry="6" fill="none" stroke="${p.hi}" stroke-width="1.1" opacity=".8"/>` +
        `<circle cx="32" cy="32" r="5.5" fill="${p.mid}" stroke="${p.hi}" stroke-width=".8"/>` +
        `<circle cx="32" cy="32" r="2.8" fill="#fffef8"/>`;
      return { c2, c3: `<circle cx="44" cy="24" r="1.3" fill="#fffef8"/><circle cx="20" cy="40" r="1.2" fill="${p.hi}"/>` };
    },
    ondas_estudio(p) {
      const c2 = `<circle cx="32" cy="32" r="16" fill="none" stroke="${p.mid}" stroke-width="1.2" stroke-dasharray="6 3"/>` +
        `<circle cx="32" cy="32" r="11.2" fill="none" stroke="${p.bright}" stroke-width="1.5"/>` +
        `<circle cx="32" cy="32" r="6.5" fill="${p.mid}" opacity=".4"/>` +
        // Libro abierto minimalista en el centro
        `<path d="M24 34c2.5-1.4 5.5-1.4 8 0 2.5-1.4 5.5-1.4 8 0v-6c-2.5-1.4-5.5-1.4-8 0-2.5-1.4-5.5-1.4-8 0z" fill="${p.hi}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<path d="M32 28v6" stroke="${p.ink}" stroke-width=".8"/>`;
      return { c2, c3: `<circle cx="32" cy="22" r="1.3" fill="#fffef8"/>` };
    },
    velo_dorado(p) {
      const c2 = `<path d="M16 44C21 30 28 36 33 26s10-9 15-8c-4 11-10 8-15 17s-11 11-17 9z" fill="${p.mid}" opacity=".85" stroke="${p.ink}" stroke-width=".7"/>` +
        `<path d="M19 42c5-10 10-7 15-15 4-6 8-7 12-7" fill="none" stroke="${p.hi}" stroke-width="1.6" stroke-linecap="round"/>` +
        `<path d="M22 45c5-7 9-6 13-13 3-5 7-7 11-7" fill="none" stroke="${p.bright}" stroke-width="1" stroke-linecap="round" opacity=".8"/>`;
      return { c2, c3: `<circle cx="43" cy="21" r="1.4" fill="#fffef8"/>` };
    },
    brisa(p) {
      const c2 = `<path d="M15 26h18a4.5 4.5 0 1 0-4.2-6" fill="none" stroke="${p.hi}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M13 33h26a5 5 0 1 1-4.5 7.2" fill="none" stroke="${p.bright}" stroke-width="2.2" stroke-linecap="round"/>` +
        `<path d="M18 40h14a3.5 3.5 0 1 1-3 5" fill="none" stroke="${p.mid}" stroke-width="1.8" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="46" cy="28" r="1.3" fill="#fffef8"/><circle cx="21" cy="21" r="1.1" fill="${p.hi}"/>` };
    },
    halo_doble(p) {
      const c2 = `<circle cx="26.5" cy="32" r="11.5" fill="${p.mid}" fill-opacity=".28" stroke="${p.mid}" stroke-width="1.8"/>` +
        `<circle cx="37.5" cy="32" r="11.5" fill="${p.bright}" fill-opacity=".28" stroke="${p.hi}" stroke-width="1.8"/>` +
        `<path d="M32 22a11.5 11.5 0 0 1 0 20a11.5 11.5 0 0 1 0-20z" fill="${p.bright}" opacity=".62"/>` +
        `<circle cx="32" cy="32" r="3.4" fill="#fffef8"/>`;
      return { c2, c3: `<circle cx="32" cy="22" r="1.2" fill="#fffef8"/><circle cx="32" cy="42" r="1.2" fill="${p.hi}"/>` };
    },
    fulgor(p) {
      // Soplo de luz ascendente (curvas orgánicas, cero rayos/cruces)
      const c2 = `<path d="M32 13C38 22 41 31 38.5 41 37 46 34.5 49 32 51 29.5 49 27 46 25.5 41 23 31 26 22 32 13z" fill="${p.mid}" opacity=".9"/>` +
        `<path d="M32 18c4 7 6 14 4.5 22-1 4-2.5 6.5-4.5 8-2-1.5-3.5-4-4.5-8-1.5-8 .5-15 4.5-22z" fill="${p.bright}"/>` +
        `<path d="M32 24c2.4 5 3.2 10 2 16-.6 2.8-1.2 4.2-2 5.4-.8-1.2-1.4-2.6-2-5.4-1.2-6-.4-11 2-16z" fill="#fffef8"/>` +
        `<path d="M18 39c2-7 6-11 10-12M46 39c-2-7-6-11-10-12" fill="none" stroke="${p.hi}" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>`;
      return { c2, c3: `<circle cx="21" cy="23" r="1.4" fill="#fffef8"/><circle cx="43" cy="25" r="1.3" fill="${p.hi}"/><circle cx="32" cy="14" r="1.4" fill="#fffef8"/>` };
    },
    senda_oro(p) {
      const c2 = `<path d="M19 49C22 39 27 36 30 28c1.5-4 1.5-7 2-11 1 4 1.5 7 3 11 3 8 8 11 10 21z" fill="${p.mid}" opacity=".88" stroke="${p.ink}" stroke-width=".7"/>` +
        `<path d="M24 49c2-9 5-13 8-28 3 15 6 19 8 28z" fill="${p.bright}"/>` +
        `<path d="M29 49c1-8 2-14 3-24 1 10 2 16 3 24z" fill="#fffef8" opacity=".82"/>` +
        `<path d="M21 21a11 11 0 0 1 22 0" fill="none" stroke="${p.hi}" stroke-width="1.6" stroke-linecap="round"/>` +
        `<circle cx="32" cy="18" r="3.4" fill="#fffef8"/>`;
      return { c2, c3: `<circle cx="32" cy="18" r="1.8" fill="#ffffff"/>` };
    },

    // --- 3. MÚSICA, ARQUITECTURA Y SELLOS ---
    citara(p) {
      const c2 = `<path d="M23 44h18l-2.5-8h-13z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<path d="M24 37c-5-4-6-12-2-18 1.5-2 4-2 4.5.5M40 37c5-4 6-12 2-18-1.5-2-4-2-4.5.5" fill="none" stroke="${p.bright}" stroke-width="2.4" stroke-linecap="round"/>` +
        `<path d="M22 21h20" stroke="${p.hi}" stroke-width="2.2" stroke-linecap="round"/>` +
        `<path d="M27.5 22v15M30.5 22v15M33.5 22v15M36.5 22v15" stroke="#fffef8" stroke-width=".85" opacity=".88"/>` +
        `<rect x="26" y="38.5" width="12" height="3" rx="1" fill="${p.hi}"/>`;
      return { c2, c3: `<circle cx="22" cy="21" r="1.3" fill="#fffef8"/><circle cx="42" cy="21" r="1.3" fill="#fffef8"/>` };
    },
    trompeta(p) {
      const c2 = `<path d="M17 42l19-16 6-8 6 7-9 5-19 15z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85" stroke-linejoin="round"/>` +
        `<path d="M19 41l18-15 5-6" fill="none" stroke="${p.hi}" stroke-width="1.4" stroke-linecap="round"/>` +
        `<ellipse cx="44.5" cy="21.5" rx="2.6" ry="5.5" transform="rotate(-40 44.5 21.5)" fill="${p.dark}" stroke="${p.bright}" stroke-width=".9"/>` +
        `<path d="M47 16a5 5 0 0 1 3 5M49 13.5a8.5 8.5 0 0 1 5 8.5" fill="none" stroke="${p.hi}" stroke-width="1.2" stroke-linecap="round" opacity=".85"/>`;
      return { c2, c3: `<circle cx="38" cy="25" r="1.2" fill="#fffef8"/>` };
    },
    firma(p) {
      const c2 = `<path d="M17 38c3-9 6-9 7-2 1 5 4-8 6-6s1 8 4 6c2-1 4-6 6-4s2 6 6 3" fill="none" stroke="${p.hi}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M19 43q13-2.5 26 0" fill="none" stroke="${p.mid}" stroke-width="1.2" stroke-linecap="round"/>` +
        // Punta de cálamo rubricando
        `<path d="M45 18l-8 14 2.5 1.6L48 20z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".7"/>` +
        `<path d="M37 32l-1.5 3 3-1.4z" fill="${p.hi}"/>`;
      return { c2, c3: `<circle cx="46" cy="19" r="1.2" fill="#fffef8"/>` };
    },
    letras(p) {
      // Letras unciales grandes de Gálatas 6:11 sobre líneas pautadas
      const c2 = `<path d="M17 24h30M17 41h30" stroke="${p.mid}" stroke-opacity=".45" stroke-width=".8"/>` +
        `<path d="M19 40l6.5-15.5L32 40M21.8 34.5h7.4" fill="none" stroke="${p.hi}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M35.5 40V25h9.5M35.5 25h-2M45 25v2.2" fill="none" stroke="${p.bright}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
      return { c2, c3: `<circle cx="25.5" cy="24.5" r="1.1" fill="#fffef8"/>` };
    },
    sello_carta(p) {
      const c2 = `<rect x="17" y="21" width="30" height="22" rx="2.2" fill="${p.bright}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M17.5 22L32 33.5 46.5 22" fill="none" stroke="${p.dark}" stroke-width="1.3" stroke-linejoin="round"/>` +
        `<path d="M17.5 42.5L27 34M46.5 42.5L37 34" stroke="${p.dark}" stroke-width=".9" opacity=".6"/>` +
        `<circle cx="32" cy="34" r="4.4" fill="${p.mid}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<circle cx="32" cy="34" r="2.2" fill="${p.hi}"/>`;
      return { c2, c3: `<circle cx="30.8" cy="32.8" r=".9" fill="#fffef8"/>` };
    },
    atril(p) {
      const c2 = `<path d="M23 46h18M32 46V33" stroke="${p.mid}" stroke-width="2.4" stroke-linecap="round"/>` +
        `<path d="M26 46l6-6 6 6" fill="none" stroke="${p.dark}" stroke-width="1.6" stroke-linejoin="round"/>` +
        `<polygon points="18,21 46,21 43,34 21,34" fill="${p.bright}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<path d="M32 21v13" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M22 25h7M22 28.5h7M35 25h7M35 28.5h6" stroke="${p.dark}" stroke-width="1" stroke-linecap="round"/>`;
      return { c2, c3: `<path d="M21 22.5h9" stroke="#fffef8" stroke-width=".8" opacity=".7"/>` };
    },
    circulacion(p) {
      // Dos flechas curvas de intercambio alrededor de dos rollos
      const c2 = `<path d="M21 25a13 13 0 0 1 22 0" fill="none" stroke="${p.hi}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M40.5 21.5L44 25.5l-4.8.4" fill="none" stroke="${p.hi}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M43 39a13 13 0 0 1-22 0" fill="none" stroke="${p.bright}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M23.5 42.5L20 38.5l4.8-.4" fill="none" stroke="${p.bright}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<rect x="22" y="29" width="8.5" height="6" rx="1.4" fill="${p.mid}" stroke="${p.hi}" stroke-width=".7"/>` +
        `<rect x="33.5" y="29" width="8.5" height="6" rx="1.4" fill="${p.bright}" stroke="${p.ink}" stroke-width=".7"/>`;
      return { c2, c3: `<circle cx="32" cy="32" r="1.4" fill="#fffef8"/>` };
    },
    estampa(p) {
      // Cuño / timbre de sello con mango torneado
      const c2 = `<ellipse cx="32" cy="43" rx="12" ry="3.5" fill="${p.mid}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<path d="M22 38h20v4H22z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<path d="M29 38c0-6-3-9-2-14a5 5 0 0 1 10 0c1 5-2 8-2 14z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<circle cx="32" cy="22" r="4.2" fill="${p.bright}" stroke="${p.ink}" stroke-width=".7"/>`;
      return { c2, c3: `<circle cx="30.6" cy="20.6" r="1.3" fill="#fffef8"/>` };
    },
    molde(p) {
      // Díptico / diploma oficial romano con bordes y sello
      const c2 = `<rect x="19" y="18" width="26" height="28" rx="2.5" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<rect x="22" y="21" width="20" height="22" rx="1.4" fill="${p.bright}" stroke="${p.dark}" stroke-width=".75"/>` +
        `<path d="M25 25.5h14M25 29.5h14M25 33.5h10" stroke="${p.dark}" stroke-width="1.1" stroke-linecap="round"/>` +
        `<circle cx="37" cy="38" r="3.4" fill="${p.mid}" stroke="${p.ink}" stroke-width=".7"/><circle cx="37" cy="38" r="1.4" fill="${p.hi}"/>`;
      return { c2, c3: `<path d="M23 22.5h18" stroke="#fffef8" stroke-width=".75" opacity=".7"/>` };
    },
    pluma(p) {
      const c2 = `<path d="M20 45C23 33 30 22 45 16c-2 11-8 19-18 24l-5 5z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<path d="M35 23l-3 1.5M39 27l-4 1M32 31l-4 1.2" stroke="${p.dark}" stroke-width=".8" stroke-linecap="round"/>` +
        `<path d="M18 47C24 38 33 27 44 17" fill="none" stroke="${p.hi}" stroke-width="1.5" stroke-linecap="round"/>` +
        `<path d="M18 47l3.2-1.2-1.8-2z" fill="${p.ink}"/>`;
      return { c2, c3: `<circle cx="42" cy="18.5" r="1.2" fill="#fffef8"/>` };
    },
    calamo_sello(p) {
      const c2 = `<path d="M21 43l21-24 4 3.5-21 24-5 1.5z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85" stroke-linejoin="round"/>` +
        `<path d="M23 42l19-21.5" stroke="${p.hi}" stroke-width="1.2" stroke-linecap="round"/>` +
        `<path d="M20 48l2.5-5 2.8 2.4z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<path d="M27 46q8-2.5 16 0" fill="none" stroke="${p.hi}" stroke-width="1.4" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="19.5" cy="48.5" r="1.3" fill="${p.hi}"/>` };
    },
    isla(p) {
      // Isla rocosa de Patmos en el mar
      const c2 = `<path d="M16 39q5-11 12-13l5-5 5 7q6 2 10 11z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85" stroke-linejoin="round"/>` +
        `<path d="M28 26l5-5 4 6-6 3z" fill="${p.bright}"/>` +
        `<circle cx="33" cy="23.5" r="2.2" fill="#fffef8" opacity=".9"/>` +
        `<path d="M14 41.5q9-2.8 18 0t18 0M18 45.5q7-2 14 0t14 0" fill="none" stroke="${p.hi}" stroke-width="1.4" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="33" cy="23.5" r="1.1" fill="#ffffff"/>` };
    },
    candado(p) {
      // Candado / cierre imperial del rollo
      const c2 = `<path d="M24 29v-5.5a8 8 0 0 1 16 0V29" fill="none" stroke="${p.ink}" stroke-width="4.4" stroke-linecap="round"/>` +
        `<path d="M24 29v-5.5a8 8 0 0 1 16 0V29" fill="none" stroke="${p.rimHi}" stroke-width="2.6" stroke-linecap="round"/>` +
        `<path d="M20 29h24v12c0 4-5 7-12 8-7-1-12-4-12-8z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".95"/>` +
        `<path d="M22.5 31.5h19v8.5c0 2.6-3.8 4.8-9.5 5.6-5.7-.8-9.5-3-9.5-5.6z" fill="${p.bright}" opacity=".82"/>` +
        `<circle cx="32" cy="36.5" r="2.6" fill="${p.deep}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<path d="M31 38.5h2l.8 4h-3.6z" fill="${p.deep}"/>`;
      return { c2, c3: `<path d="M25.5 23.5a6.5 6.5 0 0 1 6.5-6.5" fill="none" stroke="#fffef8" stroke-width="1.2" stroke-linecap="round"/><circle cx="24" cy="33" r="1" fill="#fffef8"/>` };
    },
    columna(p) {
      // Columna jónica de Atenas / Areópago
      const c2 = `<rect x="21" y="44" width="22" height="3.6" rx="1" fill="${p.mid}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<rect x="25.5" y="23" width="13" height="21" fill="${p.bright}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<path d="M28.5 24v19M32 24v19M35.5 24v19" stroke="${p.dark}" stroke-width="1" opacity=".68"/>` +
        // Capitel con volutas jónicas
        `<rect x="22" y="19" width="20" height="4.2" rx="1.5" fill="${p.hi}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<circle cx="22.5" cy="22" r="2.7" fill="${p.bright}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<circle cx="41.5" cy="22" r="2.7" fill="${p.bright}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<circle cx="22.5" cy="22" r="1" fill="${p.dark}"/><circle cx="41.5" cy="22" r="1" fill="${p.dark}"/>`;
      return { c2, c3: `<path d="M27 24v18" stroke="#fffef8" stroke-width=".9" opacity=".65"/>` };
    },
    rio(p) {
      // Ribera serena de Filipos
      const c2 = `<path d="M16 44c2-8 14-8 16-14s-4-9 6-13h8c-9 5-4 10-7 15s-12 7-13 14z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<path d="M21 44c3-7 12-7 14-13 2-5-2-9 5-13" fill="none" stroke="#fffef8" stroke-width="1.3" stroke-linecap="round" opacity=".82"/>` +
        `<path d="M16 27q5-3 9 0M40 38q4-2.5 8 0" fill="none" stroke="${p.mid}" stroke-width="1.8" stroke-linecap="round"/>` +
        `<path d="M20 35l-2-5M22 36l1-4M43 29l2-5" stroke="${p.mid}" stroke-width="1.2" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="38" cy="21" r="1.1" fill="#fffef8"/>` };
    },

    // --- 4. CÓDICES, ROLLOS Y HERRAMIENTAS DE ESCRIBA ---
    codice_gemas(p, ctx) {
      const colores = ["#5f9f72", "#3f72d8", "#93a9c2", "#22a876", "#c2643f", "#cc452f", "#c3c23c", "#4db9ae", "#e4a92f", "#86d070", "#e57b3d", "#9663d0"];
      let emb = "";
      for (let i = 0; i < 12; i++) {
        const col = i % 3, row = (i / 3) | 0;
        const x = 27 + col * 6.2, y = 21 + row * 7.2;
        emb += `<rect x="${num(x - 1.9)}" y="${num(y - 1.9)}" width="3.8" height="3.8" rx=".9" fill="${colores[i]}" stroke="${p.hi}" stroke-width=".45"/>`;
      }
      return codiceBase(p, ctx, emb, `<circle cx="27" cy="21" r=".7" fill="#fffef8"/><circle cx="39.4" cy="42.6" r=".7" fill="#fffef8"/>`);
    },
    vasija(p, ctx) {
      const emb = `<path d="M29 21.5h8l-1 3.5c4 2.5 5.2 6.5 4.2 11.8-.8 4-3 6.2-7.2 6.2s-6.4-2.2-7.2-6.2c-1-5.3.2-9.3 4.2-11.8z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<path d="M28 20.5h10" stroke="${p.bright}" stroke-width="1.8" stroke-linecap="round"/>` +
        `<circle cx="33" cy="33" r="4.5" fill="#ffe89c" opacity=".42"/>` +
        `<path d="M33 26.5l-2.5 5 3.5 2-2 5.8" fill="none" stroke="#fff9d6" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
      return codiceBase(p, ctx, emb, `<circle cx="33" cy="33" r="1.5" fill="#ffffff"/>`);
    },
    calamo(p, ctx) {
      const emb = `<path d="M25 22h16M25 26.5h13M25 31h15" stroke="${p.bright}" stroke-opacity=".55" stroke-width="1" stroke-linecap="round"/>` +
        `<path d="M27 42l12-16 3 2.2-12 16-3.5 1z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<rect x="35" y="37" width="7" height="7" rx="1.5" fill="${p.dark}" stroke="${p.hi}" stroke-width=".7"/>` +
        `<ellipse cx="38.5" cy="37.2" rx="2.6" ry="1" fill="${p.ink}"/>`;
      return codiceBase(p, ctx, emb);
    },
    hoja(p, ctx) {
      if (ctx.ranura === "codice") {
        const c1 = `<path d="M18 12h25l5 5v35H18z" fill="${p.dark}" stroke="${p.ink}" stroke-width=".9"/>` +
          `<path d="M19.5 13.5h22.5l4.5 4.5v32.5H19.5z" fill="${p.bright}" stroke="${p.mid}" stroke-width=".6"/>` +
          `<path d="M42 13.5v4.5h4.5z" fill="${p.mid}"/>` +
          `<path d="M22 18h21M22 23h21M22 28h21" stroke="${p.mid}" stroke-opacity=".22" stroke-width=".6"/>`;
        const c2 = `<path d="M23 22h14M23 27h17M23 32h15M23 37h12" stroke="${p.ink}" stroke-width="1.35" stroke-linecap="round" opacity=".82"/>` +
          `<path d="M36 45l8-11 2.2 1.6-8 11-2.5.8z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".7"/>`;
        return { c1, c2, c3: `<circle cx="44" cy="35" r="1" fill="#fffef8"/>`, reemplazaMarco: true };
      }
      const c2 = `<path d="M32 47c-10-2-15-9-14-18 1-8 8-13 14-14 6 1 13 6 14 14 1 9-4 16-14 18z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M32 16c5 1 10.5 5 11.5 12 .8 7-3 13-11.5 15z" fill="${p.bright}" opacity=".55"/>` +
        `<path d="M32 49V20M32 39l-7-5M32 33l-7-5M32 27l-5-4M32 39l7-5M32 33l7-5M32 27l5-4" fill="none" stroke="${p.hi}" stroke-width="1.15" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="37" cy="26" r="1.2" fill="#fffef8" opacity=".85"/>` };
    },
    pergamino(p, ctx) {
      const { u, tier } = ctx;
      const c0 = tier >= 4 ? `<circle cx="32" cy="32" r="28" fill="url(#${u}g)" opacity=".38"/>` : "";
      const c1 = `<rect x="11" y="21" width="42" height="11.5" rx="5.5" fill="${p.dark}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<rect x="13" y="13" width="38" height="11.5" rx="5.5" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<rect x="12" y="34" width="40" height="13" rx="6" fill="${p.bright}" stroke="${p.ink}" stroke-width=".95"/>` +
        `<ellipse cx="46.5" cy="40.5" rx="3.4" ry="5.8" fill="${p.dark}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<ellipse cx="46.5" cy="40.5" rx="1.4" ry="2.6" fill="${p.ink}"/>`;
      const c2 = `<path d="M18 38.5h21M18 42.5h17" stroke="${p.dark}" stroke-width="1" opacity=".68" stroke-linecap="round"/>` +
        `<rect x="28.5" y="12.5" width="7" height="35" rx="2" fill="${p.rim}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<circle cx="32" cy="30.5" r="3.8" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".75"/>`;
      return { c0, c1, c2, c3: `<circle cx="31" cy="29.4" r="1.2" fill="#fffef8"/>`, reemplazaMarco: true };
    },
    rollo(p, ctx) {
      const { u, tier } = ctx;
      const c0 = tier >= 4 ? `<circle cx="32" cy="32" r="27" fill="url(#${u}g)" opacity=".36"/>` : "";
      const c1 = `<rect x="16" y="17" width="32" height="30" rx="2" fill="${p.bright}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<rect x="12" y="13" width="6.5" height="38" rx="3.2" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<rect x="45.5" y="13" width="6.5" height="38" rx="3.2" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<circle cx="15.2" cy="12" r="2.4" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".7"/><circle cx="15.2" cy="52" r="2.4" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".7"/>` +
        `<circle cx="48.8" cy="12" r="2.4" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".7"/><circle cx="48.8" cy="52" r="2.4" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".7"/>`;
      const c2 = `<path d="M22 23h20M22 27.5h18M22 32h20M22 36.5h15M22 41h19" stroke="${p.dark}" stroke-width="1.3" stroke-linecap="round"/>`;
      const c3 = `<path d="M14.2 16v32M47.8 16v32" stroke="#fffef8" stroke-opacity=".55" stroke-width="1" stroke-linecap="round"/>`;
      return { c0, c1, c2, c3, reemplazaMarco: true };
    },
    rollo_sellos(p, ctx) {
      const { u } = ctx;
      const c0 = `<circle cx="32" cy="32" r="28" fill="url(#${u}g)" opacity=".58"/>`;
      const c1 = `<rect x="15" y="18" width="34" height="28" rx="2.6" fill="#f7e7c2" stroke="${p.ink}" stroke-width=".95"/>` +
        `<path d="M19 23h26M19 26.8h22M19 41h26" stroke="#b08b4a" stroke-width="1" stroke-linecap="round" opacity=".82"/>` +
        `<rect x="11" y="14" width="42" height="6" rx="3" fill="url(#${u}r)" stroke="${p.ink}" stroke-width=".9"/>` +
        `<rect x="11" y="44" width="42" height="6" rx="3" fill="url(#${u}r)" stroke="${p.ink}" stroke-width=".9"/>`;
      let c2 = "";
      for (const x of [20, 26, 32, 38, 44]) {
        c2 += `<circle cx="${x}" cy="31.5" r="2.3" fill="${p.mid}" stroke="${p.ink}" stroke-width=".65"/><circle cx="${x - 0.6}" cy="30.8" r=".65" fill="#ffd9d4"/>`;
      }
      for (const x of [26, 38]) {
        c2 += `<circle cx="${x}" cy="37.2" r="2.1" fill="${p.mid}" stroke="${p.ink}" stroke-width=".65"/><circle cx="${x - 0.5}" cy="36.6" r=".6" fill="#ffd9d4"/>`;
      }
      const c3 = `<circle cx="13.5" cy="17" r="1.4" fill="#fffef6"/><circle cx="50.5" cy="17" r="1.4" fill="#fffef6"/><circle cx="13.5" cy="47" r="1.4" fill="#fffef6"/><circle cx="50.5" cy="47" r="1.4" fill="#fffef6"/>`;
      return { c0, c1, c2, c3, reemplazaMarco: true };
    },
    carta(p, ctx) {
      const emb = `<path d="M25 21h16M25 25.5h16M25 42h14" stroke="${p.bright}" stroke-opacity=".65" stroke-width="1" stroke-linecap="round"/>` +
        `<path d="M33 38.5c-4.5-3-7-5.5-7-8.4a3.8 3.8 0 0 1 7-2 3.8 3.8 0 0 1 7 2c0 2.9-2.5 5.4-7 8.4z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<circle cx="31.2" cy="29.8" r="1.1" fill="#fffef8" opacity=".85"/>`;
      return codiceBase(p, ctx, emb);
    },
    tablas(p, ctx) {
      const { u, tier } = ctx;
      const c0 = tier >= 3 ? `<circle cx="32" cy="32" r="26" fill="url(#${u}g)" opacity=".32"/>` : "";
      const c1 = `<path d="M13 24a9 9 0 0 1 18 0v24H13z" fill="url(#${u}m)" stroke="${p.ink}" stroke-width=".95"/>` +
        `<path d="M33 24a9 9 0 0 1 18 0v24H33z" fill="url(#${u}m)" stroke="${p.ink}" stroke-width=".95"/>` +
        `<path d="M15.5 24.5a6.5 6.5 0 0 1 13 0v21h-13zM35.5 24.5a6.5 6.5 0 0 1 13 0v21h-13z" fill="${p.deep}" fill-opacity=".42" stroke="${p.hi}" stroke-width=".65"/>`;
      const c2 = `<path d="M18 27h8M18 32h8M18 37h7M18 42h8M38 27h8M38 32h8M38 37h7M38 42h8" stroke="${p.hi}" stroke-width="1.35" stroke-linecap="round"/>`;
      const c3 = `<path d="M17 20a6 6 0 0 1 8-2M37 20a6 6 0 0 1 8-2" fill="none" stroke="#fffef8" stroke-width="1.1" stroke-linecap="round" opacity=".78"/>`;
      return { c0, c1, c2, c3, reemplazaMarco: true };
    },
    folio(p, ctx) {
      const emb = `<rect x="25" y="19" width="7" height="7" rx="1.2" fill="${p.bright}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<path d="M34 21h7M34 24.5h7M25 30h16M27 34.5h14M25 39h16M27 43.5h12" stroke="${p.hi}" stroke-width="1.2" stroke-linecap="round"/>`;
      return codiceBase(p, ctx, emb);
    },
    rollo_doble(p, ctx) {
      const c1 = `<rect x="11" y="15.5" width="36" height="15" rx="7" fill="${p.mid}" stroke="${p.ink}" stroke-width=".95"/>` +
        `<ellipse cx="42" cy="23" rx="3.6" ry="6.8" fill="${p.deep}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<rect x="17" y="33.5" width="36" height="15" rx="7" fill="${p.bright}" stroke="${p.ink}" stroke-width=".95"/>` +
        `<ellipse cx="22" cy="41" rx="3.6" ry="6.8" fill="${p.deep}" stroke="${p.ink}" stroke-width=".75"/>`;
      const c2 = `<rect x="24.5" y="15" width="5.2" height="16" rx="1.4" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".65"/>` +
        `<rect x="34.5" y="33" width="5.2" height="16" rx="1.4" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".65"/>`;
      return { c1, c2, c3: `<path d="M16 19h18M28 37h18" stroke="#fffef8" stroke-width="1.1" opacity=".62" stroke-linecap="round"/>`, reemplazaMarco: true };
    },
    herbario(p, ctx) {
      const emb = `<path d="M33 44V22" stroke="${p.hi}" stroke-width="1.4" stroke-linecap="round"/>` +
        `<path d="M33 28c-5-2-7-6-4-9 3 1 5 4 4 9zM33 34c5-2 7-6 4-9-3 1-5 4-4 9zM33 38c-5-1-7-4-5-7 3 .5 5 3 5 7z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<circle cx="33" cy="20.5" r="2" fill="#ffe694"/>`;
      return codiceBase(p, ctx, emb);
    },
    calendario(p, ctx) {
      // Ciclo de siembra y siega (luna creciente, surcos y espiga curva; cero cruz ni sol con rayos)
      const emb = `<circle cx="33" cy="32" r="9.2" fill="none" stroke="${p.bright}" stroke-width="1.35"/>` +
        `<path d="M27.5 34.5q5.5-3 11 0M28.5 37.5q4.5-2.2 9 0" fill="none" stroke="${p.mid}" stroke-width="1.3" stroke-linecap="round"/>` +
        `<path d="M34 33c1.5-4 1.5-7 0-9.5-1.5 2.5-1.5 5.5 0 9.5z" fill="${p.hi}"/>` +
        `<path d="M29.5 28.5a4 4 0 0 1 1.5-5.5 3.4 3.4 0 0 0 0 5.5z" fill="#fffef8" opacity=".88"/>`;
      return codiceBase(p, ctx, emb);
    },
    bitacora(p, ctx) {
      const emb = `<path d="M25.5 36q7.5 4.5 15 0l-2-5h-11z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<path d="M33 31v-9l6.5 6.5H33" fill="${p.hi}" stroke="${p.ink}" stroke-width=".7"/>` +
        `<path d="M25 40.5q4-2 8 0t8 0" fill="none" stroke="${p.hi}" stroke-width="1.3" stroke-linecap="round"/>`;
      return codiceBase(p, ctx, emb);
    },
    mapa_codice(p, ctx) {
      const emb = `<path d="M25 41c2-8 7-11 11-16s5-4 6-4" fill="none" stroke="${p.hi}" stroke-width="1.2" stroke-dasharray="2.2 1.6"/>` +
        `<path d="M25 27c5 3 9 2 15 9" fill="none" stroke="${p.bright}" stroke-width="1.1" stroke-dasharray="2 1.6"/>` +
        `<circle cx="25.5" cy="40.5" r="2" fill="#fffef8" stroke="${p.ink}" stroke-width=".5"/>` +
        `<circle cx="35.5" cy="25.5" r="2.2" fill="${p.hi}" stroke="${p.ink}" stroke-width=".5"/>` +
        `<circle cx="40.5" cy="36" r="1.8" fill="${p.bright}"/>` +
        `<circle cx="26" cy="27" r="1.6" fill="${p.bright}"/>`;
      return codiceBase(p, ctx, emb, `<circle cx="35.5" cy="25.5" r="1" fill="#ffffff"/>`);
    },

    // --- Herramientas del escriba (reliquias) ---
    lampara(p) {
      const c2 = `<path d="M19 36c0-5.5 5-8 12-8h7c4 0 7 2 8 5.5-2 4.5-7 7.5-15 7.5-7.5 0-12-1.5-12-5z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M19.5 34.5c-3 0-4.5-3.5-2-5.5 1.8-1.4 4.2 0 4.5 2" fill="none" stroke="${p.bright}" stroke-width="2" stroke-linecap="round"/>` +
        `<ellipse cx="29" cy="32.5" rx="6.5" ry="2.6" fill="${p.bright}" stroke="${p.dark}" stroke-width=".7"/>` +
        `<ellipse cx="29" cy="32.5" rx="2.6" ry="1.1" fill="${p.deep}"/>` +
        `<path d="M44 31c-3-3.5-2.5-8 0-12 2.5 4 3 8.5 0 12z" fill="#ff9436" stroke="${p.ink}" stroke-width=".5"/>` +
        `<path d="M44 30c-1.5-2-1.2-5 0-7.5 1.2 2.5 1.5 5.5 0 7.5z" fill="#fff8d6"/>`;
      return { c2, c3: `<circle cx="44" cy="25" r="1.2" fill="#ffffff"/>` };
    },
    tintero(p) {
      const c2 = `<rect x="22" y="27" width="20" height="17" rx="3" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M20 44h24v3H20z" fill="${p.dark}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<path d="M23 33h18M23 39h18" stroke="${p.bright}" stroke-opacity=".5" stroke-width=".9"/>` +
        `<rect x="25" y="23" width="14" height="4.5" rx="1.4" fill="${p.bright}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<path d="M25 23l-4-6 12-2 2 5" fill="${p.mid}" stroke="${p.ink}" stroke-width=".8" stroke-linejoin="round"/>` +
        `<ellipse cx="32" cy="24.2" rx="4.5" ry="1.3" fill="#0d0d12"/>`;
      return { c2, c3: `<path d="M26 29v13" stroke="#fffef8" stroke-width="1.3" stroke-opacity=".55" stroke-linecap="round"/>` };
    },
    cuchilla(p) {
      const c2 = `<path d="M18 45l14-14 4 4-14 13a3 3 0 0 1-4-3z" fill="${p.dark}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M31 31l3-3 4 4-3 3z" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".7"/>` +
        `<path d="M34 28l11-11c3 2.5 2 8-3 12l-4 3z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".9" stroke-linejoin="round"/>` +
        `<path d="M36 27l8.5-8.5" stroke="#fffef8" stroke-width="1.4" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="44" cy="19" r="1.2" fill="#fffef8"/>` };
    },
    regla(p) {
      // Regla graduada de bronce y punzón paralelos sobre pautado de columnas (cero cruz/X)
      const c2 = `<path d="M19 20h26M19 26h26M19 38h26M19 44h26" stroke="${p.bright}" stroke-opacity=".32" stroke-width=".8" stroke-dasharray="2 2"/>` +
        `<path d="M17 41l22-22 5.5 5.5-22 22z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M21 38l2.6 2.6M25 34l2.6 2.6M29 30l2.6 2.6M33 26l2.6 2.6M37 22l2.6 2.6" stroke="${p.ink}" stroke-width=".95"/>` +
        `<path d="M29 46l16-16 2.4 2.4-16 16-3.8 1.4z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".8" stroke-linejoin="round"/>`;
      return { c2, c3: `<path d="M19 40l20-20" stroke="#fffef8" stroke-width="1" opacity=".68"/>` };
    },
    estuche(p) {
      // Capsa cilíndrica de cuero con 3 rollos asomando
      const c2 = `<circle cx="26" cy="22" r="3.4" fill="#f2e4c4" stroke="${p.ink}" stroke-width=".75"/>` +
        `<circle cx="32" cy="20.5" r="3.4" fill="#fff3d6" stroke="${p.ink}" stroke-width=".75"/>` +
        `<circle cx="38" cy="22" r="3.4" fill="#f2e4c4" stroke="${p.ink}" stroke-width=".75"/>` +
        `<rect x="21" y="23" width="22" height="24" rx="3" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M21 29h22M21 41h22" stroke="${p.bright}" stroke-width="2" opacity=".82"/>` +
        `<rect x="29.5" y="27.5" width="5" height="15" rx="1.2" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".7"/>`;
      return { c2, c3: `<path d="M24 26v18" stroke="#fffef8" stroke-opacity=".42" stroke-width="1.2" stroke-linecap="round"/>` };
    },
    tablilla(p) {
      // Tablilla de cera de Zacarías con estilo
      const c2 = `<rect x="18" y="18" width="28" height="24" rx="2.5" fill="${p.mid}" stroke="${p.ink}" stroke-width=".95"/>` +
        `<rect x="21.5" y="21.5" width="21" height="17" rx="1" fill="${p.bright}" stroke="${p.dark}" stroke-width=".8"/>` +
        `<path d="M24.5 26h15M24.5 30h12M24.5 34h14" stroke="${p.dark}" stroke-width="1.2" stroke-linecap="round"/>` +
        `<path d="M18 46h28l-3 2H21z" fill="${p.hi}" stroke="${p.ink}" stroke-width=".7"/>`;
      return { c2, c3: `<circle cx="44" cy="46.5" r="1.1" fill="#fffef8"/>` };
    },
    esponja(p) {
      const c2 = `<path d="M20 36c-3-6 1-14 7-16 4-3 11-2 15 2 5 4 6 12 2 18-4 5-14 6-20 3-3-1-4-4-4-7z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M23 34c-2-5 1-11 6-12 4-2 9-1 12 2" fill="none" stroke="${p.bright}" stroke-width="2" stroke-linecap="round" opacity=".7"/>` +
        `<circle cx="27" cy="28" r="2.2" fill="${p.dark}"/><circle cx="35" cy="26" r="1.8" fill="${p.dark}"/>` +
        `<circle cx="31" cy="34" r="2.5" fill="${p.dark}"/><circle cx="39" cy="33" r="1.9" fill="${p.dark}"/>` +
        `<circle cx="25" cy="37" r="1.7" fill="${p.dark}"/><circle cx="36" cy="39" r="1.5" fill="${p.dark}"/>`;
      return { c2, c3: `<circle cx="43" cy="43" r="1.6" fill="#bdeeff" stroke="${p.ink}" stroke-width=".4"/>` };
    },
    lente(p) {
      const c2 = `<path d="M38 38l9 9" stroke="${p.ink}" stroke-width="4.2" stroke-linecap="round"/>` +
        `<path d="M38 38l9 9" stroke="${p.rim}" stroke-width="2.5" stroke-linecap="round"/>` +
        `<circle cx="29" cy="29" r="11.5" fill="${p.dark}" stroke="${p.ink}" stroke-width="1"/>` +
        `<circle cx="29" cy="29" r="9.6" fill="${p.mid}" opacity=".68"/>` +
        `<circle cx="29" cy="29" r="11.2" fill="none" stroke="${p.rimHi}" stroke-width="2"/>` +
        `<path d="M23 25a7.5 7.5 0 0 1 9-3" fill="none" stroke="#fffef8" stroke-width="1.8" stroke-linecap="round"/>`;
      return { c2, c3: `<path d="M24 33l10-10" stroke="#fffef8" stroke-width="1.4" stroke-opacity=".75" stroke-linecap="round"/>` };
    },
    anillo(p) {
      const c2 = `<ellipse cx="32" cy="36" rx="12" ry="10.5" fill="none" stroke="${p.ink}" stroke-width="4.6"/>` +
        `<ellipse cx="32" cy="36" rx="12" ry="10.5" fill="none" stroke="${p.rimHi}" stroke-width="3"/>` +
        `<ellipse cx="32" cy="24" rx="7.2" ry="5.4" fill="${p.rim}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<ellipse cx="32" cy="24" rx="5.4" ry="3.8" fill="${p.mid}" stroke="${p.hi}" stroke-width=".6"/>` +
        `<ellipse cx="30.5" cy="22.8" rx="2.2" ry="1.2" fill="${p.bright}"/>`;
      return { c2, c3: `<circle cx="30" cy="22.5" r="1" fill="#fffef8"/>` };
    },
    fragmento(p) {
      // Fragmento de papiro temprano (inspirado en P52, borde rasgado orgánico y unciales)
      const c2 = `<path d="M20 18l8-2 5 2 9-1.5 3 8-2 6 2 8-4 8-8-1.5-6 2.5-7-3 1.5-8-2.5-7z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".95" stroke-linejoin="round"/>` +
        `<path d="M22 20l6-1.5 5 1.5 7-1 2 6.5-1.5 5.5 1.5 6.5-3 6-7-1-5 1.8-5-2 1-6.5-2-6z" fill="${p.bright}" opacity=".82"/>` +
        // Fibras sutiles del papiro + 4 líneas de escritura uncial
        `<path d="M23 24.5h17M24 29h15M23 33.5h16M25 38h13" stroke="${p.ink}" stroke-width="1.25" stroke-linecap="round" stroke-dasharray="3.5 1.6 5 1.4" opacity=".82"/>`;
      return { c2, c3: `<circle cx="39" cy="21" r="1.2" fill="#fffef8" opacity=".85"/>` };
    },

    // --- 5. MANTOS (18 motivos propios sobre manto esculpido) ---
    pliegues(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M24 16L20 51M29 16L27 52M35 16L37 52M40 16L44 51" stroke="${p.hi}" stroke-opacity=".55" stroke-width="1.25" stroke-linecap="round"/>` +
          `<path d="M16 49.5Q32 54.5 48 49.5" fill="none" stroke="${p.bright}" stroke-width="1.4" stroke-linecap="round"/>`,
      });
    },
    tunica(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M24 14Q32 18 40 14" fill="none" stroke="${p.rim}" stroke-width="1.6"/>` +
          `<path d="M16.5 50Q32 55 47.5 50" fill="none" stroke="${p.dark}" stroke-width="1.1" stroke-dasharray="2 1.8"/>`,
      });
    },
    orla(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M14.5 50.5Q32 56.2 49.5 50.5" fill="none" stroke="#f0c45c" stroke-width="2.6" stroke-linecap="round"/>` +
          `<path d="M15.8 47.5Q32 52.6 48.2 47.5" fill="none" stroke="#fff4cf" stroke-width="1" stroke-dasharray="2.4 2" stroke-linecap="round"/>` +
          `<path d="M23 14Q32 18.5 41 14" fill="none" stroke="#f0c45c" stroke-width="1.6"/>`,
        broche: `<polygon points="32,10 36.5,14.5 32,19 27.5,14.5" fill="#f5cc64" stroke="${p.ink}" stroke-width=".85"/><circle cx="32" cy="14.5" r="1.8" fill="${p.bright}"/>`,
      });
    },
    bordado(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M22 36l5-4 5 4 5-4 5 4M20 43l6-4.5 6 4.5 6-4.5 6 4.5" fill="none" stroke="${p.bright}" stroke-width="1.3" stroke-linejoin="round"/>` +
          `<path d="M15.5 50.2Q32 55.5 48.5 50.2" fill="none" stroke="#f2cc6b" stroke-width="2.2" stroke-linecap="round"/>` +
          `<circle cx="27" cy="36" r="1" fill="#fffef6"/><circle cx="37" cy="36" r="1" fill="#fffef6"/><circle cx="32" cy="43" r="1.1" fill="#fffef6"/>`,
      });
    },
    cinta(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M18.5 33q13.5 3.5 27 0" fill="none" stroke="${p.ink}" stroke-width="4.2" stroke-linecap="round"/>` +
          `<path d="M18.5 33q13.5 3.5 27 0" fill="none" stroke="${p.bright}" stroke-width="2.6" stroke-linecap="round"/>` +
          `<path d="M32 34.5l-3.5 10M32 34.5l4 10" stroke="${p.bright}" stroke-width="2.1" stroke-linecap="round"/>` +
          `<circle cx="32" cy="34.5" r="2.6" fill="${p.hi}" stroke="${p.ink}" stroke-width=".7"/>`,
      });
    },
    armadura(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M18 17q7-5 14-3 7-2 14 3l3 10q-17 5-34 0z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".9"/>` +
          `<path d="M20 22q12 3.5 24 0M21 26q11 3 22 0" fill="none" stroke="${p.dark}" stroke-width="1.1"/>` +
          `<path d="M32 15v13" stroke="${p.hi}" stroke-width="1.3"/>`,
        broche: `<polygon points="32,11 36,15 32,19 28,15" fill="#fff6d2" stroke="${p.ink}" stroke-width=".8"/>`,
      });
    },
    halo_manto(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M16 20a18 14 0 0 1 32 0" fill="none" stroke="#fffef6" stroke-width="1.5" opacity=".82"/>` +
          `<path d="M22 25q10 3 20 0M19 36q13 4 26 0M16 48q16 5 32 0" fill="none" stroke="${p.hi}" stroke-width="1.2" opacity=".8"/>` +
          `<path d="M32 16v36" stroke="#fffef6" stroke-opacity=".55" stroke-width="1.2"/>`,
        broche: `<circle cx="32" cy="14" r="4" fill="#fffef8" stroke="${p.rim}" stroke-width="1"/><circle cx="32" cy="14" r="2" fill="${p.mid}"/>`,
        c3: `<circle cx="24" cy="24" r="1.2" fill="#fffef8"/><circle cx="40" cy="24" r="1.2" fill="#fffef8"/><circle cx="32" cy="40" r="1.3" fill="${p.hi}"/>`,
      });
    },
    tunica_sobria(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M25.5 14v38M38.5 14v38" stroke="${p.bright}" stroke-width="2" opacity=".75"/>` +
          `<path d="M25.5 14v38M38.5 14v38" stroke="${p.ink}" stroke-width=".55" opacity=".5"/>`,
      });
    },
    capa(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M19 14q13-3.5 26 0l5 16q-18 5.5-36 0z" fill="${p.dark}" stroke="${p.ink}" stroke-width=".85"/>` +
          `<path d="M15 29q17 5 34 0" fill="none" stroke="${p.bright}" stroke-width="1.5" stroke-linecap="round"/>`,
      });
    },
    manto_tinta(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M24 14l5 15h6l5-15" fill="${p.bright}" fill-opacity=".28" stroke="${p.bright}" stroke-width="1.1"/>` +
          `<path d="M16 49q16 4.8 32 0" fill="none" stroke="${p.hi}" stroke-width="1.3" stroke-dasharray="3 2"/>`,
      });
    },
    morral(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M22 14l21 26" stroke="${p.ink}" stroke-width="3.4" stroke-linecap="round"/>` +
          `<path d="M22 14l21 26" stroke="${p.bright}" stroke-width="2" stroke-linecap="round"/>` +
          `<path d="M35 37h11v9a5.5 5.5 0 0 1-11 0z" fill="${p.dark}" stroke="${p.ink}" stroke-width=".9"/>` +
          `<path d="M35 37q5.5 4 11 0" fill="${p.bright}" stroke="${p.ink}" stroke-width=".7"/>`,
      });
    },
    mandil(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M21 31h22l2 19q-13 3.5-26 0z" fill="${p.bright}" fill-opacity=".78" stroke="${p.ink}" stroke-width=".85"/>` +
          `<path d="M18 31q14 2.5 28 0" fill="none" stroke="${p.hi}" stroke-width="2" stroke-linecap="round"/>` +
          `<rect x="27" y="38" width="10" height="7" rx="1.5" fill="${p.mid}" stroke="${p.ink}" stroke-width=".65"/>`,
      });
    },
    capa_lana(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M20 15c2 3 5 3 6 0 2 3 5 3 6 0 2 3 5 3 6 0 2 3 5 3 6 0" fill="none" stroke="${p.hi}" stroke-width="2.8" stroke-linecap="round"/>` +
          `<path d="M15 49c3 2.5 6 2.5 8.5 0 3 2.5 6 2.5 8.5 0 3 2.5 6 2.5 8.5 0 3 2.5 6 2.5 8.5 0" fill="none" stroke="${p.hi}" stroke-width="2.2" stroke-linecap="round"/>`,
      });
    },
    flor(p, ctx) {
      const fl = (x, y, s) => `<circle cx="${x}" cy="${num(y - s)}" r="${s}" fill="${p.hi}"/><circle cx="${num(x + s)}" cy="${y}" r="${s}" fill="${p.hi}"/><circle cx="${num(x + s * 0.6)}" cy="${num(y + s)}" r="${s}" fill="${p.hi}"/><circle cx="${num(x - s * 0.6)}" cy="${num(y + s)}" r="${s}" fill="${p.hi}"/><circle cx="${num(x - s)}" cy="${y}" r="${s}" fill="${p.hi}"/><circle cx="${x}" cy="${y}" r="${num(s * 0.7)}" fill="#e5b84b"/>`;
      return mantoBase(p, ctx, { c2: fl(32, 34, 2.2) + fl(23, 46, 1.5) + fl(41, 46, 1.5) });
    },
    capa_mar(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M21 15q11 4.5 22 0" fill="none" stroke="${p.bright}" stroke-width="2.4" stroke-linecap="round"/>` +
          `<path d="M15 48q4-2.5 8.5 0t8.5 0 8.5 0 8.5 0" fill="none" stroke="${p.bright}" stroke-width="1.6" stroke-linecap="round"/>`,
      });
    },
    abrigo(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M22 12c2-4.5 18-4.5 20 0l-3 6q-7 3-14 0z" fill="${p.dark}" stroke="${p.ink}" stroke-width=".85"/>` +
          `<path d="M32 18v34" stroke="${p.bright}" stroke-width="1.4" stroke-dasharray="2.5 2"/>`,
      });
    },
    capa_viaje(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M14 48q9-5 18-1t18-3" fill="none" stroke="${p.hi}" stroke-width="1.8" stroke-linecap="round"/>` +
          `<path d="M23 15l18 24" stroke="${p.bright}" stroke-width="1.8" stroke-linecap="round"/>`,
      });
    },
    manto_mar(p, ctx) {
      return mantoBase(p, ctx, {
        c2: `<path d="M15 47q4.2-3 8.5 0t8.5 0 8.5 0 8.5 0" fill="none" stroke="${p.hi}" stroke-width="1.8" stroke-linecap="round"/>` +
          `<path d="M17 51q7.5 3 15 0t15 0" fill="none" stroke="#f0c869" stroke-width="1.5" stroke-linecap="round"/>`,
        broche: `<circle cx="32" cy="14" r="3.6" fill="#f0c45c" stroke="${p.ink}" stroke-width=".8"/><path d="M32 12v4M29.8 14.8a2.4 2.4 0 0 0 4.4 0" fill="none" stroke="${p.ink}" stroke-width=".9" stroke-linecap="round"/>`,
      });
    },

    // --- 6. CORONAS / LAUROS (11 motivos de guirnalda) ---
    hojas_oro(p, ctx) {
      return coronaHojas(p, ctx, { rx: 5.2, ry: 2.2, v1: p.dark, v2: p.mid, v3: p.hi, fruto: "perla", top: `<circle cx="32" cy="14" r="2.6" fill="#fffef6" stroke="${p.mid}" stroke-width=".8"/>` });
    },
    olivo(p, ctx) {
      if (ctx.ranura === "reliquia") {
        // Reliquia de la raíz grasa del olivo (ROM 11:17)
        const c2 = `<path d="M32 34c-3 5-8 8-12 12M32 34c0 6-2 10-3 14M32 34c4 5 9 8 12 12" fill="none" stroke="${p.dark}" stroke-width="2.4" stroke-linecap="round"/>` +
          `<path d="M30 35c-1-6 1-11 2-17" fill="none" stroke="${p.mid}" stroke-width="2.8" stroke-linecap="round"/>` +
          `<ellipse cx="25" cy="24" rx="5.2" ry="2.2" transform="rotate(-30 25 24)" fill="${p.bright}" stroke="${p.ink}" stroke-width=".6"/>` +
          `<ellipse cx="39" cy="23" rx="5.2" ry="2.2" transform="rotate(28 39 23)" fill="${p.bright}" stroke="${p.ink}" stroke-width=".6"/>` +
          `<ellipse cx="32" cy="17.5" rx="2.4" ry="4.5" fill="${p.hi}" stroke="${p.ink}" stroke-width=".55"/>` +
          `<circle cx="28" cy="29.5" r="2.3" fill="${p.deep}" stroke="${p.bright}" stroke-width=".5"/><circle cx="37" cy="29" r="2.2" fill="${p.deep}" stroke="${p.bright}" stroke-width=".5"/>`;
        return { c2, c3: `<circle cx="27.3" cy="28.8" r=".7" fill="#fffef8"/>` };
      }
      return coronaHojas(p, ctx, { rx: 5, ry: 2.1, fruto: "oliva" });
    },
    filigrana(p, ctx) {
      return coronaHojas(p, ctx, {
        n: ctx.lod === 0 ? 6 : 8, rx: 5.5, ry: 2, v1: p.dark, v2: p.mid, v3: "#fff7d9", fruto: "perla",
        extra: `<path d="M22 44c-5-8-4-19 2-26M42 44c5-8 4-19-2-26" fill="none" stroke="#fff5d0" stroke-width="1" stroke-dasharray="2.5 2"/>` +
          `<circle cx="32" cy="13.5" r="3" fill="#fffef8" stroke="${p.mid}" stroke-width=".9"/>`,
      });
    },
    mirto(p, ctx) {
      return coronaHojas(p, ctx, { rx: 4.3, ry: 2.2, fruto: "flor" });
    },
    hojas(p, ctx) {
      return coronaHojas(p, ctx, { rx: 5.1, ry: 2.2 });
    },
    olivo_fino(p, ctx) {
      return coronaHojas(p, ctx, { rx: 5.5, ry: 1.75, fruto: "oliva" });
    },
    lauro_oro(p, ctx) {
      return coronaHojas(p, ctx, { rx: 5.4, ry: 2, v2: p.mid, v3: p.hi, fruto: "perla", extra: `<path d="M32 23v14" stroke="${p.hi}" stroke-width="1" stroke-dasharray="2 2" opacity=".6"/>` });
    },
    vid(p, ctx) {
      return coronaHojas(p, ctx, { rx: 4.6, ry: 3, fruto: "uva" });
    },
    palma(p, ctx) {
      if (ctx.ranura === "reliquia") {
        // Palma de Jerusalén (rama arqueada)
        let c2 = `<path d="M20 46C24 33 31 23 44 17" fill="none" stroke="${p.hi}" stroke-width="2" stroke-linecap="round"/>`;
        for (let i = 0; i < 6; i++) {
          const t = 0.16 + i * 0.14;
          const x = 20 + 24 * t, y = 46 - 29 * Math.pow(t, 0.85);
          c2 += `<path d="M${num(x)} ${num(y)}q-7-4-11-1" fill="none" stroke="${p.mid}" stroke-width="2.1" stroke-linecap="round"/>` +
            `<path d="M${num(x)} ${num(y)}q4 6 1 11" fill="none" stroke="${p.bright}" stroke-width="2" stroke-linecap="round"/>`;
        }
        return { c2, c3: `<circle cx="43" cy="18" r="1.3" fill="#fffef8"/>` };
      }
      return coronaHojas(p, ctx, { n: ctx.lod === 0 ? 6 : 8, rx: 7.4, ry: 1.5, ang: 38, fruto: "perla" });
    },
    lauro_ruta(p, ctx) {
      return coronaHojas(p, ctx, {
        rx: 5.2, ry: 2.1, fruto: "perla",
        extra: `<path d="M29 52l-5 7 4-1.5 3-5M35 52l5 7-4-1.5-3-5" fill="${p.bright}" stroke="${p.ink}" stroke-width=".65"/>`,
      });
    },
    hojas_puerto(p, ctx) {
      return coronaHojas(p, ctx, {
        rx: 4.8, ry: 2.2,
        broche: `<path d="M23 51q9 4 18 0M26 53.5q6-3 12 0" fill="none" stroke="${p.rimHi}" stroke-width="1.8" stroke-linecap="round"/>`,
      });
    },

    // --- 7. BOTÁNICA Y TIERRA ---
    sarmiento(p) {
      const c2 = `<path d="M18 25c6-5 16-5 24 0 3 2 5 1 6-2" fill="none" stroke="${p.dark}" stroke-width="2.6" stroke-linecap="round"/>` +
        // Hoja de vid lobulada
        `<path d="M24 24c-5-2-7 3-4 6-3 3 0 7 4 5 3 3 7 0 6-4 3-3 0-8-6-7z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".7"/>` +
        // Racimo colgante
        `<circle cx="36" cy="31" r="2.7" fill="${p.mid}" stroke="${p.ink}" stroke-width=".5"/><circle cx="41" cy="31" r="2.7" fill="${p.bright}" stroke="${p.ink}" stroke-width=".5"/>` +
        `<circle cx="38.5" cy="35.5" r="2.7" fill="${p.mid}" stroke="${p.ink}" stroke-width=".5"/><circle cx="34" cy="35.5" r="2.5" fill="${p.dark}" stroke="${p.ink}" stroke-width=".5"/>` +
        `<circle cx="36.5" cy="40" r="2.5" fill="${p.bright}" stroke="${p.ink}" stroke-width=".5"/>` +
        // Zarcillo espiral
        `<path d="M44 24c3 0 4 4 1 5s-4-2-2-3" fill="none" stroke="${p.hi}" stroke-width="1.1" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="40.3" cy="30.2" r=".85" fill="#fffef8"/>` };
    },
    semilla(p) {
      const c2 = `<path d="M22 40q10 7 20 0" fill="none" stroke="${p.mid}" stroke-width="2" stroke-linecap="round"/>` +
        `<circle cx="32" cy="38" r="4.4" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<circle cx="30.8" cy="36.8" r="1.4" fill="${p.hi}"/>` +
        // Brote vigoroso surgiendo del grano de mostaza
        `<path d="M32 34V20" stroke="${p.bright}" stroke-width="1.7" stroke-linecap="round"/>` +
        `<path d="M32 28c-6-1-9-5-7-9 4 1 7 4 7 9zM32 25c6-1 9-5 7-9-4 1-7 4-7 9z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".7"/>`;
      return { c2, c3: `<circle cx="32" cy="18" r="1.2" fill="#fffef8"/>` };
    },
    espiga(p) {
      let c2 = `<path d="M32 49V23" stroke="${p.hi}" stroke-width="1.5" stroke-linecap="round"/>` +
        `<path d="M29 21l-3-6M32 19v-5M35 21l3-6" stroke="${p.hi}" stroke-width="1" stroke-linecap="round"/>`;
      for (let i = 0; i < 4; i++) {
        const y = 24 + i * 5;
        c2 += `<ellipse cx="28.5" cy="${y}" rx="3.4" ry="1.9" transform="rotate(32 28.5 ${y})" fill="${p.mid}" stroke="${p.ink}" stroke-width=".55"/>` +
          `<ellipse cx="35.5" cy="${y}" rx="3.4" ry="1.9" transform="rotate(-32 35.5 ${y})" fill="${p.bright}" stroke="${p.ink}" stroke-width=".55"/>`;
      }
      return { c2, c3: `<circle cx="35.5" cy="23.5" r=".9" fill="#fffef8"/>` };
    },
    hoja_higuera(p) {
      const c2 = `<path d="M32 45c-6 0-12-4-13-10 3-1 4-3 2-6-3-3 1-8 5-6 1-5 5-8 6-8s5 3 6 8c4-2 8 3 5 6-2 3-1 5 2 6-1 6-7 10-13 10z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9" stroke-linejoin="round"/>` +
        `<path d="M32 48V20M32 37l-9-5M32 37l9-5M32 30l-6-5M32 30l6-5" fill="none" stroke="${p.hi}" stroke-width="1.2" stroke-linecap="round"/>` +
        `<circle cx="38" cy="44" r="2.8" fill="${p.bright}" stroke="${p.ink}" stroke-width=".6"/>`;
      return { c2, c3: `<circle cx="37.2" cy="43.2" r=".8" fill="#fffef8"/>` };
    },
    lirio(p) {
      const c2 = `<path d="M32 49V35" stroke="#5d8c4d" stroke-width="1.8" stroke-linecap="round"/>` +
        `<path d="M32 34c-9-1-14-6-13-11 6-1 11 3 13 11zM32 34c9-1 14-6 13-11-6-1-11 3-13 11z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<path d="M32 34c-6-6-7-14-1-18 5 4 5 12 1 18zM32 34c6-6 7-14 1-18-5 4-5 12-1 18z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<path d="M32 34c-3.5-8-2.5-15 0-19 2.5 4 3.5 11 0 19z" fill="#fffef8" stroke="${p.dark}" stroke-width=".55"/>` +
        `<path d="M32 33l-3-7M32 33v-8M32 33l3-7" stroke="#dfa636" stroke-width=".9" stroke-linecap="round"/>` +
        `<circle cx="29" cy="25.5" r="1.1" fill="#dfa636"/><circle cx="32" cy="24.5" r="1.1" fill="#dfa636"/><circle cx="35" cy="25.5" r="1.1" fill="#dfa636"/>`;
      return { c2, c3: `<circle cx="32" cy="18" r="1.2" fill="#ffffff"/>` };
    },
    nardo(p) {
      const c2 = `<path d="M24 44c0-4 2-6 4-7v-5h8v5c2 1 4 3 4 7 0 2.5-3.5 4-8 4s-8-1.5-8-4z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<rect x="27" y="29.5" width="10" height="2.6" rx="1" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".6"/>` +
        // Espiga aromática de nardo
        `<path d="M32 29V16" stroke="${p.hi}" stroke-width="1.4" stroke-linecap="round"/>` +
        `<ellipse cx="29" cy="22" rx="3" ry="1.6" transform="rotate(30 29 22)" fill="${p.mid}"/><ellipse cx="35" cy="22" rx="3" ry="1.6" transform="rotate(-30 35 22)" fill="${p.mid}"/>` +
        `<ellipse cx="30" cy="18" rx="2.4" ry="1.4" transform="rotate(24 30 18)" fill="${p.hi}"/><ellipse cx="34" cy="18" rx="2.4" ry="1.4" transform="rotate(-24 34 18)" fill="${p.hi}"/>`;
      return { c2, c3: `<path d="M22 24c0-3 2-4 2-7M42 25c0-3-2-4-2-7" fill="none" stroke="${p.hi}" stroke-width="1" stroke-linecap="round" opacity=".8"/>` };
    },
    resina(p) {
      const c2 = `<path d="M18 22q14-4 28 1" fill="none" stroke="${p.dark}" stroke-width="3" stroke-linecap="round"/>` +
        `<path d="M32 22c5 7 9 13 9 18a9 9 0 0 1-18 0c0-5 4-11 9-18z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M32 27c3.5 5 6 9 6 12.8a6 6 0 0 1-12 0c0-3.8 2.5-7.8 6-12.8z" fill="${p.bright}"/>` +
        `<ellipse cx="33" cy="42" rx="3.4" ry="2.2" fill="#ffe8a6" opacity=".75"/>`;
      return { c2, c3: `<path d="M27.5 37c.4-3.5 2-6.5 3.8-9.5" fill="none" stroke="#fffef8" stroke-width="1.4" stroke-linecap="round"/>` };
    },
    incienso(p) {
      const c2 = `<path d="M20 38h24c-1.5 6-5.5 9-12 9s-10.5-3-12-9z" fill="${p.rim}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<circle cx="27" cy="36.5" r="3" fill="${p.bright}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<circle cx="32.5" cy="35" r="3.4" fill="#fffef8" stroke="${p.ink}" stroke-width=".6"/>` +
        `<circle cx="37.5" cy="36.5" r="2.8" fill="${p.bright}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<path d="M27 30c-2-3 2-6 0-10M32.5 29c-2-4 2.5-7 0-12M38 30c-2-3 2-6 0-10" fill="none" stroke="${p.hi}" stroke-width="1.35" stroke-linecap="round" opacity=".82"/>`;
      return { c2, c3: `<circle cx="32.5" cy="17" r="1.2" fill="#fffef8" opacity=".85"/>` };
    },
    ramo(p) {
      const c2 = `<path d="M32 47L24 21M32 47V18M32 47l8-26" stroke="${p.mid}" stroke-width="1.7" stroke-linecap="round"/>` +
        `<circle cx="24" cy="21" r="2.5" fill="${p.bright}"/><circle cx="21.5" cy="26" r="2" fill="${p.hi}"/>` +
        `<circle cx="32" cy="18" r="2.8" fill="${p.hi}"/><circle cx="32" cy="24" r="2.2" fill="${p.bright}"/>` +
        `<circle cx="40" cy="21" r="2.5" fill="${p.bright}"/><circle cx="42.5" cy="26" r="2" fill="${p.hi}"/>` +
        `<path d="M27.5 39h9" stroke="#d46b4c" stroke-width="2.4" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="32" cy="18" r="1.1" fill="#fffef8"/>` };
    },
    panal(p) {
      const hex = (cx, cy, r, f) => {
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const a = (i * 60 + 30) * Math.PI / 180;
          pts.push(`${num(cx + r * Math.cos(a))},${num(cy + r * Math.sin(a))}`);
        }
        return `<polygon points="${pts.join(" ")}" fill="${f}" stroke="${p.ink}" stroke-width=".8"/>`;
      };
      const c2 = hex(32, 23, 5.2, p.mid) + hex(23.5, 28, 5.2, p.dark) + hex(40.5, 28, 5.2, p.bright) +
        hex(32, 33, 5.2, p.bright) + hex(23.5, 38, 5.2, p.mid) + hex(40.5, 38, 5.2, p.mid) +
        `<path d="M32 39c2.2 3 3.4 5.5 3.4 7.5a3.4 3.4 0 0 1-6.8 0c0-2 1.2-4.5 3.4-7.5z" fill="${p.hi}" stroke="${p.ink}" stroke-width=".65"/>`;
      return { c2, c3: `<circle cx="31" cy="45.5" r="1" fill="#fffef8"/>` };
    },
    anfora(p) {
      const c2 = `<path d="M27 21c-5 0-6 5-3 9M37 21c5 0 6 5 3 9" fill="none" stroke="${p.mid}" stroke-width="2.1" stroke-linecap="round"/>` +
        `<path d="M29 18h6v5c4.5 3 6.5 7 5.5 13-1 5-4 8-8.5 10-4.5-2-7.5-5-8.5-10-1-6 1-10 5.5-13z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M27.5 17.5h9" stroke="${p.hi}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M28 46.5h8" stroke="${p.dark}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M25.5 31q6.5 2.5 13 0M25.5 35.5q6.5 2.5 13 0" fill="none" stroke="${p.hi}" stroke-width="1" opacity=".75"/>`;
      return { c2, c3: `<path d="M27.5 26c-1.5 4-1.5 9 .5 13" fill="none" stroke="#fffef8" stroke-width="1.3" stroke-opacity=".7" stroke-linecap="round"/>` };
    },
    surco(p) {
      const c2 = `<path d="M16 44q16-6 32 0v4H16z" fill="${p.dark}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<path d="M18 39q14-5 28 0" fill="none" stroke="${p.mid}" stroke-width="2.5" stroke-linecap="round"/>` +
        `<path d="M21 34.5q11-4 22 0" fill="none" stroke="${p.bright}" stroke-width="1.8" stroke-linecap="round"/>` +
        // 3 brotes verdes brotando de la tierra buena
        `<path d="M25 36v-8M32 34V21M39 36v-8" stroke="#78b85c" stroke-width="1.6" stroke-linecap="round"/>` +
        `<path d="M32 25c-4-1-6-4-4-7 3 .5 5 3 4 7zM32 24c4-1 6-4 4-7-3 .5-5 3-4 7z" fill="#b4eb8f" stroke="${p.ink}" stroke-width=".55"/>` +
        `<ellipse cx="23.5" cy="27.5" rx="2.6" ry="1.4" transform="rotate(-25 23.5 27.5)" fill="#9fd67a"/>` +
        `<ellipse cx="40.5" cy="27.5" rx="2.6" ry="1.4" transform="rotate(25 40.5 27.5)" fill="#9fd67a"/>`;
      return { c2, c3: `<circle cx="32" cy="19.5" r="1.2" fill="#fffef8"/>` };
    },
    raiz(p) {
      const c2 = `<path d="M16 43q8-2.5 16 0t16 0M19 46.5q6.5-2 13 0t13 0" fill="none" stroke="#6cc2e8" stroke-width="1.5" stroke-linecap="round"/>` +
        `<path d="M32 24v10M32 34c-4 3-8 6-11 10M32 34c-1 4-2 8-3 12M32 34c3 4 7 7 11 10M32 34c2 4 3 8 3 11" fill="none" stroke="${p.bright}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M32 24c-6-2-8-6-5-9 3 1 5 4 5 9zM32 24c6-2 8-6 5-9-3 1-5 4-5 9z" fill="#7ec96e" stroke="${p.ink}" stroke-width=".65"/>`;
      return { c2, c3: `<circle cx="32" cy="43" r="1.3" fill="#d4f6ff"/>` };
    },
    hierbas(p) {
      const c2 = `<path d="M32 47L24 22M32 47V18M32 47l8-25" stroke="${p.mid}" stroke-width="1.6" stroke-linecap="round"/>` +
        `<ellipse cx="23.5" cy="28" rx="4.2" ry="2.2" transform="rotate(-35 23.5 28)" fill="${p.bright}" stroke="${p.ink}" stroke-width=".55"/>` +
        `<ellipse cx="40.5" cy="28" rx="4.2" ry="2.2" transform="rotate(35 40.5 28)" fill="${p.bright}" stroke="${p.ink}" stroke-width=".55"/>` +
        `<ellipse cx="32" cy="22" rx="2.6" ry="4.6" fill="${p.hi}" stroke="${p.ink}" stroke-width=".55"/>` +
        `<circle cx="24" cy="21" r="1.4" fill="#ffe694"/><circle cx="21" cy="22" r="1.1" fill="#ffe694"/><circle cx="40" cy="21" r="1.4" fill="#ffe694"/><circle cx="43" cy="22" r="1.1" fill="#ffe694"/>` +
        `<path d="M27.5 39.5h9" stroke="#d4ab62" stroke-width="2.2" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="32" cy="20" r="1" fill="#fffef8"/>` };
    },
    cana(p) {
      // Caña que se inclina sin quebrarse (Mt 12:20)
      const c2 = `<path d="M23 48C23 36 27 25 38 17" fill="none" stroke="${p.ink}" stroke-width="3.6" stroke-linecap="round"/>` +
        `<path d="M23 48C23 36 27 25 38 17" fill="none" stroke="${p.bright}" stroke-width="2.2" stroke-linecap="round"/>` +
        `<path d="M23.5 39h3M26 31h3M30.5 24h2.5" stroke="${p.ink}" stroke-width="1"/>` +
        `<path d="M25 37c-5-2-7-6-6-10M29 29c5 1 9 4 11 8" fill="none" stroke="${p.mid}" stroke-width="1.6" stroke-linecap="round"/>` +
        `<ellipse cx="40" cy="17.5" rx="4.5" ry="2.1" transform="rotate(-30 40 17.5)" fill="${p.hi}" stroke="${p.ink}" stroke-width=".55"/>`;
      return { c2, c3: `<circle cx="41" cy="16.5" r="1.1" fill="#fffef8"/>` };
    },
    arbol_vida(p) {
      // Árbol de la vida sobre el río de agua de vida (REV 22:2 · Incorruptible)
      const c2 = `<path d="M16 45q16-3 32 0" fill="none" stroke="#85eeff" stroke-width="2.4" stroke-linecap="round"/>` +
        `<path d="M28 45c1-4 2-8 2-13h4c0 5 1 9 2 13" fill="${p.dark}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<circle cx="32" cy="24" r="11" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<circle cx="24" cy="28" r="6.8" fill="${p.dark}" stroke="${p.ink}" stroke-width=".7"/>` +
        `<circle cx="40" cy="28" r="6.8" fill="${p.bright}" stroke="${p.ink}" stroke-width=".7"/>` +
        `<circle cx="32" cy="22" r="7.5" fill="${p.bright}" opacity=".82"/>` +
        // Frutos luminosos de sanidad
        `<circle cx="26" cy="23" r="1.6" fill="#fff3b5"/><circle cx="32" cy="18" r="1.7" fill="#fffef8"/><circle cx="38" cy="23" r="1.6" fill="#fff3b5"/>` +
        `<circle cx="23" cy="30" r="1.5" fill="#ffe082"/><circle cx="32" cy="27" r="1.6" fill="#fffef8"/><circle cx="41" cy="30" r="1.5" fill="#ffe082"/>`;
      return { c2, c3: `<circle cx="32" cy="18" r="1.2" fill="#ffffff"/><circle cx="32" cy="45" r="1.2" fill="#ffffff"/>` };
    },
    gavilla(p) {
      const c2 = `<path d="M24 46l5-14-7-14M32 47V16M40 46l-5-14 7-14M28 46l2-14-4-13M36 46l-2-14 4-13" fill="none" stroke="${p.bright}" stroke-width="2" stroke-linecap="round"/>` +
        `<ellipse cx="22" cy="18" rx="2" ry="4" transform="rotate(-18 22 18)" fill="${p.hi}"/>` +
        `<ellipse cx="32" cy="16.5" rx="2.2" ry="4.4" fill="${p.hi}"/>` +
        `<ellipse cx="42" cy="18" rx="2" ry="4" transform="rotate(18 42 18)" fill="${p.hi}"/>` +
        `<rect x="25.5" y="31" width="13" height="4.2" rx="1.6" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85"/>`;
      return { c2, c3: `<circle cx="32" cy="16" r="1.2" fill="#fffef8"/>` };
    },
    gotas(p) {
      const g = (x, y, s) => `<path d="M${x} ${num(y - s * 1.4)}c${s} ${num(s * 1.4)} ${s} ${num(s * 2.2)} 0 ${num(s * 2.5)}-${s}-${num(s * .3)}-${s}-${num(s * 1.1)} 0-${num(s * 2.5)}z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".65"/>`;
      const c2 = g(23, 24, 3.2) + g(32, 20, 3.6) + g(41, 24, 3.2) +
        `<path d="M32 45v-9M32 39c-5-1-7-4-5-7 3 .5 5 3 5 7zM32 38c5-1 7-4 5-7-3 .5-5 3-5 7z" fill="${p.mid}" stroke="${p.hi}" stroke-width=".8"/>`;
      return { c2, c3: `<circle cx="31" cy="20" r="1.1" fill="#fffef8"/>` };
    },
    granada(p) {
      // Granada abierta revelando 9 semillas rubí (GAL 5:22 · Incorruptible)
      const c2 = `<path d="M26 20l2.2-5 3.8 3 3.8-3 2.2 5z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".85" stroke-linejoin="round"/>` +
        `<circle cx="32" cy="34.5" r="14" fill="${p.mid}" stroke="${p.ink}" stroke-width="1"/>` +
        `<circle cx="32" cy="34.5" r="10.4" fill="${p.deep}" stroke="${p.hi}" stroke-width="1.05"/>` +
        [[28, 30.5], [32, 29.5], [36, 30.5], [27, 35], [32, 34.5], [37, 35], [29, 39.5], [32, 40], [35, 39.5]]
          .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="${p.bright}" stroke="${p.ink}" stroke-width=".45"/><circle cx="${num(x - 0.5)}" cy="${num(y - 0.5)}" r=".6" fill="#fffef8"/>`).join("");
      return { c2, c3: `<path d="M21.5 29a11.5 11.5 0 0 1 7.5-6.2" fill="none" stroke="#fffef8" stroke-width="1.5" stroke-linecap="round" opacity=".88"/>` };
    },
    bruma(p) {
      const c2 = `<path d="M23 44c-4-5 3-9 1-14-1.5-4 2-7 5-9" fill="none" stroke="${p.mid}" stroke-width="2.4" stroke-linecap="round"/>` +
        `<path d="M32 46c-4-6 4-11 1-17-2-4 2-8 4-11" fill="none" stroke="${p.hi}" stroke-width="2.6" stroke-linecap="round"/>` +
        `<path d="M41 44c-4-5 3-9 1-14-1.5-4 1.5-7 4-9" fill="none" stroke="${p.bright}" stroke-width="2.2" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="35" cy="18" r="1.4" fill="#fffef8"/><circle cx="26" cy="23" r="1.1" fill="${p.hi}"/>` };
    },
    rocio(p) {
      const c2 = `<path d="M17 43c6-9 17-12 30-9" fill="none" stroke="#85c47c" stroke-width="2.4" stroke-linecap="round"/>` +
        `<ellipse cx="32" cy="44" rx="13" ry="3.2" fill="none" stroke="${p.bright}" stroke-width="1.1" opacity=".75"/>` +
        `<path d="M32 17c5 7 8 12 8 16.5a8 8 0 0 1-16 0c0-4.5 3-9.5 8-16.5z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<circle cx="33" cy="35" r="4.5" fill="${p.bright}" opacity=".85"/>`;
      return { c2, c3: `<ellipse cx="29" cy="30" rx="1.6" ry="3" transform="rotate(-18 29 30)" fill="#fffef8" opacity=".88"/>` };
    },
    brotes(p) {
      const c2 = `<circle cx="32" cy="41" r="4.5" fill="${p.dark}" stroke="${p.hi}" stroke-width=".9"/>` +
        `<path d="M32 40V22" stroke="${p.hi}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M32 34c-9-2-12-8-9-13 6 1 9 6 9 13zM32 31c9-2 12-8 9-13-6 1-9 6-9 13z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".8"/>`;
      return { c2, c3: `<circle cx="32" cy="20" r="1.4" fill="#fffef8"/>` };
    },
    campos(p) {
      const c2 = `<path d="M13 38q10-9 22-4t16-2v12H13z" fill="${p.dark}" opacity=".9"/>` +
        `<path d="M13 42q12-7 24-2t14 0v6H13z" fill="${p.mid}"/>` +
        `<path d="M14 38q9-6 19-3M27 42q10-4 21-1" fill="none" stroke="${p.hi}" stroke-width="1.3" stroke-linecap="round"/>` +
        `<circle cx="36" cy="23" r="5" fill="${p.bright}" opacity=".85"/><circle cx="36" cy="23" r="2.5" fill="#fffef8"/>`;
      return { c2, c3: `<circle cx="36" cy="23" r="1.4" fill="#ffffff"/>` };
    },
    monte(p) {
      const c2 = `<path d="M13 44l11-15 8 7 8-10 11 18z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85" stroke-linejoin="round"/>` +
        `<path d="M18 44l14-12 14 12z" fill="${p.dark}" opacity=".7"/>` +
        // 3 copas de olivos en la ladera
        `<circle cx="24" cy="27" r="3" fill="${p.bright}"/><circle cx="32" cy="31" r="2.8" fill="${p.hi}"/><circle cx="40" cy="25" r="3.2" fill="${p.bright}"/>` +
        `<path d="M22 18a11 11 0 0 1 20 0" fill="none" stroke="${p.hi}" stroke-width="1.1" opacity=".75"/>`;
      return { c2, c3: `<circle cx="40" cy="24" r="1" fill="#fffef8"/>` };
    },
    germen(p) {
      const c2 = `<circle cx="32" cy="34" r="12" fill="none" stroke="${p.mid}" stroke-width="1.1" stroke-dasharray="4 2.5"/>` +
        `<ellipse cx="32" cy="36" rx="6.5" ry="8" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<path d="M32 30c-6-3-8-8-5-11 4 1 6 5 5 11zM32 30c6-3 8-8 5-11-4 1-6 5-5 11z" fill="${p.hi}" stroke="${p.ink}" stroke-width=".7"/>` +
        `<circle cx="32" cy="36" r="2.8" fill="#fffef8" opacity=".88"/>`;
      return { c2, c3: `<circle cx="32" cy="36" r="1.4" fill="#ffffff"/>` };
    },
    grano(p) {
      const c2 = `<ellipse cx="32" cy="33" rx="7.5" ry="11.5" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<ellipse cx="34.5" cy="33" rx="3.2" ry="9" fill="${p.bright}" opacity=".75"/>` +
        `<path d="M32 22v22" stroke="${p.ink}" stroke-width="1.1"/>` +
        `<path d="M32 21c-3-4-2-6 0-7 2 1 3 3 0 7zM32 45c0 2-2 3.5-4 4M32 45c1 2 3 3 5 3.5" fill="none" stroke="${p.hi}" stroke-width="1.4" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="34.5" cy="28" r="1.2" fill="#fffef8"/>` };
    },
    odre(p) {
      const c2 = `<path d="M27 21h10l-1.5 4c6 2.5 9.5 7 9 13.5-.5 6-5.5 9.5-12.5 9.5s-12-3.5-12.5-9.5c-.5-6.5 3-11 9-13.5z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".95"/>` +
        `<path d="M26 24.5h12" stroke="${p.hi}" stroke-width="2.2" stroke-linecap="round"/>` +
        `<path d="M28 20c1-3 7-3 8 0" fill="none" stroke="${p.bright}" stroke-width="1.6"/>` +
        `<path d="M24 34c2 6 8 9 15 6" fill="none" stroke="${p.bright}" stroke-width="1.3" stroke-dasharray="2.5 2" opacity=".75"/>`;
      return { c2, c3: `<path d="M24 32c.5-3 2-5 4-6.5" fill="none" stroke="#fffef8" stroke-width="1.3" stroke-opacity=".7" stroke-linecap="round"/>` };
    },
    racimo(p) {
      const pts = [[26, 28], [32, 27.5], [38, 28], [24, 33], [29.5, 33], [34.5, 33], [40, 33], [27.5, 38], [32, 38.5], [36.5, 38], [32, 43.5]];
      const c2 = `<path d="M32 25v-6c2-2 5-2 7-1" fill="none" stroke="#7eb362" stroke-width="2" stroke-linecap="round"/>` +
        `<ellipse cx="27" cy="22" rx="4.2" ry="2.2" transform="rotate(-20 27 22)" fill="#7eb362" stroke="${p.ink}" stroke-width=".55"/>` +
        pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.1" fill="${i % 2 ? p.bright : p.mid}" stroke="${p.ink}" stroke-width=".65"/>`).join("");
      return { c2, c3: `<circle cx="31" cy="26.5" r=".9" fill="#fffef8"/><circle cx="33.5" cy="32" r=".9" fill="#fffef8"/>` };
    },

    // --- 8. NAVEGACIÓN, MAR Y RUTAS ---
    ancla(p) {
      // Ancla naval clásica con argolla superior, cepo curvo (cero cruz) y cabo enrollado
      const c2 = `<circle cx="32" cy="18.2" r="3.5" fill="none" stroke="${p.hi}" stroke-width="2"/>` +
        `<path d="M26 23q6 4.2 12 0" fill="none" stroke="${p.bright}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M32 22v23" stroke="${p.ink}" stroke-width="4.4" stroke-linecap="round"/>` +
        `<path d="M32 22v23" stroke="${p.bright}" stroke-width="2.6" stroke-linecap="round"/>` +
        `<path d="M20 35c0 8.5 5.5 12 12 12s12-3.5 12-12" fill="none" stroke="${p.ink}" stroke-width="4.4" stroke-linecap="round"/>` +
        `<path d="M20 35c0 8.5 5.5 12 12 12s12-3.5 12-12" fill="none" stroke="${p.mid}" stroke-width="2.8" stroke-linecap="round"/>` +
        `<polygon points="18,36 20,31 23,36" fill="${p.hi}"/><polygon points="41,36 44,31 46,36" fill="${p.hi}"/>` +
        `<path d="M29 29c4 1 6 3 2 5s-4 4 2 6" fill="none" stroke="#e8c882" stroke-width="1.35" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="32" cy="46.5" r="1.4" fill="#fffef8"/>` };
    },
    ancla_sello(p) {
      const c2 = `<circle cx="32" cy="19.5" r="2.8" fill="none" stroke="${p.hi}" stroke-width="1.8"/>` +
        `<path d="M32 22.5v17M23 32c0 6 4 8.5 9 8.5s9-2.5 9-8.5" fill="none" stroke="${p.bright}" stroke-width="2.4" stroke-linecap="round"/>` +
        `<polygon points="21,33 23,29 25.5,33" fill="${p.hi}"/><polygon points="38.5,33 41,29 43,33" fill="${p.hi}"/>` +
        `<path d="M18 44q7-2.5 14 0t14 0" fill="none" stroke="${p.hi}" stroke-width="1.5" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="32" cy="19.5" r=".9" fill="#fffef8"/>` };
    },
    timon(p) {
      let sp = "";
      for (let i = 0; i < 8; i++) {
        const a = (i * 45) * Math.PI / 180;
        sp += `<line x1="${num(32 + 5 * Math.cos(a))}" y1="${num(32 + 5 * Math.sin(a))}" x2="${num(32 + 16.5 * Math.cos(a))}" y2="${num(32 + 16.5 * Math.sin(a))}" stroke="${p.bright}" stroke-width="2" stroke-linecap="round"/>`;
      }
      const c2 = sp + `<circle cx="32" cy="32" r="11.5" fill="none" stroke="${p.ink}" stroke-width="4.2"/>` +
        `<circle cx="32" cy="32" r="11.5" fill="none" stroke="${p.mid}" stroke-width="2.6"/>` +
        `<circle cx="32" cy="32" r="4.6" fill="${p.rimHi}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<circle cx="32" cy="32" r="1.8" fill="${p.dark}"/>`;
      return { c2, c3: `<circle cx="31" cy="31" r="1" fill="#fffef8"/>` };
    },
    red(p) {
      const c2 = `<path d="M18 22q14-4 28 0l-3 19q-11 5-22 0z" fill="${p.mid}" fill-opacity=".28" stroke="${p.hi}" stroke-width="1.3"/>` +
        `<path d="M21 22l14 20M28 21l13 18M36 21l7 11M20 31l8 11M43 22L29 42M36 21L23 39M28 21l-7 11M44 31l-8 11" stroke="${p.bright}" stroke-width=".95" opacity=".88"/>` +
        `<circle cx="22" cy="42.5" r="1.5" fill="${p.rimHi}"/><circle cx="28.5" cy="44" r="1.5" fill="${p.rimHi}"/><circle cx="35.5" cy="44" r="1.5" fill="${p.rimHi}"/><circle cx="42" cy="42.5" r="1.5" fill="${p.rimHi}"/>`;
      return { c2, c3: `<circle cx="32" cy="21" r="1.2" fill="#fffef8"/>` };
    },
    barca(p) {
      // Barca de madera de Galilea con vela hinchada en diagonal (cero silueta de cruz)
      const c2 = `<path d="M23 33C25 24 31 18 40 16c-1 7-2 13-1 17z" fill="${p.hi}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<path d="M21 34l20-18" stroke="${p.bright}" stroke-width="1.6" stroke-linecap="round"/>` +
        `<path d="M16 33q3 10 16 10t16-10c-5 2-27 2-32 0z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M20 37.5q12 2.2 24 0" fill="none" stroke="${p.dark}" stroke-width="1"/>` +
        `<path d="M15 44.5q8.5-2.6 17 0t17 0" fill="none" stroke="#a6def7" stroke-width="1.5" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="39" cy="17" r="1.2" fill="#fffef8"/>` };
    },
    vela(p) {
      const c2 = `<path d="M19 20h26M32 17v29" stroke="${p.dark}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M20 21c6-2 18-2 24 0 3 7 3 14-1 20-7-2-17-2-23 0 3-6 3-13 0-20z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M27 21c2 6 2 13 0 19M37 21c2 6 2 13 0 19" fill="none" stroke="${p.dark}" stroke-opacity=".45" stroke-width=".9"/>` +
        `<path d="M21 28q11-1.5 23 0M21 34q11-1.5 22 0" fill="none" stroke="${p.mid}" stroke-opacity=".55" stroke-width=".8"/>`;
      return { c2, c3: `<path d="M24 23c1.5 4 1.5 8 .5 12" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>` };
    },
    sonda(p) {
      const c2 = `<path d="M32 16v14" stroke="${p.hi}" stroke-width="1.6" stroke-dasharray="2.5 1.8"/>` +
        `<path d="M16 25q8-2.5 16 0t16 0" fill="none" stroke="#8fc7e8" stroke-width="1.3" stroke-linecap="round"/>` +
        `<polygon points="28,30 36,30 40,42 32,48 24,42" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<polygon points="32,30 36,30 40,42 32,48" fill="${p.bright}" opacity=".75"/>` +
        `<circle cx="32" cy="28" r="2.2" fill="none" stroke="${p.hi}" stroke-width="1.3"/>`;
      return { c2, c3: `<circle cx="35" cy="36" r="1.2" fill="#fffef8"/>` };
    },
    muelle(p) {
      const c2 = `<path d="M15 42q8.5-2.8 17 0t17 0M18 46q7-2 14 0t14 0" fill="none" stroke="${p.hi}" stroke-width="1.5" stroke-linecap="round"/>` +
        `<polygon points="15,38 25,27 42,27 49,38" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M18 35h28M22 31h20" stroke="${p.bright}" stroke-width="1" opacity=".7"/>` +
        `<rect x="24" y="23" width="3.5" height="6" rx="1" fill="${p.hi}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<rect x="37" y="23" width="3.5" height="6" rx="1" fill="${p.hi}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<path d="M27.5 26q5 4 9.5 0" fill="none" stroke="#e6c47c" stroke-width="1.3"/>`;
      return { c2, c3: `<circle cx="25.7" cy="23.5" r=".9" fill="#fffef8"/>` };
    },
    linterna(p) {
      const c2 = `<circle cx="32" cy="17.5" r="2.4" fill="none" stroke="${p.hi}" stroke-width="1.5"/>` +
        `<path d="M23 24c1-4 4.5-5.5 9-5.5s8 1.5 9 5.5z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<rect x="24" y="24" width="16" height="17" rx="1.5" fill="${p.deep}" stroke="${p.hi}" stroke-width="1.2"/>` +
        `<path d="M32 39c-3.5-3.5-3-8.5 0-12 3 3.5 3.5 8.5 0 12z" fill="#ffad3d"/>` +
        `<path d="M32 37.5c-1.5-2-1.2-5 0-7.5 1.2 2.5 1.5 5.5 0 7.5z" fill="#fffef2"/>` +
        `<path d="M29 24v17M35 24v17" stroke="${p.mid}" stroke-width=".8" opacity=".65"/>` +
        `<rect x="22" y="41" width="20" height="4" rx="1.2" fill="${p.mid}" stroke="${p.ink}" stroke-width=".8"/>`;
      return { c2, c3: `<circle cx="32" cy="32" r="1.6" fill="#ffffff"/>` };
    },
    arco_puerto(p) {
      const c2 = `<path d="M17 41V27a15 15 0 0 1 30 0v14h-6V29a9 9 0 0 0-18 0v12z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M20 27a12 12 0 0 1 24 0" fill="none" stroke="${p.hi}" stroke-width="1.2"/>` +
        `<path d="M15 43.5q8.5-2.6 17 0t17 0" fill="none" stroke="${p.bright}" stroke-width="1.6" stroke-linecap="round"/>` +
        `<circle cx="32" cy="31" r="3" fill="${p.hi}" opacity=".85"/>`;
      return { c2, c3: `<circle cx="32" cy="31" r="1.3" fill="#fffef8"/>` };
    },
    fogata(p) {
      const c2 = `<path d="M20 45l24-6M20 39l24 6" stroke="#7d4a26" stroke-width="3.4" stroke-linecap="round"/>` +
        `<path d="M32 16c6 7 9 13 7 21-1 3.5-4 5-7 5s-6-1.5-7-5c-2-8 1-14 7-21z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".7"/>` +
        `<path d="M32 22c4 5 5.5 10 4 15.5-.8 2.5-2.2 3.5-4 3.5s-3.2-1-4-3.5c-1.5-5.5 0-10.5 4-15.5z" fill="${p.bright}"/>` +
        `<path d="M32 28c2 3.5 2.5 7 1.5 10.5-.4 1.3-1 2-1.5 2s-1.1-.7-1.5-2c-1-3.5-.5-7 1.5-10.5z" fill="#fffef4"/>`;
      return { c2, c3: `<circle cx="25" cy="22" r="1.2" fill="#ffe29e"/><circle cx="39" cy="20" r="1.3" fill="#fffef8"/>` };
    },
    puerta(p) {
      // Puerta abierta de Filadelfia (REV 3:8)
      const c2 = `<path d="M18 46V28a14 14 0 0 1 28 0v18z" fill="${p.hi}" opacity=".85" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M18 46V28a14 14 0 0 1 28 0v18" fill="none" stroke="${p.mid}" stroke-width="2.6"/>` +
        // Dos hojas abiertas hacia dentro
        `<polygon points="19,29 26,32 26,45 19,46" fill="${p.dark}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<polygon points="45,29 38,32 38,45 45,46" fill="${p.dark}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<path d="M27 46l5-15 5 15z" fill="#fffef8" opacity=".78"/>`;
      return { c2, c3: `<circle cx="32" cy="27" r="2.2" fill="#ffffff"/>` };
    },
    calzada(p) {
      const c2 = `<polygon points="15,47 28,21 36,21 49,47" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M24 31h16M21 37h22M18 43h28M32 21v26" stroke="${p.dark}" stroke-width="1" opacity=".68"/>` +
        `<path d="M28 21L15 47M36 21l13 26" stroke="${p.hi}" stroke-width="1.3"/>` +
        `<circle cx="32" cy="19" r="3.2" fill="#fffef8" opacity=".88"/>`;
      return { c2, c3: `<circle cx="32" cy="19" r="1.6" fill="#ffffff"/>` };
    },
    sandalia(p) {
      const c2 = `<path d="M17 39c6 5 22 5 30 0 1-2-1-4-4-4H21c-3 0-5 2-4 4z" fill="${p.dark}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M19 37c7 3.5 19 3.5 26 0" fill="none" stroke="${p.bright}" stroke-width="1.6"/>` +
        // Correas de cuero entrelazadas
        `<path d="M22 36l4-10h7l5 10M24 31h12M26 26l8 8M34 26l-8 8" fill="none" stroke="${p.mid}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M26 22h8" stroke="${p.hi}" stroke-width="1.8" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="34" cy="22" r="1.2" fill="#fffef8"/>` };
    },
    portico(p) {
      const c2 = `<polygon points="18,22 32,15 46,22" fill="${p.bright}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<rect x="20" y="22" width="7" height="24" fill="${p.mid}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<rect x="37" y="22" width="7" height="24" fill="${p.mid}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<rect x="27" y="22" width="10" height="24" fill="${p.hi}" opacity=".85"/>` +
        `<path d="M29 46l3-14 3 14z" fill="#fffef8"/>`;
      return { c2, c3: `<circle cx="32" cy="28" r="1.5" fill="#ffffff"/>` };
    },
    miliario(p) {
      const c2 = `<rect x="22" y="42" width="20" height="5" rx="1.2" fill="${p.dark}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<path d="M25 42V22a7 7 0 0 1 14 0v20z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M32 15a7 7 0 0 1 7 7v20h-7z" fill="${p.mid}" opacity=".6"/>` +
        `<path d="M28 26h8M29 30h6M28 34h8" stroke="${p.ink}" stroke-width="1.25" stroke-linecap="round"/>`;
      return { c2, c3: `<path d="M27.5 21v18" stroke="#fffef8" stroke-width="1.1" stroke-opacity=".65" stroke-linecap="round"/>` };
    },
    fuente(p) {
      const c2 = `<path d="M23 30V19h18v11" fill="none" stroke="${p.dark}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M32 19v12" stroke="${p.hi}" stroke-width="1.1"/>` +
        `<rect x="19" y="31" width="26" height="15" rx="2.5" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<ellipse cx="32" cy="31" rx="13" ry="4.2" fill="${p.bright}" stroke="${p.ink}" stroke-width=".85"/>` +
        `<ellipse cx="32" cy="31" rx="9" ry="2.5" fill="#4ec0e8"/>` +
        `<path d="M20 38h24M27 34v12M37 34v12" stroke="${p.dark}" stroke-width=".8" opacity=".65"/>`;
      return { c2, c3: `<ellipse cx="32" cy="31" rx="4.5" ry="1" fill="#fffef8" opacity=".82"/>` };
    },
    puente(p) {
      const c2 = `<path d="M15 44q8.5-2.8 17 0t17 0" fill="none" stroke="#7dd4f0" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M16 42V29q16-6 32 0v13h-7v-4a9 9 0 0 0-18 0v4z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M16 29q16-6 32 0" fill="none" stroke="${p.hi}" stroke-width="2.2" stroke-linecap="round"/>` +
        `<path d="M23 33a10 10 0 0 1 18 0" fill="none" stroke="${p.bright}" stroke-width="1.2"/>`;
      return { c2, c3: `<circle cx="32" cy="26.5" r="1.2" fill="#fffef8"/>` };
    },
    llave(p) {
      // Llave de la casa de David (REV 3:7 · Incorruptible)
      const c2 = `<circle cx="32" cy="22.5" r="7.2" fill="none" stroke="${p.ink}" stroke-width="4"/>` +
        `<circle cx="32" cy="22.5" r="7.2" fill="none" stroke="${p.bright}" stroke-width="2.4"/>` +
        `<circle cx="32" cy="22.5" r="3.2" fill="${p.mid}" stroke="${p.hi}" stroke-width=".8"/>` +
        `<path d="M32 29.5V48" stroke="${p.ink}" stroke-width="4.2" stroke-linecap="round"/>` +
        `<path d="M32 29.5V48" stroke="${p.bright}" stroke-width="2.5" stroke-linecap="round"/>` +
        `<path d="M28 33h8" stroke="${p.hi}" stroke-width="2" stroke-linecap="round"/>` +
        // Guardas de la llave (a la derecha, asimétricas, nunca cruz)
        `<path d="M33.5 40h7.5v3h-5v2.5h6.5v3h-9" fill="${p.bright}" stroke="${p.ink}" stroke-width=".75" stroke-linejoin="round"/>`;
      return { c2, c3: `<circle cx="32" cy="22.5" r="1.4" fill="#fffef8"/><circle cx="39.5" cy="41.5" r="1" fill="#fffef8"/>` };
    },
    bonanza(p) {
      const c2 = `<path d="M17 25c1-4 5-5 8-3 2-3 7-3 9 0 3-1 6 1 6 4z" fill="${p.bright}" opacity=".55"/>` +
        `<path d="M14 33h36" stroke="${p.hi}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M17 38h30M21 42.5h22M26 46.5h12" stroke="${p.bright}" stroke-width="1.5" stroke-linecap="round"/>` +
        `<ellipse cx="32" cy="30.5" rx="7" ry="2.2" fill="#fffef8" opacity=".78"/>`;
      return { c2, c3: `<circle cx="32" cy="29.5" r="1.5" fill="#ffffff"/>` };
    },
    astrolabio(p) {
      // Astrolabio náutico de latón (anillo graduado, rete curvo, alidada; cero cruces ni estrellas de 5 puntas)
      const c2 = `<circle cx="32" cy="14.5" r="2.6" fill="none" stroke="${p.hi}" stroke-width="1.6"/>` +
        `<circle cx="32" cy="33" r="14.5" fill="${p.deep}" stroke="${p.ink}" stroke-width="1"/>` +
        `<circle cx="32" cy="33" r="14" fill="none" stroke="${p.mid}" stroke-width="2.8"/>` +
        `<circle cx="32" cy="33" r="11.2" fill="none" stroke="${p.hi}" stroke-width=".9" stroke-dasharray="1.8 2.2"/>` +
        // Círculo eclíptico excéntrico del rete
        `<circle cx="32" cy="29" r="7.2" fill="none" stroke="${p.bright}" stroke-width="1.4"/>` +
        `<path d="M21 36a13 13 0 0 1 22 0" fill="none" stroke="${p.bright}" stroke-width="1.1"/>` +
        // Alidada diagonal de lectura
        `<path d="M22 43l20-20" stroke="${p.hi}" stroke-width="2.2" stroke-linecap="round"/>` +
        `<circle cx="32" cy="33" r="2.6" fill="${p.hi}" stroke="${p.ink}" stroke-width=".7"/>`;
      return { c2, c3: `<circle cx="32" cy="33" r="1.2" fill="#ffffff"/><circle cx="42" cy="23" r="1.1" fill="#fffef8"/>` };
    },
    viento(p) {
      const c2 = `<path d="M14 25h21a4.5 4.5 0 1 0-4.2-6" fill="none" stroke="${p.hi}" stroke-width="2.1" stroke-linecap="round"/>` +
        `<path d="M12 32.5h28a5 5 0 1 1-4.8 6.8" fill="none" stroke="${p.bright}" stroke-width="2.3" stroke-linecap="round"/>` +
        `<path d="M18 39.5h15a3.8 3.8 0 1 1-3.2 5.4" fill="none" stroke="${p.mid}" stroke-width="1.9" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="45" cy="31" r="1.3" fill="#fffef8"/>` };
    },
    nube_mar(p) {
      const c2 = `<path d="M21 29c-3 0-5-2.5-4-5.5 1-2.5 3.5-3.5 6-3 1-3.5 4.5-5.5 8.5-5 3.8.5 6.5 3.5 6.5 7 3 .2 5 2.5 4.5 5.5-.4 2-2.2 3-4.5 3H21z" fill="${p.hi}" stroke="${p.ink}" stroke-width=".8"/>` +
        // Dos olas apartadas dejando paso luminoso al centro
        `<path d="M14 44c3-7 8-9 13-9-3 4-3 7 0 9H14z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<path d="M50 44c-3-7-8-9-13-9 3 4 3 7 0 9h13z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<path d="M29 44l3-10 3 10z" fill="#fffef8" opacity=".78"/>`;
      return { c2, c3: `<circle cx="32" cy="22" r="1.5" fill="#ffffff"/>` };
    },
    oleaje(p) {
      const c2 = `<path d="M14 29c5-4 10-4 14 0s9 4 14 0 6-2 8 0" fill="none" stroke="${p.hi}" stroke-width="2.3" stroke-linecap="round"/>` +
        `<path d="M13 36c6-4 11-4 16 0s10 4 16 0 4-2 6 0" fill="none" stroke="${p.bright}" stroke-width="2.4" stroke-linecap="round"/>` +
        `<path d="M16 43c5-3 10-3 16 0s11 3 16 0" fill="none" stroke="${p.mid}" stroke-width="2" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="23" cy="27" r="1.2" fill="#fffef8"/><circle cx="38" cy="35" r="1.2" fill="#fffef8"/>` };
    },
    estela(p) {
      const c2 = `<polygon points="32,17 36,25 32,23.5 28,25" fill="${p.hi}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<path d="M32 23L16 47M32 23l16 24" stroke="${p.hi}" stroke-width="2.1" stroke-linecap="round"/>` +
        `<path d="M32 27L22 46M32 27l10 19" stroke="${p.bright}" stroke-width="1.3" stroke-linecap="round" opacity=".82"/>` +
        `<path d="M24 37q8 2 16 0M20 43q12 2.5 24 0" fill="none" stroke="${p.mid}" stroke-width="1.1" opacity=".7"/>`;
      return { c2, c3: `<circle cx="32" cy="18.5" r="1.3" fill="#ffffff"/>` };
    },
    horizonte(p) {
      // Ciudad firme lejana sobre el horizonte dorado (HEB 11:10)
      const c2 = `<path d="M18 37v-6h4v-4h4v3h4v-6a4 4 0 0 1 8 0v6h4v-3h4v10z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<path d="M12 38h40" stroke="${p.hi}" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M16 42.5q16-2.5 32 0M22 46.5q10-1.5 20 0" fill="none" stroke="${p.mid}" stroke-width="1.4" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="34" cy="21" r="1.5" fill="#fffef8"/>` };
    },
    rutas(p) {
      const c2 = `<circle cx="32" cy="32" r="16" fill="none" stroke="${p.mid}" stroke-width="1" opacity=".55"/>` +
        `<path d="M22 36q10-15 22-8M22 36q12-4 23 3M22 36q6-18 14-18" fill="none" stroke="${p.hi}" stroke-width="1.5" stroke-dasharray="3 2" stroke-linecap="round"/>` +
        `<circle cx="22" cy="36" r="3" fill="#fffef8" stroke="${p.mid}" stroke-width=".8"/>` +
        `<circle cx="44" cy="28" r="2" fill="${p.bright}"/><circle cx="45" cy="39" r="2" fill="${p.bright}"/><circle cx="36" cy="18" r="2" fill="${p.hi}"/>`;
      return { c2, c3: `<circle cx="22" cy="36" r="1.4" fill="#ffffff"/>` };
    },
    puerto(p) {
      // Puerto de arribo: faro de piedra a la izquierda, escollera y vela entrando en aguas serenas
      const c2 = `<path d="M16 41h13v-5H16z" fill="${p.dark}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<polygon points="18,36 20,21 24,21 26,36" fill="${p.bright}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<rect x="19" y="18.5" width="6" height="3" rx=".8" fill="${p.mid}" stroke="${p.ink}" stroke-width=".65"/>` +
        `<circle cx="22" cy="17" r="2.2" fill="#fff5c0"/>` +
        `<path d="M31 36c3-7 7-11 12-12-1 5-1 9 0 12z" fill="${p.hi}" stroke="${p.ink}" stroke-width=".7"/>` +
        `<path d="M29 36q7 4.5 16 0l-2 4H31z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".75"/>` +
        `<path d="M14 43.5q9-2.4 18 0t18 0M19 47q6.5-1.8 13 0t13 0" fill="none" stroke="${p.hi}" stroke-width="1.45" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="22" cy="17" r="1.1" fill="#ffffff"/>` };
    },
    isla_chipre(p) {
      // Silueta de Chipre (península de Karpas al NE) con Salamina y Pafos unidas
      const c2 = `<path d="M17 37c2-5 8-7 14-7 5 0 9-2 15-7-2 5-5 8-8 10-4 3-9 6-16 6-3 0-5-1-5-2z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".9" stroke-linejoin="round"/>` +
        `<path d="M21 36q9-3.5 17-6" fill="none" stroke="#fffef8" stroke-width="1.2" stroke-dasharray="2 1.6"/>` +
        `<circle cx="21" cy="36" r="2" fill="${p.hi}" stroke="${p.ink}" stroke-width=".5"/>` +
        `<circle cx="38" cy="30" r="2" fill="${p.hi}" stroke="${p.ink}" stroke-width=".5"/>` +
        `<path d="M16 44q8-2.2 16 0t16 0" fill="none" stroke="${p.mid}" stroke-width="1.3" stroke-linecap="round"/>`;
      return { c2, c3: `<circle cx="38" cy="30" r=".9" fill="#ffffff"/>` };
    },
    // --- 9. LOS 13 MOTIVOS QUE PIDIÓ LA FASE 2 (L28, 16-dic-2026): las 210 piezas nuevas los usaban y se dibujaban como un cabujón.
    // Respaldo vectorial mientras su arte WebP no exista; mismas reglas: cero cruces, cero estrellas de 5 puntas, cero soles con rayos.
    copa(p) {
      // Copa sobre su pie (vaso, cántaro, redoma: lo que se llena y se ofrece)
      const c2 = `<path d="M21 20h22c0 9-4.5 15-11 15S21 29 21 20z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<ellipse cx="32" cy="20" rx="11" ry="2.6" fill="${p.bright}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<ellipse cx="32" cy="20.2" rx="8.4" ry="1.6" fill="${p.deep}"/>` +
        `<path d="M30.6 35h2.8v7h-2.8z" fill="${p.dark}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<path d="M24.5 46.5c0-2.6 3.4-4.5 7.5-4.5s7.5 1.9 7.5 4.5z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<path d="M24.5 24.5q7.5 3.2 15 0" fill="none" stroke="${p.hi}" stroke-width="1" opacity=".7"/>`;
      return { c2, c3: `<path d="M25.5 23c.6 4 2.4 7.2 5 8.8" fill="none" stroke="#fffef8" stroke-width="1.3" stroke-opacity=".7" stroke-linecap="round"/>` };
    },
    rama(p) {
      // Vara con brotes (el bastón del caminante, la rama que reverdece), en diagonal
      const c2 = `<path d="M22 48C26 38 32 28 42 16" fill="none" stroke="${p.ink}" stroke-width="4.2" stroke-linecap="round"/>` +
        `<path d="M22 48C26 38 32 28 42 16" fill="none" stroke="${p.mid}" stroke-width="2.8" stroke-linecap="round"/>` +
        `<path d="M41.5 16.5c1.5-2 3.5-2.6 5-2-.2 2.2-2 3.8-5 2z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<path d="M35.5 24.5c-3-1-4.6-3-4.8-5.4 2.6-.2 4.6 1.8 4.8 5.4z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<path d="M33 28.5c3 .2 5.2 1.8 6 4.2-2.6.6-5-1-6-4.2z" fill="${p.hi}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<path d="M27.5 37c-3-.4-5-2.4-5.4-4.8 2.6-.2 4.8 1.6 5.4 4.8z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".6"/>`;
      return { c2, c3: `<path d="M23.6 45.5C27 37 32 29.5 40.5 18" fill="none" stroke="#fffef8" stroke-width=".8" stroke-opacity=".55" stroke-linecap="round"/>` };
    },
    aura(p) {
      // Luz serena: ondas concéntricas alrededor de una lumbre, sin rayos
      const c2 = `<circle cx="32" cy="32" r="13.5" fill="${p.mid}" opacity=".22"/>` +
        `<circle cx="32" cy="32" r="13.5" fill="none" stroke="${p.mid}" stroke-width="1.2" opacity=".7"/>` +
        `<circle cx="32" cy="32" r="9.6" fill="none" stroke="${p.bright}" stroke-width="1.4" opacity=".8"/>` +
        `<circle cx="32" cy="32" r="6" fill="${p.bright}" stroke="${p.hi}" stroke-width=".8"/>` +
        `<circle cx="32" cy="32" r="3" fill="#fffef8"/>` +
        `<path d="M20.5 27a12.5 12.5 0 0 1 9-8" fill="none" stroke="#fffef8" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>`;
      return { c2, c3: `<circle cx="42.5" cy="24" r="1.1" fill="#fffef8"/><circle cx="23" cy="41" r=".9" fill="${p.hi}"/>` };
    },
    sello(p) {
      // Impronta de sello: anillo perlado y un rombo en el centro
      let perlas = "";
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; perlas += `<circle cx="${num(32 + 11.2 * Math.cos(a))}" cy="${num(32 + 11.2 * Math.sin(a))}" r=".85" fill="${p.hi}"/>`; }
      const c2 = `<circle cx="32" cy="32" r="13" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<circle cx="32" cy="32" r="9.4" fill="${p.dark}" stroke="${p.bright}" stroke-width=".8"/>` + perlas +
        `<path d="M32 25l5 7-5 7-5-7z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".7"/>` +
        `<path d="M32 28l2.4 4L32 36l-2.4-4z" fill="${p.hi}"/>`;
      return { c2, c3: `<circle cx="30.8" cy="29.6" r=".8" fill="#fffef8"/>` };
    },
    cristal(p) {
      // Cristal tallado: corona y pabellón con sus facetas
      const c2 = `<polygon points="22,27 27,20 37,20 42,27 32,46" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9" stroke-linejoin="round"/>` +
        `<polygon points="27,20 37,20 34.5,27 29.5,27" fill="${p.hi}"/>` +
        `<polygon points="22,27 27,20 29.5,27" fill="${p.bright}"/>` +
        `<polygon points="42,27 37,20 34.5,27" fill="${p.bright}" opacity=".8"/>` +
        `<polygon points="22,27 29.5,27 32,46" fill="${p.dark}" opacity=".9"/>` +
        `<polygon points="34.5,27 42,27 32,46" fill="${p.bright}" opacity=".7"/>` +
        `<path d="M22 27h20" stroke="${p.ink}" stroke-width=".6"/>`;
      return { c2, c3: `<path d="M29 22.5l-1.6 3" stroke="#fffef8" stroke-width="1.2" stroke-linecap="round"/><circle cx="35.5" cy="23" r=".9" fill="#fffef8"/>` };
    },
    manto(p, ctx) {
      // El manto esculpido, sin bordado propio
      return mantoBase(p, ctx, {});
    },
    corona(p, ctx) {
      // Lauro trenzado de hojas
      return coronaHojas(p, ctx, { rx: 5, ry: 2.1 });
    },
    codice(p, ctx) {
      // Códice con sus renglones
      let emb = "";
      for (let i = 0; i < 5; i++) emb += `<path d="M${num(26 + (i % 2) * 0.6)} ${num(23 + i * 4.4)}h${i === 4 ? 8 : 12}" stroke="${p.hi}" stroke-width="1.1" stroke-linecap="round" opacity="${(0.85 - i * 0.08).toFixed(2)}"/>`;
      return codiceBase(p, ctx, emb, `<circle cx="38.5" cy="23" r=".8" fill="#fffef8"/>`);
    },
    espada(p) {
      // Μάχαιρα: hoja corta de un solo filo, en diagonal y sin guarda (cero cruces)
      const c2 = `<path d="M24 41L42.5 17.5c1.6 2.4 1.2 6-1 9.2L27.4 44z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".9" stroke-linejoin="round"/>` +
        `<path d="M26 42.4L41.6 20.4" stroke="${p.hi}" stroke-width=".9" opacity=".8"/>` +
        `<path d="M24.2 41.2l3.4 3-5.6 6.2-3.4-3z" fill="${p.dark}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<path d="M21.6 44.4l2.4 2.1M20.4 45.8l2.4 2.1" stroke="${p.mid}" stroke-width=".9"/>` +
        `<circle cx="18.3" cy="49.2" r="2" fill="${p.mid}" stroke="${p.ink}" stroke-width=".7"/>`;
      return { c2, c3: `<path d="M30 35.5l9.5-12.5" stroke="#fffef8" stroke-width="1" stroke-opacity=".7" stroke-linecap="round"/>` };
    },
    escudo(p) {
      // Θυρεός: escudo grande como una puerta, con su umbo (sin cruces en la cara)
      const c2 = `<path d="M23 17h18c1.8 0 3 1.2 3 3v17c0 6-5.5 9.5-12 11-6.5-1.5-12-5-12-11V20c0-1.8 1.2-3 3-3z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<path d="M24.5 19.5h15c1 0 1.6.6 1.6 1.6v15.6c0 4.6-4.2 7.6-9.1 8.9-4.9-1.3-9.1-4.3-9.1-8.9V21.1c0-1 .6-1.6 1.6-1.6z" fill="none" stroke="${p.hi}" stroke-width=".9" opacity=".8"/>` +
        `<circle cx="32" cy="31.5" r="4.6" fill="${p.bright}" stroke="${p.ink}" stroke-width=".8"/>` +
        `<circle cx="32" cy="31.5" r="2" fill="${p.hi}"/>`;
      return { c2, c3: `<circle cx="30.6" cy="30.1" r=".9" fill="#fffef8"/><path d="M25.5 22v9" stroke="#fffef8" stroke-width="1" stroke-opacity=".5" stroke-linecap="round"/>` };
    },
    lacre(p) {
      // Lacre derretido con su impronta: borde irregular, un círculo hundido y una hoja
      const c2 = `<path d="M32 17c3 0 4.2 2 6.6 2.6 2.6.6 4.8 1.6 5.4 4.4.6 2.6-.6 4.4 0 7 .6 2.8 1.6 5-.4 7.4-1.8 2.2-4.4 2.2-6.4 3.8-2 1.6-3 4-5.2 4-2.4 0-3.4-2.4-5.6-3.6-2.2-1.2-4.8-.8-6.4-3.2-1.6-2.4-.4-4.6-.8-7.2-.4-2.6-2-4.4-1-7 1-2.6 3.6-3.2 5.8-4.2C28 18.6 29 17 32 17z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".9"/>` +
        `<circle cx="32" cy="31.6" r="7.6" fill="${p.dark}" stroke="${p.bright}" stroke-width=".9"/>` +
        `<path d="M28.5 35c1-4.2 3.6-6.8 7.2-7.6-.6 3.8-3.2 6.6-7.2 7.6z" fill="${p.bright}"/>` +
        `<path d="M28.6 35l4.4-4.6" stroke="${p.hi}" stroke-width=".7"/>`;
      return { c2, c3: `<circle cx="28" cy="23" r="1.1" fill="#fffef8"/>` };
    },
    brujula(p) {
      // Aguja que señala el rumbo: una sola aguja en diagonal (sin rosa de los vientos ni cruces)
      const c2 = `<circle cx="32" cy="32" r="13.5" fill="${p.deep}" stroke="${p.ink}" stroke-width="1"/>` +
        `<circle cx="32" cy="32" r="12" fill="none" stroke="${p.mid}" stroke-width="2.4"/>` +
        `<circle cx="32" cy="32" r="9.4" fill="none" stroke="${p.hi}" stroke-width=".8" stroke-dasharray="1.4 2.6"/>` +
        `<path d="M39.5 24.5L33.6 33.6 30.4 30.4z" fill="${p.bright}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<path d="M24.5 39.5L30.4 30.4 33.6 33.6z" fill="${p.dark}" stroke="${p.ink}" stroke-width=".6"/>` +
        `<circle cx="32" cy="32" r="1.8" fill="${p.hi}" stroke="${p.ink}" stroke-width=".6"/>`;
      return { c2, c3: `<circle cx="37.6" cy="26.4" r=".8" fill="#fffef8"/>` };
    },
    candelero(p) {
      // Candelero de siete lámparas (Ḥăzṓn Hiṯgallū́ṯ 1:12): el tallo, tres brazos curvos a cada lado y su base
      let brazos = "", llamas = "";
      for (const rx of [4.2, 8.4, 12.6]) brazos += `<path d="M${num(32 - rx)} 21v4a${rx} ${rx} 0 0 0 ${num(2 * rx)} 0v-4" fill="none" stroke="${p.mid}" stroke-width="1.6"/>`;
      for (const x of [19.4, 23.6, 27.8, 32, 36.2, 40.4, 44.6]) llamas += `<path d="M${x} 20.6c-1.3-1.4-1.1-3.3 0-4.8 1.1 1.5 1.3 3.4 0 4.8z" fill="#ffb54a" stroke="${p.ink}" stroke-width=".35"/>`;
      const c2 = brazos + `<path d="M32 21v21" stroke="${p.mid}" stroke-width="2"/>` +
        `<path d="M25 46.5c0-2.6 3-4.5 7-4.5s7 1.9 7 4.5z" fill="${p.mid}" stroke="${p.ink}" stroke-width=".8"/>` + llamas;
      return { c2, c3: `<circle cx="32" cy="16.4" r=".9" fill="#fffef8"/>` };
    },
  };

  // --- Recipientes / marcos por ranura (reliquia, sello, aura) ---
  function marcoReliquia(p, ctx) {
    const { u, tier, lod, familia } = ctx;
    const sw = lod === 0 ? 1.5 : 1.15;
    const ext = "20,6 44,6 58,20 58,44 44,58 20,58 6,44 6,20";
    const mid = "22,9.5 42,9.5 54.5,22 54.5,42 42,54.5 22,54.5 9.5,42 9.5,22";
    let c0 = "";
    if (tier >= 4) c0 += `<circle cx="32" cy="32" r="29" fill="url(#${u}g)" opacity="${tier === 5 ? ".62" : ".32"}"/>`;
    c0 += `<polygon points="${ext}" fill="${p.ink}" opacity=".45"/>`;
    let c1 = `<polygon points="${ext}" fill="url(#${u}r)" stroke="${p.ink}" stroke-width="${sw}"/>` +
      `<polygon points="${mid}" fill="url(#${u}d)" stroke="${p.rimHi}" stroke-opacity="${tier >= 3 ? ".82" : ".52"}" stroke-width="${lod === 0 ? 1.1 : 0.9}"/>`;
    if (lod >= 1) {
      if (familia === "navegacion_rutas") {
        c1 += `<path d="M32 6.5v3M32 54.5v3M6.5 32h3M54.5 32h3" stroke="${p.rimHi}" stroke-width="1.2" stroke-linecap="round"/>`;
      } else if (familia === "cantos_fundamento_luz") {
        c1 += `<path d="M20 6l2.5 3.5M44 6l-2.5 3.5M58 20l-3.5 2.5M58 44l-3.5-2.5M44 58l-2.5-3.5M20 58l2.5-3.5M6 44l3.5-2.5M6 20l3.5 2.5" stroke="${p.ink}" stroke-opacity=".42" stroke-width=".8"/>`;
      } else if (familia === "botanica_tierra" && tier >= 2) {
        c1 += `<circle cx="20" cy="6.8" r="1.1" fill="${p.rimHi}"/><circle cx="44" cy="6.8" r="1.1" fill="${p.rimHi}"/><circle cx="20" cy="57.2" r="1.1" fill="${p.rimHi}"/><circle cx="44" cy="57.2" r="1.1" fill="${p.rimHi}"/>`;
      } else if (familia === "escriba_manuscritos" && tier >= 2) {
        c1 += `<rect x="13" y="13" width="38" height="38" rx="4" fill="none" stroke="${p.rimHi}" stroke-opacity=".28" stroke-width=".75"/>`;
      }
    }
    if (tier >= 3) {
      c1 += `<circle cx="32" cy="34" r="17" fill="${p.ink}" opacity=".38"/>`;
      if (lod >= 1) c1 += `<circle cx="32" cy="32" r="19.5" fill="none" stroke="${p.rimHi}" stroke-opacity=".42" stroke-width=".7" stroke-dasharray="2.5 2.5"/>`;
    }
    if (tier >= 4) {
      c1 += `<circle cx="32" cy="32" r="18" fill="url(#${u}g)" opacity="${tier === 5 ? ".55" : ".38"}"/>`;
    }
    if (lod === 2 && tier >= 2) {
      // Micro-grabado de bisel interior a 200 px
      c1 += `<polygon points="23.5,11.5 40.5,11.5 52.5,23.5 52.5,40.5 40.5,52.5 23.5,52.5 11.5,40.5 11.5,23.5" fill="none" stroke="${p.rimHi}" stroke-opacity=".28" stroke-width=".55"/>`;
    }
    let c3 = `<path d="M20.5 7.5h23M8 20.5l12-12" fill="none" stroke="#fffef8" stroke-opacity="${tier >= 2 ? ".65" : ".38"}" stroke-width="1.2" stroke-linecap="round"/>`;
    if (tier >= 2 && lod >= 1) {
      c3 += `<path d="M12 24l12-12" fill="none" stroke="#fffef8" stroke-opacity=".26" stroke-width="2.2" stroke-linecap="round"/>`;
    }
    if (tier >= 4) {
      c3 += `<circle cx="32" cy="7.8" r="1.5" fill="#fffef8"/><circle cx="56.2" cy="32" r="1.2" fill="${p.rimHi}"/><circle cx="7.8" cy="32" r="1.2" fill="${p.rimHi}"/>`;
    }
    if (tier === 5) {
      c3 += `<polygon points="${ext}" fill="none" stroke="url(#${u}i)" stroke-width="1.5" opacity=".88"/>` +
        `<circle cx="15" cy="15" r="1.4" fill="#fffef8"/><circle cx="49" cy="49" r="1.3" fill="#b8fff0"/>`;
    }
    return { c0, c1, c3 };
  }

  function marcoSello(p, ctx) {
    const { u, tier, lod } = ctx;
    const sw = lod === 0 ? 1.5 : 1.1;
    let c0 = tier >= 4 ? `<circle cx="32" cy="32" r="29" fill="url(#${u}g)" opacity="${tier === 5 ? ".62" : ".34"}"/>` : "";
    c0 += `<circle cx="32" cy="32.8" r="26.5" fill="${p.ink}" opacity=".42"/>`;
    let c1 = `<circle cx="32" cy="32" r="26" fill="url(#${u}r)" stroke="${p.ink}" stroke-width="${sw}"/>` +
      `<circle cx="32" cy="32" r="23.2" fill="none" stroke="${p.rimHi}" stroke-width="${lod === 0 ? 1.1 : 0.95}" stroke-dasharray="${lod === 0 ? "2.6 2.6" : "1.8 2.2"}" opacity=".85"/>` +
      `<circle cx="32" cy="32" r="20.6" fill="url(#${u}d)" stroke="${p.rimDk}" stroke-width="1"/>`;
    if (tier >= 2) {
      c1 += `<path d="M14 23a20 20 0 0 1 25-10" fill="none" stroke="#fffef8" stroke-opacity=".42" stroke-width="1.6" stroke-linecap="round"/>`;
    }
    if (tier >= 3) {
      c1 += `<circle cx="32" cy="34" r="16" fill="${p.ink}" opacity=".36"/>` +
        `<circle cx="32" cy="32" r="18.6" fill="none" stroke="${p.rimHi}" stroke-opacity=".4" stroke-width=".75"/>`;
    }
    if (tier >= 4) {
      c1 += `<circle cx="32" cy="32" r="17.5" fill="url(#${u}g)" opacity="${tier === 5 ? ".55" : ".36"}"/>`;
    }
    if (lod === 2 && tier >= 2) {
      c1 += `<circle cx="32" cy="32" r="24.8" fill="none" stroke="${p.ink}" stroke-opacity=".3" stroke-width=".55" stroke-dasharray=".8 1.6"/>`;
    }
    let c3 = `<path d="M17 15a21 21 0 0 1 21-4" fill="none" stroke="#fffef8" stroke-opacity="${tier >= 2 ? ".65" : ".36"}" stroke-width="1.3" stroke-linecap="round"/>`;
    if (tier >= 4) {
      c3 += `<circle cx="32" cy="6.6" r="1.4" fill="#fffef8"/><circle cx="32" cy="57.4" r="1.2" fill="${p.rimHi}"/>`;
    }
    if (tier === 5) {
      c3 += `<circle cx="32" cy="32" r="25.8" fill="none" stroke="url(#${u}i)" stroke-width="1.5" opacity=".9"/>` +
        `<circle cx="13" cy="20" r="1.3" fill="#fffef8"/><circle cx="51" cy="44" r="1.3" fill="#b8fff0"/>`;
    }
    return { c0, c1, c3 };
  }

  function marcoAura(p, ctx) {
    const { u, tier, lod, h } = ctx;
    const ang1 = -24 + (h % 14);
    const ang2 = 22 + ((h >> 3) % 16);
    let c0 = `<circle cx="32" cy="32" r="27" fill="url(#${u}g)" opacity="${tier >= 4 ? ".82" : ".62"}"/>` +
      `<circle cx="32" cy="32" r="20.5" fill="${p.deep}" opacity="${p.L1 > 0.65 ? ".81" : ".56"}"/>`;
    let c1 = `<ellipse cx="32" cy="32" rx="25" ry="11.5" transform="rotate(${ang1} 32 32)" fill="none" stroke="${p.mid}" stroke-width="${lod === 0 ? 1.6 : 1.25}" opacity=".78"/>`;
    if (tier >= 2) {
      c1 += `<ellipse cx="32" cy="32" rx="23.5" ry="10.5" transform="rotate(${ang2} 32 32)" fill="none" stroke="${p.bright}" stroke-width="1" opacity=".68"/>`;
    }
    if (tier >= 3) {
      c1 += `<circle cx="32" cy="32" r="22" fill="none" stroke="${p.rimHi}" stroke-opacity=".46" stroke-width=".85" stroke-dasharray="3 3"/>`;
    }
    if (tier >= 4) {
      c1 += `<circle cx="32" cy="32" r="25.5" fill="none" stroke="${p.hi}" stroke-opacity=".38" stroke-width=".9"/>`;
    }
    if (lod === 2 && tier >= 2) {
      c1 += `<ellipse cx="32" cy="32" rx="26.4" ry="8.5" transform="rotate(${ang1 + 52} 32 32)" fill="none" stroke="${p.hi}" stroke-opacity=".34" stroke-width=".6" stroke-dasharray="1.8 2.6"/>`;
    }
    let c3 = `<circle cx="14" cy="20" r="1.2" fill="${p.hi}" opacity=".85"/>`;
    if (tier >= 3) c3 += `<circle cx="50" cy="43" r="1.3" fill="${p.bright}" opacity=".85"/>`;
    if (tier >= 4) c3 += `<circle cx="48" cy="18" r="1.4" fill="#fffef8"/><circle cx="16" cy="45" r="1.1" fill="${p.hi}"/>`;
    if (tier === 5) {
      c3 += `<ellipse cx="32" cy="32" rx="26.2" ry="12.2" transform="rotate(${ang1 - 8} 32 32)" fill="none" stroke="url(#${u}i)" stroke-width="1.35" opacity=".88"/>`;
    }
    return { c0, c1, c3 };
  }

  // --- Degradados con ID único por instancia (solo los referenciados; cero filtros, cero IDs fijos) ---
  function crearDefs(u, p, tier, cuerpo) {
    let d = "";
    if (cuerpo.includes(`url(#${u}m)`)) {
      d += `<linearGradient id="${u}m" x1="15%" y1="10%" x2="85%" y2="90%"><stop offset="0%" stop-color="${p.bright}"/><stop offset="48%" stop-color="${p.mid}"/><stop offset="100%" stop-color="${p.dark}"/></linearGradient>`;
    }
    if (cuerpo.includes(`url(#${u}r)`)) {
      d += `<linearGradient id="${u}r" x1="10%" y1="8%" x2="90%" y2="92%"><stop offset="0%" stop-color="${p.rimHi}"/><stop offset="46%" stop-color="${p.rim}"/><stop offset="100%" stop-color="${p.rimDk}"/></linearGradient>`;
    }
    if (cuerpo.includes(`url(#${u}d)`)) {
      d += `<radialGradient id="${u}d" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="${mix(p.mid, p.deep, 0.52)}"/><stop offset="68%" stop-color="${p.deep}"/><stop offset="100%" stop-color="${p.ink}"/></radialGradient>`;
    }
    if (cuerpo.includes(`url(#${u}g)`)) {
      const op1 = tier >= 3 ? ".75" : ".55", op2 = tier >= 3 ? ".38" : ".22", c0 = tier >= 3 ? p.hi : p.bright;
      d += `<radialGradient id="${u}g" cx="50%" cy="46%" r="52%"><stop offset="0%" stop-color="${c0}" stop-opacity="${op1}"/><stop offset="48%" stop-color="${p.mid}" stop-opacity="${op2}"/><stop offset="100%" stop-color="${p.mid}" stop-opacity="0"/></radialGradient>`;
    }
    if (cuerpo.includes(`url(#${u}i)`)) {
      d += `<linearGradient id="${u}i" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#fff9df"/><stop offset="28%" stop-color="${p.bright}"/><stop offset="55%" stop-color="#8ff7e4"/><stop offset="78%" stop-color="#d9beff"/><stop offset="100%" stop-color="#ffe8a6"/></linearGradient>`;
    }
    return d ? `<defs>${d}</defs>` : "";
  }

  function componer(pieza, opts) {
    const it = pieza || {};
    const op = opts || {};
    const tam = Math.max(16, Math.min(512, Number(op.tam) || 96));
    const lod = tam <= 44 ? 0 : tam <= 140 ? 1 : 2;
    const rarKey = RAREZAS[it.rareza] ? it.rareza : "comun";
    const rar = RAREZAS[rarKey];
    const ran = RANURAS[it.ranura] ? it.ranura : "reliquia";
    const fam = it.familia || "cantos_fundamento_luz";
    const sp = it.svg_params || {};
    const motKey = sp.motivo || it.motivo || "cabujon";
    const poder = Number(it.poder_base) || 25;
    const boostPoder = Math.max(0, Math.min(1, (poder - 25) / 75));
    const h = hash(it.id || it.nombre || motKey);
    const u = op.uid ? String(op.uid).replace(/[^a-zA-Z0-9_-]/g, "") : "o" + (++_seq).toString(36);
    const p = construirPaleta(it, rar);
    const ctx = { ranura: ran, familia: fam, rareza: rarKey, tier: rar.tier, lod, u, h, tam, boostPoder };

    const fnMotivo = MOTIVOS[motKey] || MOTIVOS.cabujon;
    const res = fnMotivo(p, ctx) || {};

    let c0 = "", c1 = "", c2 = "", c3 = "";
    if (res.reemplazaMarco) {
      c0 = res.c0 || "";
      c1 = res.c1 || "";
      c2 = res.c2 || "";
      c3 = res.c3 || "";
      if (rar.tier >= 5 && !c0.includes("url(#")) {
        c0 = `<circle cx="32" cy="32" r="28" fill="url(#${u}g)" opacity=".55"/>` + c0;
      }
      if (rar.tier === 5 && lod >= 1) {
        c3 += `<circle cx="14" cy="18" r="1.2" fill="#fffef8"/><circle cx="50" cy="46" r="1.2" fill="#b8fff0"/>`;
      }
    } else {
      const marco = ran === "sello" ? marcoSello(p, ctx) : ran === "aura" ? marcoAura(p, ctx) : marcoReliquia(p, ctx);
      c0 = marco.c0 + (res.c0 || "");
      c1 = marco.c1 + (res.c1 || "");
      const sombra = (rar.tier >= 3 && res.c2)
        ? `<g transform="translate(1 1.7)" opacity=".28">${res.c2.replace(/fill="(?!none")[^"]*"/g, `fill="${p.ink}"`).replace(/stroke="(?!none")[^"]*"/g, `stroke="${p.ink}"`)}</g>`
        : "";
      c2 = sombra + (res.c2 || "");
      c3 = marco.c3 + (res.c3 || "");
    }

    if (lod === 2 && rar.tier >= 3) {
      c3 += `<circle cx="32" cy="32" r="28.6" fill="none" stroke="${rar.tier === 5 ? `url(#${u}i)` : p.rimHi}" stroke-opacity="${rar.tier >= 4 ? ".36" : ".2"}" stroke-width=".55" stroke-dasharray="1 3"/>`;
    }
    if (boostPoder > 0.15) {
      c0 = `<circle cx="32" cy="32" r="29" fill="url(#${u}g)" opacity="${num(0.25 + boostPoder * 0.45)}"/>` + c0;
    }

    return { tam, rarKey, rar, ran, motKey, u, p, c0, c1, c2, c3, label: esc(it.nombre || motKey) };
  }

  // --- Función principal pura: arteOla7(pieza, { tam, uid }) → cadena SVG ---
  function arteOla7(pieza, opts) {
    const k = componer(pieza, opts);
    const cuerpo = `<g class="ao7-c0">${k.c0}</g><g class="ao7-c1">${k.c1}</g><g class="ao7-c2">${k.c2}</g><g class="ao7-c3">${k.c3}</g>`;
    const defs = crearDefs(k.u, k.p, k.rar.tier, cuerpo);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${k.tam}" height="${k.tam}" class="ao7-svg ao7-r-${k.rarKey} ao7-s-${k.ran}" data-rareza="${k.rarKey}" data-ranura="${k.ran}" data-motivo="${esc(k.motKey)}" role="img" aria-label="${k.label}">${defs}${cuerpo}</svg>`;
  }

  // --- Variante en 2 capas HTML-componibles (base + relieve) para 3D real en GPU sin animar <g> internos ---
  function arteOla7Capas(pieza, opts) {
    const k = componer(pieza, opts);
    const u2 = k.u + "_";
    const baseBody = `<g class="ao7-c0">${k.c0}</g><g class="ao7-c1">${k.c1}</g>`;
    const relBody = `<g class="ao7-c2">${k.c2}</g><g class="ao7-c3">${k.c3}</g>`.replace(new RegExp(`url\\(#${k.u}([mrdgi])\\)`, "g"), `url(#${u2}$1)`);
    const defsBase = crearDefs(k.u, k.p, k.rar.tier, baseBody);
    const defsRel = crearDefs(u2, k.p, k.rar.tier, relBody);
    const base = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${k.tam}" height="${k.tam}" class="ao7-svg ao7-svg-base ao7-r-${k.rarKey} ao7-s-${k.ran}" data-rareza="${k.rarKey}" data-ranura="${k.ran}" data-motivo="${esc(k.motKey)}" role="img" aria-label="${k.label}">${defsBase}${baseBody}</svg>`;
    const relieve = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${k.tam}" height="${k.tam}" class="ao7-svg ao7-svg-relieve ao7-r-${k.rarKey} ao7-s-${k.ran}" aria-hidden="true">${defsRel}${relBody}</svg>`;
    return { base, relieve };
  }

  const API = { arteOla7, arteOla7Capas, MOTIVOS, RAREZAS, RANURAS, paleta: construirPaleta };
  // en el lector, solo en el navegador: window.BiExArteOla7 (en Node, la misma API queda en globalThis.BiExArteOla7)
  raiz.BiExArteOla7 = API;
})(typeof globalThis !== "undefined" ? globalThis : window);
