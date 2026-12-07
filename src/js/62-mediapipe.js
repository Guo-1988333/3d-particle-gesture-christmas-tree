// ============================================================================
// 62-mediapipe.js  可选的高精度手势引擎（MediaPipe HandLandmarker）
// 优先加载本地 vendor/（需通过本地服务器访问），否则尝试 CDN；都失败则用内置引擎
// ============================================================================
const MP = {
  ready: false, failed: false, landmarker: null, mod: null, base: null,
  CONN: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]],

  async load() {
    if (this.ready) return true;
    if (this.failed) return false;
    const bases = [];
    if (!ENV.isFile) {
      // 动态 import 必须用绝对 URL（相对裸路径会被当成 bare specifier 而失败）
      const vb = new URL('vendor/mediapipe/', document.baseURI).href;
      bases.push({ mod: vb + 'vision_bundle.mjs', wasm: vb + 'wasm', model: vb + 'hand_landmarker.task' });
    }
    bases.push({
      mod: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs',
      wasm: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm',
      model: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    });
    for (const b of bases) {
      try {
        const mod = await import(b.mod);
        const fileset = await mod.FilesetResolver.forVisionTasks(b.wasm);
        let lm;
        const opt = d => ({ baseOptions: { modelAssetPath: b.model, delegate: d }, runningMode: 'VIDEO', numHands: 1 });
        try { lm = await mod.HandLandmarker.createFromOptions(fileset, opt('GPU')); }
        catch (e) { lm = await mod.HandLandmarker.createFromOptions(fileset, opt('CPU')); }
        this.landmarker = lm; this.mod = mod; this.base = b; this.ready = true;
        return true;
      } catch (e) { console.warn('[MediaPipe] 加载失败：' + b.mod + ' ' + (e && e.message)); }
    }
    this.failed = true;
    return false;
  },

  detect(video, mirror) {
    if (!this.landmarker) return { present: false };
    let res;
    try { res = this.landmarker.detectForVideo(video, performance.now()); } catch (e) { return { present: false }; }
    const L = res && res.landmarks && res.landmarks[0];
    if (!L || L.length < 21) return { present: false };
    const pts = L.map(p => ({ x: mirror ? 1 - p.x : p.x, y: p.y, z: p.z }));
    const d = (a, b) => Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y);
    const ext = [
      d(0, 8) > d(0, 6) * 1.12, d(0, 12) > d(0, 10) * 1.12,
      d(0, 16) > d(0, 14) * 1.12, d(0, 20) > d(0, 18) * 1.12,
    ];
    const thumb = d(5, 4) > d(5, 3) * 1.08 && d(0, 4) > d(0, 2) * 1.04;
    const fingers = ext.filter(Boolean).length + (thumb ? 1 : 0);
    const palm = d(0, 9) || 0.1;
    const pinch = d(4, 8) / palm < 0.36 && ext[1] === false;
    // 姿势：OK（拇指食指成圈 + 其余三指至少两指伸直）/ 张开 / 握拳 / 比耶 / 比六（拇指 + 小指）
    const thumbOut = d(17, 4) > d(17, 2) * 1.15 && d(0, 4) > d(0, 3) * 1.02;
    const others = (ext[1] ? 1 : 0) + (ext[2] ? 1 : 0) + (ext[3] ? 1 : 0);
    let pose = 'none';
    if (d(4, 8) / palm < 0.42 && others >= 2) pose = 'ok';
    else if (ext[0] && ext[1] && ext[2] && ext[3]) pose = 'open';
    else if (ext[0] && ext[1] && !ext[2] && !ext[3]) pose = 'peace';
    else if (ext[3] && thumbOut && !ext[0] && !ext[1] && !ext[2]) pose = 'six';
    else if (!ext[0] && !ext[1] && !ext[2] && !ext[3]) pose = 'fist';
    const tip = pinch ? { x: (pts[4].x + pts[8].x) / 2, y: (pts[4].y + pts[8].y) / 2 } : { x: pts[8].x, y: pts[8].y };
    return {
      present: true, fingers, pinch, tip, pose,
      cx: (pts[0].x + pts[5].x + pts[17].x) / 3, cy: (pts[0].y + pts[5].y + pts[17].y) / 3,
      tips: [4, 8, 12, 16, 20].map(i => ({ x: pts[i].x, y: pts[i].y })),
      landmarks: pts, palmR: palm * CV.W, open: 2, area: 0.1,
    };
  },
};
