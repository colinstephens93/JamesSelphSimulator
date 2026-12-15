import * as THREE from 'three';
import { sharedBlobShadowTex } from './player.js';
import { sound } from './audio.js';

function createPlateTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 128, 14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VIRGINIA', 64, 10);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 28px monospace';
  ctx.fillText(text, 64, 46);
  return new THREE.CanvasTexture(canvas);
}

export class Camry {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.position = this.group.position;

    // Spawn parked cleanly in Home Base driveway facing north
    this.spawnPos = new THREE.Vector3(-12.5, 0, 49.5);
    this.position.copy(this.spawnPos);
    this.yaw = Math.PI;

    // Arcade driving physics state
    this.speed = 0;
    this.maxSpeed = 27;
    this.maxReverse = -10;
    this.accel = 28;
    this.brakeForce = 36;
    this.steerAngle = 0;
    this.driftAngle = 0;
    this.isOccupied = false;
    this.bumpCooldown = 0;
    this.alarmFlashTimer = 0;

    // Drift smoke pool (lightweight)
    this.smokePuffs = [];
    this.smokeTimer = 0;

    this._buildMesh();
    this.scene.add(this.group);
  }

  _buildMesh() {
    const flat = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });

    const bodyBlack = flat(0x181c24);
    const trimDark = flat(0x0f172a);
    const glassMat = new THREE.MeshLambertMaterial({
      color: 0x38bdf8,
      flatShading: true,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.25,
    });
    const tireMat = flat(0x111827);
    const rimMat = flat(0xcbd5e1);
    const chromeMat = flat(0xe2e8f0);

    // Blob shadow under Camry
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 5.4),
      new THREE.MeshBasicMaterial({
        map: sharedBlobShadowTex,
        transparent: true,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    this.group.add(shadow);

    this.chassis = new THREE.Group();
    this.group.add(this.chassis);

    // Main lower sedan body (forward is +Z in local space)
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.64, 4.45), bodyBlack);
    lowerBody.position.set(0, 0.62, 0);
    this.chassis.add(lowerBody);

    // Sleek sculpted hood slope
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 1.4), bodyBlack);
    hood.position.set(0, 0.96, 1.32);
    hood.rotation.x = 0.08;
    this.chassis.add(hood);

    // Cabin roof & greenhouse
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.56, 2.05), bodyBlack);
    cabin.position.set(0, 1.18, -0.18);
    this.chassis.add(cabin);

    // Tinted windows (front, rear, sides)
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.44, 0.08), glassMat);
    frontGlass.position.set(0, 1.16, 0.85);
    frontGlass.rotation.x = -0.34;
    this.chassis.add(frontGlass);

    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 0.08), glassMat);
    rearGlass.position.set(0, 1.16, -1.2);
    rearGlass.rotation.x = 0.34;
    this.chassis.add(rearGlass);

    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.38, 1.52), glassMat);
    sideGlass.position.set(0, 1.19, -0.18);
    this.chassis.add(sideGlass);

    // Sporty Camry XSE front grille + chrome badge
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 0.1), trimDark);
    grille.position.set(0, 0.52, 2.22);
    this.chassis.add(grille);

    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 8), chromeMat);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 0.72, 2.23);
    this.chassis.add(emblem);

    // Subtle sporty trunk spoiler lip
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.08, 0.22), trimDark);
    spoiler.position.set(0, 1.0, -2.14);
    this.chassis.add(spoiler);

    // Virginia License Plate: TATER1
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.28),
      new THREE.MeshBasicMaterial({ map: createPlateTexture('TATER1') })
    );
    plate.position.set(0, 0.58, -2.24);
    plate.rotation.y = Math.PI;
    this.chassis.add(plate);

    // Headlights & Taillights
    this.headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    this.taillightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    const hlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.1), this.headlightMat);
    hlLeft.position.set(-0.68, 0.72, 2.21);
    const hlRight = hlLeft.clone();
    hlRight.position.x = 0.68;
    this.chassis.add(hlLeft, hlRight);

    const tlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.1), this.taillightMat);
    tlLeft.position.set(-0.66, 0.74, -2.22);
    const tlRight = tlLeft.clone();
    tlRight.position.x = 0.66;
    this.chassis.add(tlLeft, tlRight);

    // Headlight flash cones (shown during Loud Talker alarm or driving at full tilt)
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.beamGroup = new THREE.Group();
    const beamGeo = new THREE.ConeGeometry(0.95, 3.6, 8, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    const bL = new THREE.Mesh(beamGeo, beamMat);
    bL.position.set(-0.68, 0.65, 4.0);
    const bR = bL.clone();
    bR.position.x = 0.68;
    this.beamGroup.add(bL, bR);
    this.beamGroup.visible = false;
    this.chassis.add(this.beamGroup);

    // Mini James head visible inside driver seat when occupied!
    this.driverHead = new THREE.Group();
    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), flat(0xf1c29b));
    const hairMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.34), flat(0x231b16));
    hairMesh.position.y = 0.15;
    const beardMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.34), flat(0x1f1713));
    beardMesh.position.y = -0.11;
    this.driverHead.add(headMesh, hairMesh, beardMesh);
    this.driverHead.position.set(0.36, 1.18, -0.05);
    this.driverHead.visible = false;
    this.chassis.add(this.driverHead);

    // 4 Wheels (front pair steers, all spin)
    this.wheelPivots = [];
    this.wheelMeshes = [];
    const wheelCoords = [
      [-1.02, 0.36, 1.38, true],
      [1.02, 0.36, 1.38, true],
      [-1.02, 0.36, -1.36, false],
      [1.02, 0.36, -1.36, false],
    ];

    const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.3, 8);
    rimGeo.rotateZ(Math.PI / 2);

    wheelCoords.forEach(([x, y, z, isFront]) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, z);
      const wheel = new THREE.Group();
      wheel.add(new THREE.Mesh(tireGeo, tireMat), new THREE.Mesh(rimGeo, rimMat));
      pivot.add(wheel);
      this.group.add(pivot);
      this.wheelPivots.push({ pivot, isFront });
      this.wheelMeshes.push(wheel);
    });
  }

  setOccupied(occupied) {
    this.isOccupied = occupied;
    this.driverHead.visible = occupied;
    if (!occupied) {
      sound.setEngineRunning(false);
    }
  }

  flashAlarm() {
    this.alarmFlashTimer = 1.05;
  }

  getExitPosition(worldColliders, bounds) {
    // Try driver left side first, then right side, then behind
    const offsets = [
      new THREE.Vector3(2.1, 0, 0),
      new THREE.Vector3(-2.1, 0, 0),
      new THREE.Vector3(0, 0, -3.1),
      new THREE.Vector3(0, 0, 3.1),
    ];
    for (const off of offsets) {
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      const tx = this.position.x + off.x;
      const tz = this.position.z + off.z;
      if (!this._pointBlocked(tx, tz, 0.6, worldColliders, bounds)) {
        return new THREE.Vector3(tx, 0, tz);
      }
    }
    return new THREE.Vector3(this.position.x, 0, this.position.z + 2.5);
  }

  update(dt, driveInput, worldColliders, bounds) {
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;

    // Alarm headlight flash
    if (this.alarmFlashTimer > 0) {
      this.alarmFlashTimer -= dt;
      const on = Math.floor(this.alarmFlashTimer * 10) % 2 === 0;
      this.beamGroup.visible = on;
      this.headlightMat.color.setHex(on ? 0xffffff : 0xfef9c3);
    } else {
      this.beamGroup.visible = this.isOccupied && Math.abs(this.speed) > 1;
      this.headlightMat.color.setHex(0xfef9c3);
    }

    const throttle = this.isOccupied ? driveInput.throttle : 0;
    const brake = this.isOccupied ? driveInput.brake : false;
    const steer = this.isOccupied ? driveInput.steer : 0; // -1 left, +1 right
    const handbrake = this.isOccupied ? driveInput.handbrake : false;

    if (this.isOccupied) {
      if (throttle > 0.05) {
        this.speed += throttle * this.accel * dt;
      } else if (brake) {
        if (this.speed > 1.2) {
          this.speed -= this.brakeForce * dt;
        } else {
          this.speed -= this.accel * 0.65 * dt;
        }
      } else {
        // Natural rolling resistance
        this.speed *= Math.pow(0.24, dt);
        if (Math.abs(this.speed) < 0.08) this.speed = 0;
      }

      if (handbrake && Math.abs(this.speed) > 4) {
        this.speed *= Math.pow(0.45, dt);
      }

      this.speed = Math.max(this.maxReverse, Math.min(this.maxSpeed, this.speed));

      // Arcade steering & handbrake drift
      const drifting = (handbrake || (brake && this.speed > 9)) && Math.abs(steer) > 0.25 && this.speed > 6;
      const speedFactor = Math.min(1, Math.abs(this.speed) / 6.5);
      const dirSign = this.speed >= -0.1 ? 1 : -1;
      const turnRate = drifting ? 3.45 : 2.35;

      this.yaw -= steer * turnRate * speedFactor * dirSign * dt;

      const targetDrift = drifting ? -steer * 0.34 : 0;
      this.driftAngle += (targetDrift - this.driftAngle) * Math.min(1, dt * 8);

      // Visual chassis roll & pitch
      this.chassis.rotation.z = THREE.MathUtils.lerp(
        this.chassis.rotation.z,
        steer * speedFactor * (drifting ? 0.1 : 0.055),
        Math.min(1, dt * 10)
      );
      this.chassis.rotation.x = THREE.MathUtils.lerp(
        this.chassis.rotation.x,
        brake ? 0.04 : throttle > 0 ? -0.025 : 0,
        Math.min(1, dt * 10)
      );

      this.taillightMat.color.setHex(brake || handbrake ? 0xff1e1e : 0x991b1b);

      if (drifting) {
        sound.playDriftScreech();
        this.smokeTimer += dt;
        if (this.smokeTimer > 0.045) {
          this.smokeTimer = 0;
          this._spawnDriftSmoke();
        }
      }

      sound.setEngineRunning(true, this.speed / this.maxSpeed, throttle);
    } else {
      // Coast to a stop if unoccupied
      this.speed *= Math.pow(0.05, dt);
      if (Math.abs(this.speed) < 0.05) this.speed = 0;
      this.driftAngle *= 0.85;
      this.chassis.rotation.z *= 0.85;
      this.chassis.rotation.x *= 0.85;
      this.taillightMat.color.setHex(0x7f1d1d);
    }

    // Move along forward vector (with slight drift slip)
    const moveYaw = this.yaw + this.driftAngle * 0.55;
    const vx = Math.sin(moveYaw) * this.speed;
    const vz = Math.cos(moveYaw) * this.speed;

    const nextX = this.position.x + vx * dt;
    const nextZ = this.position.z + vz * dt;
    const carRadius = 1.45;
    let collided = false;

    if (!this._pointBlocked(nextX, this.position.z, carRadius, worldColliders, bounds)) {
      this.position.x = nextX;
    } else {
      collided = true;
    }
    if (!this._pointBlocked(this.position.x, nextZ, carRadius, worldColliders, bounds)) {
      this.position.z = nextZ;
    } else {
      collided = true;
    }

    if (collided && Math.abs(this.speed) > 2.5) {
      this.speed *= -0.28;
      if (this.bumpCooldown <= 0) {
        sound.playBump();
        this.bumpCooldown = 0.35;
      }
    }

    this.group.rotation.y = this.yaw + this.driftAngle;

    // Spin & steer wheels
    this.steerAngle += (-steer * 0.45 - this.steerAngle) * Math.min(1, dt * 12);
    this.wheelPivots.forEach(({ pivot, isFront }) => {
      if (isFront) pivot.rotation.y = this.steerAngle;
    });
    const spinDelta = (this.speed * dt) / 0.36;
    this.wheelMeshes.forEach((w) => {
      w.rotation.x += spinDelta;
    });

    // Update drift smoke puffs
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        p.mesh.material.dispose();
        this.smokePuffs.splice(i, 1);
      } else {
        p.mesh.position.y += dt * 1.1;
        const s = 0.6 + t * 1.8;
        p.mesh.scale.setScalar(s);
        p.mesh.material.opacity = (1 - t) * 0.5;
      }
    }
  }

  _spawnDriftSmoke() {
    const rearOffset = new THREE.Vector3(0, 0.25, -1.65).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      this.yaw
    );
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.5 })
    );
    mesh.position.copy(this.position).add(rearOffset);
    this.scene.add(mesh);
    this.smokePuffs.push({ mesh, age: 0, life: 0.45 });
  }

  _pointBlocked(x, z, r, colliders, bounds) {
    if (x < bounds.minX + r || x > bounds.maxX - r || z < bounds.minZ + r || z > bounds.maxZ - r) {
      return true;
    }
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  reset() {
    this.position.copy(this.spawnPos);
    this.yaw = Math.PI;
    this.speed = 0;
    this.driftAngle = 0;
    this.setOccupied(false);
  }
}
