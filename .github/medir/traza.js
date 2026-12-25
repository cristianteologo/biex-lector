// Lee una traza del navegador: cuánto trabaja cada hilo, por tipo de trabajo, entre dos momentos
const GR = (n) => /^V8\.(Compile|Parse|Finaliz|.*Lazy)|^v8\.(compile|parse)|V8\.CompileCode|CompileFunction/i.test(n) ? "compilar"
  : /GC|Scaveng/i.test(n) ? "memoria" : /^(UpdateLayoutTree|Document::updateStyle|StyleRecalc|ParseAuthorStyleSheet|InvalidateStyle|ScheduleStyle)/.test(n) ? "estilo"
  : /^(Layout$|LayoutShift|IntersectionObserver)/.test(n) || /^Layout/.test(n) ? "maqueta" : /^(PrePaint|Paint|Layerize|UpdateLayer|CompositeLayers|Commit|PaintImage)/.test(n) ? "pintar"
  : /^ParseHTML/.test(n) ? "html" : /^(FunctionCall|EvaluateScript|v8\.|V8\.|EventDispatch|TimerFire|FireAnimationFrame|RunMicrotasks|FireIdleCallback|MinorMS|HandlePostMessage)/.test(n) ? "guion" : "otros";
function hilos(ev) { const T = new Map(); for (const e of ev) if (e.ph === "M" && e.name === "thread_name") T.set(e.pid + ":" + e.tid, e.args.name); return T; }
// tiempo propio (sin lo de dentro) de cada suceso del hilo principal de la página, recortado a [a, b] (microsegundos)
function propio(ev, hilo, a, b, clave) {
  const l = ev.filter((e) => e.ph === "X" && e.pid + ":" + e.tid === hilo && e.ts < b && e.ts + (e.dur || 0) > a).sort((x, y) => x.ts - y.ts || (y.dur || 0) - (x.dur || 0)), S = {}, pila = [];
  const suma = (k, v) => { S[k] = (S[k] || 0) + v; }, rec = (e) => Math.max(0, Math.min(b, e.ts + (e.dur || 0)) - Math.max(a, e.ts));
  for (const e of l) { while (pila.length && pila[pila.length - 1].ts + (pila[pila.length - 1].dur || 0) <= e.ts) pila.pop(); const d = rec(e); suma(clave(e), d); if (pila.length) suma(clave(pila[pila.length - 1]), -d); pila.push(e); }
  return S;
}
async function empieza(c, cats) { await c.send("Tracing.start", { transferMode: "ReturnAsStream", traceConfig: { recordMode: "recordAsMuchAsPossible", includedCategories: cats } }); }
async function termina(c) {
  const fin = new Promise((ok) => c.once("Tracing.tracingComplete", ok)); await c.send("Tracing.end"); const { stream } = await fin, tr = [];
  for (;;) { const r = await c.send("IO.read", { handle: stream, size: 1 << 20 }); tr.push(r.base64Encoded ? Buffer.from(r.data, "base64") : Buffer.from(r.data)); if (r.eof) break; }
  await c.send("IO.close", { handle: stream }); const o = JSON.parse(Buffer.concat(tr).toString()); return Array.isArray(o) ? o : o.traceEvents;
}
const CATS = ["devtools.timeline", "disabled-by-default-devtools.timeline", "v8", "v8.execute", "blink", "disabled-by-default-v8.compile", "disabled-by-default-v8.gc", "blink.user_timing", "loading"];
module.exports = { GR, hilos, propio, empieza, termina, CATS };
