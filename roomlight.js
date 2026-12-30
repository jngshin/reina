// The light of the room falling across her. The lamps in avatar.js light all of her alike; this makes the side near the
// room's own light brighter and warmer, lets the far side sink into the room's shadow colour, and draws a thin bright
// edge where that light catches her from behind. It is a few sums per pixel in the shaders she already has: no extra pass.
// fall: from = where the light comes from on screen [x right, y up], near / far = how much of red, green, blue each side
// keeps, edge = [colour, strength] on the light's side, back = the same on the other side, low = what is left at her
// waist, shine = the colour of the bright band in her hair, flicker = how much a fire makes that light move (0 = still)
// to: in your real room, instead of from: the way to the light in the room itself [x, y, z], so it stays there as you walk around her
import { flame } from './fire.js?v=20261230064051';

const PLAIN_FALL = { from: [1, 0.5], near: [1, 1, 1], far: [1, 1, 1], edge: [0xffffff, 0], back: [0xffffff, 0], low: [1, 1, 1], shine: [1, 1, 1], flicker: 0, hard: 0, shade: 0 };
const LAST = 'gl_FragColor = vec4( col, diffuseColor.a );';

// how much of the light reaches this spot past the rest of her, from the map her shadow on the floor is made with
const OWN = `
    if ( rlTone.y > 0.001 ) { vec4 rlQ = rlSun * vec4( rlAt + normalize( rlOut ) * 0.02, 1.0 ); vec2 rlM = texture2D( rlMap, rlQ.xy ).rg; float rlD = rlQ.z - 0.004 - rlM.x, rlVar = max( rlM.y * rlM.y, 0.000004 );
      float rlHid = step( 0.0, rlD ) * ( 1.0 - smoothstep( 0.25, 1.0, rlVar / ( rlVar + rlD * rlD ) ) ); col *= 1.0 - rlTone.y * rlHid * vec3( 1.0, 0.96, 0.88 ); }`;

export function makeRoomLight(THREE) {
  const now = { from: new THREE.Vector2(1, 0.5).normalize(), near: new THREE.Vector3(1, 1, 1), far: new THREE.Vector3(1, 1, 1), edge: new THREE.Color(0), back: new THREE.Color(0), low: new THREE.Vector3(1, 1, 1), shine: new THREE.Vector3(1, 1, 1), head: new THREE.Vector3(0, 1.4, 0), across: new THREE.Vector3(1, 0.5, 0).normalize(), flicker: 0, to: null, tone: new THREE.Vector2() };
  const lit = { near: now.near.clone(), edge: now.edge.clone(), shine: now.shine.clone() }, calm = window.matchMedia?.('(prefers-reduced-motion:reduce)').matches; // what the shaders see: the light at this moment
  const uniforms = { rlFrom: { value: now.from }, rlNear: { value: lit.near }, rlFar: { value: now.far }, rlEdge: { value: lit.edge }, rlBack: { value: now.back }, rlLow: { value: now.low }, rlShine: { value: lit.shine }, rlHead: { value: now.head }, rlAcross: { value: now.across }, rlTone: { value: now.tone }, rlMap: { value: null }, rlSun: { value: new THREE.Matrix4() } };
  const spot = new THREE.Vector3(), way = new THREE.Vector2(), side = new THREE.Vector3(), hue = new THREE.Color();

  function wear(vrm, headY) {
    now.head.y = headY;
    for (const m of vrm.materials || []) {
      if (m.isOutline || !m.fragmentShader?.includes(LAST) || m.uniforms.rlFrom) continue;
      Object.assign(m.uniforms, uniforms);
      // her face takes less edge light, so it stays soft; her eyes take none
      const edge = /Eye|Brow|Mouth/i.test(m.name) ? '0.0' : /Face/i.test(m.name) ? '0.25' : /Hair/i.test(m.name) ? '3.5' : '1.0';
      // hair is flat sheets: seen side on, the ones behind her head would light up whole, so they get much less
      const most = /Hair/i.test(m.name) ? '0.45 * mix( 0.1, 1.0, smoothstep( -0.05, 0.02, rlFront ) )' : '1.0';
      m.vertexShader = m.vertexShader.replace('void main() {', 'varying vec3 rlAt, rlOut; varying float rlFront; uniform vec3 rlHead;\nvoid main() {')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  rlAt = ( modelMatrix * vec4( transformed, 1.0 ) )  .xyz; rlOut = mat3( modelMatrix ) * objectNormal; rlFront = dot( rlAt - rlHead, normalize( modelMatrix[ 2 ].xyz ) );');
      const soft = /Face|Eye|Brow|Mouth/i.test(m.name) ? '0.45' : /Hair/i.test(m.name) ? '0.8' : '1.0'; // how much of the light and dark each part takes: her face stays readable
      const [form, crisp] = soft === '0.45' ? ['0.0', '0.3'] : ['1.1', '1.0']; // and no hard line across it
      const own = /Face|Eye|Brow|Mouth|Hair/i.test(m.name) ? '' : OWN;
      const last = m.fragmentShader.lastIndexOf(LAST);
      m.fragmentShader = (m.fragmentShader.slice(0, last) + `{
    vec3 rlP = rlAt - rlHead, rlV = normalize( vViewPosition );
    float rlSide = dot( rlP, rlAcross ) * 3.2 + dot( normal, vec3( rlFrom * 0.8, 0.25 ) ) * ( 0.75 + ${form} * rlTone.x );
    col += totalEmissiveRadiance * ( rlShine - 1.0 );
    vec3 rlDark = mix( vec3( 1.0 ), rlFar, mix( 1.0, ${soft}, step( 0.001, rlTone.x ) ) ), rlLight = mix( vec3( 1.0 ), rlNear, mix( 1.0, ${soft}, step( 0.001, rlTone.x ) ) ); float rlLit = smoothstep( -1.0 + rlTone.x * ${crisp}, 1.0 - rlTone.x * ${crisp}, rlSide );${own}
    col *= mix( rlDark, rlLight, rlLit ) * mix( vec3( 1.0 ), rlLow, smoothstep( 0.12, 0.55, - rlP.y ) );
    float rlRim = 1.0 - abs( dot( nonPerturbedNormal, rlV ) ), rlTo = dot( nonPerturbedNormal.xy, rlFrom );
    rlRim = min( rlRim * rlRim * rlRim * ${edge}, ${most} ) * step( 0.0, faceDirection );
    float rlOn = dot( rlP, rlAcross ); // only the outer side: light from behind can't reach between her arms and her body
    col += ( rlEdge * smoothstep( 0.2, 0.8, rlTo ) * smoothstep( 0.0, 0.12, rlOn ) + rlBack * smoothstep( 0.2, 0.8, - rlTo ) * smoothstep( 0.0, 0.12, - rlOn ) ) * rlRim * ( 0.25 + diffuseColor.rgb );
  }
  ` + m.fragmentShader.slice(last)).replace('void main() {', 'uniform vec2 rlFrom, rlTone; uniform sampler2D rlMap; uniform mat4 rlSun; uniform vec3 rlNear, rlFar, rlEdge, rlBack, rlLow, rlShine, rlHead, rlAcross; varying vec3 rlAt, rlOut; varying float rlFront;\nvoid main() {');
      m.needsUpdate = true;
    }
  }
  // a fire's light moves: called for every picture drawn of her
  function live(s, camera) {
    if (now.to && camera) { // where the room's light is in this picture: x right, y up. Hardly either when it's straight ahead or behind you
      const e = camera.matrixWorld.elements, x = side.set(e[0], e[1], e[2]).dot(now.to), y = side.set(e[4], e[5], e[6]).dot(now.to), k = 1 / Math.max(0.35, Math.hypot(x, y));
      now.from.set(x * k, y * k); now.across.set(e[0], e[1], e[2]).multiplyScalar(x * k).addScaledVector(side, y * k);
    }
    const k = s === undefined ? 1 : 1 + now.flicker * (flame(s) - 1); lit.near.copy(now.near).multiplyScalar(k); lit.edge.copy(now.edge).multiplyScalar(1 + 2.2 * (k - 1)); lit.shine.copy(now.shine).multiplyScalar(k);
  }
  // move toward a room's light by k (0 to 1)
  function shine(fall = PLAIN_FALL, k) {
    now.flicker += ((calm ? 0 : fall.flicker || 0) - now.flicker) * k;
    if (fall.to) { if (now.to) now.to.lerp(spot.set(...fall.to), k).normalize(); else now.to = new THREE.Vector3(...fall.to); }
    else { now.to = null; now.from.lerp(way.set(...fall.from).normalize(), k); now.across.set(now.from.x, now.from.y, 0); }
    now.tone.x += ((fall.hard || 0) - now.tone.x) * k; now.tone.y += ((fall.shade || 0) - now.tone.y) * k;
    for (const n of ['near', 'far', 'low', 'shine']) now[n].lerp(spot.set(...fall[n]), k);
    for (const n of ['edge', 'back']) now[n].lerp(hue.set(fall[n][0]).multiplyScalar(fall[n][1]), k);
    live();
  }
  // her shadow's own map (avatar.js), so that what sticks out also darkens what is behind it: her chin, her hair, an arm
  function own(light) { uniforms.rlMap.value = light.shadow.map?.texture || null; uniforms.rlSun.value = light.shadow.matrix; }
  return { wear, shine, live, own };
}
