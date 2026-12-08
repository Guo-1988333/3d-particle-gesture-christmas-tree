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

// 星光云造型（参考图四）：韦伯望远镜级 3D 创世双翼多彩深空星云（左上琥珀流金气泡云脊 + 右上绯红玫瑰星云翼 + 下方冰青松石绿升腾气柱 + 中心璀璨星团与紫罗兰尘埃峡谷）
function _nebTurb(x, y, z) {
  const n1 = Math.sin(x * 1.7 + y * 1.3 - z * 1.1) * Math.cos(y * 1.9 - x * 1.2 + z * 1.5);
  const n2 = Math.sin(x * 3.5 - y * 2.8 + z * 2.6 + n1 * 1.8) * 0.52;
  const n3 = Math.cos(x * 6.4 + y * 5.7 - z * 5.1 + n2 * 2.1) * 0.26;
  return n1 * 0.58 + n2 + n3;
}
function genGalaxyPoint(rnd, out, colOut) {
  const q = rnd();
  let x = 0, y = 0, z = 0;
  let cr = 0.9, cg = 0.7, cb = 1.0, gw = 0.5;

  if (q < 0.11) {
    // 1. 中心高能新生恒星团亮核 + 穿梭其间的暗尘埃裂谷丝缕
    const u = rnd() * 2 - 1, a = rnd() * TAU, s = Math.sqrt(Math.max(0, 1 - u * u));
    const r = Math.pow(rnd(), 1.65) * 1.15;
    x = Math.cos(a) * s * r * 1.25;
    y = u * r * 0.75;
    z = Math.sin(a) * s * r * 0.85;
    const core = smooth(1.0, 0.05, r);
    const v = 0.85 + 0.65 * rnd();
    cr = lerp(0.75, 1.15, core) * v;
    cg = lerp(0.84, 1.12, core) * v;
    cb = lerp(1.05, 1.22, core) * v;
    gw = clamp(r / 4.2, 0.01, 0.35);
  } else if (q < 0.23) {
    // 2. 左上巨翼标志性琥珀流金气泡腔与明亮电离金脊（复刻图四左上方明亮金色环形云腔与波浪金丝！）
    const isRing = rnd() < 0.52;
    if (isRing) {
      const a = rnd() * TAU;
      const rr = 0.68 + (rnd() - 0.5) * 0.22 + Math.sin(a * 4.0) * 0.07;
      x = -1.25 + Math.cos(a) * rr * 1.12;
      y = 0.95 + Math.sin(a) * rr * 0.95;
      z = (rnd() - 0.5) * 0.55 + Math.cos(a * 2.0) * 0.16;
    } else {
      const s = rnd();
      const spineY = lerp(-0.15, 1.85, s);
      const spineX = -1.15 - s * 1.95 + Math.sin(s * 8.5) * 0.28;
      const spread = Math.pow(rnd(), 1.6) * (0.48 + 0.35 * s) * (rnd() < 0.5 ? -1 : 1);
      x = spineX + spread;
      y = spineY + Math.cos(s * 7.0) * 0.18 + (rnd() - 0.5) * 0.24;
      z = (rnd() - 0.5) * 0.85;
    }
    const ridge = clamp(1.0 - Math.abs(_nebTurb(x, y, z)), 0, 1);
    const hot = Math.pow(ridge, 2.0);
    const v = (0.72 + 0.68 * hot) * (0.82 + 0.36 * rnd());
    cr = lerp(0.95, 1.20, hot) * v;
    cg = lerp(0.48, 0.92, hot) * v;
    cb = lerp(0.10, 0.52, hot * hot) * v;
    gw = clamp(Math.hypot(x, y) / 4.2, 0.05, 0.95);
  } else if (q < 0.88) {
    // 3. 四大象限蝴蝶星云丝缕气柱（分形脊线偏置采样：塑造丝丝分明的电离发光云墙与暗尘埃纹理！）
    // 连抽两次取湍流脊值更高处，自然形成丝缕亮边与深邃云谷
    let bx = 0, by = 0, bz = 0, bestR = -1;
    for (let k = 0; k < 2; k++) {
      const lobe = Math.floor(rnd() * 4);
      const s = Math.pow(rnd(), 0.68);
      let ang;
      if (lobe === 0) ang = lerp(2.15, 3.05, rnd());       // 左上琥珀金翼
      else if (lobe === 1) ang = lerp(0.18, 1.12, rnd());  // 右上绯红玫瑰翼
      else if (lobe === 2) ang = lerp(-2.35, -1.05, rnd());// 下方冰青深渊气柱
      else ang = lerp(-0.75, 0.22, rnd());                 // 右下紫罗兰绯粉星纱
      const rad = 0.25 + s * (3.45 + 0.55 * Math.sin(ang * 3.0));
      const twist = Math.sin(rad * 1.4 + ang * 2.0) * 0.28;
      const tx = Math.cos(ang + twist * 0.22) * rad * 1.18;
      const ty = Math.sin(ang + twist * 0.22) * rad * 0.86;
      const tz = (rnd() - 0.5) * (1.35 - 0.18 * rad) + Math.sin(tx * 1.2 + ty * 1.4) * 0.32;
      const rVal = 1.0 - Math.abs(_nebTurb(tx * 0.85, ty * 0.85, tz * 0.85));
      if (rVal > bestR) { bestR = rVal; bx = tx; by = ty; bz = tz; }
    }
    x = bx; y = by; z = bz;
    const ridge = Math.pow(clamp(bestR, 0, 1), 1.85);
    const dustLane = smooth(0.32, 0.08, bestR); // 暗红棕星际尘埃裂谷对比

    // 按空间方位丝滑混合图四的四重宇宙色谱
    const wGold = smooth(-0.2, -1.6, x) * smooth(-0.4, 0.9, y);
    const wCrimson = smooth(-0.3, 1.5, x) * smooth(-0.3, 0.9, y);
    const wTeal = smooth(0.4, -0.9, y) * smooth(1.2, -1.2, x * 0.6);
    const wViolet = Math.max(0.05, 1.0 - wGold * 0.85 - wCrimson * 0.85 - wTeal * 0.85);
    const wSum = wGold + wCrimson + wTeal + wViolet + 1e-4;

    let baseR = (wGold * 1.06 + wCrimson * 1.04 + wTeal * 0.14 + wViolet * 0.72) / wSum;
    let baseG = (wGold * 0.62 + wCrimson * 0.26 + wTeal * 0.82 + wViolet * 0.24) / wSum;
    let baseB = (wGold * 0.16 + wCrimson * 0.34 + wTeal * 0.96 + wViolet * 0.88) / wSum;

    // 右上翼高光区偏暖香槟粉金（还原图四中上部那团璀璨金粉亮云峰！）
    const upperRightHot = smooth(0.2, 1.4, x) * smooth(0.2, 1.4, y) * ridge;
    baseR = lerp(baseR, 1.18, upperRightHot * 0.65);
    baseG = lerp(baseG, 0.86, upperRightHot * 0.65);
    baseB = lerp(baseB, 0.58, upperRightHot * 0.55);

    const lum = lerp(0.42, 1.28, ridge) * (1.0 - 0.58 * dustLane) * (0.80 + 0.40 * rnd());
    cr = baseR * lum; cg = baseG * lum; cb = baseB * lum;
    gw = clamp(Math.hypot(x, y, z * 0.5) / 4.2, 0.02, 0.98);
  } else {
    // 4. 镶嵌在星云中的璀璨深空十字芒恒星（蓝白超巨星 + 琥珀金亮星 + 绯粉新星）
    const a = rnd() * TAU;
    const rad = Math.pow(rnd(), 0.58) * 3.85;
    x = Math.cos(a) * rad * 1.18 + (rnd() - 0.5) * 0.4;
    y = Math.sin(a) * rad * 0.86 + (rnd() - 0.5) * 0.4;
    z = (rnd() - 0.5) * 1.65;
    const stype = rnd();
    const v = 1.08 + 0.48 * rnd();
    if (stype < 0.48) { cr = 0.84 * v; cg = 0.94 * v; cb = 1.20 * v; }
    else if (stype < 0.78) { cr = 1.18 * v; cg = 0.90 * v; cb = 0.58 * v; }
    else { cr = 1.15 * v; cg = 0.62 * v; cb = 0.84 * v; }
    gw = 2.0 + clamp(rad / 4.2, 0.01, 0.98); // >=2.0 标记为锐利闪烁恒星
  }

  // 轻微立体倾角，居中悬浮于 y≈2.28
  const tiltX = 0.18, cx = Math.cos(tiltX), sx = Math.sin(tiltX);
  out[0] = x * 0.95;
  out[1] = 2.28 + (y * cx - z * sx) * 0.95;
  out[2] = (y * sx + z * cx) * 0.95;
  if (colOut) {
    colOut[0] = cr; colOut[1] = cg; colOut[2] = cb; colOut[3] = gw;
  }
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
  // 参考图三：四鹿齐奔 · 皇家巴洛克金浮雕雪橇 + 挥手致意圣诞老人 + 满载礼盒拐杖糖 + 车尾暖光宫灯 + 银白星云尾迹
  const q = rnd();
  let lx = 0, ly = 0, lz = 0;
  let cr = 0.96, cg = 0.80, cb = 0.42, tag = 6.0;
  const v = 0.85 + 0.32 * rnd();

  if (q < 0.44) {
    // ============ 1. 2×2 双排并列腾空飞驰的 4 只写实白鬃皇冠大角极地驯鹿 ============
    const deer = Math.floor(rnd() * 4); // 0:前排前景, 1:前排后景, 2:后排前景, 3:后排后景
    const DEER_POS = [
      [-1.98,  0.05,  0.34],
      [-2.36,  0.15, -0.30],
      [-0.78, -0.05,  0.32],
      [-1.16,  0.05, -0.28],
    ];
    const dp = DEER_POS[deer];
    const ox = dp[0], oy = dp[1], oz = dp[2];
    const isBackRow = (deer === 1 || deer === 3);
    const deerBase = 1.0 + deer;
    const scD = 0.86; // 写实修长体态缩放
    const dq = rnd();

    if (dq < 0.30) {
      // 修长健美驯鹿躯干（灰褐暖棕背毛 + 雪白肚皮 + 臀侧金色星光斑点 + 十字金边皮挽具）
      _ellipsoid(rnd, 0, 0, 0, 0.48 * scD, 0.22 * scD, 0.19 * scD, 0.58, out);
      const belly = smooth(-0.02 * scD, -0.17 * scD, out[1]);
      // 挽具胸带与背带（复刻图三驯鹿身上的黑金雕花皮带！）
      const onGirth = Math.abs(out[0] + 0.12 * scD) < 0.036 || Math.abs(out[0] - 0.10 * scD) < 0.032;
      const onChestStrap = Math.abs(out[1] + 0.02 * scD) < 0.032 && out[0] < 0.12 * scD;
      if ((onGirth || onChestStrap) && Math.hypot(out[1], out[2]) > 0.12) {
        if (rnd() < 0.42) { cr = 1.02; cg = 0.82; cb = 0.32; }
        else { cr = 0.18; cg = 0.12; cb = 0.08; }
      } else {
        cr = lerp(0.52, 0.94, belly);
        cg = lerp(0.37, 0.90, belly);
        cb = lerp(0.26, 0.84, belly);
        if (out[0] > -0.05 && out[1] > 0 && rnd() < 0.10) { cr = 1.02; cg = 0.94; cb = 0.80; }
      }
      tag = deerBase + clamp((-out[0] / scD + 0.48) * 0.35, 0.02, 0.34);
      lx = ox + out[0]; ly = oy + out[1]; lz = oz + out[2];
    } else if (dq < 0.48) {
      // 标志性蓬松雪白颈前长鬃毛（White Chest Ruff，图三极地驯鹿最醒目的洁白厚胸毛！）+ 昂扬脖颈
      if (rnd() < 0.52) {
        // 颈前至胸口垂落的丰厚纯白长鬃毛团
        const t = rnd();
        _ellipsoid(rnd, lerp(-0.32, -0.50, t) * scD, lerp(-0.04, 0.26, t) * scD, 0, 0.17 * scD, 0.19 * scD, 0.16 * scD, 0.35, out);
        cr = 0.97; cg = 0.95; cb = 0.92;
        tag = deerBase + lerp(0.32, 0.56, t);
      } else {
        const t = _segCapsule(rnd, -0.32 * scD, 0.06 * scD, 0, -0.56 * scD, 0.45 * scD, 0, 0.14 * scD, 0.095 * scD, out);
        cr = lerp(0.54, 0.88, 1 - t * 0.5); cg = lerp(0.39, 0.84, 1 - t * 0.5); cb = lerp(0.28, 0.78, 1 - t * 0.5);
        tag = deerBase + lerp(0.34, 0.66, t);
      }
      lx = ox + out[0]; ly = oy + out[1]; lz = oz + out[2];
    } else if (dq < 0.62) {
      // 写实俊朗鹿头 + 深褐色修长吻部 + 黑亮眼睛 + 竖耳
      const hq = rnd();
      if (hq < 0.46) {
        _ellipsoid(rnd, -0.60 * scD, 0.52 * scD, 0, 0.155 * scD, 0.135 * scD, 0.125 * scD, 0.55, out);
        cr = 0.46; cg = 0.33; cb = 0.24;
      } else if (hq < 0.78) {
        const t = _segCapsule(rnd, -0.66 * scD, 0.49 * scD, 0, -0.88 * scD, 0.42 * scD, 0, 0.088 * scD, 0.054 * scD, out);
        // 鼻吻前端深黑褐带一点白鼻圈（写实极地驯鹿面部！）
        if (t > 0.78) { cr = 0.16; cg = 0.12; cb = 0.11; }
        else { cr = 0.34; cg = 0.23; cb = 0.17; }
      } else if (hq < 0.86) {
        const es = rnd() < 0.5 ? -1 : 1;
        _ellipsoid(rnd, -0.65 * scD, 0.54 * scD, es * 0.105 * scD, 0.025, 0.025, 0.022, 0.2, out);
        cr = 0.08; cg = 0.07; cb = 0.08;
      } else {
        const es = rnd() < 0.5 ? -1 : 1;
        _segCapsule(rnd, -0.51 * scD, 0.60 * scD, es * 0.09 * scD, -0.38 * scD, 0.74 * scD, es * 0.19 * scD, 0.034, 0.015, out);
        cr = 0.52; cg = 0.38; cb = 0.28;
      }
      tag = deerBase + 0.74;
      lx = ox + out[0]; ly = oy + out[1]; lz = oz + out[2];
    } else if (dq < 0.82) {
      // 超修长高耸皇冠多叉大鹿角（复刻图三直插极光夜空的宏伟弧形大鹿角！）
      const side = rnd() < 0.5 ? -1 : 1;
      const br = rnd();
      let sA = 0.5;
      if (br < 0.48) {
        // 大弧度向后再向上高扬的主角干
        const s = rnd(); sA = s;
        const ax = (-0.56 + s * 0.32 - Math.sin(s * Math.PI) * 0.14) * scD;
        const ay = (0.62 + Math.pow(s, 0.86) * 0.82) * scD;
        const az = side * lerp(0.06, 0.28, Math.pow(s, 0.8)) * scD;
        _ellipsoid(rnd, ax, ay, az, 0.020, 0.020, 0.020, 0.2, out);
      } else if (br < 0.64) {
        // 向前探出的眉枝（Brow tine）
        sA = 0.3 + 0.25 * _segCapsule(rnd, -0.58 * scD, 0.72 * scD, side * 0.09 * scD, -0.78 * scD, 0.86 * scD, side * 0.12 * scD, 0.017, 0.010, out);
      } else if (br < 0.80) {
        // 中前高叉枝
        sA = 0.55 + 0.25 * _segCapsule(rnd, -0.54 * scD, 0.95 * scD, side * 0.16 * scD, -0.66 * scD, 1.24 * scD, side * 0.20 * scD, 0.017, 0.010, out);
      } else if (br < 0.92) {
        // 中后高叉枝
        sA = 0.72 + 0.22 * _segCapsule(rnd, -0.42 * scD, 1.15 * scD, side * 0.22 * scD, -0.48 * scD, 1.44 * scD, side * 0.26 * scD, 0.016, 0.010, out);
      } else {
        // 皇冠顶叉
        sA = 0.85 + 0.14 * _segCapsule(rnd, -0.31 * scD, 1.30 * scD, side * 0.25 * scD, -0.20 * scD, 1.50 * scD, side * 0.30 * scD, 0.015, 0.009, out);
      }
      cr = 0.92; cg = 0.82; cb = 0.66;
      tag = deerBase + lerp(0.76, 0.96, sA);
      lx = ox + out[0]; ly = oy + out[1]; lz = oz + out[2];
    } else if (dq < 0.97) {
      // 修长矫健的四条鹿腿（共 4×4=16 条独立错拍踏步鹿腿！）
      const leg = Math.floor(rnd() * 4);
      const side = (leg % 2 === 0) ? 1 : -1;
      const zLeg = side * 0.105 * scD;
      const upper = rnd() < 0.52;
      let tSeg = 0;
      if (leg < 2) {
        if (upper) tSeg = _segCapsule(rnd, -0.34 * scD, -0.09 * scD, zLeg, -0.39 * scD, -0.36 * scD, zLeg, 0.062 * scD, 0.038 * scD, out) * 0.5;
        else tSeg = 0.5 + _segCapsule(rnd, -0.39 * scD, -0.36 * scD, zLeg, -0.36 * scD, -0.64 * scD, zLeg, 0.036 * scD, 0.026 * scD, out) * 0.5;
      } else {
        if (upper) tSeg = _segCapsule(rnd, 0.34 * scD, -0.06 * scD, zLeg, 0.42 * scD, -0.36 * scD, zLeg, 0.070 * scD, 0.040 * scD, out) * 0.5;
        else tSeg = 0.5 + _segCapsule(rnd, 0.42 * scD, -0.36 * scD, zLeg, 0.39 * scD, -0.65 * scD, zLeg, 0.038 * scD, 0.026 * scD, out) * 0.5;
      }
      if (tSeg > 0.84) { cr = 0.14; cg = 0.12; cb = 0.11; }
      else if (tSeg > 0.74) { cr = 0.88; cg = 0.84; cb = 0.78; } // 蹄腕上方一圈白毛细节！
      else { cr = lerp(0.48, 0.32, tSeg); cg = lerp(0.34, 0.22, tSeg); cb = lerp(0.24, 0.15, tSeg); }
      tag = 10.0 + deer * 4.0 + leg + clamp(tSeg, 0.01, 0.98);
      lx = ox + out[0]; ly = oy + out[1]; lz = oz + out[2];
    } else {
      // 雪白翘尾
      _segCapsule(rnd, 0.46 * scD, 0.08 * scD, 0, 0.57 * scD, 0.18 * scD, 0, 0.044, 0.024, out);
      cr = 0.96; cg = 0.94; cb = 0.90;
      tag = deerBase + 0.01;
      lx = ox + out[0]; ly = oy + out[1]; lz = oz + out[2];
    }
    if (isBackRow) { cr *= 0.88; cg *= 0.89; cb *= 0.92; }

  } else if (q < 0.48) {
    // ============ 2. 贯穿前后四只驯鹿直达雪橇的双排金色长缰绳 ============
    const side = rnd() < 0.5 ? 1 : -1;
    const s = rnd();
    const x0 = side > 0 ? -2.06 : -2.44;
    const y0 = side > 0 ?  0.03 :  0.13;
    const z0 = side > 0 ?  0.40 : -0.36;
    const x1 = 0.42, y1 = 0.04, z1 = side * 0.38;
    const sag = Math.sin(s * Math.PI * 2.0) * 0.055;
    lx = lerp(x0, x1, s) + (rnd() - 0.5) * 0.02;
    ly = lerp(y0, y1, s) - Math.abs(sag) + (rnd() - 0.5) * 0.02;
    lz = lerp(z0, z1, s) + (rnd() - 0.5) * 0.02;
    cr = 0.98; cg = 0.78; cb = 0.34;
    tag = 5.0 + clamp(s, 0.01, 0.98);

  } else if (q < 0.67) {
    // ============ 3. 热情招手微笑的 3D 圣诞老人（左手拉缰绳 + 右手高举向观众欢快挥手！） ============
    const sx = 1.32, sy = 0.24;
    const sq = rnd();
    if (sq < 0.32) {
      // 红大衣躯干 + 纯白厚毛领 + 黑色宽腰带与亮金方框扣
      _ellipsoid(rnd, sx, sy + 0.10, 0.02, 0.36, 0.40, 0.36, 0.62, out);
      lx = out[0]; ly = out[1]; lz = out[2];
      const relY = ly - (sy + 0.10), relX = lx - sx;
      if (Math.abs(relY + 0.05) < 0.058) {
        const bz = lz - 0.16;
        if (relX < -0.18 && Math.abs(bz) < 0.10 && (Math.abs(relY + 0.05) > 0.028 || Math.abs(bz) > 0.052)) {
          cr = 1.06; cg = 0.86; cb = 0.28;
        } else {
          cr = 0.10; cg = 0.10; cb = 0.13;
        }
      } else if (relY < -0.25 || (relX < -0.22 && Math.abs(lz - 0.14) < 0.075 && relY > -0.05)) {
        cr = 0.98; cg = 0.98; cb = 1.00;
      } else {
        cr = 0.90; cg = 0.11; cb = 0.13;
      }
    } else if (sq < 0.50) {
      // 双臂：左手向前稳握缰绳；右手高高举向右前上方（朝向观众）热情挥手致意！（复刻图三经典动作！）
      const isWaveArm = rnd() < 0.58;
      if (isWaveArm) {
        // 高举挥手的右臂（肩 → 肘 → 举起的手套手掌）
        const upper = rnd() < 0.48;
        let tA = 0;
        if (upper) {
          tA = _segCapsule(rnd, sx - 0.12, sy + 0.35, -0.28, sx - 0.46, sy + 0.46, -0.34, 0.098, 0.082, out) * 0.5;
        } else {
          tA = 0.5 + _segCapsule(rnd, sx - 0.46, sy + 0.46, -0.34, sx - 0.62, sy + 0.78, -0.26, 0.082, 0.072, out) * 0.5;
        }
        lx = out[0]; ly = out[1]; lz = out[2];
        if (tA > 0.80) { cr = 0.12; cg = 0.12; cb = 0.15; }      // 黑色五指手套
        else if (tA > 0.65) { cr = 0.99; cg = 0.99; cb = 1.02; } // 纯白毛绒袖口
        else { cr = 0.92; cg = 0.12; cb = 0.13; }
        tag = 6.55 + clamp(tA, 0, 1) * 0.30; // 挥手动画专属编码
      } else {
        // 向前握缰的左臂
        const tA = _segCapsule(rnd, sx - 0.02, sy + 0.33, 0.30, sx - 0.44, sy + 0.24, 0.24, 0.098, 0.072, out);
        lx = out[0]; ly = out[1]; lz = out[2];
        if (tA > 0.78) { cr = 0.12; cg = 0.12; cb = 0.15; }
        else if (tA > 0.62) { cr = 0.99; cg = 0.99; cb = 1.02; }
        else { cr = 0.90; cg = 0.12; cb = 0.13; }
        tag = 6.10 + clamp(tA, 0, 1) * 0.32;
      }
    } else if (sq < 0.72) {
      // 丰满蓬松的雪白长胡子 + 八字白胡须（微朝向观众侧 +Z）
      const bq = rnd();
      if (bq < 0.68) _ellipsoid(rnd, sx - 0.14, sy + 0.45, 0.08, 0.19, 0.21, 0.22, 0.38, out);
      else {
        const side = rnd() < 0.5 ? -1 : 1;
        _ellipsoid(rnd, sx - 0.12, sy + 0.53, 0.08 + side * 0.13, 0.11, 0.12, 0.10, 0.35, out);
      }
      lx = out[0]; ly = out[1]; lz = out[2];
      cr = 0.99; cg = 0.99; cb = 1.02;
    } else if (sq < 0.84) {
      // 慈祥红润圆脸蛋 + 鼻头 + 笑眼
      const fq = rnd();
      if (fq < 0.74) {
        _ellipsoid(rnd, sx - 0.06, sy + 0.63, 0.04, 0.20, 0.18, 0.19, 0.60, out);
        cr = 1.00; cg = 0.75; cb = 0.62;
      } else if (fq < 0.88) {
        _ellipsoid(rnd, sx - 0.23, sy + 0.62, 0.12, 0.044, 0.040, 0.044, 0.2, out);
        cr = 1.02; cg = 0.45; cb = 0.39;
      } else {
        const es = rnd() < 0.5 ? -1 : 1;
        _ellipsoid(rnd, sx - 0.19 + es * 0.04, sy + 0.68, 0.12 + es * 0.07, 0.024, 0.024, 0.022, 0.15, out);
        cr = 0.09; cg = 0.08; cb = 0.08;
      }
      lx = out[0]; ly = out[1]; lz = out[2];
    } else {
      // 圣诞红帽 + 厚白绒帽檐 + 帽尖白绒球
      const hq = rnd();
      if (hq < 0.42) {
        const a = rnd() * TAU, b = rnd() * TAU;
        const R = 0.21, rr = 0.064 * Math.sqrt(rnd());
        const cx = (R + rr * Math.cos(b)) * Math.cos(a), cy = rr * Math.sin(b), cz = (R + rr * Math.cos(b)) * Math.sin(a);
        lx = sx - 0.05 + cx * 0.96 - cy * 0.22;
        ly = sy + 0.75 + cx * 0.22 + cy * 0.96;
        lz = cz + 0.04;
        cr = 0.99; cg = 0.99; cb = 1.02;
      } else if (hq < 0.85) {
        const s = rnd();
        _ellipsoid(rnd, sx - 0.04 + Math.pow(s, 1.3) * 0.34, sy + 0.78 + Math.sin(s * 2.1) * 0.24, 0.02 - s * 0.05, lerp(0.19, 0.042, s), lerp(0.19, 0.042, s), lerp(0.19, 0.042, s), 0.5, out);
        lx = out[0]; ly = out[1]; lz = out[2];
        cr = 0.92; cg = 0.11; cb = 0.13;
      } else {
        _ellipsoid(rnd, sx + 0.33, sy + 0.90, -0.04, 0.082, 0.082, 0.082, 0.25, out);
        lx = out[0]; ly = out[1]; lz = out[2];
        cr = 1.02; cg = 1.01; cb = 1.00;
      }
    }

  } else if (q < 0.90) {
    // ============ 4. 巴洛克暗金雕花皇家雪橇 + 双轨古铜金滑撬 + 满舱礼盒拐杖糖 + 车尾暖光古典宫灯 ============
    const lq = rnd();
    if (lq < 0.50) {
      // 深胡桃木船身 + 华丽巴洛克金色卷草涡卷浮雕与天鹅颈卷边（复刻图三古典雕花木雪橇！）
      const sub = rnd();
      if (sub < 0.26) {
        // 船舷上下沿璀璨金色雕花包边 + 前端天鹅颈大涡卷
        const side = rnd() < 0.5 ? -1 : 1;
        const u = rnd();
        lx = lerp(0.38, 2.48, u) + Math.pow(u, 2.1) * 0.14;
        const halfW = lerp(0.39, 0.46, Math.sin(u * 2.1) * 0.5 + 0.5);
        const yBot = u < 0.18 ? lerp(0.18, -0.26, u / 0.18) : (u > 0.85 ? lerp(-0.26, -0.14, (u - 0.85) / 0.15) : -0.26);
        const yTop = u < 0.34 ? lerp(0.24, 0.06, Math.sin((u / 0.34) * Math.PI * 0.5)) : lerp(0.06, 0.64, Math.pow((u - 0.34) / 0.66, 1.15));
        if (u < 0.09 && rnd() < 0.55) {
          // 前唇优雅内卷巴洛克金涡卷
          const ca = rnd() * TAU * 0.85;
          lx = 0.44 + Math.cos(ca) * 0.11; ly = 0.14 + Math.sin(ca) * 0.11; lz = side * halfW;
        } else {
          ly = (rnd() < 0.72 ? yTop : yBot) + (rnd() - 0.5) * 0.032;
          lz = side * halfW + (rnd() - 0.5) * 0.028;
        }
        cr = 1.02; cg = 0.80; cb = 0.30;
      } else {
        // 深胡桃古铜木侧板 + 侧面巴洛克金色卷草浮雕纹
        const u = Math.pow(rnd(), 0.80);
        lx = lerp(0.38, 2.48, u) + Math.pow(u, 2.1) * 0.14;
        const halfW = lerp(0.39, 0.46, Math.sin(u * 2.1) * 0.5 + 0.5);
        const yBot = u < 0.18 ? lerp(0.18, -0.26, u / 0.18) : (u > 0.85 ? lerp(-0.26, -0.14, (u - 0.85) / 0.15) : -0.26);
        const yTop = u < 0.34 ? lerp(0.24, 0.06, Math.sin((u / 0.34) * Math.PI * 0.5)) : lerp(0.06, 0.64, Math.pow((u - 0.34) / 0.66, 1.15));
        if (rnd() < 0.82) {
          const side = rnd() < 0.60 ? 1 : -1;
          const vH = rnd();
          ly = lerp(yBot, yTop, vH);
          lz = side * halfW + (rnd() - 0.5) * 0.028;
          // 巴洛克卷草浮雕曲线纹理判定
          const filigree = Math.sin((lx - 0.5) * 7.5 + Math.cos(ly * 9.0) * 1.4) * Math.cos(vH * 6.28);
          if (filigree > 0.62) {
            cr = 0.96; cg = 0.74; cb = 0.28;
          } else {
            cr = 0.34; cg = 0.19; cb = 0.09;
          }
        } else {
          ly = u > 0.86 ? lerp(yBot, yTop, rnd()) : (yBot + (rnd() - 0.5) * 0.03);
          lz = (rnd() * 2 - 1) * halfW;
          cr = 0.28; cg = 0.15; cb = 0.08;
        }
      }
    } else if (lq < 0.68) {
      // 双轨古铜金弧形长滑撬 + 弧形雕花支架
      const side = rnd() < 0.5 ? -1 : 1;
      lz = side * 0.44 + (rnd() - 0.5) * 0.028;
      const rq = rnd();
      if (rq < 0.24) {
        const a = lerp(-Math.PI * 0.5, Math.PI * 0.85, rnd());
        lx = 0.34 - Math.cos(a) * 0.24 + (rnd() - 0.5) * 0.025;
        ly = -0.30 + Math.sin(a) * 0.24 + (rnd() - 0.5) * 0.025;
      } else if (rq < 0.80) {
        const u = rnd();
        lx = lerp(0.32, 2.62, u);
        ly = -0.54 + (u > 0.86 ? Math.pow((u - 0.86) / 0.14, 1.8) * 0.15 : 0) + (rnd() - 0.5) * 0.028;
      } else {
        const px = [0.72, 1.45, 2.15][Math.floor(rnd() * 3)];
        lx = px + (rnd() - 0.5) * 0.04;
        ly = lerp(-0.54, -0.25, rnd());
      }
      cr = 0.88; cg = 0.68; cb = 0.28;
    } else if (lq < 0.90) {
      // 前舱与后舱满满的彩色丝带礼盒堆（复刻图三圣诞老人身前身后塞满礼物的丰盛感！）
      const boxes = [
        { x: 0.78, y: 0.18, z: 0.12, s: 0.15, c: [0.12, 0.58, 0.38], r: [0.95, 0.20, 0.18] },
        { x: 1.86, y: 0.32, z: 0.16, s: 0.19, c: [0.88, 0.14, 0.16], r: [1.02, 0.84, 0.32] },
        { x: 1.98, y: 0.60, z: 0.02, s: 0.18, c: [0.96, 0.76, 0.20], r: [0.92, 0.14, 0.16] },
        { x: 2.24, y: 0.46, z: 0.14, s: 0.18, c: [0.14, 0.62, 0.42], r: [1.02, 0.84, 0.30] },
        { x: 1.92, y: 0.38, z: -0.18, s: 0.17, c: [0.92, 0.28, 0.36], r: [1.00, 0.85, 0.34] },
      ];
      const bx = boxes[Math.floor(rnd() * boxes.length)];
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
      const isRib = (Math.abs(dx) < 0.035 && Math.abs(dy) > bx.s * 0.18) || (Math.abs(dz) < 0.035);
      const col = isRib ? bx.r : bx.c;
      cr = col[0]; cg = col[1]; cb = col[2];
    } else {
      // 车尾悬挂的暖光古典小宫灯（复刻图三雪橇最右端悬挂的明亮暖黄小提灯！）
      const lsub = rnd();
      if (lsub < 0.18) {
        // 船尾弯钩灯架
        _segCapsule(rnd, 2.56, 0.58, 0, 2.76, 0.52, 0, 0.022, 0.018, out);
        lx = out[0]; ly = out[1]; lz = out[2];
        cr = 0.85; cg = 0.66; cb = 0.26;
      } else if (lsub < 0.76) {
        // 明亮暖金发光灯芯与玻璃灯罩
        _ellipsoid(rnd, 2.76, 0.34, 0, 0.085, 0.125, 0.085, 0.15, out);
        lx = out[0]; ly = out[1]; lz = out[2];
        cr = 1.28; cg = 0.96; cb = 0.44;
      } else {
        // 宫灯上下金属帽盖
        const topCap = rnd() < 0.55;
        _ellipsoid(rnd, 2.76, topCap ? 0.47 : 0.21, 0, 0.105, 0.028, 0.105, 0.4, out);
        lx = out[0]; ly = out[1]; lz = out[2];
        cr = 0.35; cg = 0.24; cb = 0.12;
      }
      tag = 6.92;
    }

  } else {
    // ============ 5. 驯鹿蹄下与雪橇尾后翻涌的梦幻银白极光星尘云海 ============
    const s = rnd();
    const side = (rnd() < 0.5 ? -1 : 1) * 0.38 + (rnd() - 0.5) * 0.45;
    lx = -1.85 + (rnd() - 0.5) * 0.25;
    ly = -0.52 + (rnd() - 0.5) * 0.12;
    lz = side;
    tag = 7.0 + clamp(s, 0.005, 0.995);
    const icy = rnd();
    cr = lerp(0.84, 1.06, icy);
    cg = lerp(0.94, 0.96, icy);
    cb = lerp(1.12, 0.82, icy);
  }

  // 整体缩放 0.84 适配四鹿修长编队，腾空微仰约 6.5°，居中悬浮于 y≈2.15
  const tilt = 0.115, ct = Math.cos(tilt), st = Math.sin(tilt);
  const scaleAll = 0.84;
  out[0] = (lx * ct + ly * st) * scaleAll + 0.10;
  out[1] = 2.15 + (-lx * st + ly * ct) * scaleAll;
  out[2] = lz * scaleAll;
  if (colOut) {
    colOut[0] = cr * v;
    colOut[1] = cg * v;
    colOut[2] = cb * v;
    colOut[3] = tag;
  }
  return out;
}

// 爱心造型（参考图二）：流光霓虹多维交织丝带星云心（28 股 3D 缠绕青蓝/洋红/电光紫/暖金丝带 + 心顶双旋内卷 + 心尖高能光束 + 飞舞星火）
function _heartCurve(t, out2) {
  const st = Math.sin(t);
  out2[0] = 16 * st * st * st * 0.106;
  out2[1] = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.106;
}
function genHeartPoint(rnd, out, colOut) {
  const q = rnd();
  const S = 1.18, cy = 2.15;
  let x = 0, y = 0, z = 0;
  let cr = 1.0, cg = 0.4, cb = 0.9, hw = 0.5;
  const h2 = [0, 0], hNext = [0, 0];

  if (q < 0.66) {
    // 1. 28 股 3D 螺旋编织的流光霓虹能量丝带（中心通透镂空，轮廓丝丝分明！）
    const strands = 28;
    const si = Math.floor(rnd() * strands);
    const t = rnd() * TAU;
    _heartCurve(t, h2);
    _heartCurve(t + 0.02, hNext);
    let tx = hNext[0] - h2[0], ty = hNext[1] - h2[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl; ty /= tl;
    const nx = -ty, ny = tx; // 平面外法线

    // 靠近底部心尖（t≈π）与顶部中心凹槽（t≈0/2π）时丝带收束聚焦成高能亮尖！
    const dTip = Math.abs(t - Math.PI);
    const dCleft = Math.min(t, TAU - t);
    const pinch = smooth(0.0, 0.42, dTip) * (0.35 + 0.65 * smooth(0.0, 0.35, dCleft));

    const phase = (si / strands) * TAU + t * (3.0 + (si % 3));
    const tubeR = (0.06 + 0.24 * ((si * 7.13) % 1)) * pinch;
    const jitter = (rnd() - 0.5) * 0.024;
    const offN = Math.cos(phase) * tubeR + jitter;
    const offZ = Math.sin(phase) * tubeR * 1.15 + (rnd() - 0.5) * 0.028;

    x = (h2[0] + nx * offN) * S;
    y = cy + (h2[1] + 0.24 + ny * offN) * S;
    z = offZ * S;

    // 四重霓虹流光配色：电光青蓝 / 霓虹洋红 / 梦幻紫罗兰 / 暖金流火
    const palIdx = si % 4;
    if (palIdx === 0) { cr = 0.12; cg = 0.90; cb = 1.12; }
    else if (palIdx === 1) { cr = 1.12; cg = 0.22; cb = 0.82; }
    else if (palIdx === 2) { cr = 0.56; cg = 0.28; cb = 1.12; }
    else { cr = 1.12; cg = 0.78; cb = 0.34; }

    // 心尖与心顶凹槽交汇处增亮为炽白粉紫高光核心
    const hotSpot = smooth(0.32, 0.0, dTip) * 0.75 + smooth(0.24, 0.0, dCleft) * 0.65;
    cr = lerp(cr, 1.22, hotSpot);
    cg = lerp(cg, 0.92, hotSpot);
    cb = lerp(cb, 1.15, hotSpot);
    const v = 0.80 + 0.48 * rnd();
    cr *= v; cg *= v; cb *= v;
    hw = clamp(t / TAU, 0.002, 0.998);
  } else if (q < 0.78) {
    // 2. 心顶双峰向内优雅下卷的如意旋涡流线 + 内部柔美回旋细丝（精准复刻图二心腔内部双涡卷！）
    const side = rnd() < 0.5 ? -1 : 1;
    const sub = rnd();
    const s = rnd();
    if (sub < 0.65) {
      // 顶部凹槽向左右心室下卷的双螺旋涡卷
      const a = lerp(Math.PI * 0.55, Math.PI * 2.45, s);
      const r = lerp(0.46, 0.10, Math.pow(s, 0.85));
      x = side * (0.36 + Math.cos(a) * r * 0.85) * S + (rnd() - 0.5) * 0.03;
      y = cy + (0.48 + Math.sin(a) * r * 0.92) * S + (rnd() - 0.5) * 0.03;
      z = Math.sin(s * 5.0 * side) * 0.18 + (rnd() - 0.5) * 0.03;
    } else {
      // 从底部心尖向内上方绽放的柔美双弧细丝
      const a = lerp(-Math.PI * 0.5, Math.PI * 0.65, s);
      const r = lerp(0.05, 0.78, s);
      x = side * Math.sin(s * Math.PI) * 0.72 * S + (rnd() - 0.5) * 0.035;
      y = cy + (-1.35 + s * 1.65 + Math.cos(a) * 0.15) * S;
      z = Math.cos(s * 4.0) * 0.20 + (rnd() - 0.5) * 0.035;
    }
    const isCyan = rnd() < 0.48;
    const v = 0.82 + 0.48 * rnd();
    cr = (isCyan ? 0.28 : 1.06) * v;
    cg = (isCyan ? 0.88 : 0.38) * v;
    cb = 1.10 * v;
    hw = clamp(s, 0.01, 0.99);
  } else if (q < 0.91) {
    // 3. 外围飞扬散逸的流光粒子弧线与朦胧蓝紫星云光晕
    const t = rnd() * TAU;
    _heartCurve(t, h2);
    const expand = 1.06 + Math.pow(rnd(), 0.7) * 0.36;
    const swirl = (rnd() - 0.5) * 0.32;
    x = (h2[0] * expand + swirl) * S;
    y = cy + (h2[1] * expand + 0.24 + (rnd() - 0.5) * 0.22) * S;
    z = (rnd() - 0.5) * 0.75 * S;
    const mixK = rnd();
    const v = 0.62 + 0.52 * rnd();
    cr = lerp(0.18, 0.98, mixK) * v;
    cg = lerp(0.72, 0.26, mixK) * v;
    cb = lerp(1.05, 0.96, mixK) * v;
    hw = clamp(t / TAU, 0.01, 0.99);
  } else {
    // 4. 点缀在丝带交汇处与外沿的璀璨暖金 / 亮粉大十字星芒（复刻图二闪耀的金色火流星点！）
    const t = rnd() * TAU;
    _heartCurve(t, h2);
    const expand = 0.88 + 0.34 * rnd();
    x = (h2[0] * expand + (rnd() - 0.5) * 0.16) * S;
    y = cy + (h2[1] * expand + 0.24 + (rnd() - 0.5) * 0.16) * S;
    z = (rnd() - 0.5) * 0.45 * S;
    const isGold = rnd() < 0.64;
    const v = 1.12 + 0.48 * rnd();
    cr = 1.18 * v;
    cg = (isGold ? 0.82 : 0.42) * v;
    cb = (isGold ? 0.32 : 0.95) * v;
    hw = 2.0 + clamp(t / TAU, 0.01, 0.99); // >=2.0 触发大颗闪亮星芒
  }

  out[0] = x; out[1] = y; out[2] = z;
  if (colOut) {
    colOut[0] = cr; colOut[1] = cg; colOut[2] = cb; colOut[3] = hw;
  }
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

// ---- 图一全系 4 款炫酷代码粒子圣诞树生成器（① 紫粉星芒汇聚 / ② 翡翠矩阵数据流瀑布 / ③ 炽金暖焰心雨 / ④ 全息冰蓝波浪网格）----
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

// 款式 ①（classic）：粒子汇聚版 · 紫粉星光圣诞树（紫金发光树干 + 纵向流光丝缕冲顶 + 宽阔紫金地面星海涟漪 + 漫天粉紫散景）
function genPinkConvergeParticle(rnd, out, colOut) {
  const q = rnd();
  let kind = 1, r = 0, g = 0, b = 0, sz = 0.034;
  if (q < 0.06) {
    // 扎实发光的紫金树干（从冰面稳稳立起伸入树冠内部）
    kind = 5;
    const h = rnd() * 1.40;
    const f = h / 1.40;
    const flare = Math.pow(Math.max(0, 1 - f * 2.0), 2.0) * 0.28;
    const rr = lerp(0.24, 0.11, f) * (0.58 + 0.42 * Math.sqrt(rnd())) + flare;
    const a = rnd() * TAU;
    out[0] = Math.cos(a) * rr; out[1] = h; out[2] = Math.sin(a) * rr;
    const v = 0.72 + 0.48 * rnd();
    r = 0.56 * v; g = 0.24 * v; b = 0.62 * v;
    sz = 0.034 + 0.018 * rnd();
  } else if (q < 0.58) {
    // 48 股纵向微旋汇聚粒子流丝缕：从抬高后的裙摆自下而上收束直冲树顶金星
    const strands = 48;
    const si = Math.floor(rnd() * strands);
    const u = Math.pow(rnd(), 0.76); // 0=树顶 → 1=树底外扩裙摆
    const flare = Math.pow(u, 1.08) * (1.0 + 0.34 * smooth(0.55, 1.0, u));
    const baseA = (si / strands) * TAU + u * 1.15 + Math.sin(si * 2.7) * 0.08;
    const spreadA = (rnd() - 0.5) * (0.055 + 0.085 * u);
    const rad = Math.max(0.025, TREE.R * 1.05 * flare) * (0.72 + 0.32 * Math.pow(rnd(), 0.55));
    const a = baseA + spreadA;
    out[0] = Math.cos(a) * rad;
    out[1] = lerp(TREE.H + 0.12, 0.88, u) + Math.sin(u * 30.0) * 0.045 + (rnd() - 0.5) * 0.04;
    out[2] = Math.sin(a) * rad;
    // 顶部渐变为暖金粉白，中下部为璀璨霓虹洋红/樱花粉/薰衣草紫
    const topGlow = smooth(0.24, 0.0, u);
    const coreGlow = smooth(0.45, 0.0, Math.abs(spreadA) / (0.055 + 0.085 * u));
    const hue = rnd();
    let cr = lerp(0.92, 1.08, hue), cg = lerp(0.24, 0.58, hue), cb = lerp(0.86, 1.04, 1 - hue * 0.4);
    cr = lerp(cr, 1.12, coreGlow * 0.45 + topGlow * 0.65);
    cg = lerp(cg, 0.90, coreGlow * 0.40 + topGlow * 0.75);
    cb = lerp(cb, 0.72, topGlow * 0.60);
    const v = 0.78 + 0.52 * rnd();
    r = cr * v; g = cg * v; b = cb * v;
    kind = rnd() < 0.18 ? 2 : 1;
    sz = kind === 2 ? (0.048 + 0.036 * rnd()) : (0.022 + 0.020 * rnd());
  } else if (q < 0.74) {
    // 3 条高能银粉 + 香槟金双螺旋星轨光带紧密缠绕上升，打破单调圆锥感
    const rib = Math.floor(rnd() * 3);
    const u = Math.pow(rnd(), 0.82);
    const ang = u * TAU * 5.2 + (rib * TAU) / 3 + (rnd() - 0.5) * 0.07;
    const rad = Math.max(0.06, TREE.R * 1.12 * Math.pow(u, 0.94)) + (rnd() - 0.5) * 0.05;
    out[0] = Math.cos(ang) * rad;
    out[1] = lerp(TREE.H + 0.08, 0.86, u) + (rnd() - 0.5) * 0.05;
    out[2] = Math.sin(ang) * rad;
    const isGold = rib === 2;
    const v = 1.02 + 0.42 * rnd();
    r = (isGold ? 1.12 : 1.08) * v;
    g = (isGold ? 0.88 : 0.66) * v;
    b = (isGold ? 0.48 : 1.10) * v;
    kind = rnd() < 0.28 ? 2 : 4;
    sz = kind === 2 ? (0.046 + 0.032 * rnd()) : (0.024 + 0.016 * rnd());
  } else if (q < 0.91) {
    // 树底向外铺展的璀璨紫粉+香槟金地面星尘海洋（复刻图一①底部辽阔星光平面）
    const ring = Math.pow(rnd(), 0.62);
    const rad = 0.18 + ring * 3.75;
    const a = rnd() * TAU + ring * 1.6;
    const ripple = Math.sin(rad * 5.2 - a * 2.0) * 0.035 * (1 - ring * 0.5);
    out[0] = Math.cos(a) * rad;
    out[1] = 0.03 + Math.abs(ripple) + rnd() * 0.05 * (1 - ring * 0.6);
    out[2] = Math.sin(a) * rad;
    const isGold = rnd() < (0.22 + 0.36 * ring);
    const centerBoost = smooth(1.6, 0.15, rad);
    const v = (0.68 + 0.58 * rnd()) * (1.0 - 0.38 * ring + 0.45 * centerBoost);
    if (isGold) { r = 1.06 * v; g = 0.82 * v; b = 0.42 * v; }
    else { r = lerp(0.96, 1.10, centerBoost) * v; g = lerp(0.34, 0.72, centerBoost) * v; b = 1.02 * v; }
    kind = rnd() < 0.20 ? 2 : 1;
    sz = kind === 2 ? (0.044 + 0.034 * rnd()) : (0.020 + 0.018 * rnd());
  } else {
    // 四周空气中悬浮飞舞的梦幻粉金大散景星点
    const a = rnd() * TAU;
    const u = rnd();
    const rad = (0.45 + TREE.R * 1.35 * Math.pow(u, 0.8)) * (0.85 + 0.75 * rnd());
    out[0] = Math.cos(a) * rad;
    out[1] = 0.25 + rnd() * (TREE.H + 0.35);
    out[2] = Math.sin(a) * rad;
    const gold = rnd() < 0.42;
    const v = 0.90 + 0.48 * rnd();
    r = 1.05 * v; g = (gold ? 0.84 : 0.46) * v; b = (gold ? 0.46 : 0.96) * v;
    kind = 2;
    sz = 0.052 + 0.048 * rnd();
  }
  colOut[0] = r; colOut[1] = g; colOut[2] = b; colOut[3] = kind;
  return sz;
}

// 款式 ②（golden）：数据流瀑布版 · 赛博翡翠矩阵圣诞树（蓬松荧光翠绿团簇树冠 + 盘旋青翠能量涡流带 + 实时垂直下落 Matrix 数据雨）
function genGoldenParticle(rnd, out, colOut) {
  const q = rnd();
  let kind = 1, r = 0, g = 0, b = 0, sz = 0.034;
  if (q < 0.055) {
    // 赛博荧光脉络树干与树根能量流
    kind = 5;
    const h = rnd() * 1.45;
    const f = h / 1.45;
    const rootArm = Math.floor(rnd() * 6);
    const flare = Math.pow(Math.max(0, 1 - f * 2.2), 2.0) * 0.48;
    const a = (rootArm / 6) * TAU + (rnd() - 0.5) * (h < 0.4 ? 0.45 : 0.9);
    const rr = lerp(0.22, 0.10, f) * (0.5 + 0.5 * rnd()) + flare;
    out[0] = Math.cos(a) * rr; out[1] = h; out[2] = Math.sin(a) * rr;
    const v = 0.75 + 0.55 * rnd();
    r = 0.10 * v; g = 0.78 * v; b = 0.38 * v;
    sz = 0.032 + 0.018 * rnd();
  } else if (q < 0.62) {
    // 饱满蓬松的层叠 3D 荧光翡翠粒子团簇（复刻图一②丰茂立体的云团状发光绿树冠）
    const tiers = 11;
    const ti = Math.min(tiers - 1, Math.floor(Math.pow(rnd(), 0.74) * tiers));
    const tf = (ti + 0.45) / tiers; // 0=顶 1=底
    const puffs = 5 + Math.floor(tf * 11);
    const pi = Math.floor(rnd() * puffs);
    const a0 = (pi / puffs) * TAU + ti * 1.37;
    const ringR = TREE.R * 0.94 * Math.pow(tf, 0.88) * (0.45 + 0.55 * Math.pow(rnd(), 0.45));
    const cy = lerp(TREE.H - 0.05, 0.92, tf);
    const puffR = lerp(0.14, 0.34, tf);
    _ellipsoid(rnd, Math.cos(a0) * ringR, cy, Math.sin(a0) * ringR, puffR, puffR * 0.78, puffR, 0.20, out);
    // 团簇外缘高亮荧光嫩绿，内部深邃翡翠绿
    const distOut = Math.hypot(out[0], out[2]) / Math.max(0.15, TREE.R * Math.pow(tf, 0.88));
    const rim = clamp(distOut * 0.85 + rnd() * 0.25, 0, 1);
    const v = 0.72 + 0.58 * rnd();
    r = lerp(0.03, 0.34, rim * rim) * v;
    g = lerp(0.48, 1.08, rim) * v;
    b = lerp(0.18, 0.56, rim * 0.8) * v;
    kind = rnd() < 0.14 ? 2 : 0;
    sz = kind === 2 ? (0.046 + 0.034 * rnd()) : (0.026 + 0.022 * rnd());
  } else if (q < 0.83) {
    // 树底与树身外围盘旋飞舞的 3 股青翠流光能量丝带涡流 + 2 道倾斜赛博全息轨道环
    if (rnd() < 0.25) {
      const ringIdx = rnd() < 0.5 ? 0 : 1;
      const a = rnd() * TAU;
      const rad = ringIdx === 0 ? 1.95 : 1.35;
      const tilt = ringIdx === 0 ? 0.34 : -0.38;
      const rx = Math.cos(a) * rad, rz = Math.sin(a) * rad;
      out[0] = rx;
      out[1] = (ringIdx === 0 ? 1.85 : 3.15) + rx * Math.sin(tilt) + (rnd() - 0.5) * 0.04;
      out[2] = rz * Math.cos(tilt);
      const v = 1.05 + 0.45 * rnd();
      r = 0.26 * v; g = 1.12 * v; b = 0.86 * v;
      kind = rnd() < 0.25 ? 2 : 4;
      sz = 0.026 + 0.018 * rnd();
    } else {
      const rib = Math.floor(rnd() * 3);
      const s = rnd();
      const ang = s * TAU * 2.15 + (rib * TAU) / 3;
      const rad = lerp(2.85, 0.45, Math.pow(s, 0.78)) + Math.sin(ang * 2.0) * 0.14;
      const cross = (rnd() - 0.5) * lerp(0.32, 0.08, s);
      out[0] = Math.cos(ang) * (rad + cross);
      out[1] = lerp(0.14, TREE.H * 0.82, Math.pow(s, 1.35)) + Math.sin(ang * 3.0) * 0.12 + (rnd() - 0.5) * 0.06;
      out[2] = Math.sin(ang) * (rad + cross);
      const edge = 1.0 - Math.min(1, Math.abs(cross) / 0.16);
      const v = (0.82 + 0.52 * edge) * (0.85 + 0.30 * rnd());
      r = lerp(0.08, 0.48, edge) * v;
      g = lerp(0.88, 1.12, edge) * v;
      b = lerp(0.52, 0.82, edge) * v;
      kind = edge > 0.75 ? 4 : 1;
      sz = 0.022 + 0.020 * rnd();
    }
  } else {
    // 垂直矩阵数据流瀑布（kind = 6：在顶点着色器中实时自上而下垂直流淌下落！）
    kind = 6;
    const cols = 64;
    const ci = Math.floor(rnd() * cols);
    const ca = (ci / cols) * TAU + ((ci * 7.13) % 1) * 0.08;
    const crRad = 1.25 + ((ci * 3.71) % 1) * 2.35;
    out[0] = Math.cos(ca) * crRad + (rnd() - 0.5) * 0.025;
    out[1] = 0.10 + rnd() * (TREE.H + 0.85);
    out[2] = Math.sin(ca) * crRad + (rnd() - 0.5) * 0.025;
    const head = rnd() < 0.16;
    const v = head ? (1.15 + 0.35 * rnd()) : (0.55 + 0.55 * rnd());
    r = (head ? 0.62 : 0.08) * v;
    g = (head ? 1.15 : 0.95) * v;
    b = (head ? 0.78 : 0.36) * v;
    sz = head ? (0.042 + 0.024 * rnd()) : (0.020 + 0.016 * rnd());
  }
  colOut[0] = r; colOut[1] = g; colOut[2] = b; colOut[3] = kind;
  return sz;
}

// 款式 ③（ribbon）：炽金暖焰版 · 漫天暖心粒子圣诞树（暖金发光树干 + 炽白暖金层叠火树 + 裙摆飞溅金色流火星芒 + 28 颗立体漂浮暖金小爱心簇）
function genRibbonParticle(rnd, out, colOut) {
  const q = rnd();
  let kind = 1, r = 0, g = 0, b = 0, sz = 0.034;
  if (q < 0.06) {
    // 扎实温暖的琥珀金木质发光树干
    kind = 5;
    const h = rnd() * 1.42;
    const f = h / 1.42;
    const flare = Math.pow(Math.max(0, 1 - f * 2.0), 2.0) * 0.28;
    const rr = lerp(0.24, 0.11, f) * (0.58 + 0.42 * Math.sqrt(rnd())) + flare;
    const a = rnd() * TAU;
    out[0] = Math.cos(a) * rr; out[1] = h; out[2] = Math.sin(a) * rr;
    const v = 0.74 + 0.46 * rnd();
    r = 0.58 * v; g = 0.30 * v; b = 0.11 * v;
    sz = 0.036 + 0.018 * rnd();
  } else if (q < 0.62) {
    // 炽热璀璨的暖金/琥珀橙丰盈松枝树冠（中心炽白亮金 → 枝梢暖橙金）
    const bch = pickBranch(rnd);
    const s = Math.pow(rnd(), 0.68);
    if (bch.twigs.length && rnd() < 0.46) twigPoint(bch, bch.twigs[Math.floor(rnd() * bch.twigs.length)], rnd(), out);
    else branchPoint(bch, s, out);
    out[0] += (rnd() - 0.5) * 0.09;
    out[1] = Math.max(0.88, out[1] + 0.12 + (rnd() - 0.5) * 0.07);
    out[2] += (rnd() - 0.5) * 0.09;
    const core = 1.0 - s;
    const v = (0.82 + 0.58 * rnd()) * (0.85 + 0.45 * core);
    r = lerp(1.04, 1.16, core) * v;
    g = lerp(0.54, 0.92, core * 0.85 + rnd() * 0.15) * v;
    b = lerp(0.12, 0.56, core * core) * v;
    kind = rnd() < 0.18 ? 2 : 1;
    sz = kind === 2 ? (0.052 + 0.042 * rnd()) : (0.026 + 0.024 * rnd());
  } else if (q < 0.82) {
    // 向外放射飞溅的金色流火星芒丝线（复刻图一③树身外缘爆发飞散的金色花火！）
    const burst = Math.floor(rnd() * 38);
    const u = 0.15 + 0.85 * Math.pow(rnd(), 0.72);
    const baseA = (burst / 38) * TAU + u * 0.8;
    const tRay = Math.pow(rnd(), 0.65);
    const rStart = TREE.R * 0.78 * Math.pow(u, 0.86);
    const rEnd = rStart + (0.45 + 1.15 * u) * (0.6 + 0.6 * ((burst * 3.7) % 1));
    const rad = lerp(rStart, rEnd, tRay);
    const a = baseA + (rnd() - 0.5) * 0.06;
    out[0] = Math.cos(a) * rad;
    out[1] = Math.max(0.06, TREE.baseY + (TREE.H - TREE.baseY) * (1 - u) - tRay * 0.24 + (rnd() - 0.5) * 0.05);
    out[2] = Math.sin(a) * rad;
    const fade = 1.0 - 0.45 * tRay;
    const v = (0.88 + 0.50 * rnd()) * fade;
    r = 1.10 * v; g = lerp(0.78, 0.48, tRay) * v; b = lerp(0.36, 0.10, tRay) * v;
    kind = tRay > 0.72 && rnd() < 0.35 ? 2 : 4;
    sz = 0.022 + 0.024 * (1 - tRay * 0.5) * rnd();
  } else {
    // 环绕树身轻盈漂浮的 28 颗立体双向交叉 3D 暖金/蜜桃粉小爱心（任意视角都饱满清晰，不会变扁！）
    kind = 7;
    const numH = 28;
    const hi = Math.floor(rnd() * numH);
    const hSeed = (hi + 0.5) / numH;
    const ha = hi * 2.399963 + 0.3;
    const hu = 0.10 + 0.80 * hSeed;
    const hRad = TREE.R * Math.pow(hu, 0.75) * 1.25 + 0.52 + ((hi * 5.17) % 1) * 0.62;
    const hx = Math.cos(ha) * hRad;
    const hy = 0.75 + (1 - hu) * (TREE.H - 0.45);
    const hz = Math.sin(ha) * hRad;
    const t = rnd() * TAU;
    const fill = rnd() < 0.62 ? (0.86 + 0.14 * rnd()) : Math.sqrt(rnd()) * 0.86;
    const sc = (0.0085 + 0.0038 * ((hi * 3.1) % 1)) * fill;
    const lx = 16 * Math.pow(Math.sin(t), 3) * sc;
    const ly = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * sc;
    const thick = (rnd() - 0.5) * 0.045;
    // 双向正交交叉角度，确保 360° 任意角度观看都是清晰立体的小爱心
    const rotA = ha + (rnd() < 0.5 ? 0 : Math.PI * 0.5);
    const ca = Math.cos(rotA), sa = Math.sin(rotA);
    out[0] = hx + ca * lx - sa * thick;
    out[1] = hy + ly;
    out[2] = hz + sa * lx + ca * thick;
    const rosy = ((hi * 7.3) % 1) < 0.38;
    const v = 1.02 + 0.48 * rnd();
    r = 1.15 * v;
    g = (rosy ? 0.56 : 0.82) * v;
    b = (rosy ? 0.48 : 0.32) * v;
    sz = 0.028 + 0.018 * rnd();
  }
  colOut[0] = r; colOut[1] = g; colOut[2] = b; colOut[3] = kind;
  return sz;
}

// 款式 ④（snowfir）：3D 全息波浪版 · 冰蓝网格粒子特效圣诞树（上翘海浪涡卷花瓣层 + Wireframe 高亮棱线轮廓 + 全息科技底座光盘）
function genSnowFirParticle(rnd, out, colOut) {
  const q = rnd();
  let kind = 1, r = 0, g = 0, b = 0, sz = 0.030;
  if (q < 0.07) {
    // 冰蓝全息光束树干（纵向能量线结构）
    kind = 5;
    const ribs = 16;
    const ri = Math.floor(rnd() * ribs);
    const h = rnd() * 1.25;
    const f = h / 1.25;
    const flare = Math.pow(Math.max(0, 1 - f * 1.8), 2.2) * 0.28;
    const rr = lerp(0.22, 0.09, f) + flare;
    const a = (ri / ribs) * TAU + (rnd() - 0.5) * 0.08;
    out[0] = Math.cos(a) * rr; out[1] = h; out[2] = Math.sin(a) * rr;
    const v = 0.80 + 0.48 * rnd();
    r = 0.16 * v; g = 0.68 * v; b = 1.08 * v;
    sz = 0.026 + 0.014 * rnd();
  } else if (q < 0.82) {
    // 9 层全息波浪上卷花瓣树冠（叶尖优雅向上内卷成海浪涡卷 + 网格线框高密度发光棱边，复刻图一④！）
    const tiers = 9;
    const ti = Math.min(tiers - 1, Math.floor(Math.pow(rnd(), 0.76) * tiers));
    const tf = (ti + 0.65) / tiers; // 0=顶 1=底
    const petals = 6 + Math.floor(tf * 5);
    const pi = Math.floor(rnd() * petals);
    // 网格化采样：65% 粒子落在花瓣外轮廓棱边与经纬肋线上，呈现清晰全息 Wireframe 立体雕塑感
    const onWire = rnd() < 0.65;
    let s, w; // s ∈ [0,1] 从中心到叶尖, w ∈ [-1,1] 花瓣左右宽
    if (onWire) {
      if (rnd() < 0.55) {
        // 花瓣高亮外缘轮廓线
        s = Math.pow(rnd(), 0.65);
        w = (rnd() < 0.5 ? -1 : 1) * (1.0 - 0.08 * rnd());
      } else {
        // 全息经纬网格线
        const gridLines = 5;
        s = Math.pow(rnd(), 0.72);
        w = (Math.floor(rnd() * gridLines) / (gridLines - 1)) * 2 - 1 + (rnd() - 0.5) * 0.06;
      }
    } else {
      s = Math.pow(rnd(), 0.70);
      w = (rnd() * 2 - 1);
    }
    const petalHalfAng = (TAU / petals) * 0.48 * Math.sin(Math.pow(s, 0.75) * Math.PI * 0.92);
    const a = (pi / petals) * TAU + ti * 0.52 + s * 0.38 + w * petalHalfAng;
    const maxR = Math.max(0.16, TREE.R * 1.14 * Math.pow(tf, 0.88));
    // 末端波浪上卷（s > 0.68 时半径微收、高度向上高高翘起卷曲！）
    const curlT = smooth(0.62, 1.0, s);
    const rad = maxR * (s - 0.14 * curlT * curlT) * (1.0 - 0.12 * w * w);
    const yBase = lerp(TREE.H + 0.05, 0.86, tf);
    const droop = (0.18 + 0.28 * tf) * Math.sin(s * Math.PI * 0.78);
    const curlUp = (0.16 + 0.26 * tf) * Math.pow(curlT, 1.85);
    const dish = 0.06 * w * w * s;
    out[0] = Math.cos(a) * rad;
    out[1] = yBase - droop + curlUp + dish + (rnd() - 0.5) * 0.018;
    out[2] = Math.sin(a) * rad;

    const edgeBoost = Math.max(curlT, Math.pow(Math.abs(w), 2.5));
    const v = (onWire ? 0.98 : 0.58) * (0.82 + 0.45 * rnd()) * (0.80 + 0.55 * edgeBoost);
    r = lerp(0.08, 0.58, edgeBoost) * v;
    g = lerp(0.52, 0.94, edgeBoost) * v;
    b = lerp(1.02, 1.18, edgeBoost) * v;
    kind = (edgeBoost > 0.82 && rnd() < 0.22) ? 2 : (onWire ? 4 : 1);
    sz = kind === 2 ? (0.042 + 0.028 * rnd()) : (onWire ? (0.024 + 0.014 * rnd()) : (0.018 + 0.014 * rnd()));
  } else {
    // 底部全息同心圆环 + 放射刻度线科技底座光盘 + 2 道树身全息扫描光环 + 环绕冰蓝星尘
    const sub = rnd();
    if (sub < 0.54) {
      const rings = 5;
      const isSpoke = rnd() < 0.32;
      const rad = isSpoke ? (0.25 + rnd() * 2.55) : (0.45 + Math.floor(rnd() * rings) * 0.52 + (rnd() - 0.5) * 0.025);
      const a = isSpoke ? (Math.floor(rnd() * 24) / 24) * TAU : rnd() * TAU;
      out[0] = Math.cos(a) * rad;
      out[1] = 0.03 + (rnd() - 0.5) * 0.015;
      out[2] = Math.sin(a) * rad;
      const v = (0.72 + 0.48 * rnd()) * (1.15 - 0.25 * (rad / 2.8));
      r = 0.22 * v; g = 0.78 * v; b = 1.12 * v;
      kind = 4;
      sz = 0.020 + 0.014 * rnd();
    } else if (sub < 0.78) {
      const ringIdx = rnd() < 0.5 ? 0 : 1;
      const a = rnd() * TAU;
      const rad = ringIdx === 0 ? 1.88 : 1.24;
      const tilt = ringIdx === 0 ? -0.28 : 0.32;
      const rx = Math.cos(a) * rad, rz = Math.sin(a) * rad;
      out[0] = rx;
      out[1] = (ringIdx === 0 ? 1.95 : 3.25) + rx * Math.sin(tilt) + (rnd() - 0.5) * 0.03;
      out[2] = rz * Math.cos(tilt);
      const v = 1.05 + 0.42 * rnd();
      r = 0.48 * v; g = 0.94 * v; b = 1.18 * v;
      kind = rnd() < 0.25 ? 2 : 4;
      sz = 0.024 + 0.018 * rnd();
    } else {
      const a = rnd() * TAU, u = rnd();
      const rad = (0.35 + TREE.R * 1.28 * Math.pow(u, 0.82)) * (0.85 + 0.45 * rnd());
      out[0] = Math.cos(a) * rad;
      out[1] = 0.35 + rnd() * TREE.H;
      out[2] = Math.sin(a) * rad;
      const v = 0.85 + 0.45 * rnd();
      r = 0.45 * v; g = 0.88 * v; b = 1.15 * v;
      kind = 2;
      sz = 0.042 + 0.034 * rnd();
    }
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
  const col = new Float32Array(n * 4), sleighCol = new Float32Array(n * 4), galaxyCol = new Float32Array(n * 4), heartCol = new Float32Array(n * 4);
  const rn = new Float32Array(n * 4), birth = new Float32Array(n), grow = new Float32Array(n);
  const p = [0, 0, 0], cTmp = [0, 0, 0, 0], sCol = [0, 0, 0, 0], gCol = [0, 0, 0, 0], hCol = [0, 0, 0, 0];
  const st = style || 'frostsilk';
  for (let i = 0; i < n; i++) {
    const size = st === 'frostsilk' ? genFrostSilkParticle(rnd, p, cTmp)
      : st === 'classic' ? genPinkConvergeParticle(rnd, p, cTmp)
      : st === 'golden' ? genGoldenParticle(rnd, p, cTmp)
      : st === 'ribbon' ? genRibbonParticle(rnd, p, cTmp)
      : genSnowFirParticle(rnd, p, cTmp);
    T[0].set(p, i * 3);
    col[i * 4] = cTmp[0]; col[i * 4 + 1] = cTmp[1]; col[i * 4 + 2] = cTmp[2]; col[i * 4 + 3] = cTmp[3];
    const ty = p[1];
    rn[i * 4] = rnd(); rn[i * 4 + 1] = size; rn[i * 4 + 2] = rnd(); rn[i * 4 + 3] = rnd();

    genGalaxyPoint(rnd, p, gCol); T[1].set(p, i * 3); galaxyCol.set(gCol, i * 4);
    genWreathPoint(rnd, p, sCol); T[2].set(p, i * 3); sleighCol.set(sCol, i * 4);
    genHeartPoint(rnd, p, hCol); T[3].set(p, i * 3); heartCol.set(hCol, i * 4);
    genSpiralPoint(rnd, p); T[4].set(p, i * 3);
    // 自底向上随交叉光束实时织出：0 = 冰面树底，1 = 树顶星
    const gVal = clamp((ty / TREE.H) * 0.96 + (rnd() - 0.5) * 0.03, 0, 1);
    grow[i] = gVal;
    genCloudPoint(rnd, p, gVal); T[5].set(p, i * 3);
    const ri = Math.floor(Math.hypot(p[0], p[2]) / 0.42);
    birth[i] = clamp((ri + rnd() * 0.7) / (SPIRAL_RINGS + 0.5), 0, 1);
  }
  return { T, col, sleighCol, galaxyCol, heartCol, rn, birth, grow, count: n };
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
  // 仅覆雪丝绸款保留立体礼盒、铃铛、拐杖糖等传统挂饰；后四款走极致纯粹炫酷粒子特效路线
  if (style && style !== 'frostsilk') return out;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    let u = 0.08 + 0.86 * Math.sqrt(f);
    const ang = i * 2.399963 + 0.4;
    const k = types[i % types.length];
    const surfScale = k.key === 'gift' ? (style === 'frostsilk' ? 0.94 : 1.00) : (k.key === 'bauble' ? 0.96 : (0.95 + 0.04 * rnd()));
    if (style === 'frostsilk') {
      const uf = 0.08 + 0.88 * Math.sqrt(f);
      const rF = TREE.R * 0.86 * frostFlare(uf) * surfScale;
      p[0] = Math.cos(ang) * rF;
      p[1] = 1.12 + (TREE.H - 1.12) * (1 - uf);
      p[2] = Math.sin(ang) * rF;
    } else {
      treeSurface(u, ang, p, surfScale);
      p[1] = Math.max(0.92, p[1] + 0.10);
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



