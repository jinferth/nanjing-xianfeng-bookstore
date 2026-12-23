import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import {
  createAtmosphereFX,
  createSoundscape,
  initStampPassport,
  initWritePostcard,
  captureFilmPhoto,
} from './v8_features.js?v=23';
import {
  XUANWU_WAYPOINTS,
  XUANWU_TOUR_SCRIPT,
  getXuanwuFloorY,
  clampXuanwuPos,
  makeXuanwuStories,
  styleXuanwuScene,
  XUANWU_LIGHT_SPECS,
} from './xuanwu_store.js?v=23';
import { createMinimap } from './minimap_v10.js?v=23';

// ---------------- Helpers: Exact Slope Floor Height (Three.js Y-up, Z = -BlenderY) ----------------
function getFloorY(z) {
  if (z >= 0) {
    return Math.min(1.45, Math.max(0, (z / 18.0) * 1.45));
  }
  if (z >= -15.0) {
    return (z / 15.0) * 0.85;
  }
  return -0.85;
}

const EYE_H = 1.62;

function yawPitchFromLook(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const horiz = Math.hypot(dx, dz) || 1e-5;
  // Camera default forward is -Z; rotation.order = 'YXZ' -> forward = (-sin(yaw), 0, -cos(yaw))
  const yaw = Math.atan2(-dx, -dz);
  const pitch = Math.atan2(dy, horiz);
  return { yaw, pitch };
}

function clampPosition(pos) {
  pos.z = THREE.MathUtils.clamp(pos.z, -34.0, 16.6);
  const maxX = pos.z < -17.6 ? 8.4 : 3.55;
  pos.x = THREE.MathUtils.clamp(pos.x, -maxX, maxX);
  // Keep clear of Thinker marble plinth around (0, z=3.2)
  const dxT = pos.x;
  const dzT = pos.z - 3.2;
  const dT = Math.hypot(dxT, dzT);
  if (dT < 1.15) {
    const push = (1.15 - dT) / (dT || 0.001);
    pos.x += (dxT || 0.8) * push;
    pos.z += dzT * push;
  }
  // Keep clear of longitudinal ("竖着的") postcard wall guardrail at x = -3.65, z in [-33.2, -19.2]
  if (pos.z < -19.0 && pos.z > -33.4 && Math.abs(pos.x - (-3.65)) < 0.72) {
    pos.x = pos.x >= -3.65 ? -2.93 : -4.37;
  }
  // Keep clear of West Wing Walnut Coffee Bar (x < -7.3, z in [-32.0, -27.5]) & Oak Reading Table (-6.3, -25.55)
  if (pos.x < -7.25 && pos.z < -27.5 && pos.z > -32.0) {
    pos.x = -7.25;
  }
  if (Math.abs(pos.x + 6.30) < 0.85 && Math.abs(pos.z + 25.55) < 1.92) {
    pos.x = pos.x >= -6.30 ? -5.45 : -7.15;
  }
  pos.y = getFloorY(pos.z) + EYE_H;
}

// ---------------- 6 Curated "一步换景" Waypoints (1:1 Matched to Reference Photos!) ----------------
const WAYPOINTS = [
  {
    id: 'entrance',
    name: '广州路下沉入口',
    short: '下沉入口',
    pos: new THREE.Vector3(0.0, getFloorY(13.6) + EYE_H, 13.6),
    look: new THREE.Vector3(0.0, 2.78, 0.2),
    floorPos: new THREE.Vector3(0.0, getFloorY(13.6) + 0.04, 13.6),
  },
  {
    id: 'thinker',
    name: '罗丹《沉思者》前',
    short: '《沉思者》',
    pos: new THREE.Vector3(-1.35, getFloorY(6.0) + EYE_H, 6.0),
    look: new THREE.Vector3(0.05, 1.82, 2.0),
    floorPos: new THREE.Vector3(-1.35, getFloorY(6.0) + 0.04, 6.0),
  },
  {
    id: 'ramp_entry',
    name: '双黄线车库坡道',
    short: '双黄线坡道',
    pos: new THREE.Vector3(0.0, getFloorY(-1.8) + EYE_H, -1.8),
    look: new THREE.Vector3(0.0, 1.45, -17.8),
    floorPos: new THREE.Vector3(0.0, getFloorY(-1.8) + 0.04, -1.8),
  },
  {
    id: 'ramp_lookback',
    name: '坡道回望·大地上的异乡者',
    short: '大地上的异乡者',
    pos: new THREE.Vector3(0.0, getFloorY(-12.8) + EYE_H, -12.8),
    look: new THREE.Vector3(0.0, 2.15, 0.2),
    floorPos: new THREE.Vector3(0.0, getFloorY(-12.8) + 0.04, -12.8),
  },
  {
    id: 'postcards',
    name: '竖向悬浮明信片墙',
    short: '竖向明信片墙',
    pos: new THREE.Vector3(-0.95, getFloorY(-25.8) + EYE_H, -25.8),
    look: new THREE.Vector3(-3.65, 1.15, -26.4),
    floorPos: new THREE.Vector3(-0.95, getFloorY(-25.8) + 0.04, -25.8),
  },
  {
    id: 'poetry',
    name: '《诗之国度》诗人长廊',
    short: '诗之国度',
    pos: new THREE.Vector3(4.2, getFloorY(-26.0) + EYE_H, -26.0),
    look: new THREE.Vector3(8.56, 1.12, -26.0),
    floorPos: new THREE.Vector3(4.2, getFloorY(-26.0) + 0.04, -26.0),
  },
  {
    id: 'merch',
    name: '先锋文创·盲盒书与盖章区',
    short: '文创与盖章',
    pos: new THREE.Vector3(1.65, getFloorY(-24.4) + EYE_H, -24.4),
    look: new THREE.Vector3(3.45, 0.72, -30.2),
    floorPos: new THREE.Vector3(1.65, getFloorY(-24.4) + 0.04, -24.4),
  },
  {
    id: 'cafe',
    name: '先锋咖啡吧·书海阅读角与橘猫',
    short: '咖啡与阅读角',
    pos: new THREE.Vector3(-4.55, getFloorY(-22.2) + EYE_H, -22.2),
    look: new THREE.Vector3(-7.05, 0.42, -27.4),
    floorPos: new THREE.Vector3(-4.55, getFloorY(-22.2) + 0.04, -22.2),
  },
];

// ---------------- 4 Cultural Story Hotspots ----------------
const STORIES = [
  {
    id: 'story_thinker',
    label: '罗丹《沉思者》',
    pos: new THREE.Vector3(-1.05, 2.55, 3.25),
    showFn: (cam, zOut) => zOut > 0.45 || (cam.position.z > 0.5 && cam.position.distanceTo(new THREE.Vector3(0, 2, 3.25)) < 16),
    tag: '精神图腾 · LE PENSEUR',
    title: '罗丹《沉思者》雕塑',
    body: '矗立在五台山总店下沉式入口正中央的《沉思者》复刻青铜雕塑，背后是黑色竖向格栅与“我在南京读先锋”蓝色立幅，脚下是防空洞与地下车库记忆的中央黄线。',
    cta: '走到雕塑前细看',
    action: () => flyToWaypoint(1),
  },
  {
    id: 'story_ramp',
    label: '双黄线车库坡道',
    pos: new THREE.Vector3(2.35, 2.25, -7.8),
    showFn: (cam, zOut) => zOut > 0.45 || (cam.position.z < 3.5 && cam.position.z > -19),
    tag: '空间史诗 · 1996 改造',
    title: '地下车库双黄线与复古顶画',
    body: '五台山总店由 4,000 平方米地下车库改造而成，完整保留了防滑横纹坡道、交通双黄线与奶油白井字格混凝土顶梁，抬头可见工业管线与内嵌复古棕调顶画，回望即是“大地上的异乡者”。',
    cta: '回望“大地上的异乡者”',
    action: () => flyToWaypoint(3),
  },
  {
    id: 'story_postcards',
    label: '1,684 张竖向明信片墙',
    pos: new THREE.Vector3(-3.25, 2.15, -25.6),
    showFn: (cam, zOut) => zOut > 0.45 || cam.position.z < -16.5,
    tag: '城市树洞 · 108 份真实心事',
    title: '14 米竖向悬浮钢丝明信片墙',
    body: '步入主厅向左转身，长达 14 米的纵向钢丝明信片墙顺着通道纵深展开：下方是齐腰深灰金属护栏，上方凌空垂吊着 1,684 张错落倾斜的明信片（涵盖 108 张全国访客手写告白、考研誓言与金陵文创），透过缝隙可望见背后温暖的木质书架。',
    cta: '放大翻阅全部 108 张明信片',
    action: () => openPostcardModal(),
  },
  {
    id: 'story_street',
    label: '广州路下沉街景',
    pos: new THREE.Vector3(-4.8, 6.8, 8.2),
    showFn: (cam, zOut) => zOut > 0.35 || cam.position.z > 4.0,
    tag: '下沉式构造 · GUANGZHOU RD',
    title: '广州路 173 号 · 下沉式书店结构',
    body: '五台山总店采用独特的下沉式构造，顺着斜坡挡土墙与白色护栏潜入法桐树荫之下。向下滚动滚轮或点击“剖面全景”，镜头平滑拉升并自动透明剖切地下书店顶板，一眼看穿地上法桐与地下书海。',
    cta: '拉升看屋顶剖面全景',
    action: () => setZoomOut(1.0),
  },
  {
    id: 'story_merch',
    label: '先锋文创 · 盲盒书与盖章',
    pos: new THREE.Vector3(3.1, 1.25, -28.6),
    showFn: (cam, zOut) => zOut > 0.45 || cam.position.z < -18.5,
    tag: '金陵伴手礼 · AVANT-GARDE MERCH',
    title: '南京实景明信片 · 盲盒书与免费盖章台',
    body: '主厅展台陈列着 16 张真实南京地标摄影冰箱贴、书签与明信片、全幅南京照片封面手账本、牛皮纸丝带盲盒书与帆布袋；右侧收银台设有五台山总店免费纪念盖章区。',
    cta: '打开五台山免费集章册',
    action: () => stampPassport.open(),
  },
  {
    id: 'story_cafe',
    label: '先锋咖啡与橘猫',
    pos: new THREE.Vector3(-6.35, 0.72, -25.4),
    showFn: (cam, zOut) => zOut > 0.45 || cam.position.z < -19.0,
    tag: '书海深处 · AVANT-GARDE CAFÉ',
    title: '先锋咖啡吧 · 长木阅读桌与「先锋小橘」',
    body: '穿过 14 米悬浮明信片墙背后的静谧西翼，胡桃木咖啡吧台上飘着金陵桂花拿铁与耶加雪菲手冲的香气；长木阅读桌上亮着翡翠绿银行家台灯，书店橘猫正蜷在长凳针织软垫上打盹。',
    cta: '走到咖啡阅读角细看',
    action: () => flyToWaypoint(7),
  },
];

// ---------------- Three.js Core Setup ----------------
const wrap = document.getElementById('canvas-wrap');
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.90;
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xcfe0f2, 0.0022);

// Dual-Store Isolated Root Groups (One-Click Switching: Wutaishan Flagship <-> Xuanwu Lake Branch!)
let activeStore = 'wutaishan';
const wutaishanGroup = new THREE.Group();
scene.add(wutaishanGroup);
const xuanwuGroup = new THREE.Group();
xuanwuGroup.visible = false;
scene.add(xuanwuGroup);

const xuanwuState = {
  loaded: false,
  loading: false,
  cutawayMeshes: [],
  emissiveGroups: null,
  lights: [],
  ringGroup: new THREE.Group(),
  waypointMeshes: [],
  waterBump: null,
  lakeWaterMat: null,
  lakeCatObj: null,
  stories: [],
};
xuanwuGroup.add(xuanwuState.ringGroup);

const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.08, 420);
camera.rotation.order = 'YXZ';

// Environment reflections (crucial for rain-slick night ground & bronze Thinker!)
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.28;

// Post-processing Composer with subtle cinema Bloom (threshold > 1.05 so only real lights bloom, never white walls!)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.08,
  0.34,
  1.12
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// 4 Real-Time Film Camera Color-Grading Looks + Soft Lens Vignette & Fine Analog Grain Pass
const filmicGradePass = new ShaderPass({
  uniforms: {
    tDiffuse:    { value: null },
    uVignette:   { value: 0.24 },
    uContrast:   { value: 1.055 },
    uWarmth:     { value: 0.018 },
    uFilterMode: { value: 0 }, // 0=原色纪实, 1=柯达暖调, 2=徕卡黑白, 3=王家卫青橙
    uTime:       { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uContrast;
    uniform float uWarmth;
    uniform int uFilterMode;
    uniform float uTime;
    varying vec2 vUv;
    float grainHash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;
      col = (col - 0.5) * uContrast + 0.5;

      if (uFilterMode == 0) {
        // 0: 原色纪实
        col.r += uWarmth * (1.0 - col.r) * 0.45;
        col.b -= uWarmth * col.b * 0.35;
      } else if (uFilterMode == 1) {
        // 1: 柯达 Portra 400 暖阳胶片
        col = col * 0.94 + vec3(0.038, 0.024, 0.008);
        col.r = pow(clamp(col.r, 0.0, 1.0), 0.92);
        col.g = pow(clamp(col.g, 0.0, 1.0), 0.96);
        col.b = pow(clamp(col.b, 0.0, 1.0), 1.08);
      } else if (uFilterMode == 2) {
        // 2: 徕卡 Monochrom 高反差银盐黑白
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        luma = clamp((luma - 0.5) * 1.24 + 0.51, 0.0, 1.0);
        col = vec3(luma) * vec3(1.02, 1.00, 0.96);
      } else if (uFilterMode == 3) {
        // 3: 王家卫复古青橙电影
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 shadowTint = vec3(0.02, 0.11, 0.10);
        vec3 hiTint     = vec3(0.10, 0.05, -0.04);
        col += mix(shadowTint, hiTint, smoothstep(0.25, 0.80, luma));
        col = (col - 0.5) * 1.12 + 0.5;
      }

      // Subtle analog film grain for stylized modes
      if (uFilterMode > 0) {
        float gn = (grainHash(vUv * 640.0 + fract(uTime)) - 0.5) * (uFilterMode == 2 ? 0.045 : 0.028);
        col += gn;
      }

      vec2 d = vUv - 0.5;
      float vig = 1.0 - dot(d, d) * (uFilterMode == 2 ? 0.36 : uVignette) * 2.2;
      col *= clamp(vig, 0.65, 1.0);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
    }
  `,
});
composer.addPass(filmicGradePass);

// Real-Time Planar Mirror Reflection Surface for Xuanwu Lake Water (Full Lake Coverage to Ming Wall & Jiming Temple!)
const xuanwuLakeReflector = new Reflector(new THREE.PlaneGeometry(360, 280), {
  clipBias: 0.006,
  textureWidth: 1024,
  textureHeight: 1024,
  color: 0x8eb4c8,
});
xuanwuLakeReflector.position.set(48.0, -0.632, -75.0);
xuanwuLakeReflector.rotation.x = -Math.PI / 2;
xuanwuLakeReflector.material.transparent = true;
xuanwuLakeReflector.material.depthWrite = false;
xuanwuLakeReflector.material.fragmentShader = xuanwuLakeReflector.material.fragmentShader.replace(
  'gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',
  'gl_FragColor = vec4( blendOverlay( base.rgb, color ), 0.42 );'
);
xuanwuGroup.add(xuanwuLakeReflector);

// Real-Time Planar Mirror Floor Reflector for Rain-Slick Night Mode!
const rampLen = Math.hypot(17.6, 1.42);
const rampSlope = Math.atan2(1.42, 17.6);
const nightReflector = new Reflector(new THREE.PlaneGeometry(8.5, rampLen), {
  clipBias: 0.004,
  textureWidth: 1024,
  textureHeight: 1024,
  color: 0x6c7482,
});
nightReflector.position.set(0.0, 0.73, 9.0);
nightReflector.rotation.x = -Math.PI / 2 + rampSlope;
nightReflector.material.transparent = true;
nightReflector.material.depthWrite = false;
nightReflector.material.fragmentShader = nightReflector.material.fragmentShader.replace(
  'gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',
  'gl_FragColor = vec4( blendOverlay( base.rgb, color ), 0.36 );'
);
nightReflector.visible = false; // Enabled automatically in Rain-Slick Night mode!
wutaishanGroup.add(nightReflector);

// Grounded Soft Architectural Contact-Shadow AO Decals (gives every table, statue & counter real weight!)
const TEX_CONTACT_AO = (() => {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 22, 128, 128, 126);
  g.addColorStop(0, 'rgba(10, 9, 8, 0.58)');
  g.addColorStop(0.58, 'rgba(10, 9, 8, 0.28)');
  g.addColorStop(1, 'rgba(10, 9, 8, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(cv);
})();

function addContactShadow(x, y, z, w, d, rotX = 0, opacity = 0.75, targetGroup = wutaishanGroup) {
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: TEX_CONTACT_AO,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.x = rotX;
  targetGroup.add(m);
}
// Place crisp grounded AO contact shadows under Thinker, Cart, Ramp Tables, Central Island, Merch Table, Checkout, Poetry Table, Benches!
addContactShadow(0.0,  getFloorY(3.2) + 0.012,  3.2,  1.95, 1.95, rampSlope, 0.85);   // Rodin Thinker plinth
addContactShadow(3.55, getFloorY(5.2) + 0.012,  5.2,  1.65, 2.25, rampSlope, 0.72);   // Exterior black cart
const intSlope = Math.atan2(0.85, 15.0);
for (const rz of [-2.4, -5.6, -8.8, -12.0, -15.2]) {
  const fy = getFloorY(rz) + 0.012;
  addContactShadow(-2.9, fy, rz, 2.2, 3.0, intSlope, 0.65);
  addContactShadow( 2.9, fy, rz, 2.2, 3.0, intSlope, 0.65);
}
addContactShadow( 0.2, -0.838, -23.2, 3.3, 2.2, 0, 0.78);  // Central birch blind-box island
addContactShadow( 2.6, -0.838, -26.8, 2.9, 1.8, 0, 0.76);  // Nanjing cultural merch table
addContactShadow( 3.8, -0.838, -31.8, 4.2, 1.7, 0, 0.82);  // Fluted birch checkout & stamp counter
addContactShadow( 7.42,-0.838, -26.0, 1.8, 8.8, 0, 0.78);  // Poetry gallery book table
addContactShadow( 1.4, -0.838, -28.4, 2.1, 0.9, 0, 0.65);  // Reading bench 1
addContactShadow(-1.4, -0.838, -30.8, 2.1, 0.9, 0, 0.65);  // Reading bench 2
addContactShadow(-8.15,-0.838, -29.8, 1.5, 4.1, 0, 0.80);  // West Wing Coffee Bar
addContactShadow(-6.30,-0.838, -25.55, 1.8, 3.8, 0, 0.74); // Solid Oak Reading Table
addContactShadow(-6.30,-0.838, -23.15, 1.5, 0.8, 0, 0.68); // Cat Reading Bench

// ---------------- Procedural Volumetric Cloud Sky Dome Shader (Day / Dusk / Night) ----------------
const skyUniforms = {
  uTopColor:    { value: new THREE.Color(0x5288c6) },
  uMidColor:    { value: new THREE.Color(0xaecce8) },
  uHorizonColor:{ value: new THREE.Color(0xefe6d8) },
  uSunDir:      { value: new THREE.Vector3(0.45, 0.62, 0.64).normalize() },
  uSunColor:    { value: new THREE.Color(0xfff4d6) },
  uSunGlow:     { value: 0.35 },
  uCloudColor:  { value: new THREE.Color(0xffffff) },
  uCloudAmt:    { value: 0.58 },
  uTime:        { value: 0.0 },
};
const skyGeo = new THREE.SphereGeometry(280, 36, 24);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: skyUniforms,
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 uTopColor;
    uniform vec3 uMidColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform float uSunGlow;
    uniform vec3 uCloudColor;
    uniform float uCloudAmt;
    uniform float uTime;
    varying vec3 vWorldPos;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float v = 0.0; float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p); p *= 2.05; a *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 dir = normalize(vWorldPos);
      float h = clamp(dir.y, -0.1, 1.0);
      vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
      col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));
      float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
      col += uSunColor * pow(sunDot, 22.0) * uSunGlow;
      col += uSunColor * pow(sunDot, 260.0) * uSunGlow * 1.4;

      // Drifting volumetric Nanjing clouds above horizon
      if (dir.y > 0.03) {
        vec2 cuv = dir.xz / (dir.y + 0.22) * 1.45 + vec2(uTime * 0.012, uTime * 0.005);
        float c = fbm(cuv);
        float cMask = smoothstep(0.46, 0.78, c) * smoothstep(0.03, 0.24, dir.y) * uCloudAmt;
        vec3 cCol = mix(uCloudColor, uSunColor, pow(sunDot, 5.0) * 0.65);
        col = mix(col, cCol, cMask * 0.72);
      }
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const skyMesh = new THREE.Mesh(skyGeo, skyMat);
scene.add(skyMesh);

// ---------------- Dynamic Lighting Rig (Day / Dusk / Night) ----------------
const hemiLight = new THREE.HemisphereLight(0xdbe8ff, 0x7c7264, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e0, 2.35);
sunLight.position.set(16, 26, 22);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 90;
sunLight.shadow.camera.left = -26;
sunLight.shadow.camera.right = 26;
sunLight.shadow.camera.top = 26;
sunLight.shadow.camera.bottom = -26;
sunLight.shadow.bias = -0.0004;
scene.add(sunLight);

// Interior & Exterior Warm Architectural Lights (calibrated for Three.js physical units — zero washout!)
const interiorLights = [];
const lightSpecs = [
  // Exterior entrance warm spill & globe glow
  { pos: [0, 3.1, 5.2],    color: 0xffd7a4, dayI: 1.0, duskI: 3.6, nightI: 6.5, dist: 14 },
  { pos: [-3.4, 2.6, 5.5], color: 0xffe4bc, dayI: 0.4, duskI: 2.2, nightI: 4.5, dist: 9 },
  { pos: [3.4, 2.6, 5.5],  color: 0xffe4bc, dayI: 0.4, duskI: 2.2, nightI: 4.5, dist: 9 },
  // Interior book ramp ceiling wash (crisp, natural cream-white concrete & warm sconces)
  { pos: [0, 3.3, -2.5],   color: 0xfff0d8, dayI: 4.2, duskI: 5.0, nightI: 6.2, dist: 13 },
  { pos: [0, 3.2, -8.5],   color: 0xffe9c8, dayI: 4.2, duskI: 5.0, nightI: 6.2, dist: 13 },
  { pos: [0, 3.0, -14.8],  color: 0xffe6bf, dayI: 4.2, duskI: 5.0, nightI: 6.2, dist: 13 },
  // Longitudinal Postcard Wall illumination (front main-hall side & warm side-aisle backlight!)
  { pos: [-1.2, 2.3, -23.0], color: 0xfff2dc, dayI: 4.8, duskI: 5.5, nightI: 6.8, dist: 14 },
  { pos: [-1.2, 2.3, -29.5], color: 0xfff2dc, dayI: 4.8, duskI: 5.5, nightI: 6.8, dist: 14 },
  { pos: [-6.4, 2.1, -26.0], color: 0xffd9a2, dayI: 3.6, duskI: 4.4, nightI: 5.6, dist: 14 },
  // Back wall bright backlit white bookshelves (seen straight through the portal!)
  { pos: [0.0,  2.4, -33.2], color: 0xfff8ea, dayI: 6.2, duskI: 6.6, nightI: 7.4, dist: 15 },
  // Poet gallery right side ("詩之國度")
  { pos: [5.4,  2.2, -26.0], color: 0xffe8c6, dayI: 4.4, duskI: 5.0, nightI: 6.2, dist: 14 },
  // New West Wing: Coffee Bar pendants & Emerald Bankers Reading Table warm pools!
  { pos: [-7.4, 2.0, -29.8], color: 0xffddb0, dayI: 4.6, duskI: 5.4, nightI: 6.5, dist: 12 },
  { pos: [-6.1, 1.2, -25.4], color: 0xffe6bc, dayI: 4.2, duskI: 5.0, nightI: 6.0, dist: 10 },
  // Exterior Vintage Cast-Iron Nanjing Street Lamps (glowing warmly in Dusk & Night!)
  { pos: [-3.9, 8.2, 11.5],  color: 0xffcc82, dayI: 0.2, duskI: 4.5, nightI: 8.5, dist: 18 },
  { pos: [ 3.9, 8.0,  9.2],  color: 0xffcc82, dayI: 0.2, duskI: 4.5, nightI: 8.5, dist: 18 },
];
for (const sp of lightSpecs) {
  const pl = new THREE.PointLight(sp.color, sp.dayI, sp.dist, 2.0);
  pl.position.set(...sp.pos);
  wutaishanGroup.add(pl);
  interiorLights.push({ light: pl, ...sp });
}

// ---------------- Glowing Pulsing Floor Waypoint Rings ("一步换景") ----------------
const ringGroup = new THREE.Group();
wutaishanGroup.add(ringGroup);
const waypointMeshes = [];

function buildWaypointRings(wps, targetGroup, outArray, tiltForRamp = true) {
  wps.forEach((wp, idx) => {
    const g = new THREE.Group();
    g.position.copy(wp.floorPos);
    if (tiltForRamp) {
      if (wp.floorPos.z > 0.2) g.rotation.x = Math.atan2(1.45, 18.0);
      else if (wp.floorPos.z > -15.0) g.rotation.x = Math.atan2(0.85, 15.0);
    }

    const outerGeo = new THREE.RingGeometry(0.32, 0.43, 36);
    outerGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xe6b566,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outerRing = new THREE.Mesh(outerGeo, outerMat);
    g.add(outerRing);

    const innerGeo = new THREE.CircleGeometry(0.24, 32);
    innerGeo.rotateX(-Math.PI / 2);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xfff5e0,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const innerDisc = new THREE.Mesh(innerGeo, innerMat);
    innerDisc.userData = { waypointIndex: idx };
    outerRing.userData = { waypointIndex: idx };
    g.add(innerDisc);

    const hitGeo = new THREE.CircleGeometry(0.68, 24);
    hitGeo.rotateX(-Math.PI / 2);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.userData = { waypointIndex: idx };
    g.add(hitMesh);

    targetGroup.add(g);
    outArray.push({ group: g, outerRing, innerDisc, hitMesh, idx });
  });
}

buildWaypointRings(WAYPOINTS, ringGroup, waypointMeshes, true);

// ---------------- Procedural PBR Detail Texture Generators (Eliminates Flat Clay Look!) ----------------
function makeProceduralTex(size, drawFn, repeatX = 4, repeatY = 4, isColor = true) {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const TEX_CONCRETE = makeProceduralTex(512, (ctx, s) => {
  ctx.fillStyle = '#7c7a75';
  ctx.fillRect(0, 0, s, s);
  // Subtle concrete troweling patches
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * s, y = Math.random() * s, r = 10 + Math.random() * 48;
    const v = 104 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 5},0.16)`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Fine mineral grain & subtle tire/foot scuffs
  for (let i = 0; i < 5500; i++) {
    const v = 82 + Math.floor(Math.random() * 76);
    ctx.fillStyle = `rgba(${v},${v},${v - 2},0.22)`;
    ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
  // Expansion joint lines
  ctx.strokeStyle = 'rgba(42,40,38,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5); ctx.stroke();
}, 6, 12, true);

const TEX_CONCRETE_BUMP = makeProceduralTex(256, (ctx, s) => {
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 3500; i++) {
    const v = 60 + Math.floor(Math.random() * 140);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
}, 6, 12, false);

const TEX_GRANITE = makeProceduralTex(512, (ctx, s) => {
  // Authentic dark weathered Nanjing poured-concrete retaining wall with vertical formwork seams & rain streaks (matching photo!)
  ctx.fillStyle = '#68655e';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 480; i++) {
    const x = Math.random() * s, y = Math.random() * s, r = 8 + Math.random() * 44;
    const v = 82 + Math.floor(Math.random() * 38);
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.16)`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Vertical poured-concrete panel formwork seams
  ctx.strokeStyle = 'rgba(34,32,28,0.42)';
  ctx.lineWidth = 2;
  for (let x = 0; x < s; x += 128) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, s); ctx.stroke();
  }
  // Vertical damp rain weathering streaks down from top edge
  for (let i = 0; i < 70; i++) {
    const sx = Math.random() * s;
    const g = ctx.createLinearGradient(0, 0, 0, 120 + Math.random() * 280);
    g.addColorStop(0, 'rgba(28,28,24,0.34)');
    g.addColorStop(1, 'rgba(28,28,24,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, 0, 3 + Math.random() * 9, s);
  }
  for (let i = 0; i < 3600; i++) {
    const v = 64 + Math.floor(Math.random() * 72);
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 4},0.22)`;
    ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
}, 4, 2, true);

const TEX_GROOVED_RAMP = makeProceduralTex(512, (ctx, s) => {
  // Authentic anti-slip finely grooved Nanjing underground garage concrete floor (matching media_1797930709933!)
  ctx.fillStyle = '#5e5c57';
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(32,30,28,0.28)' : 'rgba(130,126,118,0.14)';
    ctx.fillRect(0, y, s, 2);
  }
  for (let i = 0; i < 4000; i++) {
    const v = 70 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgba(${v},${v - 1},${v - 3},0.18)`;
    ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
}, 4, 14, true);

const TEX_BIRCH = makeProceduralTex(256, (ctx, s) => {
  ctx.fillStyle = '#d7ba92';
  ctx.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 2) {
    const d = Math.sin(y * 0.14) * 10 + (Math.random() - 0.5) * 12;
    ctx.fillStyle = `rgba(${186 + d},${150 + d},${106 + d},0.35)`;
    ctx.fillRect(0, y, s, 2);
  }
}, 2, 2, true);

const TEX_MARBLE = makeProceduralTex(512, (ctx, s) => {
  ctx.fillStyle = '#ece9e1';
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = 'rgba(135,130,122,0.24)';
  for (let i = 0; i < 16; i++) {
    ctx.lineWidth = 1 + Math.random() * 2.5;
    ctx.beginPath();
    let x = Math.random() * s, y = 0;
    ctx.moveTo(x, y);
    for (let step = 0; step < 8; step++) {
      x += (Math.random() - 0.5) * 70;
      y += s / 8;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}, 1, 1, true);

const TEX_BARK = makeProceduralTex(256, (ctx, s) => {
  ctx.fillStyle = '#4e3f30';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 120; i++) {
    const v = 54 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgba(${v + 12},${v + 4},${v - 6},0.45)`;
    ctx.fillRect(Math.random() * s, Math.random() * s, 6 + Math.random() * 14, 24 + Math.random() * 64);
  }
}, 2, 4, true);

const TEX_WET_PUDDLE = makeProceduralTex(512, (ctx, s) => {
  ctx.fillStyle = '#383838'; // glossy damp base
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * s, y = Math.random() * s, r = 24 + Math.random() * 65;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, '#0a0a0a'); // mirror puddle center
    g.addColorStop(1, 'rgba(65,65,65,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}, 3, 6, false);

function applyWorldBoxUVs(mesh, tileSize = 4.5) {
  const geo = mesh.geometry;
  const pos = geo.attributes.position;
  let norm = geo.attributes.normal;
  if (!pos) return;
  if (!norm) { geo.computeVertexNormals(); norm = geo.attributes.normal; }
  mesh.updateWorldMatrix(true, false);
  const wm = mesh.matrixWorld;
  const nm = new THREE.Matrix3().getNormalMatrix(wm);
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(wm);
    n.fromBufferAttribute(norm, i).applyMatrix3(nm).normalize();
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    let u = 0, w = 0;
    if (ay >= ax && ay >= az) { u = v.x / tileSize; w = v.z / tileSize; }
    else if (ax >= ay && ax >= az) { u = v.z / tileSize; w = v.y / tileSize; }
    else { u = v.x / tileSize; w = v.y / tileSize; }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = w;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

// ---------------- Load Wutaishan GLB + Classify Cutaway & Mood Materials ----------------
const cutawayMeshes = [];
const wetFloorMats = [];
const emissiveGroups = {
  signWhite: [],
  globeBulb: [],
  sconce: [],
  tableLamp: [],
  halo: [],
  bgWindow: [],
  streetLamp: [],
};
let postcardWallMesh = null;
let bookstoreCatObj = null;
const atmosphereFX = createAtmosphereFX(scene);
const soundscape = createSoundscape();

const loaderBar = document.getElementById('loader-bar');
const loaderText = document.getElementById('loader-text');
const loaderEl = document.getElementById('loader');

const gltfLoader = new GLTFLoader();
// Friendly check if user opened index.html directly via file:// (browsers block ES modules & GLB fetch on file://)
if (window.location.protocol === 'file:') {
  const lt = document.getElementById('loader-text');
  if (lt) {
    lt.innerHTML = '检测到直接双击打开了 HTML 文件（浏览器安全策略禁止 file:// 协议加载 3D 模型）。<br/>请双击文件夹内的 <b>启动五台山漫游.bat</b> 启动本地离线服务，或访问 <b>http://localhost:8765</b>。';
  }
}

gltfLoader.load(
  './assets/wutaishan_flagship.glb?v=15',
  (gltf) => {
    const root = gltf.scene;
    wutaishanGroup.add(root);

    const seenMats = new Set();
    root.traverse((obj) => {
      if (!obj.isMesh) return;

      const nm = obj.name || '';
      const isCutaway =
        nm.startsWith('Int_Ramp_CeilSlab') ||
        nm.startsWith('InnerHall_Ceil') ||
        nm.startsWith('Int_CeilBeam_') ||
        nm.startsWith('Ceil_SepiaPanel_') ||
        nm.startsWith('EndWall_Upper');

      if (nm.includes('Floating_Postcards_Cloud')) {
        postcardWallMesh = obj;
      }
      if (nm.includes('Xianfeng_V8_BookstoreCat')) {
        bookstoreCatObj = obj;
      }

      // Shadows: cast/receive on outdoor trees, louvers, Thinker, AND underground roof/walls so outdoor tree shadows NEVER leak indoors!
      if (
        nm.includes('Wutong') || nm.includes('AlphaForest') || nm.includes('Louver') || nm.includes('Thinker') ||
        nm.includes('RetainWall') || nm.includes('Cart') || isCutaway || nm.includes('Int_Ramp_Wall') || nm.includes('InnerHall_Wall')
      ) {
        obj.castShadow = true;
      }
      if (
        nm.includes('Floor') || nm.includes('Ramp') || nm.includes('Sidewalk') || nm.includes('Plinth') ||
        nm.includes('Louver') || nm.includes('RetainWall') || nm.includes('Table') || nm.includes('Wall')
      ) {
        obj.receiveShadow = true;
      }

      // Prepare materials (clone cutaway materials so fading ceiling doesn't fade side walls sharing M_CreamWhiteWall!)
      if (isCutaway) {
        const origMats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const cloned = origMats.map((m) => {
          const cm = m.clone();
          cm.transparent = false;
          cm.opacity = 1.0;
          cm.side = THREE.DoubleSide;
          return cm;
        });
        obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
        cutawayMeshes.push({ mesh: obj, mats: cloned });
      }

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      let needsBoxUV = false;
      for (const m of mats) {
        const mn = m?.name || '';
        if (['M_RampConcrete','M_IntGroovedConcrete','M_GuangzhouSidewalk','M_RetainGranite','M_TreeBark','M_LightBirchTable','M_WhiteMarblePlinth','M_RepublicBuilding'].includes(mn)) {
          needsBoxUV = true;
        }
      }
      if (needsBoxUV && (!obj.geometry.attributes.uv || obj.name.includes('Floor') || obj.name.includes('RetainWall') || obj.name.includes('Sidewalk') || obj.name.includes('Plinth'))) {
        applyWorldBoxUVs(obj, obj.name.includes('Plinth') ? 1.4 : 4.2);
      }
      for (const m of mats) {
        if (!m || seenMats.has(m.uuid)) continue;
        seenMats.add(m.uuid);
        m.side = THREE.DoubleSide;
        const mn = m.name || '';

        // Restore authentic photo-accurate PBR base colors & tactile Canvas textures for Blender procedural-node materials
        const PBR_PALETTE = {
          M_DarkLouverMetal:    { color: 0x1c1f24, rough: 0.42, metal: 0.52 },
          M_MatteBlackPanel:    { color: 0x1e1d1c, rough: 0.50, metal: 0.16 },
          M_RodinDarkVerdigris: { color: 0x24332b, rough: 0.34, metal: 0.70, bump: TEX_CONCRETE_BUMP, bumpScale: 0.012 },
          M_RampConcrete:       { color: 0xffffff, rough: 0.80, metal: 0.04, map: TEX_CONCRETE, bump: TEX_CONCRETE_BUMP, bumpScale: 0.018 },
          M_IntGroovedConcrete: { color: 0xd8d4cc, rough: 0.72, metal: 0.05, map: TEX_GROOVED_RAMP, bump: TEX_CONCRETE_BUMP, bumpScale: 0.016 },
          M_GuangzhouSidewalk:  { color: 0xdedbd4, rough: 0.82, metal: 0.04, map: TEX_GRANITE, bump: TEX_CONCRETE_BUMP, bumpScale: 0.016 },
          M_TrafficYellow:      { color: 0xe4a620, rough: 0.54, metal: 0.04 },
          M_YellowRecSign:      { color: 0xe6bc3c, rough: 0.52, metal: 0.02 },
          M_RetainGranite:      { color: 0xffffff, rough: 0.76, metal: 0.05, map: TEX_GRANITE, bump: TEX_CONCRETE_BUMP, bumpScale: 0.022 },
          M_TreeBark:           { color: 0xffffff, rough: 0.88, metal: 0.02, map: TEX_BARK, bump: TEX_CONCRETE_BUMP, bumpScale: 0.03 },
          M_LightBirchTable:    { color: 0xffffff, rough: 0.52, metal: 0.04, map: TEX_BIRCH },
          M_CardboardBox:       { color: 0xb68d5e, rough: 0.86, metal: 0.02 },
          M_StreetIron:         { color: 0x222528, rough: 0.44, metal: 0.58 },
          M_WhiteMarblePlinth:  { color: 0xffffff, rough: 0.24, metal: 0.04, map: TEX_MARBLE },
          M_CreamWhiteWall:     { color: 0xe8e1d4, rough: 0.80, metal: 0.02 },
          M_RepublicBuilding:   { color: 0xa69178, rough: 0.82, metal: 0.02, map: TEX_GRANITE },
          M_SilverSteel:        { color: 0x8e939a, rough: 0.32, metal: 0.78 },
          M_BikeChrome:         { color: 0xc8ccd0, rough: 0.22, metal: 0.85 },
          M_SharedBikeBlue:     { color: 0x2478cc, rough: 0.38, metal: 0.25 },
          M_SharedBikeYellow:   { color: 0xebb41c, rough: 0.38, metal: 0.25 },
          M_PlanterPot:         { color: 0x4e4842, rough: 0.76, metal: 0.04 },
        };
        if (PBR_PALETTE[mn] && !m.map) {
          const p = PBR_PALETTE[mn];
          m.color.setHex(p.color);
          m.roughness = p.rough;
          m.metalness = p.metal;
          if (p.map) m.map = p.map;
          if (p.bump) { m.bumpMap = p.bump; m.bumpScale = p.bumpScale || 0.015; }
          m.needsUpdate = true;
        }
        // Normalize any Cycles-exported ultra-high emissive intensities so WebGL never blows out
        if (m.emissiveIntensity !== undefined && m.emissiveIntensity > 1.5) {
          m.emissiveIntensity = 1.2;
        }
        if (mn === 'M_AlphaWutong_V5' || mn === 'M_AlphaPalm_V5') {
          m.transparent = false;
          m.alphaTest = 0.42;
          m.depthWrite = true;
          m.side = THREE.DoubleSide;
          m.roughness = 0.68;
          m.needsUpdate = true;
        }
        if (mn === 'M_PendantWarmBulb' || mn === 'M_V8_WarmLampGlow') emissiveGroups.globeBulb.push(m);
        if (mn === 'M_ClearGlass' || mn === 'M_V8_GlassCloche') {
          m.transparent = true;
          m.opacity = 0.22;
          m.roughness = 0.06;
          m.metalness = 0.1;
          m.depthWrite = false;
        }
        if (mn === 'M_DoorHoursDecal_V8') {
          m.transparent = true;
          m.depthWrite = false;
        }
        if (mn === 'M_RampConcrete' || mn === 'M_IntGroovedConcrete' || mn === 'M_GuangzhouSidewalk') {
          wetFloorMats.push({
            mat: m,
            baseColor: m.color.clone(),
            wetColor: m.color.clone().multiplyScalar(0.55),
            baseRough: m.roughness ?? 0.78,
            baseMetal: m.metalness ?? 0.04,
          });
        }
        if (mn === 'M_GlowSignWhite')    emissiveGroups.signWhite.push(m);
        if (mn === 'M_WallGlobeBulb')    emissiveGroups.globeBulb.push(m);
        if (mn === 'M_AmberWallSconce')  emissiveGroups.sconce.push(m);
        if (mn === 'M_WhiteTableLamp' || mn === 'M_ShelfLEDStrip') emissiveGroups.tableLamp.push(m);
        if (mn === 'M_HaloBacklight')    emissiveGroups.halo.push(m);
        if (mn === 'M_BuildingWinGlow')  emissiveGroups.bgWindow.push(m);
        if (mn === 'M_StreetLampWarm')   emissiveGroups.streetLamp.push(m);
      }
    });

    // Apply default Day mood cleanly & trigger smooth 2.8s cinematic opening dolly-in!
    applyMood('day', true);
    loaderBar.style.width = '100%';
    loaderText.textContent = '载入完成 — 欢迎走进南京先锋书店 · 五台山总店';
    setTimeout(() => {
      loaderEl.classList.add('fade-out');
      startOpeningDolly('wutaishan');
    }, 360);
  },
  (xhr) => {
    if (xhr.total > 0) {
      const pct = Math.min(96, Math.round((xhr.loaded / xhr.total) * 100));
      loaderBar.style.width = pct + '%';
      loaderText.textContent = `正在载入 3D 建筑与 108 张明信片贴图… ${pct}%`;
    }
  },
  (err) => {
    console.error('GLB load failed:', err);
    loaderText.textContent = '模型加载失败，请确认已通过本地服务启动页面。';
  }
);

// ---------------- 3 Real-Time Lighting Moods (Day / Dusk / Night) ----------------
const MOOD_PRESETS = {
  day: {
    skyTop: 0x4b84c4, skyMid: 0xa6cae8, skyHor: 0xf0e7d8, cloudCol: 0xfffdf8, cloudAmt: 0.62,
    sunPos: [18, 28, 22], sunColor: 0xfff5df, sunInt: 1.85, sunGlow: 0.28,
    hemiSky: 0xdceaff, hemiGnd: 0x7a7062, hemiInt: 0.58,
    fogColor: 0xd2e1ef, fogDensity: 0.0020,
    exposure: 0.88, envInt: 0.28, bloom: 0.08,
    wetFloor: false,
    em: { signWhite: 1.05, globeBulb: 0.95, sconce: 1.15, tableLamp: 1.05, halo: 1.05, bgWindow: 0.04, streetLamp: 0.12, archGold: 0.00, archSkyline: 0.00 },
    lightKey: 'dayI',
  },
  dusk: {
    skyTop: 0x263156, skyMid: 0x9c5a6c, skyHor: 0xf4a064, cloudCol: 0xffb88c, cloudAmt: 0.78,
    sunPos: [-24, 9.5, 16], sunColor: 0xff9a52, sunInt: 1.55, sunGlow: 0.82,
    hemiSky: 0xd88b68, hemiGnd: 0x45352d, hemiInt: 0.42,
    fogColor: 0x9e6352, fogDensity: 0.0032,
    exposure: 0.90, envInt: 0.25, bloom: 0.18,
    wetFloor: false,
    em: { signWhite: 1.35, globeBulb: 1.45, sconce: 1.55, tableLamp: 1.35, halo: 1.45, bgWindow: 1.15, streetLamp: 1.5, archGold: 0.24, archSkyline: 0.18 },
    lightKey: 'duskI',
  },
  night: {
    skyTop: 0x070d1b, skyMid: 0x101c32, skyHor: 0x1d2a40, cloudCol: 0x22334d, cloudAmt: 0.52,
    sunPos: [-12, 22, -14], sunColor: 0x6285ba, sunInt: 0.26, sunGlow: 0.08,
    hemiSky: 0x1f304d, hemiGnd: 0x181310, hemiInt: 0.24,
    fogColor: 0x0e1626, fogDensity: 0.0040,
    exposure: 0.92, envInt: 0.34, bloom: 0.28,
    wetFloor: true,
    em: { signWhite: 1.75, globeBulb: 1.85, sconce: 1.75, tableLamp: 1.45, halo: 1.65, bgWindow: 1.55, streetLamp: 1.95, archGold: 0.42, archSkyline: 0.34 },
    lightKey: 'nightI',
  },
};

let currentMood = 'day';
let currentWetAmt = 0.0;
let moodLerp = 1.0;
let fromPreset = MOOD_PRESETS.day;
let toPreset = MOOD_PRESETS.day;

function applyMood(moodKey, instant = false) {
  currentMood = moodKey;
  fromPreset = toPreset;
  toPreset = MOOD_PRESETS[moodKey];
  moodLerp = instant ? 1.0 : 0.0;

  document.querySelectorAll('[data-mood]').forEach((b) => {
    b.classList.toggle('active', b.dataset.mood === moodKey);
  });
  if (instant) updateMoodVisuals(1.0);
}

const tmpC1 = new THREE.Color();
const tmpC2 = new THREE.Color();

function updateMoodVisuals(t) {
  const lerpColor = (hexA, hexB, target) => {
    tmpC1.setHex(hexA);
    tmpC2.setHex(hexB);
    target.copy(tmpC1).lerp(tmpC2, t);
  };

  lerpColor(fromPreset.skyTop, toPreset.skyTop, skyUniforms.uTopColor.value);
  lerpColor(fromPreset.skyMid, toPreset.skyMid, skyUniforms.uMidColor.value);
  lerpColor(fromPreset.skyHor, toPreset.skyHor, skyUniforms.uHorizonColor.value);
  lerpColor(fromPreset.cloudCol, toPreset.cloudCol, skyUniforms.uCloudColor.value);
  skyUniforms.uCloudAmt.value = THREE.MathUtils.lerp(fromPreset.cloudAmt, toPreset.cloudAmt, t);
  lerpColor(fromPreset.sunColor, toPreset.sunColor, skyUniforms.uSunColor.value);
  lerpColor(fromPreset.sunColor, toPreset.sunColor, sunLight.color);
  skyUniforms.uSunGlow.value = THREE.MathUtils.lerp(fromPreset.sunGlow, toPreset.sunGlow, t);

  const sp = new THREE.Vector3(...fromPreset.sunPos).lerp(new THREE.Vector3(...toPreset.sunPos), t);
  sunLight.position.copy(sp);
  skyUniforms.uSunDir.value.copy(sp).normalize();
  sunLight.intensity = THREE.MathUtils.lerp(fromPreset.sunInt, toPreset.sunInt, t);

  lerpColor(fromPreset.hemiSky, toPreset.hemiSky, hemiLight.color);
  lerpColor(fromPreset.hemiGnd, toPreset.hemiGnd, hemiLight.groundColor);
  hemiLight.intensity = THREE.MathUtils.lerp(fromPreset.hemiInt, toPreset.hemiInt, t);

  lerpColor(fromPreset.fogColor, toPreset.fogColor, scene.fog.color);
  scene.fog.density = THREE.MathUtils.lerp(fromPreset.fogDensity, toPreset.fogDensity, t);

  renderer.toneMappingExposure = THREE.MathUtils.lerp(fromPreset.exposure, toPreset.exposure, t);
  scene.environmentIntensity = THREE.MathUtils.lerp(fromPreset.envInt, toPreset.envInt, t);
  bloomPass.strength = THREE.MathUtils.lerp(fromPreset.bloom, toPreset.bloom, t);

  for (const item of interiorLights) {
    const a = item[fromPreset.lightKey];
    const b = item[toPreset.lightKey];
    item.light.intensity = THREE.MathUtils.lerp(a, b, t);
  }
  for (const item of xuanwuState.lights) {
    const a = item[fromPreset.lightKey];
    const b = item[toPreset.lightKey];
    item.light.intensity = THREE.MathUtils.lerp(a, b, t);
  }

  // Tint Xuanwu Lake shimmering water cleanly per lighting mood
  if (xuanwuState.lakeWaterMat) {
    const wColors = { dayI: 0x1d5d6b, duskI: 0x62423a, nightI: 0x0d1f36 };
    lerpColor(wColors[fromPreset.lightKey], wColors[toPreset.lightKey], xuanwuState.lakeWaterMat.color);
    xuanwuState.lakeWaterMat.roughness = THREE.MathUtils.lerp(fromPreset.wetFloor ? 0.08 : 0.12, toPreset.wetFloor ? 0.08 : 0.12, t);
  }

  // Wet rain-slick floor reflection transition + real-time planar mirror Reflector in Night mode!
  const wetAmt = THREE.MathUtils.lerp(fromPreset.wetFloor ? 1 : 0, toPreset.wetFloor ? 1 : 0, t);
  currentWetAmt = wetAmt;
  nightReflector.visible = wetAmt > 0.35;
  for (const wf of wetFloorMats) {
    wf.mat.color.copy(wf.baseColor).lerp(wf.wetColor, wetAmt);
    wf.mat.roughness = THREE.MathUtils.lerp(wf.baseRough, 0.24, wetAmt);
    wf.mat.metalness = THREE.MathUtils.lerp(wf.baseMetal, 0.38, wetAmt);
    const wantMap = wetAmt > 0.35 ? TEX_WET_PUDDLE : null;
    if (wf.mat.roughnessMap !== wantMap) {
      wf.mat.roughnessMap = wantMap;
      wf.mat.needsUpdate = true;
    }
  }

  // Emissive material intensities
  const emColorMap = {
    signWhite: 0xfff8eb,
    globeBulb: 0xfff3d6,
    sconce:    0xffc76e,
    tableLamp: 0xfff0d2,
    halo:      0xffd699,
    bgWindow:   0xffcf86,
    streetLamp: 0xffcf80,
    archGold:   0xe8a43e,
    archSkyline:0x6692c4,
  };
  const applyEmGroup = (eg) => {
    if (!eg) return;
    for (const [k, list] of Object.entries(eg)) {
      if (fromPreset.em[k] === undefined || toPreset.em[k] === undefined) continue;
      const val = THREE.MathUtils.lerp(fromPreset.em[k], toPreset.em[k], t);
      for (const m of list) {
        if (!m.emissive) continue;
        m.emissive.setHex(emColorMap[k]);
        m.emissiveIntensity = val;
        if (m.map && (k === 'archGold' || k === 'archSkyline')) {
          m.emissiveMap = m.map;
        }
      }
    }
  };
  applyEmGroup(emissiveGroups);
  applyEmGroup(xuanwuState.emissiveGroups);
}

// ---------------- First-Person + Seamless Pull-Back Aerial Cutaway Camera State ----------------
const fpvPos = WAYPOINTS[0].pos.clone();
const initLook = yawPitchFromLook(WAYPOINTS[0].pos, WAYPOINTS[0].look);
let fpvYaw = initLook.yaw;
let fpvPitch = initLook.pitch;
let activeWaypointIdx = 0;

// Continuous Pull-Back Scope: 0 = First-Person Eye-Level, 0..0.3 = wide-angle pull back, 0.3..1.0 = Aerial Cutaway Overview!
let zoomOut = 0.0;
let targetZoomOut = 0.0;
let aerialAzimuth = 0.42;
let aerialElevation = 0.62; // radians (~35 deg down)
const aerialPivot = new THREE.Vector3(0.0, 1.2, -7.5);

// Smooth Waypoint Flight Transition
let flight = null;

function getActiveWaypoints() { return activeStore === 'xuanwu' ? XUANWU_WAYPOINTS : WAYPOINTS; }
function getActiveWaypointMeshes() { return activeStore === 'xuanwu' ? xuanwuState.waypointMeshes : waypointMeshes; }
function getActiveCutaway() { return activeStore === 'xuanwu' ? xuanwuState.cutawayMeshes : cutawayMeshes; }
function getActiveTourScript() { return activeStore === 'xuanwu' ? XUANWU_TOUR_SCRIPT : TOUR_SCRIPT; }
function getActiveFloorY(x, z) { return activeStore === 'xuanwu' ? getXuanwuFloorY(x, z) : getFloorY(z); }
function clampActivePos(pos) { if (activeStore === 'xuanwu') clampXuanwuPos(pos); else clampPosition(pos); }

function flyToWaypoint(idx) {
  const wp = getActiveWaypoints()[idx];
  if (!wp) return;
  activeWaypointIdx = idx;
  const targetAngles = yawPitchFromLook(wp.pos, wp.look);
  let dYaw = targetAngles.yaw - fpvYaw;
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;

  flight = {
    startPos: fpvPos.clone(),
    endPos: wp.pos.clone(),
    startYaw: fpvYaw,
    endYaw: fpvYaw + dYaw,
    startPitch: fpvPitch,
    endPitch: targetAngles.pitch,
    t: 0,
    duration: 1.05,
  };
  setZoomOut(0.0);
  updateWaypointUI();
}

const zoomSlider = document.getElementById('zoom-slider');
const cutawayBadge = document.getElementById('cutaway-badge');
const btnAerial = document.getElementById('btn-aerial');

function setZoomOut(v) {
  targetZoomOut = THREE.MathUtils.clamp(v, 0, 1);
  zoomSlider.value = Math.round(targetZoomOut * 100);
  btnAerial.classList.toggle('active', targetZoomOut > 0.45);
}

// ---------------- UI Wiring (Dynamic Dual-Store Waypoints & Story Hotspots) ----------------
const wpListEl = document.getElementById('waypoint-list');

function rebuildWaypointBar() {
  wpListEl.innerHTML = '';
  getActiveWaypoints().forEach((wp, i) => {
    const btn = document.createElement('button');
    btn.className = 'wp-btn' + (i === activeWaypointIdx ? ' active' : '');
    btn.innerHTML = `<span class="wp-num">${i + 1}</span><span>${wp.short}</span>`;
    btn.title = `${wp.name} (快捷键 ${i + 1})`;
    btn.addEventListener('click', () => { stopCinemaTour(); flyToWaypoint(i); });
    wpListEl.appendChild(btn);
  });
}
rebuildWaypointBar();

function updateWaypointUI() {
  wpListEl.querySelectorAll('.wp-btn').forEach((b, i) => {
    b.classList.toggle('active', i === activeWaypointIdx);
  });
}

document.getElementById('btn-prev').addEventListener('click', () => {
  const n = getActiveWaypoints().length;
  flyToWaypoint((activeWaypointIdx - 1 + n) % n);
});
document.getElementById('btn-next').addEventListener('click', () => {
  const n = getActiveWaypoints().length;
  flyToWaypoint((activeWaypointIdx + 1) % n);
});

document.querySelectorAll('[data-mood]').forEach((btn) => {
  btn.addEventListener('click', () => applyMood(btn.dataset.mood));
});

btnAerial.addEventListener('click', () => {
  setZoomOut(targetZoomOut > 0.45 ? 0.0 : 1.0);
});

zoomSlider.addEventListener('input', (e) => {
  targetZoomOut = Number(e.target.value) / 100;
  btnAerial.classList.toggle('active', targetZoomOut > 0.45);
});

const btnHideUi = document.getElementById('btn-hide-ui');
const btnShowUi = document.getElementById('btn-show-ui');
function toggleUI() {
  const hidden = document.body.classList.toggle('ui-hidden');
  btnShowUi.classList.toggle('hidden', !hidden);
}
btnHideUi.addEventListener('click', toggleUI);
btnShowUi.addEventListener('click', toggleUI);

// ---------------- Cultural Story Hotspots & Drawer ----------------
const hotspotsLayer = document.getElementById('hotspots-layer');
const storyDrawer = document.getElementById('story-drawer');
const storyTag = document.getElementById('story-tag');
const storyTitle = document.getElementById('story-title');
const storyBody = document.getElementById('story-body');
const storyActionBtn = document.getElementById('story-action-btn');

let activeStoryAction = null;
document.getElementById('story-close').addEventListener('click', () => storyDrawer.classList.add('hidden'));
storyActionBtn.addEventListener('click', () => {
  if (activeStoryAction) activeStoryAction();
  storyDrawer.classList.add('hidden');
});

function openStory(st) {
  storyTag.textContent = st.tag;
  storyTitle.textContent = st.title;
  storyBody.textContent = st.body;
  if (st.cta) {
    storyActionBtn.textContent = st.cta;
    storyActionBtn.classList.remove('hidden');
    activeStoryAction = st.action;
  } else {
    storyActionBtn.classList.add('hidden');
    activeStoryAction = null;
  }
  storyDrawer.classList.remove('hidden');
}

let hotspotEls = [];
function rebuildHotspots() {
  hotspotsLayer.innerHTML = '';
  const list = activeStore === 'xuanwu' ? xuanwuState.stories : STORIES;
  hotspotEls = list.map((st) => {
    const el = document.createElement('button');
    el.className = 'hotspot-pin';
    el.innerHTML = `<span class="hotspot-dot"></span><span>${st.label}</span>`;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      openStory(st);
    });
    hotspotsLayer.appendChild(el);
    return { st, el };
  });
}
rebuildHotspots();

// ---------------- 108-Postcard HD Interactive Gallery Modal ----------------
const pcModal = document.getElementById('postcard-modal');
const pcGrid = document.getElementById('postcard-grid');
const lbModal = document.getElementById('postcard-lightbox');
const lbCanvas = document.getElementById('lightbox-canvas');
const lbCaption = document.getElementById('lightbox-caption');

let atlasImages = null;
let pcFilter = 'all';
let currentLbIndex = 0;

function loadAtlasImages() {
  if (atlasImages) return Promise.resolve(atlasImages);
  return Promise.all([0, 1, 2].map((i) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = `./assets/pc_atlas_${i}.jpg?v=13`;
  }))).then((imgs) => {
    atlasImages = imgs;
    return imgs;
  });
}

function drawPostcardToCanvas(canvas, globalIdx) {
  if (!atlasImages) return;
  const atlasIdx = Math.floor(globalIdx / 36);
  const slot = globalIdx % 36;
  const col = slot % 6;
  const row = Math.floor(slot / 6);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(atlasImages[atlasIdx], col * 512, row * 360, 512, 360, 0, 0, canvas.width, canvas.height);
}

function renderPostcardGrid() {
  pcGrid.innerHTML = '';
  // First render any user-written custom postcards saved in localStorage!
  const userCards = JSON.parse(localStorage.getItem('xianfeng_user_postcards_v8') || '[]');
  if (pcFilter === 'all' || pcFilter === 'mine') {
    userCards.forEach((uc, idx) => {
      const card = document.createElement('div');
      card.className = 'pc-thumb';
      const img = document.createElement('img');
      img.src = uc.dataUrl;
      img.style.width = '100%';
      img.style.display = 'block';
      const badge = document.createElement('span');
      badge.className = 'pc-badge';
      badge.style.background = 'rgba(181,58,54,0.92)';
      badge.textContent = `我写的 #${idx + 1}`;
      card.appendChild(img);
      card.appendChild(badge);
      card.addEventListener('click', () => {
        const ctx = lbCanvas.getContext('2d');
        const tmp = new Image();
        tmp.onload = () => {
          ctx.clearRect(0, 0, lbCanvas.width, lbCanvas.height);
          ctx.drawImage(tmp, 0, 0, lbCanvas.width, lbCanvas.height);
          lbCaption.textContent = `我的手写明信片 · ${uc.sig} (${uc.date})`;
          lbModal.classList.remove('hidden');
        };
        tmp.src = uc.dataUrl;
      });
      pcGrid.appendChild(card);
    });
  }
  if (pcFilter === 'mine') {
    if (userCards.length === 0) {
      pcGrid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--parchment-dim);">还没有挂上你亲手写的明信片哦，点击右上角「✍ 写明信片」立刻创作一张吧！</div>';
    }
    return;
  }
  for (let i = 0; i < 108; i++) {
    const isArt = i % 4 === 3;
    if (pcFilter === 'handwritten' && isArt) continue;
    if (pcFilter === 'art' && !isArt) continue;

    const card = document.createElement('div');
    card.className = 'pc-thumb';
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 180;
    drawPostcardToCanvas(cv, i);
    const badge = document.createElement('span');
    badge.className = 'pc-badge';
    badge.textContent = isArt ? `#${i + 1} 文创` : `#${i + 1} 手写`;
    card.appendChild(cv);
    card.appendChild(badge);
    card.addEventListener('click', () => openLightbox(i));
    pcGrid.appendChild(card);
  }
}

function openPostcardModal() {
  pcModal.classList.remove('hidden');
  loadAtlasImages().then(() => renderPostcardGrid());
}

function openLightbox(idx) {
  currentLbIndex = (idx + 108) % 108;
  drawPostcardToCanvas(lbCanvas, currentLbIndex);
  const isArt = currentLbIndex % 4 === 3;
  lbCaption.textContent = `第 ${currentLbIndex + 1} / 108 张 · ${isArt ? '金陵先锋文创插画明信片' : '全国访客真实手写留言明信片'}`;
  lbModal.classList.remove('hidden');
}

document.getElementById('btn-postcards').addEventListener('click', openPostcardModal);
document.getElementById('modal-close').addEventListener('click', () => pcModal.classList.add('hidden'));
pcModal.addEventListener('click', (e) => { if (e.target === pcModal) pcModal.classList.add('hidden'); });
document.getElementById('lightbox-close').addEventListener('click', () => lbModal.classList.add('hidden'));
lbModal.addEventListener('click', (e) => { if (e.target === lbModal) lbModal.classList.add('hidden'); });
document.getElementById('lb-prev').addEventListener('click', () => openLightbox(currentLbIndex - 1));
document.getElementById('lb-next').addEventListener('click', () => openLightbox(currentLbIndex + 1));

document.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    pcFilter = btn.dataset.filter;
    document.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b === btn));
    renderPostcardGrid();
  });
});

// ---------------- V8 Interactive Suite: Stamp Passport, Write Postcard, Cinema Tour, Photo & Audio ----------------
const stampPassport = initStampPassport(soundscape);
const writePostcard = initWritePostcard(loadAtlasImages, () => {
  pcFilter = 'all';
  document.querySelectorAll('.filter-btn').forEach((b) => b.classList.toggle('active', b.dataset.filter === 'all'));
  openPostcardModal();
}, soundscape);

const btnAudio = document.getElementById('btn-audio');
btnAudio?.addEventListener('click', () => {
  const on = soundscape.toggle();
  btnAudio.textContent = on ? '🔊 声景' : '🔇 声景';
  btnAudio.classList.toggle('active', on);
});

const btnPhoto = document.getElementById('btn-photo');
const filmDock = document.getElementById('film-dock');
const btnShutterNow = document.getElementById('btn-shutter-now');
const FILM_NAMES = ['原色纪实', '柯达暖调', '徕卡黑白', '青橙电影'];
let activeFilmMode = 0;

function takePhotoNow() {
  const wps = getActiveWaypoints();
  const wpName = wps[activeWaypointIdx]?.name || (activeStore === 'xuanwu' ? '玄武湖分店' : '五台山总店');
  const storeLabel = activeStore === 'xuanwu' ? '玄武湖分店' : '五台山总店';
  const suffix = activeFilmMode > 0 ? `${wpName} · ${FILM_NAMES[activeFilmMode]}` : wpName;
  captureFilmPhoto(renderer, composer, suffix, currentMood, soundscape, storeLabel);
}

btnPhoto?.addEventListener('click', () => {
  const hidden = filmDock?.classList.toggle('hidden');
  btnPhoto.classList.toggle('active', !hidden);
});
btnShutterNow?.addEventListener('click', takePhotoNow);
document.querySelectorAll('[data-film]').forEach((b) => {
  b.addEventListener('click', () => {
    activeFilmMode = Number(b.dataset.film) || 0;
    filmicGradePass.uniforms.uFilterMode.value = activeFilmMode;
    document.querySelectorAll('[data-film]').forEach((x) => x.classList.toggle('active', x === b));
  });
});

// 3-Second Cinematic Opening Dolly-In on First Entry into Each Store!
let openingDollyTimer = null;
function startOpeningDolly(storeId) {
  const wp0 = (storeId === 'xuanwu' ? XUANWU_WAYPOINTS : WAYPOINTS)[0];
  if (!wp0) return;
  const ang = yawPitchFromLook(wp0.pos, wp0.look);
  const startP = wp0.pos.clone();
  startP.z += 2.6;
  startP.y += 0.35;
  fpvPos.copy(startP);
  fpvYaw = ang.yaw;
  fpvPitch = ang.pitch - 0.04;
  flight = {
    startPos: startP,
    endPos: wp0.pos.clone(),
    startYaw: ang.yaw,
    endYaw: ang.yaw,
    startPitch: ang.pitch - 0.04,
    endPitch: ang.pitch,
    t: 0,
    duration: 2.6,
  };
  if (subTitleEl) subTitleEl.textContent = storeId === 'xuanwu' ? '南京先锋书店 · 玄武湖分店' : '南京先锋书店 · 五台山总店';
  if (subLineEl) subLineEl.textContent = storeId === 'xuanwu'
    ? '梁洲绿植玻璃书屋与玄武湖全景 · 欢迎漫步'
    : '广州路 173 号 · 推开法桐树影下的地下书海';
  subBar?.classList.remove('hidden');
  clearTimeout(openingDollyTimer);
  openingDollyTimer = setTimeout(() => {
    if (!cinemaTour) subBar?.classList.add('hidden');
  }, 3000);
}

// Collapsible Interactive Dual-Store Minimap Radar (Click anywhere to smoothly teleport!)
const minimap = createMinimap({
  onSelectWaypoint: (idx) => { stopCinemaTour(); flyToWaypoint(idx); },
  onTeleport: (wx, wz) => {
    stopCinemaTour();
    const targetP = new THREE.Vector3(wx, getActiveFloorY(wx, wz) + EYE_H, wz);
    clampActivePos(targetP);
    flight = {
      startPos: fpvPos.clone(),
      endPos: targetP,
      startYaw: fpvYaw,
      endYaw: fpvYaw,
      startPitch: fpvPitch,
      endPitch: 0.0,
      t: 0,
      duration: 0.9,
    };
    setZoomOut(0.0);
  },
});

// ---------------- One-Click Dual-Store Switching Engine (五台山总店 <-> 玄武湖分店) ----------------
const brandStampEl = document.getElementById('brand-stamp');
const brandEnEl = document.getElementById('brand-en');

function activateStoreScene(storeId) {
  activeStore = storeId;
  stopCinemaTour();
  flight = null;
  storyDrawer.classList.add('hidden');
  wutaishanGroup.visible = (storeId === 'wutaishan');
  xuanwuGroup.visible = (storeId === 'xuanwu');

  document.querySelectorAll('[data-store]').forEach((b) => {
    b.classList.toggle('active', b.dataset.store === storeId);
  });

  if (brandStampEl) brandStampEl.textContent = storeId === 'xuanwu' ? '玄武湖分店' : '五台山总店';
  if (brandEnEl) brandEnEl.textContent = storeId === 'xuanwu'
    ? 'LIBRAIRIE AVANT-GARDE · XUANWU LAKE PAVILION'
    : 'LIBRAIRIE AVANT-GARDE · GUANGZHOU RD 173';

  // Reset cleanly onto Waypoint 0 of the selected store
  activeWaypointIdx = 0;
  const wp0 = getActiveWaypoints()[0];
  fpvPos.copy(wp0.pos);
  const ang = yawPitchFromLook(wp0.pos, wp0.look);
  fpvYaw = ang.yaw;
  fpvPitch = ang.pitch;
  setZoomOut(0.0);
  zoomOut = 0.0;

  rebuildWaypointBar();
  rebuildHotspots();
  applyMood(currentMood, true);
}

function switchStore(storeId) {
  if (storeId === activeStore) return;
  if (storeId === 'xuanwu' && !xuanwuState.loaded) {
    if (xuanwuState.loading) return;
    xuanwuState.loading = true;
    loaderEl.classList.remove('fade-out');
    loaderBar.style.width = '18%';
    loaderText.textContent = '正在载入玄武湖分店 · 绿植玻璃书屋与玄武湖全景…';

    gltfLoader.load(
      './assets/xuanwulake_branch.glb?v=24',
      (gltf) => {
        const xwRoot = gltf.scene;
        xuanwuGroup.add(xwRoot);
        const res = styleXuanwuScene(xwRoot, {
          applyWorldBoxUVs,
          TEX_BIRCH,
          TEX_CONCRETE,
          TEX_CONCRETE_BUMP,
          TEX_BARK,
        });
        xuanwuState.cutawayMeshes = res.cutawayMeshes;
        xuanwuState.emissiveGroups = res.emissiveGroups;
        xuanwuState.waterBump = res.waterBump;
        xuanwuState.lakeWaterMat = res.lakeWaterMat;
        xuanwuState.lakeCatObj = res.lakeCatObj;
        xuanwuState.stories = makeXuanwuStories(flyToWaypoint, setZoomOut, () => stampPassport.open());

        // Dedicated Xuanwu Lake warm interior & lakeside lantern lights
        for (const sp of XUANWU_LIGHT_SPECS) {
          const pl = new THREE.PointLight(sp.color, sp.dayI, sp.dist, 2.0);
          pl.position.set(...sp.pos);
          xuanwuGroup.add(pl);
          xuanwuState.lights.push({ light: pl, ...sp });
        }
        // Contact shadows & glowing floor rings for Xuanwu Lake
        addContactShadow(-0.15, 0.345, -1.45, 2.8, 1.6, 0, 0.72, xuanwuGroup);
        addContactShadow( 2.65, 0.345, -2.65, 1.3, 1.3, 0, 0.65, xuanwuGroup);
        addContactShadow(-3.85, 0.025,  2.85, 1.6, 1.5, 0, 0.68, xuanwuGroup);
        buildWaypointRings(XUANWU_WAYPOINTS, xuanwuState.ringGroup, xuanwuState.waypointMeshes, false);

        xuanwuState.loaded = true;
        xuanwuState.loading = false;
        activateStoreScene('xuanwu');
        loaderBar.style.width = '100%';
        loaderText.textContent = '玄武湖分店载入完成 — 漫步绿植书屋与玄武湖全景';
        setTimeout(() => {
          loaderEl.classList.add('fade-out');
          startOpeningDolly('xuanwu');
        }, 320);
      },
      (xhr) => {
        if (xhr.total > 0) {
          const pct = Math.min(96, Math.round((xhr.loaded / xhr.total) * 100));
          loaderBar.style.width = pct + '%';
          loaderText.textContent = `正在载入玄武湖分店与湖景全景… ${pct}%`;
        }
      },
      (err) => {
        console.error('Xuanwu GLB load failed:', err);
        xuanwuState.loading = false;
        loaderText.textContent = '玄武湖分店载入失败，请刷新重试。';
      }
    );
    return;
  }
  activateStoreScene(storeId);
}

document.querySelectorAll('[data-store]').forEach((btn) => {
  btn.addEventListener('click', () => switchStore(btn.dataset.store));
});

// Cinema Auto-Tour Director Mode (T)
const TOUR_SCRIPT = [
  { wp: 0, title: '广州路 173 号 · 下沉入口', line: '顺着法桐树荫与石阶潜入地下，走进南京的城市精神客厅', hold: 4.5 },
  { wp: 1, title: '罗丹《沉思者》', line: '在“我在南京读先锋”的静默凝视下，与百年文学对话', hold: 4.2 },
  { wp: 2, title: '双黄线地下车库坡道', line: '四千平旧车库化作书海长廊，沿着双黄线走向光亮深处', hold: 4.8 },
  { wp: 3, title: '回望 · 大地上的异乡者', line: '每一个走进书店的人，都是大地上寻找精神故乡的异乡者', hold: 4.2 },
  { wp: 4, title: '14 米竖向悬浮明信片墙', line: '1,684 张错落垂吊的明信片，收藏着来自全国各地的告白与誓言', hold: 4.8 },
  { wp: 5, title: '《诗之国度》诗人长廊', line: '北岛、海子、顾城与世界诗人的目光，静静守望在书海一隅', hold: 4.2 },
  { wp: 6, title: '金陵文创 · 实景明信片与盖章台', line: '带走一张金陵胶片实景明信片，亲手盖下五台山总店的朱砂纪念印', hold: 4.8 },
  { wp: 7, title: '先锋咖啡吧 · 书海阅读角与「先锋小橘」', line: '点一杯金陵桂花拿铁，在翡翠绿台灯与打盹橘猫旁虚度一个下午', hold: 5.5 },
];
let cinemaTour = null;
const btnTour = document.getElementById('btn-tour');
const subBar = document.getElementById('cinema-subtitle');
const subTitleEl = document.getElementById('cinema-sub-title');
const subLineEl = document.getElementById('cinema-sub-line');

function stopCinemaTour() {
  if (!cinemaTour) return;
  cinemaTour = null;
  btnTour?.classList.remove('active');
  subBar?.classList.add('hidden');
}

function startCinemaTour() {
  if (cinemaTour) { stopCinemaTour(); return; }
  cinemaTour = { step: 0, timer: 0 };
  btnTour?.classList.add('active');
  const sc = getActiveTourScript()[0];
  flyToWaypoint(sc.wp);
  if (subTitleEl) subTitleEl.textContent = sc.title;
  if (subLineEl) subLineEl.textContent = sc.line;
  subBar?.classList.remove('hidden');
}
btnTour?.addEventListener('click', startCinemaTour);

// ---------------- Input Controls (Mouse Drag, Wheel Pull-Back, Click Waypoints, Keyboard) ----------------
const keys = new Set();
window.addEventListener('keydown', (e) => {
  // Ignore hotkeys while typing in postcard composer inputs!
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
    if (e.key === 'Escape') document.getElementById('write-pc-modal')?.classList.add('hidden');
    return;
  }
  const writeModal = document.getElementById('write-pc-modal');
  const stampModal = document.getElementById('stamp-modal');
  if (writeModal && !writeModal.classList.contains('hidden')) {
    if (e.key === 'Escape') writeModal.classList.add('hidden');
    return;
  }
  if (stampModal && !stampModal.classList.contains('hidden')) {
    if (e.key === 'Escape') stampModal.classList.add('hidden');
    return;
  }
  if (!pcModal.classList.contains('hidden')) {
    if (e.key === 'Escape') {
      if (!lbModal.classList.contains('hidden')) lbModal.classList.add('hidden');
      else pcModal.classList.add('hidden');
    } else if (!lbModal.classList.contains('hidden')) {
      if (e.key === 'ArrowLeft') openLightbox(currentLbIndex - 1);
      if (e.key === 'ArrowRight') openLightbox(currentLbIndex + 1);
    }
    return;
  }
  const k = e.key.toLowerCase();
  if (['w','a','s','d','q','e','arrowup','arrowdown','arrowleft','arrowright'].includes(k)) stopCinemaTour();
  keys.add(k);
  if (k >= '1' && k <= String(getActiveWaypoints().length)) { stopCinemaTour(); flyToWaypoint(Number(k) - 1); }
  if (e.key === 'Tab') { e.preventDefault(); minimap.toggle(); return; }
  if (k === 'v') { stopCinemaTour(); setZoomOut(targetZoomOut > 0.45 ? 0.0 : 1.0); }
  if (k === 'h') toggleUI();
  if (k === 'p') openPostcardModal();
  if (k === 'n') writePostcard.open();
  if (k === 'g') stampPassport.open();
  if (k === 't') startCinemaTour();
  if (k === 'c') {
    if (filmDock && !filmDock.classList.contains('hidden')) takePhotoNow();
    else btnPhoto?.click();
  }
  if (k === 'm') btnAudio?.click();
  if (e.key === 'Escape') { stopCinemaTour(); filmDock?.classList.add('hidden'); btnPhoto?.classList.remove('active'); storyDrawer.classList.add('hidden'); }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

let isDragging = false;
let dragMoved = 0;
let lastX = 0;
let lastY = 0;

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', (e) => {
  isDragging = true;
  dragMoved = 0;
  lastX = e.clientX;
  lastY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (!isDragging) {
    // Subtle hover cursor over floor rings
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(getActiveWaypointMeshes().map((w) => w.hitMesh), false);
    wrap.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    return;
  }
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  dragMoved += Math.hypot(dx, dy);
  lastX = e.clientX;
  lastY = e.clientY;

  flight = null; // user takes manual look control immediately
  stopCinemaTour();
  if (zoomOut < 0.38) {
    fpvYaw += dx * 0.0042;
    fpvPitch = THREE.MathUtils.clamp(fpvPitch + dy * 0.0036, -1.15, 1.15);
  } else {
    aerialAzimuth -= dx * 0.0055;
    aerialElevation = THREE.MathUtils.clamp(aerialElevation + dy * 0.0045, 0.22, 1.32);
  }
});

window.addEventListener('pointerup', (e) => {
  if (!isDragging) return;
  isDragging = false;
  if (dragMoved < 6) {
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);

    // 1. Check click on glowing floor waypoint rings ("一步换景"!)
    const ringHits = raycaster.intersectObjects(getActiveWaypointMeshes().map((w) => w.hitMesh), false);
    if (ringHits.length > 0) {
      const idx = ringHits[0].object.userData.waypointIndex;
      flyToWaypoint(idx);
      return;
    }

    // 2. Check click directly on the Postcard Wall (Wutaishan only)
    if (activeStore === 'wutaishan' && postcardWallMesh) {
      const pcHits = raycaster.intersectObject(postcardWallMesh, false);
      if (pcHits.length > 0 && pcHits[0].distance < 12.0) {
        openPostcardModal();
      }
    }
  }
});

// Mouse Wheel: Scroll DOWN = "后退扩大范围" -> Smoothly Ascend into Aerial Roof Cutaway!
renderer.domElement.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = Math.sign(e.deltaY) * 0.085;
  setZoomOut(targetZoomOut + delta);
}, { passive: false });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------- Main 60FPS Animation Loop ----------------
const clock = new THREE.Clock();
const tmpProj = new THREE.Vector3();
let walkBobPhase = 0;
let walkBobAmp = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // 1. Smooth Mood Interpolation & Dynamic Sky / Film Grain / Atmosphere FX / Lake Water / Sleeping Cat / Cinema Tour
  skyUniforms.uTime.value = elapsed;
  filmicGradePass.uniforms.uTime.value = elapsed;
  atmosphereFX.update(dt, elapsed, currentMood, currentWetAmt, activeStore);
  soundscape.updateEnv(currentMood, activeStore === 'xuanwu' ? (Math.abs(camera.position.x) < 4.5 && camera.position.z < 2.1 && camera.position.z > -5.3 ? -2 : 2) : camera.position.z);
  if (activeStore === 'wutaishan' && bookstoreCatObj) {
    bookstoreCatObj.scale.y = 1.0 + Math.sin(elapsed * 1.45) * 0.022;
  }
  if (activeStore === 'xuanwu') {
    if (xuanwuState.lakeCatObj) xuanwuState.lakeCatObj.scale.y = 1.0 + Math.sin(elapsed * 1.35) * 0.022;
    if (xuanwuState.waterBump) {
      xuanwuState.waterBump.offset.x = (elapsed * 0.018) % 1.0;
      xuanwuState.waterBump.offset.y = (elapsed * 0.011) % 1.0;
    }
  }
  if (cinemaTour) {
    cinemaTour.timer += dt;
    if (!flight) fpvYaw += Math.sin(elapsed * 0.45) * dt * 0.055;
    const script = getActiveTourScript();
    const cur = script[cinemaTour.step % script.length];
    if (cinemaTour.timer >= cur.hold) {
      cinemaTour.timer = 0;
      cinemaTour.step = (cinemaTour.step + 1) % script.length;
      const nxt = script[cinemaTour.step];
      flyToWaypoint(nxt.wp);
      if (subTitleEl) subTitleEl.textContent = nxt.title;
      if (subLineEl) subLineEl.textContent = nxt.line;
    }
  }
  if (moodLerp < 1.0) {
    moodLerp = Math.min(1.0, moodLerp + dt * 1.35);
    const eased = 1 - Math.pow(1 - moodLerp, 3);
    updateMoodVisuals(eased);
  }

  // 2. Smooth Waypoint Flight ("一步换景")
  if (flight) {
    flight.t += dt / flight.duration;
    const p = Math.min(1.0, flight.t);
    const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    fpvPos.lerpVectors(flight.startPos, flight.endPos, e);
    fpvYaw = THREE.MathUtils.lerp(flight.startYaw, flight.endYaw, e);
    fpvPitch = THREE.MathUtils.lerp(flight.startPitch, flight.endPitch, e);
    if (p >= 1.0) flight = null;
  }

  // 3. Keyboard Walking + Turning + Pull-Back Scope Expansion
  const moveSpeed = 4.6 * dt;
  const turnSpeed = 1.45 * dt;

  const fwd = new THREE.Vector3(-Math.sin(fpvYaw), 0, -Math.cos(fpvYaw));
  const right = new THREE.Vector3(Math.cos(fpvYaw), 0, -Math.sin(fpvYaw));

  if (keys.has('q') || keys.has('arrowleft')) {
    flight = null;
    if (zoomOut < 0.38) fpvYaw += turnSpeed;
    else aerialAzimuth += turnSpeed * 0.85;
  }
  if (keys.has('e') || keys.has('arrowright')) {
    flight = null;
    if (zoomOut < 0.38) fpvYaw -= turnSpeed;
    else aerialAzimuth -= turnSpeed * 0.85;
  }

  let isWalkingNow = false;
  if (keys.has('w') || keys.has('arrowup')) {
    flight = null;
    if (targetZoomOut > 0.02) {
      setZoomOut(targetZoomOut - dt * 0.72);
    } else {
      fpvPos.addScaledVector(fwd, moveSpeed);
      clampActivePos(fpvPos);
      isWalkingNow = true;
    }
  }
  if (keys.has('s') || keys.has('arrowdown')) {
    flight = null;
    if (targetZoomOut > 0.05 || fpvPos.z > 15.2) {
      setZoomOut(targetZoomOut + dt * 0.58);
    } else {
      fpvPos.addScaledVector(fwd, -moveSpeed);
      clampActivePos(fpvPos);
      isWalkingNow = true;
    }
  }
  if (keys.has('a')) {
    flight = null;
    fpvPos.addScaledVector(right, -moveSpeed * 0.85);
    clampActivePos(fpvPos);
    isWalkingNow = true;
  }
  if (keys.has('d')) {
    flight = null;
    fpvPos.addScaledVector(right, moveSpeed * 0.85);
    clampActivePos(fpvPos);
    isWalkingNow = true;
  }
  // Subtle natural walking head-bob (zero when idle or in aerial cutaway)
  walkBobAmp = THREE.MathUtils.lerp(walkBobAmp, isWalkingNow && zoomOut < 0.12 ? 0.022 : 0.0, Math.min(1, dt * 8.0));
  if (walkBobAmp > 0.001) walkBobPhase += dt * 7.8;

  // Track nearest waypoint highlight gently when walking freely
  if (!flight && zoomOut < 0.25) {
    let bestI = activeWaypointIdx;
    let bestD = Infinity;
    getActiveWaypoints().forEach((wp, i) => {
      const d = fpvPos.distanceTo(wp.pos);
      if (d < bestD) { bestD = d; bestI = i; }
    });
    if (bestI !== activeWaypointIdx && bestD < 5.5) {
      activeWaypointIdx = bestI;
      updateWaypointUI();
    }
  }

  // 4. Continuous Pull-Back & Smart Roof Cutaway Camera Blending
  zoomOut = THREE.MathUtils.lerp(zoomOut, targetZoomOut, Math.min(1, dt * 6.5));

  const wideT = THREE.MathUtils.clamp(zoomOut / 0.32, 0, 1);
  const fpvBackPos = fpvPos.clone().addScaledVector(fwd, -wideT * 2.6);
  fpvBackPos.y = Math.max(fpvPos.y, getActiveFloorY(fpvBackPos.x, Math.min(18, fpvBackPos.z)) + EYE_H + wideT * 0.55) + Math.sin(walkBobPhase) * walkBobAmp;

  const fpvQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(fpvPitch, fpvYaw, 0, 'YXZ'));

  const curPivot = activeStore === 'xuanwu' ? new THREE.Vector3(4.0, 1.5, -4.0) : aerialPivot;
  const orbitDist = THREE.MathUtils.lerp(18.0, activeStore === 'xuanwu' ? 44.0 : 39.0, THREE.MathUtils.clamp((zoomOut - 0.25) / 0.75, 0, 1));
  const aerialPos = new THREE.Vector3(
    curPivot.x + Math.sin(aerialAzimuth) * Math.cos(aerialElevation) * orbitDist,
    curPivot.y + Math.sin(aerialElevation) * orbitDist,
    curPivot.z + Math.cos(aerialAzimuth) * Math.cos(aerialElevation) * orbitDist
  );
  const tmpCam = new THREE.PerspectiveCamera();
  tmpCam.position.copy(aerialPos);
  tmpCam.lookAt(curPivot);
  const aerialQuat = tmpCam.quaternion;

  const blendAerial = THREE.MathUtils.smoothstep(zoomOut, 0.22, 0.95);
  camera.position.lerpVectors(fpvBackPos, aerialPos, blendAerial);
  camera.quaternion.copy(fpvQuat).slerp(aerialQuat, blendAerial);

  const targetFov = zoomOut < 0.35
    ? THREE.MathUtils.lerp(54, 70, wideT)
    : THREE.MathUtils.lerp(70, 48, THREE.MathUtils.clamp((zoomOut - 0.35) / 0.65, 0, 1));
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
  }

  // 5. Smart Underground / Pavilion Roof Cutaway (自动屋顶透明剖切!)
  const cutT = THREE.MathUtils.smoothstep(zoomOut, 0.26, 0.68);
  const roofOpacity = 1.0 - cutT;
  cutawayBadge.textContent = cutT > 0.5 ? '屋顶剖切：透视' : cutT > 0.08 ? '屋顶剖切：渐变' : '屋顶剖切：实景';
  for (const item of getActiveCutaway()) {
    if (roofOpacity < 0.05) {
      item.mesh.visible = false;
    } else {
      item.mesh.visible = true;
      for (const m of item.mats) {
        const trans = roofOpacity < 0.98;
        if (m.transparent !== trans) {
          m.transparent = trans;
          m.depthWrite = !trans;
          m.needsUpdate = true;
        }
        m.opacity = roofOpacity;
      }
    }
  }

  // 6. Animate Glowing Floor Waypoint Rings
  getActiveWaypointMeshes().forEach(({ outerRing, innerDisc, idx }) => {
    const isAct = idx === activeWaypointIdx && zoomOut < 0.25;
    const pulse = 1.0 + Math.sin(elapsed * 3.0 + idx) * 0.08;
    outerRing.scale.setScalar(isAct ? pulse * 1.12 : pulse);
    outerRing.material.opacity = isAct ? 0.95 : 0.62;
    innerDisc.material.opacity = isAct ? 0.38 : 0.16;
  });

  // 7. Project 3D Cultural Story Hotspots onto Screen (zone-aware so pins never stack/overlap!)
  for (const { st, el } of hotspotEls) {
    if (st.showFn && !st.showFn(camera, zoomOut)) {
      el.style.display = 'none';
      continue;
    }
    tmpProj.copy(st.pos).project(camera);
    const behind = tmpProj.z > 1.0 || tmpProj.z < -1.0;
    const dist = camera.position.distanceTo(st.pos);
    if (behind || dist > 62) {
      el.style.display = 'none';
    } else {
      const sx = (tmpProj.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-tmpProj.y * 0.5 + 0.5) * window.innerHeight;
      el.style.display = 'flex';
      el.style.left = `${sx}px`;
      el.style.top = `${sy}px`;
    }
  }

  minimap.update(activeStore, fpvPos, fpvYaw, getActiveWaypoints(), activeWaypointIdx);

  composer.render();
}

animate();
