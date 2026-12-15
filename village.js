// DUYULAN SES — Davutlu köyü: ana kapının dışında kilometrelerce uzanan terk edilmiş köy.
// Evler, yol, sokak lambaları, köy meydanı, çeşme, muhtarlık ve ikinci mezarlık.
// Çarpışma kutuları burada tutulur; oyun bunları ızgara haritasının dışında kullanır.
import * as THREE from 'three';
import { M, mat, box, cyl } from './models.js';

export const VZ0 = 68, VZ1 = 700, VX0 = -110, VX1 = 190;
export const PLAZA_Z = 380, EXIT_Z = 676, ENTER_SIGN_Z = 640;
// Yolun orta çizgisi: kapıdan çıkınca düz, sonra yumuşakça kıvrılır.
export const roadX = z => z < 95 ? 40 : 40 + 28 * Math.sin((z - 95) / 95) * Math.min(1, (z - 95) / 40);

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function buildVillage({ world, canvasTex, addBulb, LH, moonTint }) {
  const R = rng(1987);
  const Y = LH;
  const boxes = [];           // {x0,z0,x1,z1,h}
  const grid = new Map();     // 16 m kova → kutular
  const KEY = (i, j) => i * 1000 + j;
  function addBox(x0, z0, x1, z1, h = 8) {
    const b = { x0, z0, x1, z1, h }; boxes.push(b);
    for (let i = Math.floor(x0 / 16); i <= Math.floor(x1 / 16); i++) for (let j = Math.floor(z0 / 16); j <= Math.floor(z1 / 16); j++) {
      const k = KEY(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(b);
    }
    return b;
  }
  const overlaps = (x0, z0, x1, z1, m = 2) => boxes.some(b => x0 - m < b.x1 && x1 + m > b.x0 && z0 - m < b.z1 && z1 + m > b.z0);
  const nearRoad = (x, z, half) => Math.abs(x - roadX(z)) < half + 6;

  // ---------- dokular ----------
  const facade = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6a6458'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${R() < .5 ? 0 : 255},${R() < .5 ? 0 : 255},${R() < .5 ? 0 : 255},${R() * .06})`; g.fillRect(R() * w, R() * h, 2, 2); }
    for (let i = 0; i < 14; i++) { const x = R() * w, y = R() * h, r = 10 + R() * 40; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(30,25,15,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (const [x, y] of [[40, 70], [160, 70], [40, 170], [160, 170]]) { g.fillStyle = '#0a0806'; g.fillRect(x, y, 50, 50); g.strokeStyle = '#2a1e14'; g.lineWidth = 5; g.strokeRect(x, y, 50, 50); g.beginPath(); g.moveTo(x + 25, y); g.lineTo(x + 25, y + 50); g.moveTo(x, y + 25); g.lineTo(x + 50, y + 25); g.stroke(); }
    g.strokeStyle = 'rgba(10,8,6,.6)'; g.lineWidth = 1.5; for (let i = 0; i < 12; i++) { g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (R() - .5) * 20; y += R() * 14; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = 'rgba(70,0,0,.5)'; g.font = 'bold 26px serif'; if (R() < 2) g.fillText('KAÇ', 100 + R() * 40, 140);
  });
  const roadT = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#1c1c1e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(255,255,255,${R() * .06})`; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(R() * w, R() * h, 6 + R() * 14, 4 + R() * 10, 0, 0, 6.3); g.fill(); }
    g.fillStyle = 'rgba(200,190,150,.55)'; g.fillRect(w / 2 - 2, 0, 4, h * 0.45);
    g.fillStyle = 'rgba(200,190,150,.3)'; g.fillRect(4, 0, 2, h); g.fillRect(w - 6, 0, 2, h);
  });
  const grassT = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#18200f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${30 + R() * 40},${40 + R() * 40},${15 + R() * 20},${.3 + R() * .4})`; g.fillRect(R() * w, R() * h, 1, 2 + R() * 3); }
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(30,20,10,.35)'; g.beginPath(); g.arc(R() * w, R() * h, 10 + R() * 30, 0, 6.3); g.fill(); }
  }, 70, 150);
  const facadeM = M({ map: facade, emissive: moonTint });
  const ruinM = M({ map: facade, color: 0x6a5a50, emissive: 0x05070c });
  const roofM = M({ color: 0x3a1a12, emissive: 0x0a0608 });
  const woodM = M({ color: 0x2a1c12, emissive: 0x040608 });
  const grassM = M({ map: grassT, emissive: 0x0a1018 });
  const roadM = M({ map: roadT, emissive: 0x06080c });

  // ---------- zemin ----------
  const ground = (x0, z0, x1, z1) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), grassM); p.rotation.x = -Math.PI / 2; p.position.set((x0 + x1) / 2, Y - 0.02, (z0 + z1) / 2); world.add(p); };
  ground(VX0 - 30, VZ0, VX1 + 30, VZ1 + 30);
  ground(VX0 - 30, -40, 0, VZ0); ground(80, -40, VX1 + 30, VZ0); ground(0, -40, 80, 0);

  // ---------- yol ----------
  {
    const pos = [], uv = [], idx = []; let dist = 0, prev = null;
    for (let z = 66; z <= VZ1 + 20; z += 3) {
      const x = roadX(z), dx = roadX(z + 0.5) - roadX(z - 0.5), l = Math.hypot(dx, 1), nx = 1 / l, nz = -dx / l;
      if (prev) dist += Math.hypot(x - prev[0], z - prev[1]); prev = [x, z];
      pos.push(x - nx * 3.6, Y + 0.012, z - nz * 3.6, x + nx * 3.6, Y + 0.012, z + nz * 3.6);
      uv.push(0, dist / 9, 1, dist / 9);
    }
    for (let i = 0; i < pos.length / 6 - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    world.add(new THREE.Mesh(geo, roadM));
  }

  // ---------- evler ----------
  const houses = [];
  function tryHouse(cx, cz, w, d, h, ruined) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    if (z0 < VZ0 + 14 || z1 > VZ1 - 6 || x0 < VX0 + 4 || x1 > VX1 - 4) return;
    if (overlaps(x0, z0, x1, z1, 2.5)) return;
    for (let zz = z0; zz <= z1; zz += 2) if (nearRoad(cx, zz, w / 2) && Math.abs(cx - roadX(zz)) < w / 2 + 5) return;
    addBox(x0, z0, x1, z1, h + (ruined ? 0 : 2));
    houses.push({ cx, cz, w, d, h, ruined, face: Math.sign(roadX(cz) - cx) || 1 });
  }
  for (const side of [-1, 1]) {
    for (let z = 112; z < VZ1 - 20; z += 17 + R() * 9) {
      if (side === 1 && z > PLAZA_Z - 26 && z < PLAZA_Z + 26) continue;
      const w = 7 + R() * 5, d = 6 + R() * 4, h = R() < 0.3 ? 6.2 : 3.4, ruined = R() < 0.22;
      tryHouse(roadX(z) + side * (9.5 + w / 2 + R() * 6), z, w, d, ruined ? h * (0.4 + R() * 0.4) : h, ruined);
      if (R() < 0.6) { const w2 = 6 + R() * 5; tryHouse(roadX(z) + side * (30 + w2 / 2 + R() * 18), z + (R() - .5) * 10, w2, 5 + R() * 4, R() < 0.25 ? 6.2 : 3.4, R() < 0.3); }
      if (R() < 0.25) { const w3 = 5 + R() * 4; tryHouse(roadX(z) + side * (60 + R() * 40), z + (R() - .5) * 10, w3, 5 + R() * 3, 3.2, R() < 0.5); }
    }
  }
  const N = houses.length, dummy = new THREE.Object3D();
  const wallI = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), facadeM, N);
  const ruinI = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), ruinM, N);
  const roofG = new THREE.ConeGeometry(0.72, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0);
  const roofI = new THREE.InstancedMesh(roofG, roofM, N);
  const winWarm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xc88a30 }), N);
  const winRed = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x7a0a08 }), N);
  const doorI = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), woodM, N);
  let nw = 0, nr = 0, nroof = 0, nww = 0, nwr = 0, nd = 0;
  for (const H of houses) {
    dummy.rotation.set(0, 0, 0); dummy.position.set(H.cx, Y, H.cz); dummy.scale.set(H.w, H.h, H.d); dummy.updateMatrix();
    if (H.ruined) ruinI.setMatrixAt(nr++, dummy.matrix);
    else {
      wallI.setMatrixAt(nw++, dummy.matrix);
      dummy.position.set(H.cx, Y + H.h, H.cz); dummy.scale.set(H.w * 1.15, 2.2 + R() * 1.2, H.d * 1.15); dummy.updateMatrix(); roofI.setMatrixAt(nroof++, dummy.matrix);
    }
    // yola bakan cephe: kapı ve bazen yanan pencere
    const fx = H.cx + H.face * (H.w / 2 + 0.03);
    dummy.rotation.set(0, H.face * Math.PI / 2, 0);
    dummy.position.set(fx, Y + 1.05, H.cz); dummy.scale.set(1.1, 2.1, 1); dummy.updateMatrix(); doorI.setMatrixAt(nd++, dummy.matrix);
    const r = R();
    if (!H.ruined && r < 0.4) {
      dummy.position.set(fx, Y + (H.h > 5 ? 4.3 : 1.9), H.cz + (R() < .5 ? -1 : 1) * Math.min(2.2, H.d / 3)); dummy.scale.set(0.9, 0.9, 1); dummy.updateMatrix();
      if (r < 0.08) winRed.setMatrixAt(nwr++, dummy.matrix); else winWarm.setMatrixAt(nww++, dummy.matrix);
    }
  }
  wallI.count = nw; ruinI.count = nr; roofI.count = nroof; winWarm.count = nww; winRed.count = nwr; doorI.count = nd;
  for (const m of [wallI, ruinI, roofI, winWarm, winRed, doorI]) { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; world.add(m); }

  // ---------- ölü ağaçlar ----------
  const trees = [];
  for (let i = 0; i < 260; i++) {
    const z = VZ0 + 10 + R() * (VZ1 - VZ0 - 14), x = VX0 + 6 + R() * (VX1 - VX0 - 12);
    if (Math.abs(x - roadX(z)) < 8) continue;
    if (overlaps(x - 0.5, z - 0.5, x + 0.5, z + 0.5, 1.5)) continue;
    addBox(x - 0.35, z - 0.35, x + 0.35, z + 0.35, 9); trees.push([x, z, 5 + R() * 5]);
  }
  // sınır ormanı (sık ağaç sırası)
  for (let z = VZ0 + 2; z < VZ1; z += 4) for (const x of [VX0 + 2, VX1 - 2]) trees.push([x + (R() - .5) * 2, z, 7 + R() * 4]);
  for (let x = VX0; x < VX1; x += 4) if (Math.abs(x - roadX(VZ1)) > 6) trees.push([x, VZ1 - 2 + (R() - .5) * 2, 7 + R() * 4]);
  {
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.3, 1, 6).translate(0, 0.5, 0), M({ color: 0x1a120c, emissive: 0x04060a }), trees.length);
    const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5).translate(0, 0.5, 0), M({ color: 0x0a0e08, emissive: 0x020408 }), trees.length);
    const branch = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.08, 1, 4).translate(0, 0.5, 0), M({ color: 0x1a120c, emissive: 0x04060a }), trees.length * 3);
    let nb = 0;
    trees.forEach(([x, z, h], i) => {
      dummy.rotation.set(0, R() * 6, 0); dummy.position.set(x, Y, z); dummy.scale.set(1, h, 1); dummy.updateMatrix(); trunk.setMatrixAt(i, dummy.matrix);
      const dead = R() < 0.6;
      dummy.position.set(x, Y + h * 0.45, z); dummy.scale.set(dead ? 0.001 : 1.6 + R(), dead ? 0.001 : h * 0.7, dead ? 0.001 : 1.6 + R()); dummy.updateMatrix(); crown.setMatrixAt(i, dummy.matrix);
      for (let k = 0; k < 3; k++) { dummy.position.set(x, Y + h * (0.5 + k * 0.15), z); dummy.rotation.set((R() - .5) * 2.2, R() * 6, (R() - .5) * 2.2); dummy.scale.set(1, 1.2 + R() * 1.8, 1); dummy.updateMatrix(); branch.setMatrixAt(nb++, dummy.matrix); }
    });
    for (const m of [trunk, crown, branch]) { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; world.add(m); }
  }
  // sınırlar (görünmez duvar; ormanın içine girilmez)
  addBox(VX0 - 40, VZ0, VX0, VZ1 + 40, 99); addBox(VX1, VZ0, VX1 + 40, VZ1 + 40, 99);
  addBox(VX0 - 40, VZ1, roadX(VZ1) - 5, VZ1 + 40, 99); addBox(roadX(VZ1) + 5, VZ1, VX1 + 40, VZ1 + 40, 99);

  // ---------- sokak lambaları ----------
  const lamps = [];
  for (let z = 100, k = 0; z < VZ1 - 10; z += 38, k++) {
    const s = k % 2 ? 1 : -1, x = roadX(z) + s * 4.6;
    world.add(cyl(0.07, 0.1, 5.4, mat.iron, x, Y + 2.7, z, 6));
    world.add(box(Math.abs(s) * 1.2, 0.06, 0.06, mat.iron, x - s * 0.6, Y + 5.35, z));
    const broken = R() < 0.3;
    if (!broken) lamps.push(addBulb(x - s * 1.1, Y + 5.0, z, 0xffa860, 11, 20, R() < 0.5 ? 0.6 + R() * 0.3 : 0.05));
    addBox(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 5.5);
  }

  // ---------- tabelalar ----------
  function sign(x, z, rotY, l1, l2, col = '#1a4a8a') {
    const g = new THREE.Group(); g.position.set(x, Y, z); g.rotation.y = rotY; world.add(g);
    for (const s of [-1, 1]) g.add(cyl(0.05, 0.05, 2.6, mat.metal, s * 1.3, 1.3, 0, 6));
    const t = canvasTex(512, 200, (c, w, h) => {
      c.fillStyle = col; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8e8e8'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
      c.fillStyle = '#f0f0f0'; c.textAlign = 'center'; c.font = 'bold 64px Oswald, sans-serif'; c.fillText(l1, w / 2, 92);
      c.font = '34px Oswald, sans-serif'; c.fillText(l2, w / 2, 150);
      for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(60,30,10,${R() * .5})`; c.beginPath(); c.arc(R() * w, R() * h, 4 + R() * 16, 0, 6.3); c.fill(); }
      c.fillStyle = 'rgba(110,0,0,.75)'; for (let i = 0; i < 4; i++) c.fillRect(60 + R() * 380, 100 + R() * 40, 4, 40 + R() * 60);
    });
    t.repeat.set(1, 1);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.2), new THREE.MeshLambertMaterial({ map: t, emissive: 0x202830, side: THREE.DoubleSide })); p.position.y = 2.15; g.add(p);
    addBox(x - 1.5, z - 0.3, x + 1.5, z + 0.3, 3);
    return g;
  }
  // köye dışarıdan girerken (kuzeye giden) görülen tabela
  sign(roadX(ENTER_SIGN_Z) + 5.6, ENTER_SIGN_Z, Math.PI, 'DAVUTLU', 'KÖYÜNE HOŞ GELDİNİZ');
  // evden çıkınca görülen tabela
  sign(roadX(84) + 5.6, 84, 0, 'DAVUTLU KÖYÜ', 'Nüfus: 0');
  // çıkış
  sign(roadX(EXIT_Z - 8) - 5.6, EXIT_Z - 8, 0, 'DAVUTLU', 'GÜLE GÜLE… DÖNECEKSİN', '#5a1010');
  // çıkış bariyeri (kırmızı-beyaz)
  const barrier = new THREE.Group(); barrier.position.set(roadX(EXIT_Z) - 4, Y + 1, EXIT_Z); world.add(barrier);
  world.add(box(0.3, 1.2, 0.3, mat.red, roadX(EXIT_Z) - 4.2, Y + 0.6, EXIT_Z));
  for (let i = 0; i < 8; i++) barrier.add(box(1, 0.14, 0.1, i % 2 ? mat.white : mat.red, 0.5 + i, 0, 0));

  // ---------- köy meydanı: çeşme ve muhtarlık ----------
  const px = roadX(PLAZA_Z) + 18, pz = PLAZA_Z;
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(16, 24), M({ color: 0x3a3632, emissive: 0x080a10 })); plaza.rotation.x = -Math.PI / 2; plaza.position.set(px, Y + 0.008, pz); world.add(plaza);
  const fountain = { kind: 'cesme', used: 0 };
  {
    const g = new THREE.Group(); g.position.set(px, Y, pz); world.add(g);
    g.add(box(1.8, 2.4, 0.6, M({ color: 0x8a8478, emissive: 0x0a0c10 }), 0, 1.2, 0));
    g.add(box(2.2, 0.3, 0.8, M({ color: 0x8a8478, emissive: 0x0a0c10 }), 0, 2.5, 0));
    g.add(box(1.6, 0.5, 0.9, M({ color: 0x6a6458 }), 0, 0.25, 0.7));
    g.add(box(1.4, 0.02, 0.7, M({ color: 0x300808, emissive: 0x100000 }), 0, 0.5, 0.7)); // kan kırmızısı su
    g.add(cyl(0.03, 0.03, 0.25, mat.brass, 0, 1.3, 0.4).rotateX(Math.PI / 2));
    const t = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#7a746a'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2420'; c.textAlign = 'center'; c.font = '26px serif'; c.fillText('HAYRAT · 1987', w / 2, 42); });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshLambertMaterial({ map: t })); pl.position.set(0, 1.9, 0.31); g.add(pl);
    addBox(px - 1.1, pz - 0.4, px + 1.1, pz + 1.2, 3);
    fountain.group = g;
  }
  const radio = { kind: 'radyo', used: 0 };
  {
    const hx = px + 22, hz = pz - 6, w = 10, d = 9, h = 4;
    const g = new THREE.Group(); world.add(g);
    g.add(box(w, h, 0.3, facadeM, hx, Y + h / 2, hz - d / 2)); g.add(box(w, h, 0.3, facadeM, hx, Y + h / 2, hz + d / 2));
    g.add(box(0.3, h, d, facadeM, hx + w / 2, Y + h / 2, hz));
    g.add(box(0.3, h, 2.8, facadeM, hx - w / 2, Y + h / 2, hz - 3.1)); g.add(box(0.3, h, 2.8, facadeM, hx - w / 2, Y + h / 2, hz + 3.1)); g.add(box(0.3, 1.5, 3.4, facadeM, hx - w / 2, Y + h - 0.75, hz));
    g.add(box(w + 0.6, 0.25, d + 0.6, roofM, hx, Y + h + 0.12, hz));
    g.add(box(w, 0.02, d, M({ color: 0x2a2018 }), hx, Y + 0.01, hz));
    const t = canvasTex(256, 64, (c, ww, hh) => { c.fillStyle = '#1a4a8a'; c.fillRect(0, 0, ww, hh); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 30px Oswald, sans-serif'; c.fillText('MUHTARLIK', ww / 2, 44); });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.75), new THREE.MeshLambertMaterial({ map: t, emissive: 0x101820 })); pl.position.set(hx - w / 2 - 0.17, Y + h - 0.4, hz); pl.rotation.y = -Math.PI / 2; g.add(pl);
    addBox(hx - w / 2 - 0.15, hz - d / 2 - 0.15, hx + w / 2 + 0.15, hz - d / 2 + 0.15, h); addBox(hx - w / 2 - 0.15, hz + d / 2 - 0.15, hx + w / 2 + 0.15, hz + d / 2 + 0.15, h);
    addBox(hx + w / 2 - 0.15, hz - d / 2, hx + w / 2 + 0.15, hz + d / 2, h);
    addBox(hx - w / 2 - 0.15, hz - d / 2, hx - w / 2 + 0.15, hz - 1.7, h); addBox(hx - w / 2 - 0.15, hz + 1.7, hx - w / 2 + 0.15, hz + d / 2, h);
    // masa + radyo
    g.add(box(1.6, 0.8, 0.8, M({ color: 0x3a2418 }), hx + 3, Y + 0.4, hz)); addBox(hx + 2.2, hz - 0.4, hx + 3.8, hz + 0.4, 0.8);
    const rg = new THREE.Group(); rg.position.set(hx + 3, Y + 0.8, hz); g.add(rg);
    rg.add(box(0.5, 0.3, 0.2, M({ color: 0x5a3a20, emissive: 0x0a0402 }), 0, 0.15, 0));
    rg.add(box(0.3, 0.2, 0.01, M({ color: 0xa08a50 }), -0.05, 0.16, 0.101));
    radio.led = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff3010 })); radio.led.position.set(0.18, 0.22, 0.1); rg.add(radio.led);
    radio.group = rg;
    addBulb(hx, Y + 3.6, hz, 0xc0ffd0, 3, 10, 0.8);
  }
  // meydanın kenarında asılı bez bebekler (korkuluk) ve bir kuyu
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, x = px + Math.cos(a) * 13, z = pz + Math.sin(a) * 13;
    if (Math.abs(x - roadX(z)) < 6) continue;
    world.add(cyl(0.05, 0.06, 3, mat.darkWood, x, Y + 1.5, z, 5)); world.add(box(1.2, 0.05, 0.05, mat.darkWood, x, Y + 2.4, z));
    const doll = new THREE.Group(); doll.position.set(x, Y + 1.7, z); world.add(doll);
    doll.add(box(0.3, 0.6, 0.15, M({ color: 0x4a3a2a }), 0, 0, 0)); doll.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), M({ color: 0xb0a080 })).translateY(0.42));
    addBox(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 3);
  }

  // ---------- köy mezarlığı (sürü buradan çıkar) ----------
  const cemetery = { x: roadX(520) - 34, z: 520 };
  {
    const stones = [];
    for (let i = 0; i < 40; i++) { const x = cemetery.x + (i % 8 - 3.5) * 3.2 + (R() - .5), z = cemetery.z + (Math.floor(i / 8) - 2) * 4 + (R() - .5); stones.push([x, z]); }
    const st = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 1, 0.15).translate(0, 0.5, 0), M({ color: 0x4a4a48, emissive: 0x0a0c10 }), stones.length);
    stones.forEach(([x, z], i) => { dummy.position.set(x, Y, z); dummy.rotation.set((R() - .5) * 0.3, (R() - .5) * 0.3, (R() - .5) * 0.3); dummy.scale.set(1, 0.7 + R() * 0.6, 1); dummy.updateMatrix(); st.setMatrixAt(i, dummy.matrix); });
    st.instanceMatrix.needsUpdate = true; st.frustumCulled = false; world.add(st);
    cemetery.stones = stones;
  }

  // ---------- terk edilmiş arabalar, saman balyaları ----------
  for (let i = 0; i < 10; i++) {
    const z = 140 + R() * 500, s = R() < .5 ? -1 : 1, x = roadX(z) + s * (6.5 + R() * 2);
    if (overlaps(x - 1.2, z - 2.4, x + 1.2, z + 2.4, 1)) continue;
    const g = new THREE.Group(); g.position.set(x, Y, z); g.rotation.y = (R() - .5) * 0.6; world.add(g);
    const pm = M({ color: [0x2a3a4a, 0x4a4a3a, 0x3a1a1a][i % 3], emissive: 0x04060a });
    g.add(box(1.8, 0.6, 4, pm, 0, 0.55, 0)); g.add(box(1.6, 0.5, 1.8, M({ color: 0x050505 }), 0, 1.1, -0.2));
    g.rotation.z = (R() - .5) * 0.15;
    addBox(x - 1.2, z - 2.3, x + 1.2, z + 2.3, 1.6);
  }

  // ---------- çarpışma ----------
  function near(x, z) { return grid.get(KEY(Math.floor(x / 16), Math.floor(z / 16))) || []; }
  function collide(p, r, y = Y) {
    let hit = false;
    for (let it = 0; it < 2; it++) {
      const seen = new Set();
      for (const dx of [-r, r]) for (const dz of [-r, r]) for (const b of near(p.x + dx, p.z + dz)) {
        if (seen.has(b)) continue; seen.add(b);
        if (y - Y > b.h) continue;
        const qx = Math.max(b.x0, Math.min(p.x, b.x1)), qz = Math.max(b.z0, Math.min(p.z, b.z1));
        const ddx = p.x - qx, ddz = p.z - qz, d2 = ddx * ddx + ddz * ddz;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 > 1e-9) { const d = Math.sqrt(d2); p.x = qx + ddx / d * r; p.z = qz + ddz / d * r; }
        else { const l = p.x - b.x0, rr = b.x1 - p.x, t = p.z - b.z0, bb = b.z1 - p.z, m = Math.min(l, rr, t, bb); if (m === l) p.x = b.x0 - r; else if (m === rr) p.x = b.x1 + r; else if (m === t) p.z = b.z0 - r; else p.z = b.z1 + r; }
      }
    }
    return hit;
  }
  function solidAt(x, y, z) { for (const b of near(x, z)) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y - Y < b.h) return true; return false; }
  return { collide, solidAt, fountain, radio, lamps, cemetery, plaza: { x: px, z: pz }, houses: houses.length, barrier };
}
