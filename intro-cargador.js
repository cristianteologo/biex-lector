/* BiEx · Presentación de apertura en el lector propio (bibliaexacta.pages.dev y la app instalada), con la misma política que la
   inserción del sitio oficial (wix/intro.plantilla.html): al día, como máximo 2 completas (separadas por 8 horas o más) y
   2 breves; 5 minutos como mínimo entre una y otra; una por visita; la completa solo al entrar por el inicio. Nunca dentro de
   un marco (el sitio oficial ya muestra la suya), sin conexión, para buscadores ni para navegadores automatizados.
   Para verla a voluntad: ?intro (completa), ?intro=breve o ?intro=quieta. wix/sellar.py pone la huella de intro.js.
   L44 (2) · la entrada de la app instalada (BiEx, 12-dic-2026: «hay un sobresalto en el ícono de BiEx, además esa primera pantalla
   debería ser espectacular, el logo se puede quedar pero debería ser en alta definición y totalmente armónica la entrada de esa pantalla
   como su salida»): la pantalla de arranque del sistema sigue en la página sin salto, con el mismo negro (#050505, el del manifiesto) y el
   mismo logo vectorial (copia de icono/icono.svg con sus ids con el prefijo bxa-), a 128 px y centrado, como lo dibuja Android. Mientras la
   página se prepara, el halo respira. La marca conserva el centro y la escala hasta que aparece el texto o se abre la puerta.
   La posición de la pantalla del sistema depende del aparato. Para ver la parte de la página: ?arranque. */
(function () {
  var NEGRO = "#050505";
  var LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" aria-hidden="true" focusable="false"><defs><radialGradient id="bxa-f" cx="50%" cy="46%" r="45%"><stop offset="0" stop-color="#1b1813"/><stop offset=".55" stop-color="#0f0e0c"/><stop offset="1" stop-color="#050505"/></radialGradient><linearGradient id="bxa-o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1dca6"/><stop offset=".5" stop-color="#d9b874"/><stop offset="1" stop-color="#a98545"/></linearGradient><radialGradient id="bxa-h" cx="50%" cy="50%" r="50%"><stop offset=".62" stop-color="#c9a865" stop-opacity="0"/><stop offset=".8" stop-color="#c9a865" stop-opacity=".16"/><stop offset="1" stop-color="#c9a865" stop-opacity="0"/></radialGradient><linearGradient id="bxa-ot" gradientUnits="userSpaceOnUse" x1="0" y1="189" x2="0" y2="327"><stop offset="0" stop-color="#f1dca6"/><stop offset=".5" stop-color="#d9b874"/><stop offset="1" stop-color="#a98545"/></linearGradient></defs><rect width="512" height="512" fill="url(#bxa-f)"/><circle cx="256" cy="256" r="210" fill="url(#bxa-h)"/><circle cx="256" cy="256" r="184" fill="none" stroke="url(#bxa-o)" stroke-width="7"/><circle cx="256" cy="256" r="170" fill="none" stroke="#c9a865" stroke-opacity=".35" stroke-width="1.6"/><path fill="url(#bxa-ot)" d="M182.03 255.53 183.29 253.76Q190.78 253.76 196.3 256.27Q201.82 258.77 204.87 263.15Q207.92 267.52 207.92 273.24Q207.92 279.23 204.66 284.05Q201.39 288.87 195.69 291.66Q189.99 294.46 182.84 294.46Q179.57 294.46 174.89 294.11Q170.21 293.77 166.3 293.77Q162.32 293.77 158.69 293.89Q155.07 294 152.17 294Q151.86 294 151.86 293.32Q151.86 292.63 152.17 292.63Q155.67 292.63 157.56 292.06Q159.46 291.49 160.21 289.78Q160.97 288.07 160.97 284.77V231.98Q160.97 228.68 160.27 227.03Q159.57 225.37 157.69 224.75Q155.82 224.12 152.31 224.12Q152.05 224.12 152.05 223.43Q152.05 222.75 152.31 222.75Q155.18 222.75 158.75 222.92Q162.32 223.09 166.3 223.09Q169.51 223.09 173.16 222.75Q176.8 222.41 180.13 222.41Q186.94 222.41 191.57 224.19Q196.19 225.96 198.6 229.26Q201 232.56 201 237.24Q201 243.57 196.09 248.56Q191.19 253.54 182.03 255.53ZM178.17 224.63Q175.85 224.63 174.43 225.24Q173.01 225.85 172.43 227.43Q171.86 229.02 171.86 232.21V254.56L167.86 253.73Q171.59 253.87 173.98 253.93Q176.38 253.99 176.64 253.99Q183.7 253.99 187 249.4Q190.3 244.81 190.3 238.2Q190.3 234 188.95 230.94Q187.61 227.88 184.94 226.26Q182.27 224.63 178.17 224.63ZM181 291.89Q189.08 291.89 192.76 287.72Q196.43 283.54 196.43 276.01Q196.43 267.54 192.06 262.19Q187.68 256.84 178.73 256.81Q177.02 256.78 174.19 256.85Q171.36 256.93 168.28 257.47L171.86 256.13V284.77Q171.86 287.2 172.48 288.8Q173.1 290.41 175.06 291.15Q177.02 291.89 181 291.89ZM220.75 294Q220.44 294 220.44 293.32Q220.44 292.63 220.75 292.63Q224.6 292.63 225.9 291.03Q227.2 289.42 227.2 284.77V264.05Q227.2 260.19 226.45 258.39Q225.69 256.59 223.69 256.59Q222.83 256.59 221.68 256.95Q220.54 257.31 219.13 257.97Q218.67 258.09 218.38 257.42Q218.1 256.75 218.47 256.61L234.84 249Q235.1 248.89 235.21 248.89Q235.69 248.89 236.18 249.36Q236.67 249.84 236.67 250.26Q236.67 251.48 236.56 254.78Q236.44 258.08 236.44 263.85V284.77Q236.44 289.42 237.76 291.03Q239.07 292.63 242.95 292.63Q243.29 292.63 243.29 293.32Q243.29 294 242.95 294Q240.76 294 237.89 293.89Q235.02 293.77 231.81 293.77Q228.71 293.77 225.84 293.89Q222.97 294 220.75 294ZM231.23 236.91Q228.32 236.91 226.62 235.28Q224.93 233.64 224.93 230.68Q224.93 227.97 226.62 226.37Q228.32 224.78 231.23 224.78Q234.1 224.78 235.66 226.37Q237.21 227.97 237.21 230.68Q237.21 236.91 231.23 236.91ZM302.32 294H252.84Q252.53 294 252.53 293.32Q252.53 292.63 252.84 292.63Q256.59 292.63 258.43 292.06Q260.26 291.49 260.88 289.78Q261.5 288.07 261.5 284.77V231.98Q261.5 228.68 260.88 227.03Q260.26 225.37 258.43 224.75Q256.59 224.12 252.84 224.12Q252.53 224.12 252.53 223.43Q252.53 222.75 252.84 222.75H300.3Q301.41 222.75 301.41 223.78L301.63 238.56Q301.63 238.82 301.05 238.9Q300.46 238.99 300.3 238.64Q298.97 232.14 294.99 228.94Q291 225.74 284.5 225.74H279.85Q277.04 225.74 275.39 226.35Q273.73 226.97 273.03 228.41Q272.33 229.86 272.33 232.25V284.31Q272.33 286.76 272.95 288.27Q273.57 289.78 274.97 290.44Q276.38 291.09 278.86 291.09H284.47Q292.17 291.09 296.97 287.35Q301.76 283.61 303.8 276.28Q303.88 275.94 304.52 276.08Q305.17 276.22 305.17 276.48Q304.71 279.69 304.38 284.1Q304.06 288.51 304.06 292.29Q304.06 294 302.32 294ZM295.93 268.2Q295.93 263.4 292.78 260.9Q289.62 258.39 283.15 258.39H267.17V255.48H283.33Q289.65 255.48 292.73 253.3Q295.82 251.12 295.82 247.03Q295.82 246.72 296.46 246.72Q297.1 246.72 297.1 247.03Q297.1 250.67 297.05 252.7Q296.99 254.73 296.99 256.95Q296.99 259.71 297.15 262.36Q297.3 265.02 297.3 268.2Q297.3 268.43 296.62 268.43Q295.93 268.43 295.93 268.2ZM341.13 294Q340.78 294 340.78 293.32Q340.78 292.63 341.13 292.63Q343.7 292.63 344.06 291.57Q344.41 290.51 342.84 288.19L323.72 259.46Q321.1 255.5 318.59 253.43Q316.07 251.36 314.07 251.36Q313.84 251.36 313.84 250.68Q313.84 250 314.07 250Q315.78 250 317.61 250.11Q319.43 250.22 321.14 250.22Q325.15 250.22 328.22 250.11Q331.28 250 333.81 250Q334.04 250 334.04 250.68Q334.04 251.36 333.81 251.36Q331.52 251.36 330.98 252.34Q330.44 253.32 332.1 255.81L351.14 284.54Q354.16 289 356.97 290.81Q359.77 292.63 361.77 292.63Q362.08 292.63 362.08 293.32Q362.08 294 361.77 294Q359.9 294 357.77 293.89Q355.64 293.77 353.8 293.77Q349.79 293.77 346.72 293.89Q343.65 294 341.13 294ZM313.21 294Q312.9 294 312.9 293.32Q312.9 292.63 313.21 292.63Q316.61 292.63 320.39 289.99Q324.16 287.35 327.51 282.78L335.6 271.68L337.13 273.12L330.03 283.55Q328.1 286.41 327.64 288.47Q327.19 290.54 328.51 291.59Q329.82 292.63 333.05 292.63Q333.39 292.63 333.39 293.32Q333.39 294 333.05 294Q330.43 294 327.98 293.89Q325.52 293.77 321.65 293.77Q318.92 293.77 317.28 293.89Q315.63 294 313.21 294ZM337.77 272.16 336.33 270.72 343.25 260.45Q346.37 255.99 345.79 253.68Q345.21 251.36 340.23 251.36Q340 251.36 340 250.68Q340 250 340.23 250Q342.97 250 345.42 250.11Q347.87 250.22 351.74 250.22Q354.47 250.22 356.12 250.11Q357.76 250 360.18 250Q360.49 250 360.49 250.68Q360.49 251.36 360.18 251.36Q356.86 251.36 353.09 253.96Q349.32 256.55 345.88 261.21Z"/></svg>';
  var CSS = "#biex-cortina .bxa-logo{position:absolute;left:50%;top:50%;width:128px;height:128px;margin:-64px 0 0 -64px;transition:transform .6s cubic-bezier(.2,.7,.2,1),opacity .45s ease}" +
    "#biex-cortina .bxa-logo svg{position:absolute;left:0;top:0;width:100%;height:100%;display:block}" +
    "#biex-cortina .bxa-luz{position:absolute;left:-18%;top:-18%;width:136%;height:136%;border-radius:50%;opacity:0;" +
    "background:radial-gradient(closest-side,rgba(232,207,148,0) 40%,rgba(232,207,148,.24) 53%,rgba(232,207,148,0) 74%);animation:bxa-respira 2.8s ease-in-out .6s infinite}" +
    "@keyframes bxa-respira{0%,100%{opacity:0}50%{opacity:1}}" +
    "#biex-cortina.bxa-sale .bxa-logo{opacity:0}" +
    "@media (prefers-reduced-motion:reduce){#biex-cortina .bxa-luz{animation:none}#biex-cortina.bxa-sale .bxa-logo{transform:none}}" +
    "html[data-mov=no] #biex-cortina .bxa-luz{animation:none}html[data-mov=no] #biex-cortina.bxa-sale .bxa-logo{transform:none}";
  try {
    if (window.__biexIntroDecidida) return; window.__biexIntroDecidida = true;
    if (window.top !== window.self) return;
    var app = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    var arranque = /[?&#]arranque(?:[&#=]|$)/.test(location.search + location.hash) || (app && !navigator.webdriver);
    var modo = decidir(app);
    if (!modo && !arranque) return;
    var c = document.createElement("div"), est = null, sb = null, fuera = false;
    c.id = "biex-cortina";
    c.style.cssText = "position:fixed;inset:0;z-index:2147483600;background:" + NEGRO + ";box-shadow:0 0 0 100vmax " + NEGRO + ";transition:opacity .5s";
    if (arranque) {
      est = document.createElement("style"); est.id = "biex-arranque"; est.textContent = CSS;
      document.documentElement.appendChild(est);
      c.innerHTML = '<div class="bxa-logo"><i class="bxa-luz"></i>' + LOGO + "</div>";
    }
    // El sistema puede seguir retirando su propia imagen cuando la web ya dibuja.
    // Primero solo el fondo. Si la vista está lista, salir sin encender otro sello.
    // Si sigue cargando, la puerta y la cortina comparten el mismo instante de entrada.
    if (app && arranque) {
      var logo = c.querySelector(".bxa-logo");
      logo.style.opacity = "0";
      c.biexRelevo = function (puerta) {
        if (puerta) {
          puerta.style.opacity = "0";
          c.biexSello = puerta;
        }
      };
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        setTimeout(function () {
          c.biexRelevo = null;
          if (!fuera && c.isConnected) logo.style.removeProperty("opacity");
          if (c.biexSello && c.biexSello.isConnected) {
            c.biexSello.style.transition = matchMedia("(prefers-reduced-motion: reduce)").matches ||
              document.documentElement.dataset.mov === "no" ? "none" : "opacity .4s";
            c.biexSello.style.removeProperty("opacity");
          }
        }, modo ? 550 : 1200);
      }); });
    }
    document.documentElement.appendChild(c);
    var quitar = function () {
      if (fuera || !c.parentNode) return; fuera = true;
      if (est) { c.style.transition = "opacity .5s ease .1s"; c.classList.add("bxa-sale"); }
      c.style.opacity = "0";
      setTimeout(function () { c.remove(); if (est && est.parentNode) est.remove(); if (!window.__biexIntro && sb && sb.parentNode) sb.remove(); }, est ? 700 : 550);
    };
    if (!modo) {
      // sin presentación: la cortina se va cuando la vista ya tiene algo (no el «Abriendo el códice…»), en su lugar (la vuelta a la
      // posición guardada terminó) y con sus letras (como mucho 1,2 s de espera por ellas); como mucho 4 s en total
      var t0 = Date.now();
      c.setAttribute("data-hasta", String(t0 + 4900)); // el rescate de app.js no la quita antes de su plazo
      var lista = function (t) {
        var v = document.getElementById("vista"), p = v && v.firstElementChild;
        return !!p && !p.classList.contains("cargando") && !v.querySelector(".libro .cargando") &&
          !document.documentElement.classList.contains("volviendo") && (t >= 1200 || !document.fonts || document.fonts.status === "loaded");
      };
      var mirar = function () { if (fuera) return; var t = Date.now() - t0; if ((t >= 320 && lista(t)) || t >= 4000) quitar(); else setTimeout(mirar, 60); };
      setTimeout(mirar, 60);
      return;
    }
    // (BiEx, 21-nov-2026, AF3) ninguna barra de desplazamiento mientras se prepara la presentación (asomaba medio segundo a la derecha)
    sb = document.createElement("style"); sb.id = "biex-sin-barras";
    sb.textContent = "html,body{overflow:hidden!important;scrollbar-width:none!important}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}";
    document.documentElement.appendChild(sb);
    // El rescate de pageshow también corre mientras se descarga intro.js. No debe destapar el lector entre dos escenas.
    c.setAttribute("data-hasta", String(Date.now() + 5500));
    setTimeout(function () { if (!window.__biexIntro) { s.setAttribute("data-cancelada", "1"); quitar(); } }, 4500);
    setTimeout(quitar, 30000);
    setTimeout(function () { if (sb.parentNode) sb.remove(); }, 60000); // salvaguarda: la página nunca queda sin desplazamiento
    var s = document.createElement("script");
    s.src = "intro.js?v=f7459fe0ae";
    s.async = true;
    s.setAttribute("data-modo", modo);
    s.onerror = quitar;
    document.head.appendChild(s);
  } catch (e) { /* sin permiso: el lector sigue sin presentación */ }

  // la presentación de hoy (null si no toca)
  function decidir(app) {
    try {
      var m = /[?&#]intro(?:=(completa|breve|quieta))?(?:[&#]|$)/.exec(location.search + location.hash), modo = null, n = Date.now();
      if (m) return m[1] || "completa";
      // Quien llega a un pasaje o comparación compartidos puede leerlos de inmediato.
      if (/^#\/(?:escudrina\/i\/[a-z0-9]{4,12}\/)?(?:[1-3A-Z]{3}\/\d+|sinopsis\/[1-3A-Z]{3}\.\d+\.\d+)(?:\/|$)/i.test(location.hash)) return null;
      if (navigator.onLine === false) return null;
      if (navigator.webdriver || /bot|crawl|spider|slurp|lighthouse|headless|prerender|preview|facebookexternalhit|embedly|whatsapp|telegram/i.test(navigator.userAgent)) return null;
      if (sessionStorage.getItem("biex:intro:visita")) return null;
      sessionStorage.setItem("biex:intro:visita", "1");
      // (BiEx, 21-nov-2026) en la app instalada, si se leía hace menos de 3 horas, se vuelve directo a la lectura
      var vu = JSON.parse(localStorage.getItem("biex:vista") || "null");
      if (app && vu && n - (+vu.t || 0) < 108e5) return null;
      var r = JSON.parse(localStorage.getItem("biex:intro:registro") || "{}"), hoy = new Date().toDateString();
      if (r.d !== hoy) { r.d = hoy; r.c = 0; r.b = 0; }
      var inicio = /^\/(index\.html)?$/.test(location.pathname) && /^#?\/?$/.test(location.hash);
      if (n - (r.u || 0) < 3e5) return null;
      if (inicio && (r.c || 0) < 2 && n - (r.tc || 0) >= 288e5) modo = "completa";
      else if ((r.b || 0) < 2) modo = "breve";
      if (!modo) return null;
      sessionStorage.setItem("biex:intro:previo", JSON.stringify(r));
      if (modo === "completa") { r.c = (r.c || 0) + 1; r.tc = n; } else r.b = (r.b || 0) + 1;
      r.u = n;
      localStorage.setItem("biex:intro:registro", JSON.stringify(r));
      return modo;
    } catch (e) { return null; } // sin almacenamiento: sin presentación
  }
})();
