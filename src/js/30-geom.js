// ============================================================================
// 30-geom.js  造型与场景几何生成
// ============================================================================
const TREE = { H: 4.65, R: 1.74, tiers: 12, lobes: 11, baseY: 0.78 };
const STAR_POS = [0, TREE.H + 0.28, 0];

// 圣诞树表面半径：u=0 树顶 → 1 树底，饱满丰盈的层叠裙摆（层间无空洞）
function treeRadius(u) {
  const t = clamp(u, 0, 0.9999) * TREE.tiers;
  const ti = Math.floor(t), tf = t - ti;
  const Rc = TREE.R * Math.pow(u, 0.86);
  return Rc * (0.62 + 0.38 * Math.pow(tf, 0.70));
}
function treeSurface(u, ang, out, scale) {
  const r = treeRadius(u) * (1 + 0.07 * Math.sin(ang * TREE.lobes + Math.floor(u * TREE.tiers) * 2.1)) * (scale || 1);
  out[0] = Math.cos(ang) * r; out[1] = TREE.baseY + (TREE.H - TREE.baseY) * (1 - u); out[2] = Math.sin(ang) * r;
  return out;
}

// ---- 圣诞树：高精丰盈下垂枝条 + 二级细枝 + 木质树干 ----
const TREE_INFO = { tier: 0, shade: 1, tip: 0, ring: 0 };
const TREE_BRANCHES = (() => {
  const rnd = mulberry32(90210);
  const list = [];
  const spanH = TREE.H - TREE.baseY;
  for (let ti = 0; ti < TREE.tiers; ti++) {
    const nb = 12 + ti * 5;                       // 更密更饱满的枝条分布
    const uBot = Math.min(0.999, (ti + 1) / TREE.tiers);
    const yTop = TREE.baseY + spanH * (1 - ti / TREE.tiers), h = spanH / TREE.tiers;
    const rBot = treeRadius(uBot);
    const off = rnd() * TAU;
    for (let bi = 0; bi < nb; bi++) {
      const a0 = off + (bi / nb) * TAU + (rnd() - 0.5) * 0.16;
      const L = rBot * (0.90 + 0.16 * rnd());
      const twigs = [];
      const nt = 3 + Math.floor(rnd() * 3);
      for (let k = 0; k < nt; k++) {
        twigs.push({
          s: 0.18 + 0.72 * (k + rnd() * 0.6) / nt,
          side: rnd() < 0.5 ? -1 : 1,
          ang: 0.50 + 0.55 * rnd(),
          len: (0.16 + 0.18 * rnd()) * L,
        });
      }
      list.push({ ti, a0, L, droop: 0.58 + 0.36 * rnd(), yTop, h, twigs, shade: 0.80 + 0.42 * rnd() });
    }
  }
  let total = 0;
  for (const b of list) { b.w = b.L * (1 + b.twigs.length * 0.34); total += b.w; }
  for (const b of list) b.w /= total;
  return list;
})();
function pickBranch(rnd) {
  let x = rnd();
  for (const b of TREE_BRANCHES) { x -= b.w; if (x <= 0) return b; }
  return TREE_BRANCHES[TREE_BRANCHES.length - 1];
}
function branchPoint(b, s, out) {
  const r = b.L * Math.pow(s, 0.92);
  out[0] = Math.cos(b.a0) * r;
  out[1] = b.yTop - b.h * (0.10 + b.droop * Math.pow(s, 1.35));
  out[2] = Math.sin(b.a0) * r;
  return out;
}
function twigPoint(b, tw, s2, out) {
  branchPoint(b, tw.s, out);
  const a = Math.atan2(out[2], out[0]) + tw.side * tw.ang * (0.35 + 0.65 * s2);
  const r = Math.hypot(out[0], out[2]) + tw.len * s2 * Math.cos(tw.ang * 0.55);
  out[0] = Math.cos(a) * r; out[2] = Math.sin(a) * r;
  out[1] -= tw.len * s2 * 0.42;
  return out;
}

function genTreePointOld(rnd, kind, out) {
  let u, ang, r;
  if (kind === 3) {                       // 枝头积雪：集中在每一层的下缘
    const ti = Math.floor(rnd() * TREE.tiers);
    u = (ti + 0.80 + 0.20 * rnd()) / TREE.tiers;
    ang = rnd() * TAU;
    r = treeRadius(u) * (1 + 0.09 * Math.sin(ang * TREE.lobes + ti * 2.1)) * (1.0 + 0.08 * rnd());
  } else if (kind === 4) {                // 灯串：螺旋 + 层间光环
    if (rnd() < 0.58) {
      u = 0.05 + 0.92 * rnd();
      ang = u * TAU * 5.5 + (rnd() - 0.5) * 0.06;
      r = treeRadius(u) * 1.02 + 0.05;
    } else {
      const ti = Math.floor(rnd() * TREE.tiers);
      u = (ti + 0.965) / TREE.tiers;
      ang = rnd() * TAU;
      r = treeRadius(u) * 1.03 + 0.035;
    }
  } else {
    u = Math.pow(rnd(), 0.86);
    ang = rnd() * TAU;
    const ti = Math.floor(u * TREE.tiers);
    r = treeRadius(u) * (1 + 0.09 * Math.sin(ang * TREE.lobes + ti * 2.1));
    if (kind === 0) r *= 0.84 + 0.28 * rnd();
    else if (kind === 1) r *= 0.94 + 0.38 * rnd();
    else r *= 1.0 + 0.10 * rnd();
  }
  out[0] = Math.cos(ang) * r;
  out[1] = TREE.H * (1 - u) + (rnd() - 0.5) * 0.03;
  out[2] = Math.sin(ang) * r;
  return out;
}

function genDiscPoint(rnd, out) {
  // 开场用的倾斜螺旋星系盘
  const arms = 3;
  let rad = Math.pow(rnd(), 0.62) * 3.5;
  let x, y, z;
  if (rnd() < 0.13) {                    // 核球
    const r2 = Math.pow(rnd(), 2) * 0.75, a2 = rnd() * TAU;
    x = Math.cos(a2) * r2; z = Math.sin(a2) * r2; y = (rnd() - 0.5) * 0.55;
  } else {
    const arm = Math.floor(rnd() * arms);
    const spread = (rnd() - 0.5) * 0.62 * (1 - rad / 4.4) + (rnd() - 0.5) * 0.22;
    const ang = arm * TAU / arms + rad * 1.55 + spread;
    x = Math.cos(ang) * rad; z = Math.sin(ang) * rad;
    y = (rnd() - 0.5) * 0.26 * (1.25 - rad / 3.5);
  }
  const tilt = 0.44, c = Math.cos(tilt), s = Math.sin(tilt);
  out[0] = x; out[1] = 1.72 + (y * c - z * s); out[2] = y * s + z * c;
  return out;
}

// 星光云造型：螺旋线条图案（参考视频里的螺旋光带）
function genTreePoint(rnd, kind, out) {
  TREE_INFO.tier = 0; TREE_INFO.shade = 1; TREE_INFO.tip = 0;
  if (kind === 5) {                       // 清晰扎实的木质树干（从冰面根部微扩向上伸入树冠内部）
    const totalH = TREE.baseY + 0.72;
    const h = rnd() * totalH;
    const f = h / totalH;
    // 根部略粗、向上自然收细，表面粒子更密集更有质感
    const baseR = lerp(0.24, 0.11, Math.pow(f, 0.75));
    const rad = baseR * (0.55 + 0.45 * Math.sqrt(rnd()));
    const a = rnd() * TAU;
    out[0] = Math.cos(a) * rad; out[1] = h; out[2] = Math.sin(a) * rad;
    return out;
  }
  if (kind === 4) {                       // 四层错落环绕螺旋光圈：每层独立色彩编号 TREE_INFO.ring (0..3)
    const layer = rnd();
    const u = 0.03 + 0.95 * rnd();
    let ang, r;
    if (layer < 0.36) {                   // 第 1 层（最内层）：紧贴枝梢的流金主螺旋
      TREE_INFO.ring = 0;
      ang = u * TAU * 6.5 + (rnd() - 0.5) * 0.03;
      r = (TREE.R * Math.pow(u, 0.88)) * 1.03 + 0.05;
    } else if (layer < 0.64) {            // 第 2 层：冰川青蓝错相螺旋
      TREE_INFO.ring = 1;
      ang = u * TAU * 5.6 + Math.PI * 0.65 + (rnd() - 0.5) * 0.04;
      r = (TREE.R * Math.pow(u, 0.88)) * 1.12 + 0.09;
    } else if (layer < 0.84) {            // 第 3 层：樱粉/玫红宽幅螺旋
      TREE_INFO.ring = 2;
      ang = u * TAU * 4.6 + Math.PI * 1.3 + (rnd() - 0.5) * 0.05;
      r = (TREE.R * Math.pow(u, 0.88)) * 1.22 + 0.13;
    } else {                              // 第 4 层（最外层）：极光翠绿/紫罗兰星环
      TREE_INFO.ring = 3;
      ang = u * TAU * 3.8 + Math.PI * 1.9 + (rnd() - 0.5) * 0.07;
      r = (TREE.R * Math.pow(u, 0.88)) * 1.33 + 0.18;
    }
    out[0] = Math.cos(ang) * r; out[1] = TREE.baseY + (TREE.H - TREE.baseY) * (1 - u); out[2] = Math.sin(ang) * r;
    return out;
  }
  if (kind === 1) {                       // 树外三层环绕光粒子云：每层独立色彩编号 TREE_INFO.ring (0..2)
    const u = Math.pow(rnd(), 0.82);
    const ang = rnd() * TAU;
    const shell = rnd();
    let mult;
    if (shell < 0.40) { TREE_INFO.ring = 0; mult = 1.06 + 0.09 * rnd(); }
    else if (shell < 0.75) { TREE_INFO.ring = 1; mult = 1.17 + 0.12 * rnd(); }
    else { TREE_INFO.ring = 2; mult = 1.30 + 0.18 * rnd(); }
    const r = (TREE.R * Math.pow(u, 0.88) + 0.06) * mult;
    out[0] = Math.cos(ang) * r;
    out[1] = TREE.baseY + (TREE.H - TREE.baseY) * (1 - u) + (rnd() - 0.5) * 0.14;
    out[2] = Math.sin(ang) * r;
    return out;
  }
  const b = pickBranch(rnd);
  TREE_INFO.tier = b.ti; TREE_INFO.shade = b.shade;
  if (kind === 0 && rnd() < 0.26) {       // 更充实的树心鲜绿填充：树身丰盈饱满无空洞
    const r = b.L * (0.04 + 0.42 * rnd());
    const a = b.a0 + (rnd() - 0.5) * 1.4;
    out[0] = Math.cos(a) * r; out[1] = b.yTop - b.h * (0.05 + 0.95 * rnd()); out[2] = Math.sin(a) * r;
    TREE_INFO.shade *= 0.64;
    return out;
  }
  let s;
  if (kind === 2) { s = 0.55 + 0.45 * rnd(); TREE_INFO.tip = 1; }     // 彩色闪烁灯珠：遍布枝叶表层与梢端
  else if (kind === 3) s = 0.68 + 0.32 * rnd();                       // 枝梢轻雪：只点缀最外沿，不盖住鲜绿
  else s = Math.pow(rnd(), 0.72);
  let tw = null, s2 = 0;
  if (kind !== 2 && b.twigs.length && rnd() < 0.48) {
    tw = b.twigs[Math.floor(rnd() * b.twigs.length)];
    s2 = Math.pow(rnd(), 0.8);
  }
  if (tw) twigPoint(b, tw, s2, out); else branchPoint(b, s, out);
  const sc = kind === 0 ? 0.056 : kind === 3 ? 0.022 : 0.020;
  out[0] += (rnd() - 0.5) * 2 * sc;
  out[2] += (rnd() - 0.5) * 2 * sc;
  out[1] += (rnd() - 0.5) * 2 * sc * 0.65 + (kind === 3 ? 0.015 : 0) - (kind === 0 && rnd() < 0.48 ? 0.02 + 0.11 * rnd() : 0);
  TREE_INFO.tip = Math.max(TREE_INFO.tip, s);
  return out;
}

// 星光云造型：真 3D 倾斜宇宙银河星云（明亮星核 + 4 条对数旋臂 + 立体外围星尘云团）
function genGalaxyPoint(rnd, out) {
  const q = rnd();
  let x = 0, y = 0, z = 0;
  if (q < 0.16) {
    // 璀璨椭圆星系核心
    const u = rnd() * 2 - 1, a = rnd() * TAU, s = Math.sqrt(1 - u * u);
    const r = Math.pow(rnd(), 1.8) * 0.95;
    x = Math.cos(a) * s * r;
    y = u * r * 0.42;
    z = Math.sin(a) * s * r;
  } else if (q < 0.80) {
    // 4 条柔美立体对数旋臂（中心密、外缘羽化飘散）
    const arms = 4;
    const arm = Math.floor(rnd() * arms);
    const rad = 0.25 + Math.pow(rnd(), 0.72) * 3.15;
    const wind = rad * 1.48;
    const spread = (rnd() - 0.5) * (0.28 + rad * 0.24) + (rnd() - 0.5) * 0.18;
    const ang = (arm / arms) * TAU + wind + spread;
    const thick = (0.36 * Math.exp(-rad * 0.55) + 0.08) * (rnd() - 0.5) * 2.0;
    x = Math.cos(ang) * rad;
    y = thick;
    z = Math.sin(ang) * rad;
  } else {
    // 外围 3D 梦幻星光云雾晕（环绕星系自由漂浮）
    const u = rnd() * 2 - 1, a = rnd() * TAU, s = Math.sqrt(1 - u * u);
    const r = 1.2 + Math.pow(rnd(), 0.6) * 2.9;
    x = Math.cos(a) * s * r * 1.12;
    y = u * r * 0.52;
    z = Math.sin(a) * s * r * 1.05;
  }
  // 优雅 3D 倾角（俯仰 32° + 侧倾 -14°），彻底告别平面棒棒糖感
  const tx = 0.56, cx = Math.cos(tx), sx = Math.sin(tx);
  const y1 = y * cx - z * sx, z1 = y * sx + z * cx;
  const tz = -0.24, cz = Math.cos(tz), sz = Math.sin(tz);
  out[0] = x * cz - y1 * sz;
  out[1] = 2.40 + (x * sz + y1 * cz);
  out[2] = z1;
  return out;
}

// 开场星尘丝带（参考视频 n1 / n2）：3D 优美 S 形星尘流，从下方蜿蜒升至树顶
function genCloudPoint(rnd, out, frac) {
  const s = frac != null ? frac : rnd();           // 0 = 底部起点，1 = 树顶星位置
  // 宽阔柔美的 S 形主曲线，越靠近树顶越收束凝聚
  const env = Math.sin(s * Math.PI) * (1 - s * 0.42);
  const cx = Math.sin(s * Math.PI * 2.15 - 0.55) * 2.25 * env;
  const cy = lerp(0.25, STAR_POS[1], Math.pow(s, 0.92));
  const cz = Math.cos(s * Math.PI * 2.15 - 0.55) * 1.15 * env;
  // 高斯分布的丝带横截面（中间密集、边缘飘散）
  const ang = rnd() * TAU;
  const spread = Math.pow(rnd(), 1.65) * lerp(0.95, 0.10, s);
  out[0] = cx + Math.cos(ang) * spread;
  out[1] = cy + (rnd() - 0.5) * spread * 0.55;
  out[2] = cz + Math.sin(ang) * spread;
  return out;
}

// 3D 麋鹿拉圣诞老人雪橇（替换原花环造型：双鹿奔腾 + 红金古典雪橇 + 圣诞老人 + 礼盒堆 + 流金星尘尾迹）
function _segCapsule(rnd, ax, ay, az, bx, by, bz, r0, r1, out) {
  const t = rnd();
  const r = lerp(r0, r1, t) * Math.cbrt(0.25 + 0.75 * rnd());
  const a = rnd() * TAU, u = rnd() * 2 - 1, s = Math.sqrt(Math.max(0, 1 - u * u));
  out[0] = lerp(ax, bx, t) + s * Math.cos(a) * r;
  out[1] = lerp(ay, by, t) + u * r;
  out[2] = lerp(az, bz, t) + s * Math.sin(a) * r;
  return t;
}
function _ellipsoid(rnd, cx, cy, cz, rx, ry, rz, shellMin, out) {
  const a = rnd() * TAU, u = rnd() * 2 - 1, s = Math.sqrt(Math.max(0, 1 - u * u));
  const rad = lerp(shellMin, 1.0, Math.cbrt(rnd()));
  out[0] = cx + s * Math.cos(a) * rx * rad;
  out[1] = cy + u * ry * rad;
  out[2] = cz + s * Math.sin(a) * rz * rad;
}
function genWreathPoint(rnd, out, colOut) {
  const q = rnd();
  let lx = 0, ly = 0, lz = 0;
  let cr = 0.96, cg = 0.80, cb = 0.42, tag = 4.0;
  const v = 0.84 + 0.34 * rnd();

  if (q < 0.34) {
    // ============ 1. 两只并排腾跃奔跑的 3D 麋鹿（带骨骼运动权重 tag） ============
    const isBack = rnd() < 0.46;
    const ox = isBack ? -1.62 : -1.16;
    const oy = isBack ? -0.04 : -0.12;
    const oz = isBack ? -0.28 : 0.30;
    const deerBase = isBack ? 2.0 : 1.0;
    const dq = rnd();

    if (dq < 0.34) {
      // 圆润躯干（背部焦糖棕 + 腹部暖奶白 + 臀背梅花白斑）
      _ellipsoid(rnd, 0, 0, 0, 0.45, 0.23, 0.20, 0.55, out);
      if (out[0] < -0.15) { out[1] += 0.03; out[2] *= 1.06; }
      const belly = smooth(-0.04, -0.19, out[1]);
      cr = lerp(0.68, 0.93, belly); cg = lerp(0.39, 0.84, belly); cb = lerp(0.18, 0.70, belly);
      if (out[0] > 0.02 && out[1] > 0.02 && rnd() < 0.13) { cr = 0.96; cg = 0.91; cb = 0.82; }
      tag = deerBase + clamp((-out[0] + 0.45) * 0.36, 0.02, 0.34);
      lx = ox + out[0]; ly = oy + out[1]; lz = oz + out[2];
    } else if (dq < 0.48) {
      // 修长脖颈 + 红金铃铛项圈
      if (rnd() < 0.24) {
        const ca = rnd() * TAU;
        const rr = 0.162 + (rnd() - 0.5) * 0.025;
        const cx = -0.37 + Math.cos(ca) * rr * 0.55;
        const cy = 0.13 + Math.cos(ca) * rr * 0.65 + (rnd() - 0.5) * 0.035;
        const cz = Math.sin(ca) * rr;
        lx = ox + cx; ly = oy + cy; lz = oz + cz;
        if (rnd() < 0.25) { cr = 1.00; cg = 0.84; cb = 0.30; }
        else { cr = 0.82; cg = 0.13; cb = 0.12; }
        tag = deerBase + 0.38;
      } else {
        const t = _segCapsule(rnd, -0.32, 0.06, 0, -0.55, 0.44, 0, 0.155, 0.105, out);
        const throat = out[0] < -0.32 - t * 0.23 - 0.04 ? 0.55 : 0.0;
        cr = lerp(0.67, 0.90, throat); cg = lerp(0.38, 0.80, throat); cb = lerp(0.18, 0.66, throat);
        tag = deerBase + lerp(0.34, 0.66, t);
        lx = ox + out[0]; ly = oy + out[1]; lz = oz + out[2];
      }
    } else if (dq < 0.65) {
      // 鹿头 + 吻部 + 鲁道夫红鼻子 + 眼睛 + 双耳
      const hq = rnd();
      if (hq < 0.48) {
        _ellipsoid(rnd, -0.60, 0.52, 0, 0.165, 0.145, 0.135, 0.55, out);
        cr = 0.70; cg = 0.41; cb = 0.20;
      } else if (hq < 0.74) {
        _segCapsule(rnd, -0.66, 0.49, 0, -0.84, 0.45, 0, 0.095, 0.062, out);
        cr = 0.78; cg = 0.52; cb = 0.31;
      } else if (hq < 0.83) {
        _ellipsoid(rnd, -0.875, 0.46, 0, 0.048, 0.044, 0.044, 0.2, out);
        cr = 1.05; cg = 0.20; cb = 0.15;
      } else if (hq < 0.89) {
        const es = rnd() < 0.5 ? -1 : 1;
        _ellipsoid(rnd, -0.66, 0.55, es * 0.115, 0.028, 0.028, 0.024, 0.2, out);
        cr = 0.10; cg = 0.08; cb = 0.08;
      } else {
        const es = rnd() < 0.5 ? -1 : 1;
        _segCapsule(rnd, -0.52, 0.61, es * 0.09, -0.39, 0.75, es * 0.18, 0.038, 0.018, out);
        cr = 0.74; cg = 0.45; cb = 0.25;
      }
      tag = deerBase + 0.74;
      lx = ox + out[0]; ly = oy + out[1]; lz = oz + out[2];
    } else if (dq < 0.81) {
      // 标志性分叉大鹿角（随昂首点步自然摆动）
      const side = rnd() < 0.5 ? -1 : 1;
      const br = rnd();
      let sA = 0.5;
      if (br < 0.46) {
        const s = rnd(); sA = s;
        const ax = lerp(-0.56, -0.36, s) + Math.sin(s * Math.PI) * -0.05;
        const ay = lerp(0.64, 1.12, Math.pow(s, 0.90));
        const az = side * lerp(0.06, 0.21, s);
        _ellipsoid(rnd, ax, ay, az, 0.024, 0.024, 0.024, 0.2, out);
      } else if (br < 0.66) {
        sA = 0.4 + 0.3 * _segCapsule(rnd, -0.52, 0.77, side * 0.10, -0.63, 0.96, side * 0.14, 0.020, 0.012, out);
      } else if (br < 0.85) {
        sA = 0.6 + 0.3 * _segCapsule(rnd, -0.46, 0.90, side * 0.14, -0.52, 1.12, side * 0.18, 0.019, 0.012, out);
      } else {
        sA = 0.75 + 0.25 * _segCapsule(rnd, -0.40, 1.02, side * 0.18, -0.30, 1.18, side * 0.22, 0.018, 0.011, out);
      }
      cr = 0.84; cg = 0.63; cb = 0.39;
      tag = deerBase + lerp(0.76, 0.95, sA);
      lx = ox + out[0]; ly = oy + out[1]; lz = oz + out[2];
    } else if (dq < 0.97) {
      // 四条骨骼驱动踏步鹿腿（静态为自然中立姿态，由顶点着色器实时驱动屈膝抬腿与踏足后蹬）
      const leg = Math.floor(rnd() * 4);
      const side = (leg % 2 === 0) ? 1 : -1;
      const zLeg = side * 0.11;
      const upper = rnd() < 0.54;
      let tSeg = 0;
      if (leg < 2) {
        // 前腿中立基准（肩 → 膝 → 蹄）
        if (upper) tSeg = _segCapsule(rnd, -0.33, -0.09, zLeg, -0.37, -0.33, zLeg, 0.068, 0.044, out) * 0.5;
        else tSeg = 0.5 + _segCapsule(rnd, -0.37, -0.33, zLeg, -0.35, -0.57, zLeg, 0.043, 0.030, out) * 0.5;
      } else {
        // 后腿中立基准（胯 → 踝 → 蹄）
        if (upper) tSeg = _segCapsule(rnd, 0.33, -0.07, zLeg, 0.40, -0.33, zLeg, 0.076, 0.046, out) * 0.5;
        else tSeg = 0.5 + _segCapsule(rnd, 0.40, -0.33, zLeg, 0.38, -0.58, zLeg, 0.044, 0.030, out) * 0.5;
      }
      if (tSeg > 0.83) { cr = 0.15; cg = 0.11; cb = 0.09; }
      else { cr = 0.64; cg = 0.36; cb = 0.17; }
      tag = 10.0 + (isBack ? 4.0 : 0.0) + leg + clamp(tSeg, 0.01, 0.98);
      lx = ox + out[0]; ly = oy + out[1]; lz = oz + out[2];
    } else {
      // 翘起的暖白蓬松小尾巴
      _segCapsule(rnd, 0.44, 0.09, 0, 0.55, 0.20, 0, 0.048, 0.026, out);
      cr = 0.96; cg = 0.92; cb = 0.85;
      tag = deerBase + 0.01;
      lx = ox + out[0]; ly = oy + out[1]; lz = oz + out[2];
    }
    if (isBack) { cr *= 0.90; cg *= 0.90; cb *= 0.92; }

  } else if (q < 0.38) {
    // ============ 2. 金色流光缰绳与挽具（随双鹿踏步与圣诞老人拉缰弹性波动） ============
    const which = Math.floor(rnd() * 4);
    const s = rnd();
    const sag = Math.sin(s * Math.PI);
    if (which === 0) {
      lx = lerp(-1.52, 0.52, s); ly = lerp(0.02, 0.34, s) - sag * 0.14; lz = lerp(0.30, 0.22, s);
    } else if (which === 1) {
      lx = lerp(-1.98, 0.52, s); ly = lerp(0.09, 0.34, s) - sag * 0.16; lz = lerp(-0.28, -0.22, s);
    } else if (which === 2) {
      lx = lerp(-1.16, 0.20, s); ly = lerp(-0.10, 0.02, s) - sag * 0.10; lz = lerp(0.38, 0.36, s);
    } else {
      lx = lerp(-1.60, 0.20, s); ly = lerp(-0.04, 0.02, s) - sag * 0.11; lz = lerp(-0.20, -0.36, s);
    }
    lx += (rnd() - 0.5) * 0.025; ly += (rnd() - 0.5) * 0.025; lz += (rnd() - 0.5) * 0.025;
    cr = 0.98; cg = 0.80; cb = 0.35;
    tag = 3.0 + clamp(s, 0.01, 0.98);

  } else if (q < 0.64) {
    // ============ 3. 3D 圣诞老人（红帽白绒球 + 蓬松大白胡子 + 暖笑脸 + 金扣黑腰带红大衣） ============
    const sx = 0.94, sy = 0.22;
    const sq = rnd();
    if (sq < 0.33) {
      // 圆滚滚红大衣躯干 + 白色毛绒底边与竖襟 + 金扣黑腰带
      _ellipsoid(rnd, sx, sy + 0.10, 0, 0.38, 0.42, 0.37, 0.62, out);
      lx = out[0]; ly = out[1]; lz = out[2];
      const relY = ly - (sy + 0.10);
      const relX = lx - sx;
      if (Math.abs(relY + 0.05) < 0.062 && (relX < 0.24 || Math.abs(lz) > 0.22)) {
        // 黑色腰带 + 左前方醒目金色方框扣（微朝观众侧 +Z）
        const buckleZ = lz - 0.12;
        if (relX < -0.22 && Math.abs(buckleZ) < 0.105 && (Math.abs(relY + 0.05) > 0.030 || Math.abs(buckleZ) > 0.055)) {
          cr = 1.05; cg = 0.88; cb = 0.28;
        } else {
          cr = 0.10; cg = 0.10; cb = 0.13;
        }
      } else if (relY < -0.26 || (relX < -0.25 && Math.abs(lz - 0.10) < 0.075 && relY > -0.05)) {
        // 纯白毛绒大衣下摆与前襟
        cr = 0.98; cg = 0.98; cb = 1.00;
      } else {
        cr = 0.91; cg = 0.12; cb = 0.13;
      }
    } else if (sq < 0.42) {
      // 坐姿双腿与黑色雪地靴
      const side = rnd() < 0.5 ? -1 : 1;
      const t = _segCapsule(rnd, sx - 0.12, sy - 0.16, side * 0.15, sx - 0.42, sy - 0.30, side * 0.15, 0.115, 0.095, out);
      lx = out[0]; ly = out[1]; lz = out[2];
      if (t > 0.68) { cr = 0.12; cg = 0.12; cb = 0.15; }
      else { cr = 0.86; cg = 0.11; cb = 0.12; }
    } else if (sq < 0.55) {
      // 向前伸出拉缰绳的双臂 + 白绒袖口 + 黑手套（随拉缰绳节拍微动）
      const side = rnd() < 0.5 ? -1 : 1;
      const t = _segCapsule(rnd, sx - 0.04, sy + 0.34, side * 0.31, 0.52, 0.34, side * 0.22, 0.105, 0.075, out);
      lx = out[0]; ly = out[1]; lz = out[2];
      if (t > 0.80) { cr = 0.13; cg = 0.13; cb = 0.16; }
      else if (t > 0.64) { cr = 0.98; cg = 0.98; cb = 1.00; }
      else { cr = 0.91; cg = 0.13; cb = 0.14; }
      tag = 4.10 + clamp(t, 0, 1) * 0.38;
    } else if (sq < 0.73) {
      // 超蓬松云朵状大白胡子 + 八字白胡须（微朝左前观众侧）
      const bq = rnd();
      if (bq < 0.65) {
        _ellipsoid(rnd, sx - 0.15, sy + 0.46, 0.05, 0.19, 0.20, 0.22, 0.40, out);
      } else if (bq < 0.85) {
        const side = rnd() < 0.5 ? -1 : 1;
        _ellipsoid(rnd, sx - 0.12, sy + 0.53, side * 0.14 + 0.04, 0.12, 0.13, 0.11, 0.35, out);
      } else {
        const side = rnd() < 0.5 ? -1 : 1;
        _segCapsule(rnd, sx - 0.23, sy + 0.58, 0.06, sx - 0.18, sy + 0.55, side * 0.13 + 0.05, 0.045, 0.032, out);
      }
      lx = out[0]; ly = out[1]; lz = out[2];
      cr = 0.99; cg = 0.99; cb = 1.02;
    } else if (sq < 0.85) {
      // 温暖圆脸蛋 + 红润苹果肌鼻头 + 清晰笑眼（3/4 侧脸微朝向观众 +Z）
      const fq = rnd();
      if (fq < 0.72) {
        _ellipsoid(rnd, sx - 0.06, sy + 0.64, 0.02, 0.21, 0.19, 0.20, 0.62, out);
        cr = 1.00; cg = 0.75; cb = 0.61;
      } else if (fq < 0.88) {
        _ellipsoid(rnd, sx - 0.25, sy + 0.63, 0.08, 0.048, 0.044, 0.046, 0.2, out);
        cr = 1.02; cg = 0.44; cb = 0.38;
      } else {
        const es = rnd() < 0.5 ? -1 : 1;
        _ellipsoid(rnd, sx - 0.21 + es * 0.03, sy + 0.69, 0.08 + es * 0.075, 0.026, 0.026, 0.024, 0.15, out);
        cr = 0.08; cg = 0.07; cb = 0.08;
      }
      lx = out[0]; ly = out[1]; lz = out[2];
    } else {
      // 经典圣诞帽：厚实白绒帽檐 + 向右后弯垂的红锥帽 + 大白绒球
      const hq = rnd();
      if (hq < 0.42) {
        const a = rnd() * TAU, b = rnd() * TAU;
        const R = 0.22, rr = 0.068 * Math.sqrt(rnd());
        const cx = (R + rr * Math.cos(b)) * Math.cos(a);
        const cy = rr * Math.sin(b);
        const cz = (R + rr * Math.cos(b)) * Math.sin(a);
        lx = sx - 0.05 + cx * 0.96 - cy * 0.22;
        ly = sy + 0.77 + cx * 0.22 + cy * 0.96;
        lz = cz + 0.02;
        cr = 0.99; cg = 0.99; cb = 1.02;
      } else if (hq < 0.84) {
        const s = rnd();
        const hx = sx - 0.04 + Math.pow(s, 1.35) * 0.38;
        const hy = sy + 0.80 + Math.sin(s * Math.PI * 0.68) * 0.26;
        const hz = -s * 0.04;
        const hr = lerp(0.20, 0.045, s);
        _ellipsoid(rnd, hx, hy, hz, hr, hr, hr, 0.50, out);
        lx = out[0]; ly = out[1]; lz = out[2];
        cr = 0.93; cg = 0.11; cb = 0.13;
      } else {
        _ellipsoid(rnd, sx + 0.37, sy + 0.93, -0.05, 0.090, 0.090, 0.090, 0.25, out);
        lx = out[0]; ly = out[1]; lz = out[2];
        cr = 1.02; cg = 1.01; cb = 1.00;
        tag = 4.90;
      }
    }

  } else if (q < 0.91) {
    // ============ 4. 古典红金弧形雪橇 + 双轨金色滑撬 + 后舱彩色礼盒堆 ============
    const lq = rnd();
    if (lq < 0.56) {
      // 古典弧形雪橇船身（高密度饱满侧板 + 清晰亮金包边轮廓）
      const sub = rnd();
      if (sub < 0.10) {
        const zz = (rnd() * 2 - 1) * 0.40;
        const a = rnd() * TAU, rr = 0.056 * Math.sqrt(rnd());
        lx = 0.18 + Math.cos(a) * rr; ly = 0.20 + Math.sin(a) * rr; lz = zz;
        cr = 1.02; cg = 0.84; cb = 0.34;
      } else if (sub < 0.26) {
        // 专门加密船舷上沿与底沿的璀璨金色包边线，勾勒锐利优雅弧线
        const side = rnd() < 0.5 ? -1 : 1;
        const u = rnd();
        lx = lerp(0.18, 2.28, u) + Math.pow(u, 2.2) * 0.14;
        const halfW = lerp(0.38, 0.45, Math.sin(u * 2.1) * 0.5 + 0.5);
        const isTop = rnd() < 0.72;
        const yBot = u < 0.18 ? lerp(0.16, -0.25, u / 0.18) : (u > 0.85 ? lerp(-0.25, -0.14, (u - 0.85) / 0.15) : -0.25);
        const yTop = u < 0.36
          ? lerp(0.20, 0.05, Math.sin((u / 0.36) * Math.PI * 0.5))
          : lerp(0.05, 0.62, Math.pow((u - 0.36) / 0.64, 1.15));
        ly = (isTop ? yTop : yBot) + (rnd() - 0.5) * 0.032;
        lz = side * halfW + (rnd() - 0.5) * 0.030;
        cr = 1.02; cg = 0.84; cb = 0.34;
      } else {
        // 按侧板高度加权采样 u，使高耸的船尾侧板同样浓郁厚实不稀疏
        const u = Math.pow(rnd(), 0.78);
        lx = lerp(0.18, 2.28, u) + Math.pow(u, 2.2) * 0.14;
        const halfW = lerp(0.38, 0.45, Math.sin(u * 2.1) * 0.5 + 0.5);
        const yBot = u < 0.18 ? lerp(0.16, -0.25, u / 0.18) : (u > 0.85 ? lerp(-0.25, -0.14, (u - 0.85) / 0.15) : -0.25);
        const yTop = u < 0.36
          ? lerp(0.20, 0.05, Math.sin((u / 0.36) * Math.PI * 0.5))
          : lerp(0.05, 0.62, Math.pow((u - 0.36) / 0.64, 1.15));
        const wall = rnd();
        if (wall < 0.80) {
          const side = rnd() < 0.58 ? 1 : -1;
          const vH = rnd();
          ly = lerp(yBot, yTop, vH);
          lz = side * halfW + (rnd() - 0.5) * 0.032;
          const dx = lx - 1.85, dy = ly - 0.15;
          const dStar = Math.hypot(dx, dy);
          const angS = Math.atan2(dy, dx);
          if (dStar < 0.22 && Math.abs(Math.sin(angS * 4)) > 0.88) {
            cr = 1.00; cg = 0.83; cb = 0.36;
          } else {
            cr = 0.80; cg = 0.11; cb = 0.13;
          }
        } else {
          if (u > 0.86) {
            ly = lerp(yBot, yTop, rnd());
            lz = (rnd() * 2 - 1) * halfW;
            cr = ly > yTop - 0.05 ? 1.00 : 0.76;
            cg = ly > yTop - 0.05 ? 0.82 : 0.10;
            cb = ly > yTop - 0.05 ? 0.33 : 0.12;
          } else {
            ly = yBot + (rnd() - 0.5) * 0.032;
            lz = (rnd() * 2 - 1) * halfW;
            cr = 0.62; cg = 0.09; cb = 0.11;
          }
        }
      }
    } else if (lq < 0.76) {
      // 双轨金色弧形雪橇滑撬（前端优雅上卷涡卷 + 竖直金色立柱）
      const side = rnd() < 0.5 ? -1 : 1;
      lz = side * 0.43 + (rnd() - 0.5) * 0.03;
      const rq = rnd();
      if (rq < 0.24) {
        // 前端上卷金色涡卷
        const a = lerp(-Math.PI * 0.5, Math.PI * 0.88, rnd());
        lx = 0.14 - Math.cos(a) * 0.22 + (rnd() - 0.5) * 0.03;
        ly = -0.30 + Math.sin(a) * 0.22 + (rnd() - 0.5) * 0.03;
      } else if (rq < 0.82) {
        // 底部长滑轨 + 尾端微翘
        const u = rnd();
        lx = lerp(0.14, 2.44, u);
        ly = -0.52 + (u > 0.86 ? Math.pow((u - 0.86) / 0.14, 1.8) * 0.16 : 0) + (rnd() - 0.5) * 0.032;
      } else {
        // 3 对支撑立柱
        const px = [0.55, 1.25, 1.92][Math.floor(rnd() * 3)];
        lx = px + (rnd() - 0.5) * 0.035;
        ly = lerp(-0.52, -0.25, rnd());
      }
      cr = 0.99; cg = 0.80; cb = 0.32;
    } else {
      // 后舱满满的立体彩色圣诞礼盒堆（绿盒/金盒/红盒 + 十字丝带蝴蝶结）
      const boxes = [
        { x: 1.56, y: 0.22, z: 0.17, s: 0.18, c: [0.13, 0.62, 0.36], r: [0.95, 0.20, 0.18] },
        { x: 1.66, y: 0.54, z: 0.02, s: 0.17, c: [0.96, 0.76, 0.20], r: [0.92, 0.14, 0.15] },
        { x: 1.96, y: 0.36, z: 0.13, s: 0.19, c: [0.88, 0.14, 0.16], r: [1.00, 0.84, 0.32] },
        { x: 1.60, y: 0.30, z: -0.18, s: 0.17, c: [0.92, 0.32, 0.38], r: [1.00, 0.85, 0.34] },
      ];
      const bx = boxes[Math.floor(rnd() * boxes.length)];
      if (rnd() < 0.16) {
        // 盒顶丝带蝴蝶结
        const a = rnd() * TAU;
        lx = bx.x + Math.cos(a) * Math.sin(a * 2) * 0.11;
        ly = bx.y + bx.s + 0.04 + Math.abs(Math.sin(a * 2)) * 0.05;
        lz = bx.z + Math.sin(a) * 0.09;
        cr = bx.r[0]; cg = bx.r[1]; cb = bx.r[2];
      } else {
        // 立方体表面采样
        const face = Math.floor(rnd() * 6);
        let u1 = (rnd() * 2 - 1) * bx.s, u2 = (rnd() * 2 - 1) * bx.s, u3 = bx.s * (0.85 + 0.15 * rnd());
        let dx = 0, dy = 0, dz = 0;
        if (face === 0) { dx = u3; dy = u1; dz = u2; }
        else if (face === 1) { dx = -u3; dy = u1; dz = u2; }
        else if (face === 2) { dy = u3; dx = u1; dz = u2; }
        else if (face === 3) { dy = -u3; dx = u1; dz = u2; }
        else if (face === 4) { dz = u3; dx = u1; dy = u2; }
        else { dz = -u3; dx = u1; dy = u2; }
        lx = bx.x + dx; ly = bx.y + dy; lz = bx.z + dz;
        const isRib = (Math.abs(dx) < 0.036 && Math.abs(dy) > bx.s * 0.2) || (Math.abs(dz) < 0.036);
        const col = isRib ? bx.r : bx.c;
        cr = col[0]; cg = col[1]; cb = col[2];
      }
    }

  } else {
    // ============ 5. 雪橇滑撬后下方的魔法银白流金星尘尾迹（在 Shader 中持续向后飞涌） ============
    const s = rnd();
    const side = (rnd() < 0.5 ? -1 : 1) * 0.42 + (rnd() - 0.5) * 0.28;
    // 存入基准起点（lx=0.52, ly=-0.50），由顶点着色器按 tag=5+s 驱动循环向后喷流与扩散
    lx = 0.52 + (rnd() - 0.5) * 0.14;
    ly = -0.50 + (rnd() - 0.5) * 0.08;
    lz = side;
    tag = 5.0 + clamp(s, 0.005, 0.995);
    const warm = rnd();
    cr = lerp(0.86, 1.02, warm);
    cg = lerp(0.93, 0.88, warm);
    cb = lerp(1.02, 0.54, warm);
  }

  // 整体腾空微仰角（车头向左上夜空飞跃约 7.5°，居中悬浮于 y≈2.12）
  const tilt = 0.13, ct = Math.cos(tilt), st = Math.sin(tilt);
  out[0] = (lx * ct + ly * st) * 0.96 + 0.12;
  out[1] = 2.12 + (-lx * st + ly * ct) * 0.96;
  out[2] = lz * 0.96;
  if (colOut) {
    colOut[0] = cr * v;
    colOut[1] = cg * v;
    colOut[2] = cb * v;
    colOut[3] = tag;
  }
  return out;
}

function genHeartPoint(rnd, out) {
  // 经典心形曲线，按 S 等比放大并把中心放在 cy（与圣诞树、花环的体量相当）
  const t = rnd() * TAU, k = 0.102, S = 1.15, cy = 1.80;
  let x = 16 * Math.pow(Math.sin(t), 3) * k;
  let y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * k;
  const fill = rnd() < 0.34 ? Math.sqrt(rnd()) * 0.84 : 1 - rnd() * 0.05;
  x *= fill; y = 0.18 + (y - 0.18) * fill;
  out[0] = x * S;
  out[1] = cy + (y + 2.02 - 1.761) * S;
  out[2] = (rnd() - 0.5) * 0.24 * (1 - fill * 0.5) * S;
  return out;
}

const SPIRAL_RINGS = 7;
function genSpiralPoint(rnd, out) {
  const ri = Math.floor(rnd() * SPIRAL_RINGS);
  const r = 0.46 + ri * 0.42 + (rnd() - 0.5) * 0.07;
  const a = rnd() * TAU;
  out[0] = Math.cos(a) * r; out[1] = 0.03 + rnd() * 0.05; out[2] = Math.sin(a) * r;
  return out;
}

// ---- 新增 3 款树形款式粒子生成器（方案 A 璀璨流金 / 方案 B 冰晶丝绸 / 方案 C 北欧覆雪）----
function genTrunkPoint(rnd, out) {
  const totalH = TREE.baseY + 0.68;
  const h = rnd() * totalH;
  const f = h / totalH;
  const baseR = lerp(0.24, 0.11, Math.pow(f, 0.75));
  const flare = Math.pow(Math.max(0, 1 - h / 0.34), 2.0) * 0.11;
  const rr = (baseR + flare) * (0.58 + 0.42 * Math.sqrt(rnd()));
  const a = rnd() * TAU;
  out[0] = Math.cos(a) * rr; out[1] = h; out[2] = Math.sin(a) * rr;
  return out;
}

// 方案 A：璀璨流金暖光粒子树（深翠松枝打底 + 密集香槟金暖光粒子层叠轮廓 + 细金螺旋丝带）
function genGoldenParticle(rnd, out, colOut) {
  const q = rnd();
  let kind = 0, r = 0, g = 0, b = 0, sz = 0.045;
  if (q < 0.06) {
    kind = 5; genTrunkPoint(rnd, out);
    const v = 0.72 + 0.48 * rnd();
    r = 0.34 * v; g = 0.19 * v; b = 0.09 * v; sz = 0.046 + 0.022 * rnd();
  } else if (q < 0.40) {
    // 深翠饱满立体松枝打底（从树顶尖端到底部裙摆均匀丰盈）
    kind = 0;
    const bch = pickBranch(rnd);
    const s = Math.pow(rnd(), 0.72);
    if (bch.twigs.length && rnd() < 0.42) twigPoint(bch, bch.twigs[Math.floor(rnd() * bch.twigs.length)], rnd(), out);
    else branchPoint(bch, s, out);
    out[0] += (rnd() - 0.5) * 0.12; out[1] += (rnd() - 0.5) * 0.08; out[2] += (rnd() - 0.5) * 0.12;
    const v = (0.65 + 0.55 * rnd()) * bch.shade;
    r = lerp(0.02, 0.08, s) * v; g = lerp(0.24, 0.46, s) * v; b = lerp(0.09, 0.17, s) * v;
    sz = 0.044 + 0.028 * rnd();
  } else if (q < 0.77) {
    // 密集香槟金 & 暖琥珀星光粒子层（覆盖外层枝梢，勾勒锐利丰盈的暖金圆锥树冠）
    kind = 1;
    const bch = pickBranch(rnd);
    const s = 0.28 + 0.72 * Math.pow(rnd(), 0.62);
    if (bch.twigs.length && rnd() < 0.48) twigPoint(bch, bch.twigs[Math.floor(rnd() * bch.twigs.length)], 0.35 + 0.65 * rnd(), out);
    else branchPoint(bch, s, out);
    out[0] += (rnd() - 0.5) * 0.11; out[1] += 0.02 + (rnd() - 0.5) * 0.08; out[2] += (rnd() - 0.5) * 0.11;
    const warm = rnd();
    const v = 0.85 + 0.55 * rnd();
    r = lerp(1.0, 1.0, warm) * v; g = lerp(0.76, 0.94, warm) * v; b = lerp(0.28, 0.64, warm) * v;
    sz = 0.036 + 0.036 * rnd();
  } else if (q < 0.88) {
    // 暖金璀璨星芒散景亮点
    kind = 2;
    const u = Math.pow(rnd(), 0.78);
    const ang = rnd() * TAU;
    treeSurface(u, ang, out, 0.96 + 0.10 * rnd());
    const v = 0.95 + 0.45 * rnd();
    r = 1.0 * v; g = (0.86 + 0.12 * rnd()) * v; b = (0.50 + 0.35 * rnd()) * v;
    sz = 0.068 + 0.065 * rnd();
  } else {
    // 两条纤细流金螺旋光丝紧密环绕外沿
    kind = 4;
    const strand = rnd() < 0.5 ? 0 : 1;
    const u = 0.02 + 0.97 * rnd();
    const ang = u * TAU * 6.5 + strand * Math.PI + (rnd() - 0.5) * 0.04;
    const rad = TREE.R * Math.pow(u, 0.86) * (1.03 + 0.03 * strand) + (rnd() - 0.5) * 0.03;
    out[0] = Math.cos(ang) * rad;
    out[1] = TREE.baseY + (TREE.H - TREE.baseY) * (1 - u) + (rnd() - 0.5) * 0.025;
    out[2] = Math.sin(ang) * rad;
    const v = 0.95 + 0.40 * rnd();
    r = 1.0 * v; g = 0.88 * v; b = 0.48 * v;
    sz = 0.034 + 0.024 * rnd();
  }
  colOut[0] = r; colOut[1] = g; colOut[2] = b; colOut[3] = kind;
  return sz;
}

// 方案 B：冰晶粒子丝带树（多层冰蓝/银白/淡金闪烁星尘粒子流盘旋成轻盈树冠，底部配清晰完整的木质主干）
function genRibbonParticle(rnd, out, colOut) {
  const q = rnd();
  const canopyBase = 1.04; // 丝带底部抬高，彻底露出干净完整的圣诞树主干
  let kind = 1, r = 0, g = 0, b = 0, sz = 0.032;
  if (q < 0.055) {
    // 清晰扎实的圣诞树主干（带淡淡月光冰霜质感，与冰晶丝带协调）
    kind = 5;
    const totalH = canopyBase + 0.62;
    const h = rnd() * totalH;
    const f = h / totalH;
    const baseR = lerp(0.24, 0.11, Math.pow(f, 0.75));
    const flare = Math.pow(Math.max(0, 1 - h / 0.32), 2.0) * 0.10;
    const rr = (baseR + flare) * (0.60 + 0.40 * Math.sqrt(rnd()));
    const a = rnd() * TAU;
    out[0] = Math.cos(a) * rr; out[1] = h; out[2] = Math.sin(a) * rr;
    const v = 0.74 + 0.44 * rnd();
    r = 0.31 * v; g = 0.21 * v; b = 0.16 * v; sz = 0.038 + 0.018 * rnd();
  } else if (q < 0.66) {
    // 3 条立体粒子状螺旋星尘流（中心致密闪烁颗粒 + 边缘轻盈飞散星屑，位于主干上方）
    const rib = Math.floor(rnd() * 3);
    const u = Math.pow(rnd(), 0.78);
    const turns = 5.8;
    const baseAng = u * TAU * turns + (rib * TAU) / 3 + (rnd() - 0.5) * 0.14;
    const sign = rnd() < 0.5 ? -1 : 1;
    const spread = Math.pow(rnd(), 1.75) * sign;
    const wave = Math.sin(baseAng * 2.0 + rib * 1.7) * 0.08 * u;
    const rad = (0.04 + (TREE.R * 1.08) * Math.pow(u, 0.88)) * (1.0 + wave) + spread * 0.14;
    const ribW = lerp(0.05, 0.24, Math.pow(u, 0.72));
    const y = lerp(TREE.H + 0.08, canopyBase + 0.06, u) + spread * ribW + Math.sin(baseAng * 1.5) * 0.06 * u;
    out[0] = Math.cos(baseAng) * rad; out[1] = Math.max(canopyBase - 0.08, y); out[2] = Math.sin(baseAng) * rad;
    const glint = rnd() < 0.22;
    kind = glint ? 2 : 1;
    const v = (glint ? 1.25 : (0.65 + 0.55 * rnd()));
    if (rib === 0) { r = 0.42 * v; g = 0.90 * v; b = 1.00 * v; }
    else if (rib === 1) { r = 0.88 * v; g = 0.96 * v; b = 1.00 * v; }
    else { r = 1.00 * v; g = 0.88 * v; b = 0.60 * v; }
    sz = glint ? (0.048 + 0.044 * rnd()) : (0.018 + 0.022 * rnd());
  } else if (q < 0.84) {
    // 螺旋主脊锐利高亮微粒点阵
    kind = rnd() < 0.35 ? 2 : 4;
    const rib = Math.floor(rnd() * 3);
    const u = Math.pow(rnd(), 0.82);
    const baseAng = u * TAU * 5.8 + (rib * TAU) / 3 + (rnd() - 0.5) * 0.04;
    const rad = (0.04 + (TREE.R * 1.09) * Math.pow(u, 0.88)) + (rnd() - 0.5) * 0.06;
    const y = lerp(TREE.H + 0.08, canopyBase + 0.06, u) + Math.sin(baseAng * 1.5) * 0.06 * u + (rnd() - 0.5) * 0.06;
    out[0] = Math.cos(baseAng) * rad; out[1] = Math.max(canopyBase - 0.08, y); out[2] = Math.sin(baseAng) * rad;
    const v = 1.0 + 0.40 * rnd();
    r = (rib === 2 ? 1.0 : 0.72) * v; g = (rib === 2 ? 0.92 : 0.96) * v; b = (rib === 2 ? 0.68 : 1.0) * v;
    sz = kind === 2 ? (0.052 + 0.042 * rnd()) : (0.020 + 0.018 * rnd());
  } else {
    // 飘散冰晶碎钻与彩色星尘粒
    kind = rnd() < 0.42 ? 2 : 1;
    const u = Math.pow(rnd(), 0.76);
    const ang = rnd() * TAU;
    const rad = (0.08 + TREE.R * 1.22 * Math.pow(u, 0.86)) * (0.55 + 0.65 * rnd());
    out[0] = Math.cos(ang) * rad;
    out[1] = Math.max(canopyBase - 0.05, lerp(TREE.H, canopyBase + 0.04, u) + (rnd() - 0.5) * 0.22);
    out[2] = Math.sin(ang) * rad;
    const palette = [[0.52, 0.94, 1.0], [1.0, 0.94, 0.76], [0.96, 0.56, 0.86], [0.70, 0.74, 1.0]];
    const fc = palette[Math.floor(rnd() * palette.length)];
    const v = 0.88 + 0.45 * rnd();
    r = fc[0] * v; g = fc[1] * v; b = fc[2] * v;
    sz = kind === 2 ? (0.055 + 0.050 * rnd()) : (0.018 + 0.020 * rnd());
  }
  colOut[0] = r; colOut[1] = g; colOut[2] = b; colOut[3] = kind;
  return sz;
}

// 方案 C：北欧覆雪立体松枝树（15 层清晰立体下垂深翠松枝 + 枝面厚实月光白雪 + 极细暖金螺旋灯丝）
function genSnowFirParticle(rnd, out, colOut) {
  const q = rnd();
  let kind = 0, r = 0, g = 0, b = 0, sz = 0.046;
  if (q < 0.06) {
    kind = 5; genTrunkPoint(rnd, out);
    const v = 0.65 + 0.45 * rnd();
    r = 0.29 * v; g = 0.16 * v; b = 0.08 * v; sz = 0.048 + 0.022 * rnd();
  } else if (q < 0.84) {
    // 15 层锐利立体下垂松枝（下方深翠针叶 57% + 枝面上缘厚实月光积雪 43%）
    kind = 0;
    const tiers = 15;
    const uPick = Math.pow(rnd(), 0.72);
    const ti = Math.min(tiers - 1, Math.floor(uPick * tiers));
    const tf = ti / (tiers - 1); // 0=顶 1=底
    const spanH = TREE.H - TREE.baseY;
    const yTier = TREE.baseY + spanH * (1 - tf);
    const lobes = 7 + Math.floor(tf * 9);
    const li = Math.floor(rnd() * lobes);
    const aBase = (li / lobes) * TAU + ti * 1.18 + (rnd() - 0.5) * (0.42 / Math.max(4, lobes) * 4.5);
    const s = Math.pow(rnd(), 0.66); // 0=树干中心 → 1=枝尖
    const maxR = Math.max(0.14, TREE.R * 1.04 * Math.pow((ti + 0.85) / tiers, 0.86));
    const fanSpread = (rnd() - 0.5) * 0.28 * s;
    const a = aBase + fanSpread;
    const rad = maxR * s * (0.86 + 0.18 * Math.cos(fanSpread * 4.0));
    const droop = (0.14 + 0.30 * tf) * Math.pow(s, 1.38);
    const isSnow = q >= 0.51; // 上表面厚实积雪
    out[0] = Math.cos(a) * rad + (rnd() - 0.5) * 0.045;
    out[1] = yTier - droop + (isSnow ? (0.042 + 0.036 * rnd()) : (-0.015 + (rnd() - 0.5) * 0.075));
    out[2] = Math.sin(a) * rad + (rnd() - 0.5) * 0.045;
    if (isSnow) {
      const v = (0.88 + 0.24 * rnd()) * (0.82 + 0.26 * s);
      r = 0.84 * v; g = 0.92 * v; b = 1.00 * v;
      sz = 0.044 + 0.026 * rnd();
    } else {
      const v = (0.62 + 0.54 * rnd()) * (0.72 + 0.42 * s);
      const m = rnd();
      r = lerp(0.018, 0.065, m) * v; g = lerp(0.24, 0.48, m) * v; b = lerp(0.10, 0.21, m) * v;
      sz = 0.048 + 0.030 * rnd();
    }
  } else if (q < 0.96) {
    // 两条极细暖金微灯丝螺旋优雅环绕雪枝外沿
    kind = 4;
    const strand = rnd() < 0.5 ? 0 : 1;
    const u = 0.02 + 0.96 * rnd();
    const ang = u * TAU * 7.0 + strand * Math.PI;
    const rad = Math.max(0.10, TREE.R * 1.07 * Math.pow(u, 0.86)) + (rnd() - 0.5) * 0.018;
    out[0] = Math.cos(ang) * rad;
    out[1] = TREE.baseY + (TREE.H - TREE.baseY) * (1 - u) + (rnd() - 0.5) * 0.018;
    out[2] = Math.sin(ang) * rad;
    const v = 0.95 + 0.35 * rnd();
    r = 1.0 * v; g = 0.86 * v; b = 0.44 * v;
    sz = 0.028 + 0.018 * rnd();
  } else {
    // 雪枝微光星点
    kind = 2;
    const u = Math.pow(rnd(), 0.78);
    treeSurface(u, rnd() * TAU, out, 1.03);
    const v = 0.90 + 0.35 * rnd();
    r = 1.0 * v; g = 0.94 * v; b = 0.78 * v;
    sz = 0.056 + 0.045 * rnd();
  }
  colOut[0] = r; colOut[1] = g; colOut[2] = b; colOut[3] = kind;
  return sz;
}

// B+C 融合：内 C 外 B（内部：超高密度粒子状松枝，深绿→青绿向外渐变；外部：3 条丝滑冰晶丝绸光带；下半段如裙摆向两侧优雅外展张开）
function frostFlare(u) {
  const c = clamp(u, 0, 1);
  const k = smooth(0.32, 1.0, c);
  return Math.pow(c, 0.94) * (1.0 + 0.30 * k * k);
}
function genFrostSilkParticle(rnd, out, colOut) {
  const q = rnd();
  const canopyBase = 1.12; // 树冠底部抬高，彻底留出 0 ~ 1.05 干净完整的木质树干不被遮挡
  let kind = 0, r = 0, g = 0, b = 0, sz = 0.034;
  if (q < 0.041) {
    // 扎实细腻的木质树干（从冰面 0 稳稳伸入抬高后的树冠内部）
    kind = 5;
    const totalH = canopyBase + 0.52;
    const h = rnd() * totalH;
    const f = h / totalH;
    const baseR = lerp(0.24, 0.11, Math.pow(f, 0.75));
    const flare = Math.pow(Math.max(0, 1 - h / 0.32), 2.0) * 0.10;
    const rr = (baseR + flare) * (0.60 + 0.40 * Math.sqrt(rnd()));
    const a = rnd() * TAU;
    out[0] = Math.cos(a) * rr; out[1] = h; out[2] = Math.sin(a) * rr;
    const v = 0.72 + 0.45 * rnd();
    r = 0.30 * v; g = 0.16 * v; b = 0.08 * v; sz = 0.036 + 0.016 * rnd();
  } else if (q < 0.672) {
    // 【内部 = C（超高密度粒子状松枝，约 5.7 万粒子）】：由树心深绿 → 中层翠绿 → 枝梢青绿自然向外渐变，下摆优雅外展
    const tiers = 15;
    const uPick = Math.pow(rnd(), 0.72);
    const ti = Math.min(tiers - 1, Math.floor(uPick * tiers));
    const tf = ti / (tiers - 1);
    const spanH = TREE.H - canopyBase;
    const yTier = canopyBase + spanH * (1 - tf);
    const lobes = 7 + Math.floor(tf * 9);
    const li = Math.floor(rnd() * lobes);
    const aBase = (li / lobes) * TAU + ti * 1.18 + (rnd() - 0.5) * (0.34 / Math.max(4, lobes) * 4.0);
    const s = Math.pow(rnd(), 0.62); // 0=树心深处 → 1=外侧枝梢
    const uTier = (ti + 0.85) / tiers;
    const maxR = Math.max(0.11, TREE.R * 0.86 * frostFlare(uTier));
    const fanSpread = (rnd() - 0.5) * 0.25 * s;
    const a = aBase + fanSpread;
    const rad = maxR * s * (0.88 + 0.14 * Math.cos(fanSpread * 4.0));
    const droop = (0.10 + 0.19 * tf) * Math.pow(s, 1.38);
    // 保留少量轻盈雪粒点缀外梢（约 16%），主体突出深绿→青绿径向渐变
    const isSnow = q >= 0.572 && s > 0.52;
    out[0] = Math.cos(a) * rad + (rnd() - 0.5) * 0.026;
    out[1] = Math.max(canopyBase - 0.14, yTier - droop + (isSnow ? (0.032 + 0.022 * rnd()) : (-0.010 + (rnd() - 0.5) * 0.046)));
    out[2] = Math.sin(a) * rad + (rnd() - 0.5) * 0.026;
    if (isSnow) {
      kind = rnd() < 0.25 ? 2 : 0;
      const v = (0.86 + 0.24 * rnd()) * (0.84 + 0.24 * s);
      r = 0.78 * v; g = 0.94 * v; b = 1.00 * v;
      sz = kind === 2 ? (0.038 + 0.022 * rnd()) : (0.027 + 0.015 * rnd());
    } else {
      kind = 0;
      // 径向色彩渐变：内部深森绿 [0.010, 0.18, 0.065] → 中部翡翠绿 [0.030, 0.45, 0.20] → 外侧青绿 [0.075, 0.80, 0.60]
      const gT = clamp(s + (rnd() - 0.5) * 0.14, 0, 1);
      let cr, cg, cb;
      if (gT < 0.5) {
        const k = gT * 2.0;
        cr = lerp(0.010, 0.030, k); cg = lerp(0.18, 0.46, k); cb = lerp(0.065, 0.21, k);
      } else {
        const k = (gT - 0.5) * 2.0;
        cr = lerp(0.030, 0.078, k); cg = lerp(0.46, 0.82, k); cb = lerp(0.21, 0.62, k);
      }
      const v = (0.72 + 0.48 * rnd()) * (0.76 + 0.42 * s);
      r = cr * v; g = cg * v; b = cb * v;
      sz = 0.032 + 0.018 * rnd();
    }
  } else if (q < 0.832) {
    // 【中层 = B（丝滑飘逸冰晶丝绸光带）】：同步随下半段裙摆弧度向两侧优雅外展
    kind = 1;
    const rib = Math.floor(rnd() * 3);
    const u = Math.pow(rnd(), 0.80);
    const turns = 4.6;
    const baseAng = u * TAU * turns + (rib * TAU) / 3;
    const strandIdx = Math.floor(rnd() * 7);
    const cross = (strandIdx / 6) * 2.0 - 1.0 + (rnd() - 0.5) * 0.07;
    const edgeK = Math.pow(Math.abs(cross), 1.6);
    const wave = Math.sin(baseAng * 2.0 + rib * 1.8) * 0.05 * u;
    const rad = Math.max(0.10, TREE.R * 1.04 * frostFlare(u)) * (1.0 + wave) + cross * 0.020;
    const ribW = lerp(0.04, 0.19, Math.pow(u, 0.72));
    const y = lerp(TREE.H + 0.04, canopyBase + 0.04, u) + cross * ribW + Math.sin(baseAng * 1.5) * 0.045 * u;
    out[0] = Math.cos(baseAng) * rad; out[1] = Math.max(canopyBase - 0.10, y); out[2] = Math.sin(baseAng) * rad;
    const v = (0.58 + 0.62 * edgeK) * (0.88 + 0.24 * rnd());
    if (rib === 0) { r = lerp(0.36, 0.76, edgeK) * v; g = lerp(0.88, 0.97, edgeK) * v; b = 1.00 * v; }
    else if (rib === 1) { r = 0.88 * v; g = 0.96 * v; b = 1.00 * v; }
    else { r = 1.00 * v; g = lerp(0.84, 0.93, edgeK) * v; b = lerp(0.50, 0.72, edgeK) * v; }
    sz = (0.024 + 0.015 * rnd()) * (0.82 + 0.36 * edgeK);
  } else if (q < 0.910) {
    // 丝绸光带上下缘锐利高亮折光线
    kind = 4;
    const rib = Math.floor(rnd() * 3);
    const u = Math.pow(rnd(), 0.82);
    const turns = 4.6;
    const baseAng = u * TAU * turns + (rib * TAU) / 3;
    const sign = rnd() < 0.5 ? -1 : 1;
    const wave = Math.sin(baseAng * 2.0 + rib * 1.8) * 0.05 * u;
    const ribW = lerp(0.04, 0.19, Math.pow(u, 0.72));
    const rad = Math.max(0.10, TREE.R * 1.04 * frostFlare(u)) * (1.0 + wave) + sign * 0.020;
    const y = lerp(TREE.H + 0.04, canopyBase + 0.04, u) + sign * ribW + Math.sin(baseAng * 1.5) * 0.045 * u;
    out[0] = Math.cos(baseAng) * rad; out[1] = Math.max(canopyBase - 0.10, y); out[2] = Math.sin(baseAng) * rad;
    const v = 1.05 + 0.28 * rnd();
    r = (rib === 2 ? 1.0 : 0.78) * v; g = (rib === 2 ? 0.92 : 0.97) * v; b = (rib === 2 ? 0.68 : 1.0) * v;
    sz = 0.024 + 0.014 * rnd();
  } else {
    // 【最外层：环绕流金星尘粒子纱（约 8,100 颗）】沿外展裙摆轮廓轻盈环绕，细腻流金微粒 + 闪烁金色星芒
    const u = Math.pow(rnd(), 0.78);
    const ang = rnd() * TAU;
    const layerOff = 1.08 + 0.22 * Math.pow(rnd(), 0.72);
    const rad = Math.max(0.14, TREE.R * frostFlare(u) * layerOff);
    const y = lerp(TREE.H + 0.10, canopyBase + 0.02, u) + (rnd() - 0.5) * 0.16;
    out[0] = Math.cos(ang) * rad; out[1] = Math.max(canopyBase - 0.06, y); out[2] = Math.sin(ang) * rad;
    const glint = rnd() < 0.22;
    kind = glint ? 2 : 1;
    const warm = rnd();
    const v = glint ? (1.10 + 0.38 * rnd()) : (0.76 + 0.46 * rnd());
    r = 1.00 * v; g = lerp(0.78, 0.94, warm) * v; b = lerp(0.32, 0.64, warm) * v;
    sz = glint ? (0.044 + 0.032 * rnd()) : (0.018 + 0.016 * rnd());
  }
  colOut[0] = r; colOut[1] = g; colOut[2] = b; colOut[3] = kind;
  return sz;
}

// ---- 粒子数据 ----
function buildParticles(n, theme, style) {
  const rnd = mulberry32(20261225);
  const T = [0, 1, 2, 3, 4, 5].map(() => new Float32Array(n * 3));
  const col = new Float32Array(n * 4), sleighCol = new Float32Array(n * 4), rn = new Float32Array(n * 4), birth = new Float32Array(n), grow = new Float32Array(n);
  const p = [0, 0, 0], cTmp = [0, 0, 0, 0], sCol = [0, 0, 0, 0];
  const pal = theme.festive || [theme.dust, theme.sparkle, theme.garland];
  const st = style || 'classic';
  for (let i = 0; i < n; i++) {
    let size;
    if (st === 'frostsilk' || st === 'golden' || st === 'ribbon' || st === 'snowfir') {
      size = st === 'frostsilk' ? genFrostSilkParticle(rnd, p, cTmp)
        : st === 'golden' ? genGoldenParticle(rnd, p, cTmp)
        : st === 'ribbon' ? genRibbonParticle(rnd, p, cTmp)
        : genSnowFirParticle(rnd, p, cTmp);
      T[0].set(p, i * 3);
      col[i * 4] = cTmp[0]; col[i * 4 + 1] = cTmp[1]; col[i * 4 + 2] = cTmp[2]; col[i * 4 + 3] = cTmp[3];
    } else {
      const q = rnd();
      // 0 鲜绿饱满针叶(61%) / 1 树外多层彩色环绕光粒(12%) / 2 树身彩色闪烁灯珠(8.5%) / 3 枝梢轻雪(3%) / 4 四层彩色流光螺旋带(11.5%) / 5 木质树干(4%)
      const kind = q < 0.61 ? 0 : q < 0.73 ? 1 : q < 0.815 ? 2 : q < 0.845 ? 3 : q < 0.96 ? 4 : 5;
      genTreePoint(rnd, kind, p); T[0].set(p, i * 3);
      let base = theme[kind === 0 ? 'needle' : kind === 1 ? 'dust' : kind === 2 ? 'sparkle' : kind === 3 ? 'snow' : kind === 4 ? 'garland' : 'trunk'] || theme.needle;
      let r = base[0], g = base[1], b = base[2];
      if (kind === 0) {
        const m = rnd(), v = 0.68 + 0.68 * rnd();
        const n2 = theme.needle2;
        const band = (TREE_INFO.tier % 2 === 0) ? 1.14 : 0.82;
        const k = v * band * TREE_INFO.shade * (0.86 + 0.44 * TREE_INFO.tip);
        r = lerp(r, n2[0], m) * k; g = lerp(g, n2[1], m) * k; b = lerp(b, n2[2], m) * k;
      } else if (kind === 1) {
        const ringMap = [0, 2, 3];
        const fc = pal[ringMap[TREE_INFO.ring % ringMap.length] % pal.length];
        const v = 0.82 + 0.52 * rnd();
        r = fc[0] * v; g = fc[1] * v; b = fc[2] * v;
      } else if (kind === 2) {
        const fc = pal[Math.floor(rnd() * pal.length)];
        const v = 0.92 + 0.48 * rnd();
        r = fc[0] * v; g = fc[1] * v; b = fc[2] * v;
      } else if (kind === 4) {
        const ringMap = [0, 2, 3, 4];
        const fc = pal[ringMap[TREE_INFO.ring % ringMap.length] % pal.length];
        const v = 0.92 + 0.42 * rnd();
        r = fc[0] * v; g = fc[1] * v; b = fc[2] * v;
      } else if (kind === 5) {
        const v = 0.68 + 0.52 * rnd();
        r *= v; g *= v; b *= v;
      } else {
        const v = 0.62 + 0.38 * rnd();
        r *= v; g *= v; b *= v;
      }
      col[i * 4] = r; col[i * 4 + 1] = g; col[i * 4 + 2] = b; col[i * 4 + 3] = kind;
      size = kind === 0 ? 0.044 + 0.030 * rnd()
        : kind === 1 ? 0.030 + 0.034 * rnd()
        : kind === 2 ? 0.078 + 0.082 * rnd()
        : kind === 3 ? 0.030 + 0.022 * rnd()
        : kind === 4 ? 0.042 + 0.032 * rnd()
        : 0.046 + 0.024 * rnd();
    }
    const ty = p[1];
    rn[i * 4] = rnd(); rn[i * 4 + 1] = size; rn[i * 4 + 2] = rnd(); rn[i * 4 + 3] = rnd();

    genGalaxyPoint(rnd, p); T[1].set(p, i * 3);
    genWreathPoint(rnd, p, sCol); T[2].set(p, i * 3); sleighCol.set(sCol, i * 4);
    genHeartPoint(rnd, p); T[3].set(p, i * 3);
    genSpiralPoint(rnd, p); T[4].set(p, i * 3);
    // 自底向上随交叉光束实时织出：0 = 冰面树底，1 = 树顶星
    const gVal = clamp((ty / TREE.H) * 0.96 + (rnd() - 0.5) * 0.03, 0, 1);
    grow[i] = gVal;
    genCloudPoint(rnd, p, gVal); T[5].set(p, i * 3);
    const ri = Math.floor(Math.hypot(p[0], p[2]) / 0.42);
    birth[i] = clamp((ri + rnd() * 0.7) / (SPIRAL_RINGS + 0.5), 0, 1);
  }
  return { T, col, sleighCol, rn, birth, grow, count: n };
}

// ---- 挂饰（去掉彩球，换成 6 色交替闪烁小闪灯 + 更大更醒目的立体礼盒，全部均匀挂在圣诞树本体表面）----
const ORN_KINDS = [
  { key: 'bauble', layers: [0, 1, 2, 3, 4, 5], size: [0.125, 0.038], w: 9 },
  { key: 'gift', layers: [8, 9, 10], size: [0.30, 0.085], w: 7 },
  { key: 'bell', layers: [6], size: [0.125, 0.038], w: 2 },
  { key: 'bow', layers: [7], size: [0.135, 0.038], w: 2 },
  { key: 'cane', layers: [11], size: [0.130, 0.035], w: 1 },
  { key: 'star', layers: [12], size: [0.115, 0.038], w: 2 },
  { key: 'snow', layers: [13], size: [0.105, 0.038], w: 2 },
];
function buildOrnaments(n, rnd, kindsOn, style) {
  const out = [];
  const p = [0, 0, 0];
  const types = [];
  for (const k of ORN_KINDS) { if (!kindsOn || kindsOn[k.key] !== false) for (let i = 0; i < k.w; i++) types.push(k); }
  if (!types.length) types.push(ORN_KINDS[0]);
  const isRibbon = style === 'ribbon';
  // 全部挂饰（含所有立体礼盒与 6 色小闪灯）按金色角螺旋从树顶到树底均匀分散，紧贴枝叶外沿表面
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    let u = 0.08 + 0.86 * Math.sqrt(f);
    const ang = i * 2.399963 + 0.4;
    const k = types[i % types.length];
    // 冰晶丝绸树：保持通透丝带感，礼盒优雅点缀在中下层；覆雪丝绸树：挂饰整体抬高至树冠区不遮挡树干
    if (isRibbon && k.key === 'gift' && u < 0.62) continue;
    const surfScale = k.key === 'gift' ? (style === 'frostsilk' ? 0.94 : 1.02) : (k.key === 'bauble' ? 0.96 : (0.95 + 0.04 * rnd()));
    if (style === 'frostsilk') {
      const uf = 0.08 + 0.88 * Math.sqrt(f);
      const rF = TREE.R * 0.86 * frostFlare(uf) * surfScale;
      p[0] = Math.cos(ang) * rF;
      p[1] = 1.12 + (TREE.H - 1.12) * (1 - uf);
      p[2] = Math.sin(ang) * rF;
    } else {
      treeSurface(u, ang, p, surfScale);
    }
    const o = { t: [[p[0], p[1], p[2]], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], treeOnly: false, seed: rnd(), rot: k.key === 'bauble' ? 0 : (rnd() - 0.5) * (k.key === 'gift' ? 0.16 : 0.28), sway: rnd() * TAU };
    o.layer = k.key === 'bauble' ? (i % k.layers.length) : k.layers[Math.floor(rnd() * k.layers.length)];
    const sizeScale = lerp(0.78, 1.12, u);
    o.size = (k.size[0] + k.size[1] * rnd()) * sizeScale;
    o.kind = k.key;
    genGalaxyPoint(rnd, p); o.t[1] = [p[0], p[1], p[2]];
    // 麋鹿雪橇形态：星灯环绕夜空伴飞，不遮挡麋鹿与圣诞老人主体
    {
      const oa = (i / Math.max(1, n)) * TAU + (rnd() - 0.5) * 0.25;
      const rx = 2.95 + 0.55 * rnd(), ry = 1.65 + 0.45 * rnd();
      o.t[2] = [Math.cos(oa) * rx, 2.18 + Math.sin(oa) * ry, (rnd() - 0.5) * 1.6];
    }
    genHeartPoint(rnd, p); o.t[3] = [p[0], p[1], p[2]];
    genSpiralPoint(rnd, p); o.t[4] = [p[0], p[1], p[2]];
    out.push(o);
  }
  return out;
}

// ---- 照片球位（环绕树身漂浮的金色玻璃球，参考 v1 / v3）----
function photoSlots(n) {
  const rnd = mulberry32(777);
  const out = [];
  const p = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const f = n > 1 ? i / (n - 1) : 0.5;
    const u = 0.18 + 0.70 * f;
    const ang = i * 2.399963 + 0.6;
    treeSurface(u, ang, p, 1.0);
    const orbit = 1.24 + 0.22 * rnd();
    const slot = {
      t: [[p[0] * orbit + Math.cos(ang) * 0.16, p[1], p[2] * orbit + Math.sin(ang) * 0.16], null, null, null, null],
      size: 0.31 + 0.06 * rnd(), seed: rnd(),
    };
    genGalaxyPoint(rnd, p); slot.t[1] = [p[0], p[1], p[2]];
    // 照片球在麋鹿雪橇形态下沿上下星弧优雅伴飞，不挡主体画面
    {
      const sa = (i / Math.max(1, n)) * TAU + 0.35;
      slot.t[2] = [Math.cos(sa) * (3.05 + 0.25 * rnd()), 2.15 + Math.sin(sa) * (1.58 + 0.20 * rnd()), (rnd() - 0.5) * 0.85];
    }
    genHeartPoint(rnd, p); slot.t[3] = [p[0] * 1.06, p[1], p[2] + 0.16];
    genSpiralPoint(rnd, p); slot.t[4] = [p[0], 0.30 + rnd() * 0.15, p[2]];
    out.push(slot);
  }
  return out;
}

// ---- 远岸有机雪松网格（单位高度 1）：多层错落细枝，无生硬圆锥感 ----
function buildPineMesh() {
  const pos = [], nor = [], edge = [];
  const rnd = mulberry32(31415);
  const tiers = 11, seg = 16;
  for (let k = 0; k < tiers; k++) {
    const f = k / (tiers - 1);
    const yBase = 0.08 + f * 0.84;
    const h = 0.24 * (1 - f * 0.28);
    const r0 = 0.36 * Math.pow(1 - f * 0.86, 0.85) + 0.025;
    const phase = rnd() * TAU;
    for (let s = 0; s < seg; s++) {
      const a0 = phase + s / seg * TAU, a1 = phase + (s + 1) / seg * TAU, am = (a0 + a1) / 2;
      const j0 = (s % 2 === 0) ? (0.88 + 0.24 * rnd()) : (0.56 + 0.20 * rnd());
      const j1 = ((s + 1) % 2 === 0) ? (0.88 + 0.24 * rnd()) : (0.56 + 0.20 * rnd());
      const rA = r0 * j0, rB = r0 * j1;
      const p0 = [Math.cos(a0) * rA, yBase - 0.042 * j0, Math.sin(a0) * rA];
      const p1 = [Math.cos(a1) * rB, yBase - 0.042 * j1, Math.sin(a1) * rB];
      const ap = [0, Math.min(1, yBase + h), 0];
      let nx = Math.cos(am), ny = r0 / h * 0.85, nz = Math.sin(am);
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      pos.push(...ap, ...p0, ...p1); nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz); edge.push(0, j0, j1);
      pos.push(0, yBase, 0, ...p1, ...p0); nor.push(0, -1, 0, 0, -1, 0, 0, -1, 0); edge.push(0, j1, j0);
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), edge: new Float32Array(edge), count: pos.length / 3 };
}

function buildForest(n, rnd) {
  // 推远至冰湖远岸（r = 25..62），做低矮远景松林剪影，彻底留出通透冰湖前景
  const inst = new Float32Array(n * 8);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (rnd() - 0.5) * 0.18;
    const r = 25.0 + Math.pow(rnd(), 0.78) * 38.0;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = groundHeight(x, z) - 0.05;
    const scale = 1.6 + rnd() * 1.7 + (r > 42 ? 0.6 : 0);
    inst.set([x, y, z, scale, rnd(), 0.85 + rnd() * 0.45, 0.25 + rnd() * 0.55, rnd()], i * 8);
  }
  return { inst, count: n };
}

// ---- 远山（360 段锐利多阶分形阿尔卑斯雪峰：尖锐棱角、陡崖与碎岩齿纹）----
function buildMountains(rnd) {
  const pos = [], col = [];
  const N = 360;
  const ridges = [
    { r: 138, h: 6.0, h2: 24.5, c0: [0.010, 0.018, 0.052], c1: [0.22, 0.30, 0.50] },
    { r: 96,  h: 2.8, h2: 14.5, c0: [0.012, 0.022, 0.062], c1: [0.28, 0.38, 0.58] },
  ];
  for (const rg of ridges) {
    const hs = [];
    const ph = Array.from({ length: 7 }, () => rnd() * TAU);
    for (let i = 0; i < N; i++) {
      const a = i / N * TAU;
      // 多阶尖锐脊状分形（pow(1-|sin|, 2.1) 造出尖峭雪峰与陡峭山谷，再叠加高频碎岩锯齿）
      const p1 = Math.pow(1 - Math.abs(Math.sin(a * 4.0 + ph[0])), 2.0);
      const p2 = Math.pow(1 - Math.abs(Math.sin(a * 9.0 + ph[1])), 2.1);
      const p3 = Math.pow(1 - Math.abs(Math.sin(a * 17.0 + ph[2])), 1.8);
      const p4 = Math.pow(1 - Math.abs(Math.sin(a * 31.0 + ph[3])), 1.5);
      const p5 = 1 - Math.abs(Math.sin(a * 57.0 + ph[4]));
      const p6 = 1 - Math.abs(Math.sin(a * 97.0 + ph[5]));
      // 山峰主体 + 次级岩肩 + 锐利碎石锯齿
      const v = p1 * 0.42 + p2 * 0.28 + p3 * 0.16 + p4 * 0.08 + p5 * 0.04 + p6 * 0.02;
      hs.push(lerp(rg.h, rg.h2, clamp(v * 1.15, 0, 1)));
    }
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, a0 = i / N * TAU, a1 = j / N * TAU;
      const x0 = Math.cos(a0) * rg.r, z0 = Math.sin(a0) * rg.r, x1 = Math.cos(a1) * rg.r, z1 = Math.sin(a1) * rg.r;
      const h0 = hs[i], h1 = hs[j];
      // aCol 存三项几何信息给着色器雕刻沟壑：r = 归一化高度(0..1), g = 山脊坡度方向, b = 远近层标识
      const nh0 = clamp((h0 - rg.h) / Math.max(0.1, rg.h2 - rg.h), 0, 1);
      const nh1 = clamp((h1 - rg.h) / Math.max(0.1, rg.h2 - rg.h), 0, 1);
      const slope = clamp(0.5 + (h1 - h0) * 0.35, 0, 1);
      const layerTag = rg.r > 110 ? 0.0 : 1.0;
      const b0 = [0.0, slope, layerTag], b1 = [0.0, slope, layerTag];
      const t0 = [nh0, slope, layerTag], t1 = [nh1, slope, layerTag];
      pos.push(x0, -0.5, z0, x1, -0.5, z1, x0, h0, z0,  x1, -0.5, z1, x1, h1, z1, x0, h0, z0);
      col.push(...b0, ...b1, ...t0,  ...b1, ...t1, ...t0);
    }
  }
  return { pos: new Float32Array(pos), col: new Float32Array(col), count: pos.length / 3 };
}

// ---- 冰湖与远岸雪地：r < 20 保持镜面平整，远岸柔和抬升成雪坡 ----
function groundHeight(x, z) {
  const r = Math.hypot(x, z);
  const k = smooth(20.0, 32.0, r);
  const n = Math.sin(x * 0.16 + 1.3) * Math.cos(z * 0.14 - 0.6) * 0.65
    + Math.sin(x * 0.39 + z * 0.27) * 0.25
    + Math.sin((x - z) * 0.09) * 0.40;
  return (0.45 + n * 0.55) * k;
}
function buildGround() {
  const pos = [], nor = [];
  const seg = 96;
  const radii = [];
  for (let r = 0; r < 12; r += 0.5) radii.push(r);
  for (let r = 12; r < 40; r += 1.5) radii.push(r);
  for (let r = 40; r < 120; r += 6) radii.push(r);
  radii.push(170);
  const E = 0.35;
  const push = (x, z) => {
    const h = groundHeight(x, z);
    const hx = groundHeight(x + E, z) - groundHeight(x - E, z);
    const hz = groundHeight(x, z + E) - groundHeight(x, z - E);
    let nx = -hx / (2 * E), ny = 1, nz = -hz / (2 * E);
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    pos.push(x, h, z); nor.push(nx, ny, nz);
  };
  for (let i = 0; i < radii.length - 1; i++) {
    const r0 = radii[i], r1 = radii[i + 1];
    for (let s = 0; s < seg; s++) {
      const a0 = s / seg * TAU, a1 = (s + 1) / seg * TAU;
      const x00 = Math.cos(a0) * r0, z00 = Math.sin(a0) * r0;
      const x01 = Math.cos(a1) * r0, z01 = Math.sin(a1) * r0;
      const x10 = Math.cos(a0) * r1, z10 = Math.sin(a0) * r1;
      const x11 = Math.cos(a1) * r1, z11 = Math.sin(a1) * r1;
      push(x00, z00); push(x01, z01); push(x10, z10);
      push(x01, z01); push(x11, z11); push(x10, z10);
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), count: pos.length / 3 };
}

function buildSnow(n, rnd) {
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    a[i * 4] = (rnd() - 0.5) * 28; a[i * 4 + 1] = rnd() * 16; a[i * 4 + 2] = (rnd() - 0.5) * 28; a[i * 4 + 3] = rnd();
  }
  return { a, count: n };
}



