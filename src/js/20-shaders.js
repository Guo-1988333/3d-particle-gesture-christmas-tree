// ============================================================================
// 20-shaders.js  GLSL 着色器
// ============================================================================
const GLSL_HEAD = '#version 300 es\nprecision highp float;\n';
const GLSL_NOISE = `
float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float hash31(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash21(i),hash21(i+vec2(1.0,0.0)),f.x), mix(hash21(i+vec2(0.0,1.0)),hash21(i+vec2(1.0,1.0)),f.x), f.y); }
float fbm(vec2 p){ float v=0.0,a=0.5; for(int i=0;i<5;i++){ v+=a*vnoise(p); p=p*2.02+vec2(19.1,7.3); a*=0.5; } return v; }
`;

// 全屏三角形
const VS_FULLSCREEN = GLSL_HEAD + `
out vec2 vUv; out vec2 vNdc;
void main(){
  vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2))*2.0-1.0;
  vNdc = p; vUv = p*0.5+0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

// ---------------- 天空：渐变 + 双层星野 + 流动极光幕布 + 柔云 + 满月 ----------------
const VS_SKY = VS_FULLSCREEN;
const FS_SKY = GLSL_HEAD + GLSL_NOISE + `
in vec2 vNdc;
uniform vec3 uCamR, uCamU, uCamF;
uniform float uTanFov, uAspect, uTime;
uniform vec3 uTop, uMid, uHor, uCloudA, uCloudB, uHaze, uAurA, uAurB, uMoonDir;
uniform float uClouds, uAurora, uStars, uMoon, uFlash, uEnv;
out vec4 o;
void main(){
  vec3 d = normalize(uCamF + uCamR*(vNdc.x*uTanFov*uAspect) + uCamU*(vNdc.y*uTanFov));
  float h = d.y;
  vec3 col = mix(uHor, uMid, smoothstep(-0.02, 0.28, h));
  col = mix(col, uTop, smoothstep(0.22, 0.85, h));

  // 1:1 复刻参考图实拍星空：正视野斜贯天际的璀璨银河 + 四层超锐利针尖满天繁星
  vec3 starCol = vec3(0.0);
  if(uStars > 0.001 && h > -0.04){
    // 银河斜带：在默认正视角（-Z 方向）清晰呈现，从右上方斜穿向左下方（贴合参考图构图）
    vec3 mwN = normalize(vec3(0.76, -0.60, 0.25));
    vec3 mwT = normalize(cross(vec3(0.0, 1.0, 0.0), mwN));
    vec3 mwB = cross(mwN, mwT);
    float mwV = dot(d, mwN) + 0.08;
    float mwU = atan(dot(d, mwB), dot(d, mwT));
    float mwBand = exp(-mwV * mwV * 16.5) * smoothstep(0.02, 0.22, h);
    float mwCore = exp(-mwV * mwV * 46.0) * smoothstep(0.04, 0.24, h);
    float mwCloud = fbm(vec2(mwU * 4.5, mwV * 9.5) + 1.8);
    float mwFine  = fbm(vec2(mwU * 11.0 - 2.3, mwV * 18.0));
    // 真实银河暗尘裂隙（dark rift）+ 明亮星云亮核
    float rift = smoothstep(0.28, 0.72, fbm(vec2(mwU * 6.8 + 4.2, mwV * 15.0)));
    float mwDens = mwBand * smoothstep(0.20, 0.78, mwCloud * 0.65 + mwFine * 0.42) * (0.28 + 0.72 * rift);
    vec3 mwCol = mix(vec3(0.14, 0.28, 0.72), vec3(0.46, 0.36, 0.88), mwFine);
    mwCol = mix(mwCol, vec3(0.84, 0.90, 1.0), smoothstep(0.42, 0.85, mwCloud * rift) * 0.72);
    col += mwCol * (mwDens * 0.72 + mwCore * mwFine * rift * 0.55) * uStars;

    // 超锐利针尖繁星（4 层不同尺度，极窄光斑模拟单反星空实拍质感）
    vec3 p0 = d * 270.0; vec3 ip0 = floor(p0); vec3 fp0 = fract(p0) - 0.5;
    float hs0 = hash31(ip0 + 7.3);
    float m0 = step(mix(0.986, 0.942, mwBand * 0.9), hs0);
    float fall0 = smoothstep(0.26, 0.0, length(fp0));
    vec3 tint0 = mix(vec3(0.76, 0.88, 1.0), vec3(1.0, 0.95, 0.84), fract(hs0 * 53.0));
    starCol += tint0 * m0 * fall0 * (0.45 + 0.75 * fract(hs0 * 29.0)) * (1.0 + mwBand * 0.75);

    vec3 p1 = d * 155.0; vec3 ip1 = floor(p1); vec3 fp1 = fract(p1) - 0.5;
    float hs1 = hash31(ip1 + 1.9);
    float m1 = step(mix(0.990, 0.968, mwBand * 0.85), hs1);
    float tw1 = 0.72 + 0.28 * sin(uTime * (1.4 + hs1 * 4.5) + hs1 * 80.0);
    float fall1 = smoothstep(0.24, 0.0, length(fp1));
    vec3 tint1 = mix(vec3(0.78, 0.90, 1.0), vec3(1.0, 0.92, 0.78), fract(hs1 * 37.0));
    starCol += tint1 * m1 * tw1 * fall1 * (0.70 + hs1 * 0.95);

    vec3 p2 = d * 86.0; vec3 ip2 = floor(p2); vec3 fp2 = fract(p2) - 0.5;
    float hs2 = hash31(ip2 + 13.7);
    float m2 = step(mix(0.9955, 0.986, mwBand * 0.65), hs2);
    float tw2 = 0.75 + 0.25 * sin(uTime * (1.8 + hs2 * 4.0) + hs2 * 50.0);
    float fall2 = smoothstep(0.22, 0.0, length(fp2));
    starCol += vec3(0.96, 0.98, 1.0) * m2 * tw2 * fall2 * 1.45;
    starCol *= uStars * smoothstep(0.01, 0.14, h);
  }

  // 1:1 复刻参考图极光：紧贴雪山脊线上方的清晰垂直竖条光帘（锐利亮白薄荷绿底缘 → 快速过渡浓郁极光紫 → 梦幻玫粉顶端，上方完整留出深蓝银河星空）
  if(uAurora > 0.001 && h > 0.01){
    float az = atan(d.x, -d.z);
    vec3 aurSum = vec3(0.0);
    for(int c=0; c<3; c++){
      float fc = float(c);
      float drift = uTime * (0.055 - fc * 0.014) * (c == 1 ? -1.0 : 1.0);
      float aCoord = az * (1.75 + fc * 0.55) + fc * 2.05 + drift;
      // 紧贴雪山脊线上方的清晰波浪底缘（c=0 主波带 / c=1 左侧回环高光幕 / c=2 右侧远景薄帘）
      float baseH = (c == 1 ? 0.115 : (0.088 + fc * 0.022))
                  + sin(aCoord * 1.85) * 0.028
                  + sin(aCoord * 3.80 - uTime * 0.12 + fc) * 0.012;
      float dh = h - baseH;
      float maxDh = (c == 1 ? 0.34 : 0.26);
      if(dh > -0.014 && dh < maxDh){
        // 极高解析度的垂直平行竖条光柱（贴近参考图一根根清晰直立的竖纹）
        float s1 = vnoise(vec2(az * (34.0 + fc * 10.0) + drift * 2.5, fc * 4.3 + uTime * 0.04));
        float s2 = vnoise(vec2(az * (82.0 + fc * 18.0) - drift * 3.5, fc * 8.7 - uTime * 0.07));
        float rays = pow(max(0.22 + 0.78 * s1, 0.0001), 1.55) * (0.38 + 0.62 * s2);
        // 沿方位角自然聚散：形成参考图左侧高耸玫紫光环 + 中右连绵起伏竖条光帘
        float cluster = smoothstep(0.18, 0.74, 0.5 + 0.5 * sin(az * (2.05 + fc * 0.55) + fc * 2.2 + sin(az * 1.1) * 0.7 + uTime * 0.03));
        // 极锐利发光底缘 + 干净垂直上扬淡出（把上半天空彻底留给璀璨银河与繁星！）
        float lowerEdge = smoothstep(-0.010, 0.007, dh);
        float upperFade = exp(-max(dh, 0.0) * (c == 1 ? 7.2 : 9.4));
        float hemGlow   = smoothstep(-0.008, 0.005, dh) * exp(-max(dh, 0.0) * 42.0);
        // 快速清晰的垂直三段实拍色彩：0~20% 亮白薄荷绿底缘 → 20~55% 浓郁极光紫 → 55~100% 梦幻玫粉紫
        float colH = clamp(dh / (c == 1 ? 0.22 : 0.17), 0.0, 1.0);
        vec3 cMint   = vec3(0.32, 1.00, 0.76);
        vec3 cCyan   = vec3(0.28, 0.88, 1.00);
        vec3 cViolet = vec3(0.58, 0.24, 1.00);
        vec3 cPink   = vec3(0.98, 0.26, 0.76);
        vec3 curCol = mix(cMint, cCyan, smoothstep(0.04, 0.22, colH));
        curCol = mix(curCol, cViolet, smoothstep(0.18, 0.50, colH));
        curCol = mix(curCol, cPink, smoothstep(0.44, 0.88, colH) * 0.95);
        // 底缘极锐利白绿荧光边
        curCol += vec3(0.68, 1.0, 0.90) * hemGlow * 1.25;
        float w = (c == 0 ? 1.15 : (c == 1 ? 0.95 : 0.65));
        aurSum += curCol * lowerEdge * upperFade * rays * cluster * w;
      }
    }
    col += aurSum * (0.92 * uAurora * smoothstep(0.02, 0.07, h));
  }

  // 极淡紫蓝背景薄雾（压低不透明度，确保银河与满天繁星清透锐利）
  if(uClouds > 0.001 && h > -0.02){
    vec2 q = d.xz/max(h + 0.22, 0.10);
    float n  = fbm(q*0.48 + vec2(uTime*0.010, uTime*0.003));
    float n2 = fbm(q*1.15 - vec2(uTime*0.016, 0.0) + 7.0);
    float dens = smoothstep(0.46, 0.88, n*0.72 + n2*0.36);
    float fade = smoothstep(-0.01, 0.20, h)*smoothstep(0.90, 0.30, h);
    vec3 cc = mix(uCloudA, uCloudB, smoothstep(0.35, 0.92, n2*0.6 + n*0.45));
    col = mix(col, cc, dens*fade*uClouds*0.12);
  }

  // 细节满月（可开关：默认关闭以呈现纯粹暗夜银河与极光）
  if(uMoon > 0.001){
    float md = dot(d, uMoonDir);
    float disc = smoothstep(0.99928, 0.99962, md);
    if(disc > 0.0){
      float mare = fbm(d.xy*42.0 + 3.4);
      float mare2 = vnoise(d.xy*95.0 + 1.2);
      float limb = smoothstep(0.99928, 0.99985, md);
      vec3 mc = mix(vec3(0.98,0.96,0.90), vec3(0.74,0.78,0.86), smoothstep(0.42,0.74,mare*0.8 + mare2*0.2));
      mc *= 0.82 + 0.18*limb;
      col = mix(col, mc, disc*0.96*uMoon);
    }
    col += vec3(0.76,0.84,1.0)*(pow(max(md,0.0), 1100.0)*0.48 + pow(max(md,0.0), 85.0)*0.11)*uMoon;
  }

  col = mix(col, uHaze, smoothstep(0.08, -0.02, h)*0.85);
  col += uFlash*vec3(0.55,0.72,1.0)*0.12;
  col = col*uEnv + starCol;
  o = vec4(col, 1.0);
}`;

// ---------------- 静谧极光冰湖 + 远岸雪地 ----------------
const VS_GROUND = GLSL_HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
uniform mat4 uViewProj;
out vec3 vW; out vec3 vN;
void main(){ vW = aPos; vN = aNor; gl_Position = uViewProj*vec4(aPos,1.0); }`;
const FS_GROUND = GLSL_HEAD + GLSL_NOISE + `
in vec3 vW; in vec3 vN;
uniform vec3 uCamPos, uGround, uHaze, uGlow, uLightDir, uAurA, uAurB;
uniform float uTime, uFlash, uEnv, uAurora;
out vec4 o;
void main(){
  float r = length(vW.xz);
  vec3 n = normalize(vN);
  float n1 = fbm(vW.xz*0.22);
  float n2 = vnoise(vW.xz*2.6);

  // 远岸雪地（r > 21 过渡）
  float dif = clamp(dot(n, normalize(uLightDir + vec3(0.0,0.55,0.0)))*0.5 + 0.5, 0.0, 1.0);
  vec3 snow = uGround*(0.10 + 0.20*n1)*(0.82 + 0.18*n2)*(0.52 + 0.72*dif);
  vec2 gq = vW.xz*8.0; vec2 g = floor(gq); vec2 gf = fract(gq) - 0.5;
  float hs = hash21(g);
  float tw = step(0.986, hs)*(0.5 + 0.5*sin(uTime*2.0 + hs*60.0))*smoothstep(0.32, 0.0, length(gf));
  snow += vec3(0.95,0.98,1.0)*tw*0.18*smoothstep(34.0, 8.0, r);

  // 广阔镜面冰湖（r < 24）：映出流动极光与树底暖光
  float ice = smoothstep(26.0, 18.0, r);
  vec3 V = normalize(vW - uCamPos);
  vec3 R = reflect(V, normalize(vec3((n2 - 0.5)*0.035, 1.0, (n1 - 0.5)*0.035)));
  float fres = pow(1.0 - max(dot(-V, vec3(0.0,1.0,0.0)), 0.0), 3.2);
  vec3 iceCol = mix(vec3(0.010,0.022,0.056), vec3(0.028,0.062,0.120), n1*0.55 + 0.25);

  // 冰面波纹极光倒影（亮度克制静谧，轻柔映出翠绿→紫红波纹不抢圣诞树主体）
  if(uAurora > 0.001){
    vec2 rp = R.xz * (1.25 / max(R.y + 0.16, 0.09));
    float rflow = fbm(rp * 0.26 + vec2(uTime * 0.035, -uTime * 0.018));
    float rw1 = sin(rp.x * 0.95 + uTime * 0.22 + rflow * 2.2) * 0.68;
    float rw2 = sin(rp.x * 2.15 - uTime * 0.18 + rp.y * 0.65 + rflow * 1.5) * 0.26;
    float rc = rp.y * 0.76 + rw1 + rw2 + rflow * 1.15;
    float rb1 = exp(-pow(max(abs(sin(rc * 1.55)), 0.0001), 1.35) * 8.5);
    float rb2 = exp(-pow(max(abs(sin(rc * 1.15 + 1.48 + rp.x * 0.24)), 0.0001), 1.45) * 9.5) * 0.70;
    float rsh = 0.58 + 0.42 * vnoise(vec2(rp.x * 6.0 + vW.x * 0.25, uTime * 0.22 + vW.z * 0.2));
    vec3 aurRef = (mix(uAurA, vec3(0.10, 1.0, 0.54), 0.35) * rb1 + mix(uAurB, vec3(1.0, 0.22, 0.58), 0.45) * rb2) * rsh * uAurora * (0.08 + 0.15 * fres);
    iceCol += aurRef * smoothstep(24.0, 3.5, r);
  }

  // 树底暖光池 + 极细腻的星光涟漪（贴近 v5 质感）
  float warmPool = exp(-r*0.38)*0.28 + exp(-r*1.15)*0.22;
  iceCol += uGlow*warmPool;
  float ripPhase = r*4.6 - uTime*1.15;
  float ripLine = pow(max(0.0, sin(ripPhase + n1*1.4)), 14.0);
  float ripFade = smoothstep(0.6, 1.4, r)*smoothstep(6.2, 2.0, r);
  iceCol += mix(uGlow, vec3(0.70,0.92,1.0), 0.45)*ripLine*ripFade*0.26;
  // 细微冰晶反光
  iceCol += vec3(0.82,0.92,1.0)*tw*0.14*smoothstep(18.0, 2.0, r);

  vec3 col = mix(snow, iceCol, ice);
  float dist = length(vW - uCamPos);
  float fog = 1.0 - exp(-dist*0.015);
  col = mix(col, uHaze, clamp(fog, 0.0, 1.0));
  col += uFlash*vec3(0.55,0.72,1.0)*0.10*(1.0 - fog);
  col *= uEnv;
  o = vec4(col, 1.0);
}`;

// ---------------- 远岸真实雪松剪影林（实例化）----------------
const VS_FOREST = GLSL_HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 iPosScale;
layout(location=3) in vec4 iSeed;
layout(location=4) in float aEdge;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
out vec3 vW; out vec3 vN; out float vSnow; out float vSeed; out float vEdge; out float vH;
void main(){
  float sd = iSeed.x;
  vec3 p = aPos;
  float ang = atan(p.z, p.x);
  // 有机不规则松针簇轮廓扰动（彻底告别生硬圆锥）
  float wob = 1.0
    + 0.22*sin(p.y*13.0 + sd*53.0)
    + 0.16*sin(ang*5.0 + sd*29.0 + p.y*7.0)
    + 0.10*cos(ang*9.0 - sd*41.0 + p.y*11.0);
  p.xz *= wob;
  p.y *= iSeed.y;
  float nearK = smoothstep(8.0, 14.0, length(iPosScale.xz - uCamPos.xz));
  vec3 wp = p*iPosScale.w*nearK + iPosScale.xyz;
  vW = wp; vN = aNor; vSnow = iSeed.z; vSeed = sd; vEdge = aEdge; vH = aPos.y;
  gl_Position = uViewProj*vec4(wp,1.0);
}`;
const FS_FOREST = GLSL_HEAD + GLSL_NOISE + `
in vec3 vW; in vec3 vN; in float vSnow; in float vSeed; in float vEdge; in float vH;
uniform vec3 uCamPos, uHaze, uLightDir, uGlow;
uniform float uFlash, uEnv;
out vec4 o;
void main(){
  vec3 n = normalize(vN);
  float nz  = fbm(vW.xz*1.6 + vec2(vW.y*1.2, vSeed*17.0));
  float nz2 = vnoise(vW.xz*6.5 + vW.y*4.5);
  // 枝梢覆薄雪，树身深沉松绿剪影
  float snow = smoothstep(0.42, 0.82, n.y*0.60 + nz*0.45 + nz2*0.18 + vSnow*0.16 + vEdge*0.24)*smoothstep(0.10, 0.45, vH);
  vec3 needle = mix(vec3(0.008,0.022,0.036), vec3(0.026,0.072,0.082), nz*0.6 + vEdge*0.4);
  vec3 base = mix(needle, vec3(0.42,0.52,0.74), snow*0.72);
  float dif = max(dot(n, uLightDir), 0.0);
  // 柔和月光轮廓光
  vec3 V = normalize(uCamPos - vW);
  float rim = pow(1.0 - max(dot(n, V), 0.0), 2.5)*0.22;
  vec3 col = base*(0.18 + 0.46*dif) + vec3(0.18,0.28,0.52)*rim*vH;
  float d0 = length(vW.xz);
  col += uGlow*base*exp(-d0*0.07)*0.45;
  float dist = length(vW - uCamPos);
  float fog = 1.0 - exp(-dist*0.020);
  col = mix(col, uHaze, clamp(fog, 0.0, 0.92));
  col += uFlash*vec3(0.5,0.65,1.0)*0.10*(1.0 - fog);
  col *= uEnv;
  o = vec4(col, 1.0);
}`;

// ---------------- 远山（嶙峋棱角 + 崎岖岩脉沟壑 + 迎光雪脊明暗切面）----------------
const VS_MOUNT = GLSL_HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aCol;
uniform mat4 uViewProj;
out vec3 vW; out vec3 vC;
void main(){ vW = aPos; vC = aCol; gl_Position = uViewProj*vec4(aPos,1.0); }`;
const FS_MOUNT = GLSL_HEAD + GLSL_NOISE + `
in vec3 vW; in vec3 vC;
uniform vec3 uCamPos, uHaze;
uniform float uFlash, uEnv;
out vec4 o;
float ridgeNoise(vec2 p){
  float v = 0.0, a = 0.55;
  for(int i=0; i<4; i++){
    float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
    v += n * n * a;
    p = p * 2.15 + vec2(7.3, 13.1);
    a *= 0.48;
  }
  return v;
}
void main(){
  float az = atan(vW.z, vW.x);
  float hNorm = vC.r;
  float slopeDir = vC.g;       // 0..1 指示坡面朝向（>0.5 迎月光侧，<0.5 背光侧）
  float nearLayer = vC.b;
  // 沿山坡倾斜拉伸的脊状岩脉与深沟（沟壑）
  vec2 uv = vec2(az * (nearLayer > 0.5 ? 46.0 : 34.0) + vW.y * 0.14, vW.y * 0.32);
  float r0 = ridgeNoise(uv);
  float rDx = ridgeNoise(uv + vec2(0.18, 0.04)) - r0;
  float rDy = ridgeNoise(uv + vec2(0.0, 0.18)) - r0;
  // 刀削切面法线明暗：亮脊与深暗沟壑对比鲜明
  float facetLight = clamp(0.45 + rDx * 2.8 - rDy * 1.1 + (slopeDir - 0.5) * 0.95, 0.0, 1.0);
  // 高处山脊与迎光岩肋覆雪，深沟壑露出深靛蓝冷岩
  float snowMask = smoothstep(0.28, 0.78, hNorm * 0.85 + r0 * 0.52 + (facetLight - 0.4) * 0.45);
  vec3 rockDark = vec3(0.012, 0.022, 0.058);
  vec3 rockMid  = vec3(0.045, 0.068, 0.135);
  vec3 snowLit  = vec3(0.42, 0.56, 0.82);
  vec3 snowShad = vec3(0.11, 0.17, 0.34);
  vec3 rock = mix(rockDark, rockMid, smoothstep(0.2, 0.8, facetLight));
  vec3 snow = mix(snowShad, snowLit, smoothstep(0.25, 0.85, facetLight));
  vec3 c = mix(rock, snow, snowMask * smoothstep(0.05, 0.35, hNorm));
  // 极细微的山巅月光/极光边缘轮廓光
  c += vec3(0.16, 0.34, 0.50) * smoothstep(0.75, 1.0, hNorm) * (0.25 + 0.55 * facetLight) * 0.35;
  float dist = length(vW - uCamPos);
  float fog = 1.0 - exp(-dist * (nearLayer > 0.5 ? 0.0052 : 0.0068));
  vec3 col = mix(c, uHaze, clamp(fog, 0.0, 0.86));
  col += uFlash * vec3(0.5, 0.65, 1.0) * 0.10;
  col *= uEnv;
  o = vec4(col, 1.0);
}`;

// ---------------- 粒子（圣诞树主体，5 个造型目标 + 自底向上螺旋编织）----------------
const VS_PARTICLE = GLSL_HEAD + `
layout(location=0) in vec3 aT0;
layout(location=1) in vec3 aT1;
layout(location=2) in vec3 aT2;
layout(location=3) in vec3 aT3;
layout(location=4) in vec3 aT4;
layout(location=5) in vec3 aT5;
layout(location=6) in vec4 aCol;
layout(location=7) in vec4 aRnd;
layout(location=8) in float aGrow;
layout(location=9) in vec4 aCol2;
layout(location=10) in vec4 aGal;
layout(location=11) in vec4 aHrt;
uniform mat4 uViewProj, uModel;
uniform float uSweep;
uniform vec4 uW;
uniform float uWSpiral, uWCloud, uMorph, uScatter, uTime, uPxScale, uSizeMul, uAudio, uReveal, uReflect, uBright, uStarlight;
uniform float uGrow, uSpin, uGrowTop;
uniform vec3 uAlt, uAlt2, uCloudPos;
out vec4 vCol; out float vKind; out float vAdd;
void main(){
  vec3 p = aT0*uW.x + aT1*uW.y + aT2*uW.z + aT3*uW.w + aT4*uWSpiral + aT5*uWCloud;
  float sd = aRnd.x;
  float ang = uMorph*2.2;
  float ca = cos(ang), sa = sin(ang);
  p.xz = vec2(ca*p.x - sa*p.z, sa*p.x + ca*p.z);
  vec3 sd3 = normalize(vec3(sin(sd*12.9898), cos(sd*78.233)*0.6, sin(sd*37.719)));
  p += sd3*uMorph*(0.25 + 0.9*fract(sd*7.13));
  p += sd3*sin(uTime*0.6 + sd*6.283)*0.009;
  p.y += sin(uTime*1.1 + sd*9.0)*0.011*(1.0 + uMorph*3.0);
  float wakeFade = 1.0;
  if(uW.z > 0.001){
    float tag = aCol2.w;
    float dx = 0.0, dy = 0.0, dz = 0.0;
    float spd = uTime * 6.4;
    if(tag >= 10.0){
      // 四鹿错拍：四蹄交替屈膝抬腿 + 踏空前迈 + 发力后蹬
      float code = floor(tag) - 10.0;
      float deer = floor(code / 4.0);
      float legF = code - deer * 4.0;
      float sL = fract(tag);
      float bPh = spd + deer * 1.57;
      float isHind = legF > 1.5 ? 1.0 : 0.0;
      // 肩/胯根部精确跟随躯干对应部位起伏，确保腿根不断裂
      float hipK = isHind > 0.5 ? 0.04 : 0.30;
      float rootDy = sin(bPh - 0.6)*0.055 + hipK*sin(bPh - 1.15)*0.072;
      float rootDx = cos(bPh)*0.020 + hipK*cos(bPh - 1.15)*0.026;
      float lPh = bPh + isHind * 3.08 + (mod(legF, 2.0) > 0.5 ? 0.92 : 0.0);
      float stride = -sin(lPh) * 0.25 * pow(sL, 1.12);
      float kneeFold = max(0.0, cos(lPh)) * max(0.0, sL - 0.42) * 0.22;
      float lift = max(0.0, cos(lPh)) * 0.21 * sL + sin(sL * 3.14159) * max(0.0, cos(lPh - 0.45)) * 0.085;
      dx = rootDx + stride + kneeFold;
      dy = rootDy + lift;
    } else if(tag >= 7.0){
      // 鹿蹄下 → 雪橇尾后翻涌的银白极光星尘云海
      float sW = fract(fract(tag) + uTime * 0.40);
      dx = sW * 5.0;
      dy = -pow(sW, 1.2) * 0.55 + sin(sW * 7.0 - uTime * 3.0) * 0.06;
      dz = (aRnd.z - 0.5) * 0.9 * sW;
      wakeFade = mix(1.0, smoothstep(0.0, 0.10, sW) * smoothstep(1.0, 0.70, sW), uW.z);
    } else if(tag >= 6.0){
      // 雪橇轻颠 + 圣诞老人右手高举挥手 + 左手抖缰 + 车尾宫灯摇曳
      dx = sin(spd) * 0.018;
      dy = sin(spd - 1.45) * 0.034;
      if(tag > 6.90){
        dx += sin(uTime * 2.6) * 0.035;
      } else if(tag > 6.50){
        float armK = clamp((tag - 6.55) / 0.30, 0.0, 1.0);
        dx += sin(uTime * 7.5) * 0.10 * armK * armK;
        dz += cos(uTime * 7.5) * 0.04 * armK;
      } else if(tag > 6.08){
        float armK = clamp((tag - 6.10) / 0.32, 0.0, 1.0);
        dx += sin(spd - 0.65) * 0.045 * armK;
        dy += cos(spd - 0.65) * 0.030 * armK;
      }
    } else if(tag >= 5.0){
      // 长缰绳：前端随领头鹿起伏，后端随圣诞老人拉拽，中段弹性波动
      float sR = fract(tag);
      float dDy = sin(spd - 0.6) * 0.055;
      float sDy = sin(spd - 1.45) * 0.034 + cos(spd - 0.65) * 0.030;
      float sDx = sin(spd) * 0.018 + sin(spd - 0.65) * 0.045;
      dx = mix(0.0, sDx, sR);
      dy = mix(dDy, sDy, sR) + sin(spd * 2.0 - sR * 6.0) * 0.03 * sin(sR * 3.14159);
    } else if(tag >= 1.0){
      // 四鹿躯干腾跃 + 昂首点步律动（错拍）
      float deer = floor(tag) - 1.0;
      float hK = fract(tag);
      float bPh = spd + deer * 1.57;
      dy = sin(bPh - 0.6)*0.055 + hK*sin(bPh - 1.15)*0.072;
      dx = cos(bPh)*0.020 + hK*cos(bPh - 1.15)*0.026;
    }
    float ct = 0.99340, st = 0.11475;
    p.x += (dx * ct + dy * st) * 0.84 * uW.z;
    p.y += (-dx * st + dy * ct) * 0.84 * uW.z;
    p.z += dz * uW.z;
  }
  // 星光云：星云丝缕缓缓翻涌流动
  if(uW.y > 0.001){
    p += vec3(sin(uTime*0.45 + aT1.y*1.8 + sd*3.0), cos(uTime*0.38 + aT1.x*1.6), sin(uTime*0.41 + aT1.x*1.3 + aT1.y))*0.06*uW.y;
  }
  // 爱心：心跳脉动
  if(uW.w > 0.001){
    float beat = pow(max(0.0, sin(uTime*2.6)), 10.0)*0.06;
    vec3 hc = vec3(0.0, 2.15, 0.0);
    p = mix(p, hc + (p - hc)*(1.0 + beat), uW.w);
  }
  // 圣诞树专属：矩阵数据雨垂直下落 / 暖金小爱心轻浮
  if(uW.x > 0.001){
    if(aCol.a > 5.5 && aCol.a < 6.5){
      float H = 5.5;
      float ny = 0.10 + mod(aT0.y - 0.10 - uTime*(1.1 + aRnd.z*0.9), H);
      p.y += (ny - aT0.y)*uW.x;
    } else if(aCol.a > 6.5){
      p.y += sin(uTime*1.3 + sd*20.0)*0.09*uW.x;
    }
  }
  // 手势张开：3D 漫天星海爆发（uScatter 0→1，保留少量中央螺旋骨架光带，其余粒子向四周 3D 空间旋转漫散）
  if(uScatter > 0.0005){
    float keepRib = (aCol.a > 3.5 && aCol.a < 4.5 && fract(sd*13.7) < 0.24) ? 1.0 : 0.0;
    float sc = uScatter*(1.0 - keepRib*0.82);
    float phi = sd*6.2831853*7.0 + uTime*(0.14 + 0.16*aRnd.z);
    float ct = fract(sd*31.7)*2.0 - 1.0;
    float st = sqrt(max(0.0, 1.0 - ct*ct));
    float rad = 2.6 + pow(fract(sd*17.3), 0.65)*9.8;
    vec3 targetP = vec3(cos(phi)*st*rad, 2.2 + ct*4.6 + sin(uTime*0.8 + sd*19.0)*0.25, sin(phi)*st*rad);
    // 爆发途中带一点旋涡旋转感
    float twist = sc*(1.0 - sc)*2.8;
    float ctw = cos(twist), stw = sin(twist);
    vec3 bp = mix(p, targetP, sc);
    bp.xz = vec2(ctw*bp.x - stw*bp.z, stw*bp.x + ctw*bp.z);
    p = bp;
  }
  // 开场 Phase 1：优美 S 形星尘丝带蜿蜒升向树顶（uWCloud > 0，uSpin 驱动丝带前沿 0→1.35）
  float ribAlpha = 1.0;
  float front = 0.0;
  float gk = 1.0;
  if(uWCloud > 0.001){
    float s = 1.0 - aGrow;                           // 0=丝带底部 → 1=树顶星
    float head = uSpin;
    float tailVis = smoothstep(head - 0.58, head - 0.05, s);
    float headVis = smoothstep(head + 0.10, head - 0.02, s);
    ribAlpha = tailVis*headVis;
    // 丝带自身轻柔流动起伏，像星尘在微风中飘荡
    p.x += sin(s*7.0 - uTime*2.1 + sd*6.0)*0.16*(1.0 - s*0.6);
    p.z += cos(s*6.0 - uTime*1.8 + sd*5.0)*0.16*(1.0 - s*0.6);
    // 越靠近丝带头部越聚拢成璀璨流光核心
    float tipBoost = smoothstep(head - 0.14, head, s)*headVis;
    front = tipBoost*0.85;
  } else {
    // 开场织树：自底向上紧随双股交叉光束丝滑成型（0=树底 → 1=树顶）
    // 参考视频：地面光环旋涡 → 粒子沿螺旋从外圈旋入、自下而上凝聚成树
    float g0 = aGrow*0.88;
    gk = smoothstep(g0, g0 + 0.12, uGrow);
    front = gk*(1.0 - gk)*4.0;
    if(uGrow < 0.999){
      // 飞行阶段：比到位提前 0.22 出现在外圈旋涡中
      float fly = smoothstep(g0 - 0.10, g0 - 0.01, uGrow)*smoothstep(0.0, 0.03, uGrow);
      float e = 1.0 - gk;
      float ee = e*e*(3.0 - 2.0*e);
      float r0 = length(p.xz);
      float a0 = atan(p.z, p.x) + ee*(2.8 + 1.8*fract(sd*4.7));
      float rr = r0 + ee*(0.35 + 0.55*fract(sd*5.31));
      p.x = cos(a0)*rr; p.z = sin(a0)*rr;
      p.y = max(0.03, p.y - ee*(0.30 + 0.30*fract(sd*2.9)) + sin(uTime*3.0 + sd*20.0)*0.03*ee);
      gk = fly*mix(0.35, 1.0, gk);
      front = max(front, fly*ee*0.8);
    }
  }
  vec4 wp = uModel*vec4(p, 1.0);
  gl_Position = uViewProj*wp;
  float tw = 0.5 + 0.5*sin(uTime*(0.9 + aRnd.z*3.4) + aRnd.w*6.2831);
  float kind = aCol.a;
  float galStar = aGal.w >= 2.0 ? 1.0 : 0.0;
  float hrtStar = aHrt.w >= 2.0 ? 1.0 : 0.0;
  float galSz = galStar > 0.5 ? (0.075 + 0.05*aRnd.z) : (0.024 + 0.026*aRnd.w);
  float hrtSz = hrtStar > 0.5 ? (0.07 + 0.05*aRnd.z) : (0.020 + 0.022*aRnd.w);
  float baseSz = mix(aRnd.y, clamp(aRnd.y, 0.026, 0.052), uW.z);
  baseSz = mix(baseSz, galSz, uW.y);
  baseSz = mix(baseSz, hrtSz, uW.w);
  float size = baseSz*uSizeMul*(0.76 + 0.48*tw*mix(1.0, 0.45, uW.z));
  if(kind > 1.5 && kind < 2.5) size *= 1.0 + uAudio*0.85;
  float vis = uWCloud > 0.001 ? ribAlpha : gk;
  size *= mix(0.68, 1.0, vis)*(1.0 + front*0.65)*(1.0 + uScatter*0.42);
  if(uWCloud > 0.001) size *= 0.85;
  gl_PointSize = clamp(size*uPxScale/max(gl_Position.w, 0.05), 1.0, 96.0);
  float rev = 1.0 - smoothstep(uReveal - 0.04, uReveal, sd);
  vec3 c = aCol.rgb;
  if(kind < 0.5) c = mix(c, uAlt*0.52 + c*0.48, clamp(1.0 - uW.x - uW.z, 0.0, 1.0)*0.85);
  if(uW.z > 0.001) c = mix(c, aCol2.rgb, smoothstep(0.0, 0.85, uW.z));
  if(uW.y > 0.001) c = mix(c, aGal.rgb, smoothstep(0.0, 0.85, uW.y));
  if(uW.w > 0.001){
    // 沿丝带流动的高光脉冲
    float flow = fract(fract(aHrt.w) - uTime*0.22);
    float pulse = 0.65 + 0.9*smoothstep(0.88, 1.0, flow);
    c = mix(c, aHrt.rgb*pulse, smoothstep(0.0, 0.85, uW.w));
  }
  // 切换形态生成特效：由中心向外扫描点亮，前沿炽白流光
  float sweepVis = 1.0, sweepFront = 0.0;
  if(uSweep < 1.95){
    float key = clamp(length(p - vec3(0.0, 2.2, 0.0))/4.2, 0.0, 1.0)*0.78 + sd*0.22;
    sweepVis = smoothstep(key - 0.10, key, uSweep);
    sweepFront = sweepVis*(1.0 - sweepVis)*4.0;
    c += vec3(1.0, 0.95, 0.9)*sweepFront*1.1;
  }
  // S 形星尘丝带阶段：银白+微金星尘质感（贴近参考视频 n1 / n2）
  if(uWCloud > 0.001) c = mix(c, mix(vec3(0.86, 0.93, 1.0), uAlt, 0.24)*(0.75 + 0.55*fract(sd*7.3)), uWCloud);
  // 编织前沿流光增亮（丝绸下摆质感）
  c += mix(vec3(0.86, 0.93, 1.0), uAlt, 0.35)*front*0.85;
  float rf = uReflect < 0.99 ? exp(-abs(p.y)*0.78)*uReflect : 1.0;
  float slMul = (kind > 0.5 && kind < 4.5) ? mix(uStarlight, max(uStarlight, 0.88), uW.z) : 1.0;
  gl_PointSize = clamp(gl_PointSize*mix(0.3, 1.0, sweepVis)*(1.0 + sweepFront*1.2), 1.0, 96.0);
  vCol = vec4(c*uBright*slMul*rf*(0.78 + 0.44*tw*mix(1.0, 0.45, uW.z)), rev*vis*wakeFade*mix(0.08, 1.0, sweepVis));
  vKind = uWCloud > 0.001 ? 1.0 : (uW.z > 0.5 ? 0.0 : (uW.y > 0.5 ? (galStar > 0.5 ? 2.0 : 1.0) : (uW.w > 0.5 ? (hrtStar > 0.5 ? 2.0 : 1.0) : (kind > 5.5 ? 1.0 : kind))));
  vAdd = (uReflect < 0.99 || uWCloud > 0.001 || (uGrow < 0.999 && front > 0.35)) ? 1.0 : 0.0;
}`;
const FS_PARTICLE = GLSL_HEAD + `
in vec4 vCol; in float vKind; in float vAdd;
uniform float uReflect;
out vec4 o;
void main(){
  vec2 d = gl_PointCoord*2.0 - 1.0;
  float r = length(d);
  if(r > 1.0) discard;
  float soft = 1.0 - r;
  float core = smoothstep(0.52, 0.0, r);
  float glow = soft*soft;
  float a = glow*0.26 + core*0.70;
  // 闪光彩灯与螺旋光带：带锐利十字星芒
  if(vKind > 1.5 && vKind < 2.5){
    float fl = max(0.0, 1.0-abs(d.x)*10.5)*max(0.0, 1.0-abs(d.y)*1.5)
             + max(0.0, 1.0-abs(d.y)*10.5)*max(0.0, 1.0-abs(d.x)*1.5);
    a = glow*0.22 + core*0.85 + fl*0.52;
  } else if(vKind > 3.5 && vKind < 4.5){
    a = glow*0.42 + core*0.92;
  }
  float al = clamp(a, 0.0, 1.0);
  // 针叶(0)与树干(5)走遮挡层，其他走叠加发光层
  bool solid = (vKind < 0.5 || vKind > 4.5) && vAdd < 0.5;
  if(solid) o = vec4(vCol.rgb*al*0.48*vCol.a*uReflect, al*0.92*vCol.a*uReflect);
  else      o = vec4(vCol.rgb*al*mix(0.27, 0.54, vAdd)*vCol.a*uReflect, 0.0);
}`;

// ---------------- 特效点（流星 / 彗星 / 烟花 / 闪光）----------------
const VS_FX = GLSL_HEAD + `
layout(location=0) in vec3 aPos;
layout(location=1) in vec4 aCol;
layout(location=2) in vec2 aSz;
uniform mat4 uViewProj;
uniform float uPxScale;
out vec4 vCol; out float vFlare;
void main(){
  gl_Position = uViewProj*vec4(aPos, 1.0);
  vCol = aCol; vFlare = aSz.y;
  gl_PointSize = clamp(aSz.x*uPxScale/max(gl_Position.w, 0.05), 1.0, 260.0);
}`;
const FS_FX = GLSL_HEAD + `
in vec4 vCol; in float vFlare;
out vec4 o;
void main(){
  vec2 d = gl_PointCoord*2.0 - 1.0;
  float r = length(d);
  if(r > 1.0) discard;
  float soft = 1.0 - r;
  float a = soft*soft*0.6 + smoothstep(0.5, 0.0, r)*0.8;
  if(vFlare > 0.01){
    float fl = max(0.0, 1.0-abs(d.x)*10.0)*max(0.0, 1.0-abs(d.y)*1.4)
             + max(0.0, 1.0-abs(d.y)*10.0)*max(0.0, 1.0-abs(d.x)*1.4);
    a += fl*vFlare;
  }
  o = vec4(vCol.rgb*a*vCol.a, 0.0);
}`;

// ---------------- 飘雪 ----------------
const VS_SNOW = GLSL_HEAD + `
layout(location=0) in vec4 aPos;
uniform mat4 uViewProj;
uniform vec3 uCamPos;
uniform float uTime, uPxScale, uAmount;
out float vA;
void main(){
  vec3 p = aPos.xyz;
  float sd = aPos.w;
  p.y = mod(p.y - uTime*(0.5 + sd*0.7), 16.0) - 2.0;
  p.x += sin(uTime*0.40 + sd*40.0)*0.5;
  p.z += cos(uTime*0.33 + sd*23.0)*0.5;
  vec3 rel = mod(p - uCamPos + vec3(14.0,8.0,14.0), vec3(28.0,16.0,28.0)) - vec3(14.0,8.0,14.0);
  vec3 wp = uCamPos + rel;
  gl_Position = uViewProj*vec4(wp, 1.0);
  float sz = 0.030 + 0.050*fract(sd*7.7);
  gl_PointSize = clamp(sz*uPxScale/max(gl_Position.w, 0.05), 1.0, 60.0);
  vA = (0.35 + 0.65*fract(sd*3.3))*smoothstep(0.2, 1.6, gl_Position.w)*uAmount;
}`;
const FS_SNOW = GLSL_HEAD + `
in float vA;
uniform float uEnv;
out vec4 o;
void main(){
  vec2 d = gl_PointCoord*2.0 - 1.0;
  float r = length(d);
  if(r > 1.0) discard;
  float a = (1.0 - r)*(1.0 - r);
  o = vec4(vec3(0.92,0.96,1.0)*a*vA*0.85*uEnv, 0.0);
}`;

// ---------------- 公告板精灵（挂饰 / 星星 / 彗星头）----------------
const VS_SPRITE = GLSL_HEAD + `
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 iPosSize;
layout(location=2) in vec4 iParam;
uniform mat4 uView, uProj;
out vec2 vUv; out vec4 vP;
void main(){
  float c = cos(iParam.y), s = sin(iParam.y);
  vec2 q = vec2(c*aCorner.x - s*aCorner.y, s*aCorner.x + c*aCorner.y)*iPosSize.w;
  vec4 vp = uView*vec4(iPosSize.xyz, 1.0);
  vp.xy += q;
  gl_Position = uProj*vp;
  vUv = vec2(aCorner.x + 0.5, 0.5 - aCorner.y); vP = iParam;
}`;
const FS_SPRITE = GLSL_HEAD + `
uniform mediump sampler2DArray uTex;
in vec2 vUv; in vec4 vP;
out vec4 o;
void main(){
  vec4 t = texture(uTex, vec3(vUv, vP.x));
  vec2 d = vUv*2.0 - 1.0;
  float r = length(d);
  float g = exp(-r*r*5.0)*vP.w;
  vec3 col = t.rgb*t.a + vec3(1.0,0.86,0.58)*g*0.65;
  float a = clamp(t.a + g*0.45, 0.0, 1.0)*vP.z;
  o = vec4(col*vP.z, a);
}`;

// ---------------- 照片球（发光金色玻璃球，参考 v1 / v3）----------------
const VS_PHOTO = GLSL_HEAD + `
layout(location=0) in vec2 aCorner;
layout(location=1) in vec4 iPosSize;
layout(location=2) in vec4 iParam;
uniform mat4 uView, uProj;
out vec2 vUv; out vec4 vP;
void main(){
  vec2 q = aCorner*iPosSize.w;
  vec4 vp = uView*vec4(iPosSize.xyz, 1.0);
  vp.xy += q;
  gl_Position = uProj*vp;
  vUv = vec2(aCorner.x + 0.5, 0.5 - aCorner.y); vP = iParam;
}`;
const FS_PHOTO = GLSL_HEAD + `
uniform mediump sampler2DArray uTex;
uniform sampler2D uB1, uB2, uB3;
uniform vec3 uRing;
uniform float uBloom, uUseB3;
uniform vec2 uInvRes;
in vec2 vUv; in vec4 vP;
out vec4 o;
void main(){
  vec2 p = vUv*2.0 - 1.0;
  float r = length(p);
  if(r > 1.0) discard;
  float inside = smoothstep(0.76, 0.72, r);
  float ring = smoothstep(0.065, 0.018, abs(r - 0.76));
  // 轻微球面凸透镜折射采样
  vec2 uv = clamp(p*(0.92 + 0.14*r*r)/1.48 + 0.5, 0.0, 1.0);
  vec3 ph = texture(uTex, vec3(uv, vP.x)).rgb;
  // 抵消场景辉光叠白，保持球内照片通透清晰
  vec2 suv = gl_FragCoord.xy*uInvRes;
  vec3 bl = texture(uB1, suv).rgb*0.50 + texture(uB2, suv).rgb*0.40 + texture(uB3, suv).rgb*0.32*uUseB3;
  ph = max(ph - bl*uBloom*0.75, 0.0);
  // 玻璃球弧形高光 + 边缘菲涅耳反光
  float spec = smoothstep(0.32, 0.0, length(p - vec2(-0.28, -0.32)))*0.36;
  float fres = pow(clamp(r/0.76, 0.0, 1.0), 3.0)*0.35;
  vec3 pc = (ph*(0.92 + 0.08*(1.0 - r)) + vec3(1.0)*spec + uRing*fres)*inside;
  vec3 fc = mix(uRing, vec3(1.0,0.97,0.88), 0.35 + 0.35*smoothstep(0.8, -0.8, p.y))*ring*1.15;
  float glow = exp(-max(r - 0.74, 0.0)*7.5)*(1.0 - inside)*0.55*(1.0 + vP.z*1.8)*vP.w;
  float a = clamp(inside + ring + glow*0.65, 0.0, 1.0)*vP.y;
  o = vec4((pc + fc + uRing*glow)*vP.y, a);
}`;

// ---------------- 后期：亮部提取 / 模糊 / ACES 电影级合成 ----------------
const FS_BRIGHT = GLSL_HEAD + `
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThresh;
out vec4 o;
void main(){
  vec3 c = texture(uTex, vUv + uTexel*vec2(-1.0,-1.0)).rgb
         + texture(uTex, vUv + uTexel*vec2( 1.0,-1.0)).rgb
         + texture(uTex, vUv + uTexel*vec2(-1.0, 1.0)).rgb
         + texture(uTex, vUv + uTexel*vec2( 1.0, 1.0)).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  float k = max(l - uThresh, 0.0)/max(l, 0.0001);
  o = vec4(c*k, 1.0);
}`;
const FS_BLUR = GLSL_HEAD + `
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 o;
void main(){
  vec3 c = texture(uTex, vUv).rgb*0.227027;
  c += (texture(uTex, vUv + uDir*1.3846).rgb + texture(uTex, vUv - uDir*1.3846).rgb)*0.316216;
  c += (texture(uTex, vUv + uDir*3.2308).rgb + texture(uTex, vUv - uDir*3.2308).rgb)*0.070270;
  o = vec4(c, 1.0);
}`;
const FS_COMPOSITE = GLSL_HEAD + `
in vec2 vUv;
uniform sampler2D uScene, uB1, uB2, uB3;
uniform float uBloom, uFlash, uFade, uTime, uVig, uUseB3;
out vec4 o;
float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 aces(vec3 x){
  return clamp((x*(2.51*x + 0.03)) / (x*(2.43*x + 0.59) + 0.14), 0.0, 1.0);
}
void main(){
  vec3 c = texture(uScene, vUv).rgb;
  vec3 b = texture(uB1, vUv).rgb*0.48 + texture(uB2, vUv).rgb*0.38 + texture(uB3, vUv).rgb*0.30*uUseB3;
  c += b*uBloom*0.92;
  c = c*(1.0 + uFlash*0.35) + uFlash*vec3(0.55,0.75,1.0)*0.16;
  // ACES 电影色调映射：高光柔润不惨白，暗部通透有层次
  c = aces(max(c, 0.0)*1.12);
  c = pow(c, vec3(0.95));
  c = mix(vec3(dot(c, vec3(0.299,0.587,0.114))), c, 1.12);
  vec2 q = vUv - 0.5;
  c *= clamp(1.0 - dot(q,q)*uVig, 0.0, 1.0);
  c += (hash21(vUv*vec2(1920.0,1080.0) + uTime) - 0.5)*0.012;
  o = vec4(c*uFade, 1.0);
}`;





