import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { sharedBlobShadowTex } from './player.js';
import { sound } from './audio.js';
import { assets } from './assets.js';

function createPlateTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 256, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VIRGINIA', 128, 21);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 54px monospace';
  ctx.fillText(text, 128, 92);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// High-Poly Blender Black Toyota Camry powered by cannon-es RaycastVehicle
export class Camry {
  constructor(scene, physics, onBump = null) {
    this.scene = scene;
    this.physics = physics;
    this.onBump = onBump;

    this.vehicleType = 'camry';
    this.displayName = 'Black Toyota Camry';
    this.driveButtonLabel = 'DRIVE 🚗';
    this.halfW = 1.08;
    this.halfL = 2.32;

    this.group = new THREE.Group();
    this.position = new THREE.Vector3(-12.5, 0.72, 49.5);
    this.spawnPos = new THREE.Vector3(-12.5, 0.72, 49.5);
    this.yaw = Math.PI;
    this.speed = 0;
    this.maxSpeed = 29;
    this.maxReverse = -11;

    this.isOccupied = false;
    this.bumpCooldown = 0;
    this.alarmFlashTimer = 0;
    this.smokePuffs = [];
    this.smokeTimer = 0;
    this.isDrifting = false;
    this.airTime = 0;

    this._buildVisuals();
    this._buildPhysicsVehicle();

    this.scene.add(this.group);
    this._syncVisualsFromPhysics();
  }

  _buildVisuals() {
    // Contact grounding shadow under chassis (complements real directional shadows!)
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 5.4),
      new THREE.MeshBasicMaterial({
        map: sharedBlobShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(this.spawnPos.x, 0.035, this.spawnPos.z);
    this.scene.add(this.shadow);

    this.chassis = new THREE.Group();
    this.chassis.position.y = -0.18;
    this.group.add(this.chassis);

    const camryGlb = assets.cloneModel('camry', true);
    this.headlightMats = [];
    this.taillightMats = [];

    if (camryGlb) {
      camryGlb.scale.set(1.04, 1.04, 1.02);
      camryGlb.traverse((child) => {
        if (child.isMesh && child.material) {
          const name = child.material.name || '';
          if (name.startsWith('HeadlightMat')) {
            this.headlightMats.push(child.material);
          } else if (name.startsWith('TaillightMat')) {
            this.taillightMats.push(child.material);
          }
        }
      });
      this.chassis.add(camryGlb);
    } else {
      // Fallback
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.2, metalness: 0.65 });
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.72, 4.46), bodyMat);
      b.position.y = 0.25;
      b.castShadow = true;
      this.chassis.add(b);
    }

    // Virginia License Plate: TATER1
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.28),
      new THREE.MeshStandardMaterial({ map: createPlateTexture('TATER1'), roughness: 0.35, metalness: 0.15 })
    );
    plate.position.set(0, 0.31, -2.31);
    plate.rotation.y = Math.PI;
    this.chassis.add(plate);

    // Volumetric-style headlight beams
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.beamGroup = new THREE.Group();
    const beamGeo = new THREE.ConeGeometry(0.95, 4.2, 16, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    const bL = new THREE.Mesh(beamGeo, beamMat);
    bL.position.set(-0.66, 0.38, 4.35);
    const bR = bL.clone();
    bR.position.x = 0.66;
    this.beamGroup.add(bL, bR);
    this.beamGroup.visible = false;
    this.chassis.add(this.beamGroup);

    // Driver silhouette indicator inside cabin when occupied
    this.driverHead = new THREE.Group();
    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xdba27d, roughness: 0.58 })
    );
    this.driverHead.add(headMesh);
    this.driverHead.position.set(0.36, 0.78, -0.05);
    this.driverHead.visible = false;
    this.chassis.add(this.driverHead);

    // 4 independent high-poly Blender alloy wheels synced to RaycastVehicle!
    this.wheelMeshes = [];
    for (let i = 0; i < 4; i++) {
      const wheelGlb = assets.cloneModel('wheel', false);
      let wheelGroup;
      if (wheelGlb) {
        wheelGroup = new THREE.Group();
        wheelGroup.add(wheelGlb);
      } else {
        wheelGroup = new THREE.Group();
        const tireGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.28, 24);
        tireGeo.rotateZ(Math.PI / 2);
        const tire = new THREE.Mesh(tireGeo, new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 }));
        tire.castShadow = true;
        wheelGroup.add(tire);
      }
      this.scene.add(wheelGroup);
      this.wheelMeshes.push(wheelGroup);
    }
  }

  _buildPhysicsVehicle() {
    this.chassisBody = new CANNON.Body({
      mass: 420,
      material: this.physics.chassisMat,
      position: new CANNON.Vec3(this.spawnPos.x, this.spawnPos.y, this.spawnPos.z),
      linearDamping: 0.08,
      angularDamping: 0.35,
    });

    this.chassisBody.addShape(
      new CANNON.Box(new CANNON.Vec3(1.0, 0.42, 2.2)),
      new CANNON.Vec3(0, 0.22, 0)
    );
    this.chassisBody.quaternion.setFromEuler(0, this.yaw, 0);

    this.chassisBody.addEventListener('collide', (e) => {
      const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (impact > 4.0 && this.bumpCooldown <= 0) {
        sound.playBump();
        this.bumpCooldown = 0.28;
        if (this.isOccupied && this.onBump) {
          this.onBump(impact);
        }
      }
    });

    this.vehicle = new CANNON.RaycastVehicle({
      chassisBody: this.chassisBody,
      indexRightAxis: 0,
      indexUpAxis: 1,
      indexForwardAxis: 2,
    });

    const wheelOptions = {
      radius: 0.37,
      directionLocal: new CANNON.Vec3(0, -1, 0),
      suspensionStiffness: 42,
      suspensionRestLength: 0.38,
      frictionSlip: 3.6,
      dampingRelaxation: 3.4,
      dampingCompression: 4.5,
      maxSuspensionForce: 100000,
      rollInfluence: 0.08,
      axleLocal: new CANNON.Vec3(1, 0, 0),
      chassisConnectionPointLocal: new CANNON.Vec3(),
      maxSuspensionTravel: 0.32,
      customSlidingRotationalSpeed: -30,
      useCustomSlidingRotationalSpeed: true,
    };

    const wheelPositions = [
      [0.98, 0.06, 1.4],   // Front-Left
      [-0.98, 0.06, 1.4],  // Front-Right
      [0.98, 0.06, -1.36], // Rear-Left
      [-0.98, 0.06, -1.36],// Rear-Right
    ];

    wheelPositions.forEach(([x, y, z]) => {
      this.vehicle.addWheel({
        ...wheelOptions,
        chassisConnectionPointLocal: new CANNON.Vec3(x, y, z),
      });
    });

    this.vehicle.addToWorld(this.physics.world);
  }

  setOccupied(occupied) {
    this.isOccupied = occupied;
    this.driverHead.visible = occupied;
    if (occupied) {
      this.chassisBody.wakeUp();
    } else {
      sound.setEngineRunning(false);
    }
  }

  flashAlarm() {
    this.alarmFlashTimer = 1.05;
  }

  getForwardVector(out = new THREE.Vector3()) {
    out.set(0, 0, 1).applyQuaternion(this.group.quaternion);
    return out;
  }

  getExitPosition(worldColliders, bounds) {
    const offsets = [
      new THREE.Vector3(2.2, 0, 0),
      new THREE.Vector3(-2.2, 0, 0),
      new THREE.Vector3(0, 0, -3.2),
      new THREE.Vector3(0, 0, 3.2),
    ];
    for (const off of offsets) {
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      const tx = this.position.x + off.x;
      const tz = this.position.z + off.z;
      if (!this._pointBlocked(tx, tz, 0.65, worldColliders, bounds)) {
        return new THREE.Vector3(tx, 0, tz);
      }
    }
    return new THREE.Vector3(this.position.x, 0, this.position.z + 2.6);
  }

  applyControls(dt, stickInput, moveRefYaw = 0) {
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;

    const forward = new CANNON.Vec3(0, 0, 1);
    this.chassisBody.quaternion.vmult(forward, forward);
    const vel = this.chassisBody.velocity;
    const forwardSpeed = vel.dot(forward);
    this.speed = forwardSpeed;

    let engineForce = 0;
    let frontBrake = 0;
    let rearBrake = 0;
    let steerVal = 0;
    let drifting = false;

    if (this.isOccupied) {
      const cosY = Math.cos(moveRefYaw);
      const sinY = Math.sin(moveRefYaw);
      const worldX = stickInput.x * cosY + stickInput.y * sinY;
      const worldZ = -stickInput.x * sinY + stickInput.y * cosY;
      const mag = Math.min(1, Math.hypot(worldX, worldZ));

      if (mag > 0.08) {
        const targetYaw = Math.atan2(worldX, worldZ);
        let angleDiff = targetYaw - this.yaw;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        const absAngle = Math.abs(angleDiff);
        steerVal = THREE.MathUtils.clamp(angleDiff * 1.15, -0.62, 0.62);

        const turnSlowdown = absAngle > 1.15 ? 0.65 : absAngle > 0.55 ? 0.85 : 1.0;
        const targetSpeed = mag * this.maxSpeed * turnSlowdown;

        if (forwardSpeed < targetSpeed) {
          const speedGap = Math.min(1, (targetSpeed - forwardSpeed) / 10);
          engineForce = -(1650 + speedGap * 1150) * Math.max(0.45, mag);
        } else if (forwardSpeed > targetSpeed + 2.5) {
          frontBrake = 16;
          rearBrake = 18;
        }

        if (this.vehicle.numWheelsOnGround >= 2 && absAngle > 0.04) {
          const desiredYawRate = THREE.MathUtils.clamp(angleDiff * 4.4, -3.2, 3.2);
          const blend = Math.min(1, dt * 8.5);
          this.chassisBody.angularVelocity.y +=
            (desiredYawRate - this.chassisBody.angularVelocity.y) * blend;
        }

        drifting =
          absAngle > 0.62 &&
          forwardSpeed > 10.5 &&
          this.vehicle.numWheelsOnGround >= 2;
      } else {
        if (Math.abs(forwardSpeed) > 0.4) {
          frontBrake = 26;
          rearBrake = 26;
        } else {
          frontBrake = 45;
          rearBrake = 45;
          this.chassisBody.velocity.x *= 0.82;
          this.chassisBody.velocity.z *= 0.82;
        }
      }
    } else {
      frontBrake = 48;
      rearBrake = 48;
    }

    this.vehicle.setSteeringValue(steerVal, 0);
    this.vehicle.setSteeringValue(steerVal, 1);

    this.vehicle.applyEngineForce(engineForce * 0.55, 0);
    this.vehicle.applyEngineForce(engineForce * 0.55, 1);
    this.vehicle.applyEngineForce(engineForce * 0.45, 2);
    this.vehicle.applyEngineForce(engineForce * 0.45, 3);

    this.vehicle.setBrake(frontBrake, 0);
    this.vehicle.setBrake(frontBrake, 1);
    this.vehicle.setBrake(rearBrake, 2);
    this.vehicle.setBrake(rearBrake, 3);

    this.isDrifting = drifting;
    const rearGrip = drifting ? 1.45 : 3.8;
    this.vehicle.wheelInfos[2].frictionSlip = rearGrip;
    this.vehicle.wheelInfos[3].frictionSlip = rearGrip;

    const up = new CANNON.Vec3(0, 1, 0);
    const localUp = new CANNON.Vec3(0, 1, 0);
    this.chassisBody.quaternion.vmult(localUp, localUp);
    if (localUp.y < 0.72) {
      const corr = localUp.cross(up);
      this.chassisBody.torque.x += corr.x * 1800;
      this.chassisBody.torque.z += corr.z * 1800;
    }
    if (localUp.y < 0.15 && this.chassisBody.velocity.length() < 1.2) {
      this.chassisBody.position.y += 1.2;
      this.chassisBody.quaternion.setFromEuler(0, this.yaw, 0);
      this.chassisBody.angularVelocity.setZero();
    }

    const brakeIntensity = this.isOccupied ? (frontBrake > 15 ? 3.2 : 1.1) : 0.45;
    for (const m of this.taillightMats) {
      if ('emissiveIntensity' in m) m.emissiveIntensity = brakeIntensity;
    }

    if (this.isOccupied) {
      const throttleRatio = engineForce < 0 ? Math.min(1, Math.abs(engineForce) / 2400) : 0;
      sound.setEngineRunning(true, forwardSpeed / this.maxSpeed, throttleRatio);
      if (drifting) {
        sound.playDriftScreech();
        this.smokeTimer += dt;
        if (this.smokeTimer > 0.045) {
          this.smokeTimer = 0;
          this._spawnDriftSmoke();
        }
      }
    }

    if (this.isOccupied && this.vehicle.numWheelsOnGround === 0 && this.chassisBody.position.y > 1.3) {
      this.airTime += dt;
    } else {
      this.airTime = 0;
    }
  }

  syncAfterPhysics(dt) {
    this._syncVisualsFromPhysics();

    if (this.alarmFlashTimer > 0) {
      this.alarmFlashTimer -= dt;
      const on = Math.floor(this.alarmFlashTimer * 10) % 2 === 0;
      this.beamGroup.visible = on;
      for (const m of this.headlightMats) {
        if ('emissiveIntensity' in m) m.emissiveIntensity = on ? 4.0 : 0.8;
      }
    } else {
      this.beamGroup.visible = this.isOccupied && Math.abs(this.speed) > 1.0;
      for (const m of this.headlightMats) {
        if ('emissiveIntensity' in m) m.emissiveIntensity = this.isOccupied ? 2.4 : 1.2;
      }
    }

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
        p.mesh.position.y += dt * 1.15;
        const s = 0.65 + t * 1.85;
        p.mesh.scale.setScalar(s);
        p.mesh.material.opacity = (1 - t) * 0.48;
      }
    }
  }

  _syncVisualsFromPhysics() {
    this.group.position.copy(this.chassisBody.position);
    this.group.quaternion.copy(this.chassisBody.quaternion);
    this.position.copy(this.group.position);

    const fwd = this.getForwardVector();
    this.yaw = Math.atan2(fwd.x, fwd.z);

    for (let i = 0; i < this.vehicle.wheelInfos.length; i++) {
      this.vehicle.updateWheelTransform(i);
      const t = this.vehicle.wheelInfos[i].worldTransform;
      this.wheelMeshes[i].position.copy(t.position);
      this.wheelMeshes[i].quaternion.copy(t.quaternion);
    }

    this.shadow.position.set(this.position.x, 0.035, this.position.z);
    this.shadow.rotation.z = -this.yaw;
    const heightScale = Math.max(0.5, 1 - Math.max(0, this.position.y - 0.7) * 0.14);
    this.shadow.scale.setScalar(heightScale);
  }

  _spawnDriftSmoke() {
    const rearOffset = new THREE.Vector3((Math.random() - 0.5) * 1.6, -0.2, -1.6).applyQuaternion(
      this.group.quaternion
    );
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.46, roughness: 0.95 })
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
    this.chassisBody.position.set(this.spawnPos.x, this.spawnPos.y, this.spawnPos.z);
    this.chassisBody.quaternion.setFromEuler(0, Math.PI, 0);
    this.chassisBody.velocity.setZero();
    this.chassisBody.angularVelocity.setZero();
    this.chassisBody.wakeUp();
    this.speed = 0;
    this.airTime = 0;
    this.setOccupied(false);
    this._syncVisualsFromPhysics();
  }
}
