// ============================================================================
// 15-sprites.js  程序化贴图：挂饰图集（Canvas 2D 绘制）
// ============================================================================
// 彩色小闪灯（晶莹灯珠 + 纯色柔晕 + 细锐十字星芒）
function drawFairyLight(ctx, s, hex) {
  const c = hex2rgb(hex);
  const cx = s / 2, cy = s / 2;
  // 纯色外层光晕
  const g = ctx.createRadialGradient(cx, cy, s * 0.02, cx, cy, s * 0.46);
  g.addColorStop(0.0, '#ffffff');
  g.addColorStop(0.16, shade(c, 0.55));
  g.addColorStop(0.36, rgba(c, 0.82));
  g.addColorStop(0.68, rgba(c, 0.24));
  g.addColorStop(1.0, rgba(c, 0.0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  // 细腻十字星芒
  ctx.save();
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(i * Math.PI / 2);
    const len = s * 0.44, wid = s * 0.022;
    const lg = ctx.createLinearGradient(-len, 0, len, 0);
    lg.addColorStop(0, rgba(c, 0));
    lg.addColorStop(0.35, rgba(c, 0.65));
    lg.addColorStop(0.5, 'rgba(255,255,255,0.96)');
    lg.addColorStop(0.65, rgba(c, 0.65));
    lg.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(0, 0, len, wid, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // 晶亮小灯芯
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.13);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.6, shade(c, 0.65));
  core.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(cx, cy, s * 0.13, 0, TAU); ctx.fill();
}

function drawBell(ctx, s, hex) {
  const c = hex2rgb(hex);
  const cx = s / 2, top = s * 0.22, bot = s * 0.76, w = s * 0.28;
  ctx.strokeStyle = '#c9a25a'; ctx.lineWidth = s * 0.03;
  ctx.beginPath(); ctx.arc(cx, top - s * 0.03, s * 0.04, 0, TAU); ctx.stroke();
  const g = ctx.createLinearGradient(cx - w, 0, cx + w, 0);
  g.addColorStop(0, shade(c, -0.4)); g.addColorStop(0.34, shade(c, 0.55)); g.addColorStop(0.6, shade(c, 0.08)); g.addColorStop(1, shade(c, -0.5));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.18, top);
  ctx.bezierCurveTo(cx - w * 0.55, top + s * 0.08, cx - w * 0.78, bot - s * 0.22, cx - w * 1.08, bot);
  ctx.lineTo(cx + w * 1.08, bot);
  ctx.bezierCurveTo(cx + w * 0.78, bot - s * 0.22, cx + w * 0.55, top + s * 0.08, cx + w * 0.18, top);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(c, -0.28);
  ctx.beginPath(); ctx.ellipse(cx, bot, w * 1.08, s * 0.05, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = shade(c, -0.48);
  ctx.beginPath(); ctx.arc(cx, bot + s * 0.085, s * 0.055, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d81f2a';
  ctx.beginPath(); ctx.moveTo(cx, top + s * 0.03); ctx.lineTo(cx - s * 0.17, top - s * 0.05); ctx.lineTo(cx - s * 0.17, top + s * 0.11); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx, top + s * 0.03); ctx.lineTo(cx + s * 0.17, top - s * 0.05); ctx.lineTo(cx + s * 0.17, top + s * 0.11); ctx.closePath(); ctx.fill();
}

function drawBow(ctx, s, hex) {
  const c = hex2rgb(hex);
  const cx = s / 2, cy = s * 0.45;
  ctx.fillStyle = shade(c, -0.12);
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.bezierCurveTo(cx - s * 0.44, cy - s * 0.36, cx - s * 0.48, cy + s * 0.28, cx, cy + s * 0.03); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.bezierCurveTo(cx + s * 0.44, cy - s * 0.36, cx + s * 0.48, cy + s * 0.28, cx, cy + s * 0.03); ctx.fill();
  ctx.fillStyle = shade(c, -0.32);
  ctx.beginPath(); ctx.moveTo(cx - s * 0.03, cy + s * 0.02); ctx.lineTo(cx - s * 0.24, cy + s * 0.46); ctx.lineTo(cx - s * 0.09, cy + s * 0.37); ctx.lineTo(cx, cy + s * 0.1); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx + s * 0.03, cy + s * 0.02); ctx.lineTo(cx + s * 0.24, cy + s * 0.46); ctx.lineTo(cx + s * 0.09, cy + s * 0.37); ctx.lineTo(cx, cy + s * 0.1); ctx.fill();
  const g = ctx.createRadialGradient(cx - s * 0.02, cy - s * 0.02, 1, cx, cy, s * 0.09);
  g.addColorStop(0, shade(c, 0.45)); g.addColorStop(1, shade(c, -0.08));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, s * 0.075, 0, TAU); ctx.fill();
  ctx.save(); ctx.globalAlpha = 0.32; ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.022; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - s * 0.32, cy - s * 0.08); ctx.quadraticCurveTo(cx - s * 0.19, cy - s * 0.17, cx - s * 0.07, cy - s * 0.03); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + s * 0.32, cy - s * 0.08); ctx.quadraticCurveTo(cx + s * 0.19, cy - s * 0.17, cx + s * 0.07, cy - s * 0.03); ctx.stroke();
  ctx.restore();
}

function drawGift(ctx, s, hex, ribbon) {
  const c = hex2rgb(hex);
  const cx = s * 0.50, baseY = s * 0.86, h = s * 0.40, wL = s * 0.28, wR = s * 0.25, skew = s * 0.085;
  const topY = baseY - h;
  // 左侧受光面
  ctx.fillStyle = shade(c, 0.14);
  ctx.beginPath();
  ctx.moveTo(cx, baseY); ctx.lineTo(cx - wL, baseY - skew);
  ctx.lineTo(cx - wL, topY - skew); ctx.lineTo(cx, topY); ctx.closePath(); ctx.fill();
  // 右侧阴影面
  ctx.fillStyle = shade(c, -0.32);
  ctx.beginPath();
  ctx.moveTo(cx, baseY); ctx.lineTo(cx + wR, baseY - skew);
  ctx.lineTo(cx + wR, topY - skew); ctx.lineTo(cx, topY); ctx.closePath(); ctx.fill();
  // 顶面
  ctx.fillStyle = shade(c, 0.26);
  ctx.beginPath();
  ctx.moveTo(cx, topY); ctx.lineTo(cx - wL, topY - skew);
  ctx.lineTo(cx - wL + wR, topY - skew * 2.0); ctx.lineTo(cx + wR, topY - skew); ctx.closePath(); ctx.fill();
  // 盒盖外沿阴影
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.moveTo(cx, topY + s * 0.075); ctx.lineTo(cx - wL, topY - skew + s * 0.075);
  ctx.lineTo(cx - wL, topY - skew + s * 0.11); ctx.lineTo(cx, topY + s * 0.11);
  ctx.lineTo(cx + wR, topY - skew + s * 0.11); ctx.lineTo(cx + wR, topY - skew + s * 0.075); ctx.closePath(); ctx.fill();
  // 盒盖左侧 + 右侧
  const lidH = s * 0.085, pad = s * 0.02;
  ctx.fillStyle = shade(c, 0.22);
  ctx.beginPath();
  ctx.moveTo(cx, topY + lidH); ctx.lineTo(cx - wL - pad, topY - skew + lidH);
  ctx.lineTo(cx - wL - pad, topY - skew); ctx.lineTo(cx, topY); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(c, -0.22);
  ctx.beginPath();
  ctx.moveTo(cx, topY + lidH); ctx.lineTo(cx + wR + pad, topY - skew + lidH);
  ctx.lineTo(cx + wR + pad, topY - skew); ctx.lineTo(cx, topY); ctx.closePath(); ctx.fill();
  // 丝带（左面垂直 + 右面垂直 + 顶面十字）
  ctx.fillStyle = ribbon;
  const rw = s * 0.062;
  ctx.beginPath();
  ctx.moveTo(cx - wL * 0.5 - rw * 0.5, topY - skew * 0.5);
  ctx.lineTo(cx - wL * 0.5 + rw * 0.5, topY - skew * 0.5);
  ctx.lineTo(cx - wL * 0.5 + rw * 0.5, baseY - skew * 0.5);
  ctx.lineTo(cx - wL * 0.5 - rw * 0.5, baseY - skew * 0.5); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.globalAlpha = 0.78;
  ctx.beginPath();
  ctx.moveTo(cx + wR * 0.5 - rw * 0.5, topY - skew * 0.5);
  ctx.lineTo(cx + wR * 0.5 + rw * 0.5, topY - skew * 0.5);
  ctx.lineTo(cx + wR * 0.5 + rw * 0.5, baseY - skew * 0.5);
  ctx.lineTo(cx + wR * 0.5 - rw * 0.5, baseY - skew * 0.5); ctx.closePath(); ctx.fill();
  ctx.restore();
  // 顶面蝴蝶结
  const bx = cx + (wR - wL) * 0.5, by = topY - skew;
  ctx.fillStyle = ribbon;
  ctx.beginPath(); ctx.moveTo(bx, by);
  ctx.bezierCurveTo(bx - s * 0.22, by - s * 0.22, bx - s * 0.24, by + s * 0.02, bx, by + s * 0.01); ctx.fill();
  ctx.beginPath(); ctx.moveTo(bx, by);
  ctx.bezierCurveTo(bx + s * 0.22, by - s * 0.22, bx + s * 0.24, by + s * 0.02, bx, by + s * 0.01); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.35;
  ctx.beginPath(); ctx.arc(bx, by, s * 0.032, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawCane(ctx, s, hex) {
  const c = hex2rgb(hex);
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(s * 0.62, s * 0.86);
    ctx.lineTo(s * 0.62, s * 0.34);
    ctx.arc(s * 0.44, s * 0.34, s * 0.18, 0, Math.PI, true);
    ctx.lineTo(s * 0.26, s * 0.46);
  };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = s * 0.13; path(); ctx.stroke();
  ctx.save();
  ctx.strokeStyle = rgba(c, 1); ctx.lineWidth = s * 0.055;
  ctx.setLineDash([s * 0.075, s * 0.095]); path(); ctx.stroke();
  ctx.restore();
}

function drawStar(ctx, s, hex) {
  const c = hex2rgb(hex);
  const cx = s / 2, cy = s / 2, R = s * 0.36, r = R * 0.30;
  // 极克制的微光核心晕（不糊边）
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.34);
  bg.addColorStop(0, 'rgba(255,253,245,0.48)');
  bg.addColorStop(0.35, rgba(c, 0.16));
  bg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, s, s);
  // 针尖般细腻锐利的光学星芒
  ctx.save();
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(i * Math.PI / 4);
    const len = i % 2 === 0 ? s * 0.48 : s * 0.26;
    const wid = i % 2 === 0 ? s * 0.011 : s * 0.007;
    const lg = ctx.createLinearGradient(-len, 0, len, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.5, i % 2 === 0 ? 'rgba(255,252,240,0.95)' : 'rgba(255,248,220,0.60)');
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(0, 0, len, wid, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // 纤细立体多面切面五角星
  for (let i = 0; i < 5; i++) {
    const aTip = -Math.PI / 2 + i * TAU / 5;
    const aL = aTip - Math.PI / 5, aR = aTip + Math.PI / 5;
    const tip = [cx + Math.cos(aTip) * R, cy + Math.sin(aTip) * R];
    const ptL = [cx + Math.cos(aL) * r, cy + Math.sin(aL) * r];
    const ptR = [cx + Math.cos(aR) * r, cy + Math.sin(aR) * r];
    ctx.fillStyle = shade(c, 0.50);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tip[0], tip[1]); ctx.lineTo(ptL[0], ptL[1]); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(c, -0.22);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tip[0], tip[1]); ctx.lineTo(ptR[0], ptR[1]); ctx.closePath(); ctx.fill();
  }
  // 精致核心亮点
  const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.26);
  cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.55, 'rgba(255,250,235,0.55)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, R * 0.26, 0, TAU); ctx.fill();
}

function drawSnow(ctx, s) {
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = s * 0.026; ctx.lineCap = 'round';
  const cx = s / 2, cy = s / 2, R = s * 0.40;
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
    for (const k of [0.42, 0.70]) {
      const px = cx + Math.cos(a) * R * k, py = cy + Math.sin(a) * R * k;
      for (const sg of [-1, 1]) {
        const b = a + sg * Math.PI / 3;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(b) * R * 0.22, py + Math.sin(b) * R * 0.22); ctx.stroke();
      }
    }
  }
}

// 图集层：0-5 六色小闪灯 / 6 铃铛 / 7 蝴蝶结 / 8-10 礼物 / 11 拐杖糖 / 12 星星 / 13 雪花
const ORN_LAYERS = 14;
const ORN_TEX_SIZE = 256;
function buildOrnamentCanvases(theme) {
  const S = ORN_TEX_SIZE, out = [];
  const mk = fn => { const cv = makeCanvas(S, S); const ctx = cv.getContext('2d'); fn(ctx, S); out.push(cv); };
  const o = theme.orn;
  for (let i = 0; i < 6; i++) mk((c, s) => drawFairyLight(c, s, o.bauble[i % o.bauble.length]));
  mk((c, s) => drawBell(c, s, o.bell));
  mk((c, s) => drawBow(c, s, o.bow));
  for (let i = 0; i < 3; i++) mk((c, s) => drawGift(c, s, o.gift[i % o.gift.length], i === 0 ? '#f4c95d' : i === 1 ? '#f8edd2' : '#e6eef8'));
  mk((c, s) => drawCane(c, s, o.cane));
  mk((c, s) => drawStar(c, s, o.bell));
  mk((c, s) => drawSnow(c, s));
  return out;
}

// 照片 -> 方形居中裁切画布
function photoToCanvas(img, size) {
  const cv = makeCanvas(size, size), ctx = cv.getContext('2d');
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const scale = size / Math.max(iw, ih);
  const dw = iw * scale, dh = ih * scale;
  const dx = (size - dw) / 2, dy = (size - dh) / 2;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, 0, 0, iw, ih, dx, dy, dw, dh);
  return cv;
}

