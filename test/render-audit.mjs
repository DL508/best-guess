/* Records every canvas/SVG operation across full bot playthroughs and checks
   for the failure modes that produce blank or broken output. */
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'fs';

const html = readFileSync(new URL('../dist/best-guess-lab.html', import.meta.url).pathname, 'utf8');
const css = readFileSync(new URL('../src/styles.css', import.meta.url).pathname, 'utf8');

const ops = [], canvases = new Map(), badArgs = [], buffers = [];
const DRAW = new Set(['fillRect', 'strokeRect', 'fill', 'stroke', 'drawImage', 'putImageData', 'fillText', 'arc', 'lineTo', 'moveTo', 'bezierCurveTo', 'quadraticCurveTo', 'ellipse', 'rect']);
const vc = new VirtualConsole();
const errors = [];
vc.on('jsdomError', (e) => errors.push(String(e.message || e)));

const dom = new JSDOM(html, {
  runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(win) {
    win.HTMLCanvasElement.prototype.getContext = function () {
      const canvas = this;
      if (!canvases.has(canvas)) canvases.set(canvas, 0);
      const state = { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', filter: 'none', globalAlpha: 1 };
      function record(name, args, cv) {
        ops.push({ name, args });
        if (cv && DRAW.has(name)) canvases.set(cv, canvases.get(cv) + 1);
        for (const v of args) {
          if (typeof v === 'number' && !isFinite(v)) badArgs.push(`${name}(${args.join(', ')})`);
          if (v === undefined && name !== 'save' && name !== 'restore') badArgs.push(`${name} got undefined`);
        }
      }
      return new Proxy(state, {
        get(t, k) {
          if (k === 'canvas') return canvas;
          if (k in t) return t[k];
          if (k === 'createImageData' || k === 'getImageData')
            return (w, h) => ({ data: new Uint8ClampedArray(Math.max(4, Math.abs(w | 0) * Math.abs(h | 0) * 4)), width: w, height: h });
          if (k === 'createLinearGradient' || k === 'createRadialGradient')
            return (...a) => { record(k, a); return { addColorStop: (o, c) => record('addColorStop', [o, c]) }; };
          if (k === 'measureText') return () => ({ width: 10 });
          if (k === 'putImageData') return (img) => { record('putImageData', [], canvas); buffers.push(img); };
          return (...a) => record(k, a, canvas);
        },
        set(t, k, v) {
          t[k] = v;
          if ((k === 'fillStyle' || k === 'strokeStyle') && typeof v === 'string') record('set:' + k, [v], canvas);
          return true;
        }
      });
    };
    win.SVGElement.prototype.getTotalLength = () => 100;
    win.SVGElement.prototype.getPointAtLength = (l) => ({ x: l, y: l });
    win.Element.prototype.scrollIntoView = () => {};
    win.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
    win.cancelAnimationFrame = (id) => clearTimeout(id);
    win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    win.AudioContext = undefined; win.webkitAudioContext = undefined;
  }
});

const { window } = dom;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (name, cond, detail) => {
  console.log(`  ${cond ? '\x1b[32mPASS\x1b[0m' : '\x1b[31mFAIL\x1b[0m'}  ${name}${detail ? '  \x1b[2m' + detail + '\x1b[0m' : ''}`);
  if (!cond) fails++;
};

await wait(400);
window.App.demoMode = true;

const svgBad = new Set();
function scanSVG() {
  for (const n of window.document.querySelectorAll('svg *'))
    for (const at of n.attributes)
      if (/NaN|Infinity|undefined/.test(at.value)) svgBad.add(`<${n.tagName} ${at.name}="${at.value.slice(0, 50)}">`);
}

const perGame = {};
for (const g of window.PM.GAMES) {
  const o0 = ops.length;
  let svgSeen = 0, domSeen = 0, ctlSeen = 0;
  window.App.open(g.id);
  const t0 = Date.now();
  const tick = () => {
    scanSVG();
    const st = window.document.querySelector('#stage'); if (!st) return;
    svgSeen = Math.max(svgSeen, st.querySelectorAll('svg *').length);
    domSeen = Math.max(domSeen, st.querySelectorAll('*').length);
    ctlSeen = Math.max(ctlSeen, st.querySelectorAll('button, input, .pad, .opt, .attr').length);
  };
  while (!window.App.results[g.id] && Date.now() - t0 < 70000) { await wait(150); tick(); }
  tick();
  perGame[g.id] = { canvas: ops.length - o0, svg: svgSeen, dom: domSeen, ctl: ctlSeen };
}

console.log('\n\x1b[1minterface built per experiment\x1b[0m  \x1b[2m(a game that draws nothing is a blank game)\x1b[0m');
for (const g of window.PM.GAMES) {
  const p = perGame[g.id];
  check(`${g.n} · ${g.title}`, p.dom > 20 && p.ctl > 0,
    `${p.dom} elements, ${p.ctl} controls, ${p.canvas.toLocaleString()} raster ops, ${p.svg} vector nodes`);
}

console.log('\n\x1b[1mstimulus content\x1b[0m  \x1b[2m(a flat buffer is an invisible stimulus)\x1b[0m');
function spread(img) {
  const d = img.data; let n = 0, sum = 0, sq = 0;
  for (let i = 0; i < d.length; i += 4) { sum += d[i]; sq += d[i] * d[i]; n++; }
  return n ? Math.sqrt(Math.max(0, sq / n - (sum / n) ** 2)) : 0;
}
const spreads = buffers.map(spread), alive = spreads.filter((v) => v > 8).length;
check('generated stimuli carry real luminance structure', buffers.length > 0 && alive >= buffers.length * 0.8,
  `${alive}/${buffers.length} buffers with contrast, peak sd ${Math.max(0, ...spreads).toFixed(1)}`);

console.log('\n\x1b[1mgeometry\x1b[0m');
check('no NaN/Infinity in any canvas call', badArgs.length === 0, badArgs.slice(0, 3).join(' | ') || `${ops.length.toLocaleString()} ops clean`);
check('no NaN/undefined in any SVG attribute', svgBad.size === 0, [...svgBad].slice(0, 3).join(' | ') || 'all paths well-formed');
const dead = [...canvases.entries()].filter(([, n]) => n === 0).length;
check('every canvas gets drawn to', dead === 0, `${canvases.size} canvases, ${dead} never painted`);

console.log('\n\x1b[1mcolour\x1b[0m');
const declared = new Set([...css.matchAll(/^\s*(--[\w-]+)\s*:/gm)].map((m) => m[1]));
const usedCSS = new Set([...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]));
const INLINE = new Set(['--c', '--fill']);
const missing = [...usedCSS].filter((v) => !declared.has(v) && !INLINE.has(v));
check('every CSS variable used is declared', missing.length === 0, missing.join(', ') || `${declared.size} declared`);
const fills = ops.filter((o) => o.name.startsWith('set:')).map((o) => o.args[0]);
const badFill = fills.filter((f) => typeof f === 'string' && /NaN|undefined|var\(/.test(f));
check('canvas colours resolve to literals', badFill.length === 0, badFill.slice(0, 2).join(' | ') || `${new Set(fills).size} distinct colours`);
const greys = fills.filter((f) => /^rgb\((\d+),(\d+),(\d+)\)$/.test(f)).map((f) => f.match(/\d+/g).map(Number));
const neutral = greys.filter(([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b) < 6).length;
check('game I ramp passes through true neutral', neutral > 0, neutral + ' achromatic fills of ' + greys.length);

console.log('\n\x1b[1mtypography + assets\x1b[0m');
check('fonts requested', /Bricolage\+Grotesque/.test(html) && /IBM\+Plex/.test(html));
check('no network assets beyond fonts', !/<img|url\(http/.test(html), 'fully self-contained');
check('no uncaught errors during audit', errors.length === 0, errors[0] || '');

console.log(`\n${fails ? '\x1b[31m' + fails + ' failing\x1b[0m' : '\x1b[32mrender audit clean\x1b[0m'}\n`);
dom.window.close();
process.exit(fails ? 1 : 0);
