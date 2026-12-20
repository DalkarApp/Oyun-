// DUYULAN SES — iskeletli 3D karakterler.
// Her karakter chars/<isim>.json içinde: insan iskeleti (kalça, omurga, göğüs, boyun, kafa, omuz-dirsek-bilek,
// kalça-diz-bilek) ve bu kemiklere deri ağırlıklarıyla bağlı bir 3D gövde. Yüzey, çizimlerin ön / arka / sağ / sol
// hâllerinden kemik kemik eşlenmiş dokularla boyanır.
// Hareket: yürüyüş döngüsü (diz bükme, kalça salınımı, kol karşı salınımı), yay-sönümlü ikincil hareket
// (kafa, gövde, kollar gecikmeli takip eder), yerçekimiyle devrilme ve kalkma.
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const texCache = {}, rigCache = {};
function tex(url) {
  if (texCache[url]) return texCache[url];
  const t = loader.load(url);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (texCache[url] = t);
}
function b64(s, T) {
  const bin = atob(s), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new T(u8.buffer);
}
function rig(key) {
  if (rigCache[key]) return rigCache[key];
  return (rigCache[key] = fetch(`chars/${key}.json`).then(r => r.json()).then(j => {
    const g = new THREE.BufferGeometry();
    const v = b64(j.v, Float32Array), uv = b64(j.uv, Float32Array), n = v.length / 3;
    const fb = new Float32Array(n * 4), rl = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { fb[i * 4 + k] = uv[i * 8 + k]; rl[i * 4 + k] = uv[i * 8 + 4 + k]; }
    g.setAttribute('position', new THREE.BufferAttribute(v, 3));
    g.setAttribute('uvFB', new THREE.BufferAttribute(fb, 4));
    g.setAttribute('uvRL', new THREE.BufferAttribute(rl, 4));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(b64(j.si, Uint8Array), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(b64(j.sw, Uint8Array), 4, true));
    g.setIndex(new THREE.BufferAttribute(b64(j.i, Uint16Array), 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return { geo: g, bones: j.bones, info: j.info || {} };
  }));
}

const VERT = /* glsl */`
attribute vec4 uvFB; attribute vec4 uvRL;
varying vec4 vFB; varying vec4 vRL; varying vec3 vRN; varying float vHead;
uniform float uHeadIdx;
`;
const FRAG = /* glsl */`
uniform sampler2D tF, tB, tR, tL, eF, eB, eR, eL;
varying vec4 vFB; varying vec4 vRL; varying vec3 vRN; varying float vHead;
vec4 proj(sampler2D f, sampler2D b, sampler2D r, sampler2D l, bool alphaW) {
  vec3 n = normalize(vRN);
  vec4 cf = texture2D(f, vFB.xy), cb = texture2D(b, vFB.zw), cr = texture2D(r, vRL.xy), cl = texture2D(l, vRL.zw);
  // kafada yüzün önü (öne ~60° içinde bakan her yer) yalnız ön çizimden boyanır; geçiş şakaklarda, saçta olur.
  // Böylece çapraz bakınca yüzün ortasında dikiş / çift burun oluşmaz, kafanın yanları yine yan çizimden gelir.
  float hd = clamp(vHead, 0.0, 1.0);
  vec3 a = pow(abs(n), vec3(4.0));
  float hf = smoothstep(0.25, 0.5, n.z);
  float wf = mix((n.z > 0.0 ? a.z : 0.0) * 1.7, hf * 8.0, hd) + 0.004;
  float wb = (n.z < 0.0 ? a.z : 0.0) + 0.002;
  float sw = mix(0.9, (1.0 - hf) * 1.4, hd);
  float wr = (n.x < 0.0 ? a.x : 0.0) * sw + 0.002, wl = (n.x > 0.0 ? a.x : 0.0) * sw + 0.002;
  wf += a.y * 0.5; wb += a.y * 0.5;
  if (alphaW) { wf *= cf.a + 0.01; wb *= cb.a + 0.01; wr *= cr.a + 0.01; wl *= cl.a + 0.01; }
  float s = wf + wb + wr + wl;
  return (cf * wf + cb * wb + cr * wr + cl * wl) / s;
}
// çizimin açık-koyu tonlarından yüzey kabartması (kırışık, kumaş kıvrımı, yara): ışık bunlara göre gölge düşürür
vec3 bumpN(vec3 sp, vec3 n, vec2 dH, float fd) {
  vec3 sx = normalize(dFdx(sp)), sy = normalize(dFdy(sp));
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * fd;
  return normalize(abs(det) * n - sign(det) * (dH.x * r1 + dH.y * r2));
}
`;
function makeMat(key, ghost) {
  const U = { uHeadIdx: { value: 4 } };
  'FBRL'.split('').forEach((c, i) => {
    const n = `chars/${key}_${['front', 'back', 'right', 'left'][i]}`;
    U['t' + c] = { value: tex(n + '.webp') };
    U['e' + c] = { value: ghost ? null : tex(n + '_e.webp') };
  });
  const m = ghost
    ? new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: true, color: 0xd8f0ff })
    : new THREE.MeshPhongMaterial({ emissive: 0xffffff, specular: 0x262220, shininess: 22 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFB = uvFB; vRL = uvRL; vRN = normal;\nvHead = (abs(skinIndex.x - uHeadIdx) < 0.5 ? skinWeight.x : 0.0) + (abs(skinIndex.y - uHeadIdx) < 0.5 ? skinWeight.y : 0.0) + (abs(skinIndex.x - uHeadIdx + 1.0) < 0.5 ? skinWeight.x * 0.7 : 0.0);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG)
      .replace('#include <map_fragment>', ghost
        ? 'vec4 tc = proj(tF, tB, tR, tL, true); diffuseColor *= tc; diffuseColor.a = clamp(tc.a * 1.4, 0.0, 1.0) * opacity; if (diffuseColor.a < 0.04) discard;'
        : 'vec4 tc = proj(tF, tB, tR, tL, true); diffuseColor.rgb *= tc.rgb;')
      .replace('#include <emissivemap_fragment>', ghost ? '' : 'totalEmissiveRadiance *= proj(eF, eB, eR, eL, false).rgb;');
    if (!ghost) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>',
      '#include <normal_fragment_maps>\n{ float hgt = dot(tc.rgb, vec3(0.3, 0.59, 0.11)); normal = bumpN(-vViewPosition, normal, vec2(dFdx(hgt), dFdy(hgt)) * mix(2.5, 0.6, clamp(vHead, 0.0, 1.0)), faceDirection); }');
  };
  m.customProgramCacheKey = () => 'dsSkin3' + (ghost ? 'G' : 'P');
  m.userData.U = U;
  return m;
}

const clamp = THREE.MathUtils.clamp;
const _p = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'XYZ');

/** yay-sönümlü tek kanal: hedefi kütleli bir eklem gibi takip eder */
class Spring {
  constructor(k = 90, z = 0.75) { this.x = 0; this.v = 0; this.k = k; this.c = 2 * Math.sqrt(k) * z; }
  step(t, dt) { this.v += (this.k * (t - this.x) - this.c * this.v) * dt; this.x += this.v * dt; return this.x; }
}

/**
 * Modelin eski parçalarını gizler, yerine iskeletli 3D karakteri koyar.
 * opts: { height, ghost, quad, float, tilt: () => devrilme hedefi (−π/2 = sırtüstü), props: [{obj, hand:'R'|'L', at:[x,y,z]}] }
 * Oyun mantığının eski görünmez parçalarındaki açılar (kollar, kafa, gövde) eklemlere hedef olarak aktarılır.
 */
export function dress(model, key, opts = {}) {
  const H = opts.height || 2;
  model.group.traverse(o => { if (o.isMesh && o !== model.flashMesh) o.visible = false; });
  const holder = new THREE.Group(); model.group.add(holder);
  model.artKey = key;
  const mat = makeMat(key, opts.ghost);
  if (model.mats && opts.ghost) model.mats.push(mat);
  model.card = null;
  rig(key).then(R => build(model, opts, H, holder, mat, R));
  return holder;
}

function build(model, opts, H, holder, mat, R) {
  const bones = [], B = {};
  R.bones.forEach(([name, par, x, y, z]) => {
    const b = new THREE.Bone(); b.name = name;
    const pp = par >= 0 ? R.bones[par] : [0, 0, 0, 0, 0];
    b.position.set(x - pp[2], y - pp[3], z - pp[4]);
    if (par >= 0) bones[par].add(b);
    bones.push(b); B[name] = b; b.userData.rest = b.position.clone();
  });
  const mesh = new THREE.SkinnedMesh(R.geo, mat);
  mesh.add(bones[0]);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.scale.setScalar(H); mesh.frustumCulled = false;
  holder.add(mesh);
  model.card = mesh; model.bones = B;
  mat.userData.U.uHeadIdx.value = R.bones.findIndex(b => b[0] === 'head');
  // eldeki eşyalar bilek kemiğine taşınır
  for (const pr of opts.props || []) {
    const bone = B[pr.hand === 'L' ? 'wrL' : 'wrR']; if (!bone) continue;
    const o = pr.obj; if (o.parent) o.parent.remove(o);
    o.position.set(pr.at[0] / H, pr.at[1] / H, pr.at[2] / H);
    o.rotation.set(...(pr.rot || [0, 0, 0]));
    o.scale.setScalar(1 / H);
    o.traverse(c => { if (c.isMesh && c !== model.flashMesh) c.visible = true; });
    bone.add(o);
  }
  const anim = opts.quad ? quadAnimator(model, B) : bipedAnimator(model, B, opts, H);
  let last = null, lastT = performance.now();
  const st = { spd: 0, acc: 0, turn: 0, yaw0: null };
  mesh.onBeforeRender = () => {
    const now = performance.now(), dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (dt <= 0) return;
    model.group.getWorldPosition(_p);
    const moved = last ? Math.hypot(_p.x - last.x, _p.z - last.z) : 0;
    if (!last) last = new THREE.Vector3(); last.copy(_p);
    const s = moved > 2 ? 0 : Math.min(9, moved / dt);
    const ns = st.spd + (s - st.spd) * Math.min(1, dt * 6);
    st.acc += ((ns - st.spd) / dt - st.acc) * Math.min(1, dt * 5); st.spd = ns;
    const yaw = model.group.rotation.y;
    if (st.yaw0 !== null) { let d = yaw - st.yaw0; d = Math.atan2(Math.sin(d), Math.cos(d)); st.turn += (clamp(d / dt, -4, 4) - st.turn) * Math.min(1, dt * 5); }
    st.yaw0 = yaw;
    anim(dt, now / 1000, st, holder);
    holder.updateMatrixWorld(true);
  };
}

function setRot(b, x, y, z) { if (!b) return; _e.set(x, y, z, 'XYZ'); b.quaternion.setFromEuler(_e); }

function bipedAnimator(model, B, opts, H) {
  // kolların dinlenme açısı: çizimdeki A duruşunu yanlara indir
  const restZ = {};
  for (const [s, sh, el, wr] of [[1, 'shL', 'elL', 'wrL'], [-1, 'shR', 'elR', 'wrR']]) {
    const v1 = B[el].userData.rest, v2 = B[wr].userData.rest;
    const a1 = Math.atan2(v1.x, -v1.y), a2 = Math.atan2(v2.x, -v2.y);
    restZ[sh] = s * 0.09 - a1;
    restZ[el] = s * 0.04 - a2 - restZ[sh];
  }
  const legLen = B.hipL.userData.rest.length() + B.knL.userData.rest.length() + B.anL.userData.rest.length();
  const S = {}; const sp = (n, k, z) => (S[n] = S[n] || new Spring(k, z));
  const seed = Math.random() * 10;
  let phase = Math.random() * 6, fall = 0, fallV = 0, getUp = 0, twT = 0, tw = 0, digT = 0;
  const ghost = !!opts.ghost, float = !!opts.float;
  const arms = model.arms || [], head = model.head;
  return (dt, t, st, holder) => {
    const spd = float ? Math.min(st.spd, 2.5) : st.spd;
    const amp = clamp(spd / 1.7, 0, 1.3);
    const run = clamp((spd - 2.2) / 1.5, 0, 1);
    if (spd > 0.1) phase += dt * Math.PI * 2 * (0.55 + 0.27 * Math.min(spd, 5));
    const sL = Math.sin(phase), cL = Math.cos(phase);
    // --- devrilme: ayak bileğinin üstünde ters sarkaç gibi yerçekimiyle sırtüstü düşer, sekip durur ---
    const tgt = opts.tilt ? opts.tilt() : 0;
    const down = tgt < -0.6;
    if (down) {
      getUp = 0;
      if (fall > -0.1) fall = -0.1;
      const L = legLen * H * 0.6;
      fallV += -(9.8 / L) * Math.sin(-fall) * dt;
      fall += fallV * dt;
      if (fall < -Math.PI / 2) { fall = -Math.PI / 2; fallV = Math.abs(fallV) > 0.6 ? -fallV * 0.28 : 0; }
    } else if (fall < 0) {
      getUp = Math.min(1, getUp + dt * 0.9);
      fallV = 0; fall = Math.min(0, fall + dt * (0.6 + getUp * 2.2));
    }
    const lying = clamp(-fall / (Math.PI / 2), 0, 1);           // 0 ayakta, 1 yerde
    const rising = fall < 0 && !down ? lying : 0;
    // --- eski parçalardan gelen hedefler ---
    const aR = arms[1] ? arms[1].rotation.x : 0, aL = arms[0] ? arms[0].rotation.x : 0;
    const azL = arms[0] ? arms[0].rotation.z : 0;
    const hx = head ? head.rotation.x : 0, hy = head ? head.rotation.y : 0, hz = head ? head.rotation.z : 0;
    const torso = model.torso ? model.torso.rotation.x : 0;
    const crouch = model.crouch ? 1 : 0;
    // kazma döngüsü: küreği toprağa bas, kaldır, omuz üstünden at
    const digW = sp('dig', 20, 1).step(model.digging && spd < 0.4 && !down ? 1 : 0, dt);
    if (digW > 0.01) digT += dt;
    const du = (digT / 2.1) % 1, push = 0.5 - 0.5 * Math.cos(du * Math.PI * 2);
    const toss = du > 0.6 ? Math.sin((du - 0.6) / 0.4 * Math.PI) : 0;
    // --- bacaklar: yürüyüş döngüsü (salınımda diz bükülür, basışta gerilir) ---
    const legs = [[B.hipL, B.knL, B.anL], [B.hipR, B.knR, B.anR]];
    for (let i = 0; i < 2; i++) {
      const [hip, kn, an] = legs[i];
      const th = phase + i * Math.PI, s = Math.sin(th);
      let hf = -(0.38 + 0.2 * run) * amp * s;
      let kf = amp * (0.1 + (0.85 + 0.5 * run) * Math.pow(Math.max(0, Math.cos(th + 0.35)), 1.6));
      if (float) { hf = Math.sin(t * 1.3 + i * 2) * 0.08 - 0.1; kf = 0.25 + Math.sin(t * 1.3 + i) * 0.1; }
      hf = hf * (1 - crouch) - 1.05 * crouch; kf = kf * (1 - crouch) + 1.7 * crouch;
      hf -= digW * (0.1 + 0.35 * push); kf += digW * (0.12 + 0.5 * push);
      // düşerken dizler bükülür, yerde gevşer; kalkarken çömelir
      hf += lying * (down ? -0.35 - i * 0.1 : -1.2 * rising);
      kf += lying * (down ? 0.45 : 1.9 * rising);
      const hS = sp('h' + i, 160, 0.8).step(hf, dt), kS = sp('k' + i, 160, 0.8).step(kf, dt);
      setRot(hip, hS, 0, (i ? -1 : 1) * (0.03 + (down ? lying * 0.15 : 0)));
      setRot(kn, kS, 0, 0);
      setRot(an, -kS * 0.35 - hS * 0.3 + crouch * 0.5, 0, 0);
    }
    // --- kalça / gövde: inip kalkma, dönme, ivmeyle öne-arkaya yaylanma, nefes ---
    const bob = -(0.012 + 0.012 * run) * amp * sL * sL;
    const breathe = Math.sin(t * 1.8 + seed) * (1 - amp * 0.5);
    const lean = sp('lean', 40, 0.6).step(clamp(st.acc * 0.04, -0.25, 0.25), dt);
    const bank = sp('bank', 40, 0.7).step(clamp(-st.turn * 0.05 * amp, -0.2, 0.2), dt);
    B.root.position.y = B.root.userData.rest.y + bob - crouch * 0.17 + (float ? Math.sin(t * 1.6 + seed) * 0.02 : 0);
    setRot(B.root, 0.04 * amp + lean * 0.5 + crouch * 0.25 + rising * 0.5, 0.1 * amp * sL, 0.035 * amp * cL + bank + (1 - amp) * Math.sin(t * 0.5 + seed) * 0.015);
    setRot(B.spine, 0.03 * amp + 0.1 * run + lean * 0.5 + torso * 0.5 + breathe * 0.01 + rising * 0.4 + digW * (0.25 + 0.3 * push), -0.12 * amp * sL - digW * toss * 0.45, -0.02 * amp * cL);
    setRot(B.chest, torso * 0.5 + breathe * 0.025 + crouch * 0.2 + digW * 0.15 * push, -0.06 * amp * sL - digW * toss * 0.3, 0);
    // --- kafa: gecikmeli takip, ara sıra seğirme ---
    twT -= dt; if (twT <= 0) { twT = 0.3 + Math.random() * 2.5; tw = Math.random() < 0.3 ? (Math.random() - 0.5) * 0.15 : 0; }
    // bakış dengesi: gövde öne eğilse de kafa gözler ileri bakacak kadar geri kalkar (gerçek insanlar gibi);
    // kafa yana yatması küçük tutulur — büyük açılar yüzü ve boynu kırık gibi gösteriyordu
    const bodyPitch = 0.04 * amp + lean + crouch * 0.45 + 0.03 * amp + 0.1 * run + torso + digW * (0.25 + 0.45 * push);
    const gaze = down || lying > 0.05 ? 0 : -0.8 * bodyPitch;
    const hxS = sp('hx', 70, 0.65).step(clamp(hx, -0.5, 0.5) * 0.5 + gaze + (down ? lying * 0.35 : 0) + (ghost ? 0.1 : 0) + digW * 0.35, dt);
    const hyS = sp('hy', 50, 0.7).step(clamp(clamp(hy, -0.7, 0.7) + st.turn * 0.06 + Math.sin(t * 0.37 + seed) * 0.12 * (1 - amp), -0.8, 0.8), dt);
    const hzS = sp('hz', 90, 0.6).step(clamp(hz, -0.6, 0.6) * 0.22 + tw * 0.6, dt);
    setRot(B.neck, hxS * 0.45, hyS * 0.35, hzS * 0.3);
    setRot(B.head, hxS * 0.55 - 0.03 * amp * Math.abs(cL), hyS * 0.65, hzS * 0.7);
    // --- kollar: uzanma / nişan / vuruş eski açılardan, yoksa yürüyüşe karşı salınım ---
    const ghostArm = ghost && !arms.length ? -0.55 + Math.sin(t * 1.2) * 0.1 : null;
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, src = i ? aR : aL;
      const swing = s * (0.32 + 0.3 * run) * amp * sL;
      let fl = src < -0.35 ? src : swing + (ghost ? -0.2 : 0);
      if (ghostArm !== null) fl = ghostArm + (i ? 0.05 : 0);
      let el = src < -0.35 ? -0.15 : -0.12 - (0.25 + 0.9 * run) * amp * Math.max(0, s * sL);
      let ab = (i ? 0 : azL) * 0.6;
      if (crouch) { fl = Math.min(fl, -0.35); el -= 0.4; }
      // küreği taşırken sağ kol önde ve bükülü durur, az sallanır
      if (opts.carry && i === 1 && src >= -0.35) { fl = -0.3 + swing * 0.3; el = -0.65; }
      if (digW > 0.01) {
        const df = i ? -0.55 - 0.45 * push : -0.85 - 0.3 * push, de = i ? -0.5 + 0.3 * push : -0.9 + 0.3 * push;
        fl = fl * (1 - digW) + df * digW; el = el * (1 - digW) + de * digW; ab += digW * (i ? 0.15 : -0.35);
      }
      // düşerken kollar savrulur, yerde açık kalır, kalkarken yere dayanır
      if (lying > 0) {
        const fl2 = down ? -1.0 - 0.6 * Math.sin(t * 5 + i) * (1 - lying) : -0.3;
        fl = fl * (1 - lying) + fl2 * lying;
        ab = ab * (1 - lying) + s * (down ? 0.9 : 0.4) * lying;
        el = el * (1 - lying) + (down ? -0.4 : -0.1) * lying;
      }
      const flS = sp('a' + i, 110, 0.6).step(fl, dt), abS = sp('z' + i, 90, 0.7).step(ab, dt), elS = sp('e' + i, 120, 0.6).step(el, dt);
      const sh = i ? 'shR' : 'shL', eb = i ? 'elR' : 'elL', wr = i ? 'wrR' : 'wrL';
      setRot(B[sh], flS, 0, restZ[sh] + abS);
      setRot(B[eb], elS, 0, restZ[eb]);
      setRot(B[wr], Math.sin(t * 1.4 + i + seed) * 0.05, 0, 0);
    }
    // --- bütün beden: devrilme ve süzülme ---
    holder.rotation.set(fall, 0, 0);
    holder.position.set(0, (float ? 0.12 + Math.sin(t * 1.1 + seed) * 0.1 : 0) + Math.sin(lying * Math.PI / 2) * 0.1 * H, 0);
  };
}

function quadAnimator(model, B) {
  const S = {}; const sp = (n, k, z) => (S[n] = S[n] || new Spring(k, z));
  let phase = Math.random() * 6; const seed = Math.random() * 10;
  const head = model.head, tail = model.tail;
  const legs = { FL: 0, BR: 0, FR: Math.PI, BL: Math.PI };
  return (dt, t, st) => {
    const spd = st.spd, amp = clamp(spd / 2.2, 0, 1.2), gallop = clamp((spd - 3) / 1.5, 0, 1);
    if (spd > 0.1) phase += dt * Math.PI * 2 * (1.1 + 0.35 * Math.min(spd, 5));
    const knocked = Math.abs(model.group.rotation.z) > 0.5;
    for (const n in legs) {
      // çapraz tırıs; hızlanınca dörtnala (ön ve arka çiftler birlikte)
      const off = gallop > 0.5 ? (n[0] === 'F' ? 0 : 1.2) + (n[1] === 'L' ? 0 : 0.3) : legs[n];
      const ph = phase + off, s = Math.sin(ph), c = Math.cos(ph);
      let u = -0.5 * amp * s, m = amp * 0.75 * Math.max(0, c), l = -amp * 0.45 * Math.max(0, c);
      if (n[0] === 'B') { m = -m * 0.8; l = -l * 1.2; }
      if (knocked) { u = Math.sin(t * 9 + off) * 0.15 * Math.max(0, Math.sin(t * 0.7)); m = 0.3; l = -0.2; }
      setRot(B[n + '1'], sp(n + 1, 180, 0.8).step(u, dt), 0, 0);
      setRot(B[n + '2'], sp(n + 2, 180, 0.8).step(m, dt), 0, 0);
      setRot(B[n + '3'], sp(n + 3, 180, 0.8).step(l, dt), 0, 0);
    }
    const breathe = Math.sin(t * (spd > 0.5 ? 9 : 3) + seed);
    B.root.position.y = B.root.userData.rest.y + Math.abs(Math.sin(phase)) * 0.02 * amp + breathe * 0.003;
    setRot(B.root, Math.sin(phase * 2) * 0.03 * amp * (1 + gallop * 2), 0, 0);
    setRot(B.chest, -Math.sin(phase * 2) * 0.03 * amp * (1 + gallop * 2) + breathe * 0.01, Math.sin(phase) * 0.04 * amp, 0);
    const hj = head ? head.rotation.x : 0, bite = clamp(-hj * 2, 0, 1);
    setRot(B.neck, sp('nx', 80, 0.6).step(0.1 * amp - bite * 0.3, dt), Math.sin(t * 0.6 + seed) * 0.2 * (1 - amp), 0);
    setRot(B.head, sp('hx', 120, 0.5).step(hj * 0.6 + bite * 0.5 - Math.abs(Math.cos(phase)) * 0.05 * amp, dt), 0, 0);
    B.head.position.z = B.head.userData.rest.z + bite * 0.05;
    const wag = tail ? tail.rotation.y : Math.sin(t * 8) * 0.4;
    setRot(B.tail, sp('tx', 60, 0.5).step(0.35 - (knocked ? 0.6 : 0), dt), wag * 1.2, 0);
  };
}

export const SCREAMERS = ['kopek', 'ruh', 'gelin', 'yanmis', 'bekci', 'mezarci', 'kiz', 'bataklik'].map(k => `chars/scr_${k}.webp`);
const ALL = ['bekci', 'kiz', 'kopek', 'mezarci', 'ruh', 'gelin', 'bataklik', 'yanmis', 'soluk', 'erkek', 'kadin'];
export function preload() {
  for (const u of SCREAMERS) { const i = new Image(); i.src = u; }
  for (const k of ALL) {
    rig(k);
    for (const v of ['front', 'back', 'right', 'left']) { tex(`chars/${k}_${v}.webp`); if (k !== 'ruh' && k !== 'soluk') tex(`chars/${k}_${v}_e.webp`); }
  }
}
