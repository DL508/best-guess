import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'fs';
const html = readFileSync(new URL('../dist/test-demo.html', import.meta.url).pathname, 'utf8');
const errors = []; const vc = new VirtualConsole();
vc.on('jsdomError', (e) => errors.push(String(e.message || e)));
const dom = new JSDOM(html, {
  runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) {
    w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: (t, k) => {
      if (k === 'createImageData' || k === 'getImageData') return (a, b) => ({ data: new Uint8ClampedArray(Math.max(4, Math.abs(a | 0) * Math.abs(b | 0) * 4)), width: a, height: b });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (k === 'measureText') return () => ({ width: 10 }); if (k in t) return t[k]; return () => {}; }, set: (t, k, v) => { t[k] = v; return true; } });
    w.SVGElement.prototype.getTotalLength = () => 100; w.SVGElement.prototype.getPointAtLength = (l) => ({ x: l, y: l });
    w.Element.prototype.scrollIntoView = () => {}; w.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
    w.cancelAnimationFrame = clearTimeout; w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    w.AudioContext = undefined; w.webkitAudioContext = undefined;
  }
});
const { window: w } = dom; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0; const check = (n, c, d) => { console.log(`  ${c ? '\x1b[32mPASS\x1b[0m' : '\x1b[31mFAIL\x1b[0m'}  ${n}${d ? '  \x1b[2m' + d + '\x1b[0m' : ''}`); if (!c) fails++; };
await wait(500);
const $ = (s) => w.document.querySelector(s);
console.log('\n\x1b[1mconsole boot\x1b[0m');
check('page loaded without error', errors.length === 0, errors[0] || '');
check('spec module present', !!w.PMSpec);
check('games registered', w.App && Object.keys(w.App.games).length === 5);

console.log('\n\x1b[1mspecification\x1b[0m');
check('spec ran and rendered', $('#spec-out').querySelectorAll('.spec-row').length >= 40, $('#spec-out').querySelectorAll('.spec-row').length + ' assertions');
check('zero failing assertions in-page', $('#spec-out').querySelectorAll('.spec-row.fail').length === 0);

console.log('\n\x1b[1maudio bench\x1b[0m');
check('audio checks rendered', $('#audio-out').querySelectorAll('.spec-row').length >= 6);
check('no failing audio check', $('#audio-out').querySelectorAll('.spec-row.fail').length === 0);
check('cue pad built', $('#audio-pad').querySelectorAll('button').length >= 12, $('#audio-pad').querySelectorAll('button').length + ' cues');
$('#drone-slider').value = 0; $('#drone-slider').dispatchEvent(new w.Event('input'));
check('drone reads silent at zero chroma', /silent/.test($('#drone-read').textContent), $('#drone-read').textContent);

$('#run-all').click();
console.log('\n\x1b[1msynthetic participants\x1b[0m');
let t0 = Date.now(); while ($('#persona-out').textContent.trim().length < 50 && Date.now() - t0 < 60000) await wait(200);
const ptxt = $('#persona-out').textContent;
check('persona panel populated', ptxt.length > 50);
check('all three personas reported', /Painter/i.test(ptxt) && /Bayesian/i.test(ptxt) && /Camera/i.test(ptxt));

console.log('\n\x1b[1mparameter sweep\x1b[0m');
let t1 = Date.now(); while ($('#landscape-out').querySelectorAll('.heat-cell').length === 0 && Date.now() - t1 < 90000) await wait(300);
const cells = $('#landscape-out').querySelectorAll('.heat-cell');
check('heatmap rendered', cells.length === 121, cells.length + ' cells');
check('an optimum is marked', $('#landscape-out').querySelectorAll('.heat-cell.best').length === 1);
const best = $('#landscape-out').querySelector('.heat-cell.best');
check('optimum is interior, not a corner', !!best && (() => { const i = [...cells].indexOf(best); const r = Math.floor(i / 11), c = i % 11; return r > 0 && r < 10 && c > 0 && c < 10; })());
check('no errors across all sections', errors.length === 0, errors.slice(0, 2).join(' | '));
console.log(`\n${fails ? '\x1b[31m' + fails + ' failing\x1b[0m' : '\x1b[32mconsole verified\x1b[0m'}\n`);
w.close(); process.exit(fails ? 1 : 0);
