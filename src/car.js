import * as THREE from 'three';
import * as CANNON from 'cannon-es';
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

// Upgraded Black Toyota Camry powered by cannon-es RaycastVehicle (4-wheel spring suspension + drift)
export class Camry {
  constructor(scene, physics, onBump = null) {
    this.scene = scene;
    this.physics = physics;
    this.onBump = onBump;

    // Visual chassis root synced to chassisBody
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
    const flat = (color, opts = {}) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.42,
        metalness: 0.25,
        flatShading: true,
        ...opts,
      });

    const bodyBlack = flat(0x141821, { roughness: 0.26, metalness: 0.5 });
    const trimDark = flat(0x0f172a, { roughness: 0.6, metalness: 0.1 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.15,
      metalness: 0.6,
      flatShading: true,
    });
    const chromeMat = flat(0xe2e8f0, { roughness: 0.15, metalness: 0.85 });

    // Ground contact blob shadow (stays flat on road under Camry even when jumping!)
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 5.5),
      new THREE.MeshBasicMaterial({
        map: sharedBlobShadowTex,
        transparent: true,
        depthWrite: false,
      })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(this.spawnPos.x, 0.04, this.spawnPos.z);
    this.scene.add(this.shadow);

    // Visual body offset slightly relative to physics chassis center
    this.chassis = new THREE.Group();
    this.chassis.position.y = -0.14;
    this.group.add(this.chassis);

    // Lower sedan body (forward is +Z)
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.64, 4.46), bodyBlack);
    lowerBody.position.set(0, 0.2, 0);
    this.chassis.add(lowerBody);

    // Sculpted Camry hood
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, 1.42), bodyBlack);
    hood.position.set(0, 0.54, 1.32);
    hood.rotation.x = 0.08;
    this.chassis.add(hood);

    // Cabin roof & pillars
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.56, 2.05), bodyBlack);
    cabin.position.set(0, 0.76, -0.18);
    this.chassis.add(cabin);

    // Tinted glass
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.44, 0.08), glassMat);
    frontGlass.position.set(0, 0.74, 0.85);
    frontGlass.rotation.x = -0.34;
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 0.08), glassMat);
    rearGlass.position.set(0, 0.74, -1.2);
    rearGlass.rotation.x = 0.34;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.38, 1.52), glassMat);
    sideGlass.position.set(0, 0.77, -0.18);
    this.chassis.add(frontGlass, rearGlass, sideGlass);

    // Front grille & chrome Toyota emblem
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 0.1), trimDark);
    grille.position.set(0, 0.1, 2.23);
    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 8), chromeMat);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 0.3, 2.24);
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 0.22), trimDark);
    spoiler.position.set(0, 0.58, -2.14);
    this.chassis.add(grille, emblem, spoiler);

    // Virginia License Plate: TATER1
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.29),
      new THREE.MeshBasicMaterial({ map: createPlateTexture('TATER1') })
    );
    plate.position.set(0, 0.18, -2.25);
    plate.rotation.y = Math.PI;
    this.chassis.add(plate);

    // Headlights & Brake/Taillights
    this.headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    this.taillightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

    const hlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.1), this.headlightMat);
    hlLeft.position.set(-0.68, 0.3, 2.22);
    const hlRight = hlLeft.clone();
    hlRight.position.x = 0.68;
    const tlLeft = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.1), this.taillightMat);
    tlLeft.position.set(-0.66, 0.32, -2.23);
    const tlRight = tlLeft.clone();
    tlRight.position.x = 0.66;
    this.chassis.add(hlLeft, hlRight, tlLeft, tlRight);

    // Headlight beams
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    });
    this.beamGroup = new THREE.Group();
    const beamGeo = new THREE.ConeGeometry(0.95, 3.8, 8, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    const bL = new THREE.Mesh(beamGeo, beamMat);
    bL.position.set(-0.68, 0.24, 4.1);
    const bR = bL.clone();
    bR.position.x = 0.68;
    this.beamGroup.add(bL, bR);
    this.beamGroup.visible = false;
    this.chassis.add(this.beamGroup);

    // Mini James driver head visible inside cabin when occupied
    this.driverHead = new THREE.Group();
    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), flat(0xf1c29b));
    const hairMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.34), flat(0x231b16));
    hairMesh.position.y = 0.15;
    const beardMesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.15, 0.34), flat(0x1f1713));
    beardMesh.position.y = -0.11;
    this.driverHead.add(headMesh, hairMesh, beardMesh);
    this.driverHead.position.set(0.36, 0.76, -0.05);
    this.driverHead.visible = false;
    this.chassis.add(this.driverHead);

    // 4 independent wheel meshes synced directly to RaycastVehicle world transforms!
    const tireMat = flat(0x111827, { roughness: 0.85, metalness: 0.05 });
    const rimMat = flat(0xcbd5e1, { roughness: 0.25, metalness: 0.75 });
    const tireGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.28, 14);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.3, 8);
    rimGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.31, 0.34, 0.07);

    this.wheelMeshes = [];
    for (let i = 0; i < 4; i++) {
      const wheelGroup = new THREE.Group();
      wheelGroup.add(
        new THREE.Mesh(tireGeo, tireMat),
        new THREE.Mesh(rimGeo, rimMat),
        new THREE.Mesh(spokeGeo, trimDark)
      );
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

    // Main chassis hull collider (placed slightly higher so center of mass sits low -> anti-rollover!)
    this.chassisBody.addShape(
      new CANNON.Box(new CANNON.Vec3(1.0, 0.42, 2.2)),
      new CANNON.Vec3(0, 0.22, 0)
    );
    this.chassisBody.quaternion.setFromEuler(0, this.yaw, 0);

    // Impact bump audio & micro camera-shake when slamming into curbs/walls/props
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

    // Wheel order: 0 FL, 1 FR, 2 RL, 3 RR (+Z is front)
    const wheelPositions = [
      [1.02, 0.06, 1.4],   // Front-Left
      [-1.02, 0.06, 1.4],  // Front-Right
      [1.02, 0.06, -1.36], // Rear-Left
      [-1.02, 0.06, -1.36], // Rear-Right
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

  // Simplified One-Stick Arcade Driving (matches walking feel while keeping 4-wheel RaycastVehicle suspension!)
  applyControls(dt, stickInput, moveRefYaw = 0) {
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;

    // Signed forward speed along chassis +Z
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
      // Camera-relative target direction from virtual joystick / WASD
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

        // Smooth front wheel steering toward desired stick angle (+val turns left / +yaw)
        const absAngle = Math.abs(angleDiff);
        steerVal = THREE.MathUtils.clamp(angleDiff * 1.15, -0.62, 0.62);

        // Stick distance controls target speed (gentle push = cruise, full push = top speed!)
        const turnSlowdown = absAngle > 1.15 ? 0.65 : absAngle > 0.55 ? 0.85 : 1.0;
        const targetSpeed = mag * this.maxSpeed * turnSlowdown;

        if (forwardSpeed < targetSpeed) {
          const speedGap = Math.min(1, (targetSpeed - forwardSpeed) / 10);
          engineForce = -(1650 + speedGap * 1150) * Math.max(0.45, mag);
        } else if (forwardSpeed > targetSpeed + 2.5) {
          frontBrake = 16;
          rearBrake = 18;
        }

        // Crisp arcade yaw-assist when grounded so 1-stick steering carves like butter
        if (this.vehicle.numWheelsOnGround >= 2 && absAngle > 0.04) {
          const desiredYawRate = THREE.MathUtils.clamp(angleDiff * 4.4, -3.2, 3.2);
          const blend = Math.min(1, dt * 8.5);
          this.chassisBody.angularVelocity.y +=
            (desiredYawRate - this.chassisBody.angularVelocity.y) * blend;
        }

        // Sharp high-speed turns kick out a fun powerslide + tire smoke!
        drifting =
          absAngle > 0.62 &&
          forwardSpeed > 10.5 &&
          this.vehicle.numWheelsOnGround >= 2;
      } else {
        // Stick released -> smoothly coast & brake to a clean stop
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
      // Parked while James is on foot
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

    // Gentle uprighting torque off stunt ramp jumps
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

    // Engine & drift audio + brake light feedback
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
      this.taillightMat.color.setHex(frontBrake > 15 ? 0xff1e1e : 0x991b1b);
    } else {
      this.taillightMat.color.setHex(0x7f1d1d);
    }

    if (this.isOccupied && this.vehicle.numWheelsOnGround === 0 && this.chassisBody.position.y > 1.3) {
      this.airTime += dt;
    } else {
      this.airTime = 0;
    }
  }

  // Sync visual chassis, 4 suspended wheels, shadow, lights & drift smoke AFTER physics.step(dt)
  syncAfterPhysics(dt) {
    this._syncVisualsFromPhysics();

    // Alarm headlight flash
    if (this.alarmFlashTimer > 0) {
      this.alarmFlashTimer -= dt;
      const on = Math.floor(this.alarmFlashTimer * 10) % 2 === 0;
      this.beamGroup.visible = on;
      this.headlightMat.color.setHex(on ? 0xffffff : 0xfef9c3);
    } else {
      this.beamGroup.visible = this.isOccupied && Math.abs(this.speed) > 1.0;
      this.headlightMat.color.setHex(0xfef9c3);
    }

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
        p.mesh.position.y += dt * 1.15;
        const s = 0.65 + t * 1.85;
        p.mesh.scale.setScalar(s);
        p.mesh.material.opacity = (1 - t) * 0.5;
      }
    }
  }

  _syncVisualsFromPhysics() {
    this.group.position.copy(this.chassisBody.position);
    this.group.quaternion.copy(this.chassisBody.quaternion);
    this.position.copy(this.group.position);

    // Derive heading yaw from forward vector
    const fwd = this.getForwardVector();
    this.yaw = Math.atan2(fwd.x, fwd.z);

    // Sync each wheel mesh directly to RaycastVehicle suspension world transform!
    for (let i = 0; i < this.vehicle.wheelInfos.length; i++) {
      this.vehicle.updateWheelTransform(i);
      const t = this.vehicle.wheelInfos[i].worldTransform;
      this.wheelMeshes[i].position.copy(t.position);
      this.wheelMeshes[i].quaternion.copy(t.quaternion);
    }

    // Keep shadow grounded smoothly beneath the Camry (fades slightly when airborne off ramp!)
    this.shadow.position.set(this.position.x, 0.04, this.position.z);
    this.shadow.rotation.z = -this.yaw;
    const heightScale = Math.max(0.5, 1 - Math.max(0, this.position.y - 0.7) * 0.14);
    this.shadow.scale.setScalar(heightScale);
  }

  _spawnDriftSmoke() {
    const rearOffset = new THREE.Vector3((Math.random() - 0.5) * 1.6, -0.2, -1.6).applyQuaternion(
      this.group.quaternion
    );
    const mesh = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.52 })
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
