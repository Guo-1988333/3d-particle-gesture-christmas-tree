// ============================================================================
// 40-photos.js  照片：读取 / 存储 / 纹理 / 圣诞树上的照片球 / 拾取
// ============================================================================
const MAX_PHOTO_LAYERS = 96;
const MAX_USER_PHOTOS = 20;   // 自定义照片上限
const MAX_WISHES = 20;        // 自定义祝福语上限
const Photos = {
  list: [], db: null, ready: false,

  // ---- IndexedDB 持久化（file:// 下不可用时自动退回内存）----
  openDB() {
    return new Promise(res => {
      try {
        const req = indexedDB.open('xmas_tree_db', 1);
        req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos', { keyPath: 'id' }); };
        req.onsuccess = () => { this.db = req.result; res(true); };
        req.onerror = () => res(false);
        req.onblocked = () => res(false);
      } catch (e) { res(false); }
    });
  },
  loadAll() {
    if (!this.db) return Promise.resolve([]);
    return new Promise(res => {
      try {
        const tx = this.db.transaction('photos', 'readonly');
        const rq = tx.objectStore('photos').getAll();
        rq.onsuccess = () => res(rq.result || []);
        rq.onerror = () => res([]);
      } catch (e) { res([]); }
    });
  },
  put(rec) {
    if (!this.db) return;
    try { this.db.transaction('photos', 'readwrite').objectStore('photos').put(rec); } catch (e) { /* 忽略 */ }
  },
  del(id) {
    if (!this.db) return;
    try { this.db.transaction('photos', 'readwrite').objectStore('photos').delete(id); } catch (e) { /* 忽略 */ }
  },
  clearStore() {
    if (!this.db) return;
    try { this.db.transaction('photos', 'readwrite').objectStore('photos').clear(); } catch (e) { /* 忽略 */ }
  },

  // ---- 图片处理 ----
  process(src, name) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1280;
        const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
        const cv = makeCanvas(w, h), ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const full = cv.toDataURL('image/jpeg', 0.86);
        res({ id: 'p' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), name: name || '照片', src: full, thumb: photoToCanvas(img, 256) });
      };
      img.onerror = () => rej(new Error('图片读取失败'));
      img.src = src;
    });
  },

  async addFiles(files) {
    // 用户上传真实照片时，自动清理内置示范卡
    if (this.list.some(p => p.demo)) {
      this.list = this.list.filter(p => !p.demo);
    }
    const out = [];
    let skipped = 0;
    for (const f of Array.from(files || [])) {
      if (!/^image\//.test(f.type)) continue;
      if (this.list.length >= MAX_USER_PHOTOS) { skipped++; continue; }
      try {
        const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
        const rec = await this.process(dataUrl, (f.name || '照片').replace(/\.[^.]+$/, ''));
        rec.layer = 0;
        this.list.push(rec);
        this.put({ id: rec.id, name: rec.name, src: rec.src });
        out.push(rec);
      } catch (e) { console.warn(e); }
    }
    this.rebuild();
    Bus.emit('photos', this.list.length);
    if (skipped) Bus.emit('toast', '照片最多 ' + MAX_USER_PHOTOS + ' 张，已忽略 ' + skipped + ' 张');
    return out;
  },

  async addDataURLs(arr) {
    for (const it of (arr || []).slice(0, MAX_USER_PHOTOS)) {
      try {
        const rec = await this.process(it.src, it.name || '照片');
        if (it.id) rec.id = it.id;
        rec.layer = 0;
        this.list.push(rec);
      } catch (e) { console.warn(e); }
    }
    this.rebuild();
    Bus.emit('photos', this.list.length);
  },

  remove(id) {
    const i = this.list.findIndex(p => p.id === id);
    if (i < 0) return;
    this.list.splice(i, 1);
    this.del(id);
    this.rebuild();
    Bus.emit('photos', this.list.length);
  },

  clear() {
    this.list.length = 0;
    this.clearStore();
    this.rebuild();
    Bus.emit('photos', 0);
  },

  // ---- 重新分配挂点与纹理层 ----
  rebuild() {
    const n = this.list.length;
    const slots = photoSlots(Math.max(1, n));
    this.list.forEach((ph, i) => {
      const s = slots[i % slots.length];
      const inst = World.photos[i] || (World.photos[i] = { wpos: [0, 0, 0], off: [0, 0, 0], sx: 0, sy: 0, sr: 0, sw: 0, alpha: 0, scale: 1, hl: 0, glow: 1, size: 0.34, slot: null, t: null, tFrom: null, tTo: null, tK: 1, drag: false });
      inst.slot = s;
      inst.tTo = s.t;
      inst.tFrom = inst.t || s.t;
      inst.tK = inst.t ? 0 : 1;
      if (!inst.t) inst.t = s.t.map(v => v.slice());
      inst.size = s.size;
      ph.inst = inst;
      ph.layer = i < MAX_PHOTO_LAYERS ? i : -1;
      inst.layer = ph.layer;
      inst.visible = ph.layer >= 0;
      inst.id = ph.id;
    });
    World.photos.length = Math.min(n, MAX_PHOTO_LAYERS);
    // 纹理数组
    if (gl && World.res) {
      const r = World.res;
      if (r.photoTex) gl.deleteTexture(r.photoTex.tex);
      const cnt = Math.max(1, Math.min(n, MAX_PHOTO_LAYERS));
      r.photoTex = makeTexArray(256, Array.from({ length: cnt }, () => makeCanvas(256, 256)));
      this.list.forEach((ph, i) => { if (i < MAX_PHOTO_LAYERS) updateTexArrayLayer(r.photoTex, i, ph.thumb); });
    }
  },

  // ---- 每帧更新（挂点过渡 / 悬停高亮 / 拖拽）----
  update(dt) {
    for (const ph of this.list) {
      const ins = ph.inst;
      if (!ins) continue;
      if (ins.tK < 1) {
        ins.tK = Math.min(1, ins.tK + dt / 0.8);
        const e = easeIO(ins.tK);
        for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) ins.t[k][j] = lerp(ins.tFrom[k][j], ins.tTo[k][j], e);
      }
      const hover = ins.hover ? 1 : 0;
      ins.hl = damp(ins.hl, hover, 10, dt);
      ins.scale = damp(ins.scale, (hover ? 1.22 : 1) * (ins.drag ? 1.3 : 1), 10, dt);
      const want = ins.hidden ? 0 : smooth(0, 0.25, World.reveal * 1.2 - ins.slot.seed * 0.6);
      ins.alpha = damp(ins.alpha, want, 8, dt);
      ins.glow = 1 + ins.hl * 0.8;
      if (!ins.drag) {
        ins.off[0] = damp(ins.off[0], 0, 6, dt); ins.off[1] = damp(ins.off[1], 0, 6, dt); ins.off[2] = damp(ins.off[2], 0, 6, dt);
      }
    }
  },

  // ---- 屏幕拾取：返回最靠前的照片下标 ----
  pick(x, y, pad) {
    let best = -1, bw = 1e9;
    for (let i = 0; i < World.photos.length; i++) {
      const ins = World.photos[i];
      if (!ins.visible || ins.alpha < 0.3 || ins.hidden) continue;
      const dx = x - ins.sx, dy = y - ins.sy, rr = ins.sr * 0.78 + (pad || 0);
      if (dx * dx + dy * dy <= rr * rr && ins.sw > 0 && ins.sw < bw) { bw = ins.sw; best = i; }
    }
    return best;
  },

  // 屏幕坐标 -> 指定深度（沿相机前向）的世界坐标
  screenToWorld(sx, sy, depth, out) {
    const c = World.cam;
    const nx = (sx * World.dpr / World.W) * 2 - 1, ny = 1 - (sy * World.dpr / World.H) * 2;
    const tf = Math.tan(c.fov / 2), asp = World.W / World.H;
    const R = World.camR, U = World.camU, F = World.camF;
    const dx = F[0] + R[0] * nx * tf * asp + U[0] * ny * tf;
    const dy = F[1] + R[1] * nx * tf * asp + U[1] * ny * tf;
    const dz = F[2] + R[2] * nx * tf * asp + U[2] * ny * tf;
    const k = depth / Math.max(0.05, dx * F[0] + dy * F[1] + dz * F[2]);
    out[0] = c.pos[0] + dx * k; out[1] = c.pos[1] + dy * k; out[2] = c.pos[2] + dz * k;
    return out;
  },

  // ---- 内置圣诞祝福示范卡（当用户未上传照片且手势拆礼物时自动生成，确保照片墙立即可轮播）----
  ensureDemoCards() {
    if (this.list.length > 0) return;
    const cards = [
      { title: '冬夜极光 · 平安喜乐', sub: 'AURORA WINTER WISH', bg: ['#07142b', '#143b5c', '#2a6f7f'], accent: '#f6d98b', icon: '✦' },
      { title: '星光满树 · 万事胜意', sub: 'STARLIGHT BLESSING', bg: ['#1a0c2e', '#3d1c5e', '#743b7a'], accent: '#ffd28e', icon: '🎄' },
      { title: '雪落冰湖 · 岁岁常欢愉', sub: 'FROZEN LAKE MEMORY', bg: ['#081a33', '#153966', '#285e8c'], accent: '#9be7ff', icon: '❄' },
      { title: '铃声轻响 · 好运常伴', sub: 'CHRISTMAS BELLS', bg: ['#241118', '#541e2c', '#8c3343'], accent: '#f8e09e', icon: '🔔' },
      { title: '拆开这份冬日惊喜', sub: 'A SPECIAL GIFT FOR YOU', bg: ['#0b241d', '#184a3b', '#2b6e55'], accent: '#ffe194', icon: '🎁' },
      { title: '愿所有美好如期而至', sub: 'MERRY CHRISTMAS', bg: ['#12132e', '#28255a', '#4a3a7a'], accent: '#f6d98b', icon: '★' },
    ];
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i], W = 640, H = 640;
      const cv = makeCanvas(W, H), ctx = cv.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, c.bg[0]); g.addColorStop(0.55, c.bg[1]); g.addColorStop(1, c.bg[2]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // 柔和星光散景
      const rnd = mulberry32(8000 + i * 97);
      for (let k = 0; k < 42; k++) {
        const x = rnd() * W, y = rnd() * H, r = 4 + rnd() * 26;
        const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, 'rgba(255,250,230,' + (0.08 + rnd() * 0.22).toFixed(2) + ')');
        rg.addColorStop(1, 'rgba(255,250,230,0)');
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      }
      // 精致双层金线框
      ctx.strokeStyle = 'rgba(246,217,139,0.48)'; ctx.lineWidth = 2;
      ctx.strokeRect(28, 28, W - 56, H - 56);
      ctx.strokeStyle = 'rgba(246,217,139,0.22)'; ctx.lineWidth = 1;
      ctx.strokeRect(40, 40, W - 80, H - 80);
      // 中心徽标与祝福文字
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = c.accent; ctx.font = '68px serif';
      ctx.fillText(c.icon, W / 2, H * 0.36);
      ctx.fillStyle = '#fff9ea'; ctx.font = '500 34px "Noto Serif SC","Songti SC",serif';
      ctx.fillText(c.title, W / 2, H * 0.56);
      ctx.fillStyle = 'rgba(246,217,139,0.78)'; ctx.font = '500 15px sans-serif';
      ctx.fillText(c.sub, W / 2, H * 0.66);
      ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.font = '13px sans-serif';
      ctx.fillText('点击左侧「＋ 加入我的照片」即可换成你的专属照片墙', W / 2, H * 0.84);
      const src = cv.toDataURL('image/jpeg', 0.9);
      const thumb = makeCanvas(256, 256);
      thumb.getContext('2d').drawImage(cv, 0, 0, 256, 256);
      this.list.push({ id: 'demo_' + i, name: c.title, src, thumb, layer: i, demo: true });
    }
    this.rebuild();
    Bus.emit('photos', this.list.length);
  },

  // ---- 手势启动时自动拆开圣诞礼物并开启照片墙循环轮播 ----
  unwrapGifts() {
    this.ensureDemoCards();
    // 从树上与树下的礼物盒迸发金色星光烟花
    const p = [0, 0, 0];
    let bursts = 0;
    for (const o of World.orn) {
      if (o.kind === 'gift' && bursts < 10) {
        blendPos(o.t, p);
        FX.burst([p[0], p[1] + 0.12, p[2]], 28, 3.0, [1.0, 0.88, 0.52], 1.3, 0.12, 1.1);
        bursts++;
      }
    }
    World.flash = Math.max(World.flash, 0.22);
    Bus.emit('sfx', 'ignite');
    if (!CFG.autoTour) setCFG('autoTour', true);
    if (this.list.length > 0 && !Frame.open) {
      setTimeout(() => {
        if (Gesture.on && this.list.length > 0 && !Frame.open) Frame.show(0);
      }, 650);
    }
  },

  async init() {
    await this.openDB();
    const recs = await this.loadAll();
    if (recs.length) await this.addDataURLs(recs);
    else this.rebuild();
    this.ready = true;
  },
};

// ---- 照片大图（DOM 相框）----
const Frame = {
  open: false, idx: -1, tourTimer: 0, giftMode: false,
  el: null, img: null, cap: null, idxEl: null, card: null,
  init() {
    this.el = $('#frame'); this.img = $('#frameImg'); this.cap = $('#frameCap'); this.idxEl = $('#frameIdx'); this.card = $('#frameCard');
    $('#frameClose').addEventListener('click', () => this.close());
    $('#framePrev').addEventListener('click', e => { e.stopPropagation(); this.prev(); });
    $('#frameNext').addEventListener('click', e => { e.stopPropagation(); this.next(); });
    this.el.addEventListener('click', e => { if (e.target === this.el) this.close(); });
  },
  show(i, silent) {
    if (i < 0 || i >= Photos.list.length) return;
    this.idx = i; this.open = true; this.giftMode = false;
    const ph = Photos.list[i];
    this.img.src = ph.src;
    this.cap.textContent = ph.name || '';
    this.idxEl.textContent = (i + 1) + ' / ' + Photos.list.length;
    this.el.hidden = false;
    if (ph.inst) ph.inst.hidden = true;
    if (!silent) Bus.emit('sfx', 'open');
    Bus.emit('frame', { open: true, idx: i });
  },
  close(silent) {
    if (!this.open) return;
    const ph = Photos.list[this.idx];
    if (ph && ph.inst) ph.inst.hidden = false;
    this.open = false; this.idx = -1; this.giftMode = false;
    this.el.hidden = true;
    if (!silent) Bus.emit('sfx', 'close');
    Bus.emit('frame', { open: false, idx: -1 });
  },
  showWish(text) {
    const cv = makeCanvas(768, 768), ctx = cv.getContext('2d');
    const bg = ctx.createRadialGradient(384, 240, 40, 384, 384, 520);
    bg.addColorStop(0, '#2a1f44'); bg.addColorStop(0.55, '#121830'); bg.addColorStop(1, '#070a18');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 768, 768);
    // 细碎金星点缀
    for (let k = 0; k < 55; k++) {
      ctx.fillStyle = k % 3 === 0 ? 'rgba(246,217,139,0.75)' : 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc((k * 137.5) % 720 + 24, (k * 97.3) % 720 + 24, 1.5 + (k % 3), 0, TAU); ctx.fill();
    }
    // 金色双层贺卡边框
    ctx.strokeStyle = 'rgba(246,217,139,0.65)'; ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, 696, 696);
    ctx.strokeStyle = 'rgba(246,217,139,0.28)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(52, 52, 664, 664);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f6d98b'; ctx.font = '600 32px serif';
    ctx.fillText('✦  MERRY CHRISTMAS  ✦', 384, 170);
    // 自动换行排版 DIY 祝福语
    ctx.fillStyle = '#fff9eb'; ctx.font = '500 40px "Noto Serif SC","Songti SC",serif';
    const chars = Array.from(String(text || '圣诞快乐，愿所有美好如期而至'));
    const lines = []; let cur = '';
    for (const ch of chars) {
      if (ctx.measureText(cur + ch).width > 560) { lines.push(cur); cur = ch; }
      else cur += ch;
    }
    if (cur) lines.push(cur);
    const lh = 64, startY = 390 - ((lines.length - 1) * lh) / 2;
    lines.forEach((ln, i) => ctx.fillText(ln, 384, startY + i * lh));
    ctx.fillStyle = 'rgba(246,217,139,0.75)'; ctx.font = 'italic 28px Georgia,serif';
    ctx.fillText('— ' + (CFG.signature || 'Merry Christmas') + ' —', 384, 610);
    this.idx = -1; this.open = true; this.giftMode = false;
    this.img.src = cv.toDataURL('image/png');
    this.cap.textContent = '🎁 烟花祝福礼盒';
    this.idxEl.textContent = 'DIY 祝福';
    this.el.hidden = false;
    Bus.emit('frame', { open: true, idx: -1 });
  },
  showCurrentGift() {
    FX.clearFireworkPhotos();
    const g = FX.lastFwGift;
    if (g && g.type === 'wish') { this.showWish(g.text); return true; }
    if (!Photos.list.length) Photos.ensureDemoCards();
    if (Photos.list.length) {
      const idx = (g && g.type === 'photo' ? g.idx : (FX.lastFwPhotoIdx || 0)) % Photos.list.length;
      this.show(idx, true);
      return true;
    }
    return false;
  },
  next() { if (Photos.list.length) this.show((this.idx < 0 ? 0 : (this.idx + 1) % Photos.list.length)); },
  prev() { if (Photos.list.length) this.show((this.idx < 0 ? Photos.list.length - 1 : (this.idx - 1 + Photos.list.length) % Photos.list.length)); },
};

// ---- 礼物抽奖：比 OK 随机抽一个礼物 → 爆炸 → 放大弹出照片 / 祝福语；扇动手掌换下一个 ----
const Gifts = {
  lastKey: '', busy: false, alt: false,
  pool() {
    const items = [];
    Photos.list.forEach((p, i) => items.push({ type: 'photo', idx: i, key: 'p' + p.id }));
    FX.getWishPool().forEach((t, i) => items.push({ type: 'wish', text: t, key: 'w' + i }));
    return items;
  },
  pick() {
    const items = this.pool();
    if (!items.length) return null;
    // 照片与祝福语尽量交替出现，且不连续重复同一个
    this.alt = !this.alt;
    let cand = items.filter(it => it.type === (this.alt ? 'photo' : 'wish') && it.key !== this.lastKey);
    if (!cand.length) cand = items.filter(it => it.key !== this.lastKey);
    if (!cand.length) cand = items;
    const it = cand[Math.floor(Math.random() * cand.length)];
    this.lastKey = it.key;
    return it;
  },
  open() {
    if (this.busy) return;
    const it = this.pick();
    if (!it) return;
    this.busy = true;
    // 爆炸位置：树形态时取随机一个礼物挂件；粒子散开时在镜头前方夜空
    const p = [0, 2.2, 0];
    const gifts = World.orn.filter(o => o.kind === 'gift');
    if (World.scatterTarget < 0.5 && gifts.length) {
      blendPos(gifts[Math.floor(Math.random() * gifts.length)].t, p);
    } else {
      const c = World.cam;
      p[0] = c.target[0] + (c.pos[0] - c.target[0]) * 0.25 + (Math.random() - 0.5) * 2;
      p[1] = 2.6 + Math.random() * 1.6;
      p[2] = c.target[2] + (c.pos[2] - c.target[2]) * 0.25 + (Math.random() - 0.5) * 2;
    }
    if (Frame.open) Frame.close(true);
    FX.clearFireworkPhotos();
    FX.burst(p, 70, 3.2, [1.0, 0.86, 0.45], 1.1, 0.13, 1.2);
    FX.explodeFirework(p, Math.floor(Math.random() * 8), true, 0.55);
    World.flash = Math.max(World.flash, 0.3);
    Bus.emit('sfx', 'firework');
    setTimeout(() => {
      this.busy = false;
      if (it.type === 'photo' && Photos.list[it.idx]) Frame.show(it.idx, true);
      else Frame.showWish(it.text || '');
      Frame.giftMode = true;
      Bus.emit('sfx', 'open');
    }, 420);
  },
};
