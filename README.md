# BiEx · Lector y analizador

Archivos públicos del lector de la Nueva Voluntad de **BiEx – Biblia Exacta**: la traducción del griego al español en su estado actual, verso por verso, y el análisis morfológico de cada palabra (forma, transliteración, lema, morfología, función en la oración, ediciones que la incluyen, formas del lema y concordancia).

El sitio oficial en Wix carga estos archivos desde Cloudflare Pages. Se generan automáticamente; no se editan a mano.

- `index.html`, `app.css`, `app.js`: la aplicación (sin dependencias).
- `datos/avance.json`: índice de libros y cifras de avance.
- `datos/libros/<LIBRO>.json`: texto de lectura de cada verso.
- `datos/analisis/<LIBRO>.json` y `datos/tablas.json`: análisis palabra por palabra.
- `busqueda.js`: el buscador (citas, libros, escenas, nombres, palabras griegas, conceptos y preguntas de ayuda); el lector lo carga al abrir la búsqueda.
- `datos/busqueda/`: índice del buscador (raíces de palabras por verso, nunca textos), conceptos, escenas y respuestas de ayuda.
- `datos/manuscritos/`: los manuscritos griegos más antiguos (hasta c. 400) de cada verso frente al texto base: transcripción y diferencias.
- `datos/cronologia.json`: orden de los libros, fechas de escritura y línea del tiempo.
- `intro.js` y `plantillas/`: presentación de apertura del sitio oficial.
- `wix/`: `acceso.js`, que el sitio oficial carga para abrir el lector desde cada página de libro, y las herramientas de la publicación, que no se sirven en el sitio (`_redirects`).
- `juego.js`: Escudriña, el juego de Biblia Exacta (el lector lo carga al abrir el juego o al leer con sesión). `datos/juego/<LIBRO>.json`: el texto de lectura limpio de cada verso para las pruebas del capítulo. `functions/api/juego/`: la puerta de Cloudflare Pages hacia el servidor del juego (privado). `privacidad.html`: qué datos guarda el juego.
- Alojamiento: Cloudflare Pages (bibliaexacta.pages.dev) publica cada envío a `main`; GitHub Pages (rama `gh-pages`) y jsDelivr quedan de respaldo.

## Créditos

Texto griego y datos morfológicos: TAGNT de STEPBible.org (Tyndale House, Cambridge), MACULA Greek Linguistic Datasets (Biblica) y SBLGNT (Society of Biblical Literature y Logos Bible Software), con licencia CC BY 4.0.

Transcripciones de los manuscritos: Center for New Testament Restoration [Centro para la Restauración del Nuevo Testamento] (CNTR, Alan Bunning), con licencia CC BY-SA 4.0. Los datos derivados de `datos/manuscritos/` (colación frente al texto base) se publican con la misma licencia, CC BY-SA 4.0.

Códigos Strong y formación de las palabras (`datos/lexico.json`): códigos Strong extendidos de TAGNT (STEPBible.org, Tyndale House, CC BY 4.0) y Strong's Exhaustive Concordance [Concordancia Exhaustiva de Strong] (James Strong, 1890), en los datos de Open Scriptures [Escrituras Abiertas] (CC BY-SA), con las familias morfológicas de BiEx. El léxico de estudio derivado se publica con licencia CC BY-SA 4.0.

Referencias cruzadas (`datos/refs/`): OpenBible.info, «Cross References» (CC BY), a partir del Treasury of Scripture Knowledge [Tesoro del Conocimiento de la Escritura] y ordenadas con los votos de su comunidad; organizadas por nivel y categoría por BiEx.

Ciudades del juego (`datos/lugares.json`): GeoNames (CC BY 4.0), con su departamento o estado (admin1).

Citas de la Antigua Voluntad (`datos/av/jnm/`), mientras BiEx la traduce: Septuaginta en español de Wilhelm [Guillermo] Jünemann Beckschäfer (traducida antes de 1938, año de su fallecimiento; dominio público), tomada del corpus paralelo GIL-UNAM (github.com/GIL-UNAM/SpanishParaphraseCorpora, CC0), alineada verso a verso a la numeración habitual. Se muestra como cita de otra traducción.

Buscador: para reconocer el vocabulario con que se recuerda un verso, el índice guarda raíces de palabras de Reina-Valera 1909 y 1865, World English Bible, King James Version y Berean Standard Bible (dominio público) y de la Biblia en Español Sencillo (© 2018 AudioBiblia.org, CC BY 4.0). Ninguno de esos textos se muestra.

Fechas de escritura de la línea del tiempo: John Arthur Thomas Robinson [J. A. T. Robinson], *Redating the New Testament* [Nueva datación de la Nueva Voluntad] (1976).

Traducción, transliteración y análisis: BiEx – Biblia Exacta ©™. Todos los derechos reservados.

Paisajes sonoros (`datos/audio/ambiente/`): composiciones instrumentales bajo dirección de BiEx – Biblia Exacta (2026), de distribución gratuita junto al lector.
