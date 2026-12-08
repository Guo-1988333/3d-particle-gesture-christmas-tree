// ============================================================================
// 00-core.js  基础工具：数学、随机、矩阵、事件、存储、配置、主题
// ============================================================================
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeIO = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));
const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- 4x4 矩阵（列主序）----
const M4 = {
  create() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  perspective(out, fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    out.fill(0);
    out[0] = f / aspect; out[5] = f; out[10] = (far + near) * nf; out[11] = -1; out[14] = 2 * far * near * nf;
    return out;
  },
  lookAt(out, eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
  },
  mul(out, a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    out.set(o);
    return out;
  },
  // 世界坐标 -> 屏幕像素（返回 [x, y, w]，w<=0 表示在相机后面）
  project(m, p, w, h) {
    const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
    const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
    const ww = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    if (ww <= 0.0001) return [0, 0, -1];
    return [(x / ww * 0.5 + 0.5) * w, (1 - (y / ww * 0.5 + 0.5)) * h, ww];
  },
};

// ---- 事件总线 ----
const Bus = {
  _h: {},
  on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); },
  emit(ev, d) { (this._h[ev] || []).forEach(fn => { try { fn(d); } catch (e) { console.error(e); } }); },
};

// ---- 本地存储（file:// 下也可能不可用，全部兜底为内存）----
const Store = {
  _m: {},
  get(k, def) {
    try { const v = localStorage.getItem('xmas_' + k); return v == null ? def : JSON.parse(v); } catch (e) { return k in this._m ? this._m[k] : def; }
  },
  set(k, v) {
    this._m[k] = v;
    try { localStorage.setItem('xmas_' + k, JSON.stringify(v)); } catch (e) { /* 忽略 */ }
  },
};

// ---- 造型元数据 ----
const SHAPES = {
  tree: { name: '圣诞树', en: 'THE CHRISTMAS TREE', hint: '让美好，慢慢聚拢' },
  galaxy: { name: '星光云', en: 'A GALAXY OF MEMORIES', hint: '张开手，让星光散落' },
  wreath: { name: '麋鹿雪橇', en: 'SANTA & REINDEER SLEIGH', hint: '踏着漫天星光，把礼物与思念送到你身旁' },
  heart: { name: '爱心', en: 'ALL THE LOVE WE KEEP', hint: '把心意，藏进星光' },
};
const SHAPE_KEYS = ['tree', 'galaxy', 'wreath', 'heart'];
const TREE_STYLES = {
  frostsilk: { name: '覆雪丝绸', desc: '覆雪丝绸树' },
  classic:   { name: '紫粉星芒', desc: '粒子汇聚 · 紫粉星光圣诞树' },
  golden:    { name: '翡翠数据流', desc: '数据流瀑布 · 赛博翡翠矩阵树' },
  ribbon:    { name: '炽金暖焰', desc: '流金星火 · 漫天暖心粒子树' },
  snowfir:   { name: '全息冰蓝', desc: '3D全息波浪 · 冰蓝粒子特效树' },
};

// ---- 主题（配色）----
const THEMES = {
  gold: {
    name: '流金',
    needle: [0.03, 0.36, 0.14], needle2: [0.11, 0.66, 0.26], trunk: [0.28, 0.16, 0.08],
    dust: [1.0, 0.84, 0.44], sparkle: [1.0, 0.96, 0.80], snow: [0.88, 0.94, 1.0], garland: [1.0, 0.88, 0.56],
    festive: [[1.0, 0.82, 0.36], [1.0, 0.26, 0.34], [0.28, 0.88, 1.0], [1.0, 0.52, 0.78], [0.42, 1.0, 0.58], [1.0, 0.94, 0.74]],
    star: [1.0, 0.92, 0.68], glow: [1.0, 0.78, 0.42],
    sky: { top: [0.006, 0.012, 0.042], mid: [0.018, 0.032, 0.095], hor: [0.055, 0.072, 0.165], cloudA: [0.05, 0.04, 0.14], cloudB: [0.44, 0.22, 0.54], haze: [0.042, 0.058, 0.135] },
    auroraA: [0.14, 0.96, 0.66], auroraB: [0.56, 0.32, 0.96],
    ground: [0.38, 0.48, 0.72], orn: { bauble: ['#ff2e4c', '#ffd447', '#2ce8ff', '#38ff7a', '#ff66c4', '#b46cff'], bow: '#d62839', gift: ['#c92434', '#1d7a4a', '#2c66c4'], bell: '#f4c95d', cane: '#d62839' },
  },
  ice: {
    name: '冰雪',
    needle: [0.12, 0.32, 0.54], needle2: [0.48, 0.78, 0.98], trunk: [0.20, 0.18, 0.24],
    dust: [0.76, 0.90, 1.0], sparkle: [1.0, 1.0, 1.0], snow: [0.95, 0.98, 1.0], garland: [0.84, 0.95, 1.0],
    festive: [[0.75, 0.94, 1.0], [0.55, 0.75, 1.0], [0.82, 0.68, 1.0], [0.42, 0.98, 0.92], [1.0, 0.92, 0.75], [1.0, 1.0, 1.0]],
    star: [0.90, 0.96, 1.0], glow: [0.52, 0.80, 1.0],
    sky: { top: [0.005, 0.014, 0.048], mid: [0.016, 0.042, 0.115], hor: [0.050, 0.095, 0.205], cloudA: [0.04, 0.06, 0.16], cloudB: [0.30, 0.45, 0.85], haze: [0.038, 0.072, 0.165] },
    auroraA: [0.22, 0.96, 0.86], auroraB: [0.46, 0.46, 1.0],
    ground: [0.44, 0.58, 0.84], orn: { bauble: ['#5ceeff', '#ffffff', '#b488ff', '#4dffb8', '#ff88d4', '#ffd966'], bow: '#7cc6fe', gift: ['#dce8f7', '#48cae4', '#3d7be0'], bell: '#e4eef8', cane: '#7cc6fe' },
  },
  classic: {
    name: '经典红绿',
    needle: [0.025, 0.34, 0.12], needle2: [0.09, 0.62, 0.22], trunk: [0.26, 0.14, 0.07],
    dust: [1.0, 0.86, 0.48], sparkle: [1.0, 0.97, 0.82], snow: [0.94, 0.97, 1.0], garland: [1.0, 0.90, 0.58],
    festive: [[1.0, 0.22, 0.26], [1.0, 0.84, 0.34], [0.22, 0.92, 0.44], [0.36, 0.78, 1.0], [1.0, 0.95, 0.78], [1.0, 0.55, 0.25]],
    star: [1.0, 0.93, 0.66], glow: [1.0, 0.78, 0.42],
    sky: { top: [0.005, 0.014, 0.040], mid: [0.014, 0.038, 0.095], hor: [0.042, 0.078, 0.155], cloudA: [0.04, 0.05, 0.12], cloudB: [0.24, 0.42, 0.62], haze: [0.035, 0.062, 0.128] },
    auroraA: [0.20, 0.98, 0.56], auroraB: [0.32, 0.72, 1.0],
    ground: [0.38, 0.50, 0.68], orn: { bauble: ['#ff2b3a', '#ffd447', '#35ff6e', '#38d8ff', '#ff70b8', '#ffffff'], bow: '#d62828', gift: ['#c1121f', '#1d7a4a', '#d9a441'], bell: '#f4c95d', cane: '#d62828' },
  },
  dream: {
    name: '梦幻紫',
    needle: [0.18, 0.09, 0.42], needle2: [0.48, 0.26, 0.82], trunk: [0.22, 0.12, 0.26],
    dust: [1.0, 0.68, 0.88], sparkle: [0.94, 0.96, 1.0], snow: [0.96, 0.92, 1.0], garland: [0.84, 0.88, 1.0],
    festive: [[1.0, 0.46, 0.78], [0.74, 0.54, 1.0], [0.44, 0.90, 1.0], [1.0, 0.86, 0.54], [1.0, 0.62, 0.48], [0.96, 0.92, 1.0]],
    star: [0.98, 0.92, 1.0], glow: [0.80, 0.54, 1.0],
    sky: { top: [0.014, 0.006, 0.052], mid: [0.048, 0.022, 0.135], hor: [0.115, 0.055, 0.225], cloudA: [0.09, 0.04, 0.18], cloudB: [0.76, 0.28, 0.68], haze: [0.072, 0.045, 0.165] },
    auroraA: [0.42, 0.86, 1.0], auroraB: [0.96, 0.42, 0.82],
    ground: [0.46, 0.42, 0.76], orn: { bauble: ['#ff6fb5', '#b38cff', '#7fe3ff', '#ffe08a', '#ffffff', '#ff9f6b'], bow: '#ff6fb5', gift: ['#e0579d', '#9b72f2', '#5cc8ff'], bell: '#ffe08a', cane: '#ff6fb5' },
  },
};

// ---- 配置 ----
const CFG_DEFAULTS = {
  title: '把回忆，\n藏进一树星光。',
  subtitle: '张开手，让星光散落。\n轻轻一握，把珍藏的瞬间带到眼前。',
  enTag: 'CHRISTMAS, IN YOUR HANDS',
  brand: '星光圣诞',
  brandSub: 'A LITTLE CHRISTMAS MAGIC',
  signature: 'Merry Christmas',
  wishList: '愿这漫天星光与烟花，照亮你新年的每一天\n圣诞快乐，愿所有美好如期而至\n平安喜乐，万事胜意，岁岁常欢愉\n把此刻的浪漫，藏进一整年的温柔里\n愿你被世界温柔以待，所求皆如愿\n雪花与星光同落，祝你永远闪闪发光',
  theme: 'gold',
  shape: 'tree',
  treeStyle: 'frostsilk', // classic | frostsilk | golden | ribbon | snowfir
  quality: 'high',        // low | mid | high
  brightness: 0.92,
  starlight: 0.65,        // 星光粒子与顶星亮度（默认柔和克制，可随时调节）
  bloom: 0.78,
  aurora: true,
  moon: false,
  clouds: true,
  snow: true,
  reflection: true,
  forest: true,
  ornaments: 1.0,
  ornBauble: true, ornBell: true, ornBow: true, ornGift: true, ornCane: true, ornStar: true, ornSnow: true,
  starGlow: 0.65,
  autoRotate: true,
  autoTour: false,
  music: 'auto',          // auto | jingle | wish | silent | deck | custom | off
  volume: 0.95,
  countdown: true,
  countdownDate: '2026-12-25',
  gesture: false,
  gestureEngine: 'auto',  // auto | mediapipe | builtin
  mirror: true,
  sensitivity: 1.0,
  intro: true,
  showFps: false,
};
const CFG = Object.assign({}, CFG_DEFAULTS, Store.get('cfg', {}));
function saveCFG() { Store.set('cfg', CFG); }
function setCFG(k, v, silent) {
  CFG[k] = v; saveCFG();
  if (!silent) Bus.emit('cfg:' + k, v);
  Bus.emit('cfg', k);
}

// ---- 画质档位 ----
const QUALITY = {
  low: { particles: 33000, orn: 64, snow: 1650, forest: 140, dpr: 1.0, bloomLevels: 2 },
  mid: { particles: 60000, orn: 96, snow: 2800, forest: 200, dpr: 1.35, bloomLevels: 3 },
  high: { particles: 90000, orn: 136, snow: 4200, forest: 260, dpr: 1.75, bloomLevels: 3 },
};
let QUAL = QUALITY[CFG.quality] || QUALITY.high;

// ---- 运行环境探测 ----
const ENV = {
  isFile: location.protocol === 'file:',
  secure: window.isSecureContext === true,
  hasCam: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
  mobile: /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1),
};

// 设备自适应：手机 / 平板自动降档（用户手动选过画质后不再覆盖）
if (!Store.get('qualityTouched', false)) {
  if (ENV.mobile) CFG.quality = 'low';
  else if (/iPad|Tablet|Android/i.test(navigator.userAgent) && Math.min(screen.width, screen.height) >= 700) CFG.quality = 'mid';
}

// ---- 致命错误提示 ----
function showFatal(msg) {
  const el = document.getElementById('fatal');
  if (!el) return;
  el.hidden = false;
  el.innerHTML = '<div><div style="font-size:40px;margin-bottom:14px">✦</div><div>' + msg + '</div></div>';
}

