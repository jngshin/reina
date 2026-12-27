// How a healthy young adult walks and jogs, fitted to Reina's own bones: her hips, back, shoulders and arms, and
// how a foot peels off the floor, swings and lands. walk.js decides where the feet go, this is what they and the rest of her do.
//
// One turn of the cycle runs from one landing of her left heel to the next. Her right side does the same half a turn later.
// Joints are kept as an average turn and its first five waves, in 1/10000; pitch (every 1/48 turn, 1/10 degree) is how the foot
// tips, toes down positive; on and up (every 1/24 of the time in the air, 1/1000) how far along its way and how high it is.
// The walk is built from the average joint angles that gait studies give for healthy young adults; recorded walkers looked tired on her.
// The jog and the sitting (sit.js) come from the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, funding NSF EIA-0196217), free to use.
export const WALK = {time:1.05,stride:1.12,duty:0.55,ahead:0.067,wide:.041,pitch:[-83.3,-38,-10.4,-0.8,0,-0.2,-0.1,-0,-0.3,-0.5,-0.4,-0.1,0,-0,0,-0.4,-0.6,-0.1,0.1,0.1,2.3,10.7,29,60.7,109,176.4,263.9,368.4,455.4,498.9,480.9,434.3,385.3,338,289.4,237.5,183.6,131.3,83.3,42.6,12.8,0.9,-3.5,-22.7,-52.2,-77.3,-89.3,-86.8,-83.3],on:[0,5.4,16.9,37.5,69.7,109.7,154.3,202.4,252.3,303,354.4,406.4,458.9,511.5,564.4,618.1,674.3,733.9,796.8,856.5,902.3,935,962.5,989.2,1000],up:[0,1.1,6.1,14.9,26.9,40.4,52.9,62.7,68.8,70.9,68.9,63.7,55.8,46.4,36.3,26.1,16.2,8.9,5.6,5.7,5.2,3.4,2.7,4.3,0],hip:[[0,-74,228,0,0,0,0,0,0,0,0],[8523,0,0,-160.4,-17.5,0,0,-16.4,4.8,0,0],[0,0,0,0,-40,0,0,0,0,0,0]],J:{hips:[[-170,0,0,-9999],[0,0,-8,-13,0,0,0,0,0,0],[-872,0,0,0,0,0,0,0,0,0],[404,589,0,0,0,0,0,0,0,0]],spine:[[-260,0,0,9997],[0,0,3,3,0,0,0,0,0,0],[477,53,0,0,0,0,0,0,0,0],[-119,-267,0,0,0,0,0,0,0,0]],chest:[[-347,0,0,9994],[0,0,4,5,0,0,0,0,0,0],[637,74,0,0,0,0,0,0,0,0],[-154,-356,0,0,0,0,0,0,0,0]],upperChest:[[-260,0,0,9997],[0,0,3,3,0,0,0,0,0,0],[477,53,0,0,0,0,0,0,0,0],[-119,-267,0,0,0,0,0,0,0,0]],neck:[[-350,0,0,-9994],[0,0,1,3,0,0,0,0,0,0],[-300,-23,0,0,0,0,0,0,0,0],[63,156,0,0,0,0,0,0,0,0]],head:[[-350,0,0,-9994],[0,0,1,3,0,0,0,0,0,0],[-300,-23,0,0,0,0,0,0,0,0],[63,156,0,0,0,0,0,0,0,0]],leftShoulder:[[0,0,0,10000],[0,0,0,0,0,0,0,0,0,0],[524,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0]],leftUpperArm:[[-795,-679,-6459,7562],[573,0,0,0,0,0,0,0,0,0],[3620,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0]],leftLowerArm:[[0,-575,0,9983],[0,0,0,0,0,0,0,0,0,0],[3141,1243,-352,-330,-23,-49,-1,-15,2,-5],[0,0,0,0,0,0,0,0,0,0]]},swing:1,out:.11,loose:6,trail:11,push:6,wrist:22,lean:-2.5};
export const JOG = {time:0.776,stride:1.552,duty:0.36,ahead:0.155,wide:0.02,pitch:[-157,-159,-144,-116,-81,-45,0,0,0,0,0,5,18,42,86,155,252,374,460,515,551,571,581,588,598,615,638,665,689,704,706,697,681,661,639,610,570,518,454,384,310,235,160,86,16,-47,-99,-137,-157],on:[0,11,25,42,62,85,110,139,171,210,254,304,354,404,455,507,562,620,679,739,800,859,916,964,1000],up:[0,23,49,75,101,126,149,169,187,204,218,227,230,224,209,189,164,138,112,87,65,49,29,13,0],hip:[[0,103,-44,0,0,-5,7,0,0,-3,1],[8398,0,0,420,-207,0,0,3,17,0,0],[0,0,0,202,23,0,0,-8,10,0,0]],J:{hips:[[-247,0,0,-9997],[0,0,156,-221,0,0,58,23,0,0],[-794,636,0,0,-148,-237,0,0,69,-23],[-418,346,0,0,-344,-236,0,0,83,-97]],spine:[[916,0,0,9958],[0,0,-584,173,0,0,-33,-77,0,0],[648,-353,0,0,42,41,0,0,-16,46],[508,-682,0,0,218,208,0,0,-102,124]],chest:[[-178,0,0,-9998],[0,0,-155,147,0,0,-3,-9,0,0],[791,-393,0,0,39,30,0,0,-10,44],[-66,-186,0,0,165,79,0,0,-13,6]],upperChest:[[-310,0,0,9995],[0,0,177,34,0,0,17,39,0,0],[412,-199,0,0,11,15,0,0,-6,25],[-430,248,0,0,61,-44,0,0,46,-67]],neck:[[-1132,0,0,9936],[0,0,-276,-26,0,0,1,-76,0,0],[-276,-71,0,0,53,69,0,0,-25,-28],[-53,-43,0,0,20,116,0,0,-70,-38]],head:[[-953,0,0,9955],[0,0,948,-244,0,0,-20,160,0,0],[-589,-202,0,0,117,170,0,0,-74,-70],[340,519,0,0,-82,-75,0,0,103,59]],leftShoulder:[[0,0,0,10000],[0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0]],leftUpperArm:[[-3804,1310,6157,-6776],[-1327,-404,-6,88,-201,-231,9,-10,103,54],[2356,-2588,622,-233,-11,159,-51,62,-15,18],[-3134,2592,-865,-475,-188,-388,108,-83,78,82]],leftLowerArm:[[0,-6371,3678,6774],[0,0,0,0,0,0,0,0,0,0],[1954,-1576,-469,209,-11,88,49,-96,-8,9],[-1128,910,271,-121,6,-51,-28,56,5,-5]]},run:1,loose:6,trail:11,lean:7,out:0.1,open:0.35,loose:5,swing:0.9};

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
