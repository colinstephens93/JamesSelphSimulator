import * as THREE from 'three';
import { sharedBlobShadowTex } from './player.js';
import { sound } from './audio.js';
import { assets } from './assets.js';

function pbrMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.05,
    ...opts,
  });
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
  ctx.font = '900 40px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, 256, subtitle ? 64 : 82);

  if (subtitle) {
    ctx.font = '700 23px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(subtitle, 256, 114);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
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

function createSpeechBubble(text, accentBorder = '#1e293b') {
  const canvas = document.createElement('canvas');
  canvas.width = 520;
  canvas.height = 116;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = accentBorder;
  ctx.lineWidth = 8;
  drawRoundRect(ctx, 12, 10, 496, 80, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(245, 86);
  ctx.lineTo(275, 86);
  ctx.lineTo(260, 110);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 27px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 260, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(5.1, 1.15, 1);
  return sprite;
}

export class SpringfieldWorld {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    // Expanded east side to include Springfield Country Club & Tyler Durkee's Golf Plaza!
    this.bounds = { minX: -72, maxX: 98, minZ: -74, maxZ: 74 };
    this.colliders = [];
    this.ramps = []; // Sloped walkable physical ramps (e.g., South Blvd Stunt Ramp!)
    this.walkableDecks = []; // Raised walkable surfaces that can overhang water (e.g., Lake Accotink Dock!)
    this.npcs = [];
    this.parkedCars = [];
    this.floatingSigns = [];
    this.benchPressSpots = [];
    this.clouds = [];
    this.practiceFlag = null;

    // Landmark positions for mini-map and missions
    this.landmarks = [
      { id: 'home', name: 'Home Base', x: -24, z: 54, color: '#22c55e' },
      { id: 'costco', name: 'Costco', x: -36, z: -56, color: '#ef4444' },
      { id: 'abc', name: 'VA ABC', x: 35, z: -56, color: '#f59e0b' },
      { id: 'gym', name: 'The Gym', x: 33, z: 56, color: '#3b82f6' },
      { id: 'lake', name: 'Lake Accotink', x: 0, z: 0, color: '#06b6d4' },
      { id: 'golf', name: 'Springfield Golf Club', x: 76, z: 0, color: '#10b981' },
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
      tyler: new THREE.Vector3(67.5, 0, 0),
    };

    this._buildSkyAndClouds();
    this._buildTerrainAndRoads();
    this._buildHomeBase();
    this._buildCostco();
    this._buildVirginiaABC();
    this._buildGym();
    this._buildLakeAccotink();
    this._buildGolfClubPlaza();
    this._buildPerimeterFoliage();
    this._buildPhysicsPropsAndRamp();
    if (this.physics) {
      this.physics.addPerimeterBounds(this.bounds);
    }
  }

  addCollider(minX, maxX, minZ, maxZ, height = 6, tag = 'solid') {
    this.colliders.push({ minX, maxX, minZ, maxZ, maxY: height, tag });
    if (this.physics) {
      const w = maxX - minX;
      const d = maxZ - minZ;
      this.physics.addStaticBox((minX + maxX) / 2, height / 2, (minZ + maxZ) / 2, w, height, d);
    }
  }

  _buildSkyAndClouds() {
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 512;
    const ctx = skyCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, '#1e3a8a');
    grad.addColorStop(0.32, '#2563eb');
    grad.addColorStop(0.55, '#60a5fa');
    grad.addColorStop(0.76, '#dbeafe');
    grad.addColorStop(1.0, '#fef3c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 512);

    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(235, 32, 24),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(skyDome);

    // Volumetric-style high-segment sunlit clouds drifting overhead
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.92,
    });
    const cloudSpots = [
      [-45, 38, -32, 1.4],
      [28, 42, -45, 1.25],
      [68, 36, 14, 1.55],
      [-55, 40, 36, 1.3],
      [10, 44, 52, 1.4],
      [82, 39, -28, 1.35],
    ];
    cloudSpots.forEach(([x, y, z, s], idx) => {
      const g = new THREE.Group();
      const puffs = [
        [0, 0, 0, 3.6],
        [3.0, -0.5, 0.4, 2.7],
        [-2.9, -0.4, -0.3, 2.6],
        [1.4, 0.7, -0.8, 2.2],
        [-1.3, 0.5, 0.9, 2.1],
      ];
      puffs.forEach(([px, py, pz, r]) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), cloudMat);
        m.position.set(px, py, pz);
        g.add(m);
      });
      g.scale.set(s * 1.45, s * 0.58, s);
      g.position.set(x, y, z);
      this.scene.add(g);
      this.clouds.push({ group: g, speed: 0.75 + (idx % 3) * 0.3 });
    });
  }

  _buildPhysicsPropsAndRamp() {
    if (!this.physics) return;

    // 1. Stunt Jump Ramp on South Springfield Blvd
    const rampX = 4;
    const rampZ = 38;
    const rampW = 5.4;
    const rampLen = 7.4;
    const rampThick = 0.55;
    const rampTilt = 0.24;
    const rampMesh = new THREE.Mesh(
      new THREE.BoxGeometry(rampLen, rampThick, rampW),
      pbrMat(0xf59e0b, { roughness: 0.45, metalness: 0.2 })
    );
    rampMesh.position.set(rampX, 0.62, rampZ);
    rampMesh.rotation.z = rampTilt;
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    this.scene.add(rampMesh);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(rampLen * 0.85, 0.06, 0.8),
      pbrMat(0x111827, { roughness: 0.6 })
    );
    stripe.position.set(rampX, 0.92, rampZ);
    stripe.rotation.z = rampTilt;
    this.scene.add(stripe);

    this.physics.addStaticBox(rampX, 0.62, rampZ, rampLen, rampThick, rampW, 0, 0, rampTilt);

    // Register exact sloped physical ramp surface so James on foot can walk/run/jump UP and OFF the ramp,
    // while solidly colliding with its tall sides & back lip!
    const halfLenX = (rampLen * 0.5) * Math.cos(rampTilt);
    const halfW = rampW * 0.5;
    this.ramps.push({
      minX: rampX - halfLenX,
      maxX: rampX + halfLenX,
      minZ: rampZ - halfW,
      maxZ: rampZ + halfW,
      centerX: rampX,
      centerY: 0.62,
      halfThick: rampThick * 0.5,
      tilt: rampTilt,
      getHeightAt(x) {
        const clampedX = Math.max(this.minX, Math.min(this.maxX, x));
        const h = this.centerY + (clampedX - this.centerX) * Math.tan(this.tilt) + this.halfThick / Math.cos(this.tilt);
        return Math.max(0, h);
      },
    });

    const addCone = (x, z) => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), pbrMat(0x1e293b, { roughness: 0.75 }));
      base.position.y = -0.32;
      base.castShadow = true;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.68, 20), pbrMat(0xf97316, { roughness: 0.4 }));
      cone.position.y = 0.04;
      cone.castShadow = true;
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.19, 0.14, 20),
        pbrMat(0xffffff, { roughness: 0.25, metalness: 0.1 })
      );
      band.position.y = 0.08;
      g.add(base, cone, band);
      this.scene.add(g);
      this.physics.addDynamicProp(g, { x: 0.26, y: 0.36, z: 0.26 }, { mass: 3.5, x, y: 0.38, z });
    };

    const addCart = (x, z, yaw = 0) => {
      const g = new THREE.Group();
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.52, 1.05), pbrMat(0xdc2626, { roughness: 0.35, metalness: 0.35 }));
      basket.position.y = 0.24;
      basket.castShadow = true;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.95), pbrMat(0x94a3b8, { roughness: 0.25, metalness: 0.85 }));
      frame.position.y = -0.22;
      frame.castShadow = true;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.76, 12), pbrMat(0x1d4ed8, { roughness: 0.4 }));
      handle.rotation.z = Math.PI / 2;
      handle.position.set(0, 0.55, -0.5);
      g.add(basket, frame, handle);
      this.scene.add(g);
      this.physics.addDynamicProp(g, { x: 0.4, y: 0.48, z: 0.54 }, { mass: 7.5, x, y: 0.52, z, yaw });
    };

    const addBoxProp = (x, z, color, w = 0.78, h = 0.56, d = 0.54, mass = 5.5, y = 0.32) => {
      const g = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pbrMat(color, { roughness: 0.45 }));
      box.castShadow = true;
      box.receiveShadow = true;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04), pbrMat(0xf8fafc, { roughness: 0.38 }));
      lid.position.y = h / 2;
      lid.castShadow = true;
      g.add(box, lid);
      this.scene.add(g);
      this.physics.addDynamicProp(g, { x: w / 2, y: h / 2, z: d / 2 }, { mass, x, y, z });
    };

    addBoxProp(-7.8, 46.5, 0x2563eb, 0.65, 0.95, 0.65, 6, 0.5);
    addBoxProp(-6.9, 46.5, 0x334155, 0.65, 0.95, 0.65, 6, 0.5);

    addCone(0.2, 34.8);
    addCone(0.2, 41.2);
    addCone(8.2, 34.8);
    addCone(8.2, 41.2);

    addCart(-38, -46.5, 0.15);
    addCart(-36.5, -46.5, -0.1);
    addCart(-35, -46.5, 0.05);
    addBoxProp(-31.5, -47.5, 0x0ea5e9, 0.8, 0.5, 0.55, 4.5, 0.3);
    addBoxProp(-31.5, -47.5, 0x22c55e, 0.8, 0.5, 0.55, 4.5, 0.85);
    addBoxProp(-30.5, -47.5, 0xf43f5e, 0.8, 0.5, 0.55, 4.5, 0.3);

    addBoxProp(27.5, -53.8, 0xdc2626, 0.85, 0.55, 0.52, 6, 0.32);
    addBoxProp(41.2, -54.2, 0x0284c7, 0.85, 0.55, 0.52, 6, 0.32);
    addCone(25.5, -46.0);
    addCone(44.0, -46.0);

    addCone(21.5, 47.0);
    addCone(44.5, 47.0);
    addBoxProp(23.2, 48.2, 0x1e293b, 0.65, 0.65, 0.65, 8, 0.36);
  }

  _addBox(w, h, d, colorOrMat, x, y, z, collide = false) {
    const mat =
      colorOrMat instanceof THREE.Material ? colorOrMat : pbrMat(colorOrMat);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    if (collide) {
      this.addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2, h);
    }
    return mesh;
  }

  _buildTerrainAndRoads() {
    const tex = assets.textures;

    // Lush high-res PBR textured Virginia grass
    const groundMat = new THREE.MeshStandardMaterial({
      map: tex.grassMap || null,
      bumpMap: tex.grassBump || null,
      bumpScale: 0.08,
      color: tex.grassMap ? 0xffffff : 0x5c9a42,
      roughness: 0.92,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(250, 220), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(14, 0, 0);
    ground.receiveShadow = true;
    this.scene.add(ground);

    const asphaltMat = new THREE.MeshStandardMaterial({
      map: tex.asphaltMap || null,
      color: tex.asphaltMap ? 0xd8dee9 : 0x334155,
      roughness: 0.85,
      metalness: 0.05,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: tex.concreteMap || null,
      color: tex.concreteMap ? 0xf1f5f9 : 0xcbd5e1,
      roughness: 0.88,
      metalness: 0.02,
    });
    const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
    const whiteStripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });

    const addRoad = (w, d, x, z, y = 0.02, mat = asphaltMat) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      m.receiveShadow = true;
      this.scene.add(m);
    };

    // Outer loop sidewalks
    addRoad(124, 15.6, 0, -38, 0.015, sidewalkMat);
    addRoad(124, 15.6, 0, 38, 0.015, sidewalkMat);
    addRoad(15.6, 91, -54, 0, 0.015, sidewalkMat);
    addRoad(15.6, 91, 54, 0, 0.015, sidewalkMat);

    // Main paved asphalt loop roads (11m wide)
    addRoad(119, 11, 0, -38, 0.025);
    addRoad(119, 11, 0, 38, 0.025);
    addRoad(11, 87, -54, 0, 0.025);
    addRoad(11, 87, 54, 0, 0.025);

    // Country Club paved entrance drive off East Ave!
    addRoad(14, 9.5, 65, 0, 0.024, asphaltMat);
    addRoad(16, 12, 65, 0, 0.014, sidewalkMat);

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

    addRoad(4.4, 15, -25, 27, 0.022, sidewalkMat);
    addRoad(4.4, 15, 24, 27, 0.022, sidewalkMat);
    addRoad(4.4, 15, -24, -27, 0.022, sidewalkMat);
    addRoad(4.4, 15, 24, -27, 0.022, sidewalkMat);
  }

  _buildHomeBase() {
    const tex = assets.textures;
    const sidingMat = new THREE.MeshStandardMaterial({
      map: tex.sidingMap || null,
      color: tex.sidingMap ? 0xffffff : 0xfef3c7,
      roughness: 0.78,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.08,
      metalness: 0.2,
      clearcoat: 1.0,
    });

    const drive = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 16),
      new THREE.MeshStandardMaterial({ map: tex.asphaltMap || null, color: 0xcbd5e1, roughness: 0.85 })
    );
    drive.rotation.x = -Math.PI / 2;
    drive.position.set(-12.5, 0.026, 51);
    drive.receiveShadow = true;
    this.scene.add(drive);

    const patio = new THREE.Mesh(
      new THREE.PlaneGeometry(17, 9),
      new THREE.MeshStandardMaterial({ map: tex.concreteMap || null, color: 0xf8fafc, roughness: 0.82 })
    );
    patio.rotation.x = -Math.PI / 2;
    patio.position.set(-25.5, 0.028, 50.5);
    patio.receiveShadow = true;
    this.scene.add(patio);

    this._addBox(18, 7.2, 10, sidingMat, -23, 3.6, 61.5, true);
    this._addBox(8.5, 5.2, 8.5, sidingMat, -12.5, 2.6, 62.2, true);
    this._addBox(6.4, 3.6, 0.3, pbrMat(0xf8fafc, { roughness: 0.5 }), -12.5, 1.8, 57.9, false);

    const roofGeo = new THREE.ConeGeometry(13.5, 4.4, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, pbrMat(0x334155, { roughness: 0.82 }));
    roof.position.set(-23, 9.4, 61.5);
    roof.scale.set(1.08, 1, 0.72);
    roof.castShadow = true;
    roof.receiveShadow = true;
    this.scene.add(roof);

    this._addBox(1.8, 3.1, 0.25, pbrMat(0x7f1d1d, { roughness: 0.42 }), -21, 1.55, 56.4);
    [-27, -17.5].forEach((wx) => {
      this._addBox(1.9, 1.9, 0.2, glassMat, wx, 4.6, 56.4);
      this._addBox(0.4, 1.95, 0.24, 0x1e293b, wx - 1.15, 4.6, 56.4);
      this._addBox(0.4, 1.95, 0.24, 0x1e293b, wx + 1.15, 4.6, 56.4);
    });

    this._addBox(7.2, 0.35, 3.2, 0xf8fafc, -21, 3.6, 55.0);
    [-24.2, -17.8].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 3.5, 18), pbrMat(0xf8fafc, { roughness: 0.45 }));
      col.position.set(cx, 1.75, 53.7);
      col.castShadow = true;
      this.scene.add(col);
      this.addCollider(cx - 0.3, cx + 0.3, 53.4, 54.0, 3.5);
    });

    // Open-Concept Kitchen Zone
    const tile = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 6.2),
      pbrMat(0xf1f5f9, { roughness: 0.35 })
    );
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(-29.5, 0.032, 52.5);
    tile.receiveShadow = true;
    this.scene.add(tile);

    this._addBox(4.2, 1.05, 1.5, 0x334155, -29, 0.525, 51.5, true);
    this._addBox(4.4, 0.14, 1.7, pbrMat(0xe2e8f0, { roughness: 0.22, metalness: 0.15 }), -29, 1.1, 51.5);
    this._addBox(1.5, 3.1, 1.4, pbrMat(0xcbd5e1, { roughness: 0.22, metalness: 0.78 }), -32.2, 1.55, 55.5, true);
    this._addBox(1.6, 1.4, 1.3, pbrMat(0x334155, { roughness: 0.35, metalness: 0.5 }), -29.2, 0.7, 55.5, true);

    this._addBox(0.2, 1.3, 0.2, 0x78350f, -17, 0.65, 46.2, true);
    this._addBox(0.45, 0.35, 0.7, 0x1e293b, -17, 1.4, 46.2);

    // High-Poly Fal NPC
    this.falNpc = this._createNPC({
      name: 'Fal',
      modelKey: 'fal',
      x: this.spots.fal.x,
      z: this.spots.fal.z,
      yaw: Math.PI,
      bubbleText: '"Right, James, lovely..."',
    });

    const sign = createFloatingSign('HOME BASE', 'JAMES & FAL • KITCHEN', '#15803d', '#ffffff', 9.2, 2.9);
    sign.position.set(-22, 13.0, 58);
    this.scene.add(sign);
    this.floatingSigns.push({ sprite: sign, baseY: 13.0, phase: 0 });
  }

  _buildCostco() {
    const tex = assets.textures;
    const lot = new THREE.Mesh(
      new THREE.PlaneGeometry(46, 22),
      new THREE.MeshStandardMaterial({ map: tex.asphaltMap || null, color: 0xcbd5e1, roughness: 0.85 })
    );
    lot.rotation.x = -Math.PI / 2;
    lot.position.set(-36, 0.026, -49);
    lot.receiveShadow = true;
    this.scene.add(lot);

    for (let x = -54; x <= -18; x += 4.5) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 5.5), pbrMat(0xf8fafc, { roughness: 0.6 }));
      line.rotation.x = -Math.PI / 2;
      line.position.set(x, 0.032, -46.5);
      line.receiveShadow = true;
      this.scene.add(line);
    }

    this._addBox(34, 9.5, 2.0, pbrMat(0xe2e8f0, { roughness: 0.75 }), -36, 4.75, -66.5, true);
    this._addBox(2.0, 9.5, 16, pbrMat(0xe2e8f0, { roughness: 0.75 }), -52, 4.75, -58.5, true);
    this._addBox(2.0, 9.5, 16, pbrMat(0xe2e8f0, { roughness: 0.75 }), -20, 4.75, -58.5, true);

    this._addBox(34, 2.4, 1.4, pbrMat(0xdc2626, { roughness: 0.42 }), -36, 9.0, -51.2);
    this._addBox(34, 0.85, 1.5, pbrMat(0x1d4ed8, { roughness: 0.42 }), -36, 7.55, -51.2);
    this._addBox(34, 0.6, 15, pbrMat(0x94a3b8, { roughness: 0.65, metalness: 0.25 }), -36, 10.2, -59);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(31, 15),
      new THREE.MeshStandardMaterial({ map: tex.concreteMap || null, color: 0xe5e7eb, roughness: 0.55 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(-36, 0.032, -58.5);
    floor.receiveShadow = true;
    this.scene.add(floor);

    this._addBox(6.8, 3.8, 2.2, pbrMat(0xea580c, { roughness: 0.45, metalness: 0.4 }), -45, 1.9, -62.5, true);
    this._addBox(2.2, 0.7, 1.5, 0xb91c1c, -46.8, 1.5, -60.5, true);
    this._addBox(2.0, 0.65, 1.4, 0xdc2626, -46.8, 2.2, -60.5);
    [0x0ea5e9, 0x22c55e, 0xf43f5e, 0x8b5cf6].forEach((c, idx) => {
      this._addBox(1.8, 0.65, 1.4, c, -43.2, 0.4 + idx * 0.68, -60.5, idx === 0);
    });

    const bulkSign = createFloatingSign('BULK MEAT & SELTZER', 'BUY HERE', '#b91c1c', '#fef08a', 6.2, 1.9);
    bulkSign.position.set(-44.5, 5.2, -60.2);
    this.scene.add(bulkSign);
    this.floatingSigns.push({ sprite: bulkSign, baseY: 5.2, phase: 1.2 });

    this._addBox(6.4, 1.25, 1.6, 0x1d4ed8, -28.5, 0.625, -60.5, true);
    this._addBox(6.6, 0.16, 1.8, pbrMat(0xf8fafc, { roughness: 0.3 }), -28.5, 1.3, -60.5);
    const retSign = createFloatingSign('RETURNS', 'NO QUESTIONS ASKED', '#dc2626', '#ffffff', 5.8, 1.8);
    retSign.position.set(-28.5, 5.2, -60.5);
    this.scene.add(retSign);
    this.floatingSigns.push({ sprite: retSign, baseY: 5.2, phase: 2.3 });

    this._createNPC({
      name: 'Costco Clerk',
      x: -28.5,
      z: -62.2,
      yaw: 0,
      shirtColor: 0xdc2626,
      pantsColor: 0x1e293b,
      hairColor: 0x451a03,
    });

    this._spawnParkedCar(-51, -46.5, 0, 0x94a3b8);
    this._spawnParkedCar(-46.5, -46.5, 0, 0x1d4ed8);
    this._spawnParkedCar(-24, -46.5, 0, 0xf1f5f9);

    const sign = createFloatingSign('SPRINGFIELD COSTCO', 'WHOLESALE • ARBITRAGE', '#dc2626', '#1d4ed8', 11.5, 3.3);
    sign.position.set(-36, 13.8, -55);
    this.scene.add(sign);
    this.floatingSigns.push({ sprite: sign, baseY: 13.8, phase: 0.7 });
  }

  _buildVirginiaABC() {
    const tex = assets.textures;
    const brickMat = new THREE.MeshStandardMaterial({
      map: tex.brickMap || null,
      color: tex.brickMap ? 0xffffff : 0x9a3412,
      roughness: 0.88,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x60a5fa,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
    });

    const lot = new THREE.Mesh(
      new THREE.PlaneGeometry(38, 22),
      new THREE.MeshStandardMaterial({ map: tex.asphaltMap || null, color: 0xcbd5e1, roughness: 0.85 })
    );
    lot.rotation.x = -Math.PI / 2;
    lot.position.set(35, 0.026, -49);
    lot.receiveShadow = true;
    this.scene.add(lot);

    for (let x = 20; x <= 50; x += 5) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 5.5), pbrMat(0xf8fafc, { roughness: 0.6 }));
      line.rotation.x = -Math.PI / 2;
      line.position.set(x, 0.032, -55.5);
      line.receiveShadow = true;
      this.scene.add(line);
    }

    this._addBox(28, 7.0, 9.5, brickMat, 35, 3.5, -63.5, true);
    this._addBox(28.6, 1.3, 10.2, 0x1e293b, 35, 7.4, -63.5);
    this._addBox(22, 1.0, 2.2, pbrMat(0x065f46, { roughness: 0.55 }), 35, 4.4, -58.0);
    this._addBox(6.5, 3.0, 0.25, glassMat, 28, 2.0, -58.65);
    this._addBox(6.5, 3.0, 0.25, glassMat, 42, 2.0, -58.65);
    this._addBox(2.6, 3.2, 0.25, 0x0f172a, 35, 1.6, -58.65);

    const abcGlow = createFloatingSign('VA ABC', 'BOURBON ALLOCATION DAY', '#065f46', '#facc15', 8.0, 2.5);
    abcGlow.position.set(35, 7.8, -58.0);
    this.scene.add(abcGlow);

    const hqSign = createFloatingSign('VIRGINIA ABC', 'CAPITAL TATER SOCIETY HQ', '#92400e', '#facc15', 11.0, 3.2);
    hqSign.position.set(35, 12.6, -61);
    this.scene.add(hqSign);
    this.floatingSigns.push({ sprite: hqSign, baseY: 12.6, phase: 1.8 });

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

    this._spawnParkedCar(22.5, -55.5, 0, 0x1e293b);
    this._spawnParkedCar(47.5, -55.5, 0, 0xb91c1c);
    this._spawnParkedCar(47.5, -45.5, Math.PI / 2, 0xe2e8f0);
  }

  _buildGym() {
    const tex = assets.textures;
    const lot = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 26),
      new THREE.MeshStandardMaterial({ map: tex.asphaltMap || null, color: 0xcbd5e1, roughness: 0.85 })
    );
    lot.rotation.x = -Math.PI / 2;
    lot.position.set(33, 0.024, 57);
    lot.receiveShadow = true;
    this.scene.add(lot);

    const matFloor = new THREE.Mesh(new THREE.PlaneGeometry(24, 16), pbrMat(0x1e293b, { roughness: 0.9 }));
    matFloor.rotation.x = -Math.PI / 2;
    matFloor.position.set(33, 0.032, 58);
    matFloor.receiveShadow = true;
    this.scene.add(matFloor);

    const turf = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 3.2),
      new THREE.MeshStandardMaterial({ map: tex.fairwayMap || null, color: 0x22c55e, roughness: 0.88 })
    );
    turf.rotation.x = -Math.PI / 2;
    turf.position.set(33, 0.038, 52.5);
    turf.receiveShadow = true;
    this.scene.add(turf);

    const steelMat = pbrMat(0x64748b, { roughness: 0.3, metalness: 0.78 });
    this._addBox(24, 7.5, 1.2, pbrMat(0x334155, { roughness: 0.65 }), 33, 3.75, 66.2, true);
    this._addBox(24.8, 0.8, 16.8, 0x0f172a, 33, 7.9, 58);
    this._addBox(24.8, 0.4, 17.0, pbrMat(0x2563eb, { roughness: 0.3, metalness: 0.4 }), 33, 8.4, 58);
    [21.4, 44.6].forEach((px) => {
      this._addBox(0.7, 7.5, 0.7, steelMat, px, 3.75, 50.2, true);
      this._addBox(0.7, 7.5, 0.7, steelMat, px, 3.75, 65.5, true);
    });

    const chromeBar = pbrMat(0xe2e8f0, { roughness: 0.16, metalness: 0.94 });
    const plateMat = pbrMat(0x0f172a, { roughness: 0.45, metalness: 0.4 });
    const benchCoords = [
      [25.5, 57.5],
      [30.5, 57.5],
      [35.5, 57.5],
    ];
    benchCoords.forEach(([bx, bz]) => {
      this._addBox(0.75, 0.25, 2.2, pbrMat(0xdc2626, { roughness: 0.55 }), bx, 0.75, bz);
      this._addBox(0.55, 0.65, 0.25, steelMat, bx, 0.35, bz - 0.8);
      this._addBox(0.55, 0.65, 0.25, steelMat, bx, 0.35, bz + 0.8);
      this._addBox(0.14, 1.9, 0.14, chromeBar, bx - 0.7, 0.95, bz + 0.75);
      this._addBox(0.14, 1.9, 0.14, chromeBar, bx + 0.7, 0.95, bz + 0.75);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.5, 16), chromeBar);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(bx, 1.65, bz + 0.75);
      bar.castShadow = true;
      this.scene.add(bar);

      [-1.02, 1.02].forEach((ox) => {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.14, 24), plateMat);
        plate.rotation.z = Math.PI / 2;
        plate.position.set(bx + ox, 1.65, bz + 0.75);
        plate.castShadow = true;
        this.scene.add(plate);
      });

      this.addCollider(bx - 1.1, bx + 1.1, bz - 1.1, bz + 1.1, 1.8);
      this.benchPressSpots.push(new THREE.Vector3(bx, 0, bz));
    });

    this._addBox(0.9, 1.1, 6.2, steelMat, 22.8, 0.55, 59.5, true);
    for (let i = 0; i < 6; i++) {
      this._addBox(0.55, 0.28, 0.28, chromeBar, 22.8, 1.25, 57.0 + i * 1.0);
    }

    const cx = this.spots.calfMachine.x;
    const cz = this.spots.calfMachine.z;
    this._addBox(1.5, 0.2, 2.4, pbrMat(0xfacc15, { roughness: 0.35, metalness: 0.4 }), cx, 0.12, cz);
    this._addBox(0.9, 0.26, 0.9, pbrMat(0xdc2626, { roughness: 0.5 }), cx, 0.92, cz + 0.45);
    this._addBox(0.24, 0.85, 0.24, chromeBar, cx, 0.45, cz + 0.45);
    this._addBox(1.1, 0.22, 0.45, pbrMat(0xdc2626, { roughness: 0.5 }), cx, 1.35, cz - 0.35);
    this._addBox(0.18, 1.3, 0.18, chromeBar, cx, 0.7, cz - 0.85);

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.2,
      metalness: 0.85,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
    });
    const goldPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.18, 24), goldMat);
    goldPlate.rotation.z = Math.PI / 2;
    goldPlate.position.set(cx + 0.55, 1.15, cz - 0.85);
    goldPlate.castShadow = true;
    const goldPlate2 = goldPlate.clone();
    goldPlate2.position.x = cx - 0.55;
    this.scene.add(goldPlate, goldPlate2);
    this.addCollider(cx - 0.9, cx + 0.9, cz - 1.1, cz + 1.1, 1.55);

    const spotCone = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 7.6, 28, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.18,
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

    this._spawnParkedCar(18, 52, 0, 0x475569);

    const gymSign = createFloatingSign('THE GYM', 'BENCH PRESS & 1 CALF MACHINE', '#1d4ed8', '#facc15', 11.2, 3.2);
    gymSign.position.set(33, 12.2, 58);
    this.scene.add(gymSign);
    this.floatingSigns.push({ sprite: gymSign, baseY: 12.2, phase: 2.1 });
  }

  _buildLakeAccotink() {
    const tex = assets.textures;
    const loopShape = new THREE.RingGeometry(17.5, 22.8, 48);
    const loopMesh = new THREE.Mesh(
      loopShape,
      new THREE.MeshStandardMaterial({ map: tex.concreteMap || null, color: 0xe2e8f0, roughness: 0.85 })
    );
    loopMesh.rotation.x = -Math.PI / 2;
    loopMesh.scale.set(1.22, 0.92, 1);
    loopMesh.position.set(0, 0.025, 0);
    loopMesh.receiveShadow = true;
    this.scene.add(loopMesh);

    // Reflective realistic Lake Accotink water with subtle animated ripples!
    const pondGeo = new THREE.CylinderGeometry(14.2, 14.2, 0.3, 42);
    const pondMat = new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      roughness: 0.12,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      bumpMap: tex.waterBump || null,
      bumpScale: 0.06,
    });
    const pond = new THREE.Mesh(pondGeo, pondMat);
    pond.scale.set(1.2, 1, 0.88);
    pond.position.set(0, -0.04, 0);
    pond.receiveShadow = true;
    this.scene.add(pond);
    this.pondMesh = pond;

    const shore = new THREE.Mesh(
      new THREE.RingGeometry(13.8, 15.6, 42),
      new THREE.MeshStandardMaterial({ map: tex.sandMap || null, color: 0xeadbc0, roughness: 0.9 })
    );
    shore.rotation.x = -Math.PI / 2;
    shore.scale.set(1.2, 0.88, 1);
    shore.position.set(0, 0.018, 0);
    shore.receiveShadow = true;
    this.scene.add(shore);

    this.addCollider(-15.5, 15.5, -11.5, 11.5, 6, 'pond');

    // Walkable Wooden Lakeside Dock extending out over Lake Accotink + 4 solid dock posts!
    this._addBox(3.4, 0.35, 6.2, pbrMat(0x78350f, { roughness: 0.85 }), 0, 0.25, 12.8);
    this.walkableDecks.push({
      minX: -1.65,
      maxX: 1.65,
      minZ: 9.75,
      maxZ: 15.85,
      topY: 0.425,
    });
    if (this.physics) {
      this.physics.addStaticBox(0, 0.25, 12.8, 3.4, 0.35, 6.2);
    }
    [-1.4, 1.4].forEach((px) => {
      this._addBox(0.25, 1.1, 0.25, 0x5c280b, px, 0.55, 15.5, true);
      this._addBox(0.25, 1.1, 0.25, 0x5c280b, px, 0.55, 10.2, true);
    });

    const lilyMat = pbrMat(0x16a34a, { roughness: 0.65 });
    [[-6, -3], [-4.5, -4.5], [7, 2], [9, 3.2], [-2, 6]].forEach(([lx, lz]) => {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.07, 18), lilyMat);
      pad.position.set(lx, 0.14, lz);
      this.scene.add(pad);
    });

    const parkTrees = [
      [-35, -20], [-36, -4], [-35, 16], [-32, 24],
      [35, -20], [36, -2], [35, 16], [30, 24],
      [-10, -26], [10, -26], [-12, 26], [12, 26],
      [-18, -22], [18, -22],
    ];
    parkTrees.forEach(([tx, tz], i) => {
      this._spawnTree(tx, tz, i % 2 === 0 ? 'pine' : 'oak', true);
    });

    [[-17, 17, 0.7], [17, -17, -2.4]].forEach(([bx, bz, rot]) => {
      const bench = new THREE.Group();
      const woodMat = pbrMat(0x78350f, { roughness: 0.8 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 0.7), woodMat);
      seat.position.y = 0.55;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.14), woodMat);
      back.position.set(0, 0.9, -0.3);
      back.castShadow = true;
      bench.add(seat, back);
      bench.position.set(bx, 0, bz);
      bench.rotation.y = rot;
      this.scene.add(bench);
      this.addCollider(bx - 1.0, bx + 1.0, bz - 1.0, bz + 1.0, 1.2);
    });

    const lakeSign = createFloatingSign('LAKE ACCOTINK LOOP', 'ROVER DOG WALKING TRAIL', '#0e7490', '#fef08a', 10.6, 3.0);
    lakeSign.position.set(0, 7.2, 0);
    this.scene.add(lakeSign);
    this.floatingSigns.push({ sprite: lakeSign, baseY: 7.2, phase: 3.5 });
  }

  // === NEW ZONE: SPRINGFIELD COUNTRY CLUB & TYLER DURKEE'S GOLF PLAZA ===
  _buildGolfClubPlaza() {
    const tex = assets.textures;

    // Manicured mowed-stripe championship fairway lawn framing the Country Club
    const fairwayApron = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 46),
      new THREE.MeshStandardMaterial({
        map: tex.fairwayMap || null,
        color: 0xffffff,
        roughness: 0.88,
      })
    );
    fairwayApron.rotation.x = -Math.PI / 2;
    fairwayApron.position.set(78, 0.018, 0);
    fairwayApron.receiveShadow = true;
    this.scene.add(fairwayApron);

    // Practice Putting Green (velvet green circle with collar & waving flagstick!)
    const collar = new THREE.Mesh(
      new THREE.CircleGeometry(7.2, 40),
      pbrMat(0x3f8f34, { roughness: 0.85 })
    );
    collar.rotation.x = -Math.PI / 2;
    collar.position.set(74, 0.026, -12.5);
    collar.receiveShadow = true;
    this.scene.add(collar);

    const puttingGreen = new THREE.Mesh(
      new THREE.CircleGeometry(6.1, 40),
      new THREE.MeshStandardMaterial({ map: tex.greenMap || null, color: 0xffffff, roughness: 0.78 })
    );
    puttingGreen.rotation.x = -Math.PI / 2;
    puttingGreen.position.set(74, 0.034, -12.5);
    puttingGreen.receiveShadow = true;
    this.scene.add(puttingGreen);

    // Cup & waving flagstick on practice green
    const cup = new THREE.Mesh(new THREE.CircleGeometry(0.14, 18), pbrMat(0x0f172a, { roughness: 0.9 }));
    cup.rotation.x = -Math.PI / 2;
    cup.position.set(74.5, 0.04, -12.8);
    this.scene.add(cup);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.9, 12), pbrMat(0xf8fafc, { roughness: 0.3 }));
    pole.position.set(74.5, 1.45, -12.8);
    pole.castShadow = true;
    this.scene.add(pole);
    this.addCollider(74.38, 74.62, -12.92, -12.68, 2.9);

    const flagGeo = new THREE.PlaneGeometry(0.95, 0.56, 8, 2);
    flagGeo.translate(0.475, 0, 0);
    const flagMesh = new THREE.Mesh(
      flagGeo,
      pbrMat(0xfacc15, { side: THREE.DoubleSide, roughness: 0.6 })
    );
    flagMesh.position.set(74.5, 2.55, -12.8);
    flagMesh.castShadow = true;
    this.scene.add(flagMesh);
    this.practiceFlag = flagMesh;

    // Raked practice sand bunker beside putting green
    const bunker = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 32),
      new THREE.MeshStandardMaterial({ map: tex.sandMap || null, color: 0xffffff, roughness: 0.94 })
    );
    bunker.rotation.x = -Math.PI / 2;
    bunker.scale.set(1.2, 0.78, 1);
    bunker.position.set(67.2, 0.03, -15.5);
    bunker.receiveShadow = true;
    this.scene.add(bunker);

    // Classic Colonial Country Club Clubhouse (x = 84, z = 4)
    const sidingMat = new THREE.MeshStandardMaterial({
      map: tex.sidingMap || null,
      color: 0xfdfbf4,
      roughness: 0.75,
    });
    const roofMat = pbrMat(0x14532d, { roughness: 0.62 }); // Iconic deep Augusta green clubhouse roof
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
    });

    // Stone terrace pad
    const terrace = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 20),
      new THREE.MeshStandardMaterial({ map: tex.concreteMap || null, color: 0xe7e5e4, roughness: 0.85 })
    );
    terrace.rotation.x = -Math.PI / 2;
    terrace.position.set(82, 0.028, 4);
    terrace.receiveShadow = true;
    this.scene.add(terrace);

    // Main Clubhouse building
    this._addBox(11, 7.6, 17, sidingMat, 87, 3.8, 4, true);
    // Pitched green manor roof
    const clubRoofGeo = new THREE.ConeGeometry(12.2, 4.8, 4);
    clubRoofGeo.rotateY(Math.PI / 4);
    const clubRoof = new THREE.Mesh(clubRoofGeo, roofMat);
    clubRoof.position.set(87, 10.0, 4);
    clubRoof.scale.set(0.82, 1, 1.15);
    clubRoof.castShadow = true;
    clubRoof.receiveShadow = true;
    this.scene.add(clubRoof);

    // West-facing Clubhouse Portico overhang & 4 round white columns
    this._addBox(4.2, 0.45, 11.5, pbrMat(0xf8fafc, { roughness: 0.45 }), 79.8, 4.4, 4);
    [-1.2, 2.2, 5.8, 9.2].forEach((cz) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.4, 20), pbrMat(0xf8fafc, { roughness: 0.4 }));
      col.position.set(78.2, 2.2, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      this.scene.add(col);
      this.addCollider(77.85, 78.55, cz - 0.35, cz + 0.35, 4.4);
    });

    // Clubhouse double doors & panoramic windows
    this._addBox(0.3, 3.4, 2.4, pbrMat(0x14532d, { roughness: 0.4 }), 81.45, 1.7, 4);
    [-1.4, 9.4].forEach((wz) => {
      this._addBox(0.25, 2.5, 3.2, glassMat, 81.45, 2.5, wz);
    });

    // (Driveable RaycastVehicle Golf Carts are spawned at (73.5, 11.5) & (73.5, 15.8) by main.js!)

    // High-Poly Pro Tour Golf Stand Bags next to Tyler Durkee & clubhouse (real knockable physics props!)
    const spawnBag = (x, z, yaw) => {
      const bag = assets.cloneModel('golfBag', false);
      if (bag) {
        const wrapper = new THREE.Group();
        bag.scale.setScalar(1.25);
        bag.position.y = -0.68; // Center mesh around physics box center
        wrapper.add(bag);
        this.scene.add(wrapper);
        if (this.physics) {
          this.physics.addDynamicProp(
            wrapper,
            { x: 0.34, y: 0.68, z: 0.38 },
            { mass: 6.5, x, y: 0.72, z, yaw }
          );
        } else {
          wrapper.position.set(x, 0.68, z);
          wrapper.rotation.y = yaw;
          this.addCollider(x - 0.45, x + 0.45, z - 0.45, z + 0.45, 1.4);
        }
      }
    };
    spawnBag(69.2, 1.8, -0.9);
    spawnBag(69.6, -1.9, -2.1);

    // === NEW CHARACTER: TYLER DURKEE (High-Poly Blender Model!) ===
    this.tylerNpc = this._createNPC({
      name: 'Tyler Durkee',
      modelKey: 'tyler',
      x: this.spots.tyler.x,
      z: this.spots.tyler.z,
      yaw: -Math.PI / 2, // Facing West toward East Ave & James!
      bubbleText: '"Yo James! Wanna play golf?"',
      bubbleBorder: '#10b981',
    });

    // Country Club Floating Sign
    const golfSign = createFloatingSign(
      'SPRINGFIELD GOLF CLUB',
      'TYLER DURKEE • REALISTIC 3D SIMULATOR',
      '#065f46',
      '#facc15',
      12.4,
      3.3
    );
    golfSign.position.set(78, 13.8, 2);
    this.scene.add(golfSign);
    this.floatingSigns.push({ sprite: golfSign, baseY: 13.8, phase: 1.4 });
  }

  _buildPerimeterFoliage() {
    const coords = [
      [-66, -62], [-66, -40], [-66, -18], [-66, 6], [-66, 28], [-66, 52],
      [66, -62], [66, -38], [66, 34], [66, 56],
      [92, -32], [92, -16], [92, 24], [82, -28], [82, 26],
      [-4, -64], [8, -64], [-4, 62], [8, 62], [-46, 60], [-56, 56],
      [54, 62], [58, -56],
    ];
    coords.forEach(([x, z], idx) => {
      this._spawnTree(x, z, idx % 2 === 0 ? 'oak' : 'pine', true);
    });
  }

  _spawnTree(x, z, type = 'oak', addCollider = false) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const modelKey = type === 'pine' ? 'treePine' : 'treeOak';
    const glbTree = assets.cloneModel(modelKey, false);

    if (glbTree) {
      const scaleVar = 0.92 + ((Math.abs(x * 7 + z * 13) % 10) / 10) * 0.28;
      glbTree.scale.setScalar(scaleVar);
      glbTree.rotation.y = (x * 0.7 + z * 1.1) % (Math.PI * 2);
      group.add(glbTree);
    } else {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.42, 2.2, 12),
        pbrMat(0x78350f, { roughness: 0.9 })
      );
      trunk.position.y = 1.1;
      trunk.castShadow = true;
      group.add(trunk);
      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(1.8, 16, 12),
        pbrMat(0x16a34a, { roughness: 0.8 })
      );
      canopy.position.y = 3.4;
      canopy.castShadow = true;
      group.add(canopy);
    }

    this.scene.add(group);
    if (addCollider) {
      this.addCollider(x - 0.8, x + 0.8, z - 0.8, z + 0.8);
    }
  }

  _createNPC({
    name,
    modelKey = 'townNpc',
    x,
    z,
    yaw = 0,
    shirtColor = null,
    pantsColor = null,
    hairColor = null,
    bubbleText = null,
    bubbleBorder = '#1e293b',
  }) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = yaw;

    const body = new THREE.Group();
    group.add(body);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.3),
      new THREE.MeshBasicMaterial({ map: sharedBlobShadowTex, transparent: true, depthWrite: false, opacity: 0.48 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    group.add(shadow);

    const needsTint = modelKey === 'townNpc' && (shirtColor || pantsColor || hairColor);
    const glb = assets.cloneModel(modelKey, needsTint);
    let leftArm = null;
    let rightArm = null;

    if (glb) {
      glb.scale.setScalar(1.12);
      if (needsTint) {
        glb.traverse((child) => {
          if (child.isMesh && child.material) {
            const mName = child.material.name || '';
            if (shirtColor && mName.startsWith('ShirtMat')) child.material.color.setHex(shirtColor);
            if (pantsColor && mName.startsWith('PantsMat')) child.material.color.setHex(pantsColor);
            if (hairColor && mName.startsWith('HairMat')) child.material.color.setHex(hairColor);
          }
        });
      }
      leftArm = glb.getObjectByName('LeftArmPivot') || null;
      rightArm = glb.getObjectByName('RightArmPivot') || null;
      body.add(glb);
    } else {
      const torso = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.24, 0.7, 10, 16),
        pbrMat(shirtColor || 0x2563eb)
      );
      torso.position.y = 1.0;
      torso.castShadow = true;
      body.add(torso);
    }

    const exclam = createFloatingSign('!', null, '#ef4444', '#fef08a', 1.2, 1.2);
    exclam.position.set(0, 3.05, 0);
    exclam.visible = false;
    group.add(exclam);

    let bubble = null;
    if (bubbleText) {
      bubble = createSpeechBubble(bubbleText, bubbleBorder);
      bubble.position.set(0, 2.95, 0);
      group.add(bubble);
    }

    this.scene.add(group);

    const npc = {
      name,
      group,
      body,
      leftArm,
      rightArm,
      exclam,
      bubble,
      radius: 0.52,
      flinchTimer: 0,
      bumpCooldown: 0,
      baseYaw: yaw,
      basePhase: Math.random() * Math.PI * 2,
    };

    // Solid cannon-es physics collider for NPC so the Black Camry & flying props physically collide with them!
    if (this.physics) {
      const npcBody = this.physics.addStaticBox(x, 1.0, z, 0.88, 2.0, 0.88);
      npcBody.addEventListener('collide', () => {
        if (npc.bumpCooldown <= 0) {
          npc.flinchTimer = 0.95;
          npc.bumpCooldown = 0.7;
          sound.playNpcFlinch();
        }
      });
      npc.physicsBody = npcBody;
    }

    this.npcs.push(npc);
    return npc;
  }

  _spawnParkedCar(x, z, yaw, bodyColor) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = yaw;

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 5.0),
      new THREE.MeshBasicMaterial({ map: sharedBlobShadowTex, transparent: true, depthWrite: false, opacity: 0.5 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    group.add(shadow);

    let hlMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.8,
    });

    const carGlb = assets.cloneModel('parkedCar', true);
    if (carGlb) {
      carGlb.position.y = 0.34;
      carGlb.traverse((child) => {
        if (child.isMesh && child.material) {
          const mName = child.material.name || '';
          if (mName.startsWith('PaintMat')) {
            child.material.color.setHex(bodyColor);
          } else if (mName.startsWith('HeadlightMat')) {
            hlMat = child.material;
          }
        }
      });
      group.add(carGlb);

      // Attach 4 high-poly Blender wheels!
      const wheelCoords = [
        [0.95, 0.37, 1.38],
        [-0.95, 0.37, 1.38],
        [0.95, 0.37, -1.36],
        [-0.95, 0.37, -1.36],
      ];
      wheelCoords.forEach(([wx, wy, wz]) => {
        const w = assets.cloneModel('wheel', false);
        if (w) {
          w.position.set(wx, wy, wz);
          group.add(w);
        }
      });
    } else {
      const lower = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.62, 4.1), pbrMat(bodyColor, { roughness: 0.25, metalness: 0.6 }));
      lower.position.y = 0.58;
      lower.castShadow = true;
      group.add(lower);
    }

    // Alarm flash beam cones
    const beamGroup = new THREE.Group();
    const beamGeo = new THREE.ConeGeometry(0.85, 3.2, 12, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const b1 = new THREE.Mesh(beamGeo, beamMat);
    b1.position.set(-0.62, 0.72, 3.6);
    const b2 = b1.clone();
    b2.position.x = 0.62;
    beamGroup.add(b1, b2);
    beamGroup.visible = false;
    group.add(beamGroup);

    this.scene.add(group);

    const halfX = Math.abs(Math.sin(yaw)) > 0.5 ? 2.1 : 1.1;
    const halfZ = Math.abs(Math.sin(yaw)) > 0.5 ? 1.1 : 2.1;
    this.addCollider(x - halfX, x + halfX, z - halfZ, z + halfZ, 1.42);

    this.parkedCars.push({ group, beamGroup, hlMat, alarmTimer: 0 });
  }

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

  update(dt, elapsed, playerPos = null) {
    for (const c of this.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 130) c.group.position.x = -125;
    }

    for (const item of this.floatingSigns) {
      item.sprite.position.y = item.baseY + Math.sin(elapsed * 2.1 + item.phase) * 0.25;
    }

    // Subtle animated ripples on Lake Accotink
    if (this.pondMesh) {
      this.pondMesh.position.y = -0.04 + Math.sin(elapsed * 1.8) * 0.02;
      if (this.pondMesh.material.bumpMap) {
        this.pondMesh.material.bumpMap.offset.x = elapsed * 0.03;
        this.pondMesh.material.bumpMap.offset.y = elapsed * 0.02;
      }
    }

    // Flutter practice putting green flag
    if (this.practiceFlag) {
      this.practiceFlag.rotation.y = Math.sin(elapsed * 4.2) * 0.22;
    }

    if (this.calfSpotlight) {
      this.calfSpotlight.material.opacity = 0.14 + Math.sin(elapsed * 3.5) * 0.05;
    }

    for (const npc of this.npcs) {
      if (npc.bumpCooldown > 0) npc.bumpCooldown = Math.max(0, npc.bumpCooldown - dt);
      if (npc.flinchTimer > 0) {
        npc.flinchTimer = Math.max(0, npc.flinchTimer - dt);
        const t = 1 - npc.flinchTimer / 0.95;
        const jump = t < 0.45 ? Math.sin((t / 0.45) * Math.PI) * 0.95 : 0;
        npc.body.position.y = jump;
        npc.body.rotation.x = t < 0.5 ? -0.32 * Math.sin((t / 0.5) * Math.PI) : 0;
        npc.exclam.visible = true;
        if (npc.bubble) npc.bubble.visible = false;
      } else {
        npc.body.position.y = Math.sin(elapsed * 2.5 + npc.basePhase) * 0.025;
        npc.body.rotation.x = 0;
        npc.exclam.visible = false;
        if (npc.bubble) npc.bubble.visible = true;

        // Tyler Durkee waves warmly & turns toward James when James approaches!
        if (npc === this.tylerNpc && playerPos) {
          const dist = npc.group.position.distanceTo(playerPos);
          if (dist < 15) {
            const targetYaw = Math.atan2(
              playerPos.x - npc.group.position.x,
              playerPos.z - npc.group.position.z
            );
            let diff = targetYaw - npc.group.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            npc.group.rotation.y += diff * Math.min(1, dt * 5);
            if (npc.leftArm) {
              npc.leftArm.rotation.z = -2.35 + Math.sin(elapsed * 7.5) * 0.25;
              npc.leftArm.rotation.x = -0.25;
            }
          } else {
            let diff = npc.baseYaw - npc.group.rotation.y;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            npc.group.rotation.y += diff * Math.min(1, dt * 3);
            if (npc.leftArm) {
              npc.leftArm.rotation.z *= 0.88;
              npc.leftArm.rotation.x *= 0.88;
            }
          }
        }
      }
    }

    for (const car of this.parkedCars) {
      if (car.alarmTimer > 0) {
        car.alarmTimer = Math.max(0, car.alarmTimer - dt);
        const flashOn = Math.floor(car.alarmTimer * 10) % 2 === 0;
        car.beamGroup.visible = flashOn;
        if (car.hlMat && 'emissiveIntensity' in car.hlMat) {
          car.hlMat.emissiveIntensity = flashOn ? 4.0 : 0.8;
        }
      } else {
        car.beamGroup.visible = false;
        if (car.hlMat && 'emissiveIntensity' in car.hlMat) {
          car.hlMat.emissiveIntensity = 0.8;
        }
      }
    }
  }
}
