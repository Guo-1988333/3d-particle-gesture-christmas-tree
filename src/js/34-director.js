// ============================================================================
// 34-director.js  造型形变、开场动画导演、特效（流星 / 彗星 / 烟花）、自动旋转
// ============================================================================
const Morph = {
  from: [1, 0, 0, 0], to: [1, 0, 0, 0], spFrom: 0, spTo: 0, t: 1, dur: 1.7,
  go(shape, dur) {
    const i = SHAPE_KEYS.indexOf(shape);
    if (i < 0) return;
    this.from = World.w.slice(); this.to = [0, 0, 0, 0]; this.to[i] = 1;
    this.spFrom = World.wSpiral; this.spTo = 0;
    this.t = 0; this.dur = dur || 1.7;
  },
  goSpiralToTree(dur) {
    this.from = [0, 0, 0, 0]; this.to = [1, 0, 0, 0];
    this.spFrom = 1; this.spTo = 0; this.t = 0; this.dur = dur || 2.5;
  },
  update(dt) {
    if (this.t >= 1) {
      World.w[0] = this.to[0]; World.w[1] = this.to[1]; World.w[2] = this.to[2]; World.w[3] = this.to[3];
      World.wSpiral = this.spTo; World.morph = 0;
      return;
    }
    this.t = Math.min(1, this.t + dt / this.dur);
    const e = easeIO(this.t);
    for (let i = 0; i < 4; i++) World.w[i] = lerp(this.from[i], this.to[i], e);
    World.wSpiral = lerp(this.spFrom, this.spTo, e);
    World.morph = Math.sin(Math.PI * this.t);
  },
  get busy() { return this.t < 1; },
};

// ---- 特效点池 ----
const _fxPool = [];
let _fxUsed = 0;
function fxPoint(x, y, z, r, g, b, a, s, f) {
  let o = _fxPool[_fxUsed];
  if (!o) { o = { p: [0, 0, 0], c: [0, 0, 0], a: 0, s: 0, f: 0 }; _fxPool[_fxUsed] = o; }
  _fxUsed++;
  o.p[0] = x; o.p[1] = y; o.p[2] = z; o.c[0] = r; o.c[1] = g; o.c[2] = b; o.a = a; o.s = s; o.f = f || 0;
  World.fx.push(o);
}

const FX = {
  stars: [], comets: [], bursts: [], rings: [], rockets: [], nextStar: 4, fwTimer: 0,
  fwPhotoCursor: 0, lastFwPhotoIdx: 0, fwWishCursor: 0, fwGiftCount: 0, fwGiftNextAt: 2,
  lastFwGift: null,
  halo: { a: 0, y: 0, r: 1, spin: 0 },
  clear() {
    this.stars.length = 0; this.comets.length = 0; this.bursts.length = 0; this.rings.length = 0;
    this.rockets.length = 0; this.halo.a = 0; this.fwTimer = 0; this.fwGiftCount = 0; this.fwGiftNextAt = 2;
    this.clearFireworkPhotos();
  },
  clearFireworkPhotos() {
    const box = $('#fwPhotos');
    if (box) box.textContent = '';
  },
  getWishPool() {
    const raw = String(CFG.wishList || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    return raw.length ? raw.slice(0, MAX_WISHES) : ['圣诞快乐，愿所有美好如期而至', '愿这漫天星光与烟花，照亮你新年的每一天'];
  },
  spawnFireworkPhoto(worldPos) {
    // 照片 / 祝福语严格交替轮播；同屏只有 1 张（绝不重叠），每张显示约 3 秒后淡出
    if (Frame.open || World.scatterTarget < 0.5) return;
    const box = $('#fwPhotos');
    if (!box || box.children.length > 0) return;
    if (World.time < (this.fwPopNext || 0)) return;

    const s = M4.project(World.viewProj, worldPos, World.W, World.H);
    if (s[2] <= 0.1) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const sx = clamp(s[0] / World.dpr, 140, vw - 140);
    const sy = clamp(s[1] / World.dpr, 150, vh - 190);

    const pool = this.getWishPool();
    const hasPhotos = Photos.list.length > 0;
    this.fwAlt = !this.fwAlt;
    const isPhoto = hasPhotos && (this.fwAlt || !pool.length);
    this.fwPopNext = World.time + 3.4;

    const el = document.createElement('div');
    el.className = 'fw-photo' + (isPhoto ? '' : ' wish-card');
    el.style.left = sx.toFixed(1) + 'px';
    el.style.top = sy.toFixed(1) + 'px';

    const badge = document.createElement('div');
    badge.className = 'fw-badge';
    badge.textContent = isPhoto ? '📷 烟花里的回忆' : '✨ 烟花祝福';
    el.appendChild(badge);

    const inner = document.createElement('div');
    inner.className = 'fw-inner';
    if (isPhoto) {
      const idx = this.fwPhotoCursor % Photos.list.length;
      this.fwPhotoCursor = (this.fwPhotoCursor + 1) % Photos.list.length;
      this.lastFwPhotoIdx = idx;
      this.lastFwGift = { type: 'photo', idx };
      const ph = Photos.list[idx];
      const im = document.createElement('img');
      im.src = ph.src; im.alt = ph.name || '';
      inner.appendChild(im);
    } else {
      const pool = this.getWishPool();
      const wIdx = this.fwWishCursor % pool.length;
      this.fwWishCursor = (this.fwWishCursor + 1) % pool.length;
      const text = pool[wIdx];
      this.lastFwGift = { type: 'wish', text };
      const pEl = document.createElement('p');
      pEl.textContent = text;
      inner.appendChild(pEl);
    }
    el.appendChild(inner);
    box.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 3250);
  },

  // 扩散光环冲击波（参考视频：落地时冰面荡开的光圈）
  ring(y, r0, r1, life, color, n, size) {
    this.rings.push({ t: 0, y, r0, r1, life, c: color, n: n || 160, s: size || 0.07 });
  },

  shootingStar(opt) {
    // 方位角跟着当前镜头朝向（±31° 内随机），仰角压低到 9°~19°：默认视角不抬头也能看到流星
    const cm = World.cam;
    let fx = cm.target[0] - cm.pos[0], fz = cm.target[2] - cm.pos[2];
    const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    const az = Math.atan2(fx, -fz) + (Math.random() - 0.5) * 1.1, el = 0.15 + Math.random() * 0.12, d = 62;
    const p0 = [Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, -Math.cos(az) * Math.cos(el) * d];
    const sg = Math.random() < 0.5 ? -1 : 1, sp = 0.55 + Math.random() * 0.45;
    let dx = Math.cos(az) * sg * sp, dy = -0.30 - Math.random() * 0.30, dz = Math.sin(az) * sg * sp;
    const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    this.stars.push({
      t: 0, dur: 0.85 + Math.random() * 0.6, p0, dir: [dx, dy, dz],
      speed: 24 + Math.random() * 14, len: 14 + Math.random() * 10,
      size: opt && opt.big ? 1.70 : 0.85, color: (opt && opt.color) || [0.90, 0.95, 1.0],
    });
  },

  comet(path, dur, opt) {
    this.comets.push(Object.assign({ t: 0, dur, path, size: 0.9, color: [0.85, 0.92, 1.0], trail: 46, gap: 0.012 }, opt || {}));
  },

  burst(p, n, speed, color, life, size, grav) {
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u);
      const sp = speed * (0.35 + 0.65 * Math.random());
      this.bursts.push({
        p: [p[0], p[1], p[2]], v: [Math.cos(a) * s * sp, u * sp + speed * 0.25, Math.sin(a) * s * sp],
        t: 0, life: life * (0.6 + 0.4 * Math.random()), c: color, s: size * (0.6 + 0.6 * Math.random()), g: grav == null ? 2.2 : grav,
      });
    }
  },

  // 8 种绚丽烟花（0 流金菊花 / 1 三层牡丹 / 2 垂柳金雨 / 3 双环土星 / 4 爱心 / 5 五角星 / 6 彩虹牡丹 / 7 二次爆裂十字花）
  explodeFirework(p, style, noPopup, scale) {
    const PALS = [
      [[1.00, 0.84, 0.28], [1.00, 0.96, 0.72], [1.00, 0.42, 0.24]],
      [[1.00, 0.22, 0.44], [1.00, 0.78, 0.36], [1.00, 0.56, 0.86]],
      [[0.22, 0.92, 1.00], [0.72, 0.44, 1.00], [1.00, 0.94, 0.76]],
      [[1.00, 0.38, 0.80], [0.36, 0.98, 1.00], [1.00, 0.88, 0.48]],
      [[0.24, 1.00, 0.62], [1.00, 0.86, 0.36], [0.46, 0.82, 1.00]],
      [[0.30, 0.55, 1.00], [0.95, 0.95, 1.00], [0.70, 0.30, 1.00]],
      [[1.00, 0.30, 0.20], [1.00, 0.85, 0.20], [0.30, 1.00, 0.45]],
    ];
    const pal = PALS[Math.floor(Math.random() * PALS.length)];
    const c1 = pal[0], c2 = pal[1], c3 = pal[2];
    const st = style == null ? Math.floor(Math.random() * 8) : (style % 8);
    const K = scale || 1;
    World.flash = Math.max(World.flash, 0.2);
    if (!noPopup) this.spawnFireworkPhoto(p);
    const hue = () => { const h = Math.random() * 6, f = h - Math.floor(h), q = 1 - f; const i = Math.floor(h) % 6;
      const r = [[1, f, 0], [q, 1, 0], [0, 1, f], [0, q, 1], [f, 0, 1], [1, 0, q]][i];
      return [0.25 + 0.75 * r[0], 0.25 + 0.75 * r[1], 0.25 + 0.75 * r[2]]; };

    // 爆炸中心炽热光核 + 外层柔光
    this.bursts.push({ p: [p[0], p[1], p[2]], v: [0, 0, 0], t: 0, life: 0.45, c: [1.0, 0.97, 0.9], s: 2.2, g: 0, drag: 1, flare: 1.8 });
    this.bursts.push({ p: [p[0], p[1], p[2]], v: [0, 0, 0], t: 0, life: 0.8, c: c1, s: 3.4, g: 0, drag: 1, flare: 0.6 });

    const pushP = (vx, vy, vz, col, life, sz, g, drag, trailLen, strobe, split) => {
      const tr = trailLen > 0 ? [] : null;
      this.bursts.push({
        p: [p[0], p[1], p[2]], v: [vx * K, vy * K, vz * K], t: 0, life, c: col, s: sz * 1.15, g,
        drag: drag || 0.982, flare: Math.random() < 0.35 ? 1.0 : 0,
        tr, trMax: trailLen || 0, strobe: !!strobe, split: split || 0, glit: strobe && Math.random() < 0.5,
      });
    };

    if (st === 6) {
      // ⑦ 彩虹牡丹：每颗火星独立饱和色相，大球形绽放
      for (let i = 0; i < 220; i++) {
        const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u);
        const sp = 7.0 + Math.random() * 1.6;
        pushP(Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, hue(), 1.8 + Math.random() * 0.6, 0.27, 2.2, 0.974, 7, i % 4 === 0);
      }
      return;
    }
    if (st === 7) {
      // ⑧ 二次爆裂十字花：主星飞出后在半空再炸成彩色小花
      for (let i = 0; i < 46; i++) {
        const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u);
        const sp = 6.0 + Math.random() * 1.5;
        pushP(Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, i % 2 ? c1 : c2, 1.25, 0.3, 1.8, 0.975, 6, false, 0.55);
      }
      return;
    }

    if (st === 0) {
      // ① 华丽双色流金菊花（每束火星带 6 节丝滑流光弧线拖尾）
      const n = 190;
      for (let i = 0; i < n; i++) {
        const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u);
        const sp = 6.2 + Math.random() * 2.8;
        const col = i % 4 === 0 ? c2 : (i % 5 === 0 ? c3 : c1);
        pushP(Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, col, 1.65 + Math.random() * 0.65, 0.25 + Math.random() * 0.12, 2.4, 0.976, 6, i % 3 === 0);
      }
    } else if (st === 1) {
      // ② 三层霓虹牡丹（白金内核 + 彩光中环 + 绚丽长拖尾外球）
      for (let i = 0; i < 48; i++) {
        const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u);
        const sp = 2.8 + Math.random() * 0.7;
        pushP(Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, [1.0, 0.96, 0.80], 1.15 + Math.random() * 0.35, 0.24, 1.6, 0.98, 4, true);
      }
      for (let i = 0; i < 72; i++) {
        const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u);
        const sp = 5.2 + Math.random() * 0.9;
        pushP(Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, c2, 1.45 + Math.random() * 0.45, 0.25, 2.0, 0.978, 5, false);
      }
      for (let i = 0; i < 115; i++) {
        const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u);
        const sp = 7.6 + Math.random() * 1.6;
        pushP(Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, c1, 1.85 + Math.random() * 0.6, 0.27 + Math.random() * 0.12, 2.5, 0.972, 6, true);
      }
    } else if (st === 2) {
      // ③ 瀑布垂柳流金（修长垂落 7 节金色丝绸雨丝 + 尾端频闪爆裂星点）
      for (let i = 0; i < 130; i++) {
        const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u);
        const sp = 4.6 + Math.random() * 3.4;
        const gc = i % 3 === 0 ? [1.0, 0.96, 0.80] : (i % 4 === 0 ? [1.0, 0.72, 0.28] : [1.0, 0.88, 0.44]);
        pushP(Math.cos(a) * s * sp, u * sp + 1.5, Math.sin(a) * s * sp, gc, 2.25 + Math.random() * 0.95, 0.24 + Math.random() * 0.10, 3.8, 0.970, 7, true);
      }
    } else if (st === 3) {
      // ④ 双环星云土星（倾斜双色亮彩光环 + 中心炽热星团）
      const tiltX = (Math.random() - 0.5) * 1.1, tiltZ = (Math.random() - 0.5) * 1.1;
      const cx = Math.cos(tiltX), sx = Math.sin(tiltX), cz = Math.cos(tiltZ), szz = Math.sin(tiltZ);
      for (let ring = 0; ring < 2; ring++) {
        const n = ring === 0 ? 86 : 64;
        const rSp = ring === 0 ? 7.6 : 5.2;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          const sp = rSp + (Math.random() - 0.5) * 0.5;
          let vx = Math.cos(a) * sp, vy = (Math.random() - 0.5) * 0.35, vz = Math.sin(a) * sp;
          const y1 = vy * cx - vz * sx, z1 = vy * sx + vz * cx;
          const x2 = vx * cz - y1 * szz, y2 = vx * szz + y1 * cz;
          pushP(x2, y2, z1, ring === 0 ? c1 : c3, 1.75 + Math.random() * 0.45, 0.25, 1.6, 0.976, 6, ring === 0);
        }
      }
      for (let i = 0; i < 46; i++) {
        const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u);
        const sp = 2.6 + Math.random() * 1.0;
        pushP(Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp, c2, 1.35 + Math.random() * 0.4, 0.24, 1.5, 0.98, 4, true);
      }
    } else if (st === 4) {
      // ⑤ 璀璨双层爱心（外粉红流光心 + 内暖金璀璨心，面向镜头盛开）
      const yaw = World.cam.yaw;
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      for (let layer = 0; layer < 2; layer++) {
        const n = layer === 0 ? 96 : 64;
        const sc = layer === 0 ? 0.40 : 0.26;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          const hx = 16 * Math.pow(Math.sin(a), 3) * sc;
          const hy = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * sc;
          const hz = (Math.random() - 0.5) * 0.6;
          const vx = hx * cy + hz * sy, vz = -hx * sy + hz * cy;
          const hc = layer === 1 ? [1.0, 0.90, 0.58] : (i % 3 === 0 ? [1.0, 0.62, 0.88] : [1.0, 0.28, 0.66]);
          pushP(vx, hy + 0.8, vz, hc, 1.95 + Math.random() * 0.45, 0.26, 1.35, 0.975, 5, true);
        }
      }
    } else {
      // ⑥ 闪耀五角星烟花（面向镜头的锐利流金五角星绽放）
      const yaw = World.cam.yaw;
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const pts = 5, perEdge = 18;
      for (let k = 0; k < pts * 2; k++) {
        const a0 = -Math.PI / 2 + k * Math.PI / pts, a1 = -Math.PI / 2 + (k + 1) * Math.PI / pts;
        const r0 = k % 2 === 0 ? 7.6 : 3.2, r1 = (k + 1) % 2 === 0 ? 7.6 : 3.2;
        for (let j = 0; j < perEdge; j++) {
          const f = j / perEdge;
          const sx = lerp(Math.cos(a0) * r0, Math.cos(a1) * r1, f);
          const sy2 = lerp(Math.sin(a0) * r0, Math.sin(a1) * r1, f);
          const sz = (Math.random() - 0.5) * 0.5;
          const vx = sx * cy + sz * sy, vz = -sx * sy + sz * cy;
          pushP(vx, sy2 + 0.6, vz, k % 2 === 0 ? [1.0, 0.88, 0.38] : c1, 1.80 + Math.random() * 0.45, 0.25, 1.45, 0.976, 5, true);
        }
      }
    }
  },

  launchFirework(style, delay) {
    // 沿当前镜头正前方远景雪山夜空发射烟花（旋转视角也能始终在树后夜空绽放）
    const yaw = World.cam.yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const side = (Math.random() - 0.5) * 22.0;
    const depth = 13.0 + Math.random() * 9.5;
    const tx = fx * depth + rx * side;
    const tz = fz * depth + rz * side;
    const ty = 4.8 + Math.random() * 5.0;
    this.rockets.push({
      x: tx + (Math.random() - 0.5) * 1.4, y: 0.4, z: tz,
      tx, ty, tz, t: -(delay || 0), dur: 0.52 + Math.random() * 0.28,
      style: style == null ? Math.floor(Math.random() * 8) : style,
      color: [1.0, 0.92, 0.64],
    });
  },

  fireworkSalvo() {
    // 张开手掌瞬间齐射 3 发不同款式烟花，紧接着持续轮番绽放
    this.fwPopNext = World.time + 1.0; // 首张照片 / 祝福在第一波烟花绽放时弹出，之后交替轮播
    this.launchFirework(1, 0.00);
    this.launchFirework(6, 0.18);
    this.launchFirework(4, 0.36);
    this.launchFirework(7, 0.55);
    this.launchFirework(2, 0.75);
    this.fwTimer = 1.1;
  },

  update(dt, time) {
    World.fx.length = 0; _fxUsed = 0;
    const tmp = [0, 0, 0];

    for (let i = this.stars.length - 1; i >= 0; i--) {
      const s = this.stars[i];
      s.t += dt;
      const k = s.t / s.dur;
      if (k >= 1) { this.stars.splice(i, 1); continue; }
      const fade = Math.sin(Math.PI * k);
      const n = 80;
      for (let j = 0; j < n; j++) {
        const f = j / n, d = s.speed * s.t - f * s.len;
        if (d < 0) break;
        fxPoint(s.p0[0] + s.dir[0] * d, s.p0[1] + s.dir[1] * d, s.p0[2] + s.dir[2] * d,
          s.color[0], s.color[1], s.color[2], fade * Math.pow(1 - f, 1.5) * 1.35, s.size * (1 - f * 0.72), j === 0 ? 1.2 : 0);
      }
    }

    for (let i = this.comets.length - 1; i >= 0; i--) {
      const c = this.comets[i];
      c.t += dt;
      if (c.t >= c.dur + c.trail * c.gap) { this.comets.splice(i, 1); continue; }
      const head = Math.min(1, c.t / c.dur);
      for (let j = 0; j < c.trail; j++) {
        const tt = c.t - j * c.gap;
        if (tt < 0) break;
        const f = j / c.trail;
        c.path(Math.min(1, tt / c.dur), tmp);
        const a = (j === 0 ? 1 : (1 - f) * (1 - f) * 0.85) * (c.fadeOut ? 1 - smooth(0.75, 1, head) : 1);
        fxPoint(tmp[0], tmp[1], tmp[2], c.color[0], c.color[1], c.color[2], a, c.size * (j === 0 ? 1.25 : 1 - f * 0.75), j === 0 ? 1 : 0);
      }
      if (c.t < c.dur && Math.random() < 0.75) {      // 沿途洒落的细腻星屑
        c.path(head, tmp);
        this.bursts.push({
          p: [tmp[0] + (Math.random() - 0.5) * 0.18, tmp[1] + (Math.random() - 0.5) * 0.18, tmp[2] + (Math.random() - 0.5) * 0.18],
          v: [(Math.random() - 0.5) * 0.65, -0.18 - Math.random() * 0.42, (Math.random() - 0.5) * 0.65],
          t: 0, life: 0.65 + Math.random() * 0.55, c: c.color, s: 0.065 + Math.random() * 0.075, g: 0.55,
        });
      }
    }

    // 张开手掌 / 星海散开期间：夜空持续燃放多款烟花秀
    if (!Intro.active && World.scatterTarget > 0.5) {
      this.fwTimer -= dt;
      if (this.fwTimer <= 0) {
        this.launchFirework();
        if (Math.random() < 0.6) this.launchFirework(null, 0.15 + Math.random() * 0.2);
        if (Math.random() < 0.25) this.launchFirework(null, 0.4 + Math.random() * 0.2);
        this.fwTimer = 0.55 + Math.random() * 0.5;
      }
    }

    // 烟花升空拖尾 → 抵达高空绽放
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const rk = this.rockets[i];
      rk.t += dt;
      if (rk.t < 0) continue;
      const f = clamp(rk.t / rk.dur, 0, 1);
      const e = 1 - Math.pow(1 - f, 2);
      const cx = lerp(rk.x, rk.tx, f), cy = lerp(rk.y, rk.ty, e), cz = lerp(rk.z, rk.tz, f);
      for (let j = 0; j < 14; j++) {
        const ff = Math.max(0, f - j * 0.025);
        const ee = 1 - Math.pow(1 - ff, 2);
        const a = (1 - j / 14);
        fxPoint(lerp(rk.x, rk.tx, ff), lerp(rk.y, rk.ty, ee), lerp(rk.z, rk.tz, ff),
          rk.color[0], rk.color[1], rk.color[2], a * a * 0.95, 0.22 * (1 - j / 18), j === 0 ? 1.1 : 0);
      }
      // 升空时撒落的金色火花
      if (Math.random() < 0.8) this.bursts.push({ p: [cx, cy, cz], v: [(Math.random() - 0.5) * 0.8, -0.5 - Math.random(), (Math.random() - 0.5) * 0.8], t: 0, life: 0.4 + Math.random() * 0.4, c: [1.0, 0.75, 0.35], s: 0.09, g: 1.5 });
      if (f >= 1) {
        this.explodeFirework([rk.tx, rk.ty, rk.tz], rk.style);
        this.rockets.splice(i, 1);
      }
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.t += dt;
      if (b.t >= b.life) {
        // 二次爆裂：主星寿命结束时炸成一簇彩色小火花
        if (b.split && this.bursts.length < 9000) {
          const col = [[1, 0.3, 0.5], [0.4, 0.9, 1], [1, 0.9, 0.4], [0.6, 1, 0.5], [0.8, 0.5, 1]][Math.floor(Math.random() * 5)];
          for (let k = 0; k < 14; k++) {
            const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u), sp = 1.8 + Math.random() * 1.2;
            this.bursts.push({ p: [b.p[0], b.p[1], b.p[2]], v: [Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp], t: 0, life: 0.7 + Math.random() * 0.4, c: col, s: 0.2, g: 1.6, drag: 0.97, flare: 0.8, tr: [], trMax: 3, strobe: true });
          }
        }
        this.bursts.splice(i, 1); continue;
      }
      // 闪烁亮片：沿途掉落细碎白金火花
      if (b.glit && b.t > b.life * 0.35 && Math.random() < 0.18 && this.bursts.length < 9000) {
        this.bursts.push({ p: [b.p[0], b.p[1], b.p[2]], v: [(Math.random() - 0.5) * 0.4, -0.3 - Math.random() * 0.5, (Math.random() - 0.5) * 0.4], t: 0, life: 0.35 + Math.random() * 0.35, c: [1.0, 0.95, 0.8], s: 0.08, g: 0.8, flare: 0.6 });
      }
      if (b.tr) {
        b.tr.unshift([b.p[0], b.p[1], b.p[2]]);
        if (b.tr.length > b.trMax) b.tr.pop();
      }
      const dg = b.drag ? Math.pow(b.drag, dt * 60) : 1;
      b.v[0] *= dg; b.v[1] = b.v[1] * dg - b.g * dt; b.v[2] *= dg;
      b.p[0] += b.v[0] * dt; b.p[1] += b.v[1] * dt; b.p[2] += b.v[2] * dt;
      if (b.p[1] < 0.02) { b.p[1] = 0.02; b.v[1] *= -0.35; b.v[0] *= 0.6; b.v[2] *= 0.6; }
      const k = 1 - b.t / b.life;
      const strobe = b.strobe && k < 0.45 ? (0.45 + 0.55 * Math.sin(time * 28 + i * 3.1)) : 1;
      const tw = (b.flare ? (0.76 + 0.24 * Math.sin(time * 18 + i)) : 1) * strobe;
      fxPoint(b.p[0], b.p[1], b.p[2], b.c[0], b.c[1], b.c[2], k * k * tw, b.s * (0.45 + 0.55 * k), b.flare ? b.flare * k : 0);
      if (b.tr) {
        const tn = b.tr.length;
        for (let j = 0; j < tn; j++) {
          const tf = 1 - (j + 1) / (tn + 1);
          const tp = b.tr[j];
          fxPoint(tp[0], tp[1], tp[2], b.c[0], b.c[1], b.c[2], k * k * tf * tf * 0.72, b.s * (0.35 + 0.45 * k) * tf, 0);
        }
      }
    }

    // 扩散光环
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const R = this.rings[i];
      R.t += dt;
      const k = R.t / R.life;
      if (k >= 1) { this.rings.splice(i, 1); continue; }
      const rad = lerp(R.r0, R.r1, easeOut(k)), al = (1 - k) * (1 - k) * 1.1;
      for (let j = 0; j < R.n; j++) {
        const a = j / R.n * TAU + k * 0.6;
        fxPoint(Math.cos(a) * rad, R.y, Math.sin(a) * rad, R.c[0], R.c[1], R.c[2], al * (0.6 + 0.4 * Math.sin(j * 7.3)), R.s, 0);
      }
    }

    // 生长前沿旋转光环（双色交错的星屑环，随树长高逐层收窄）
    const H = this.halo;
    if (H.a > 0.01) {
      H.spin += dt * 2.4;
      const n = 150;
      for (let j = 0; j < n; j++) {
        const f = j / n, a = f * TAU + H.spin;
        const wob = 1 + 0.06 * Math.sin(f * TAU * 5 + time * 3);
        const gold = j % 2 === 0;
        const tail = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(f * TAU * 2 - H.spin * 1.5), 2);
        fxPoint(Math.cos(a) * H.r * wob, H.y + 0.05 * Math.sin(f * TAU * 3 + time * 2), Math.sin(a) * H.r * wob,
          gold ? 1.0 : 0.6, gold ? 0.88 : 0.9, gold ? 0.55 : 1.0, H.a * tail * 0.9, 0.06 + 0.05 * tail, 0);
      }
    }

    // 树顶细锐星芒（随星光亮度联动，克制不糊边）
    if (World.starAlpha > 0.01) {
      const sp = World.starPos, g = World.starAlpha * CFG.starGlow * CFG.starlight;
      const fl = 0.88 + 0.12 * Math.sin(time * 3.1);
      fxPoint(sp[0], sp[1], sp[2], 1.0, 0.94, 0.76, 0.15 * g * fl, 0.48 * World.starScale, 1.25);
      fxPoint(sp[0], sp[1], sp[2], 1.0, 0.90, 0.65, 0.09 * g, 0.20 * World.starScale, 0.95);
    }
  },
};

// ---- 开场动画（15.6 秒：电影级多机位分镜紧跟双股细粒子光束——林梢仰拍 → 侧向掠月跟拍 → 高空俯冲越林 → 贴地冰面追拍 → 环绕近景交叉织树 → 拉远顶星绽放）----
const INTRO_DUR = 15.6;
const BEAM_DUR = 13.6;
const LAND_U = 0.50;   // 0..0.50 (0~6.80s) 树林雪地多机位滑降；0.50..1.0 (6.80~13.6s) 贴合树形外轮廓交叉织树

// 滑降主样条：远岸雪松林上空极光处 → 掠过松林与满月天幕 → 俯冲贴近雪岸冰湖 → 落入中心点位 [0, 0.14, 0]
const GLIDE_PTS = [
  [-24.0, 10.5, -34.0],
  [-15.0,  6.8, -22.0],
  [ -6.8,  1.25, -8.5],
  [  0.0,  0.14,  0.0],
];
function glideProgress(f) {
  const c = clamp(f, 0, 1);
  return lerp(c, easeIO(c), 0.35);
}
function cubicGlide(t, out) {
  const u = clamp(t, 0, 1), iv = 1 - u;
  const b0 = iv * iv * iv, b1 = 3 * iv * iv * u, b2 = 3 * iv * u * u, b3 = u * u * u;
  for (let j = 0; j < 3; j++) {
    out[j] = b0 * GLIDE_PTS[0][j] + b1 * GLIDE_PTS[1][j] + b2 * GLIDE_PTS[2][j] + b3 * GLIDE_PTS[3][j];
  }
  return out;
}

// 连续双股细光束轨迹（side = +1 流金 / -1 冰蓝）：前半段双螺旋紧密交叉滑降，后半段零停顿无缝衔接、严格按圣诞树外围轮廓反向交叉上升
function pairedBeamPath(side) {
  const c0 = [0, 0, 0], c1 = [0, 0, 0];
  return (u, out) => {
    if (u <= LAND_U) {
      const f = clamp(u / LAND_U, 0, 1);
      const e = glideProgress(f);
      cubicGlide(e, c0);
      cubicGlide(Math.min(1, e + 0.01), c1);
      // 切线与局部正交基（绕飞行路径做纤细紧致的双螺旋交叉旋转）
      let tx = c1[0] - c0[0], ty = c1[1] - c0[1], tz = c1[2] - c0[2];
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      let rx = -tz, ry = 0, rz = tx;
      const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
      const ux = ty * rz - tz * ry, uy = tz * rx - tx * rz, uz = tx * ry - ty * rx;
      // 双螺旋交叉半径（落点收拢至 0.16 无缝衔接到树干）
      const braidR = lerp(0.38, 0.16, smooth(0.68, 1.0, f));
      const ang = f * TAU * 7.5 + (side > 0 ? 0 : Math.PI);
      const ca = Math.cos(ang) * braidR, sa = Math.sin(ang) * braidR;
      out[0] = c0[0] + rx * ca + ux * sa;
      out[1] = Math.max(0.08, c0[1] + ry * ca + uy * sa);
      out[2] = c0[2] + rz * ca + uz * sa;
    } else {
      // 后半段：落点直接起升，两条细光束反向旋转（+1 顺时针 / -1 逆时针），幅度严格贴合圣诞树外围轮廓
      const s = clamp((u - LAND_U) / (1 - LAND_U), 0, 1);
      const y = lerp(0.14, STAR_POS[1], s);
      let rad;
      if (y <= TREE.baseY) {
        const tf = smooth(0.14, TREE.baseY, y);
        rad = lerp(0.16, TREE.R * 1.04, tf);
      } else {
        const uTree = clamp(1 - (y - TREE.baseY) / (TREE.H - TREE.baseY), 0, 1);
        rad = TREE.R * Math.pow(uTree, 0.86) * 1.04;
      }
      const turns = 6.5;
      const baseAng = side > 0 ? 0 : Math.PI;
      const ang = baseAng + side * s * TAU * turns;
      out[0] = Math.cos(ang) * rad;
      out[1] = y;
      out[2] = Math.sin(ang) * rad;
    }
  };
}

// 电影级多角度光束跟拍分镜（参照实拍多机位剪辑节奏）
const _camBeam = [0, 0, 0];
function introCamera(k, outPos, outTgt) {
  const t = k * INTRO_DUR;
  const landT = BEAM_DUR * LAND_U; // 6.80s
  // 与光束发射时间 0.05s 对齐的当前双光束中心位置
  const beamU = clamp((t - 0.05) / BEAM_DUR, 0, 1);
  if (beamU <= LAND_U) {
    cubicGlide(glideProgress(beamU / LAND_U), _camBeam);
  } else {
    const s = clamp((beamU - LAND_U) / (1 - LAND_U), 0, 1);
    _camBeam[0] = 0; _camBeam[1] = lerp(0.14, STAR_POS[1], s); _camBeam[2] = 0;
  }

  if (t < 1.85) {
    // 机位 1（0~1.85s）：雪松林低机位仰拍 —— 双股细光束自雪松林与极光夜空交错启程
    const s = clamp(t / 1.85, 0, 1);
    outPos[0] = lerp(-26.5, -22.5, s);
    outPos[1] = lerp(2.3, 3.1, s);
    outPos[2] = lerp(-24.0, -21.2, s);
    outTgt[0] = _camBeam[0] + 1.4;
    outTgt[1] = _camBeam[1] - 0.25;
    outTgt[2] = _camBeam[2] + 1.0;
  } else if (t < 3.45) {
    // 机位 2（1.85~3.45s）：侧向跟拍横移 —— 平行紧贴双光束，背景掠过满月、极光与远岸松林
    const s = clamp((t - 1.85) / 1.60, 0, 1);
    outPos[0] = _camBeam[0] - lerp(7.2, 6.2, s);
    outPos[1] = Math.max(1.8, _camBeam[1] - lerp(1.35, 0.85, s));
    outPos[2] = _camBeam[2] + lerp(7.8, 6.6, s);
    outTgt[0] = _camBeam[0] + 1.1;
    outTgt[1] = _camBeam[1] - 0.15;
    outTgt[2] = _camBeam[2] + 0.9;
  } else if (t < 4.85) {
    // 机位 3（3.45~4.85s）：高空俯冲跟拍 —— 从雪松林梢上方凌空追随双光束俯冲向镜面冰湖
    const s = clamp((t - 3.45) / 1.40, 0, 1);
    outPos[0] = _camBeam[0] - lerp(3.4, 4.4, s);
    outPos[1] = _camBeam[1] + lerp(4.5, 3.3, s);
    outPos[2] = _camBeam[2] - lerp(5.4, 4.4, s);
    outTgt[0] = _camBeam[0] + 1.6;
    outTgt[1] = Math.max(0.4, _camBeam[1] - 0.85);
    outTgt[2] = _camBeam[2] + 2.0;
  } else if (t < landT) {
    // 机位 4（4.85~6.80s）：贴地冰面疾驰追拍 —— 低贴冰湖侧前方迎拍双光束滑入落点并无缝衔接织树
    const s = clamp((t - 4.85) / (landT - 4.85), 0, 1);
    const e = easeIO(s);
    outPos[0] = lerp(-1.2, 4.2, e);
    outPos[1] = lerp(1.05, 1.55, e);
    outPos[2] = lerp(-0.6, 5.2, e);
    const blendC = smooth(0.58, 1.0, s);
    outTgt[0] = lerp(_camBeam[0], 0.0, blendC);
    outTgt[1] = lerp(Math.max(0.35, _camBeam[1]), 0.60, blendC);
    outTgt[2] = lerp(_camBeam[2], 0.0, blendC);
  } else if (t < 10.60) {
    // 机位 5（6.80~10.60s）：贴近环绕仰拍织树 —— 紧跟双光束按树廓反向交叉攀升，松枝自底向上盛开
    const s = clamp((t - landT) / (10.60 - landT), 0, 1);
    const e = easeIO(s);
    const yaw = lerp(0.679, -0.36, e);
    const dist = lerp(6.68, 7.65, e);
    const camY = lerp(1.55, 2.65, e);
    const tgtY = lerp(0.60, 2.95, e);
    outTgt[0] = 0; outTgt[1] = tgtY; outTgt[2] = 0;
    outPos[0] = Math.sin(yaw) * dist;
    outPos[1] = camY;
    outPos[2] = Math.cos(yaw) * dist;
  } else {
    // 机位 6（10.60~15.60s）：宏大拉远全景 —— 双光束合拢点亮树顶星，优雅定格极光冰湖全景
    const s = clamp((t - 10.60) / (INTRO_DUR - 10.60), 0, 1);
    const e = easeIO(s);
    const yaw = lerp(-0.36, 0.36, e);
    const dist = lerp(7.65, 9.6, easeOut(s));
    const endCamY = 2.40 + 9.6 * Math.sin(0.05);
    const camY = lerp(2.65, endCamY, e);
    const tgtY = lerp(2.95, 2.40, e);
    const hDist = Math.sqrt(Math.max(0.01, dist * dist - (camY - tgtY) * (camY - tgtY)));
    outTgt[0] = 0; outTgt[1] = tgtY; outTgt[2] = 0;
    outPos[0] = Math.sin(yaw) * hDist;
    outPos[1] = camY;
    outPos[2] = Math.cos(yaw) * hDist;
  }
}

const Intro = {
  active: false, t: 0, fired: {}, onEnd: null, skipping: false,
  start(onEnd) {
    this.active = true; this.t = 0; this.fired = {}; this.skipping = false; this.onEnd = onEnd || null;
    Music.stop(); Music.stopCustom(); Music.stopLocal();
    // 开场阶段去掉所有合成音效，直接播放目录里的《叮叮当》
    if (CFG.music !== 'off') Music.playLocal(0, { rate: 1.0, loop: true, rotate: false });
    World.cam.free = true;
    World.w[0] = 1; World.w[1] = World.w[2] = World.w[3] = 0;
    World.wSpiral = 0; World.wCloud = 0; World.morph = 0; World.scatter = 0; World.scatterTarget = 0;
    World.reveal = 1.06; World.grow = 0; World.spin = 0; World.env = 0.88; World.props = 0;
    World.starAlpha = 0; World.starScale = 0.55; World.flash = 0; World.fade = 0;
    Morph.t = 1; Morph.from = [1, 0, 0, 0]; Morph.to = [1, 0, 0, 0]; Morph.spFrom = 0; Morph.spTo = 0;
    FX.clear();
    document.body.classList.add('intro');
    introCamera(0, World.cam.pos, World.cam.target);
  },
  once(key, at, fn) { if (!this.skipping && !this.fired[key] && this.t >= at) { this.fired[key] = 1; fn(); } },
  skip() { if (this.active) { this.skipping = true; this.t = Math.max(this.t, INTRO_DUR - 0.02); } },
  update(dt) {
    if (!this.active) return;
    this.t += dt;
    const t = this.t, k = clamp(t / INTRO_DUR, 0, 1);
    const landT = BEAM_DUR * LAND_U;
    introCamera(k, World.cam.pos, World.cam.target);
    World.fade = smooth(0.0, 1.3, t);
    World.env = lerp(0.88, 1.0, smooth(0.0, 10.0, t));

    // ⓪ 开场：雪松林间数道光束腾空划过夜空（参考视频开头的“信号弹”光束），引出主光束
    this.once('flare1', 0.25, () => FX.shootingStar({ big: true, color: [0.75, 0.88, 1.0] }));
    this.once('flare2', 0.70, () => FX.shootingStar({ big: true, color: [1.0, 0.9, 0.62] }));
    this.once('flare3', 1.20, () => FX.shootingStar({ color: [0.8, 0.75, 1.0] }));

    // ① 0.05s 发射两条纤细锐利的交叉旋转粒子光束（开场已去掉所有合成音效，纯享《叮叮当》）
    this.once('beams', 0.05, () => {
      FX.comet(pairedBeamPath(1), BEAM_DUR, { size: 0.23, color: [1.0, 0.90, 0.56], trail: 155, gap: 0.0052, fadeOut: true });
      FX.comet(pairedBeamPath(-1), BEAM_DUR, { size: 0.21, color: [0.52, 0.92, 1.0], trail: 155, gap: 0.0052, fadeOut: true });
    });

    // ② 到达中心落点（~6.80s）：激起细腻星尘涟漪，开始交叉织树（此时继续播放《叮叮当》直到圣诞树完全生成）
    this.once('land', landT, () => {
      FX.burst([0, 0.16, 0], 70, 3.2, [0.72, 0.94, 1.0], 1.4, 0.095, 0.7);
      FX.burst([0, 0.18, 0], 50, 2.4, [1.0, 0.88, 0.52], 1.2, 0.085, 0.5);
      FX.ring(0.05, 0.2, TREE.R * 2.6, 1.8, [0.72, 0.94, 1.0], 200, 0.075);
      FX.ring(0.05, 0.1, TREE.R * 1.8, 1.4, [1.0, 0.88, 0.55], 160, 0.065);
      World.flash = Math.max(World.flash, 0.08);
    });

    // ③' 生长前沿光环：落点时在冰面上铺开，随圣诞树长高沿树廓螺旋上升、逐渐收窄
    if (t >= landT - 0.3 && t < BEAM_DUR + 0.6) {
      const s = clamp((t - landT) / (BEAM_DUR - landT), 0, 1);
      const y = lerp(0.06, STAR_POS[1] - 0.2, s);
      const u = clamp(1 - (y - TREE.baseY) / (TREE.H - TREE.baseY), 0, 1);
      FX.halo.y = y;
      FX.halo.r = Math.max(0.15, TREE.R * Math.pow(u, 0.86) * 1.35 + 0.25 * (1 - s));
      FX.halo.a = smooth(landT - 0.3, landT + 0.3, t) * (1 - smooth(BEAM_DUR - 0.4, BEAM_DUR + 0.4, t));
    } else FX.halo.a = 0;

    // ③ 圣诞树生长高度严格紧跟双光束上升高度（自底向上同步成型）
    if (t < landT) {
      World.grow = 0;
      World.props = 0;
    } else {
      const s = clamp((t - landT) / (BEAM_DUR - landT), 0, 1);
      World.grow = clamp(s, 0, 1);
      World.props = smooth(0.08, 0.96, s);
    }

    // ④ 两道细光束在树顶星交汇，圣诞树完全生成并点亮顶星 → 切换为《圣诞氛围》1.2 倍速，播完无缝衔接入目录三首歌轮播
    World.starAlpha = smooth(BEAM_DUR - 0.55, BEAM_DUR + 0.35, t);
    World.starScale = lerp(0.50, 1.0, easeBack(smooth(BEAM_DUR - 0.55, BEAM_DUR + 0.55, t)));

    this.once('ignite', BEAM_DUR, () => {
      World.flash = 0.16;
      FX.burst(STAR_POS, 95, 3.4, [1.0, 0.93, 0.70], 1.6, 0.105, 1.0);
      FX.burst(STAR_POS, 55, 2.4, [0.65, 0.94, 1.0], 1.4, 0.085, 0.7);
      FX.ring(0.05, TREE.R * 0.6, TREE.R * 3.2, 2.2, [1.0, 0.93, 0.70], 220, 0.07);
      if (CFG.music !== 'off') Music.playLocal(1, { rate: 1.2, loop: false, rotate: true });
    });
    this.once('ui', 14.2, () => { document.body.classList.remove('intro'); });

    if (t >= INTRO_DUR) {
      this.active = false;
      World.cam.free = false;
      World.cam.yaw = 0.36; World.cam.pitch = 0.05; World.cam.dist = 9.6;
      World.cam.target[0] = 0; World.cam.target[1] = 2.40; World.cam.target[2] = 0;
      World.reveal = 1.06; World.starAlpha = 1; World.starScale = 1; World.morph = 0;
      World.w[0] = 1; World.w[1] = World.w[2] = World.w[3] = 0;
      World.wSpiral = 0; World.wCloud = 0; World.grow = 1; World.spin = 0; World.env = 1; World.props = 1;
      FX.clear();
      Morph.t = 1; Morph.from = [1, 0, 0, 0]; Morph.to = [1, 0, 0, 0]; Morph.spFrom = 0; Morph.spTo = 0;
      document.body.classList.remove('intro');
      // 若是中途跳过开场（未触发 ignite），直接进入目录三首歌原速轮播
      if (this.skipping && CFG.music !== 'off') Music.applyMode();
      if (this.onEnd) this.onEnd();
    }
  },
};

// 跳过开场：直接进入主页面并开始三首歌轮播
function finishIntroNow() {
  if (!Intro.active) return;
  Intro.skipping = true;
  Intro.t = INTRO_DUR;
  Intro.update(0.0001);
}






