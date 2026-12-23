import * as THREE from 'three';

// =========================================================================
// 1. CINEMA ATMOSPHERE FX: Autumn Wutong Leaves, Night Rain + Puddle Ripples,
//    Volumetric Tyndall Light Shafts, Indoor Dust Motes, Coffee Steam!
// =========================================================================
export function createAtmosphereFX(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // --- A. Golden Autumn Nanjing Wutong Leaves (Day / Dusk outdoors) ---
  const leafTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext('2d');
    ctx.translate(32, 34);
    ctx.fillStyle = '#d99b38';
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(8, -10); ctx.lineTo(22, -12); ctx.lineTo(12, 2);
    ctx.lineTo(18, 16); ctx.lineTo(3, 10); ctx.lineTo(0, 22);
    ctx.lineTo(-3, 10); ctx.lineTo(-18, 16); ctx.lineTo(-12, 2);
    ctx.lineTo(-22, -12); ctx.lineTo(-8, -10);
    ctx.closePath();
    ctx.fill();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const LEAF_COUNT = 120;
  const leafGeo = new THREE.PlaneGeometry(0.16, 0.16);
  const leafMat = new THREE.MeshBasicMaterial({
    map: leafTex,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, LEAF_COUNT);
  const leafData = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < LEAF_COUNT; i++) {
    leafData.push({
      x: (Math.random() - 0.5) * 11.5,
      y: 1.0 + Math.random() * 9.5,
      z: 1.0 + Math.random() * 16.5,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -(0.45 + Math.random() * 0.55),
      vz: (Math.random() - 0.5) * 0.35,
      rx: Math.random() * 6,
      ry: Math.random() * 6,
      rz: Math.random() * 6,
      phase: Math.random() * Math.PI * 2,
      scale: 0.75 + Math.random() * 0.65,
    });
  }
  group.add(leafMesh);

  // --- B. Rainy Night Falling Rain Streaks (700 slanted streaks outdoors) ---
  const RAIN_COUNT = 700;
  const rainPos = new Float32Array(RAIN_COUNT * 6);
  const rainVel = new Float32Array(RAIN_COUNT);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const rx = (Math.random() - 0.5) * 18.0;
    const ry = 0.5 + Math.random() * 14.0;
    const rz = 0.2 + Math.random() * 20.0;
    rainPos[i * 6 + 0] = rx;
    rainPos[i * 6 + 1] = ry;
    rainPos[i * 6 + 2] = rz;
    rainPos[i * 6 + 3] = rx - 0.06;
    rainPos[i * 6 + 4] = ry - 0.48;
    rainPos[i * 6 + 5] = rz - 0.03;
    rainVel[i] = 11.0 + Math.random() * 5.0;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xb8d4f4,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.visible = false;
  group.add(rainLines);

  // --- C. Animated Concentric Rain Puddle Ripples on Wet Sunken Ramp ---
  const ripples = [];
  const rippleGeo = new THREE.RingGeometry(0.10, 0.14, 24);
  rippleGeo.rotateX(-Math.PI / 2);
  const rampSlope = Math.atan2(1.45, 18.0);
  for (let i = 0; i < 18; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0xd8e8ff,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rm = new THREE.Mesh(rippleGeo, rMat);
    const rz = 1.2 + Math.random() * 14.5;
    const rx = (Math.random() - 0.5) * 7.2;
    rm.position.set(rx, (rz / 18.0) * 1.45 + 0.025, rz);
    rm.rotation.x = rampSlope;
    rm.visible = false;
    group.add(rm);
    ripples.push({ mesh: rm, mat: rMat, t: Math.random(), speed: 0.65 + Math.random() * 0.55 });
  }

  // --- D. Volumetric Tyndall Light Shafts (Soft Additive Sunbeams / Warm Spot Cones) ---
  const beamTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 256;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, 'rgba(255, 240, 206, 0.0)');
    g.addColorStop(0.18, 'rgba(255, 236, 196, 0.28)');
    g.addColorStop(0.72, 'rgba(255, 224, 174, 0.10)');
    g.addColorStop(1.0, 'rgba(255, 215, 160, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 256);
    // Soft horizontal falloff
    ctx.globalCompositeOperation = 'destination-in';
    const gx = ctx.createLinearGradient(0, 0, 128, 0);
    gx.addColorStop(0, 'rgba(0,0,0,0)');
    gx.addColorStop(0.5, 'rgba(0,0,0,1)');
    gx.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gx;
    ctx.fillRect(0, 0, 128, 256);
    return new THREE.CanvasTexture(cv);
  })();

  const beamSpecs = [
    // Sunken doorway warm afternoon shaft
    { pos: [0.0, 2.5, 2.2],   size: [4.2, 5.2], rot: [0.28, 0.0, 0.0],  baseOp: 0.16, outdoor: true },
    { pos: [-1.4, 2.6, 3.8],  size: [3.2, 5.6], rot: [0.22, 0.45, 0.0], baseOp: 0.12, outdoor: true },
    // Indoor subtle warm spotlight cones over Postcard Wall & Cafe Reading Table
    { pos: [-3.3, 1.8, -24.5], size: [2.8, 4.0], rot: [0.0, Math.PI / 2, 0.14], baseOp: 0.12, outdoor: false },
    { pos: [-3.3, 1.8, -29.5], size: [2.8, 4.0], rot: [0.0, Math.PI / 2, 0.14], baseOp: 0.12, outdoor: false },
    { pos: [-6.3, 1.5, -25.6], size: [2.6, 3.8], rot: [0.0, 0.4, 0.0],  baseOp: 0.13, outdoor: false },
  ];
  const beams = beamSpecs.map((bs) => {
    const mat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: 0xffe8c2,
      transparent: true,
      opacity: bs.baseOp,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(bs.size[0], bs.size[1]), mat);
    mesh.position.set(...bs.pos);
    mesh.rotation.set(...bs.rot);
    group.add(mesh);
    return { mesh, mat, ...bs };
  });

  // --- E. Warm Indoor Floating Dust Motes (200 tiny golden specs) ---
  const DUST_COUNT = 200;
  const dustPos = new Float32Array(DUST_COUNT * 3);
  const dustPhase = new Float32Array(DUST_COUNT);
  for (let i = 0; i < DUST_COUNT; i++) {
    dustPos[i * 3 + 0] = (Math.random() - 0.5) * 15.0;
    dustPos[i * 3 + 1] = -0.3 + Math.random() * 3.6;
    dustPos[i * 3 + 2] = -1.5 - Math.random() * 32.0;
    dustPhase[i] = Math.random() * Math.PI * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffe8b8,
    size: 0.032,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  // --- F. Rising Coffee Steam Wisps above Reading Table Mug (-6.02, 0.05, -25.87) ---
  const steamTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 64; cv.height = 64;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,250,244,0.42)');
    g.addColorStop(1, 'rgba(255,250,244,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })();
  const steamSprites = [];
  for (let i = 0; i < 8; i++) {
    const sm = new THREE.SpriteMaterial({
      map: steamTex,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(sm);
    sp.scale.set(0.14, 0.14, 1);
    group.add(sp);
    steamSprites.push({ sp, sm, t: i / 8.0 });
  }

  // --- G. Xuanwu Lake Summer Night Fireflies ("玄武湖夏夜流萤", visible at Xuanwu Lake in Dusk/Night!) ---
  const FLY_COUNT = 85;
  const flyPos = new Float32Array(FLY_COUNT * 3);
  const flySeed = new Float32Array(FLY_COUNT);
  for (let i = 0; i < FLY_COUNT; i++) {
    flyPos[i * 3 + 0] = -4.0 + Math.random() * 28.0;
    flyPos[i * 3 + 1] = 0.25 + Math.random() * 3.4;
    flyPos[i * 3 + 2] = -14.0 + Math.random() * 28.0;
    flySeed[i] = Math.random() * Math.PI * 2;
  }
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
  const flyMat = new THREE.PointsMaterial({
    color: 0xeef57c,
    size: 0.085,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflyPoints = new THREE.Points(flyGeo, flyMat);
  fireflyPoints.visible = false;
  group.add(fireflyPoints);

  function update(dt, elapsed, mood, wetAmt, storeId = 'wutaishan') {
    const isXW = storeId === 'xuanwu';
    const showFlies = isXW && (mood === 'night' || mood === 'dusk');
    fireflyPoints.visible = showFlies;
    if (showFlies) {
      flyMat.opacity = (mood === 'night' ? 0.78 : 0.38) * (0.72 + Math.sin(elapsed * 2.6) * 0.28);
      const fAttr = flyGeo.attributes.position;
      for (let i = 0; i < FLY_COUNT; i++) {
        fAttr.array[i * 3 + 0] += Math.sin(elapsed * 0.7 + flySeed[i]) * dt * 0.16;
        fAttr.array[i * 3 + 1] += Math.cos(elapsed * 1.1 + flySeed[i]) * dt * 0.10;
        fAttr.array[i * 3 + 2] += Math.sin(elapsed * 0.5 + flySeed[i] * 1.7) * dt * 0.14;
      }
      fAttr.needsUpdate = true;
    }

    // 1. Autumn leaves / lakeside petals
    const showLeaves = wetAmt < 0.5;
    leafMesh.visible = showLeaves;
    if (showLeaves) {
      leafMat.opacity = (1.0 - wetAmt * 1.8) * (isXW ? 0.62 : 0.88);
      for (let i = 0; i < LEAF_COUNT; i++) {
        const l = leafData[i];
        l.y += l.vy * dt;
        l.x += (l.vx + Math.sin(elapsed * 1.1 + l.phase) * 0.35) * dt;
        l.z += (l.vz + Math.cos(elapsed * 0.9 + l.phase) * 0.25) * dt;
        l.rx += dt * 1.2;
        l.ry += dt * 0.9;
        if (l.y < 0.2) {
          l.y = 8.5 + Math.random() * 2.5;
          l.x = isXW ? (-8.0 + Math.random() * 22.0) : ((Math.random() - 0.5) * 11.5);
          l.z = isXW ? (-8.0 + Math.random() * 22.0) : (1.0 + Math.random() * 16.5);
        }
        dummy.position.set(l.x, l.y, l.z);
        dummy.rotation.set(l.rx, l.ry, l.rz);
        dummy.scale.setScalar(l.scale);
        dummy.updateMatrix();
        leafMesh.setMatrixAt(i, dummy.matrix);
      }
      leafMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Night rain streaks & puddle ripples
    const showRain = wetAmt > 0.2;
    rainLines.visible = showRain;
    if (showRain) {
      rainMat.opacity = THREE.MathUtils.clamp((wetAmt - 0.2) * 0.55, 0, 0.42);
      const posAttr = rainGeo.attributes.position;
      for (let i = 0; i < RAIN_COUNT; i++) {
        const drop = rainVel[i] * dt;
        let y0 = posAttr.array[i * 6 + 1] - drop;
        let x0 = posAttr.array[i * 6 + 0] - drop * 0.10;
        let z0 = posAttr.array[i * 6 + 2];
        if (y0 < 0.1) {
          y0 = 11.5 + Math.random() * 4.0;
          x0 = isXW ? (-10.0 + Math.random() * 26.0) : ((Math.random() - 0.5) * 18.0);
          z0 = isXW ? (-10.0 + Math.random() * 26.0) : (0.2 + Math.random() * 20.0);
        }
        posAttr.array[i * 6 + 0] = x0;
        posAttr.array[i * 6 + 1] = y0;
        posAttr.array[i * 6 + 2] = z0;
        posAttr.array[i * 6 + 3] = x0 - 0.05;
        posAttr.array[i * 6 + 4] = y0 - 0.44;
        posAttr.array[i * 6 + 5] = z0 - 0.02;
      }
      posAttr.needsUpdate = true;
    }

    for (const r of ripples) {
      r.mesh.visible = showRain && !isXW;
      if (showRain && !isXW) {
        r.t = (r.t + dt * r.speed) % 1.0;
        const sc = 0.35 + r.t * 2.4;
        r.mesh.scale.set(sc, 1, sc);
        r.mat.opacity = Math.sin(r.t * Math.PI) * 0.32 * wetAmt;
      }
    }

    // 3. Volumetric Tyndall shafts (Wutaishan indoor/doorway shafts)
    for (const b of beams) {
      b.mesh.visible = !isXW;
      if (!isXW) {
        if (b.outdoor) {
          b.mat.opacity = mood === 'night' ? b.baseOp * 0.35 : mood === 'dusk' ? b.baseOp * 1.45 : b.baseOp;
          b.mat.color.setHex(mood === 'dusk' ? 0xffb46e : mood === 'night' ? 0x9ec0f0 : 0xfff0ce);
        } else {
          b.mat.opacity = mood === 'night' ? b.baseOp * 1.35 : b.baseOp;
        }
      }
    }

    // 4. Floating indoor dust motes
    dustPoints.visible = !isXW;
    if (!isXW) {
      const dAttr = dustGeo.attributes.position;
      for (let i = 0; i < DUST_COUNT; i++) {
        dAttr.array[i * 3 + 1] += Math.sin(elapsed * 0.6 + dustPhase[i]) * dt * 0.04;
        dAttr.array[i * 3 + 0] += Math.cos(elapsed * 0.4 + dustPhase[i]) * dt * 0.03;
      }
      dAttr.needsUpdate = true;
    }

    // 5. Rising steam above reading table coffee mug (Wutaishan cafe OR Xuanwu window table!)
    for (const st of steamSprites) {
      st.t = (st.t + dt * 0.32) % 1.0;
      const baseX = isXW ? 2.82 : -6.02;
      const baseY = isXW ? 1.22 : 0.04;
      const baseZ = isXW ? -2.54 : -25.87;
      const sx = baseX + Math.sin(elapsed * 1.6 + st.t * 5.0) * 0.028;
      const sy = baseY + st.t * 0.38;
      const sz = baseZ + Math.cos(elapsed * 1.2 + st.t * 4.0) * 0.022;
      st.sp.position.set(sx, sy, sz);
      const sc = 0.08 + st.t * 0.14;
      st.sp.scale.set(sc, sc, 1);
      st.sm.opacity = Math.sin(st.t * Math.PI) * 0.32;
    }
  }

  return { update };
}

// =========================================================================
// 2. OFFLINE PROCEDURAL WEB AUDIO SOUNDSCAPE (Rain, Breeze, Warm Chimes, SFX)
// =========================================================================
export function createSoundscape() {
  let ctx = null;
  let enabled = false;
  let masterGain = null;
  let rainGain = null;
  let rainFilter = null;
  let breezeGain = null;
  let chimeTimer = null;

  function initAudio() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0;
    masterGain.connect(ctx.destination);

    // Filtered pink-ish noise buffer (4 seconds looped)
    const bufLen = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.08) * 0.5;
    }

    // Rain channel
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buf;
    rainSrc.loop = true;
    rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.value = 1800;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0.0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(masterGain);
    rainSrc.start();

    // Soft bookstore room warmth & gentle Wutong breeze channel
    const breezeSrc = ctx.createBufferSource();
    breezeSrc.buffer = buf;
    breezeSrc.loop = true;
    const breezeFilter = ctx.createBiquadFilter();
    breezeFilter.type = 'bandpass';
    breezeFilter.frequency.value = 340;
    breezeFilter.Q.value = 0.9;
    breezeGain = ctx.createGain();
    breezeGain.gain.value = 0.14;
    breezeSrc.connect(breezeFilter);
    breezeFilter.connect(breezeGain);
    breezeGain.connect(masterGain);
    breezeSrc.start();

    // Occasional poetic pentatonic piano/chime harmonics
    const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
    chimeTimer = setInterval(() => {
      if (!enabled || !ctx || ctx.state !== 'running') return;
      if (Math.random() > 0.55) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = notes[Math.floor(Math.random() * notes.length)];
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.022, now + 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 3.3);
    }, 3400);
  }

  function toggle() {
    initAudio();
    enabled = !enabled;
    if (ctx.state === 'suspended') ctx.resume();
    masterGain.gain.setTargetAtTime(enabled ? 0.85 : 0.0, ctx.currentTime, 0.35);
    return enabled;
  }

  function updateEnv(mood, camZ) {
    if (!ctx || !enabled) return;
    const isNight = mood === 'night';
    const isIndoor = camZ < -0.5;
    rainGain.gain.setTargetAtTime(isNight ? (isIndoor ? 0.18 : 0.38) : 0.0, ctx.currentTime, 0.5);
    rainFilter.frequency.setTargetAtTime(isIndoor ? 620 : 2100, ctx.currentTime, 0.4);
    breezeGain.gain.setTargetAtTime(isIndoor ? 0.08 : 0.18, ctx.currentTime, 0.5);
  }

  function playStampSfx() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.11);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g); g.connect(masterGain);
    osc.start(now); osc.stop(now + 0.15);
  }

  function playShutterSfx() {
    if (!ctx || !enabled) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.06);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g); g.connect(masterGain);
    osc.start(now); osc.stop(now + 0.08);
  }

  return { toggle, updateEnv, playStampSfx, playShutterSfx, isEnabled: () => enabled };
}

// =========================================================================
// 3. INTERACTIVE FREE STAMP COLLECTOR PASSPORT (6 Authentic Xianfeng Red Stamps)
// =========================================================================
const STAMPS = [
  { id: 'cross',    zh: '五台山十字架', en: 'THE CROSS',      sub: '大地上的异乡者',  icon: 'cross' },
  { id: 'thinker',  zh: '罗丹·沉思者',  en: 'LE PENSEUR',     sub: '我在南京读先锋',  icon: 'thinker' },
  { id: 'stranger', zh: '大地异乡者',   en: 'STRANGER',       sub: 'WUTAISHAN',      icon: 'stranger' },
  { id: 'wutong',   zh: '金陵秋梧桐',   en: 'WUTONG LEAF',    sub: '广州路绿荫',     icon: 'wutong' },
  { id: 'addr',     zh: '广州路173号',  en: 'NO.173',         sub: '鼓楼区·南京',    icon: 'addr' },
  { id: '1996',     zh: '先锋·1996',    en: 'EST. 1996',      sub: '五台山总店纪念', icon: '1996' },
  { id: 'xuanwu',   zh: '玄武湖绿书屋', en: 'XUANWU LAKE',    sub: '梁洲框景绿窗',   icon: 'xuanwu' },
  { id: 'duck',     zh: '金陵桂花鸭',   en: 'OSMANTHUS DUCK', sub: '玄武湖分店限定', icon: 'duck' },
  { id: 'lotus',    zh: '玄武夏荷印',   en: 'LAKE LOTUS',     sub: '山水城林·南京',  icon: 'lotus' },
];

export function initStampPassport(soundscape) {
  const modal = document.getElementById('stamp-modal');
  const grid = document.getElementById('stamp-grid');
  const countEl = document.getElementById('stamp-progress');
  const btnOpen = document.getElementById('btn-stamps');
  const btnClose = document.getElementById('stamp-close');
  const btnExport = document.getElementById('stamp-export');
  if (!modal || !grid) return { open: () => {} };

  let collected = new Set(JSON.parse(localStorage.getItem('xianfeng_stamps_v8') || '[]'));

  function drawStampArt(canvas, st, isPressed) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#f8f2e4';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(130,115,92,0.32)';
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.setLineDash([]);

    if (!isPressed) {
      ctx.fillStyle = 'rgba(120,108,90,0.45)';
      ctx.font = '600 18px "STSong", serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.zh, w / 2, h / 2 - 4);
      ctx.font = '12px sans-serif';
      ctx.fillText('点击加盖朱砂纪念章', w / 2, h / 2 + 24);
      return;
    }

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate((st.id.charCodeAt(0) % 7 - 3) * 0.035);
    const red = '#b82e2a';
    ctx.strokeStyle = red;
    ctx.fillStyle = red;

    // Outer double seal ring
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 76, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, 69, 0, Math.PI * 2); ctx.stroke();

    // Central emblem vector
    ctx.lineWidth = 3;
    if (st.icon === 'cross') {
      ctx.fillRect(-5, -42, 10, 56);
      ctx.fillRect(-24, -26, 48, 9);
    } else if (st.icon === 'wutong') {
      ctx.beginPath();
      ctx.moveTo(0, -38); ctx.lineTo(10, -18); ctx.lineTo(28, -20); ctx.lineTo(14, -4);
      ctx.lineTo(22, 14); ctx.lineTo(4, 6); ctx.lineTo(0, 22);
      ctx.lineTo(-4, 6); ctx.lineTo(-22, 14); ctx.lineTo(-14, -4);
      ctx.lineTo(-28, -20); ctx.lineTo(-10, -18); ctx.closePath();
      ctx.stroke();
    } else if (st.icon === '1996') {
      ctx.font = '700 32px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('1996', 0, -4);
    } else if (st.icon === 'addr') {
      ctx.strokeRect(-36, -34, 72, 34);
      ctx.font = '700 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('NO.173', 0, -10);
    } else if (st.icon === 'thinker') {
      ctx.beginPath(); ctx.arc(0, -28, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-16, 12); ctx.quadraticCurveTo(-8, -12, 10, -8); ctx.lineTo(16, 12); ctx.stroke();
    } else if (st.icon === 'xuanwu') {
      ctx.strokeRect(-26, -24, 52, 30);
      ctx.beginPath(); ctx.moveTo(-34, -24); ctx.quadraticCurveTo(0, -50, 34, -24); ctx.stroke();
    } else if (st.icon === 'duck') {
      ctx.beginPath(); ctx.arc(0, -28, 10, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -4, 24, 0, Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-24, -4); ctx.lineTo(24, -4); ctx.stroke();
    } else if (st.icon === 'lotus') {
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath(); ctx.ellipse(k * 9, -18 + Math.abs(k) * 4, 8, 20, k * 0.32, 0, Math.PI * 2); ctx.stroke();
      }
    } else {
      // Open book symbol
      ctx.beginPath();
      ctx.moveTo(0, -22); ctx.quadraticCurveTo(-20, -30, -34, -20); ctx.lineTo(-34, 8); ctx.quadraticCurveTo(-18, 0, 0, 8);
      ctx.quadraticCurveTo(18, 0, 34, 8); ctx.lineTo(34, -20); ctx.quadraticCurveTo(20, -30, 0, -22);
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.font = '700 18px "STSong", serif';
    ctx.fillText(st.zh, 0, 36);
    ctx.font = '600 11px Georgia, serif';
    ctx.fillText(st.en, 0, 53);
    ctx.restore();
  }

  function render() {
    grid.innerHTML = '';
    countEl.textContent = `已收集 ${collected.size} / ${STAMPS.length} 枚双店纪念章`;
    for (const st of STAMPS) {
      const pressed = collected.has(st.id);
      const item = document.createElement('button');
      item.className = 'stamp-slot' + (pressed ? ' pressed' : '');
      const cv = document.createElement('canvas');
      cv.width = 210; cv.height = 210;
      drawStampArt(cv, st, pressed);
      const cap = document.createElement('div');
      cap.className = 'stamp-cap';
      cap.textContent = `${st.zh} · ${st.sub}`;
      item.appendChild(cv);
      item.appendChild(cap);
      item.addEventListener('click', () => {
        if (!collected.has(st.id)) {
          collected.add(st.id);
          localStorage.setItem('xianfeng_stamps_v8', JSON.stringify([...collected]));
          soundscape.playStampSfx();
          item.classList.add('stamp-thump');
          drawStampArt(cv, st, true);
          item.classList.add('pressed');
          countEl.textContent = `已收集 ${collected.size} / ${STAMPS.length} 枚双店纪念章`;
        }
      });
      grid.appendChild(item);
    }
  }

  function exportCard() {
    const cv = document.createElement('canvas');
    cv.width = 1080; cv.height = 820;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#f4ede0';
    ctx.fillRect(0, 0, 1080, 820);
    ctx.strokeStyle = '#383028';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 1032, 772);
    ctx.fillStyle = '#241e18';
    ctx.font = '700 38px "STSong", serif';
    ctx.textAlign = 'center';
    ctx.fillText('南 京 先 锋 书 店 · 五 台 山 总 店 集 章 册', 540, 88);
    ctx.fillStyle = '#8a6f48';
    ctx.font = '18px Georgia, serif';
    ctx.fillText('LIBRAIRIE AVANT-GARDE · GUANGZHOU RD NO.173 · NANJING', 540, 124);

    STAMPS.forEach((st, i) => {
      const c = i % 3, r = Math.floor(i / 3);
      const sub = document.createElement('canvas');
      sub.width = 240; sub.height = 240;
      drawStampArt(sub, st, collected.has(st.id));
      ctx.drawImage(sub, 95 + c * 325, 175 + r * 295);
    });
    const a = document.createElement('a');
    a.download = `南京先锋书店五台山集章册_${collected.size}枚.png`;
    a.href = cv.toDataURL('image/png');
    a.click();
  }

  function open() {
    render();
    modal.classList.remove('hidden');
  }

  btnOpen?.addEventListener('click', open);
  btnClose?.addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });
  btnExport?.addEventListener('click', exportCard);

  return { open };
}

// =========================================================================
// 4. INTERACTIVE "WRITE YOUR OWN POSTCARD & PIN TO WALL" COMPOSER
// =========================================================================
export function initWritePostcard(loadAtlasImages, onPinNewPostcard, soundscape) {
  const modal = document.getElementById('write-pc-modal');
  const btnOpen = document.getElementById('btn-write-pc');
  const btnClose = document.getElementById('write-pc-close');
  const preview = document.getElementById('write-pc-canvas');
  const tplSelect = document.getElementById('write-pc-tpl');
  const msgInput = document.getElementById('write-pc-msg');
  const sigInput = document.getElementById('write-pc-sig');
  const inkSelect = document.getElementById('write-pc-ink');
  const btnPin = document.getElementById('write-pc-pin');
  const btnDl = document.getElementById('write-pc-dl');
  if (!modal || !preview) return { open: () => {} };

  // 12 crisp Nanjing photo slots inside pc_atlas_0..2 (every slot where gIdx % 4 === 3!)
  const PHOTO_TEMPLATES = [
    { label: '陵园路 · 梧桐秋色', idx: 3 },
    { label: '玄武湖 · 紫峰日落', idx: 7 },
    { label: '鸡鸣寺 · 春日樱花', idx: 11 },
    { label: '夫子庙 · 夜泊秦淮', idx: 15 },
    { label: '老门东 · 凌霄古巷', idx: 19 },
    { label: '明城墙 · 紫金苍翠', idx: 23 },
    { label: '美龄宫 · 翡翠项链', idx: 27 },
    { label: '中山陵 · 博爱云阶', idx: 31 },
    { label: '石象路 · 神道秋色', idx: 35 },
    { label: '颐和路 · 公馆黄墙', idx: 39 },
    { label: '长江大桥 · 金陵落日', idx: 43 },
    { label: '南京博物院 · 蓝调', idx: 55 },
  ];

  PHOTO_TEMPLATES.forEach((t, i) => {
    const opt = document.createElement('option');
    opt.value = String(t.idx);
    opt.textContent = t.label;
    if (i === 0) opt.selected = true;
    tplSelect.appendChild(opt);
  });

  let cachedAtlases = null;

  function drawPreview() {
    const ctx = preview.getContext('2d');
    const W = preview.width, H = preview.height;
    ctx.fillStyle = '#f6f1e6';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#c8baa0';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, W - 20, H - 20);

    // Left half: Selected real Nanjing photograph cropped cleanly from atlas!
    if (cachedAtlases) {
      const gIdx = Number(tplSelect.value) || 3;
      const aIdx = Math.floor(gIdx / 36);
      const slot = gIdx % 36;
      const col = slot % 6, row = Math.floor(slot / 6);
      // Crop the upper photo area of the 512x360 postcard tile (x+20, y+18, 472x252)
      ctx.drawImage(cachedAtlases[aIdx], col * 512 + 20, row * 360 + 18, 472, 252, 28, 28, 470, 500);
      ctx.strokeStyle = 'rgba(182,152,102,0.75)';
      ctx.lineWidth = 3;
      ctx.strokeRect(28, 28, 470, 500);
    }

    // Center divider & caption
    ctx.fillStyle = '#3b332a';
    ctx.font = '600 24px "STSong", serif';
    ctx.fillText('南 京 先 锋 书 店 · 五 台 山 总 店', 30, 574);
    ctx.fillStyle = '#8b7352';
    ctx.font = '15px Georgia, serif';
    ctx.fillText('LIBRAIRIE AVANT-GARDE · POSTCARD WALL', 30, 604);

    // Right half: Vintage postcard writing lines + Nanjing red postmark
    ctx.strokeStyle = 'rgba(150,136,114,0.45)';
    ctx.lineWidth = 1.5;
    for (let y = 175; y <= 465; y += 58) {
      ctx.beginPath(); ctx.moveTo(540, y); ctx.lineTo(924, y); ctx.stroke();
    }

    // Stamp box + red circular postmark top-right
    ctx.strokeStyle = '#b53a36';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(838, 34, 82, 98);
    ctx.fillStyle = '#b53a36';
    ctx.font = '600 18px "STSong", serif';
    ctx.textAlign = 'center';
    ctx.fillText('金陵', 879, 76);
    ctx.fillText('邮资', 879, 102);

    ctx.beginPath(); ctx.arc(802, 104, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '600 13px "STSong", serif';
    ctx.fillText('南京五台山', 802, 98);
    const today = new Date().toISOString().slice(0, 10);
    ctx.font = '11px Georgia, serif';
    ctx.fillText(today, 802, 118);

    // User handwritten message
    ctx.textAlign = 'left';
    ctx.fillStyle = inkSelect.value || '#1f3552';
    ctx.font = '28px "STKaiti", "KaiTi", "STSong", serif';
    const raw = (msgInput.value || '在南京五台山先锋书店，写给远方的你：愿我们永远做大地上的异乡者，眼里有光，心中有诗。').trim();
    const maxCharsPerLine = 13;
    const lines = [];
    for (const para of raw.split('\n')) {
      for (let i = 0; i < para.length; i += maxCharsPerLine) {
        lines.push(para.slice(i, i + maxCharsPerLine));
      }
    }
    lines.slice(0, 6).forEach((ln, idx) => {
      ctx.fillText(ln, 544, 166 + idx * 58);
    });

    const sig = (sigInput.value || '—— 旅人 · 南京五台山').trim();
    ctx.textAlign = 'right';
    ctx.font = '24px "STKaiti", "KaiTi", "STSong", serif';
    ctx.fillText(sig, 920, 560);
    ctx.textAlign = 'left';
  }

  function open() {
    modal.classList.remove('hidden');
    loadAtlasImages().then((imgs) => {
      cachedAtlases = imgs;
      drawPreview();
    });
  }

  [tplSelect, msgInput, sigInput, inkSelect].forEach((el) => el?.addEventListener('input', drawPreview));
  btnOpen?.addEventListener('click', open);
  btnClose?.addEventListener('click', () => modal.classList.add('hidden'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });

  btnPin?.addEventListener('click', () => {
    drawPreview();
    const dataUrl = preview.toDataURL('image/jpeg', 0.88);
    const saved = JSON.parse(localStorage.getItem('xianfeng_user_postcards_v8') || '[]');
    saved.unshift({
      dataUrl,
      sig: sigInput.value.trim() || '我的金陵明信片',
      date: new Date().toISOString().slice(0, 10),
    });
    localStorage.setItem('xianfeng_user_postcards_v8', JSON.stringify(saved.slice(0, 24)));
    soundscape.playStampSfx();
    modal.classList.add('hidden');
    onPinNewPostcard?.();
  });

  btnDl?.addEventListener('click', () => {
    drawPreview();
    const a = document.createElement('a');
    a.download = `南京先锋书店明信片_${Date.now()}.png`;
    a.href = preview.toDataURL('image/png');
    a.click();
  });

  return { open };
}

// =========================================================================
// 5. ONE-CLICK 4K LEICA FILM STILL PHOTO CAPTURE
// =========================================================================
export function captureFilmPhoto(renderer, composer, wpName, moodKey, soundscape, storeName = '五台山总店') {
  composer.render();
  const srcCanvas = renderer.domElement;
  const sw = srcCanvas.width, sh = srcCanvas.height;
  const padX = Math.round(sw * 0.035);
  const padTop = Math.round(sh * 0.04);
  const padBot = Math.round(sh * 0.11);

  const out = document.createElement('canvas');
  out.width = sw + padX * 2;
  out.height = sh + padTop + padBot;
  const ctx = out.getContext('2d');

  // Deep matte museum film border
  ctx.fillStyle = '#141311';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(srcCanvas, padX, padTop, sw, sh);
  ctx.strokeStyle = 'rgba(220, 198, 158, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(padX, padTop, sw, sh);

  // Leica editorial film caption strip at bottom
  const moodZh = moodKey === 'night' ? '雨后夜景' : moodKey === 'dusk' ? '金陵黄昏' : '晴日午后';
  const yBase = padTop + sh + Math.round(padBot * 0.56);
  ctx.fillStyle = '#f2eadc';
  ctx.font = `600 ${Math.max(18, Math.round(out.width * 0.017))}px "STSong", serif`;
  ctx.fillText(`南京先锋书店 · ${storeName}  |  ${wpName}`, padX, yBase);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#d9a452';
  ctx.font = `${Math.max(13, Math.round(out.width * 0.011))}px Georgia, serif`;
  const locEn = storeName.includes('玄武湖') ? 'XUANWU LAKE BRANCH' : 'GUANGZHOU RD 173';
  ctx.fillText(`LIBRAIRIE AVANT-GARDE  ·  ${moodZh}  ·  ${locEn}`, out.width - padX, yBase);

  soundscape?.playShutterSfx();

  // Brief shutter flash feedback
  const flash = document.getElementById('shutter-flash');
  if (flash) {
    flash.classList.add('active');
    setTimeout(() => flash.classList.remove('active'), 240);
  }

  const a = document.createElement('a');
  a.download = `南京先锋书店五台山_${wpName}_${moodZh}.png`;
  a.href = out.toDataURL('image/png');
  a.click();
}
