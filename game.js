// DUYULAN SES — Birinci şahıs korku kaçış oyunu (özgün karakterler ve harita).
import * as THREE from 'three';
import { Sound } from './sound.js';
import * as Shop from './shop.js';
import { CELL, LH, W, D, LEVELS, OX, OZ, OXM, OZM, LEVEL_NAMES, buildMaps, STAIRS, ELEVATOR, FURNITURE, GRAVES, SPOTS } from './maps.js';
import { M, mat, box, cyl, makeWarden, makeDog, makeGhost, makeDaughter, makeGravedigger, makeWisp, makeCar, itemMesh, makeHag, makePlayer, makeDrone } from './models.js';
import { screamerImage } from './faces.js';
import { SCREAMERS, preload as preloadSprites } from './sprites.js';
preloadSprites();
import { buildVillage, roadX, VZ0, VZ1, PLAZA_Z, EXIT_Z } from './village.js';

const $ = id => document.getElementById(id);
const sfx = new Sound();
const isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
if (isTouch) document.body.classList.add('touch');
const save = Shop.load();
const clamp = THREE.MathUtils.clamp;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const pick = a => a[Math.floor(Math.random() * a.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// =================== HARİTA ===================
const MAPS = buildMaps();
const HX0 = OX, HX1 = OX + 22, HZ0 = OZ, HZ1 = OZ + 18; // ev sınırları (hücre)
const cellAt = (L, x, z) => (L < 0 || L >= LEVELS || x < 0 || z < 0 || x >= W || z >= D) ? '#' : MAPS[L][z][x];
const SOLID = new Set(['#', ' ', '%', 't', 'G']);
const isOutside = (x, z) => x < HX0 || x >= HX1 || z < HZ0 || z >= HZ1;
const levelOf = y => clamp(Math.round(y / LH), 0, LEVELS - 1);
function stairAt(x, z, y) {
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  for (const s of STAIRS) if (cx >= s.x0 && cx <= s.x1 && cz >= s.z0 && cz <= s.z1 && (y === undefined || (y > s.L * LH - 0.6 && y < (s.L + 1) * LH + 0.6))) return s;
  return null;
}
function stairCell(cx, cz) { for (const s of STAIRS) if (cx >= s.x0 && cx <= s.x1 && cz >= s.z0 && cz <= s.z1) return s; return null; }
const stairY = (s, z) => s.L * LH + LH * clamp(((s.z1 + 1) * CELL - z) / ((s.z1 + 1 - s.z0) * CELL), 0, 1);
const EX = ELEVATOR.cx, EZ = ELEVATOR.cz; // asansör boşluğu hücresi
const inElevCell = (x, z) => Math.floor(x / CELL) === EX && Math.floor(z / CELL) === EZ;
function groundY(x, z, curY) {
  const s = stairAt(x, z, curY); if (s) return stairY(s, z);
  if (inElevCell(x, z)) return elev.y;
  return levelOf(curY) * LH;
}

// =================== RENDER ===================
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.4 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030203);
scene.fog = new THREE.FogExp2(0x030203, 0.07);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.03, 110);
scene.add(camera);
const ambLight = new THREE.AmbientLight(0x5a5a78, 0.55); scene.add(ambLight);
const hemiLight = new THREE.HemisphereLight(0x40405a, 0x1a0c08, 0.35); scene.add(hemiLight);
let daylight = false;
function applyDaylight(on) {
  daylight = on;
  ambLight.intensity = on ? 2.4 : 0.55; ambLight.color.set(on ? 0xfff2dc : 0x5a5a78);
  hemiLight.intensity = on ? 1.6 : 0.35; hemiLight.color.set(on ? 0xfff6e8 : 0x40405a);
}
const flash = new THREE.SpotLight(0xfff0d0, 40, 20, Math.PI / 6.2, 0.5, 1.3);
flash.position.set(0.2, -0.15, 0.1);
camera.add(flash); camera.add(flash.target); flash.target.position.set(0, -0.1, -1);
let flashOn = true;
const muzzle = new THREE.PointLight(0xffc070, 0, 10, 1.5);
camera.add(muzzle); muzzle.position.set(0.3, -0.2, -0.8);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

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
function bloodSmear(g, w, h, n) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h * 0.7;
    g.fillStyle = `rgba(${70 + Math.random() * 40},0,0,${0.35 + Math.random() * 0.3})`;
    for (let k = 0; k < 4; k++) g.fillRect(x + k * 6 + Math.random() * 3, y + Math.random() * 8, 3, 25 + Math.random() * 60); // parmak izi akıntıları
    g.beginPath(); g.ellipse(x + 10, y, 14, 8, 0, 0, Math.PI * 2); g.fill();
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
});
function wallpaperTex(base, stripe, motif, blood) {
  return canvasTex(256, 410, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { g.fillStyle = stripe; g.fillRect(x, 0, 9, h); }
    g.fillStyle = motif;
    for (let y = 16, r = 0; y < h; y += 44, r++) for (let x = 16; x < w + 16; x += 32) { g.beginPath(); g.ellipse(x + (r % 2) * 16, y, 5, 10, 0, 0, Math.PI * 2); g.fill(); }
    stains(g, w, h, 7, 'rgba(35,22,5,.5)');
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(25,15,5,.35)'; g.fillRect(Math.random() * w, 0, 1 + Math.random() * 3, 40 + Math.random() * 160); }
    if (blood) bloodSmear(g, w, h, blood);
    g.fillStyle = '#2a1d13'; g.fillRect(0, h * 0.7, w, h * 0.3);
    for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x, h * 0.7, 3, h * 0.3); }
    g.fillStyle = '#16100a'; g.fillRect(0, h * 0.7, w, 7);
    speckle(g, w, h, 2500, 0.18);
  });
}
const texWallpaper = wallpaperTex('#4b4a33', 'rgba(20,22,8,.28)', 'rgba(110,100,60,.3)', 1);
const texWallpaper2 = wallpaperTex('#3e2a2c', 'rgba(10,5,5,.3)', 'rgba(130,80,80,.25)', 2);
const texNursery = canvasTex(256, 410, (g, w, h) => { // kızın katı: solmuş pembe, çocuk çizimleri, kan
  g.fillStyle = '#5a3e44'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 40) for (let x = 0; x < w; x += 40) { g.fillStyle = 'rgba(200,160,170,.12)'; g.beginPath(); g.arc(x + 20, y + 20, 6, 0, 7); g.fill(); }
  stains(g, w, h, 9, 'rgba(30,10,10,.55)');
  g.strokeStyle = 'rgba(20,0,0,.7)'; g.lineWidth = 3;
  for (let i = 0; i < 3; i++) { // çocuk çizimi çöp adamlar
    const x = 30 + Math.random() * (w - 60), y = 60 + Math.random() * 150;
    g.beginPath(); g.arc(x, y, 10, 0, 7); g.moveTo(x, y + 10); g.lineTo(x, y + 40); g.moveTo(x - 15, y + 20); g.lineTo(x + 15, y + 20); g.moveTo(x, y + 40); g.lineTo(x - 10, y + 60); g.moveTo(x, y + 40); g.lineTo(x + 10, y + 60); g.stroke();
  }
  bloodSmear(g, w, h, 3);
  g.fillStyle = 'rgba(90,0,0,.75)'; g.font = 'bold 26px serif'; g.fillText('SESSİZ OL', 40 + Math.random() * 60, 290);
  speckle(g, w, h, 3000, 0.2);
});
const texConcrete = canvasTex(256, 410, (g, w, h) => {
  g.fillStyle = '#4a4744'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 9000, 0.25);
  stains(g, w, h, 10, 'rgba(20,25,15,.45)');
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (Math.random() - .5) * 40; y += Math.random() * 30; g.lineTo(x, y); } g.stroke(); }
  for (let y = 0; y < h; y += 68) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y, w, 2); }
  // duvara kazınmış çizgiler (gün sayma)
  g.strokeStyle = 'rgba(200,190,170,.25)'; g.lineWidth = 2;
  for (let i = 0; i < 4; i++) { const x0 = 40 + Math.random() * 150, y0 = 80 + Math.random() * 150; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x0 + k * 6, y0); g.lineTo(x0 + k * 6, y0 + 22); g.stroke(); } g.beginPath(); g.moveTo(x0 - 3, y0 + 4); g.lineTo(x0 + 30, y0 + 18); g.stroke(); }
  bloodSmear(g, w, h, 1);
  const gr = g.createLinearGradient(0, h * .75, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,15,5,.6)'); g.fillStyle = gr; g.fillRect(0, h * .75, w, h * .25);
});
const texPlank = canvasTex(256, 410, (g, w, h) => { // 2. kat: çürük ahşap duvar
  g.fillStyle = '#2a1c12'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) { g.fillStyle = `hsl(25,30%,${12 + Math.random() * 8}%)`; g.fillRect(x + 1, 0, 30, h); g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(x, 0, 2, h); }
  stains(g, w, h, 8, 'rgba(0,0,0,.5)'); bloodSmear(g, w, h, 1); speckle(g, w, h, 2500, 0.2);
});
const texBrick = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#2a2220'; g.fillRect(0, 0, w, h);
  for (let y = 0, r = 0; y < h; y += 16, r++) for (let x = (r % 2) * -16; x < w; x += 32) { g.fillStyle = `hsl(${8 + Math.random() * 10},${25 + Math.random() * 15}%,${16 + Math.random() * 8}%)`; g.fillRect(x + 1, y + 1, 30, 14); }
  stains(g, w, h, 8, 'rgba(10,20,5,.5)'); speckle(g, w, h, 3000, 0.25);
});
const texShell = canvasTex(512, 512, (g, w, h) => { // dış cephe: tuğla + karanlık pencereler
  g.drawImage(texBrick.image, 0, 0, 256, 256); g.drawImage(texBrick.image, 256, 0, 256, 256); g.drawImage(texBrick.image, 0, 256, 256, 256); g.drawImage(texBrick.image, 256, 256, 256, 256);
  for (const [x, y] of [[90, 120], [350, 120], [90, 380], [350, 380]]) {
    g.fillStyle = '#0a0806'; g.fillRect(x - 40, y - 60, 80, 110);
    if (Math.random() < 0.3) { g.fillStyle = 'rgba(160,110,40,.35)'; g.fillRect(x - 36, y - 56, 72, 102); }
    g.fillStyle = '#3a2a1a'; g.fillRect(x - 44, y - 64, 88, 6); g.fillRect(x - 44, y + 50, 88, 8); g.fillRect(x - 3, y - 60, 6, 110); g.fillRect(x - 40, y - 8, 80, 5);
    for (let k = 0; k < 4; k++) { g.fillStyle = '#2a1c10'; g.fillRect(x - 42, y - 50 + k * 28, 84, 8); } // çivili tahtalar
  }
}, 1, 1);
const texFloorCon = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#383532'; g.fillRect(0, 0, w, h); speckle(g, w, h, 8000, 0.3); stains(g, w, h, 6, 'rgba(10,8,5,.6)');
  if (Math.random() < 1) { g.fillStyle = 'rgba(60,0,0,.5)'; g.beginPath(); g.ellipse(160, 120, 40, 22, 0.4, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
});
const texCeil = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#5c574d'; g.fillRect(0, 0, w, h); speckle(g, w, h, 2000, 0.2); stains(g, w, h, 3, 'rgba(40,30,10,.5)'); });
const texDoor = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#3d2618'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(0,0,0,${Math.random() * .25})`; g.beginPath(); const x = Math.random() * w; g.moveTo(x, 0); g.lineTo(x + (Math.random() - .5) * 8, h); g.stroke(); }
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 4;
  g.strokeRect(14, 14, w - 28, h * .42); g.strokeRect(14, h * .5, w - 28, h * .45);
  for (let i = 0; i < 5; i++) { g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.5; g.beginPath(); const x = 20 + Math.random() * 80, y = 120 + Math.random() * 100; g.moveTo(x, y); g.lineTo(x + 3, y + 30); g.stroke(); } // tırmık izleri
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
const texGrass = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#121a0e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5000; i++) { g.fillStyle = `hsl(${80 + Math.random() * 40},${25 + Math.random() * 20}%,${6 + Math.random() * 12}%)`; g.fillRect(Math.random() * w, Math.random() * h, 1, 2 + Math.random() * 4); }
  stains(g, w, h, 8, 'rgba(20,12,5,.6)');
}, 40, 40);
const texDirt = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#2a1e14'; g.fillRect(0, 0, w, h); speckle(g, w, h, 3000, 0.35); });
const texFence = canvasTex(128, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#1a1a1c';
  for (let x = 4; x < w; x += 16) { g.fillRect(x, 8, 5, h - 8); g.beginPath(); g.moveTo(x - 3, 10); g.lineTo(x + 2.5, 0); g.lineTo(x + 8, 10); g.fill(); }
  g.fillRect(0, 22, w, 5); g.fillRect(0, h - 16, w, 5);
});
texFence.colorSpace = THREE.SRGBColorSpace;
const texStone = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#4a4a48'; g.fillRect(0, 0, w, h); speckle(g, w, h, 4000, 0.35); stains(g, w, h, 5, 'rgba(20,30,10,.6)'); });

const moonTint = 0x0c1220; // dış dünyaya sahte ay ışığı (iç mekânı aydınlatmaması için ışık yerine yayılım)
Object.assign(mat, {
  wallpaper: M({ map: texWallpaper }), wallpaper2: M({ map: texWallpaper2 }), nursery: M({ map: texNursery }), plank: M({ map: texPlank }),
  concrete: M({ map: texConcrete }), brick: M({ map: texBrick, emissive: moonTint }), shell: M({ map: texShell, emissive: moonTint }),
  wood: M({ map: texWood }), floorCon: M({ map: texFloorCon }), ceil: M({ map: texCeil }),
  door: M({ map: texDoor }), crate: M({ map: texCrate }), rug: M({ map: texRug }),
  grass: M({ map: texGrass, emissive: 0x0a1018 }), dirt: M({ map: texDirt, emissive: 0x080c14 }),
  fence: M({ map: texFence, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, emissive: moonTint }),
  stone: M({ map: texStone, emissive: 0x10141c }), bark: M({ color: 0x1c140e, emissive: 0x05070c }), leaf: M({ color: 0x0c140a, emissive: 0x04080a }),
});
const WALL_MAT = [mat.concrete, mat.wallpaper, mat.wallpaper2, mat.nursery];
const FLOOR_MAT = [mat.floorCon, mat.wood, mat.wood, mat.wood];

// =================== DÜNYA ===================
const world = new THREE.Group(); scene.add(world);
const occluders = [];
const dummy = new THREE.Object3D();
function instanced(geo, material, list, place) {
  if (!list.length) return null;
  const im = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach((p, i) => { place(dummy, p); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
  im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); world.add(im); return im;
}
const openC = c => !SOLID.has(c);
function hasOpenNeighbor(L, x, z) {
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && openC(cellAt(L, x + dx, z + dz))) return true;
  return false;
}
function buildLevel(L) {
  const walls = [], shedWalls = [], floors = [], ceils = [];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const c = MAPS[L][z][x];
    if (c === '#') { if (hasOpenNeighbor(L, x, z)) (isOutside(x, z) ? shedWalls : walls).push([x, z]); continue; }
    if (SOLID.has(c) || c === 'o') continue;
    if (c === 'E') { if (L === 0) floors.push([x, z]); continue; }
    const s = stairCell(x, z);
    const hole = c === '=' && s && s.L === L - 1;
    if (!hole) floors.push([x, z]);
    const above = cellAt(L + 1, x, z);
    if (!(above === '=' && s && s.L === L)) ceils.push([x, z]);
  }
  occluders.push(instanced(new THREE.BoxGeometry(CELL, LH, CELL), WALL_MAT[L], walls,
    (o, [x, z]) => o.position.set(x * CELL + CELL / 2, L * LH + LH / 2, z * CELL + CELL / 2)));
  if (shedWalls.length) occluders.push(instanced(new THREE.BoxGeometry(CELL, LH, CELL), mat.brick, shedWalls,
    (o, [x, z]) => o.position.set(x * CELL + CELL / 2, L * LH + LH / 2, z * CELL + CELL / 2)));
  const fg = new THREE.PlaneGeometry(CELL, CELL); fg.rotateX(-Math.PI / 2);
  instanced(fg, FLOOR_MAT[L], floors, (o, [x, z]) => o.position.set(x * CELL + CELL / 2, L * LH + 0.001, z * CELL + CELL / 2));
  const cg = new THREE.PlaneGeometry(CELL, CELL); cg.rotateX(Math.PI / 2);
  instanced(cg, mat.ceil, ceils, (o, [x, z]) => o.position.set(x * CELL + CELL / 2, (L + 1) * LH - (L === 0 ? 0.06 : 0.002), z * CELL + CELL / 2));
}
for (let L = 0; L < LEVELS; L++) buildLevel(L);
// Merdiven basamakları
for (const s of STAIRS) {
  const zb = (s.z1 + 1) * CELL, zt = s.z0 * CELL, n = 10, len = (zb - zt) / n;
  for (let i = 0; i < n; i++) {
    const h = (i + 1) * LH / n;
    world.add(box((s.x1 - s.x0 + 1) * CELL, h, len, mat.wood, (s.x0 + s.x1 + 1) * CELL / 2, s.L * LH + h / 2, zb - (i + 0.5) * len));
  }
}
// Dış zemin, çit, ağaçlar
{
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), mat.grass);
  grass.rotation.x = -Math.PI / 2; grass.position.set(40, LH - 0.02, 34); world.add(grass);
  // evden kapıya toprak yol
  const path = new THREE.Mesh(new THREE.PlaneGeometry(4, 22), mat.dirt); path.rotation.x = -Math.PI / 2; path.position.set(40, LH - 0.01, 55); world.add(path);
  const fences = [], gateCells = [];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (MAPS[1][z][x] === '%') fences.push([x, z]);
  const fgeo = new THREE.PlaneGeometry(CELL, 2.6);
  instanced(fgeo, mat.fence, fences, (o, [x, z]) => {
    o.position.set(x * CELL + CELL / 2, LH + 1.3, z * CELL + CELL / 2);
    o.rotation.set(0, (x === 0 || x === W - 1) ? Math.PI / 2 : 0, 0);
  });
  // çit dışındaki ölü orman silüetleri
  const trees = [];
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (MAPS[1][z][x] === 't') trees.push([x * CELL + 1, z * CELL + 1, 1]);
  for (let i = 0; i < 70; i++) { const a = Math.random() * Math.PI * 2, r = 50 + Math.random() * 40; trees.push([40 + Math.cos(a) * r * 1.1, 34 + Math.sin(a) * r, 1.3 + Math.random()]); }
  for (const [x, z, s] of trees) {
    const t = new THREE.Group(); t.position.set(x, LH, z); t.scale.setScalar(s);
    t.add(cyl(0.18, 0.3, 6, mat.bark, 0, 3, 0, 6));
    for (let k = 0; k < 5; k++) { const b = cyl(0.04, 0.1, 2.4, mat.bark, 0, 0, 0, 5); b.position.set(0, 3.5 + k * 0.6, 0); b.rotation.set(0.9 + Math.random() * 0.4, Math.random() * 6.28, 0); b.translateY(1.1); t.add(b); }
    world.add(t);
  }
}
// Evin dış cephesi (tuğla, pencereler)
{
  const X0 = HX0 * CELL, X1 = HX1 * CELL, Z0 = HZ0 * CELL, Z1 = HZ1 * CELL, Y0 = LH, Y1 = LEVELS * LH;
  const holes = { s: [[38, 40]], w: [[22, 24]] }; // ön kapı ve mutfak kapısı
  const face = (axis, fixed, a0, a1, y0, y1, rot) => {
    const len = a1 - a0, h = y1 - y0; if (len <= 0 || h <= 0) return;
    const t = texShell.clone(); t.needsUpdate = true; t.repeat.set(len / 8, h / 6.4);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, h), M({ map: t, emissive: moonTint }));
    m.rotation.y = rot; const c = (a0 + a1) / 2;
    if (axis === 'z') m.position.set(c, (y0 + y1) / 2, fixed); else m.position.set(fixed, (y0 + y1) / 2, c);
    world.add(m);
  };
  const side = (axis, fixed, A0, A1, rot, hs) => {
    let a = A0;
    for (const [h0, h1] of hs || []) { face(axis, fixed, a, h0, Y0, Y1, rot); face(axis, fixed, h0, h1, Y0 + 2.62, Y1, rot); a = h1; }
    face(axis, fixed, a, A1, Y0, Y1, rot);
  };
  side('z', Z1 + 0.01, X0, X1, 0, holes.s);
  side('z', Z0 - 0.01, X0, X1, Math.PI);
  side('x', X0 - 0.01, Z0, Z1, -Math.PI / 2, holes.w);
  side('x', X1 + 0.01, Z0, Z1, Math.PI / 2);
  // çatı
  const roofM = M({ color: 0x1a1414, emissive: 0x06080e, side: THREE.DoubleSide });
  const rw = X1 - X0 + 2, rd = (Z1 - Z0) / 2 + 1, rise = 5;
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(rw, Math.hypot(rd, rise)), roofM);
    r.position.set((X0 + X1) / 2, Y1 + rise / 2, (Z0 + Z1) / 2 + s * rd / 2);
    r.rotation.x = -Math.PI / 2 + s * Math.atan2(rise, rd); world.add(r);
  }
  for (const xx of [X0 - 1, X1 + 1]) {
    const shape = new THREE.Shape(); shape.moveTo(-rd, 0); shape.lineTo(rd, 0); shape.lineTo(0, rise); shape.closePath();
    const tri = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat.brick); tri.rotation.y = Math.PI / 2; tri.position.set(xx, Y1, (Z0 + Z1) / 2); world.add(tri);
  }
  // kulübenin çatısı
  const sr = box(11, 0.2, 13, roofM, 71, 2 * LH + 0.1, 26); world.add(sr);
}

// =================== IŞIKLAR (havuz) ===================
// Çok sayıda ampul var ama yalnızca oyuncuya en yakın birkaçına gerçek ışık atanır (telefonlar için).
const bulbs = [];
function addBulb(x, y, z, color = 0xffc887, intensity = 6, dist = 11, flicker = 0, needPower = false) {
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), mat.bulb); b.position.set(x, y + 0.05, z); world.add(b);
  world.add(box(0.01, 0.3, 0.01, mat.black, x, y + 0.25, z));
  const o = { pos: new THREE.Vector3(x, y, z), color, base: intensity, dist, flicker, needPower, b, t: Math.random() * 10, k: 1, dead: 0 };
  bulbs.push(o); return o;
}
const lightPool = [];
for (let i = 0; i < 5; i++) { const l = new THREE.PointLight(0xffc887, 0, 10, 1.6); scene.add(l); lightPool.push(l); }
// her kat için ampuller (dünya metresi)
const BL = (L, lx, lz, ...r) => addBulb(lx + OXM, L * LH + 2.75, lz + OZM, ...r);
BL(0, 7, 5, 0xffb070, 4.5, 9, 0.6); BL(0, 21, 10, 0xffc887, 5, 11, 0.2); BL(0, 21, 28, 0xffc887, 4, 11, 0.4);
BL(0, 36, 6, 0xa0c8ff, 5, 10, 0.1, true); BL(0, 36, 28, 0xffc887, 4, 10, 0.5);
BL(1, 21, 6, 0xffd8a0, 6, 12, 0.05); BL(1, 7, 16, 0xffd0a0, 4.5, 9, 0.3); BL(1, 24, 26, 0xffe0b0, 5, 11, 0.2); BL(1, 36, 22, 0xffd0a0, 4, 10, 0.4, true);
BL(2, 21, 6, 0xffc887, 4, 10, 0.5); BL(2, 7, 28, 0xffb070, 3.5, 9, 0.7); BL(2, 36, 26, 0xffc887, 4, 10, 0.3, true);
BL(3, 21, 6, 0xff8080, 3.5, 10, 0.6, true); BL(3, 7, 6, 0xffa0a0, 3, 9, 0.8, true); BL(3, 36, 6, 0xffc0c0, 4, 10, 0.3, true); BL(3, 21, 26, 0xff9090, 3, 10, 0.7, true);
addBulb(71, LH + 2.75, 26, 0xa0c8ff, 5, 10, 0.2, true);   // kulübe
addBulb(40, LH + 4.5, 64, 0xffe0a0, 9, 18, 0.1, true);   // ana kapı projektörü
let lightRefresh = 0;
function updateLights(dt) {
  for (const b of bulbs) {
    b.t += dt;
    const on = !b.needPower || power.on;
    let k = on ? 1 : 0;
    if (b.dead > 0) { b.dead -= dt; k = 0; }
    else if (on && b.flicker && Math.sin(b.t * 7.3) + Math.sin(b.t * 13.1) > 2 - b.flicker) k = Math.random() < 0.5 ? 0.15 : 0.6;
    b.k = k; b.b.material = k > 0.1 ? mat.bulb : mat.black;
  }
  lightRefresh -= dt;
  if (lightRefresh <= 0) {
    lightRefresh = 0.35;
    const p = camera.position;
    const ranked = bulbs.filter(b => b.k > 0 || b.flicker).map(b => ({ b, d: b.pos.distanceTo(p) + Math.abs(b.pos.y - p.y) * 3 })).sort((a, c) => a.d - c.d);
    lightPool.forEach((l, i) => { l.userData.b = ranked[i] ? ranked[i].b : null; if (l.userData.b) { l.position.copy(l.userData.b.pos); l.color.set(l.userData.b.color); l.distance = l.userData.b.dist; } });
  }
  for (const l of lightPool) { const b = l.userData.b; l.intensity = b ? b.base * b.k : 0; }
}

// =================== KAPILAR ===================
const doors = [];
const doorGrid = Array.from({ length: LEVELS }, () => new Array(W * D).fill(null));
const doorAt = (L, x, z) => (L < 0 || L >= LEVELS || x < 0 || z < 0 || x >= W || z >= D) ? null : doorGrid[L][z * W + x];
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
const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
function makeDoor(L, cx, cz, type) {
  const alongX = SOLID.has(cellAt(L, cx - 1, cz)) && SOLID.has(cellAt(L, cx + 1, cz));
  const d = { kind: 'door', L, cx, cz, type, alongX, open: false, unlocked: type === 'D', screws: 0, progress: 0, screwParts: null };
  if (type === 'S' || type === 'C') d.screws = 4;
  const y = L * LH, pw = CELL - 0.08;
  const pivot = new THREE.Group(), panel = new THREE.Group(); pivot.add(panel);
  if (type === 'C') {
    panel.add(box(pw, 0.08, 0.08, mat.iron, pw / 2, 0.06, 0)); panel.add(box(pw, 0.08, 0.08, mat.iron, pw / 2, 2.55, 0));
    panel.add(box(pw, 0.06, 0.06, mat.iron, pw / 2, 1.3, 0));
    for (let i = 0; i < 9; i++) panel.add(cyl(0.025, 0.025, 2.5, mat.iron, 0.1 + i * (pw - 0.2) / 8, 1.3, 0, 6));
    panel.add(box(pw, 2.6, 0.1, hitMat, pw / 2, 1.3, 0));
  } else {
    panel.add(box(pw, 2.6, 0.08, type === 'K' ? M({ color: 0x2a1810 }) : mat.door, pw / 2, 1.3, 0));
    const knob = cyl(0.04, 0.04, 0.22, mat.brass, pw - 0.18, 1.0, 0, 8); knob.rotation.x = Math.PI / 2; panel.add(knob);
  }
  if (type === 'R' || type === 'B' || type === 'K') {
    const m = type === 'R' ? mat.red : type === 'B' ? mat.blue : mat.gold;
    panel.add(box(pw - 0.1, 0.12, 0.1, m, pw / 2, 2.2, 0));
    panel.add(box(0.18, 0.22, 0.14, m, pw - 0.2, 1.25, 0));
    const sh = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 12, Math.PI), mat.metal); sh.position.set(pw - 0.2, 1.38, 0); panel.add(sh);
  }
  if (d.screws) d.screwParts = screwPlate(panel, type === 'C' ? pw - 0.3 : pw - 0.45, 1.2);
  if (d.alongX) { pivot.position.set(cx * CELL + 0.04, y, cz * CELL + CELL / 2); d.closedAng = 0; d.openAng = -Math.PI / 2; }
  else { pivot.position.set(cx * CELL + CELL / 2, y, cz * CELL + 0.04); d.closedAng = -Math.PI / 2; d.openAng = 0; }
  d.ang = d.closedAng; pivot.rotation.y = d.ang; d.pivot = pivot;
  world.add(pivot);
  const lint = box(CELL, LH - 2.62, CELL, isOutside(cx, cz) ? mat.brick : WALL_MAT[L], cx * CELL + CELL / 2, y + 2.62 + (LH - 2.62) / 2, cz * CELL + CELL / 2);
  world.add(lint); occluders.push(lint);
  tagRef(pivot, d); interactables.push(pivot);
  doors.push(d); doorGrid[L][cz * W + cx] = d;
  return d;
}
for (let L = 0; L < LEVELS; L++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if ('DRBSCK'.includes(MAPS[L][z][x])) makeDoor(L, x, z, MAPS[L][z][x]);
function doorSlab(d) {
  const x0 = d.cx * CELL, z0 = d.cz * CELL;
  return d.alongX ? [x0, z0 + CELL / 2 - 0.07, x0 + CELL, z0 + CELL / 2 + 0.07] : [x0 + CELL / 2 - 0.07, z0, x0 + CELL / 2 + 0.07, z0 + CELL];
}
const enemyCanUse = d => d.unlocked || d.type === 'D' || d.type === 'K';
const cellDoor = doors.find(d => d.type === 'C');

// =================== MOBİLYA ===================
const furn = [];
const furnGrid = Array.from({ length: LEVELS }, () => new Map());
const hideSpots = [];
function addFurn(L, kind, x, z, w, d, h, opt = {}) {
  const g = new THREE.Group(); g.position.set(x, L * LH, z);
  const wood = mat.darkWood;
  let solid = kind !== 'carpet';
  switch (kind) {
    case 'bed': {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.07, 0.4, 0.07, wood, sx * (w / 2 - 0.04), 0.2, sz * (d / 2 - 0.04)));
      for (const sx of [-1, 1]) g.add(box(0.05, 0.13, d, wood, sx * (w / 2 - 0.03), 0.4, 0));
      g.add(box(w, 0.13, 0.05, wood, 0, 0.4, d / 2 - 0.03));
      g.add(box(w - 0.08, 0.17, d - 0.1, mat.cloth, 0, 0.55, 0.03));
      g.add(box(w * 0.6, 0.1, 0.35, mat.white, 0, 0.68, -d / 2 + 0.3));
      g.add(box(w, 1.1, 0.08, wood, 0, 0.55, -d / 2));
      g.add(box(0.02, 0.3, d * 0.8, M({ color: 0x4a3a30 }), -w / 2 - 0.01, 0.48, 0.1));
      g.add(box(w * 0.5, 0.005, d * 0.3, M({ color: 0x4a0606 }), 0.1, 0.64, 0.2)); // yatakta kan lekesi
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
      const [fx, fz] = opt.face, fw = fx ? d : w;
      g.add(box(fx ? 0.02 : 0.03, h - 0.2, fx ? 0.03 : 0.02, mat.black, fx * (w / 2 + 0.005), h / 2, fz * (d / 2 + 0.005)));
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
      break;
    }
    case 'sofa': {
      g.add(box(w, 0.45, d, mat.fabric, 0, 0.25, 0)); g.add(box(w, 0.55, 0.25, mat.fabric, 0, 0.7, -d / 2 + 0.12));
      for (const s of [-1, 1]) g.add(box(0.22, 0.6, d, mat.fabric, s * (w / 2 - 0.11), 0.35, 0));
      break;
    }
    case 'counter': {
      g.add(box(w, h - 0.05, d, mat.midWood, 0, (h - 0.05) / 2, 0)); g.add(box(w + 0.04, 0.05, d + 0.04, mat.white, 0, h - 0.02, 0));
      g.add(box(w * 0.6, 0.05, 0.6, mat.metal, 0, h + 0.005, 1.4));
      const knife = box(0.03, 0.01, 0.3, mat.metal, 0.1, h + 0.01, -1.2); knife.rotation.y = 0.5; g.add(knife);
      break;
    }
    case 'fridge': g.add(box(w, h, d, mat.white, 0, h / 2, 0)); g.add(box(0.04, 0.5, 0.04, mat.metal, -w / 2 + 0.15, h * 0.65, d / 2 + 0.03)); break;
    case 'tub': g.add(box(w, h, d, mat.white, 0, h / 2, 0)); g.add(box(w - 0.15, 0.04, d - 0.15, M({ color: 0x3a0806 }), 0, h - 0.01, 0)); break;
    case 'kennel': {
      g.add(box(w, h * 0.7, d, mat.midWood, 0, h * 0.35, 0));
      const r1 = box(w * 0.75, 0.06, d + 0.1, mat.rust, -w * 0.25, h * 0.85, 0); r1.rotation.z = 0.6; g.add(r1);
      const r2 = box(w * 0.75, 0.06, d + 0.1, mat.rust, w * 0.25, h * 0.85, 0); r2.rotation.z = -0.6; g.add(r2);
      g.add(box(0.5, 0.45, 0.02, mat.black, 0, 0.25, d / 2 + 0.01));
      for (let i = 0; i < 4; i++) g.add(box(0.05, 0.05, 0.3, mat.white, (Math.random() - 0.5) * 1.5, 0.03, d / 2 + 0.6 + Math.random())); // kemikler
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
    case 'chains': {
      for (let i = 0; i < 2; i++) { const c = cyl(0.015, 0.015, h, mat.iron, i * 0.25 - 0.12, LH - h / 2, 0, 5); g.add(c); g.add(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 10), mat.iron).translateX(i * 0.25 - 0.12).translateY(LH - h - 0.05)); }
      solid = false; break;
    }
    case 'mannequin': {
      const pale = M({ color: 0xb8aa98 });
      g.add(cyl(0.02, 0.02, 1.0, mat.iron, 0, 0.5, 0, 6)); g.add(cyl(0.2, 0.2, 0.03, mat.iron, 0, 0.015, 0, 10));
      g.add(box(0.36, 0.6, 0.2, pale, 0, 1.25, 0)); g.add(box(0.3, 0.25, 0.18, pale, 0, 0.88, 0));
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), pale); hd.position.set(0, 1.72, 0); hd.rotation.z = 0.5; g.add(hd);
      g.add(box(0.12, 0.02, 0.01, mat.black, 0, 1.72, 0.105)); // dikili göz bandı
      g.add(box(0.36, 0.25, 0.21, M({ color: 0x3a0a0a }), 0, 1.1, 0)); // kanlı önlük
      break;
    }
    case 'doll': {
      const c = M({ color: 0x6a2a3a }), s = M({ color: 0xd8c8b8 });
      g.add(box(0.16, 0.22, 0.1, c, 0, 0.11, 0)); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), s); hd.position.y = 0.3; g.add(hd);
      for (const k of [-1, 1]) g.add(new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), mat.black).translateX(k * 0.03).translateY(0.31).translateZ(0.08));
      g.add(box(0.05, 0.005, 0.005, M({ color: 0x6a0000 }), 0, 0.26, 0.085));
      g.rotation.y = Math.random() * 6.28; solid = false; break;
    }
    case 'generator': {
      g.add(box(w, h * 0.7, d, M({ color: 0x8a6a10 }), 0, h * 0.35, 0));
      g.add(box(w + 0.1, 0.06, d + 0.1, mat.iron, 0, h * 0.72, 0)); for (const s of [-1, 1]) g.add(box(0.06, h, d + 0.1, mat.iron, s * (w / 2 + 0.03), h / 2, 0));
      g.add(cyl(0.12, 0.12, 0.3, mat.black, -w / 4, h * 0.8, 0, 10)); g.add(box(0.3, 0.2, 0.2, mat.red, w / 4, h * 0.82, 0));
      power.genLed = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2010 })); power.genLed.position.set(w / 4, h * 0.95, 0.12); g.add(power.genLed);
      tagRef(g, power.gen); interactables.push(g); break;
    }
    case 'well': {
      g.add(cyl(w / 2, w / 2, h, mat.stone, 0, h / 2, 0, 16));
      const water = new THREE.Mesh(new THREE.CircleGeometry(w / 2 - 0.1, 16), mat.black); water.rotation.x = -Math.PI / 2; water.position.y = h - 0.05; g.add(water);
      for (const s of [-1, 1]) g.add(box(0.08, 1.4, 0.08, mat.bark, s * w / 2, h + 0.7, 0));
      g.add(box(w + 0.2, 0.08, 0.08, mat.bark, 0, h + 1.4, 0)); g.add(cyl(0.01, 0.01, 1.2, mat.cloth, 0, h + 0.8, 0, 4));
      break;
    }
    case 'grave': {
      const stone = box(0.7, 1.0, 0.18, mat.stone, 0, 0.5, -0.9); stone.rotation.z = (Math.random() - 0.5) * 0.25; stone.rotation.x = (Math.random() - 0.5) * 0.2; g.add(stone);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.18, 12, 1, false, 0, Math.PI), mat.stone); top.rotation.set(Math.PI / 2, 0, Math.PI / 2); top.position.set(0, 1.0, -0.9); stone.add(top.translateY(-1).translateZ(0.9));
      const mound = box(0.9, 0.25, 1.7, mat.dirt, 0, 0.1, 0.1); mound.rotation.x = (Math.random() - 0.5) * 0.1; g.add(mound);
      if (opt.open) { mound.visible = false; const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.7), mat.black); hole.rotation.x = -Math.PI / 2; hole.position.set(0, 0.01, 0.1); g.add(hole); }
      if (Math.random() < 0.5) { const cr = box(0.06, 0.7, 0.06, mat.bark, 0.5, 0.35, 0.8); cr.rotation.z = 0.3; g.add(cr); }
      solid = false;
      furn.push({ L, kind, x0: x - 0.35, z0: z - 1.0, x1: x + 0.35, z1: z - 0.8, solid: true });
      break;
    }
  }
  world.add(g);
  const f = { L, kind, x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, solid };
  furn.push(f);
  return g;
}
// Elektrik
const power = { fuse: false, gen: { kind: 'gen', fuel: false, on: false }, get on() { return this.fuse && this.gen.on; } };
for (const [L, kind, x, z, w, d, h, opt = {}] of FURNITURE) {
  const wx = opt.out ? x : x + OXM, wz = opt.out ? z : z + OZM;
  addFurn(L, kind, wx, wz, w, d, h, opt);
}
GRAVES.forEach(([x, z], i) => addFurn(1, 'grave', x, z, 0.9, 2, 1, { open: i % 5 === 2 }));
for (const f of furn) if (f.solid) {
  for (let cz = Math.floor(f.z0 / CELL); cz <= Math.floor(f.z1 / CELL); cz++)
    for (let cx = Math.floor(f.x0 / CELL); cx <= Math.floor(f.x1 / CELL); cx++) {
      const k = cz * W + cx; if (!furnGrid[f.L].has(k)) furnGrid[f.L].set(k, []); furnGrid[f.L].get(k).push(f);
    }
}
// Sigorta kutusu (bodrum, kazan dairesi kuzey duvarı)
const fuseBox = { kind: 'fuse' };
{
  const g = new THREE.Group(); g.position.set(51, 1.5, 10.08);
  g.add(box(0.5, 0.7, 0.14, M({ color: 0x4a5a4a })));
  g.add(box(0.12, 0.2, 0.05, mat.black, 0, 0, 0.08)); g.add(box(0.3, 0.08, 0.02, M({ color: 0xc8a010 }), 0, 0.25, 0.08));
  fuseBox.fuse = cyl(0.03, 0.03, 0.16, mat.white, 0, 0, 0.1); fuseBox.fuse.visible = false; g.add(fuseBox.fuse);
  fuseBox.led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2010 })); fuseBox.led.position.set(0.18, -0.25, 0.08); g.add(fuseBox.led);
  world.add(g); tagRef(g, fuseBox); interactables.push(g);
}
// Ana kapı şalteri (2. kat)
const breaker = { kind: 'breaker', pulled: false };
{
  const g = new THREE.Group(); g.position.set(54, 3 * LH + 1.5, 10.08);
  g.add(box(0.7, 0.9, 0.16, M({ color: 0x3a3a40 })));
  g.add(box(0.5, 0.1, 0.02, M({ color: 0xc8a010 }), 0, 0.34, 0.09));
  breaker.handle = new THREE.Group(); breaker.handle.position.set(0, 0, 0.1); g.add(breaker.handle);
  breaker.handle.add(box(0.06, 0.35, 0.06, mat.iron, 0, 0.17, 0)); breaker.handle.add(box(0.2, 0.06, 0.08, mat.red, 0, 0.35, 0));
  breaker.handle.rotation.x = 0.5;
  breaker.led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2010 })); breaker.led.position.set(0.25, -0.3, 0.09); g.add(breaker.led);
  world.add(g); tagRef(g, breaker); interactables.push(g);
}
// Ana dış kapı (iki kanatlı demir kapı)
const gate = { kind: 'gate', open: false, t: 0 };
{
  const leaves = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(40 + s * 2, LH, 67); world.add(piv);
    const leaf = new THREE.Group(); piv.add(leaf);
    for (let i = 0; i < 9; i++) leaf.add(cyl(0.03, 0.03, 3.2, mat.iron, -s * (0.1 + i * 0.225), 1.6, 0, 6));
    for (const y of [0.2, 1.6, 3.0]) leaf.add(box(2, 0.08, 0.06, mat.iron, -s * 1, y, 0));
    for (let i = 0; i < 9; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.25, 4), mat.iron); sp.position.set(-s * (0.1 + i * 0.225), 3.3, 0); leaf.add(sp); }
    leaves.push({ piv, s });
  }
  for (const s of [-1, 1]) world.add(box(0.5, 3.8, 0.5, mat.stone, 40 + s * 2.25, LH + 1.9, 67));
  gate.leaves = leaves; tagRef(leaves[0].piv, gate); tagRef(leaves[1].piv, gate);
  interactables.push(leaves[0].piv, leaves[1].piv);
}
// Asansör
const elev = { kind: 'elev', L: 1, y: LH, target: 1, moving: false, gates: [] };
{
  const g = new THREE.Group(); world.add(g); elev.group = g;
  const X = EX * CELL + CELL / 2, Z = EZ * CELL + CELL / 2;
  g.add(box(CELL - 0.06, 0.14, CELL - 0.06, mat.iron, X, -0.07 + 0.001, Z));
  g.add(box(CELL - 0.06, 0.1, CELL - 0.06, mat.iron, X, LH - 0.1, Z));
  for (const s of [-1, 1]) g.add(box(0.05, LH, 0.05, mat.iron, X + s * 0.95, LH / 2, Z - 0.95));
  const panel = new THREE.Group(); panel.position.set(X + 0.6, 1.3, Z - CELL / 2 + 0.08); g.add(panel);
  panel.add(box(0.3, 0.5, 0.04, M({ color: 0x2a2a2e })));
  for (let i = 0; i < 4; i++) panel.add(new THREE.Mesh(new THREE.CircleGeometry(0.035, 10), new THREE.MeshBasicMaterial({ color: 0xc8a050 })).translateY(-0.15 + i * 0.1).translateZ(0.025));
  elev.panel = { kind: 'elevPanel' }; tagRef(panel, elev.panel); interactables.push(panel);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.5), mat.bulb); lamp.position.set(X, LH - 0.17, Z); g.add(lamp); elev.lamp = lamp;
  // her katta kayar ızgara kapı + çağırma düğmesi
  for (let L = 0; L < LEVELS; L++) {
    const gg = new THREE.Group(); gg.position.set(X, L * LH, EZ * CELL + CELL + 0.02); world.add(gg);
    const grate = new THREE.Group(); gg.add(grate);
    for (let i = 0; i < 8; i++) grate.add(box(0.03, 2.5, 0.03, mat.iron, -0.9 + i * 0.257, 1.25, 0));
    for (const y of [0.1, 1.25, 2.45]) grate.add(box(1.9, 0.04, 0.04, mat.iron, 0, y, 0));
    const btn = new THREE.Group(); btn.position.set(X - 1.3, L * LH + 1.3, EZ * CELL + CELL + 0.04); world.add(btn);
    btn.add(box(0.14, 0.24, 0.03, M({ color: 0x2a2a2e })));
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.04, 10), new THREE.MeshBasicMaterial({ color: 0x401010 })); led.position.z = 0.02; btn.add(led);
    const call = { kind: 'elevCall', L, led }; tagRef(btn, call); interactables.push(btn);
    elev.gates.push({ grate, open: 0, call });
    // kat göstergesi
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18), new THREE.MeshBasicMaterial({ map: canvasTex(128, 48, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8a050'; c.font = 'bold 28px Oswald, sans-serif'; c.textAlign = 'center'; c.fillText(['B', 'Z', '1', '2'][L], w / 2, 36); }) }));
    sign.position.set(X, L * LH + 2.75, EZ * CELL + CELL + 0.03); world.add(sign);
  }
}
const elevOpenAt = L => !elev.moving && elev.L === L && power.on;

// Araba
const carM = makeCar(); world.add(carM.group);
const CAR_HOME = { x: 30, z: 52, h: 0 };
const car = { kind: 'car', x: CAR_HOME.x, z: CAR_HOME.z, h: 0, v: 0, aku: false, lastik: false, benzin: false, steer: 0 };
tagRef(carM.group, car); interactables.push(carM.group);
function placeCar() {
  carM.group.position.set(car.x, LH, car.z); carM.group.rotation.y = car.h;
  carM.batt.visible = car.aku; carM.hood.rotation.x = car.aku ? 0 : -0.9;
  carM.wheels[0].visible = car.lastik; carM.jack.visible = !car.lastik;
}

// =================== DAVUTLU KÖYÜ ===================
const VIL = buildVillage({ world, canvasTex, addBulb, LH, moonTint });
tagRef(VIL.fountain.group, VIL.fountain); interactables.push(VIL.fountain.group);
tagRef(VIL.radio.group, VIL.radio); interactables.push(VIL.radio.group);

// Mezarlıktaki mumlar ve muskalı mezar
const candles = [1, 4, 14].map(i => {
  const [gx, gz] = GRAVES[i];
  const g = new THREE.Group(); g.position.set(gx + 0.55, LH, gz - 0.7); world.add(g);
  g.add(cyl(0.04, 0.045, 0.22, mat.white, 0, 0.11, 0, 8));
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), new THREE.MeshBasicMaterial({ color: 0xffb030 })); fl.position.y = 0.26; fl.visible = false; g.add(fl);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 4), hitMat); hit.position.y = 0.15; g.add(hit);
  const b = addBulb(gx + 0.55, LH + 0.3, gz - 0.7, 0xff9040, 0, 6, 0.4); b.b.visible = false;
  const c = { kind: 'candle', lit: false, fl, bulb: b }; tagRef(g, c); interactables.push(g); return c;
});
const muskaGrave = { kind: 'muskaGrave', dug: false, digging: 0 };
{
  const [gx, gz] = GRAVES[9];
  const g = new THREE.Group(); g.position.set(gx, LH, gz); world.add(g);
  const mound = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M({ map: texDirt, emissive: 0x0a0604 })); mound.scale.set(0.8, 0.35, 1.6); mound.position.y = 0.95; g.add(mound);
  const stake = box(0.06, 1.2, 0.06, mat.darkWood, 0.6, 0.6, 1.1); stake.rotation.z = 0.2; g.add(stake);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.2), new THREE.MeshLambertMaterial({ map: canvasTex(128, 48, (c, w, h) => { c.fillStyle = '#c8b890'; c.fillRect(0, 0, w, h); c.fillStyle = '#5a0a08'; c.font = 'bold 26px serif'; c.textAlign = 'center'; c.fillText('DAVUT', w / 2, 34); }), side: THREE.DoubleSide }));
  tag.position.set(0.66, 1.05, 1.13); g.add(tag);
  g.add(cyl(0.035, 0.04, 0.18, mat.red, -0.5, 0.09, 1.0, 8));
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 6), new THREE.MeshBasicMaterial({ color: 0xff3010 })); fl.position.set(-0.5, 0.22, 1.0); g.add(fl);
  addBulb(gx - 0.5, LH + 0.25, gz + 1.0, 0xff3020, 2.5, 6, 0.6);
  muskaGrave.mound = mound; muskaGrave.pos = V3(gx, LH, gz);
  tagRef(g, muskaGrave); interactables.push(g);
}

// Gıcırdayan tahtalar (yerel metre)
const creaky = [[1, 18, 6], [1, 12.8, 14], [1, 24, 24], [0, 20, 16], [1, 30, 16], [0, 30, 30], [2, 20, 20], [2, 30, 10], [3, 20, 8], [3, 30, 30], [2, 8, 30], [3, 9, 18]]
  .map(([L, x, z]) => ({ L, x: x + OXM, z: z + OZM, cd: 0 }))
  .filter(c => !SOLID.has(cellAt(c.L, Math.floor(c.x / CELL), Math.floor(c.z / CELL))));
creaky.forEach(c => world.add(box(1.1, 0.012, 0.5, M({ color: 0x241810 }), c.x, c.L * LH + 0.006, c.z)));

// =================== EŞYALAR ===================
const ITEM = {
  tornavida: { name: 'Tornavida', desc: 'Vidalı kapıları söker. Çantada olması yeter: kapıya bakıp Etkileşim\'e basılı tut.' },
  silah: { name: 'Tabanca', desc: 'Düşmanları bir süre bayıltır. Mermi gerekir (en fazla 25).' },
  kirmizi_anahtar: { name: 'Kırmızı Anahtar', desc: 'Kırmızı işaretli kapıyı açar. Çantada olması yeter.' },
  mavi_anahtar: { name: 'Mavi Anahtar', desc: 'Mavi işaretli kapıyı açar. Çantada olması yeter.' },
  ev_anahtari: { name: 'Ev Anahtarı', desc: 'Evin ön kapısını (altın işaretli) açar.' },
  sigorta: { name: 'Sigorta', desc: 'Bodrumdaki sigorta kutusuna tak.' },
  benzin: { name: 'Benzin Bidonu', desc: 'Jeneratöre ya da arabaya doldur.' },
  aku: { name: 'Akü', desc: 'Arabanın aküsü. Arabaya tak.' },
  lastik: { name: 'Yedek Lastik', desc: 'Arabanın eksik tekerleği.' },
  araba_anahtari: { name: 'Araba Anahtarı', desc: 'Arabayı çalıştırır.' },
  ilk_yardim: { name: 'İlk Yardım', desc: '+50 can. Seçince hemen kullanılır.' },
  mermi: { name: 'Mermi kutusu', desc: '3 mermi.' },
  ak47: { name: 'AK-47', desc: 'Otomatik tüfek. Ateş tuşunu basılı tut. Güçlü, gürültülü.' },
  m416: { name: 'M416', desc: 'Otomatik tüfek. Hızlı ve isabetli.' },
  kurek: { name: 'Kürek', desc: 'Mezarcının küreği. "DAVUT" yazan taze mezarı kazar.' },
  muska: { name: 'Muska', desc: 'Üçgen, kanlı bir muska. Davutlu hayaletleri sana dokunamaz.' },
  kibrit: { name: 'Kibrit', desc: 'Mezarlıktaki mumları yakar. Çantada olması yeter.' },
  gunluk: { name: 'Bekçinin Günlüğü', desc: 'Davutlu\'nun sırrı yazıyor.' },
  foto: { name: 'Fotoğraf Parçası', desc: 'Yırtık bir fotoğraf.' },
  drone: { name: 'Keşif Drone\'u', desc: 'Eline al, UÇUR\'a bas (U). Evi ve köyü havadan keşfet. Pil 150 sn.' },
};
// Ek eşya noktaları (dünya metresi, L1 için y = LH + yükseklik)
const XSPOTS = {
  kibrit: [[1, 8.4, 0.81, 15.6], [2, 24.4, 0.81, 25.7], [0, 7.3, 0.81, 27.7]],
  gunluk: [[2, 36.3, 0.81, 24.2], [1, 36.5, 0.81, 4.0]],
  foto: [[1, 22.0, 0.04, 6.0], [3, 22.3, 0.81, 14.2], [1, 18.0, 0.86, 3.0], [2, 4.0, 0.52, 4.6], [0, 3.2, 0.52, 4.4], [3, 40.0, 1.61, 3.0]],
  kurek: [[1, 72.0, 0.01, 25.5, true], [1, 9.5, 0.01, 30.0, true], [1, 50.0, 0.01, 50.5, true]],
};
const GUNS = {
  silah: { rate: 0.55, auto: false, stun: 25, spread: 0.008, snd: 'gunshot', kick: 1, climb: 0.02, noise: 50 },
  ak47: { rate: 0.11, auto: true, stun: 30, spread: 0.03, snd: 'ak47', kick: 0.75, climb: 0.012, noise: 60 },
  m416: { rate: 0.085, auto: true, stun: 30, spread: 0.016, snd: 'm416', kick: 0.45, climb: 0.006, noise: 55 },
};
const items = [];
function spawnItem(type, x, y, z, extra = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  g.add(itemMesh(type));
  const hit = new THREE.Mesh(new THREE.SphereGeometry(type === 'lastik' || type === 'benzin' || type === 'aku' ? 0.35 : 0.2, 8, 6), hitMat); hit.position.y = 0.1; g.add(hit);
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
const spotPos = ([L, x, y, z, out]) => [out ? x : x + OXM, L * LH + y, out ? z : z + OZM];
function placeItems() {
  for (const it of [...items]) removeItem(it);
  for (const type of ['tornavida', 'kirmizi_anahtar', 'mavi_anahtar', 'silah', 'ev_anahtari', 'sigorta', 'aku', 'lastik', 'araba_anahtari']) {
    const [x, y, z] = spotPos(pick(SPOTS[type])); spawnItem(type, x, y, z, { underBed: type === 'silah' });
  }
  shuffle([...SPOTS.benzin]).slice(0, 2).forEach(s => { const [x, y, z] = spotPos(s); spawnItem('benzin', x, y, z); });
  shuffle([...SPOTS.ilk_yardim]).slice(0, 4).forEach(s => { const [x, y, z] = spotPos(s); spawnItem('ilk_yardim', x, y, z); });
  shuffle([...SPOTS.mermi]).slice(0, 13).forEach(s => { const [x, y, z] = spotPos(s); spawnItem('mermi', x, y, z, { count: 3 }); });
  for (const t of ['kibrit', 'gunluk']) { const [x, y, z] = spotPos(pick(XSPOTS[t])); spawnItem(t, x, y, z); }
  shuffle([...XSPOTS.foto]).slice(0, 3).forEach(s => { const [x, y, z] = spotPos(s); spawnItem('foto', x, y, z); });
}
// İkinci kaçış: arabanın parçaları yeniden sökülüp evin başka yerlerine saklandı
function placeRound2Items() {
  for (const it of [...items]) if (['aku', 'lastik', 'benzin', 'araba_anahtari', 'kurek', 'muska'].includes(it.type)) removeItem(it);
  for (const type of ['aku', 'lastik', 'araba_anahtari']) { const opts = SPOTS[type]; const [x, y, z] = spotPos(opts[(Math.floor(Math.random() * opts.length))]); spawnItem(type, x, y, z); }
  { const [x, y, z] = spotPos(pick(SPOTS.benzin)); spawnItem('benzin', x, y, z); }
  { const [x, y, z] = spotPos(pick(XSPOTS.kurek)); spawnItem('kurek', x, y, z); }
  if (!hasItem('tornavida') && !items.some(i => i.type === 'tornavida')) { const [x, y, z] = spotPos(SPOTS.tornavida[0]); spawnItem('tornavida', x, y, z); }
  shuffle([...SPOTS.mermi]).slice(0, 6).forEach(s => { const [x, y, z] = spotPos(s); spawnItem('mermi', x, y, z, { count: 3 }); });
  shuffle([...SPOTS.ilk_yardim]).slice(0, 2).forEach(s => { const [x, y, z] = spotPos(s); spawnItem('ilk_yardim', x, y, z); });
}

// =================== YOL BULMA ===================
const NODES = W * D * LEVELS;
function canonL(L, x, z) { if (MAPS[L][z][x] === '=') { const s = stairCell(x, z); if (s) return s.L; } return L; }
const nodeId = (L, x, z) => canonL(L, x, z) * W * D + z * W + x;
const blockedCell = Array.from({ length: LEVELS }, () => new Uint8Array(W * D));
for (let L = 0; L < LEVELS; L++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
  const list = furnGrid[L].get(z * W + x); if (!list) continue;
  const px = x * CELL + CELL / 2, pz = z * CELL + CELL / 2;
  if (list.some(f => px > f.x0 - 0.15 && px < f.x1 + 0.15 && pz > f.z0 - 0.15 && pz < f.z1 + 0.15)) blockedCell[L][z * W + x] = 1;
}
function passable(L, x, z, a) {
  const c = cellAt(L, x, z);
  if (SOLID.has(c) || c === 'E') return false;
  if (blockedCell[L][z * W + x]) return false;
  const d = doorAt(L, x, z); if (d && !enemyCanUse(d)) return false;
  if (c === '=') { const s = stairCell(x, z); return !!s && a.zone(s.L, x, z) && a.zone(s.L + 1, x, z); }
  return a.zone(L, x, z);
}
function nodeNeighbors(id, a, out) {
  out.length = 0;
  const L = Math.floor(id / (W * D)), r = id % (W * D), x = r % W, z = Math.floor(r / W);
  const levels = MAPS[L][z][x] === '=' ? [L, L + 1] : [L];
  for (const LL of levels) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, nz = z + dz;
    if (passable(LL, nx, nz, a)) out.push(nodeId(LL, nx, nz));
  }
}
const prev = new Int32Array(NODES), seen = new Uint8Array(NODES), queue = new Int32Array(NODES);
function bfs(start, goal, a) {
  if (start === goal) return [];
  seen.fill(0); let h = 0, t = 0; queue[t++] = start; seen[start] = 1; prev[start] = -1;
  const nb = [];
  while (h < t) {
    const n = queue[h++]; if (n === goal) break;
    nodeNeighbors(n, a, nb);
    for (const m of nb) if (!seen[m]) { seen[m] = 1; prev[m] = n; queue[t++] = m; }
  }
  if (!seen[goal]) return null;
  const path = []; for (let n = goal; n !== start; n = prev[n]) path.push(n);
  return path.reverse();
}
function nodeOfPos(x, y, z) { return nodeId(levelOf(y), clamp(Math.floor(x / CELL), 0, W - 1), clamp(Math.floor(z / CELL), 0, D - 1)); }
function nodePos(id) {
  const L = Math.floor(id / (W * D)), r = id % (W * D), x = r % W, z = Math.floor(r / W);
  const wx = x * CELL + CELL / 2, wz = z * CELL + CELL / 2, s = MAPS[L][z][x] === '=' ? stairCell(x, z) : null;
  return { x: wx, z: wz, L, cx: x, cz: z, y: s ? stairY(s, wz) : L * LH };
}
function goalNode(x, y, z, a, R = 3) {
  const L = levelOf(y), cx = clamp(Math.floor(x / CELL), 0, W - 1), cz = clamp(Math.floor(z / CELL), 0, D - 1);
  let best = null, bd = 1e9;
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    const nx = cx + dx, nz = cz + dz; if (!passable(L, nx, nz, a)) continue;
    const dd = Math.hypot(nx * CELL + 1 - x, nz * CELL + 1 - z); if (dd < bd) { bd = dd; best = nodeId(L, nx, nz); }
  }
  return best;
}
function setPath(a, x, y, z, far = false) {
  const s = nodeOfPos(a.pos.x, a.y, a.pos.z);
  let g = goalNode(x, y, z, a);
  if (g == null && far) g = goalNode(x, a.y, z, a, 8); // ulaşamıyorsa kendi katında en yakın noktaya gider
  if (g == null) { a.path = []; return false; }
  const p = bfs(s, g, a); a.path = p || []; return !!p;
}

// =================== ÇARPIŞMA ===================
function pushOut(p, r, x0, z0, x1, z1) {
  const qx = clamp(p.x, x0, x1), qz = clamp(p.z, z0, z1);
  const dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return false;
  if (d2 > 1e-9) { const d = Math.sqrt(d2); p.x = qx + dx / d * r; p.z = qz + dz / d * r; }
  else {
    const l = p.x - x0, rr = x1 - p.x, t = p.z - z0, b = z1 - p.z, m = Math.min(l, rr, t, b);
    if (m === l) p.x = x0 - r; else if (m === rr) p.x = x1 + r; else if (m === t) p.z = z0 - r; else p.z = z1 + r;
  }
  return true;
}
function collide(p, r, L, withFurn = true) {
  let hit = false;
  for (let it = 0; it < 2; it++) {
    const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL), rr = Math.ceil(r / CELL);
    for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) {
      const X = cx + dx, Z = cz + dz;
      if (Z >= D) continue; // köy tarafı: köyün kendi çarpışması
      const c = cellAt(L, X, Z);
      if (c === 't') hit = pushOut(p, r, X * CELL + 0.6, Z * CELL + 0.6, X * CELL + 1.4, Z * CELL + 1.4) || hit;
      else if (c === 'G') { if (!gate.open) hit = pushOut(p, r, X * CELL, Z * CELL + 0.8, X * CELL + CELL, Z * CELL + 1.2) || hit; }
      else if (SOLID.has(c)) hit = pushOut(p, r, X * CELL, Z * CELL, X * CELL + CELL, Z * CELL + CELL) || hit;
      else if (c === 'E' && !elevOpenAt(L)) hit = pushOut(p, r, X * CELL, Z * CELL + CELL - 0.07, X * CELL + CELL, Z * CELL + CELL + 0.07) || hit;
      const d = doorAt(L, X, Z);
      if (d && !d.open) { const s = doorSlab(d); hit = pushOut(p, r, s[0], s[1], s[2], s[3]) || hit; }
      if (withFurn) { const fl = furnGrid[L].get(Z * W + X); if (fl) for (const f of fl) hit = pushOut(p, r, f.x0, f.z0, f.x1, f.z1) || hit; }
    }
  }
  if (L === 1 && p.z > VZ0 - 4) hit = VIL.collide(p, r) || hit;
  return hit;
}
// Bir nokta katı mı? (3. şahıs kamera ve drone için). L0: bakan kişinin katı
function solidPoint(x, y, z, L0) {
  if (z >= D * CELL) return y < LH + 0.1 || VIL.solidAt(x, y, z);
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  if (cx < 0 || cx >= W || cz < 0) return true;
  if (isOutside(cx, cz)) {
    const c = cellAt(1, cx, cz);
    if (y < LH + 0.1) return true;
    if (c === '%') return y < LH + 1.9;
    if (c === 'G') return !gate.open && y < LH + 3.5;
    if (c === 't') return y < LH + 6;
    return SOLID.has(c) && y < LH + 3.4;
  }
  const L = Math.floor((y + 0.01) / LH);
  if (L < 0 || L >= LEVELS || (L0 !== undefined && L !== L0)) return true;
  const c = cellAt(L, cx, cz); if (SOLID.has(c)) return true;
  if (y - L * LH < 0.08 && c !== '=' && c !== 'E') return true;
  const d = doorAt(L, cx, cz);
  if (d && !d.open) { const s = doorSlab(d); if (x > s[0] - 0.08 && x < s[2] + 0.08 && z > s[1] - 0.08 && z < s[3] + 0.08) return true; }
  return false;
}

// =================== GÖRÜŞ HATTI ===================
function losClear(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const dist = Math.hypot(dx, dy, dz), n = Math.ceil(dist / 0.25);
  let prevL = clamp(Math.floor((a.y + 0.01) / LH), 0, LEVELS - 1);
  for (let i = 1; i < n; i++) {
    const t = i / n, x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t;
    const L = clamp(Math.floor((y + 0.01) / LH), 0, LEVELS - 1), cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    const c = cellAt(L, cx, cz);
    if (c !== '%' && SOLID.has(c) && !(c === 'G' && gate.open)) return false;
    if (L !== prevL && c !== '=' && c !== 'E' && cellAt(L - 1, cx, cz) !== '=' && !(c === 'o' || cellAt(Math.min(L, prevL), cx, cz) === 'o')) return false;
    prevL = L;
    const d = doorAt(L, cx, cz);
    if (d && !d.open) { const s = doorSlab(d); if (x > s[0] - 0.12 && x < s[2] + 0.12 && z > s[1] - 0.12 && z < s[3] + 0.12) return false; }
  }
  return true;
}

// =================== OYUNCU & DURUM ===================
const player = { pos: new THREE.Vector3(), y: 0, crouch: false, hidden: null, hideSeen: false, stepT: 0, bob: 0, eye: 1.6, hp: 100, maxHp: 100, hurtT: 99, inCar: false, lastHitBy: null };
let yaw = 0, pitch = 0;
let state = 'menu'; // menu | play | paused | bag | elev | missions | caught | end | shop
let day = 1, maxDays = 5, gameTime = 0, caughtT = 0;
let inv = [], selected = -1, ammo = 0, invSize = 10, fotos = 0, hagKills = 0;
const MAX_AMMO = 25;
let diff = save.difficulty || 'normal';
let goldThisRun = 0;
const DIFF = { kolay: { spd: 0.82, sight: 0.75, ghost: 1.4, dmg: 0.7 }, normal: { spd: 1, sight: 1, ghost: 1, dmg: 1 }, zor: { spd: 1.15, sight: 1.25, ghost: 0.7, dmg: 1.3 } };
const SPAWN = new THREE.Vector3(23, 0, 14);
const BROADCAST_EVERY = 300; // saniye: konum tüm eve duyurulur
let broadcastT = BROADCAST_EVERY;

// =================== SES / GÜRÜLTÜ ===================
function spatial(p, maxD = 26) {
  const dx = p.x - camera.position.x, dz = p.z - camera.position.z, dy = (p.y ?? camera.position.y) - camera.position.y;
  const d = Math.hypot(dx, dz, dy * 1.4);
  const lvl = Math.abs(dy) > 2 ? 0.45 : 1;
  const vol = Math.pow(Math.max(0, 1 - d / maxD), 1.6) * lvl;
  const pan = d > 0.01 ? (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d : 0;
  return { vol, pan };
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Bir ses çıktığında yarıçap içindeki tüm karakterler sesin geldiği yere koşar (silah sesi ~50-60 m).
function makeNoise(pos, radius) {
  if (state !== 'play') return;
  const pl = levelOf(pos.y ?? 0);
  for (const a of agents) {
    if (a.stun > 0 || !a.active) continue;
    const dl = Math.abs(pl - levelOf(a.y));
    const d = Math.hypot(pos.x - a.pos.x, pos.z - a.pos.z) * (1 + dl * 0.6);
    if (d < radius && a.state !== 'chase') {
      if (setPath(a, pos.x, pos.y ?? 0, pos.z, radius >= 30)) {
        a.state = 'investigate'; a.investigateT = 5;
        if (a.growlCd <= 0) { a.growlCd = 6; agentSound(a, 'hear'); agentSay(a, 'hear'); }
      }
    }
  }
  for (const w of wisps) if (w.active && Math.hypot(pos.x - w.pos.x, pos.z - w.pos.z) < radius) w.target.set(pos.x, (pos.y ?? LH) + 1, pos.z);
}

// =================== SESLENDİRME ===================
const LINES = {
  warden: { spot: ['Seni görüyorum!', 'Buradasın demek!', 'Kaçamazsın!', 'Hücrene dönme vakti!'], hear: ['Kim var orada?', 'Bir ses duydum…', 'Neredesin?', 'Saklanma benden…'], idle: ['Bu ev benim…', 'Kimse kaçamaz…', 'Sessizlik…', 'Kapılar kilitli…'], caught: ['Yakaladım seni!', 'Seni buldum!'], wake: ['Bunu ödeyeceksin!', 'Seni parçalayacağım!'], voice: { pitch: 0.01, rate: 0.62 } },
  daughter: { spot: ['Benimle oyna!', 'Buldum seni!', 'Saklambaç bitti!', 'Gözlerini istiyorum!'], hear: ['Kim var orada?', 'Babacığım, biri var…', 'Gel buraya…'], idle: ['Bebeğim nerede?', 'Kimse benimle oynamıyor…', 'Lalala…', 'Sessiz ol… babam uyuyor…'], caught: ['Artık benimsin!', 'Seni de dikeceğim!'], wake: ['Canım acıdı!', 'Babama söyleyeceğim!'], voice: { pitch: 1.9, rate: 0.72 } },
  digger: { spot: ['Bir çukur daha!', 'Sana yer kazdım!', 'Toprak seni bekliyor!'], hear: ['Toprak konuşuyor…', 'Kim o?', 'Mezarlar uyanık…'], idle: ['Derin… daha derin…', 'Kimse bulamaz…', 'Bir, iki, üç kürek…'], caught: ['Toprağa!', 'Gömüldün!'], wake: ['Kalkarım ben…'], voice: { pitch: 0.25, rate: 0.5 } },
};
const GLINES = ['Bana bak…', 'Benimle oyna…', 'Burada yalnızım…', 'Neden kaçıyorsun?', 'Arkanda…'];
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
const headPos = a => V(a.pos.x, a.y + a.height * 0.85, a.pos.z);
function agentSay(a, kind, force = false) {
  const L = LINES[a.id]; if (!L) return;
  if (voiceCd > 0 && !force) return;
  const sp = spatial(headPos(a), 30);
  if (!force && sp.vol < 0.06) return;
  say(pick(L[kind]), { pitch: L.voice.pitch, rate: kind === 'spot' || kind === 'caught' ? L.voice.rate * 1.3 : L.voice.rate, vol: force ? 1 : 0.35 + sp.vol * 0.65 });
  voiceCd = 6 + Math.random() * 5;
}
function agentSound(a, kind) {
  const sp = spatial(headPos(a), 34);
  if (a.id === 'dog') { if (kind === 'spot' || kind === 'hear') sfx.bark(sp); else sfx.dogGrowl(sp); return; }
  if (a.id === 'daughter') { if (kind === 'spot') { sfx.laugh(sp); sfx.stinger(); } else if (kind === 'hear') sfx.giggle(sp); else sfx.scissors(sp); return; }
  if (a.id === 'digger') { if (kind === 'spot') { sfx.roar({ ...sp, vol: sp.vol * 0.8 }); sfx.stinger(); } else sfx.growl(sp); return; }
  if (kind === 'spot') { sfx.roar(sp); sfx.stinger(); } else sfx.growl(sp);
}

// =================== KARAKTERLER ===================
const AGENT_DEFS = [
  { id: 'warden', name: 'Bekçi', make: makeWarden, spawn: [39, LH, 28], zone: (L) => L <= 2, spd: [1.5, 2.3, 3.25], sight: 15, fov: 0.42, dmg: 25, atkCd: 1.4, reach: 1.3, height: 2.35, stunT: 25, gun: true },
  { id: 'daughter', name: 'Bekçinin Kızı', make: makeDaughter, spawn: [39, 3 * LH, 24], zone: (L) => L === 3, spd: [1.1, 2.3, 3.6], sight: 13, fov: 0.35, dmg: 20, atkCd: 1.0, reach: 1.2, height: 1.7, stunT: 20 },
  { id: 'dog', name: 'Karabaş', make: makeDog, spawn: [46, LH, 48], zone: (L) => L === 1, spd: [1.8, 3.0, 4.7], sight: 11, fov: 0.1, dmg: 10, atkCd: 0.9, reach: 1.0, height: 0.9, stunT: 45 },
  { id: 'digger', name: 'Mezarcı', make: makeGravedigger, spawn: [6, LH, 44], zone: (L, x, z) => L === 1 && isOutside(x, z), spd: [1.2, 2.2, 3.1], sight: 14, fov: 0.4, dmg: 30, atkCd: 1.6, reach: 1.5, height: 2.3, stunT: 25 },
];
const agents = AGENT_DEFS.map(def => {
  const model = def.make(); scene.add(model.group);
  const a = { ...def, model, active: true, pos: V(0, 0, 0), y: 0, yaw: 0, state: 'patrol', path: [], stun: 0, wait: 0, wait2: 0, repath: 0, lastSeen: -99, lastKnown: V(0, 0, 0), investigateT: 0, stepT: 0, anim: 0, atkT: 0, atkAnim: 0, growlCd: 0, breathT: 3, aimT: 0, shotCd: 3, flashT: 0, speedMul: 1 };
  a.nodes = [];
  for (let L = 0; L < LEVELS; L++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (MAPS[L][z][x] !== '=' && !doorAt(L, x, z) && passable(L, x, z, a)) a.nodes.push(nodeId(L, x, z));
  return a;
});
const agentById = id => agents.find(a => a.id === id);
const warden = agentById('warden');

// Soluk Kız (bodrumdaki hayalet)
const ghostM = makeGhost(); scene.add(ghostM.group);
const ghost = { active: false, t: 20, life: 0, lookT: 0, pos: V(0, 0, 0) };
// Mezar ruhları
const wisps = [0, 1, 2].map(() => { const m = makeWisp(); m.group.visible = false; scene.add(m.group); return { m, active: false, pos: V(0, 0, 0), target: V(0, 0, 0), life: 0, rise: 0 }; });
let wispT = 25;

// =================== ARAYÜZ ===================
let toastTimer = 0;
function toast(msg, t = 2.6) { $('toast').textContent = msg; $('toast').classList.add('on'); toastTimer = t; }
let bigTimer = null;
function bigText(msg, t = 2.2, cls = '') { const b = $('bigText'); b.textContent = msg; b.className = 'on ' + cls; clearTimeout(bigTimer); bigTimer = setTimeout(() => b.classList.remove('on'), t * 1000); }
function flashScreen(color, op = 0.55, fade = 0.5) {
  const f = $('flashW'); f.style.transition = 'none'; f.style.background = color; f.style.opacity = op;
  setTimeout(() => { f.style.transition = `opacity ${fade}s`; f.style.opacity = 0; }, 60);
}
const keyIcon = c => `<svg viewBox="0 0 64 64"><circle cx="18" cy="32" r="10" fill="none" stroke="${c}" stroke-width="6"/><path d="M28 30 h28 v4 h-4 v8 h-5 v-8 h-4 v6 h-5 v-6 h-10z" fill="${c}"/></svg>`;
const SVG = {
  ak47: '<svg viewBox="0 0 64 64"><rect x="14" y="26" width="26" height="7" fill="#3a3a3e"/><rect x="40" y="27" width="20" height="3" fill="#777"/><rect x="36" y="26" width="12" height="6" fill="#a05a22"/><path d="M2 28 l12-2 v8 l-12 4z" fill="#a05a22"/><path d="M24 33 l7 0 l4 14 l-6 1z" fill="#4a4a4e"/><path d="M16 33 h5 l-2 9 h-5z" fill="#a05a22"/></svg>',
  m416: '<svg viewBox="0 0 64 64"><rect x="14" y="25" width="28" height="8" fill="#2e2e32"/><rect x="42" y="27" width="18" height="3" fill="#777"/><rect x="16" y="21" width="24" height="3" fill="#555"/><rect x="2" y="26" width="12" height="6" fill="#3e3e42"/><rect x="26" y="33" width="6" height="13" fill="#3e3e42"/><path d="M16 33 h5 l-2 9 h-5z" fill="#3e3e42"/></svg>',
  tornavida: '<svg viewBox="0 0 64 64"><rect x="6" y="26" width="24" height="12" rx="5" fill="#d8a018" stroke="#6a4a08" stroke-width="2"/><rect x="30" y="30" width="26" height="4" fill="#9a9a9a"/><path d="M56 29 l5 3 -5 3z" fill="#9a9a9a"/></svg>',
  silah: '<svg viewBox="0 0 64 64"><path d="M8 22 h46 v10 h-30 l-4 4 l-4 14 h-10 l4-16 l-2-2z" fill="#2a2a2e" stroke="#777" stroke-width="2"/><rect x="50" y="20" width="8" height="5" fill="#555"/></svg>',
  kirmizi_anahtar: keyIcon('#d42a1e'), mavi_anahtar: keyIcon('#2a5ad4'), ev_anahtari: keyIcon('#e0b34a'),
  araba_anahtari: '<svg viewBox="0 0 64 64"><rect x="8" y="20" width="22" height="24" rx="8" fill="#222" stroke="#777" stroke-width="2"/><circle cx="19" cy="28" r="3" fill="#c22"/><rect x="30" y="29" width="26" height="6" fill="#bbb"/><path d="M44 35 v5 h4 v-5 M50 35 v4 h3 v-4" fill="#bbb"/></svg>',
  sigorta: '<svg viewBox="0 0 64 64"><rect x="16" y="24" width="32" height="16" rx="3" fill="#e8e2d0"/><rect x="8" y="22" width="9" height="20" rx="2" fill="#c8a350"/><rect x="47" y="22" width="9" height="20" rx="2" fill="#c8a350"/><path d="M28 27 l6 0 -4 5 5 0 -8 7 2-5 -4 0z" fill="#d42a1e"/></svg>',
  benzin: '<svg viewBox="0 0 64 64"><path d="M14 16 h26 l10 10 v30 h-36z" fill="#b01c12" stroke="#5a0a06" stroke-width="2"/><rect x="40" y="8" width="8" height="10" fill="#222"/><path d="M22 30 l14 14 M36 30 l-14 14" stroke="#ffd060" stroke-width="4"/></svg>',
  aku: '<svg viewBox="0 0 64 64"><rect x="8" y="20" width="48" height="32" rx="3" fill="#1a1a20" stroke="#666" stroke-width="2"/><rect x="14" y="14" width="8" height="6" fill="#d42a1e"/><rect x="42" y="14" width="8" height="6" fill="#2a5ad4"/><path d="M14 36 h10 M19 31 v10 M40 36 h10" stroke="#e0b34a" stroke-width="3"/></svg>',
  lastik: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="24" fill="#111" stroke="#333" stroke-width="3"/><circle cx="32" cy="32" r="11" fill="#8a8a8a"/><circle cx="32" cy="32" r="4" fill="#333"/></svg>',
  ilk_yardim: '<svg viewBox="0 0 64 64"><rect x="8" y="16" width="48" height="36" rx="5" fill="#eee" stroke="#999" stroke-width="2"/><rect x="26" y="10" width="12" height="8" fill="none" stroke="#999" stroke-width="3"/><path d="M32 24 v20 M22 34 h20" stroke="#d42a1e" stroke-width="7"/></svg>',
  mermi: '<svg viewBox="0 0 64 64"><rect x="22" y="22" width="9" height="30" fill="#b07d2c"/><path d="M22 22 q4.5-14 9 0z" fill="#e7c46a"/><rect x="34" y="22" width="9" height="30" fill="#b07d2c"/><path d="M34 22 q4.5-14 9 0z" fill="#e7c46a"/></svg>',
  kurek: '<svg viewBox="0 0 64 64"><rect x="8" y="29" width="36" height="5" fill="#6a4a2a"/><path d="M44 22 h14 v20 h-14z" fill="#8a8a88" stroke="#444" stroke-width="2"/><rect x="4" y="25" width="6" height="13" rx="2" fill="#4a3020"/></svg>',
  muska: '<svg viewBox="0 0 64 64"><path d="M32 10 L56 52 H8z" fill="#d8c890" stroke="#8a1a12" stroke-width="3"/><path d="M32 24 v16 M26 32 h12" stroke="#8a1a12" stroke-width="3"/><path d="M32 10 v-6" stroke="#8a1a12" stroke-width="2"/></svg>',
  kibrit: '<svg viewBox="0 0 64 64"><rect x="10" y="22" width="44" height="22" rx="2" fill="#c83020"/><rect x="18" y="26" width="28" height="14" fill="#e8d8a0"/><rect x="30" y="8" width="3" height="18" fill="#d8b880"/><circle cx="31.5" cy="8" r="3.5" fill="#8a1a12"/></svg>',
  drone: '<svg viewBox="0 0 64 64"><rect x="24" y="26" width="16" height="12" rx="3" fill="#3a3a3e"/><path d="M24 28 L12 16 M40 28 L52 16 M24 36 L12 48 M40 36 L52 48" stroke="#555" stroke-width="3"/><g fill="none" stroke="#aaa" stroke-width="2"><ellipse cx="12" cy="16" rx="9" ry="3"/><ellipse cx="52" cy="16" rx="9" ry="3"/><ellipse cx="12" cy="48" rx="9" ry="3"/><ellipse cx="52" cy="48" rx="9" ry="3"/></g><circle cx="32" cy="40" r="3" fill="#111" stroke="#e0b34a"/></svg>',
  gunluk: '<svg viewBox="0 0 64 64"><rect x="14" y="8" width="38" height="48" rx="3" fill="#3a1a10"/><rect x="18" y="12" width="30" height="40" fill="#d8ccaa"/><path d="M22 20h22M22 26h22M22 32h16" stroke="#5a0a08" stroke-width="2"/></svg>',
  foto: '<svg viewBox="0 0 64 64"><path d="M10 14 h44 v36 l-8 -4 -6 6 -8-5 -8 6 -6-4 -8 3z" fill="#b8aa88"/><rect x="15" y="19" width="34" height="24" fill="#302820"/><circle cx="26" cy="29" r="4" fill="#605040"/><circle cx="38" cy="29" r="4" fill="#605040"/></svg>',
};
const ICON = {
  ...SVG,
  sun: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="11" fill="#ffd34a"/><g stroke="#ffd34a" stroke-width="4" stroke-linecap="round"><path d="M32 6v8M32 50v8M6 32h8M50 32h8M13 13l6 6M45 45l6 6M13 51l6-6M45 19l6-6"/></g></svg>',
  ammo: SVG.mermi,
  shoe: '<svg viewBox="0 0 64 64"><path d="M10 40 v-16 h14 l4 8 l22 6 q6 2 6 8 h-46z" fill="#8a6a4a"/></svg>',
  light: '<svg viewBox="0 0 64 64"><rect x="8" y="27" width="22" height="10" rx="2" fill="#777"/><path d="M30 24 h8 l6 -6 v28 l-6-6 h-8z" fill="#aaa"/><path d="M46 20 l14-6 M46 32 h16 M46 44 l14 6" stroke="#ffe080" stroke-width="3"/></svg>',
  screw: '<svg viewBox="0 0 64 64"><rect x="6" y="24" width="22" height="16" rx="4" fill="#d42a1e"/><rect x="28" y="30" width="28" height="4" fill="#aaa"/><path d="M14 18 l6 6 M20 18 l-6 6" stroke="#ffe080" stroke-width="3"/></svg>',
  bag: '<svg viewBox="0 0 64 64"><rect x="14" y="18" width="36" height="38" rx="8" fill="#6b4a2e"/><path d="M24 18 q8-12 16 0" stroke="#4a3020" stroke-width="4" fill="none"/><rect x="20" y="30" width="24" height="12" rx="3" fill="#7b5534"/></svg>',
  day: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="12" fill="#e0b34a"/><g stroke="#e0b34a" stroke-width="4"><path d="M32 8v8M32 48v8M8 32h8M48 32h8"/></g></svg>',
  gold: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#e0b34a" stroke="#8a6414" stroke-width="4"/><circle cx="32" cy="32" r="14" fill="none" stroke="#8a6414" stroke-width="2"/><text x="32" y="40" text-anchor="middle" font-size="20" font-weight="700" fill="#8a6414">A</text></svg>',
  med: SVG.ilk_yardim,
  heart: '<svg viewBox="0 0 64 64"><path d="M32 54 L10 32 A12 12 0 0 1 32 16 A12 12 0 0 1 54 32 Z" fill="#d42a1e"/><path d="M14 34 h10 l4-8 6 14 4-6 h12" stroke="#fff" stroke-width="3" fill="none"/></svg>',
  drone: SVG.drone,
  regen: '<svg viewBox="0 0 64 64"><path d="M32 54 L10 32 A12 12 0 0 1 32 16 A12 12 0 0 1 54 32 Z" fill="#3fa24a"/><path d="M32 24 v18 M23 33 h18" stroke="#fff" stroke-width="5"/></svg>',
};

// ----- Envanter -----
const hasItem = t => inv.includes(t);
const held = () => (selected >= 0 ? inv[selected] : null);
function takeItem(t) {
  const i = inv.indexOf(t); if (i < 0) return false;
  inv[i] = null; if (i === selected) { selected = -1; updateHand(); }
  renderHotbar(); return true;
}
function freeSlot() { for (let i = 0; i < invSize; i++) if (!inv[i]) return i; return -1; }
function addItem(t, select = false) {
  const i = freeSlot(); if (i < 0) return -1;
  inv[i] = t; if (select || selected < 0) { selected = i; updateHand(); }
  renderHotbar(); return i;
}
function renderHotbar() {
  let h = '';
  for (let i = 0; i < invSize; i++) {
    const t = inv[i];
    h += `<div class="slot ${t ? 'full' : ''} ${i === selected ? 'sel' : ''}" data-i="${i}" title="${t ? ITEM[t].name : ''}"><span class="n">${(i + 1) % 10}</span>${t ? SVG[t] : ''}</div>`;
  }
  $('hotbar').innerHTML = h;
  $('ammoNum').textContent = ammo;
}
$('hotbar').addEventListener('click', e => { const s = e.target.closest('.slot'); if (s) { e.stopPropagation(); selectSlot(+s.dataset.i); } });
function renderBag() {
  let h = '';
  for (let i = 0; i < invSize; i++) {
    const t = inv[i];
    h += `<div class="slot ${t ? 'full' : ''} ${i === selected ? 'sel' : ''}" data-i="${i}">${t ? SVG[t] : ''}</div>`;
  }
  $('bagSlots').innerHTML = h;
  $('bagSlots').style.gridTemplateColumns = `repeat(5,1fr)`;
  $('bagSize').textContent = `${inv.filter((x, i) => x && i < invSize).length} / ${invSize}`;
  $('bagAmmo').textContent = ammo;
  $('bullets').innerHTML = Array.from({ length: MAX_AMMO }, (_, i) => `<i class="${i < ammo ? 'on' : ''}"></i>`).join('');
  const t = inv[selected];
  $('bagDesc').textContent = t ? `${ITEM[t].name}: ${ITEM[t].desc}` : 'Bir eşyaya dokunup eline al. Anahtarlar, sigorta, benzin ve parçalar çantada durması yeterli: kapıya ya da makineye bakıp Etkileşim\'e bas.';
}
$('bagSlots').addEventListener('click', e => { const s = e.target.closest('.slot'); if (s) { selectSlot(+s.dataset.i, true); renderBag(); sfx.ui(); } });
$('btnBagDrop').addEventListener('click', () => { closeBag(); dropHeld(); });

// --- Eldeki eşya görünümü ---
const handGroup = new THREE.Group(); camera.add(handGroup); handGroup.position.set(0.3, -0.27, -0.62);
let handMesh = null;
function updateHand() {
  if (handMesh) { handGroup.remove(handMesh); handMesh = null; }
  const t = held(); if (!t) return;
  handMesh = itemMesh(t);
  if (t === 'silah') { handMesh.rotation.set(0, Math.PI / 2, 0); handMesh.scale.setScalar(1.3); }
  else if (GUNS[t]) { handMesh.rotation.set(0, Math.PI / 2 + 0.04, 0); handMesh.scale.setScalar(0.85); handMesh.position.set(0.02, -0.03, -0.05); }
  else if (t === 'tornavida') { handMesh.rotation.set(0, Math.PI / 2 + 0.3, 0.2); }
  else if (t === 'drone') { handMesh.rotation.set(0.3, 0.3, 0); handMesh.scale.setScalar(0.9); handMesh.position.set(-0.05, -0.05, 0); }
  else if (t === 'kurek') { handMesh.rotation.set(0.2, Math.PI / 2 + 0.3, 0.6); handMesh.scale.setScalar(0.8); }
  else if (t === 'lastik' || t === 'aku' || t === 'benzin') { handMesh.rotation.set(0.2, 0.6, 0); handMesh.scale.setScalar(0.7); handMesh.position.set(0, -0.12, 0); }
  else { handMesh.rotation.set(0.4, 0.6, 0); handMesh.scale.setScalar(1.8); }
  handMesh.traverse(o => { if (o.material && o.material !== hitMat) { o.material = o.material.clone(); o.material.fog = false; o.material.color.multiplyScalar(0.55); } });
  handGroup.add(handMesh);
}
function useMedkit(i) {
  if (player.hp >= player.maxHp) { toast('Canın zaten dolu.', 1.4); return false; }
  inv[i] = null; if (selected === i) selected = -1;
  player.hp = Math.min(player.maxHp, player.hp + 50); sfx.heal(); flashScreen('#2a8a3a', 0.25);
  toast(`İlk yardım kullanıldı. Can: ${Math.round(player.hp)}`); updateHand(); renderHotbar(); return true;
}
function selectSlot(i, fromBag = false) {
  if (i < 0 || i >= invSize) return;
  if (inv[i] === 'ilk_yardim' && !fromBag) { useMedkit(i); return; }
  selected = (selected === i && !fromBag) ? -1 : i;
  if (inv[selected] === undefined) inv[selected] = null;
  updateHand(); renderHotbar();
  const t = held();
  if (t) { toast(ITEM[t].name, 1.2); if (GUNS[t]) sfx.equip(); }
}
function nextWeapon() {
  const guns = []; for (let i = 0; i < invSize; i++) if (GUNS[inv[i]]) guns.push(i);
  if (!guns.length) { toast('Silahın yok. Tabanca zemin kattaki yatağın altında.', 2); return; }
  const k = guns.indexOf(selected); selected = guns[(k + 1) % guns.length];
  updateHand(); renderHotbar(); sfx.equip(); toast(ITEM[inv[selected]].name, 1.2);
}

// ----- Görevler -----
const MISSIONS = [
  // 1. kaçış
  { id: 'hucre', r: 1, t: 'Hücreden çık', d: 'Masadaki tornavidayı al, hücre kapısına bakıp Etkileşim\'e basılı tut.', gold: 50 },
  { id: 'sigorta', r: 1, t: 'Sigortayı tak', d: 'Sigortayı bul, bodrumun kuzeydoğusundaki sigorta kutusuna tak.', gold: 75 },
  { id: 'disari', r: 1, t: 'Evden dışarı çık', d: 'Ev anahtarıyla ön kapıyı aç ya da mutfaktaki vidalı kapıyı sök.', gold: 75 },
  { id: 'jenerator', r: 1, t: 'Jeneratörü çalıştır', d: 'Bahçenin doğusundaki kulübede. Benzin koy, ipini çek. Çok ses çıkarır!', gold: 100 },
  { id: 'asansor', r: 1, t: 'Asansörle 2. kata çık', d: 'Elektrik gelince asansör çalışır. 2. kata yalnızca asansör çıkar. Orası Bekçinin Kızının katı.', gold: 100 },
  { id: 'salter', r: 1, t: 'Ana kapı şalterini çek', d: '2. kattaki kontrol odasında (kuzeydoğu). Elektrik gerekir.', gold: 100 },
  { id: 'araba_anahtari', r: 1, t: 'Araba anahtarını bul', d: 'Bekçinin Kızı onu bir yerde saklıyor (2. kat).', gold: 75 },
  { id: 'aku', r: 1, t: 'Aküyü arabaya tak', d: 'Akü evin içinde bir yerde.', gold: 50 },
  { id: 'lastik', r: 1, t: 'Yedek lastiği tak', d: 'Lastik kulübede ya da üst katlarda.', gold: 50 },
  { id: 'benzin', r: 1, t: 'Arabaya benzin koy', d: 'İki benzin bidonu var: biri jeneratör, biri araba için.', gold: 50 },
  { id: 'kac', r: 1, t: 'Arabayla ana kapıdan çık', d: 'Arabaya bin (anahtar gerekir) ve açık ana kapıdan Davutlu köyüne sür.', gold: 200 },
  { id: 'koy_yol', r: 1, t: 'Davutlu\'dan geç', d: 'Yol güneye, köyün içinden geçiyor. Durma…', gold: 100 },
  // 2. kaçış
  { id: 'hucre2', r: 2, t: 'Yine hücredesin: çık', d: 'Kapıyı yeniden vidaladılar. Tornavidan yoksa hücre masasında.', gold: 60 },
  { id: 'radyo_ipucu', r: 2, t: 'Davut\'un mezarını bul', d: 'Batı bahçesindeki mezarlıkta, kırmızı mumlu, "DAVUT" yazan taze mezar.', gold: 60 },
  { id: 'kurek', r: 2, t: 'Küreği bul', d: 'Mezarcı küreğini kulübede, mezarlıkta ya da köpek kulübesinin yanında bırakıyor.', gold: 60 },
  { id: 'muska', r: 2, t: 'Mezarı kaz, muskayı al', d: 'Kürekle "DAVUT" mezarını kaz. Kazmak çok ses çıkarır! Muska seni köy hayaletlerinden korur.', gold: 150 },
  { id: 'araba_anahtari2', r: 2, t: 'Araba anahtarını yeniden bul', d: 'Seni bayılttıklarında anahtarı aldılar. Yine üst katlarda bir yerde.', gold: 75 },
  { id: 'aku2', r: 2, t: 'Aküyü yeniden tak', d: 'Aküyü söküp evin içine sakladılar.', gold: 50 },
  { id: 'lastik2', r: 2, t: 'Lastiği yeniden tak', d: 'Tekerleği yine söktüler.', gold: 50 },
  { id: 'benzin2', r: 2, t: 'Arabaya yeniden benzin koy', d: 'Depoyu boşalttılar. Yeni bir bidon bul.', gold: 50 },
  { id: 'salter2', r: 2, t: 'Şalteri yeniden çek', d: 'Ana kapıyı kapattılar. 2. kattaki şalter.', gold: 75 },
  { id: 'kac2', r: 2, t: 'Davutlu\'dan kaç', d: 'Muskayla köyü baştan sona geç, en güneydeki çıkış bariyerinden çık.', gold: 600 },
  // Yan görevler
  { id: 'silah', opt: true, t: 'Tabancayı bul', d: 'Zemin kattaki yatak odasında, yatağın altında. Almak için eğil.', gold: 50 },
  { id: 'kirmizi', opt: true, t: 'Kırmızı kapıyı aç', d: 'Kırmızı anahtar evin bir yerinde.', gold: 40 },
  { id: 'mavi', opt: true, t: 'Mavi kapıyı aç', d: 'Mavi anahtar evin bir yerinde.', gold: 40 },
  { id: 'mermi', opt: true, t: '15 mermi topla', d: 'Mermi kutuları evin ve bahçenin her yerinde.', gold: 40 },
  { id: 'bayilt', opt: true, t: 'Bir düşmanı bayılt', d: 'Silahla vur. Silah sesi 50 metredeki herkesi çağırır!', gold: 40 },
  { id: 'mezar', opt: true, t: 'Mezarlığa git', d: 'Evin batısındaki mezarlık. Ruhlar oradan çıkar…', gold: 40 },
  { id: 'saklan', opt: true, t: 'Bir dolapta saklan', d: 'Dolaba gir; seni girerken gören olmasın.', gold: 20 },
  { id: 'gunluk', opt: true, t: 'Bekçinin günlüğünü oku', d: 'Üst katlardaki bir masanın üstünde.', gold: 50 },
  { id: 'fotograf', opt: true, t: '3 fotoğraf parçası topla', d: 'Yırtık fotoğraf parçaları evin dört bir yanına saçılmış.', gold: 60 },
  { id: 'mum', opt: true, t: 'Mezarlıktaki 3 mumu yak', d: 'Kibriti bul. Mumlar batı mezarlığındaki üç mezarın başında.', gold: 60 },
  { id: 'koy', opt: true, t: 'Davutlu köyüne ulaş', d: 'Ana kapının dışı.', gold: 50 },
  { id: 'cesme', opt: true, t: 'Köy çeşmesinden su iç', d: 'Davutlu meydanındaki çeşme. Su… kırmızı.', gold: 40 },
  { id: 'radyo', opt: true, t: 'Muhtarlıktaki radyoyu dinle', d: 'Meydanın doğusundaki muhtarlık binasında.', gold: 60 },
  { id: 'hayalet', opt: true, t: '5 köy hayaleti vur', d: 'Kara Gelinler silahla dağılır, ama geri gelirler.', gold: 80 },
  { id: 'drone', opt: true, t: 'Drone\'la keşfe çık', d: 'Mağazadan drone al, eline alıp UÇUR\'a bas ve 25 metre uzağa uç.', gold: 50 },
];
const done = {};
let round = 1;
const ROUND2_IDS = new Set(['hucre', 'araba_anahtari', 'aku', 'lastik', 'benzin', 'salter']);
// Görev tamamlanınca ekrana bildirim çıkmaz; altın sessizce eklenir, görev listesi güncellenir.
function completeMission(id) {
  if (state === 'menu') return;
  if (round === 2 && ROUND2_IDS.has(id)) id += '2';
  if (done[id]) return;
  const m = MISSIONS.find(x => x.id === id); if (!m) return;
  if (m.r && m.r !== round) return;
  done[id] = true; goldThisRun += m.gold; Shop.addGold(save, m.gold);
  renderObjective();
}
function currentObjective() { return MISSIONS.find(m => !m.opt && m.r === round && !done[m.id]); }
function renderObjective() {
  const m = currentObjective();
  $('objective').innerHTML = m ? `<b>${round === 2 ? '2. KAÇIŞ' : 'GÖREV'}</b> ${m.t}` : '';
}
function renderMissions() {
  const r1 = MISSIONS.filter(m => m.r === 1), r2 = MISSIONS.filter(m => m.r === 2), side = MISSIONS.filter(m => m.opt);
  const row = m => `<li class="${done[m.id] ? 'ok' : ''} ${m === currentObjective() ? 'cur' : ''}"><span class="ck">${done[m.id] ? '✓' : ''}</span><div><b>${m.t}</b><small>${m.d}</small></div><em>+${m.gold}</em></li>`;
  const cnt = l => `${l.filter(m => done[m.id]).length}/${l.length}`;
  $('missionList').innerHTML = `<h4>1. kaçış: evden çık (${cnt(r1)})</h4><ul>${r1.map(row).join('')}</ul>`
    + (round >= 2 ? `<h4>2. kaçış: Davutlu'dan çık (${cnt(r2)})</h4><ul>${r2.map(row).join('')}</ul>` : `<h4>2. kaçış</h4><ul><li class="locked"><span class="ck">?</span><div><b>???</b><small>İlk kaçıştan sonra açılır…</small></div><em>+${r2.reduce((a, m) => a + m.gold, 0)}</em></li></ul>`)
    + `<h4>Yan görevler (${cnt(side)})</h4><ul>${side.map(row).join('')}</ul>`;
}

// =================== ETKİLEŞİM ===================
const ray = new THREE.Raycaster(); ray.far = 2.8;
let target = null;
const center = new THREE.Vector2(0, 0);
const eyePos = () => view3 && !player.inCar && !player.hidden ? V(player.pos.x, player.y + player.eye, player.pos.z) : camera.position.clone();
function findTarget() {
  if (view3) { const d = V(0, 0, 0); camera.getWorldDirection(d); ray.set(eyePos(), d); ray.far = 2.8; } else ray.setFromCamera(center, camera);
  const hits = ray.intersectObjects([...interactables, ...occluders.filter(Boolean)], true);
  for (const h of hits) {
    let o = h.object, ref = null;
    while (o && !ref) { ref = o.userData.ref; o = o.parent; }
    if (!ref) return null;
    if (ref.kind === 'item' && ref.taken) continue;
    if (ref.kind === 'car' && h.distance > 2.8) continue;
    return ref;
  }
  return null;
}
const KEYNEED = { R: 'kirmizi_anahtar', B: 'mavi_anahtar', K: 'ev_anahtari' };
function carMissing() { return ['aku', 'lastik', 'benzin'].filter(p => !car[p]); }
function promptFor(t) {
  if (!t) return '';
  const key = isTouch ? 'EL' : 'E';
  switch (t.kind) {
    case 'item':
      if (t.type === 'mermi') return ammo >= MAX_AMMO ? 'Mermi dolu (25/25)' : `[${key}] Mermi al (+${t.count})`;
      if (t.underBed && !player.crouch) return `Yatağın altında bir şey parlıyor…\nAlmak için eğil (${isTouch ? 'EĞİL' : 'C'})`;
      return `[${key}] ${ITEM[t.type].name} al`;
    case 'hide': return `[${key}] Dolaba saklan`;
    case 'candle': return t.lit ? 'Mum yanıyor.' : hasItem('kibrit') ? `[${key}] Mumu yak` : 'Sönmüş bir mum. Kibrit gerekli.';
    case 'muskaGrave':
      if (t.dug) return 'Mezar kazıldı. İçi boş… ve bir şey dışarı çıkmış.';
      if (round < 2) return '"DAVUT" yazıyor. Toprak taze… Kürek olmadan kazılmaz.';
      return hasItem('kurek') ? `[${key}] Mezarı kaz (çok ses çıkarır!)` : 'Mezarı kazmak için kürek gerekli.';
    case 'cesme': return `[${key}] Çeşmeden su iç`;
    case 'radyo': return `[${key}] Radyoyu aç`;
    case 'fuse': return power.fuse ? 'Sigorta takılı.' : hasItem('sigorta') ? `[${key}] Sigortayı tak` : 'Sigorta kutusu boş. Sigorta gerekli.';
    case 'gen':
      if (t.on) return 'Jeneratör çalışıyor.';
      if (!t.fuel) return hasItem('benzin') ? `[${key}] Jeneratöre benzin koy` : 'Jeneratörün deposu boş. Benzin gerekli.';
      return `[${key}] İpini çek, çalıştır`;
    case 'breaker':
      if (breaker.pulled) return 'Şalter indirildi. Ana kapı açık.';
      return power.on ? `[${key}] Ana kapı şalterini çek` : `Ana kapı şalteri: elektrik yok\n(${!power.fuse ? 'sigorta' : 'jeneratör'} gerekli)`;
    case 'gate': return gate.open ? 'Ana kapı açık. Arabayla kaç!' : 'Ana kapı kapalı. Şalteri 2. katta.';
    case 'elevCall':
      if (!power.on) return 'Asansör: elektrik yok.';
      if (elev.moving) return 'Asansör hareket ediyor…';
      return elev.L === t.L ? 'Asansör burada. İçeri gir.' : `[${key}] Asansörü çağır`;
    case 'elevPanel': return power.on ? `[${key}] Kat seç` : 'Elektrik yok.';
    case 'car': {
      const miss = carMissing();
      if (miss.length) { const have = miss.filter(hasItem); return have.length ? `[${key}] ${have.map(p => ITEM[p].name).join(', ')} tak` : `Araba bozuk. Eksik: ${miss.map(p => ITEM[p].name).join(', ')}`; }
      return hasItem('araba_anahtari') ? `[${key}] Arabaya bin` : 'Araba hazır. Araba anahtarı gerekli.';
    }
    case 'door': {
      const d = t;
      if (d.open) return `[${key}] Kapıyı kapat`;
      if (d.screws > 0) return hasItem('tornavida') ? `[${key} basılı tut] Vidaları sök (${4 - d.screws}/4)` : 'Vidalı kilit: tornavida gerekli';
      if (KEYNEED[d.type] && !d.unlocked) return hasItem(KEYNEED[d.type]) ? `[${key}] ${ITEM[KEYNEED[d.type]].name} ile aç` : `Kilitli: ${ITEM[KEYNEED[d.type]].name} gerekli`;
      return `[${key}] Kapıyı aç`;
    }
  }
  return '';
}
const doorPos = d => V(d.cx * CELL + CELL / 2, d.L * LH + 1.2, d.cz * CELL + CELL / 2);
function setDoor(d, open, byEnemy = false) {
  if (d.open === open) return;
  d.open = open;
  const p = doorPos(d), sp = spatial(p);
  if (open) sfx.doorOpen(sp); else sfx.doorClose(sp);
  if (!byEnemy) makeNoise(p, open ? 16 : 20);
}
function interact(t) {
  if (!t) return;
  switch (t.kind) {
    case 'item': if (t.underBed && !player.crouch) { toast('Yatağın altına uzanmak için eğil.'); return; } return pickup(t);
    case 'hide': return hide(t);
    case 'candle':
      if (t.lit) return;
      if (!hasItem('kibrit')) { sfx.denied(); toast('Kibrit gerekli. Evin içinde bir yerde.'); return; }
      t.lit = true; t.fl.visible = true; t.bulb.base = 2.6; t.bulb.b.visible = true;
      sfx.burst({ dur: 0.3, type: 'bandpass', freq: 2500, vol: 0.3 }); sfx.whisper({ vol: 0.8 });
      if (candles.every(c => c.lit)) { completeMission('mum'); setTimeout(() => { sfx.bellToll(); toast('Üç mum yandı. Bir yerde bir çan çaldı…', 3.5); }, 800); }
      else toast(`Mum yandı (${candles.filter(c => c.lit).length}/3)`, 1.6);
      return;
    case 'muskaGrave':
      if (t.dug || t.digging) return;
      completeMission('radyo_ipucu');
      if (round < 2) { sfx.whisper(); toast('Toprak taze kazılmış gibi… Elinle kazamazsın.', 2.5); return; }
      if (!hasItem('kurek')) { sfx.denied(); toast('Kürek gerekli. Mezarcı onu bahçede bir yerde bırakır.', 2.5); return; }
      t.digging = 1; toast('Kazıyorsun…', 3);
      for (let i = 0; i < 6; i++) setTimeout(() => { sfx.dig(); makeNoise(t.pos, 38); }, i * 550);
      setTimeout(() => {
        t.digging = 0; t.dug = true; t.mound.scale.y = 0.08; sfx.ghostScream(); flashScreen('#fff', 0.5);
        spawnItem('muska', t.pos.x + 0.8, LH + 0.01, t.pos.z + 1.4);
        toast('Tabutun içinde bir muska… ve tırnak izleri.', 3.5);
        const w = wisps.find(x => !x.active); if (w) { w.active = true; w.life = 14; w.rise = 0; w.pos.set(t.pos.x, LH - 1.8, t.pos.z); w.target.set(player.pos.x, player.y, player.pos.z); w.m.group.visible = true; }
      }, 3400);
      return;
    case 'cesme':
      sfx.burst({ dur: 1.2, type: 'bandpass', freq: 700, vol: 0.4 });
      completeMission('cesme');
      if (t.used >= 3) { toast('Çeşme kurudu. Sadece kan damlıyor.', 2.2); return; }
      t.used++; player.hp = Math.min(player.maxHp, player.hp + 30); sfx.heal();
      toast('Su… demir tadında. (+30 can)', 2.2); setTimeout(() => sfx.whisper({ vol: 0.7 }), 900);
      return;
    case 'radyo':
      completeMission('radyo'); sfx.radioStatic(5); t.led.material.color.set(0x30ff40);
      setTimeout(() => say('Davutlu\'dan… kimse… ayrılamaz.', { pitch: 0.2, rate: 0.55 }), 900);
      setTimeout(() => say('Davut\'un mezarında… muska var… kürekle kaz.', { pitch: 0.3, rate: 0.6 }), 4200);
      toast('Cızırtının arasından bir ses: "Davut\'un mezarında muska var… kürekle kaz."', 6);
      makeNoise(V(VIL.radio.group.position.x, LH, VIL.radio.group.position.z), 25);
      return;
    case 'fuse':
      if (power.fuse) return;
      if (takeItem('sigorta')) {
        power.fuse = true; fuseBox.fuse.visible = true; fuseBox.led.material.color.set(0x20ff40);
        sfx.fuseOn(); makeNoise(V(51, 1.5, 11), 30); completeMission('sigorta');
        toast(power.on ? 'Sigorta takıldı! Elektrik geldi.' : 'Sigorta takıldı. Ama ana güç yok: bahçedeki jeneratör çalışmalı.', 4);
        onPowerChange();
      } else { sfx.denied(); toast('Buraya bir sigorta takılmalı.'); }
      return;
    case 'gen': {
      const g = t; if (g.on) return;
      if (!g.fuel) { if (takeItem('benzin')) { g.fuel = true; sfx.pour ? sfx.pour() : sfx.burst({ dur: 1.2, type: 'bandpass', freq: 900, vol: 0.3 }); toast('Depo doldu. Şimdi ipini çek.'); } else { sfx.denied(); toast('Jeneratörde benzin yok.'); } return; }
      sfx.pullCord();
      if (Math.random() < 0.45 && !g.tried) { g.tried = true; toast('Çalışmadı… tekrar çek!'); makeNoise(V(71, LH + 1, 27), 25); return; }
      g.on = true; power.genLed.material.color.set(0x20ff40);
      setTimeout(() => sfx.carStart(), 200);
      makeNoise(V(71, LH + 1, 27), 45); completeMission('jenerator');
      toast(power.on ? 'Jeneratör çalıştı! Evde elektrik var. Asansör çalışıyor.' : 'Jeneratör çalıştı. Bodrumdaki sigorta kutusuna sigorta takılmalı.', 4);
      onPowerChange(); return;
    }
    case 'breaker':
      if (breaker.pulled) return;
      if (!power.on) { sfx.denied(); toast('Şalterde elektrik yok.'); return; }
      breaker.pulled = true; breaker.handle.rotation.x = -0.6; breaker.led.material.color.set(0x20ff40);
      sfx.lever(); setTimeout(() => sfx.alarm(), 400); sfx.gateOpen();
      gate.opening = true; makeNoise(V(54, 3 * LH, 11), 40); makeNoise(V(40, LH, 66), 50);
      completeMission('salter'); bigText('ANA KAPI AÇILIYOR', 2.4); toast('Kapının sesi herkesi uyandırdı!', 3);
      return;
    case 'gate': return;
    case 'elevCall':
      if (!power.on) { sfx.denied(); toast('Asansörün elektriği yok. Sigorta ve jeneratör gerekli.'); return; }
      if (elev.moving || elev.L === t.L) return;
      sfx.latch(); moveElevator(t.L); return;
    case 'elevPanel':
      if (!power.on) { sfx.denied(); return; }
      if (elev.moving) return;
      openElevUI(); return;
    case 'car': {
      const miss = carMissing(); let did = [];
      for (const p of miss) if (takeItem(p)) { car[p] = true; did.push(p); completeMission(p); }
      if (did.length) { sfx.wrench(); placeCar(); toast(`${did.map(p => ITEM[p].name).join(', ')} takıldı.${carMissing().length ? ' Eksik: ' + carMissing().map(p => ITEM[p].name).join(', ') : ' Araba hazır!'}`, 3.5); makeNoise(V(car.x, LH, car.z), 14); return; }
      if (miss.length) { sfx.denied(); toast(`Eksik: ${miss.map(p => ITEM[p].name).join(', ')}`); return; }
      if (!hasItem('araba_anahtari')) { sfx.denied(); toast('Araba anahtarı gerekli. 2. katta olmalı.'); return; }
      return enterCar();
    }
    case 'door': {
      const d = t;
      if (d.open) { setDoor(d, false); return; }
      if (d.screws > 0) { if (!hasItem('tornavida')) { sfx.locked(); toast('Kapı vidalanmış. Tornavida gerekli.'); makeNoise(doorPos(d), 8); } return; }
      if (KEYNEED[d.type] && !d.unlocked) {
        const need = KEYNEED[d.type];
        if (takeItem(need)) {
          d.unlocked = true; sfx.unlock(); toast(`${ITEM[need].name} ile kilit açıldı!`);
          if (d.type === 'R') completeMission('kirmizi'); if (d.type === 'B') completeMission('mavi');
          setDoor(d, true);
        } else { sfx.locked(); toast(`Kilitli. ${ITEM[need].name} gerekli.`); makeNoise(doorPos(d), 9); }
        return;
      }
      setDoor(d, true);
    }
  }
}
function holdInteract(t, dt) {
  const d = t;
  if (!d || d.kind !== 'door' || d.open || d.screws <= 0 || !hasItem('tornavida')) return false;
  const speed = Shop.has(save, 'hizli_tornavida') ? 2 : 1;
  d.progress += dt * speed / 1.6;
  d.turnT = (d.turnT || 0) - dt;
  if (d.turnT <= 0) { sfx.screwTurn(); d.turnT = 0.22 / speed; }
  if (handMesh) handMesh.rotation.z = Math.sin(gameTime * 20) * 0.3;
  if (d.progress >= 1) {
    d.progress = 0; d.screws--;
    d.screwParts.screws[d.screws].visible = false;
    sfx.screwDrop(); makeNoise(doorPos(d), 6);
    if (d.screws === 0) {
      d.screwParts.plate.visible = false; sfx.plateFall(); makeNoise(doorPos(d), 14);
      d.unlocked = true; toast('Vidalar söküldü, kapı açılabilir!');
      if (d.type === 'C') completeMission('hucre');
    }
  }
  $('progress').style.display = 'block';
  $('progressFill').style.width = ((4 - d.screws + d.progress) / 4 * 100) + '%';
  return true;
}
function pickup(it) {
  if (it.type === 'foto') {
    fotos++; removeItem(it); sfx.pickup();
    const txt = ['Fotoğraf: Davutlu meydanı, 1987. Herkes gülüyor… ama gözleri kazınmış.', 'Fotoğraf: Bekçi ve kızı. Arkalarında siyah çarşaflı, yüzü görünmeyen kadınlar.', 'Fotoğraf: Bir mezar. Taşta "DAVUT" yazıyor. Yanında bu evin arabası.'];
    toast(`${txt[Math.min(fotos, 3) - 1]} (${fotos}/3)`, 5);
    if (fotos >= 3) completeMission('fotograf');
    return;
  }
  if (it.type === 'gunluk') { removeItem(it); sfx.pickup(); completeMission('gunluk'); openNote(); return; }
  if (it.type === 'mermi') {
    if (ammo >= MAX_AMMO) { toast('Çantanda zaten 25 mermi var!'); sfx.denied(); return; }
    const take = Math.min(it.count, MAX_AMMO - ammo);
    ammo += take; it.count -= take; sfx.ammo();
    toast(`+${take} mermi (${ammo}/${MAX_AMMO})`);
    if (it.count <= 0) removeItem(it);
    if (ammo >= 15) completeMission('mermi');
    renderHotbar(); return;
  }
  const slot = freeSlot();
  if (slot < 0) { toast(`Sırt çantan dolu (${invSize}/${invSize})! Bir eşyayı bırak.${invSize < 20 ? ' Mağazada Büyük Çanta: 20 bölme.' : ''}`, 3); sfx.denied(); return; }
  inv[slot] = it.type; removeItem(it); sfx.pickup();
  if (GUNS[it.type] || selected < 0) { selected = slot; updateHand(); }
  toast(`${ITEM[it.type].name} çantaya kondu`);
  if (it.type === 'silah') completeMission('silah');
  if (it.type === 'araba_anahtari') completeMission('araba_anahtari');
  if (it.type === 'kurek') completeMission('kurek');
  if (it.type === 'muska') { completeMission('muska'); sfx.bellToll(); toast('Muskayı aldın. Davutlu hayaletleri artık sana dokunamaz.', 4); }
  renderHotbar();
}
function dropHeld() {
  const t = held(); if (!t) { toast('Elinde bir şey yok. Önce bir bölmeyi seç.', 1.6); return; }
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const p = { x: player.pos.x + fx * 0.8, z: player.pos.z + fz * 0.8 };
  collide(p, 0.25, levelOf(player.y), false);
  spawnItem(t, p.x, groundY(p.x, p.z, player.y) + 0.01, p.z);
  inv[selected] = null; selected = -1; updateHand(); renderHotbar();
  sfx.drop(); makeNoise(V(p.x, player.y, p.z), 10);
  toast(`${ITEM[t].name} bırakıldı`, 1.2);
}

// --- Saklanma ---
function hide(spot) {
  player.hidden = spot;
  player.hideSeen = agents.some(a => a.state === 'chase' && gameTime - a.lastSeen < 1.2);
  player.pos.set(spot.x, 0, spot.z); player.y = spot.L * LH;
  yaw = Math.atan2(-spot.face[0], -spot.face[1]); pitch = 0;
  $('hideOverlay').classList.remove('hidden');
  sfx.doorOpen({ vol: 0.5 }); makeNoise(V(spot.x, player.y, spot.z), 6);
  if (!player.hideSeen) completeMission('saklan');
  for (const a of agents) if (a.state === 'chase' && !player.hideSeen) { a.state = 'investigate'; a.investigateT = 3; setPath(a, a.lastKnown.x, a.lastKnown.y, a.lastKnown.z); }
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
  if (player.inCar) { sfx.horn(); makeNoise(V(car.x, LH, car.z), 40); return; }
  const g = GUNS[held()];
  if (!g) { if (state === 'play') { if (inv.some(x => GUNS[x])) { nextWeapon(); } else toast('Silahın yok.', 1.2); } keys.fire = false; return; }
  if (fireCd > 0) return;
  fireCd = g.rate;
  if (ammo <= 0) { sfx.empty(); toast('Mermi yok! Mermi kutusu ara.', 1.6); keys.fire = false; return; }
  ammo--; renderHotbar(); sfx[g.snd](); recoil = g.kick; muzzle.intensity = 25;
  pitch = clamp(pitch + g.climb, -1.45, 1.45); yaw += (Math.random() - 0.5) * g.climb * 0.6;
  makeNoise(eyePos(), g.noise);
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  dir.x += (Math.random() - 0.5) * g.spread * 2; dir.y += (Math.random() - 0.5) * g.spread * 2; dir.z += (Math.random() - 0.5) * g.spread * 2; dir.normalize();
  const o = eyePos();
  for (let s = 0.2; s < 40; s += 0.1) {
    const x = o.x + dir.x * s, y = o.y + dir.y * s, z = o.z + dir.z * s;
    const L = clamp(Math.floor((y + 0.01) / LH), 0, LEVELS - 1), c = z >= D * CELL ? (VIL.solidAt(x, y, z) ? '#' : 'o') : cellAt(L, Math.floor(x / CELL), Math.floor(z / CELL));
    if (c !== '%' && SOLID.has(c)) break;
    for (const h of hags) if (h.active && h.rise >= 1 && Math.hypot(x - h.pos.x, z - h.pos.z) < 0.55 && y > h.pos.y && y < h.pos.y + 2.7) { killHag(h, true); return; }
    const d = doorAt(L, Math.floor(x / CELL), Math.floor(z / CELL));
    if (d && !d.open) { const sl = doorSlab(d); if (x > sl[0] && x < sl[2] && z > sl[1] && z < sl[3]) break; }
    for (const a of agents) if (a.stun <= 0 && Math.hypot(x - a.pos.x, z - a.pos.z) < (a.id === 'dog' ? 0.5 : 0.42) && y > a.y && y < a.y + a.height) { stunAgent(a, g.stun); return; }
    for (const w of wisps) if (w.active && Math.hypot(x - w.pos.x, z - w.pos.z) < 0.5 && Math.abs(y - (w.pos.y + 1.4)) < 1) { killWisp(w, true); return; }
  }
}
function stunAgent(a, t) {
  a.aimT = 0; if (a.model.flashMesh) a.model.flashMesh.visible = false;
  a.stun = a.id === 'dog' ? 45 : t; a.state = 'stunned'; a.path = [];
  if (a.id === 'dog') sfx.whimper(spatial(a.pos)); else sfx.groan(spatial(headPos(a), 40));
  goldThisRun += 25; Shop.addGold(save, 25); completeMission('bayilt');
  toast(`${a.name} ${a.id === 'dog' ? 'uyudu' : 'bayıldı'}! Kaç! (+25 altın)`);
}

// =================== ASANSÖR ===================
function moveElevator(L) {
  elev.target = L; elev.moving = true; sfx.lever();
  sfx.loop('elev', { type: 'sawtooth', freq: 48, lp: 300, vol: 0.06, noise: 0.05 });
}
function openElevUI() {
  state = 'elev'; keys.use = false; showScreen('elevUI');
  for (const b of document.querySelectorAll('#elevUI [data-floor]')) b.classList.toggle('on', +b.dataset.floor === elev.L);
  if (document.pointerLockElement) document.exitPointerLock();
}
$('elevUI').addEventListener('click', e => {
  const b = e.target.closest('[data-floor]');
  if (!b) return;
  const L = +b.dataset.floor; showScreen(null); state = 'play'; clock.getDelta(); if (!isTouch) lockPointer();
  if (L !== elev.L) moveElevator(L);
});
function updateElevator(dt) {
  const inside = !player.hidden && !player.inCar && inElevCell(player.pos.x, player.pos.z);
  if (elev.moving) {
    const ty = elev.target * LH, dy = ty - elev.y, st = Math.sign(dy) * Math.min(Math.abs(dy), 1.25 * dt);
    elev.y += st;
    if (inside) { player.y = elev.y; elev.rider = true; }
    if (Math.abs(ty - elev.y) < 0.001) {
      elev.y = ty; elev.L = elev.target; elev.moving = false; sfx.loopStop('elev'); sfx.ding();
      if (elev.rider) { toast(LEVEL_NAMES[elev.L], 1.6); if (elev.L === 3) { completeMission('asansor'); bigText('2. KAT', 2, 'red'); setTimeout(() => { const d = agentById('daughter'); if (d) sfx.laugh(spatial(headPos(d), 50)); }, 1200); } }
      elev.rider = false;
      makeNoise(V(EX * CELL + 1, elev.y, EZ * CELL + 1), 18);
    }
  }
  elev.group.position.y = elev.y;
  elev.lamp.material = power.on ? mat.bulb : mat.black;
  elev.gates.forEach((g, L) => {
    const want = elevOpenAt(L) ? 1 : 0; g.open += (want - g.open) * Math.min(1, dt * 4);
    g.grate.position.x = -g.open * 1.8; g.grate.visible = g.open < 0.98;
    g.call.led.material.color.set(!power.on ? 0x401010 : elev.L === L && !elev.moving ? 0x20ff40 : 0xffa020);
  });
}
function onPowerChange() {
  if (power.on) { bigText('ELEKTRİK GELDİ', 2.2, 'gold'); sfx.fuseOn(); }
}

// =================== ARABA ===================
function enterCar() {
  player.inCar = true; car.v = 0; sfx.carStart(); flashScreen('#000', 0.6, 0.8);
  setTimeout(() => { if (player.inCar) sfx.loop('engine', { type: 'sawtooth', freq: 38, lp: 500, vol: 0.12, noise: 0.03 }); }, 900);
  carM.lightM.color.set(0xfff0c0); carM.headLight.intensity = 110; carM.headLight.distance = 48; carM.headLight.angle = 0.6;
  makeNoise(V(car.x, LH, car.z), 45);
  toast(isTouch ? 'Konsol: ◀ ▶ direksiyon, GAZ, FREN, GERİ. KAMERA ile 1./3. şahıs. İN ile in.' : 'W gaz, S geri, Boşluk fren, A/D direksiyon. V kamera, E in, F korna.', 4.5);
  if (drone.active) endDrone();
  setDriving(true);
}
function exitCar() {
  player.inCar = false; sfx.loopStop('engine'); carM.lightM.color.set(0x333322); carM.headLight.intensity = 0;
  const sx = Math.cos(car.h), sz = -Math.sin(car.h);
  const p = { x: car.x - sx * 1.6, z: car.z - sz * 1.6 }; collide(p, 0.3, 1);
  player.pos.set(p.x, 0, p.z); player.y = LH; yaw = car.h + Math.PI;
  carM.glass.opacity = 0.75; setDriving(false);
}
function carCircles() { const fx = Math.sin(car.h), fz = Math.cos(car.h); return [-1.4, 0, 1.4].map(o => ({ x: car.x + fx * o, z: car.z + fz * o })); }
let carLook = 0;
function updateCar(dt) {
  carLook *= Math.pow(0.3, dt);
  const gas = !car.dead && (keys.w || keys.arrowup || carIn.gas || -joy.y > 0.3);
  const rev = !car.dead && (keys.s || keys.arrowdown || carIn.rev || -joy.y < -0.3);
  const brake = keys[' '] || carIn.brake;
  const str = (keys.d || keys.arrowright || carIn.right ? 1 : 0) - (keys.a || keys.arrowleft || carIn.left ? 1 : 0) + joy.x;
  const s = clamp(str, -1, 1);
  if (brake) car.v *= Math.pow(0.04, dt);
  else if (gas) car.v += (car.v < -0.2 ? 14 : 6.5) * dt;
  else if (rev) car.v -= (car.v > 0.2 ? 14 : 4.5) * dt;
  else car.v *= Math.pow(0.5, dt);
  car.v = clamp(car.v, -5, 19);
  carM.wheelS.rotation.z = -car.steer * 1.5;
  car.steer += (s - car.steer) * Math.min(1, dt * 6);
  car.h -= car.steer * clamp(car.v, -6, 8) * dt * 0.3;
  const ox = car.x, oz = car.z;
  car.x += Math.sin(car.h) * car.v * dt; car.z += Math.cos(car.h) * car.v * dt;
  // çarpışma: üç daire
  let hit = false;
  for (let k = 0; k < 3; k++) {
    for (const c of carCircles()) {
      const p = { x: c.x, z: c.z };
      if (collide(p, 0.95, 1, true)) { hit = true; car.x += p.x - c.x; car.z += p.z - c.z; }
    }
  }
  if (hit) { if (Math.abs(car.v) > 4) { sfx.crash(); makeNoise(V(car.x, LH, car.z), 30); flashScreen('#000', 0.3); } car.v *= -0.25; }
  // düşmanlara çarpma
  for (const a of agents) if (a.stun <= 0 && levelOf(a.y) === 1 && Math.abs(car.v) > 3 && Math.hypot(a.pos.x - car.x, a.pos.z - car.z) < 1.8) { sfx.crash(); stunAgent(a, 30); car.v *= 0.5; }
  sfx.loopSet('engine', { freq: 38 + Math.abs(car.v) * 7, vol: 0.1 + Math.abs(car.v) * 0.01, lp: 400 + Math.abs(car.v) * 100 });
  carM.gauge.material.color.setHSL(0.05, 1, 0.15 + Math.abs(car.v) / 40);
  carM.wheels.forEach((w, i) => { w.children[0].rotation.x += car.v * dt / 0.38; if (i < 2) w.rotation.y = -car.steer * 0.5; });
  placeCar();
  player.pos.set(car.x, 0, car.z); player.y = LH;
  // kamera: 3. şahıs arkadan, 1. şahıs sürücü koltuğundan
  const fx = Math.sin(car.h), fz = Math.cos(car.h);
  if (view3) {
    carM.glass.opacity = 0.75;
    const cp = V(car.x - fx * 6.5, LH + 3.2, car.z - fz * 6.5);
    camera.position.lerp(cp, Math.min(1, dt * 5));
    camera.lookAt(car.x + fx * 4, LH + 1, car.z + fz * 4);
  } else {
    carM.glass.opacity = 0.12;
    camera.position.set(car.x - Math.cos(car.h) * 0.4 + fx * 0.15, LH + 1.2, car.z + Math.sin(car.h) * 0.4 + fz * 0.15);
    camera.rotation.set(-0.06 + pitch * 0.3, car.h + Math.PI + carLook, 0, 'YXZ');
  }
  if (Math.abs(car.v) > 2) { car.noiseT = (car.noiseT || 0) - dt; if (car.noiseT <= 0) { car.noiseT = 1; makeNoise(V(car.x, LH, car.z), 30); } }
}

// =================== DÜŞMAN YAPAY ZEKÂSI ===================
const tmpA = V(0, 0, 0), tmpB = V(0, 0, 0);
function agentCanSee(a) {
  if (player.hidden || state !== 'play') return false;
  const eye = tmpA.set(a.pos.x, a.y + a.height * 0.88, a.pos.z), pe = tmpB.copy(player.inCar ? V(car.x, LH + 1.2, car.z) : camera.position);
  const dx = pe.x - eye.x, dz = pe.z - eye.z, dist = Math.hypot(dx, dz, pe.y - eye.y);
  let range = a.sight * DIFF[diff].sight; if (!flashOn && !player.inCar) range *= 0.6; if (player.crouch) range *= 0.75; if (daylight) range *= 1.15;
  if (dist > range) return false;
  const cos = (dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw)) / (Math.hypot(dx, dz) + 1e-6);
  if (dist > 2.2 && cos < a.fov) return false;
  return losClear(eye, pe);
}
function moveAgentToward(a, tx, tz, speed, dt) {
  const dx = tx - a.pos.x, dz = tz - a.pos.z, d = Math.hypot(dx, dz);
  if (d < 0.01) return false;
  const step = Math.min(d, speed * dt);
  const p = { x: a.pos.x + dx / d * step, z: a.pos.z + dz / d * step };
  collide(p, 0.3, levelOf(a.y), false);
  a.pos.x = p.x; a.pos.z = p.z;
  const want = Math.atan2(dx, dz);
  let da = want - a.yaw; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
  a.yaw += da * Math.min(1, dt * 8);
  return true;
}
function animateAgent(a, moving, speed, dt) {
  const m = a.model;
  if (moving) { a.anim += dt * speed * (a.id === 'dog' ? 5 : 3.2); a.stepT -= dt; if (a.stepT <= 0) { a.stepT = 1.6 / speed * 0.55; const sp = spatial(V(a.pos.x, a.y, a.pos.z), a.id === 'dog' ? 14 : 24); if (a.id === 'dog') sfx.step({ ...sp, vol: sp.vol * 0.6 }); else sfx.enemyStep(sp); } }
  else a.anim *= 0.9;
  a.atkAnim = Math.max(0, a.atkAnim - dt * 3);
  const sw = Math.sin(a.anim) * (moving ? 0.55 : 0);
  if (a.id === 'dog') {
    const s = Math.sin(a.anim) * 0.6;
    m.legs[0].rotation.x = s; m.legs[3].rotation.x = s; m.legs[1].rotation.x = -s; m.legs[2].rotation.x = -s;
    m.tail.rotation.y = Math.sin(gameTime * (a.state === 'chase' ? 4 : 8)) * 0.5;
    m.head.rotation.x = a.state === 'chase' ? Math.sin(gameTime * 20) * 0.08 - a.atkAnim * 0.5 : 0;
    m.group.rotation.z = 0;
  } else {
    m.legs[0].rotation.x = sw; m.legs[1].rotation.x = -sw;
    const aiming = a.aimT > 0 || a.flashT > 0;
    const strike = -1.9 * Math.sin(a.atkAnim * Math.PI);
    m.arms[0].rotation.x = aiming ? -1.35 : -sw * 0.8 + (a.id === 'daughter' && a.state === 'chase' ? -1.3 : 0);
    m.arms[1].rotation.x = aiming ? -1.35 : (a.state === 'chase' ? -0.9 : 0.15 + sw * 0.5) + strike;
    m.arms[0].rotation.z = aiming ? -0.35 : 0;
    m.body.position.y = Math.abs(Math.cos(a.anim)) * 0.04;
    m.head.rotation.y = a.state === 'investigate' && !a.path.length ? Math.sin(gameTime * 2) * 0.6 : 0;
    if (a.id === 'daughter') { m.head.rotation.z = 0.35 + (Math.random() < 0.04 ? (Math.random() - 0.5) * 0.9 : 0); m.torso.rotation.x = 0.3 + Math.sin(gameTime * 1.3) * 0.05; }
    if (m.setJaw) m.setJaw(a.state === 'chase' ? 0.5 + Math.sin(gameTime * 9) * 0.3 : 0.08);
    m.digging = a.id === 'digger' && !moving && a.state === 'patrol';
    // kovalarken kafa kırılır gibi seğirir
    if (a.state === 'chase' && a.id !== 'daughter') { a.tw = (a.tw || 0) - dt; if (a.tw <= 0) { a.tw = 0.15 + Math.random() * 0.9; a.twz = (Math.random() - 0.5) * 0.9; } m.head.rotation.z += (a.twz - m.head.rotation.z) * Math.min(1, dt * 25); }
    else if (a.id !== 'daughter') m.head.rotation.z *= 0.9;
  }
}
function updateAgent(a, dt) {
  a.growlCd -= dt; a.atkT -= dt;
  const g = a.model.group;
  if (!a.active) { g.visible = false; return; }
  g.visible = true;
  a.breathT -= dt;
  if (a.stun <= 0 && a.breathT <= 0) {
    a.breathT = 2.6 + Math.random() * 2;
    const bsp = spatial(headPos(a), 14);
    if (bsp.vol > 0.02) { if (a.id === 'dog') sfx.dogGrowl({ ...bsp, vol: bsp.vol * 0.5 }); else if (a.id === 'daughter') (Math.random() < 0.5 ? sfx.giggle : sfx.sob).call(sfx, bsp); else sfx.breath(bsp); }
    if (a.state === 'patrol' && Math.random() < 0.25) agentSay(a, 'idle');
    if (a.id === 'digger' && a.state === 'patrol' && !a.path.length) sfx.dig(spatial(V(a.pos.x, a.y, a.pos.z), 30));
    if (a.id === 'daughter' && a.state === 'patrol' && Math.random() < 0.2) sfx.musicBox(spatial(headPos(a), 22));
  }
  if (a.stun > 0) {
    a.stun -= dt;
    if (a.id === 'dog') { g.rotation.z = Math.PI / 2 * 0.9; g.position.set(a.pos.x, a.y + 0.15, a.pos.z); }
    else { a.model.body.rotation.x += (-Math.PI / 2 - a.model.body.rotation.x) * Math.min(1, dt * 5); a.model.body.position.y = 0.2; g.position.set(a.pos.x, a.y, a.pos.z); }
    g.rotation.y = a.yaw;
    if (a.stun <= 0) {
      g.rotation.z = 0; a.model.body.position.y = 0; a.state = 'investigate'; a.investigateT = 3;
      setPath(a, player.pos.x, player.y, player.pos.z, true);
      agentSound(a, 'spot'); agentSay(a, 'wake');
    }
    return;
  }
  if (a.id !== 'dog') a.model.body.rotation.x += (0 - a.model.body.rotation.x) * Math.min(1, dt * 4);
  const sees = agentCanSee(a);
  if (sees) {
    if (a.state !== 'chase') { agentSound(a, 'spot'); a.growlCd = 5; agentSay(a, 'spot', true); }
    a.state = 'chase'; a.lastSeen = gameTime; a.lastKnown.set(player.pos.x, player.y, player.pos.z);
    if (a.id === 'dog') { a.barkT = (a.barkT || 0) - dt; if (a.barkT <= 0) { a.barkT = 1.4; sfx.bark(spatial(headPos(a), 30)); makeNoise(V(player.pos.x, player.y, player.pos.z), 30); } }
  }
  // Bekçinin tüfeği
  const pdist = Math.hypot(player.pos.x - a.pos.x, player.pos.z - a.pos.z);
  if (a.gun) {
    a.shotCd -= dt;
    if (a.aimT > 0) { a.aimT -= dt; a.yaw = Math.atan2(player.pos.x - a.pos.x, player.pos.z - a.pos.z); if (a.aimT <= 0) wardenShoot(a, sees, pdist); }
    else if (sees && a.state === 'chase' && a.shotCd <= 0 && pdist > 2.4 && pdist < 13) { a.aimT = 0.9; sfx.pump(spatial(headPos(a), 25)); }
    a.flashT -= dt; if (a.flashT <= 0) { a.model.flashMesh.visible = false; a.model.gunFlash.intensity = 0; }
  }
  let speed = a.spd[0];
  if (a.state === 'chase') {
    speed = a.spd[2];
    if (!sees && !(player.hidden && player.hideSeen) && gameTime - a.lastSeen > 3.5) {
      a.state = 'investigate'; a.investigateT = 4; setPath(a, a.lastKnown.x, a.lastKnown.y, a.lastKnown.z, true);
    } else {
      a.repath -= dt;
      if (a.repath <= 0) {
        a.repath = 0.35;
        if (player.hidden && player.hideSeen) setPath(a, player.hidden.x + player.hidden.face[0] * 1.2, player.hidden.L * LH, player.hidden.z + player.hidden.face[1] * 1.2);
        else if (sees) setPath(a, player.pos.x, player.y, player.pos.z, true);
        else setPath(a, a.lastKnown.x, a.lastKnown.y, a.lastKnown.z, true);
      }
    }
  } else if (a.state === 'investigate') {
    speed = a.spd[1];
    if (!a.path.length) { a.investigateT -= dt; a.yaw += Math.sin(gameTime * 1.5) * dt * 1.5; if (a.investigateT <= 0) { a.state = 'patrol'; a.wait = 1; } }
  } else if (!a.path.length) {
    a.wait -= dt;
    if (a.wait <= 0 && a.nodes.length) {
      let tries = 0, n;
      do { n = pick(a.nodes); tries++; } while (tries < 4 && Math.floor(n / (W * D)) !== levelOf(player.y) && Math.random() < 0.6);
      const np = nodePos(n); setPath(a, np.x, np.y, np.z); a.wait = 1.5 + Math.random() * 3;
    }
  }
  speed *= DIFF[diff].spd * a.speedMul;
  let moving = false;
  const near = pdist < a.reach + 0.9 && Math.abs(player.y - a.y) < 1.2 && !player.hidden;
  if (a.aimT > 0) { }
  else if (a.wait2 > 0) a.wait2 -= dt;
  else if (a.state === 'chase' && sees && near) {
    if (pdist > a.reach * 0.7) moving = moveAgentToward(a, player.pos.x, player.pos.z, speed, dt);
    else a.yaw = Math.atan2(player.pos.x - a.pos.x, player.pos.z - a.pos.z);
  } else if (a.path.length) {
    const np = nodePos(a.path[0]);
    const d = doorAt(np.L, np.cx, np.cz);
    if (d && !d.open) { setDoor(d, true, true); a.wait2 = 0.45; if (d.type === 'K') d.autoClose = 3; }
    else { moving = moveAgentToward(a, np.x, np.z, speed, dt); if (Math.hypot(np.x - a.pos.x, np.z - a.pos.z) < 0.2) a.path.shift(); }
  }
  a.y = groundY(a.pos.x, a.pos.z, a.y);
  animateAgent(a, moving, speed, dt);
  g.position.set(a.pos.x, a.y, a.pos.z); g.rotation.y = a.yaw;
  // Saldırı
  if (state === 'play' && a.atkT <= 0) {
    const inReach = !player.hidden && !player.inCar && pdist < a.reach && Math.abs(player.y - a.y) < 1.2;
    const inCarHit = player.inCar && Math.abs(car.v) < 1 && Math.hypot(car.x - a.pos.x, car.z - a.pos.z) < 2 && levelOf(a.y) === 1;
    const pulled = player.hidden && player.hideSeen && Math.hypot(player.hidden.x - a.pos.x, player.hidden.z - a.pos.z) < 1.9;
    if (inReach || inCarHit || pulled) {
      a.atkT = a.atkCd; a.atkAnim = 1;
      if (pulled) { unhide(); toast(`${a.name} seni dolaptan çekip çıkardı!`, 2); }
      attackSound(a);
      damagePlayer(Math.round(a.dmg * DIFF[diff].dmg), a);
    }
  }
}
function attackSound(a) {
  if (a.id === 'dog') sfx.bite();
  else if (a.id === 'daughter') { sfx.scissors(); sfx.scratch(); }
  else if (a.id === 'digger') sfx.shovelHit();
  else sfx.slam();
}
function wardenShoot(a, sees, dist) {
  const gp = V(0, 0, 0); a.model.gunTip.getWorldPosition(gp);
  sfx.shotgun(spatial(gp, 45));
  a.model.flashMesh.visible = true; a.model.gunFlash.intensity = 30; a.flashT = 0.08;
  a.shotCd = 3.2 + Math.random() * 1.5;
  makeNoise(gp, 50);
  if (!sees || player.hidden || state !== 'play') return;
  let p = clamp(1.15 - dist / 11, 0.15, 0.95);
  const moving = Math.hypot(joy.x, joy.y) > 0.2 || keys.w || keys.a || keys.s || keys.d;
  if (moving && (keys.shift || touchRun)) p *= 0.55; else if (moving) p *= 0.8;
  if (player.crouch) p *= 0.8;
  if (Math.random() < p) damagePlayer(Math.round(50 * DIFF[diff].dmg), a, 'Tüfekle vuruldun!');
  else { sfx.burst({ dur: 0.08, type: 'highpass', freq: 3000, vol: 0.3 }); toast('Iskaladı! Koş!', 1.2); }
}
function damagePlayer(n, by, msg) {
  if (state !== 'play') return;
  player.hp -= n; player.hurtT = 0; player.lastHitBy = by; sfx.hurt();
  flashScreen('#900', 0.55); recoil = 1.5;
  $('hpBar').classList.add('hit'); setTimeout(() => $('hpBar').classList.remove('hit'), 300);
  if (player.hp <= 0) { player.hp = 0; caught(by); }
  else toast(`${msg || (by ? by.name + ' saldırdı!' : 'Yaralandın!')}  -${n} can`, 1.6);
}
function updateHealth(dt) {
  player.hurtT += dt;
  const regen = Shop.has(save, 'hizli_iyilesme') ? 9 : 3;
  if (player.hurtT > 6 && player.hp < player.maxHp) player.hp = Math.min(player.maxHp, player.hp + dt * regen);
  const pct = player.hp / player.maxHp * 100;
  $('hpFill').style.width = pct + '%';
  $('hpFill').style.background = pct > 50 ? '#6fbf4a' : pct > 25 ? '#e0b34a' : '#d23a2a';
  $('hpNum').textContent = Math.ceil(player.hp);
}

// --- Soluk Kız ---
function updateGhost(dt) {
  const inBase = levelOf(player.y) === 0 && state === 'play' && !player.inCar;
  const gm = ghostM.group;
  if (!ghost.active) {
    if (!inBase) return;
    ghost.t -= dt; if (ghost.t > 0) return;
    for (let i = 0; i < 30; i++) {
      const ang = Math.random() * Math.PI * 2, r = 4 + Math.random() * 5;
      const x = player.pos.x + Math.sin(ang) * r, z = player.pos.z + Math.cos(ang) * r;
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), c = cellAt(0, cx, cz);
      if (SOLID.has(c) || c === '=' || c === 'E' || doorAt(0, cx, cz) || blockedCell[0][cz * W + cx]) continue;
      const gp = V(cx * CELL + 1, 0, cz * CELL + 1);
      if (!losClear(V(gp.x, 1.5, gp.z), camera.position)) continue;
      ghost.pos.copy(gp); ghost.active = true; ghost.life = 9; ghost.lookT = 0;
      gm.visible = true; gm.position.copy(gp);
      const gsp = spatial(V(gp.x, 1.5, gp.z), 18); sfx.whisper(gsp); if (Math.random() < 0.5) sfx.giggle(gsp); else sfx.sob(gsp);
      say(pick(GLINES), { pitch: 2, rate: 0.5, vol: 0.5 });
      break;
    }
    if (!ghost.active) ghost.t = 3;
    return;
  }
  ghost.life -= dt;
  gm.rotation.y = Math.atan2(camera.position.x - ghost.pos.x, camera.position.z - ghost.pos.z);
  gm.position.y = ghost.pos.y + Math.sin(gameTime * 2) * 0.05;
  ghostM.setOpacity(0.55 + Math.random() * 0.35);
  const dx = player.pos.x - ghost.pos.x, dz = player.pos.z - ghost.pos.z, dd = Math.hypot(dx, dz);
  if (dd > 1.2) { ghost.pos.x += dx / dd * 0.35 * dt; ghost.pos.z += dz / dd * 0.35 * dt; gm.position.x = ghost.pos.x; gm.position.z = ghost.pos.z; }
  const dir = V(0, 0, 0); camera.getWorldDirection(dir);
  const to = V(ghost.pos.x, 1.4, ghost.pos.z).sub(camera.position).normalize();
  const looking = dir.dot(to) > 0.94 && losClear(V(ghost.pos.x, 1.4, ghost.pos.z), camera.position);
  if (looking) ghost.lookT += dt; else ghost.lookT = Math.max(0, ghost.lookT - dt * 0.5);
  if (ghost.lookT > 1.4 || dd < 1.3 || !inBase) {
    if (inBase) { sfx.ghostScream(); flashScreen('#fff', 0.7); makeNoise(V(player.pos.x, player.y, player.pos.z), 60); toast('Soluk Kız çığlık attı! Herkes duydu!'); }
    ghost.active = false; gm.visible = false; ghost.t = (22 + Math.random() * 20) * DIFF[diff].ghost;
  } else if (ghost.life <= 0) { ghost.active = false; gm.visible = false; ghost.t = (18 + Math.random() * 20) * DIFF[diff].ghost; }
}
// --- Mezar ruhları ---
function killWisp(w, shot) {
  w.active = false; w.m.group.visible = false;
  if (shot) { sfx.wail({ vol: 0.6 }); toast('Ruh dağıldı.', 1.2); }
}
function updateWisps(dt) {
  const outside = levelOf(player.y) === 1 && !inVillage() && isOutside(Math.floor(player.pos.x / CELL), Math.floor(player.pos.z / CELL));
  const nearYard = outside && player.pos.x < 30;
  if (nearYard && player.pos.x < 16) completeMission('mezar');
  wispT -= dt * (nearYard ? 1 : outside ? 0.35 : 0);
  if (wispT <= 0 && state === 'play') {
    wispT = (14 + Math.random() * 18) * DIFF[diff].ghost;
    const w = wisps.find(x => !x.active);
    if (w) {
      const [gx, gz] = pick(GRAVES);
      w.active = true; w.life = 16; w.rise = 0; w.pos.set(gx, LH - 1.8, gz); w.target.set(player.pos.x, player.y + 1, player.pos.z);
      w.m.group.visible = true; sfx.wail(spatial(V(gx, LH + 1, gz), 40)); sfx.dig(spatial(V(gx, LH, gz), 30));
      if (Math.hypot(gx - player.pos.x, gz - player.pos.z) < 25) toast('Bir mezardan bir şey çıkıyor…', 2.2);
    }
  }
  for (const w of wisps) {
    if (!w.active) continue;
    w.life -= dt;
    const g = w.m.group;
    if (w.rise < 1) { w.rise += dt * 0.5; w.pos.y = LH - 1.8 + w.rise * 1.8; }
    else {
      if (outside) w.target.set(player.pos.x, player.y, player.pos.z);
      const dx = w.target.x - w.pos.x, dz = w.target.z - w.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.3) { w.pos.x += dx / d * 2.3 * dt; w.pos.z += dz / d * 2.3 * dt; }
      w.pos.y = LH + 0.2 + Math.sin(gameTime * 3) * 0.15;
      if (outside && d < 1 && state === 'play') { damagePlayer(Math.round(15 * DIFF[diff].dmg), { name: 'Mezar ruhu', id: 'wisp', model: w.m, height: 2 }); sfx.ghostScream(); killWisp(w); continue; }
    }
    g.position.copy(w.pos); g.rotation.y = Math.atan2(camera.position.x - w.pos.x, camera.position.z - w.pos.z);
    for (const m of w.m.mats) m.opacity = 0.35 + Math.random() * 0.3;
    if (w.life <= 0) killWisp(w);
  }
}

// =================== KORKU OLAYLARI ===================
let eventT = 25, thunderT = 30, lightning = 0;
function scaryEvent() {
  const L = levelOf(player.y), r = Math.random();
  if (Math.random() < 0.1) return screamer();
  if (inVillage()) {
    const sp = spatial(V(player.pos.x + (Math.random() - 0.5) * 40, LH + 2, player.pos.z + (Math.random() - 0.5) * 40), 60);
    const k = Math.random();
    if (k < 0.2) sfx.bellToll(sp); else if (k < 0.4) sfx.howl(sp); else if (k < 0.55) sfx.crow(sp); else if (k < 0.7) sfx.childCount(sp); else if (k < 0.85) sfx.reverseScream(sp); else { sfx.thud(sp); setTimeout(() => sfx.thud(sp), 600); }
    return;
  }
  const nearby = V(player.pos.x + (Math.random() - 0.5) * 16, player.y + 1.5, player.pos.z + (Math.random() - 0.5) * 16);
  const sp = spatial(nearby, 20);
  if (r < 0.15) sfx.musicBox(sp);
  else if (r < 0.28) sfx.distantScream();
  else if (r < 0.38 && !agents.some(a => a.state === 'chase')) { sfx.pianoStab(); flashScreen('#300', 0.25); }
  else if (r < 0.55) { // yakındaki açık bir kapı kendiliğinden çarpar
    const d = doors.filter(d => d.open && d.L === L && d.type !== 'C' && Math.hypot(doorPos(d).x - player.pos.x, doorPos(d).z - player.pos.z) < 14).sort(() => Math.random() - 0.5)[0];
    if (d) { d.open = false; sfx.slam(); sfx.doorClose(spatial(doorPos(d))); toast('Bir kapı çarptı…', 1.6); } else sfx.whisper(sp);
  } else if (r < 0.68) { for (const b of bulbs) if (b.pos.distanceTo(camera.position) < 14) b.dead = 1.2 + Math.random(); sfx.fuseOn(); }
  else if (r < 0.78) sfx.whisper(sp);
  else if (r < 0.88 && L < 3) { const up = V(player.pos.x + 3, (L + 1) * LH, player.pos.z); for (let i = 0; i < 4; i++) setTimeout(() => sfx.enemyStep(spatial(up, 14)), i * 450); }
  else sfx.laugh({ ...sp, vol: sp.vol * 0.5 });
}
function updateAtmosphere(dt) {
  eventT -= dt; if (eventT <= 0) { eventT = (inVillage() ? 8 : 16) + Math.random() * 22; scaryEvent(); }
  thunderT -= dt;
  if (thunderT <= 0) { thunderT = 25 + Math.random() * 40; lightning = 0.25; setTimeout(() => sfx.thunder(), 300 + Math.random() * 1200); }
  const outdoorsish = levelOf(player.y) === 1 && isOutside(Math.floor(player.pos.x / CELL), Math.floor(player.pos.z / CELL));
  if (lightning > 0) {
    lightning -= dt;
    const f = (Math.random() < 0.5 ? 1 : 0.3) * (outdoorsish || player.inCar ? 2.5 : 0.6);
    ambLight.intensity = (daylight ? 2.4 : 0.55) + f; ambLight.color.set(0xb0c0ff);
    if (lightning <= 0) applyDaylight(daylight);
  }
  // dışarıda sis daha açık
  const fogT = daylight ? 0.018 : inVillage() ? 0.034 : outdoorsish || player.inCar || drone.active ? 0.04 : 0.07;
  scene.fog.density += (fogT - scene.fog.density) * Math.min(1, dt * 2);
  const fc = daylight ? 0x2a2520 : outdoorsish || player.inCar ? 0x070a12 : 0x030203;
  scene.fog.color.lerp(new THREE.Color(fc), Math.min(1, dt * 2)); scene.background.copy(scene.fog.color);
  // jeneratör sesi
  if (power.gen.on) { const sp = spatial(V(71, LH + 1, 27), 40); if (!sfx.loops?.gen) sfx.loop('gen', { type: 'square', freq: 30, lp: 260, vol: 0, noise: 0.08 }); sfx.loopSet('gen', { vol: 0.15 * sp.vol }); }
}

// --- Konum duyurusu (5 dakikada bir) ---
function broadcastLocation() {
  sfx.alarm(); flashScreen('#600', 0.45, 1.2);
  $('broadcast').classList.add('on'); setTimeout(() => $('broadcast').classList.remove('on'), 4500);
  const p = V(player.pos.x, player.y, player.pos.z);
  for (const a of agents) {
    if (!a.active || a.stun > 0) continue;
    a.lastKnown.copy(p);
    if (setPath(a, p.x, p.y, p.z, true)) { a.state = 'investigate'; a.investigateT = 8; }
  }
  for (const w of wisps) if (w.active) w.target.copy(p);
  setTimeout(() => { for (const a of agents) agentSay(a, 'hear'); }, 1500);
}

// =================== HUD ===================
let heartT = 0;
function updateHUD(dt) {
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) $('toast').classList.remove('on'); }
  let fear = 0;
  for (const a of agents) if (a.state === 'chase' && a.stun <= 0) fear = Math.max(fear, clamp(1 - Math.hypot(player.pos.x - a.pos.x, player.pos.z - a.pos.z) / 16, 0.25, 1));
  fear = Math.max(fear, 1 - player.hp / player.maxHp > 0.6 ? 0.35 : 0);
  $('vignette').style.opacity = fear;
  if (fear > 0) { heartT -= dt; if (heartT <= 0) { sfx.heartbeat(0.5 + fear * 0.5); heartT = 0.9 - fear * 0.45; } }
  $('prompt').textContent = drone.active ? '' : player.hidden || player.inCar ? (player.inCar ? (inVillage() ? (hasItem('muska') ? 'Güneye sür! Çıkış bariyeri köyün sonunda.' : 'Durma… Davutlu seni izliyor.') : gate.open ? 'Ana kapıya sür ve kaç!' : 'Ana kapı kapalı! Şalter 2. katta.') : '') : promptFor(target);
  $('flyBtn').classList.toggle('hidden', held() !== 'drone' || player.inCar || drone.active);
  if (!isTouch && held() === 'drone' && !target && !drone.active && !player.inCar) $('prompt').textContent = '[U] Drone\'u uçur';
  $('cross').classList.toggle('act', !!target);
  const m = Math.floor(broadcastT / 60), s = Math.floor(broadcastT % 60);
  $('bcTimer').textContent = `${m}:${String(s).padStart(2, '0')}`;
  $('bcTimer').parentElement.classList.toggle('warn', broadcastT < 30);
  $('floorLbl').textContent = player.inCar ? `${Math.round(Math.abs(car.v) * 3.6)} km/sa` : inVillage() ? 'Davutlu' : (levelOf(player.y) === 1 && isOutside(Math.floor(player.pos.x / CELL), Math.floor(player.pos.z / CELL)) ? 'Bahçe' : LEVEL_NAMES[levelOf(player.y)]);
}

// =================== OYUN AKIŞI ===================
function resetDay() {
  player.pos.copy(SPAWN); player.y = 0; player.hidden = null; player.crouch = false; player.hp = player.maxHp; player.hurtT = 99; player.inCar = false;
  $('hideOverlay').classList.add('hidden'); $('hud').classList.remove('driving'); sfx.loopStop('engine');
  yaw = -Math.PI / 2; pitch = 0;
  for (const a of agents) {
    a.pos.set(a.spawn[0], 0, a.spawn[2]); a.y = a.spawn[1]; a.state = 'patrol'; a.path = []; a.stun = 0; a.wait = 2 + Math.random() * 3;
    a.lastSeen = -99; a.speedMul = 1 + (day - 1) * 0.05; a.aimT = 0; a.shotCd = 3; a.atkT = 1; a.model.group.rotation.z = 0;
    if (a.model.body) { a.model.body.rotation.x = 0; a.model.body.position.y = 0; }
  }
  ghost.active = false; ghostM.group.visible = false; ghost.t = 25 * DIFF[diff].ghost;
  for (const w of wisps) killWisp(w);
  if (cellDoor.open) cellDoor.open = false;
  broadcastT = BROADCAST_EVERY;
  if (drone.active) endDrone();
  for (const h of hags) if (h.active) killHag(h);
  ambush = null; car.dead = false; carM.glass.opacity = 0.75; setDriving(false); wasInVillage = false; villageT = 0;
  if (car.z > VZ0 - 2) { car.x = CAR_HOME.x; car.z = CAR_HOME.z; car.h = CAR_HOME.h; car.v = 0; }
  car.x = car.x; placeCar();
}
function newGame() {
  maxDays = Shop.has(save, 'ekstra_gun') ? 6 : 5;
  invSize = Shop.has(save, 'buyuk_canta') ? 20 : 10;
  player.maxHp = Shop.has(save, 'dayaniklilik') ? 150 : 100;
  inv = new Array(invSize).fill(null); selected = -1; ammo = Shop.has(save, 'baslangic_mermi') ? 10 : 0;
  if (Shop.has(save, 'guclu_fener')) { flash.distance = 28; flash.angle = Math.PI / 5; flash.intensity = 60; }
  else { flash.distance = 20; flash.angle = Math.PI / 6.2; flash.intensity = 40; }
  day = 1; goldThisRun = 0; gameTime = 0; round = 1; fotos = 0; hagKills = 0;
  for (const k of Object.keys(done)) delete done[k];
  for (const c of candles) { c.lit = false; c.fl.visible = false; c.bulb.base = 0; c.bulb.b.visible = false; }
  muskaGrave.dug = false; muskaGrave.digging = 0; muskaGrave.mound.scale.y = 0.35;
  VIL.fountain.used = 0; VIL.radio.led.material.color.set(0xff3010);
  for (const d of doors) {
    d.open = false; d.progress = 0; d.ang = d.closedAng; d.pivot.rotation.y = d.ang;
    d.unlocked = d.type === 'D';
    if (d.screwParts) { d.screws = 4; d.screwParts.plate.visible = true; d.screwParts.screws.forEach(s => s.visible = true); }
  }
  power.fuse = false; power.gen.fuel = false; power.gen.on = false; power.gen.tried = false; fuseBox.fuse.visible = false; fuseBox.led.material.color.set(0xff2010); power.genLed.material.color.set(0xff2010); sfx.loopStop('gen');
  breaker.pulled = false; breaker.handle.rotation.x = 0.5; breaker.led.material.color.set(0xff2010);
  gate.open = false; gate.opening = false; gate.t = 0;
  elev.L = 1; elev.y = LH; elev.target = 1; elev.moving = false;
  Object.assign(car, { x: CAR_HOME.x, z: CAR_HOME.z, h: CAR_HOME.h, v: 0, aku: false, lastik: false, benzin: false, steer: 0 });
  applyDaylight(Shop.has(save, 'gun_isigi'));
  let slot = 0;
  for (const w of ['ak47', 'm416']) if (Shop.has(save, w)) { inv[slot++] = w; ammo = MAX_AMMO; }
  if (Shop.has(save, 'drone')) inv[slot] = 'drone', slot++;
  if (slot) selected = 0;
  // mağazadan alınmış ilk yardım çantaları
  let meds = Math.min(save.medkits || 0, 5);
  while (meds > 0 && freeSlot() >= 0) { inv[freeSlot()] = 'ilk_yardim'; meds--; save.medkits--; }
  Shop.save(save);
  placeItems(); resetDay(); updateHand(); renderHotbar(); renderObjective();
  $('dayLbl').textContent = `${day}. GÜN`;
  startIntro();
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
  goLandscape(); sfx.init(); sfx.startAmbient();
  state = 'play'; showScreen(null);
  $('hud').classList.remove('hidden');
  if (isTouch) $('touch').classList.remove('hidden'); else lockPointer();
}
function lockPointer() { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { } }
function pauseGame() {
  if (state !== 'play') return;
  state = 'paused'; showScreen('pause'); keys.use = false; keys.fire = false; shutUp();
  if (document.pointerLockElement) document.exitPointerLock();
}
let catcher = null;
function caught(by) {
  if (state !== 'play') return;
  if (player.hidden) { $('hideOverlay').classList.add('hidden'); player.hidden = null; }
  if (player.inCar) exitCar();
  if (drone.active) endDrone();
  catcher = by && by.model ? by : warden;
  state = 'caught'; caughtT = 0; sfx.jumpscare(); $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
  setTimeout(() => { if (catcher.id && LINES[catcher.id]) agentSay(catcher, 'caught', true); else if (catcher.id === 'dog') sfx.bark(); else { sfx.ghostScream(); sfx.screech(); } }, 250);
  flashScreen('#a00', 0.5, 0.6);
  if (catcher.id === 'wisp' || catcher.id === 'hag') { catcher.model.group.visible = true; }
}
function afterCaught() {
  day++;
  if (catcher && (catcher.id === 'wisp' || catcher.id === 'hag')) catcher.model.group.visible = false;
  if (day > maxDays) return endGame();
  const t = held();
  if (t) { spawnItem(t, player.pos.x, player.y + 0.01, player.pos.z); inv[selected] = null; selected = -1; updateHand(); }
  resetDay(); $('dayLbl').textContent = `${day}. GÜN`;
  $('fade').style.opacity = 0; state = 'play'; $('hud').classList.remove('hidden'); if (isTouch) $('touch').classList.remove('hidden');
  bigText(`${day}. GÜN`, 2.4); sfx.dayBell(); renderHotbar();
  setTimeout(() => toast(`${catcher ? catcher.name : 'Biri'} seni yakaladı. Hücrede uyandın.${t ? ` Elindeki ${ITEM[t].name.toLowerCase()} düştüğün yerde kaldı.` : ''}`, 4), 1500);
}
function win() {
  if (state !== 'play') return;
  completeMission('kac2');
  state = 'end'; $('villageBanner').classList.remove('on');
  const g = 500 + 100 * (maxDays - day);
  goldThisRun += g; Shop.addGold(save, g); save.escapes = (save.escapes || 0) + 1; Shop.save(save);
  sfx.win(); sfx.horn(); sfx.stopAmbient(); setTimeout(() => sfx.stopAllLoops(), 2500);
  setTimeout(() => {
    $('endTitle').textContent = 'KAÇTIN!';
    $('endText').textContent = `${day}. günde muskayla Davutlu köyünden çıktın. Arkanda, yolun ortasında yüzlerce Kara Gelin durup seni izledi. Tamamlanan görev: ${Object.keys(done).length}/${MISSIONS.length}. Bu oyunda kazandığın altın: ${goldThisRun}. Toplam: ${save.gold}.`;
    showScreen('endScreen'); $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
    if (document.pointerLockElement) document.exitPointerLock();
  }, 2500);
}
function endGame() {
  state = 'end'; sfx.stopAmbient(); sfx.stopAllLoops();
  $('endTitle').textContent = 'OYUN BİTTİ';
  $('endText').textContent = `${maxDays} gün doldu. Ev seni sonsuza dek içine kapattı… Kazandığın altın: ${goldThisRun}.`;
  showScreen('endScreen'); $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
  $('fade').style.opacity = 0;
  if (document.pointerLockElement) document.exitPointerLock();
}

// =================== GÖRÜŞ: 1. / 3. ŞAHIS ===================
let view3 = false;
let pm = makePlayer(save.hero || 'erkek'); pm.group.visible = false; scene.add(pm.group);
function setHero(kind) {
  save.hero = kind; Shop.save(save);
  if (pm.kind !== kind) { scene.remove(pm.group); pm = makePlayer(kind); pm.group.visible = false; scene.add(pm.group); }
  for (const b of document.querySelectorAll('[data-hero]')) b.classList.toggle('on', b.dataset.hero === kind);
}
function toggleView() {
  view3 = !view3; sfx.ui();
  toast(view3 ? '3. şahıs görünüm' : '1. şahıs görünüm', 1.2);
  for (const b of document.querySelectorAll('[data-act=cam],[data-car=cam]')) b.classList.toggle('on', view3);
}
function thirdPersonCam(dt) {
  const L0 = levelOf(player.y);
  const head = V(player.pos.x, player.y + player.eye + 0.2, player.pos.z);
  const cp = Math.cos(pitch), fx = -Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = -Math.cos(yaw) * cp;
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const want = V(head.x - fx * 3 + rx * 0.45, head.y - fy * 3 + 0.35, head.z - fz * 3 + rz * 0.45);
  const outside = L0 === 1 && (player.pos.z >= D * CELL || isOutside(Math.floor(player.pos.x / CELL), Math.floor(player.pos.z / CELL)));
  let free = 1;
  for (let i = 1; i <= 16; i++) {
    const t = i / 16, x = head.x + (want.x - head.x) * t, y = head.y + (want.y - head.y) * t, z = head.z + (want.z - head.z) * t;
    if (solidPoint(x, y, z, outside ? undefined : L0) || (!outside && y > L0 * LH + LH - 0.15)) { free = Math.max(0, (i - 1.6) / 16); break; }
  }
  camera.position.set(head.x + (want.x - head.x) * free, head.y + (want.y - head.y) * free, head.z + (want.z - head.z) * free);
}
function updatePlayerModel(moving, running) {
  const show = (view3 && !player.inCar && !player.hidden) || drone.active;
  pm.group.visible = show; if (!show) return;
  pm.group.position.set(player.pos.x, player.y, player.pos.z); pm.group.rotation.y = yaw + Math.PI;
  pm.crouch = player.crouch;   // iskelet çömelir (diz ve kalça bükülür)
  pm.arms[0].rotation.x = 0; pm.arms[1].rotation.x = held() ? -1.2 : 0;   // yürüyüş salınımını iskelet kendisi yapar
}

// =================== ARABA KONSOLU (dokunmatik) ===================
const carIn = { left: false, right: false, gas: false, brake: false, rev: false };
function setDriving(on) {
  $('hud').classList.toggle('driving', on); $('touch').classList.toggle('driving', on);
  if (!on) for (const k in carIn) carIn[k] = false;
}

// =================== DRONE ===================
const droneM = makeDrone(); droneM.group.visible = false; scene.add(droneM.group);
const droneIn = { fwd: false, back: false, left: false, right: false, up: false, down: false };
const drone = { active: false, pos: V(0, 0, 0), battery: 150, saveYaw: 0, savePitch: 0, noiseT: 0, max: 0 };
const DRONE_RANGE = 80;
function startDrone() {
  if (drone.active || player.inCar || player.hidden || state !== 'play') return;
  if (held() !== 'drone') { if (hasItem('drone')) { selectSlot(inv.indexOf('drone')); } else { toast('Drone\'un yok. Mağazada: Ekipman.', 2); return; } }
  drone.active = true; drone.battery = 150; drone.max = 0;
  drone.saveYaw = yaw; drone.savePitch = pitch;
  drone.pos.set(player.pos.x - Math.sin(yaw) * 0.7, player.y + 1.3, player.pos.z - Math.cos(yaw) * 0.7);
  if (solidPoint(drone.pos.x, drone.pos.y, drone.pos.z, levelOf(player.y))) drone.pos.set(player.pos.x, player.y + 1.3, player.pos.z);
  sfx.loop('drone', { type: 'sawtooth', freq: 175, lp: 2200, vol: 0.05, noise: 0.02 });
  $('hud').classList.add('droning'); $('touch').classList.add('droning'); $('droneHud').classList.remove('hidden');
  toast(isTouch ? 'Drone havada! İLERİ/GERİ/SOL/SAĞ ile uç, YUKARI/AŞAĞI ile yüksel. İNDİR ile geri dön.' : 'Drone havada! W/S ileri-geri, A/D dön, Boşluk yüksel, C alçal, fareyle bak. U ile indir.', 4);
  updateHand();
}
function endDrone(msg) {
  if (!drone.active) return;
  drone.active = false; droneM.group.visible = false; sfx.loopStop('drone');
  yaw = drone.saveYaw; pitch = drone.savePitch;
  $('hud').classList.remove('droning'); $('touch').classList.remove('droning'); $('droneHud').classList.add('hidden');
  for (const k in droneIn) droneIn[k] = false;
  if (msg) toast(msg, 2);
  updateHand();
}
function updateDrone(dt) {
  const f = (keys.w || keys.arrowup || droneIn.fwd ? 1 : 0) - (keys.s || keys.arrowdown || droneIn.back ? 1 : 0) + (-joy.y);
  const turn = (keys.d || keys.arrowright || droneIn.right ? 1 : 0) - (keys.a || keys.arrowleft || droneIn.left ? 1 : 0) + joy.x * 0.6;
  const up = (keys[' '] || droneIn.up ? 1 : 0) - (keys.c || keys.control || keys.shift || droneIn.down ? 1 : 0);
  yaw -= clamp(turn, -1, 1) * 1.8 * dt;
  const sp = 7 * clamp(f, -1, 1) * dt;
  const p = drone.pos, L0 = Math.floor((p.y + 0.01) / LH);
  const tryMove = (nx, ny, nz) => {
    const out = nz >= D * CELL || isOutside(Math.floor(nx / CELL), Math.floor(nz / CELL));
    for (const [ox, oz] of [[0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22], [0, 0]]) if (solidPoint(nx + ox, ny, nz + oz, out ? undefined : Math.floor((ny + 0.01) / LH))) return false;
    if (!out) { const L = Math.floor((ny + 0.01) / LH), c = cellAt(L, Math.floor(nx / CELL), Math.floor(nz / CELL)); if (ny - L * LH > LH - 0.25 && c !== '=' && c !== 'E' && cellAt(L + 1, Math.floor(nx / CELL), Math.floor(nz / CELL)) !== '=') return false; }
    if (out && ny > LH + 40) return false;
    return true;
  };
  const nx = p.x - Math.sin(yaw) * sp, nz = p.z - Math.cos(yaw) * sp;
  if (tryMove(nx, p.y, p.z)) p.x = nx;
  if (tryMove(p.x, p.y, nz)) p.z = nz;
  const ny = p.y + up * 3.5 * dt;
  if (up && tryMove(p.x, ny, p.z)) p.y = ny;
  const dist = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
  drone.max = Math.max(drone.max, dist);
  if (drone.max > 25) completeMission('drone');
  if (dist > DRONE_RANGE) { const k = DRONE_RANGE / dist; p.x = player.pos.x + (p.x - player.pos.x) * k; p.z = player.pos.z + (p.z - player.pos.z) * k; if (Math.random() < 0.1) sfx.radioStatic(0.3); }
  drone.battery -= dt;
  droneM.group.visible = false;
  droneM.props.forEach((pr, i) => pr.rotation.y += dt * (i % 2 ? 60 : -60));
  camera.position.copy(p); camera.rotation.set(pitch, yaw, 0, 'YXZ');
  sfx.loopSet('drone', { freq: 170 + Math.abs(f) * 40 + Math.abs(up) * 30 });
  drone.noiseT -= dt; if (drone.noiseT <= 0) { drone.noiseT = 1.5; makeNoise(p.clone(), 7); }
  $('droneBat').textContent = Math.max(0, Math.ceil(drone.battery));
  $('droneDist').textContent = Math.round(dist);
  $('droneAlt').textContent = Math.max(0, (p.y - levelOf(p.y) * LH)).toFixed(1);
  $('droneHud').classList.toggle('low', drone.battery < 25 || dist > DRONE_RANGE * 0.85);
  if (drone.battery <= 0) endDrone('Drone\'un pili bitti, geri döndü.');
}

// =================== DAVUTLU: KÖY HAYALETLERİ (Kara Gelinler) ===================
const hags = Array.from({ length: 34 }, (_, i) => { const m = makeHag(['gelin', 'bataklik', 'yanmis'][i % 3]); m.group.visible = false; scene.add(m.group); return { m, active: false, pos: V(0, 0, 0), rise: 0, life: 0, horde: false, ang: 0, twitch: 0, sayT: 0 }; });
let hagT = 6, villageT = 0, wasInVillage = false, ambush = null;
const inVillage = () => player.pos.z > VZ0 + 0.5;
function spawnHag(x, z, horde = false) {
  const h = hags.find(q => !q.active); if (!h) return null;
  Object.assign(h, { active: true, rise: 0, life: horde ? 999 : 22 + Math.random() * 10, horde, twitch: 0, sayT: 2 + Math.random() * 4 });
  h.pos.set(x, LH - 2.6, z); h.m.group.visible = true; h.m.group.position.copy(h.pos);
  return h;
}
function killHag(h, shot) {
  h.active = false; h.m.group.visible = false;
  if (shot) { sfx.reverseScream(spatial(V(h.pos.x, LH + 2, h.pos.z), 40)); hagKills++; if (hagKills >= 5) completeMission('hayalet'); toast('Kara Gelin dağıldı… ama geri gelecek.', 1.4); makeNoise(V(h.pos.x, LH, h.pos.z), 10); }
}
function playerFwd() { return player.inCar ? [Math.sin(car.h), Math.cos(car.h)] : [-Math.sin(yaw), -Math.cos(yaw)]; }
function updateHags(dt) {
  const inV = inVillage();
  if (inV && state === 'play' && !ambush) {
    villageT += dt; hagT -= dt;
    if (hagT <= 0) {
      hagT = (5 + Math.random() * 6) * DIFF[diff].ghost;
      if (hags.filter(h => h.active).length < 6) {
        const [fx, fz] = playerFwd();
        for (let k = 0; k < 10; k++) {
          const d = 26 + Math.random() * 26, lat = (Math.random() - 0.5) * 26;
          const x = player.pos.x + fx * d + fz * lat, z = player.pos.z + fz * d - fx * lat;
          if (z < VZ0 + 6 || VIL.solidAt(x, LH + 1, z)) continue;
          spawnHag(x, z); sfx.wail(spatial(V(x, LH + 2, z), 60)); break;
        }
      }
    }
  }
  const shielded = hasItem('muska');
  for (const h of hags) {
    if (!h.active) continue;
    const g = h.m.group;
    if (h.rise < 1) { h.rise = Math.min(1, h.rise + dt * (h.horde ? 0.7 : 0.9)); h.pos.y = LH - 2.6 + h.rise * 2.6; }
    if (!h.horde) {
      h.life -= dt;
      if (!inV || h.life <= 0) { killHag(h); continue; }
      const tx = player.inCar ? car.x : player.pos.x, tz = player.inCar ? car.z : player.pos.z;
      const dx = tx - h.pos.x, dz = tz - h.pos.z, d = Math.hypot(dx, dz);
      if (h.rise >= 1) {
        const spd = (player.inCar ? 7.5 : 3.4) * DIFF[diff].spd * (shielded && d < 7 ? -0.6 : 1);
        if (d > 0.5) { h.pos.x += dx / d * spd * dt; h.pos.z += dz / d * spd * dt; }
        h.pos.y = LH + Math.sin(gameTime * 2 + h.ang) * 0.08;
      }
      h.sayT -= dt; if (h.sayT <= 0) { h.sayT = 3 + Math.random() * 5; const sp = spatial(V(h.pos.x, LH + 2, h.pos.z), 30); if (Math.random() < 0.5) sfx.whisper(sp); else sfx.sob(sp); }
      if (shielded && d < 6 && h.rise >= 1 && Math.random() < dt * 0.6) { sfx.wail(spatial(V(h.pos.x, LH + 2, h.pos.z), 30)); killHag(h); toast('Muska yandı gibi ısındı. Kara Gelin geri çekildi.', 1.8); continue; }
      if (!shielded && h.rise >= 1 && d < (player.inCar ? 2.3 : 1.2) && state === 'play') {
        sfx.screech(); flashScreen('#000', 0.6, 0.4);
        if (player.inCar) { car.v *= 0.25; sfx.crash(); damagePlayer(Math.round(10 * DIFF[diff].dmg), { name: 'Kara Gelin', id: 'hag', model: h.m, height: 2.6 }, 'Kara Gelin arabanın camına yapıştı!'); }
        else damagePlayer(Math.round(15 * DIFF[diff].dmg), { name: 'Kara Gelin', id: 'hag', model: h.m, height: 2.6 }, 'Kara Gelin sana dokundu!');
        killHag(h); continue;
      }
    }
    g.position.copy(h.pos);
    const cx = camera.position.x - h.pos.x, cz = camera.position.z - h.pos.z;
    g.rotation.y = Math.atan2(cx, cz);
    h.twitch -= dt; if (h.twitch <= 0) { h.twitch = 0.2 + Math.random() * 1.2; h.m.head.rotation.z = (Math.random() - 0.5) * 1.1; h.m.head.rotation.x = (Math.random() - 0.5) * 0.5; }
    h.m.arms[0].rotation.x = -1.25 + Math.sin(gameTime * 3 + h.ang) * 0.15; h.m.arms[1].rotation.x = -1.25 + Math.cos(gameTime * 2.6 + h.ang) * 0.15;
  }
}
function onEnterVillage() {
  villageT = 0; hagT = 4;
  showBanner(); completeMission('koy');
  if (round === 1) completeMission('kac');
  sfx.bellToll(); setTimeout(() => sfx.crow(), 2500);
  for (const w of wisps) killWisp(w);
}

// --- Pusu: 20-30 hayalet etrafını sarar, biri kafana vurur ---
function startAmbush() {
  if (ambush || state !== 'play') return;
  if (drone.active) endDrone();
  if (player.hidden) unhide();
  completeMission('koy_yol');
  ambush = { t: 0, n: 0, hit: false, cx: player.inCar ? car.x : player.pos.x, cz: player.inCar ? car.z : player.pos.z, base: player.inCar ? car.h + Math.PI : yaw, turned: false };
  for (const h of hags) if (h.active) killHag(h);
  state = 'ambush'; keys.use = false; keys.fire = false;
  $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
  if (player.inCar) { car.dead = true; sfx.loopStop('engine'); sfx.engineDie(); }
  toast('', 0.01);
}
function updateAmbush(dt) {
  const A = ambush; A.t += dt;
  // araba durur, farlar titreyip söner
  if (player.inCar) {
    car.v *= Math.pow(0.15, dt); car.x += Math.sin(car.h) * car.v * dt; car.z += Math.cos(car.h) * car.v * dt; placeCar();
    carM.headLight.intensity = A.t < 2.5 ? (Math.random() < 0.5 ? 0 : 60) : 0; carM.lightM.color.set(carM.headLight.intensity ? 0xfff0c0 : 0x222211);
    A.cx = car.x; A.cz = car.z;
  }
  if (A.t > 0.8 && !A.choir) { A.choir = true; sfx.horde(); sfx.loop('choir', { type: 'triangle', freq: 98, lp: 700, vol: 0.09, noise: 0.03 }); bigText('ETRAFIN SARILDI', 2.2, 'red'); }
  const N = 28;
  while (A.n < N && A.t > 1 + A.n * 0.13) {
    const a = A.n / N * Math.PI * 2 + Math.random() * 0.1;
    const h = spawnHag(A.cx + Math.sin(a) * 22, A.cz + Math.cos(a) * 22, true); if (h) h.ang = a;
    A.n++;
  }
  const r = Math.max(3.4, 22 - Math.max(0, A.t - 1.2) * 2.4);
  for (const h of hags) if (h.active && h.horde && h !== A.behind) { h.ang += dt * 0.12; h.pos.x = A.cx + Math.sin(h.ang) * r; h.pos.z = A.cz + Math.cos(h.ang) * r; }
  if (A.t > 2 && Math.random() < dt * 1.5) sfx.whisper({ vol: 0.8, pan: Math.random() * 2 - 1 });
  // kamera: önce etrafına bakar, sonra arkasındakini görür
  const seat = player.inCar ? V(car.x - Math.cos(car.h) * 0.4, LH + 1.25, car.z + Math.sin(car.h) * 0.4) : V(player.pos.x, player.y + 1.6, player.pos.z);
  if (player.inCar) { carM.glass.opacity = 0.12; pm.group.visible = false; }
  let yw = A.base + Math.sin(A.t * 0.45) * 1.3;
  if (A.t > 8 && !A.turned) {
    A.turned = true; say('Arkanda…', { pitch: 0.1, rate: 0.5 });
    A.behind = spawnHag(A.cx - Math.sin(A.base + Math.PI) * 1.8, A.cz - Math.cos(A.base + Math.PI) * 1.8, true);
    if (A.behind) { A.behind.rise = 1; A.behind.pos.y = LH; }
  }
  if (A.t > 8.6) { const k = Math.min(1, (A.t - 8.6) / 0.35); yw = A.base + Math.sin(8.6 * 0.45) * 1.3 * (1 - k) + Math.PI * k; if (!A.screech) { A.screech = true; sfx.screech(); sfx.jumpscare(); } }
  if (A.behind) { const bx = seat.x - Math.sin(yw) * 0.75, bz = seat.z - Math.cos(yw) * 0.75; if (A.t > 8.6) { A.behind.pos.set(bx, seat.y - 2.42 + 0.05, bz); } }
  let roll = 0, drop = 0;
  if (A.t > 9.4 && !A.hit) { A.hit = true; sfx.headHit(); flashScreen('#fff', 1, 1.2); sfx.loopStop('choir'); }
  if (A.t > 9.4) { const k = Math.min(1, (A.t - 9.4) / 1.2); roll = k * 1.2; drop = k * (player.inCar ? 0.3 : 1.2); $('fade').style.opacity = Math.min(1, (A.t - 9.6) / 1.2); }
  if (A.t > 10.6 && !A.txt) { A.txt = true; bigText('BAYILDIN…', 2.5, 'red'); }
  camera.position.set(seat.x, seat.y - drop, seat.z);
  camera.rotation.set(A.t > 8.6 ? 0.05 : -0.05, yw, roll, 'YXZ');
  for (const h of hags) if (h.active) { h.m.group.position.copy(h.pos); h.m.group.rotation.y = Math.atan2(camera.position.x - h.pos.x, camera.position.z - h.pos.z); if (h.rise < 1) { h.rise = Math.min(1, h.rise + dt * 0.7); h.pos.y = LH - 2.6 + h.rise * 2.6; } if (Math.random() < dt * 2) h.m.head.rotation.z = (Math.random() - 0.5) * 1.2; }
  if (A.t > 13) wakeAfterAmbush();
}
function wakeAfterAmbush() {
  for (const h of hags) if (h.active) killHag(h);
  ambush = null; car.dead = false; carM.glass.opacity = 0.75; sfx.loopStop('choir');
  if (player.inCar) { player.inCar = false; sfx.loopStop('engine'); setDriving(false); }
  carM.lightM.color.set(0x333322); carM.headLight.intensity = 0;
  const first = round === 1;
  if (!first) { day++; if (day > maxDays) return endGame(); }
  if (first) setupRound2();
  else {
    car.x = CAR_HOME.x; car.z = CAR_HOME.z; car.h = CAR_HOME.h; car.v = 0;
    gate.open = false; gate.opening = false; gate.t = 0; breaker.pulled = false; breaker.handle.rotation.x = 0.5; breaker.led.material.color.set(0xff2010);
    delete done.salter2;
  }
  resetDay(); $('dayLbl').textContent = `${day}. GÜN`;
  $('fade').style.opacity = 0; state = 'play'; $('hud').classList.remove('hidden'); if (isTouch) $('touch').classList.remove('hidden');
  updateHand(); renderHotbar(); renderObjective();
  if (first) {
    bigText('2. KAÇIŞ', 2.6, 'red'); sfx.dayBell();
    setTimeout(() => toast('Hücrede uyandın. Kafan kanıyor. Arabayı yine söktüler, anahtarı aldılar.', 5), 1600);
    setTimeout(() => toast('Köyden muskasız çıkılmaz. Muhtarlıktaki radyo ya da Bekçinin günlüğü bir şey biliyor olabilir…', 6), 7200);
  } else {
    bigText(`${day}. GÜN`, 2.4); sfx.dayBell();
    setTimeout(() => toast('Yine bayıldın. Muska olmadan Davutlu seni bırakmaz.', 4), 1500);
  }
}
function setupRound2() {
  round = 2;
  Object.assign(car, { x: CAR_HOME.x, z: CAR_HOME.z, h: CAR_HOME.h, v: 0, aku: false, lastik: false, benzin: false, steer: 0 });
  gate.open = false; gate.opening = false; gate.t = 0;
  breaker.pulled = false; breaker.handle.rotation.x = 0.5; breaker.led.material.color.set(0xff2010);
  const ki = inv.indexOf('araba_anahtari'); if (ki >= 0) { inv[ki] = null; if (selected === ki) selected = -1; }
  const d = cellDoor; d.open = false; d.progress = 0; d.unlocked = false; d.ang = d.closedAng; d.pivot.rotation.y = d.ang;
  if (d.screwParts) { d.screws = 4; d.screwParts.plate.visible = true; d.screwParts.screws.forEach(s => s.visible = true); }
  placeRound2Items();
  for (const a of agents) a.speedMul = 1.15;
}

// =================== GİRİŞ SAHNESİ: Davutlu'ya varış ===================
let intro = null;
const introHag = makeHag('gelin'); introHag.group.visible = false; scene.add(introHag.group);
function startIntro() {
  goLandscape(); sfx.init(); sfx.startAmbient();
  state = 'intro'; showScreen(null); $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
  $('skipIntro').classList.remove('hidden'); $('fade').style.opacity = 0;
  intro = { t: 0, z: 335, keep: { aku: car.aku, lastik: car.lastik, benzin: car.benzin } };
  car.aku = car.lastik = car.benzin = true;
  carM.lightM.color.set(0xfff0c0); carM.headLight.intensity = 70; carM.glass.opacity = 0.75;
  sfx.loop('engine', { type: 'sawtooth', freq: 120, lp: 900, vol: 0.09, noise: 0.03 });
  introHag.group.visible = true; introHag.group.position.set(roadX(104), LH, 104); introHag.group.rotation.y = 0;
  setTimeout(() => { if (state === 'intro') showBanner(); }, 900);
}
function updateIntro(dt) {
  const I = intro; I.t += dt;
  const sp = I.z > 112 ? 17 : Math.max(0, 17 - (112 - I.z) * 4);
  I.z -= sp * dt;
  const x = roadX(I.z), dx = roadX(I.z - 1) - x;
  car.x = x; car.z = I.z; car.h = Math.atan2(dx, -1); placeCar();
  carM.wheels.forEach(w => { w.children[0].rotation.x += sp * dt / 0.38; });
  const fx = Math.sin(car.h), fz = Math.cos(car.h);
  if (I.t < 4.5) { // yandan sinematik
    camera.position.set(car.x + 7, LH + 2.2, car.z - 6); camera.lookAt(car.x, LH + 1, car.z);
  } else {
    camera.position.set(car.x - fx * 6.5, LH + 2.8, car.z - fz * 6.5); camera.lookAt(car.x + fx * 6, LH + 1.2, car.z + fz * 6);
  }
  if (I.t > 3 && Math.random() < dt * 0.3) sfx.crow();
  introHag.group.rotation.y = Math.atan2(camera.position.x - introHag.group.position.x, camera.position.z - introHag.group.position.z);
  if (Math.random() < dt * 3) introHag.head.rotation.z = (Math.random() - 0.5) * 1.1;
  if (I.z < 116 && !I.brake) { I.brake = true; sfx.burst({ dur: 1.4, type: 'highpass', freq: 2500, vol: 0.5 }); sfx.screech(); }
  if (I.z < 110 && !I.black) { I.black = true; sfx.jumpscare(); flashScreen('#fff', 0.9, 0.3); setTimeout(() => { if (intro) $('fade').style.opacity = 1; }, 250); }
  if (I.black && I.t > 0 && I.z < 110) { I.after = (I.after || 0) + dt; if (I.after > 2.2) endIntro(); }
  sfx.loopSet('engine', { freq: 40 + sp * 7, vol: 0.08 });
}
function endIntro() {
  if (!intro) return;
  const k = intro.keep; intro = null;
  sfx.loopStop('engine'); introHag.group.visible = false; $('skipIntro').classList.add('hidden'); $('villageBanner').classList.remove('on');
  Object.assign(car, { x: CAR_HOME.x, z: CAR_HOME.z, h: CAR_HOME.h, v: 0, aku: k.aku, lastik: k.lastik, benzin: k.benzin, steer: 0 });
  carM.lightM.color.set(0x333322); carM.headLight.intensity = 0; placeCar();
  $('fade').style.opacity = 0;
  startPlay();
  bigText(`${day}. GÜN`, 2.4); sfx.dayBell();
  setTimeout(() => toast('Arabanın önüne bir şey çıktı… Hücrede uyandın. Masadaki tornavidayı al ve kapının vidalarını sök.', 5), 1800);
}
let bannerTimer = null;
function showBanner() {
  const b = $('villageBanner'); b.classList.add('on'); clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.remove('on'), 6000);
}

// =================== ANİ YÜZ (bilinçaltı korku) ===================
let screamerURL = null;
function screamer() {
  if (!screamerURL) screamerURL = screamerImage();
  const url = Math.random() < 0.8 ? SCREAMERS[Math.floor(Math.random() * SCREAMERS.length)] : screamerURL;
  const el = $('screamer'); el.style.backgroundImage = `url(${url})`; el.classList.add('on');
  sfx.screech(); setTimeout(() => el.classList.remove('on'), 140 + Math.random() * 80);
}

// --- Günlük ---
function openNote() {
  if (state !== 'play') return;
  overlayFrom = 'play'; state = 'note'; keys.use = false; showScreen('note');
  if (document.pointerLockElement) document.exitPointerLock();
  sfx.whisper();
}

// =================== GÜNCELLEMELER ===================
const keys = {};
let usePrev = false, joy = { x: 0, y: 0 }, touchRun = false;
function updatePlayer(dt) {
  if (player.hidden) { camera.position.set(player.pos.x, player.y + 1.55, player.pos.z); return; }
  const fwd = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) + (-joy.y);
  const str = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x;
  const mag = Math.hypot(fwd, str);
  const running = (keys.shift || touchRun) && !player.crouch && mag > 0.1;
  const speed = player.crouch ? 1.4 : running ? 4.3 : 2.5;
  let mx = 0, mz = 0;
  if (mag > 0.05 && !(elev.moving && elev.rider)) {
    const n = Math.min(1, mag) / mag, f = fwd * n, s = str * n;
    mx = (-Math.sin(yaw) * f + Math.cos(yaw) * s) * speed * dt;
    mz = (-Math.cos(yaw) * f - Math.sin(yaw) * s) * speed * dt;
  }
  const p = { x: player.pos.x + mx, z: player.pos.z + mz };
  collide(p, 0.3, levelOf(player.y));
  player.pos.x = p.x; player.pos.z = p.z;
  if (!(elev.moving && inElevCell(p.x, p.z))) { const gy = groundY(p.x, p.z, player.y); player.y += (gy - player.y) * Math.min(1, dt * 15); }
  const moved = Math.hypot(mx, mz) / dt;
  player.eye += ((player.crouch ? 0.75 : 1.6) - player.eye) * Math.min(1, dt * 10);
  if (moved > 0.3) {
    player.bob += dt * (running ? 13 : 8.5);
    player.stepT -= dt;
    if (player.stepT <= 0) {
      player.stepT = running ? 0.32 : player.crouch ? 0.7 : 0.5;
      sfx.step({ vol: player.crouch ? 0.4 : running ? 1.3 : 0.8 });
      if (running) makeNoise(V(player.pos.x, player.y, player.pos.z), Shop.has(save, 'sessiz_ayakkabi') ? 7 : 14);
    }
  }
  const L = levelOf(player.y);
  for (const c of creaky) {
    c.cd -= dt;
    if (c.L === L && Math.abs(player.pos.x - c.x) < 0.65 && Math.abs(player.pos.z - c.z) < 0.4 && c.cd <= 0 && moved > 0.3) {
      c.cd = 2.5; sfx.floorCreak({ vol: 1 }); makeNoise(V(c.x, player.y, c.z), player.crouch ? 9 : 18);
    }
  }
  if (L === 1 && isOutside(Math.floor(player.pos.x / CELL), Math.floor(player.pos.z / CELL))) completeMission('disari');
  const bobY = Math.sin(player.bob) * (running ? 0.06 : 0.035) * (moved > 0.3 ? 1 : 0);
  camera.position.set(player.pos.x, player.y + player.eye + bobY, player.pos.z);
}
function updateDoors(dt) {
  for (const d of doors) {
    if (d.autoClose > 0) { d.autoClose -= dt; if (d.autoClose <= 0 && d.open && Math.hypot(player.pos.x - doorPos(d).x, player.pos.z - doorPos(d).z) > 1.5) setDoor(d, false, true); }
    const t = d.open ? d.openAng : d.closedAng;
    d.ang += (t - d.ang) * Math.min(1, dt * 6); d.pivot.rotation.y = d.ang;
  }
  if (gate.opening && !gate.open) { gate.t += dt / 3.5; if (gate.t >= 1) { gate.t = 1; gate.open = true; toast('Ana kapı açıldı!', 2); } }
  for (const l of gate.leaves) l.piv.rotation.y = -l.s * gate.t * 1.6;
}

// =================== ANA DÖNGÜ ===================
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  const portrait = isTouch && innerHeight > innerWidth;
  if (state === 'play' && portrait) { renderer.render(scene, camera); return; }
  if (state === 'play') {
    gameTime += dt; fireCd -= dt; voiceCd -= dt;
    broadcastT -= dt; if (broadcastT <= 0) { broadcastT = BROADCAST_EVERY; broadcastLocation(); }
    if (drone.active) { updateDrone(dt); updatePlayerModel(false, false); }
    else if (player.inCar) updateCar(dt);
    else {
      const px = player.pos.x, pz = player.pos.z;
      updatePlayer(dt);
      if (keys.fire && GUNS[held()] && GUNS[held()].auto) fire();
      camera.rotation.set(pitch + recoil * 0.06, yaw, 0, 'YXZ');
      if (view3 && !player.hidden) thirdPersonCam(dt);
      const mv = Math.hypot(player.pos.x - px, player.pos.z - pz) / dt;
      updatePlayerModel(mv > 0.3, mv > 3.5);
    }
    if (!drone.active && !(view3 && !player.inCar && !player.hidden)) pm.group.visible = false;
    flash.visible = flashOn && !(player.inCar && !drone.active);
    // köy: giriş, pusu ve çıkış
    const nowIn = inVillage();
    if (nowIn && !wasInVillage) onEnterVillage();
    wasInVillage = nowIn;
    if (nowIn && !ambush && !hasItem('muska') && (player.pos.z > PLAZA_Z - 45 || villageT > 75)) startAmbush();
    if (nowIn && hasItem('muska') && player.pos.z > EXIT_Z && Math.abs(player.pos.x - roadX(player.pos.z)) < 12) win();
    if (state !== 'play') { renderer.render(scene, camera); return; }
    updateHags(dt);
    updateHealth(dt);
    recoil *= 0.82; muzzle.intensity *= 0.6;
    target = player.hidden || player.inCar || drone.active ? null : findTarget();
    const useNow = !!keys.use;
    let holding = false;
    if (useNow && !usePrev) {
      if (player.hidden) unhide();
      else if (drone.active) endDrone();
      else if (player.inCar) { if (Math.abs(car.v) < 2) exitCar(); else toast('Önce yavaşla.', 1); }
      else if (!(target && target.kind === 'door' && target.screws > 0 && hasItem('tornavida'))) interact(target);
    }
    if (useNow && target) holding = holdInteract(target, dt);
    if (!holding) $('progress').style.display = 'none';
    usePrev = useNow;
    if (handMesh) { handGroup.position.y = -0.27 + Math.sin(player.bob) * 0.01 - recoil * 0.02; handGroup.position.z = -0.62 + recoil * 0.06; }
    handGroup.visible = !player.inCar && !view3 && !drone.active;
    updateDoors(dt); updateElevator(dt);
    for (const a of agents) updateAgent(a, dt);
    updateGhost(dt); updateWisps(dt); updateLights(dt); updateAtmosphere(dt); updateHUD(dt);
  } else if (state === 'intro') {
    updateIntro(dt); updateLights(dt);
    scene.fog.density = 0.03; scene.fog.color.set(0x070a12); scene.background.copy(scene.fog.color);
  } else if (state === 'ambush') {
    updateAmbush(dt); updateLights(dt); updateDoors(dt);
  } else if (state === 'caught') {
    caughtT += dt;
    const c = catcher, m = c.model, dir = V(0, 0, 0); camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
    const d = Math.max(c.id === 'dog' ? 0.85 : 0.95, 1.8 - caughtT * 2);
    m.group.visible = true;
    m.group.position.set(camera.position.x + dir.x * d, camera.position.y - (m.faceY || 2.25), camera.position.z + dir.z * d);
    m.group.rotation.set(0, Math.atan2(-dir.x, -dir.z), 0);
    if (m.arms) { m.arms[0].rotation.x = m.arms[1].rotation.x = -1.6; }
    if (m.body) { m.body.rotation.x = 0; m.body.position.y = 0; }
    if (m.setJaw) m.setJaw(Math.min(1, caughtT * 3));
    if (m.head) m.head.rotation.z = Math.sin(caughtT * 30) * 0.08;
    camera.rotation.set(0.05 + (Math.random() - 0.5) * 0.06, yaw + (Math.random() - 0.5) * 0.06, 0, 'YXZ');
    if (caughtT > 1.5) $('fade').style.opacity = 1;
    if (caughtT > 2.6) afterCaught();
    updateDoors(dt); updateLights(dt);
  } else if (state === 'end') {
    updateDoors(dt);
    if (player.inCar) { car.x += Math.sin(car.h) * 8 * dt; car.z += Math.cos(car.h) * 8 * dt; placeCar(); camera.lookAt(car.x, LH + 1, car.z); }
    else camera.position.z += dt * 0.6;
  } else if (state === 'menu') {
    gameTime += dt;
    camera.position.set(40 + Math.sin(gameTime * 0.08) * 6, LH + 1.8, 62);
    camera.rotation.set(0.02, Math.sin(gameTime * 0.1) * 0.35, 0, 'YXZ');
    if (lightning <= 0 && Math.random() < 0.003) lightning = 0.2;
    if (lightning > 0) { lightning -= dt; ambLight.intensity = 0.55 + (Math.random() < 0.5 ? 2 : 0.5); if (lightning <= 0) applyDaylight(daylight); }
    scene.fog.density = 0.035; scene.fog.color.set(0x070a12); scene.background.copy(scene.fog.color);
    for (const a of agents) { a.model.group.position.set(a.pos.x, a.y, a.pos.z); }
    updateLights(dt);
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
    if ((k === 'c' || k === 'control') && !drone.active) player.crouch = !player.crouch;
    if (k === 'l') toggleLight();
    if (k === 'r') nextWeapon();
    if (k === 'v') toggleView();
    if (k === 'u') { if (drone.active) endDrone(); else startDrone(); }
    if (k === ' ') e.preventDefault();
    if (k === 'h') { const i = inv.indexOf('ilk_yardim'); if (i >= 0) useMedkit(i); else toast('İlk yardım çantan yok.', 1.4); }
    if (k === 'tab' || k === 'i') openBag();
    if (k === 'm' || k === 'j') openMissions();
    if (k === 'escape') pauseGame();
    if (/^[0-9]$/.test(k)) selectSlot((+k + 9) % 10);
  } else if (state === 'bag' && (k === 'tab' || k === 'i' || k === 'escape')) closeBag();
  else if (state === 'missions' && (k === 'm' || k === 'j' || k === 'escape')) closeOverlay();
  else if (state === 'elev' && k === 'escape') closeOverlay();
  else if (state === 'note' && (k === 'escape' || k === 'e')) closeOverlay();
  else if (state === 'intro' && (k === 'escape' || k === ' ' || k === 'enter')) endIntro();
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
  if (player.inCar) { carLook = clamp(carLook - e.movementX * 0.003, -1.8, 1.8); return; }
  yaw -= e.movementX * 0.0022; pitch -= e.movementY * 0.0022; pitch = clamp(pitch, -1.45, 1.45);
});
addEventListener('wheel', e => {
  if (state !== 'play') return;
  const dir = Math.sign(e.deltaY); let i = selected;
  for (let k = 0; k < invSize; k++) { i = (i + dir + invSize) % invSize; if (inv[i] && inv[i] !== 'ilk_yardim') break; }
  if (inv[i] && inv[i] !== 'ilk_yardim') { selected = -1; selectSlot(i); }
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && state === 'play' && !isTouch) pauseGame(); });
function toggleLight() { flashOn = !flashOn; flash.visible = flashOn; sfx.latch({ vol: 0.5 }); document.querySelector('[data-act=light]')?.classList.toggle('on', !flashOn); }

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
      if (t.identifier === lookId && state === 'play' && player.inCar) { carLook = clamp(carLook - (t.clientX - lx) * 0.008, -1.8, 1.8); lx = t.clientX; ly = t.clientY; continue; }
      if (t.identifier === lookId && state === 'play') { yaw -= (t.clientX - lx) * 0.006; pitch -= (t.clientY - ly) * 0.006; pitch = clamp(pitch, -1.45, 1.45); lx = t.clientX; ly = t.clientY; }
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
      if (act === 'swap') nextWeapon();
      if (act === 'cam') toggleView();
      if (act === 'fly') startDrone();
    }, { passive: false });
    b.addEventListener('touchend', e => { e.preventDefault(); if (act === 'use') keys.use = false; if (act === 'fire') keys.fire = false; }, { passive: false });
  }
}

// Araba konsolu ve drone düğmeleri (dokunmatik ve fare ile çalışır)
function holdButtons(sel, attr, obj, onTap) {
  for (const b of document.querySelectorAll(sel)) {
    const k = b.dataset[attr];
    const down = e => { e.preventDefault(); if (state !== 'play') return; if (k in obj) { obj[k] = true; b.classList.add('on'); } else onTap(k, b); };
    const up = e => { e.preventDefault(); if (k in obj) { obj[k] = false; b.classList.remove('on'); } };
    b.addEventListener('touchstart', down, { passive: false }); b.addEventListener('touchend', up, { passive: false }); b.addEventListener('touchcancel', up);
    b.addEventListener('mousedown', down); b.addEventListener('mouseup', up); b.addEventListener('mouseleave', up);
  }
}
holdButtons('#carPad button', 'car', carIn, k => {
  if (k === 'horn') fire();
  if (k === 'cam') toggleView();
  if (k === 'exit') { if (Math.abs(car.v) < 2) exitCar(); else toast('Önce yavaşla (FREN).', 1.2); }
});
holdButtons('#dronePad button', 'dr', droneIn, k => { if (k === 'land') endDrone('Drone geri döndü.'); });
$('skipIntro').addEventListener('click', () => endIntro());
$('skipIntro').addEventListener('touchstart', e => { e.preventDefault(); endIntro(); }, { passive: false });

// =================== MENÜLER & MAĞAZA ===================
function refreshGold() { for (const el of document.querySelectorAll('.goldNum')) el.textContent = save.gold.toLocaleString('tr-TR'); }
function refreshDiff() { for (const b of document.querySelectorAll('[data-diff]')) b.classList.toggle('on', b.dataset.diff === diff); }
let shopReturn = 'menu', shopTab = 'silah';
const RAR = { 'sıradan': 'r1', 'nadir': 'r2', 'efsane': 'r3' };
function renderShop() {
  refreshGold();
  $('shopTabs').innerHTML = Shop.CATEGORIES.map(c => `<button data-tab="${c.id}" class="${c.id === shopTab ? 'on' : ''}">${c.name}</button>`).join('');
  $('testBanner').classList.toggle('hidden', !Shop.TEST_MODE);
  const price = p => Shop.TEST_MODE ? `<span class="price"><s>${p.toLocaleString('tr-TR')}</s> ÜCRETSİZ</span>` : `<span class="price">${ICON.gold}${p.toLocaleString('tr-TR')}</span>`;
  if (shopTab === 'altin') {
    $('shopGrid').innerHTML = Shop.GOLD_PACKS.map(p => `<div class="card gold">${p.tag ? `<span class="ribbon">${p.tag}</span>` : ''}<div class="ic big">${ICON.gold}</div><div class="goldBig">${p.gold.toLocaleString('tr-TR')}</div>${p.bonus ? `<div class="bonus">+${p.bonus.toLocaleString('tr-TR')} bonus</div>` : '<div class="bonus">&nbsp;</div>'}<button class="buy" data-pack="${p.id}">${Shop.TEST_MODE ? `<s>${p.price}</s> Ücretsiz al` : p.price}</button></div>`).join('');
    return;
  }
  $('shopGrid').innerHTML = Shop.CATALOG.filter(u => u.cat === shopTab).map(u => {
    const own = Shop.owns(save, u.id), on = Shop.has(save, u.id), cons = u.type === 'consumable';
    const stats = u.stats ? `<div class="stats">${Object.entries(u.stats).map(([k, v]) => `<div><span>${k}</span><i><b style="width:${v}%"></b></i></div>`).join('')}</div>` : '';
    let btn;
    if (cons) btn = `<button class="buy" data-buy="${u.id}">${price(u.price)}</button>`;
    else if (own) btn = `<button class="toggle ${on ? 'on' : ''}" data-buy="${u.id}">${on ? '✓ AÇIK' : 'KAPALI'}</button>`;
    else btn = `<button class="buy" data-buy="${u.id}">${price(u.price)}</button>`;
    const extra = u.id === 'can_paketi' ? `<div class="have">Elinde: ${save.medkits || 0} çanta</div>` : '';
    return `<div class="card ${RAR[u.rarity] || ''} ${own && !cons ? 'owned' : ''} ${own && !on && !cons ? 'off' : ''}"><span class="rar">${u.rarity}</span><div class="ic">${ICON[u.icon] || ''}</div><h4>${u.name}</h4><p>${u.desc}</p>${stats}${extra}${btn}</div>`;
  }).join('');
}
$('shop').addEventListener('click', async e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { shopTab = tab.dataset.tab; $('shopMsg').textContent = ''; sfx.ui(); renderShop(); return; }
  const buy = e.target.closest('[data-buy]');
  if (buy) {
    const id = buy.dataset.buy, item = Shop.CATALOG.find(x => x.id === id);
    if (item.type !== 'consumable' && Shop.owns(save, id)) {
      const on = Shop.toggle(save, id), live = applyPurchase(id, on);
      $('shopMsg').textContent = (on ? 'Açıldı.' : 'Kapatıldı.') + (live ? ' ' + live : ''); sfx.ui(); renderShop(); return;
    }
    const r = Shop.buy(save, id);
    const live = r.ok ? applyPurchase(id, true) : '';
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
const inGame = () => ['paused', 'bag', 'play', 'missions', 'elev'].includes(state) || (state === 'shop' && shopReturn === 'pause');
function giveItem(t) {
  if ((GUNS[t] || t === 'drone') && inv.includes(t)) return 'Zaten çantanda.';
  const i = freeSlot();
  if (i < 0) return 'Çantan dolu! Bir eşya bırakıp yeniden dene.';
  inv[i] = t; if (GUNS[t]) selected = i; updateHand(); renderHotbar();
  return `${ITEM[t].name} çantana eklendi${GUNS[t] ? ' ve eline alındı' : ''}.`;
}
function applyPurchase(id, on) {
  if (!inGame()) {
    if (id === 'can_yenile') return 'Canın oyun sırasında dolar. Oyundayken mağazayı duraklatma menüsünden aç.';
    return 'Yeni oyunda geçerli olacak.';
  }
  let msg = 'Hemen uygulandı.';
  switch (id) {
    case 'ak47': case 'm416':
      if (on) { msg = giveItem(id); ammo = MAX_AMMO; }
      else { const i = inv.indexOf(id); if (i >= 0) { inv[i] = null; if (selected === i) selected = -1; updateHand(); } msg = 'Silah çantadan çıkarıldı.'; }
      break;
    case 'drone':
      if (on) msg = giveItem('drone') + ' Eline al ve UÇUR\'a bas.';
      else { if (drone.active) endDrone(); const i = inv.indexOf('drone'); if (i >= 0) { inv[i] = null; if (selected === i) selected = -1; updateHand(); } msg = 'Drone çantadan çıkarıldı.'; }
      break;
    case 'gun_isigi': applyDaylight(on); break;
    case 'guclu_fener': if (on) { flash.distance = 28; flash.angle = Math.PI / 5; flash.intensity = 60; } else { flash.distance = 20; flash.angle = Math.PI / 6.2; flash.intensity = 40; } break;
    case 'buyuk_canta':
      invSize = on ? 20 : 10;
      while (inv.length < invSize) inv.push(null);
      if (!on) { for (let i = 10; i < inv.length; i++) if (inv[i]) { const j = inv.findIndex((x, k) => k < 10 && !x); if (j >= 0) inv[j] = inv[i]; else spawnItem(inv[i], player.pos.x, player.y + 0.01, player.pos.z); inv[i] = null; } inv.length = 10; if (selected >= 10) selected = -1; updateHand(); }
      msg = `Çanta artık ${invSize} bölmeli.`; break;
    case 'dayaniklilik': player.maxHp = on ? 150 : 100; player.hp = Math.min(player.hp, player.maxHp); if (on) player.hp = player.maxHp; break;
    case 'ekstra_gun': maxDays = on ? 6 : 5; break;
    case 'baslangic_mermi': if (on) ammo = Math.min(MAX_AMMO, ammo + 10); break;
    case 'can_yenile': player.hp = player.maxHp; sfx.heal(); msg = 'Canın tamamen doldu.'; break;
    case 'can_paketi': {
      let n = 0; while (save.medkits > 0 && freeSlot() >= 0) { inv[freeSlot()] = 'ilk_yardim'; save.medkits--; n++; }
      Shop.save(save); msg = n ? `${n} ilk yardım çantana eklendi.` : 'Çantan dolu; ilk yardımlar sonraki oyunda gelecek.'; break;
    }
  }
  renderHotbar();
  return msg;
}
let overlayFrom = 'play';
function openShop(from) { sfx.init(); shopReturn = from; if (from === 'pause') state = 'shop'; renderShop(); $('shopMsg').textContent = ''; showScreen('shop'); }
function openBag() {
  if (state !== 'play') return;
  state = 'bag'; keys.use = false; renderBag(); showScreen('bag');
  if (document.pointerLockElement) document.exitPointerLock();
}
function openMissions() {
  if (state !== 'play' && state !== 'paused') return;
  overlayFrom = state; state = 'missions'; keys.use = false; renderMissions(); showScreen('missions');
  if (document.pointerLockElement) document.exitPointerLock();
}
function closeOverlay() {
  if (overlayFrom === 'paused' && state === 'missions') { state = 'paused'; showScreen('pause'); overlayFrom = 'play'; return; }
  showScreen(null); state = 'play'; clock.getDelta(); if (!isTouch) lockPointer();
}
function closeBag() { closeOverlay(); }
for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => {
  sfx.ui();
  const scr = b.closest('.screen').id;
  if (scr === 'bag' || scr === 'missions' || scr === 'elevUI' || scr === 'note') return closeOverlay();
  if (scr === 'shop' && shopReturn === 'pause') { state = 'paused'; return showScreen('pause'); }
  showScreen('menu'); refreshGold();
});
$('btnPlay').addEventListener('click', () => { sfx.init(); newGame(); });
$('btnShop').addEventListener('click', () => openShop('menu'));
$('btnHow').addEventListener('click', () => { sfx.ui(); showScreen('howto'); });
$('btnPauseShop').addEventListener('click', () => openShop('pause'));
$('btnPauseMissions').addEventListener('click', () => openMissions());
$('btnResume').addEventListener('click', () => { showScreen(null); state = 'play'; clock.getDelta(); if (!isTouch) lockPointer(); });
$('btnQuit').addEventListener('click', toMenu);
$('btnEndMenu').addEventListener('click', toMenu);
$('btnAgain').addEventListener('click', () => newGame());
$('btnPause').addEventListener('click', pauseGame);
$('btnBag').addEventListener('click', openBag);
$('btnMissions').addEventListener('click', openMissions);
$('objective').addEventListener('click', openMissions);
function toMenu() {
  state = 'menu'; sfx.stopAmbient(); sfx.stopAllLoops(); shutUp(); $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); $('fade').style.opacity = 0;
  player.inCar = false; showScreen('menu'); refreshGold();
}
for (const b of document.querySelectorAll('[data-hero]')) b.addEventListener('click', () => { sfx.init(); sfx.ui(); setHero(b.dataset.hero); });
setHero(save.hero || 'erkek');
for (const b of document.querySelectorAll('[data-diff]')) b.addEventListener('click', () => { diff = b.dataset.diff; save.difficulty = diff; Shop.save(save); refreshDiff(); sfx.init(); sfx.ui(); });
function muteLabel() { const t = 'Ses: ' + (sfx.muted ? 'Kapalı' : 'Açık'); $('btnMute').textContent = t; $('btnPauseMute').textContent = t; }
$('btnMute').addEventListener('click', () => { sfx.init(); sfx.setMuted(!sfx.muted); muteLabel(); });
$('btnPauseMute').addEventListener('click', () => { sfx.setMuted(!sfx.muted); muteLabel(); });

refreshGold(); refreshDiff();
placeItems(); resetDay(); placeCar();
loop();

// Test/geliştirme için küçük bir kapı (oyunu etkilemez)
window.__ds = {
  get ambush() { return ambush; }, get round() { return round; }, get view3() { return view3; }, toggleView, startDrone, endDrone, drone, hags, startAmbush, setupRound2, VIL, get intro() { return intro; }, endIntro, carIn, droneIn, screamer, candles, muskaGrave, roadX, win,
  get state() { return state; }, set state(v) { state = v; }, agents, player, doors, items, power, elev, car, gate, breaker, done, MISSIONS,
  get inv() { return inv; }, get selected() { return selected; }, get ammo() { return ammo; }, newGame, addItem, interact, selectSlot, completeMission,
  bfs, nodeOfPos, nodePos, passable, caught, wisps, broadcastLocation, enterCar, exitCar, moveElevator, findTarget: () => findTarget(),
  get pm() { return pm; }, ghostM, setHero, get target() { return target; }, setView(x, y, z, yw, pt) { player.pos.set(x, 0, z); player.y = y; yaw = yw; pitch = pt || 0; }, cellAt, MAPS,
};
