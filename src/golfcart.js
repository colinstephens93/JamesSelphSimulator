import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { sharedBlobShadowTex } from './player.js';
import { sound } from './audio.js';
import { assets } from './assets.js';

// Driveable High-Poly Electric Golf Cart powered by cannon-es RaycastVehicle!
export class GolfCart {
  constructor(scene, physics, spawnX, spawnZ, spawnYaw = -Math.PI / 2, onBump = null) {
    this.scene = scene;
    this.physics = physics;
    this.onBump = onBump;

    this.vehicleType = 'cart';
    this.displayName = 'Springfield Golf Cart';
    this.driveButtonLabel = 'DRIVE CART ⛳';
    // Half-extents for solid on-foot OBB collision
    this.halfW = 0.85;
    this.halfL = 1.48;

    this.group = new THREE.Group();
    this.spawnPos = new THREE.Vector3(spawnX, 0.56, spawnZ);
    this.spawnYaw = spawnYaw;
    this.position = this.spawnPos.clone();
    this.yaw = spawnYaw;
    this.speed = 0;
    this.maxSpeed = 17.5; // Nimble, zippy country-club electric cart (~39 MPH arcade fun!)

    this.isOccupied = false;
    this.bumpCooldown = 0;
    this.alarmFlashTimer = 0;
    this.isDrifting = false;
    this.airTime = 0;
    this.wheelSpinAngle = 0;
    this.cartWheelParts = [];
    this.headlightMats = [];

    this._buildVisuals();
    this._buildPhysicsVehicle();

    this.scene.add(this.group);
    this._syncVisualsFromPhysics();
  }

  _buildVisuals() {
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 3.3),
      new THREE.MeshBasicMaterial({
        map: sharedBlobShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.5,
      })
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(this.spawnPos.x, 0.035, this.spawnPos.z);
    this.scene.add(this.shadow);

    this.chassis = new THREE.Group();
    // Offset so golf_cart.glb base (y=0) touches road cleanly beneath physics center (y=0.56)
    this.chassis.position.y = -0.56;
    this.group.add(this.chassis);

    const cartGlb = assets.cloneModel('golfCart', true);
    if (cartGlb) {
      cartGlb.scale.setScalar(1.22);
      cartGlb.traverse((child) => {
        if (child.isMesh) {
          if (child.name && (child.name.startsWith('CartTire_') || child.name.startsWith('CartRim_'))) {
            this.cartWheelParts.push(child);
          }
          if (child.material && child.material.name && child.material.name.startsWith('CartLight')) {
            this.headlightMats.push(child.material);
          }
        }
      });
      this.chassis.add(cartGlb);
    } else {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.9, 2.5),
        new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.4 })
      );
      box.position.y = 0.7;
      box.castShadow = true;
      this.chassis.add(box);
    }

    // Open-air Seated High-Poly James Selph visible behind the golf cart steering wheel when driving!
    this.driverGroup = new THREE.Group();
    const seatedJames = assets.cloneModel('james', false);
    if (seatedJames) {
      seatedJames.scale.setScalar(0.92);
      // Pose legs bent forward seated on the bench & arms reaching to steering wheel!
      const lLeg = seatedJames.getObjectByName('LeftLegPivot');
      const rLeg = seatedJames.getObjectByName('RightLegPivot');
      const lCalf = seatedJames.getObjectByName('LeftCalf');
      const rCalf = seatedJames.getObjectByName('RightCalf');
      const lArm = seatedJames.getObjectByName('LeftArmPivot');
      const rArm = seatedJames.getObjectByName('RightArmPivot');
      if (lLeg) lLeg.rotation.x = -0.82;
      if (rLeg) rLeg.rotation.x = -0.82;
      if (lCalf) lCalf.rotation.x = 0.72;
      if (rCalf) rCalf.rotation.x = 0.72;
      if (lArm) {
        lArm.rotation.x = -1.05;
        lArm.rotation.z = -0.15;
      }
      if (rArm) {
        rArm.rotation.x = -1.05;
        rArm.rotation.z = 0.15;
      }
      this.driverGroup.add(seatedJames);
    }
    // Position in driver's seat (left side of cart = -X in Three.js when facing +Z!)
    this.driverGroup.position.set(-0.36, 0.34, -0.26);
    this.driverGroup.visible = false;
    this.chassis.add(this.driverGroup);

    // Subtle headlight beams
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.beamGroup = new THREE.Group();
    const beamGeo = new THREE.ConeGeometry(0.65, 3.0, 12, 1, true);
    beamGeo.rotateX(-Math.PI / 2);
    const bL = new THREE.Mesh(beamGeo, beamMat);
    bL.position.set(-0.52, 0.72, 2.9);
    const bR = bL.clone();
    bR.position.x = 0.52;
    this.beamGroup.add(bL, bR);
    this.beamGroup.visible = false;
    this.chassis.add(this.beamGroup);
  }

  _buildPhysicsVehicle() {
    this.chassisBody = new CANNON.Body({
      mass: 240,
      material: this.physics.chassisMat,
      position: new CANNON.Vec3(this.spawnPos.x, this.spawnPos.y, this.spawnPos.z),
      linearDamping: 0.12,
      angularDamping: 0.42,
    });

    this.chassisBody.addShape(
      new CANNON.Box(new CANNON.Vec3(0.74, 0.48, 1.38)),
      new CANNON.Vec3(0, 0.34, 0)
    );
    this.chassisBody.quaternion.setFromEuler(0, this.spawnYaw, 0);

    this.chassisBody.addEventListener('collide', (e) => {
      const impact = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (impact > 3.2 && this.bumpCooldown <= 0) {
        sound.playBump();
        this.bumpCooldown = 0.28;
        if (this.isOccupied && this.onBump) {
          this.onBump(impact * 0.8);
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
      radius: 0.30,
      directionLocal: new CANNON.Vec3(0, -1, 0),
      suspensionStiffness: 36,
      suspensionRestLength: 0.30,
      frictionSlip: 4.2,
      dampingRelaxation: 3.4,
      dampingCompression: 4.4,
      maxSuspensionForce: 60000,
      rollInfluence: 0.06,
      axleLocal: new CANNON.Vec3(1, 0, 0),
      chassisConnectionPointLocal: new CANNON.Vec3(),
      maxSuspensionTravel: 0.25,
      customSlidingRotationalSpeed: -25,
      useCustomSlidingRotationalSpeed: true,
    };

    const wheelPositions = [
      [0.74, 0.04, 0.98],
      [-0.74, 0.04, 0.98],
      [0.74, 0.04, -0.98],
      [-0.74, 0.04, -0.98],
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
    this.driverGroup.visible = occupied;
    if (occupied) {
      this.chassisBody.wakeUp();
    } else {
      sound.setCartRunning(false);
    }
  }

  flashAlarm() {
    this.alarmFlashTimer = 0.9;
  }

  getForwardVector(out = new THREE.Vector3()) {
    out.set(0, 0, 1).applyQuaternion(this.group.quaternion);
    return out;
  }

  getExitPosition(worldColliders, bounds) {
    const offsets = [
      new THREE.Vector3(-1.85, 0, 0),
      new THREE.Vector3(1.85, 0, 0),
      new THREE.Vector3(0, 0, -2.5),
      new THREE.Vector3(0, 0, 2.5),
    ];
    for (const off of offsets) {
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      const tx = this.position.x + off.x;
      const tz = this.position.z + off.z;
      if (!this._pointBlocked(tx, tz, 0.6, worldColliders, bounds)) {
        return new THREE.Vector3(tx, 0, tz);
      }
    }
    return new THREE.Vector3(this.position.x, 0, this.position.z + 2.2);
  }

  applyControls(dt, stickInput, moveRefYaw = 0) {
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;

    const forward = new CANNON.Vec3(0, 0, 1);
    this.chassisBody.quaternion.vmult(forward, forward);
    const forwardSpeed = this.chassisBody.velocity.dot(forward);
    this.speed = forwardSpeed;

    let engineForce = 0;
    let brake = 0;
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
        steerVal = THREE.MathUtils.clamp(angleDiff * 1.25, -0.72, 0.72);

        const turnSlowdown = absAngle > 1.2 ? 0.72 : absAngle > 0.6 ? 0.88 : 1.0;
        const targetSpeed = mag * this.maxSpeed * turnSlowdown;

        if (forwardSpeed < targetSpeed) {
          const speedGap = Math.min(1, (targetSpeed - forwardSpeed) / 7);
          engineForce = -(920 + speedGap * 680) * Math.max(0.45, mag);
        } else if (forwardSpeed > targetSpeed + 2.0) {
          brake = 14;
        }

        // Ultra-nimble golf cart steering!
        if (this.vehicle.numWheelsOnGround >= 2 && absAngle > 0.04) {
          const desiredYawRate = THREE.MathUtils.clamp(angleDiff * 5.2, -3.8, 3.8);
          const blend = Math.min(1, dt * 10);
          this.chassisBody.angularVelocity.y +=
            (desiredYawRate - this.chassisBody.angularVelocity.y) * blend;
        }

        drifting = absAngle > 0.7 && forwardSpeed > 8.5 && this.vehicle.numWheelsOnGround >= 2;
      } else {
        if (Math.abs(forwardSpeed) > 0.35) {
          brake = 22;
        } else {
          brake = 38;
          this.chassisBody.velocity.x *= 0.8;
          this.chassisBody.velocity.z *= 0.8;
        }
      }
    } else {
      brake = 40;
    }

    this.vehicle.setSteeringValue(steerVal, 0);
    this.vehicle.setSteeringValue(steerVal, 1);
    for (let i = 0; i < 4; i++) {
      this.vehicle.applyEngineForce(engineForce * (i < 2 ? 0.45 : 0.55), i);
      this.vehicle.setBrake(brake, i);
    }

    this.isDrifting = drifting;

    // Gentle anti-rollover torque (even off the South Blvd stunt ramp!)
    const up = new CANNON.Vec3(0, 1, 0);
    const localUp = new CANNON.Vec3(0, 1, 0);
    this.chassisBody.quaternion.vmult(localUp, localUp);
    if (localUp.y < 0.75) {
      const corr = localUp.cross(up);
      this.chassisBody.torque.x += corr.x * 1100;
      this.chassisBody.torque.z += corr.z * 1100;
    }
    if (localUp.y < 0.15 && this.chassisBody.velocity.length() < 1.2) {
      this.chassisBody.position.y += 1.0;
      this.chassisBody.quaternion.setFromEuler(0, this.yaw, 0);
      this.chassisBody.angularVelocity.setZero();
    }

    if (this.isOccupied) {
      const throttleRatio = engineForce < 0 ? Math.min(1, Math.abs(engineForce) / 1400) : 0;
      sound.setCartRunning(true, forwardSpeed / this.maxSpeed, throttleRatio);
      if (drifting) sound.playDriftScreech();
    }

    if (this.isOccupied && this.vehicle.numWheelsOnGround === 0 && this.chassisBody.position.y > 1.1) {
      this.airTime += dt;
    } else {
      this.airTime = 0;
    }
  }

  syncAfterPhysics(dt) {
    this._syncVisualsFromPhysics();

    // Spin visual turf wheels proportionally to forward speed
    if (Math.abs(this.speed) > 0.1 && this.cartWheelParts.length > 0) {
      this.wheelSpinAngle += (this.speed / 0.30) * dt;
      for (const w of this.cartWheelParts) {
        w.rotation.x = this.wheelSpinAngle;
      }
    }

    if (this.alarmFlashTimer > 0) {
      this.alarmFlashTimer -= dt;
      const on = Math.floor(this.alarmFlashTimer * 10) % 2 === 0;
      this.beamGroup.visible = on;
      for (const m of this.headlightMats) {
        if ('emissiveIntensity' in m) m.emissiveIntensity = on ? 3.5 : 0.8;
      }
    } else {
      this.beamGroup.visible = this.isOccupied && Math.abs(this.speed) > 0.8;
      for (const m of this.headlightMats) {
        if ('emissiveIntensity' in m) m.emissiveIntensity = this.isOccupied ? 2.2 : 1.0;
      }
    }
  }

  _syncVisualsFromPhysics() {
    this.group.position.copy(this.chassisBody.position);
    this.group.quaternion.copy(this.chassisBody.quaternion);
    this.position.copy(this.group.position);

    const fwd = this.getForwardVector();
    this.yaw = Math.atan2(fwd.x, fwd.z);

    this.shadow.position.set(this.position.x, 0.035, this.position.z);
    this.shadow.rotation.z = -this.yaw;
    const heightScale = Math.max(0.55, 1 - Math.max(0, this.position.y - 0.56) * 0.14);
    this.shadow.scale.setScalar(heightScale);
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
    this.chassisBody.quaternion.setFromEuler(0, this.spawnYaw, 0);
    this.chassisBody.velocity.setZero();
    this.chassisBody.angularVelocity.setZero();
    this.chassisBody.wakeUp();
    this.speed = 0;
    this.airTime = 0;
    this.setOccupied(false);
    this._syncVisualsFromPhysics();
  }
}
