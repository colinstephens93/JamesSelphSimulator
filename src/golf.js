import * as THREE from 'three';
import { assets } from './assets.js';
import { sound } from './audio.js';

const YARD = 0.9144; // meters per yard
const FOOT = 0.3048;

// Realistic PGA/TrackMan Club Specifications (calibrated with true dimensionless spin-ratio aerodynamics!)
const CLUBS = [
  { id: 'DR', name: 'Driver',       type: 'driver', loft: 10.5, launch: 12.0, maxSpeed: 74.0, spin: 2600, carryYds: 264, model: 'golfDriver' },
  { id: '3W', name: '3 Wood',       type: 'wood',   loft: 15.0, launch: 13.2, maxSpeed: 66.0, spin: 3600, carryYds: 234, model: 'golfDriver' },
  { id: '5I', name: '5 Iron',       type: 'iron',   loft: 24.0, launch: 15.5, maxSpeed: 57.5, spin: 5200, carryYds: 193, model: 'golfIron' },
  { id: '7I', name: '7 Iron',       type: 'iron',   loft: 32.0, launch: 18.5, maxSpeed: 51.0, spin: 6800, carryYds: 162, model: 'golfIron' },
  { id: '9I', name: '9 Iron',       type: 'iron',   loft: 40.0, launch: 22.5, maxSpeed: 44.5, spin: 8200, carryYds: 135, model: 'golfIron' },
  { id: 'PW', name: 'Pitching Wdg', type: 'iron',   loft: 47.0, launch: 26.5, maxSpeed: 38.8, spin: 9400, carryYds: 112, model: 'golfIron' },
  { id: 'SW', name: 'Sand Wedge',   type: 'iron',   loft: 56.0, launch: 32.0, maxSpeed: 31.5, spin: 10400, carryYds: 82, model: 'golfIron' },
  { id: 'PT', name: 'Tour Putter',  type: 'putter', loft: 2.5,  launch: 0.5,  maxSpeed: 13.5, spin: 120,  carryYds: 30,  model: 'golfPutter' },
];

// 3 Championship Realistic Golf Holes (Coordinates in meters; -Z is straight away from tee)
const HOLES = [
  {
    number: 1,
    name: 'Accotink Island',
    par: 3,
    tee: { x: 0, z: 0 },
    pin: { x: 0, z: -138 }, // ~151 yds
    green: { x: 0, z: -138, rx: 14.5, rz: 13.0, elevation: 1.4, slopeX: 0.022, slopeZ: -0.015 },
    fairwayPath: [
      { x: 0, z: 0, w: 12 },
      { x: 0, z: -40, w: 14 },
      { x: 0, z: -138, w: 18 },
    ],
    waterZones: [
      { x: 16, z: -98, rx: 24, rz: 28 },
    ],
    bunkers: [
      { x: -16, z: -129, rx: 6.5, rz: 5.0 },
      { x: 12, z: -151, rx: 6.0, rz: 4.5 },
    ],
    hills: [
      { x: -24, z: -70, r: 28, h: 3.4 },
      { x: 26, z: -145, r: 24, h: 2.8 },
    ],
    wind: { speedMph: 6, angle: 0.7 },
    tylerBaseScore: 3,
  },
  {
    number: 2,
    name: 'Fairfax Dogleg',
    par: 4,
    tee: { x: 0, z: 0 },
    pin: { x: 46, z: -292 }, // ~324 yds
    green: { x: 46, z: -292, rx: 14.0, rz: 13.5, elevation: 2.6, slopeX: -0.026, slopeZ: 0.018 },
    fairwayPath: [
      { x: 0, z: 0, w: 14 },
      { x: 4, z: -95, w: 20 },
      { x: 14, z: -185, w: 22 },
      { x: 32, z: -245, w: 19 },
      { x: 46, z: -292, w: 18 },
    ],
    waterZones: [
      { x: 44, z: -155, rx: 17, rz: 26 },
    ],
    bunkers: [
      { x: -5, z: -188, rx: 6.2, rz: 8.5 },
      { x: 32, z: -282, rx: 6.5, rz: 5.2 },
      { x: 58, z: -302, rx: 5.8, rz: 5.0 },
    ],
    hills: [
      { x: -32, z: -110, r: 34, h: 4.8 },
      { x: -22, z: -250, r: 32, h: 4.2 },
      { x: 74, z: -240, r: 30, h: 4.5 },
    ],
    wind: { speedMph: 9, angle: -0.9 },
    tylerBaseScore: 4,
  },
  {
    number: 3,
    name: 'Springfield Championship',
    par: 5,
    tee: { x: 0, z: 0 },
    pin: { x: -16, z: -418 }, // ~458 yds
    green: { x: -16, z: -418, rx: 15.5, rz: 14.0, elevation: 3.1, slopeX: 0.024, slopeZ: 0.02 },
    fairwayPath: [
      { x: 0, z: 0, w: 14 },
      { x: -8, z: -110, w: 22 },
      { x: -20, z: -220, w: 23 },
      { x: -12, z: -315, w: 20 },
      { x: -16, z: -418, w: 19 },
    ],
    waterZones: [
      { x: 24, z: -298, rx: 28, rz: 12 },
      { x: -42, z: -362, rx: 18, rz: 24 },
    ],
    bunkers: [
      { x: -36, z: -210, rx: 6.5, rz: 9.0 },
      { x: 4, z: -342, rx: 6.2, rz: 7.5 },
      { x: -30, z: -412, rx: 6.5, rz: 5.5 },
      { x: -2, z: -426, rx: 5.8, rz: 5.0 },
    ],
    hills: [
      { x: 34, z: -140, r: 36, h: 5.2 },
      { x: -55, z: -180, r: 35, h: 4.6 },
      { x: 26, z: -420, r: 34, h: 4.8 },
    ],
    wind: { speedMph: 11, angle: 1.35 },
    tylerBaseScore: 5,
  },
];

function distToSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const cx = ax + t * vx;
  const cz = az + t * vz;
  return { dist: Math.hypot(px - cx, pz - cz), t };
}

export class GolfSimulator {
  constructor(renderer, envMap, callbacks) {
    this.renderer = renderer;
    this.envMap = envMap;
    this.cb = callbacks; // { onExit(result), onToast }

    this.active = false;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.FogExp2(0xc7e6fb, 0.00145);
    if (envMap) this.scene.environment = envMap;

    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.25, 750);

    // Sunlit realistic outdoor lighting with dynamic shadow map following active play
    this.hemiLight = new THREE.HemisphereLight(0xeef8ff, 0x3b6e26, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff9e6, 2.2);
    this.sunLight.position.set(60, 95, 45);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 55;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle cool sky rim fill light so golfer James & Tyler Durkee pop cleanly on the tee box!
    this.rimLight = new THREE.DirectionalLight(0xdbeafe, 0.5);
    this.rimLight.position.set(-45, 36, -50);
    this.scene.add(this.rimLight);

    // Golf game state
    this.holeIndex = 0;
    this.hole = HOLES[0];
    this.strokes = 0;
    this.scores = [];       // James scores per hole
    this.tylerScores = [];  // Tyler Durkee scores per hole
    this.clubIndex = 3;
    this.aimYaw = 0;        // 0 = straight -Z, positive = left, negative = right
    this.drawFade = 0;      // -1..+1 intentional shot shape
    this.camView = 'address'; // 'address' | 'pin' | 'flight'

    // Swing meter state machine: 'aim' | 'power' | 'impact' | 'swinging' | 'flight' | 'settled' | 'holeComplete' | 'roundComplete'
    this.phase = 'aim';
    this.meterPos = 0;      // 0..1 power sweep
    this.meterDir = 1;
    this.lockedPower = 0.85;
    this.impactPos = 0.5;   // 0..1 (0.5 is dead-center pure strike!)
    this.impactDir = 1;
    this.swingAnimT = 0;
    this.pendingShot = null;

    // Ball physics state
    this.ballPos = new THREE.Vector3();
    this.ballVel = new THREE.Vector3();
    this.ballSpinBack = 0;  // rad/s
    this.ballSpinSide = 0;  // rad/s
    this.lastShotOrigin = new THREE.Vector3();
    this.shotApex = 0;
    this.shotCarry = 0;
    this.shotLanded = false;
    this.flightTimer = 0;
    this.settleTimer = 0;
    this.currentSurface = 'tee';
    this.lastTelemetry = null;

    // 3D dynamic scene groups
    this.courseGroup = new THREE.Group();
    this.scene.add(this.courseGroup);
    this.particles = [];
    this.tracerPoints = [];
    this.tracerLine = null;
    this.aimArcLine = null;
    this.aimRing = null;
    this.greenGrid = null;
    this.greenBeads = [];
    this.flagCloth = null;
    this.waterMeshes = [];
    this.courseObstacles = []; // Solid 3D colliders: trees (trunk + canopy), golf cart, flagstick!
    this.obstacleHitCooldown = 0;

    // Input state
    this.keys = new Set();
    this.draggingAim = false;
    this.dragLastX = 0;
    this.elapsed = 0;

    this._buildSkyDome();
    this._buildCharactersAndBall();
    this._buildUI();
    this._bindInputs();
  }

  _buildSkyDome() {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, '#1d4ed8');
    g.addColorStop(0.32, '#38bdf8');
    g.addColorStop(0.56, '#bae6fd');
    g.addColorStop(0.78, '#e0f2fe');
    g.addColorStop(1.0, '#fef3c7');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(620, 32, 24),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(dome);
  }

  _buildCharactersAndBall() {
    // High-Poly Golfer James Selph
    this.golferRoot = new THREE.Group();
    const jamesGlb = assets.cloneModel('james', false);
    if (jamesGlb) {
      jamesGlb.scale.setScalar(1.06);
      this.golferRoot.add(jamesGlb);
      this.gLeftArm = jamesGlb.getObjectByName('LeftArmPivot');
      this.gRightArm = jamesGlb.getObjectByName('RightArmPivot');
      this.gBody = jamesGlb.getObjectByName('BodyRoot') || jamesGlb;
      this.gHead = jamesGlb.getObjectByName('HeadGroup');
    } else {
      const m = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.24, 0.9, 10, 16),
        new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.7 })
      );
      m.position.y = 1.0;
      m.castShadow = true;
      this.golferRoot.add(m);
    }

    // Club Swing Pivot anchored right between James's 5-finger hands!
    this.clubPivot = new THREE.Group();
    this.clubPivot.position.set(0.0, 1.02, 0.44);
    this.golferRoot.add(this.clubPivot);

    this.clubMeshes = {
      golfDriver: assets.cloneModel('golfDriver', false) || new THREE.Group(),
      golfIron: assets.cloneModel('golfIron', false) || new THREE.Group(),
      golfPutter: assets.cloneModel('golfPutter', false) || new THREE.Group(),
    };
    Object.values(this.clubMeshes).forEach((cm) => {
      cm.scale.setScalar(1.24);
      cm.visible = false;
      this.clubPivot.add(cm);
    });
    this.scene.add(this.golferRoot);

    // High-Poly Tyler Durkee watching & cheering alongside!
    this.tylerRoot = new THREE.Group();
    const tylerGlb = assets.cloneModel('tyler', false);
    if (tylerGlb) {
      tylerGlb.scale.setScalar(1.06);
      this.tylerRoot.add(tylerGlb);
      this.tLeftArm = tylerGlb.getObjectByName('LeftArmPivot');
    }
    const bag = assets.cloneModel('golfBag', false);
    if (bag) {
      bag.scale.setScalar(1.1);
      bag.position.set(-1.1, 0, -0.35);
      bag.rotation.y = 0.6;
      this.tylerRoot.add(bag);
    }
    this.scene.add(this.tylerRoot);

    // High-Poly Dimpled Golf Ball!
    this.ballGroup = new THREE.Group();
    const ballGlb = assets.cloneModel('golfBall', false);
    if (ballGlb) {
      ballGlb.scale.setScalar(0.068); // Slightly larger than physical 2.1cm for razor-sharp 3D visibility!
      this.ballGroup.add(ballGlb);
    } else {
      const sp = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 20, 16),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.18 })
      );
      sp.castShadow = true;
      this.ballGroup.add(sp);
    }
    this.scene.add(this.ballGroup);

    // Wooden Tee (visible on tee shots)
    this.teeMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.012, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.65 })
    );
    this.teeMesh.castShadow = true;
    this.scene.add(this.teeMesh);

    // 3D Aim Preview Ballistic Arc & Target Landing Reticle
    const aimGeo = new THREE.BufferGeometry();
    this.aimArcLine = new THREE.Line(
      aimGeo,
      new THREE.LineDashedMaterial({
        color: 0xfef08a,
        dashSize: 1.6,
        gapSize: 1.1,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.scene.add(this.aimArcLine);

    this.aimRing = new THREE.Group();
    const ringOuter = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.55, 32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ringOuter.rotation.x = -Math.PI / 2;
    const ringInner = new THREE.Mesh(
      new THREE.CircleGeometry(0.35, 20),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    ringInner.rotation.x = -Math.PI / 2;
    this.aimRing.add(ringOuter, ringInner);
    this.scene.add(this.aimRing);

    // TrackMan glowing 3D Shot Tracer Line
    const tracerGeo = new THREE.BufferGeometry();
    this.tracerLine = new THREE.Line(
      tracerGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.92 })
    );
    this.scene.add(this.tracerLine);
  }

  // === Analytical Continuous Terrain Heightfield & Surface Classifier ===
  _getHoleGeometryMetrics(x, z, hole = this.hole) {
    // 1. Check Green ellipse
    const g = hole.green;
    const gdx = (x - g.x) / g.rx;
    const gdz = (z - g.z) / g.rz;
    const gDist = Math.hypot(gdx, gdz);

    // 2. Check Tee box
    const tdx = x - hole.tee.x;
    const tdz = z - hole.tee.z;
    const onTee = Math.abs(tdx) < 4.8 && Math.abs(tdz) < 4.2;

    // 3. Check Water hazards
    let inWater = false;
    let waterDepth = 0;
    for (const w of hole.waterZones) {
      const wd = Math.hypot((x - w.x) / w.rx, (z - w.z) / w.rz);
      if (wd < 1.0) {
        inWater = true;
        waterDepth = Math.max(waterDepth, 0.95 + (1 - wd) * 2.4);
      } else if (wd < 1.32) {
        const shoreBlend = 1 - (wd - 1.0) / 0.32;
        waterDepth = Math.max(waterDepth, shoreBlend * shoreBlend * 0.95);
      }
    }

    // 4. Check Sand Bunkers
    let inBunker = false;
    let bunkerDepression = 0;
    for (const b of hole.bunkers) {
      const bd = Math.hypot((x - b.x) / b.rx, (z - b.z) / b.rz);
      if (bd < 1.0) {
        inBunker = true;
        bunkerDepression = Math.max(bunkerDepression, Math.cos(bd * Math.PI * 0.5) * 0.85);
      } else if (bd < 1.28) {
        // Raised sculpted lip rim around bunker!
        const lipT = Math.sin(((bd - 1.0) / 0.28) * Math.PI);
        bunkerDepression -= lipT * 0.22;
      }
    }

    // 5. Check Fairway corridor distance
    let minFairwayNorm = 99;
    const path = hole.fairwayPath;
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      const { dist, t } = distToSegment(x, z, a.x, a.z, b.x, b.z);
      const width = a.w + (b.w - a.w) * t;
      minFairwayNorm = Math.min(minFairwayNorm, dist / width);
    }

    // Compute smooth realistic heightfield
    let h = 0.0;
    // Rolling natural fairway undulation
    h += Math.sin(x * 0.045) * Math.cos(z * 0.032) * 0.65;
    h += Math.sin(x * 0.018 + z * 0.024) * 0.85;

    // Signature hills outside the fairway
    for (const hill of hole.hills) {
      const hd = Math.hypot(x - hill.x, z - hill.z);
      if (hd < hill.r) {
        const t = Math.cos((hd / hill.r) * Math.PI * 0.5);
        h += t * t * hill.h;
      }
    }

    // Flatten & elevate Tee Box cleanly
    const teeRadius = Math.hypot(tdx, tdz);
    if (teeRadius < 12) {
      const blend = Math.max(0, 1 - teeRadius / 12);
      const smooth = blend * blend * (3 - 2 * blend);
      h = h * (1 - smooth) + 0.65 * smooth;
    }

    // Sculpted elevated & gently contoured Putting Green (authentic break slopes!)
    if (gDist < 1.7) {
      const blend = Math.max(0, Math.min(1, (1.7 - gDist) / 0.75));
      const smooth = blend * blend * (3 - 2 * blend);
      const greenLocalH =
        g.elevation +
        (x - g.x) * g.slopeX +
        (z - g.z) * g.slopeZ +
        Math.sin((x - g.x) * 0.22) * 0.14 +
        Math.cos((z - g.z) * 0.24) * 0.12;
      h = h * (1 - smooth) + greenLocalH * smooth;
    }

    // Carve bunkers and water basins
    h -= bunkerDepression;
    h -= waterDepth;

    // Classify exact lie surface
    let surface = 'rough';
    if (inWater) surface = 'water';
    else if (gDist <= 1.0) surface = 'green';
    else if (inBunker) surface = 'sand';
    else if (onTee) surface = 'tee';
    else if (minFairwayNorm <= 1.0 || gDist <= 1.18) surface = 'fairway';

    return { height: h, surface, gDist, minFairwayNorm };
  }

  getHeight(x, z) {
    return this._getHoleGeometryMetrics(x, z).height;
  }

  getNormal(x, z, out = new THREE.Vector3()) {
    const eps = 0.22;
    const hL = this.getHeight(x - eps, z);
    const hR = this.getHeight(x + eps, z);
    const hD = this.getHeight(x, z - eps);
    const hU = this.getHeight(x, z + eps);
    out.set(hL - hR, 2 * eps, hD - hU).normalize();
    return out;
  }

  // === Build High-Poly 3D Golf Hole Scene ===
  _loadHole(index) {
    this.holeIndex = index;
    this.hole = HOLES[index];
    this.strokes = 0;

    // Clear previous course meshes cleanly
    while (this.courseGroup.children.length > 0) {
      const child = this.courseGroup.children.pop();
      this.courseGroup.remove(child);
    }
    this.waterMeshes = [];
    this.courseObstacles = [];
    this.greenBeads = [];
    this.greenGrid = null;
    this.flagCloth = null;
    this._clearTracer();

    const hole = this.hole;
    const minX = -115;
    const maxX = 125;
    const minZ = hole.pin.z - 85;
    const maxZ = 45;
    const spanX = maxX - minX;
    const spanZ = maxZ - minZ;

    // High-Poly Subdivided Heightmap Terrain (130 x 160 = ~41,600 triangles!)
    const segX = 130;
    const segZ = 160;
    const terrainGeo = new THREE.PlaneGeometry(spanX, spanZ, segX, segZ);
    terrainGeo.rotateX(-Math.PI / 2);

    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + (minX + maxX) * 0.5;
      const wz = pos.getZ(i) + (minZ + maxZ) * 0.5;
      const m = this._getHoleGeometryMetrics(wx, wz, hole);
      pos.setXYZ(i, wx, m.height, wz);

      // Authentic country-club turf coloring with mowed fairway & green stripes!
      if (m.surface === 'water') {
        col.setHex(0x284b3e); // Lakebed tint
      } else if (m.surface === 'sand') {
        col.setHex(0xe8d9b5); // Warm white silica bunker sand
      } else if (m.surface === 'green') {
        const stripe = Math.floor((wx + 200) / 2.2) % 2 === 0;
        col.setHex(stripe ? 0x43b549 : 0x37a13e);
      } else if (m.surface === 'tee') {
        const stripe = Math.floor((wz + 200) / 1.4) % 2 === 0;
        col.setHex(stripe ? 0x4ca63c : 0x419633);
      } else if (m.surface === 'fairway') {
        const stripe = Math.floor((wz + 500) / 5.5) % 2 === 0;
        col.setHex(stripe ? 0x4b9935 : 0x3f882c);
      } else {
        // Lush deep Virginia rough with subtle organic variation
        const n = Math.sin(wx * 0.14) * Math.cos(wz * 0.14);
        col.setHex(n > 0 ? 0x2c6323 : 0x24551d);
      }
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: assets.textures.grassBump || null,
      bumpScale: 0.06,
      roughness: 0.9,
      metalness: 0.02,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    this.courseGroup.add(terrainMesh);

    // Reflective Water Hazard Planes (rich sapphire country-club water!)
    for (const w of hole.waterZones) {
      const wGeo = new THREE.CircleGeometry(1, 40);
      wGeo.rotateX(-Math.PI / 2);
      wGeo.scale(w.rx * 1.05, 1, w.rz * 1.05);
      const wMat = new THREE.MeshPhysicalMaterial({
        color: 0x0c4a6e,
        roughness: 0.14,
        metalness: 0.12,
        clearcoat: 0.72,
        clearcoatRoughness: 0.08,
        envMapIntensity: 0.55,
        bumpMap: assets.textures.waterBump ? assets.textures.waterBump.clone() : null,
        bumpScale: 0.08,
        transparent: true,
        opacity: 0.94,
      });
      if (wMat.bumpMap) {
        wMat.bumpMap.wrapS = THREE.RepeatWrapping;
        wMat.bumpMap.wrapT = THREE.RepeatWrapping;
        wMat.bumpMap.repeat.set(5, 5);
        wMat.bumpMap.needsUpdate = true;
      }
      const wMesh = new THREE.Mesh(wGeo, wMat);
      wMesh.position.set(w.x, -0.52, w.z);
      wMesh.receiveShadow = true;
      this.courseGroup.add(wMesh);
      this.waterMeshes.push(wMesh);
    }

    // Tee Box Markers (Championship Blue/Gold spheres!)
    const teeY = this.getHeight(hole.tee.x, hole.tee.z);
    const markerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.65 });
    [-2.4, 2.4].forEach((mx) => {
      const marker = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), markerMat);
      marker.position.set(hole.tee.x + mx, teeY + 0.14, hole.tee.z + 0.2);
      marker.castShadow = true;
      this.courseGroup.add(marker);
    });

    // Golf Cart parked realistically near the Tee Box (with solid 3D ball collider!)
    const cart = assets.cloneModel('golfCart', false);
    if (cart) {
      const cx = hole.tee.x - 8.5;
      const cz = hole.tee.z + 3.2;
      const cy = this.getHeight(cx, cz);
      cart.scale.setScalar(1.15);
      cart.position.set(cx, cy, cz);
      cart.rotation.y = 0.65;
      this.courseGroup.add(cart);
      this.courseObstacles.push({
        type: 'cart',
        x: cx,
        y: cy,
        z: cz,
        r: 1.45,
        h: 2.2,
      });
    }

    // Realistic Golf Cup, White Liner & Fluttering Flagstick at Pin
    const pinY = this.getHeight(hole.pin.x, hole.pin.z);
    const cupMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.18, 20),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 })
    );
    cupMesh.position.set(hole.pin.x, pinY - 0.06, hole.pin.z);
    this.courseGroup.add(cupMesh);

    const cupRim = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.115, 24),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, side: THREE.DoubleSide, roughness: 0.4 })
    );
    cupRim.rotation.x = -Math.PI / 2;
    cupRim.position.set(hole.pin.x, pinY + 0.015, hole.pin.z);
    this.courseGroup.add(cupRim);

    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.025, 2.85, 14),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.25, metalness: 0.2 })
    );
    pole.position.set(hole.pin.x, pinY + 1.42, hole.pin.z);
    pole.castShadow = true;
    this.courseGroup.add(pole);
    this.flagPole = pole;

    const flagGeo = new THREE.PlaneGeometry(0.92, 0.56, 10, 2);
    flagGeo.translate(0.46, 0, 0);
    this.flagCloth = new THREE.Mesh(
      flagGeo,
      new THREE.MeshStandardMaterial({ color: 0xdc2626, side: THREE.DoubleSide, roughness: 0.55 })
    );
    this.flagCloth.position.set(hole.pin.x, pinY + 2.52, hole.pin.z);
    this.flagCloth.castShadow = true;
    this.courseGroup.add(this.flagCloth);

    // 3D Putting Green Slope Contour Grid (visible when ball is on the green!)
    this._buildGreenSlopeGrid(hole);

    // High-Poly Blender Oak & Pine Trees framing the hole corridor (never blocking fairway/green!)
    let seed = 1337 + index * 97;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 68; i++) {
      const tx = minX + 12 + rand() * (spanX - 24);
      const tz = minZ + 12 + rand() * (spanZ - 26);
      const m = this._getHoleGeometryMetrics(tx, tz, hole);
      // Only place trees in deep rough well outside fairway, tee, green, water & bunkers
      if (m.surface !== 'rough' || m.minFairwayNorm < 1.38 || m.gDist < 1.65) continue;
      if (Math.hypot(tx - hole.tee.x, tz - hole.tee.z) < 16) continue;

      const treeKey = i % 2 === 0 ? 'treePine' : 'treeOak';
      const tree = assets.cloneModel(treeKey, false);
      if (tree) {
        const s = 1.45 + rand() * 0.95;
        tree.scale.setScalar(s);
        tree.position.set(tx, m.height - 0.15, tz);
        tree.rotation.y = rand() * Math.PI * 2;
        this.courseGroup.add(tree);
        // Register physical tree trunk & foliage canopy colliders!
        this.courseObstacles.push({
          type: 'tree',
          x: tx,
          y: m.height,
          z: tz,
          trunkR: 0.42 * s,
          trunkH: 3.4 * s,
          canopyY: m.height + (treeKey === 'treePine' ? 4.2 : 4.5) * s,
          canopyR: (treeKey === 'treePine' ? 2.1 : 2.35) * s,
        });
      }
    }

    // Place ball on tee & prepare first shot!
    this.ballPos.set(hole.tee.x, teeY + 0.12, hole.tee.z);
    this.ballVel.set(0, 0, 0);
    this.currentSurface = 'tee';
    this._setupNextShot(true);
    this._showTylerCommentary(
      index === 0
        ? `Hole 1 — ${hole.name} (Par ${hole.par}). Wind is ${hole.wind.speedMph} mph. You're up first, James!`
        : index === 1
          ? `Hole 2 — ${hole.name} (Par ${hole.par}). Play the dogleg right and watch the water!`
          : `Final Hole — ${hole.name} (Par ${hole.par})! Rip a big drive down the middle!`
    );
  }

  _buildGreenSlopeGrid(hole) {
    const g = hole.green;
    const grp = new THREE.Group();
    const gridMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.28,
    });

    const step = 2.4;
    for (let dx = -g.rx; dx <= g.rx; dx += step) {
      const pts = [];
      for (let dz = -g.rz; dz <= g.rz; dz += 1.0) {
        if (Math.hypot(dx / g.rx, dz / g.rz) <= 0.98) {
          pts.push(new THREE.Vector3(g.x + dx, this.getHeight(g.x + dx, g.z + dz) + 0.055, g.z + dz));
        }
      }
      if (pts.length > 1) {
        grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gridMat));
      }
    }
    for (let dz = -g.rz; dz <= g.rz; dz += step) {
      const pts = [];
      for (let dx = -g.rx; dx <= g.rx; dx += 1.0) {
        if (Math.hypot(dx / g.rx, dz / g.rz) <= 0.98) {
          pts.push(new THREE.Vector3(g.x + dx, this.getHeight(g.x + dx, g.z + dz) + 0.055, g.z + dz));
        }
      }
      if (pts.length > 1) {
        grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gridMat));
      }
    }

    // Animated moving break beads indicating exact green slope direction & speed!
    const beadGeo = new THREE.SphereGeometry(0.08, 10, 8);
    const normal = new THREE.Vector3();
    for (let dx = -g.rx + 2; dx <= g.rx - 2; dx += 3.6) {
      for (let dz = -g.rz + 2; dz <= g.rz - 2; dz += 3.6) {
        if (Math.hypot(dx / g.rx, dz / g.rz) > 0.85) continue;
        const bx = g.x + dx;
        const bz = g.z + dz;
        this.getNormal(bx, bz, normal);
        const slopeMag = Math.hypot(normal.x, normal.z);
        const beadColor = slopeMag > 0.04 ? 0xfacc15 : 0x4ade80;
        const bead = new THREE.Mesh(beadGeo, new THREE.MeshBasicMaterial({ color: beadColor }));
        grp.add(bead);
        this.greenBeads.push({
          mesh: bead,
          baseX: bx,
          baseZ: bz,
          dirX: normal.x,
          dirZ: normal.z,
          phase: Math.random(),
        });
      }
    }

    grp.visible = false;
    this.greenGrid = grp;
    this.courseGroup.add(grp);
  }

  _setupNextShot(isTee = false) {
    this.phase = 'aim';
    this.camView = 'address';
    this.meterPos = 0;
    this.meterDir = 1;
    this.impactPos = 0.5;
    this.swingAnimT = 0;

    // Classify current surface
    const m = this._getHoleGeometryMetrics(this.ballPos.x, this.ballPos.z);
    this.currentSurface = isTee ? 'tee' : m.surface;
    const groundY = m.height;
    this.ballPos.y = groundY + (isTee ? 0.12 : 0.068);
    this.ballGroup.position.copy(this.ballPos);

    this.teeMesh.visible = isTee;
    if (isTee) {
      this.teeMesh.position.set(this.ballPos.x, groundY + 0.05, this.ballPos.z);
    }

    // Auto-aim directly toward pin!
    const dx = this.hole.pin.x - this.ballPos.x;
    const dz = this.hole.pin.z - this.ballPos.z;
    const distMeters = Math.hypot(dx, dz);
    const distYds = distMeters / YARD;
    this.aimYaw = Math.atan2(-dx, -dz); // 0 = -Z

    // Smart auto-club selection based on lie & distance
    if (this.currentSurface === 'green') {
      this.clubIndex = CLUBS.length - 1; // Putter
    } else if (this.currentSurface === 'sand' && distYds < 95) {
      this.clubIndex = 6; // Sand Wedge
    } else {
      let bestIdx = 0;
      for (let i = 0; i < CLUBS.length - 1; i++) {
        if (CLUBS[i].carryYds >= distYds * 0.92) {
          bestIdx = i;
        }
      }
      if (isTee && distYds > 235) bestIdx = 0;
      this.clubIndex = bestIdx;
    }

    // Show green contour grid automatically when putting!
    if (this.greenGrid) {
      this.greenGrid.visible = this.currentSurface === 'green';
    }

    this._positionGolferAndPartner();
    this._updateActiveClubMesh();
    this._updateAimPreview();
    this._syncHUD();
  }

  _positionGolferAndPartner() {
    // Golfer stands cleanly to the left of the ball (right-handed golf stance facing right-of-target!)
    const fwdX = -Math.sin(this.aimYaw);
    const fwdZ = -Math.cos(this.aimYaw);
    const rightX = Math.cos(this.aimYaw);
    const rightZ = -Math.sin(this.aimYaw);

    // Right-handed golfer stands on left side of ball (-right) facing +right (toward ball)
    const gx = this.ballPos.x - rightX * 0.82 - fwdX * 0.14;
    const gz = this.ballPos.z - rightZ * 0.82 - fwdZ * 0.14;
    const gy = this.getHeight(gx, gz);

    this.golferRoot.position.set(gx, gy, gz);
    // Face +right toward the golf ball! (Blender -Y -> Three.js +Z forward)
    this.golferRoot.rotation.y = Math.atan2(rightX, rightZ);
    this.golferRoot.visible = true;
    this._applyGolferPose(0);

    // Tyler Durkee stands ahead-right on the tee box edge watching James hit (clearly visible on camera!)
    const tx = this.ballPos.x + rightX * 3.1 + fwdX * 2.6;
    const tz = this.ballPos.z + rightZ * 3.1 + fwdZ * 2.6;
    this.tylerRoot.position.set(tx, this.getHeight(tx, tz), tz);
    this.tylerRoot.rotation.y = Math.atan2(this.ballPos.x - tx, this.ballPos.z - tz);
    this.tylerRoot.visible = this.currentSurface !== 'green';
  }

  _updateActiveClubMesh() {
    const club = CLUBS[this.clubIndex];
    Object.entries(this.clubMeshes).forEach(([key, mesh]) => {
      mesh.visible = key === club.model;
    });
  }

  // Smooth procedural golf swing animation (phaseVal: 0 = address, -1 = top of backswing, +1 = tour follow-through)
  _applyGolferPose(swingVal) {
    const club = CLUBS[this.clubIndex];
    const isPutt = club.type === 'putter';
    const scale = isPutt ? 0.34 : 1.0;

    if (this.gBody) {
      this.gBody.rotation.x = isPutt ? 0.24 : 0.18; // Athletic golf spine tilt over ball
      this.gBody.rotation.y = -swingVal * 0.55 * scale;
    }
    if (this.gLeftArm && this.gRightArm) {
      // Both arms reach forward/down to grip the golf club cleanly
      this.gLeftArm.rotation.x = -0.58 - Math.abs(swingVal) * 0.45 * scale;
      this.gRightArm.rotation.x = -0.58 - Math.abs(swingVal) * 0.35 * scale;
      this.gLeftArm.rotation.z = -0.26 + swingVal * 0.85 * scale;
      this.gRightArm.rotation.z = 0.26 + swingVal * 0.85 * scale;
    }
    // Angle club shaft forward (-0.36 around X extends -Y shaft toward +Z golf ball!)
    this.clubPivot.rotation.set(-0.36, 0, swingVal * 2.05 * scale);
  }

  _computeRecommendedPower() {
    const club = CLUBS[this.clubIndex];
    const distMeters = Math.hypot(
      this.hole.pin.x - this.ballPos.x,
      this.hole.pin.z - this.ballPos.z
    );
    if (club.type === 'putter') {
      // Compute green roll distance (v^2 / (2 * mu * g)) -> power ratio
      const neededSpeed = Math.sqrt(Math.max(0.2, distMeters * 2 * 0.62));
      return Math.max(0.08, Math.min(1.0, neededSpeed / club.maxSpeed));
    }
    const lieMult = this.currentSurface === 'rough' ? 0.8 : this.currentSurface === 'sand' ? (club.id === 'SW' ? 0.88 : 0.64) : 1.0;
    const effectiveCarry = club.carryYds * lieMult;
    const distYds = distMeters / YARD;
    return Math.max(0.18, Math.min(1.0, distYds / effectiveCarry));
  }

  _updateAimPreview() {
    if (this.phase !== 'aim' && this.phase !== 'power' && this.phase !== 'impact') {
      this.aimArcLine.visible = false;
      this.aimRing.visible = false;
      return;
    }

    const club = CLUBS[this.clubIndex];
    const recPow = this._computeRecommendedPower();
    const previewPow = this.phase === 'aim' ? recPow : this.lockedPower;

    const fwdX = -Math.sin(this.aimYaw);
    const fwdZ = -Math.cos(this.aimYaw);
    const points = [];

    if (club.type === 'putter') {
      // Smooth ground-hugging putting preview line
      const estDist = Math.min(28, (previewPow * club.maxSpeed) ** 2 / (2 * 0.62));
      const steps = 26;
      for (let i = 0; i <= steps; i++) {
        const d = (i / steps) * estDist;
        const px = this.ballPos.x + fwdX * d;
        const pz = this.ballPos.z + fwdZ * d;
        points.push(new THREE.Vector3(px, this.getHeight(px, pz) + 0.08, pz));
      }
    } else {
      // Simulate exact dimensionless spin-ratio ballistic preview arc (without wind drift — player reads wind!)
      const lieMult = this.currentSurface === 'rough' ? 0.82 : this.currentSurface === 'sand' ? (club.id === 'SW' ? 0.88 : 0.68) : 1.0;
      const v0 = club.maxSpeed * (0.28 + previewPow * 0.72) * lieMult;
      const launchRad = THREE.MathUtils.degToRad(club.launch);
      const pos = this.ballPos.clone();
      const vel = new THREE.Vector3(
        fwdX * Math.cos(launchRad) * v0,
        Math.sin(launchRad) * v0,
        fwdZ * Math.cos(launchRad) * v0
      );
      let spin = club.spin * (0.65 + previewPow * 0.35);
      const dtSim = 0.04;
      const rhoAover2m = 0.0191;
      points.push(pos.clone());
      for (let s = 0; s < 190; s++) {
        const spd = vel.length() || 0.001;
        const spinRatio = ((spin * Math.PI) / 30) * 0.02135 / spd;
        const cd = 0.22 + 0.28 * Math.min(0.4, spinRatio);
        const cl = Math.min(0.32, 0.08 + 0.95 * spinRatio);
        const drag = rhoAover2m * cd * spd;
        const lift = rhoAover2m * cl * spd * spd;
        const hSpd = Math.hypot(vel.x, vel.z) || 0.001;
        const uy = vel.y / spd;
        const liftX = -uy * (vel.x / hSpd) * lift;
        const liftZ = -uy * (vel.z / hSpd) * lift;
        const liftY = (hSpd / spd) * lift;
        vel.x += (-vel.x * drag + liftX) * dtSim;
        vel.z += (-vel.z * drag + liftZ) * dtSim;
        vel.y += (-9.81 - vel.y * drag + liftY) * dtSim;
        spin *= 1 - 0.06 * dtSim;
        pos.addScaledVector(vel, dtSim);
        const gh = this.getHeight(pos.x, pos.z);
        if (pos.y <= gh + 0.05 && s > 2) {
          pos.y = gh + 0.1;
          points.push(pos.clone());
          break;
        }
        points.push(pos.clone());
      }
    }

    this.aimArcLine.geometry.dispose();
    this.aimArcLine.geometry = new THREE.BufferGeometry().setFromPoints(points);
    this.aimArcLine.computeLineDistances();
    this.aimArcLine.visible = true;

    const landing = points[points.length - 1];
    this.aimRing.position.set(landing.x, landing.y + 0.06, landing.z);
    this.aimRing.visible = true;
  }

  _clearTracer() {
    this.tracerPoints = [];
    this.tracerLine.geometry.dispose();
    this.tracerLine.geometry = new THREE.BufferGeometry();
    this.tracerLine.visible = false;
  }

  _launchBall(power, impactOffset) {
    // impactOffset: -0.5 (early pull/hook) .. 0 (dead pure) .. +0.5 (late push/slice)
    const club = CLUBS[this.clubIndex];
    this.strokes++;
    this.lastShotOrigin.copy(this.ballPos);
    this.shotApex = this.ballPos.y;
    this.shotCarry = 0;
    this.shotLanded = false;
    this.flightTimer = 0;
    this.settleTimer = 0;
    this._clearTracer();
    this.aimArcLine.visible = false;
    this.aimRing.visible = false;

    const quality = Math.max(0.76, 1.0 - Math.abs(impactOffset) * 0.45);
    const lieMult =
      this.currentSurface === 'rough'
        ? 0.82
        : this.currentSurface === 'sand'
          ? club.id === 'SW'
            ? 0.88
            : 0.66
          : 1.0;

    // Slight face-angle error from timing + intentional draw/fade
    const launchErrorRad = impactOffset * (club.type === 'putter' ? 0.14 : 0.22);
    const finalYaw = this.aimYaw - launchErrorRad;
    const fwdX = -Math.sin(finalYaw);
    const fwdZ = -Math.cos(finalYaw);

    let ballSpeed = 0;
    let launchDeg = 0;

    if (club.type === 'putter') {
      ballSpeed = club.maxSpeed * Math.max(0.06, power) * quality;
      launchDeg = 0.5;
      this.ballVel.set(fwdX * ballSpeed, 0.05, fwdZ * ballSpeed);
      this.ballSpinBack = 0;
      this.ballSpinSide = 0;
      this.shotLanded = true;
    } else {
      ballSpeed = club.maxSpeed * (0.28 + power * 0.72) * quality * lieMult;
      launchDeg = club.launch + (this.currentSurface === 'sand' ? 4.0 : 0);
      const launchRad = THREE.MathUtils.degToRad(launchDeg);
      this.ballVel.set(
        fwdX * Math.cos(launchRad) * ballSpeed,
        Math.sin(launchRad) * ballSpeed,
        fwdZ * Math.cos(launchRad) * ballSpeed
      );
      const spinMult = this.currentSurface === 'rough' ? 0.65 : 1.0;
      this.ballSpinBack = club.spin * spinMult * (0.65 + power * 0.35);
      // Sidespin curves the ball realistically (hook left / slice right)
      this.ballSpinSide = (impactOffset * 4200 + this.drawFade * 1600) * (club.type === 'driver' ? 1.25 : 0.85);
    }

    // TrackMan Live Launch Monitor initial telemetry!
    this.lastTelemetry = {
      club: club.name,
      ballSpeedMph: Math.round(ballSpeed * 2.23694),
      launchDeg: launchDeg.toFixed(1),
      spinRpm: Math.round(this.ballSpinBack),
      apexFt: 0,
      carryYds: 0,
      totalYds: 0,
      strike: Math.abs(impactOffset) < 0.08 ? 'PURE!' : Math.abs(impactOffset) < 0.2 ? 'SOLID' : impactOffset < 0 ? 'HOOK' : 'SLICE',
    };

    sound.playGolfSwing(club.type, power);
    this.teeMesh.visible = false;

    // Turf divot or bunker sand burst on impact!
    if (this.currentSurface === 'sand') {
      this._spawnSplashParticles(this.ballPos, 0xe8d9b5, 20, 4.5);
    } else if (club.type === 'iron') {
      this._spawnSplashParticles(this.ballPos, 0x3b7a28, 12, 3.0);
    }

    // Tyler reacts to tee/full shots!
    if (club.type !== 'putter') {
      if (Math.abs(impactOffset) < 0.08 && power > 0.72) {
        this._showTylerCommentary('Tyler: "OH! Pure strike, James!! Right on the screws!"');
      } else if (impactOffset > 0.24) {
        this._showTylerCommentary('Tyler: "FORE RIGHT! Big power fade on that one, James!"');
      } else if (impactOffset < -0.24) {
        this._showTylerCommentary('Tyler: "Whoa, snap hook! Turn, baby, turn!"');
      }
    }

    this.phase = 'flight';
    this.camView = 'flight';
    this._syncHUD();
  }

  _spawnSplashParticles(origin, colorHex, count = 18, speed = 4.2) {
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.7 });
    const geo = new THREE.SphereGeometry(0.09, 8, 6);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(origin);
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      this.courseGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: (0.6 + Math.random() * 1.0) * speed,
        vz: Math.sin(ang) * spd,
        age: 0,
        life: 0.55 + Math.random() * 0.4,
      });
    }
  }

  _checkCourseObstacleCollisions(dt) {
    if (this.obstacleHitCooldown > 0) {
      this.obstacleHitCooldown = Math.max(0, this.obstacleHitCooldown - dt);
    }
    const bx = this.ballPos.x;
    const by = this.ballPos.y;
    const bz = this.ballPos.z;
    const ballR = 0.068;

    // 1. Flagstick Pole collision (crisp metallic pin deflection!)
    const pinY = this.getHeight(this.hole.pin.x, this.hole.pin.z);
    if (by > pinY + 0.08 && by < pinY + 2.95) {
      const dx = bx - this.hole.pin.x;
      const dz = bz - this.hole.pin.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.095 && this.obstacleHitCooldown <= 0) {
        const nx = dx / (d || 0.001);
        const nz = dz / (d || 0.001);
        const vn = this.ballVel.x * nx + this.ballVel.z * nz;
        if (vn < 0) {
          this.ballVel.x -= 1.45 * vn * nx;
          this.ballVel.z -= 1.45 * vn * nz;
          this.ballVel.multiplyScalar(0.55);
          this.obstacleHitCooldown = 0.16;
          sound.playGolfCupDrop();
          this._showTylerCommentary('Tyler: "OH!! HIT THE FLAGSTICK!! What a dart!"');
        }
      }
    }

    // 2. Tyler Durkee & Golf Bag collision!
    if (this.tylerRoot.visible && this.flightTimer > 0.08) {
      const tx = this.tylerRoot.position.x;
      const ty = this.tylerRoot.position.y;
      const tz = this.tylerRoot.position.z;
      if (by > ty && by < ty + 2.1) {
        const dx = bx - tx;
        const dz = bz - tz;
        const d = Math.hypot(dx, dz);
        if (d < 0.62 && this.obstacleHitCooldown <= 0) {
          const nx = dx / (d || 0.001);
          const nz = dz / (d || 0.001);
          const vn = this.ballVel.x * nx + this.ballVel.z * nz;
          if (vn < 0) {
            this.ballVel.x -= 1.5 * vn * nx;
            this.ballVel.z -= 1.5 * vn * nz;
            this.ballVel.multiplyScalar(0.55);
          }
          this.obstacleHitCooldown = 0.35;
          sound.playBump();
          this._showTylerCommentary('Tyler: "HEY!! Watch the polo, James!! FORE!!"');
        }
      }
    }

    // 3. Trees (solid trunk bounce + leafy canopy slowdown & leaf burst) & Golf Cart
    for (let i = 0; i < this.courseObstacles.length; i++) {
      const ob = this.courseObstacles[i];
      if (ob.type === 'cart') {
        if (by > ob.y && by < ob.y + ob.h) {
          const dx = bx - ob.x;
          const dz = bz - ob.z;
          const d = Math.hypot(dx, dz);
          if (d < ob.r + ballR && this.obstacleHitCooldown <= 0) {
            const nx = dx / (d || 0.001);
            const nz = dz / (d || 0.001);
            const vn = this.ballVel.x * nx + this.ballVel.z * nz;
            if (vn < 0) {
              this.ballVel.x -= 1.65 * vn * nx;
              this.ballVel.z -= 1.65 * vn * nz;
              this.ballVel.multiplyScalar(0.65);
            }
            this.obstacleHitCooldown = 0.25;
            sound.playBump();
            this._showTylerCommentary('Tyler: "CLANK! Right off the golf cart—free relief?!"');
          }
        }
      } else if (ob.type === 'tree') {
        const dx = bx - ob.x;
        const dz = bz - ob.z;
        const horizSq = dx * dx + dz * dz;
        if (horizSq > (ob.canopyR + 0.5) * (ob.canopyR + 0.5)) continue;

        // Solid wooden trunk bounce
        if (by >= ob.y - 0.2 && by <= ob.y + ob.trunkH && horizSq < (ob.trunkR + ballR) * (ob.trunkR + ballR)) {
          if (this.obstacleHitCooldown <= 0) {
            const d = Math.sqrt(horizSq) || 0.001;
            const nx = dx / d;
            const nz = dz / d;
            const vn = this.ballVel.x * nx + this.ballVel.z * nz;
            if (vn < 0) {
              this.ballVel.x -= 1.7 * vn * nx;
              this.ballVel.z -= 1.7 * vn * nz;
              this.ballVel.multiplyScalar(0.62);
            }
            this.ballPos.x = ob.x + nx * (ob.trunkR + ballR + 0.04);
            this.ballPos.z = ob.z + nz * (ob.trunkR + ballR + 0.04);
            this.obstacleHitCooldown = 0.2;
            sound.playBump();
            this._spawnSplashParticles(this.ballPos, 0x78350f, 10, 3.2);
            this._showTylerCommentary('Tyler: "TIMBER!! Solid wood knock right off the trunk!"');
          }
          return;
        }

        // Leafy canopy deflection & slowdown!
        const dy = by - ob.canopyY;
        const dist3Sq = horizSq + dy * dy;
        if (dist3Sq < ob.canopyR * ob.canopyR && this.obstacleHitCooldown <= 0) {
          this.ballVel.x *= 0.42;
          this.ballVel.z *= 0.42;
          this.ballVel.y = Math.min(this.ballVel.y * 0.35, -1.5);
          this.ballSpinBack *= 0.3;
          this.obstacleHitCooldown = 0.32;
          sound.playGolfBounce('rough', 0.8);
          this._spawnSplashParticles(this.ballPos, 0x22c55e, 14, 3.6);
          this._showTylerCommentary('Tyler: "Caught the branches! Trees are 90% air... except that one."');
          return;
        }
      }
    }
  }

  _stepBallPhysics(dt) {
    const substeps = 4;
    const hDt = dt / substeps;
    const windSpeedMs = this.hole.wind.speedMph * 0.44704;
    const windX = Math.sin(this.hole.wind.angle) * windSpeedMs;
    const windZ = Math.cos(this.hole.wind.angle) * windSpeedMs;
    const normal = new THREE.Vector3();

    for (let step = 0; step < substeps; step++) {
      const m = this._getHoleGeometryMetrics(this.ballPos.x, this.ballPos.z);
      const groundY = m.height;
      const ballR = 0.068;
      const airborne = this.ballPos.y > groundY + ballR + 0.035;

      if (airborne) {
        // Real dimensionless spin-parameter golf ball aerodynamics (Cd + perpendicular Magnus Lift & Side Curve)
        const rvx = this.ballVel.x - windX;
        const rvy = this.ballVel.y;
        const rvz = this.ballVel.z - windZ;
        const speed = Math.hypot(rvx, rvy, rvz) || 0.001;
        const rhoAover2m = 0.0191; // 0.5 * rho_air * pi * r^2 / mass_ball

        const spinRatio = ((this.ballSpinBack * Math.PI) / 30) * 0.02135 / speed;
        const cd = 0.22 + 0.28 * Math.min(0.4, spinRatio);
        const cl = Math.min(0.32, 0.08 + 0.95 * spinRatio);

        const dragAccel = rhoAover2m * cd * speed;
        const liftMag = rhoAover2m * cl * speed * speed;

        const horizSpd = Math.hypot(rvx, rvz) || 0.001;
        const uy = rvy / speed;
        const liftX = -uy * (rvx / horizSpd) * liftMag;
        const liftZ = -uy * (rvz / horizSpd) * liftMag;
        const liftY = (horizSpd / speed) * liftMag;

        // Magnus Curve from Sidespin (perpendicular horizontal draw/fade/slice!)
        const rightX = -rvz / horizSpd;
        const rightZ = rvx / horizSpd;
        const sideRatio = ((this.ballSpinSide * Math.PI) / 30) * 0.02135 / speed;
        const cs = Math.max(-0.22, Math.min(0.22, sideRatio * 0.85));
        const sideAccel = rhoAover2m * cs * speed * speed;

        this.ballVel.x += (-rvx * dragAccel + liftX + rightX * sideAccel) * hDt;
        this.ballVel.z += (-rvz * dragAccel + liftZ + rightZ * sideAccel) * hDt;
        this.ballVel.y += (-9.81 - rvy * dragAccel + liftY) * hDt;

        // Realistic gentle aerodynamic spin decay
        this.ballSpinBack *= 1 - 0.06 * hDt;
        this.ballSpinSide *= 1 - 0.10 * hDt;

        this.ballPos.addScaledVector(this.ballVel, hDt);
        this._checkCourseObstacleCollisions(hDt);

        if (this.ballPos.y > this.shotApex) {
          this.shotApex = this.ballPos.y;
        }
      } else {
        // Ground contact / bounce / realistic green roll!
        this.ballPos.y = groundY + ballR;
        this.getNormal(this.ballPos.x, this.ballPos.z, normal);

        // Check Water Hazard splash!
        if (m.surface === 'water') {
          sound.playWaterSplash();
          this._spawnSplashParticles(this.ballPos, 0xbae6fd, 28, 5.5);
          this.strokes++; // +1 Penalty stroke
          this._showTylerCommentary('Tyler: "SPLASH!! That one sleeps with the Lake Accotink fish. +1 Penalty drop."');
          // Drop safely back near previous shot origin
          this.ballPos.copy(this.lastShotOrigin);
          this.ballVel.set(0, 0, 0);
          this.phase = 'settled';
          this.settleTimer = 1.35;
          return;
        }

        // First landing carry distance telemetry
        if (!this.shotLanded) {
          this.shotLanded = true;
          this.shotCarry = Math.hypot(
            this.ballPos.x - this.lastShotOrigin.x,
            this.ballPos.z - this.lastShotOrigin.z
          ) / YARD;
        }

        const vn = this.ballVel.dot(normal);
        if (vn < -1.15) {
          // Real turf/green/bunker bounce!
          const rest =
            m.surface === 'sand' ? 0.14 : m.surface === 'rough' ? 0.28 : m.surface === 'green' ? 0.42 : 0.48;
          sound.playGolfBounce(m.surface, Math.min(1, Math.abs(vn) / 14));
          if (m.surface === 'sand') {
            this._spawnSplashParticles(this.ballPos, 0xe8d9b5, 14, 3.0);
          }

          // Reflect normal velocity
          this.ballVel.addScaledVector(normal, -(1 + rest) * vn);
          // Tangential friction + backspin "bite/check" on greens!
          const spinCheck = m.surface === 'green' ? Math.min(0.45, this.ballSpinBack / 22000) : 0.08;
          const tangDamp = m.surface === 'sand' ? 0.35 : m.surface === 'rough' ? 0.62 : 0.82 - spinCheck;
          this.ballVel.x *= tangDamp;
          this.ballVel.z *= tangDamp;
          this.ballSpinBack *= 0.45;
          this.ballSpinSide *= 0.3;
        } else {
          // Rolling smoothly on terrain with real gravity slope break!
          if (vn < 0) this.ballVel.addScaledVector(normal, -vn);
          // Slope acceleration = gravity projected onto tangent plane: g - (g·n)n
          const gx = 9.81 * normal.y * normal.x;
          const gz = 9.81 * normal.y * normal.z;
          // Amplify green slope feel slightly for authentic readable Stimpmeter 10.5 break!
          const slopeMult = m.surface === 'green' ? 1.15 : 0.85;
          this.ballVel.x += gx * slopeMult * hDt;
          this.ballVel.z += gz * slopeMult * hDt;

          // Surface rolling resistance (deceleration)
          const decel =
            m.surface === 'green'
              ? 0.62
              : m.surface === 'fairway' || m.surface === 'tee'
                ? 2.2
                : m.surface === 'rough'
                  ? 5.2
                  : 8.8; // sand
          const spd = Math.hypot(this.ballVel.x, this.ballVel.z);
          if (spd > 0.001) {
            const drop = Math.min(spd, decel * hDt);
            this.ballVel.x -= (this.ballVel.x / spd) * drop;
            this.ballVel.z -= (this.ballVel.z / spd) * drop;
          }
        }

        this.ballPos.x += this.ballVel.x * hDt;
        this.ballPos.z += this.ballVel.z * hDt;
        this.ballPos.y = this.getHeight(this.ballPos.x, this.ballPos.z) + ballR;
        this._checkCourseObstacleCollisions(hDt);

        // Check Cup Capture! (Lip-out if blazing too fast, crisp drop if good pace!)
        const distToPin = Math.hypot(this.ballPos.x - this.hole.pin.x, this.ballPos.z - this.hole.pin.z);
        const rollSpeed = Math.hypot(this.ballVel.x, this.ballVel.z);
        if (distToPin < 0.16 && rollSpeed < 4.6) {
          this.ballPos.set(this.hole.pin.x, this.getHeight(this.hole.pin.x, this.hole.pin.z) - 0.04, this.hole.pin.z);
          this.ballVel.set(0, 0, 0);
          sound.playGolfCupDrop();
          this._onHoleSunk();
          return;
        }
      }
    }

    // Visual ball spin & tracer trail
    this.ballGroup.position.copy(this.ballPos);
    this.ballGroup.rotation.x -= this.ballVel.length() * dt * 2.5;

    if (this.tracerPoints.length === 0 || this.ballPos.distanceTo(this.tracerPoints[this.tracerPoints.length - 1]) > 0.85) {
      this.tracerPoints.push(this.ballPos.clone());
      if (this.tracerPoints.length > 1) {
        this.tracerLine.geometry.dispose();
        this.tracerLine.geometry = new THREE.BufferGeometry().setFromPoints(this.tracerPoints);
        this.tracerLine.visible = true;
      }
    }

    // Update live TrackMan Telemetry
    if (this.lastTelemetry) {
      const totalYds = Math.hypot(
        this.ballPos.x - this.lastShotOrigin.x,
        this.ballPos.z - this.lastShotOrigin.z
      ) / YARD;
      this.lastTelemetry.apexFt = Math.max(0, Math.round((this.shotApex - this.lastShotOrigin.y) / FOOT));
      this.lastTelemetry.carryYds = Math.round(this.shotLanded ? this.shotCarry : totalYds);
      this.lastTelemetry.totalYds = Math.round(totalYds);
      this._updateTelemetryDOM();
    }

    // Check Out of Bounds
    if (Math.abs(this.ballPos.x) > 118 || this.ballPos.z > 42 || this.ballPos.z < this.hole.pin.z - 80) {
      this.strokes++;
      sound.playReject();
      this._showTylerCommentary('Tyler: "Out of bounds into the Springfield woods! +1 Penalty, re-hitting."');
      this.ballPos.copy(this.lastShotOrigin);
      this.ballVel.set(0, 0, 0);
      this.phase = 'settled';
      this.settleTimer = 1.25;
      return;
    }

    // Check if ball has come to rest
    const totalSpd = this.ballVel.length();
    this.flightTimer += dt;
    if ((totalSpd < 0.16 && this.shotLanded && this.flightTimer > 0.55) || this.flightTimer > 14) {
      this.ballVel.set(0, 0, 0);
      this.phase = 'settled';
      this.settleTimer = 0.85;
      const distToPin = Math.hypot(this.ballPos.x - this.hole.pin.x, this.ballPos.z - this.hole.pin.z);
      const m = this._getHoleGeometryMetrics(this.ballPos.x, this.ballPos.z);
      if (distToPin < 0.42) {
        // Gimme range auto-tap-in / hype!
        this._showTylerCommentary('Tyler: "STUFFED IT! Inside two feet—tap that in for glory!"');
      } else if (m.surface === 'green') {
        this._showTylerCommentary('Tyler: "On the dance floor! Read the yellow slope beads on the green!"');
      } else if (m.surface === 'sand') {
        this._showTylerCommentary('Tyler: "Found the beach! Grab the Sand Wedge and splash it out."');
      } else if (m.surface === 'fairway') {
        this._showTylerCommentary('Tyler: "Center cut fairway! Looking like a scratch golfer out here."');
      }
    }
  }

  _onHoleSunk() {
    this.phase = 'holeComplete';
    const par = this.hole.par;
    const s = this.strokes;
    this.scores[this.holeIndex] = s;

    // Simulate Tyler Durkee's realistic hole score (par +/- 1 with occasional birdie!)
    const roll = Math.random();
    const tylerScore = Math.max(2, this.hole.tylerBaseScore + (roll < 0.25 ? -1 : roll > 0.72 ? 1 : 0));
    this.tylerScores[this.holeIndex] = tylerScore;

    const diff = s - par;
    let term = 'PAR';
    let color = '#38bdf8';
    if (s === 1) {
      term = 'HOLE-IN-ONE!!';
      color = '#facc15';
      sound.playMissionComplete();
    } else if (diff <= -2) {
      term = 'EAGLE!!';
      color = '#facc15';
      sound.playMissionComplete();
    } else if (diff === -1) {
      term = 'BIRDIE!';
      color = '#4ade80';
      sound.playMissionComplete();
    } else if (diff === 0) {
      term = 'PAR';
      color = '#38bdf8';
      sound.playPop(780);
    } else if (diff === 1) {
      term = 'BOGEY';
      color = '#fbbf24';
      sound.playPop(520);
    } else {
      term = `+${diff} OVER PAR`;
      color = '#f87171';
      sound.playPop(420);
    }

    const isLastHole = this.holeIndex >= HOLES.length - 1;
    const tylerLine =
      diff < 0
        ? `"UNBELIEVABLE ${term}!! Drinks at the clubhouse are on me!"`
        : diff === 0
          ? `"Clean par, James! I carded a ${tylerScore} on that one."`
          : `"Hey, shake it off—I shot a ${tylerScore}. Still plenty of golf left!"`;

    this._showHoleResultModal(term, color, s, tylerScore, tylerLine, isLastHole);
  }

  // === Swing Action Trigger (SPACE / Click SWING button) ===
  triggerSwingAction() {
    if (!this.active) return;
    sound.unlock();

    if (this.phase === 'aim') {
      this.phase = 'power';
      this.meterPos = 0.05;
      this.meterDir = 1;
      sound.playPop(520);
      this._syncHUD();
    } else if (this.phase === 'power') {
      this.lockedPower = Math.max(0.08, Math.min(1.0, this.meterPos));
      this.phase = 'impact';
      this.impactPos = 0.05;
      this.impactDir = 1;
      sound.playPop(680);
      this._syncHUD();
    } else if (this.phase === 'impact') {
      const offset = this.impactPos - 0.5; // -0.5..+0.5 (0 = perfect center)
      this.pendingShot = { power: this.lockedPower, offset };
      this.phase = 'swinging';
      this.swingAnimT = 0;
      this._syncHUD();
    }
  }

  cycleClub(delta) {
    if (this.phase !== 'aim') return;
    this.clubIndex = (this.clubIndex + delta + CLUBS.length) % CLUBS.length;
    sound.playPop(620);
    this._updateActiveClubMesh();
    this._updateAimPreview();
    this._syncHUD();
  }

  togglePinCam() {
    if (this.phase === 'flight') return;
    this.camView = this.camView === 'pin' ? 'address' : 'pin';
    sound.playPop(700);
    this._syncHUD();
  }

  // === Lifecycle: Start / Exit Golf Simulator ===
  start() {
    this.active = true;
    this.scores = [];
    this.tylerScores = [];
    this.lastTelemetry = null;
    this.uiRoot.classList.add('active');
    this.modalSlot.innerHTML = '';
    this._loadHole(0);
    this.onResize();
  }

  exit(completed = false) {
    this.active = false;
    this.uiRoot.classList.remove('active');
    this.modalSlot.innerHTML = '';
    const jamesTotal = this.scores.reduce((a, b) => a + b, 0);
    const tylerTotal = this.tylerScores.reduce((a, b) => a + b, 0);
    const parTotal = HOLES.reduce((a, h) => a + h.par, 0);
    if (this.cb && this.cb.onExit) {
      this.cb.onExit({
        completed,
        jamesTotal,
        tylerTotal,
        parTotal,
        beatTyler: completed && jamesTotal <= tylerTotal,
      });
    }
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  // === Main 60 FPS Simulator Update & Render ===
  update(dt) {
    if (!this.active) return;
    this.elapsed += dt;

    // 1. Continuous Aiming (Keyboard A/D or ArrowLeft/Right)
    if (this.phase === 'aim') {
      let turn = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) turn += 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) turn -= 1;
      if (turn !== 0) {
        const rate = CLUBS[this.clubIndex].type === 'putter' ? 0.55 : 0.9;
        this.aimYaw += turn * rate * dt;
        this._positionGolferAndPartner();
        this._updateAimPreview();
      }
    }

    // 2. Swing Meter Oscillations
    if (this.phase === 'power') {
      const spd = CLUBS[this.clubIndex].type === 'putter' ? 0.82 : 1.08;
      this.meterPos += this.meterDir * spd * dt;
      if (this.meterPos >= 1) {
        this.meterPos = 1;
        this.meterDir = -1;
      } else if (this.meterPos <= 0.04) {
        this.meterPos = 0.04;
        this.meterDir = 1;
      }
      // Subtle live backswing preview tied to power bar!
      this._applyGolferPose(-this.meterPos * 0.95);
      this._updateAimPreview();
      this._updateSwingMeterDOM();
    } else if (this.phase === 'impact') {
      const spd = CLUBS[this.clubIndex].type === 'putter' ? 1.15 : 1.48;
      this.impactPos += this.impactDir * spd * dt;
      if (this.impactPos >= 1) {
        this.impactPos = 1;
        this.impactDir = -1;
      } else if (this.impactPos <= 0) {
        this.impactPos = 0;
        this.impactDir = 1;
      }
      this._updateSwingMeterDOM();
    } else if (this.phase === 'swinging') {
      this.swingAnimT += dt * 4.8;
      if (this.swingAnimT < 1.0) {
        // Explosive downswing from backswing (-0.95) to impact (0.0)
        this._applyGolferPose(-0.95 * (1 - this.swingAnimT));
      } else if (this.pendingShot) {
        const shot = this.pendingShot;
        this.pendingShot = null;
        this._launchBall(shot.power, shot.offset);
      }
    } else if (this.phase === 'flight') {
      // Smooth tour follow-through hold
      this.swingAnimT = Math.min(2.2, this.swingAnimT + dt * 3.8);
      this._applyGolferPose(Math.min(1.0, (this.swingAnimT - 1.0) * 1.15));
      this._stepBallPhysics(dt);
    } else if (this.phase === 'settled') {
      this.settleTimer -= dt;
      if (this.settleTimer <= 0) {
        this._setupNextShot(false);
      }
    }

    // 3. Animate Flagstick flutter, Water ripples, Green Slope Beads, & Particles
    if (this.flagCloth) {
      this.flagCloth.rotation.y = this.hole.wind.angle - Math.PI / 2 + Math.sin(this.elapsed * 5.5) * 0.16;
    }
    for (const w of this.waterMeshes) {
      if (w.material.bumpMap) {
        w.material.bumpMap.offset.x = this.elapsed * 0.035;
        w.material.bumpMap.offset.y = this.elapsed * 0.022;
      }
    }
    if (this.greenGrid && this.greenGrid.visible) {
      for (const b of this.greenBeads) {
        b.phase = (b.phase + dt * 0.65) % 1.0;
        const travel = (b.phase - 0.5) * 2.2;
        const bx = b.baseX + b.dirX * travel * 22;
        const bz = b.baseZ + b.dirZ * travel * 22;
        b.mesh.position.set(bx, this.getHeight(bx, bz) + 0.09, bz);
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.courseGroup.remove(p.mesh);
        this.particles.splice(i, 1);
      } else {
        p.vy -= 14 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(1 - p.age / p.life);
      }
    }

    // 4. Keep Shadow Camera focused around the ball for razor-sharp shadows everywhere!
    this.sunLight.position.set(this.ballPos.x + 48, this.ballPos.y + 82, this.ballPos.z + 36);
    this.sunLight.target.position.copy(this.ballPos);
    this.sunLight.target.updateMatrixWorld();

    // 5. Dynamic Golf Simulator Camera!
    this._updateCamera(dt);

    // 6. Render realistic high-poly golf scene
    this.renderer.render(this.scene, this.camera);
  }

  _updateCamera(dt) {
    const fwdX = -Math.sin(this.aimYaw);
    const fwdZ = -Math.cos(this.aimYaw);
    const rightX = Math.cos(this.aimYaw);
    const rightZ = -Math.sin(this.aimYaw);
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    if (this.camView === 'pin') {
      // High broadcast aerial flyover inspecting the green & hazards!
      const pinY = this.getHeight(this.hole.pin.x, this.hole.pin.z);
      desiredPos.set(
        this.hole.pin.x - fwdX * 26 + rightX * 14,
        pinY + 22,
        this.hole.pin.z - fwdZ * 26 + rightZ * 14
      );
      desiredLook.set(this.hole.pin.x, pinY + 0.5, this.hole.pin.z);
    } else if (this.phase === 'flight' || this.phase === 'settled') {
      // Broadcast Ball-Tracker Chase Camera!
      const club = CLUBS[this.clubIndex];
      if (club.type === 'putter') {
        desiredPos.set(
          this.ballPos.x - fwdX * 5.2 + rightX * 1.1,
          this.ballPos.y + 2.3,
          this.ballPos.z - fwdZ * 5.2 + rightZ * 1.1
        );
        desiredLook.set(this.hole.pin.x, this.getHeight(this.hole.pin.x, this.hole.pin.z) + 0.4, this.hole.pin.z);
      } else {
        const backDist = 11.5;
        desiredPos.set(
          this.ballPos.x - fwdX * backDist + rightX * 2.5,
          Math.max(this.getHeight(this.ballPos.x, this.ballPos.z) + 3.2, this.ballPos.y + 4.2),
          this.ballPos.z - fwdZ * backDist + rightZ * 2.5
        );
        desiredLook.copy(this.ballPos).lerp(
          new THREE.Vector3(this.hole.pin.x, this.getHeight(this.hole.pin.x, this.hole.pin.z), this.hole.pin.z),
          0.22
        );
      }
    } else {
      // Behind-the-Golfer Simulator Address Camera (framing both James and Tyler Durkee cleanly above bottom deck!)
      const isPutt = CLUBS[this.clubIndex].type === 'putter';
      const back = isPutt ? 4.4 : 7.6;
      const height = isPutt ? 2.15 : 2.95;
      desiredPos.set(
        this.ballPos.x - fwdX * back - rightX * 0.35,
        this.ballPos.y + height,
        this.ballPos.z - fwdZ * back - rightZ * 0.35
      );
      const lookAhead = isPutt ? 10 : 48;
      desiredLook.set(
        this.ballPos.x + fwdX * lookAhead + rightX * 0.65,
        this.ballPos.y + (isPutt ? 0.1 : 1.05),
        this.ballPos.z + fwdZ * lookAhead + rightZ * 0.65
      );
    }

    this.camera.position.lerp(desiredPos, Math.min(1, dt * 6.5));
    this.camera.lookAt(desiredLook);
  }

  // === Simulator HUD Overlay & Modals ===
  _buildUI() {
    this.uiRoot = document.createElement('div');
    this.uiRoot.id = 'golf-ui';
    this.uiRoot.className = 'golf-ui';
    this.uiRoot.innerHTML = `
      <div class="golf-top-bar">
        <div class="golf-card golf-hole-box">
          <div class="golf-hole-num" id="golf-hole-title">HOLE 1 • PAR 3</div>
          <div class="golf-hole-sub" id="golf-hole-name">Accotink Island</div>
        </div>

        <div class="golf-card golf-dist-box">
          <div class="golf-dist-val" id="golf-dist-val">151 YDS</div>
          <div class="golf-lie-row">
            <span class="golf-lie-badge" id="golf-lie-badge">TEE</span>
            <span class="golf-wind-pill" id="golf-wind-pill">💨 6 MPH</span>
          </div>
        </div>

        <div class="golf-top-right">
          <div class="golf-card golf-score-box">
            <div class="golf-score-row"><span>JAMES</span><strong id="golf-james-score">0</strong></div>
            <div class="golf-score-row tyler"><span>TYLER</span><strong id="golf-tyler-score">0</strong></div>
          </div>
          <button id="golf-btn-cam" class="golf-mini-btn" type="button">🎯 PIN CAM</button>
          <button id="golf-btn-exit" class="golf-mini-btn danger" type="button">✕ EXIT</button>
        </div>
      </div>

      <div id="golf-tyler-banner" class="golf-tyler-banner"></div>

      <!-- TrackMan Launch Monitor Telemetry Card -->
      <div class="golf-card golf-telemetry" id="golf-telemetry">
        <div class="golf-tel-title">TRACKMAN LAUNCH MONITOR</div>
        <div class="golf-tel-grid">
          <div><span>BALL SPD</span><strong id="tel-spd">--</strong></div>
          <div><span>LAUNCH</span><strong id="tel-launch">--</strong></div>
          <div><span>BACKSPIN</span><strong id="tel-spin">--</strong></div>
          <div><span>APEX</span><strong id="tel-apex">--</strong></div>
          <div><span>CARRY</span><strong id="tel-carry">--</strong></div>
          <div><span>TOTAL</span><strong id="tel-total">--</strong></div>
        </div>
      </div>

      <!-- Bottom Simulator Controls + 3-Click Precision Swing Bar -->
      <div class="golf-bottom-deck">
        <div class="golf-club-row">
          <button id="golf-aim-left" class="golf-ctrl-btn" type="button">◀ AIM</button>
          <button id="golf-club-prev" class="golf-ctrl-btn" type="button">‹</button>
          <div class="golf-club-pill" id="golf-club-pill">
            <span id="golf-club-name">7 IRON</span>
            <small id="golf-club-carry">162 YDS • 32°</small>
          </div>
          <button id="golf-club-next" class="golf-ctrl-btn" type="button">›</button>
          <button id="golf-aim-right" class="golf-ctrl-btn" type="button">AIM ▶</button>
        </div>

        <div class="golf-meter-wrap">
          <div class="golf-meter-labels">
            <span id="golf-meter-phase">AIM &amp; PRESS SPACE / SWING</span>
            <span id="golf-meter-pct">100%</span>
          </div>
          <div class="golf-meter-track" id="golf-meter-track">
            <div class="golf-meter-sweetspot" id="golf-meter-sweetspot"></div>
            <div class="golf-meter-target" id="golf-meter-target"></div>
            <div class="golf-meter-fill" id="golf-meter-fill"></div>
            <div class="golf-meter-cursor" id="golf-meter-cursor"></div>
          </div>
        </div>

        <button id="golf-swing-btn" class="golf-swing-btn" type="button">SWING ⛳</button>
      </div>

      <div id="golf-modal-slot"></div>
    `;
    document.body.appendChild(this.uiRoot);

    this.elHoleTitle = this.uiRoot.querySelector('#golf-hole-title');
    this.elHoleName = this.uiRoot.querySelector('#golf-hole-name');
    this.elDistVal = this.uiRoot.querySelector('#golf-dist-val');
    this.elLieBadge = this.uiRoot.querySelector('#golf-lie-badge');
    this.elWindPill = this.uiRoot.querySelector('#golf-wind-pill');
    this.elJamesScore = this.uiRoot.querySelector('#golf-james-score');
    this.elTylerScore = this.uiRoot.querySelector('#golf-tyler-score');
    this.elTylerBanner = this.uiRoot.querySelector('#golf-tyler-banner');
    this.elClubName = this.uiRoot.querySelector('#golf-club-name');
    this.elClubCarry = this.uiRoot.querySelector('#golf-club-carry');
    this.elMeterPhase = this.uiRoot.querySelector('#golf-meter-phase');
    this.elMeterPct = this.uiRoot.querySelector('#golf-meter-pct');
    this.elMeterFill = this.uiRoot.querySelector('#golf-meter-fill');
    this.elMeterCursor = this.uiRoot.querySelector('#golf-meter-cursor');
    this.elMeterTarget = this.uiRoot.querySelector('#golf-meter-target');
    this.elMeterSweet = this.uiRoot.querySelector('#golf-meter-sweetspot');
    this.elSwingBtn = this.uiRoot.querySelector('#golf-swing-btn');
    this.elCamBtn = this.uiRoot.querySelector('#golf-btn-cam');
    this.modalSlot = this.uiRoot.querySelector('#golf-modal-slot');

    this.uiRoot.querySelector('#golf-club-prev').addEventListener('click', () => this.cycleClub(-1));
    this.uiRoot.querySelector('#golf-club-next').addEventListener('click', () => this.cycleClub(1));
    this.uiRoot.querySelector('#golf-btn-cam').addEventListener('click', () => this.togglePinCam());
    this.uiRoot.querySelector('#golf-btn-exit').addEventListener('click', () => this.exit(false));
    this.elSwingBtn.addEventListener('click', () => this.triggerSwingAction());

    // Aim hold buttons for touch & mouse
    const bindAimHold = (sel, keyCode) => {
      const btn = this.uiRoot.querySelector(sel);
      const down = (e) => { e.preventDefault(); this.keys.add(keyCode); };
      const up = () => this.keys.delete(keyCode);
      btn.addEventListener('mousedown', down);
      btn.addEventListener('touchstart', down, { passive: false });
      window.addEventListener('mouseup', up);
      window.addEventListener('touchend', up);
    };
    bindAimHold('#golf-aim-left', 'KeyA');
    bindAimHold('#golf-aim-right', 'KeyD');
  }

  _bindInputs() {
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        this.keys.add(e.code);
        if (e.code === 'Space' || e.code === 'Enter') {
          this.triggerSwingAction();
        } else if (e.code === 'KeyQ' || e.code === 'ArrowUp') {
          this.cycleClub(-1);
        } else if (e.code === 'KeyE' || e.code === 'ArrowDown') {
          this.cycleClub(1);
        } else if (e.code === 'KeyV') {
          this.togglePinCam();
        } else if (e.code === 'Escape') {
          this.exit(false);
        }
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Drag anywhere on canvas to fine-tune aim!
    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', (e) => {
      if (!this.active || this.phase !== 'aim') return;
      this.draggingAim = true;
      this.dragLastX = e.clientX;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.active || !this.draggingAim || this.phase !== 'aim') return;
      const dx = e.clientX - this.dragLastX;
      this.dragLastX = e.clientX;
      this.aimYaw -= dx * 0.0032;
      this._positionGolferAndPartner();
      this._updateAimPreview();
    });
    window.addEventListener('mouseup', () => {
      this.draggingAim = false;
    });
  }

  _showTylerCommentary(text) {
    this.elTylerBanner.textContent = text;
    this.elTylerBanner.classList.add('show');
    clearTimeout(this._commentTimer);
    this._commentTimer = setTimeout(() => {
      this.elTylerBanner.classList.remove('show');
    }, 4400);
  }

  _updateTelemetryDOM() {
    const t = this.lastTelemetry;
    if (!t) return;
    this.uiRoot.querySelector('#tel-spd').textContent = `${t.ballSpeedMph} mph`;
    this.uiRoot.querySelector('#tel-launch').textContent = `${t.launchDeg}°`;
    this.uiRoot.querySelector('#tel-spin').textContent = `${t.spinRpm}`;
    this.uiRoot.querySelector('#tel-apex').textContent = `${t.apexFt} ft`;
    this.uiRoot.querySelector('#tel-carry').textContent = `${t.carryYds} yd`;
    this.uiRoot.querySelector('#tel-total').textContent = `${t.totalYds} yd`;
  }

  _updateSwingMeterDOM() {
    if (this.phase === 'impact') {
      this.elMeterSweet.style.display = 'block';
      this.elMeterTarget.style.display = 'none';
      this.elMeterFill.style.width = `${Math.round(this.lockedPower * 100)}%`;
      this.elMeterFill.style.opacity = '0.35';
      this.elMeterCursor.style.left = `${this.impactPos * 100}%`;
      this.elMeterCursor.style.display = 'block';
      this.elMeterPct.textContent = 'HIT CENTER!';
    } else {
      const rec = this._computeRecommendedPower();
      this.elMeterSweet.style.display = 'none';
      this.elMeterTarget.style.display = 'block';
      this.elMeterTarget.style.left = `${rec * 100}%`;
      this.elMeterFill.style.opacity = '1';
      const val = this.phase === 'power' ? this.meterPos : rec;
      this.elMeterFill.style.width = `${Math.round(val * 100)}%`;
      this.elMeterCursor.style.left = `${val * 100}%`;
      this.elMeterCursor.style.display = this.phase === 'power' ? 'block' : 'none';
      this.elMeterPct.textContent = `${Math.round(val * 100)}%`;
    }
  }

  _syncHUD() {
    const h = this.hole;
    const club = CLUBS[this.clubIndex];
    const distMeters = Math.hypot(h.pin.x - this.ballPos.x, h.pin.z - this.ballPos.z);

    this.elHoleTitle.textContent = `HOLE ${h.number}/3 • PAR ${h.par} • STROKE ${this.strokes + 1}`;
    this.elHoleName.textContent = h.name;
    this.elDistVal.textContent =
      distMeters < 22 ? `${Math.max(1, Math.round(distMeters / FOOT))} FT` : `${Math.round(distMeters / YARD)} YDS`;

    this.elLieBadge.textContent = this.currentSurface.toUpperCase();
    this.elLieBadge.className = `golf-lie-badge lie-${this.currentSurface}`;

    const windDirs = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
    const dirIdx = Math.round((((this.hole.wind.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
    this.elWindPill.textContent = `💨 ${h.wind.speedMph} MPH ${windDirs[dirIdx]}`;

    const jTot = this.scores.reduce((a, b) => a + b, 0) + this.strokes;
    const tTot = this.tylerScores.reduce((a, b) => a + b, 0);
    this.elJamesScore.textContent = `${jTot}`;
    this.elTylerScore.textContent = `${tTot}`;

    this.elClubName.textContent = club.name.toUpperCase();
    this.elClubCarry.textContent =
      club.type === 'putter' ? 'STIMP 10.5 GREEN' : `${club.carryYds} YDS • ${club.loft}° LOFT`;

    this.elCamBtn.textContent = this.camView === 'pin' ? '⛳ GOLFER CAM' : '🎯 PIN CAM';

    if (this.phase === 'aim') {
      this.elMeterPhase.textContent = '1. AIM (A/D) • TAP SWING TO START';
      this.elSwingBtn.textContent = 'SWING ⛳';
      this.elSwingBtn.disabled = false;
    } else if (this.phase === 'power') {
      this.elMeterPhase.textContent = '2. LOCK POWER AT GOLD TICK!';
      this.elSwingBtn.textContent = 'LOCK POWER!';
      this.elSwingBtn.disabled = false;
    } else if (this.phase === 'impact') {
      this.elMeterPhase.textContent = '3. STRIKE GREEN SWEET-SPOT!';
      this.elSwingBtn.textContent = 'IMPACT!!';
      this.elSwingBtn.disabled = false;
    } else {
      this.elMeterPhase.textContent = 'BALL IN FLIGHT • TRACKMAN ACTIVE';
      this.elSwingBtn.textContent = 'WATCHING...';
      this.elSwingBtn.disabled = true;
    }

    this._updateSwingMeterDOM();
  }

  _showHoleResultModal(term, color, jamesScore, tylerScore, tylerLine, isLastHole) {
    const parTotal = HOLES.reduce((a, h) => a + h.par, 0);
    const jTot = this.scores.reduce((a, b) => a + b, 0);
    const tTot = this.tylerScores.reduce((a, b) => a + b, 0);

    const rowsHtml = HOLES.map((h, i) => {
      const js = this.scores[i] !== undefined ? this.scores[i] : '-';
      const ts = this.tylerScores[i] !== undefined ? this.tylerScores[i] : '-';
      return `<tr><td>Hole ${h.number} (${h.name})</td><td>${h.par}</td><td><strong>${js}</strong></td><td>${ts}</td></tr>`;
    }).join('');

    this.modalSlot.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card golf-result-card">
          <div class="golf-res-kicker">SPRINGFIELD COUNTRY CLUB • HOLE ${this.hole.number} COMPLETE</div>
          <div class="golf-res-term" style="color:${color};">${term} (${jamesScore})</div>
          <p class="golf-res-quote">🏌️ Tyler Durkee: ${tylerLine}</p>

          <table class="golf-scorecard">
            <thead>
              <tr><th>HOLE</th><th>PAR</th><th>JAMES</th><th>TYLER</th></tr>
            </thead>
            <tbody>
              ${rowsHtml}
              <tr class="total-row">
                <td>TOTAL</td><td>${parTotal}</td><td><strong>${jTot}</strong></td><td>${tTot}</td>
              </tr>
            </tbody>
          </table>

          <div class="modal-actions" style="background:transparent;padding:12px 0 0;">
            ${
              isLastHole
                ? `<button id="golf-btn-finish" class="modal-btn btn-success">Finish Round &amp; Return to Springfield 🏆</button>`
                : `<button id="golf-btn-next-hole" class="modal-btn btn-success">Next Tee: Hole ${this.hole.number + 1} ▶</button>`
            }
          </div>
        </div>
      </div>
    `;

    if (isLastHole) {
      this.modalSlot.querySelector('#golf-btn-finish').addEventListener('click', () => {
        sound.playMissionComplete();
        this.exit(true);
      });
    } else {
      this.modalSlot.querySelector('#golf-btn-next-hole').addEventListener('click', () => {
        sound.playPop(740);
        this.modalSlot.innerHTML = '';
        this._loadHole(this.holeIndex + 1);
      });
    }
  }
}
