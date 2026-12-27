// Runs the depth model away from the page, so that the camera's picture stays smooth.
// Model: Depth Anything V2 Small, metric indoor (Apache-2.0). It gives metres, indoors.
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/', MODEL = 'https://huggingface.co/Rishabh12j/depth-anything-v2-metric-indoor-small-ONNX/resolve/9997d351b740748a0e9d6fa9ccd307a2d7553732/onnx/';
const W = 294, H = 518, MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];
let ort, session, input, output; const canvas = new OffscreenCanvas(W, H), g = canvas.getContext('2d', { willReadFrequently: true }), x = new Float32Array(3 * W * H);

async function fetched(file) { // kept on the phone, so a second test starts at once
  const url = MODEL + file, box = await caches.open('reina-depth').catch(() => null), kept = await box?.match(url); if (kept) return new Uint8Array(await kept.arrayBuffer());
  const r = await fetch(url); if (!r.ok) throw new Error('the model didn’t download (' + r.status + ')'); const all = +r.headers.get('content-length') || 0, parts = [], from = r.body.getReader(); let got = 0, said = 0;
  for (;;) { const { done, value } = await from.read(); if (done) break; parts.push(value); got += value.length; if (got - said > 1e6) { said = got; postMessage({ note: 'Downloading the depth model: ' + Math.round(got / 1e6) + (all ? ' of ' + Math.round(all / 1e6) : '') + ' MB' }); } }
  const out = new Uint8Array(got); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } await box?.put(url, new Response(out)).catch(() => {}); return out;
}
async function run() { const a = await session.run({ [input]: new ort.Tensor('float32', x, [1, 3, H, W]) }), t = a[output], d = new Float32Array(await t.getData()); t.dispose(); return d; }
async function open(on, file, why = '') {
  const bytes = await fetched(file); postMessage({ note: 'Starting the depth model…' });
  session = await ort.InferenceSession.create(bytes, { executionProviders: [on] }); input = session.inputNames[0]; output = session.outputNames[0]; await run(); postMessage({ ready: on, why });
}
const ready = (async () => {
  ort = await import(ORT + 'ort.webgpu.min.mjs'); ort.env.wasm.wasmPaths = ORT; ort.env.wasm.numThreads = 1;
  const gpu = await navigator.gpu?.requestAdapter().catch(() => null);
  let why = gpu ? 'no shader-f16' : 'no WebGPU'; // why the graphics chip wasn't used, for the result
  if (gpu?.features.has('shader-f16')) try { return await open('webgpu', 'model_fp16.onnx'); } catch (e) { why = e.message; }
  await open('wasm', 'model_quantized.onnx', why);
})();
ready.catch((e) => postMessage({ error: 'The depth model didn’t start: ' + e.message }));

onmessage = async ({ data: picture }) => {
  try {
    await ready; const from = performance.now(); g.drawImage(picture, 0, 0, W, H); picture.close(); const p = g.getImageData(0, 0, W, H).data, n = W * H;
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) x[c * n + i] = (p[i * 4 + c] / 255 - MEAN[c]) / STD[c];
    const d = await run(); postMessage({ depth: d.buffer, ms: performance.now() - from }, [d.buffer]);
  } catch (e) { postMessage({ error: 'The depth model stopped: ' + e.message }); }
};
