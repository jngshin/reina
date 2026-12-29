// Packs the glasses' code. bundle() gives one JavaScript file in which three.js and three-vrm are the small stand-ins of lens/small.
//   node tools/glasses/build.mjs        (NP=<node_modules with esbuild>, or it fetches esbuild once)
// Run it after every change to the app, or the glasses keep the older Reina; bump-version.sh does.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let NP = process.env.NP; if (!NP) { const at = path.join(os.tmpdir(), 'reina-esbuild'); NP = path.join(at, 'node_modules'); if (!fs.existsSync(path.join(NP, 'esbuild'))) execFileSync('npm', ['i', '--silent', '--prefix', at, 'esbuild@0.25'], { stdio: 'inherit' }); }
const { build, transform } = await import(pathToFileURL(path.join(NP, 'esbuild/lib/main.js')));
const none = 'export const ';
const STAND_INS = { // what the small model has painted in already, or never wears
  'creases.js': none + 'makeCreases = () => {}', 'layers.js': none + 'makeLayers = () => {}', 'roomlight.js': none + 'makeRoomLight = () => ({ shine() {}, wear() {}, live() {} })', 'fire.js': none + 'makeFire = () => null, flame = () => 1', 'space.js': none + 'makeSpace = () => null', 'gait.js': none + 'makeGait = () => {}, JOG = 0', 'sit.js': none + 'makeSit = () => {}, makeSquat = makeSit, makeRide = makeSit, makeBelt = makeSit, SEAT = {}, SQUAT = SEAT, RIDE = SEAT',
  'glasses.js': none + 'makeGlasses = () => ({ show() {}, on: false }), glassesOn = () => false', 'rooms.js': none + 'lamp = [0, 0, [1.5, 1.3, 1]], PLAIN_LIGHT = { key: lamp, rim: lamp, fill: lamp, hemi: [0, 0, 0] }',
};
const small = { name: 'small', setup(b) {
  const at = (f) => path.join(root, 'lens/small', f);
  b.onResolve({ filter: /^three$/ }, () => ({ path: at('three.js') })); b.onResolve({ filter: /^@pixiv\/three-vrm$/ }, () => ({ path: at('vrm.js') })); b.onResolve({ filter: /GLTFLoader/ }, () => ({ path: at('body.js') }));
  b.onResolve({ filter: /\?v=\d+$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.split('?')[0]) }));
  b.onLoad({ filter: /\/hud\.js$/ }, ({ path: p }) => { // no filming or recording there
    let s = fs.readFileSync(p, 'utf8'); const cut = (from, to, by) => { const a = s.indexOf(from), b = s.indexOf(to, a); if (a < 0 || b < 0) throw new Error('hud.js changed, update build.mjs: ' + from); s = s.slice(0, a) + by + s.slice(b); };
    cut('const ROOM =', '\n', 'const ROOM = false;'); cut('const SPACE =', '\n', ''); cut('export const FILM =', '\n', 'const FILM = false, HUD = false;'); cut('    if (SPACE) { inSpace(); return; }', '\n', ''); cut('    if (ROOM) { inRoom(t); return; }', '\n  }\n', ''); cut('  function inSpace() {', '\n  }\n', 'if (0) {'); cut('  /* ---------- filming: buttons', '\n}\n', ''); return without(p, [], { SPACE: 'false' }, s); });
  // she never walks around a room there: what is only for that is taken out, and its switches are set for good
  const without = async (p, takeOut, fixed, s = fs.readFileSync(p, 'utf8')) => { for (const [from, to, by] of takeOut) { const a = s.indexOf(from), b = s.indexOf(to, a); if (a < 0 || b < 0) throw new Error(path.basename(p) + ' changed, update build.mjs: ' + from); s = s.slice(0, a) + by + s.slice(b); } s = s.replace(/ [+-] (aimYaw|aimPitch|st) \* [\d.]+( \* DEG)?/g, ''); return { contents: (await transform(s, { define: fixed, minifySyntax: true, target: 'es2022' })).code }; };
  b.onLoad({ filter: /\/avatar\.js$/ }, ({ path: p }) => without(p, [['const space =', '\n', ''], ['let walker = null', '\n', ''], ['  let brisk = 1;', '\n', ''], ['  const STRIDE =', '\n', ''], ['  let felt = null;', '  let movesSeen = 0;', ''], [', go = legsGo', ' bodyTilt', ','], ['    if (go) for (const n of STRIDE)', '    if (idle.up ||', ''], ['    // and one for her tie', '    const v = new THREE.Vector3(), group', ''], ['  /* ---------- in a real room (space.js)', '  // her standing height in metres', '']], { space: 'null', felt: 'null', walker: 'null', trip: 'null', sit: 'null', seat: 'null', hung: '1', skirt: 'null', legsGo: '0', aimYaw: '0', aimPitch: '0', go: '0', st: '0', still: '1' }));
  // she always faces you there, so her hair never has to hang beside a turned head
  b.onLoad({ filter: /\/hair\.js$/ }, ({ path: p }) => without(p, [['const HANG =', '\n', ''], ['  vrm.scene.getWorldQuaternion(level)', '\n', ''], ['  function between(', '\n', ''], ['    const plumb =', '\n', ''], [' limit: L.bend', ' calm: layer', ''], ['  /* ---------- hanging', '  function step(dt)', ''], [' readHead();', '\n', ''], ['      if (b.hang)', '\n', '']], {}));
  b.onLoad({ filter: /\/hands\.js$/ }, ({ path: p }) => without(p, [['  lap: { from', '\n', ''], ['  knee: { from', '\n', ''], ['  under: { from', '\n', ''], ['  const closed =', '\n', ''], ['(run ? closed : carried)', ' : loose,', 'loose'], [', carried = flat(', '\n', ';']], {}));
  b.onLoad({ filter: /\/stance\.js$/ }, ({ path: p }) => without(p, [['  const onFloor =', '\n', ''], ['const now = stride?.at(0),', ' feet', 'const'], ['joint = makeGait(THREE)', ';', 'joint = 0'], ['    if (now) {', '    const y = drop(', ''], [' if (toes[', '\n', ''], ['  const rest =', '\n', ''], ['update, rest,', ' get', 'update,']], { now: 'null', sit: 'null' }));
  b.onLoad({ filter: /\/(creases|layers|roomlight|fire|glasses|rooms|mouth|space|gait|sit)\.js$/ }, ({ path: p }) => { const n = path.basename(p), src = fs.readFileSync(p, 'utf8'); return { contents: STAND_INS[n] || /export const EXTRA = .*/.exec(src)[0] + '\nexport const makeMouth = () => {};' }; }); // her extra mouth shapes are in the small model
} };
const opened = { name: 'opened', setup(b) { b.onLoad({ filter: /small\/unpack\.js$/ }, () => ({ contents: 'export const unpack = (d) => window.reinaStart.open(d.buffer);' })); } }; // the page has the opener already
export async function bundle(entry, { minify = true, write } = {}) { const r = await build({ entryPoints: [path.join(root, entry)], bundle: true, format: 'esm', minify, write: false, plugins: [...(entry === 'lens/main.js' ? [opened] : []), small], target: 'es2022', legalComments: 'none', logLevel: 'error' }); if (write) fs.writeFileSync(write, r.outputFiles[0].contents); return Buffer.from(r.outputFiles[0].contents); }

/* ---------- what the glasses download ----------
   lens/her.bin   her movement, the drawing and the layout (lens/main.js and all it imports)
   lens/mind.bin  the phone app without its screens: thinking, memory, games, ears and voice (index.html, brain mode)
   lens/mystery.bin, lens/minigames.bin, lens/sums.bin  games and arithmetic (with the jokes), fetched when they first come up
   All are packed much tighter than a web server would; lens/index.html opens them. */
const tight = (text) => { const f = path.join(os.tmpdir(), `reina-pack-${process.pid}`); fs.writeFileSync(f, text); const out = execFileSync('xz', ['--format=lzma', '--lzma1=preset=9e,lc=3,lp=0,pb=0,nice=273', '-c', f], { maxBuffer: 1e9 }); fs.rmSync(f); return out; };
async function mind() {
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), swap = (s, a, b) => { if (!s.includes(a)) throw new Error('index.html changed, update build.mjs: ' + a); return s.replace(a, b); };
  let code = /<script type="module">([\s\S]*?)<\/script>/.exec(page)[1]; const persona = /<script type="text\/plain" id="persona">[\s\S]*?<\/script>/.exec(page)[0];
  code = swap(code, 'const LENS=window.LENS||null;', 'const LAPI=window["LE"+"NS"];').replace(/\bLENS\./g, 'LAPI.').replace(/\bLENS\b/g, 'true'); // so that what only the phone needs is dropped
  code = swap(code, "const IN_ROOM=new URLSearchParams(location.search).get('space')==='1';", ''); code = code.replace(/\nconst (ALONG|COME)=.*/g, ''); code = swap(code, 'const NO_EARS=LENS||IN_ROOM;'.replace('LENS', 'true'), '').replace(/\bNO_EARS\b/g, 'true'); code = code.replace(/\broomStep\('[^']*'\);/g, '');
  code = swap(code, /const NO_EYES=.*?;/.exec(code)?.[0] || 'NO_EYES', 'const NO_EYES=false;'); code = swap(code, "const box=document.getElementById('recList');if(!box)return;", 'return;const box=null;'); // the recording pages, and the list of recordings
  const sdk = { name: 'sdk', setup(b) { b.onResolve({ filter: /anthropic-sdk\.js/ }, () => ({ path: path.join(root, 'lens/small/claude.js') })); b.onResolve({ filter: /^\.\/(mystery|minigames|sums|jokes)\.js\?/ }, (a) => ({ path: path.join(root, 'lens/small', a.path.split('?')[0]) })); b.onLoad({ filter: /mystery-cases\.js$/ }, () => ({ contents: 'export const BACKUP_CASES = [];' })); b.onResolve({ filter: /^\.\/(hud|rooms|avatar)\.js/ }, (a) => ({ path: a.path, external: true })); b.onResolve({ filter: /\?v=\d+$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.split('?')[0]) })); } };
  const r = await build({ stdin: { contents: code, resolveDir: root }, bundle: true, format: 'esm', minify: true, charset: 'utf8', write: false, plugins: [sdk], define: { IN_ROOM: 'false' }, target: 'es2022', legalComments: 'none', logLevel: 'error' });
  const body = /<body>([\s\S]*)<\/body>/.exec(page)[1].replace(/<details id="(wardrobe|recBox)">[\s\S]*?<\/details>/g, '').replace(/<button[^>]* id="(keyBtn|elBtn|reset|forget|trDl|logSave|prefsDone)"[^>]*>[^<]*<\/button>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/ (style|title|aria-[\w-]+|placeholder|auto\w+|spellcheck|role|rows)="[^"]*"/g, '').replace(/<(p|h1|h2|ol|summary|b)>[\s\S]*?<\/\1>/g, '').replace(/>[^<>]+(?=<\/(button|label|p|a)>)/g, '>').replace(/\n\s*/g, '\n'); // the phone's explanations and labels: nobody sees them there
  return `${body}${persona}<script type="module">${r.outputFiles[0].text.replace(/<\/script/g, '<\\/script')}</script>`;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sizes = {}, put = (n, d) => { fs.writeFileSync(path.join(root, 'lens', n), d); sizes[n] = d.length; };
  const [her, thoughts] = await Promise.all([bundle('lens/main.js'), mind()]); put('her.bin', tight(her)); put('mind.bin', tight(thoughts));
  for (const g of ['mystery', 'minigames', 'sums']) { const d = tight(await bundle(`lens/small/${g}-whole.js`)); fs.writeFileSync(path.join(root, `lens/${g}.bin`), d); console.log(`${g}.bin`.padEnd(13), (d.length / 1024).toFixed(1).padStart(6), 'KB, only when used'); }
  // the page itself, with the opener written into it
  const opener = await build({ entryPoints: [path.join(root, 'lens/small/start.js')], bundle: true, format: 'iife', minify: true, write: false, target: 'es2022', logLevel: 'error' }), page = path.join(root, 'lens/index.html');
  fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace(/<script id="start">[\s\S]*?<\/script>/, () => `<script id="start">${opener.outputFiles[0].text.trim()}</script>`).replace(/(<img id="still"[^>]* src=")[^"]*/, (_, a) => `${a}data:image/avif;base64,${fs.readFileSync(path.join(root, 'lens/still.avif')).toString('base64')}`)); sizes['index.html'] = zlib.gzipSync(fs.readFileSync(page), { level: 9 }).length;
  for (const n of ['reina.bin', 'icon.png', 'sw.js']) if (fs.existsSync(path.join(root, 'lens', n))) sizes[n] = fs.statSync(path.join(root, 'lens', n)).size;
  const all = Object.values(sizes).reduce((a, b) => a + b, 0); for (const n in sizes) console.log(n.padEnd(12), (sizes[n] / 1024).toFixed(1).padStart(7), 'KB'); console.log('in all'.padEnd(12), (all / 1024).toFixed(1).padStart(7), 'KB'); if (all > 300 * 1024) console.log('MORE THAN 300 KB');
}
