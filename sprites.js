// DUYULAN SES — 3D karakterler.
// Her karakterin gövdesi, çizimlerinin ön ve yan silüetlerinden oyulmuş gerçek bir 3D ağdır (chars/*.json).
// Yüzeyi, aynı çizimlerin ön / arka / sağ / sol hâlleri yüzeyin baktığı yöne göre harmanlanarak boyanır.
// Bacaklar, kollar, kafa, gövde (köpekte kuyruk ve çene) köşe gölgelendiricide 3D olarak döndürülür.
import * as THREE from 'three';

// [en/boy oranı, gövde merkezinin yatay konumu (0..1)] — çizim dokuları için
const META = {"bataklik_back": [0.5098, 0.472], "bataklik_front": [0.4961, 0.497], "bataklik_left": [0.4277, 0.535], "bataklik_right": [0.416, 0.456], "bekci_back": [0.4395, 0.537], "bekci_front": [0.3887, 0.52], "bekci_left": [0.332, 0.554], "bekci_right": [0.4316, 0.443], "gelin_back": [0.418, 0.461], "gelin_front": [0.4277, 0.492], "gelin_left": [0.3887, 0.554], "gelin_right": [0.375, 0.421], "kiz_back": [0.457, 0.432], "kiz_front": [0.4707, 0.58], "kiz_left": [0.3457, 0.593], "kiz_right": [0.3477, 0.434], "kopek_back": [0.9812, 0.501], "kopek_front": [0.8931, 0.5], "kopek_left": [1.6901, 0.472], "kopek_right": [1.6749, 0.526], "mezarci_back": [0.4414, 0.488], "mezarci_front": [0.502, 0.562], "mezarci_left": [0.3906, 0.542], "mezarci_right": [0.3535, 0.524], "ruh_back": [0.4785, 0.476], "ruh_front": [0.4785, 0.505], "ruh_left": [0.4121, 0.54], "ruh_right": [0.4258, 0.43], "yanmis_back": [0.5109, 0.496], "yanmis_front": [0.5, 0.492], "yanmis_left": [0.4031, 0.539], "yanmis_right": [0.4051, 0.456]};
// eklem noktaları (karakter boyuna göre birim)
const PIV = {"bekci": {"hipY": 0.432, "neckY": 0.87, "shY": 0.82, "shX": 0.103, "legX": 0.038}, "kiz": {"hipY": 0.276, "neckY": 0.91, "shY": 0.86, "shX": 0.07, "legX": 0.026}, "mezarci": {"hipY": 0.45, "neckY": 0.9, "shY": 0.85, "shX": 0.113, "legX": 0.042}, "kopek": {"hipY": 0.277, "neckY": 0.92, "shY": 0.87, "shX": 0.123, "legX": 0.045, "bodyY": 0.277, "frontZ": 0.425, "backZ": -0.443, "headZ": 0.459, "tailZ": -0.644}, "ruh": {"hipY": 0.45, "neckY": 0.92, "shY": 0.87, "shX": 0.078, "legX": 0.029}, "gelin": {"hipY": 0.45, "neckY": 0.92, "shY": 0.87, "shX": 0.081, "legX": 0.03}, "bataklik": {"hipY": 0.45, "neckY": 0.92, "shY": 0.87, "shX": 0.073, "legX": 0.027}, "yanmis": {"hipY": 0.45, "neckY": 0.92, "shY": 0.87, "shX": 0.068, "legX": 0.025}};
const VIEWS = ['front', 'back', 'right', 'left'];
const loader = new THREE.TextureLoader();
const texCache = {}, geoCache = {};

function tex(url) {
  if (texCache[url]) return texCache[url];
  const t = loader.load(url);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (texCache[url] = t);
}
function geometry(key) {
  if (geoCache[key]) return geoCache[key];
  const g = new THREE.BufferGeometry();
  fetch(`chars/${key}.json`).then(r => r.json()).then(j => {
    const bin = atob(j.mesh), buf = new ArrayBuffer(bin.length), u8 = new Uint8Array(buf);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const [nv, ni] = new Uint32Array(buf, 0, 2);
    const p16 = new Int16Array(buf, 8, nv * 3);
    const w8 = new Int8Array(buf, 8 + nv * 6, nv * 4);
    const ioff = 8 + nv * 6 + nv * 4;
    const idx = new Uint16Array(buf.slice(ioff, ioff + ni * 2));
    const pos = new Float32Array(nv * 3); for (let i = 0; i < pos.length; i++) pos[i] = p16[i] / 20000;
    const w = new Float32Array(nv * 4); for (let i = 0; i < w.length; i++) w[i] = w8[i] / 127;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aW', new THREE.BufferAttribute(w, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
  });
  return (geoCache[key] = g);
}

const VERT_HEAD = /* glsl */`
uniform float uPhase, uAmp, uTime, uHead, uReach, uBite, uSeed, uKind, uLook;
uniform vec4 uPiv;   // hipY, neckY, shY, shX
uniform vec4 uPiv2;  // legX, frontZ, backZ, headZ
uniform float uTailZ;
attribute vec4 aW;
varying vec3 vRest; varying vec3 vRN;
vec3 dP; vec3 dN;
mat3 rX(float a) { float s = sin(a), c = cos(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rY(float a) { float s = sin(a), c = cos(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rZ(float a) { float s = sin(a), c = cos(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
void app(mat3 R, vec3 pv, float w) { dP = mix(dP, pv + R * (dP - pv), w); dN = mix(dN, R * dN, w); }
void deform(vec3 p, vec3 n) {
  dP = p; dN = n;
  float t = uTime + uSeed * 20.0, sw = sin(uPhase);
  float hipY = uPiv.x, neckY = uPiv.y, shY = uPiv.z, shX = uPiv.w;
  if (uKind > 0.5 && uKind < 1.5) {
    // KÖPEK: çapraz yürüyüş, çene, kuyruk
    float lw = abs(aW.x), ls = sign(aW.x), pr = sign(aW.y);
    float ph = uPhase + (pr > 0.0 ? 0.0 : 3.1416) + (ls > 0.0 ? 0.0 : 3.1416);
    float legZ = pr > 0.0 ? uPiv2.y - 0.1 : uPiv2.z + 0.1;
    app(rX(-sin(ph) * 0.6 * uAmp), vec3(0.0, hipY + 0.05, legZ), lw);
    app(rY(sin(t * 13.0) * 0.5) * rX(-0.2 + sin(t * 2.0) * 0.1), vec3(0.0, hipY + 0.2, uTailZ), aW.w);
    float hb = sin(uPhase * 2.0) * 0.06 * uAmp;
    app(rX(uBite * 0.45 + hb + uHead) * rY(sin(t * 0.8) * 0.15 * uLook), vec3(0.0, hipY + 0.25, uPiv2.w - 0.12), aW.z);
    dP.z += aW.z * uBite * 0.08;
    float body = (1.0 - lw) * (1.0 - aW.z) * (1.0 - aW.w);
    dP.y += body * (sin(t * 3.0) * 0.006 + abs(sw) * 0.02 * uAmp);
    dP.x *= 1.0 + body * 0.03 * sin(t * 3.0);
    return;
  }
  bool ghost = uKind > 1.5 && uKind < 2.5, robe = uKind > 2.5;
  // kafa: yana yatma, seğirme, etrafa bakma
  float jit = uReach * 0.08 * sin(t * 31.0) * step(0.6, fract(t * 0.7));
  app(rY(sin(t * 0.6) * 0.45 * uLook) * rZ(uHead + jit) * rX(sin(t * 1.1) * 0.05 + uReach * 0.12), vec3(0.0, neckY, 0.0), aW.z);
  // kollar
  float aw = abs(aW.y), as = sign(aW.y);
  float armA = as * sw * 0.3 * uAmp - uReach * 0.42 + sin(t * 1.7 + as) * 0.04 + (ghost ? sin(t * 1.3 + as) * 0.15 - 0.2 : 0.0);
  app(rX(armA) * rZ(as * (0.03 + uReach * 0.08 + sin(t * 2.1 + as) * 0.02)), vec3(as * shX, shY, 0.0), aw);
  // gövde: öne eğilme, salınım, nefes
  float chest = aW.w * (1.0 - aW.z);
  dP.x *= 1.0 + 0.025 * sin(t * 2.3) * chest; dP.z *= 1.0 + 0.04 * sin(t * 2.3) * chest;
  app(rX(uReach * 0.12 + uAmp * 0.06) * rZ(sw * 0.045 * uAmp) * rY(sw * 0.08 * uAmp), vec3(0.0, hipY, 0.0), aW.w);
  // bacaklar
  float lw = abs(aW.x), ls = sign(aW.x);
  app(rX(-ls * sw * 0.55 * uAmp), vec3(ls * uPiv2.x, hipY, 0.0), lw);
  // etek / kefen dalgası
  float hem = 1.0 - smoothstep(0.0, ghost ? 0.55 : 0.4, p.y);
  float k = ghost ? 0.05 : (robe ? 0.022 : 0.0);
  dP.x += sin(t * 3.1 + p.y * 15.0 + p.z * 9.0) * k * hem;
  dP.z += cos(t * 2.7 + p.y * 13.0 + p.x * 9.0) * k * hem;
}
`;
const FRAG_HEAD = /* glsl */`
uniform sampler2D tF, tB, tR, tL, eF, eB, eR, eL;
uniform vec4 uAsp; uniform vec4 uCx;
varying vec3 vRest; varying vec3 vRN;
vec4 proj(sampler2D f, sampler2D b, sampler2D r, sampler2D l, bool alphaW) {
  vec3 n = normalize(vRN);
  vec2 uf = vec2(uCx.x + vRest.x / uAsp.x, vRest.y);
  vec2 ub = vec2(uCx.y - vRest.x / uAsp.y, vRest.y);
  vec2 ur = vec2(uCx.z + vRest.z / uAsp.z, vRest.y);
  vec2 ul = vec2(uCx.w - vRest.z / uAsp.w, vRest.y);
  vec4 cf = texture2D(f, uf), cb = texture2D(b, ub), cr = texture2D(r, ur), cl = texture2D(l, ul);
  vec3 a = pow(abs(n), vec3(6.0));
  float wf = (n.z > 0.0 ? a.z : 0.0) + 0.004, wb = (n.z < 0.0 ? a.z : 0.0) + 0.002;
  float wr = (n.x < 0.0 ? a.x : 0.0) * 0.85 + 0.002, wl = (n.x > 0.0 ? a.x : 0.0) * 0.85 + 0.002;
  float wy = a.y; wf += wy * 0.5; wb += wy * 0.5;
  if (alphaW) { wf *= cf.a + 0.01; wb *= cb.a + 0.01; wr *= cr.a + 0.01; wl *= cl.a + 0.01; }
  float s = wf + wb + wr + wl;
  return (cf * wf + cb * wb + cr * wr + cl * wl) / s;
}
`;
const UN = ['uPhase', 'uAmp', 'uTime', 'uHead', 'uReach', 'uBite', 'uSeed', 'uKind', 'uLook', 'uPiv', 'uPiv2', 'uTailZ', 'tF', 'tB', 'tR', 'tL', 'eF', 'eB', 'eR', 'eL', 'uAsp', 'uCx'];
function makeMat(key, ghost, U) {
  const m = ghost
    ? new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, color: 0xd8f0ff })
    : new THREE.MeshLambertMaterial({ emissive: 0xffffff, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    for (const n of UN) sh.uniforms[n] = U[n];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <beginnormal_vertex>', 'deform(position, normal); vec3 objectNormal = dN;')
      .replace('#include <begin_vertex>', 'deform(position, normal); vRest = position; vRN = normal; vec3 transformed = dP;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <map_fragment>', ghost ? 'vec4 tc = proj(tF, tB, tR, tL, true); diffuseColor *= tc; diffuseColor.a = clamp(tc.a * 1.3, 0.0, 1.0) * opacity; if (diffuseColor.a < 0.05) discard;' : 'diffuseColor *= proj(tF, tB, tR, tL, true);')
      .replace('#include <emissivemap_fragment>', ghost ? '' : 'totalEmissiveRadiance *= proj(eF, eB, eR, eL, false).rgb;');
  };
  m.customProgramCacheKey = () => 'ds3d' + (ghost ? 'G' : 'L');
  return m;
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const KIND = { kopek: 1, ruh: 2, kiz: 3, gelin: 3, bataklik: 3, yanmis: 3 };
/**
 * Modelin eski parçalarını gizler, yerine 3D çizim-karakteri koyar.
 * opts: { height, ghost, quad, float, tilt: () => yere yığılma açısı }
 * Hareket bilgisi modelin görünmez iskeletinden okunur (kollar, kafa, köpekte ağız).
 */
export function dress(model, key, opts = {}) {
  const H = opts.height || 2;
  const U = {}; for (const n of UN) U[n] = { value: 0 };
  const P = PIV[key];
  U.uKind.value = KIND[key] || 0; U.uSeed.value = Math.random();
  U.uPiv.value = new THREE.Vector4(P.hipY, P.neckY, P.shY, P.shX);
  U.uPiv2.value = new THREE.Vector4(P.legX, P.frontZ || 0, P.backZ || 0, P.headZ || 0);
  U.uTailZ.value = P.tailZ || 0;
  const asp = [], cx = [];
  VIEWS.forEach((v, i) => {
    const n = `${key}_${v}`;
    U['t' + 'FBRL'[i]].value = tex(`chars/${n}.webp`);
    U['e' + 'FBRL'[i]].value = opts.ghost ? null : tex(`chars/${n}_e.webp`);
    asp.push(META[n][0]); cx.push(META[n][1]);
  });
  U.uAsp.value = new THREE.Vector4(...asp); U.uCx.value = new THREE.Vector4(...cx);
  model.group.traverse(o => { if (o.isMesh && o !== model.flashMesh) o.visible = false; });
  const holder = new THREE.Group(); model.group.add(holder);
  const mesh = new THREE.Mesh(geometry(key), makeMat(key, opts.ghost, U));
  mesh.scale.setScalar(H); mesh.frustumCulled = false;
  holder.add(mesh);
  let last = null, phase = Math.random() * 6, lastT = performance.now(), spd = 0;
  const arm = model.arms && model.arms[1], head = model.head;
  mesh.onBeforeRender = () => {
    const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    model.group.getWorldPosition(_p);
    const moved = last ? Math.hypot(_p.x - last.x, _p.z - last.z) : 0;
    last = last || new THREE.Vector3(); last.copy(_p);
    if (dt > 0) spd += (Math.min(8, moved / dt) - spd) * Math.min(1, dt * 8);
    if (spd > 0.12) phase += dt * (opts.quad ? 10 : 6.5) * Math.min(1.7, 0.4 + spd / 2.2);
    const amp = Math.min(1, spd / 1.4);
    U.uPhase.value = phase; U.uAmp.value = amp; U.uTime.value = now / 1000;
    U.uReach.value = arm ? THREE.MathUtils.clamp(-arm.rotation.x / 1.5, 0, 1) : (opts.ghost ? 0.5 : 0);
    U.uHead.value = head ? THREE.MathUtils.clamp(head.rotation.z, -0.8, 0.8) * 0.6 : 0;
    U.uLook.value = head ? THREE.MathUtils.clamp(Math.abs(head.rotation.y) + 0.3, 0, 1) : 0.4;
    if (opts.quad) { U.uBite.value = head ? THREE.MathUtils.clamp(-head.rotation.x * 2, 0, 1) : 0; U.uHead.value = 0; }
    const tilt = opts.tilt ? opts.tilt() : 0;
    holder.position.y = Math.abs(Math.sin(phase)) * 0.02 * amp * H + (opts.float ? Math.sin(now / 600) * 0.12 : 0);
    holder.rotation.set(tilt, 0, 0);
    holder.updateMatrixWorld(true);
  };
  model.card = mesh;
  if (model.mats && opts.ghost) model.mats.push(mesh.material);
  return mesh;
}

export const SCREAMERS = ['kopek', 'ruh', 'gelin', 'yanmis', 'bekci', 'mezarci', 'kiz', 'bataklik'].map(k => `chars/scr_${k}.webp`);
export function preload() {
  for (const u of SCREAMERS) { const i = new Image(); i.src = u; }
  for (const k in PIV) geometry(k);
  for (const n in META) { tex(`chars/${n}.webp`); if (!n.startsWith('ruh')) tex(`chars/${n}_e.webp`); }
}
