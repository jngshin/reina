// Packs the glasses' code. bundle() gives one JavaScript file in which three.js and three-vrm are the small stand-ins of lens/small.
//   NP=<node_modules with esbuild> node tools/glasses/build.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { build } = await import(pathToFileURL(path.join(process.env.NP, 'esbuild/lib/main.js')));
const none = 'export const ';
const STAND_INS = { // what the small model has painted in already, or never wears
  'creases.js': none + 'makeCreases = () => {}', 'layers.js': none + 'makeLayers = () => {}', 'roomlight.js': none + 'makeRoomLight = () => ({ shine() {}, wear() {} })',
  'glasses.js': none + 'makeGlasses = () => ({ show() {}, on: false }), glassesOn = () => false', 'rooms.js': none + 'PLAIN_LIGHT = Object.fromEntries(["key", "rim", "fill"].map((k) => [k, [0, 0, [1.5, 1.3, 1]]]).concat([["hemi", [0, 0, 0]]]))',
};
const small = { name: 'small', setup(b) {
  const at = (f) => path.join(root, 'lens/small', f);
  b.onResolve({ filter: /^three$/ }, () => ({ path: at('three.js') })); b.onResolve({ filter: /^@pixiv\/three-vrm$/ }, () => ({ path: at('vrm.js') })); b.onResolve({ filter: /GLTFLoader/ }, () => ({ path: at('body.js') }));
  b.onResolve({ filter: /\?v=\d+$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.split('?')[0]) }));
  b.onLoad({ filter: /\/(creases|layers|roomlight|glasses|rooms|mouth)\.js$/ }, ({ path: p }) => { const n = path.basename(p), src = fs.readFileSync(p, 'utf8'); return { contents: STAND_INS[n] || /export const EXTRA = .*/.exec(src)[0] + '\nexport const makeMouth = () => {};' }; }); // her extra mouth shapes are in the small model
} };
export async function bundle(entry, { minify = true, write } = {}) { const r = await build({ entryPoints: [path.join(root, entry)], bundle: true, format: 'esm', minify, write: false, plugins: [small], target: 'es2022', legalComments: 'none', logLevel: 'error' }); if (write) fs.writeFileSync(write, r.outputFiles[0].contents); return Buffer.from(r.outputFiles[0].contents); }
