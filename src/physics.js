import * as CANNON from 'cannon-es';

// Structured physics engine inspired by the Three.js + Cannon Virtual Experience Engine:
// Clean separation of visual meshes vs physics bodies (phy-bodies), SAPBroadphase + sleeping for 60 FPS mobile.

export class PhysicsWorld {
  constructor() {
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -24, 0), // Crisp, snappy arcade gravity
    });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = true;
    this.world.defaultContactMaterial.friction = 0.35;
    this.world.defaultContactMaterial.restitution = 0.12;

    // Shared collision materials
    this.groundMat = new CANNON.Material('ground');
    this.wheelMat = new CANNON.Material('wheel');
    this.chassisMat = new CANNON.Material('chassis');
    this.propMat = new CANNON.Material('prop');

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.wheelMat, this.groundMat, {
        friction: 1.4,
        restitution: 0.0,
        contactEquationStiffness: 1e7,
        contactEquationRelaxation: 3,
      })
    );

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.chassisMat, this.groundMat, {
        friction: 0.15,
        restitution: 0.08,
      })
    );

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.propMat, this.groundMat, {
        friction: 0.45,
        restitution: 0.25,
      })
    );

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.propMat, this.chassisMat, {
        friction: 0.2,
        restitution: 0.4,
      })
    );

    // Infinite flat ground plane at y = 0
    const groundBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      material: this.groundMat,
    });
    groundBody.addShape(new CANNON.Plane());
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(groundBody);

    this.dynamicProps = [];
    this.staticBodies = [];
  }

  // Register a static AABB collider (buildings, walls, pond barrier, parked cars)
  addStaticBox(x, y, z, w, h, d, rotX = 0, rotY = 0, rotZ = 0) {
    const body = new CANNON.Body({
      type: CANNON.Body.STATIC,
      material: this.groundMat,
      position: new CANNON.Vec3(x, y, z),
    });
    body.addShape(new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)));
    if (rotX || rotY || rotZ) {
      body.quaternion.setFromEuler(rotX, rotY, rotZ);
    }
    this.world.addBody(body);
    this.staticBodies.push(body);
    return body;
  }

  // Add perimeter world walls so the Camry stays inside Springfield
  addPerimeterBounds(bounds) {
    const height = 10;
    const thick = 4;
    const spanX = bounds.maxX - bounds.minX + thick * 2;
    const spanZ = bounds.maxZ - bounds.minZ + thick * 2;
    const midX = (bounds.minX + bounds.maxX) / 2;
    const midZ = (bounds.minZ + bounds.maxZ) / 2;

    this.addStaticBox(midX, height / 2, bounds.minZ - thick / 2, spanX, height, thick);
    this.addStaticBox(midX, height / 2, bounds.maxZ + thick / 2, spanX, height, thick);
    this.addStaticBox(bounds.minX - thick / 2, height / 2, midZ, thick, height, spanZ);
    this.addStaticBox(bounds.maxX + thick / 2, height / 2, midZ, thick, height, spanZ);
  }

  // Register an interactive knockable/blastable physics prop (shopping cart, cone, cooler, seltzer crate)
  addDynamicProp(mesh, halfExtents, { mass = 6, x = 0, y = 0.5, z = 0, yaw = 0 } = {}) {
    const body = new CANNON.Body({
      mass,
      material: this.propMat,
      position: new CANNON.Vec3(x, y, z),
      linearDamping: 0.25,
      angularDamping: 0.35,
      sleepSpeedLimit: 0.2,
      sleepTimeLimit: 0.8,
    });
    body.addShape(new CANNON.Box(new CANNON.Vec3(halfExtents.x, halfExtents.y, halfExtents.z)));
    if (yaw) body.quaternion.setFromEuler(0, yaw, 0);
    body.sleep(); // Start sleeping for zero idle CPU overhead!
    this.world.addBody(body);

    const record = {
      mesh,
      body,
      halfExtents: { ...halfExtents },
      radius: Math.max(halfExtents.x, halfExtents.z),
      spawnPos: new CANNON.Vec3(x, y, z),
      spawnQuat: body.quaternion.clone(),
    };
    this.dynamicProps.push(record);
    this._syncProp(record);
    return record;
  }

  // Solid physical collision + momentum shove between James on foot and dynamic props (carts, cones, coolers, golf bags)!
  collidePlayerWithProps(playerPos, playerRadius, playerVelX, playerVelZ) {
    const speed = Math.hypot(playerVelX, playerVelZ);
    for (let i = 0; i < this.dynamicProps.length; i++) {
      const rec = this.dynamicProps[i];
      const { body } = rec;
      const propTopY = body.position.y + (rec.halfExtents ? rec.halfExtents.y : 0.45);
      // Allow James to jump cleanly over low props!
      if (playerPos.y > propTopY - 0.12) continue;
      const dx = body.position.x - playerPos.x;
      const dz = body.position.z - playerPos.z;
      const minDist = playerRadius + (rec.radius || 0.45);
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && Math.abs(body.position.y - (playerPos.y + 0.6)) < 1.35) {
        const dist = Math.sqrt(distSq) || 0.01;
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minDist - dist;

        // Solid pushout so James never phases inside physical props while shoving them cleanly!
        playerPos.x -= nx * overlap * 0.82;
        playerPos.z -= nz * overlap * 0.82;

        body.wakeUp();
        const strength = Math.max(5.5, Math.min(22, speed * 1.65)) * (body.mass / 6);
        body.applyImpulse(
          new CANNON.Vec3(nx * strength, Math.min(4.2, strength * 0.24), nz * strength)
        );
      }
    }
  }

  // Legacy alias kept for compatibility
  pushPropsFromPlayer(playerPos, playerVelX, playerVelZ) {
    this.collidePlayerWithProps(playerPos, 0.55, playerVelX, playerVelZ);
  }

  // Loud Talker radial shockwave blasts nearby props flying!
  applyRadialShockwave(origin, radius = 18, baseStrength = 34) {
    let blasted = 0;
    for (let i = 0; i < this.dynamicProps.length; i++) {
      const { body } = this.dynamicProps[i];
      const dx = body.position.x - origin.x;
      const dz = body.position.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist < radius && dist > 0.05) {
        body.wakeUp();
        const falloff = 1 - dist / radius;
        const mag = baseStrength * (0.45 + falloff * 0.85) * (body.mass / 5.5);
        const ix = (dx / dist) * mag;
        const iz = (dz / dist) * mag;
        const iy = mag * (0.55 + Math.random() * 0.25);
        body.applyImpulse(
          new CANNON.Vec3(ix, iy, iz),
          new CANNON.Vec3((Math.random() - 0.5) * 0.3, -0.15, (Math.random() - 0.5) * 0.3)
        );
        blasted++;
      }
    }
    return blasted;
  }

  _syncProp(record) {
    record.mesh.position.copy(record.body.position);
    record.mesh.quaternion.copy(record.body.quaternion);
  }

  step(dt) {
    // Fixed 60Hz substeps for deterministic suspension & collision stability
    this.world.step(1 / 60, Math.min(dt, 0.05), 3);

    for (let i = 0; i < this.dynamicProps.length; i++) {
      const rec = this.dynamicProps[i];
      if (rec.body.sleepState !== CANNON.Body.SLEEPING) {
        this._syncProp(rec);
        // Safety floor if a prop ever gets launched far
        if (rec.body.position.y < -5) {
          rec.body.position.copy(rec.spawnPos);
          rec.body.velocity.setZero();
          rec.body.angularVelocity.setZero();
          rec.body.sleep();
          this._syncProp(rec);
        }
      }
    }
  }

  resetProps() {
    for (let i = 0; i < this.dynamicProps.length; i++) {
      const rec = this.dynamicProps[i];
      rec.body.position.copy(rec.spawnPos);
      rec.body.quaternion.copy(rec.spawnQuat);
      rec.body.velocity.setZero();
      rec.body.angularVelocity.setZero();
      rec.body.sleep();
      this._syncProp(rec);
    }
  }
}
