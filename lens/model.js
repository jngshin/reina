// Reina drawn live from her small 3D model, for smart glasses. She moves with the phone app's own code (avatar.js and what it
// uses): one Reina, one way of moving. tools/glasses/build.mjs swaps three.js and three-vrm for the small stand-ins in small/.
import { startAvatar } from '../avatar.js';
import { open } from './small/body.js';

// size: points on the lens; she is drawn half as sharp again. voice(): what she is saying now, or null. scene(): {phase, you, ...}, as in index.html.
export function makeModel({ size = 264, voice = () => null, scene = () => ({}) }) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size * 1.5; document.createElement('div').append(canvas);
  window.reinaVoice = voice; window.reinaScene = scene;
  const api = { canvas, ready: false, avatar: null, async load(data, key) {
    const file = await open(data, key); await new Promise((done, fail) => { api.avatar = startAvatar({ canvas, data: file, view: { zoom: 0.8, yaw: -0.22 }, manual: true, onReady: () => setTimeout(done), onFail: fail }); }); api.ready = true; api.update(1 / 30);
  }, update(dt) { if (api.ready) { api.avatar.step(dt); api.avatar.draw(); } } };
  return api;
}
