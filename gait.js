// How a real person walks, measured by motion capture and fitted to Reina's own bones: her hips, back, shoulders and arms, and
// how a foot peels off the floor, swings and lands. walk.js decides where the feet go, this is what they and the rest of her do.
//
// One turn of the cycle runs from one landing of her left heel to the next. Her right side does the same half a turn later.
// Joints are kept as an average turn and its first five waves, in 1/10000; pitch (every 1/48 turn, 1/10 degree) is how the foot
// tips, toes down positive; on and up (every 1/24 of the time in the air, 1/1000) how far along its way and how high it is.
// The motion comes from the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, funding NSF EIA-0196217), free to use.
export const WALK = {time:1.186,stride:1.186,duty:0.5,ahead:0.114,wide:0.038,pitch:[-199,-184,-152,-113,-75,-44,-22,0,0,0,0,0,0,0,0,0,0,0,0,15,21,29,41,53,67,85,110,150,209,287,379,472,551,604,621,597,538,457,371,288,213,144,78,10,-56,-117,-165,-194,-199],on:[0,0,2,5,9,17,28,44,67,98,138,186,241,304,371,441,514,588,662,736,809,876,932,973,1000],up:[0,7,16,25,35,44,57,73,92,112,127,133,130,119,104,86,68,50,36,28,14,6,3,2,0],hip:[[0,-113,241,0,0,-17,-1,0,0,2,1],[8298,0,0,-62,21,0,0,10,-29,0,0],[0,0,0,-162,116,0,0,-23,-15,0,0]],J:{hips:[[-441,0,0,-9990],[0,0,181,141,0,0,-9,-13,0,0],[-588,-350,0,0,-20,-53,0,0,-22,-39],[-848,583,0,0,-104,-96,0,0,27,-6]],spine:[[148,0,0,-9999],[0,0,10,-279,0,0,53,23,0,0],[373,114,0,0,-14,8,0,0,7,5],[1051,-232,0,0,56,115,0,0,-28,6]],chest:[[-186,0,0,9998],[0,0,25,-67,0,0,21,16,0,0],[525,149,0,0,-20,14,0,0,7,6],[109,-199,0,0,38,23,0,0,-8,4]],upperChest:[[98,0,0,-10000],[0,0,44,92,0,0,-9,7,0,0],[261,74,0,0,-8,6,0,0,4,4],[-475,-69,0,0,7,-35,0,0,5,0]],neck:[[1382,0,0,-9904],[0,0,20,-102,0,0,-2,4,0,0],[-101,48,0,0,1,-6,0,0,-1,1],[25,-7,0,0,34,5,0,0,19,18]],head:[[2905,0,0,9569],[0,0,-249,199,0,0,-101,11,0,0],[-196,109,0,0,-13,-11,0,0,-8,-4],[12,38,0,0,-83,4,0,0,-38,-36]],leftShoulder:[[0,0,0,10000],[0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0]],leftUpperArm:[[-1883,1162,6766,-7023],[-1014,-63,162,-313,-61,-81,55,8,9,-4],[1039,2,-308,109,-12,27,-42,-60,-5,30],[-836,198,244,-267,-47,21,39,31,-4,-20]],leftLowerArm:[[0,-2313,1336,9637],[0,0,0,0,0,0,0,0,0,0],[553,81,-254,179,33,56,-21,48,-19,-46],[-319,-47,146,-103,-19,-32,12,-28,11,27]]}};

const TURN = Math.PI * 2, one = (x) => x - Math.floor(x);
const curve = (a, x, unit) => { const f = Math.max(0, Math.min(1, x)) * (a.length - 1), i = Math.min(a.length - 2, Math.floor(f)), u = f - i, g = (n) => a[Math.max(0, Math.min(a.length - 1, n))], p = g(i - 1), q = a[i], r = a[i + 1], s = g(i + 2);
  return (q + 0.5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p)))) * unit; };
export const tip = (G, at) => curve(G.pitch, one(at), 0.1), along = (G, k) => curve(G.on, k, 0.001), above = (G, k) => Math.max(0, curve(G.up, k, 0.001));
const waves = (a, at, from) => { let y = 0; for (let n = 1; from + 1 < a.length; n++, from += 2) y += a[from] * Math.cos(TURN * n * at) + a[from + 1] * Math.sin(TURN * n * at); return y / 1e4; };

// where her hips are against their middle place (x, z) and how high above her ankles' resting height (y)
export const hipsAt = (G, at) => ({ x: waves(G.hip[0], at, 1), y: G.hip[1][0] / 1e4 + waves(G.hip[1], at, 1), z: waves(G.hip[2], at, 1) });

// the turn of one joint. name: a VRM bone
export function makeGait(THREE) {
  const mean = new THREE.Quaternion(), v = new THREE.Vector3(), way = new THREE.Quaternion();
  return function joint(G, name, at, out, moving = false, size = 1) { // moving: only what it does around its average. size: how much of that
    const right = name.startsWith('right'), j = G.J[right ? 'left' + name.slice(5) : name]; if (right) at += 0.5;
    v.set(waves(j[1], at, 0), waves(j[2], at, 0), waves(j[3], at, 0)); const a = v.length();
    way.setFromAxisAngle(a > 1e-6 ? v.divideScalar(a) : v.set(1, 0, 0), a * size);
    out.copy(moving ? way : mean.fromArray(j[0]).normalize().multiply(way)); if (right) { out.y *= -1; out.z *= -1; }
    return out;
  };
}
