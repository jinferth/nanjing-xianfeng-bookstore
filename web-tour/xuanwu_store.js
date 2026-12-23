import * as THREE from 'three';

const EYE_H = 1.62;

// Exact floor elevation for Expanded 3-Zone Xuanwu Lake Branch + V11 Stone Arch Bridge & East Islet
// (Three.js Y-up, Z = -BlenderY)
export function getXuanwuFloorY(x, z) {
  // Classical Jiangnan Stone Arch Bridge (X in [8.55, 27.45], Z in [-18.3, -14.7])
  if (x >= 8.55 && x <= 27.45 && z > -18.3 && z < -14.7) {
    const t = THREE.MathUtils.clamp((x - 8.60) / 18.80, 0, 1);
    return 0.05 + 2.65 * Math.pow(Math.sin(Math.PI * t), 1.18);
  }
  // East Lake Islet & Hexagonal Pavilion (X > 26.8, centered at (39.5, -16.8))
  if (x > 26.8) {
    const dPav = Math.hypot(x - 36.8, z + 16.5);
    if (dPav < 3.1) return 1.24;
    return 0.68;
  }
  // Inside Expanded 3-Zone Pavilion: West Checkout Wing + Main East Hall (X in [-10.75, 4.55], Z in [-5.35, 2.25])
  if (x > -10.75 && x < 4.55 && z < 2.25 && z > -5.35) return 0.33;
  // Front entry granite steps
  if (x > -5.15 && x < 5.15 && z >= 2.25 && z < 3.65) return 0.16;
  // Cantilevered lakeside cedar timber viewing deck (X in [7.4, 11.8], Z in [2.8, 10.8])
  if (x > 7.4 && x < 11.8 && z > 2.8 && z < 10.8) return 0.085;
  return 0.0;
}

export function clampXuanwuPos(pos) {
  const onIslet  = pos.x > 26.8;
  const onBridge = !onIslet && pos.x > 8.35 && pos.z > -18.0 && pos.z < -15.0;
  const onDeck   = pos.x > 7.35 && pos.x < 11.75 && pos.z > 2.85 && pos.z < 10.65;

  if (onIslet) {
    // Keep smoothly inside East Lake Islet circular seawall (center (39.5, -16.8), radius 11.8)
    const dx = pos.x - 39.5;
    const dz = pos.z + 16.8;
    const dist = Math.hypot(dx, dz);
    if (dist > 11.6) {
      const s = 11.6 / dist;
      pos.x = 39.5 + dx * s;
      pos.z = -16.8 + dz * s;
    }
  } else if (onBridge) {
    pos.x = THREE.MathUtils.clamp(pos.x, 8.35, 27.6);
    pos.z = THREE.MathUtils.clamp(pos.z, -17.75, -15.25);
  } else if (onDeck) {
    pos.x = THREE.MathUtils.clamp(pos.x, 7.35, 11.42);
    pos.z = THREE.MathUtils.clamp(pos.z, 2.95, 10.50);
  } else {
    // Strictly inside trimmed granite lakeside & north seawalls (ZERO walking into water!)
    pos.x = THREE.MathUtils.clamp(pos.x, -10.35, 8.20);
    pos.z = THREE.MathUtils.clamp(pos.z, -21.85, 17.50);
  }

  // Prevent clipping through bookstore solid outer walls (allow entering cleanly via open front glass doors X in [0.65, 3.60]!)
  const inBoxX = pos.x > -11.0 && pos.x < 4.78;
  const inBoxZ = pos.z > -5.58 && pos.z < 2.38;
  if (inBoxX && inBoxZ) {
    // Inside footprint: keep inside interior margins unless stepping right through front doorway
    if (pos.z > 1.98 && (pos.x < 0.72 || pos.x > 3.55)) {
      pos.z = pos.z > 2.18 ? 2.42 : 1.95;
    }
    if (pos.z < -5.18) pos.z = -5.18;
    if (pos.x > 4.35)  pos.x = 4.35;
    if (pos.x < -10.35) pos.x = -10.35;
  }

  // Keep clear of central indoor merch island (-0.25, -1.35)
  if (Math.abs(pos.x + 0.25) < 1.32 && Math.abs(pos.z + 1.35) < 0.80) {
    pos.z = pos.z >= -1.35 ? -0.52 : -2.18;
  }
  // Keep clear of West Wing tote-bag pillar (-5.95, -1.45)
  if (Math.abs(pos.x + 5.95) < 0.72 && Math.abs(pos.z + 1.45) < 0.72) {
    pos.x = pos.x >= -5.95 ? -5.22 : -6.68;
  }
  pos.y = getXuanwuFloorY(pos.x, pos.z) + EYE_H;
}

export const XUANWU_WAYPOINTS = [
  {
    id: 'xw_front',
    name: '玄武湖绿植书屋正门',
    short: '绿植书屋',
    pos: new THREE.Vector3(-2.75, EYE_H, 15.8),
    look: new THREE.Vector3(-1.35, 2.28, 2.0),
    floorPos: new THREE.Vector3(-2.75, 0.04, 15.8),
  },
  {
    id: 'xw_duck_east',
    name: '桂花鸭与东墙手绘壁画',
    short: '桂花鸭彩绘',
    pos: new THREE.Vector3(6.8, EYE_H, 5.4),
    look: new THREE.Vector3(2.8, 1.85, -1.2),
    floorPos: new THREE.Vector3(6.8, 0.04, 5.4),
  },
  {
    id: 'xw_checkout',
    name: '竖格栅收银厅与帆布袋柱',
    short: '收银与帆布袋',
    pos: new THREE.Vector3(-7.05, 0.33 + 1.50, 1.88),
    look: new THREE.Vector3(-7.05, 1.82, -3.55),
    floorPos: new THREE.Vector3(-7.05, 0.36, 1.88),
  },
  {
    id: 'xw_heritage',
    name: '金陵非遗文创专柜墙',
    short: '非遗文创墙',
    pos: new THREE.Vector3(1.15, 0.33 + 1.50, -2.55),
    look: new THREE.Vector3(4.32, 1.92, -2.55),
    floorPos: new THREE.Vector3(1.15, 0.36, -2.55),
  },
  {
    id: 'xw_window',
    name: '室内框景落地绿窗',
    short: '框景绿窗',
    pos: new THREE.Vector3(0.0, 0.33 + 1.48, -0.55),
    look: new THREE.Vector3(0.0, 1.95, -7.2),
    floorPos: new THREE.Vector3(0.0, 0.36, -0.55),
  },
  {
    id: 'xw_books_island',
    name: '满排书海与盲盒文创岛',
    short: '书海盲盒岛',
    pos: new THREE.Vector3(-2.35, 0.33 + 1.50, 0.65),
    look: new THREE.Vector3(0.15, 1.25, -1.75),
    floorPos: new THREE.Vector3(-2.35, 0.36, 0.65),
  },
  {
    id: 'xw_deck_cat',
    name: '亲水木栈道·荷塘与橘猫',
    short: '栈道与橘猫',
    pos: new THREE.Vector3(9.45, 0.085 + 1.42, 8.95),
    look: new THREE.Vector3(7.15, 0.62, 5.55),
    floorPos: new THREE.Vector3(9.45, 0.12, 8.95),
  },
  {
    id: 'xw_panorama',
    name: '汉白玉石拱桥·鸡鸣寺与玄武湖全景',
    short: '石拱桥全景',
    pos: new THREE.Vector3(17.8, 2.70 + 1.56, -16.5),
    look: new THREE.Vector3(24.0, 12.5, -92.0),
    floorPos: new THREE.Vector3(17.8, 2.74, -16.5),
  },
];

export const XUANWU_TOUR_SCRIPT = [
  { wp: 0, title: '玄武湖梁洲 · 绿植玻璃书屋', line: '整座白色极简书屋隐于镂空青翠藤蔓丘陵之下，「先鋒書店」四字浮于绿荫之上', hold: 4.5 },
  { wp: 1, title: '东侧手绘玄武湖壁画与桂花鸭', line: '阳光斜照在暖白外墙与手绘玄武湖水彩壁画上，门口憨态可掬的桂花鸭碗迎接游人', hold: 4.2 },
  { wp: 2, title: '竖格栅发光收银厅与帆布袋柱', line: '步入西翼主厅，黑洞洞板挂满先锋帆布袋与手写「新书推荐」，背后是温暖的格栅收银台', hold: 4.8 },
  { wp: 3, title: '金陵非遗文创专柜墙', line: '灯带柔光照亮「事柿如意」挂袋、金陵梧桐叶挂架、布艺萌兔与团扇，浓缩江南匠心', hold: 4.8 },
  { wp: 4, title: '标志性框景落地绿窗', line: '精准满排的白桦木书海环抱无框落地玻璃，将窗外玄武湖葱郁绿意裁成流动油画', hold: 5.0 },
  { wp: 5, title: '满排书海与牛皮纸盲盒岛', line: '每一层书架严丝合缝码满文学经典与立式名著，中岛陈列着牛皮纸丝带盲盒与南京摄影', hold: 4.5 },
  { wp: 6, title: '亲水木栈道 · 盛夏荷塘与橘猫', line: '走出书屋踏上临湖红雪松木栈道，橘猫在长椅暖垫上打盹，岸边粉荷与乌篷画舫相映', hold: 4.8 },
  { wp: 7, title: '汉白玉石拱桥 · 古鸡鸣寺、台城明城墙与紫峰天际线', line: '登上雕花汉白玉石拱桥远眺翠洲亭与玄武湖碧波，对岸台城明城墙、鸡笼山古鸡鸣寺药师佛塔与紫峰大厦尽收眼底', hold: 5.5 },
];

export function makeXuanwuStories(flyToWaypoint, setZoomOut, openStampPassport) {
  return [
    {
      id: 'xw_story_facade',
      label: '绿植屋顶 · 先鋒書店',
      pos: new THREE.Vector3(2.6, 6.45, 2.5),
      showFn: (cam, zOut) => zOut > 0.35 || cam.position.z > 2.5,
      tag: '梁洲诗意建筑 · GREEN PAVILION',
      title: '隐于常青藤丘陵下的先锋书屋',
      body: '玄武湖分店坐落于梁洲浓荫深处，极简白色方盒上方覆满层叠常青藤叶，标志性的白色立体“先鋒書店”悬浮于翠绿坡顶，透明木框玻璃门推开便是三区贯通的诗意书海。',
      cta: '拉升看玄武湖全景剖面',
      action: () => setZoomOut(1.0),
    },
    {
      id: 'xw_story_checkout',
      label: '收银厅与帆布袋柱',
      pos: new THREE.Vector3(-5.95, 2.25, -1.45),
      showFn: (cam, zOut) => zOut > 0.45 || (cam.position.x < -3.0 && cam.position.z < 3.0),
      tag: '1:1 实景复刻 · CHECKOUT HALL',
      title: '竖格栅发光收银台与先锋帆布袋挂板',
      body: '西翼主厅完整复刻了亮面浅米瓷砖、竖格栅发光收银台、黑白框装「LIBRAIRIE AVANT-GARDE 先鋒書店」墙标与顶棚绕梁书架；中柱挂满深蓝/桂花鸭/红格帆布袋并贴有手写「新书推荐」。',
      cta: '打开双店纪念集章册',
      action: () => openStampPassport(),
    },
    {
      id: 'xw_story_heritage',
      label: '金陵非遗文创墙',
      pos: new THREE.Vector3(4.15, 2.35, -2.55),
      showFn: (cam, zOut) => zOut > 0.45 || (cam.position.x > -4.0 && cam.position.x < 4.5 && cam.position.z < 2.2),
      tag: '江南匠心 · HERITAGE CRAFTS',
      title: '事柿如意 · 梧桐叶挂架与手工布艺',
      body: '东侧通顶白桦木发光专柜陈列着南京非遗文创：「事柿如意」流苏礼袋、金陵梧桐叶挂架、青铜辟邪摆件、手工布艺萌兔、蓝染玩偶与团扇竹篮，极具玄武湖分店独有气质。',
      cta: '走到非遗文创墙前细看',
      action: () => flyToWaypoint(3),
    },
    {
      id: 'xw_story_window',
      label: '标志性框景绿窗',
      pos: new THREE.Vector3(0.0, 3.15, -5.2),
      showFn: (cam, zOut) => zOut > 0.45 || (Math.abs(cam.position.x) < 5.5 && cam.position.z < 2.5),
      tag: '最美书店之窗 · FRAMED NATURE',
      title: '把玄武湖四季装进画框的落地窗',
      body: '步入书屋正中，零失真满排的白桦木通顶书架配以暖色灯带，正前方无框方形落地玻璃将窗外白漆树干与草坪绿意装裱成一幅呼吸着的自然画卷。',
      cta: '走到框景窗前细看',
      action: () => flyToWaypoint(4),
    },
    {
      id: 'xw_story_lake',
      label: '亲水木栈道与玄武湖全景',
      pos: new THREE.Vector3(13.5, 1.2, -3.5),
      showFn: (cam, zOut) => zOut > 0.35 || cam.position.x > 4.5,
      tag: '山水城林 · XUANWU LAKE',
      title: '临湖亲水木栈道 · 荷塘与明城墙紫峰',
      body: '踏上临湖红雪松木栈道观景台，身旁是打盹的玄武湖橘猫，眼前则是盛夏粉荷、泊岸乌篷船、石拱桥、古鸡鸣寺药师佛塔、明城墙、紫峰大厦与紫金山的全景画卷。',
      cta: '站上亲水观景台远眺',
      action: () => flyToWaypoint(7),
    },
  ];
}

// Procedural PBR Canvas textures specifically for Xuanwu Lake Branch!
function makeCanvasTex(size, drawFn, repX, repY, isColor = true) {
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  drawFn(cv.getContext('2d'), size);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function createXuanwuTextures() {
  const turfPaver = makeCanvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#3b6629';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 22) {
      let x = (y % 44 === 0) ? 0 : -45;
      while (x < s) {
        const w = 80 + Math.floor(Math.random() * 68);
        const shade = 204 + Math.floor(Math.random() * 22);
        ctx.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
        ctx.fillRect(x, y + 3, w - 5, 14);
        x += w + 4;
      }
    }
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = 'rgba(42,84,26,0.22)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 3, 3);
    }
  }, 9, 9, true);

  const lawn = makeCanvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#3c722c';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 6500; i++) {
      const g = 88 + Math.floor(Math.random() * 58);
      ctx.fillStyle = `rgba(${Math.floor(g * 0.56)},${g},${Math.floor(g * 0.34)},0.45)`;
      ctx.fillRect(Math.random() * s, Math.random() * s, 2, 7);
    }
  }, 12, 12, true);

  // Glossy 600x600mm pale cream ceramic floor tile grid (matching media_1797931023539!)
  const floorTile600 = makeCanvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#ebe6dc';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = 'rgba(218,212,202,0.18)';
      ctx.beginPath();
      ctx.arc(Math.random() * s, Math.random() * s, 12 + Math.random() * 44, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(154,148,138,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1, 1, s - 2, s - 2);
    ctx.beginPath();
    ctx.moveTo(s / 2, 0); ctx.lineTo(s / 2, s);
    ctx.moveTo(0, s / 2); ctx.lineTo(s, s / 2);
    ctx.stroke();
  }, 6, 6, true);

  const waterBump = makeCanvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      for (let x = 0; x < s; x += 8) {
        const w = Math.sin(x * 0.049 + Math.sin(y * 0.098) * 1.4) * 0.5 + Math.cos(y * 0.12) * 0.5;
        const v = Math.floor(128 + w * 46);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, y, 8, 4);
      }
    }
  }, 36, 36, false);

  const mingBrick = makeCanvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#6c6860';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 24) {
      const off = (y % 48 === 0) ? 0 : 32;
      for (let x = -32; x < s; x += 64) {
        const v = 86 + Math.floor(Math.random() * 34);
        ctx.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
        ctx.fillRect(x + off + 2, y + 2, 60, 20);
      }
    }
  }, 18, 4, true);

  return { turfPaver, lawn, floorTile600, waterBump, mingBrick };
}

export function styleXuanwuScene(root, helpers) {
  const { applyWorldBoxUVs, TEX_BIRCH, TEX_CONCRETE, TEX_CONCRETE_BUMP, TEX_BARK } = helpers;
  const xwTex = createXuanwuTextures();
  const cutawayMeshes = [];
  const emissiveGroups = {
    signWhite: [],
    globeBulb: [],
    sconce: [],
    tableLamp: [],
    halo: [],
    bgWindow: [],
    streetLamp: [],
    archGold: [],
    archSkyline: [],
  };
  let lakeWaterMat = null;
  let lakeCatObj = null;

  const XW_PALETTE = {
    M_CreamStucco:       { color: 0xf0ece3, rough: 0.78, metal: 0.02, bump: TEX_CONCRETE_BUMP, bumpScale: 0.008 },
    M_WhiteMonolith:     { color: 0xf4f1ea, rough: 0.72, metal: 0.02 },
    M_MatteBlackTxt:     { color: 0x16171a, rough: 0.42, metal: 0.22 },
    M_WhiteRoofSign:     { color: 0xffffff, rough: 0.25, metal: 0.08 },
    M_StripedTurfPaver:  { color: 0xffffff, rough: 0.84, metal: 0.02, map: xwTex.turfPaver, bump: TEX_CONCRETE_BUMP, bumpScale: 0.015 },
    M_ParkEmeraldLawn:   { color: 0xffffff, rough: 0.90, metal: 0.00, map: xwTex.lawn },
    M_ParkGreyPath:      { color: 0xbcb8ae, rough: 0.80, metal: 0.02, map: TEX_CONCRETE, bump: TEX_CONCRETE_BUMP, bumpScale: 0.014 },
    M_PaleFloorTile:     { color: 0xffffff, rough: 0.24, metal: 0.06, map: xwTex.floorTile600 },
    M_LightOakShelf:     { color: 0xffffff, rough: 0.48, metal: 0.04, map: TEX_BIRCH },
    M_XW_V9_WarmBirch:   { color: 0xf4e4cc, rough: 0.46, metal: 0.04, map: TEX_BIRCH },
    M_XW_V9_CedarDeck:   { color: 0xa6744c, rough: 0.62, metal: 0.02, map: TEX_BIRCH },
    M_TaihuRock:         { color: 0x8b8a84, rough: 0.86, metal: 0.04, bump: TEX_CONCRETE_BUMP, bumpScale: 0.032 },
    M_LakeStone:         { color: 0x938f86, rough: 0.82, metal: 0.04, map: TEX_CONCRETE },
    M_RealMingWall:      { color: 0xffffff, rough: 0.86, metal: 0.02, map: xwTex.mingBrick },
    M_ForestedZijinshan: { color: 0x2d4a34, rough: 0.92, metal: 0.00 },
    M_TreeBarkDark:      { color: 0xffffff, rough: 0.88, metal: 0.02, map: TEX_BARK },
    M_WhitewashTrunk:    { color: 0xe6e4de, rough: 0.86, metal: 0.00 },
    M_LotusLeaf:         { color: 0x27622b, rough: 0.56, metal: 0.02 },
    M_LotusBlossom:      { color: 0xf498ae, rough: 0.44, metal: 0.02 },
    M_YellowBoard:       { color: 0xecc136, rough: 0.44, metal: 0.04 },
    M_JimingWallYellow:  { color: 0xdca43e, rough: 0.72, metal: 0.02 },
    M_JimingRoofDark:    { color: 0x2c3038, rough: 0.64, metal: 0.14 },
    M_NanjingSkylineGlass:{ color: 0x5c7c9c, rough: 0.22, metal: 0.68 },
    M_LakeBoatWood:      { color: 0x583b24, rough: 0.66, metal: 0.04 },
    M_ParkCastIron:      { color: 0x1c1f24, rough: 0.40, metal: 0.74 },
  };

  const seen = new Set();
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const nm = obj.name || '';
    const isCutaway =
      nm.startsWith('BStore_Roof_Slab') ||
      nm.startsWith('Ivy_Mountain_Core') ||
      nm.startsWith('BStore_Front_Parapet');

    if (nm.includes('Xuanwu_V9_LakeCat')) lakeCatObj = obj;

    if (nm.includes('BStore_') || nm.includes('ParkLamp') || nm.includes('Trunk') || nm.includes('Rock') || nm.includes('Duck') || nm.includes('Bridge')) {
      obj.castShadow = true;
    }
    if (nm.includes('Plaza') || nm.includes('Lawn') || nm.includes('Walkway') || nm.includes('Floor') || nm.includes('Terrace') || nm.includes('Step') || nm.includes('Wall') || nm.includes('TimberDeck') || nm.includes('Shoreline') || nm.includes('StoneArchBridge') || nm.includes('EastIslet')) {
      obj.receiveShadow = true;
    }

    if (nm.startsWith('BStore_DoorFrame_')) {
      obj.material = new THREE.MeshStandardMaterial({
        color: 0xdff0f8,
        transparent: true,
        opacity: 0.14,
        roughness: 0.05,
        metalness: 0.12,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(obj.geometry, 25),
        new THREE.LineBasicMaterial({ color: 0xb99668 })
      );
      obj.add(edges);
      return;
    }
    if (nm.includes('DoorGlass') || nm.includes('Win_Glass') || nm.includes('Window_Glass')) {
      obj.material = new THREE.MeshStandardMaterial({
        color: 0xdff0f8,
        transparent: true,
        opacity: 0.14,
        roughness: 0.05,
        metalness: 0.15,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      return;
    }

    if (isCutaway) {
      const orig = Array.isArray(obj.material) ? obj.material : [obj.material];
      const cloned = orig.map((m) => {
        const cm = m.clone();
        cm.side = THREE.DoubleSide;
        return cm;
      });
      obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
      cutawayMeshes.push({ mesh: obj, mats: cloned });
    }

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    let wantUV = false;
    for (const m of mats) {
      if (['M_StripedTurfPaver','M_ParkEmeraldLawn','M_ParkGreyPath','M_PaleFloorTile','M_RealMingWall','M_TreeBarkDark','M_XuanwuLakeWater'].includes(m?.name)) {
        wantUV = true;
      }
    }
    if (wantUV && (!obj.geometry.attributes.uv || nm.includes('Plaza') || nm.includes('Lawn') || nm.includes('Lake_Surface') || nm.includes('Ming_City_Wall') || nm.includes('Int_Floor'))) {
      applyWorldBoxUVs(obj, nm.includes('Lake_Surface') ? 26.0 : nm.includes('Ming_City_Wall') ? 16.0 : nm.includes('Int_Floor') ? 2.4 : 5.5);
    }

    for (const m of mats) {
      if (!m || seen.has(m.uuid)) continue;
      seen.add(m.uuid);
      m.side = THREE.DoubleSide;
      const mn = m.name || '';

      // Crisp alpha-cutout botanical foliage (ZERO square blocks & ZERO faceted spheres!)
      if (mn === 'M_XW_AlphaIvy_V9' || mn === 'M_XW_AlphaWutong_V9' || mn === 'M_XW_AlphaWillow_V9' || mn === 'M_XW_V11_AlphaSakura') {
        m.transparent = false;
        m.alphaTest = 0.40;
        m.depthWrite = true;
        m.side = THREE.DoubleSide;
        m.roughness = 0.68;
        m.needsUpdate = true;
        continue;
      }

      if (mn === 'M_XuanwuLakeWater') {
        m.color.setHex(0x1b5c6e);
        m.roughness = 0.08;
        m.metalness = 0.56;
        m.bumpMap = xwTex.waterBump;
        m.bumpScale = 0.042;
        m.needsUpdate = true;
        lakeWaterMat = m;
        continue;
      }
      // Crisp texture wrapping & anisotropy on V11 architectural masonry, roof tiles & glass facades!
      if (mn.startsWith('M_XW_V11_') && m.map) {
        m.map.wrapS = THREE.RepeatWrapping;
        m.map.wrapT = THREE.RepeatWrapping;
        m.map.anisotropy = 8;
        m.map.needsUpdate = true;
      }
      if (XW_PALETTE[mn] && !m.map) {
        const p = XW_PALETTE[mn];
        m.color.setHex(p.color);
        m.roughness = p.rough;
        m.metalness = p.metal;
        if (p.map) m.map = p.map;
        if (p.bump) { m.bumpMap = p.bump; m.bumpScale = p.bumpScale || 0.015; }
        m.needsUpdate = true;
      }
      if (m.emissiveIntensity !== undefined && m.emissiveIntensity > 1.5) {
        m.emissiveIntensity = 1.25;
      }
      if (mn === 'M_WhiteRoofSign')      emissiveGroups.signWhite.push(m);
      if (mn === 'M_OakShelfLED')        emissiveGroups.tableLamp.push(m);
      if (mn === 'M_ParkLampGlow')       emissiveGroups.streetLamp.push(m);
      if (mn === 'M_BoatBowLantern')     emissiveGroups.sconce.push(m);
      if (mn === 'M_MonolithUplightBar') emissiveGroups.halo.push(m);
      if (mn === 'M_NanjingSkylineGlass')emissiveGroups.bgWindow.push(m);
      // V11 Jiming Temple, Ming City Wall, Stone Arch Bridge & Zifeng Skyline balanced Dusk/Night floodlighting!
      if (mn === 'M_XW_V11_JimingWall' || mn === 'M_XW_V11_JimingYellowPlain' || mn === 'M_XW_V11_GJMPlaque' || mn === 'M_XW_V11_GoldSpire') {
        emissiveGroups.archGold.push(m);
      }
      if (mn === 'M_XW_V11_BridgeArchGlow') {
        emissiveGroups.streetLamp.push(m);
      }
      if (mn === 'M_XW_V11_ZifengGlass' || mn === 'M_XW_V11_SkylineGlass' || mn === 'M_XW_V11_ZifengCrown') {
        emissiveGroups.archSkyline.push(m);
      }
    }
  });

  return { cutawayMeshes, emissiveGroups, lakeWaterMat, waterBump: xwTex.waterBump, lakeCatObj };
}

export const XUANWU_LIGHT_SPECS = [
  // Main Hall warm honey-birch ceiling glow & green-window shelf illumination
  { pos: [0.0,  3.3, -1.8],  color: 0xffebd0, dayI: 5.2, duskI: 6.4, nightI: 7.5, dist: 14 },
  { pos: [-2.4, 2.8, -3.0],  color: 0xffe4bc, dayI: 4.0, duskI: 5.0, nightI: 6.0, dist: 12 },
  { pos: [2.6,  2.8, -2.5],  color: 0xffe6c2, dayI: 4.8, duskI: 5.6, nightI: 6.5, dist: 12 }, // Heritage Craft Wall wash!
  // New West Wing: Fluted Checkout Counter, Tote-Bag Pillar & West Bookshelf Wall illumination!
  { pos: [-7.4, 3.2, -2.2],  color: 0xffecd4, dayI: 5.5, duskI: 6.5, nightI: 7.6, dist: 14 },
  { pos: [-7.6, 2.8,  0.4],  color: 0xffe6c0, dayI: 4.4, duskI: 5.2, nightI: 6.2, dist: 12 },
  // Storefront terrace & Duck mascot warm accent
  { pos: [-1.5, 3.0,  3.6],  color: 0xffdca8, dayI: 0.9, duskI: 3.8, nightI: 6.5, dist: 12 },
  // Lakeside park lamps & moored wooden boat lantern
  { pos: [7.6,  3.6, 10.5],  color: 0xffcc7e, dayI: 0.2, duskI: 4.2, nightI: 8.0, dist: 16 },
  { pos: [7.6,  3.6,  2.2],  color: 0xffcc7e, dayI: 0.2, duskI: 4.2, nightI: 8.0, dist: 16 },
  { pos: [7.6,  3.6, -6.5],  color: 0xffcc7e, dayI: 0.2, duskI: 4.2, nightI: 8.0, dist: 16 },
  { pos: [13.5, 1.0, -4.1],  color: 0xffb85c, dayI: 0.3, duskI: 3.8, nightI: 7.2, dist: 14 },
];
