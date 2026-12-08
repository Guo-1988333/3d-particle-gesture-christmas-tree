// ============================================================================
// 32-render.js  场景状态、GL 资源、相机、形变、逐帧渲染
// ============================================================================
const MAX_SPR = 640, MAX_PHO = 96, MAX_FX = 32768;

const World = {
  canvas: null, W: 2, H: 2, dpr: 1, time: 0, pxScale: 1,
  cam: { yaw: 0, pitch: 0.05, dist: 9.6, target: [0, 2.40, 0], pos: [0, 2.88, 9.6], fov: 42 * Math.PI / 180, free: false },
  view: M4.create(), proj: M4.create(), viewProj: M4.create(),
  camR: [1, 0, 0], camU: [0, 1, 0], camF: [0, 0, -1],
  modelId: M4.create(), modelFlip: M4.create(),
  w: [1, 0, 0, 0], wSpiral: 0, wCloud: 0, morph: 0, scatter: 0, scatterTarget: 0, reveal: 1.05,
  grow: 1, spin: 0, growTop: STAR_POS[1], cloudPos: [0, 0, 0], env: 1, props: 1,
  flash: 0, fade: 0, audio: 0, sizeMul: 1,
  moonDir: (() => { const v = [0.42, 0.40, -0.81], l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })(),
  moonSky: (() => { const v = [0.4494, 0.2164, -0.8665], l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; })(),   // 天空里月亮的位置：仰角约 12.5°，默认视角不用抬头就能看到
  theme: THEMES.gold, P: {}, res: {}, particles: null, particleCount: 0,
  orn: [], photos: [], fx: [], fxCount: 0,
  sprData: new Float32Array(MAX_SPR * 8), sprCount: 0,
  phoData: new Float32Array(MAX_PHO * 8), phoCount: 0,
  fxData: new Float32Array(MAX_FX * 9),
  starT: [STAR_POS, [0, 2.40, 0], [-0.95, 3.92, -0.35], [0, 3.74, 0], [0, 0.35, 0]],
  starPos: [0, 0, 0], starAlpha: 1, starScale: 1,
  bloom: [], bloomT: [], levels: 3,
  fps: 60, ready: false,
};
World.modelFlip[5] = -1;

// 与顶点着色器一致的形变（供 JS 侧的照片 / 挂饰使用）
function morphJS(p, seed, m) {
  if (m > 0.0001) {
    const ang = m * 2.2, ca = Math.cos(ang), sa = Math.sin(ang);
    const x = ca * p[0] - sa * p[2], z = sa * p[0] + ca * p[2];
    let dx = Math.sin(seed * 12.9898), dy = Math.cos(seed * 78.233) * 0.6, dz = Math.sin(seed * 37.719);
    const l = Math.hypot(dx, dy, dz) || 1;
    const k = m * (0.25 + 0.9 * ((seed * 7.13) % 1));
    p[0] = x + dx / l * k; p[1] += dy / l * k; p[2] = z + dz / l * k;
  }
  return p;
}
// 与顶点着色器一致的 3D 漫天星海爆发（供挂饰 / 礼物 / 照片球同步炸开与磁力回聚）
function scatterJS(p, seed, sc, time, isPhoto) {
  if (sc <= 0.0005) return p;
  const phi = seed * TAU * 7.0 + time * (0.14 + 0.14 * ((seed * 5.3) % 1));
  const ct = ((seed * 31.7) % 1) * 2 - 1;
  const st = Math.sqrt(Math.max(0, 1 - ct * ct));
  const rad = isPhoto ? (2.2 + ((seed * 17.3) % 1) * 3.8) : (2.6 + Math.pow((seed * 17.3) % 1, 0.7) * 7.5);
  const tx = Math.cos(phi) * st * rad;
  const ty = (isPhoto ? 2.3 : 2.1) + ct * (isPhoto ? 2.1 : 3.6) + Math.sin(time * 0.8 + seed * 19.0) * 0.22;
  const tz = Math.sin(phi) * st * rad;
  let bx = lerp(p[0], tx, sc), by = lerp(p[1], ty, sc), bz = lerp(p[2], tz, sc);
  const twist = sc * (1 - sc) * 2.8, ctw = Math.cos(twist), stw = Math.sin(twist);
  p[0] = ctw * bx - stw * bz; p[1] = by; p[2] = stw * bx + ctw * bz;
  return p;
}
function blendPos(t, out) {
  const w = World.w, ws = World.wSpiral;
  out[0] = t[0][0] * w[0] + t[1][0] * w[1] + t[2][0] * w[2] + t[3][0] * w[3] + t[4][0] * ws;
  out[1] = t[0][1] * w[0] + t[1][1] * w[1] + t[2][1] * w[2] + t[3][1] * w[3] + t[4][1] * ws;
  out[2] = t[0][2] * w[0] + t[1][2] * w[1] + t[2][2] * w[2] + t[3][2] * w[3] + t[4][2] * ws;
  return out;
}

function initWorld(canvas) {
  World.canvas = canvas;
  if (!initGL(canvas)) return false;
  const P = World.P;
  P.sky = makeProgram('sky', VS_SKY, FS_SKY);
  P.ground = makeProgram('ground', VS_GROUND, FS_GROUND);
  P.forest = makeProgram('forest', VS_FOREST, FS_FOREST);
  P.mount = makeProgram('mount', VS_MOUNT, FS_MOUNT);
  P.particle = makeProgram('particle', VS_PARTICLE, FS_PARTICLE);
  P.fx = makeProgram('fx', VS_FX, FS_FX);
  P.snow = makeProgram('snow', VS_SNOW, FS_SNOW);
  P.sprite = makeProgram('sprite', VS_SPRITE, FS_SPRITE);
  P.photo = makeProgram('photo', VS_PHOTO, FS_PHOTO);
  P.bright = makeProgram('bright', VS_FULLSCREEN, FS_BRIGHT);
  P.blur = makeProgram('blur', VS_FULLSCREEN, FS_BLUR);
  P.composite = makeProgram('composite', VS_FULLSCREEN, FS_COMPOSITE);
  World.vaoEmpty = gl.createVertexArray();
  World.corner = new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]);
  buildWorld();
  World.ready = true;
  return true;
}

function disposeWorld() {
  const r = World.res;
  for (const k of Object.keys(r)) {
    const v = r[k];
    if (v && v.vao) { gl.deleteVertexArray(v.vao); (v.bufs || []).forEach(b => gl.deleteBuffer(b)); }
    else if (v && v.tex) gl.deleteTexture(v.tex);
  }
  World.res = {};
}

function buildWorld() {
  disposeWorld();
  const r = World.res, q = QUAL, th = THEMES[CFG.theme] || THEMES.gold;
  World.theme = th;
  const rnd = mulberry32(424242);

  // 粒子
  const pd = buildParticles(q.particles, th, CFG.treeStyle);
  World.particles = pd; World.particleCount = pd.count;
  r.particles = makeVAO([
    { loc: 0, size: 3, data: pd.T[0] }, { loc: 1, size: 3, data: pd.T[1] }, { loc: 2, size: 3, data: pd.T[2] },
    { loc: 3, size: 3, data: pd.T[3] }, { loc: 4, size: 3, data: pd.T[4] }, { loc: 5, size: 3, data: pd.T[5] },
    { loc: 6, size: 4, data: pd.col }, { loc: 7, size: 4, data: pd.rn }, { loc: 8, size: 1, data: pd.grow },
    { loc: 9, size: 4, data: pd.sleighCol },
    { loc: 10, size: 4, data: pd.galaxyCol },
    { loc: 11, size: 4, data: pd.heartCol },
  ]);

  // 挂饰
  World.orn = buildOrnaments(Math.round(q.orn * CFG.ornaments), rnd, {
    bauble: CFG.ornBauble, bell: CFG.ornBell, bow: CFG.ornBow, gift: CFG.ornGift,
    cane: CFG.ornCane, star: CFG.ornStar, snow: CFG.ornSnow,
  }, CFG.treeStyle);
  const canv = buildOrnamentCanvases(th);
  const S = ORN_TEX_SIZE;
  const glowCv = makeCanvas(S, S), gctx = glowCv.getContext('2d');
  const gg = gctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gg.addColorStop(0, 'rgba(255,255,255,1)'); gg.addColorStop(0.24, 'rgba(255,255,255,0.50)');
  gg.addColorStop(0.58, 'rgba(255,255,255,0.12)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
  gctx.fillStyle = gg; gctx.fillRect(0, 0, S, S);
  canv.push(glowCv);                                  // 第 14 层：柔光
  r.ornTex = makeTexArray(S, canv);
  World.ornCanvases = canv;
  // 实例缓冲：pos3 + size | layer + rot + alpha + glow（8 float / 实例）
  r.sprBuf = makeDynBuffer(MAX_SPR * 32);
  r.sprites = makeVAO([
    { loc: 0, size: 2, data: World.corner },
    { loc: 1, size: 4, buffer: r.sprBuf, divisor: 1, stride: 32, offset: 0 },
    { loc: 2, size: 4, buffer: r.sprBuf, divisor: 1, stride: 32, offset: 16 },
  ]);
  r.phoBuf = makeDynBuffer(MAX_PHO * 32);
  r.photos = makeVAO([
    { loc: 0, size: 2, data: World.corner },
    { loc: 1, size: 4, buffer: r.phoBuf, divisor: 1, stride: 32, offset: 0 },
    { loc: 2, size: 4, buffer: r.phoBuf, divisor: 1, stride: 32, offset: 16 },
  ]);

  // 雪地 / 远山 / 雪松 / 飘雪
  const g = buildGround();
  r.ground = makeVAO([{ loc: 0, size: 3, data: g.pos }, { loc: 1, size: 3, data: g.nor }]);
  r.groundCount = g.count;
  const m = buildMountains(rnd);
  r.mount = makeVAO([{ loc: 0, size: 3, data: m.pos }, { loc: 1, size: 3, data: m.col }]);
  r.mountCount = m.count;
  const pine = buildPineMesh();
  const forest = buildForest(q.forest, rnd);
  World.forestData = forest.inst; World.forestCount = forest.count;
  r.forestBuf = makeDynBuffer(forest.count * 32);
  r.forest = makeVAO([
    { loc: 0, size: 3, data: pine.pos }, { loc: 1, size: 3, data: pine.nor }, { loc: 4, size: 1, data: pine.edge },
    { loc: 2, size: 4, buffer: r.forestBuf, divisor: 1, stride: 32, offset: 0 },
    { loc: 3, size: 4, buffer: r.forestBuf, divisor: 1, stride: 32, offset: 16 },
  ]);
  r.pineCount = pine.count;

  const sn = buildSnow(q.snow, rnd);
  r.snow = makeVAO([{ loc: 0, size: 4, data: sn.a }]);
  r.snowCount = sn.count;

  // 特效点：pos3 + col4 + size + flare（9 float / 点）
  r.fxBuf = makeDynBuffer(MAX_FX * 36);
  r.fx = makeVAO([
    { loc: 0, size: 3, buffer: r.fxBuf, stride: 36, offset: 0 },
    { loc: 1, size: 4, buffer: r.fxBuf, stride: 36, offset: 12 },
    { loc: 2, size: 2, buffer: r.fxBuf, stride: 36, offset: 28 },
  ]);
  // 照片纹理数组（切换主题/款式时重新上传已加载的照片纹理，否则用空层占位）
  if (typeof Photos !== 'undefined' && Photos.list && Photos.list.length > 0) {
    Photos.rebuild();
  } else {
    r.photoTex = makeTexArray(256, [makeCanvas(256, 256)]);
    World.photoTexLayers = 1;
  }

  World.levels = q.bloomLevels;
  resizeWorld();
}

function resizeWorld() {
  const cv = World.canvas, q = QUAL;
  const dpr = Math.min(window.devicePixelRatio || 1, q.dpr, ENV.mobile ? 1.5 : 2.5);
  const w = Math.max(2, Math.floor((cv.clientWidth || window.innerWidth) * dpr));
  const h = Math.max(2, Math.floor((cv.clientHeight || window.innerHeight) * dpr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  World.W = w; World.H = h; World.dpr = dpr;
  if (!gl) return;
  freeFBO(World.fboScene);
  World.fboScene = makeFBO(w, h);
  World.bloom.forEach(freeFBO); World.bloomT.forEach(freeFBO);
  World.bloom = []; World.bloomT = [];
  const sizes = [[w / 4, h / 4], [w / 8, h / 8], [w / 16, h / 16]];
  for (let i = 0; i < World.levels; i++) {
    World.bloom.push(makeFBO(sizes[i][0], sizes[i][1]));
    World.bloomT.push(makeFBO(sizes[i][0], sizes[i][1]));
  }
  World.pxScale = (h * 0.5) / Math.tan(World.cam.fov / 2);
}



// ---- 相机 ----
function updateCamera() {
  const c = World.cam;
  if (!c.free) {
    c.pos[0] = c.target[0] + c.dist * Math.cos(c.pitch) * Math.sin(c.yaw);
    c.pos[1] = c.target[1] + c.dist * Math.sin(c.pitch);
    c.pos[2] = c.target[2] + c.dist * Math.cos(c.pitch) * Math.cos(c.yaw);
  }
  M4.perspective(World.proj, c.fov, World.W / World.H, 0.1, 400);
  M4.lookAt(World.view, c.pos, c.target, [0, 1, 0]);
  M4.mul(World.viewProj, World.proj, World.view);
  const v = World.view;
  World.camR[0] = v[0]; World.camR[1] = v[4]; World.camR[2] = v[8];
  World.camU[0] = v[1]; World.camU[1] = v[5]; World.camU[2] = v[9];
  World.camF[0] = -v[2]; World.camF[1] = -v[6]; World.camF[2] = -v[10];
}

// 自底向上随双股交叉光束生长：与粒子着色器里的 gk 保持一致（挂饰 / 礼盒 / 照片用）
// 切换生成特效：圣诞树 → 自底向上重新织树；其它形态 → 中心向外扫描点亮 + 光环与星爆
function startGenFx(shape) {
  if (shape === 'tree') { World.grow = 0; World.growAnim = true; }
  else World.sweep = 0;
  try {
    const col = shape === 'heart' ? [1.0, 0.45, 0.9] : shape === 'galaxy' ? [1.0, 0.75, 0.45] : shape === 'wreath' ? [0.85, 0.92, 1.0] : [1.0, 0.93, 0.70];
    FX.ring(0.05, TREE.R * 0.5, TREE.R * 3.4, 2.0, col, 240, 0.08);
    if (shape !== 'tree') FX.burst([0, 2.2, 0], 140, 3.4, col, 1.6, 0.12, 1.2);
  } catch (e) { /* 忽略 */ }
}
function growFactor(y) {
  if (World.grow >= 0.999) return 1;
  const g = clamp(y / TREE.H, 0, 1);
  return smooth(g * 0.88, g * 0.88 + 0.12, World.grow);
}

// ---- 实例数据填充 ----
const _p = [0, 0, 0];
function fillInstances() {
  const w = World.w, m = World.morph, t = World.time, rev = World.reveal;
  const d = World.sprData;
  let n = 0;
  for (let i = 0; i < World.orn.length && n < MAX_SPR - 4; i++) {
    const o = World.orn[i];
    blendPos(o.t, _p);
    morphJS(_p, o.seed, m);
    scatterJS(_p, o.seed, World.scatter, t, false);
    let sc = 1, al = 1;
    if (o.treeOnly) { sc = smooth(0.55, 1.0, w[0]); al = sc; }
    else al = smooth(0.0, 0.12, rev * 1.15 - o.seed * 0.9 - 0.05);
    if (w[2] > 0.01 && o.kind !== 'bauble' && o.kind !== 'star' && o.kind !== 'snow') {
      const k2 = Math.max(0, 1 - w[2] * 1.15);
      sc *= k2; al *= k2;
    }
    al *= World.props;
    if (World.grow < 0.999) {
      const gk = growFactor(_p[1]);
      if (gk <= 0.002) continue;
      al *= gk; sc *= 0.40 + 0.60 * gk;
    }
    if (al <= 0.002 || sc <= 0.002) continue;
    const k = n * 8;
    let sz = o.size * sc;
    let rot = o.rot + 0.08 * Math.sin(t * 0.9 + o.sway);
    let halo = 0.0;
    if (o.kind === 'bauble') {
      // 6 色小闪灯：每种颜色按节拍依次交替闪烁（波峰晶亮、波谷微暗，色彩分明）
      const activeIdx = (t * 2.15) % 6;
      let dColor = Math.abs(activeIdx - o.layer);
      if (dColor > 3) dColor = 6 - dColor;
      const wave = smooth(1.65, 0.20, dColor);
      const micro = 0.88 + 0.12 * Math.sin(t * 7.2 + o.sway);
      const blink = (0.14 + 0.86 * wave) * micro;
      al *= blink * clamp(0.45 + 0.65 * CFG.starlight, 0.25, 1.35);
      sz *= 0.76 + 0.44 * wave;
      rot = 0;
    } else {
      sz *= 1 + 0.05 * Math.sin(t * 1.3 + o.sway);
    }
    d[k] = _p[0]; d[k + 1] = _p[1]; d[k + 2] = _p[2];
    d[k + 3] = sz;
    d[k + 4] = o.layer; d[k + 5] = rot;
    d[k + 6] = al; d[k + 7] = halo;
    n++;
  }
  const sp = blendPos(World.starT, World.starPos);
  const sa = World.starAlpha, ss = World.starScale;
  if (sa > 0.002) {
    const pulse = 1 + 0.05 * Math.sin(t * 2.2);
    const sg = CFG.starGlow * CFG.starlight;
    // 纤细锐利的立体星芒顶星 + 随星光亮度联动的可调光晕
    d.set([sp[0], sp[1], sp[2], 0.64 * ss * pulse, 12, 0, sa * clamp(0.55 + 0.45 * CFG.starlight, 0.3, 1.0), 0.04 * sg], n * 8); n++;
    d.set([sp[0], sp[1], sp[2], 1.05 * ss * pulse, 14, 0, sa * 0.065 * sg, 0.0], n * 8); n++;
    d.set([sp[0], sp[1], sp[2], 0.52 * ss * pulse, 14, 0, sa * 0.065 * sg, 0.0], n * 8); n++;
  }
  World.sprCount = n;

  const pd = World.phoData;
  let pn = 0;
  for (let i = 0; i < World.photos.length && pn < MAX_PHO; i++) {
    const ph = World.photos[i];
    if (!ph.visible) continue;
    blendPos(ph.slot.t, _p);
    morphJS(_p, ph.slot.seed, m);
    scatterJS(_p, ph.slot.seed, World.scatter, t, true);
    let gk = 1;
    if (World.grow < 0.999) {
      gk = growFactor(_p[1]);
      if (gk <= 0.002) continue;
    }
    ph.wpos[0] = _p[0] + ph.off[0]; ph.wpos[1] = _p[1] + ph.off[1] + Math.sin(t * 1.2 + ph.slot.seed * 12) * 0.04; ph.wpos[2] = _p[2] + ph.off[2];
    const k = pn * 8;
    pd[k] = ph.wpos[0]; pd[k + 1] = ph.wpos[1]; pd[k + 2] = ph.wpos[2];
    pd[k + 3] = ph.size * ph.scale;
    pd[k + 4] = ph.layer; pd[k + 5] = ph.alpha * World.props * gk; pd[k + 6] = ph.hl; pd[k + 7] = ph.glow;
    pn++;
  }
  World.phoCount = pn;

  const fx = World.fxData, list = World.fx;
  const fn = Math.min(list.length, MAX_FX);
  for (let i = 0; i < fn; i++) {
    const f = list[i], k = i * 9;
    fx[k] = f.p[0]; fx[k + 1] = f.p[1]; fx[k + 2] = f.p[2];
    fx[k + 3] = f.c[0]; fx[k + 4] = f.c[1]; fx[k + 5] = f.c[2]; fx[k + 6] = f.a;
    fx[k + 7] = f.s; fx[k + 8] = f.f || 0;
  }
  World.fxCount = fn;
}

function projectPhotos() {
  for (const ph of World.photos) {
    const s = M4.project(World.viewProj, ph.wpos, World.W, World.H);
    ph.sx = s[0] / World.dpr; ph.sy = s[1] / World.dpr; ph.sw = s[2];
    ph.sr = s[2] > 0.05 ? (ph.size * ph.scale * World.pxScale / s[2] * 0.5) / World.dpr : 0;
  }
}

// ---- 雪松按距离排序（无深度缓冲，靠画家算法）----
const _order = [];
let _fd = null, _fs = null;
function sortForest() {
  const n = World.forestCount, src = World.forestData, cam = World.cam.pos;
  if (_order.length !== n) { _order.length = 0; for (let i = 0; i < n; i++) _order.push(i); }
  if (!_fd || _fd.length !== n) { _fd = new Float32Array(n); _fs = new Float32Array(n * 8); }
  for (let i = 0; i < n; i++) { const x = src[i * 8] - cam[0], z = src[i * 8 + 2] - cam[2]; _fd[i] = x * x + z * z; }
  _order.sort((a, b) => _fd[b] - _fd[a]);
  const out = _fs;
  for (let i = 0; i < n; i++) { const s = _order[i] * 8, o = i * 8; for (let k = 0; k < 8; k++) out[o + k] = src[s + k]; }
  gl.bindBuffer(gl.ARRAY_BUFFER, World.res.forestBuf);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, out);
}

// ---- 逐帧渲染 ----
function renderFrame() {
  if (!World.ready) return;
  const P = World.P, r = World.res, th = World.theme, sk = th.sky, cam = World.cam.pos;
  updateCamera();
  fillInstances();
  projectPhotos();
  bindFBO(World.fboScene);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);

  // 天空
  let u = useProg(P.sky);
  gl.uniform3fv(u.uCamR, World.camR); gl.uniform3fv(u.uCamU, World.camU); gl.uniform3fv(u.uCamF, World.camF);
  gl.uniform1f(u.uTanFov, Math.tan(World.cam.fov / 2));
  gl.uniform1f(u.uAspect, World.W / World.H);
  gl.uniform1f(u.uTime, World.time);
  gl.uniform3fv(u.uTop, sk.top); gl.uniform3fv(u.uMid, sk.mid); gl.uniform3fv(u.uHor, sk.hor);
  gl.uniform3fv(u.uCloudA, sk.cloudA); gl.uniform3fv(u.uCloudB, sk.cloudB); gl.uniform3fv(u.uHaze, sk.haze);
  gl.uniform3fv(u.uAurA, th.auroraA); gl.uniform3fv(u.uAurB, th.auroraB);
  gl.uniform3fv(u.uMoonDir, World.moonSky);
  gl.uniform1f(u.uClouds, CFG.clouds ? 1 : 0);
  gl.uniform1f(u.uAurora, CFG.aurora ? 1 : 0);
  gl.uniform1f(u.uStars, 1);
  gl.uniform1f(u.uMoon, CFG.moon ? 1 : 0);
  gl.uniform1f(u.uEnv, World.env);
  gl.uniform1f(u.uFlash, World.flash);
  gl.bindVertexArray(World.vaoEmpty);
  gl.drawArrays(gl.TRIANGLES, 0, 3);

  // 冰湖与远岸雪地
  u = useProg(P.ground);
  gl.uniformMatrix4fv(u.uViewProj, false, World.viewProj);
  gl.uniform3fv(u.uCamPos, cam);
  gl.uniform3fv(u.uGround, th.ground); gl.uniform3fv(u.uHaze, sk.haze); gl.uniform3fv(u.uGlow, th.glow);
  gl.uniform3fv(u.uAurA, th.auroraA); gl.uniform3fv(u.uAurB, th.auroraB);
  gl.uniform1f(u.uAurora, CFG.aurora ? 1 : 0);
  gl.uniform1f(u.uTime, World.time); gl.uniform1f(u.uFlash, World.flash); gl.uniform1f(u.uEnv, World.env);
  gl.uniform3fv(u.uLightDir, World.moonDir);
  gl.bindVertexArray(r.ground.vao);
  gl.drawArrays(gl.TRIANGLES, 0, r.groundCount);

  // 远山 + 雪松
  if (CFG.forest) {
    u = useProg(P.mount);
    gl.uniformMatrix4fv(u.uViewProj, false, World.viewProj);
    gl.uniform3fv(u.uCamPos, cam); gl.uniform3fv(u.uHaze, sk.haze); gl.uniform1f(u.uFlash, World.flash); gl.uniform1f(u.uEnv, World.env);
    gl.bindVertexArray(r.mount.vao);
    gl.drawArrays(gl.TRIANGLES, 0, r.mountCount);

    sortForest();
    u = useProg(P.forest);
    gl.uniformMatrix4fv(u.uViewProj, false, World.viewProj);
    gl.uniform3fv(u.uCamPos, cam); gl.uniform3fv(u.uHaze, sk.haze);
    gl.uniform3fv(u.uLightDir, World.moonDir); gl.uniform3fv(u.uGlow, th.glow);
    gl.uniform1f(u.uFlash, World.flash); gl.uniform1f(u.uEnv, World.env);
    gl.bindVertexArray(r.forest.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, r.pineCount, World.forestCount);
  }

  // 粒子（先画倒影，再画本体）
  u = useProg(P.particle);
  gl.uniformMatrix4fv(u.uViewProj, false, World.viewProj);
  gl.uniform4fv(u.uW, World.w);
  gl.uniform1f(u.uWSpiral, World.wSpiral);
  gl.uniform1f(u.uMorph, World.morph);
  gl.uniform1f(u.uScatter, World.scatter);
  gl.uniform1f(u.uTime, World.time);
  gl.uniform1f(u.uPxScale, World.pxScale);
  gl.uniform1f(u.uSizeMul, World.sizeMul);
  gl.uniform1f(u.uAudio, World.audio);
  gl.uniform1f(u.uReveal, World.reveal);
  gl.uniform1f(u.uBright, CFG.brightness);
  gl.uniform1f(u.uStarlight, CFG.starlight);
  gl.uniform1f(u.uWCloud, World.wCloud);
  gl.uniform1f(u.uSweep, World.sweep == null ? 2 : World.sweep);
  gl.uniform1f(u.uGrow, World.grow);
  gl.uniform1f(u.uSpin, World.spin);
  gl.uniform1f(u.uGrowTop, World.growTop);
  gl.uniform3fv(u.uCloudPos, World.cloudPos);
  gl.uniform3fv(u.uAlt, th.dust);
  gl.uniform3fv(u.uAlt2, [0.78, 0.90, 1.0]);
  gl.bindVertexArray(r.particles.vao);
  if (CFG.reflection && World.env > 0.02) {
    gl.uniformMatrix4fv(u.uModel, false, World.modelFlip);
    gl.uniform1f(u.uReflect, 0.42);
    gl.drawArrays(gl.POINTS, 0, World.particleCount);
  }
  gl.uniformMatrix4fv(u.uModel, false, World.modelId);
  gl.uniform1f(u.uReflect, 1.0);
  gl.drawArrays(gl.POINTS, 0, World.particleCount);

  // 挂饰 / 星星
  if (World.sprCount > 0) {
    u = useProg(P.sprite);
    gl.uniformMatrix4fv(u.uView, false, World.view);
    gl.uniformMatrix4fv(u.uProj, false, World.proj);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, r.ornTex.tex);
    gl.uniform1i(u.uTex, 0);
    gl.bindVertexArray(r.sprites.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, r.sprBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, World.sprData, 0, World.sprCount * 8);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, World.sprCount);
  }

  // 照片球改到 postProcess() 里、辉光提取之后绘制（见 drawPhotos）

  // 特效点
  if (World.fxCount > 0) {
    u = useProg(P.fx);
    gl.uniformMatrix4fv(u.uViewProj, false, World.viewProj);
    gl.uniform1f(u.uPxScale, World.pxScale);
    gl.bindVertexArray(r.fx.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, r.fxBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, World.fxData, 0, World.fxCount * 9);
    gl.drawArrays(gl.POINTS, 0, World.fxCount);
  }

  // 飘雪
  if (CFG.snow) {
    u = useProg(P.snow);
    gl.uniformMatrix4fv(u.uViewProj, false, World.viewProj);
    gl.uniform3fv(u.uCamPos, cam);
    gl.uniform1f(u.uTime, World.time);
    gl.uniform1f(u.uPxScale, World.pxScale);
    gl.uniform1f(u.uAmount, 1);
    gl.uniform1f(u.uEnv, World.env);
    gl.bindVertexArray(r.snow.vao);
    gl.drawArrays(gl.POINTS, 0, r.snowCount);
  }
  postProcess();
}

// ---- 照片球（实例化四边形 + 纹理数组）----
function drawPhotos() {
  if (World.phoCount <= 0) return;
  const r = World.res;
  const u = useProg(World.P.photo);
  gl.uniformMatrix4fv(u.uView, false, World.view);
  gl.uniformMatrix4fv(u.uProj, false, World.proj);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, r.photoTex.tex);
  gl.uniform1i(u.uTex, 0);
  gl.uniform3fv(u.uRing, World.theme.star);
  const sc = World.fboScene;
  gl.uniform1f(u.uBloom, CFG.bloom);
  gl.uniform1f(u.uUseB3, World.bloom.length > 2 ? 1 : 0);
  gl.uniform2f(u.uInvRes, 1 / sc.w, 1 / sc.h);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, World.bloom[0].tex); gl.uniform1i(u.uB1, 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, World.bloom[1].tex); gl.uniform1i(u.uB2, 2);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, (World.bloom[2] || World.bloom[1]).tex); gl.uniform1i(u.uB3, 3);
  gl.bindVertexArray(r.photos.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, r.phoBuf);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, World.phoData, 0, World.phoCount * 8);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, World.phoCount);
  gl.activeTexture(gl.TEXTURE0);
}

// ---- 后期：辉光 + 合成 ----
function postProcess() {
  const P = World.P;
  gl.disable(gl.BLEND);
  gl.bindVertexArray(World.vaoEmpty);
  let src = World.fboScene;
  for (let i = 0; i < World.bloom.length; i++) {
    const dst = World.bloom[i], tmp = World.bloomT[i];
    bindFBO(dst);
    let u = useProg(P.bright);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(u.uTex, 0);
    gl.uniform2f(u.uTexel, 0.5 / src.w, 0.5 / src.h);
    gl.uniform1f(u.uThresh, i === 0 ? 0.22 : 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    u = useProg(P.blur);
    gl.uniform1i(u.uTex, 0);
    for (let k = 0; k < 2; k++) {
      bindFBO(tmp);
      gl.bindTexture(gl.TEXTURE_2D, dst.tex);
      gl.uniform2f(u.uDir, 1 / dst.w, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      bindFBO(dst);
      gl.bindTexture(gl.TEXTURE_2D, tmp.tex);
      gl.uniform2f(u.uDir, 0, 1 / dst.h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    src = dst;
  }
  // 照片球：辉光链算完后再画进场景，照片本身保持清晰，不会被辉光冲成白球
  if (World.phoCount > 0) {
    bindFBO(World.fboScene);
    gl.enable(gl.BLEND);
    drawPhotos();
    gl.disable(gl.BLEND);
    gl.bindVertexArray(World.vaoEmpty);
  }
  bindFBO(null);
  const u = useProg(P.composite);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, World.fboScene.tex); gl.uniform1i(u.uScene, 0);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, World.bloom[0].tex); gl.uniform1i(u.uB1, 1);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, World.bloom[1].tex); gl.uniform1i(u.uB2, 2);
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, (World.bloom[2] || World.bloom[1]).tex); gl.uniform1i(u.uB3, 3);
  gl.uniform1f(u.uBloom, CFG.bloom);
  gl.uniform1f(u.uFlash, World.flash);
  gl.uniform1f(u.uFade, World.fade);
  gl.uniform1f(u.uTime, World.time);
  gl.uniform1f(u.uVig, 0.55);
  gl.uniform1f(u.uUseB3, World.bloom.length > 2 ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.activeTexture(gl.TEXTURE0);
  gl.enable(gl.BLEND);
}






