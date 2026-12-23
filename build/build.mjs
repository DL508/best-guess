import { readFileSync, writeFileSync, mkdirSync } from 'fs';
const R = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const OUT = new URL('../dist/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,800&family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">`;
const page = ({ title, desc, css, body, scripts }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${desc}">
${FONTS}
<style>
${css}
</style>
</head>
<body>
${body}
<script>
${scripts.join('\n\n/* ------------------------------------------------------------------ */\n\n')}
</script>
</body>
</html>
`;
const engine = R('./pm-engine.js'), audio = R('./pm-audio.js'), fx = R('./pm-fx.js');
const core = R('./app-core.js'), gamesA = R('./games-a.js'), gamesB = R('./games-b.js'), styles = R('./styles.css');
writeFileSync(`${OUT}/best-guess-lab.html`, page({
  title: 'Best Guess — five experiments on perception and memory',
  desc: 'Five playable experiments built from the research on how memory constructs what you see.',
  css: styles, body: R('./body.html'),
  scripts: [engine, audio, fx, core, gamesA, gamesB, 'App.boot();']
}));
writeFileSync(`${OUT}/test-demo.html`, page({
  title: 'Best Guess — verification console',
  desc: 'Specification, synthetic participants, parameter sweep and a live bench for the five experiments.',
  css: styles + '\n\n/* ---- console ---- */\n' + R('./harness.css'),
  body: R('./harness-body.html'),
  scripts: [engine, audio, fx, R('./spec.js'), core, gamesA, gamesB, R('./harness.js')]
}));
const size = (f) => (readFileSync(f, 'utf8').length / 1024).toFixed(1) + ' kB';
console.log('best-guess-lab.html  ', size(`${OUT}/best-guess-lab.html`));
console.log('test-demo.html       ', size(`${OUT}/test-demo.html`));
