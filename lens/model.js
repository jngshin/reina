// Reina drawn live from her small 3D model, for smart glasses. She moves with the phone app's own code (avatar.js and what it
// uses): one Reina, one way of moving. tools/glasses/build.mjs swaps three.js and three-vrm for the small stand-ins in small/.
import { startAvatar } from '../avatar.js';
import { open } from './small/body.js';

const LEAD = 0.16; // how much further the picture reaches on the left, where her raised hand goes; hud.js puts it in its place
// size: points on the lens; she is drawn half as sharp again. voice(): what she is saying now, or null. scene(): {phase, you, ...}, as in index.html.
export function makeModel({ size = 264, voice = () => null, scene = () => ({}) }) {
  const canvas = document.createElement('canvas'); canvas.lead = LEAD; canvas.height = size * 1.5; canvas.width = Math.round(size * 1.5 * (1 + LEAD)); document.createElement('div').append(canvas);
  window.reinaVoice = voice; window.reinaScene = scene;
  const api = { canvas, ready: false, avatar: null, async load(data, key) {
    const file = await open(data, key); await new Promise((done, fail) => { api.avatar = startAvatar({ canvas, data: file, view: { zoom: 0.8, yaw: -0.22 }, manual: true, onReady: () => setTimeout(done), onFail: fail }); }); api.ready = true; api.update(1 / 30);
  }, update(dt) { if (api.ready) { api.avatar.step(dt); api.avatar.draw(); } } };

  // Keeps her smooth on a slow chip: when pictures come late for three seconds running, she is drawn less sharply rather than
  // less often. gap: ms since the last picture. If less sharp doesn't make it faster, the chip wasn't the trouble and she's sharp again.
  const steps = [1.5, 1.25, 1, 0.8]; let step = 0, n = 0, sum = 0, late = 0, first = 0, done = false;
  api.pace = (gap) => {
    if (done || !api.ready || gap > 250) return; sum += gap; if (++n < 30) return; const mean = sum / n; n = sum = 0;
    if (mean < 38) { late = 0; return; } if (++late < 3) return; late = 0; first ||= mean;
    if (step < steps.length - 1) step++; else { done = true; if (mean < first * 0.9) return; step = 0; }
    canvas.sharpness(Math.round(size * steps[step] / 2) * 2);
  };
  return api;
}
