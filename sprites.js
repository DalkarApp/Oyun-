// DUYULAN SES — Çizim karakterler: her karakterin ön / sağ / sol / arka çizimi,
// kameraya göre doğru yönü gösteren dikey "kart" olarak 3D dünyaya yerleştirilir.
import * as THREE from 'three';

// [en/boy oranı, gövde merkezinin yatay konumu (0..1)]
const META = {"bataklik_back": [0.5098, 0.472], "bataklik_front": [0.4961, 0.497], "bataklik_left": [0.4277, 0.535], "bataklik_right": [0.416, 0.456], "bekci_back": [0.4395, 0.537], "bekci_front": [0.3887, 0.52], "bekci_left": [0.332, 0.554], "bekci_right": [0.4316, 0.443], "gelin_back": [0.418, 0.461], "gelin_front": [0.4277, 0.492], "gelin_left": [0.3887, 0.554], "gelin_right": [0.375, 0.421], "kiz_back": [0.457, 0.432], "kiz_front": [0.4707, 0.58], "kiz_left": [0.3457, 0.593], "kiz_right": [0.3477, 0.434], "kopek_back": [0.9812, 0.501], "kopek_front": [0.8931, 0.5], "kopek_left": [1.6901, 0.472], "kopek_right": [1.6749, 0.526], "mezarci_back": [0.4414, 0.488], "mezarci_front": [0.502, 0.562], "mezarci_left": [0.3906, 0.542], "mezarci_right": [0.3535, 0.524], "ruh_back": [0.4785, 0.476], "ruh_front": [0.4785, 0.505], "ruh_left": [0.4121, 0.54], "ruh_right": [0.4258, 0.43], "yanmis_back": [0.5109, 0.496], "yanmis_front": [0.5, 0.492], "yanmis_left": [0.4031, 0.539], "yanmis_right": [0.4051, 0.456]};
const VIEWS = ['front', 'right', 'back', 'left'];
const loader = new THREE.TextureLoader();
const cache = {};
const geo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);

function tex(url) {
  const t = loader.load(url);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function materials(key, ghost) {
  if (cache[key]) return cache[key];
  const set = {};
  for (const v of VIEWS) {
    const name = `${key}_${v}`;
    const map = tex(`chars/${name}.webp`);
    const m = ghost
      ? new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: true })
      : new THREE.MeshLambertMaterial({ map, emissiveMap: tex(`chars/${name}_e.webp`), emissive: 0xffffff, alphaTest: 0.45, side: THREE.DoubleSide });
    set[v] = { m, aspect: META[name][0], cx: META[name][1] };
  }
  return (cache[key] = set);
}

const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
/**
 * Bir modelin 3D parçalarını gizler, yerine çizim kartı koyar.
 * opts: { height, ghost, tilt: () => açı (yere yığılma), roll: () => açı (kafa seğirmesi) }
 */
export function dress(model, key, opts = {}) {
  const H = opts.height || 2;
  const set = materials(key, opts.ghost);
  model.group.traverse(o => { if (o.isMesh && o !== model.flashMesh) o.visible = false; });
  const holder = new THREE.Group(); model.group.add(holder);
  const card = new THREE.Mesh(geo, set.front.m); holder.add(card);
  card.renderOrder = opts.ghost ? 2 : 0;
  let last = null, phase = Math.random() * 6, lastT = performance.now();
  card.onBeforeRender = (renderer, scene, camera) => {
    const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    model.group.getWorldPosition(_p);
    const moved = last ? Math.hypot(_p.x - last.x, _p.z - last.z) : 0;
    last = last || new THREE.Vector3(); last.copy(_p);
    const speed = dt > 0 ? moved / dt : 0;
    // karakterin dünyadaki bakış yönü
    model.group.getWorldQuaternion(_q); _e.setFromQuaternion(_q, 'YXZ');
    const faceYaw = _e.y;
    const toCam = Math.atan2(camera.position.x - _p.x, camera.position.z - _p.z);
    let rel = toCam - faceYaw; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const idx = ((Math.round(rel / (Math.PI / 2)) % 4) + 4) % 4; // 0 ön, 1 sağ, 2 arka, 3 sol
    const view = set[VIEWS[idx]];
    card.material = view.m;
    card.scale.set(H * view.aspect, H, 1);
    card.position.x = (0.5 - view.cx) * H * view.aspect;
    // yürüyüş sallantısı
    if (speed > 0.15) phase += dt * (opts.quad ? 11 : 7) * Math.min(1.6, speed / 2);
    const amp = Math.min(1, speed / 1.5);
    const tilt = opts.tilt ? opts.tilt() : 0, roll = opts.roll ? opts.roll() : 0;
    holder.position.y = Math.abs(Math.sin(phase)) * 0.06 * amp * H / 2 + (opts.float ? Math.sin(now / 600) * 0.12 : 0);
    // kart her zaman kameraya döner (yalnız dikey eksende)
    holder.rotation.set(0, 0, 0);
    _e.set(tilt, toCam - faceYaw, Math.sin(phase) * 0.035 * amp + roll, 'YXZ');
    holder.rotation.copy(_e);
    holder.updateMatrixWorld(true);
  };
  model.card = card; model.cardSet = set;
  if (model.mats && opts.ghost) for (const v of VIEWS) model.mats.push(set[v].m);
  return card;
}

export const SCREAMERS = ['kopek', 'ruh', 'gelin', 'yanmis', 'bekci', 'mezarci', 'kiz', 'bataklik'].map(k => `chars/scr_${k}.webp`);
export function preload() { for (const u of SCREAMERS) { const i = new Image(); i.src = u; } for (const [k, g] of [['bekci'], ['kiz'], ['kopek'], ['mezarci'], ['ruh', 1], ['gelin'], ['bataklik'], ['yanmis']]) materials(k, !!g); }
