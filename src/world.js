import * as THREE from 'three';
import { sharedBlobShadowTex } from './player.js';
import { sound } from './audio.js';

function flatMat(color, opts = {}) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
}

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function createSignTexture(title, subtitle, bgColor, borderColor, textColor = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 14;
  drawRoundRect(ctx, 10, 10, 492, 140, 24);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 44px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, 256, subtitle ? 64 : 82);

  if (subtitle) {
    ctx.font = '700 24px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(subtitle, 256, 114);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createFloatingSign(title, subtitle, bgColor, borderColor, width = 9.5, height = 3.0) {
  const tex = createSignTexture(title, subtitle, bgColor, borderColor);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(width, height, 1);
  return sprite;
}

function createSpeechBubble(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 460;
  canvas.height = 110;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 8;
  drawRoundRect(ctx, 12, 10, 436, 78, 22);
  ctx.fill();
  ctx.stroke();

  // Speech tail
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(215, 84);
  ctx.lineTo(245, 84);
  ctx.lineTo(230, 106);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 28px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 230, 50);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.6, 1.1, 1);
  return sprite;
}

export class SpringfieldWorld {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.bounds = { minX: -72, maxX: 72, minZ: -74, maxZ: 74 };
    this.colliders = [];
    this.npcs = [];
    this.parkedCars = [];
    this.floatingSigns = [];
    this.benchPressSpots = [];
    this.clouds = [];

    // Landmark positions for mini-map and missions
    this.landmarks = [
      { id: 'home', name: 'Home Base', x: -24, z: 54, color: '#22c55e' },
      { id: 'costco', name: 'Costco', x: -36, z: -56, color: '#ef4444' },
      { id: 'abc', name: 'VA ABC', x: 35, z: -56, color: '#f59e0b' },
      { id: 'gym', name: 'The Gym', x: 33, z: 56, color: '#3b82f6' },
      { id: 'lake', name: 'Lake Accotink', x: 0, z: 0, color: '#06b6d4' },
    ];

    // Key mission coordinates
    this.spots = {
      fal: new THREE.Vector3(-21, 0, 50),
      kitchenCounter: new THREE.Vector3(-29, 0, 51.5),
      kitchenZone: new THREE.Vector3(-29, 0, 49.0),
      costcoBulk: new THREE.Vector3(-44, 0, -54.5),
      costcoReturns: new THREE.Vector3(-29, 0, -54.5),
      abcLot: new THREE.Vector3(35, 0, -48.5),
      abcBottle: new THREE.Vector3(42, 0, -49.5),
      calfMachine: new THREE.Vector3(41.5, 0, 57.5),
      calfZone: new THREE.Vector3(41.5, 0, 55.2),
      roverStart: new THREE.Vector3(-25, 0, 14),
      roverCheckpoints: [
        new THREE.Vector3(-24, 0, -14),
        new THREE.Vector3(16, 0, -18),
        new THREE.Vector3(24, 0, 12),
        new THREE.Vector3(-6, 0, 20),
      ],
    };

    this._buildSkyAndClouds();
    this._buildTerrainAndRoads();
    this._buildHomeBase();
    this._buildCostco();
    this._buildVirginiaABC();
    this._buildGym();
    this._buildLakeAccotink();
    this._buildPerimeterFoliage();
    this._buildPhysicsPropsAndRamp();
    if (this.physics) {
      this.physics.addPerimeterBounds(this.bounds);
    }
  }

  addCollider(minX, maxX, minZ, maxZ, height = 6) {
    this.colliders.push({ minX, maxX, minZ, maxZ });
    if (this.physics) {
      const w = maxX - minX;
      const d = maxZ - minZ;
      this.physics.addStaticBox((minX + maxX) / 2, height / 2, (minZ + maxZ) / 2, w, height, d);
    }
  }

  _buildSkyAndClouds() {
    // Procedural sunny Virginia sky dome (vertical gradient canvas texture)
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 256;
    const ctx = skyCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#1d4ed8');
    grad.addColorStop(0.42, '#38bdf8');
    grad.addColorStop(0.68, '#bae6fd');
    grad.addColorStop(1.0, '#fef3c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);

    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(185, 16, 12),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(skyDome);

    // Fluffy low-poly clouds drifting overhead
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    const cloudSpots = [
      [-45, 34, -30, 1.3],
      [28, 38, -42, 1.15],
      [55, 32, 12, 1.4],
      [-52, 36, 35, 1.2],
      [6, 40, 48, 1.35],
      [-15, 35, -60, 1.1],
    ];
    cloudSpots.forEach(([x, y, z, s], idx) => {
      const g = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4, 0), cloudMat);
      const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.5, 0), cloudMat);
      b2.position.set(2.8, -0.5, 0.4);
      const b3 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.3, 0), cloudMat);
      b3.position.set(-2.7, -0.4, -0.3);
      g.add(b1, b2, b3);
      g.scale.set(s * 1.4, s * 0.65, s);
      g.position.set(x, y, z);
      this.scene.add(g);
      this.clouds.push({ group: g, speed: 0.8 + (idx % 3) * 0.35 });
    });
  }

  _buildPhysicsPropsAndRamp() {
    if (!this.physics) return;

    // 1. Stunt Jump Ramp on South Springfield Blvd (launch the Black Camry!)
    const rampX = 4;
    const rampZ = 38;
    const rampW = 5.4;
    const rampLen = 7.4;
    const rampThick = 0.55;
    const rampTilt = 0.24; // Smooth launch angle (~13.8 degrees)
    const rampMesh = new THREE.Mesh(
      new THREE.BoxGeometry(rampLen, rampThick, rampW),
      flatMat(0xf59e0b)
    );
    rampMesh.position.set(rampX, 0.62, rampZ);
    rampMesh.rotation.z = rampTilt;
    this.scene.add(rampMesh);

    // Bold black/yellow hazard chevron stripe on top of ramp
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(rampLen * 0.85, 0.06, 0.8),
      new THREE.MeshBasicMaterial({ color: 0x111827 })
    );
    stripe.position.set(rampX, 0.92, rampZ);
    stripe.rotation.z = rampTilt;
    this.scene.add(stripe);

    this.physics.addStaticBox(rampX, 0.62, rampZ, rampLen, rampThick, rampW, 0, 0, rampTilt);

    // Helper: Traffic Cone (knockable + blastable with Loud Talker!)
    const addCone = (x, z) => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), flatMat(0x1e293b));
      base.position.y = -0.32;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 7), flatMat(0xf97316));
      cone.position.y = 0.04;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.14, 7), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      band.position.y = 0.08;
      g.add(base, cone, band);
      this.scene.add(g);
      this.physics.addDynamicProp(g, { x: 0.26, y: 0.36, z: 0.26 }, { mass: 3.5, x, y: 0.38, z });
    };

    // Helper: Costco Shopping Cart (knockable!)
    const addCart = (x, z, yaw = 0) => {
      const g = new THREE.Group();
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.52, 1.05), flatMat(0xdc2626));
      basket.position.y = 0.24;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.95), flatMat(0x94a3b8));
      frame.position.y = -0.22;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.08), flatMat(0x1d4ed8));
      handle.position.set(0, 0.55, -0.5);
      g.add(basket, frame, handle);
      this.scene.add(g);
      this.physics.addDynamicProp(g, { x: 0.4, y: 0.48, z: 0.54 }, { mass: 7.5, x, y: 0.52, z, yaw });
    };

    // Helper: Seltzer Box / Bourbon Cooler prop
    const addBoxProp = (x, z, color, w = 0.78, h = 0.56, d = 0.54, mass = 5.5, y = 0.32) => {
      const g = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flatMat(color));
      const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04), flatMat(0xf8fafc));
      lid.position.y = h / 2;
      g.add(box, lid);
      this.scene.add(g);
      this.physics.addDynamicProp(g, { x: w / 2, y: h / 2, z: d / 2 }, { mass, x, y, z });
    };

    // Scatter interactive physics props across Springfield!
    // Home Base driveway recycling & trash bins
    addBoxProp(-7.8, 46.5, 0x2563eb, 0.65, 0.95, 0.65, 6, 0.5);
    addBoxProp(-6.9, 46.5, 0x334155, 0.65, 0.95, 0.65, 6, 0.5);

    // Stunt ramp flanking cones
    addCone(0.2, 34.8);
    addCone(0.2, 41.2);
    addCone(8.2, 34.8);
    addCone(8.2, 41.2);

    // Costco shopping carts & seltzer crate pyramid in lot
    addCart(-38, -46.5, 0.15);
    addCart(-36.5, -46.5, -0.1);
    addCart(-35, -46.5, 0.05);
    addBoxProp(-31.5, -47.5, 0x0ea5e9, 0.8, 0.5, 0.55, 4.5, 0.3);
    addBoxProp(-31.5, -47.5, 0x22c55e, 0.8, 0.5, 0.55, 4.5, 0.85);
    addBoxProp(-30.5, -47.5, 0xf43f5e, 0.8, 0.5, 0.55, 4.5, 0.3);

    // VA ABC Bourbon Tater coolers & cones
    addBoxProp(27.5, -53.8, 0xdc2626, 0.85, 0.55, 0.52, 6, 0.32);
    addBoxProp(41.2, -54.2, 0x0284c7, 0.85, 0.55, 0.52, 6, 0.32);
    addCone(25.5, -46.0);
    addCone(44.0, -46.0);

    // Gym outdoor cones & medicine balls
    addCone(21.5, 47.0);
    addCone(44.5, 47.0);
    addBoxProp(23.2, 48.2, 0x1e293b, 0.65, 0.65, 0.65, 8, 0.36);
  }

  _addBox(w, h, d, color, x, y, z, collide = false) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flatMat(color));
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    if (collide) {
      this.addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
    }
    return mesh;
  }

  _buildTerrainAndRoads() {
    // Lush bright Virginia grass
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(190, 190),
      flatMat(0x65a34e)
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    this.scene.add(ground);

    const asphaltMat = flatMat(0x334155);
    const sidewalkMat = flatMat(0xcbd5e1);
    const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const whiteStripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

    const addRoad = (w, d, x, z, y = 0.02, mat = asphaltMat) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      this.scene.add(m);
    };

    // Outer loop sidewalks (slightly wider under roads)
    addRoad(124, 15.6, 0, -38, 0.015, sidewalkMat); // North
    addRoad(124, 15.6, 0, 38, 0.015, sidewalkMat);  // South
    addRoad(15.6, 91, -54, 0, 0.015, sidewalkMat);  // West
    addRoad(15.6, 91, 54, 0, 0.015, sidewalkMat);   // East

    // Main paved asphalt loop roads (11m wide)
    addRoad(119, 11, 0, -38, 0.025); // North Blvd
    addRoad(119, 11, 0, 38, 0.025);  // South Blvd
    addRoad(11, 87, -54, 0, 0.025);  // West Ave
    addRoad(11, 87, 54, 0, 0.025);   // East Ave

    // Dashed yellow centerlines (gapped cleanly at every crosswalk intersection!)
    const nearCrosswalkX = (x, list) => list.some((cx) => Math.abs(x - cx) < 5.2);
    for (let x = -48; x <= 48; x += 6) {
      if (!nearCrosswalkX(x, [-36, 35])) {
        addRoad(3.0, 0.28, x, -38, 0.034, yellowLineMat);
      }
      if (!nearCrosswalkX(x, [-22, 32])) {
        addRoad(3.0, 0.28, x, 38, 0.034, yellowLineMat);
      }
    }
    for (let z = -30; z <= 30; z += 6) {
      if (Math.abs(z) >= 5.2) {
        addRoad(0.28, 3.0, -54, z, 0.034, yellowLineMat);
        addRoad(0.28, 3.0, 54, z, 0.034, yellowLineMat);
      }
    }

    // Painted crosswalks cleanly raised above asphalt & centerlines (zero z-fighting!)
    const addCrosswalk = (x, z, vertical = false) => {
      for (let i = -3; i <= 3; i++) {
        if (vertical) {
          addRoad(2.8, 0.72, x, z + i * 1.4, 0.046, whiteStripeMat);
        } else {
          addRoad(0.72, 2.8, x + i * 1.4, z, 0.046, whiteStripeMat);
        }
      }
    };
    addCrosswalk(-22, 38, false);
    addCrosswalk(32, 38, false);
    addCrosswalk(-36, -38, false);
    addCrosswalk(35, -38, false);
    addCrosswalk(-54, 0, true);
    addCrosswalk(54, 0, true);

    // Park pedestrian connector paths from roads to Lake Accotink loop
    addRoad(4.4, 15, -25, 27, 0.022, sidewalkMat);
    addRoad(4.4, 15, 24, 27, 0.022, sidewalkMat);
    addRoad(4.4, 15, -24, -27, 0.022, sidewalkMat);
    addRoad(4.4, 15, 24, -27, 0.022, sidewalkMat);
  }

  _buildHomeBase() {
    // Paved driveway (Camry spawns at -12.5, 49.5)
    const drive = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 16), flatMat(0x475569));
    drive.rotation.x = -Math.PI / 2;
    drive.position.set(-12.5, 0.026, 51);
    this.scene.add(drive);

    // Front walkway & patio
    const patio = new THREE.Mesh(new THREE.PlaneGeometry(17, 9), flatMat(0xe2e8f0));
    patio.rotation.x = -Math.PI / 2;
    patio.position.set(-25.5, 0.028, 50.5);
    this.scene.add(patio);

    // Main Suburban Townhouse/House body
    this._addBox(18, 7.2, 10, 0xfef3c7, -23, 3.6, 61.5, true); // Warm cream siding
    // Garage wing behind driveway
    this._addBox(8.5, 5.2, 8.5, 0xfde68a, -12.5, 2.6, 62.2, true);
    this._addBox(6.4, 3.6, 0.3, 0xf8fafc, -12.5, 1.8, 57.9, false); // Garage door

    // Pitched roof (triangular prism via 4-sided cone/cylinder)
    const roofGeo = new THREE.ConeGeometry(13.5, 4.4, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, flatMat(0x475569));
    roof.position.set(-23, 9.4, 61.5);
    roof.scale.set(1.08, 1, 0.72);
    this.scene.add(roof);

    // Front door & colonial shutters
    this._addBox(1.8, 3.1, 0.25, 0x7f1d1d, -21, 1.55, 56.4);
    [-27, -17.5].forEach((wx) => {
      this._addBox(1.9, 1.9, 0.2, 0x38bdf8, wx, 4.6, 56.4);
      this._addBox(0.4, 1.95, 0.24, 0x1e293b, wx - 1.15, 4.6, 56.4);
      this._addBox(0.4, 1.95, 0.24, 0x1e293b, wx + 1.15, 4.6, 56.4);
    });

    // Front porch overhang & columns
    this._addBox(7.2, 0.35, 3.2, 0xf8fafc, -21, 3.6, 55.0);
    this._addBox(0.35, 3.5, 0.35, 0xf8fafc, -24.2, 1.75, 53.7);
    this._addBox(0.35, 3.5, 0.35, 0xf8fafc, -17.8, 1.75, 53.7);

    // === OPEN-CONCEPT KITCHEN ZONE (Sunday Meal Prep) ===
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 6.2), flatMat(0xf1f5f9));
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(-29.5, 0.032, 52.5);
    this.scene.add(tile);

    // Kitchen island counter where 8 Tupperware containers stack!
    this._addBox(4.2, 1.05, 1.5, 0x334155, -29, 0.525, 51.5, true);
    this._addBox(4.4, 0.14, 1.7, 0xe2e8f0, -29, 1.1, 51.5); // Granite top

    // Fridge & stove against house wall
    this._addBox(1.5, 3.1, 1.4, 0xcbd5e1, -32.2, 1.55, 55.5, true); // Stainless fridge
    this._addBox(1.6, 1.4, 1.3, 0x475569, -29.2, 0.7, 55.5, true); // Stove

    // Mailbox near sidewalk
    this._addBox(0.2, 1.3, 0.2, 0x78350f, -17, 0.65, 46.2);
    this._addBox(0.45, 0.35, 0.7, 0x1e293b, -17, 1.4, 46.2);

    // Fal (Fiancée NPC) standing near front porch
    const falNpc = this._createNPC({
      name: 'Fal',
      x: this.spots.fal.x,
      z: this.spots.fal.z,
      yaw: Math.PI,
      shirtColor: 0x0d9488, // Stylish teal knit sweater
      pantsColor: 0x1e3a8a,
      hairColor: 0xd97706, // Warm golden-blonde hair
      longHair: true,
      bubbleText: '"Right, James, lovely..."',
    });
    this.falNpc = falNpc;

    // Floating 3D sign above Home Base
    const sign = createFloatingSign('HOME BASE', 'JAMES & FAL • KITCHEN', '#15803d', '#ffffff', 9.2, 2.9);
    sign.position.set(-22, 13.0, 58);
    this.scene.add(sign);
    this.floatingSigns.push({ sprite: sign, baseY: 13.0, phase: 0 });
  }

  _buildCostco() {
    // Huge parking lot
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(46, 22), flatMat(0x475569));
    lot.rotation.x = -Math.PI / 2;
    lot.position.set(-36, 0.026, -49);
    this.scene.add(lot);

    // White parking lines
    for (let x = -54; x <= -18; x += 4.5) {
      const line = new THREE.Mesh(
        new THREE.PlaneGeometry(0.18, 5.5),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc })
      );
      line.rotation.x = -Math.PI / 2;
      line.position.set(x, 0.032, -46.5);
      this.scene.add(line);
    }

    // Massive Costco Warehouse (cutaway open front so James walks smoothly inside!)
    // Back wall, Left wall, Right wall, Roof canopy
    this._addBox(34, 9.5, 2.0, 0xe2e8f0, -36, 4.75, -66.5, true); // Back wall
    this._addBox(2.0, 9.5, 16, 0xe2e8f0, -52, 4.75, -58.5, true); // Left wall
    this._addBox(2.0, 9.5, 16, 0xe2e8f0, -20, 4.75, -58.5, true); // Right wall

    // Iconic red & blue Costco warehouse facade fascia
    this._addBox(34, 2.4, 1.4, 0xdc2626, -36, 9.0, -51.2); // Bold red header
    this._addBox(34, 0.85, 1.5, 0x1d4ed8, -36, 7.55, -51.2); // Blue stripe
    this._addBox(34, 0.6, 15, 0x94a3b8, -36, 10.2, -59); // Roof slab

    // Concrete warehouse floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(31, 15), flatMat(0xd1d5db));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(-36, 0.032, -58.5);
    this.scene.add(floor);

    // === MEAT & SELTZER BULK AISLE (Left side inside Costco) ===
    // Pallet racks
    this._addBox(6.8, 3.8, 2.2, 0xea580c, -45, 1.9, -62.5, true);
    // Bulk Meat packs stacked
    this._addBox(2.2, 0.7, 1.5, 0xb91c1c, -46.8, 1.5, -60.5);
    this._addBox(2.0, 0.65, 1.4, 0xdc2626, -46.8, 2.2, -60.5);
    // Seltzer pallet tower
    [0x0ea5e9, 0x22c55e, 0xf43f5e, 0x8b5cf6].forEach((c, idx) => {
      this._addBox(1.8, 0.65, 1.4, c, -43.2, 0.4 + idx * 0.68, -60.5);
    });

    const bulkSign = createFloatingSign('BULK MEAT & SELTZER', 'BUY HERE', '#b91c1c', '#fef08a', 6.2, 1.9);
    bulkSign.position.set(-44.5, 5.2, -60.2);
    this.scene.add(bulkSign);
    this.floatingSigns.push({ sprite: bulkSign, baseY: 5.2, phase: 1.2 });

    // === RETURNS COUNTER (15 ft to the right!) ===
    this._addBox(6.4, 1.25, 1.6, 0x1d4ed8, -28.5, 0.625, -60.5, true);
    this._addBox(6.6, 0.16, 1.8, 0xf8fafc, -28.5, 1.3, -60.5);
    const retSign = createFloatingSign('RETURNS', 'NO QUESTIONS ASKED', '#dc2626', '#ffffff', 5.8, 1.8);
    retSign.position.set(-28.5, 5.2, -60.5);
    this.scene.add(retSign);
    this.floatingSigns.push({ sprite: retSign, baseY: 5.2, phase: 2.3 });

    // Costco Returns Clerk NPC
    this._createNPC({
      name: 'Costco Clerk',
      x: -28.5,
      z: -62.2,
      yaw: 0,
      shirtColor: 0xdc2626,
      pantsColor: 0x1e293b,
      hairColor: 0x451a03,
    });

    // Parked cars in Costco lot (can flash alarms!)
    this._spawnParkedCar(-51, -46.5, 0, 0x94a3b8);
    this._spawnParkedCar(-46.5, -46.5, 0, 0x2563eb);
    this._spawnParkedCar(-24, -46.5, 0, 0xf8fafc);

    // Main floating Warehouse sign
    const sign = createFloatingSign('SPRINGFIELD COSTCO', 'WHOLESALE • ARBITRAGE', '#dc2626', '#1d4ed8', 11.5, 3.3);
    sign.position.set(-36, 13.8, -55);
    this.scene.add(sign);
    this.floatingSigns.push({ sprite: sign, baseY: 13.8, phase: 0.7 });
  }

  _buildVirginiaABC() {
    // Strip-mall parking lot
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(38, 22), flatMat(0x475569));
    lot.rotation.x = -Math.PI / 2;
    lot.position.set(35, 0.026, -49);
    this.scene.add(lot);

    // Parking stripes
    for (let x = 20; x <= 50; x += 5) {
      const line = new THREE.Mesh(
        new THREE.PlaneGeometry(0.18, 5.5),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc })
      );
      line.rotation.x = -Math.PI / 2;
      line.position.set(x, 0.032, -55.5);
      this.scene.add(line);
    }

    // Brick strip-mall storefront
    this._addBox(28, 7.0, 9.5, 0x9a3412, 35, 3.5, -63.5, true); // Classic VA red brick
    this._addBox(28.6, 1.3, 10.2, 0x1e293b, 35, 7.4, -63.5); // Parapet trim

    // Glowing storefront windows & green ABC awning
    this._addBox(22, 1.0, 2.2, 0x065f46, 35, 4.4, -58.0); // Classic VA ABC deep green awning
    this._addBox(6.5, 3.0, 0.25, 0x93c5fd, 28, 2.0, -58.65);
    this._addBox(6.5, 3.0, 0.25, 0x93c5fd, 42, 2.0, -58.65);
    this._addBox(2.6, 3.2, 0.25, 0x0f172a, 35, 1.6, -58.65); // Entrance doors

    // Glowing VA ABC storefront sign
    const abcGlow = createFloatingSign('VA ABC', 'BOURBON ALLOCATION DAY', '#065f46', '#facc15', 8.0, 2.5);
    abcGlow.position.set(35, 7.8, -58.0);
    this.scene.add(abcGlow);

    // High floating banner
    const hqSign = createFloatingSign('VIRGINIA ABC', 'CAPITAL TATER SOCIETY HQ', '#92400e', '#facc15', 11.0, 3.2);
    hqSign.position.set(35, 12.6, -61);
    this.scene.add(hqSign);
    this.floatingSigns.push({ sprite: hqSign, baseY: 12.6, phase: 1.8 });

    // Bourbon-hunter Tater NPCs loitering in the parking lot!
    this._createNPC({
      name: 'Tater Kyle',
      x: 29,
      z: -54.2,
      yaw: 0.4,
      shirtColor: 0x3b82f6,
      pantsColor: 0x78716c,
      hairColor: 0x713f12,
      bubbleText: '"Any Blanton\'s left?"',
    });
    this._createNPC({
      name: 'Tater Brad',
      x: 39.5,
      z: -54.8,
      yaw: -0.5,
      shirtColor: 0x16a34a,
      pantsColor: 0x1e293b,
      hairColor: 0x1c1917,
    });
    this._createNPC({
      name: 'Tater Chad',
      x: 32.5,
      z: -55.8,
      yaw: 0.1,
      shirtColor: 0xf97316,
      pantsColor: 0x334155,
      hairColor: 0x92400e,
    });

    // Parked cars in VA ABC lot
    this._spawnParkedCar(22.5, -55.5, 0, 0x1e293b);
    this._spawnParkedCar(47.5, -55.5, 0, 0xb91c1c);
    this._spawnParkedCar(47.5, -45.5, Math.PI / 2, 0xe2e8f0);
  }

  _buildGym() {
    // Open-air modern low-poly gym pavilion!
    const lot = new THREE.Mesh(new THREE.PlaneGeometry(36, 26), flatMat(0x475569));
    lot.rotation.x = -Math.PI / 2;
    lot.position.set(33, 0.024, 57);
    this.scene.add(lot);

    // Rubber gym mat floor + green sprint turf strip
    const matFloor = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), flatMat(0x1e293b));
    matFloor.rotation.x = -Math.PI / 2;
    matFloor.position.set(33, 0.032, 58);
    this.scene.add(matFloor);

    const turf = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.2), flatMat(0x16a34a));
    turf.rotation.x = -Math.PI / 2;
    turf.position.set(33, 0.038, 52.5);
    this.scene.add(turf);

    // Modern steel frame pavilion pillars + back wall (open front for clear camera!)
    this._addBox(24, 7.5, 1.2, 0x334155, 33, 3.75, 66.2, true); // Back wall
    this._addBox(24.8, 0.8, 16.8, 0x0f172a, 33, 7.9, 58); // Roof canopy
    this._addBox(24.8, 0.4, 17.0, 0x3b82f6, 33, 8.4, 58); // Blue accent trim
    // Corner steel pillars
    [21.4, 44.6].forEach((px) => {
      this._addBox(0.7, 7.5, 0.7, 0x64748b, px, 3.75, 50.2, true);
      this._addBox(0.7, 7.5, 0.7, 0x64748b, px, 3.75, 65.5);
    });

    // === 3 BENCH PRESS STATIONS (Walking near triggers "No, James. Not chest day.") ===
    const benchCoords = [
      [25.5, 57.5],
      [30.5, 57.5],
      [35.5, 57.5],
    ];
    benchCoords.forEach(([bx, bz]) => {
      // Bench pad
      this._addBox(0.75, 0.25, 2.2, 0xef4444, bx, 0.75, bz);
      this._addBox(0.55, 0.65, 0.25, 0x94a3b8, bx, 0.35, bz - 0.8);
      this._addBox(0.55, 0.65, 0.25, 0x94a3b8, bx, 0.35, bz + 0.8);
      // Rack uprights
      this._addBox(0.14, 1.9, 0.14, 0xcbd5e1, bx - 0.7, 0.95, bz + 0.75);
      this._addBox(0.14, 1.9, 0.14, 0xcbd5e1, bx + 0.7, 0.95, bz + 0.75);
      // Loaded barbell + 45lb plates
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 2.5, 8),
        flatMat(0xe2e8f0)
      );
      bar.rotation.z = Math.PI / 2;
      bar.position.set(bx, 1.65, bz + 0.75);
      this.scene.add(bar);

      [-1.02, 1.02].forEach((ox) => {
        const plate = new THREE.Mesh(
          new THREE.CylinderGeometry(0.38, 0.38, 0.14, 10),
          flatMat(0x0f172a)
        );
        plate.rotation.z = Math.PI / 2;
        plate.position.set(bx + ox, 1.65, bz + 0.75);
        this.scene.add(plate);
      });

      this.addCollider(bx - 1.1, bx + 1.1, bz - 1.1, bz + 1.1);
      this.benchPressSpots.push(new THREE.Vector3(bx, 0, bz));
    });

    // Dumbbell Rack along left wall
    this._addBox(0.9, 1.1, 6.2, 0x475569, 22.8, 0.55, 59.5, true);
    for (let i = 0; i < 6; i++) {
      this._addBox(0.55, 0.28, 0.28, 0x94a3b8, 22.8, 1.25, 57.0 + i * 1.0);
    }

    // === GLOWING SPOTLIGHTED SEATED CALF RAISE MACHINE (Corner!) ===
    const cx = this.spots.calfMachine.x;
    const cz = this.spots.calfMachine.z;
    // Steel frame & red seat pad
    this._addBox(1.5, 0.2, 2.4, 0xfacc15, cx, 0.12, cz);
    this._addBox(0.9, 0.26, 0.9, 0xef4444, cx, 0.92, cz + 0.45); // Seat
    this._addBox(0.24, 0.85, 0.24, 0xe2e8f0, cx, 0.45, cz + 0.45);
    this._addBox(1.1, 0.22, 0.45, 0xef4444, cx, 1.35, cz - 0.35); // Knee pad lever
    this._addBox(0.18, 1.3, 0.18, 0xe2e8f0, cx, 0.7, cz - 0.85); // Weight peg
    // Glowing golden plates loaded on the calf machine!
    const goldPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.4, 0.18, 12),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    goldPlate.rotation.z = Math.PI / 2;
    goldPlate.position.set(cx + 0.55, 1.15, cz - 0.85);
    const goldPlate2 = goldPlate.clone();
    goldPlate2.position.x = cx - 0.55;
    this.scene.add(goldPlate, goldPlate2);
    this.addCollider(cx - 0.9, cx + 0.9, cz - 1.1, cz + 1.1);

    // Translucent golden spotlight cone from the ceiling!
    const spotCone = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 7.6, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    spotCone.position.set(cx, 3.9, cz);
    this.scene.add(spotCone);
    this.calfSpotlight = spotCone;

    const calfSign = createFloatingSign('SEATED CALF RAISE', 'STOP SKIPPING LEGS', '#eab308', '#111827', 5.6, 1.8);
    calfSign.position.set(cx, 4.6, cz);
    this.scene.add(calfSign);
    this.floatingSigns.push({ sprite: calfSign, baseY: 4.6, phase: 2.8 });

    // Parked car outside gym
    this._spawnParkedCar(18, 52, 0, 0x64748b);

    // Main Gym floating sign
    const gymSign = createFloatingSign('THE GYM', 'BENCH PRESS & 1 CALF MACHINE', '#1d4ed8', '#facc15', 11.2, 3.2);
    gymSign.position.set(33, 12.2, 58);
    this.scene.add(gymSign);
    this.floatingSigns.push({ sprite: gymSign, baseY: 12.2, phase: 2.1 });
  }

  _buildLakeAccotink() {
    // Scenic central park inside the road loop!
    // Outer paved sidewalk loop around Lake Accotink pond
    const loopShape = new THREE.RingGeometry(17.5, 22.8, 28);
    const loopMesh = new THREE.Mesh(loopShape, flatMat(0xd6d3d1));
    loopMesh.rotation.x = -Math.PI / 2;
    loopMesh.scale.set(1.22, 0.92, 1);
    loopMesh.position.set(0, 0.025, 0);
    this.scene.add(loopMesh);

    // Shimmering Lake Accotink pond
    const pondGeo = new THREE.CylinderGeometry(14.2, 14.2, 0.3, 18);
    const pondMat = new THREE.MeshLambertMaterial({
      color: 0x06b6d4,
      emissive: 0x0284c7,
      emissiveIntensity: 0.22,
      flatShading: true,
    });
    const pond = new THREE.Mesh(pondGeo, pondMat);
    pond.scale.set(1.2, 1, 0.88);
    pond.position.set(0, -0.04, 0);
    this.scene.add(pond);
    this.pondMesh = pond;

    // Sandy/pebble shore ring
    const shore = new THREE.Mesh(
      new THREE.RingGeometry(13.8, 15.6, 18),
      flatMat(0xd4b483)
    );
    shore.rotation.x = -Math.PI / 2;
    shore.scale.set(1.2, 0.88, 1);
    shore.position.set(0, 0.018, 0);
    this.scene.add(shore);

    // Approximate pond collider so cars/player stay on the scenic trail around the water
    this.addCollider(-15.5, 15.5, -11.5, 11.5);

    // Wooden lakeside dock
    this._addBox(3.4, 0.35, 6.2, 0x92400e, 0, 0.25, 12.8);
    [-1.4, 1.4].forEach((px) => {
      this._addBox(0.25, 1.1, 0.25, 0x78350f, px, 0.55, 15.5);
      this._addBox(0.25, 1.1, 0.25, 0x78350f, px, 0.55, 10.2);
    });

    // Cute lily pads & low-poly rocks in the pond
    const lilyMat = flatMat(0x22c55e);
    [[-6, -3], [-4.5, -4.5], [7, 2], [9, 3.2], [-2, 6]].forEach(([lx, lz]) => {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 7), lilyMat);
      pad.position.set(lx, 0.14, lz);
      this.scene.add(pad);
    });

    // Park trees surrounding Lake Accotink (placed outside the trail so running with 4 dogs is smooth!)
    const parkTrees = [
      [-35, -20], [-36, -4], [-35, 16], [-32, 24],
      [35, -20], [36, -2], [35, 16], [30, 24],
      [-10, -26], [10, -26], [-12, 26], [12, 26],
      [-18, -22], [18, -22],
    ];
    parkTrees.forEach(([tx, tz], i) => {
      this._spawnTree(tx, tz, i % 2 === 0 ? 'pine' : 'oak', true);
    });

    // Park benches
    [[-17, 17, 0.7], [17, -17, -2.4]].forEach(([bx, bz, rot]) => {
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.7), flatMat(0x92400e));
      seat.position.y = 0.55;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.14), flatMat(0x92400e));
      back.position.set(0, 0.9, -0.3);
      bench.add(seat, back);
      bench.position.set(bx, 0, bz);
      bench.rotation.y = rot;
      this.scene.add(bench);
    });

    // Floating Lake Accotink sign
    const lakeSign = createFloatingSign('LAKE ACCOTINK LOOP', 'ROVER DOG WALKING TRAIL', '#0e7490', '#fef08a', 10.6, 3.0);
    lakeSign.position.set(0, 7.2, 0);
    this.scene.add(lakeSign);
    this.floatingSigns.push({ sprite: lakeSign, baseY: 7.2, phase: 3.5 });
  }

  _buildPerimeterFoliage() {
    // Low-poly Virginia trees framing the outer edges of Springfield
    const coords = [
      [-66, -62], [-66, -40], [-66, -18], [-66, 6], [-66, 28], [-66, 52],
      [66, -62], [66, -38], [66, -14], [66, 10], [66, 34], [66, 56],
      [-4, -64], [8, -64], [-4, 62], [8, 62], [-46, 60], [-56, 56],
      [54, 62], [58, -56],
    ];
    coords.forEach(([x, z], idx) => {
      this._spawnTree(x, z, idx % 2 === 0 ? 'oak' : 'pine', false);
    });
  }

  _spawnTree(x, z, type = 'oak', addCollider = false) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.42, 2.2, 6),
      flatMat(0x78350f)
    );
    trunk.position.y = 1.1;
    group.add(trunk);

    if (type === 'pine') {
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.2, 7), flatMat(0x15803d));
      c1.position.y = 3.2;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.6, 7), flatMat(0x16a34a));
      c2.position.y = 4.9;
      group.add(c1, c2);
    } else {
      const f1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85, 0), flatMat(0x22c55e));
      f1.position.set(0, 3.4, 0);
      const f2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), flatMat(0x16a34a));
      f2.position.set(0.9, 3.0, 0.5);
      group.add(f1, f2);
    }

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({ map: sharedBlobShadowTex, transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    group.add(shadow);

    this.scene.add(group);
    if (addCollider) {
      this.addCollider(x - 0.8, x + 0.8, z - 0.8, z + 0.8);
    }
  }

  _createNPC({ name, x, z, yaw = 0, shirtColor, pantsColor, hairColor, longHair = false, bubbleText = null }) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = yaw;

    const body = new THREE.Group();
    group.add(body);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.3),
      new THREE.MeshBasicMaterial({ map: sharedBlobShadowTex, transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    group.add(shadow);

    const skin = flatMat(0xf1c29b);
    // Legs
    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.86, 0.32), flatMat(pantsColor));
    legs.position.y = 0.43;
    body.add(legs);
    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.74, 0.36), flatMat(shirtColor));
    torso.position.y = 1.22;
    body.add(torso);
    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.38), skin);
    head.position.y = 1.84;
    body.add(head);
    // Hair
    const hair = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, longHair ? 0.46 : 0.16, 0.42),
      flatMat(hairColor)
    );
    hair.position.set(0, longHair ? 1.88 : 2.02, longHair ? -0.06 : 0);
    body.add(hair);

    // Exclamation mark (hidden until flinched by Loud Talker!)
    const exclam = createFloatingSign('!', null, '#ef4444', '#fef08a', 1.2, 1.2);
    exclam.position.set(0, 2.9, 0);
    exclam.visible = false;
    group.add(exclam);

    let bubble = null;
    if (bubbleText) {
      bubble = createSpeechBubble(bubbleText);
      bubble.position.set(0, 2.85, 0);
      group.add(bubble);
    }

    this.scene.add(group);

    const npc = {
      name,
      group,
      body,
      exclam,
      bubble,
      flinchTimer: 0,
      basePhase: Math.random() * Math.PI * 2,
    };
    this.npcs.push(npc);
    return npc;
  }

  _spawnParkedCar(x, z, yaw, bodyColor) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = yaw;

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 4.9),
      new THREE.MeshBasicMaterial({ map: sharedBlobShadowTex, transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    group.add(shadow);

    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 4.1), flatMat(bodyColor));
    lower.position.y = 0.58;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 1.9), flatMat(0x38bdf8));
    cabin.position.set(0, 1.12, -0.15);
    group.add(lower, cabin);

    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), hlMat);
    hlL.position.set(-0.62, 0.68, 2.06);
    const hlR = hlL.clone();
    hlR.position.x = 0.62;
    group.add(hlL, hlR);

    // Alarm flash beam cones
    const beamGroup = new THREE.Group();
    const beamGeo = new THREE.ConeGeometry(0.85, 3.0, 7, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const b1 = new THREE.Mesh(beamGeo, beamMat);
    b1.position.set(-0.62, 0.65, 3.6);
    const b2 = b1.clone();
    b2.position.x = 0.62;
    beamGroup.add(b1, b2);
    beamGroup.visible = false;
    group.add(beamGroup);

    this.scene.add(group);

    // Simple AABB collider for parked car
    const halfX = Math.abs(Math.sin(yaw)) > 0.5 ? 2.1 : 1.1;
    const halfZ = Math.abs(Math.sin(yaw)) > 0.5 ? 1.1 : 2.1;
    this.addCollider(x - halfX, x + halfX, z - halfZ, z + halfZ);

    this.parkedCars.push({ group, beamGroup, hlMat, alarmTimer: 0 });
  }

  // Triggered whenever James uses Loud Talker! Nearby NPCs jump/flinch and parked cars flash & chirp
  onLoudTalker(originPos, camry) {
    let chirped = 0;

    for (const npc of this.npcs) {
      const dist = npc.group.position.distanceTo(originPos);
      if (dist < 22) {
        npc.flinchTimer = 0.95;
      }
    }

    for (const car of this.parkedCars) {
      const dist = car.group.position.distanceTo(originPos);
      if (dist < 28) {
        car.alarmTimer = 1.25;
        if (chirped < 2) {
          sound.playCarAlarm(0.1 + chirped * 0.16);
          chirped++;
        }
      }
    }

    if (camry && !camry.isOccupied && camry.position.distanceTo(originPos) < 26) {
      camry.flashAlarm();
      if (chirped === 0) sound.playCarAlarm(0.1);
    }
  }

  update(dt, elapsed) {
    // Gently drift low-poly Virginia clouds across the sky
    for (const c of this.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 115) c.group.position.x = -115;
    }

    // Gently bob floating landmark signs
    for (const item of this.floatingSigns) {
      item.sprite.position.y = item.baseY + Math.sin(elapsed * 2.1 + item.phase) * 0.25;
    }

    // Subtle shimmer on Lake Accotink pond
    if (this.pondMesh) {
      this.pondMesh.position.y = -0.04 + Math.sin(elapsed * 1.8) * 0.025;
    }

    // Pulse calf raise spotlight
    if (this.calfSpotlight) {
      this.calfSpotlight.material.opacity = 0.16 + Math.sin(elapsed * 3.5) * 0.06;
    }

    // Update NPC idle breathing & Loud Talker jump/flinch!
    for (const npc of this.npcs) {
      if (npc.flinchTimer > 0) {
        npc.flinchTimer = Math.max(0, npc.flinchTimer - dt);
        const t = 1 - npc.flinchTimer / 0.95;
        const jump = t < 0.45 ? Math.sin((t / 0.45) * Math.PI) * 0.95 : 0;
        npc.body.position.y = jump;
        npc.body.rotation.x = t < 0.5 ? -0.32 * Math.sin((t / 0.5) * Math.PI) : 0;
        npc.exclam.visible = true;
        if (npc.bubble) npc.bubble.visible = false;
      } else {
        npc.body.position.y = Math.sin(elapsed * 2.5 + npc.basePhase) * 0.03;
        npc.body.rotation.x = 0;
        npc.exclam.visible = false;
        if (npc.bubble) npc.bubble.visible = true;
      }
    }

    // Update parked car headlight alarm flashes
    for (const car of this.parkedCars) {
      if (car.alarmTimer > 0) {
        car.alarmTimer = Math.max(0, car.alarmTimer - dt);
        const flashOn = Math.floor(car.alarmTimer * 10) % 2 === 0;
        car.beamGroup.visible = flashOn;
        car.hlMat.color.setHex(flashOn ? 0xffffff : 0xfef9c3);
      } else {
        car.beamGroup.visible = false;
        car.hlMat.color.setHex(0xfef9c3);
      }
    }
  }
}
