// KAFES — Karakter yüzleri: şekillendirilmiş kafa geometrisi + elle "boyanmış" yüz dokuları.
import * as THREE from 'three';

// Birim küre üzerindeki bir yönün doku koordinatı (SphereGeometry ile aynı eşleme; ön yüz +z)
export function dirUV(x, y, z) {
  const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
  const theta = Math.acos(Math.max(-1, Math.min(1, y)));
  let phi = Math.atan2(z, -x); if (phi < 0) phi += Math.PI * 2;
  return [phi / (Math.PI * 2), theta / Math.PI];
}

// Kafa şekli: kaşlar, göz çukurları, burun, elmacık kemikleri, çene
function bumpSum(n, bumps) {
  let t = 0;
  for (const b of bumps) {
    const c = b.c; const dot = n.x * c.x + n.y * c.y + n.z * c.z;
    const a = Math.acos(Math.max(-1, Math.min(1, dot)));
    t += b.a * Math.exp(-(a * a) / (2 * b.s * b.s));
  }
  return t;
}
function prep(bumps) { return bumps.map(([x, y, z, s, a]) => ({ c: new THREE.Vector3(x, y, z).normalize(), s, a })); }
export function headGeometry(bumpsRaw, seg = 56) {
  const bumps = prep(bumpsRaw);
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = v.clone().normalize();
    v.multiplyScalar(1 + bumpSum(n, bumps)); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  g.userData.surface = (x, y, z) => { const n = new THREE.Vector3(x, y, z).normalize(); return n.multiplyScalar(1 + bumpSum(n, bumps)); };
  return g;
}

function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const R = Math.random;
function blob(g, x, y, r, col) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
function walk(g, x, y, steps, len, spread, ang) {
  g.beginPath(); g.moveTo(x, y);
  for (let i = 0; i < steps; i++) { ang += (R() - 0.5) * spread; x += Math.cos(ang) * len; y += Math.sin(ang) * len; g.lineTo(x, y); }
  g.stroke();
}

// ---------------- BEKÇİ ----------------
export const WARDEN_BUMPS = [
  [0, 0.33, 0.94, 0.3, 0.05], [0.3, 0.3, 0.9, 0.2, 0.05], [-0.3, 0.3, 0.9, 0.2, 0.05],   // kaş kemeri
  [0.36, 0.13, 0.92, 0.15, -0.1], [-0.36, 0.13, 0.92, 0.15, -0.1],                       // göz çukurları
  [0, 0.06, 1, 0.09, 0.1], [0, -0.12, 1, 0.1, 0.22], [0, -0.2, 0.98, 0.08, 0.06],          // burun
  [0.55, -0.02, 0.83, 0.18, 0.08], [-0.55, -0.02, 0.83, 0.18, 0.08],                     // elmacık
  [0.45, -0.32, 0.83, 0.16, -0.09], [-0.45, -0.32, 0.83, 0.16, -0.09],                   // çökük yanaklar
  [0, -0.42, 0.9, 0.13, -0.05], [0, -0.72, 0.69, 0.2, 0.08],                             // ağız, çene
  [0, -0.75, -0.5, 0.5, -0.1], [0, 0.85, -0.2, 0.5, 0.06],                               // kafatası
];
export function wardenFaceTexture() {
  return tex(1024, 512, (g, W, H) => {
    const P = (x, y, z) => { const [u, v] = dirUV(x, y, z); return [u * W, v * H]; };
    g.fillStyle = '#6e6653'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) blob(g, R() * W, R() * H, 10 + R() * 40, ['rgba(110,100,70,.25)', 'rgba(95,110,80,.22)', 'rgba(140,120,95,.2)', 'rgba(80,60,50,.2)'][i % 4]);
    // damarlar
    g.lineWidth = 1.3;
    for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(70,40,90,${0.15 + R() * 0.25})`; const [x, y] = P((R() - 0.5) * 2, 0.2 + R() * 0.7, R() - 0.3); walk(g, x, y, 12, 6, 0.9, R() * 6.28); }
    // yaşlılık lekeleri
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(90,60,30,${0.2 + R() * 0.3})`; g.beginPath(); g.ellipse(R() * W, R() * H * 0.8, 2 + R() * 5, 2 + R() * 4, 0, 0, 6.3); g.fill(); }
    // seyrek, uzun kirli saçlar (arka ve yanlar)
    g.lineWidth = 1.2;
    for (let i = 0; i < 260; i++) {
      const u = 0.42 + R() * 0.66; const x = (u % 1) * W, y = H * (0.12 + R() * 0.2);
      g.strokeStyle = `rgba(${150 + R() * 40},${145 + R() * 30},${130},${0.35 + R() * 0.4})`;
      walk(g, x, y, 8, 9, 0.25, Math.PI / 2);
    }
    // kırışıklıklar: alın
    for (let k = 0; k < 7; k++) {
      const [x, y] = P(0, 0.4 + k * 0.045, 0.9); g.strokeStyle = `rgba(40,28,18,${0.25 + R() * 0.2})`; g.lineWidth = 0.8 + R();
      g.beginPath(); let px = x - 45 - R() * 20, py = y + 6; g.moveTo(px, py);
      for (let q = 0; q < 10; q++) { px += 10 + R() * 4; py += (q < 5 ? -1.4 : 1.4) + (R() - 0.5) * 2.5; g.lineTo(px, py); } g.stroke();
    }
    // göz çukurları
    for (const s of [-1, 1]) {
      const [ex, ey] = P(s * 0.36, 0.13, 0.92);
      blob(g, ex, ey + 4, 46, 'rgba(25,5,10,.85)');
      blob(g, ex, ey, 26, 'rgba(5,0,0,.98)');
      g.fillStyle = '#c9b98a'; g.beginPath(); g.ellipse(ex, ey, 11, 7, 0, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(170,20,20,.8)'; g.lineWidth = 1; for (let k = 0; k < 6; k++) walk(g, ex + s * 9, ey + (R() - .5) * 6, 3, 3, 1, s < 0 ? 0 : Math.PI);
      g.fillStyle = '#3a0000'; g.beginPath(); g.arc(ex, ey, 4.5, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(30,10,10,.8)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(ex, ey - 2, 15, 9, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      // göz altı torbaları + kaz ayakları
      g.strokeStyle = 'rgba(40,25,25,.6)'; g.lineWidth = 1.8;
      for (let k = 1; k < 4; k++) { g.beginPath(); g.ellipse(ex, ey + 4 + k * 6, 16 + k * 3, 6, 0, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(ex + s * 22, ey - 4 + k * 4); g.lineTo(ex + s * 40, ey - 10 + k * 7); g.stroke(); }
    }
    // burun gölgesi, burun delikleri
    const [nx, ny] = P(0, -0.12, 1);
    blob(g, nx, ny + 8, 26, 'rgba(60,30,25,.45)');
    for (const s of [-1, 1]) { g.fillStyle = '#140404'; g.beginPath(); g.ellipse(nx + s * 9, ny + 14, 5, 3.5, s * 0.3, 0, 6.3); g.fill(); }
    // nazolabial çizgiler
    g.strokeStyle = 'rgba(40,20,15,.7)'; g.lineWidth = 2.5;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(nx + s * 18, ny + 6); g.quadraticCurveTo(nx + s * 34, ny + 30, nx + s * 30, ny + 52); g.stroke(); }
    // ağız: geniş, çatlak dudaklar, sarı sivri dişler
    const [mx, my] = P(0, -0.42, 0.9);
    blob(g, mx, my, 50, 'rgba(50,10,10,.5)');
    g.fillStyle = '#120202'; g.beginPath(); g.ellipse(mx, my, 40, 10, 0, 0, 6.3); g.fill();
    g.strokeStyle = '#4a1010'; g.lineWidth = 4; g.beginPath(); g.ellipse(mx, my, 42, 12, 0, 0, 6.3); g.stroke();
    g.fillStyle = '#b8a060';
    for (let k = -5; k <= 5; k++) { g.beginPath(); g.moveTo(mx + k * 7 - 3, my - 9); g.lineTo(mx + k * 7 + 3, my - 9); g.lineTo(mx + k * 7 + (R() - .5) * 2, my - 1 + R() * 4); g.fill(); }
    for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(mx + k * 8 - 3, my + 9); g.lineTo(mx + k * 8 + 3, my + 9); g.lineTo(mx + k * 8, my + 2 - R() * 3); g.fill(); }
    // ağız kenarından süzülen kan
    g.fillStyle = 'rgba(100,0,0,.85)';
    for (const s of [-1, 1]) { g.fillRect(mx + s * 36, my, 4, 30 + R() * 30); g.beginPath(); g.arc(mx + s * 36 + 2, my + 55, 4, 0, 6.3); g.fill(); }
    // dikişli yara izi
    const [a0, b0] = P(-0.62, 0.05, 0.78), [a1, b1] = P(-0.22, -0.3, 0.93);
    g.strokeStyle = '#5a1a1a'; g.lineWidth = 4; g.beginPath(); g.moveTo(a0, b0); g.lineTo(a1, b1); g.stroke();
    g.strokeStyle = '#1a0a0a'; g.lineWidth = 1.5;
    for (let k = 1; k < 9; k++) { const x = a0 + (a1 - a0) * k / 9, y = b0 + (b1 - b0) * k / 9; g.beginPath(); g.moveTo(x - 6, y - 5); g.lineTo(x + 6, y + 5); g.stroke(); }
    // sakal kılları, kir
    for (let i = 0; i < 900; i++) { const [x, y] = P((R() - 0.5) * 1.4, -0.45 - R() * 0.45, 0.5 + R() * 0.5); g.fillStyle = 'rgba(60,55,50,.6)'; g.fillRect(x, y, 1.5, 2.5); }
    for (let i = 0; i < 25; i++) blob(g, R() * W, R() * H, 15 + R() * 30, 'rgba(30,25,15,.25)');
    // yırtık sağ yanak: içeriden dişler ve çene kemiği görünür
    const [cx, cy] = P(0.42, -0.36, 0.83);
    g.fillStyle = '#2a0303'; g.beginPath(); g.ellipse(cx, cy, 30, 16, -0.3, 0, 6.3); g.fill();
    g.strokeStyle = '#6a0808'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#c8b480';
    for (let k = 0; k < 6; k++) { g.fillRect(cx - 22 + k * 8, cy - 7, 5, 7); g.fillRect(cx - 20 + k * 8, cy + 2, 5, 6); }
    g.strokeStyle = 'rgba(120,0,0,.9)'; g.lineWidth = 2;
    for (let k = 0; k < 8; k++) walk(g, cx + (R() - .5) * 40, cy + 12, 5, 6, 0.4, Math.PI / 2);
    // alında açık kafatası
    const [sx, sy] = P(-0.15, 0.62, 0.77);
    blob(g, sx, sy, 40, 'rgba(90,0,0,.85)');
    g.fillStyle = '#d8cfb4'; g.beginPath(); g.ellipse(sx, sy, 22, 15, 0.2, 0, 6.3); g.fill();
    g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.5; walk(g, sx - 15, sy, 6, 6, 0.8, 0);
    // burun yerine çürümüş delik
    const [nx2, ny2] = P(0, -0.13, 1);
    g.fillStyle = '#0a0000'; g.beginPath(); g.ellipse(nx2, ny2 + 10, 12, 9, 0, 0, 6.3); g.fill();
    blob(g, nx2, ny2 + 10, 24, 'rgba(70,0,0,.6)');
  });
}

// ---------------- BEKÇİNİN KIZI ----------------
export const DAUGHTER_BUMPS = [
  [0.34, 0.12, 0.93, 0.15, -0.08], [-0.34, 0.12, 0.93, 0.15, -0.08],
  [0, -0.05, 1, 0.08, 0.06], [0, -0.42, 0.9, 0.18, -0.03], [0, -0.72, 0.69, 0.2, 0.05],
  [0.5, -0.15, 0.85, 0.2, 0.05], [-0.5, -0.15, 0.85, 0.2, 0.05],
];
export function daughterFaceTexture() {
  return tex(1024, 512, (g, W, H) => {
    const P = (x, y, z) => { const [u, v] = dirUV(x, y, z); return [u * W, v * H]; };
    // porselen bebek teni, kırık ve çatlak
    g.fillStyle = '#e6dcd2'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 120; i++) blob(g, R() * W, R() * H, 10 + R() * 40, i % 2 ? 'rgba(200,180,170,.3)' : 'rgba(250,245,240,.3)');
    for (const s of [-1, 1]) { const [rx, ry] = P(s * 0.55, -0.15, 0.82); blob(g, rx, ry, 30, 'rgba(210,80,90,.45)'); } // boyalı yanaklar
    g.strokeStyle = 'rgba(30,20,20,.85)'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const [x, y] = P((R() - .5) * 1.2, 0.2 + R() * 0.6, 0.8); walk(g, x, y, 9, 9, 1.2, R() * 6.28); }
    // dikilmiş gözler: kalın siyah iplik, kanlı gözyaşı
    for (const s of [-1, 1]) {
      const [ex, ey] = P(s * 0.34, 0.12, 0.93);
      blob(g, ex, ey, 34, 'rgba(60,10,20,.7)');
      g.strokeStyle = '#120606'; g.lineWidth = 4; g.beginPath(); g.moveTo(ex - 20, ey); g.quadraticCurveTo(ex, ey + 5, ex + 20, ey); g.stroke();
      g.lineWidth = 3;
      for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(ex + k * 7 - 2, ey - 10); g.lineTo(ex + k * 7 + 2, ey + 11); g.stroke(); }
      g.fillStyle = 'rgba(120,0,0,.9)'; g.fillRect(ex - 2, ey + 8, 4, 70 + R() * 40);
    }
    // kulaktan kulağa yırtık gülümseme
    const [mx, my] = P(0, -0.42, 0.9);
    g.fillStyle = '#1a0000';
    g.beginPath(); g.moveTo(mx - 90, my - 40); g.quadraticCurveTo(mx, my + 50, mx + 90, my - 40); g.quadraticCurveTo(mx, my + 20, mx - 90, my - 40); g.fill();
    g.fillStyle = '#e8e0c8';
    for (let k = -6; k <= 6; k++) { const x = mx + k * 11, y = my + 8 - Math.abs(k) * 4; g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.lineTo(x, y + 10); g.fill(); }
    g.strokeStyle = '#7a0000'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(mx - 90, my - 40); g.quadraticCurveTo(mx, my + 52, mx + 90, my - 40); g.stroke();
    for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(110,0,0,.85)'; g.fillRect(mx - 60 + k * 24, my + 20, 3, 25 + R() * 40); }
    // saç: arka ve tepe siyah, iki yanda örgü
    g.fillStyle = '#0b0605';
    for (let x = 0; x < W; x++) {
      const u = x / W, du = Math.min(Math.abs(u - 0.25), 1 - Math.abs(u - 0.25));
      g.fillRect(x, 0, 1, du > 0.17 ? H * 0.8 : H * (0.26 + Math.sin(x * 0.3) * 0.015));
    }
  });
}

// ---------------- MEZARCI (çuval maske) ----------------
export function sackFaceTexture() {
  return tex(512, 256, (g, W, H) => {
    const P = (x, y, z) => { const [u, v] = dirUV(x, y, z); return [u * W, v * H]; };
    g.fillStyle = '#6a5636'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 3) { g.fillStyle = `rgba(0,0,0,${0.12 + R() * 0.1})`; g.fillRect(0, y, W, 1); }
    for (let x = 0; x < W; x += 3) { g.fillStyle = `rgba(255,230,180,${R() * 0.06})`; g.fillRect(x, 0, 1, H); }
    for (let i = 0; i < 20; i++) blob(g, R() * W, R() * H, 8 + R() * 25, 'rgba(40,25,10,.4)');
    for (let i = 0; i < 6; i++) blob(g, R() * W, R() * H * 0.8, 6 + R() * 15, 'rgba(90,0,0,.7)');
    // düzensiz kesilmiş göz delikleri
    for (const s of [-1, 1]) {
      const [ex, ey] = P(s * 0.33, 0.12, 0.93);
      g.fillStyle = '#000'; g.beginPath();
      for (let a = 0; a < 6.3; a += 0.5) { const r = 9 + R() * 5; g.lineTo(ex + Math.cos(a) * r * 1.2, ey + Math.sin(a) * r); }
      g.fill();
    }
    // kanla çizilmiş kocaman gülüş ve yırtık ağız deliği
    const [mx, my] = P(0, -0.38, 0.92);
    g.strokeStyle = 'rgba(120,0,0,.95)'; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(mx - 62, my - 26); g.quadraticCurveTo(mx, my + 34, mx + 62, my - 26); g.stroke();
    g.fillStyle = '#050100'; g.beginPath();
    for (let a = 0; a < 6.3; a += 0.4) { const r = 10 + R() * 6; g.lineTo(mx + Math.cos(a) * r * 2.2, my + 4 + Math.sin(a) * r * 0.9); }
    g.fill();
    g.fillStyle = '#d8d0b0'; for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(mx + k * 6 - 3, my - 4); g.lineTo(mx + k * 6 + 3, my - 4); g.lineTo(mx + k * 6, my + 6); g.fill(); }
    for (let k = 0; k < 7; k++) { g.fillStyle = 'rgba(100,0,0,.9)'; g.fillRect(mx - 55 + k * 18, my - 10 + Math.abs(k - 3) * -4, 3, 20 + R() * 40); }
    for (const s2 of [-1, 1]) { const [ex, ey] = P(s2 * 0.33, 0.12, 0.93); g.fillStyle = 'rgba(100,0,0,.9)'; g.fillRect(ex - 2 + s2 * 4, ey + 10, 4, 40 + R() * 30); }
    // boyunda ip
    g.fillStyle = '#3a2a14'; g.fillRect(0, H * 0.84, W, 8);
  });
}

// ---------------- MEZAR HAYALETİ (kuru kafa) ----------------
export function skullFaceTexture() {
  return tex(512, 256, (g, W, H) => {
    const P = (x, y, z) => { const [u, v] = dirUV(x, y, z); return [u * W, v * H]; };
    g.fillStyle = '#cfd8d2'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) blob(g, R() * W, R() * H, 8 + R() * 20, 'rgba(120,140,130,.3)');
    for (const s of [-1, 1]) { const [ex, ey] = P(s * 0.33, 0.1, 0.93); g.fillStyle = '#000'; g.beginPath(); g.ellipse(ex, ey, 14, 16, 0, 0, 6.3); g.fill(); g.fillStyle = '#7dffb0'; g.beginPath(); g.arc(ex, ey + 2, 3, 0, 6.3); g.fill(); }
    const [nx, ny] = P(0, -0.12, 1); g.fillStyle = '#000'; g.beginPath(); g.moveTo(nx, ny - 6); g.lineTo(nx - 6, ny + 8); g.lineTo(nx + 6, ny + 8); g.fill();
    const [mx, my] = P(0, -0.42, 0.9); g.fillStyle = '#000'; g.fillRect(mx - 26, my - 6, 52, 18);
    g.fillStyle = '#e8e8d8'; for (let k = -3; k <= 3; k++) { g.fillRect(mx + k * 7 - 3, my - 6, 5, 7); g.fillRect(mx + k * 7 - 3, my + 5, 5, 7); }
  });
}

// ---------------- SOLUK KIZ ----------------
export const GHOST_BUMPS = [
  [0.33, 0.12, 0.93, 0.15, -0.12], [-0.33, 0.12, 0.93, 0.15, -0.12],
  [0, -0.06, 1, 0.08, 0.08], [0, -0.42, 0.9, 0.14, -0.08], [0, -0.7, 0.7, 0.2, 0.04],
  [0.5, -0.3, 0.8, 0.2, -0.05], [-0.5, -0.3, 0.8, 0.2, -0.05],
];
export function ghostFaceTexture() {
  return tex(1024, 512, (g, W, H) => {
    const P = (x, y, z) => { const [u, v] = dirUV(x, y, z); return [u * W, v * H]; };
    g.fillStyle = '#d6dcdc'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) blob(g, R() * W, R() * H, 15 + R() * 40, i % 2 ? 'rgba(160,175,185,.3)' : 'rgba(235,240,240,.3)');
    // çatlak, morarmış damarlar
    g.lineWidth = 1.4;
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(40,50,70,${0.25 + R() * 0.4})`; const s = i % 2 ? 1 : -1; const [x, y] = P(s * 0.33, 0.12, 0.93); walk(g, x + (R() - .5) * 20, y + (R() - .5) * 20, 10, 7, 1.0, R() * 6.28); }
    // dev, simsiyah göz boşlukları ve kara gözyaşları
    for (const s of [-1, 1]) {
      const [ex, ey] = P(s * 0.33, 0.12, 0.93);
      blob(g, ex, ey, 60, 'rgba(20,10,20,.7)');
      g.fillStyle = '#000'; g.beginPath(); g.ellipse(ex, ey, 22, 26, 0, 0, 6.3); g.fill();
      g.fillStyle = 'rgba(0,0,0,.92)';
      for (let k = 0; k < 3; k++) { const x = ex + (k - 1) * 8 + (R() - .5) * 4, len = 60 + R() * 90; g.fillRect(x - 2, ey + 18, 4 + R() * 2, len); g.beginPath(); g.arc(x, ey + 18 + len, 4, 0, 6.3); g.fill(); }
    }
    // dikişli ağız, yırtılmış köşeler
    const [mx, my] = P(0, -0.42, 0.9);
    g.fillStyle = '#050000'; g.beginPath(); g.ellipse(mx, my, 20, 30, 0, 0, 6.3); g.fill();
    g.strokeStyle = '#300'; g.lineWidth = 3; g.beginPath(); g.ellipse(mx, my, 22, 32, 0, 0, 6.3); g.stroke();
    g.strokeStyle = 'rgba(80,0,0,.8)'; g.lineWidth = 3;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(mx + s * 20, my); g.quadraticCurveTo(mx + s * 55, my - 10, mx + s * 75, my - 30); g.stroke(); }
    g.fillStyle = 'rgba(70,0,0,.8)'; g.fillRect(mx - 3, my + 28, 5, 60);
    // saç: arkada ve tepede siyah, alna dökülen tutamlar
    g.fillStyle = '#060606';
    for (let x = 0; x < W; x++) {
      const u = x / W, du = Math.min(Math.abs(u - 0.25), 1 - Math.abs(u - 0.25));
      const top = du > 0.15 ? H : H * (0.3 + Math.sin(x * 0.4) * 0.02 + R() * 0.03);
      g.fillRect(x, 0, 1, top);
    }
    g.strokeStyle = '#060606'; g.lineWidth = 3;
    for (let i = 0; i < 40; i++) { const [x, y] = P((R() - 0.5) * 0.7, 0.55, 0.85); walk(g, x, y, 10, 10, 0.2, Math.PI / 2); }
  });
}

// Kumaş/giysi dokuları
export function clothTexture(base, stainCol, blood = 0) {
  return tex(256, 256, (g, W, H) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 2) { g.fillStyle = `rgba(0,0,0,${R() * 0.12})`; g.fillRect(0, y, W, 1); }
    for (let i = 0; i < 18; i++) blob(g, R() * W, R() * H, 10 + R() * 40, stainCol);
    for (let i = 0; i < blood; i++) {
      blob(g, R() * W, R() * H, 8 + R() * 25, 'rgba(90,0,0,.8)');
      const x = R() * W; g.fillStyle = 'rgba(80,0,0,.75)'; g.fillRect(x, R() * H * 0.5, 2 + R() * 3, 30 + R() * 60);
    }
    for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.05})`; g.fillRect(R() * W, R() * H, 1, 1); }
  });
}
export function furTexture() {
  return tex(128, 128, (g, W, H) => {
    g.fillStyle = '#141010'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(${40 + R() * 30},${30 + R() * 20},${25},${0.4 + R() * 0.4})`; g.lineWidth = 1; const x = R() * W, y = R() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .5) * 3, y + 4 + R() * 4); g.stroke(); }
    for (let i = 0; i < 6; i++) blob(g, R() * W, R() * H, 10 + R() * 20, 'rgba(70,10,5,.4)');
  });
}

// ---------------- KÖY HAYALETİ (Kara Gelin) ----------------
// Uzamış, çatlak beyaz yüz; dipsiz göz çukurları, kara gözyaşı, dikey yırtılmış ağız.
export const HAG_BUMPS = [
  [0.3, 0.12, 0.93, 0.16, -0.16], [-0.3, 0.12, 0.93, 0.16, -0.16],
  [0, -0.05, 1, 0.07, 0.06], [0, -0.5, 0.86, 0.18, -0.14], [0, -0.85, 0.5, 0.25, 0.1],
  [0.55, -0.2, 0.8, 0.2, -0.08], [-0.55, -0.2, 0.8, 0.2, -0.08],
];
function hagPaint(g, W, H) {
  const P = (x, y, z) => { const [u, v] = dirUV(x, y, z); return [u * W, v * H]; };
  g.fillStyle = '#c9cbc2'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 140; i++) blob(g, R() * W, R() * H, 12 + R() * 40, i % 3 ? 'rgba(120,120,105,.3)' : 'rgba(60,40,40,.25)');
  g.lineWidth = 1.6;
  for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(20,15,20,${0.3 + R() * 0.5})`; const [x, y] = P((R() - 0.5) * 1.2, (R() - 0.3) * 0.9, 0.9); walk(g, x, y, 12, 6, 1.1, R() * 6.28); }
  for (const s of [-1, 1]) {
    const [ex, ey] = P(s * 0.3, 0.12, 0.93);
    blob(g, ex, ey, 70, 'rgba(10,0,5,.85)');
    g.fillStyle = '#000'; g.beginPath(); g.ellipse(ex, ey, 26, 34, s * 0.2, 0, 6.3); g.fill();
    g.fillStyle = 'rgba(255,240,220,.9)'; g.beginPath(); g.arc(ex + s * 3, ey + 4, 2.2, 0, 6.3); g.fill(); // iğne ucu bebek
    g.fillStyle = 'rgba(0,0,0,.95)';
    for (let k = 0; k < 4; k++) { const x = ex + (k - 1.5) * 7, len = 80 + R() * 140; g.fillRect(x - 2, ey + 26, 3 + R() * 3, len); g.beginPath(); g.arc(x, ey + 26 + len, 4, 0, 6.3); g.fill(); }
  }
  const [mx, my] = P(0, -0.5, 0.86);
  g.fillStyle = '#000'; g.beginPath(); g.ellipse(mx, my + 10, 22, 58, 0, 0, 6.3); g.fill();
  g.fillStyle = '#d8d0b0';
  for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(mx + k * 6, my - 46); g.lineTo(mx + k * 6 + 3, my - 30); g.lineTo(mx + k * 6 - 3, my - 30); g.fill(); g.beginPath(); g.moveTo(mx + k * 6, my + 66); g.lineTo(mx + k * 6 + 3, my + 50); g.lineTo(mx + k * 6 - 3, my + 50); g.fill(); }
  g.strokeStyle = 'rgba(90,0,0,.9)'; g.lineWidth = 3;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(mx + s * 20, my); g.quadraticCurveTo(mx + s * 60, my - 20, mx + s * 90, my - 50); g.stroke(); }
  g.fillStyle = 'rgba(80,0,0,.85)'; for (let k = 0; k < 3; k++) g.fillRect(mx - 14 + k * 12, my + 60, 4, 40 + R() * 70);
  // arkası ve tepesi: ıslak, yapışık siyah saç
  g.fillStyle = '#040404';
  for (let x = 0; x < W; x++) {
    const u = x / W, du = Math.min(Math.abs(u - 0.25), 1 - Math.abs(u - 0.25));
    g.fillRect(x, 0, 1, du > 0.17 ? H : H * (0.24 + R() * 0.04));
  }
}
export function hagFaceTexture() { return tex(1024, 512, hagPaint); }

// Bilinçaltı ani yüz (ekranda bir an beliren): düz bir canvas, data URL olarak döner
export function screamerImage() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
  const gr = g.createRadialGradient(256, 240, 40, 256, 256, 300); gr.addColorStop(0, '#d8d4c8'); gr.addColorStop(0.6, '#5a5850'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) blob(g, R() * 512, R() * 512, 20 + R() * 60, 'rgba(40,20,20,.3)');
  g.lineWidth = 2; for (let i = 0; i < 80; i++) { g.strokeStyle = `rgba(10,0,0,${0.3 + R() * 0.5})`; walk(g, 120 + R() * 270, 80 + R() * 330, 14, 9, 1.0, R() * 6.28); }
  for (const s of [-1, 1]) {
    const ex = 256 + s * 82, ey = 200; blob(g, ex, ey, 110, 'rgba(0,0,0,.9)');
    g.fillStyle = '#000'; g.beginPath(); g.ellipse(ex, ey, 50, 64, s * 0.25, 0, 6.3); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + s * 6, ey + 8, 5, 0, 6.3); g.fill();
    g.fillStyle = '#000'; for (let k = 0; k < 4; k++) g.fillRect(ex - 24 + k * 14, ey + 50, 6, 120 + R() * 140);
  }
  g.fillStyle = '#000'; g.beginPath(); g.ellipse(256, 380, 70, 120, 0, 0, 6.3); g.fill();
  g.fillStyle = '#ddd5b5'; for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(256 + k * 14, 268); g.lineTo(262 + k * 14, 300); g.lineTo(250 + k * 14, 300); g.fill(); }
  g.fillStyle = 'rgba(120,0,0,.9)'; for (let k = 0; k < 5; k++) g.fillRect(200 + k * 25, 470, 8, 60);
  return c.toDataURL('image/jpeg', 0.8);
}
