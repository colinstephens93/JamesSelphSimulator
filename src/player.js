import * as THREE from 'three';
import { assets } from './assets.js';
import { sound } from './audio.js';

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
  grad.addColorStop(0, 'rgba(0,0,0,0.34)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.16)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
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
    this.position.set(-19, 0, 45.2);

    this.yaw = Math.PI; // Facing north toward road
    this.speed = 0;
    this.maxWalkSpeed = 10.5;
    this.radius = 0.55;

    this.state = 'foot'; // 'foot' | 'driving'
    this.carryType = null; // null | 'meat' | 'seltzer'
    this.calfReps = 0;
    this.walkPhase = 0;
    this.lastStepHalf = 0;
    this.calfPumpTimer = 0;
    this.externalForce = new THREE.Vector3();
    this.vy = 0;
    this.isGrounded = true;
    this.lastVx = 0;
    this.lastVz = 0;

    this.shockwaves = [];
    this.shoutSprites = [];
    this.yellCount = 0;

    this._buildMesh();
    this._buildCarriedItems();
    this.scene.add(this.group);
  }

  _buildMesh() {
    // Subtle contact grounding shadow (supplements real directional PCF shadows!)
    const shadowGeo = new THREE.PlaneGeometry(1.4, 1.4);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: sharedBlobShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    this.shadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.025;
    this.group.add(this.shadow);

    this.bodyRoot = new THREE.Group();
    this.group.add(this.bodyRoot);

    const glbModel = assets.cloneModel('james', false);
    if (glbModel) {
      // Scale Blender 1.88m sculpted James slightly for crisp readability in 3rd-person world
      glbModel.scale.setScalar(1.12);
      this.bodyRoot.add(glbModel);
      this.highPolyModel = glbModel;

      this.headGroup = glbModel.getObjectByName('HeadGroup') || new THREE.Group();
      this.leftArmPivot = glbModel.getObjectByName('LeftArmPivot') || new THREE.Group();
      this.rightArmPivot = glbModel.getObjectByName('RightArmPivot') || new THREE.Group();
      this.leftLegPivot = glbModel.getObjectByName('LeftLegPivot') || new THREE.Group();
      this.rightLegPivot = glbModel.getObjectByName('RightLegPivot') || new THREE.Group();
      this.leftCalf = glbModel.getObjectByName('LeftCalf') || new THREE.Group();
      this.rightCalf = glbModel.getObjectByName('RightCalf') || new THREE.Group();
      this.leftMuscle = glbModel.getObjectByName('LeftCalf_Muscle') || null;
      this.rightMuscle = glbModel.getObjectByName('RightCalf_Muscle') || null;
      return;
    }

    // Fallback procedural mesh if GLB did not load
    const std = (color, roughness = 0.65) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05 });
    const skinMat = std(0xf1c29b, 0.58);
    const shirtMat = std(0x881337, 0.8);
    const shortsMat = std(0x1e293b, 0.82);

    this.leftLegPivot = new THREE.Group();
    this.leftLegPivot.position.set(-0.16, 0.95, 0);
    this.rightLegPivot = new THREE.Group();
    this.rightLegPivot.position.set(0.16, 0.95, 0);
    this.bodyRoot.add(this.leftLegPivot, this.rightLegPivot);

    const buildFallbackLeg = (pivot) => {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.55, 16), shortsMat);
      s.position.y = -0.28;
      s.castShadow = true;
      pivot.add(s);
      const calfGroup = new THREE.Group();
      calfGroup.position.set(0, -0.7, 0);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.38, 16), skinMat);
      shin.castShadow = true;
      calfGroup.add(shin);
      pivot.add(calfGroup);
      return calfGroup;
    };

    this.leftCalf = buildFallbackLeg(this.leftLegPivot);
    this.rightCalf = buildFallbackLeg(this.rightLegPivot);
    this.leftMuscle = null;
    this.rightMuscle = null;

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.44, 12, 20), shirtMat);
    torso.position.y = 1.38;
    torso.castShadow = true;
    this.bodyRoot.add(torso);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.88, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 18), skinMat);
    head.castShadow = true;
    this.headGroup.add(head);
    this.bodyRoot.add(this.headGroup);

    this.leftArmPivot = new THREE.Group();
    this.leftArmPivot.position.set(-0.34, 1.56, 0);
    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(0.34, 1.56, 0);
    this.bodyRoot.add(this.leftArmPivot, this.rightArmPivot);
  }

  _buildCarriedItems() {
    this.carryAnchor = new THREE.Group();
    this.carryAnchor.position.set(0, 2.38, 0.06);
    this.bodyRoot.add(this.carryAnchor);

    // 1. Oversized Costco Bulk Meat Pack (smooth PBR)
    this.meatMesh = new THREE.Group();
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.18, 0.92),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
    );
    tray.castShadow = true;
    const beef = new THREE.Mesh(
      new THREE.BoxGeometry(1.34, 0.28, 0.78),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38 })
    );
    beef.position.y = 0.16;
    beef.castShadow = true;
    const label = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.03, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
    );
    label.position.set(0.34, 0.32, 0.02);
    this.meatMesh.add(tray, beef, label);
    this.meatMesh.visible = false;
    this.carryAnchor.add(this.meatMesh);

    // 2. Towering Stack of Kirkland Seltzer Water Cases
    this.seltzerMesh = new THREE.Group();
    const colors = [0x0ea5e9, 0x22c55e, 0xf43f5e, 0x8b5cf6];
    for (let i = 0; i < 4; i++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.12, 0.34, 0.7),
        new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.45 })
      );
      box.position.y = 0.17 + i * 0.35;
      box.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.06;
      box.castShadow = true;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(1.14, 0.09, 0.72),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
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
    const scaleXZ = Math.pow(1.08, reps);
    this.leftCalf.scale.set(scaleXZ, 1, scaleXZ);
    this.rightCalf.scale.set(scaleXZ, 1, scaleXZ);
    if (this.leftMuscle && this.rightMuscle) {
      const pop = 1 + reps * 0.14;
      this.leftMuscle.scale.set(pop, 1 + reps * 0.04, pop);
      this.rightMuscle.scale.set(pop, 1 + reps * 0.04, pop);
    }
  }

  getCalfPercent() {
    return 100 + this.calfReps * 8;
  }

  triggerLoudTalker(customLine = null, originPos = null) {
    this.yellCount++;
    const origin = originPos
      ? originPos.clone()
      : new THREE.Vector3(this.position.x, this.position.y + 2.15, this.position.z);

    const ringColors = [0x38bdf8, 0xfacc15, 0xffffff];
    ringColors.forEach((col, idx) => {
      const geo = new THREE.TorusGeometry(0.65, 0.1, 14, 42);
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

  update(
    dt,
    moveInput,
    worldColliders,
    bounds,
    cameraYaw = 0,
    physics = null,
    npcs = null,
    vehicles = null,
    ramps = null,
    walkableDecks = null
  ) {
    // Update Loud Talker 3D shockwave rings & comic shouts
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

    const cosY = Math.cos(cameraYaw);
    const sinY = Math.sin(cameraYaw);
    const worldInX = moveInput.x * cosY + moveInput.y * sinY;
    const worldInZ = -moveInput.x * sinY + moveInput.y * cosY;

    let vx = worldInX * this.maxWalkSpeed;
    let vz = worldInZ * this.maxWalkSpeed;

    if (this.carryType) {
      vx *= 0.86;
      vz *= 0.86;
    }

    vx += this.externalForce.x;
    vz += this.externalForce.z;
    this.externalForce.multiplyScalar(0.85);

    this.lastVx = vx;
    this.lastVz = vz;

    const speed = Math.hypot(vx, vz);
    this.speed = speed;

    const STEP_HEIGHT = 0.52;
    const curY = this.position.y;
    const nextX = this.position.x + vx * dt;
    const nextZ = this.position.z + vz * dt;

    if (!this._collides(nextX, this.position.z, curY, worldColliders, bounds, ramps, walkableDecks, STEP_HEIGHT)) {
      this.position.x = nextX;
    }
    if (!this._collides(this.position.x, nextZ, curY, worldColliders, bounds, ramps, walkableDecks, STEP_HEIGHT)) {
      this.position.z = nextZ;
    }

    // Solid circle-vs-circle character collision with all NPCs (Tyler Durkee, Fal, Costco Clerk, Taters)!
    if (npcs && npcs.length > 0 && curY < 1.9) {
      for (let i = 0; i < npcs.length; i++) {
        const npc = npcs[i];
        const nx = npc.group.position.x;
        const nz = npc.group.position.z;
        const dx = this.position.x - nx;
        const dz = this.position.z - nz;
        const minDist = this.radius + (npc.radius || 0.52);
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.001;
          const push = minDist - dist;
          const candX = this.position.x + (dx / dist) * push;
          const candZ = this.position.z + (dz / dist) * push;
          if (!this._collides(candX, this.position.z, curY, worldColliders, bounds, ramps, walkableDecks, STEP_HEIGHT)) {
            this.position.x = candX;
          }
          if (!this._collides(this.position.x, candZ, curY, worldColliders, bounds, ramps, walkableDecks, STEP_HEIGHT)) {
            this.position.z = candZ;
          }
          if (speed > 2.2 && (!npc.bumpCooldown || npc.bumpCooldown <= 0)) {
            npc.flinchTimer = 0.62;
            npc.bumpCooldown = 0.85;
            sound.playBump();
            sound.playNpcFlinch();
          }
        }
      }
    }

    // Solid Oriented Bounding Box (OBB) collision between James on foot & ALL parked vehicles (Camry + Golf Carts)!
    const vehicleList = Array.isArray(vehicles) ? vehicles : vehicles ? [vehicles] : [];
    for (let vi = 0; vi < vehicleList.length; vi++) {
      const veh = vehicleList[vi];
      const vehTopY = veh ? (veh.vehicleType === 'cart' ? 1.85 : 1.38) : 1.38;
      // Allow James to jump and stand cleanly on top of the Camry/Golf Cart if his feet clear the roof!
      if (!veh || veh.isOccupied || this.position.y >= vehTopY - 0.16) continue;
      const cx = veh.position.x;
      const cz = veh.position.z;
      const dx = this.position.x - cx;
      const dz = this.position.z - cz;
      const cosC = Math.cos(-veh.yaw);
      const sinC = Math.sin(-veh.yaw);
      const localX = dx * cosC - dz * sinC;
      const localZ = dx * sinC + dz * cosC;
      const halfW = (veh.halfW || 1.08) + this.radius;
      const halfL = (veh.halfL || 2.32) + this.radius;
      if (Math.abs(localX) < halfW && Math.abs(localZ) < halfL) {
        const penX = halfW - Math.abs(localX);
        const penZ = halfL - Math.abs(localZ);
        let pushLocalX = 0;
        let pushLocalZ = 0;
        if (penX < penZ) {
          pushLocalX = localX >= 0 ? penX : -penX;
        } else {
          pushLocalZ = localZ >= 0 ? penZ : -penZ;
        }
        const cosW = Math.cos(veh.yaw);
        const sinW = Math.sin(veh.yaw);
        const worldPushX = pushLocalX * cosW - pushLocalZ * sinW;
        const worldPushZ = pushLocalX * sinW + pushLocalZ * cosW;
        const candX = this.position.x + worldPushX;
        const candZ = this.position.z + worldPushZ;
        if (!this._collides(candX, this.position.z, curY, worldColliders, bounds, ramps, walkableDecks, STEP_HEIGHT)) {
          this.position.x = candX;
        }
        if (!this._collides(this.position.x, candZ, curY, worldColliders, bounds, ramps, walkableDecks, STEP_HEIGHT)) {
          this.position.z = candZ;
        }
      }
    }

    // Compute exact 3D physical support height beneath James (ground, sloped ramps, wooden dock, low platforms, cars!)
    const supportY = this._getSupportHeight(
      this.position.x,
      this.position.z,
      this.position.y,
      worldColliders,
      ramps,
      walkableDecks,
      vehicleList,
      STEP_HEIGHT
    );

    // Smooth 3D vertical & ramp-following gravity physics!
    if (this.isGrounded && this.vy <= 0) {
      if (supportY >= this.position.y - 0.36 && supportY <= this.position.y + STEP_HEIGHT) {
        // Glue cleanly up and down ramps & docks without hopping
        this.position.y = supportY;
        this.vy = 0;
      } else if (supportY < this.position.y - 0.36) {
        // Walked off the high edge of the stunt ramp, dock, or car roof -> launch/fall with gravity!
        this.isGrounded = false;
      }
    }

    if (!this.isGrounded || this.vy > 0) {
      this.vy -= 26 * dt;
      this.position.y += this.vy * dt;
      if (this.position.y <= supportY && this.vy <= 0) {
        this.position.y = supportY;
        this.vy = 0;
        this.isGrounded = true;
      }
    }

    // Keep contact shadow resting cleanly on the physical surface right beneath James!
    const heightAboveSurface = Math.max(0, this.position.y - supportY);
    this.shadow.position.y = -heightAboveSurface + 0.028;
    const shadowScale = Math.max(0.55, 1 - heightAboveSurface * 0.18);
    this.shadow.scale.setScalar(shadowScale);

    if (physics) {
      physics.collidePlayerWithProps(this.position, this.radius, vx, vz);
    }

    if (Math.hypot(worldInX, worldInZ) > 0.12) {
      const targetYaw = Math.atan2(worldInX, worldInZ);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 14);
    }
    this.group.rotation.y = this.yaw;

    // Smooth anatomical limb & body locomotion + crisp synced footsteps!
    if (speed > 0.45) {
      this.walkPhase += dt * Math.min(15, 7 + speed * 0.7);
      const stepHalf = Math.floor(this.walkPhase / Math.PI);
      if (stepHalf !== this.lastStepHalf && this.isGrounded) {
        this.lastStepHalf = stepHalf;
        const onGrass = Math.abs(this.position.x) > 58 || (Math.abs(this.position.x) < 46 && Math.abs(this.position.z) < 30);
        sound.playFootstep(onGrass);
      }
      const swing = Math.sin(this.walkPhase) * 0.68;
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.bodyRoot.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.085;

      if (this.carryType) {
        this.leftArmPivot.rotation.x = -Math.PI + 0.25;
        this.rightArmPivot.rotation.x = -Math.PI + 0.25;
      } else {
        this.leftArmPivot.rotation.x = -swing * 0.72;
        this.rightArmPivot.rotation.x = swing * 0.72;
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

    if (this.calfPumpTimer > 0) {
      this.calfPumpTimer = Math.max(0, this.calfPumpTimer - dt);
      const lift = Math.sin((this.calfPumpTimer / 0.28) * Math.PI) * 0.24;
      this.bodyRoot.position.y = Math.max(this.bodyRoot.position.y, lift);
    }
  }

  _isOnWalkableDeck(x, z, decks) {
    if (!decks || decks.length === 0) return false;
    for (let i = 0; i < decks.length; i++) {
      const d = decks[i];
      if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) {
        return true;
      }
    }
    return false;
  }

  _getSupportHeight(x, z, curY, colliders, ramps, walkableDecks, vehicleList, stepHeight = 0.52) {
    let supportY = 0;

    // 1. Sloped physical ramps (e.g., South Springfield Blvd Stunt Ramp!)
    if (ramps && ramps.length > 0) {
      for (let i = 0; i < ramps.length; i++) {
        const ramp = ramps[i];
        if (x >= ramp.minX - 0.2 && x <= ramp.maxX + 0.2 && z >= ramp.minZ - 0.15 && z <= ramp.maxZ + 0.15) {
          const rh = ramp.getHeightAt(x);
          if (rh <= curY + stepHeight) {
            supportY = Math.max(supportY, rh);
          }
        }
      }
    }

    // 2. Walkable raised decks (e.g., Lake Accotink wooden lakeside dock!)
    if (walkableDecks && walkableDecks.length > 0) {
      for (let i = 0; i < walkableDecks.length; i++) {
        const d = walkableDecks[i];
        if (x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ && d.topY <= curY + stepHeight) {
          supportY = Math.max(supportY, d.topY);
        }
      }
    }

    // 3. Top surfaces of physical static box colliders (benches, counters, parked cars if jumped onto!)
    const footR = this.radius * 0.65;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.tag === 'pond') continue;
      const topY = c.maxY !== undefined ? c.maxY : 6;
      if (topY <= 2.4 && curY >= topY - 0.24) {
        if (x + footR > c.minX && x - footR < c.maxX && z + footR > c.minZ && z - footR < c.maxZ) {
          supportY = Math.max(supportY, topY);
        }
      }
    }

    // 4. Top of parked Camry / Golf Carts if James jumps onto them!
    if (vehicleList && vehicleList.length > 0) {
      for (let i = 0; i < vehicleList.length; i++) {
        const veh = vehicleList[i];
        if (!veh || veh.isOccupied) continue;
        const vehTopY = veh.vehicleType === 'cart' ? 1.85 : 1.38;
        if (curY >= vehTopY - 0.24) {
          const dx = x - veh.position.x;
          const dz = z - veh.position.z;
          const cosC = Math.cos(-veh.yaw);
          const sinC = Math.sin(-veh.yaw);
          const localX = dx * cosC - dz * sinC;
          const localZ = dx * sinC + dz * cosC;
          if (Math.abs(localX) < (veh.halfW || 1.08) && Math.abs(localZ) < (veh.halfL || 2.32)) {
            supportY = Math.max(supportY, vehTopY);
          }
        }
      }
    }

    return supportY;
  }

  _collides(x, z, curY, colliders, bounds, ramps = null, walkableDecks = null, stepHeight = 0.52) {
    if (x < bounds.minX + 1 || x > bounds.maxX - 1 || z < bounds.minZ + 1 || z > bounds.maxZ - 1) {
      return true;
    }
    const r = this.radius;

    // 1. Sloped Ramps: block walking into tall vertical sides/back wall, allow smooth climbing from low end!
    if (ramps && ramps.length > 0) {
      for (let i = 0; i < ramps.length; i++) {
        const ramp = ramps[i];
        if (x + r > ramp.minX && x - r < ramp.maxX && z + r > ramp.minZ && z - r < ramp.maxZ) {
          const rampH = ramp.getHeightAt(x);
          if (rampH > curY + stepHeight) {
            return true;
          }
        }
      }
    }

    // 2. Static AABB colliders (height-aware: standing on top clears collision; dock overrides pond water!)
    const onDock = this._isOnWalkableDeck(x, z, walkableDecks);
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.tag === 'pond' && onDock) continue;
      const topY = c.maxY !== undefined ? c.maxY : 6;
      if (curY >= topY - 0.22 && c.tag !== 'pond') continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  reset() {
    this.position.set(-19, 0, 45.2);
    this.yaw = Math.PI;
    this.speed = 0;
    this.setDriving(false);
    this.setCarryItem(null);
    this.setCalfReps(0);
    this.yellCount = 0;
    this.externalForce.set(0, 0, 0);
  }
}
