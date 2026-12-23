/* Loads the built arcade in jsdom, stubs canvas/SVG geometry and audio, and
   drives every experiment to completion with the bot. Catches runtime errors
   a pure-logic suite cannot see. */
import { JSDOM, VirtualConsole } from 'jsdom';
import { readFileSync } from 'fs';

const html = readFileSync(new URL('../dist/best-guess-lab.html', import.meta.url).pathname, 'utf8');
const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', (e) => errors.push('jsdomError: ' + (e.message || e)));

const dom = new JSDOM(html, {
  runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(win) {
    win.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, {
      get: (t, k) => {
        if (k === 'createImageData' || k === 'getImageData')
          return (w, h) => ({ data: new Uint8ClampedArray(Math.max(4, Math.abs(w | 0) * Math.abs(h | 0) * 4)), width: w, height: h });
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
        if (k === 'measureText') return () => ({ width: 10 });
        if (k === 'canvas') return { width: 1, height: 1 };
        if (k in t) return t[k];
        return () => undefined;
      },
      set: (t, k, v) => { t[k] = v; return true; }
    });
    win.SVGElement.prototype.getTotalLength = () => 100;
    win.SVGElement.prototype.getPointAtLength = (l) => ({ x: l, y: l });
    win.Element.prototype.scrollIntoView = () => {};
    win.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
    win.cancelAnimationFrame = (id) => clearTimeout(id);
    win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    // no real Web Audio in jsdom; the engine already no-ops and logs
    win.AudioContext = undefined; win.webkitAudioContext = undefined;
  }
});

const { window } = dom;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
function check(name, cond, detail) {
  const ok = !!cond;
  console.log(`  ${ok ? '\x1b[32mPASS\x1b[0m' : '\x1b[31mFAIL\x1b[0m'}  ${name}${detail ? '  \x1b[2m' + detail + '\x1b[0m' : ''}`);
  if (!ok) failures++;
}

await wait(400);

console.log('\n\x1b[1mboot\x1b[0m');
check('page scripts executed', !!window.App && !!window.PM);
check('engine reachable', window.PM && window.PM.GAMES.length === 5);
check('all five experiments registered', window.App && Object.keys(window.App.games).length === 5,
  window.App ? Object.keys(window.App.games).join(', ') : '');
check('rail rendered', window.document.querySelectorAll('#rail .card').length === 5);
check('hero circuit drawn', window.document.querySelectorAll('#hero-circuit svg *').length > 18,
  window.document.querySelectorAll('#hero-circuit svg *').length + ' svg nodes');
check('audio engine present', !!window.PMAudio && typeof window.PMAudio.tone === 'function');
check('fx engine present', !!window.PMFX && typeof window.PMFX.burst === 'function');
check('scoring wired to HUD', window.App.score && typeof window.App.award === 'function');
check('no errors during boot', errors.length === 0, errors[0] || '');

console.log('\n\x1b[1mbot playthroughs\x1b[0m');
window.App.demoMode = true;
const budgets = { colour: 12000, grid: 60000, pincer: 30000, gradient: 14000, ignition: 60000 };
for (const g of window.PM.GAMES) {
  const before = errors.length;
  window.App.open(g.id);
  const t0 = Date.now();
  while (!window.App.results[g.id] && Date.now() - t0 < budgets[g.id]) await wait(150);
  const done = !!window.App.results[g.id];
  check(`${g.n} · ${g.title}`, done && errors.length === before,
    done ? `finished in ${((Date.now() - t0) / 1000).toFixed(1)}s` : (errors[before] || 'did not finish'));
  if (done) {
    const r = window.App.results[g.id];
    check(`    ${g.id} result is finite`, !JSON.stringify(r).includes('null') &&
      (JSON.stringify(r).match(/-?\d+\.?\d*/g) || []).every((n) => isFinite(parseFloat(n))));
    check(`    ${g.id} debrief rendered`, !!window.document.querySelector('#stage .debrief'));
  }
}

console.log('\n\x1b[1maudio + visual aids\x1b[0m');
const A = window.PMAudio, FX = window.PMFX;
const names = new Set(A.log.map((e) => e.name));
check('sound fired during play', A.log.length > 50, A.log.length + ' audio events, ' + names.size + ' kinds');
check('beating drone drove game I', A.count('drone:set') > 5, A.count('drone:set') + ' chroma updates');
check('pads sounded distinct notes in game II',
  new Set(A.log.filter((e) => e.name === 'tone' && e.detail.type === 'triangle').map((e) => e.detail.freq)).size >= 4);
check('gate sweep used in game III', A.count('noise') > 3);
check('ignition chime fired', A.count('ignite') > 0, A.count('ignite') + ' ignitions');
check('medals sounded', A.count('medal') === 5, A.count('medal') + ' of 5');
check('every outcome also fired a visual', FX.count('pop') > 20 && FX.count('burst') > 10,
  FX.count('pop') + ' pops, ' + FX.count('burst') + ' bursts');
check('score accumulated', window.App.score.points > 0,
  window.App.score.points + ' pts, best streak ' + window.App.score.best);

console.log('\n\x1b[1msummary\x1b[0m');
const s = window.PM.session.summarise(window.App.results);
check('index computed from all five', s.completed === 5, `index ${s.constructionIndex}, band ${s.band}`);
check('index in range', s.constructionIndex >= 0 && s.constructionIndex <= 100);
check('summary panel rendered', !!window.document.querySelector('#summary-body .summary'));
check('no uncaught errors overall', errors.length === 0, errors.slice(0, 3).join(' | '));

if (errors.length) { console.log('\n\x1b[31merrors:\x1b[0m'); errors.slice(0, 8).forEach((e) => console.log('  ' + e)); }
console.log(`\n${failures ? '\x1b[31m' + failures + ' failing\x1b[0m' : '\x1b[32mall smoke checks passed\x1b[0m'}\n`);
dom.window.close();
process.exit(failures ? 1 : 0);
