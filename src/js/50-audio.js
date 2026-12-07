// ============================================================================
// 50-audio.js  圣诞音乐：内置合成（八音盒 + 铃铛 + 雪橇铃）、音效、自定义 MP3
// ============================================================================
const NOTE_IDX = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const midiOf = n => { const m = /^([A-G]#?)(\d)$/.exec(n); return NOTE_IDX[m[1]] + (parseInt(m[2], 10) + 1) * 12; };
const freqOf = m => 440 * Math.pow(2, (m - 69) / 12);
const parseScore = s => s.trim().split(/\s+/).map(tok => { const p = tok.split(':'); return { m: midiOf(p[0]), d: parseFloat(p[1]) }; });

const CHORDS = {
  C: ['C3', 'E3', 'G3'], F: ['F3', 'A3', 'C4'], G: ['G3', 'B3', 'D4'], D: ['D3', 'F#3', 'A3'],
  D7: ['D3', 'F#3', 'A3', 'C4'], A7: ['A3', 'C#4', 'E4'], Am: ['A3', 'C4', 'E4'], Em: ['E3', 'G3', 'B3'],
};

// 全部为公有领域圣诞颂歌旋律
const CAROLS = [
  {
    id: 'jingle', name: '铃儿响叮当 · Jingle Bells', bpm: 136, beatsPerBar: 4, sleigh: 1,
    melody: `E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:0.5 E5:4
             F5:1 F5:1 F5:1.5 F5:0.5 F5:1 E5:1 E5:1 E5:0.5 E5:0.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2
             E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:0.5 E5:4
             F5:1 F5:1 F5:1.5 F5:0.5 F5:1 E5:1 E5:1 E5:0.5 E5:0.5 G5:1 G5:1 F5:1 D5:1 C5:4`,
    chords: 'C C C C F C G G C C C C F C G C',
  },
  {
    id: 'wish', name: '祝你圣诞快乐 · We Wish You a Merry Christmas', bpm: 152, beatsPerBar: 3, sleigh: 0.5,
    melody: `D4:1 G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 E4:1 E4:1 E4:1 A4:1 D4:1 D4:0.5 E4:0.5 D4:0.5 C4:0.5
             B4:1 G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 E4:1 D4:1 D4:1
             D4:1 G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 E4:1 E4:1 E4:1 A4:1 D4:1 D4:0.5 E4:0.5 D4:0.5 C4:0.5
             B4:1 G4:1 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 E4:1 D4:1 D4:1
             C4:1 C4:1 D4:1 G4:1 F#4:1 F#4:1 E4:1 E4:1 D4:1 A4:2 F#4:1 G4:3`,
    chords: 'G G D7 G G G D7 G G C G D7 G C G D7 G',
  },
  {
    id: 'silent', name: '平安夜 · Silent Night', bpm: 84, beatsPerBar: 6, sleigh: 0,
    melody: `G4:3 A4:1 G4:2 E4:3 G4:3 A4:1 G4:2 E4:3 D5:3 D5:1 B4:2 C5:3 C5:3 C5:1 G4:5
             A4:3 A4:1 C5:2 B4:1 A4:2 G4:3 A4:1 G4:2 E4:3 D5:3 D5:1 F5:2 D5:1 B4:2 C5:6`,
    chords: 'C C G C F C G C',
  },
  {
    id: 'deck', name: '装饰大厅 · Deck the Halls', bpm: 140, beatsPerBar: 4, sleigh: 0.8,
    melody: `D5:1 C5:1 B4:1 A4:1 G4:2 A4:1 B4:1 C5:1 B4:1 A4:1 G4:1 F#4:2 D4:2
             D5:1 C5:1 B4:1 A4:1 G4:2 A4:1 B4:1 C5:1 B4:1 A4:1 G4:1 D5:2 D5:2
             D5:2 D5:1 E5:1 F#5:1 E5:1 D5:1 C5:1 B4:2 B4:1 C5:1 D5:2 C5:2
             B4:1 A4:1 G4:1 F#4:1 E4:2 F#4:1 G4:1 A4:1 G4:1 F#4:1 E4:1 D4:2 D4:2`,
    chords: 'G G C G G G C G G D D G G A7 D7 G G',
  },
];
CAROLS.forEach(c => {
  c.notes = parseScore(c.melody);
  const ev = [];
  let b = 0;
  for (const n of c.notes) { ev.push({ b, t: 'note', m: n.m, d: n.d }); b += n.d; }
  c.total = b;
  const bars = Math.ceil(b / c.beatsPerBar);
  const ch = c.chords.trim().split(/\s+/);
  for (let i = 0; i < bars; i++) {
    const bb = i * c.beatsPerBar;
    const tri = CHORDS[ch[i % ch.length]] || CHORDS.C;
    ev.push({ b: bb, t: 'bass', m: midiOf(tri[0]) - 12, d: c.beatsPerBar });
    for (const nn of tri) ev.push({ b: bb, t: 'pad', m: midiOf(nn), d: c.beatsPerBar });
    if (c.sleigh > 0) {
      const step = c.beatsPerBar === 3 ? 1 : 1;
      for (let k = 0; k < c.beatsPerBar; k += step) ev.push({ b: bb + k, t: 'sleigh', a: (k === 0 ? 1 : 0.5) * c.sleigh });
    }
  }
  ev.sort((x, y) => x.b - y.b);
  c.ev = ev;
  c.spb = 60 / c.bpm;
});

// 当前目录下的本地圣诞音乐（含单曲独立响度均衡增益：第二首《圣诞氛围》显著加力，第三首《圣诞快乐》同步提升）
const LOCAL_TRACKS = [
  { id: 'local_ding',  name: '叮叮当',   src: './叮叮当.mp3',   gain: 1.00 },
  { id: 'local_vibe',  name: '圣诞氛围', src: './圣诞氛围.mp3', gain: 2.45 },
  { id: 'local_merry', name: '圣诞快乐', src: './圣诞快乐.mp3', gain: 1.65 },
];

const Music = {
  ctx: null, bus: null, master: null, analyser: null, freq: null, noise: null,
  timer: null, playing: false, song: null, songIdx: 0, pos: 0, t0: 0,
  localAudio: null, localNode: null, localGain: null, localIdx: 0, localRotate: false,
  custom: null, customNode: null, customSrc: '', customName: '',

  init() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = CFG.volume * 1.35;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -6; comp.knee.value = 18; comp.ratio.value = 2.5; comp.attack.value = 0.005; comp.release.value = 0.22;
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 256; this.analyser.smoothingTimeConstant = 0.8;
    this.freq = new Uint8Array(this.analyser.frequencyBinCount);
    this.bus = ctx.createGain(); this.bus.gain.value = 1;
    this.bus.connect(comp); comp.connect(this.master); this.master.connect(this.analyser); this.analyser.connect(ctx.destination);
    const len = ctx.sampleRate, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    return true;
  },
  resume() { if (this.ctx && this.ctx.state !== 'running') { try { this.ctx.resume(); } catch (e) { /* 忽略 */ } } },
  // 移动端（iOS / 微信 / Android）音频解锁：必须在用户点击的同步调用栈内完成
  unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* iOS 17+：静音键下也能出声 */ }
    this.init(); this.resume();
    if (this.ctx) {
      try { const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource(); s.buffer = b; s.connect(this.ctx.destination); s.start(0); } catch (e) { /* 忽略 */ }
    }
    // 先在点击中「激活」音频元素，之后开场动画里延时播放才不会被拦截
    const a = this.ensureLocal();
    if (!a.src) { const tr = LOCAL_TRACKS[0]; a.setAttribute('data-src', tr.src); a.src = this.trackSrc(tr); }
    a.muted = true;
    const p = a.play();
    const done = () => { if (!this.localWanted) { try { a.pause(); } catch (e) { /* 忽略 */ } } a.muted = false; };
    if (p && p.then) p.then(done, done); else done();
  },
  trackSrc(tr) {
    const emb = window.EMBED_AUDIO && window.EMBED_AUDIO[tr.id];
    return emb || encodeURI(tr.src);
  },
  setVolume(v) {
    if (this.master) this.master.gain.setTargetAtTime(v * 1.35, this.ctx.currentTime, 0.05);
    if (this.localAudio && !this.localNode) this.localAudio.volume = clamp(v, 0, 1);
  },

  // ---- 音色 ----
  bell(t, midi, dur, gain) {
    const ctx = this.ctx, f = freqOf(midi), g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(gain * 0.32, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(1.0, dur * 1.7));
    const part = (type, mult, lvl) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type; o.frequency.value = f * mult; og.gain.value = lvl;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + 2.6);
    };
    part('sine', 1, 1); part('sine', 2.0, 0.40); part('sine', 3.01, 0.15); part('triangle', 5.42, 0.05);
    g.connect(this.bus);
  },
  pad(t, midi, dur, gain) {
    const ctx = this.ctx, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.30);
    g.gain.setValueAtTime(gain, t + Math.max(0.35, dur * 0.8));
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.5);
    for (const [type, mult, lvl] of [['sine', 1, 1], ['triangle', 1.004, 0.45]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type; o.frequency.value = freqOf(midi) * mult; og.gain.value = lvl;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.7);
    }
    g.connect(this.bus);
  },
  bass(t, midi, dur, gain) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freqOf(midi);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(1.6, dur * 0.9));
    o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 2);
  },
  sleigh(t, gain) {
    const ctx = this.ctx, src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; src.loop = true;
    bp.type = 'bandpass'; bp.frequency.value = 7200; bp.Q.value = 2.2;
    g.gain.setValueAtTime(gain * 0.10, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.10);
    src.connect(bp); bp.connect(g); g.connect(this.bus);
    src.start(t, Math.random() * 0.5); src.stop(t + 0.14);
  },
  whoosh(t, dur, f0, f1, gain) {
    const ctx = this.ctx, src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; src.loop = true;
    bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(this.bus);
    src.start(t); src.stop(t + dur + 0.05);
  },

  // ---- 播放控制 ----
  startSong(i) {
    const c = CAROLS[i % CAROLS.length];
    this.song = c; this.songIdx = i % CAROLS.length; this.pos = 0;
    this.t0 = this.ctx.currentTime + 0.08;
  },
  playCarol(id) {
    if (CFG.music === 'off') return;
    if (CFG.music === 'custom' && this.customSrc) { this.playCustom(); return; }
    if (!this.init()) return;
    this.resume();
    this.playing = true;
    this.stopCustom();
    const idx = CAROLS.findIndex(c => c.id === id);
    this.startSong(idx < 0 ? 0 : idx);
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 90);
  },
  nextSong() {
    const mode = CFG.music;
    if (mode === 'auto' || mode === 'list') this.startSong(this.song ? this.songIdx + 1 : 0);
    else { const i = CAROLS.findIndex(c => c.id === mode); this.startSong(i < 0 ? 0 : i); }
  },
  play() {
    if (!this.init()) return;
    this.resume();
    this.playing = true;
    this.stopCustom();
    this.nextSong();
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), 90);
  },
  stop() {
    this.playing = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
  },
  tick() {
    if (!this.playing || !this.song) return;
    const ctx = this.ctx, c = this.song, now = ctx.currentTime;
    while (this.pos < c.ev.length && this.t0 + c.ev[this.pos].b * c.spb < now + 0.35) {
      const e = c.ev[this.pos], t = this.t0 + e.b * c.spb;
      if (t > now - 0.05) {
        if (e.t === 'note') this.bell(t, e.m, e.d * c.spb, 0.20);
        else if (e.t === 'pad') this.pad(t, e.m, e.d * c.spb, 0.030);
        else if (e.t === 'bass') this.bass(t, e.m, e.d * c.spb, 0.16);
        else if (e.t === 'sleigh') this.sleigh(t, e.a);
      }
      this.pos++;
    }
    if (this.pos >= c.ev.length && now > this.t0 + c.total * c.spb + 0.6) this.nextSong();
  },

  // ---- 目录本地 MP3 播放（叮叮当 / 圣诞氛围 / 圣诞快乐）----
  ensureLocal() {
    if (!this.localAudio) {
      const a = new Audio();
      a.preload = 'auto';
      a.volume = clamp(CFG.volume, 0, 1);
      a.addEventListener('ended', () => {
        if (this.localRotate && CFG.music !== 'off') {
          this.playLocal((this.localIdx + 1) % LOCAL_TRACKS.length, { rate: 1.0, loop: false, rotate: true });
        }
      });
      // 音乐文件不存在（例如只把 HTML 发到手机 / iPad）→ 跳到下一首可用曲目，都不可用则改用内置八音盒
      a.addEventListener('error', () => {
        if (!this.localWanted || CFG.music === 'off') return;
        const tr = LOCAL_TRACKS[this.localIdx];
        if (tr) tr.bad = true;
        const ok = LOCAL_TRACKS.findIndex(t => !t.bad);
        if (ok >= 0) this.playLocal(ok, { rate: 1.0, loop: !this.localRotate, rotate: this.localRotate });
        else { this.localWanted = false; this.play(); }
      });
      this.localAudio = a;
    }
    if (this.ctx && !this.localNode && !ENV.isFile && !ENV.mobile) {
      try {
        this.localNode = this.ctx.createMediaElementSource(this.localAudio);
        this.localGain = this.ctx.createGain();
        this.localGain.gain.value = 1.0;
        this.localNode.connect(this.localGain);
        this.localGain.connect(this.bus);
        this.localAudio.volume = 1.0;
      } catch (e) { /* 回退直接音频输出 */ }
    }
    return this.localAudio;
  },
  playLocal(idx, opt) {
    if (CFG.music === 'off') return;
    this.init(); this.resume();
    this.stop(); this.stopCustom();
    const o = opt || {};
    let i = ((idx % LOCAL_TRACKS.length) + LOCAL_TRACKS.length) % LOCAL_TRACKS.length;
    if (LOCAL_TRACKS[i].bad) {
      const ok = LOCAL_TRACKS.findIndex(t => !t.bad);
      if (ok < 0) { this.play(); return; }
      i = ok;
    }
    const tr = LOCAL_TRACKS[i];
    const a = this.ensureLocal();
    this.localWanted = true;
    this.localIdx = i;
    this.localRotate = !!o.rotate;
    a.loop = !!o.loop;
    a.muted = false;
    if (a.getAttribute('data-src') !== tr.src) {
      a.setAttribute('data-src', tr.src);
      a.src = this.trackSrc(tr);
    }
    try { a.currentTime = 0; } catch (e) { /* 元数据未就绪 */ }
    a.playbackRate = o.rate || 1.0;
    a.defaultPlaybackRate = o.rate || 1.0;
    if (this.localGain) this.localGain.gain.setTargetAtTime(tr.gain || 1.0, this.ctx.currentTime, 0.04);
    else a.volume = clamp(CFG.volume, 0, 1);
    a.play().catch(() => {
      // 被自动播放策略拦截：等用户下一次触摸时自动续播
      const retry = () => { if (this.localWanted && a.paused && CFG.music !== 'off') a.play().catch(() => { }); };
      window.addEventListener('touchend', retry, { once: true, capture: true });
      window.addEventListener('click', retry, { once: true, capture: true });
    });
  },
  playLocalPlaylist(startIdx) {
    this.playLocal(startIdx || 0, { rate: 1.0, loop: false, rotate: true });
  },
  nextLocal() {
    this.playLocal((this.localIdx + 1) % LOCAL_TRACKS.length, { rate: 1.0, loop: false, rotate: true });
    return LOCAL_TRACKS[this.localIdx];
  },
  stopLocal() {
    this.localRotate = false; this.localWanted = false;
    if (this.localAudio) { try { this.localAudio.pause(); } catch (e) { /* 忽略 */ } }
  },

  // ---- 自定义音乐 ----
  setCustom(src, name) {
    this.customSrc = src; this.customName = name || '自定义音乐';
    if (!this.custom) { this.custom = new Audio(); this.custom.loop = true; this.custom.crossOrigin = 'anonymous'; }
    this.custom.src = src;
  },
  playCustom() {
    if (!this.init()) return;
    this.resume();
    this.stop(); this.stopLocal();
    if (!this.custom || !this.customSrc) return;
    this.custom.src = this.customSrc;
    if (!this.customNode) { try { this.customNode = this.ctx.createMediaElementSource(this.custom); this.customNode.connect(this.bus); } catch (e) { console.warn(e); } }
    this.custom.play().catch(() => { /* 需要用户手势 */ });
  },
  stopCustom() { if (this.custom) { try { this.custom.pause(); } catch (e) { /* 忽略 */ } } },
  applyMode() {
    const m = CFG.music;
    if (m === 'off') { this.stop(); this.stopCustom(); this.stopLocal(); }
    else if (m === 'custom') { if (this.customSrc) this.playCustom(); else { setCFG('music', 'auto'); this.playLocalPlaylist(0); } }
    else if (m === 'auto' || m === 'local') { this.playLocalPlaylist(0); }
    else if (m === 'local_ding') { this.playLocal(0, { rate: 1.0, loop: true, rotate: false }); }
    else if (m === 'local_vibe') { this.playLocal(1, { rate: 1.0, loop: true, rotate: false }); }
    else if (m === 'local_merry') { this.playLocal(2, { rate: 1.0, loop: true, rotate: false }); }
    else { this.stopCustom(); this.stopLocal(); if (!this.playing) this.play(); else this.nextSong(); }
  },

  update() {
    if (!this.analyser) return;
    this.analyser.getByteFrequencyData(this.freq);
    let s = 0;
    for (let i = 0; i < this.freq.length; i++) s += this.freq[i];
    const lv = Math.min(1, (s / (this.freq.length * 255)) * 2.4);
    World.audio = damp(World.audio, lv, 10, 0.016);
  },

  // ---- 音效 ----
  shimmer(t, dur, f0, f1, gain) {
    // 魔法粒子光束滑行高频星尘吟鸣（双失谐正弦滑音 + 柔包络）
    const ctx = this.ctx, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const det of [1.0, 1.007, 1.5]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = det > 1.2 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(f0 * det, t);
      o.frequency.exponentialRampToValueAtTime(f1 * det, t + dur);
      og.gain.value = det > 1.2 ? 0.22 : 0.45;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.08);
    }
    g.connect(this.bus);
  },
  sfx(name) {
    if (!this.ctx || CFG.music === 'off') return;
    const ctx = this.ctx, t = ctx.currentTime + 0.01;
    const arp = (notes, step, gain) => notes.forEach((n, i) => this.bell(t + i * step, midiOf(n), 0.55, gain));
    switch (name) {
      case 'beamLaunch':
        // 机位 1：林梢启程 —— 极光夜空铺底 + 粒子束星尘滑音 + 清脆风铃
        this.pad(t, midiOf('C4'), 2.2, 0.045); this.pad(t, midiOf('G4'), 2.2, 0.035);
        this.whoosh(t, 1.75, 340, 2600, 0.16);
        this.shimmer(t, 1.75, 520, 1180, 0.075);
        arp(['G5', 'C6', 'D6', 'G6', 'B6', 'D7'], 0.14, 0.095);
        break;
      case 'beamGlide':
        // 机位 2：掠月侧移 —— 丝滑掠过风声 + 冰晶星屑音阶
        this.whoosh(t, 1.55, 620, 3600, 0.17);
        this.shimmer(t, 1.50, 740, 1480, 0.08);
        arp(['E6', 'G6', 'B6', 'E7', 'D7', 'B6'], 0.11, 0.09);
        this.sleigh(t + 0.25, 0.9); this.sleigh(t + 0.85, 0.7);
        break;
      case 'beamDive':
        // 机位 3：高空越林俯冲 —— 俯冲呼啸 + 晶莹下行闪烁
        this.whoosh(t, 1.35, 3200, 520, 0.19);
        this.shimmer(t, 1.30, 1320, 660, 0.075);
        arp(['D7', 'B6', 'G6', 'E6', 'D6', 'G6'], 0.10, 0.09);
        this.sleigh(t + 0.15, 1.0);
        break;
      case 'beamSkim':
        // 机位 4：贴地冰面疾驰冲刺 —— 上扬蓄力光束音 + 冰晶铃声铺垫落点
        this.whoosh(t, 1.85, 420, 4400, 0.22);
        this.shimmer(t, 1.85, 580, 1760, 0.09);
        arp(['C6', 'D6', 'E6', 'G6', 'A6', 'B6', 'C7'], 0.13, 0.10);
        this.sleigh(t + 0.4, 1.0); this.sleigh(t + 1.1, 1.2);
        break;
      case 'land':
        this.bass(t, 36, 1.1, 0.42); this.whoosh(t, 0.65, 360, 2800, 0.20);
        arp(['C5', 'G5', 'C6', 'E6', 'G6'], 0.06, 0.14); this.sleigh(t, 1.5);
        break;
      case 'rise': this.whoosh(t, 2.4, 500, 4200, 0.12); arp(['G4', 'C5', 'E5', 'G5', 'C6'], 0.16, 0.10); break;
      case 'ignite': arp(['C6', 'E6', 'G6', 'C7'], 0.06, 0.20); this.sleigh(t, 1.8); this.sleigh(t + 0.12, 1.2); break;
      case 'reveal': arp(['E6', 'G6'], 0.12, 0.08); break;
      case 'open': arp(['G5', 'C6', 'E6'], 0.07, 0.13); break;
      case 'close': arp(['E6', 'C6'], 0.06, 0.09); break;
      case 'scatter': this.whoosh(t, 1.2, 600, 5000, 0.10); arp(['C6', 'E6', 'G6', 'B6', 'D7'], 0.09, 0.09); break;
      case 'gather': this.whoosh(t, 1.1, 4500, 500, 0.10); arp(['D7', 'B6', 'G6', 'E6', 'C6'], 0.08, 0.09); break;
      case 'switch': this.sleigh(t, 1.4); this.sleigh(t + 0.09, 0.9); arp(['E6'], 0.01, 0.07); break;
      case 'pick': arp(['E6'], 0.01, 0.06); break;
      case 'firework':
        this.bass(t, 31, 0.9, 0.45); this.whoosh(t + 0.05, 0.9, 3000, 800, 0.14);
        for (let i = 0; i < 8; i++) this.sleigh(t + 0.1 + i * 0.06, 0.7);
        break;
      case 'drop': this.whoosh(t, 0.5, 800, 2400, 0.06); break;
      default: break;
    }
  },
};
