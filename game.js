// KAFES — Bekçinin Evi. Özgün bir birinci şahıs korku/kaçış oyunu.
import * as THREE from 'three';
import { Sound } from './sound.js';
import * as Shop from './shop.js';
import { headGeometry, WARDEN_BUMPS, GHOST_BUMPS, wardenFaceTexture, ghostFaceTexture, clothTexture, furTexture } from './faces.js';

const $ = id => document.getElementById(id);
const sfx = new Sound();
const isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
if (isTouch) document.body.classList.add('touch');
const save = Shop.load();

// =================== HARİTA ===================
const CELL = 2, LH = 3.2, W = 22, D = 18;
// # duvar  . zemin  D kapı  R kırmızı kilitli  B mavi kilitli  S vidalı kapı  C hücre kapısı (vidalı)  X ana çıkış  = merdiven
const MAP_SRC = [
  [ // 0: BODRUM
    '######################',
    '#.....#.......#......#',
    '#.....#.......#......#',
    '#.....C.......D......#',
    '#.....#.......#......#',
    '#######.......###D####',
    '#.....#.......#......#',
    '#.....D.......#......#',
    '#.....#.......D......#',
    '#.....#.......########',
    '###R###.......#==#...#',
    '#.....#.......#==#...#',
    '#.....#.......#==#...#',
    '#.....#.......#==#...#',
    '#.....#..............#',
    '#.....#..............#',
    '#.....#..............#',
    '######################'],
  [ // 1: ZEMİN KAT
    '######################',
    '#.....#.......#......#',
    '#.....#.......#......#',
    '#.....D.......#......#',
    '#.....#.......#......#',
    '###D###.......###B####',
    '#.....#.......#......#',
    '#.....D..............#',
    '#.....#..............#',
    '#.....#..............#',
    '###S###.......#==#...#',
    '#.....#.......#==#...#',
    '#.....#.......#==#...#',
    '#.....#.......#==#...#',
    '#.....#.......####...#',
    '#.....#..............#',
    '#.....#..............#',
    '##########X###########'],
];
const MAPS = MAP_SRC.map(rows => rows.map(r => r.split('')));
MAPS.forEach((m, L) => m.forEach((r, z) => { if (r.length !== W) console.error('harita satırı hatalı', L, z); }));
const STAIR_ZT = 10 * CELL, STAIR_ZB = 14 * CELL, STAIR_X0 = 15 * CELL, STAIR_X1 = 17 * CELL;

const cellAt = (L, x, z) => (x < 0 || z < 0 || x >= W || z >= D) ? '#' : MAPS[L][z][x];
const inStair = (x, z) => x >= STAIR_X0 && x < STAIR_X1 && z >= STAIR_ZT && z < STAIR_ZB;
const stairY = z => LH * THREE.MathUtils.clamp((STAIR_ZB - z) / (STAIR_ZB - STAIR_ZT), 0, 1);
const levelOf = y => (y > LH / 2 ? 1 : 0);
const groundY = (x, z, curY) => inStair(x, z) ? stairY(z) : (curY > LH / 2 ? LH : 0);

// =================== RENDER ===================
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030203);
scene.fog = new THREE.FogExp2(0x030203, 0.07);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.03, 90);
scene.add(camera);
const ambLight = new THREE.AmbientLight(0x5a5a78, 0.55); scene.add(ambLight);
const hemiLight = new THREE.HemisphereLight(0x40405a, 0x1a0c08, 0.35); scene.add(hemiLight);
function applyDaylight(on) {
  ambLight.intensity = on ? 2.4 : 0.55; ambLight.color.set(on ? 0xfff2dc : 0x5a5a78);
  hemiLight.intensity = on ? 1.6 : 0.35; hemiLight.color.set(on ? 0xfff6e8 : 0x40405a);
  scene.fog.density = on ? 0.022 : 0.07; scene.fog.color.set(on ? 0x2a2520 : 0x030203); scene.background.set(on ? 0x2a2520 : 0x030203);
}
const flash = new THREE.SpotLight(0xfff0d0, 40, 20, Math.PI / 6.2, 0.5, 1.3);
flash.position.set(0.2, -0.15, 0.1);
camera.add(flash); camera.add(flash.target); flash.target.position.set(0, -0.1, -1);
let flashOn = true;
const muzzle = new THREE.PointLight(0xffc070, 0, 10, 1.5);
camera.add(muzzle); muzzle.position.set(0.3, -0.2, -0.8);

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
});

// =================== DOKULAR ===================
function speckle(g, w, h, n, a) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${a * Math.random()})` : `rgba(255,255,255,${a * 0.5 * Math.random()})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}
function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function stains(g, w, h, n, col) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 15 + Math.random() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
const texWood = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#2e2016'; g.fillRect(0, 0, w, h);
  const ph = 32;
  for (let y = 0; y < h; y += ph) {
    let x = -Math.random() * 80;
    while (x < w) {
      const len = 70 + Math.random() * 100, l = 17 + Math.random() * 12;
      g.fillStyle = `hsl(24,${28 + Math.random() * 15}%,${l}%)`; g.fillRect(x, y, len, ph - 2);
      for (let k = 0; k < 6; k++) {
        g.strokeStyle = `rgba(0,0,0,${0.08 + Math.random() * 0.12})`; g.beginPath();
        const yy = y + Math.random() * ph; g.moveTo(x, yy); g.bezierCurveTo(x + len * .3, yy + 3, x + len * .6, yy - 3, x + len, yy); g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x + len - 2, y, 2, ph); x += len;
    }
    g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(0, y + ph - 2, w, 2);
  }
  stains(g, w, h, 4, 'rgba(10,5,0,.4)'); speckle(g, w, h, 1500, 0.15);
}, 1, 1);
const texWallpaper = canvasTex(256, 410, (g, w, h) => {
  g.fillStyle = '#4b4a33'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(20,22,8,.28)'; g.fillRect(x, 0, 9, h); }
  g.fillStyle = 'rgba(110,100,60,.3)';
  for (let y = 16, r = 0; y < h; y += 44, r++) for (let x = 16; x < w + 16; x += 32) { g.beginPath(); g.ellipse(x + (r % 2) * 16, y, 5, 10, 0, 0, Math.PI * 2); g.fill(); }
  stains(g, w, h, 7, 'rgba(35,22,5,.5)');
  for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(25,15,5,.35)'; g.fillRect(Math.random() * w, 0, 1 + Math.random() * 3, 40 + Math.random() * 160); }
  // ahşap lambri
  g.fillStyle = '#2a1d13'; g.fillRect(0, h * 0.7, w, h * 0.3);
  for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x, h * 0.7, 3, h * 0.3); }
  g.fillStyle = '#16100a'; g.fillRect(0, h * 0.7, w, 7);
  speckle(g, w, h, 2500, 0.18);
});
const texConcrete = canvasTex(256, 410, (g, w, h) => {
  g.fillStyle = '#4a4744'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 9000, 0.25);
  stains(g, w, h, 10, 'rgba(20,25,15,.45)');
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (Math.random() - .5) * 40; y += Math.random() * 30; g.lineTo(x, y); } g.stroke(); }
  for (let y = 0; y < h; y += 68) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y, w, 2); }
  const gr = g.createLinearGradient(0, h * .75, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,15,5,.6)'); g.fillStyle = gr; g.fillRect(0, h * .75, w, h * .25);
});
const texFloorCon = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#383532'; g.fillRect(0, 0, w, h); speckle(g, w, h, 8000, 0.3); stains(g, w, h, 6, 'rgba(10,8,5,.6)');
  g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
});
const texCeil = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#5c574d'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2000, 0.2); stains(g, w, h, 3, 'rgba(40,30,10,.5)'); });
const texDoor = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#3d2618'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(0,0,0,${Math.random() * .25})`; g.beginPath(); const x = Math.random() * w; g.moveTo(x, 0); g.lineTo(x + (Math.random() - .5) * 8, h); g.stroke(); }
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4;
  g.strokeRect(14, 14, w - 28, h * .42); g.strokeRect(14, h * .5, w - 28, h * .45);
  g.strokeStyle = 'rgba(255,220,180,.08)'; g.lineWidth = 2; g.strokeRect(17, 17, w - 34, h * .42 - 6);
  speckle(g, w, h, 600, 0.2);
});
const texCrate = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#5a3f22'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) { g.fillStyle = `hsl(28,38%,${22 + Math.random() * 8}%)`; g.fillRect(0, y + 1, w, 30); }
  g.fillStyle = '#2d1e10'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
  g.save(); g.translate(w / 2, h / 2); g.rotate(Math.PI / 4); g.fillRect(-90, -6, 180, 12); g.restore();
  speckle(g, w, h, 500, 0.25);
});
const texRug = canvasTex(256, 192, (g, w, h) => {
  g.fillStyle = '#4a0f0c'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#8a6a2a'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
  g.strokeStyle = '#1e0605'; g.lineWidth = 3; g.strokeRect(26, 26, w - 52, h - 52);
  g.fillStyle = '#7a5520'; g.beginPath(); g.ellipse(w / 2, h / 2, 50, 34, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3a0907'; g.beginPath(); g.ellipse(w / 2, h / 2, 30, 18, 0, 0, Math.PI * 2); g.fill();
  speckle(g, w, h, 3000, 0.3); stains(g, w, h, 3, 'rgba(0,0,0,.5)');
});

const M = (o) => new THREE.MeshLambertMaterial(o);
const mat = {
  wallpaper: M({ map: texWallpaper }), concrete: M({ map: texConcrete }),
  wood: M({ map: texWood }), floorCon: M({ map: texFloorCon }), ceil: M({ map: texCeil }),
  door: M({ map: texDoor }), crate: M({ map: texCrate }), rug: M({ map: texRug }),
  darkWood: M({ color: 0x2a1a10 }), midWood: M({ color: 0x4a3020 }), fabric: M({ color: 0x4a1515 }),
  cloth: M({ color: 0x8a8270 }), white: M({ color: 0xb0aa9c }), metal: M({ color: 0x6a6a6a }),
  rust: M({ color: 0x5a3220 }), black: M({ color: 0x0c0c0c }), iron: M({ color: 0x2c2c30 }),
  brass: M({ color: 0xb08a3a, emissive: 0x201000 }), red: M({ color: 0x9a1a12, emissive: 0x200000 }),
  blue: M({ color: 0x1a3a9a, emissive: 0x000a20 }), gold: M({ color: 0xd4a83a, emissive: 0x302000 }),
  green: M({ color: 0x3a4a22 }), bulb: new THREE.MeshBasicMaterial({ color: 0xffd9a0 }),
};

// =================== YARDIMCILAR ===================
function box(w, h, d, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; }
function cyl(rt, rb, h, m, x = 0, y = 0, z = 0, seg = 12) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); return o; }
const clamp = THREE.MathUtils.clamp;

// =================== DÜNYA ===================
const world = new THREE.Group(); scene.add(world);
const occluders = [];
const dummy = new THREE.Object3D();
function instanced(geo, material, list, place) {
  const im = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach((p, i) => { place(dummy, p); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
  im.instanceMatrix.needsUpdate = true; world.add(im); return im;
}
function hasOpenNeighbor(L, x, z) {
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && cellAt(L, x + dx, z + dz) !== '#') return true;
  return false;
}
function buildLevel(L) {
  const walls = [], floors = [], ceils = [];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const c = MAPS[L][z][x];
    if (c === '#') { if (hasOpenNeighbor(L, x, z)) walls.push([x, z]); continue; }
    if (c !== '=') floors.push([x, z]);
    if (L === 1 || MAPS[1][z][x] !== '=') ceils.push([x, z]);
  }
  const wm = instanced(new THREE.BoxGeometry(CELL, LH, CELL), L ? mat.wallpaper : mat.concrete, walls,
    (o, [x, z]) => o.position.set(x * CELL + CELL / 2, L * LH + LH / 2, z * CELL + CELL / 2));
  occluders.push(wm);
  const fg = new THREE.PlaneGeometry(CELL, CELL); fg.rotateX(-Math.PI / 2);
  instanced(fg, L ? mat.wood : mat.floorCon, floors, (o, [x, z]) => o.position.set(x * CELL + CELL / 2, L * LH + 0.001, z * CELL + CELL / 2));
  const cg = new THREE.PlaneGeometry(CELL, CELL); cg.rotateX(Math.PI / 2);
  instanced(cg, mat.ceil, ceils, (o, [x, z]) => o.position.set(x * CELL + CELL / 2, L ? 2 * LH - 0.001 : LH - 0.06, z * CELL + CELL / 2));
}
buildLevel(0); buildLevel(1);
// Merdiven basamakları
for (let i = 0; i < 8; i++) {
  const h = (i + 1) * LH / 8;
  const s = box(STAIR_X1 - STAIR_X0, h, 1, mat.wood, (STAIR_X0 + STAIR_X1) / 2, h / 2, STAIR_ZB - i - 0.5);
  world.add(s);
}
// Dış zemin (çıkış kapısının ardı)
const yard = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), M({ color: 0x0d1a0c }));
yard.rotation.x = -Math.PI / 2; yard.position.set(22, LH - 0.02, 46); world.add(yard);

// =================== IŞIKLAR ===================
const bulbs = [];
function addBulb(x, y, z, color = 0xffc887, intensity = 6, dist = 11, flicker = 0, off = false) {
  const l = new THREE.PointLight(color, off ? 0 : intensity, dist, 1.6); l.position.set(x, y, z); scene.add(l);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), off ? mat.black : mat.bulb); b.position.set(x, y + 0.05, z); scene.add(b);
  const wire = box(0.01, 0.3, 0.01, mat.black, x, y + 0.25, z); scene.add(wire);
  const o = { l, b, base: intensity, flicker, off, t: Math.random() * 10 }; bulbs.push(o); return o;
}
addBulb(7, 2.75, 5, 0xffb070, 4.5, 9, 0.6);          // hücre
addBulb(21, 2.75, 10, 0xffc887, 5, 11, 0.2);          // bodrum hol
addBulb(21, 2.75, 28, 0xffc887, 4, 11, 0.4);          // bodrum alt
addBulb(21, LH + 2.75, 12, 0xffd8a0, 6, 12, 0.05);    // salon
addBulb(7, LH + 2.75, 16, 0xffd0a0, 4.5, 9, 0.3);     // mutfak
const bulbBoiler = addBulb(36, 2.75, 6, 0xa0c8ff, 5, 10, 0.1, true);   // sigorta takılınca yanar
const bulbExit = addBulb(21, LH + 2.75, 31, 0xffe0b0, 6, 10, 0.1, true);

// =================== KAPILAR ===================
const doors = [];
const doorGrid = [new Array(W * D).fill(null), new Array(W * D).fill(null)];
const doorAt = (L, x, z) => (x < 0 || z < 0 || x >= W || z >= D) ? null : doorGrid[L][z * W + x];
const interactables = [];
function tagRef(obj, ref) { obj.traverse(o => { o.userData.ref = ref; }); }

function screwPlate(group, x, y) {
  const plate = box(0.34, 0.42, 0.14, mat.metal, x, y, 0); group.add(plate);
  const screws = [];
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const pair = new THREE.Group();
    for (const sz of [-1, 1]) { const s = cyl(0.025, 0.025, 0.02, mat.brass, 0, 0, sz * 0.075, 8); s.rotation.x = Math.PI / 2; pair.add(s); }
    pair.position.set(x + sx * 0.12, y + sy * 0.16, 0); group.add(pair); screws.push(pair);
  }
  return { plate, screws };
}
function makeDoor(L, cx, cz, type) {
  const alongX = cellAt(L, cx - 1, cz) === '#' && cellAt(L, cx + 1, cz) === '#';
  const d = {
    kind: 'door', L, cx, cz, type, alongX, open: false,
    unlocked: type === 'D' || type === 'C' && false, screws: 0, progress: 0,
    keyDone: type !== 'X', screwParts: null,
  };
  if (type === 'D') d.unlocked = true;
  if (type === 'S' || type === 'C' || type === 'X') d.screws = 4;
  const y = L * LH, pw = CELL - 0.08;
  const pivot = new THREE.Group();
  const panel = new THREE.Group(); pivot.add(panel);
  if (type === 'C') {
    // demir parmaklıklı hücre kapısı
    panel.add(box(pw, 0.08, 0.08, mat.iron, pw / 2, 0.06, 0));
    panel.add(box(pw, 0.08, 0.08, mat.iron, pw / 2, 2.55, 0));
    panel.add(box(pw, 0.06, 0.06, mat.iron, pw / 2, 1.3, 0));
    for (let i = 0; i < 9; i++) panel.add(cyl(0.025, 0.025, 2.5, mat.iron, 0.1 + i * (pw - 0.2) / 8, 1.3, 0, 6));
    // tıklama kolaylığı için görünmez yüzey
    const hit = box(pw, 2.6, 0.1, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), pw / 2, 1.3, 0);
    panel.add(hit);
  } else {
    const p = box(pw, 2.6, 0.08, type === 'X' ? M({ color: 0x3a3a3e }) : mat.door, pw / 2, 1.3, 0);
    panel.add(p);
    const knob = cyl(0.04, 0.04, 0.22, mat.brass, pw - 0.18, 1.0, 0, 8); knob.rotation.x = Math.PI / 2; panel.add(knob);
  }
  if (type === 'R' || type === 'B') {
    const m = type === 'R' ? mat.red : mat.blue;
    panel.add(box(pw - 0.1, 0.12, 0.1, m, pw / 2, 2.2, 0));
    panel.add(box(0.18, 0.22, 0.14, m, pw - 0.2, 1.25, 0));
    const sh = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 12, Math.PI), mat.metal); sh.position.set(pw - 0.2, 1.38, 0); panel.add(sh);
  }
  if (d.screws) d.screwParts = screwPlate(panel, type === 'C' ? pw - 0.3 : pw - 0.45, type === 'X' ? 1.55 : 1.2);
  if (type === 'X') {
    d.padlock = box(0.16, 0.2, 0.16, mat.gold, pw - 0.18, 1.0, 0); panel.add(d.padlock);
    d.led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2010 }));
    d.led.position.set(pw - 0.45, 1.85, 0.08); panel.add(d.led);
    panel.add(box(0.16, 0.24, 0.04, mat.black, pw - 0.45, 1.85, 0.05));
  }
  if (alongX) { pivot.position.set(cx * CELL + 0.04, y, cz * CELL + CELL / 2); d.closedAng = 0; d.openAng = -Math.PI / 2; }
  else { pivot.position.set(cx * CELL + CELL / 2, y, cz * CELL + 0.04); d.closedAng = -Math.PI / 2; d.openAng = 0; }
  d.ang = d.closedAng; pivot.rotation.y = d.ang; d.pivot = pivot;
  world.add(pivot);
  // kapı üstü kiriş
  const lint = box(CELL, LH - 2.62, CELL, L ? mat.wallpaper : mat.concrete, cx * CELL + CELL / 2, y + 2.62 + (LH - 2.62) / 2, cz * CELL + CELL / 2);
  world.add(lint); occluders.push(lint);
  tagRef(pivot, d); interactables.push(pivot);
  doors.push(d); doorGrid[L][cz * W + cx] = d;
  return d;
}
let exitDoor = null;
for (let L = 0; L < 2; L++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
  const c = MAPS[L][z][x];
  if ('DRBSCX'.includes(c)) { const d = makeDoor(L, x, z, c); if (c === 'X') exitDoor = d; }
}
function doorSlab(d) {
  const x0 = d.cx * CELL, z0 = d.cz * CELL;
  return d.alongX ? [x0, z0 + CELL / 2 - 0.07, x0 + CELL, z0 + CELL / 2 + 0.07] : [x0 + CELL / 2 - 0.07, z0, x0 + CELL / 2 + 0.07, z0 + CELL];
}
const enemyCanUse = d => d.type !== 'X' && (d.unlocked || d.type === 'D');

// =================== MOBİLYA ===================
const furn = [];
const furnGrid = [new Map(), new Map()];
const hideSpots = [];
function addFurn(L, kind, x, z, w, d, h, opt = {}) {
  const g = new THREE.Group(); g.position.set(x, L * LH, z);
  const wood = mat.darkWood;
  switch (kind) {
    case 'bed': {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.07, 0.4, 0.07, wood, sx * (w / 2 - 0.04), 0.2, sz * (d / 2 - 0.04)));
      for (const sx of [-1, 1]) g.add(box(0.05, 0.13, d, wood, sx * (w / 2 - 0.03), 0.4, 0));
      g.add(box(w, 0.13, 0.05, wood, 0, 0.4, d / 2 - 0.03));
      g.add(box(w - 0.08, 0.17, d - 0.1, mat.cloth, 0, 0.55, 0.03));
      g.add(box(w * 0.6, 0.1, 0.35, mat.white, 0, 0.68, -d / 2 + 0.3));
      g.add(box(w, 1.1, 0.08, wood, 0, 0.55, -d / 2));
      g.add(box(0.02, 0.3, d * 0.8, M({ color: 0x4a3a30 }), -w / 2 - 0.01, 0.48, 0.1)); // sarkan battaniye (tek yan)
      break;
    }
    case 'table': case 'desk': case 'bench': {
      g.add(box(w, 0.06, d, kind === 'bench' ? mat.midWood : wood, 0, h - 0.03, 0));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.07, h - 0.06, 0.07, wood, sx * (w / 2 - 0.06), (h - 0.06) / 2, sz * (d / 2 - 0.06)));
      if (kind === 'desk') g.add(box(0.5, h * 0.6, d - 0.1, mat.midWood, w / 2 - 0.3, h * 0.62, 0));
      if (kind === 'bench') { g.add(box(0.4, 0.05, 0.1, mat.metal, -0.6, h + 0.02, 0)); g.add(cyl(0.05, 0.05, 0.25, mat.rust, 0.7, h + 0.12, -0.1)); g.add(box(w - 0.1, 0.5, 0.04, mat.midWood, 0, h + 0.25, -d / 2 + 0.02)); }
      break;
    }
    case 'wardrobe': {
      g.add(box(w, h, d, wood, 0, h / 2, 0));
      const [fx, fz] = opt.face;
      const fw = fx ? d : w;
      const seam = box(fx ? 0.02 : 0.03, h - 0.2, fx ? 0.03 : 0.02, mat.black, fx * (w / 2 + 0.005), h / 2, fz * (d / 2 + 0.005));
      g.add(seam);
      for (const s of [-1, 1]) {
        const k = cyl(0.03, 0.03, 0.05, mat.brass, fx * (w / 2 + 0.02) + (fz ? s * 0.12 : 0), 1.1, fz * (d / 2 + 0.02) + (fx ? s * 0.12 : 0), 6);
        k.rotation.set(fz ? Math.PI / 2 : 0, 0, fx ? Math.PI / 2 : 0); g.add(k);
      }
      g.add(box(fx ? 0.02 : fw - 0.2, 0.25, fx ? fw - 0.2 : 0.02, mat.black, fx * (w / 2 + 0.005), h - 0.3, fz * (d / 2 + 0.005)));
      const spot = { kind: 'hide', L, x, z, face: opt.face, group: g, w, d };
      tagRef(g, spot); interactables.push(g); hideSpots.push(spot);
      break;
    }
    case 'shelf': case 'bookshelf': {
      const thinX = w < d;
      g.add(box(thinX ? w : 0.05, h, thinX ? 0.05 : d, wood, 0, h / 2, thinX ? -d / 2 : 0).translateX(thinX ? 0 : -w / 2));
      g.add(box(thinX ? w : 0.05, h, thinX ? 0.05 : d, wood, 0, h / 2, thinX ? d / 2 : 0).translateX(thinX ? 0 : w / 2));
      for (let i = 0; i < 4; i++) g.add(box(w, 0.04, d, mat.midWood, 0, 0.1 + i * (h - 0.15) / 3, 0));
      const bk = kind === 'bookshelf' ? 18 : 6;
      for (let i = 0; i < bk; i++) {
        const lvl = Math.floor(Math.random() * 3), along = (Math.random() - 0.5) * (thinX ? d : w) * 0.85;
        const cols = [0x5a1a12, 0x1a3a2a, 0x3a2a12, 0x22223a, 0x6a5a3a];
        const bm = kind === 'bookshelf' ? M({ color: cols[i % 5] }) : (Math.random() < .5 ? mat.rust : mat.crate);
        const bw = kind === 'bookshelf' ? 0.06 : 0.25, bh = kind === 'bookshelf' ? 0.28 : 0.2;
        g.add(box(thinX ? w * 0.7 : bw, bh, thinX ? bw : d * 0.7, bm, thinX ? 0 : along, 0.12 + lvl * (h - 0.15) / 3 + bh / 2, thinX ? along : 0));
      }
      break;
    }
    case 'crate': g.add(box(w, h, d, mat.crate, 0, h / 2, 0)); break;
    case 'barrel': {
      const r = Math.min(w, d) / 2; g.add(cyl(r, r * 0.92, h, mat.rust, 0, h / 2, 0, 14));
      for (const yy of [0.15, h - 0.15]) g.add(cyl(r + 0.01, r + 0.01, 0.05, mat.iron, 0, yy, 0, 14));
      break;
    }
    case 'boiler': {
      const r = w / 2; g.add(cyl(r, r, h, mat.rust, 0, h / 2, 0, 18));
      g.add(cyl(0.12, 0.12, LH - h, mat.iron, 0.3, h + (LH - h) / 2, 0.2));
      g.add(cyl(0.08, 0.08, LH, mat.iron, -r - 0.1, LH / 2, 0));
      const win = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), new THREE.MeshBasicMaterial({ color: 0xff4a10 }));
      win.position.set(-r - 0.01, 0.6, 0); win.rotation.y = -Math.PI / 2; g.add(win);
      const glow = new THREE.PointLight(0xff5010, 2.5, 5, 1.5); glow.position.set(-r - 0.4, 0.6, 0); g.add(glow);
      break;
    }
    case 'sofa': {
      g.add(box(w, 0.45, d, mat.fabric, 0, 0.25, 0));
      g.add(box(w, 0.55, 0.25, mat.fabric, 0, 0.7, -d / 2 + 0.12));
      for (const s of [-1, 1]) g.add(box(0.22, 0.6, d, mat.fabric, s * (w / 2 - 0.11), 0.35, 0));
      break;
    }
    case 'counter': {
      g.add(box(w, h - 0.05, d, mat.midWood, 0, (h - 0.05) / 2, 0));
      g.add(box(w + 0.04, 0.05, d + 0.04, mat.white, 0, h - 0.02, 0));
      g.add(box(w * 0.6, 0.05, 0.6, mat.metal, 0, h + 0.005, 1.4));
      break;
    }
    case 'fridge': g.add(box(w, h, d, mat.white, 0, h / 2, 0)); g.add(box(0.04, 0.5, 0.04, mat.metal, -w / 2 + 0.15, h * 0.65, d / 2 + 0.03)); break;
    case 'tub': g.add(box(w, h, d, mat.white, 0, h / 2, 0)); g.add(box(w - 0.15, 0.04, d - 0.15, M({ color: 0x2a2a20 }), 0, h - 0.01, 0)); break;
    case 'kennel': {
      g.add(box(w, h * 0.7, d, mat.midWood, 0, h * 0.35, 0));
      const r1 = box(w * 0.75, 0.06, d + 0.1, mat.rust, -w * 0.25, h * 0.85, 0); r1.rotation.z = 0.6; g.add(r1);
      const r2 = box(w * 0.75, 0.06, d + 0.1, mat.rust, w * 0.25, h * 0.85, 0); r2.rotation.z = -0.6; g.add(r2);
      g.add(box(0.5, 0.45, 0.02, mat.black, 0, 0.25, -d / 2 - 0.01));
      break;
    }
    case 'bucket': g.add(cyl(0.22, 0.17, 0.4, mat.metal, 0, 0.2, 0)); break;
    case 'clock': {
      g.add(box(w, h, d, wood, 0, h / 2, 0));
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), mat.white); face.position.set(0, h - 0.4, d / 2 + 0.01); g.add(face);
      break;
    }
    case 'cabinet': case 'nightstand': g.add(box(w, h, d, mat.midWood, 0, h / 2, 0)); g.add(box(w * 0.9, 0.02, d * 0.9, mat.black, 0, h * 0.6, 0)); break;
    case 'carpet': { const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat.rug); c.rotation.x = -Math.PI / 2; c.position.y = 0.01; g.add(c); break; }
  }
  world.add(g);
  const f = { L, kind, x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, solid: kind !== 'carpet' };
  furn.push(f);
  if (f.solid) {
    for (let cz = Math.floor(f.z0 / CELL); cz <= Math.floor(f.z1 / CELL); cz++)
      for (let cx = Math.floor(f.x0 / CELL); cx <= Math.floor(f.x1 / CELL); cx++) {
        const k = cz * W + cx; if (!furnGrid[L].has(k)) furnGrid[L].set(k, []); furnGrid[L].get(k).push(f);
      }
  }
  return g;
}
// Bodrum
addFurn(0, 'bed', 3.2, 4.0, 1.1, 2.2, 0.5);
addFurn(0, 'table', 10.8, 3.0, 1.0, 0.8, 0.8);
addFurn(0, 'bucket', 10.8, 9.0, 0.5, 0.5, 0.4);
addFurn(0, 'crate', 15.0, 9.0, 1.2, 1.2, 1.0);
addFurn(0, 'crate', 27.0, 19.0, 1.2, 1.2, 1.2);
addFurn(0, 'barrel', 15.0, 31.0, 0.8, 0.8, 1.1);
addFurn(0, 'shelf', 14.4, 22.0, 0.6, 3.0, 2.0);
addFurn(0, 'boiler', 39.5, 5.5, 2.2, 2.2, 2.6);
addFurn(0, 'shelf', 36.0, 12.4, 4.0, 0.6, 2.0);
addFurn(0, 'crate', 40.5, 16.5, 1.2, 1.2, 0.9);
addFurn(0, 'bench', 4.5, 12.6, 3.5, 0.9, 0.9);
addFurn(0, 'table', 7.0, 28.0, 1.6, 1.0, 0.8);
addFurn(0, 'cabinet', 2.5, 24.0, 0.7, 1.4, 1.6);
addFurn(0, 'barrel', 40.6, 21.0, 0.8, 0.8, 1.1);
addFurn(0, 'barrel', 40.6, 22.2, 0.8, 0.8, 1.1);
// Zemin kat
addFurn(1, 'bed', 4.0, 4.5, 2.0, 2.4, 0.6);
addFurn(1, 'nightstand', 2.6, 7.4, 0.6, 0.6, 0.6);
addFurn(1, 'wardrobe', 11.55, 8.0, 0.8, 1.5, 2.2, { face: [-1, 0] });
addFurn(1, 'carpet', 21.0, 9.0, 4.0, 3.0, 0.02);
addFurn(1, 'sofa', 17.0, 4.5, 3.0, 1.0, 0.85);
addFurn(1, 'table', 21.0, 14.0, 2.0, 1.2, 0.8);
addFurn(1, 'clock', 27.4, 2.8, 0.6, 0.5, 2.2);
addFurn(1, 'cabinet', 14.5, 22.0, 0.8, 2.0, 1.0);
addFurn(1, 'wardrobe', 27.55, 26.0, 0.8, 1.5, 2.2, { face: [-1, 0] });
addFurn(1, 'desk', 36.0, 4.2, 2.4, 1.1, 0.8);
addFurn(1, 'bookshelf', 41.6, 6.0, 0.6, 3.0, 2.3);
addFurn(1, 'counter', 2.6, 16.0, 1.0, 6.0, 0.95);
addFurn(1, 'table', 8.0, 16.0, 1.6, 1.6, 0.8);
addFurn(1, 'fridge', 11.4, 13.0, 0.9, 0.8, 2.0);
addFurn(1, 'shelf', 2.4, 28.0, 0.6, 4.0, 2.0);
addFurn(1, 'crate', 10.5, 32.5, 1.2, 1.2, 0.9);
addFurn(1, 'tub', 40.8, 24.0, 1.4, 2.6, 0.6);
addFurn(1, 'wardrobe', 37.0, 33.55, 1.5, 0.8, 2.2, { face: [0, -1] });
addFurn(1, 'kennel', 26.6, 33.0, 1.4, 1.2, 1.0);

// Sigorta kutusu (kazan dairesi duvarı)
const fuseBox = { kind: 'fuse', L: 0, powered: false };
{
  const g = new THREE.Group(); g.position.set(33, 1.5, 2.08);
  g.add(box(0.5, 0.7, 0.14, M({ color: 0x4a5a4a })));
  const slot = box(0.12, 0.2, 0.05, mat.black, 0, 0, 0.08); g.add(slot);
  const warn = box(0.3, 0.08, 0.02, M({ color: 0xc8a010 }), 0, 0.25, 0.08); g.add(warn);
  fuseBox.fuse = cyl(0.03, 0.03, 0.16, mat.white, 0, 0, 0.1); fuseBox.fuse.visible = false; g.add(fuseBox.fuse);
  fuseBox.led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2010 }));
  fuseBox.led.position.set(0.18, -0.25, 0.08); g.add(fuseBox.led);
  world.add(g); tagRef(g, fuseBox); interactables.push(g);
}

// Gıcırdayan tahtalar
const creaky = [[1, 18, 6], [1, 12.8, 14], [1, 24, 24], [0, 20, 16], [1, 30, 16], [0, 30, 30]].map(([L, x, z]) => ({ L, x, z, cd: 0 }));
creaky.forEach(c => { const p = box(1.1, 0.012, 0.5, M({ color: 0x241810 }), c.x, c.L * LH + 0.006, c.z); world.add(p); });

// =================== EŞYALAR ===================
const ITEM = {
  tornavida: { name: 'Tornavida', desc: 'Vidalı kapıları ve plakaları söker. Eline alıp kapıya bakarak Etkileşim\'e basılı tut.' },
  silah: { name: 'Tabanca', desc: 'Bekçinin yatağının altından aldın. Bekçiyi bir süre bayıltır, köpeği uyutur. Mermi gerekir (en fazla 25).' },
  kirmizi_anahtar: { name: 'Kırmızı Anahtar', desc: 'Kırmızı işaretli kapıyı açar.' },
  mavi_anahtar: { name: 'Mavi Anahtar', desc: 'Mavi işaretli kapıyı açar.' },
  ana_anahtar: { name: 'Ana Kapı Anahtarı', desc: 'Ana kapıdaki asma kilidi açar.' },
  sigorta: { name: 'Sigorta', desc: 'Bodrumdaki kazan dairesinde bulunan sigorta kutusuna tak.' },
  mermi: { name: 'Mermi kutusu', desc: '3 mermi.' },
  ak47: { name: 'AK-47', desc: 'Otomatik tüfek. Ateş tuşunu basılı tut. Güçlü ama çok gürültülü ve teper.' },
  m416: { name: 'M416', desc: 'Otomatik tüfek. Ateş tuşunu basılı tut. Hızlı ve isabetli.' },
};
const GUNS = {
  silah: { rate: 0.55, auto: false, stun: 25, spread: 0.008, snd: 'gunshot', kick: 1, climb: 0.02, noise: 45 },
  ak47: { rate: 0.11, auto: true, stun: 30, spread: 0.03, snd: 'ak47', kick: 0.75, climb: 0.012, noise: 55 },
  m416: { rate: 0.085, auto: true, stun: 30, spread: 0.016, snd: 'm416', kick: 0.45, climb: 0.006, noise: 50 },
};
function itemMesh(type) {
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
    case 'mermi': {
      g.add(box(0.16, 0.07, 0.1, M({ color: 0x3e4a22, emissive: 0x070a02 }), 0, 0.035, 0));
      g.add(box(0.1, 0.03, 0.005, mat.gold, 0, 0.04, 0.051));
      for (let i = 0; i < 3; i++) g.add(cyl(0.007, 0.007, 0.03, mat.brass, -0.03 + i * 0.03, 0.085, 0, 6));
      break;
    }
  }
  return g;
}
const SPOTS = {
  tornavida: [[0, 10.8, 0.81, 3.0]],
  kirmizi_anahtar: [[1, 8.0, LH + 0.81, 16.0], [0, 4.5, 0.91, 12.6], [1, 14.5, LH + 1.01, 22.0]],
  mavi_anahtar: [[0, 40.5, 0.91, 16.5], [0, 33.0, 0.01, 8.0], [1, 2.6, LH + 0.61, 7.4]],
  silah: [[1, 4.72, LH + 0.01, 5.05]], // Bekçinin yatağının altı
  ana_anahtar: [[1, 36.0, LH + 0.81, 4.2], [1, 40.8, LH + 0.3, 24.0], [0, 7.0, 0.81, 28.0]],
  sigorta: [[1, 2.4, LH + 0.79, 28.0], [0, 36.0, 0.79, 12.4]],
  mermi: [[1, 21, LH + 0.81, 14], [1, 2.6, LH + 0.96, 14.0], [1, 4.0, LH + 0.64, 4.0], [1, 38, LH + 0.01, 26], [0, 9, 0.01, 15],
    [0, 39, 0.01, 25], [0, 15, 1.01, 9], [0, 34, 0.01, 16], [1, 32, LH + 0.01, 8], [0, 10, 0.01, 32],
    [1, 10.5, LH + 0.91, 32.5], [1, 18, LH + 0.01, 30], [0, 22, 0.01, 32], [0, 9, 0.01, 7], [1, 40, LH + 0.01, 13]],
};
const items = [];
const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
function spawnItem(type, x, y, z, extra = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const mesh = itemMesh(type); g.add(mesh);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), hitMat); hit.position.y = 0.08; g.add(hit);
  g.rotation.y = Math.random() * Math.PI * 2;
  const it = { kind: 'item', type, group: g, count: extra.count || 0, taken: false, underBed: !!extra.underBed };
  tagRef(g, it); world.add(g); interactables.push(g); items.push(it);
  return it;
}
function removeItem(it) {
  it.taken = true; world.remove(it.group);
  const i = interactables.indexOf(it.group); if (i >= 0) interactables.splice(i, 1);
  const k = items.indexOf(it); if (k >= 0) items.splice(k, 1);
}
const pick = a => a[Math.floor(Math.random() * a.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function placeItems() {
  for (const it of [...items]) removeItem(it);
  for (const type of ['tornavida', 'kirmizi_anahtar', 'mavi_anahtar', 'silah', 'ana_anahtar', 'sigorta']) {
    const [, x, y, z] = pick(SPOTS[type]); spawnItem(type, x, y, z, { underBed: type === 'silah' });
  }
  shuffle([...SPOTS.mermi]).slice(0, 9).forEach(([, x, y, z]) => spawnItem('mermi', x, y, z, { count: 3 }));
}

// =================== KARAKTERLER ===================
// --- Bekçi ---
function makeWarden() {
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
  const eyeLight = new THREE.PointLight(0xff2010, 0.8, 2.5, 2); eyeLight.position.set(0, 0.03, 0.3); head.add(eyeLight);
  return { group: g, body, torso, legs, arms, head, jaw: { mouth, lower }, gunTip, gunFlash, flashMesh };
}
const warden = makeWarden(); scene.add(warden.group);
function setJaw(open) { warden.jaw.mouth.scale.y = 0.07 + open * 0.16; warden.jaw.lower.position.y = warden.jaw.mouth.position.y - open * 0.22; }
const enemy = {
  pos: new THREE.Vector3(), y: 0, yaw: 0, state: 'patrol', path: [], stun: 0, wait: 0, repath: 0,
  lastSeen: -99, lastKnown: new THREE.Vector3(), investigateT: 0, stepT: 0, anim: 0, growlCd: 0, speedMul: 1,
};

// --- Köpek: Karabaş ---
function makeDog() {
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
  return { group: g, head, legs, tail };
}
const dogM = makeDog(); scene.add(dogM.group);
const DOG_HOME = new THREE.Vector3(25.4, LH, 32.4);
const dog = { pos: DOG_HOME.clone(), yaw: Math.PI, stun: 0, barkT: 0, anim: 0, alert: false };
const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 4), mat.metal); scene.add(chain);

// --- Soluk Kız (bodrumdaki hayalet) ---
function makeGhost() {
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
  return { group: g, mats, head, setOpacity(o) { for (const m of mats) m.opacity = o; } };
}
const ghostM = makeGhost(); scene.add(ghostM.group);
const ghost = { active: false, t: 20, life: 0, lookT: 0, pos: new THREE.Vector3() };

// =================== OYUNCU & DURUM ===================
const player = {
  pos: new THREE.Vector3(), y: 0, crouch: false, hidden: null, hideSeen: false, stepT: 0, bob: 0, eye: 1.6,
};
let yaw = 0, pitch = 0;
let state = 'menu'; // menu | play | paused | caught | end
let day = 1, maxDays = 5, gameTime = 0, caughtT = 0, endT = 0;
let inv = [], selected = -1, ammo = 0, invSize = 6;
const MAX_AMMO = 25;
let diff = save.difficulty || 'normal';
let goldThisRun = 0;
const DIFF = { kolay: { spd: 0.82, sight: 11, ghost: 1.4, dmg: 30 }, normal: { spd: 1, sight: 15, ghost: 1, dmg: 40 }, zor: { spd: 1.15, sight: 19, ghost: 0.7, dmg: 55 } };
const SPAWN = new THREE.Vector3(5, 0, 6);
const ENEMY_SPAWN = new THREE.Vector3(21, LH, 20);

// =================== YOL BULMA ===================
const NODES = W * D * 2;
const canonL = (L, x, z) => (MAPS[L][z][x] === '=' ? 0 : L);
const nodeId = (L, x, z) => canonL(L, x, z) * W * D + z * W + x;
function furnBlocksCell(L, x, z) {
  const list = furnGrid[L].get(z * W + x); if (!list) return false;
  const px = x * CELL + CELL / 2, pz = z * CELL + CELL / 2;
  return list.some(f => px > f.x0 - 0.1 && px < f.x1 + 0.1 && pz > f.z0 - 0.1 && pz < f.z1 + 0.1);
}
const blockedCell = [[], []];
for (let L = 0; L < 2; L++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) blockedCell[L][z * W + x] = furnBlocksCell(L, x, z);
function passable(L, x, z) {
  const c = cellAt(L, x, z); if (c === '#') return false;
  if (blockedCell[L][z * W + x]) return false;
  const d = doorAt(L, x, z); if (d && !enemyCanUse(d)) return false;
  return true;
}
function nodeNeighbors(id, out) {
  out.length = 0;
  const L = Math.floor(id / (W * D)), r = id % (W * D), x = r % W, z = Math.floor(r / W);
  const levels = MAPS[L][z][x] === '=' ? [0, 1] : [L];
  for (const LL of levels) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, nz = z + dz;
    if (passable(LL, nx, nz)) out.push(nodeId(LL, nx, nz));
  }
}
const prev = new Int32Array(NODES), seen = new Uint8Array(NODES), queue = new Int32Array(NODES);
function bfs(start, goal) {
  if (start === goal) return [];
  seen.fill(0); let h = 0, t = 0; queue[t++] = start; seen[start] = 1; prev[start] = -1;
  const nb = [];
  while (h < t) {
    const n = queue[h++];
    if (n === goal) break;
    nodeNeighbors(n, nb);
    for (const m of nb) if (!seen[m]) { seen[m] = 1; prev[m] = n; queue[t++] = m; }
  }
  if (!seen[goal]) return null;
  const path = []; for (let n = goal; n !== start; n = prev[n]) path.push(n);
  return path.reverse();
}
function nodeOfPos(x, y, z) {
  const cx = clamp(Math.floor(x / CELL), 0, W - 1), cz = clamp(Math.floor(z / CELL), 0, D - 1);
  return nodeId(levelOf(y), cx, cz);
}
function nodePos(id) {
  const L = Math.floor(id / (W * D)), r = id % (W * D), x = r % W, z = Math.floor(r / W);
  const wx = x * CELL + CELL / 2, wz = z * CELL + CELL / 2;
  return { x: wx, z: wz, L, cx: x, cz: z, y: MAPS[L][z][x] === '=' ? stairY(wz) : L * LH };
}
function goalNode(x, y, z) {
  const L = levelOf(y), cx = clamp(Math.floor(x / CELL), 0, W - 1), cz = clamp(Math.floor(z / CELL), 0, D - 1);
  if (passable(L, cx, cz)) return nodeId(L, cx, cz);
  let best = null, bd = 1e9;
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
    const nx = cx + dx, nz = cz + dz; if (!passable(L, nx, nz)) continue;
    const dd = Math.hypot(nx * CELL + 1 - x, nz * CELL + 1 - z); if (dd < bd) { bd = dd; best = nodeId(L, nx, nz); }
  }
  return best;
}
const allNodes = [];
for (let L = 0; L < 2; L++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (passable(L, x, z) && !doorAt(L, x, z) && MAPS[L][z][x] !== '=') allNodes.push(nodeId(L, x, z));
function setEnemyPath(x, y, z) {
  const s = nodeOfPos(enemy.pos.x, enemy.y, enemy.pos.z), g = goalNode(x, y, z);
  if (g == null) { enemy.path = []; return false; }
  const p = bfs(s, g); enemy.path = p || []; return !!p;
}

// =================== ÇARPIŞMA ===================
function pushOut(p, r, x0, z0, x1, z1) {
  const qx = clamp(p.x, x0, x1), qz = clamp(p.z, z0, z1);
  const dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return;
  if (d2 > 1e-9) { const d = Math.sqrt(d2); p.x = qx + dx / d * r; p.z = qz + dz / d * r; }
  else {
    const l = p.x - x0, rr = x1 - p.x, t = p.z - z0, b = z1 - p.z, m = Math.min(l, rr, t, b);
    if (m === l) p.x = x0 - r; else if (m === rr) p.x = x1 + r; else if (m === t) p.z = z0 - r; else p.z = z1 + r;
  }
}
function collide(p, r, L, withFurn = true) {
  for (let it = 0; it < 2; it++) {
    const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const X = cx + dx, Z = cz + dz;
      if (cellAt(L, X, Z) === '#') pushOut(p, r, X * CELL, Z * CELL, X * CELL + CELL, Z * CELL + CELL);
      const d = doorAt(L, X, Z);
      if (d && !d.open) { const s = doorSlab(d); pushOut(p, r, s[0], s[1], s[2], s[3]); }
      if (withFurn) { const fl = furnGrid[L].get(Z * W + X); if (fl) for (const f of fl) pushOut(p, r, f.x0, f.z0, f.x1, f.z1); }
    }
  }
}

// =================== GÖRÜŞ HATTI ===================
function losClear(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const dist = Math.hypot(dx, dy, dz), n = Math.ceil(dist / 0.25);
  let prevL = a.y > LH ? 1 : 0;
  for (let i = 1; i < n; i++) {
    const t = i / n, x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t;
    const L = y > LH ? 1 : 0, cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    if (cellAt(L, cx, cz) === '#') return false;
    if (L !== prevL && cellAt(0, cx, cz) !== '=') return false;
    prevL = L;
    const d = doorAt(L, cx, cz);
    if (d && !d.open) {
      const s = doorSlab(d);
      if (x > s[0] - 0.12 && x < s[2] + 0.12 && z > s[1] - 0.12 && z < s[3] + 0.12) return false;
    }
  }
  return true;
}
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
function enemyCanSee() {
  if (player.hidden) return false;
  const eye = tmpA.set(enemy.pos.x, enemy.y + 2.05, enemy.pos.z), pe = tmpB.copy(camera.position);
  const dx = pe.x - eye.x, dz = pe.z - eye.z, dist = Math.hypot(dx, dz, pe.y - eye.y);
  let range = DIFF[diff].sight; if (!flashOn) range *= 0.6; if (player.crouch) range *= 0.75;
  if (dist > range) return false;
  const fwdx = Math.sin(enemy.yaw), fwdz = Math.cos(enemy.yaw);
  const cos = (dx * fwdx + dz * fwdz) / (Math.hypot(dx, dz) + 1e-6);
  if (dist > 2.2 && cos < 0.42) return false;
  return losClear(eye, pe);
}

// =================== SES / GÜRÜLTÜ ===================
function spatial(p, maxD = 26) {
  const dx = p.x - camera.position.x, dz = p.z - camera.position.z, dy = (p.y ?? camera.position.y) - camera.position.y;
  const d = Math.hypot(dx, dz, dy * 1.4);
  const lvl = Math.abs(dy) > 2 ? 0.45 : 1;
  const vol = Math.pow(Math.max(0, 1 - d / maxD), 1.6) * lvl;
  const pan = d > 0.01 ? (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d : 0;
  return { vol, pan };
}
function makeNoise(pos, radius) {
  if (enemy.stun > 0 || state !== 'play') return;
  const dy = Math.abs((pos.y ?? 0) - enemy.y);
  const d = Math.hypot(pos.x - enemy.pos.x, pos.z - enemy.pos.z) * (dy > 1.6 ? 1.7 : 1);
  if (d < radius && enemy.state !== 'chase') {
    enemy.state = 'investigate'; enemy.investigateT = 4;
    setEnemyPath(pos.x, pos.y ?? 0, pos.z);
    if (enemy.growlCd <= 0) { sfx.growl({ ...spatial(new THREE.Vector3(enemy.pos.x, enemy.y + 2, enemy.pos.z), 30) }); enemy.growlCd = 6; wardenSay('hear'); }
  }
}

// =================== SESLENDİRME ===================
// Tarayıcının konuşma sentezi, çok kalın/ince ve yavaş ayarlanarak karakterlere ses verir.
const WLINES = {
  spot: ['Seni görüyorum!', 'Buradasın demek!', 'Kaçamazsın!', 'Hücrene dönme vakti!'],
  hear: ['Kim var orada?', 'Bir ses duydum…', 'Neredesin?', 'Saklanma benden…'],
  idle: ['Bu ev benim…', 'Kimse kaçamaz…', 'Sessizlik…', 'Kapılar kilitli…'],
  caught: ['Yakaladım seni!', 'Seni buldum!'],
  wake: ['Bunu ödeyeceksin!', 'Seni parçalayacağım!'],
};
const GLINES = ['Bana bak…', 'Benimle oyna…', 'Burada yalnızım…', 'Neden kaçıyorsun?'];
let trVoice = null, voiceCd = 0;
const canSpeak = 'speechSynthesis' in window;
function pickVoice() { try { trVoice = speechSynthesis.getVoices().find(v => /^tr/i.test(v.lang)) || null; } catch { } }
if (canSpeak) { pickVoice(); try { speechSynthesis.onvoiceschanged = pickVoice; } catch { } }
function say(text, { pitch = 0.05, rate = 0.7, vol = 1 } = {}) {
  if (!canSpeak || sfx.muted || vol < 0.06) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'tr-TR'; if (trVoice) u.voice = trVoice;
    u.pitch = pitch; u.rate = rate; u.volume = Math.min(1, vol); speechSynthesis.speak(u);
  } catch { }
}
function shutUp() { if (canSpeak) try { speechSynthesis.cancel(); } catch { } }
function wardenSay(kind, force = false) {
  if (voiceCd > 0 && !force) return;
  const sp = spatial(new THREE.Vector3(enemy.pos.x, enemy.y + 2, enemy.pos.z), 30);
  if (!force && sp.vol < 0.06) return;
  say(pick(WLINES[kind]), { pitch: 0.01, rate: kind === 'spot' || kind === 'caught' ? 0.85 : 0.62, vol: force ? 1 : 0.35 + sp.vol * 0.65 });
  voiceCd = 6 + Math.random() * 5;
}

// =================== ARAYÜZ ===================
let toastTimer = 0;
function toast(msg, t = 2.6) { $('toast').textContent = msg; $('toast').classList.add('on'); toastTimer = t; }
function bigText(msg, t = 2.2) { const b = $('bigText'); b.textContent = msg; b.classList.add('on'); setTimeout(() => b.classList.remove('on'), t * 1000); }
const SVG = {
  ak47: '<svg viewBox="0 0 64 64"><rect x="14" y="26" width="26" height="7" fill="#2a2a2e"/><rect x="40" y="27" width="20" height="3" fill="#555"/><rect x="36" y="26" width="12" height="6" fill="#8a4a1e"/><path d="M2 28 l12-2 v8 l-12 4z" fill="#8a4a1e"/><path d="M24 33 l7 0 l4 14 l-6 1z" fill="#3a3a3e"/><path d="M16 33 h5 l-2 9 h-5z" fill="#8a4a1e"/></svg>',
  m416: '<svg viewBox="0 0 64 64"><rect x="14" y="25" width="28" height="8" fill="#1e1e20"/><rect x="42" y="27" width="18" height="3" fill="#555"/><rect x="16" y="21" width="24" height="3" fill="#333"/><rect x="2" y="26" width="12" height="6" fill="#2e2e32"/><rect x="26" y="33" width="6" height="13" fill="#2e2e32"/><path d="M16 33 h5 l-2 9 h-5z" fill="#2e2e32"/></svg>',
  tornavida: '<svg viewBox="0 0 64 64"><rect x="6" y="26" width="24" height="12" rx="5" fill="#d8a018" stroke="#6a4a08" stroke-width="2"/><rect x="30" y="30" width="26" height="4" fill="#9a9a9a"/><path d="M56 29 l5 3 -5 3z" fill="#9a9a9a"/></svg>',
  silah: '<svg viewBox="0 0 64 64"><path d="M8 22 h46 v10 h-30 l-4 4 l-4 14 h-10 l4-16 l-2-2z" fill="#2a2a2e" stroke="#777" stroke-width="2"/><rect x="50" y="20" width="8" height="5" fill="#555"/></svg>',
  kirmizi_anahtar: '<svg viewBox="0 0 64 64"><circle cx="18" cy="32" r="10" fill="none" stroke="#d42a1e" stroke-width="6"/><path d="M28 30 h28 v4 h-4 v8 h-5 v-8 h-4 v6 h-5 v-6 h-10z" fill="#d42a1e"/></svg>',
  mavi_anahtar: '<svg viewBox="0 0 64 64"><circle cx="18" cy="32" r="10" fill="none" stroke="#2a5ad4" stroke-width="6"/><path d="M28 30 h28 v4 h-4 v8 h-5 v-8 h-4 v6 h-5 v-6 h-10z" fill="#2a5ad4"/></svg>',
  ana_anahtar: '<svg viewBox="0 0 64 64"><circle cx="16" cy="32" r="11" fill="none" stroke="#e0b34a" stroke-width="7"/><path d="M27 29 h31 v6 h-4 v9 h-6 v-9 h-4 v7 h-6 v-7 h-11z" fill="#e0b34a"/></svg>',
  sigorta: '<svg viewBox="0 0 64 64"><rect x="16" y="24" width="32" height="16" rx="3" fill="#e8e2d0"/><rect x="8" y="22" width="9" height="20" rx="2" fill="#c8a350"/><rect x="47" y="22" width="9" height="20" rx="2" fill="#c8a350"/><path d="M28 27 l6 0 -4 5 5 0 -8 7 2-5 -4 0z" fill="#d42a1e"/></svg>',
};
const ICON = {
  sun: '<svg viewBox="0 0 64 64" width="36"><circle cx="32" cy="32" r="11" fill="#ffd34a"/><g stroke="#ffd34a" stroke-width="4" stroke-linecap="round"><path d="M32 6v8M32 50v8M6 32h8M50 32h8M13 13l6 6M45 45l6 6M13 51l6-6M45 19l6-6"/></g></svg>',
  ak47: '<svg viewBox="0 0 64 64" width="44"><rect x="14" y="26" width="26" height="7" fill="#3a3a3e"/><rect x="40" y="27" width="20" height="3" fill="#777"/><rect x="36" y="26" width="12" height="6" fill="#a05a22"/><path d="M2 28 l12-2 v8 l-12 4z" fill="#a05a22"/><path d="M24 33 l7 0 l4 14 l-6 1z" fill="#4a4a4e"/></svg>',
  m416: '<svg viewBox="0 0 64 64" width="44"><rect x="14" y="25" width="28" height="8" fill="#3a3a3e"/><rect x="42" y="27" width="18" height="3" fill="#777"/><rect x="16" y="21" width="24" height="3" fill="#555"/><rect x="2" y="26" width="12" height="6" fill="#4a4a4e"/><rect x="26" y="33" width="6" height="13" fill="#4a4a4e"/></svg>',
  ammo: '<svg viewBox="0 0 64 64" width="36"><rect x="22" y="22" width="9" height="30" fill="#b07d2c"/><path d="M22 22 q4.5-14 9 0z" fill="#e7c46a"/><rect x="34" y="22" width="9" height="30" fill="#b07d2c"/><path d="M34 22 q4.5-14 9 0z" fill="#e7c46a"/></svg>',
  shoe: '<svg viewBox="0 0 64 64" width="36"><path d="M10 40 v-16 h14 l4 8 l22 6 q6 2 6 8 h-46z" fill="#8a6a4a"/></svg>',
  light: '<svg viewBox="0 0 64 64" width="36"><rect x="8" y="27" width="22" height="10" rx="2" fill="#777"/><path d="M30 24 h8 l6 -6 v28 l-6-6 h-8z" fill="#aaa"/><path d="M46 20 l14-6 M46 32 h16 M46 44 l14 6" stroke="#ffe080" stroke-width="3"/></svg>',
  screw: '<svg viewBox="0 0 64 64" width="36">' + '<rect x="6" y="24" width="22" height="16" rx="4" fill="#d42a1e"/><rect x="28" y="30" width="28" height="4" fill="#aaa"/><path d="M14 18 l6 6 M20 18 l-6 6" stroke="#ffe080" stroke-width="3"/></svg>',
  bag: '<svg viewBox="0 0 64 64" width="36"><rect x="14" y="18" width="36" height="38" rx="8" fill="#6b4a2e"/><path d="M24 18 q8-12 16 0" stroke="#4a3020" stroke-width="4" fill="none"/><rect x="20" y="30" width="24" height="12" rx="3" fill="#7b5534"/></svg>',
  day: '<svg viewBox="0 0 64 64" width="36"><circle cx="32" cy="32" r="12" fill="#e0b34a"/><g stroke="#e0b34a" stroke-width="4"><path d="M32 8v8M32 48v8M8 32h8M48 32h8"/></g></svg>',
  gold: '<svg viewBox="0 0 64 64" width="40"><circle cx="32" cy="32" r="22" fill="#e0b34a" stroke="#8a6414" stroke-width="4"/><text x="32" y="41" text-anchor="middle" font-size="24" font-weight="700" fill="#8a6414">A</text></svg>',
};
function renderHotbar() {
  const hb = $('hotbar');
  let h = '';
  for (let i = 0; i < invSize; i++) {
    const t = inv[i];
    h += `<div class="slot ${t ? 'full' : ''} ${i === selected ? 'sel' : ''}" data-i="${i}"><span class="n">${i + 1}</span>${t ? SVG[t] : ''}</div>`;
  }
  hb.innerHTML = h;
  $('ammoNum').textContent = ammo;
}
$('hotbar').addEventListener('pointerdown', e => { const s = e.target.closest('.slot'); if (s) { e.stopPropagation(); selectSlot(+s.dataset.i); } });
function renderBag() {
  let h = '';
  for (let i = 0; i < invSize; i++) {
    const t = inv[i];
    h += `<div class="slot ${t ? 'full' : ''} ${i === selected ? 'sel' : ''}" data-i="${i}">${t ? SVG[t] : ''}</div>`;
  }
  $('bagSlots').innerHTML = h;
  $('bagAmmo').textContent = ammo;
  $('bullets').innerHTML = Array.from({ length: MAX_AMMO }, (_, i) => `<i class="${i < ammo ? 'on' : ''}"></i>`).join('');
  const t = inv[selected];
  $('bagDesc').textContent = t ? `${ITEM[t].name}: ${ITEM[t].desc}` : 'Bir eşyaya dokunup eline al.';
}
$('bagSlots').addEventListener('click', e => { const s = e.target.closest('.slot'); if (s) { selectSlot(+s.dataset.i); renderBag(); sfx.ui(); } });

// --- Eldeki eşya görünümü ---
const handGroup = new THREE.Group(); camera.add(handGroup); handGroup.position.set(0.3, -0.27, -0.62);
let handMesh = null;
function updateHand() {
  if (handMesh) { handGroup.remove(handMesh); handMesh = null; }
  const t = inv[selected]; if (!t) return;
  handMesh = itemMesh(t); handMesh.position.set(0, 0, 0);
  if (t === 'silah') { handMesh.rotation.set(0, Math.PI / 2, 0); handMesh.scale.setScalar(1.3); }
  else if (GUNS[t]) { handMesh.rotation.set(0, Math.PI / 2 + 0.04, 0); handMesh.scale.setScalar(0.85); handMesh.position.set(0.02, -0.03, -0.05); }
  else if (t === 'tornavida') { handMesh.rotation.set(0, Math.PI / 2 + 0.3, 0.2); handMesh.scale.setScalar(1.0); }
  else if (t === 'mermi') { }
  else { handMesh.rotation.set(0.4, 0.6, 0); handMesh.scale.setScalar(1.8); }
  handMesh.traverse(o => { if (o.material && o.material !== hitMat) { o.material = o.material.clone(); o.material.fog = false; o.material.color.multiplyScalar(0.55); } });
  handGroup.add(handMesh);
}
function selectSlot(i) {
  if (i < 0 || i >= invSize) return;
  selected = (selected === i) ? -1 : i;
  if (inv[selected] === undefined) inv[selected] = null;
  updateHand(); renderHotbar();
  if (inv[selected]) toast(ITEM[inv[selected]].name, 1.2);
}
const held = () => (selected >= 0 ? inv[selected] : null);
function removeHeld() { if (selected >= 0) { inv[selected] = null; updateHand(); renderHotbar(); } }

// =================== ETKİLEŞİM ===================
const ray = new THREE.Raycaster(); ray.far = 2.7;
let target = null;
const center = new THREE.Vector2(0, 0);
function findTarget() {
  ray.setFromCamera(center, camera);
  const hits = ray.intersectObjects([...interactables, ...occluders], true);
  for (const h of hits) {
    let o = h.object, ref = null;
    while (o && !ref) { ref = o.userData.ref; o = o.parent; }
    if (!ref) return null; // önce duvar
    if (ref.kind === 'item' && ref.taken) continue;
    return ref;
  }
  return null;
}
function promptFor(t) {
  if (!t) return '';
  const key = isTouch ? 'EL' : 'E';
  if (t.kind === 'item') {
    if (t.type === 'mermi') return ammo >= MAX_AMMO ? 'Çanta mermi ile dolu (25/25)' : `[${key}] Mermi kutusunu al (+${t.count})`;
    if (t.underBed && !player.crouch) return `Yatağın altında bir şey parlıyor…\nAlmak için eğil (${isTouch ? 'EĞİL' : 'C'})`;
    return `[${key}] ${ITEM[t.type].name} al`;
  }
  if (t.kind === 'hide') return `[${key}] Dolaba saklan`;
  if (t.kind === 'fuse') return fuseBox.powered ? 'Sigorta takılı. Elektrik var.' : (held() === 'sigorta' ? `[${key}] Sigortayı tak` : 'Sigorta kutusu: içi boş. Sigorta gerekli.');
  if (t.kind === 'door') {
    const d = t;
    if (d.open) return d.type === 'X' ? '' : `[${key}] Kapıyı kapat`;
    if (d.type === 'X') {
      if (!d.keyDone) return held() === 'ana_anahtar' ? `[${key}] Asma kilidi aç` : 'Ana kapı: asma kilitli';
      if (d.screws > 0) return held() === 'tornavida' ? `[${key} basılı tut] Plakanın vidalarını sök (${4 - d.screws}/4)` : 'Vidalı plaka: tornavida gerekli';
      if (!fuseBox.powered) return 'Elektronik kilit çalışmıyor';
      return `[${key}] KAÇ!`;
    }
    if (d.type === 'S' || d.type === 'C') {
      if (d.screws > 0) return held() === 'tornavida' ? `[${key} basılı tut] Vidaları sök (${4 - d.screws}/4)` : 'Vidalı kilit: tornavida gerekli';
      return `[${key}] Kapıyı aç`;
    }
    if (d.type === 'R' && !d.unlocked) return held() === 'kirmizi_anahtar' ? `[${key}] Kırmızı anahtarla aç` : 'Kilitli: kırmızı anahtar gerekli';
    if (d.type === 'B' && !d.unlocked) return held() === 'mavi_anahtar' ? `[${key}] Mavi anahtarla aç` : 'Kilitli: mavi anahtar gerekli';
    return `[${key}] Kapıyı aç`;
  }
  return '';
}
function doorPos(d) { return new THREE.Vector3(d.cx * CELL + CELL / 2, d.L * LH + 1.2, d.cz * CELL + CELL / 2); }
function setDoor(d, open, byEnemy = false) {
  if (d.open === open) return;
  d.open = open;
  const p = doorPos(d), sp = spatial(p);
  if (open) sfx.doorOpen(sp); else sfx.doorClose(sp);
  if (!byEnemy) makeNoise(p, open ? 9 : 11);
}
function interact(t) {
  if (!t) return;
  if (t.kind === 'item') { if (t.underBed && !player.crouch) { toast('Yatağın altına uzanmak için eğil.'); return; } return pickup(t); }
  if (t.kind === 'hide') return hide(t);
  if (t.kind === 'fuse') {
    if (fuseBox.powered) return;
    if (held() === 'sigorta') {
      removeHeld(); fuseBox.powered = true; fuseBox.fuse.visible = true; fuseBox.led.material.color.set(0x20ff40);
      sfx.fuseOn(); toast('Sigorta takıldı! Elektrik geldi.');
      for (const b of [bulbBoiler, bulbExit]) { b.off = false; b.l.intensity = b.base; b.b.material = mat.bulb; }
      makeNoise(new THREE.Vector3(33, 1.5, 3), 30);
      if (exitDoor.led) exitDoor.led.material.color.set(0x20ff40);
    } else { sfx.denied(); toast('Buraya bir sigorta takılmalı.'); }
    return;
  }
  if (t.kind === 'door') {
    const d = t;
    if (d.open) { if (d.type !== 'X') setDoor(d, false); return; }
    if (d.type === 'X') {
      if (!d.keyDone) {
        if (held() === 'ana_anahtar') { removeHeld(); d.keyDone = true; d.padlock.visible = false; sfx.unlock(); toast('Asma kilit açıldı!'); }
        else { sfx.locked(); toast('Ana kapı kilitli. Ana Kapı Anahtarı gerekli.'); makeNoise(doorPos(d), 6); }
        return;
      }
      if (d.screws > 0) { if (held() !== 'tornavida') { sfx.locked(); toast('Kapıda vidalı bir plaka var. Tornavida gerekli.'); } return; }
      if (!fuseBox.powered) { sfx.denied(); toast('Elektronik kilit çalışmıyor. Bodrumdaki sigorta kutusuna sigorta tak.'); return; }
      setDoor(d, true); win(); return;
    }
    if ((d.type === 'S' || d.type === 'C') && d.screws > 0) {
      if (held() !== 'tornavida') { sfx.locked(); toast('Kapı vidalanmış. Tornavida gerekli.'); makeNoise(doorPos(d), 5); }
      return;
    }
    if ((d.type === 'R' || d.type === 'B') && !d.unlocked) {
      const need = d.type === 'R' ? 'kirmizi_anahtar' : 'mavi_anahtar';
      if (held() === need) { removeHeld(); d.unlocked = true; sfx.unlock(); toast('Kilit açıldı!'); }
      else { sfx.locked(); toast(`Kilitli. ${ITEM[need].name} gerekli.`); makeNoise(doorPos(d), 6); }
      return;
    }
    setDoor(d, true);
  }
}
function holdInteract(t, dt) {
  const d = t;
  if (!d || d.kind !== 'door' || d.open || d.screws <= 0 || held() !== 'tornavida') return false;
  if (d.type === 'X' && !d.keyDone) return false;
  const speed = Shop.has(save, 'hizli_tornavida') ? 2 : 1;
  d.progress += dt * speed / 1.6;
  d.turnT = (d.turnT || 0) - dt;
  if (d.turnT <= 0) { sfx.screwTurn(); d.turnT = 0.22 / speed; }
  if (handMesh) handMesh.rotation.z = Math.sin(gameTime * 20) * 0.3;
  if (d.progress >= 1) {
    d.progress = 0; d.screws--;
    const sp = d.screwParts.screws[d.screws]; sp.visible = false;
    sfx.screwDrop(); makeNoise(doorPos(d), 4);
    if (d.screws === 0) {
      d.screwParts.plate.visible = false; sfx.plateFall(); makeNoise(doorPos(d), 9);
      if (d.type !== 'X') { d.unlocked = true; toast('Vidalar söküldü, kapı açılabilir!'); }
      else toast('Plaka söküldü!');
    }
  }
  $('progress').style.display = 'block';
  $('progressFill').style.width = ((4 - d.screws + d.progress) / 4 * 100) + '%';
  return true;
}
function pickup(it) {
  if (it.type === 'mermi') {
    if (ammo >= MAX_AMMO) { toast('Çantanda zaten 25 mermi var!'); sfx.denied(); return; }
    const take = Math.min(it.count, MAX_AMMO - ammo);
    ammo += take; it.count -= take; sfx.ammo();
    toast(`+${take} mermi (${ammo}/${MAX_AMMO})`);
    if (it.count <= 0) removeItem(it);
    renderHotbar(); return;
  }
  let slot = inv.findIndex((x, i) => i < invSize && !x);
  if (slot < 0 && inv.length < invSize) slot = inv.length;
  if (slot < 0) { toast('Sırt çantan dolu! Bir eşyayı bırak (Q).'); sfx.denied(); return; }
  inv[slot] = it.type; removeItem(it); sfx.pickup();
  if (selected < 0 || !inv[selected]) { selected = slot; updateHand(); }
  toast(`${ITEM[it.type].name} çantaya kondu`);
  renderHotbar();
}
function dropHeld() {
  const t = held(); if (!t) return;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const p = { x: player.pos.x + fx * 0.8, z: player.pos.z + fz * 0.8 };
  collide(p, 0.25, levelOf(player.y), false);
  spawnItem(t, p.x, groundY(p.x, p.z, player.y) + 0.01, p.z);
  removeHeld(); sfx.drop(); makeNoise(new THREE.Vector3(p.x, player.y, p.z), 8);
  toast(`${ITEM[t].name} bırakıldı`, 1.2);
}

// --- Saklanma ---
function hide(spot) {
  player.hidden = spot;
  player.hideSeen = enemy.state === 'chase' && gameTime - enemy.lastSeen < 1.2;
  player.preHide = player.pos.clone();
  player.pos.set(spot.x, 0, spot.z); player.y = spot.L * LH;
  yaw = Math.atan2(-spot.face[0], -spot.face[1]); pitch = 0;
  $('hideOverlay').classList.remove('hidden');
  sfx.doorOpen({ vol: 0.5 }); makeNoise(new THREE.Vector3(spot.x, player.y, spot.z), 5);
  if (!player.hideSeen && enemy.state === 'chase') { enemy.state = 'investigate'; enemy.investigateT = 3; setEnemyPath(enemy.lastKnown.x, enemy.lastKnown.y, enemy.lastKnown.z); }
}
function unhide() {
  const s = player.hidden; if (!s) return;
  player.hidden = null;
  player.pos.set(s.x + s.face[0] * 0.95, 0, s.z + s.face[1] * 0.95); player.y = s.L * LH;
  $('hideOverlay').classList.add('hidden');
  sfx.doorClose({ vol: 0.4 });
}

// --- Ateş ---
let fireCd = 0, recoil = 0;
function fire() {
  const g = GUNS[held()];
  if (!g) { if (state === 'play' && inv.some(x => GUNS[x])) toast('Önce silahını eline al.', 1.4); return; }
  if (fireCd > 0) return;
  fireCd = g.rate;
  if (ammo <= 0) { sfx.empty(); toast('Mermi yok! Evde mermi kutusu ara.', 1.6); keys.fire = false; return; }
  ammo--; renderHotbar(); sfx[g.snd](); recoil = g.kick; muzzle.intensity = 25;
  pitch = clamp(pitch + g.climb, -1.45, 1.45); yaw += (Math.random() - 0.5) * g.climb * 0.6;
  makeNoise(camera.position.clone(), g.noise);
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  dir.x += (Math.random() - 0.5) * g.spread * 2; dir.y += (Math.random() - 0.5) * g.spread * 2; dir.z += (Math.random() - 0.5) * g.spread * 2; dir.normalize();
  const o = camera.position.clone();
  for (let s = 0.2; s < 32; s += 0.1) {
    const x = o.x + dir.x * s, y = o.y + dir.y * s, z = o.z + dir.z * s;
    const L = y > LH ? 1 : 0;
    if (cellAt(L, Math.floor(x / CELL), Math.floor(z / CELL)) === '#') break;
    const d = doorAt(L, Math.floor(x / CELL), Math.floor(z / CELL));
    if (d && !d.open) { const sl = doorSlab(d); if (x > sl[0] && x < sl[2] && z > sl[1] && z < sl[3]) break; }
    if (y < L * LH - 0.05) break;
    if (enemy.stun <= 0 && Math.hypot(x - enemy.pos.x, z - enemy.pos.z) < 0.42 && y > enemy.y && y < enemy.y + 2.35) { stunEnemy(g.stun); return; }
    if (dog.stun <= 0 && Math.hypot(x - dog.pos.x, z - dog.pos.z) < 0.5 && y > dog.pos.y && y < dog.pos.y + 0.9) { dog.stun = 45; sfx.whimper(spatial(dog.pos)); toast('Köpek uyudu.'); return; }
  }
}
function stunEnemy(t = 25) {
  enemy.aimT = 0; warden.flashMesh.visible = false;
  enemy.stun = t; enemy.state = 'stunned'; enemy.path = [];
  sfx.groan(spatial(new THREE.Vector3(enemy.pos.x, enemy.y + 1.5, enemy.pos.z), 40));
  goldThisRun += 25; Shop.addGold(save, 25);
  toast('Bekçi bayıldı! Kaç! (+25 altın)');
}

// =================== OYUN AKIŞI ===================
function resetDay() {
  player.pos.copy(SPAWN); player.y = 0; player.hidden = null; player.crouch = false; player.hp = 100; player.hurtT = 99;
  enemy.aimT = 0; enemy.shotCd = 3; enemy.flashT = 0;
  $('hideOverlay').classList.add('hidden');
  yaw = -Math.PI / 2; pitch = 0;
  enemy.pos.set(ENEMY_SPAWN.x, 0, ENEMY_SPAWN.z); enemy.y = ENEMY_SPAWN.y; enemy.state = 'patrol'; enemy.path = []; enemy.stun = 0; enemy.wait = 3;
  enemy.lastSeen = -99; enemy.speedMul = 1 + (day - 1) * 0.04;
  warden.body.rotation.x = 0;
  dog.pos.copy(DOG_HOME); dog.stun = 0;
  ghost.active = false; ghostM.group.visible = false; ghost.t = 25 * DIFF[diff].ghost;
  const cell = doorAt(0, 6, 3); if (cell && cell.open) cell.open = false;
}
function newGame() {
  maxDays = Shop.has(save, 'ekstra_gun') ? 6 : 5;
  invSize = Shop.has(save, 'buyuk_canta') ? 8 : 6;
  inv = new Array(invSize).fill(null); selected = -1; ammo = Shop.has(save, 'baslangic_mermi') ? 5 : 0;
  if (Shop.has(save, 'guclu_fener')) { flash.distance = 28; flash.angle = Math.PI / 5; flash.intensity = 60; }
  else { flash.distance = 20; flash.angle = Math.PI / 6.2; flash.intensity = 40; }
  day = 1; goldThisRun = 0;
  for (const d of doors) {
    d.open = false; d.progress = 0; d.ang = d.closedAng; d.pivot.rotation.y = d.ang;
    d.unlocked = d.type === 'D'; d.keyDone = d.type !== 'X';
    if (d.screwParts) { d.screws = 4; d.screwParts.plate.visible = true; d.screwParts.screws.forEach(s => s.visible = true); }
    if (d.padlock) d.padlock.visible = true;
    if (d.led) d.led.material.color.set(0xff2010);
  }
  fuseBox.powered = false; fuseBox.fuse.visible = false; fuseBox.led.material.color.set(0xff2010);
  for (const b of [bulbBoiler, bulbExit]) { b.off = true; b.l.intensity = 0; b.b.material = mat.black; }
  applyDaylight(Shop.has(save, 'gun_isigi'));
  let slot = 0;
  for (const w of ['ak47', 'm416']) if (Shop.has(save, w)) { inv[slot++] = w; ammo = MAX_AMMO; }
  if (slot) selected = 0;
  placeItems(); resetDay(); updateHand(); renderHotbar();
  $('dayLbl').textContent = `${day}. GÜN`;
  startPlay();
  bigText(`${day}. GÜN`, 2.4); sfx.dayBell();
  setTimeout(() => toast('Hücredesin. Masadaki tornavidayı al ve kapının vidalarını sök.', 4.5), 1800);
}
function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.add('hidden');
  if (id) $(id).classList.remove('hidden');
}
function goLandscape() {
  if (!isTouch) return;
  try {
    const lock = () => { try { const r = screen.orientation?.lock?.('landscape'); if (r && r.catch) r.catch(() => {}); } catch { } };
    const el = document.documentElement, r = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : null;
    if (r && r.then) r.then(lock).catch(lock); else lock();
  } catch { }
}
function startPlay() {
  goLandscape();
  sfx.init(); sfx.startAmbient();
  state = 'play'; showScreen(null);
  $('hud').classList.remove('hidden');
  if (isTouch) $('touch').classList.remove('hidden');
  else lockPointer();
}
function lockPointer() { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { } }
function pauseGame() {
  if (state !== 'play') return;
  state = 'paused'; showScreen('pause'); keys.use = false; keys.fire = false; shutUp();
  if (document.pointerLockElement) document.exitPointerLock();
}
function caught() {
  if (state !== 'play') return;
  if (player.hidden) { $('hideOverlay').classList.add('hidden'); player.hidden = null; }
  state = 'caught'; caughtT = 0; sfx.jumpscare(); setTimeout(() => wardenSay('caught', true), 250);
  $('flashW').style.transition = 'none'; $('flashW').style.background = '#a00'; $('flashW').style.opacity = 0.5;
  setTimeout(() => { $('flashW').style.transition = 'opacity .6s'; $('flashW').style.opacity = 0; }, 80);
}
function afterCaught() {
  day++;
  if (day > maxDays) return endGame(false);
  // Yakalanınca elindeki eşya düştüğün yerde kalır
  const t = held();
  if (t) { spawnItem(t, player.pos.x, player.y + 0.01, player.pos.z); removeHeld(); }
  resetDay(); $('dayLbl').textContent = `${day}. GÜN`;
  $('fade').style.opacity = 0; state = 'play';
  bigText(`${day}. GÜN`, 2.4); sfx.dayBell();
  if (t) setTimeout(() => toast(`Elindeki ${ITEM[t].name.toLowerCase()} yakalandığın yerde kaldı.`, 3.5), 1500);
}
function win() {
  state = 'end'; endT = 0;
  const g = 300 + 100 * (maxDays - day);
  goldThisRun += g; Shop.addGold(save, g); save.escapes = (save.escapes || 0) + 1; Shop.save(save);
  sfx.win(); sfx.stopAmbient();
  setTimeout(() => {
    $('endTitle').textContent = 'KAÇTIN!';
    $('endText').textContent = `${day}. günde Bekçinin evinden kaçtın. Bu oyunda kazandığın altın: ${goldThisRun}. Toplam altın: ${save.gold}.`;
    showScreen('endScreen'); $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
  }, 1500);
}
function endGame() {
  state = 'end'; sfx.stopAmbient();
  $('endTitle').textContent = 'OYUN BİTTİ';
  $('endText').textContent = `${maxDays} gün doldu. Bekçi kapıyı sonsuza dek kilitledi… Kazandığın altın: ${goldThisRun}.`;
  showScreen('endScreen'); $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
  $('fade').style.opacity = 0;
  if (document.pointerLockElement) document.exitPointerLock();
}

// =================== GÜNCELLEMELER ===================
const keys = {};
let usePrev = false, joy = { x: 0, y: 0 }, touchRun = false;
function updatePlayer(dt) {
  if (player.hidden) { camera.position.set(player.pos.x, player.y + 1.55, player.pos.z); return; }
  const fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) + (-joy.y);
  const str = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x;
  let mag = Math.hypot(fwd, str);
  const running = (keys.shift || touchRun) && !player.crouch && mag > 0.1;
  const speed = player.crouch ? 1.4 : running ? 4.3 : 2.5;
  let mx = 0, mz = 0;
  if (mag > 0.05) {
    const n = Math.min(1, mag) / mag;
    const f = fwd * n, s = str * n;
    mx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) * speed * dt;
    mz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) * speed * dt;
  }
  const p = { x: player.pos.x + mx, z: player.pos.z + mz };
  collide(p, 0.3, levelOf(player.y));
  player.pos.x = p.x; player.pos.z = p.z;
  const gy = groundY(p.x, p.z, player.y);
  player.y += (gy - player.y) * Math.min(1, dt * 15);
  const moved = Math.hypot(mx, mz) / dt;
  const targetEye = player.crouch ? 0.75 : 1.6;
  player.eye += (targetEye - player.eye) * Math.min(1, dt * 10);
  if (moved > 0.3) {
    player.bob += dt * (running ? 13 : 8.5);
    player.stepT -= dt;
    if (player.stepT <= 0) {
      player.stepT = running ? 0.32 : player.crouch ? 0.7 : 0.5;
      sfx.step({ vol: player.crouch ? 0.4 : running ? 1.3 : 0.8 });
      if (running) makeNoise(new THREE.Vector3(player.pos.x, player.y, player.pos.z), Shop.has(save, 'sessiz_ayakkabi') ? 5 : 10);
    }
  }
  for (const c of creaky) {
    c.cd -= dt;
    if (c.L === levelOf(player.y) && Math.abs(player.pos.x - c.x) < 0.65 && Math.abs(player.pos.z - c.z) < 0.4 && c.cd <= 0 && moved > 0.3) {
      c.cd = 2.5; sfx.floorCreak({ vol: 1 }); makeNoise(new THREE.Vector3(c.x, player.y, c.z), player.crouch ? 7 : 14);
    }
  }
  const bobY = Math.sin(player.bob) * (running ? 0.06 : 0.035) * (moved > 0.3 ? 1 : 0);
  camera.position.set(player.pos.x, player.y + player.eye + bobY, player.pos.z);
}
function updateDoors(dt) {
  for (const d of doors) {
    const target = d.open ? d.openAng : d.closedAng;
    d.ang += (target - d.ang) * Math.min(1, dt * 6);
    d.pivot.rotation.y = d.ang;
  }
}
function updateEnemy(dt) {
  enemy.growlCd -= dt; voiceCd -= dt;
  enemy.breathT = (enemy.breathT ?? 3) - dt;
  if (enemy.stun <= 0 && enemy.breathT <= 0) {
    enemy.breathT = 2.6 + Math.random() * 1.5;
    const bsp = spatial(new THREE.Vector3(enemy.pos.x, enemy.y + 2, enemy.pos.z), 14);
    if (bsp.vol > 0.02) sfx.breath(bsp);
    if (enemy.state === 'patrol' && Math.random() < 0.25) wardenSay('idle');
  }
  const g = warden.group;
  if (enemy.stun > 0) {
    enemy.stun -= dt;
    warden.body.rotation.x += (-Math.PI / 2 - warden.body.rotation.x) * Math.min(1, dt * 5);
    warden.body.position.y = 0.2;
    if (enemy.stun <= 0) {
      warden.body.position.y = 0; enemy.state = 'investigate'; enemy.investigateT = 3;
      setEnemyPath(player.pos.x, player.y, player.pos.z);
      sfx.roar(spatial(new THREE.Vector3(enemy.pos.x, enemy.y + 1, enemy.pos.z), 35)); wardenSay('wake');
    }
    g.position.set(enemy.pos.x, enemy.y, enemy.pos.z); g.rotation.y = enemy.yaw;
    return;
  }
  warden.body.rotation.x += (0 - warden.body.rotation.x) * Math.min(1, dt * 4);
  const sees = state === 'play' && enemyCanSee();
  if (sees) {
    if (enemy.state !== 'chase') { sfx.roar(spatial(new THREE.Vector3(enemy.pos.x, enemy.y + 2, enemy.pos.z), 34)); sfx.stinger(); enemy.growlCd = 5; wardenSay('spot', true); }
    enemy.state = 'chase'; enemy.lastSeen = gameTime;
    enemy.lastKnown.set(player.pos.x, player.y, player.pos.z);
  }
  // Tüfekle nişan alma / ateş
  enemy.shotCd = (enemy.shotCd ?? 2) - dt;
  const pdist = Math.hypot(player.pos.x - enemy.pos.x, player.pos.z - enemy.pos.z);
  if (enemy.aimT > 0) {
    enemy.aimT -= dt;
    enemy.yaw = Math.atan2(player.pos.x - enemy.pos.x, player.pos.z - enemy.pos.z);
    if (enemy.aimT <= 0) wardenShoot(sees, pdist);
  } else if (state === 'play' && sees && enemy.state === 'chase' && enemy.shotCd <= 0 && pdist > 2.2 && pdist < 12) {
    enemy.aimT = 0.9; sfx.pump(spatial(new THREE.Vector3(enemy.pos.x, enemy.y + 1.5, enemy.pos.z), 25));
  }
  let speed = 1.5;
  if (enemy.state === 'chase') {
    speed = 3.25;
    if (!sees && !(player.hidden && player.hideSeen) && gameTime - enemy.lastSeen > 3.5) {
      enemy.state = 'investigate'; enemy.investigateT = 4;
      setEnemyPath(enemy.lastKnown.x, enemy.lastKnown.y, enemy.lastKnown.z);
    } else {
      enemy.repath -= dt;
      if (enemy.repath <= 0) {
        enemy.repath = 0.3;
        if (player.hidden && player.hideSeen) setEnemyPath(player.hidden.x + player.hidden.face[0] * 1.2, player.hidden.L * LH, player.hidden.z + player.hidden.face[1] * 1.2);
        else if (sees) setEnemyPath(player.pos.x, player.y, player.pos.z);
        else setEnemyPath(enemy.lastKnown.x, enemy.lastKnown.y, enemy.lastKnown.z);
      }
    }
  } else if (enemy.state === 'investigate') {
    speed = 2.3;
    if (!enemy.path.length) {
      enemy.investigateT -= dt; enemy.yaw += Math.sin(gameTime * 1.5) * dt * 1.5;
      if (enemy.investigateT <= 0) { enemy.state = 'patrol'; enemy.wait = 1; }
    }
  } else {
    if (!enemy.path.length) {
      enemy.wait -= dt;
      if (enemy.wait <= 0) {
        // oyuncunun bulunduğu kata biraz daha sık gider
        let tries = 0, n;
        do { n = pick(allNodes); tries++; } while (tries < 4 && Math.floor(n / (W * D)) !== levelOf(player.y) && Math.random() < 0.6);
        const np = nodePos(n); setEnemyPath(np.x, np.y, np.z); enemy.wait = 1.5 + Math.random() * 3;
      }
    }
  }
  speed *= DIFF[diff].spd * enemy.speedMul;
  // Hareket
  let moving = false;
  if (enemy.aimT > 0) { /* nişan alırken durur */ }
  else if (enemy.wait2 > 0) enemy.wait2 -= dt;
  else if (enemy.state === 'chase' && sees && Math.hypot(player.pos.x - enemy.pos.x, player.pos.z - enemy.pos.z) < 2.2 && Math.abs(player.y - enemy.y) < 1.2) {
    moving = moveEnemyToward(player.pos.x, player.pos.z, speed, dt);
  } else if (enemy.path.length) {
    const np = nodePos(enemy.path[0]);
    const d = doorAt(np.L, np.cx, np.cz);
    if (d && !d.open) { setDoor(d, true, true); enemy.wait2 = 0.45; }
    else {
      moving = moveEnemyToward(np.x, np.z, speed, dt);
      if (Math.hypot(np.x - enemy.pos.x, np.z - enemy.pos.z) < 0.2) enemy.path.shift();
    }
  }
  enemy.y = groundY(enemy.pos.x, enemy.pos.z, enemy.y);
  // Animasyon
  if (moving) {
    enemy.anim += dt * speed * 3.2;
    enemy.stepT -= dt;
    if (enemy.stepT <= 0) { enemy.stepT = 1.6 / speed * 0.55; sfx.enemyStep(spatial(new THREE.Vector3(enemy.pos.x, enemy.y, enemy.pos.z), 24)); }
  } else enemy.anim *= 0.9;
  const sw = Math.sin(enemy.anim) * (moving ? 0.55 : 0);
  warden.legs[0].rotation.x = sw; warden.legs[1].rotation.x = -sw;
  const aiming = enemy.aimT > 0 || enemy.flashT > 0;
  warden.arms[0].rotation.x = aiming ? -1.35 : -sw * 0.8; warden.arms[1].rotation.x = aiming ? -1.35 : enemy.state === 'chase' ? -0.9 : 0.15 + sw * 0.5;
  warden.arms[0].rotation.z = aiming ? -0.35 : 0;
  enemy.flashT = (enemy.flashT || 0) - dt; if (enemy.flashT <= 0) { warden.flashMesh.visible = false; warden.gunFlash.intensity = 0; }
  warden.body.position.y = Math.abs(Math.cos(enemy.anim)) * 0.04;
  warden.head.rotation.y = enemy.state === 'investigate' && !enemy.path.length ? Math.sin(gameTime * 2) * 0.6 : 0;
  setJaw(enemy.state === 'chase' ? 0.5 + Math.sin(gameTime * 9) * 0.3 : 0.08);
  g.position.set(enemy.pos.x, enemy.y, enemy.pos.z); g.rotation.y = enemy.yaw;
  // Yakalama
  if (state === 'play') {
    const dh = Math.hypot(player.pos.x - enemy.pos.x, player.pos.z - enemy.pos.z);
    if (!player.hidden && dh < 1.05 && Math.abs(player.y - enemy.y) < 1.2) caught();
    if (player.hidden && player.hideSeen && Math.hypot(player.hidden.x - enemy.pos.x, player.hidden.z - enemy.pos.z) < 1.9) caught();
  }
}
function wardenShoot(sees, dist) {
  const gp = new THREE.Vector3(); warden.gunTip.getWorldPosition(gp);
  sfx.shotgun(spatial(gp, 45));
  warden.flashMesh.visible = true; warden.gunFlash.intensity = 30; enemy.flashT = 0.08;
  enemy.shotCd = 3.2 + Math.random() * 1.5;
  if (!sees || player.hidden || state !== 'play') return;
  let p = clamp(1.15 - dist / 11, 0.15, 0.95);
  const moving = Math.hypot(joy.x, joy.y) > 0.2 || keys.w || keys.a || keys.s || keys.d;
  if (moving && (keys.shift || touchRun)) p *= 0.55; else if (moving) p *= 0.8;
  if (player.crouch) p *= 0.8;
  if (Math.random() < p) damagePlayer(DIFF[diff].dmg);
  else { sfx.burst({ dur: 0.08, type: 'highpass', freq: 3000, vol: 0.3 }); toast('Iskaladı! Koş!', 1.2); }
}
function damagePlayer(n) {
  player.hp -= n; player.hurtT = 0; sfx.hurt();
  $('flashW').style.transition = 'none'; $('flashW').style.background = '#900'; $('flashW').style.opacity = 0.55;
  setTimeout(() => { $('flashW').style.transition = 'opacity .5s'; $('flashW').style.opacity = 0; }, 60);
  recoil = 1.5;
  if (player.hp <= 0) { player.hp = 0; caught(); }
  else toast(`Vuruldun! Can: ${Math.round(player.hp)}`, 1.5);
}
function updateHealth(dt) {
  player.hurtT = (player.hurtT ?? 99) + dt;
  if (player.hurtT > 5 && player.hp < 100) player.hp = Math.min(100, player.hp + dt * 4);
  $('hpFill').style.width = player.hp + '%';
  $('hpFill').style.background = player.hp > 50 ? '#6fbf4a' : player.hp > 25 ? '#e0b34a' : '#d23a2a';
}
function moveEnemyToward(tx, tz, speed, dt) {
  const dx = tx - enemy.pos.x, dz = tz - enemy.pos.z, d = Math.hypot(dx, dz);
  if (d < 0.01) return false;
  const step = Math.min(d, speed * dt);
  const p = { x: enemy.pos.x + dx / d * step, z: enemy.pos.z + dz / d * step };
  collide(p, 0.3, levelOf(enemy.y), false);
  enemy.pos.x = p.x; enemy.pos.z = p.z;
  const want = Math.atan2(dx, dz);
  let da = want - enemy.yaw; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
  enemy.yaw += da * Math.min(1, dt * 8);
  return true;
}
function updateDog(dt) {
  const g = dogM.group;
  if (dog.stun > 0) {
    dog.stun -= dt; g.position.copy(dog.pos); g.rotation.z = Math.PI / 2 * 0.9; g.position.y = dog.pos.y + 0.15;
    updateChain(); return;
  }
  g.rotation.z = 0;
  const pl = levelOf(player.y) === 1 && !player.hidden && state === 'play';
  const dist = Math.hypot(player.pos.x - dog.pos.x, player.pos.z - dog.pos.z);
  let see = false;
  if (pl && dist < 9) see = losClear(tmpA.set(dog.pos.x, dog.pos.y + 0.7, dog.pos.z), tmpB.copy(camera.position));
  let tx = DOG_HOME.x, tz = DOG_HOME.z;
  if (see) {
    tx = player.pos.x; tz = player.pos.z;
    dog.barkT -= dt;
    if (dog.barkT <= 0) { if (Math.random() < 0.35) sfx.dogGrowl(spatial(new THREE.Vector3(dog.pos.x, dog.pos.y + 0.6, dog.pos.z), 20)); dog.barkT = 1.3; sfx.bark(spatial(new THREE.Vector3(dog.pos.x, dog.pos.y + 0.6, dog.pos.z), 30)); makeNoise(new THREE.Vector3(player.pos.x, player.y, player.pos.z), 32); }
  } else dog.barkT = 0.3;
  // zincir sınırı
  let dx = tx - DOG_HOME.x, dz = tz - DOG_HOME.z; const dl = Math.hypot(dx, dz);
  if (dl > 3.2) { tx = DOG_HOME.x + dx / dl * 3.2; tz = DOG_HOME.z + dz / dl * 3.2; }
  const mx = tx - dog.pos.x, mz = tz - dog.pos.z, md = Math.hypot(mx, mz);
  const stopAt = see ? 0.9 : 0.05;
  if (md > stopAt) {
    const st = Math.min(md - stopAt, 3.5 * dt);
    const p = { x: dog.pos.x + mx / md * st, z: dog.pos.z + mz / md * st };
    collide(p, 0.3, 1); dog.pos.x = p.x; dog.pos.z = p.z;
    dog.anim += dt * 14;
  }
  if (see) dog.yaw = Math.atan2(player.pos.x - dog.pos.x, player.pos.z - dog.pos.z);
  else if (md > 0.1) dog.yaw = Math.atan2(mx, mz);
  g.position.copy(dog.pos); g.rotation.y = dog.yaw;
  const s = Math.sin(dog.anim) * 0.5;
  dogM.legs[0].rotation.x = s; dogM.legs[3].rotation.x = s; dogM.legs[1].rotation.x = -s; dogM.legs[2].rotation.x = -s;
  dogM.tail.rotation.y = Math.sin(gameTime * (see ? 4 : 8)) * 0.5;
  dogM.head.rotation.x = see ? Math.sin(gameTime * 20) * 0.08 : 0;
  // ısırma: oyuncuyu geri iter
  if (see && dist < 0.8 && state === 'play') {
    player.pos.x += (player.pos.x - dog.pos.x) / dist * 0.4; player.pos.z += (player.pos.z - dog.pos.z) / dist * 0.4;
  }
  updateChain();
}
function updateChain() {
  const a = new THREE.Vector3(26.6, LH + 0.1, 32.6), b = new THREE.Vector3(dog.pos.x, dog.pos.y + 0.55, dog.pos.z);
  const mid = a.clone().add(b).multiplyScalar(0.5); chain.position.copy(mid);
  chain.scale.set(1, a.distanceTo(b), 1);
  chain.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
}
function updateGhost(dt) {
  const inBase = levelOf(player.y) === 0 && state === 'play';
  if (!ghost.active) {
    if (!inBase) return;
    ghost.t -= dt;
    if (ghost.t > 0) return;
    for (let i = 0; i < 30; i++) {
      const ang = Math.random() * Math.PI * 2, r = 4 + Math.random() * 5;
      const x = player.pos.x + Math.sin(ang) * r, z = player.pos.z + Math.cos(ang) * r;
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      if (!passable(0, cx, cz) || doorAt(0, cx, cz) || cellAt(0, cx, cz) === '=') continue;
      const gp = new THREE.Vector3(cx * CELL + 1, 0, cz * CELL + 1);
      if (!losClear(new THREE.Vector3(gp.x, 1.5, gp.z), camera.position)) continue;
      ghost.pos.copy(gp); ghost.active = true; ghost.life = 9; ghost.lookT = 0;
      ghostM.group.visible = true; ghostM.group.position.copy(gp);
      const gsp = spatial(new THREE.Vector3(gp.x, 1.5, gp.z), 18); sfx.whisper(gsp); if (Math.random() < 0.5) sfx.giggle(gsp); else sfx.sob(gsp);
      say(pick(GLINES), { pitch: 2, rate: 0.5, vol: 0.5 });
      break;
    }
    if (!ghost.active) ghost.t = 3;
    return;
  }
  ghost.life -= dt;
  const g = ghostM.group;
  g.rotation.y = Math.atan2(camera.position.x - ghost.pos.x, camera.position.z - ghost.pos.z);
  g.position.y = ghost.pos.y + Math.sin(gameTime * 2) * 0.05;
  ghostM.setOpacity(0.55 + Math.random() * 0.35);
  // yavaşça yaklaşır
  const dx = player.pos.x - ghost.pos.x, dz = player.pos.z - ghost.pos.z, dd = Math.hypot(dx, dz);
  if (dd > 1.2) { ghost.pos.x += dx / dd * 0.35 * dt; ghost.pos.z += dz / dd * 0.35 * dt; g.position.x = ghost.pos.x; g.position.z = ghost.pos.z; }
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const to = new THREE.Vector3(ghost.pos.x, 1.4, ghost.pos.z).sub(camera.position).normalize();
  const looking = dir.dot(to) > 0.94 && losClear(new THREE.Vector3(ghost.pos.x, 1.4, ghost.pos.z), camera.position);
  if (looking) ghost.lookT += dt; else ghost.lookT = Math.max(0, ghost.lookT - dt * 0.5);
  if (ghost.lookT > 1.4 || dd < 1.3 || !inBase) {
    if (inBase && (ghost.lookT > 1.4 || dd < 1.3)) {
      sfx.ghostScream();
      $('flashW').style.transition = 'none'; $('flashW').style.background = '#fff'; $('flashW').style.opacity = 0.7;
      setTimeout(() => { $('flashW').style.transition = 'opacity .5s'; $('flashW').style.opacity = 0; }, 60);
      makeNoise(new THREE.Vector3(player.pos.x, player.y, player.pos.z), 60);
      toast('Soluk Kız çığlık attı! Bekçi duydu!');
    }
    ghost.active = false; g.visible = false; ghost.t = (22 + Math.random() * 20) * DIFF[diff].ghost;
  } else if (ghost.life <= 0) { ghost.active = false; g.visible = false; ghost.t = (18 + Math.random() * 20) * DIFF[diff].ghost; }
}
function updateBulbs(dt) {
  for (const b of bulbs) {
    if (b.off) continue;
    b.t += dt;
    let k = 1;
    if (b.flicker && Math.sin(b.t * 7.3) + Math.sin(b.t * 13.1) > 2 - b.flicker) k = Math.random() < 0.5 ? 0.15 : 0.6;
    b.l.intensity = b.base * k;
  }
}
let heartT = 0;
function updateHUD(dt) {
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) $('toast').classList.remove('on'); }
  const chase = enemy.state === 'chase' && enemy.stun <= 0;
  const dist = Math.hypot(player.pos.x - enemy.pos.x, player.pos.z - enemy.pos.z);
  const fear = chase ? clamp(1 - dist / 16, 0.25, 1) : 0;
  $('vignette').style.opacity = fear;
  if (fear > 0) { heartT -= dt; if (heartT <= 0) { sfx.heartbeat(0.5 + fear * 0.5); heartT = 0.9 - fear * 0.45; } }
  // hedef/ipucu
  $('prompt').textContent = player.hidden ? '' : promptFor(target);
  $('cross').classList.toggle('act', !!target);
  const showCheck = target && target.kind === 'door' && target.type === 'X';
  $('checklist').classList.toggle('hidden', !showCheck);
  if (showCheck) {
    const c = (ok, t) => `<div class="${ok ? 'ok' : 'no'}">${ok ? '✓' : '○'} ${t}</div>`;
    $('checklist').innerHTML = c(exitDoor.keyDone, 'Asma kilit (Ana Kapı Anahtarı)') + c(exitDoor.screws === 0, 'Vidalı plaka (Tornavida)') + c(fuseBox.powered, 'Elektrik (Sigorta)');
  }
}

// =================== ANA DÖNGÜ ===================
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  const portrait = isTouch && innerHeight > innerWidth;
  if (state === 'play' && portrait) { renderer.render(scene, camera); return; }
  if (state === 'play') {
    gameTime += dt; fireCd -= dt;
    updatePlayer(dt);
    if (keys.fire && GUNS[held()] && GUNS[held()].auto) fire();
    updateHealth(dt);
    camera.rotation.set(pitch + recoil * 0.06, yaw, 0, 'YXZ');
    recoil *= 0.82; muzzle.intensity *= 0.6;
    target = player.hidden ? null : findTarget();
    const useNow = !!keys.use;
    let holding = false;
    if (useNow && !usePrev) {
      if (player.hidden) unhide();
      else if (!(target && target.kind === 'door' && target.screws > 0 && held() === 'tornavida' && !(target.type === 'X' && !target.keyDone))) interact(target);
    }
    if (useNow && target) holding = holdInteract(target, dt);
    if (!holding) $('progress').style.display = 'none';
    usePrev = useNow;
    if (handMesh) {
      handGroup.position.y = -0.27 + Math.sin(player.bob) * 0.01 - recoil * 0.02;
      handGroup.position.z = -0.62 + recoil * 0.06;
    }
    updateDoors(dt); updateEnemy(dt); updateDog(dt); updateGhost(dt); updateBulbs(dt); updateHUD(dt);
  } else if (state === 'caught') {
    caughtT += dt;
    // korkutma: Bekçi yüzüne yaklaşır
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
    const d = Math.max(0.62, 1.3 - caughtT * 2);
    warden.group.position.set(camera.position.x + dir.x * d, camera.position.y - 2.25, camera.position.z + dir.z * d);
    warden.group.rotation.y = Math.atan2(-dir.x, -dir.z);
    warden.arms[0].rotation.x = warden.arms[1].rotation.x = -1.6;
    warden.body.rotation.x = 0; warden.body.position.y = 0; setJaw(Math.min(1, caughtT * 3)); warden.head.rotation.z = Math.sin(caughtT * 30) * 0.08;
    camera.rotation.set(0.05 + (Math.random() - 0.5) * 0.06, yaw + (Math.random() - 0.5) * 0.06, 0, 'YXZ');
    if (caughtT > 1.5) $('fade').style.opacity = 1;
    if (caughtT > 2.6) afterCaught();
    updateDoors(dt);
  } else if (state === 'end') {
    updateDoors(dt);
    camera.position.z += dt * 0.6;
  } else if (state === 'menu') {
    // menüde yavaşça dönen kamera
    gameTime += dt;
    camera.position.set(21 + Math.sin(gameTime * 0.1) * 3, LH + 1.7, 24);
    camera.rotation.set(-0.05, Math.PI + Math.sin(gameTime * 0.15) * 0.6, 0, 'YXZ');
    updateBulbs(dt); updateDog(dt);
  }
  renderer.render(scene, camera);
}

// =================== GİRDİ ===================
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'tab') e.preventDefault();
  if (state === 'play') {
    keys[k] = true;
    if (k === 'e') keys.use = true;
    if (k === 'f') { keys.fire = true; fire(); }
    if (k === 'q' || k === 'g') dropHeld();
    if (k === 'c' || k === 'control') player.crouch = !player.crouch;
    if (k === 'l') toggleLight();
    if (k === 'tab' || k === 'i') openBag();
    if (k === 'escape') pauseGame();
    if (/^[1-8]$/.test(k)) selectSlot(+k - 1);
  } else if (state === 'bag' && (k === 'tab' || k === 'i' || k === 'escape')) closeBag();
});
addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys[k] = false; if (k === 'e') keys.use = false; if (k === 'f') keys.fire = false; });
canvas.addEventListener('mousedown', e => {
  if (state !== 'play' || isTouch) return;
  if (!document.pointerLockElement) { lockPointer(); return; }
  if (e.button === 0) { keys.fire = true; fire(); }
  if (e.button === 2) keys.use = true;
});
addEventListener('mouseup', e => { if (e.button === 2) keys.use = false; if (e.button === 0) keys.fire = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => {
  if (state !== 'play' || !document.pointerLockElement) return;
  yaw -= e.movementX * 0.0022; pitch -= e.movementY * 0.0022; pitch = clamp(pitch, -1.45, 1.45);
});
addEventListener('wheel', e => {
  if (state !== 'play') return;
  const dir = Math.sign(e.deltaY); let i = selected;
  for (let k = 0; k < invSize; k++) { i = (i + dir + invSize) % invSize; if (inv[i]) break; }
  if (inv[i]) { selected = -1; selectSlot(i); }
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && !isTouch) pauseGame(); });
function toggleLight() { flashOn = !flashOn; flash.visible = flashOn; sfx.latch({ vol: 0.5 }); document.querySelector('[data-act=light]')?.classList.toggle('on', !flashOn); }

// Dokunmatik
if (isTouch) {
  const joyEl = $('joy'), knob = $('joyKnob'); let joyId = null, lookId = null, lx = 0, ly = 0;
  joyEl.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; joyId = t.identifier; moveJoy(t); }, { passive: false });
  const moveJoy = t => {
    const r = joyEl.getBoundingClientRect(); let x = (t.clientX - r.left - r.width / 2) / (r.width / 2), y = (t.clientY - r.top - r.height / 2) / (r.height / 2);
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    joy.x = x; joy.y = y; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`;
  };
  $('lookZone').addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; lookId = t.identifier; lx = t.clientX; ly = t.clientY; }, { passive: false });
  addEventListener('touchmove', e => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) moveJoy(t);
      if (t.identifier === lookId && state === 'play') {
        yaw -= (t.clientX - lx) * 0.006; pitch -= (t.clientY - ly) * 0.006; pitch = clamp(pitch, -1.45, 1.45); lx = t.clientX; ly = t.clientY;
      }
    }
  }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === joyId) { joyId = null; joy.x = joy.y = 0; knob.style.transform = ''; } if (t.identifier === lookId) lookId = null; } };
  addEventListener('touchend', end); addEventListener('touchcancel', end);
  for (const b of document.querySelectorAll('.tb')) {
    const act = b.dataset.act;
    b.addEventListener('touchstart', e => {
      e.preventDefault(); if (state !== 'play') return;
      if (act === 'use') keys.use = true;
      if (act === 'fire') { keys.fire = true; fire(); }
      if (act === 'run') { touchRun = !touchRun; b.classList.toggle('on', touchRun); }
      if (act === 'crouch') { player.crouch = !player.crouch; b.classList.toggle('on', player.crouch); }
      if (act === 'drop') dropHeld();
      if (act === 'light') toggleLight();
    }, { passive: false });
    b.addEventListener('touchend', e => { e.preventDefault(); if (act === 'use') keys.use = false; if (act === 'fire') keys.fire = false; }, { passive: false });
  }
}

// =================== MENÜLER ===================
function refreshGold() { for (const el of document.querySelectorAll('.goldNum')) el.textContent = save.gold; }
function refreshDiff() { for (const b of document.querySelectorAll('[data-diff]')) b.classList.toggle('on', b.dataset.diff === diff); }
let shopReturn = 'menu';
function renderShop() {
  refreshGold();
  $('shopUp').innerHTML = Shop.UPGRADES.map(u => {
    const own = Shop.owns(save, u.id), on = Shop.has(save, u.id);
    const label = own ? (on ? 'Açık (kapatmak için dokun)' : 'Kapalı (açmak için dokun)') : Shop.TEST_MODE ? `<s>${u.price}</s> Ücretsiz al` : u.price + ' altın';
    return `<div class="card ${own ? 'owned' : ''} ${own && !on ? 'off' : ''}">${u.weapon ? '<span class="tag">Silah</span>' : ''}<div class="ic">${ICON[u.icon]}</div><h4>${u.name}</h4><p>${u.desc}</p><button data-buy="${u.id}">${label}</button></div>`;
  }).join('');
  $('shopGold').innerHTML = Shop.GOLD_PACKS.map(p => `<div class="card">${p.tag ? `<span class="tag">${p.tag}</span>` : ''}<div class="ic">${ICON.gold}</div><div class="goldBig">${p.gold.toLocaleString('tr-TR')} altın</div><p>${Shop.TEST_MODE ? 'Test modu: dokununca hemen hesabına eklenir' : 'Gerçek parayla satın alma'}</p><button data-pack="${p.id}">${Shop.TEST_MODE ? `<s>${p.price}</s> Ücretsiz al` : p.price}</button></div>`).join('');
  $('testBanner').classList.toggle('hidden', !Shop.TEST_MODE);
}
$('shop').addEventListener('click', async e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) {
    for (const b of document.querySelectorAll('[data-tab]')) b.classList.toggle('on', b === tab);
    $('shopUp').classList.toggle('hidden', tab.dataset.tab !== 'up'); $('shopGold').classList.toggle('hidden', tab.dataset.tab !== 'gold');
    $('shopMsg').textContent = ''; sfx.ui(); return;
  }
  const buy = e.target.closest('[data-buy]');
  if (buy && Shop.owns(save, buy.dataset.buy)) {
    const id = buy.dataset.buy, on = Shop.toggle(save, id);
    const live = applyPurchase(id, on);
    $('shopMsg').textContent = (on ? 'Açıldı.' : 'Kapatıldı.') + (live ? ' ' + live : ''); sfx.ui(); renderShop(); return;
  }
  if (buy) {
    const r = Shop.buyUpgrade(save, buy.dataset.buy);
    const live = r.ok ? applyPurchase(buy.dataset.buy, true) : '';
    $('shopMsg').textContent = r.msg + (live ? ' ' + live : ''); if (r.ok) sfx.coin(); else sfx.denied(); renderShop(); return;
  }
  const pack = e.target.closest('[data-pack]');
  if (pack) {
    const p = Shop.GOLD_PACKS.find(x => x.id === pack.dataset.pack);
    $('shopMsg').textContent = 'Ödeme başlatılıyor…';
    const r = await Shop.odemeBaslat(p, save);
    $('shopMsg').textContent = r.msg; if (r.ok) { sfx.coin(); renderShop(); } else sfx.denied();
  }
});
// Oyun sürerken alınan/açılan şeyleri hemen uygula (yeni oyunu beklemeden)
const inGame = () => state === 'paused' || state === 'bag' || state === 'play';
function giveItem(t) {
  if (inv.includes(t)) return 'Zaten çantanda.';
  let i = inv.findIndex((x, k) => k < invSize && !x);
  if (i < 0) { inv.length = Math.max(inv.length, invSize); i = inv.findIndex((x, k) => k < invSize && !x); }
  if (i < 0) return 'Çantan dolu! Bir eşya bırakıp yeniden dene.';
  inv[i] = t; selected = i; updateHand(); renderHotbar();
  return `${ITEM[t].name} çantana eklendi ve eline alındı.`;
}
function applyPurchase(id, on) {
  if (!inGame()) return 'Yeni oyunda çantanda olacak.';
  let msg = 'Hemen uygulandı.';
  switch (id) {
    case 'ak47': case 'm416':
      if (on) { msg = giveItem(id); ammo = MAX_AMMO; }
      else { const i = inv.indexOf(id); if (i >= 0) { inv[i] = null; updateHand(); } msg = 'Silah çantadan çıkarıldı.'; }
      break;
    case 'gun_isigi': applyDaylight(on); break;
    case 'guclu_fener':
      if (on) { flash.distance = 28; flash.angle = Math.PI / 5; flash.intensity = 60; } else { flash.distance = 20; flash.angle = Math.PI / 6.2; flash.intensity = 40; }
      break;
    case 'buyuk_canta':
      invSize = on ? 8 : 6;
      if (on) { while (inv.length < 8) inv.push(null); }
      break;
    case 'ekstra_gun': maxDays = on ? 6 : 5; break;
    case 'baslangic_mermi': if (on) ammo = Math.min(MAX_AMMO, ammo + 5); break;
  }
  renderHotbar();
  return msg;
}
function openShop(from) { sfx.init(); shopReturn = from; renderShop(); $('shopMsg').textContent = ''; showScreen('shop'); }
function openBag() {
  if (state !== 'play') return;
  state = 'bag'; keys.use = false; renderBag(); showScreen('bag');
  if (document.pointerLockElement) document.exitPointerLock();
}
function closeBag() { showScreen(null); state = 'play'; clock.getDelta(); if (!isTouch) lockPointer(); }
for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => {
  sfx.ui();
  const scr = b.closest('.screen').id;
  if (scr === 'bag') return closeBag();
  if (scr === 'shop' && shopReturn === 'pause') return showScreen('pause');
  showScreen('menu'); refreshGold();
});
$('btnPlay').addEventListener('click', () => { sfx.init(); newGame(); });
$('btnShop').addEventListener('click', () => openShop('menu'));
$('btnHow').addEventListener('click', () => { sfx.ui(); showScreen('howto'); });
$('btnPauseShop').addEventListener('click', () => openShop('pause'));
$('btnResume').addEventListener('click', () => { showScreen(null); state = 'play'; clock.getDelta(); if (!isTouch) lockPointer(); });
$('btnQuit').addEventListener('click', toMenu);
$('btnEndMenu').addEventListener('click', toMenu);
$('btnAgain').addEventListener('click', () => newGame());
$('btnPause').addEventListener('click', pauseGame);
$('btnBag').addEventListener('click', openBag);
function toMenu() {
  state = 'menu'; sfx.stopAmbient(); shutUp(); $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); $('fade').style.opacity = 0;
  showScreen('menu'); refreshGold();
}
for (const b of document.querySelectorAll('[data-diff]')) b.addEventListener('click', () => { diff = b.dataset.diff; save.difficulty = diff; Shop.save(save); refreshDiff(); sfx.init(); sfx.ui(); });
function muteLabel() { const t = 'Ses: ' + (sfx.muted ? 'Kapalı' : 'Açık'); $('btnMute').textContent = t; $('btnPauseMute').textContent = t; }
$('btnMute').addEventListener('click', () => { sfx.init(); sfx.setMuted(!sfx.muted); muteLabel(); });
$('btnPauseMute').addEventListener('click', () => { sfx.setMuted(!sfx.muted); muteLabel(); });

refreshGold(); refreshDiff();
placeItems();
resetDay();
loop();

// Test/geliştirme için küçük bir kapı (oyunu etkilemez)
window.__kafes = { get state() { return state; }, set state(v) { state = v; }, warden, setJaw, ghostM, bfs, allNodes, nodeOfPos, nodePos, fuseBox, get selected() { return selected; }, player, enemy, doors, items, get inv() { return inv; }, newGame, get ammo() { return ammo; }, setView(x, y, z, yw, pt) { player.pos.set(x, 0, z); player.y = y; yaw = yw; pitch = pt || 0; } };
