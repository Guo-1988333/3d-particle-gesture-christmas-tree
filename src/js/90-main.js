// ============================================================================
// 90-main.js  启动与主循环
// ============================================================================
// 在任何 DOM 改动之前保存一份原始页面，用于「导出专属版 HTML」
const PRISTINE_HTML = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
let DIY = null;
try { DIY = window.DIY_DATA || null; } catch (e) { DIY = null; }

const Input = { dragging: false, holdT: 0 };
const canvas = $('#gl');

function startLoop() {
  let last = performance.now(), acc = 0, frames = 0, tourT = 0, planarOn = false;
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.0001, (now - last) / 1000));
    last = now;
    World.time += dt;
    Intro.update(dt);
    World.flash = Math.max(0, World.flash - dt * 0.9);
    if (!Intro.active) Morph.update(dt);   // 开场期间由导演直接控制造型权重
    if (!Intro.active) {
      if (World.growAnim) { World.grow = Math.min(1, World.grow + dt / 2.4); if (World.grow >= 1) World.growAnim = false; }
      if (World.sweep != null && World.sweep < 2) World.sweep = Math.min(2, World.sweep + dt / 2.0);
    }
    if (!Intro.active) {
      // 3D 漫天星海爆发 / 磁力聚拢平滑过渡
      const scSpeed = World.scatterTarget > World.scatter ? 3.2 : 3.8;
      World.scatter = damp(World.scatter, World.scatterTarget, scSpeed, dt);
      if (Math.abs(World.scatter - World.scatterTarget) < 0.001) World.scatter = World.scatterTarget;
      World.starAlpha = 1 - World.scatter * 0.72;
      if (Input.holdT > 0) Input.holdT -= dt;
      if (!(Input.holdT > 0) && !Input.dragging) {
        const wantDist = World.scatterTarget > 0.5 ? 7.2 : 9.6;
        World.cam.dist = damp(World.cam.dist, wantDist, 2.6, dt);
      }
      if (CFG.autoRotate && !Input.dragging && !Gesture.cursor.on) {
        if (CFG.shape === 'wreath' || CFG.shape === 'heart') {   // 平面造型：绕正面小幅摆动（星光云已升级为真 3D 银河，支持 360° 环绕）
          // 平面造型：绕正面小幅摆动，保证任何时候都看得清轮廓
          if (!planarOn) { World.cam.yaw = Math.atan2(Math.sin(World.cam.yaw), Math.cos(World.cam.yaw)); planarOn = true; }
          if (!(Input.holdT > 0)) World.cam.yaw = damp(World.cam.yaw, 0.40 * Math.sin(World.time * 0.24), 1.6, dt);
        } else {
          planarOn = false;
          World.cam.yaw += dt * 0.11;
        }
      }
      if (CFG.autoTour && !Gesture.on && Photos.list.length) {
        tourT += dt;
        if (tourT > 4.2) { tourT = 0; if (Frame.open) Frame.next(); else Frame.show(Math.floor(Math.random() * Photos.list.length), true); }
      } else tourT = 0;
    }
    Photos.update(dt);
    Gesture.update(dt);
    Music.update();
    FX.update(dt, World.time);
    renderFrame();
    acc += dt; frames++;
    if (acc >= 0.5) {
      World.fps = frames / acc; acc = 0; frames = 0;
      if (CFG.showFps) $('#perf').textContent = Math.round(World.fps) + ' FPS';
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

async function boot() {
  if (DIY && DIY.cfg) { Object.assign(CFG, DIY.cfg); saveCFG(); }
  CFG.shape = 'tree';
  CFG.autoTour = false;
  QUAL = QUALITY[CFG.quality] || QUALITY.high;
  if (!initWorld(canvas)) { showFatal('你的浏览器不支持 WebGL2，无法运行 3D 粒子圣诞树。<br>请换用新版 Chrome / Edge / Safari。'); return; }
  resizeWorld();
  window.addEventListener('resize', () => resizeWorld());
  UI.init();
  Gesture.init();
  if (DIY && DIY.photos && DIY.photos.length) {
    Photos.clearStore();
    await Photos.addDataURLs(DIY.photos);
  } else {
    await Photos.init();
  }
  if (DIY && DIY.music && DIY.music.src) Music.setCustom(DIY.music.src, DIY.music.name);
  World.fade = 1;
  World.starAlpha = 1;
  startLoop();
  window.__xmas = { World, Intro, Morph, FX, CFG, Bus, Photos, Frame, Gifts, Gesture, Music, UI, MP, CV, resizeWorld, renderFrame, buildWorld };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
