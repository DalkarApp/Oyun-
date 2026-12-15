// DUYULAN SES — Çizim karakterler: her karakterin ön / sağ / sol / arka çizimi,
// kameraya göre doğru yönü gösteren dikey "kart" olarak 3D dünyaya yerleştirilir.
import * as THREE from 'three';

// [en/boy oranı, gövde merkezinin yatay konumu (0..1)]
const META = {"bataklik_back": [0.5098, 0.472], "bataklik_front": [0.4961, 0.497], "bataklik_left": [0.4277, 0.535], "bataklik_right": [0.416, 0.456], "bekci_back": [0.4395, 0.537], "bekci_front": [0.3887, 0.52], "bekci_left": [0.332, 0.554], "bekci_right": [0.4316, 0.443], "gelin_back": [0.418, 0.461], "gelin_front": [0.4277, 0.492], "gelin_left": [0.3887, 0.554], "gelin_right": [0.375, 0.421], "kiz_back": [0.457, 0.432], "kiz_front": [0.4707, 0.58], "kiz_left": [0.3457, 0.593], "kiz_right": [0.3477, 0.434], "kopek_back": [0.9812, 0.501], "kopek_front": [0.8931, 0.5], "kopek_left": [1.6901, 0.472], "kopek_right": [1.6749, 0.526], "mezarci_back": [0.4414, 0.488], "mezarci_front": [0.502, 0.562], "mezarci_left": [0.3906, 0.542], "mezarci_right": [0.3535, 0.524], "ruh_back": [0.4785, 0.476], "ruh_front": [0.4785, 0.505], "ruh_left": [0.4121, 0.54], "ruh_right": [0.4258, 0.43], "yanmis_back": [0.5109, 0.496], "yanmis_front": [0.5, 0.492], "yanmis_left": [0.4031, 0.539], "yanmis_right": [0.4051, 0.456]};
const VIEWS = ['front', 'right', 'back', 'left'];
const loader = new THREE.TextureLoader();
const texCache = {};
// sık bölünmüş düzlem: köşe noktaları bükülerek vücut parçaları hareket ettirilir
const geo = new THREE.PlaneGeometry(1, 1, 18, 40).translate(0, 0.5, 0);

function tex(url) {
  if (texCache[url]) return texCache[url];
  const t = loader.load(url);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (texCache[url] = t);
}

// ---- Vücut hareketi (köşe gölgelendirici) ----
// p: karakter boyuna göre birimli koordinat (x: gövde merkezine uzaklık, y: 0 ayak .. 1 tepe)
const DEFORM = /* glsl */`
uniform float uPhase, uAmp, uTime, uHead, uReach, uFacing, uAspect, uCx, uKind, uBite, uSeed;
vec2 rotA(vec2 p, vec2 c, float a) { p -= c; float s = sin(a), k = cos(a); return c + vec2(k * p.x - s * p.y, s * p.x + k * p.y); }
vec3 deform(vec3 pos) {
  vec2 p = vec2((pos.x - (uCx - 0.5)) * uAspect, pos.y);
  float t = uTime + uSeed * 10.0;
  float sw = sin(uPhase), side = abs(uFacing), py = p.y, ax = abs(p.x);
  float sg = p.x < 0.0 ? -1.0 : 1.0;
  if (uKind > 0.5 && uKind < 1.5) {
    // ---------- KÖPEK ----------
    float wLeg = 1.0 - smoothstep(0.30, 0.50, py);
    float down = (0.48 - min(py, 0.48)) / 0.48;
    if (side > 0.5) {
      float f = p.x * uFacing;                      // + baş tarafı
      float pair = clamp(f / 0.12, -1.0, 1.0);      // ön / arka bacak çifti
      p.x += wLeg * down * uAmp * 0.16 * sin(uPhase + pair * 1.6) * uFacing;
      p.y += wLeg * uAmp * 0.03 * max(0.0, sin(uPhase + pair * 1.6 + 1.5)) * down;
      float wH = smoothstep(0.28, 0.5, f) * smoothstep(0.30, 0.5, py);
      p.y += wH * (sin(uPhase * 2.0) * 0.025 * uAmp + sin(t * 1.7) * 0.01);
      p.x += wH * (uBite * 0.14 + 0.01 * sin(t * 2.0)) * uFacing;
      p = mix(p, rotA(p, vec2(0.35 * uFacing, 0.55), -uBite * 0.25 * uFacing), wH);
      float wT = smoothstep(0.45, 0.70, -f) * smoothstep(0.30, 0.55, py);
      p.y += wT * sin(t * 13.0) * 0.06; p.x += wT * cos(t * 13.0) * 0.02;
      float wB = smoothstep(0.35, 0.5, py) * (1.0 - wH) * (1.0 - wT);
      p.y += wB * sin(t * 3.0) * 0.012;           // soluma
    } else {
      float s = clamp(p.x / 0.08, -1.0, 1.0);
      p.y += wLeg * uAmp * 0.06 * max(0.0, s * sw) * down;
      p.x += wLeg * uAmp * 0.02 * sw * down;
      float wH = smoothstep(0.45, 0.62, py) * (1.0 - smoothstep(0.25, 0.4, ax));
      p.y += wH * (sin(uPhase * 2.0) * 0.03 * uAmp - uBite * 0.05);
      p.x *= 1.0 + wH * uBite * 0.25;
      p = mix(p, rotA(p, vec2(0.0, 0.55), uHead * 0.6), wH);
    }
  } else {
    // ---------- İNSAN / HAYALET ----------
    bool ghost = uKind > 1.5 && uKind < 2.5, robe = uKind > 2.5;
    float s = clamp(p.x / 0.05, -1.0, 1.0);
    float wLeg = 1.0 - smoothstep(0.30, 0.50, py);
    float down = (0.48 - min(py, 0.48)) / 0.48;
    if (!ghost) {
      float leg = robe ? 0.6 : 1.0;
      p.y += (1.0 - side) * wLeg * uAmp * 0.055 * leg * max(0.0, s * sw) * down;
      p.x += (1.0 - side) * wLeg * uAmp * 0.012 * sw * down;
      p.x += side * wLeg * uAmp * 0.13 * leg * sw * s * down * uFacing * sign(uFacing + 0.001);
    }
    // etek / kefen dalgası
    float hem = 1.0 - smoothstep(0.0, ghost ? 0.5 : 0.38, py);
    float wav = ghost ? 0.05 : (robe ? 0.025 : 0.008);
    p.x += sin(t * 3.1 + py * 15.0 + p.x * 7.0) * wav * hem;
    p.y += (ghost ? sin(t * 2.3 + p.x * 9.0) * 0.02 * hem : 0.0);
    // gövde: öne eğilme, yürüyüş salınımı, nefes
    float wUp = smoothstep(0.40, 0.58, py);
    float lean = side * uReach * 0.07 + side * uAmp * 0.03;
    float sway = (1.0 - side) * sw * 0.025 * uAmp + sin(t * 0.9) * 0.012;
    p = mix(p, rotA(p, vec2(0.0, 0.48), -uFacing * lean + sway), wUp);
    float chest = wUp * (1.0 - smoothstep(0.78, 0.88, py));
    p.x *= 1.0 + 0.025 * sin(t * 2.3) * chest;
    p.y += 0.006 * sin(t * 2.3) * chest;
    // kollar
    float wArm = smoothstep(0.36, 0.47, py) * (1.0 - smoothstep(0.73, 0.80, py));
    if (side < 0.5) {
      float lat = smoothstep(0.06, 0.15, ax);
      float a = sg * (uReach * 0.16 + 0.02 + sin(t * 1.9 + sg) * 0.03 + (ghost ? sin(t * 1.3 + sg) * 0.08 : 0.0)) - sg * sw * s * 0.05 * uAmp;
      p = mix(p, rotA(p, vec2(sg * 0.12, 0.78), a), wArm * lat);
      // pençe kıvranması
      float wHand = lat * smoothstep(0.36, 0.42, py) * (1.0 - smoothstep(0.48, 0.55, py));
      p.x += wHand * sin(t * 7.0 + sg * 2.0) * 0.012 * (0.5 + uReach);
    } else {
      float fr = smoothstep(-0.03, 0.05, p.x * uFacing);
      float a = uFacing * (uReach * 0.30 + sw * 0.16 * uAmp + sin(t * 1.6) * 0.03 + (ghost ? sin(t * 1.2) * 0.1 : 0.0));
      p = mix(p, rotA(p, vec2(0.0, 0.76), a), wArm * fr);
    }
    // kafa
    float wHead = smoothstep(0.79, 0.87, py);
    float ha = uHead + sin(t * 1.1) * 0.025 + uReach * 0.06 * sin(t * 23.0);
    p = mix(p, rotA(p, vec2(0.0, 0.83), ha - uFacing * uReach * 0.12), wHead);
  }
  return vec3(p.x / uAspect + (uCx - 0.5), p.y, pos.z);
}
`;
const UNAMES = ['uPhase', 'uAmp', 'uTime', 'uHead', 'uReach', 'uFacing', 'uAspect', 'uCx', 'uKind', 'uBite', 'uSeed'];
function makeMat(name, ghost, U) {
  const map = tex(`chars/${name}.webp`);
  const m = ghost
    ? new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })
    : new THREE.MeshLambertMaterial({ map, emissiveMap: tex(`chars/${name}_e.webp`), emissive: 0xffffff, alphaTest: 0.45, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    for (const n of UNAMES) sh.uniforms[n] = U[n];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + DEFORM)
      .replace('#include <begin_vertex>', 'vec3 transformed = deform(vec3(position));');
  };
  m.customProgramCacheKey = () => 'dsDeform' + (ghost ? 'G' : 'L');
  return m;
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const KIND = { kopek: 1, ruh: 2, gelin: 3, bataklik: 3, yanmis: 3 };
/**
 * Bir modelin 3D parçalarını gizler, yerine hareketli çizim kartı koyar.
 * opts: { height, ghost, quad, float, tilt: () => yere yığılma açısı }
 * Hareket bilgisi modelin (görünmez) iskeletinden okunur: kollar, kafa, ağız.
 */
export function dress(model, key, opts = {}) {
  const H = opts.height || 2;
  const U = {}; for (const n of UNAMES) U[n] = { value: 0 };
  U.uKind.value = KIND[key] || 0; U.uSeed.value = Math.random();
  const set = {};
  for (const v of VIEWS) { const name = `${key}_${v}`; set[v] = { m: makeMat(name, opts.ghost, U), aspect: META[name][0], cx: META[name][1], facing: v === 'right' ? 1 : v === 'left' ? -1 : 0 }; }
  model.group.traverse(o => { if (o.isMesh && o !== model.flashMesh) o.visible = false; });
  const holder = new THREE.Group(); model.group.add(holder);
  const card = new THREE.Mesh(geo, set.front.m); holder.add(card);
  card.frustumCulled = false;
  card.renderOrder = opts.ghost ? 2 : 0;
  let last = null, phase = Math.random() * 6, lastT = performance.now(), spd = 0;
  const arm = model.arms && model.arms[1], head = model.head;
  card.onBeforeRender = (renderer, scene, camera) => {
    const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    model.group.getWorldPosition(_p);
    const moved = last ? Math.hypot(_p.x - last.x, _p.z - last.z) : 0;
    last = last || new THREE.Vector3(); last.copy(_p);
    if (dt > 0) spd += (Math.min(8, moved / dt) - spd) * Math.min(1, dt * 8);
    model.group.getWorldQuaternion(_q); _e.setFromQuaternion(_q, 'YXZ');
    const faceYaw = _e.y;
    const toCam = Math.atan2(camera.position.x - _p.x, camera.position.z - _p.z);
    let rel = toCam - faceYaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const idx = ((Math.round(rel / (Math.PI / 2)) % 4) + 4) % 4; // 0 ön, 1 sağ, 2 arka, 3 sol
    const view = set[VIEWS[idx]];
    card.material = view.m;
    card.scale.set(H * view.aspect, H, 1);
    card.position.x = (0.5 - view.cx) * H * view.aspect;
    // hareket değerleri
    if (spd > 0.12) phase += dt * (opts.quad ? 10 : 6.5) * Math.min(1.7, 0.4 + spd / 2.2);
    const amp = Math.min(1, spd / 1.4);
    U.uPhase.value = phase; U.uAmp.value = amp; U.uTime.value = now / 1000;
    U.uAspect.value = view.aspect; U.uCx.value = view.cx; U.uFacing.value = view.facing;
    U.uReach.value = arm ? THREE.MathUtils.clamp(-arm.rotation.x / 1.5, 0, 1) : (opts.ghost ? 0.4 : 0);
    U.uHead.value = head ? THREE.MathUtils.clamp(head.rotation.z, -0.8, 0.8) * 0.5 : 0;
    U.uBite.value = opts.quad && head ? THREE.MathUtils.clamp(-head.rotation.x * 2, 0, 1) : 0;
    if (opts.quad) U.uHead.value = head ? head.rotation.x * 0.4 : 0;
    const tilt = opts.tilt ? opts.tilt() : 0;
    holder.position.y = Math.abs(Math.sin(phase)) * 0.025 * amp * H + (opts.float ? Math.sin(now / 600) * 0.12 : 0);
    _e.set(tilt, toCam - faceYaw, 0, 'YXZ');
    holder.rotation.copy(_e);
    holder.updateMatrixWorld(true);
  };
  model.card = card; model.cardSet = set;
  if (model.mats && opts.ghost) for (const v of VIEWS) model.mats.push(set[v].m);
  return card;
}

export const SCREAMERS = ['kopek', 'ruh', 'gelin', 'yanmis', 'bekci', 'mezarci', 'kiz', 'bataklik'].map(k => `chars/scr_${k}.webp`);
export function preload() {
  for (const u of SCREAMERS) { const i = new Image(); i.src = u; }
  for (const n in META) { tex(`chars/${n}.webp`); if (!n.startsWith('ruh')) tex(`chars/${n}_e.webp`); }
}
