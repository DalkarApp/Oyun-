// DUYULAN SES — Karakter, araç ve eşya modelleri (tamamı özgün).
import * as THREE from 'three';
import { dress as wearArt } from './sprites.js';
import { headGeometry, WARDEN_BUMPS, GHOST_BUMPS, DAUGHTER_BUMPS, wardenFaceTexture, ghostFaceTexture, daughterFaceTexture, sackFaceTexture, skullFaceTexture, clothTexture, furTexture, HAG_BUMPS, hagFaceTexture } from './faces.js';

export const M = (o) => new THREE.MeshLambertMaterial(o);
export const mat = {
  darkWood: M({ color: 0x2a1a10 }), midWood: M({ color: 0x4a3020 }), fabric: M({ color: 0x4a1515 }),
  cloth: M({ color: 0x8a8270 }), white: M({ color: 0xb0aa9c }), metal: M({ color: 0x6a6a6a }),
  rust: M({ color: 0x5a3220 }), black: M({ color: 0x0c0c0c }), iron: M({ color: 0x2c2c30 }),
  brass: M({ color: 0xb08a3a, emissive: 0x201000 }), red: M({ color: 0x9a1a12, emissive: 0x200000 }),
  blue: M({ color: 0x1a3a9a, emissive: 0x000a20 }), gold: M({ color: 0xd4a83a, emissive: 0x302000 }),
  green: M({ color: 0x3a4a22 }), bulb: new THREE.MeshBasicMaterial({ color: 0xffd9a0 }),
};
export function box(w, h, d, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; }
export function cyl(rt, rb, h, m, x = 0, y = 0, z = 0, seg = 12) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); return o; }

export function makeWarden() {
  const g = new THREE.Group();
  const coat = M({ map: clothTexture('#1e1a14', 'rgba(60,50,30,.35)', 2) });
  const apron = M({ map: clothTexture('#3a2a1a', 'rgba(20,10,5,.4)', 9) });
  const skin = M({ color: 0x8f8670 }), pants = M({ map: clothTexture('#161412', 'rgba(50,40,30,.3)') });
  const body = new THREE.Group(); g.add(body);
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.13, 0.95, 0);
    hip.add(box(0.17, 0.95, 0.19, pants, 0, -0.47, 0));
    hip.add(box(0.2, 0.12, 0.32, M({ color: 0x1a120c }), 0, -0.91, 0.05));
    body.add(hip); legs.push(hip);
  }
  // kambur gövde, uzun palto ve kanlı deri önlük
  const torso = new THREE.Group(); torso.position.y = 0.95; torso.rotation.x = 0.18; body.add(torso);
  torso.add(box(0.6, 1.0, 0.36, coat, 0, 0.5, 0));
  torso.add(box(0.5, 0.95, 0.03, apron, 0, 0.35, 0.195));
  torso.add(box(0.62, 0.12, 0.38, M({ color: 0x120e0a }), 0, 0.98, 0));
  const skirt = cyl(0.32, 0.43, 0.6, coat, 0, 0.92, 0, 12); body.add(skirt);
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.38, 0.9, 0.02); torso.add(sh);
    sh.add(box(0.14, 0.62, 0.15, coat, 0, -0.3, 0));
    const fore = box(0.1, 0.4, 0.1, skin, 0, -0.78, 0); sh.add(fore);
    const hand = box(0.1, 0.12, 0.05, skin, 0, -1.03, 0.02); sh.add(hand);
    for (let f = 0; f < 4; f++) { const fg = cyl(0.011, 0.008, 0.16, skin, -0.035 + f * 0.023, -1.15, 0.03, 5); fg.rotation.x = 0.25; sh.add(fg); }
    arms.push(sh);
  }
  // pompalı tüfek (namlu kol yönünde, kaldırınca ileri bakar)
  const gun = new THREE.Group(); gun.position.set(0, -1.02, 0.06); arms[1].add(gun);
  const gunMetal = M({ color: 0x1c1c1e }), gunWood = M({ color: 0x4a2a14 });
  const barrel = cyl(0.022, 0.022, 0.75, gunMetal, 0, -0.38, 0, 8); gun.add(barrel);
  const tube = cyl(0.018, 0.018, 0.55, gunMetal, 0, -0.3, -0.045, 8); gun.add(tube);
  gun.add(cyl(0.035, 0.035, 0.2, gunWood, 0, -0.38, -0.04, 8)); // pompa
  gun.add(box(0.06, 0.22, 0.09, gunMetal, 0, 0.05, -0.02));         // gövde
  const stock = box(0.05, 0.36, 0.1, gunWood, 0, 0.32, -0.05); stock.rotation.x = 0.15; gun.add(stock);
  const gunTip = new THREE.Object3D(); gunTip.position.set(0, -0.78, 0); gun.add(gunTip);
  const gunFlash = new THREE.PointLight(0xffb050, 0, 9, 1.5); gunFlash.position.set(0, -0.85, 0); gun.add(gunFlash);
  const flashMesh = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 8), new THREE.MeshBasicMaterial({ color: 0xffd080, transparent: true, opacity: 0.9 }));
  flashMesh.rotation.x = Math.PI; flashMesh.position.set(0, -0.95, 0); flashMesh.visible = false; gun.add(flashMesh);
  const neck = cyl(0.06, 0.075, 0.18, skin, 0, 1.06, 0.06, 8); torso.add(neck);
  // KAFA: şekillendirilmiş geometri + boyanmış yüz
  const head = new THREE.Group(); head.position.set(0, 1.27, 0.1); torso.add(head);
  const hg = headGeometry(WARDEN_BUMPS);
  const skull = new THREE.Mesh(hg, M({ map: wardenFaceTexture(), color: 0xa89a86 }));
  const sc = new THREE.Group(); sc.scale.set(0.16, 0.2, 0.17); head.add(sc); sc.add(skull);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), skin); ear.scale.set(0.12, 0.32, 0.22); ear.position.set(s * 1.0, 0.02, -0.05); sc.add(ear);
    const p = hg.userData.surface(s * 0.36, 0.13, 0.92).multiplyScalar(0.97);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a10 })); e.position.copy(p); sc.add(e);
  }
  // açılabilen çene: ağız boşluğu + sivri dişler
  const mp = hg.userData.surface(0, -0.42, 0.9);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0x0a0000 }));
  mouth.scale.set(0.3, 0.07, 0.1); mouth.position.copy(mp).multiplyScalar(0.97); sc.add(mouth);
  const toothM = M({ color: 0xb8a468, emissive: 0x151005 });
  const upper = new THREE.Group(), lower = new THREE.Group(); upper.position.copy(mp); lower.position.copy(mp); sc.add(upper); sc.add(lower);
  for (let i = -3; i <= 3; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12 + Math.random() * 0.05, 5), toothM); t.rotation.x = Math.PI; t.position.set(i * 0.075, 0.02, -0.02 - Math.abs(i) * 0.012); upper.add(t); }
  for (let i = -2; i <= 2; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 5), toothM); t.position.set(i * 0.08 + 0.03, -0.03, -0.02 - Math.abs(i) * 0.012); lower.add(t); }
  const setJaw = open => { mouth.scale.y = 0.07 + open * 0.16; lower.position.y = mouth.position.y - open * 0.22; };
  const R = { group: g, body, torso, legs, arms, head, setJaw, gunTip, gunFlash, flashMesh, faceY: 1.72, faceDist: 0.62 };
  wearArt(R, 'bekci', { height: 2.05, tilt: () => body.rotation.x, props: [{ obj: gun, hand: 'R', at: [0, -0.2, 0.05] }] });
  return R;
}

export function makeDog() {
  const g = new THREE.Group(); const fur = M({ map: furTexture() });
  const body = cyl(0.17, 0.15, 0.8, fur, 0, 0.5, 0, 10); body.rotation.x = Math.PI / 2; g.add(body);
  g.add(box(0.36, 0.34, 0.3, fur, 0, 0.55, 0.28));
  const head = new THREE.Group(); head.position.set(0, 0.7, 0.48); g.add(head);
  head.add(box(0.24, 0.22, 0.26, fur));
  head.add(box(0.15, 0.11, 0.2, fur, 0, -0.05, 0.19));
  head.add(box(0.06, 0.045, 0.03, mat.black, 0, 0, 0.3));
  // çekilmiş dudaklar ve dişler
  head.add(box(0.13, 0.03, 0.16, M({ color: 0x5a1010 }), 0, -0.1, 0.2));
  const tooth = M({ color: 0xe8e0c8, emissive: 0x202018 });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045, 4), tooth); t.rotation.x = Math.PI; t.position.set(s * (0.04 + k * 0.012), -0.11, 0.27 - k * 0.04); head.add(t);
  }
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xff3010 });
  for (const s of [-1, 1]) {
    const ear = box(0.06, 0.12, 0.04, fur, s * 0.08, 0.15, -0.03); ear.rotation.z = s * 0.3; head.add(ear);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), eyeM); e.position.set(s * 0.065, 0.04, 0.13); head.add(e);
  }
  const legs = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const l = box(0.08, 0.4, 0.08, fur, sx * 0.11, 0.2, sz * 0.3); g.add(l); legs.push(l); }
  const tail = box(0.04, 0.04, 0.3, fur, 0, 0.62, -0.5); tail.rotation.x = 0.6; g.add(tail);
  const R = { group: g, head, legs, tail, faceY: 0.72, faceDist: 0.5 };
  wearArt(R, 'kopek', { height: 1.0, quad: true });
  return R;
}

export function makeGhost() {
  const g = new THREE.Group();
  const mats = [];
  const T = (o) => { const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, ...o }); mats.push(m); return m; };
  const dressM = T({ map: clothTexture('#b8bcb8', 'rgba(70,60,50,.35)', 6), side: THREE.DoubleSide });
  const skinM = T({ color: 0xc8d0d2 }), hairM = T({ color: 0x050505 });
  const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.4, 1.2, 14, 1, true), dressM); dress.position.y = 0.62; g.add(dress);
  // yırtık etek uçları
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; const r = box(0.12, 0.18 + Math.random() * 0.2, 0.01, dressM, Math.sin(a) * 0.38, 0.02, Math.cos(a) * 0.38); r.rotation.y = a; g.add(r); }
  g.add(box(0.26, 0.38, 0.16, dressM, 0, 1.3, 0));
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 0.17, 1.45, 0.02); arm.rotation.x = -0.25; g.add(arm);
    arm.add(box(0.05, 0.62, 0.05, skinM, 0, -0.31, 0));
    for (let f = 0; f < 4; f++) arm.add(box(0.008, 0.11, 0.008, skinM, -0.015 + f * 0.01, -0.67, 0));
  }
  const hg = headGeometry(GHOST_BUMPS, 44);
  const head = new THREE.Mesh(hg, T({ map: ghostFaceTexture() }));
  head.scale.set(0.12, 0.15, 0.125); head.position.set(0, 1.62, 0.02); head.rotation.z = 0.22; g.add(head);
  // sırtına ve yüzünün yanlarına dökülen uzun saç tutamları
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 1.7 + Math.PI * 0.65; const len = 0.5 + Math.random() * 0.45;
    const st = box(0.03, len, 0.012, hairM, Math.sin(a) * 0.13, 1.72 - len / 2, Math.cos(a) * 0.12); st.rotation.y = a; g.add(st);
  }
  g.visible = false;
  const R = { group: g, mats, head, setOpacity(o) { for (const m of mats) m.opacity = o; } };
  wearArt(R, 'soluk', { height: 1.7, ghost: true, float: true });
  return R;
}

export function itemMesh(type) {
  const g = new THREE.Group();
  switch (type) {
    case 'tornavida': {
      const h = cyl(0.028, 0.032, 0.12, M({ color: 0xd8a018, emissive: 0x302000 }), 0, 0, 0, 8); h.rotation.z = Math.PI / 2; g.add(h);
      const s = cyl(0.007, 0.007, 0.15, mat.metal, 0.13, 0, 0, 6); s.rotation.z = Math.PI / 2; g.add(s);
      g.position.y = 0.03; break;
    }
    case 'silah': {
      g.add(box(0.22, 0.06, 0.035, M({ color: 0x1a1a1c, emissive: 0x050505 }), 0, 0.03, 0));
      const gr = box(0.05, 0.11, 0.032, M({ color: 0x3a2214 }), -0.07, -0.03, 0); gr.rotation.z = -0.25; g.add(gr);
      g.add(box(0.03, 0.02, 0.02, mat.iron, -0.02, -0.01, 0));
      g.rotation.x = Math.PI / 2; g.position.y = 0.02; break;
    }
    case 'kirmizi_anahtar': case 'mavi_anahtar': case 'ana_anahtar': {
      const m = type === 'kirmizi_anahtar' ? mat.red : type === 'mavi_anahtar' ? mat.blue : mat.gold;
      const s = type === 'ana_anahtar' ? 1.5 : 1;
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.03 * s, 0.009 * s, 6, 14), m); r.position.x = -0.05 * s; g.add(r);
      g.add(box(0.09 * s, 0.012 * s, 0.008 * s, m, 0.02 * s, 0, 0));
      g.add(box(0.012 * s, 0.025 * s, 0.008 * s, m, 0.055 * s, -0.015 * s, 0));
      g.add(box(0.012 * s, 0.018 * s, 0.008 * s, m, 0.03 * s, -0.012 * s, 0));
      g.rotation.x = -Math.PI / 2; g.position.y = 0.01; break;
    }
    case 'sigorta': {
      const c = cyl(0.03, 0.03, 0.1, M({ color: 0xd8d2c0, emissive: 0x151510 }), 0, 0, 0, 10); c.rotation.z = Math.PI / 2; g.add(c);
      for (const s of [-1, 1]) { const e = cyl(0.033, 0.033, 0.02, mat.brass, s * 0.055, 0, 0, 10); e.rotation.z = Math.PI / 2; g.add(e); }
      g.position.y = 0.035; break;
    }
    case 'ak47': case 'm416': {
      const ak = type === 'ak47';
      const metal = M({ color: ak ? 0x26262a : 0x161618, emissive: 0x050505 }), wood = M({ color: 0x6a3a18, emissive: 0x0a0400 });
      g.add(box(0.36, 0.07, 0.045, metal, 0, 0, 0));                                  // gövde
      g.add(cyl(0.011, 0.011, 0.36, metal, 0.36, 0.012, 0, 8).rotateZ(Math.PI / 2));  // namlu
      g.add(box(0.2, 0.05, 0.05, ak ? wood : metal, 0.24, -0.005, 0));               // el kundağı
      if (ak) {
        g.add(box(0.24, 0.07, 0.04, wood, -0.3, -0.03, 0).rotateZ(0.12));             // ahşap dipçik
        const mag = box(0.05, 0.16, 0.035, metal, 0.05, -0.1, 0); mag.rotation.z = 0.35; g.add(mag); // eğri şarjör
        g.add(cyl(0.006, 0.006, 0.25, metal, 0.32, 0.045, 0, 6).rotateZ(Math.PI / 2));   // gaz borusu
      } else {
        g.add(box(0.36, 0.02, 0.03, metal, 0.04, 0.045, 0));                           // ray
        g.add(box(0.2, 0.06, 0.035, metal, -0.27, -0.01, 0));                          // teleskopik dipçik
        g.add(box(0.045, 0.14, 0.035, metal, 0.04, -0.1, 0));                          // düz şarjör
        g.add(box(0.07, 0.05, 0.03, metal, 0.02, 0.08, 0));                            // nişangah
      }
      g.add(box(0.035, 0.09, 0.032, ak ? wood : metal, -0.1, -0.07, 0).rotateZ(-0.3));  // kabza
      g.rotation.x = Math.PI / 2; g.position.y = 0.03; break;
    }
    case 'benzin': {
      g.add(box(0.26, 0.32, 0.14, M({ color: 0xa01810, emissive: 0x200000 }), 0, 0.16, 0));
      g.add(box(0.08, 0.05, 0.04, mat.black, 0.07, 0.34, 0)); g.add(box(0.12, 0.03, 0.03, mat.black, -0.04, 0.33, 0));
      break;
    }
    case 'aku': {
      g.add(box(0.26, 0.2, 0.17, M({ color: 0x15151a, emissive: 0x030303 }), 0, 0.1, 0));
      g.add(cyl(0.02, 0.02, 0.04, mat.red, -0.08, 0.22, 0, 8)); g.add(cyl(0.02, 0.02, 0.04, M({ color: 0x2060c0 }), 0.08, 0.22, 0, 8));
      g.add(box(0.2, 0.005, 0.1, M({ color: 0xd0b020 }), 0, 0.1, 0.087));
      break;
    }
    case 'lastik': {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.11, 10, 20), M({ color: 0x111111, emissive: 0x030303 })); t.rotation.x = Math.PI / 2; t.position.y = 0.11; g.add(t);
      const rim = cyl(0.17, 0.17, 0.12, mat.metal, 0, 0.11, 0, 14); g.add(rim);
      break;
    }
    case 'araba_anahtari': {
      g.add(box(0.05, 0.02, 0.07, M({ color: 0x111111, emissive: 0x050505 }), 0, 0.01, 0));
      g.add(box(0.012, 0.006, 0.08, mat.metal, 0, 0.01, 0.07));
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 6, 10), mat.metal); r.rotation.x = Math.PI / 2; r.position.set(0, 0.01, -0.05); g.add(r);
      break;
    }
    case 'ev_anahtari': {
      const m = mat.gold, s2 = 1.5;
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.03 * s2, 0.009 * s2, 6, 14), m); r.position.x = -0.05 * s2; g.add(r);
      g.add(box(0.09 * s2, 0.012 * s2, 0.008 * s2, m, 0.02 * s2, 0, 0));
      g.add(box(0.012 * s2, 0.025 * s2, 0.008 * s2, m, 0.055 * s2, -0.015 * s2, 0));
      g.rotation.x = -Math.PI / 2; g.position.y = 0.01; break;
    }
    case 'ilk_yardim': {
      g.add(box(0.2, 0.12, 0.14, M({ color: 0xe8e8e0, emissive: 0x151515 }), 0, 0.06, 0));
      g.add(box(0.1, 0.03, 0.005, mat.red, 0, 0.07, 0.072)); g.add(box(0.03, 0.1, 0.005, mat.red, 0, 0.07, 0.072));
      g.add(box(0.03, 0.005, 0.1, mat.red, 0, 0.122, 0)); g.add(box(0.1, 0.005, 0.03, mat.red, 0, 0.122, 0));
      break;
    }
    case 'kurek': {
      const h = cyl(0.018, 0.018, 0.9, mat.midWood, 0, 0, 0, 6); h.rotation.z = Math.PI / 2; g.add(h);
      const b = box(0.26, 0.012, 0.2, M({ color: 0x5a5a58, emissive: 0x080808 }), 0.55, 0, 0); g.add(b);
      g.add(box(0.12, 0.03, 0.03, mat.midWood, -0.45, 0, 0));
      g.position.y = 0.03; break;
    }
    case 'muska': {
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.02, 3), M({ color: 0xd8c890, emissive: 0x302810 })); t.rotation.y = Math.PI / 6; g.add(t);
      g.add(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.004, 4, 16), mat.red));
      g.position.y = 0.02; break;
    }
    case 'kibrit': {
      g.add(box(0.08, 0.02, 0.05, M({ color: 0xc83020, emissive: 0x200000 }), 0, 0.01, 0));
      g.add(box(0.06, 0.021, 0.03, M({ color: 0xe8d8a0 }), 0, 0.011, 0));
      break;
    }
    case 'gunluk': {
      g.add(box(0.18, 0.04, 0.24, M({ color: 0x3a1a10, emissive: 0x080200 }), 0, 0.02, 0));
      g.add(box(0.17, 0.035, 0.23, M({ color: 0xd8ccaa }), 0.006, 0.02, 0));
      g.add(box(0.02, 0.005, 0.2, mat.red, 0.05, 0.042, 0));
      break;
    }
    case 'foto': {
      g.add(box(0.12, 0.003, 0.09, M({ color: 0xb8aa88, emissive: 0x181410 }), 0, 0.002, 0));
      g.add(box(0.1, 0.004, 0.07, M({ color: 0x302820 }), 0, 0.003, 0));
      break;
    }
    case 'drone': { const d = makeDrone(); d.group.scale.setScalar(0.7); g.add(d.group); g.position.y = 0.06; break; }
    case 'mermi': {
      g.add(box(0.16, 0.07, 0.1, M({ color: 0x3e4a22, emissive: 0x070a02 }), 0, 0.035, 0));
      g.add(box(0.1, 0.03, 0.005, mat.gold, 0, 0.04, 0.051));
      for (let i = 0; i < 3; i++) g.add(cyl(0.007, 0.007, 0.03, mat.brass, -0.03 + i * 0.03, 0.085, 0, 6));
      break;
    }
  }
  return g;
}

// ---------------- BEKÇİNİN KIZI ----------------
export function makeDaughter() {
  const g = new THREE.Group();
  const gown = M({ map: clothTexture('#9a9488', 'rgba(60,40,30,.4)', 10), side: THREE.DoubleSide });
  const skin = M({ color: 0xd8cec4 });
  const body = new THREE.Group(); g.add(body);
  const legs = [];
  for (const s of [-1, 1]) { const hip = new THREE.Group(); hip.position.set(s * 0.08, 0.62, 0); hip.add(box(0.08, 0.62, 0.09, skin, 0, -0.31, 0)); body.add(hip); legs.push(hip); }
  const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, 0.85, 12, 1, true), gown); dress.position.y = 0.72; body.add(dress);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; const r = box(0.1, 0.12 + Math.random() * 0.15, 0.01, gown, Math.sin(a) * 0.33, 0.27, Math.cos(a) * 0.33); r.rotation.y = a; body.add(r); }
  const torso = new THREE.Group(); torso.position.y = 1.12; torso.rotation.x = 0.3; body.add(torso);
  torso.add(box(0.26, 0.34, 0.15, gown, 0, 0.1, 0));
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.16, 0.24, 0); torso.add(sh);
    sh.add(box(0.06, 0.65, 0.06, skin, 0, -0.32, 0));
    for (let f = 0; f < 4; f++) sh.add(box(0.008, 0.13, 0.008, skin, -0.015 + f * 0.01, -0.71, 0.01));
    arms.push(sh);
  }
  // makas
  const sc = new THREE.Group(); sc.position.set(0, -0.72, 0.05); arms[1].add(sc);
  for (const s of [-1, 1]) { const b = box(0.012, 0.3, 0.02, mat.metal, s * 0.012, -0.12, 0); b.rotation.z = s * 0.15; sc.add(b); }
  sc.add(new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 10), mat.red).translateY(0.05));
  // bebek oyuncak (sol el)
  const doll = new THREE.Group(); doll.position.set(0, -0.72, 0.05); arms[0].add(doll);
  doll.add(box(0.08, 0.14, 0.05, M({ color: 0x6a2a3a }), 0, -0.1, 0));
  doll.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), M({ color: 0xd8c8b8 })).translateY(-0.01));
  // kafa: çatlak porselen yüz, yan yatık
  const head = new THREE.Group(); head.position.set(0, 0.4, 0.04); head.rotation.z = 0.35; torso.add(head);
  const hg = headGeometry(DAUGHTER_BUMPS, 44);
  const s3 = new THREE.Group(); s3.scale.set(0.12, 0.145, 0.125); head.add(s3);
  s3.add(new THREE.Mesh(hg, M({ map: daughterFaceTexture(), color: 0xd0c8c0 })));
  const hair = M({ color: 0x0b0605 });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 1.0 + Math.PI * 0.5, len = 0.45 + Math.random() * 0.4; // yalnız arka ve yanlar: yüz görünsün
    const st = box(0.03, len, 0.012, hair, Math.sin(a) * 0.12, 0.06 - len / 2, Math.cos(a) * 0.11); st.rotation.y = a; head.add(st);
  }
  const R = { group: g, body, torso, legs, arms, head, faceY: 1.45, faceDist: 0.5 };
  wearArt(R, 'kiz', { height: 1.65, tilt: () => body.rotation.x, props: [{ obj: sc, hand: 'R', at: [0, -0.07, 0.03] }, { obj: doll, hand: 'L', at: [0, -0.07, 0.04] }] });
  return R;
}

// ---------------- MEZARCI ----------------
export function makeGravedigger() {
  const g = new THREE.Group();
  const coat = M({ map: clothTexture('#2a2c20', 'rgba(70,60,30,.4)', 4) });
  const skin = M({ color: 0x5a5040 });
  const body = new THREE.Group(); g.add(body);
  const legs = [];
  for (const s of [-1, 1]) { const hip = new THREE.Group(); hip.position.set(s * 0.15, 0.95, 0); hip.add(box(0.2, 0.95, 0.22, coat, 0, -0.47, 0)); hip.add(box(0.24, 0.16, 0.34, mat.black, 0, -0.9, 0.05)); body.add(hip); legs.push(hip); }
  const torso = new THREE.Group(); torso.position.y = 0.95; torso.rotation.x = 0.12; body.add(torso);
  torso.add(box(0.72, 1.05, 0.44, coat, 0, 0.52, 0));
  body.add(cyl(0.38, 0.48, 0.7, coat, 0, 0.9, 0, 10));
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.45, 0.95, 0); torso.add(sh);
    sh.add(box(0.18, 0.7, 0.2, coat, 0, -0.35, 0)); sh.add(box(0.13, 0.42, 0.13, skin, 0, -0.85, 0));
    sh.add(box(0.14, 0.14, 0.08, skin, 0, -1.12, 0.02));
    arms.push(sh);
  }
  // kürek
  const shovel = new THREE.Group(); shovel.position.set(0, -1.1, 0.1); arms[1].add(shovel);
  shovel.add(cyl(0.025, 0.025, 1.3, M({ color: 0x4a3018 }), 0, 0.2, 0, 6));
  const blade = box(0.26, 0.32, 0.02, M({ color: 0x5a4a3a }), 0, -0.55, 0); shovel.add(blade);
  shovel.add(box(0.2, 0.08, 0.025, M({ color: 0x5a0000 }), 0, -0.66, 0.005));
  // çuval maskeli kafa
  const head = new THREE.Group(); head.position.set(0, 1.28, 0.08); torso.add(head);
  const sackGeo = headGeometry([[0, 0.9, 0, 0.4, 0.12], [0, -0.8, 0.3, 0.5, -0.1], [0.4, 0.4, -0.3, 0.5, 0.06]], 32);
  const s4 = new THREE.Group(); s4.scale.set(0.2, 0.24, 0.2); head.add(s4);
  s4.add(new THREE.Mesh(sackGeo, M({ map: sackFaceTexture(), color: 0x8a7a60 })));
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffe030 });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), eyeM); e.position.copy(sackGeo.userData.surface(s * 0.33, 0.12, 0.93).multiplyScalar(0.985)); e.scale.z = 0.4; s4.add(e); const pu = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0x200000 })); pu.position.copy(sackGeo.userData.surface(s * 0.33, 0.12, 0.93).multiplyScalar(1.01)); s4.add(pu); }
  // kanca ve ip
  head.add(cyl(0.012, 0.012, 0.5, M({ color: 0x6a5a3a }), 0, -0.35, 0.18, 5));
  const R = { group: g, body, torso, legs, arms, head, faceY: 1.9, faceDist: 0.65 };
  wearArt(R, 'mezarci', { height: 2.2, tilt: () => body.rotation.x, carry: true, props: [{ obj: shovel, hand: 'R', at: [0, -0.55, 0.05], rot: [0.75, 0, 0] }] });
  return R;
}

// ---------------- MEZAR HAYALETİ ----------------
export function makeWisp() {
  const g = new THREE.Group();
  const cloth = new THREE.MeshBasicMaterial({ color: 0x9fe8c8, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 10, 1, true), cloth); tail.rotation.x = Math.PI; tail.position.y = 0.9; g.add(tail);
  const head = new THREE.Mesh(headGeometry([[0, -0.6, 0.6, 0.4, -0.12], [0.33, 0.1, 0.93, 0.15, -0.12], [-0.33, 0.1, 0.93, 0.15, -0.12]], 28),
    new THREE.MeshBasicMaterial({ map: skullFaceTexture(), transparent: true, opacity: 0.85 }));
  head.scale.set(0.2, 0.24, 0.21); head.position.y = 1.85; g.add(head);
  for (const s of [-1, 1]) { const a = box(0.06, 0.8, 0.06, cloth, s * 0.35, 1.4, 0.2); a.rotation.x = -1.1; a.rotation.z = s * 0.3; g.add(a); }
  const R = { group: g, mats: [cloth, head.material], faceY: 1.95, faceDist: 0.55 };
  wearArt(R, 'ruh', { height: 2.2, ghost: true, float: true });
  return R;
}

// ---------------- ARABA ----------------
export function makeCar() {
  const g = new THREE.Group();
  const paint = M({ color: 0x5a1410 }), rust = M({ color: 0x4a2a18 }), glass = new THREE.MeshLambertMaterial({ color: 0x080c0e, transparent: true, opacity: 0.75 });
  g.add(box(1.8, 0.55, 4.2, paint, 0, 0.6, 0));
  g.add(box(1.7, 0.5, 2.0, glass, 0, 1.12, -0.2));
  g.add(box(1.72, 0.06, 2.05, paint, 0, 1.4, -0.2));
  for (const [x, z] of [[-0.86, 0.75], [0.86, 0.75], [-0.86, -1.15], [0.86, -1.15]]) g.add(box(0.06, 0.5, 0.06, paint, x, 1.12, z));
  g.add(box(1.82, 0.12, 0.1, mat.metal, 0, 0.45, 2.12));
  g.add(box(1.82, 0.12, 0.1, mat.metal, 0, 0.45, -2.12));
  for (let i = 0; i < 6; i++) g.add(box(0.3 + Math.random() * 0.4, 0.02, 0.3 + Math.random() * 0.4, rust, (Math.random() - 0.5) * 1.4, 0.88, (Math.random() - 0.5) * 3.5));
  const lightM = new THREE.MeshBasicMaterial({ color: 0x333322 });
  const lights = [];
  for (const s of [-1, 1]) { const l = box(0.3, 0.15, 0.05, lightM, s * 0.6, 0.7, 2.11); g.add(l); lights.push(l); }
  // kaput (akü takılınca kapanır)
  const hood = new THREE.Group(); hood.position.set(0, 0.88, 0.8); g.add(hood);
  hood.add(box(1.75, 0.05, 1.3, paint, 0, 0, 0.65));
  hood.rotation.x = -0.9;
  const batt = box(0.3, 0.2, 0.2, M({ color: 0x15151a }), 0.4, 0.95, 1.4); batt.visible = false; g.add(batt);
  // tekerlekler
  const wheels = [];
  const tire = M({ color: 0x0e0e0e });
  for (const [x, z] of [[-0.9, 1.35], [0.9, 1.35], [-0.9, -1.35], [0.9, -1.35]]) {
    const w = new THREE.Group(); w.position.set(x, 0.38, z);
    const t = cyl(0.38, 0.38, 0.25, tire, 0, 0, 0, 16); t.rotation.z = Math.PI / 2; w.add(t);
    const r = cyl(0.2, 0.2, 0.27, mat.metal, 0, 0, 0, 10); r.rotation.z = Math.PI / 2; w.add(r);
    g.add(w); wheels.push(w);
  }
  // eksik teker yerine kriko
  const jack = box(0.2, 0.3, 0.2, mat.red, -0.9, 0.15, 1.35); g.add(jack);
  wheels[0].visible = false;
  // gösterge paneli ve direksiyon (1. şahıs görünüm için)
  g.add(box(1.6, 0.25, 0.4, M({ color: 0x1a1414 }), 0, 0.95, 0.75));
  const wheelS = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 6, 18), M({ color: 0x101010 })); wheelS.position.set(-0.4, 0.98, 0.5); wheelS.rotation.x = -1.0; g.add(wheelS);
  const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.06, 14), new THREE.MeshBasicMaterial({ color: 0x401808 })); gauge.position.set(0.1, 1.08, 0.56); gauge.rotation.x = -0.9; g.add(gauge);
  for (const s of [-1, 1]) g.add(box(0.5, 0.45, 0.5, M({ color: 0x2a1a14 }), s * 0.4, 0.8, -0.35));
  const head1 = new THREE.SpotLight(0xfff0c0, 0, 30, 0.5, 0.5, 1.2); head1.position.set(0, 0.8, 2.2); head1.target.position.set(0, 0, 10); g.add(head1); g.add(head1.target);
  return { group: g, wheels, hood, batt, jack, lights, lightM, headLight: head1, glass, wheelS, gauge };
}

// ---------------- KÖY HAYALETİ: KARA GELİN ----------------
// Paylaşılan malzemeler: sürü halinde 30 tane çizilebilsin diye.
let HAG_MATS = null;
const HAG_KINDS = ['gelin', 'bataklik', 'yanmis'];
export function makeHag(kind) {
  if (!HAG_MATS) HAG_MATS = {
    shroud: new THREE.MeshLambertMaterial({ color: 0x060505, emissive: 0x0a0608, transparent: true, opacity: 0.92, side: THREE.DoubleSide }),
    veil: new THREE.MeshLambertMaterial({ color: 0x141012, emissive: 0x050304, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }),
    face: new THREE.MeshBasicMaterial({ map: hagFaceTexture() }),
    skin: new THREE.MeshLambertMaterial({ color: 0x8a8a80, emissive: 0x181818 }),
    geo: headGeometry(HAG_BUMPS, 28),
  };
  const m = HAG_MATS, g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const robe = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.3, 9, 1, true), m.shroud); robe.position.y = 1.15; body.add(robe);
  const head = new THREE.Group(); head.position.y = 2.42; body.add(head);
  const face = new THREE.Mesh(m.geo, m.face); face.scale.set(0.17, 0.26, 0.18); head.add(face);
  const veil = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.2, 9, 1, true), m.veil); veil.position.set(0, -0.25, -0.06); head.add(veil);
  const arms = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * 0.32, 2.05, 0.05); body.add(a);
    a.add(box(0.07, 1.1, 0.07, m.shroud, 0, -0.55, 0));
    const hand = new THREE.Group(); hand.position.y = -1.1; a.add(hand);
    for (let f = 0; f < 4; f++) { const fi = box(0.016, 0.28, 0.016, m.skin, (f - 1.5) * 0.03, -0.14, 0.02); fi.rotation.x = 0.3; hand.add(fi); }
    a.rotation.x = -1.25; a.rotation.z = s * 0.12; arms.push(a);
  }
  const R = { group: g, body, head, arms, faceY: 2.05, faceDist: 0.5 };
  R.kind = kind || HAG_KINDS[Math.floor(Math.random() * 3)];
  wearArt(R, R.kind, { height: 2.3 });
  return R;
}

// ---------------- OYUNCU (3. şahıs görünüm) ----------------
export function makePlayer(kind = 'erkek') {
  const g = new THREE.Group();
  const jacket = M({ color: 0x2a3036 }), jeans = M({ color: 0x1c2434 }), skin = M({ color: 0xb08a70 }), hair = M({ color: 0x1a120c }), bag = M({ color: 0x5a3a20 });
  const legs = [];
  for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * 0.11, 0.85, 0); l.add(box(0.15, 0.85, 0.17, jeans, 0, -0.42, 0)); l.add(box(0.16, 0.08, 0.26, mat.black, 0, -0.84, 0.04)); g.add(l); legs.push(l); }
  g.add(box(0.44, 0.62, 0.26, jacket, 0, 1.17, 0));
  const arms = [];
  for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.29, 1.43, 0); a.add(box(0.12, 0.62, 0.13, jacket, 0, -0.3, 0)); a.add(box(0.1, 0.1, 0.1, skin, 0, -0.65, 0)); g.add(a); arms.push(a); }
  g.add(box(0.12, 0.08, 0.12, skin, 0, 1.52, 0));
  const head = new THREE.Group(); head.position.y = 1.66; g.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), skin));
  const hr = new THREE.Mesh(new THREE.SphereGeometry(0.137, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair); hr.rotation.x = -0.25; head.add(hr);
  // sırt çantası
  g.add(box(0.36, 0.46, 0.18, bag, 0, 1.2, -0.22)); g.add(box(0.3, 0.16, 0.06, M({ color: 0x6a4a2a }), 0, 1.05, -0.32));
  for (const s of [-1, 1]) g.add(box(0.04, 0.5, 0.03, mat.black, s * 0.14, 1.25, 0.13));
  const R = { group: g, legs, arms, head, kind };
  wearArt(R, kind, { height: kind === 'kadin' ? 1.68 : 1.8 });
  return R;
}

// ---------------- DRONE ----------------
export function makeDrone() {
  const g = new THREE.Group();
  const body = M({ color: 0x2a2a2e, emissive: 0x060606 }), arm = M({ color: 0x18181a });
  g.add(box(0.2, 0.06, 0.26, body, 0, 0, 0));
  g.add(box(0.08, 0.06, 0.06, mat.black, 0, -0.05, 0.12));
  const props = [];
  for (const [x, z] of [[-0.2, 0.2], [0.2, 0.2], [-0.2, -0.2], [0.2, -0.2]]) {
    const a = box(0.03, 0.02, 0.32, arm, x / 2, 0, z / 2); a.rotation.y = Math.atan2(x, z); g.add(a);
    g.add(cyl(0.025, 0.025, 0.05, arm, x, 0.02, z, 8));
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.004, 0.025), new THREE.MeshBasicMaterial({ color: 0x777777, transparent: true, opacity: 0.6 })); p.position.set(x, 0.05, z); g.add(p); props.push(p);
  }
  const ledR = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff2010 })); ledR.position.set(-0.08, 0, -0.13); g.add(ledR);
  const ledG = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 4), new THREE.MeshBasicMaterial({ color: 0x20ff40 })); ledG.position.set(0.08, 0, -0.13); g.add(ledG);
  return { group: g, props, ledR, ledG };
}
