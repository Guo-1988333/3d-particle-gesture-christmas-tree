// ============================================================================
// 60-gesture.js  摄像头手势：内置视觉引擎（肤色分割 + 径向手指计数）+ 手势状态机
// ============================================================================
const GESTURE_INFO = {
  open:  { name: '张开手掌', emo: '🖐', desc: '圣诞树散成粒子星海，夜空燃放绚丽烟花；照片与祝福语交替弹出（不重叠，每张约 3 秒淡出）' },
  ok:    { name: '比 OK', emo: '👌', desc: '随机抽取一个礼物 → 爆炸 → 弹出放大的照片或祝福语；放大时再比一次 OK 关闭' },
  swipe: { name: '手掌左右扇动', emo: '👋', desc: '礼物打开时左右摆动手掌，切换下一个礼物（同样爆炸弹出）' },
  fist:  { name: '握拳', emo: '✊', desc: '收回粒子，重新生成圣诞树（握拳左右移动可旋转视角）' },
  six:   { name: '比六', emo: '🤙', desc: '大拇指 + 小拇指张开：切换圣诞树款式' },
  peace: { name: '比耶', emo: '✌️', desc: '切换形态：圣诞树 / 星光云 / 麋鹿雪橇 / 爱心' },
};

// ---- 形态学 ----
function cvErode(src, dst, W, H) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    dst[i] = (src[i] && x > 0 && x < W - 1 && y > 0 && y < H - 1 && src[i - 1] && src[i + 1] && src[i - W] && src[i + W]) ? 1 : 0;
  }
}
function cvDilate(src, dst, W, H) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    dst[i] = (src[i] || (x > 0 && src[i - 1]) || (x < W - 1 && src[i + 1]) || (y > 0 && src[i - W]) || (y < H - 1 && src[i + W])) ? 1 : 0;
  }
}

// ---- 内置视觉引擎 ----
const CV = {
  W: 160, H: 120, cv: null, ctx: null, mask: null, tmp: null, lab: null, stack: null, rad: null, rad2: null,
  init() {
    this.cv = makeCanvas(this.W, this.H);
    this.ctx = this.cv.getContext('2d', { willReadFrequently: true });
    const n = this.W * this.H;
    this.mask = new Uint8Array(n); this.tmp = new Uint8Array(n); this.lab = new Int32Array(n); this.stack = new Int32Array(n);
    this.rad = new Float32Array(180); this.rad2 = new Float32Array(180);
  },
  analyze(video, mirror, sens) {
    const W = this.W, H = this.H, ctx = this.ctx;
    ctx.save();
    if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, 0, 0, W, H);
    ctx.restore();
    const d = ctx.getImageData(0, 0, W, H).data;
    const m = this.mask, k = (sens - 1);
    const lo = 133 - k * 16, hi = 178 + k * 16, clo = 77 - k * 12, chi = 128 + k * 12;
    let cnt = 0;
    for (let i = 0, p = 0; i < W * H; i++, p += 4) {
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      const ok = y > 38 && cr > lo && cr < hi && cb > clo && cb < chi && r > 58 && r > g && r > b && (r - Math.min(g, b)) > 10;
      m[i] = ok ? 1 : 0; if (ok) cnt++;
    }
    if (cnt < W * H * 0.008) return { present: false };
    cvErode(m, this.tmp, W, H); cvDilate(this.tmp, m, W, H);

    // 最大连通域
    const lab = this.lab, stack = this.stack;
    lab.fill(0);
    let best = 0, bestArea = 0, cur = 0;
    for (let i = 0; i < W * H; i++) {
      if (m[i] && !lab[i]) {
        cur++; let area = 0, sp = 0;
        stack[sp++] = i; lab[i] = cur;
        while (sp) {
          const j = stack[--sp]; area++;
          const x = j % W, y = (j / W) | 0;
          if (x > 0 && m[j - 1] && !lab[j - 1]) { lab[j - 1] = cur; stack[sp++] = j - 1; }
          if (x < W - 1 && m[j + 1] && !lab[j + 1]) { lab[j + 1] = cur; stack[sp++] = j + 1; }
          if (y > 0 && m[j - W] && !lab[j - W]) { lab[j - W] = cur; stack[sp++] = j - W; }
          if (y < H - 1 && m[j + W] && !lab[j + W]) { lab[j + W] = cur; stack[sp++] = j + W; }
        }
        if (area > bestArea) { bestArea = area; best = cur; }
      }
    }
    if (bestArea < W * H * 0.012) return { present: false };

    // 包围盒 + 上半部质心（避开手臂）
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let i = 0; i < W * H; i++) if (lab[i] === best) {
      const x = i % W, y = (i / W) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    const yCut = y0 + (y1 - y0) * 0.68;
    let sx = 0, sy = 0, sn = 0;
    for (let y = y0; y <= yCut; y++) for (let x = x0; x <= x1; x++) if (lab[y * W + x] === best) { sx += x; sy += y; sn++; }
    if (!sn) return { present: false };
    const cx = sx / sn, cy = sy / sn;

    // 径向轮廓
    const NA = 180, rad = this.rad;
    for (let a = 0; a < NA; a++) {
      const th = a / NA * TAU, ca = Math.cos(th), sa = Math.sin(th);
      let last = 0;
      for (let r = 1; r < 80; r++) {
        const x = Math.round(cx + ca * r), y = Math.round(cy + sa * r);
        if (x < 0 || y < 0 || x >= W || y >= H) break;
        if (lab[y * W + x] === best) last = r;
      }
      rad[a] = last;
    }
    const r2 = this.rad2;
    for (let a = 0; a < NA; a++) { let s = 0; for (let k2 = -2; k2 <= 2; k2++) s += rad[(a + k2 + NA) % NA]; r2[a] = s / 5; }
    const sorted = Array.from(r2).sort((p, q) => p - q);
    const palmR = Math.max(4, sorted[Math.floor(NA * 0.35)]);
    const maxR = sorted[NA - 1];

    // 指尖峰
    const peaks = [];
    for (let a = 0; a < NA; a++) {
      const v = r2[a];
      if (v > palmR * 1.42 && v - palmR > 5 && v >= r2[(a + NA - 1) % NA] && v > r2[(a + 1) % NA]) peaks.push({ a, v });
    }
    peaks.sort((p, q) => q.v - p.v);
    const keep = [];
    for (const p of peaks) {
      let ok = true;
      for (const q of keep) { let dd = Math.abs(p.a - q.a); dd = Math.min(dd, NA - dd); if (dd < 14) { ok = false; break; } }
      if (ok) keep.push(p);
      if (keep.length >= 5) break;
    }
    const tips = keep.map(p => { const th = p.a / NA * TAU; return { x: (cx + Math.cos(th) * p.v) / W, y: (cy + Math.sin(th) * p.v) / H, v: p.v }; });
    // 内置引擎姿势估计：4~5 指=张开，0=握拳，3=OK（圈起拇指食指后剩 3 指），2 指按夹角区分 比耶(并拢) / 比六(大张角)
    const nf = keep.length;
    let pose = 'none';
    if (nf >= 4) pose = 'open';
    else if (nf === 0) pose = 'fist';
    else if (nf === 3) pose = 'ok';
    else if (nf === 2) {
      let dd = Math.abs(keep[0].a - keep[1].a); dd = Math.min(dd, NA - dd);
      pose = (dd / NA * 360) > 62 ? 'six' : 'peace';
    }
    return {
      present: true, area: bestArea / (W * H), cx: cx / W, cy: cy / H, palmR, maxR, pose,
      fingers: keep.length, tips, open: maxR / palmR,
      bbox: [x0 / W, y0 / H, x1 / W, y1 / H],
    };
  },
};

// ---- 手势状态机 ----
const Gesture = {
  on: false, engine: 'builtin', stream: null, video: null, overlay: null, octx: null,
  timer: 0, acc: 0, fps: 0,
  raw: { present: false, fingers: 0, cx: 0.5, cy: 0.5, tip: null, tips: [], open: 0, pinch: false },
  sm: { cx: 0.5, cy: 0.5, tx: 0.5, ty: 0.5, fingers: 0, present: false },
  name: 'none', cand: 'none', candT: 0, cooldown: 0, lostT: 0, hist: [],
  swipeHist: [], swipeCd: 0,
  cursor: { x: 0, y: 0, on: false, dwellT: 0, dwellIdx: -1, dragging: -1, down: false },
  el: null, label: null, lastAction: '',

  init() {
    this.video = $('#video'); this.overlay = $('#camOverlay'); this.octx = this.overlay.getContext('2d');
    this.el = $('#cursor'); this.label = $('#camLabel');
    CV.init();
  },

  async start(enginePref) {
    if (this.on) return true;
    if (!ENV.hasCam) { Bus.emit('toast', '当前环境无法访问摄像头（需要 https 或 localhost）'); return false; }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
    } catch (e) {
      Bus.emit('toast', '摄像头授权失败：' + (e && e.name === 'NotAllowedError' ? '你拒绝了授权' : '设备不可用'));
      return false;
    }
    this.video.srcObject = this.stream;
    await this.video.play().catch(() => { });
    this.on = true;
    let eng = enginePref || CFG.gestureEngine;
    if (eng === 'auto') eng = (await MP.load()) ? 'mediapipe' : 'builtin';
    else if (eng === 'mediapipe') { if (!(await MP.load())) { Bus.emit('toast', '高精度手势引擎加载失败，已改用内置引擎'); eng = 'builtin'; } }
    this.engine = eng;
    this.hist.length = 0;
    this.name = 'none'; this.cand = 'none'; this.candT = 0;
    // 无感后台识别：不再弹出摄像头预览框
    Bus.emit('gesture', { on: true, engine: eng });
    return true;
  },

  stop() {
    if (!this.on) return;
    this.on = false;
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    this.stream = null; this.video.srcObject = null;
    this.el.hidden = true;
    this.cursor.on = false; this.cursor.dragging = -1; this.cursor.down = false;
    this.name = 'none'; this.cand = 'none'; this.candT = 0; this.hist.length = 0;
    Bus.emit('gesture', { on: false, engine: this.engine });
  },

  setLabel(extra) {
    if (!this.on) { this.label.innerHTML = '<span>摄像头未开启</span>'; return; }
    const g = GESTURE_INFO[this.name];
    this.label.innerHTML = '<span>' + (this.engine === 'mediapipe' ? '高精度' : '内置') + '引擎</span><b>' + (g ? g.emo + ' ' + g.name : (this.raw.present ? '识别中…' : '未检测到手')) + '</b>';
  },

  // 每帧调用：采样 -> 平滑 -> 触发动作
  update(dt) {
    if (!this.on || !this.video || this.video.readyState < 2) return;
    this.acc += dt;
    if (this.acc < 0.05) return;      // 约 20 次/秒
    const step = this.acc; this.acc = 0;
    this.fps = 1 / Math.max(0.001, step);

    let r;
    if (this.engine === 'mediapipe' && MP.ready) r = MP.detect(this.video, CFG.mirror);
    else r = CV.analyze(this.video, CFG.mirror, CFG.sensitivity);
    if (!r) r = { present: false };
    this.raw = r;

    // 平滑
    const s = this.sm;
    if (r.present) {
      s.present = true; this.lostT = 0;
      const tx = r.tip ? r.tip.x : r.cx, ty = r.tip ? r.tip.y : r.cy;
      s.cx = damp(s.cx, r.cx, 14, step); s.cy = damp(s.cy, r.cy, 14, step);
      s.tx = damp(s.tx, tx, 16, step); s.ty = damp(s.ty, ty, 16, step);
      s.fingers = r.fingers;
    } else {
      this.lostT += step;
      if (this.lostT > 0.8) {
        s.present = false; s.fingers = 0;
        this.name = 'none'; this.cand = 'none'; this.candT = 0; this.hist.length = 0;
      }
    }

    // 分类 + 7 帧滑动窗口多数表决（抗单帧抖动）
    let rawN = 'none';
    if (s.present && r.present) rawN = r.pose || 'none';
    else if (s.present) rawN = this.name;
    this.hist.push(rawN);
    if (this.hist.length > 7) this.hist.shift();
    const counts = {};
    let n = this.name, bestCnt = 0;
    for (const h of this.hist) {
      counts[h] = (counts[h] || 0) + 1;
      if (counts[h] > bestCnt) { bestCnt = counts[h]; n = h; }
    }
    // 至少 4/7 帧一致才认作稳定候选（比耶/比六需 5/7 帧，避免握拳↔张手过渡时误触）
    const minVotes = (n === 'peace' || n === 'six') ? 5 : 4;
    if (bestCnt < minVotes) n = this.name;

    if (n !== this.cand) { this.cand = n; this.candT = 0; }
    else this.candT += step;
    const need = (n === 'open' || n === 'fist') ? 0.22
      : (n === 'ok' ? 0.25 : (n === 'peace' || n === 'six' ? 0.40 : 0.20));
    if (this.candT >= need && n !== this.name) {
      const prev = this.name;
      this.name = n;
      this.onGestureChange(prev, n);
    }
    this.cooldown = Math.max(0, this.cooldown - step);
    this.swipeCd = Math.max(0, this.swipeCd - step);

    // 礼物打开期间：手掌左右扇动（摆动）→ 抽取下一个礼物（爆炸 + 弹出）
    if (Frame.open && Frame.giftMode && r.present && this.name !== 'fist' && this.name !== 'ok') {
      const nowT = World.time;
      this.swipeHist.push({ x: r.cx, t: nowT });
      while (this.swipeHist.length > 1 && nowT - this.swipeHist[0].t > 0.35) this.swipeHist.shift();
      if (this.swipeCd <= 0 && this.swipeHist.length >= 3) {
        let mn = 1, mx = 0;
        for (const h of this.swipeHist) { if (h.x < mn) mn = h.x; if (h.x > mx) mx = h.x; }
        if (mx - mn > 0.13) {
          this.swipeCd = 1.1; this.swipeHist.length = 0;
          Gifts.open();
          Bus.emit('toast', '👋 切换下一个礼物');
        }
      }
    } else {
      this.swipeHist.length = 0;
    }

    // 握拳拖动实时旋转圣诞树（加入微幅防抖死区，静止握拳不晃动、移动跟手丝滑）
    if (s.present && this.name === 'fist' && !Intro.active) {
      if (this.fistTrack) {
        const dx = s.cx - this.fistX, dy = s.cy - this.fistY;
        if (Math.abs(dx) < 0.22 && Math.abs(dy) < 0.22) {
          if (Math.abs(dx) > 0.008) { World.cam.yaw += dx * 3.0; Input.holdT = 2.0; }
          if (Math.abs(dy) > 0.010) { World.cam.pitch = clamp(World.cam.pitch + dy * 1.25, -0.08, 0.55); Input.holdT = 2.0; }
        }
      }
      this.fistX = s.cx; this.fistY = s.cy; this.fistTrack = true;
    } else {
      this.fistTrack = false;
    }

  },

  onGestureChange(prev, n) {
    if (Intro.active) return;
    Bus.emit('gesture:name', n);
    // ① 张开手掌（🖐）：圣诞树散成粒子 + 夜空烟花 + 照片 / 祝福语交替弹出
    //    （礼物打开期间张开手掌是在「扇动」切换礼物，不触发散开）
    if (n === 'open') {
      if (Frame.open && Frame.giftMode) return;
      if (Frame.open) Frame.close();
      if (World.scatterTarget < 0.5) {
        World.scatterTarget = 1;
        FX.burst([0, 2.4, 0], 120, 5.6, [1.0, 0.88, 0.52], 1.5, 0.15, 0.4);
        FX.fireworkSalvo();
        Bus.emit('sfx', 'scatter');
        Bus.emit('toast', '🎆 粒子星海 · 烟花绽放（比 OK 抽礼物，握拳收回）');
      }
      return;
    }
    // ② 比 OK（👌）：未打开时随机抽礼物爆炸放大弹出；已放大时再比 OK 关闭
    if (n === 'ok') {
      if (this.cooldown > 0) return;
      if (Frame.open) {
        Frame.close();
        this.cooldown = 0.85;
        Bus.emit('toast', '👌 已关闭放大画面');
        return;
      }
      if (Gifts.busy) return;
      Gifts.open();
      this.cooldown = 0.9; this.swipeCd = 1.0; this.swipeHist.length = 0;
      Bus.emit('toast', '👌 拆开一个礼物 · 左右扇动手掌换下一个，再比 OK 关闭');
      return;
    }
    // ③ 握拳（✊）：收回粒子，重新生成圣诞树
    if (n === 'fist') {
      if (Frame.open) Frame.close();
      FX.clearFireworkPhotos();
      this.fistTrack = false;
      if (World.scatterTarget > 0.5 || CFG.shape !== 'tree') {
        World.scatterTarget = 0;
        if (CFG.shape !== 'tree') UI.setShape('tree', true);
        Bus.emit('sfx', 'gather');
        Bus.emit('toast', '✊ 粒子收回 · 圣诞树重新生成');
      }
      return;
    }
    if (Frame.open && Frame.giftMode) return;
    const act = fn => { if (this.cooldown > 0) return; fn(); this.cooldown = 1.0; };
    // ④ 比六（🤙 大拇指 + 小拇指）：切换圣诞树款式
    if (n === 'six') act(() => {
      if (Frame.open) Frame.close();
      World.scatterTarget = 0;
      if (CFG.shape !== 'tree') UI.setShape('tree', true);
      const keys = Object.keys(TREE_STYLES);
      const nx = keys[(keys.indexOf(CFG.treeStyle) + 1) % keys.length];
      setCFG('treeStyle', nx);
      startGenFx('tree');
      UI.syncShape();
      Bus.emit('sfx', 'switch');
      Bus.emit('toast', '🤙 圣诞树款式：' + TREE_STYLES[nx].name);
    });
    // ⑤ 比耶（✌️）：切换形态（圣诞树 / 星光云 / 麋鹿雪橇 / 爱心）
    else if (n === 'peace') act(() => {
      if (Frame.open) Frame.close();
      World.scatterTarget = 0;
      UI.cycleShape(1);
      const m = SHAPES[CFG.shape];
      if (m) Bus.emit('toast', '✌️ 形态：' + m.name);
    });
  },

  // 摄像头预览上的骨架 / 指尖标记
  drawOverlay() {
    const ctx = this.octx, W = this.overlay.width, H = this.overlay.height;
    ctx.clearRect(0, 0, W, H);
    const r = this.raw;
    if (!r.present) return;
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(246,217,139,.9)'; ctx.fillStyle = '#fff';
    if (r.landmarks) {
      const L = r.landmarks, conn = MP.CONN;
      ctx.beginPath();
      for (const [a, b] of conn) { ctx.moveTo(L[a].x * W, L[a].y * H); ctx.lineTo(L[b].x * W, L[b].y * H); }
      ctx.stroke();
      for (const p of L) { ctx.beginPath(); ctx.arc(p.x * W, p.y * H, 2.6, 0, TAU); ctx.fill(); }
    } else {
      const cx = r.cx * W, cy = r.cy * H;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(4, r.palmR * W / CV.W), 0, TAU); ctx.stroke();
      for (const t of r.tips || []) {
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(t.x * W, t.y * H); ctx.stroke();
        ctx.beginPath(); ctx.arc(t.x * W, t.y * H, 4, 0, TAU); ctx.fill();
      }
    }
  },
};
