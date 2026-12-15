import * as THREE from 'three';

const SHOUT_LINES = [
  'BRO!!',
  'WAIT A SECOND!!',
  'EXCUSE ME?!',
  'IS THAT BLANTON\'S?!',
  'NO CHANCE!!',
  'I GOT THIS!!',
  'SPRINGFIELD!!',
];

function createBlobShadowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.42)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export const sharedBlobShadowTex = createBlobShadowTexture();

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

function createShoutSprite(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Comic burst pill
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 10;
  drawRoundRect(ctx, 14, 18, 484, 92, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.font = '900 40px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.6, 1.15, 1);
  return sprite;
}

export class Player {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.position = this.group.position;
    this.position.set(-19, 0, 48);

    this.yaw = Math.PI; // Facing north toward road
    this.speed = 0;
    this.maxWalkSpeed = 10.5;
    this.radius = 0.55;

    this.state = 'foot'; // 'foot' | 'driving'
    this.carryType = null; // null | 'meat' | 'seltzer'
    this.calfReps = 0;
    this.walkPhase = 0;
    this.calfPumpTimer = 0;
    this.externalForce = new THREE.Vector3();
    this.vy = 0;
    this.isGrounded = true;
    this.lastVx = 0;
    this.lastVz = 0;

    // Active 3D Loud Talker rings & floating shouts
    this.shockwaves = [];
    this.shoutSprites = [];
    this.yellCount = 0;

    this._buildMesh();
    this._buildCarriedItems();
    this.scene.add(this.group);
  }

  _buildMesh() {
    const flat = (color, opts = {}) =>
      new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });

    const skinMat = flat(0xf1c29b);
    const hairMat = flat(0x231b16);
    const beardMat = flat(0x1f1713);
    const shirtMat = flat(0x881337); // Maroon athletic t-shirt
    const shortsMat = flat(0x1e293b); // Dark charcoal baggy gym shorts
    const stripeMat = flat(0xe2e8f0);
    const shoeMat = flat(0xf8fafc);
    const soleMat = flat(0xef4444);
    const watchBandMat = flat(0x0f172a);
    const watchFaceMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

    // Ground blob shadow
    const shadowGeo = new THREE.PlaneGeometry(1.5, 1.5);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: sharedBlobShadowTex,
      transparent: true,
      depthWrite: false,
    });
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.03;
    this.group.add(this.shadow);

    // Body root (for bounce/calf-raise animations)
    this.bodyRoot = new THREE.Group();
    this.group.add(this.bodyRoot);

    // === LEGS: Absurdly long baggy gym shorts + comically thin toothpick calves ===
    this.leftLegPivot = new THREE.Group();
    this.leftLegPivot.position.set(-0.22, 1.02, 0);
    this.rightLegPivot = new THREE.Group();
    this.rightLegPivot.position.set(0.22, 1.02, 0);
    this.bodyRoot.add(this.leftLegPivot, this.rightLegPivot);

    const buildLeg = (pivot, side) => {
      // Absurdly long, wide baggy gym short leg extending past knee down to shin!
      const shortLeg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.38), shortsMat);
      shortLeg.position.set(0, -0.34, 0);
      pivot.add(shortLeg);

      // Subtle white athletic side stripe on baggy shorts
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.66, 0.08), stripeMat);
      stripe.position.set(side * 0.18, -0.34, 0);
      pivot.add(stripe);

      // Toothpick calf group — scales dynamically thicker on XZ during gym reps!
      const calfGroup = new THREE.Group();
      calfGroup.position.set(0, -0.78, 0);

      // Ultra-thin base shin/calf cylinder
      const shin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.038, 0.34, 7),
        skinMat
      );
      calfGroup.add(shin);

      // Sculpted calf muscle bulge (starts tiny, grows into comical diamond calf!)
      const muscle = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.052, 0),
        skinMat
      );
      muscle.position.set(0, 0.04, -0.025);
      muscle.scale.set(0.85, 1.35, 0.8);
      calfGroup.add(muscle);

      pivot.add(calfGroup);

      // Low-poly running sneaker
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.34), shoeMat);
      shoe.position.set(0, -0.96, 0.06);
      pivot.add(shoe);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.04, 0.36), soleMat);
      sole.position.set(0, -1.01, 0.06);
      pivot.add(sole);

      return { calfGroup, muscle };
    };

    const leftLeg = buildLeg(this.leftLegPivot, -1);
    const rightLeg = buildLeg(this.rightLegPivot, 1);
    this.leftCalf = leftLeg.calfGroup;
    this.rightCalf = rightLeg.calfGroup;
    this.leftMuscle = leftLeg.muscle;
    this.rightMuscle = rightLeg.muscle;

    // Waistband connecting the baggy shorts
    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.42), shortsMat);
    waist.position.set(0, 1.0, 0);
    this.bodyRoot.add(waist);

    // === ATHLETIC UPPER BODY (Maroon T-Shirt, broad V-taper) ===
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.68, 0.44), shirtMat);
    chest.position.set(0, 1.44, 0);
    this.bodyRoot.add(chest);

    const upperShoulders = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.28, 0.46), shirtMat);
    upperShoulders.position.set(0, 1.66, 0);
    this.bodyRoot.add(upperShoulders);

    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.16, 7), skinMat);
    neck.position.set(0, 1.84, 0);
    this.bodyRoot.add(neck);

    // === HEAD (Short dark hair + Full trimmed dark beard) ===
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 2.08, 0);
    this.bodyRoot.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.46, 0.42), skinMat);
    this.headGroup.add(head);

    // Short dark hair cap + side fades
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.15, 0.45), hairMat);
    hairTop.position.set(0, 0.21, -0.01);
    this.headGroup.add(hairTop);

    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.12), hairMat);
    hairBack.position.set(0, 0.08, -0.18);
    this.headGroup.add(hairBack);

    // Full trimmed dark beard (chin, jaw, cheeks, mustache)
    const beardChin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.21, 0.44), beardMat);
    beardChin.position.set(0, -0.15, 0.01);
    this.headGroup.add(beardChin);

    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.06), beardMat);
    mustache.position.set(0, -0.03, 0.21);
    this.headGroup.add(mustache);

    // Eyes & expressive brows
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
    const leftEye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), eyeMat);
    leftEye.position.set(-0.1, 0.05, 0.21);
    const rightEye = leftEye.clone();
    rightEye.position.x = 0.1;
    this.headGroup.add(leftEye, rightEye);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.035, 0.04), hairMat);
    brow.position.set(-0.1, 0.11, 0.215);
    const rightBrow = brow.clone();
    rightBrow.position.x = 0.1;
    this.headGroup.add(brow, rightBrow);

    // === ARMS + APPLE WATCH ON LEFT WRIST ===
    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(-0.56, 1.68, 0);
    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(0.56, 1.68, 0);
    this.bodyRoot.add(this.leftArmPivot, this.rightArmPivot);

    const buildArm = (pivot, hasWatch) => {
      // T-shirt sleeve
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), shirtMat);
      sleeve.position.set(0, -0.1, 0);
      pivot.add(sleeve);

      // Muscular bicep & forearm
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.44, 0.19), skinMat);
      forearm.position.set(0, -0.44, 0);
      pivot.add(forearm);

      if (hasWatch) {
        // Apple Watch band + glowing screen on left wrist
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 0.22), watchBandMat);
        band.position.set(0, -0.54, 0);
        pivot.add(band);

        const screen = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.09, 0.09), watchFaceMat);
        screen.position.set(-0.11, -0.54, 0.02);
        pivot.add(screen);
      }

      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), skinMat);
      hand.position.set(0, -0.7, 0);
      pivot.add(hand);
    };

    buildArm(this.leftArmPivot, true);
    buildArm(this.rightArmPivot, false);
  }

  _buildCarriedItems() {
    this.carryAnchor = new THREE.Group();
    this.carryAnchor.position.set(0, 2.48, 0.05);
    this.bodyRoot.add(this.carryAnchor);

    // 1. Comically oversized Costco Bulk Meat Pack
    this.meatMesh = new THREE.Group();
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.22, 0.95),
      new THREE.MeshLambertMaterial({ color: 0xf8fafc, flatShading: true })
    );
    const beef = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.32, 0.8),
      new THREE.MeshLambertMaterial({ color: 0xb91c1c, flatShading: true })
    );
    beef.position.y = 0.18;
    const marbling1 = new THREE.Mesh(
      new THREE.BoxGeometry(1.25, 0.04, 0.1),
      new THREE.MeshBasicMaterial({ color: 0xfef2f2 })
    );
    marbling1.position.set(0, 0.35, -0.15);
    const marbling2 = marbling1.clone();
    marbling2.position.z = 0.16;
    const label = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.04, 0.32),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    label.position.set(0.35, 0.36, 0.02);
    this.meatMesh.add(tray, beef, marbling1, marbling2, label);
    this.meatMesh.visible = false;
    this.carryAnchor.add(this.meatMesh);

    // 2. Towering Stack of Seltzer Water Cases
    this.seltzerMesh = new THREE.Group();
    const colors = [0x0ea5e9, 0x22c55e, 0xf43f5e, 0x8b5cf6];
    for (let i = 0; i < 4; i++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.36, 0.72),
        new THREE.MeshLambertMaterial({ color: colors[i], flatShading: true })
      );
      box.position.y = 0.18 + i * 0.37;
      box.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.06;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1.17, 0.1, 0.74),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      stripe.position.y = box.position.y;
      stripe.rotation.y = box.rotation.y;
      this.seltzerMesh.add(box, stripe);
    }
    this.seltzerMesh.visible = false;
    this.carryAnchor.add(this.seltzerMesh);
  }

  setCarryItem(type) {
    this.carryType = type;
    this.meatMesh.visible = type === 'meat';
    this.seltzerMesh.visible = type === 'seltzer';
  }

  // +8% thicker calves per rep!
  setCalfReps(reps) {
    this.calfReps = reps;
    this.calfPumpTimer = 0.28;
    // Multiplicative +8% per rep (1.08^10 = 2.16x thickness!) plus sculpted muscle diamond pop
    const scaleXZ = Math.pow(1.08, reps);
    const musclePop = 1 + reps * 0.15;
    this.leftCalf.scale.set(scaleXZ, 1, scaleXZ);
    this.rightCalf.scale.set(scaleXZ, 1, scaleXZ);
    this.leftMuscle.scale.set(0.85 * musclePop, 1.35 + reps * 0.05, 0.8 * musclePop);
    this.rightMuscle.scale.set(0.85 * musclePop, 1.35 + reps * 0.05, 0.8 * musclePop);
  }

  getCalfPercent() {
    return 100 + this.calfReps * 8;
  }

  // Trigger the signature "Loud Talker" 3D cartoon soundwave rings + comic shout
  triggerLoudTalker(customLine = null, originPos = null) {
    this.yellCount++;
    const origin = originPos
      ? originPos.clone()
      : new THREE.Vector3(this.position.x, this.position.y + 2.15, this.position.z);

    const ringColors = [0x38bdf8, 0xfacc15, 0xffffff];
    ringColors.forEach((col, idx) => {
      const geo = new THREE.TorusGeometry(0.65, 0.11, 8, 28);
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.95,
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.copy(origin);
      this.scene.add(ring);

      this.shockwaves.push({
        mesh: ring,
        age: -idx * 0.075,
        duration: 0.72,
        maxScale: 24,
      });
    });

    const line = customLine || SHOUT_LINES[Math.floor(Math.random() * SHOUT_LINES.length)];
    const sprite = createShoutSprite(line);
    sprite.position.set(origin.x, origin.y + 1.15, origin.z);
    this.scene.add(sprite);
    this.shoutSprites.push({
      sprite,
      age: 0,
      duration: 1.45,
      startY: origin.y + 1.15,
    });

    return origin;
  }

  setDriving(driving) {
    this.state = driving ? 'driving' : 'foot';
    this.group.visible = !driving;
  }

  jump() {
    if (this.state === 'foot' && this.isGrounded) {
      this.vy = 9.2;
      this.isGrounded = false;
      return true;
    }
    return false;
  }

  update(dt, moveInput, worldColliders, bounds, cameraYaw = 0, physics = null) {
    // Update Loud Talker 3D shockwave rings & comic shouts regardless of foot/car state
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      if (sw.age < 0) {
        sw.mesh.visible = false;
        continue;
      }
      sw.mesh.visible = true;
      const t = sw.age / sw.duration;
      if (t >= 1) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const s = 1 + t * sw.maxScale;
        sw.mesh.scale.set(s, s, 1 + t * 2.5);
        sw.mesh.material.opacity = (1 - t) * 0.9;
      }
    }

    for (let i = this.shoutSprites.length - 1; i >= 0; i--) {
      const item = this.shoutSprites[i];
      item.age += dt;
      const t = item.age / item.duration;
      if (t >= 1) {
        this.scene.remove(item.sprite);
        item.sprite.material.map.dispose();
        item.sprite.material.dispose();
        this.shoutSprites.splice(i, 1);
      } else {
        item.sprite.position.y = item.startY + t * 1.8;
        const pop = t < 0.12 ? 0.5 + (t / 0.12) * 0.65 : 1.05;
        item.sprite.scale.set(4.6 * pop, 1.15 * pop, 1);
        item.sprite.material.opacity = t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;
      }
    }

    if (this.state !== 'foot') return;

    // Camera-relative movement vector (stick up = forward along camera look direction)
    const cosY = Math.cos(cameraYaw);
    const sinY = Math.sin(cameraYaw);
    const worldInX = moveInput.x * cosY + moveInput.y * sinY;
    const worldInZ = -moveInput.x * sinY + moveInput.y * cosY;

    let vx = worldInX * this.maxWalkSpeed;
    let vz = worldInZ * this.maxWalkSpeed;

    // Slow slightly when carrying massive Costco haul
    if (this.carryType) {
      vx *= 0.86;
      vz *= 0.86;
    }

    // Add Rover dog tug forces
    vx += this.externalForce.x;
    vz += this.externalForce.z;
    this.externalForce.multiplyScalar(0.85);

    this.lastVx = vx;
    this.lastVz = vz;

    const speed = Math.hypot(vx, vz);
    this.speed = speed;

    // Integrate with simple axis-separated AABB collision
    const nextX = this.position.x + vx * dt;
    const nextZ = this.position.z + vz * dt;

    if (!this._collides(nextX, this.position.z, worldColliders, bounds)) {
      this.position.x = nextX;
    }
    if (!this._collides(this.position.x, nextZ, worldColliders, bounds)) {
      this.position.z = nextZ;
    }

    // Vertical jump physics
    if (!this.isGrounded || this.vy > 0) {
      this.vy -= 26 * dt;
      this.position.y += this.vy * dt;
      if (this.position.y <= 0) {
        this.position.y = 0;
        this.vy = 0;
        this.isGrounded = true;
      }
    }

    // Keep shadow flat on ground while jumping
    this.shadow.position.y = 0.03 - this.position.y;
    const shadowScale = Math.max(0.55, 1 - this.position.y * 0.18);
    this.shadow.scale.setScalar(shadowScale);

    // Let James push dynamic physics props (carts, cones, coolers)!
    if (physics && speed > 0.8) {
      physics.pushPropsFromPlayer(this.position, vx, vz);
    }

    // Smooth facing rotation toward camera-relative input direction
    if (Math.hypot(worldInX, worldInZ) > 0.12) {
      const targetYaw = Math.atan2(worldInX, worldInZ);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 14);
    }
    this.group.rotation.y = this.yaw;

    // Limb & body animation
    if (speed > 0.45) {
      this.walkPhase += dt * Math.min(15, 7 + speed * 0.7);
      const swing = Math.sin(this.walkPhase) * 0.75;
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.bodyRoot.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.1;

      if (this.carryType) {
        this.leftArmPivot.rotation.x = -Math.PI + 0.25;
        this.rightArmPivot.rotation.x = -Math.PI + 0.25;
      } else {
        this.leftArmPivot.rotation.x = -swing * 0.75;
        this.rightArmPivot.rotation.x = swing * 0.75;
      }
    } else {
      this.leftLegPivot.rotation.x *= 0.82;
      this.rightLegPivot.rotation.x *= 0.82;
      this.bodyRoot.position.y *= 0.82;
      if (this.carryType) {
        this.leftArmPivot.rotation.x = -Math.PI + 0.25;
        this.rightArmPivot.rotation.x = -Math.PI + 0.25;
      } else {
        this.leftArmPivot.rotation.x *= 0.82;
        this.rightArmPivot.rotation.x *= 0.82;
      }
    }

    // Calf raise bounce visual
    if (this.calfPumpTimer > 0) {
      this.calfPumpTimer = Math.max(0, this.calfPumpTimer - dt);
      const lift = Math.sin((this.calfPumpTimer / 0.28) * Math.PI) * 0.24;
      this.bodyRoot.position.y = Math.max(this.bodyRoot.position.y, lift);
    }
  }

  _collides(x, z, colliders, bounds) {
    if (x < bounds.minX + 1 || x > bounds.maxX - 1 || z < bounds.minZ + 1 || z > bounds.maxZ - 1) {
      return true;
    }
    const r = this.radius;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  reset() {
    this.position.set(-19, 0, 48);
    this.yaw = Math.PI;
    this.speed = 0;
    this.setDriving(false);
    this.setCarryItem(null);
    this.setCalfReps(0);
    this.yellCount = 0;
    this.externalForce.set(0, 0, 0);
  }
}
