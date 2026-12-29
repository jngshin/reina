// How far off things in the camera's picture are, worked out away from the page so that the picture stays smooth (see hide.js).
// Model: Depth Anything V2 Small, metric indoor (Apache-2.0). It runs on the main processor: on an iPhone 17 Pro its graphics
// version doesn't start (tried Dec 28 2026), and this one takes about half a second for a picture of this size.
import { fit, spread } from './hide-math.js?v=20261229082248';
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/', MODEL = 'https://huggingface.co/Rishabh12j/depth-anything-v2-metric-indoor-small-ONNX/resolve/9997d351b740748a0e9d6fa9ccd307a2d7553732/onnx/model_quantized.onnx';
const W = 196, H = 350, N = W * H, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
const g = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true }), x = new Float32Array(3 * N); let ort, session, before = null;

async function model() { // 27 MB, kept on the phone
  const box = await caches.open('reina-depth').catch(() => null), kept = await box?.match(MODEL); if (kept) return new Uint8Array(await kept.arrayBuffer());
  const r = await fetch(MODEL); if (!r.ok) throw new Error('the model didn’t download (' + r.status + ')'); await box?.put(MODEL, r.clone()).catch(() => {}); return new Uint8Array(await r.arrayBuffer());
}
async function run() { const t = (await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, H, W]) }))[session.outputNames[0]], d = new Float32Array(t.data); t.dispose(); return d; }
const ready = (async () => {
  ort = await import(ORT + 'ort.wasm.min.mjs'); ort.env.wasm.wasmPaths = ORT; ort.env.wasm.numThreads = 1;
  session = await ort.InferenceSession.create(await model(), { executionProviders: ['wasm'] }); postMessage({ ready: true });
})();
ready.catch((e) => postMessage({ error: e.message }));

onmessage = async ({ data: { picture, eye, points } }) => {
  try {
    await ready; const from = performance.now(); g.drawImage(picture, 0, 0, W, H); picture.close(); const p = g.getImageData(0, 0, W, H).data;
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) x[c * N + i] = (p[i * 4 + c] / 255 - MEAN[c]) / STD[c];
    const d = await run(), f = fit(d, W, H, eye, points, before); if (f) before = f; const skin = f && spread(d, W, H, f);
    postMessage({ depth: f ? d.buffer : null, skin: f ? skin.buffer : null, fit: f, ms: performance.now() - from }, f ? [d.buffer, skin.buffer] : []);
  } catch (e) { postMessage({ error: e.message }); }
};
