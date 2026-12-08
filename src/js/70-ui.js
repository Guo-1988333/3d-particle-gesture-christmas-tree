// ============================================================================
// 70-ui.js  界面：文案 / 面板 / 缩略图 / 倒计时 / 提示 / 指针与键盘 / 导出
// ============================================================================
const UI = {
  toastTimer: 0,

  init() {
    this.applyText();
    this.buildPanel();
    this.bindTop();
    this.bindHero();
    this.bindShapes();
    this.bindStart();
    this.bindPointer();
    this.bindKeys();
    Frame.init();
    Bus.on('photos', () => this.renderThumbs());
    Bus.on('shape', () => this.syncShape());
    Bus.on('toast', m => this.toast(m));
    Bus.on('sfx', n => Music.sfx(n));
    Bus.on('cfg', k => this.onCfg(k));
    Bus.on('gesture', g => this.syncGesture(g));
    this.renderThumbs();
    this.syncShape();
    this.startCountdown();
  },

  // ---- 文案 ----
  applyText() {
    const setLines = (el, txt) => { el.textContent = ''; String(txt || '').split('\n').forEach((l, i) => { if (i) el.appendChild(document.createElement('br')); el.appendChild(document.createTextNode(l)); }); };
    setLines($('#title'), CFG.title);
    setLines($('#subtitle'), CFG.subtitle);
    $('#enTag').textContent = CFG.enTag;
    $('#brandName').textContent = CFG.brand;
    $('#brandSub').textContent = CFG.brandSub;
    $('#startTitle').textContent = String(CFG.title || '').replace(/\n/g, '');
    const sig = $('#signature');
    if (sig) sig.textContent = CFG.signature;
    document.title = (CFG.brand || '星光圣诞树') + ' · 3D 粒子手势交互';
  },

  // ---- 造型 ----
  setShape(shape, fromGesture) {
    if (Intro.active || shape === CFG.shape) return;
    World.scatterTarget = 0;
    setCFG('shape', shape);
    Morph.go(shape, 1.7);
    startGenFx(shape);
    Bus.emit('shape', shape);
    Bus.emit('sfx', fromGesture ? (shape === 'galaxy' ? 'scatter' : 'gather') : 'switch');
  },
  cycleShape(d) {
    const i = SHAPE_KEYS.indexOf(CFG.shape);
    this.setShape(SHAPE_KEYS[(i + d + SHAPE_KEYS.length) % SHAPE_KEYS.length]);
  },
  syncShape() {
    $$('#shapeTabs button').forEach(b => b.classList.toggle('on', b.dataset.shape === CFG.shape));
    const m = SHAPES[CFG.shape] || SHAPES.tree;
    $('#hintEn').textContent = m.en; $('#hintCn').textContent = m.hint;
    const ts = $('#treeStyles');
    if (ts) {
      ts.hidden = CFG.shape !== 'tree';
      $$('#treeStyles button').forEach(b => b.classList.toggle('on', b.dataset.tstyle === CFG.treeStyle));
    }
  },
  bindShapes() {
    $$('#shapeTabs button').forEach(b => b.addEventListener('click', () => this.setShape(b.dataset.shape)));
    $$('#treeStyles button').forEach(b => b.addEventListener('click', () => {
      if (Intro.active) return;
      const st = b.dataset.tstyle;
      if (st === CFG.treeStyle) return;
      setCFG('treeStyle', st);
      startGenFx('tree');
      this.syncShape();
      Bus.emit('sfx', 'switch');
      const info = TREE_STYLES[st];
      if (info) Bus.emit('toast', '🎄 已切换树形：' + info.desc);
    }));
    Bus.on('cfg:treeStyle', () => this.syncShape());
  },

  // ---- 顶栏 ----
  bindTop() {
    const rng = $('#rngStarlight'), val = $('#valStarlight');
    if (rng && val) {
      const sync = v => { rng.value = v; val.textContent = Math.round(v * 100) + '%'; };
      sync(CFG.starlight);
      rng.addEventListener('input', () => { const v = parseFloat(rng.value); setCFG('starlight', v); val.textContent = Math.round(v * 100) + '%'; });
      Bus.on('cfg:starlight', sync);
    }
    const btnAlbum = $('#btnAlbum'), pop = $('#albumPop');
    if (btnAlbum && pop) {
      const setAlbum = open => { pop.hidden = !open; btnAlbum.classList.toggle('on', open); };
      btnAlbum.addEventListener('click', e => { e.stopPropagation(); setAlbum(pop.hidden); });
      const closeBtn = $('#albumClose');
      if (closeBtn) closeBtn.addEventListener('click', () => setAlbum(false));
      document.addEventListener('click', e => {
        if (!pop.hidden && !pop.contains(e.target) && e.target !== btnAlbum) setAlbum(false);
      });
      this.closeAlbum = () => setAlbum(false);
    }
    $('#btnGesture').addEventListener('click', () => this.toggleGesture());
    $('#btnGuide').addEventListener('click', () => this.showGuide());
    $('#btnMusic').addEventListener('click', () => { $('#panel').hidden = false; this.scrollPanel('音乐'); });
    $('#btnPanel').addEventListener('click', () => { const p = $('#panel'); p.hidden = !p.hidden; });
    $('#btnFull').addEventListener('click', () => this.toggleFull());
  },
  scrollPanel(title) {
    const h = $$('#panel h3').find(x => x.textContent === title);
    if (h) h.scrollIntoView({ block: 'start', behavior: 'smooth' });
  },
  toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => { });
  },
  async toggleGesture() {
    if (Gesture.on) { Gesture.stop(); setCFG('gesture', false); }
    else { const ok = await Gesture.start(); setCFG('gesture', ok); }
  },
  syncGesture(g) {
    const b = $('#btnGesture');
    b.classList.toggle('on', g.on);
    b.textContent = g.on ? '🖐 停止手势' : '🖐 开启手势';
    document.body.classList.toggle('cam-on', !!g.on);
    if (g.on) {
      Bus.emit('toast', '🖐 手势已开启 · 张开五指绽放烟花星海，握拳聚拢旋转');
    }
  },

  // ---- 左侧：照片 / 祝福 ----
  bindHero() {
    $('#btnPhotos').addEventListener('click', () => $('#filePhotos').click());
    $('#filePhotos').addEventListener('change', async e => {
      const n = (await Photos.addFiles(e.target.files)).length;
      e.target.value = '';
      if (n) { Bus.emit('toast', '已加入 ' + n + ' 张照片'); Bus.emit('sfx', 'open'); }
    });
    $('#btnBless').addEventListener('click', () => { if (this.closeAlbum) this.closeAlbum(); $('#panel').hidden = false; this.scrollPanel('照片与祝福'); const t = $('#panel [data-key="title"]'); if (t) t.focus(); });
    window.addEventListener('dragover', e => e.preventDefault());
    window.addEventListener('drop', async e => {
      e.preventDefault();
      const fs = Array.from(e.dataTransfer.files || []);
      const imgs = fs.filter(f => /^image\//.test(f.type));
      const auds = fs.filter(f => /^audio\//.test(f.type));
      if (imgs.length) { const n = (await Photos.addFiles(imgs)).length; if (n) { Bus.emit('toast', '已加入 ' + n + ' 张照片'); Bus.emit('sfx', 'open'); } }
      if (auds.length) this.loadMusicFile(auds[0]);
    });
  },
  renderThumbs() {
    const box = $('#thumbs'), n = Photos.list.length;
    box.textContent = '';
    Photos.list.forEach((ph, i) => {
      const d = document.createElement('div');
      d.className = 'th'; d.title = ph.name;
      const im = document.createElement('img'); im.src = ph.src; im.alt = ph.name;
      const x = document.createElement('div'); x.className = 'x'; x.textContent = '✕';
      d.appendChild(im); d.appendChild(x);
      d.addEventListener('click', () => Frame.show(i));
      x.addEventListener('click', e => { e.stopPropagation(); Photos.remove(ph.id); });
      box.appendChild(d);
    });
    $('#photoNote').textContent = n ? ('已载入 ' + n + ' 张照片 · 点击缩略图可直接查看') : '还没有照片 · 点击上方按钮添加（支持拖拽）';
    const btnAlbum = $('#btnAlbum');
    if (btnAlbum) btnAlbum.textContent = n ? ('📷 照片 (' + n + ')') : '📷 照片与祝福';
  },
  async loadMusicFile(file) {
    const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
    Music.setCustom(dataUrl, (file.name || '自定义音乐').replace(/\.[^.]+$/, ''));
    setCFG('music', 'custom');
    Music.applyMode();
    Bus.emit('toast', '已切换为：' + Music.customName);
  },

  // ---- 倒计时 ----
  startCountdown() {
    const box = $('#countdown');
    const tick = () => {
      box.hidden = !CFG.countdown;
      if (!CFG.countdown) return;
      const t = new Date(CFG.countdownDate + 'T00:00:00').getTime();
      let d = Math.floor((t - Date.now()) / 1000);
      if (!isFinite(t)) { box.hidden = true; return; }
      if (d < 0) { d = 0; }
      $('#cdD').textContent = Math.floor(d / 86400);
      $('#cdH').textContent = String(Math.floor(d / 3600) % 24).padStart(2, '0');
      $('#cdM').textContent = String(Math.floor(d / 60) % 60).padStart(2, '0');
      $('#cdS').textContent = String(d % 60).padStart(2, '0');
    };
    tick(); setInterval(tick, 1000);
  },

  toast(msg) {
    const el = $('#toast');
    el.textContent = msg; el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  },

  // ---- 手势指南 ----
  showGuide() {
    const g = $('#guide');
    const items = Object.values(GESTURE_INFO).map(x => '<div class="gitem"><div class="g-emo">' + x.emo + '</div><div><b>' + x.name + '</b><span>' + x.desc + '</span></div></div>').join('');
    g.innerHTML = '<div class="guide-card"><h2>手势指南</h2><div class="sub">把一只手举到摄像头前，距离约 30–60 厘米，手掌正对镜头</div>' +
      '<div class="glist">' + items + '</div>' +
      '<div class="tip">· 没有摄像头也能玩：鼠标拖动旋转、滚轮缩放、点击照片查看。<br>· 键盘：1/2/3/4 切换造型 · 空格 自动旋转 · M 静音 · G 手势 · F 全屏 · H 隐藏界面 · ←/→ 翻照片 · Esc 关闭<br>· 光线越均匀、背景越干净，识别越准；可在「设置 → 手势」里调灵敏度。</div>' +
      '<button class="close" id="guideClose">我知道啦</button></div>';
    g.hidden = false;
    $('#guideClose').addEventListener('click', () => { g.hidden = true; });
    g.addEventListener('click', e => { if (e.target === g) g.hidden = true; });
  },

  // ---- 指针（鼠标 / 触摸）----
  bindPointer() {
    const cv = $('#gl');
    let down = false, sx = 0, sy = 0, moved = 0;
    // 双指捏合缩放（平板 / 手机）
    const pts = new Map();
    let pinch0 = 0, dist0 = 0;
    cv.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); dist0 = World.cam.dist;
      }
    });
    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2 && pinch0 > 0) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (!Intro.active) World.cam.dist = clamp(dist0 * pinch0 / Math.max(d, 1), 4.6, 16);
      }
    });
    const upP = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; };
    cv.addEventListener('pointerup', upP);
    cv.addEventListener('pointercancel', upP);
    cv.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      down = true; sx = e.clientX; sy = e.clientY; moved = 0;
      Input.dragging = true;
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    });
    cv.addEventListener('pointermove', e => {
      if (pts.size >= 2) return;                       // 双指操作时不旋转
      if (!down) { this.hover(e.clientX, e.clientY); return; }
      const dx = e.clientX - sx, dy = e.clientY - sy;
      sx = e.clientX; sy = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 6 && !Intro.active) {
        World.cam.yaw -= dx * 0.0065;
        World.cam.pitch = clamp(World.cam.pitch + dy * 0.004, -0.10, 0.62);
      }
    });
    const up = e => {
      if (!down) return;
      down = false; Input.dragging = false; Input.holdT = 3.0;
      if (moved <= 6) this.click(e.clientX, e.clientY);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', () => { down = false; Input.dragging = false; });
    cv.addEventListener('wheel', e => {
      e.preventDefault();
      if (Intro.active) return;
      World.cam.dist = clamp(World.cam.dist * (1 + Math.sign(e.deltaY) * 0.07), 4.6, 16);
      Input.holdT = 2.0;
    }, { passive: false });
    cv.addEventListener('dblclick', () => { World.cam.dist = 9.6; World.cam.pitch = 0.05; });
  },
  hover(x, y) {
    if (Intro.active || Frame.open || Gesture.cursor.on) { $('#gl').style.cursor = ''; return; }
    const i = Photos.pick(x, y, 4);
    for (let k = 0; k < World.photos.length; k++) World.photos[k].hover = (k === i);
    $('#gl').style.cursor = i >= 0 ? 'pointer' : '';
  },
  click(x, y) {
    if (Intro.active) { Intro.skip(); return; }
    if (Frame.open) return;
    const i = Photos.pick(x, y, 6);
    if (i >= 0) Frame.show(i);
  },

  // ---- 键盘 ----
  bindKeys() {
    window.addEventListener('keydown', e => {
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (k === 'escape') { if (Frame.open) Frame.close(); else if (!$('#guide').hidden) $('#guide').hidden = true; }
      else if (k === 'arrowright') { if (Frame.open) Frame.next(); }
      else if (k === 'arrowleft') { if (Frame.open) Frame.prev(); }
      else if (k >= '1' && k <= '4') this.setShape(SHAPE_KEYS[+k - 1]);
      else if (k === ' ') { e.preventDefault(); setCFG('autoRotate', !CFG.autoRotate); }
      else if (k === 'm') { setCFG('music', CFG.music === 'off' ? 'auto' : 'off'); Music.applyMode(); this.toast(CFG.music === 'off' ? '已静音' : '音乐已开启'); }
      else if (k === 'g') this.toggleGesture();
      else if (k === 'f') this.toggleFull();
      else if (k === 'h') document.body.classList.toggle('hideui');
      else if (k === 'r') Bus.emit('replay');
      else if (k === 'x' && !Intro.active) {
        if (World.scatterTarget < 0.5) {
          World.scatterTarget = 1;
          FX.burst([0, 2.4, 0], 90, 5.2, [1.0, 0.88, 0.52], 1.4, 0.14, 0.4);
          FX.fireworkSalvo();
          this.toast('🎆 粒子星海绽放 · 烟花爆炸处轮播照片（按 C 模拟比 OK 放大，再按 X 聚拢）');
        } else {
          if (Frame.open) Frame.close();
          FX.clearFireworkPhotos();
          World.scatterTarget = 0; this.toast('✊ 星海磁力聚拢回圣诞树');
        }
      } else if (k === 'c' && !Intro.active) {
        if (Frame.open) { Frame.close(); }
        else if (Frame.showCurrentGift()) {
          this.toast('👌 已放大当前烟花礼盒（←/→ 切左右照片，Esc 或 C 关闭）');
        }
      } else if (k === 'o' && !Intro.active) {
        if (Frame.open) { Frame.close(); this.toast('👌 已关闭放大画面'); }
        else Gifts.open();
      }
    });
  },
};

// ---- 设置面板 ----
const PANEL_SCHEMA = [
  { title: '照片与祝福', items: [
    { type: 'btns', buttons: [{ id: 'pAdd', label: '＋ 添加照片' }, { id: 'pClear', label: '清空照片' }] },
    { type: 'area', key: 'title', label: '主标题' },
    { type: 'area', key: 'subtitle', label: '副标题' },
    { type: 'text', key: 'enTag', label: '英文小标' },
    { type: 'text', key: 'signature', label: '落款' },
    { type: 'area', key: 'wishList', label: '烟花祝福语' },
    { type: 'note', text: '烟花祝福语每行写一句（最多 20 句），照片最多 20 张；张开手掌放烟花时照片与祝福语会交替弹出。' },
    { type: 'date', key: 'countdownDate', label: '倒计时日期' },
    { type: 'chk', key: 'countdown', label: '显示倒计时' },
  ] },
  { title: '音乐', items: [
    { type: 'sel', key: 'music', label: '曲目', options: [['auto', '目录三首轮播'], ['local_ding', '叮叮当'], ['local_vibe', '圣诞氛围'], ['local_merry', '圣诞快乐'], ['jingle', '八音盒 · 铃儿响叮当'], ['wish', '八音盒 · 祝你圣诞快乐'], ['silent', '八音盒 · 平安夜'], ['deck', '八音盒 · 装饰大厅'], ['custom', '自定义 MP3'], ['off', '关闭音乐']] },
    { type: 'range', key: 'volume', label: '音量', min: 0, max: 1, step: 0.01, fmt: v => Math.round(v * 100) + '%' },
    { type: 'btns', buttons: [{ id: 'mUp', label: '♪ 上传 MP3' }, { id: 'mNext', label: '下一首' }] },
    { type: 'note', text: '圣诞树完全生成前全程播放《叮叮当》，顶星点亮完成生成时切换《圣诞氛围》1.2 倍速，随后自动轮播目录内三首音乐。' },
  ] },
  { title: '外观', items: [
    { type: 'sel', key: 'treeStyle', label: '树形款式', options: [['frostsilk', '覆雪丝绸'], ['classic', '紫粉星芒'], ['golden', '翡翠数据流'], ['ribbon', '炽金暖焰'], ['snowfir', '全息冰蓝']] },
    { type: 'sel', key: 'theme', label: '主题配色', options: [['gold', '流金'], ['ice', '冰雪'], ['classic', '经典红绿'], ['dream', '梦幻紫']] },
    { type: 'sel', key: 'quality', label: '画质', options: [['low', '流畅'], ['mid', '均衡'], ['high', '精细']] },
    { type: 'range', key: 'starlight', label: '星光亮度', min: 0.15, max: 1.5, step: 0.02, fmt: v => Math.round(v * 100) + '%' },
    { type: 'range', key: 'brightness', label: '整体亮度', min: 0.4, max: 1.8, step: 0.01, fmt: v => Math.round(v * 100) + '%' },
    { type: 'range', key: 'bloom', label: '辉光', min: 0, max: 2, step: 0.01, fmt: v => Math.round(v * 100) + '%' },
    { type: 'range', key: 'ornaments', label: '装饰数量', min: 0.2, max: 1.8, step: 0.05, fmt: v => Math.round(v * 100) + '%' },
    { type: 'chkgrid', keys: [['ornBauble', '小闪灯'], ['ornBell', '铃铛'], ['ornBow', '蝴蝶结'], ['ornGift', '礼物'], ['ornCane', '拐杖糖'], ['ornStar', '小星星'], ['ornSnow', '雪花']] },
    { type: 'note', text: '装饰和礼物按金色角螺旋均匀挂在树上，间距一致；关掉某一类后会重新均匀排布。' },
    { type: 'range', key: 'starGlow', label: '星星光晕', min: 0, max: 2, step: 0.01, fmt: v => Math.round(v * 100) + '%' },
    { type: 'chkgrid', keys: [['aurora', '极光'], ['moon', '月亮'], ['clouds', '星云'], ['snow', '飘雪'], ['reflection', '树下倒影'], ['forest', '雪松林'], ['autoRotate', '自动旋转'], ['autoTour', '照片巡展'], ['showFps', '显示帧率']] },
  ] },
  { title: '手势', items: [
    { type: 'sel', key: 'gestureEngine', label: '识别引擎', options: [['auto', '自动'], ['mediapipe', '高精度（需联网或本地服务）'], ['builtin', '内置（完全离线）']] },
    { type: 'range', key: 'sensitivity', label: '灵敏度', min: 0.6, max: 1.6, step: 0.01, fmt: v => v.toFixed(2) },
    { type: 'chk', key: 'mirror', label: '镜像画面' },
    { type: 'btns', buttons: [{ id: 'gToggle', label: '开启 / 关闭手势' }, { id: 'gGuide', label: '手势指南' }] },
    { type: 'note', text: '内置引擎：肤色分割 + 手指计数，完全离线，双击 HTML 就能用。高精度引擎：MediaPipe 手部骨骼（支持捏合拖拽照片）；完整包内已附带引擎文件（vendor/mediapipe），用「启动手势增强版.bat」以本地服务打开即可离线使用；只有单个 HTML 时会尝试联网加载，失败自动回退内置引擎。' },
  ] },
  { title: '分享与开场', items: [
    { type: 'btns', buttons: [{ id: 'export', label: '✦ 导出专属版 HTML' }, { id: 'replay', label: '重播开场' }] },
    { type: 'note', text: '导出的单个 HTML 会把你的照片、祝福语、配色和音乐设置全部打包进去，发给朋友双击就能打开。' },
  ] },
];

Object.assign(UI, {
  buildPanel() {
    const p = $('#panel');
    p.textContent = '';
    PANEL_SCHEMA.forEach(sec => {
      const h = document.createElement('h3'); h.textContent = sec.title; p.appendChild(h);
      sec.items.forEach(it => this.addItem(p, it));
    });
  },
  addItem(p, it) {
    const row = document.createElement('div');
    const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
    if (it.type === 'range') {
      row.className = 'fld';
      row.appendChild(mk('label', null, it.label));
      const inp = mk('input'); inp.type = 'range'; inp.min = it.min; inp.max = it.max; inp.step = it.step; inp.value = CFG[it.key];
      const val = mk('span', 'val', it.fmt(CFG[it.key]));
      inp.addEventListener('input', () => { const v = parseFloat(inp.value); setCFG(it.key, v); val.textContent = it.fmt(v); });
      Bus.on('cfg:' + it.key, v => { inp.value = v; val.textContent = it.fmt(v); });
      row.appendChild(inp); row.appendChild(val);
    } else if (it.type === 'sel') {
      row.className = 'fld';
      row.appendChild(mk('label', null, it.label));
      const sel = mk('select');
      it.options.forEach(o => { const op = mk('option', null, o[1]); op.value = o[0]; sel.appendChild(op); });
      sel.value = CFG[it.key];
      sel.addEventListener('change', () => setCFG(it.key, sel.value));
      Bus.on('cfg:' + it.key, v => { sel.value = v; });
      row.appendChild(sel);
    } else if (it.type === 'text' || it.type === 'date') {
      row.className = 'fld';
      row.appendChild(mk('label', null, it.label));
      const inp = mk('input'); inp.type = it.type === 'date' ? 'date' : 'text'; inp.value = CFG[it.key] || '';
      inp.dataset.key = it.key;
      let t = 0;
      inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { setCFG(it.key, inp.value); this.applyText(); }, 300); });
      row.appendChild(inp);
    } else if (it.type === 'area') {
      row.className = 'fld';
      row.appendChild(mk('label', null, it.label));
      const ta = mk('textarea');
      ta.value = CFG[it.key] || ''; ta.rows = 2; ta.dataset.key = it.key;
      ta.style.cssText = 'flex:1;min-width:0;border-radius:8px;background:rgba(0,0,0,.35);border:1px solid var(--line);color:var(--txt);padding:6px 8px;font-size:12px;outline:none;resize:vertical;font-family:inherit';
      let t = 0;
      ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { setCFG(it.key, ta.value); this.applyText(); }, 300); });
      row.appendChild(ta);
    } else if (it.type === 'chk') {
      row.className = 'fld chk';
      row.appendChild(mk('label', null, it.label));
      const sw = mk('div', 'sw' + (CFG[it.key] ? ' on' : ''));
      sw.addEventListener('click', () => { const v = !CFG[it.key]; setCFG(it.key, v); sw.classList.toggle('on', v); });
      row.appendChild(sw);
    } else if (it.type === 'chkgrid') {
      row.className = 'chkgrid';
      it.keys.forEach(([key, label]) => {
        const r = mk('div', 'fld chk');
        r.appendChild(mk('label', null, label));
        const sw = mk('div', 'sw' + (CFG[key] ? ' on' : ''));
        sw.addEventListener('click', () => { const v = !CFG[key]; setCFG(key, v); sw.classList.toggle('on', v); });
        r.appendChild(sw); row.appendChild(r);
      });
    } else if (it.type === 'btns') {
      row.className = 'panel-btns';
      it.buttons.forEach(b => {
        const btn = mk('button', 'btn ' + (b.primary ? 'gold' : 'ghost'), b.label);
        btn.addEventListener('click', () => this.onPanelBtn(b.id));
        row.appendChild(btn);
      });
    } else if (it.type === 'note') {
      row.className = 'panel-note'; row.textContent = it.text;
    }
    p.appendChild(row);
  },
  onPanelBtn(id) {
    if (id === 'pAdd') $('#filePhotos').click();
    else if (id === 'pClear') { if (Photos.list.length) { Photos.clear(); this.toast('照片已清空'); } }
    else if (id === 'mUp') $('#fileMusic').click();
    else if (id === 'mNext') {
      if (CFG.music === 'auto' || CFG.music === 'local' || (CFG.music && CFG.music.startsWith('local_'))) {
        const tr = Music.nextLocal();
        if (tr) this.toast('♪ 正在播放：' + tr.name);
      } else {
        if (CFG.music === 'custom') setCFG('music', 'auto');
        Music.applyMode();
      }
    }
    else if (id === 'gToggle') this.toggleGesture();
    else if (id === 'gGuide') this.showGuide();
    else if (id === 'export') this.exportHTML();
    else if (id === 'replay') Bus.emit('replay');
  },
  onCfg(k) {
    if (k === 'quality') Store.set('qualityTouched', true);
    if (k === 'theme' || k === 'treeStyle' || k === 'quality' || k === 'ornaments' || (k && k.startsWith('orn'))) { QUAL = QUALITY[CFG.quality] || QUALITY.high; buildWorld(); }
    else if (k === 'volume') Music.setVolume(CFG.volume);
    else if (k === 'music') Music.applyMode();
    else if (k === 'showFps') $('#perf').textContent = '';
    else if (k === 'signature' || k === 'title' || k === 'subtitle' || k === 'enTag') this.applyText();
  },

  // ---- 导出专属版 ----
  async exportHTML() {
    this.toast('正在打包专属版…');
    const photos = [];
    for (const p of Photos.list) photos.push({ id: p.id, name: p.name, src: p.src });
    const data = {
      v: 1,
      cfg: {
        title: CFG.title, subtitle: CFG.subtitle, enTag: CFG.enTag, brand: CFG.brand, brandSub: CFG.brandSub,
        signature: CFG.signature, wishList: CFG.wishList, theme: CFG.theme, shape: CFG.shape, treeStyle: CFG.treeStyle, quality: CFG.quality,
        brightness: CFG.brightness, starlight: CFG.starlight, bloom: CFG.bloom, aurora: CFG.aurora, clouds: CFG.clouds, snow: CFG.snow,
        reflection: CFG.reflection, forest: CFG.forest, ornaments: CFG.ornaments, starGlow: CFG.starGlow,
        autoRotate: CFG.autoRotate, autoTour: CFG.autoTour, music: CFG.music, volume: CFG.volume,
        countdown: CFG.countdown, countdownDate: CFG.countdownDate, intro: CFG.intro,
      },
      photos,
      music: (CFG.music === 'custom' && Music.customSrc) ? { src: Music.customSrc, name: Music.customName } : null,
    };
    const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    let html = PRISTINE_HTML;
    const re = /<script id="diy-data">[\s\S]*?<\/script>/;
    if (!re.test(html)) { this.toast('导出失败：页面结构异常'); return; }
    html = html.replace(re, () => '<script id="diy-data">window.DIY_DATA=' + json + ';<\/script>');
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '星光圣诞树-专属版.html';
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    this.toast('已导出：星光圣诞树-专属版.html（' + (blob.size / 1048576).toFixed(1) + ' MB）');
  },

  // ---- 开始页 ----
  bindStart() {
    $('#chkIntro').checked = CFG.intro !== false;
    $('#chkCam').checked = !!CFG.gesture;
    $('#btnStart').addEventListener('click', () => this.begin());
    $('#start').addEventListener('click', e => { if (e.target === $('#start')) this.begin(); });
    $('#fileMusic').addEventListener('change', e => { const f = e.target.files[0]; if (f) this.loadMusicFile(f); e.target.value = ''; });
    Bus.on('replay', () => { if (!Intro.active) { Frame.close(true); Intro.start(); } });
  },
  begin() {
    const s = $('#start');
    if (s.classList.contains('gone')) return;
    s.classList.add('gone');
    setCFG('intro', $('#chkIntro').checked);
    Music.init(); Music.unlock();
    if (CFG.intro) {
      Intro.start();
    } else {
      if (CFG.music !== 'off') Music.applyMode();
      World.fade = 1; document.body.classList.remove('intro');
    }
    if ($('#chkCam').checked) this.toggleGesture();
  },
});
