// DUYULAN SES — Ses efektleri. Hepsi Web Audio ile anlık üretilir (dosya gerekmez).
export class Sound {
  constructor() { this.ctx = null; this.master = null; this.muted = false; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    this.ctx = new C();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.9; }
  get t() { return this.ctx.currentTime; }

  _out(vol, pan = 0) {
    const g = this.ctx.createGain(); g.gain.value = vol;
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0));
      g.connect(p); p.connect(this.master);
    } else g.connect(this.master);
    return g;
  }
  _env(param, t0, attack, peak, dur) {
    peak = Math.max(0.0002, peak);
    param.setValueAtTime(0.0001, t0);
    param.exponentialRampToValueAtTime(peak, t0 + Math.max(0.001, attack));
    param.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }
  // Filtrelenmiş gürültü patlaması
  burst({ dur = 0.1, type = 'lowpass', freq = 800, q = 1, vol = 0.5, pan = 0, attack = 0.003, delay = 0 } = {}) {
    if (!this.ctx || vol < 0.003) return;
    const t = this.t + delay;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    src.connect(f); f.connect(g); g.connect(this._out(1, pan));
    this._env(g.gain, t, attack, vol, dur);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  // Ton
  tone({ type = 'sine', f0 = 440, f1 = null, dur = 0.2, vol = 0.3, pan = 0, attack = 0.005, delay = 0, filter = null, vib = 0 } = {}) {
    if (!this.ctx || vol < 0.003) return;
    const t = this.t + delay;
    const o = this.ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    let lfo;
    if (vib) {
      lfo = this.ctx.createOscillator(); lfo.frequency.value = 7;
      const lg = this.ctx.createGain(); lg.gain.value = vib; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    const g = this.ctx.createGain();
    let node = o;
    if (filter) {
      const f = this.ctx.createBiquadFilter(); f.type = filter.type; f.frequency.value = filter.freq; f.Q.value = filter.q || 1;
      o.connect(f); node = f;
    }
    node.connect(g); g.connect(this._out(1, pan));
    this._env(g.gain, t, attack, vol, dur);
    o.start(t); o.stop(t + dur + 0.05);
  }


  // ---- Ses sentezi: bozuk, hırıltılı "ses telleri" (formant filtreleri + distorsiyon) ----
  _shaper(k) {
    const n = 1024, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (3 + k) * x * 20 * Math.PI / 180 / (Math.PI + k * Math.abs(x)); }
    const s = this.ctx.createWaveShaper(); s.curve = c; s.oversample = '2x'; return s;
  }
  voice({ f0 = 120, f1 = null, dur = 1, formants = [700, 1100, 2600], vol = 0.4, pan = 0, dist = 0, vib = 0, attack = 0.05, delay = 0, rough = 0.06, breath = 0.35 } = {}) {
    if (!this.ctx || vol < 0.003) return;
    const ctx = this.ctx, t = this.t + delay, end = t + dur + 0.05;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const j = ctx.createOscillator(); j.type = 'square'; j.frequency.value = 17 + Math.random() * 12;
    const jg = ctx.createGain(); jg.gain.value = f0 * rough; j.connect(jg); jg.connect(o.frequency);
    if (vib) { const l = ctx.createOscillator(); l.frequency.value = 6; const lg = ctx.createGain(); lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(end); }
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const ng = ctx.createGain(); ng.gain.value = breath; n.connect(ng);
    const src = ctx.createGain(); o.connect(src); ng.connect(src);
    const sum = ctx.createGain();
    formants.forEach((f, i) => { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 6; const g = ctx.createGain(); g.gain.value = [1, 0.7, 0.35, 0.2][i] ?? 0.2; src.connect(bp); bp.connect(g); g.connect(sum); });
    let node = sum; if (dist) { const sh = this._shaper(dist); sum.connect(sh); node = sh; }
    const env = ctx.createGain(); node.connect(env); env.connect(this._out(1, pan));
    this._env(env.gain, t, attack, vol * 2.5, dur);
    o.start(t); j.start(t); n.start(t, Math.random()); o.stop(end); j.stop(end); n.stop(end);
  }
  roar(o = {}) {
    const v = o.vol ?? 1;
    this.voice({ f0: 105, f1: 62, dur: 1.6, formants: [680, 1080, 2500], vol: 0.55 * v, pan: o.pan, dist: 80, attack: 0.06, rough: 0.12 });
    this.voice({ f0: 52, f1: 40, dur: 1.5, formants: [400, 800], vol: 0.4 * v, pan: o.pan, dist: 40, attack: 0.1 });
    this.burst({ dur: 1.4, freq: 500, vol: 0.3 * v, pan: o.pan, attack: 0.1 });
  }
  breath(o = {}) {
    const v = o.vol ?? 1;
    this.burst({ dur: 1.1, type: 'bandpass', freq: 1100, q: 0.9, vol: 0.13 * v, pan: o.pan, attack: 0.6 });
    this.voice({ f0: 68, f1: 55, dur: 1.3, formants: [520, 1400], vol: 0.12 * v, pan: o.pan, dist: 20, attack: 0.25, delay: 1.15, rough: 0.15, breath: 0.8 });
  }
  giggle(o = {}) {
    const v = o.vol ?? 1;
    for (let i = 0; i < 6; i++) this.voice({ f0: 640 - i * 25, f1: 560 - i * 25, dur: 0.11, formants: [380, 2300, 3100], vol: 0.18 * v, pan: o.pan, attack: 0.01, delay: i * 0.15, rough: 0.01, breath: 0.2 });
  }
  sob(o = {}) {
    const v = o.vol ?? 1;
    for (let i = 0; i < 3; i++) this.voice({ f0: 470 - i * 20, f1: 360, dur: 0.6, formants: [450, 1700, 2800], vol: 0.13 * v, pan: o.pan, attack: 0.05, delay: i * 0.75, vib: 25, rough: 0.02, breath: 0.6 });
  }
  stinger() {
    for (const f of [55, 58.3, 82.4, 87.3, 116.5, 123.5]) this.tone({ type: 'sawtooth', f0: f, dur: 2.6, vol: 0.09, attack: 0.02, filter: { type: 'lowpass', freq: 1500 } });
    this.burst({ dur: 1.6, type: 'highpass', freq: 2200, vol: 0.3, attack: 0.02 });
    this.tone({ f0: 32, dur: 2.4, vol: 0.5 });
  }


  // ---- DUYULAN SES: yeni sesler ----
  alarm() { // konum duyurusu: kilise çanı + siren
    for (let i = 0; i < 3; i++) { this.tone({ f0: 196, dur: 2.2, vol: 0.35, delay: i * 0.9 }); this.tone({ f0: 392 * 1.01, dur: 1.6, vol: 0.12, delay: i * 0.9 }); this.tone({ f0: 587, dur: 1.2, vol: 0.06, delay: i * 0.9 }); }
    this.tone({ type: 'sawtooth', f0: 300, f1: 700, dur: 1.2, vol: 0.12, filter: { type: 'lowpass', freq: 1500 } });
    this.tone({ type: 'sawtooth', f0: 700, f1: 300, dur: 1.2, vol: 0.12, delay: 1.2, filter: { type: 'lowpass', freq: 1500 } });
  }
  musicBox(o = {}) { // özgün, akortsuz ninni
    const v = o.vol ?? 1, notes = [76, 79, 74, 76, 72, 74, 71, 72, 69, 71, 67, 64];
    notes.forEach((n, i) => { const f = 440 * Math.pow(2, (n - 69) / 12) * (1 + (Math.random() - 0.5) * 0.02); this.tone({ type: 'triangle', f0: f, dur: 0.9, vol: 0.07 * v, pan: o.pan, delay: i * 0.38 * (1 + i * 0.02) }); this.tone({ f0: f * 2.01, dur: 0.4, vol: 0.02 * v, pan: o.pan, delay: i * 0.38 * (1 + i * 0.02) }); });
  }
  laugh(o = {}) { // kızın gülüşü
    const v = o.vol ?? 1;
    for (let i = 0; i < 7; i++) this.voice({ f0: 520 + Math.sin(i) * 60, f1: 470, dur: 0.12, formants: [700, 1800, 3000], vol: 0.2 * v, pan: o.pan, attack: 0.01, delay: i * 0.16, rough: 0.04, breath: 0.4, dist: 8 });
  }
  scissors(o = {}) { const v = o.vol ?? 1; for (let i = 0; i < 2; i++) { this.burst({ dur: 0.05, type: 'highpass', freq: 4000, vol: 0.35 * v, pan: o.pan, delay: i * 0.18 }); this.tone({ f0: 3500, dur: 0.15, vol: 0.05 * v, pan: o.pan, delay: i * 0.18 }); } }
  dig(o = {}) { const v = o.vol ?? 1; this.burst({ dur: 0.25, freq: 700, vol: 0.45 * v, pan: o.pan }); this.burst({ dur: 0.35, type: 'bandpass', freq: 300, vol: 0.35 * v, pan: o.pan, delay: 0.25 }); }
  shovelHit(o = {}) { this.tone({ type: 'triangle', f0: 420, dur: 0.6, vol: 0.25, pan: o.pan }); this.burst({ dur: 0.2, freq: 900, vol: 0.6, pan: o.pan }); }
  bite() { this.burst({ dur: 0.08, type: 'bandpass', freq: 1800, vol: 0.5 }); this.voice({ f0: 260, f1: 160, dur: 0.25, formants: [700, 1400], vol: 0.3, dist: 40 }); }
  scratch() { for (let i = 0; i < 3; i++) this.burst({ dur: 0.12, type: 'bandpass', freq: 3000 + i * 500, q: 3, vol: 0.4, delay: i * 0.06 }); }
  wail(o = {}) { this.voice({ f0: 420, f1: 300, dur: 2.0, formants: [500, 900, 2600], vol: 0.22 * (o.vol ?? 1), pan: o.pan, vib: 30, attack: 0.5, rough: 0.02, breath: 0.6 }); }
  thunder() {
    this.burst({ dur: 0.25, type: 'highpass', freq: 1200, vol: 0.5 });
    this.burst({ dur: 3.5, freq: 160, vol: 0.7, attack: 0.08, delay: 0.15 });
    this.burst({ dur: 2.5, freq: 90, vol: 0.6, attack: 0.3, delay: 0.4 });
  }
  distantScream() { this.voice({ f0: 700, f1: 950, dur: 1.4, formants: [800, 1200, 2800], vol: 0.07, dist: 15, vib: 40, attack: 0.2 }); }
  pianoStab() { for (const f of [65.4, 69.3, 98, 103.8]) this.tone({ type: 'triangle', f0: f, dur: 3, vol: 0.15, attack: 0.005 }); }
  slam() { this.burst({ dur: 0.5, freq: 250, vol: 0.5 }); this.tone({ f0: 70, f1: 35, dur: 0.4, vol: 0.4 }); }
  ding() { this.tone({ f0: 1320, dur: 1.2, vol: 0.15 }); this.tone({ f0: 1046, dur: 1.4, vol: 0.12, delay: 0.25 }); }
  lever() { this.burst({ dur: 0.15, type: 'bandpass', freq: 600, vol: 0.6 }); this.burst({ dur: 0.08, type: 'highpass', freq: 2500, vol: 0.5, delay: 0.2 }); this.tone({ type: 'square', f0: 90, dur: 0.6, vol: 0.12, delay: 0.25 }); }
  gateOpen() { this.tone({ type: 'sawtooth', f0: 60, dur: 4, vol: 0.12, filter: { type: 'lowpass', freq: 300 } }); this.creak({ base: 70, dur: 3.5, fc: 700, vol: 1 }); }
  wrench() { for (let i = 0; i < 4; i++) { this.burst({ dur: 0.05, type: 'highpass', freq: 3000, vol: 0.3, delay: i * 0.15 }); this.tone({ type: 'triangle', f0: 1800, dur: 0.08, vol: 0.06, delay: i * 0.15 }); } }
  heal() { this.tone({ f0: 660, f1: 990, dur: 0.4, vol: 0.12 }); this.tone({ f0: 880, f1: 1320, dur: 0.5, vol: 0.08, delay: 0.1 }); }
  // sürekli sesler (motor, jeneratör, asansör)
  loop(name, { type = 'sawtooth', freq = 50, lp = 400, vol = 0.1, noise = 0 } = {}) {
    if (!this.ctx) return null;
    this.loops = this.loops || {};
    if (this.loops[name]) return this.loops[name];
    const ctx = this.ctx, g = ctx.createGain(); g.gain.value = 0; g.connect(this.master);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.connect(g);
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.connect(f); o.start();
    const am = ctx.createOscillator(); am.frequency.value = freq / 4; const amg = ctx.createGain(); amg.gain.value = 0.4; am.connect(amg); const vca = ctx.createGain(); vca.gain.value = 0.6; amg.connect(vca.gain); o.disconnect(); o.connect(vca); vca.connect(f); am.start();
    let n = null; if (noise) { n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true; const ng = ctx.createGain(); ng.gain.value = noise; n.connect(ng); ng.connect(f); n.start(); }
    g.gain.linearRampToValueAtTime(vol, this.t + 0.3);
    const L = { g, o, am, n, f, base: freq, vol };
    this.loops[name] = L; return L;
  }
  loopSet(name, { freq, vol, lp } = {}) {
    const L = this.loops && this.loops[name]; if (!L) return;
    const t = this.t;
    if (freq) { L.o.frequency.setTargetAtTime(freq, t, 0.1); L.am.frequency.setTargetAtTime(freq / 4, t, 0.1); }
    if (vol !== undefined) L.g.gain.setTargetAtTime(Math.max(0, vol), t, 0.1);
    if (lp) L.f.frequency.setTargetAtTime(lp, t, 0.1);
  }
  loopStop(name) {
    const L = this.loops && this.loops[name]; if (!L) return;
    delete this.loops[name];
    L.g.gain.setTargetAtTime(0, this.t, 0.15);
    setTimeout(() => { try { L.o.stop(); L.am.stop(); L.n && L.n.stop(); L.g.disconnect(); } catch { } }, 800);
  }
  stopAllLoops() { for (const k of Object.keys(this.loops || {})) this.loopStop(k); }
  carStart() { for (let i = 0; i < 3; i++) this.burst({ dur: 0.18, type: 'bandpass', freq: 400, vol: 0.4, delay: i * 0.22 }); this.tone({ type: 'sawtooth', f0: 40, f1: 90, dur: 0.6, vol: 0.3, delay: 0.7, filter: { type: 'lowpass', freq: 500 } }); }
  horn() { this.tone({ type: 'square', f0: 415, dur: 0.5, vol: 0.12, filter: { type: 'lowpass', freq: 1500 } }); this.tone({ type: 'square', f0: 330, dur: 0.5, vol: 0.12, filter: { type: 'lowpass', freq: 1500 } }); }
  crash() { this.burst({ dur: 0.6, freq: 1500, vol: 0.8 }); this.tone({ type: 'triangle', f0: 300, dur: 0.6, vol: 0.2 }); }
  pullCord() { this.burst({ dur: 0.35, type: 'bandpass', freq: 500, vol: 0.4 }); this.tone({ type: 'sawtooth', f0: 30, f1: 60, dur: 0.5, vol: 0.2, delay: 0.3, filter: { type: 'lowpass', freq: 300 } }); }

  // ---- Oyun sesleri ----
  step(o = {}) { this.burst({ dur: 0.09, freq: 420 + Math.random() * 250, vol: 0.16 * (o.vol ?? 1), pan: o.pan }); }
  enemyStep(o = {}) {
    const v = o.vol ?? 1;
    this.burst({ dur: 0.16, freq: 240, vol: 0.55 * v, pan: o.pan });
    this.tone({ f0: 70, f1: 40, dur: 0.14, vol: 0.3 * v, pan: o.pan });
  }
  creak(o = {}) {
    if (!this.ctx) return;
    const v = (o.vol ?? 1); if (v < 0.01) return;
    const ctx = this.ctx, t = this.t, dur = o.dur || 0.9, base = o.base || 110;
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.linearRampToValueAtTime(base * 1.7, t + dur * 0.4);
    osc.frequency.linearRampToValueAtTime(base * 0.85, t + dur);
    const am = ctx.createOscillator(); am.type = 'square';
    am.frequency.setValueAtTime(14, t); am.frequency.linearRampToValueAtTime(38, t + dur);
    const amg = ctx.createGain(); amg.gain.value = 0.5; am.connect(amg);
    const vca = ctx.createGain(); vca.gain.value = 0.5; amg.connect(vca.gain);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = o.fc || 950; bp.Q.value = 5;
    const env = ctx.createGain();
    osc.connect(vca); vca.connect(bp); bp.connect(env); env.connect(this._out(1, o.pan));
    const pk = 0.5 * v;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(pk, t + 0.06);
    env.gain.setValueAtTime(pk, t + dur * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.start(t); am.start(t); osc.stop(t + dur + 0.05); am.stop(t + dur + 0.05);
  }
  latch(o = {}) { this.burst({ dur: 0.04, type: 'highpass', freq: 2500, vol: 0.3 * (o.vol ?? 1), pan: o.pan }); }
  doorOpen(o = {}) { this.latch(o); this.creak({ ...o, dur: 0.9 + Math.random() * 0.3, base: 95 + Math.random() * 40 }); }
  doorClose(o = {}) {
    const v = o.vol ?? 1;
    this.creak({ ...o, dur: 0.4, base: 130, vol: v * 0.6 });
    this.burst({ dur: 0.3, freq: 300, vol: 0.7 * v, pan: o.pan, delay: 0.35 });
    this.tone({ f0: 85, f1: 40, dur: 0.25, vol: 0.45 * v, pan: o.pan, delay: 0.35 });
    this.latch({ ...o, vol: v });
  }
  locked() {
    for (let i = 0; i < 3; i++) this.burst({ dur: 0.05, type: 'highpass', freq: 2200, vol: 0.35, delay: i * 0.09 });
    this.burst({ dur: 0.25, type: 'bandpass', freq: 1400, q: 3, vol: 0.25 });
  }
  unlock() {
    this.latch({ vol: 1.2 });
    this.tone({ type: 'triangle', f0: 1500, dur: 0.08, vol: 0.15 });
    this.tone({ type: 'triangle', f0: 2300, dur: 0.12, vol: 0.12, delay: 0.07 });
    this.burst({ dur: 0.08, type: 'highpass', freq: 3000, vol: 0.3, delay: 0.12 });
  }
  screwTurn() {
    this.tone({ type: 'triangle', f0: 2300 + Math.random() * 300, f1: 2900, dur: 0.12, vol: 0.07 });
    this.burst({ dur: 0.06, type: 'highpass', freq: 4000, vol: 0.12 });
  }
  screwDrop() {
    this.tone({ f0: 3200, dur: 0.5, vol: 0.12 });
    this.tone({ f0: 4800, dur: 0.3, vol: 0.06, delay: 0.02 });
    this.tone({ f0: 3100, dur: 0.25, vol: 0.06, delay: 0.18 });
    this.tone({ f0: 3000, dur: 0.15, vol: 0.03, delay: 0.3 });
  }
  plateFall() {
    this.burst({ dur: 0.35, freq: 1400, vol: 0.5 });
    this.tone({ type: 'triangle', f0: 620, dur: 0.8, vol: 0.12 });
    this.tone({ type: 'triangle', f0: 955, dur: 0.6, vol: 0.08 });
  }
  gunshot() {
    this.burst({ dur: 0.5, freq: 3200, vol: 1.0, attack: 0.001 });
    this.burst({ dur: 0.15, type: 'bandpass', freq: 1000, q: 0.7, vol: 0.9, attack: 0.001 });
    this.tone({ f0: 160, f1: 38, dur: 0.35, vol: 0.9 });
    this.burst({ dur: 1.2, freq: 500, vol: 0.18, delay: 0.1, attack: 0.05 }); // yankı
  }
  shell(delay = 0.25) {
    const d = delay + Math.random() * 0.15;
    this.tone({ f0: 4200 + Math.random() * 800, dur: 0.12, vol: 0.04, delay: d });
    this.tone({ f0: 3600 + Math.random() * 400, dur: 0.08, vol: 0.025, delay: d + 0.09 });
  }
  ak47() { // kalın, tok, bas ağırlıklı
    this.burst({ dur: 0.3, freq: 2500, vol: 1.0, attack: 0.001 });
    this.burst({ dur: 0.1, type: 'bandpass', freq: 650, q: 0.8, vol: 0.95, attack: 0.001 });
    this.tone({ f0: 115, f1: 42, dur: 0.24, vol: 0.9 });
    this.tone({ type: 'square', f0: 1900, dur: 0.02, vol: 0.08, delay: 0.03 });
    this.burst({ dur: 0.7, freq: 380, vol: 0.14, delay: 0.05, attack: 0.03 });
    this.shell();
  }
  m416() { // keskin, çatlayan, daha tiz
    this.burst({ dur: 0.2, freq: 4500, vol: 0.85, attack: 0.001 });
    this.burst({ dur: 0.06, type: 'bandpass', freq: 1600, q: 1, vol: 0.85, attack: 0.001 });
    this.tone({ f0: 190, f1: 65, dur: 0.15, vol: 0.6 });
    this.tone({ type: 'square', f0: 3300, dur: 0.015, vol: 0.06, delay: 0.02 });
    this.burst({ dur: 0.45, freq: 650, vol: 0.1, delay: 0.04, attack: 0.02 });
    this.shell(0.2);
  }
  shotgun(o = {}) {
    const v = o.vol ?? 1;
    this.burst({ dur: 0.8, freq: 2000, vol: 1.1 * v, pan: o.pan, attack: 0.001 });
    this.burst({ dur: 0.2, type: 'bandpass', freq: 480, q: 0.7, vol: 0.9 * v, pan: o.pan, attack: 0.001 });
    this.tone({ f0: 95, f1: 32, dur: 0.55, vol: 0.95 * v, pan: o.pan });
    this.burst({ dur: 1.6, freq: 380, vol: 0.28 * v, pan: o.pan, delay: 0.1, attack: 0.05 });
  }
  pump(o = {}) {
    const v = o.vol ?? 1;
    this.burst({ dur: 0.08, type: 'highpass', freq: 1400, vol: 0.45 * v, pan: o.pan });
    this.burst({ dur: 0.09, type: 'bandpass', freq: 850, q: 1.5, vol: 0.4 * v, pan: o.pan, delay: 0.2 });
    this.tone({ type: 'square', f0: 620, dur: 0.03, vol: 0.12 * v, pan: o.pan, delay: 0.22 });
  }
  hurt() {
    this.voice({ f0: 190, f1: 120, dur: 0.4, formants: [620, 1050, 2500], vol: 0.35, dist: 12, attack: 0.01 });
    this.burst({ dur: 0.25, freq: 300, vol: 0.6 });
  }
  equip() { this.burst({ dur: 0.05, type: 'highpass', freq: 2500, vol: 0.3 }); this.burst({ dur: 0.07, type: 'bandpass', freq: 1200, vol: 0.3, delay: 0.12 }); }
  empty() { this.burst({ dur: 0.03, type: 'highpass', freq: 3000, vol: 0.35 }); this.burst({ dur: 0.03, type: 'highpass', freq: 2500, vol: 0.25, delay: 0.07 }); }
  pickup() { this.tone({ f0: 520, f1: 880, dur: 0.12, vol: 0.2 }); this.tone({ f0: 880, f1: 1320, dur: 0.14, vol: 0.14, delay: 0.08 }); }
  ammo() { for (let i = 0; i < 3; i++) this.tone({ type: 'triangle', f0: 1800 + i * 200, dur: 0.06, vol: 0.1, delay: i * 0.05 }); }
  drop(o = {}) { this.burst({ dur: 0.22, freq: 450, vol: 0.5 * (o.vol ?? 1), pan: o.pan }); }
  heartbeat(i = 1) {
    this.tone({ f0: 58, f1: 40, dur: 0.14, vol: 0.7 * i });
    this.tone({ f0: 52, f1: 38, dur: 0.14, vol: 0.5 * i, delay: 0.22 });
  }
  jumpscare() {
    this.roar({ vol: 1.4 }); this.stinger();
    for (const f of [310, 437, 523, 701, 839, 990]) this.tone({ type: 'sawtooth', f0: f, f1: f * 0.55, dur: 1.7, vol: 0.16, attack: 0.01 });
    this.burst({ dur: 1.5, type: 'highpass', freq: 1500, vol: 0.7, attack: 0.01 });
    this.tone({ type: 'square', f0: 90, f1: 45, dur: 1.5, vol: 0.3 });
  }
  bark(o = {}) {
    const v = o.vol ?? 1;
    for (let i = 0; i < 2; i++) this.voice({ f0: 330, f1: 190, dur: 0.14, formants: [850, 1500, 2600], vol: 0.35 * v, pan: o.pan, dist: 50, attack: 0.005, delay: i * 0.2, rough: 0.08 });
    for (let i = 0; i < 2; i++) {
      this.tone({ type: 'square', f0: 560, f1: 240, dur: 0.12, vol: 0.3 * v, pan: o.pan, delay: i * 0.2, filter: { type: 'bandpass', freq: 900, q: 1.5 } });
      this.burst({ dur: 0.1, type: 'bandpass', freq: 1300, vol: 0.25 * v, pan: o.pan, delay: i * 0.2 });
    }
  }
  dogGrowl(o = {}) { this.voice({ f0: 72, dur: 0.9, formants: [320, 700], vol: 0.3 * (o.vol ?? 1), pan: o.pan, dist: 60, attack: 0.1, rough: 0.2 }); }
  whimper(o = {}) { this.tone({ f0: 950, f1: 520, dur: 0.6, vol: 0.15 * (o.vol ?? 1), pan: o.pan, vib: 30 }); }
  ghostScream() {
    this.voice({ f0: 980, f1: 1450, dur: 1.5, formants: [950, 1350, 3000], vol: 0.5, dist: 25, vib: 70, attack: 0.02, rough: 0.03 });
    this.tone({ type: 'sawtooth', f0: 1100, f1: 1800, dur: 1.3, vol: 0.22, vib: 60, filter: { type: 'bandpass', freq: 1600, q: 2 } });
    this.tone({ f0: 1650, f1: 2300, dur: 1.2, vol: 0.18, vib: 80 });
    this.burst({ dur: 1.2, type: 'highpass', freq: 3000, vol: 0.4 });
  }
  whisper(o = {}) {
    const v = o.vol ?? 1;
    for (let i = 0; i < 3; i++) this.burst({ dur: 0.5 + Math.random() * 0.4, type: 'bandpass', freq: 2200 + Math.random() * 1500, q: 4, vol: 0.12 * v, pan: o.pan, attack: 0.2, delay: i * 0.45 });
  }
  growl(o = {}) {
    const v = o.vol ?? 1;
    this.voice({ f0: 78, f1: 58, dur: 1.2, formants: [460, 820, 2300], vol: 0.35 * v, pan: o.pan, dist: 60, attack: 0.15, rough: 0.14 });
    this.tone({ type: 'sawtooth', f0: 95, f1: 70, dur: 1.1, vol: 0.4 * v, pan: o.pan, filter: { type: 'lowpass', freq: 500 }, vib: 6 });
    this.burst({ dur: 1.0, freq: 300, vol: 0.25 * v, pan: o.pan, attack: 0.2 });
  }
  groan(o = {}) { this.voice({ f0: 135, f1: 52, dur: 1.8, formants: [520, 900, 2400], vol: 0.4 * (o.vol ?? 1), pan: o.pan, dist: 40, attack: 0.1, rough: 0.1 }); this.tone({ type: 'sawtooth', f0: 140, f1: 55, dur: 1.4, vol: 0.35 * (o.vol ?? 1), pan: o.pan, filter: { type: 'lowpass', freq: 700 } }); }
  fuseOn() {
    this.burst({ dur: 0.18, type: 'bandpass', freq: 3000, vol: 0.6 });
    this.burst({ dur: 0.1, type: 'bandpass', freq: 4000, vol: 0.4, delay: 0.2 });
    this.tone({ type: 'sawtooth', f0: 50, dur: 1.8, vol: 0.12, filter: { type: 'lowpass', freq: 300 }, delay: 0.25 });
    this.tone({ f0: 100, dur: 1.8, vol: 0.1, delay: 0.25 });
  }
  denied() { this.tone({ type: 'square', f0: 130, dur: 0.3, vol: 0.12 }); }
  floorCreak(o = {}) { this.creak({ ...o, base: 55, dur: 0.6, fc: 450 }); }
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone({ type: 'triangle', f0: f, dur: 0.5, vol: 0.18, delay: i * 0.15 })); }
  ui() { this.tone({ f0: 700, dur: 0.05, vol: 0.08 }); }
  coin() { this.tone({ type: 'square', f0: 988, dur: 0.08, vol: 0.08 }); this.tone({ type: 'square', f0: 1319, dur: 0.25, vol: 0.08, delay: 0.08 }); }
  dayBell() { [196, 185].forEach((f, i) => this.tone({ f0: f, dur: 2.5, vol: 0.25, delay: i * 1.2 })); }

  // ---- DAVUTLU: köy, sürü ve daha korkunç sesler ----
  horde(o = {}) { // yüzlerce boğuk sesten oluşan inleme korosu
    const v = o.vol ?? 1;
    for (let i = 0; i < 9; i++) this.voice({ f0: 90 + Math.random() * 260, f1: 70 + Math.random() * 200, dur: 3 + Math.random() * 3, formants: [400 + Math.random() * 500, 900 + Math.random() * 600, 2500], vol: 0.09 * v, pan: (Math.random() - 0.5) * 1.6, attack: 0.8 + Math.random(), vib: 10 + Math.random() * 30, rough: 0.05, breath: 0.6, dist: 10, delay: Math.random() * 1.5 });
    this.tone({ f0: 36, f1: 30, dur: 6, vol: 0.4, attack: 1.5 });
    for (let i = 0; i < 5; i++) this.burst({ dur: 1.4, type: 'bandpass', freq: 1800 + Math.random() * 2500, q: 5, vol: 0.1 * v, pan: (Math.random() - 0.5) * 2, attack: 0.5, delay: i * 0.9 });
  }
  headHit() { // kafaya darbe + kulak çınlaması
    this.burst({ dur: 0.35, freq: 220, vol: 1.2 }); this.tone({ f0: 70, f1: 28, dur: 0.6, vol: 0.9 });
    this.burst({ dur: 0.12, type: 'bandpass', freq: 1400, vol: 0.6 });
    this.tone({ f0: 4200, dur: 5, vol: 0.09, attack: 0.05 }); this.tone({ f0: 4230, dur: 5, vol: 0.05, attack: 0.05 });
  }
  screech() { // bir anlık ani yüzle gelen tiz çığlık
    for (const f of [1210, 1670, 2390, 3130]) this.tone({ type: 'sawtooth', f0: f, f1: f * 1.3, dur: 0.55, vol: 0.12, vib: 120, filter: { type: 'bandpass', freq: f, q: 2 } });
    this.burst({ dur: 0.5, type: 'highpass', freq: 2500, vol: 0.6 }); this.tone({ type: 'square', f0: 60, f1: 30, dur: 0.5, vol: 0.4 });
  }
  engineDie() { for (let i = 0; i < 5; i++) this.burst({ dur: 0.15, type: 'bandpass', freq: 300 - i * 30, vol: 0.5 - i * 0.08, delay: i * 0.25 + Math.random() * 0.1 }); this.tone({ type: 'sawtooth', f0: 80, f1: 20, dur: 1.8, vol: 0.25, filter: { type: 'lowpass', freq: 400 } }); }
  radioStatic(dur = 2.5) { this.burst({ dur, type: 'bandpass', freq: 2500, q: 0.6, vol: 0.35, attack: 0.05 }); for (let i = 0; i < 8; i++) this.tone({ type: 'square', f0: 200 + Math.random() * 1200, dur: 0.06, vol: 0.05, delay: Math.random() * dur }); }
  howl(o = {}) { const v = o.vol ?? 1; this.voice({ f0: 380, f1: 620, dur: 2.6, formants: [600, 1000, 2700], vol: 0.18 * v, pan: o.pan, vib: 14, attack: 0.6, rough: 0.02, breath: 0.3 }); }
  bellToll(o = {}) { const v = o.vol ?? 1; for (const [f, a] of [[98, 0.35], [196.6, 0.12], [263, 0.07], [415, 0.04]]) this.tone({ f0: f, dur: 7, vol: a * v, pan: o.pan, attack: 0.01 }); }
  crow(o = {}) { const v = o.vol ?? 1; for (let i = 0; i < 3; i++) this.voice({ f0: 520, f1: 380, dur: 0.22, formants: [1200, 2200], vol: 0.18 * v, pan: o.pan, rough: 0.25, dist: 60, delay: i * 0.35 }); }
  childCount(o = {}) { // uzakta sayan bir çocuk sesi taklidi (anlamsız heceler, perde kayan)
    const v = o.vol ?? 1; for (let i = 0; i < 5; i++) this.voice({ f0: 330 - i * 18, f1: 300 - i * 18, dur: 0.35, formants: [500, 2000, 3000], vol: 0.12 * v, pan: o.pan, delay: i * 0.7, breath: 0.5, rough: 0.01 });
  }
  reverseScream(o = {}) { const v = o.vol ?? 1; this.voice({ f0: 300, f1: 1300, dur: 1.6, formants: [800, 1300, 3000], vol: 0.25 * v, pan: o.pan, attack: 1.5, vib: 50, dist: 20 }); this.burst({ dur: 1.6, type: 'highpass', freq: 2000, vol: 0.3 * v, attack: 1.5 }); }
  thud(o = {}) { this.burst({ dur: 0.25, freq: 160, vol: 0.7 * (o.vol ?? 1), pan: o.pan }); this.tone({ f0: 55, f1: 35, dur: 0.3, vol: 0.4 * (o.vol ?? 1), pan: o.pan }); }

  // Ortam: alçak uğultu + rüzgar
  startAmbient() {
    if (!this.ctx || this.amb) return;
    const ctx = this.ctx;
    const g = ctx.createGain(); g.gain.value = 0.0; g.connect(this.master);
    g.gain.linearRampToValueAtTime(1, this.t + 3);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; lp.connect(g);
    const oscs = [41, 55.4, 61.7].map(f => { const o = ctx.createOscillator(); o.frequency.value = f; const og = ctx.createGain(); og.gain.value = 0.045; o.connect(og); og.connect(lp); o.start(); return o; });
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 400; bp.Q.value = 0.8;
    const ng = ctx.createGain(); ng.gain.value = 0.035;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07; const lg = ctx.createGain(); lg.gain.value = 250; lfo.connect(lg); lg.connect(bp.frequency); lfo.start();
    n.connect(bp); bp.connect(ng); ng.connect(g); n.start();
    this.amb = { g, oscs, n, lfo };
  }
  stopAmbient() {
    if (!this.amb) return;
    const a = this.amb; this.amb = null;
    a.g.gain.linearRampToValueAtTime(0, this.t + 0.5);
    setTimeout(() => { a.oscs.forEach(o => o.stop()); a.n.stop(); a.lfo.stop(); a.g.disconnect(); }, 700);
  }
}
