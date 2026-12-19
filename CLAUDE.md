# Biblia Exacta · lector y Escudriña (instrucciones para Claude en este repositorio)

Todo en español. Este repositorio es público y se publica solo: cada cambio que entra en `main` lo despliega Cloudflare Pages en
bibliaexacta.pages.dev en alrededor de un minuto y el sitio oficial lo muestra. Por eso nada entra en `main` sin revisión.

## Quién trabaja aquí
- **BiEx** (dueño, cuenta `cristianteologo`) con su Claude: sus sesiones siguen la guía del Taller de BiEx y publican en `main`.
  Al empezar revisan las propuestas abiertas (`gh pr list`) y no tocan los archivos de una propuesta abierta sin acordarlo.
- **Colaboradores** (Neon) con su propio Claude: trabajan siempre en una rama propia y proponen; nunca empujan a `main`
  (la regla de la rama lo impide) y nunca a `gh-pages`.

## Camino de una propuesta (colaboradores)
1. Toma una tarea del tablero de la guía del colaborador (documento que comparte BiEx) y márcala «En curso».
2. Rama desde el `main` más reciente: `git fetch origin && git switch -c neon/<clave>-<tema> origin/main`.
3. Abre enseguida la propuesta en borrador (draft pull request) con la clave en el título («AF33 · Ventana del poder»):
   el borrador avisa que esos archivos están ocupados.
4. Cambios pequeños, un tema por propuesta, sin reformatear archivos enteros (el diff muestra solo lo que cambia).
5. Después del último cambio de `app.js`, `juego.js`, `app.css`, `busqueda.js` o `intro.js`: `python3 wix/sellar.py`
   (huellas de versión, política de seguridad de `index.html` y `datos/archivos.json`). La revisión automática falla si falta.
6. Prueba: `python3 -m http.server 8766` en la raíz, `node .github/pruebas/humo.js` y `node .github/pruebas/atras.js`; capturas en teléfono (360 y 412 px) y en
   escritorio, a 3× de densidad.
7. Marca la propuesta como lista. BiEx la revisa (con su Claude) y la aprueba; al fusionarla, se publica sola.
8. Si `main` cambió: `git fetch origin && git rebase origin/main`. Nunca `push --force` en ramas ajenas; en la propia,
   `--force-with-lease`.

## Antes de dar por bueno un cambio visual (blindaje, BiEx, 12-dic-2026)
BiEx, 12-dic-2026, ante la píldora de quién lee encimada en la esquina y las cifras cortadas: «otra vez un error por no verificación visual
de los protocolos de diseño de errores que ya se han superado para no repetir». El protocolo del 2-dic (`equipo/APRENDIZAJES.md` de
`biex-equipo`) vivía en un archivo que nadie lee al empezar; desde ahora va aquí, que toda sesión lee:
1. **Capturas a 3× en el estado real, no en el vacío**: con sesión de Escudriña, otros lectores, una sala abierta y los íconos del juego a la
   vista (servidor local `npx wrangler dev --local` de `biex-juego` y cuentas de invitado locales; nunca en producción), en 360, 412 y 1280 px,
   y mirarlas una por una antes de proponer. Un cambio que solo se vio sin sesión no está visto.
2. **Los 9 tamaños de letra y todas las letras** (Lectura clara, Cálamo, Cálamo suave, Tinta y Para dislexia) con los dos interlineados, en lo
   que cambia de tamaño: un arreglo comprobado solo con el tamaño por defecto no está hecho (así volvieron los cortes de #145 y #158).
3. **Nada flotante encima de otro flotante ni del texto en reposo**, y ningún texto cortado dentro de su caja (`overflow: hidden` lo esconde y
   `pantallas.js` no lo ve: solo mide el desborde lateral de la página).
4. **Cada fallo que encuentre BiEx deja su guarda** en `.github/pruebas/` en la misma propuesta que lo arregla.

## Al cerrar cada chat (desde el 3-dic-2026; para todos: BiEx con su Claude, los colaboradores y cada sesión)
1. Antes de la última respuesta se verifica lo pendiente: las propuestas abiertas de cada repositorio del proyecto al que tengas
   acceso, el tablero de lo que sigue y las últimas entradas de las bitácoras (estas dos, en `biex-equipo`).
2. La última respuesta da el orden sugerido de lo que sigue y dice que se puede hacer en el orden que BiEx determine.
3. Cada cosa va con su línea, el modelo y el nivel con que se abre; su mensaje para seguir vive en `equipo/CONTINUIDAD.md` de
   `biex-equipo` (desde el 11-dic-2026), que cada sesión deja al día antes de cerrar: en el chat basta escribir «Sigue con <línea>».
4. Lo que espera una decisión de BiEx va aparte, como preguntas breves.

## Reglas de publicación (desde el 27-nov-2026)
- Nada entra en `main` sin la revisión automática en verde, para nadie: ni BiEx, ni Neon, ni las sesiones de Claude. Nunca
  `--admin` ni otra manera de saltar la regla. Un tema por propuesta y propuestas pequeñas.
- Las bitácoras, los aprendizajes, las continuaciones, las respuestas a auditorías y las propuestas de diseño van al repositorio
  privado `biex-equipo`, nunca a este (es público y Cloudflare publica su raíz). La revisión automática lo comprueba.
- La descripción de cada propuesta también es pública: dice solo qué cambia y cómo se probó; el porqué interno y todo lo
  que hable del método van a `biex-equipo`.
- Todo dato que la página lee del servidor existe con ese nombre exacto en el servidor (contrato de datos); si no se puede
  comprobar, no se usa ni se muestra.

## Lo que no se toca sin acordarlo con BiEx
- `datos/` (se genera con las herramientas privadas del Taller; nunca a mano).
- `wix/`, `sw.js`, `_headers`, `functions/`, `.github/` y la política de seguridad de `index.html`.
- El servidor del juego, Cloudflare y los datos de las cuentas (los colaboradores no tienen acceso, a propósito).
- Los textos de la traducción y todo lo que explique el método de BiEx.
- Nunca secretos, claves ni datos personales en el repositorio (es público).

La revisión falla si una propuesta toca `datos/`, `wix/`, `sw.js`, `_headers`, `functions/` o `.github/` sin la etiqueta
«acordado» puesta por la cuenta dueña del repositorio (`datos/archivos.json` no cuenta: lo escribe el sello). La sesión de BiEx
la pone solo cuando BiEx acordó ese cambio; un colaborador la pide.

## Reglas de BiEx para todo cambio
- Alta definición, nada borroso: vectorial (SVG, CSS, texto) siempre que se pueda; nada rasterizado se amplía.
- Fluidez sin gastar batería: solo `transform` y `opacity` en lo que se mueve, y solo en elementos HTML (nunca animar un `g` o un
  `path` dentro de un SVG); nada dentro del texto cambia de tamaño mientras se lee; en los eventos de desplazamiento no se lee el
  diseño (se mide antes y se guarda); nunca `:has()` con un descendiente en un contenedor grande; lo que se actualiza a menudo
  cambia su texto en su sitio; lo ambiental se pausa fuera de la pantalla, con la pestaña oculta o con «Sin animaciones», y lo
  que se pausa siempre tiene su camino de vuelta. **Para ganar fluidez nunca se detiene una animación** (BiEx, 12-dic-2026: «a ver cómo
  optimizamos jamás sin detener las animaciones, hacer que se vuelvan más lentas las animaciones es válido sólo como último recurso»): se
  optimiza (solo `transform` y `opacity`, nada que repinte degradados, sombras o mezclas en cada cuadro, nada que escriba variables en la
  raíz a cada paso, ninguna transición CSS encima de un movimiento que ya suaviza el código, cuadros al ritmo de la pantalla y suavizado
  por tiempo); hacerla más lenta, solo como último recurso.
- **Ninguna ventana mal aprovechada** (BiEx, 12-dic-2026, ante una ventana a pantalla entera con medio cuadro vacío: «no quiero ventanas
  así mal optimizadas, mal aprovechadas»): lo breve flota a la medida de su contenido (`.modal.flot`; en teléfono, la ventana que cabe
  holgada flota sola) y nada deja grandes vacíos.
- Ninguna barra de desplazamiento ni movimiento lateral en ninguna parte, tampoco en las animaciones de entrada; probar de 280 a
  1280 px y con los 9 tamaños de letra.
- Diseño de lujo, simétrico y proporcionado (tipo estudio profesional); lo que se enfoca al saltar queda centrado entre las barras.
- Clases y variables CSS siempre con prefijo propio (nada de `.si`, `.on` o `.vacio` sueltos); se busca el choque antes de proponer.
- Atrás vuelve a la vista exacta; «Adelante» solo si hay una vista real; nada se recarga solo; las ventanas se cierran con ×, Esc y
  el gesto de atrás.
- Escudriña: nunca sensación de pérdida; todo avance de lectura se recompensa; los datos de las cuentas se conservan siempre; la
  interfaz muestra un bono solo con la misma condición que usa el servidor.
- Fuera del capítulo, los versos van en el formato de la Lectura.
- Lenguaje (lo básico; la lista completa está en la guía del colaborador): «verso» (no «versículo»), «Nueva Voluntad», fechas
  a.H.D. y d.H.D., nombres en su forma original con el tradicional entre [ ], las transliteraciones copiadas tal cual de los datos
  y nunca en mayúsculas, nunca «sorteo» («aleatoriamente», «aleatoriedad»).
- Arte: nunca estrellas de cinco puntas, cruces ni soles con rayos; se respetan los símbolos y las imágenes bíblicas.
- Discreción: ninguna autoría personal en nada público.
- **Nada del avance se pierde nunca** (BiEx, 11-dic-2026: «Nadie puede perder ni un solo verso marcado ni una letra de las notas… Y blinda
  para que jamás esto nos vuelva a ocurrir»). El navegador guarda aparte lo de cada sitio y lo de cada marco de otro sitio: todo cambio de
  dirección, de dominio o de cómo se abre el lector (marco, redirección, copia) lleva el traspaso sin pérdida (`traspaso/`, `wix/acceso.js`,
  el cargador headless) y lo prueba `node .github/pruebas/traspaso.js`, con el almacenamiento dividido encendido (Playwright lo apaga por
  defecto: así no se vio en L35). Los versos leídos, las notas y la nube van también a la cuenta (el servidor une, nunca quita por su
  cuenta) con respaldo cada 8 h, y ninguna marca manda una petición sola (`node .github/pruebas/peticiones.js`).

## Herramientas
- `python3 wix/sellar.py`: sella versiones y la política de seguridad (siempre después del último cambio).
- `node .github/pruebas/humo.js`: prueba de humo (vistas principales sin errores de consola ni desplazamiento lateral).
- `node .github/pruebas/atras.js`: Atrás vuelve a la vista exacta (mismo verso, mismo lugar ±1 px, sin saltos intermedios);
  también las herramientas y enlaces de las ventanas, Escudriña y la vista incrustada. `SOLO=` o `VISTA=` repasan una parte.
- `node .github/pruebas/pantallas.js`: ningún desborde lateral de 280 a 1280 px, con los 9 tamaños de letra y en Pergamino
  (puerto 8766; `ANCHOS=280` o `RUTAS='#/planes'` repasan una parte).
- `node .github/pruebas/lenguaje.js`: lenguaje público en todo texto que no es traducción (necesita `acorn` y `acorn-walk`).
  Una excepción se anota en la misma prueba, con el texto exacto y su motivo.
- `node .github/pruebas/enlaces.js` y `node .github/pruebas/nombres.js`: ningún archivo propio que falte y ningún nombre sin
  declarar (ESLint `no-undef`; necesita `eslint@9` y `globals`).
- `node .github/pruebas/proporciones.js`: nada desproporcionado entre lo que va junto, en cada vista y ventana, con los 9 tamaños de
  letra (412 y 1280 px; puerto 8766; `ANCHOS=412`, `TAMS=1,5,9` o `RUTAS='#/planes'` repasan una parte): el griego frente a la letra base
  (por la altura de la «o»), botones (ni menores de 24 px ni desmedidos, los de una fila iguales, los de solo ícono cuadrados),
  etiquetas y títulos (cada nivel menor que el anterior, ninguno de más de 4 renglones). `AUTOPRUEBA=1` comprueba que la prueba ve lo
  desproporcionado puesto a propósito. Cada caso conocido está en la misma prueba con su motivo y lo que falta para quitarlo.
- `node .github/pruebas/calidad.js`: en cada vista, ningún 404, ninguna imagen ni lienzo ampliado a 3× y axe-core WCAG A y AA
  (puerto 8766; necesita `axe-core@4.14.1`; `PASES='412 dark'` o `RUTAS='#/planes'` repasan una parte). Cada caso conocido
  está en la misma prueba con su motivo.
- `node .github/pruebas/css.js`: ninguna clase nueva compartida entre `app.css` y el CSS de `juego.js`, ningún `:has()` sobre
  la raíz de la página, animaciones solo de `transform` y `opacity` y sin nombres repetidos (necesita `css-tree@3`).
- `node .github/pruebas/capitular.js`: en todos los capítulos, la letra capitular es la primera letra del verso 1 (con sus signos
  de apertura) y no falta cuando el verso empieza con letra; también, ningún error de la página al pasar de capítulo (puerto 8766;
  `TODO=1` repasa Textual y Lectura en las dos disposiciones; `LIBROS='JHN 1JN'` repasa una parte).
- `node .github/pruebas/arranque.js`: el arranque de la app instalada (L44): un solo negro, #050505, en los manifiestos, `index.html`, la
  cortina y la presentación; el logo de la cortina igual a `icono/icono.svg`, a 128 px y centrado como la pantalla de arranque del sistema;
  los íconos con su fondo y su zona segura; la salida solo con `transform` y `opacity`, cuando la vista ya tiene algo y nunca de golpe
  (puerto 8766; `?arranque` la muestra en el navegador).
- `node .github/pruebas/encabezado.js`: la banda del libro (L43): en el capítulo 1, de 280 a 760 px, con los tamaños 1, 5 y 9 y las letras
  Lectura clara, Para dislexia y Tinta, usa el ancho (las cifras y el anillo grandes, que no cambian con el tamaño de lectura), ninguna
  palabra se parte entre renglones y nada se sale ni se encima; desde el capítulo 2 sigue plegada. Y la barra del capítulo (L43 (2)): de 280
  a 412 px, con los 9 tamaños y las tres letras, en 1 Tesalonicenses 2 y Revelación 2, el título del libro y el filtro («Todos · 878») sin
  puntos suspensivos, sin recorte ni palabras partidas (si el filtro no cabe, quita la cuenta y luego el nombre), y en el texto del
  capítulo ningún texto cortado (puerto 8766; `ANCHOS=412`, `TAMS=1,9`, `LETRAS=dislexia`, `RUTAS='#/MAT/1'` o `SOLO=barra` repasan una
  parte; `AUTOPRUEBA=1` comprueba que ve la banda angosta del 12-dic y el título de la barra cortado como antes).
- `node .github/pruebas/zona.js`: la zona de activación del verso y su flecha (L43): en tramos de versos cortos (1 Tesalonicenses 5:13–24 y
  YÔḥānā́n 11:33–37), recorridos de a pocos píxeles, de golpe y hacia arriba, en 360, 412 y 1280 px, con los tamaños 1 y 9 (y 5 en 412), en las
  dos vistas y con y sin sesión simulada: la flecha se ve solo con la zona sobre el texto, centrada en ella, quieta y sin tocar el texto; cada
  número que toca la zona tiene su halo y ninguno de más; el verso activo es el último que la tocó (AC10) y sigue mientras se ve; con sesión,
  la misma zona y el «Leído» con todos sus versos (puerto 8766; `ANCHOS=412`, `TAMS=1,9`, `VISTAS=continuo`, `SESION=1` o
  `RUTAS='1TH/5:13-24'` repasan una parte; `AUTOPRUEBA=1` comprueba que ve los halos que faltan y la flecha corrida).
- `node .github/pruebas/banda.js`: la barra del capítulo pegada arriba tapa el texto que pasa detrás (L43, 18-dic-2026): en 640 × 900, 768 × 1024,
  844 × 390 y 412 × 915, con los tamaños 1, 5 y 9 y en Oscuro y Pergamino, a media página la barra está pegada y la última capa de su fondo
  tapa al menos el 88 % (antes era un cristal del 70 % y, donde el desenfoque no se pinta, los versos se leían nítidos detrás). Puerto 8766;
  `VISTAS=768x1024`, `TAMS=1,9`, `TEMAS=dark` o `RUTAS='#/TIT/1'` repasan una parte; `AUTOPRUEBA=1` comprueba que ve el cristal del 70 %.
- `.github/workflows/revision.yml`: la revisión automática de cada propuesta (sintaxis, JSON, sello, prueba de humo, contrato de
  datos, contrato de envío, lenguaje, archivos, nombres, CSS, Atrás, pantallas, proporciones, solapes, recortes, encabezado, zona, calidad y
  archivos protegidos).
- `node .github/pruebas/traspaso.js`: el avance guardado dentro del sitio oficial (las tres vías de antes y la copia headless) llega a la
  página propia sin perder nada, con el almacenamiento dividido de verdad (sirve sus propias páginas simuladas en 8766, 8768, 8769, 8770 y
  8791; necesita `playwright` y `python3`).
- `node .github/pruebas/peticiones.js`: presupuesto de peticiones de la cuenta (al abrir, una sola; marcar no manda nada en el momento; al
  salir, una; al volver antes de 15 min, ninguna; puerto 8792).
- `node .github/pruebas/peticiones_juego.js`: presupuesto de peticiones del juego para ver quién está. En vivo (la conexión de
  `/presentes/ws`, simulada): una hora leyendo abre una sola conexión y no consulta `/presentes` ni `/salas`; lo que reparte el servidor
  cambia la píldora y su ventana en el acto; con la pestaña quieta, la conexión se cierra a los 10 min sin gestos. De reserva (la conexión
  no abre): la píldora consulta cada 30 s. Puerto 8793; las respuestas de `/config` y `/yo`, en `peticiones_juego.json`.
- `node .github/pruebas/envio.js`: contrato de envío (necesita `acorn` y `acorn-walk`). Falla si la página manda al servidor, en el
  cuerpo de un POST o un PUT, un nombre que esa ruta no lee, o llama a una ruta que el servidor no tiene. Si la página va a mandar
  algo nuevo, se rehace `.github/contrato/envio.json` con `node .github/pruebas/envio.js --servidor <carpeta de biex-juego>` (lo
  hace BiEx con su Claude); lo que se manda a propósito sin que se lea va con su motivo en `.github/contrato/envio_excepciones.json`.
- `node .github/pruebas/contrato.js`: contrato de datos (necesita `acorn`, `acorn-walk` y `playwright`, y el sitio servido en
  127.0.0.1:8766). Falla si la página lee un nombre que no existe en ninguna parte. Si la página va a leer un dato nuevo del
  servidor, el nombre se comprueba en el código real del servidor y se rehace `.github/contrato/servidor.json` con
  `node .github/pruebas/contrato.js --servidor <carpeta de biex-juego>` (lo hace BiEx con su Claude: los colaboradores no tienen
  el servidor; lo piden por escrito). Un nombre del navegador se suma con su motivo a `.github/contrato/excepciones.json`.

---

Las Sagradas Escrituras no tienen por qué ser vendidas, por nadie, el Conocimiento Sagrado que puede conducir a Comprensión no es un negocio. Usted a partir de este momento tiene autorización expresa de imprimir todo el material de traducción presentado en este documento, siempre y cuando sea en Papel Ecológico [Revelación 11:18] –el fabricado con caña de azúcar puede ser una excelente alternativa–, y en lo posible con Tintas Ecológicas, para distribución y/o enseñanza gratuita [Hechos del espíritu Santo, capítulo 8, verso 20]. Dentro del texto queda prohibida cualquier clase de modificación o alteración intencional. Se permite el uso de citas completas mencionando debidamente los créditos a BiEx – Biblia Exacta ©™.
