import * as THREE from 'three';
import { sharedBlobShadowTex } from './player.js';
import { sound } from './audio.js';

function createMissionRing(color = 0xfacc15, radius = 2.15) {
  const group = new THREE.Group();

  const outer = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.28, radius, 28),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
  );
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = 0.06;
  group.add(outer);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.88, radius * 0.94, 2.2, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beam.position.y = 1.1;
  group.add(beam);

  return { group, outer, beam };
}

function createDogMesh(bodyColor, earColor, scale = 1.0) {
  const group = new THREE.Group();
  const flat = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1 * scale, 1.3 * scale),
    new THREE.MeshBasicMaterial({ map: sharedBlobShadowTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.78), flat(bodyColor));
  body.position.set(0, 0.42, 0);
  group.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.34), flat(bodyColor));
  head.position.set(0, 0.62, 0.42);
  group.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.18), flat(0x1f2937));
  snout.position.set(0, 0.56, 0.62);
  group.add(snout);

  const earL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.1), flat(earColor));
  earL.position.set(-0.15, 0.76, 0.38);
  const earR = earL.clone();
  earR.position.x = 0.15;
  group.add(earL, earR);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.08), flat(earColor));
  tail.position.set(0, 0.64, -0.42);
  tail.rotation.x = -0.45;
  group.add(tail);

  const legGeo = new THREE.BoxGeometry(0.11, 0.28, 0.11);
  [[-0.14, 0.24], [0.14, 0.24], [-0.14, -0.24], [0.14, -0.24]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, flat(bodyColor));
    leg.position.set(lx, 0.14, lz);
    group.add(leg);
  });

  group.scale.setScalar(scale);
  return { group, tail };
}

function createTupperwareContainer() {
  const g = new THREE.Group();
  const flat = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

  // Black meal-prep container base
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.52), flat(0x1e293b));
  base.position.y = 0.11;
  g.add(base);

  // Costco meat (brown-red), rice (white), broccoli (green)
  const meat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.42), flat(0x92400e));
  meat.position.set(-0.2, 0.22, 0);
  const rice = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.42), flat(0xf8fafc));
  rice.position.set(0.06, 0.21, 0);
  const broc = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.42), flat(0x16a34a));
  broc.position.set(0.26, 0.22, 0);
  g.add(meat, rice, broc);

  // Translucent clear snap lid
  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.05, 0.56),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.62 })
  );
  lid.position.y = 0.28;
  g.add(lid);
  return g;
}

function createGoldenBourbonBottle() {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshLambertMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    flatShading: true,
  });

  // Iconic Blanton's grenade-shaped faceted bottle!
  const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), goldMat);
  body.position.y = 0.85;
  g.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.42, 8), goldMat);
  neck.position.y = 1.42;
  g.add(neck);

  // Iconic Horse & Jockey topper!
  const stopper = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  stopper.position.y = 1.66;
  const horse = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.12), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  horse.position.y = 1.84;
  g.add(stopper, horse);

  // Vertical golden light pillar
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.75, 5.5, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 2.75;
  g.add(beam);

  return g;
}

const TATER_POSTS = [
  {
    author: 'Kyle V. (Fairfax)',
    time: 'Just now • Capital Tater Society',
    body: 'FT: 4 unopened cases of Kirkland Seltzer Water. ISO: Rare Character Single Barrel (Brook Hill or Rye preferred). No lowballs I know what I have.',
    choices: [
      { label: 'APPROVE', style: 'primary', reply: 'TRADE APPROVED! Seltzer liquidity is undefeated.' },
      { label: 'BAN', style: 'danger', reply: 'BANNED! Straight to tater jail for offering seltzer.' },
    ],
  },
  {
    author: 'Brad M. (Chantilly)',
    time: '2 mins ago • Capital Tater Society',
    body: 'FS: Standard Blanton\'s Single Barrel — $250 firm. NOTE: Missing the "N:" horse topper, swapped with a cork from a wine bottle. Serious inquiries only.',
    choices: [
      { label: 'ROAST', style: 'primary', reply: 'ROASTED IN COMMENTS! 147 laughing reacts in 12 seconds.' },
      { label: 'BAN', style: 'danger', reply: 'INSTA-BAN! $250 secondary without the horse topper is criminal.' },
    ],
  },
  {
    author: 'Chad T. (Woodbridge)',
    time: '4 mins ago • Capital Tater Society',
    body: 'Be honest boys — is waking up at 4:15 AM and driving 3 hours in a Toyota Camry for a Blanton\'s letter "S" topper too much?',
    choices: [
      { label: 'VALIDATE', style: 'primary', reply: 'VALIDATED! "Respect the grind, king." — Admin James' },
      { label: 'BAN', style: 'danger', reply: 'BANNED! Real taters don\'t even ask, they just drive.' },
    ],
  },
];

export class MissionManager {
  constructor(scene, world, player, callbacks) {
    this.scene = scene;
    this.world = world;
    this.player = player;
    this.cb = callbacks; // { onToast, onPortrait, onHUDUpdate, onLoudTalker, onModalOpen, onModalClose, onAllComplete }

    this.cash = 0;
    this.costcoProfit = 0;
    this.bachelorChoice = null;
    this.rejectedMexicoCity = false;
    this.golfBestScore = null;
    this.beatTylerAtGolf = false;
    this.modalOpen = false;
    this.allCompleteTriggered = false;

    this.benchToastCooldown = 0;
    this.activePrompt = null; // { label, sub, action }

    // 3D Props spawned by missions
    this.tupperwareStack = [];
    this.bourbonBottle = null;
    this.dogs = [];
    this.roverActive = false;
    this.roverScatter = 0; // 0..100 tension meter
    this.roverCalmTimer = 0;

    this._initState();
    this._buildMissionRings();
  }

  _initState() {
    this.missions = {
      costco: {
        id: 'costco',
        title: 'Costco Buy & Return Glitch',
        done: false,
        step: 0, // 0: buy meat, 1: return meat, 2: buy seltzer, 3: return seltzer, 4: done
        completedLoops: 0,
        targetLoops: 2,
      },
      tater: {
        id: 'tater',
        title: 'Capital Tater Mod Duty',
        done: false,
        postsResolved: 0,
        bottleSpawned: false,
      },
      rover: {
        id: 'rover',
        title: 'Rover 4-Dog Overextension',
        done: false,
        started: false,
        checkpoint: 0,
        totalCheckpoints: 4,
      },
      calves: {
        id: 'calves',
        title: 'Actually Hit Calves (10 Reps)',
        done: false,
        reps: 0,
        targetReps: 10,
      },
      mealprep: {
        id: 'mealprep',
        title: 'Sunday Meal Prep (8 Bowls)',
        done: false,
        count: 0,
        target: 8,
      },
      bachelor: {
        id: 'bachelor',
        title: 'Lock In Bachelor Party',
        done: false,
        mexicoRejected: false,
      },
      golf: {
        id: 'golf',
        title: 'Play Golf w/ Tyler Durkee',
        done: false,
        askedPrice: false,
        bestScore: null,
      },
    };
  }

  _buildMissionRings() {
    this.rings = {
      costcoBulk: createMissionRing(0xef4444, 2.3),
      costcoReturns: createMissionRing(0x22c55e, 2.3),
      abcLot: createMissionRing(0xf59e0b, 2.6),
      abcBottle: createMissionRing(0xfacc15, 2.0),
      calfMachine: createMissionRing(0x3b82f6, 2.2),
      kitchen: createMissionRing(0x10b981, 2.2),
      fal: createMissionRing(0xec4899, 2.3),
      roverStart: createMissionRing(0x06b6d4, 2.6),
      roverCP: createMissionRing(0xfacc15, 3.0),
      tyler: createMissionRing(0x10b981, 2.5),
    };

    this.rings.costcoBulk.group.position.copy(this.world.spots.costcoBulk);
    this.rings.costcoReturns.group.position.copy(this.world.spots.costcoReturns);
    this.rings.abcLot.group.position.copy(this.world.spots.abcLot);
    this.rings.abcBottle.group.position.copy(this.world.spots.abcBottle);
    this.rings.calfMachine.group.position.copy(this.world.spots.calfZone);
    this.rings.kitchen.group.position.copy(this.world.spots.kitchenZone);
    this.rings.fal.group.position.copy(this.world.spots.fal);
    this.rings.roverStart.group.position.copy(this.world.spots.roverStart);
    this.rings.roverCP.group.position.copy(this.world.spots.roverCheckpoints[0]);
    this.rings.tyler.group.position.copy(this.world.spots.tyler);

    Object.values(this.rings).forEach((r) => this.scene.add(r.group));
    this._syncRingVisibility();
  }

  _syncRingVisibility() {
    const m = this.missions;
    this.rings.costcoBulk.group.visible = !m.costco.done && (m.costco.step === 0 || m.costco.step === 2);
    this.rings.costcoReturns.group.visible = !m.costco.done && (m.costco.step === 1 || m.costco.step === 3);
    this.rings.abcLot.group.visible = !m.tater.done && !m.tater.bottleSpawned;
    this.rings.abcBottle.group.visible = !m.tater.done && m.tater.bottleSpawned;
    this.rings.calfMachine.group.visible = !m.calves.done;
    this.rings.kitchen.group.visible = !m.mealprep.done;
    this.rings.fal.group.visible = !m.bachelor.done;
    this.rings.roverStart.group.visible = !m.rover.done && !m.rover.started;
    this.rings.roverCP.group.visible = !m.rover.done && m.rover.started;
    this.rings.tyler.group.visible = true;

    if (m.rover.started && !m.rover.done) {
      const cp = this.world.spots.roverCheckpoints[m.rover.checkpoint];
      if (cp) this.rings.roverCP.group.position.copy(cp);
    }
  }

  getActiveTargets() {
    const targets = [];
    const m = this.missions;
    if (!m.costco.done) {
      targets.push({
        id: 'costco',
        title: 'Costco Arbitrage',
        pos: m.costco.step % 2 === 0 ? this.world.spots.costcoBulk : this.world.spots.costcoReturns,
        color: '#ef4444',
      });
    }
    if (!m.tater.done) {
      targets.push({
        id: 'tater',
        title: 'Capital Tater Mod',
        pos: m.tater.bottleSpawned ? this.world.spots.abcBottle : this.world.spots.abcLot,
        color: '#f59e0b',
      });
    }
    if (!m.rover.done) {
      targets.push({
        id: 'rover',
        title: 'Rover 4-Dog Walk',
        pos: m.rover.started
          ? this.world.spots.roverCheckpoints[m.rover.checkpoint]
          : this.world.spots.roverStart,
        color: '#06b6d4',
      });
    }
    if (!m.calves.done) {
      targets.push({ id: 'calves', title: 'Actually Hit Calves', pos: this.world.spots.calfZone, color: '#3b82f6' });
    }
    if (!m.mealprep.done) {
      targets.push({ id: 'mealprep', title: 'Sunday Meal Prep', pos: this.world.spots.kitchenZone, color: '#10b981' });
    }
    if (!m.bachelor.done) {
      targets.push({ id: 'bachelor', title: 'Lock Bachelor Party', pos: this.world.spots.fal, color: '#ec4899' });
    }
    if (!m.golf.done) {
      targets.push({ id: 'golf', title: 'Golf w/ Tyler Durkee', pos: this.world.spots.tyler, color: '#10b981' });
    }
    return targets;
  }

  getCompletedCount() {
    return Object.values(this.missions).filter((m) => m.done).length;
  }

  getChecklistData() {
    const m = this.missions;
    return [
      {
        id: 'costco',
        title: 'Costco Arbitrage',
        progress: m.costco.done ? 'DONE' : `${m.costco.completedLoops}/2`,
        done: m.costco.done,
      },
      {
        id: 'tater',
        title: 'Capital Tater Mod',
        progress: m.tater.done ? 'DONE' : m.tater.bottleSpawned ? 'GRAB' : `${m.tater.postsResolved}/3`,
        done: m.tater.done,
      },
      {
        id: 'rover',
        title: 'Rover 4-Dog Walk',
        progress: m.rover.done ? 'DONE' : `${m.rover.checkpoint}/4`,
        done: m.rover.done,
      },
      {
        id: 'calves',
        title: 'Actually Hit Calves',
        progress: m.calves.done ? 'DONE' : `${m.calves.reps}/10`,
        done: m.calves.done,
      },
      {
        id: 'mealprep',
        title: 'Sunday Meal Prep',
        progress: m.mealprep.done ? 'DONE' : `${m.mealprep.count}/8`,
        done: m.mealprep.done,
      },
      {
        id: 'bachelor',
        title: 'Lock Bachelor Party',
        progress: m.bachelor.done ? 'DONE' : 'TALK',
        done: m.bachelor.done,
      },
      {
        id: 'golf',
        title: 'Golf w/ Tyler Durkee',
        progress: m.golf.done ? (m.golf.bestScore ? `${m.golf.bestScore}⛳` : 'DONE') : 'TEE OFF',
        done: m.golf.done,
      },
    ];
  }

  _addCash(amount) {
    this.cash += amount;
    this.cb.onHUDUpdate();
  }

  _checkAllComplete() {
    this._syncRingVisibility();
    this.cb.onHUDUpdate();
    if (!this.allCompleteTriggered && this.getCompletedCount() === 7) {
      this.allCompleteTriggered = true;
      this.cb.onPortrait('victory', 999);
      sound.playMissionComplete();
      this.cb.onLoudTalker('SPRINGFIELD CONQUERED!!');
      setTimeout(() => {
        this.cb.onAllComplete();
      }, 950);
    }
  }

  // Called when player presses YELL while walking Rover dogs
  onPlayerYell() {
    if (this.roverActive && this.dogs.length > 0) {
      this.roverCalmTimer = 3.0;
      this.roverScatter = Math.max(0, this.roverScatter - 45);
      this.dogs.forEach((d, idx) => {
        sound.playDogBark(0.85 + idx * 0.16);
      });
      this.cb.onToast('Dogs momentarily stunned by James\'s volume!', '#38bdf8');
    }
  }

  // Trigger the current contextual mission action
  triggerPrimaryAction() {
    if (this.modalOpen || !this.activePrompt) return false;
    this.activePrompt.action();
    return true;
  }

  // === MISSION 1: COSTCO ARBITRAGE ===
  _handleCostcoBuy() {
    const m = this.missions.costco;
    if (m.step === 0) {
      m.step = 1;
      this.player.setCarryItem('meat');
      this._addCash(-45);
      sound.playPop(520);
      this.cb.onPortrait('scheming', 5);
      this.cb.onToast('Hoisted Bulk Meat Pack (-$45). Walk 15 ft to Returns!', '#facc15');
    } else if (m.step === 2) {
      m.step = 3;
      this.player.setCarryItem('seltzer');
      this._addCash(-35);
      sound.playPop(620);
      this.cb.onPortrait('scheming', 5);
      this.cb.onToast('Hoisted Seltzer Tower (-$35). Walk 15 ft to Returns!', '#facc15');
    }
    this._syncRingVisibility();
    this.cb.onHUDUpdate();
  }

  _handleCostcoReturn() {
    const m = this.missions.costco;
    this.player.setCarryItem(null);
    sound.playChaChing();
    if (m.step === 1) {
      m.step = 2;
      m.completedLoops = 1;
      this._addCash(95);
      this.costcoProfit += 50;
      this.cb.onPortrait('scheming', 4);
      this.cb.onToast('PROFIT GLITCH! Refunded $95 (+$50 net). Grab the Seltzer Tower!', '#4ade80');
    } else if (m.step === 3) {
      m.step = 4;
      m.completedLoops = 2;
      m.done = true;
      this._addCash(95);
      this.costcoProfit += 60;
      sound.playMissionComplete();
      this.cb.onPortrait('victory', 4);
      this.cb.onLoudTalker('FREE MONEY GLITCH!!');
      this.cb.onToast('Costco Arbitrage Complete! +$110 Net Profit!', '#4ade80');
    }
    this._checkAllComplete();
  }

  // === MISSION 2: CAPITAL TATER SOCIETY MOD DUTY ===
  _openTaterModal() {
    this.modalOpen = true;
    this.cb.onModalOpen();
    this.cb.onPortrait('scheming', 6);
    this.cb.onLoudTalker('ADMIN ON DUTY!!');

    const root = document.getElementById('modal-root');
    const renderPost = (idx) => {
      const post = TATER_POSTS[idx];
      root.innerHTML = `
        <div class="modal-backdrop">
          <div class="modal-card fb-card">
            <div class="fb-header">
              <div class="fb-logo">f</div>
              <div>
                <div class="fb-title">Capital Tater Society</div>
                <div class="fb-sub">Private Bourbon Group • 14.2k Taters • Post ${idx + 1}/3</div>
              </div>
              <span class="fb-badge">ADMIN</span>
            </div>
            <div class="fb-post">
              <div class="fb-author">${post.author}</div>
              <div class="fb-time">${post.time}</div>
              <p class="fb-body">${post.body}</p>
            </div>
            <div class="modal-actions">
              ${post.choices
                .map(
                  (c, ci) =>
                    `<button class="modal-btn ${c.style === 'danger' ? 'btn-danger' : 'btn-primary'}" data-ci="${ci}">${c.label}</button>`
                )
                .join('')}
            </div>
          </div>
        </div>
      `;

      root.querySelectorAll('button[data-ci]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const choice = post.choices[Number(btn.dataset.ci)];
          sound.playPop(choice.style === 'danger' ? 420 : 760);
          this.cb.onLoudTalker(choice.label + '!!');
          this.cb.onToast(choice.reply, '#facc15');
          this.missions.tater.postsResolved = idx + 1;
          this.cb.onHUDUpdate();

          if (idx + 1 < TATER_POSTS.length) {
            renderPost(idx + 1);
          } else {
            root.innerHTML = '';
            this.modalOpen = false;
            this.cb.onModalClose();
            this._spawnGoldenBottle();
          }
        });
      });
    };

    renderPost(this.missions.tater.postsResolved);
  }

  _spawnGoldenBottle() {
    this.missions.tater.bottleSpawned = true;
    this.bourbonBottle = createGoldenBourbonBottle();
    this.bourbonBottle.position.copy(this.world.spots.abcBottle);
    this.scene.add(this.bourbonBottle);
    sound.playChaChing();
    this.cb.onToast('A golden Blanton\'s / Rare Character spawned in the ABC lot! Grab it!', '#facc15');
    this._syncRingVisibility();
    this.cb.onHUDUpdate();
  }

  _grabGoldenBottle() {
    if (this.bourbonBottle) {
      this.scene.remove(this.bourbonBottle);
      this.bourbonBottle = null;
    }
    this.missions.tater.done = true;
    this._addCash(150);
    sound.playMissionComplete();
    this.cb.onPortrait('victory', 4);
    this.cb.onLoudTalker('GOT THE HORSE TOPPER!!');
    this.cb.onToast('Capital Tater Mod Duty Complete! +$150 Allocated!', '#4ade80');
    this._checkAllComplete();
  }

  // === MISSION 3: ROVER 4-DOG OVEREXTENSION ===
  _startRoverWalk() {
    const m = this.missions.rover;
    if (m.started) return;
    m.started = true;
    this.roverActive = true;
    this.roverScatter = 0;

    this.cb.onPortrait('tired', 8);
    this.cb.onLoudTalker('I CAN WALK ALL FOUR!!');

    const dogSpecs = [
      { name: 'Barnaby', body: 0xd97706, ear: 0x92400e, scale: 1.05, pitch: 0.85 },
      { name: 'Biscuit', body: 0xf59e0b, ear: 0xfef3c7, scale: 0.82, pitch: 1.25 },
      { name: 'Thor', body: 0x94a3b8, ear: 0x1e293b, scale: 1.15, pitch: 0.72 },
      { name: 'Waffles', body: 0x475569, ear: 0xf8fafc, scale: 0.85, pitch: 1.35 },
    ];

    // Rapid-fire Rover notifications + spawn 4 leashed dogs!
    dogSpecs.forEach((spec, idx) => {
      setTimeout(() => {
        sound.playDogBark(spec.pitch);
        this.cb.onToast(`Rover Ping: Accepted ${spec.name}! (${idx + 1}/4 dogs)`, '#38bdf8');
      }, idx * 280);

      const { group, tail } = createDogMesh(spec.body, spec.ear, spec.scale);
      const angle = (idx / 4) * Math.PI * 2;
      group.position.set(
        this.player.position.x + Math.cos(angle) * 2.4,
        0,
        this.player.position.z + Math.sin(angle) * 2.4
      );
      this.scene.add(group);

      // Visible 3D leash line connecting James's hand to the dog's collar!
      const leashGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]);
      const leashMat = new THREE.LineBasicMaterial({ color: 0xfef08a });
      const leash = new THREE.Line(leashGeo, leashMat);
      this.scene.add(leash);

      this.dogs.push({
        ...spec,
        mesh: group,
        tail,
        leash,
        leashGeo,
        leashMat,
        pullAngle: Math.random() * Math.PI * 2,
        pullTimer: 0.5 + Math.random() * 1.6,
        barkTimer: 1.5 + Math.random() * 3.0,
      });
    });

    this._syncRingVisibility();
    this.cb.onHUDUpdate();
  }

  _clearRoverDogs() {
    this.roverActive = false;
    for (const d of this.dogs) {
      this.scene.remove(d.mesh);
      this.scene.remove(d.leash);
      d.leashGeo.dispose();
      d.leashMat.dispose();
    }
    this.dogs = [];
  }

  // === MISSION 4: ACTUALLY HIT CALVES ===
  _doCalfRep() {
    const m = this.missions.calves;
    if (m.done) return;
    m.reps++;
    this.player.setCalfReps(m.reps);
    sound.playGymClank(m.reps);
    if (this.cb.onShake) this.cb.onShake(0.22);

    if (m.reps < m.targetReps) {
      this.cb.onPortrait('tired', 2.5);
      this.cb.onToast(`Calf Rep ${m.reps}/${m.targetReps}! Calves now ${this.player.getCalfPercent()}%!`, '#60a5fa');
    } else {
      m.done = true;
      this._addCash(100);
      sound.playMissionComplete();
      this.cb.onPortrait('victory', 4.5);
      this.cb.onLoudTalker('DIAMOND CALVES BABY!!');
      this.cb.onToast(`CALVES ACHIEVED! Final Size: ${this.player.getCalfPercent()}% (+$100)`, '#4ade80');
    }
    this._checkAllComplete();
  }

  // === MISSION 5: SUNDAY MEAL PREP ===
  _doMealPrep() {
    const m = this.missions.mealprep;
    if (m.done) return;
    m.count++;
    sound.playMealPrepPop(m.count);

    // Spawn and stack an identical Tupperware container right on the kitchen island!
    const bowl = createTupperwareContainer();
    const base = this.world.spots.kitchenCounter;
    const colOffset = m.count <= 4 ? -0.48 : 0.48;
    const stackIndex = (m.count - 1) % 4;
    // Actually make one glorious towering 8-container stack right in the center!
    bowl.position.set(
      base.x + (Math.random() - 0.5) * 0.05,
      1.18 + (m.count - 1) * 0.305,
      base.z + (Math.random() - 0.5) * 0.05
    );
    bowl.rotation.y = (Math.random() - 0.5) * 0.14;
    // Keep unused var clean
    void colOffset;
    void stackIndex;
    this.scene.add(bowl);
    this.tupperwareStack.push({ mesh: bowl, targetY: bowl.position.y, dropAnim: 0.45 });

    if (m.count < m.target) {
      this.cb.onPortrait('scheming', 2.5);
      this.cb.onToast(`Prepped Tupperware ${m.count}/${m.target} (Meat, Rice & Broccoli)`, '#34d399');
    } else {
      m.done = true;
      this._addCash(80);
      sound.playMissionComplete();
      this.cb.onPortrait('victory', 4);
      this.cb.onLoudTalker('MACROS LOCKED IN!!');
      this.cb.onToast('Sunday Meal Prep Complete! 8-Bowl Tower Built (+$80)', '#4ade80');
    }
    this._checkAllComplete();
  }

  // === MISSION 6: LOCK IN THE BACHELOR PARTY (FAL) ===
  _openBachelorModal() {
    this.modalOpen = true;
    this.cb.onModalOpen();
    this.cb.onLoudTalker('HEY FAL!!');

    const root = document.getElementById('modal-root');
    const render = (stage = 'intro') => {
      if (stage === 'intro') {
        root.innerHTML = `
          <div class="modal-backdrop">
            <div class="modal-card fal-card">
              <div class="fal-header">
                <span class="fal-flag">🇬🇧</span>
                <div>
                  <div class="fal-name">Fal (Fiancée)</div>
                  <div class="fal-sub">Front Porch • Deadpan British Energy</div>
                </div>
              </div>
              <p class="fal-quote">
                "Right, James, lovely—have you actually sorted the bachelor party yet, or are we just buying more Blanton's?"
              </p>
              <div class="modal-actions">
                <button class="modal-btn btn-primary" id="btn-pick-dest">Compare Destinations</button>
              </div>
            </div>
          </div>
        `;
        document.getElementById('btn-pick-dest').addEventListener('click', () => {
          sound.playPop(700);
          render('choices');
        });
        return;
      }

      if (stage === 'choices') {
        const mexRejected = this.missions.bachelor.mexicoRejected;
        root.innerHTML = `
          <div class="modal-backdrop">
            <div class="modal-card bach-card">
              <div class="bach-title">🎉 Lock In the Bachelor Party</div>
              <div class="bach-sub">Choose a destination the boys (and James's wallet) can agree on:</div>
              <div class="bach-grid">
                <button class="dest-card ${mexRejected ? 'rejected' : ''}" id="dest-cdmx" ${mexRejected ? 'disabled' : ''}>
                  <div class="dest-top">
                    <span class="dest-name">🇲🇽 Mexico City</span>
                    <span class="dest-price price-bad">$600 Flight</span>
                  </div>
                  <div class="dest-desc">Incredible tacos, mezcal bars, culture... and an outrageous airline ticket.</div>
                  ${mexRejected ? '<div class="rejected-stamp">ABSOLUTELY NOT!!</div>' : ''}
                </button>

                <button class="dest-card" id="dest-sd">
                  <div class="dest-top">
                    <span class="dest-name">🌴 San Diego</span>
                    <span class="dest-price price-good">Sunny Vibes</span>
                  </div>
                  <div class="dest-desc">Beach weather, craft beer patios, great bourbon bars, zero $600 meltdowns.</div>
                </button>

                <button class="dest-card" id="dest-dc">
                  <div class="dest-top">
                    <span class="dest-name">🏔️ Deep Creek, MD</span>
                    <span class="dest-price price-good">$0 Flight (Camry)</span>
                  </div>
                  <div class="dest-desc">Lake cabin, firepit, coolers packed with Costco seltzer. 2.5 hrs in the Black Camry.</div>
                </button>
              </div>
            </div>
          </div>
        `;

        const cdmxBtn = document.getElementById('dest-cdmx');
        if (cdmxBtn && !mexRejected) {
          cdmxBtn.addEventListener('click', () => {
            this.missions.bachelor.mexicoRejected = true;
            this.rejectedMexicoCity = true;
            sound.playReject();
            this.cb.onLoudTalker('SIX HUNDRED DOLLARS FOR A FLIGHT?!');
            this.cb.onPortrait('tired', 4);
            this.cb.onToast('"SIX HUNDRED DOLLARS FOR A FLIGHT?! ABSOLUTELY NOT!"', '#f87171');
            render('choices');
          });
        }

        const lockChoice = (destName) => {
          this.bachelorChoice = destName;
          this.missions.bachelor.done = true;
          this._addCash(100);
          sound.playMissionComplete();
          this.cb.onPortrait('victory', 5);
          render('approved');
        };

        document.getElementById('dest-sd').addEventListener('click', () => lockChoice('San Diego'));
        document.getElementById('dest-dc').addEventListener('click', () => lockChoice('Deep Creek, MD'));
        return;
      }

      if (stage === 'approved') {
        root.innerHTML = `
          <div class="modal-backdrop">
            <div class="modal-card fal-card">
              <div class="fal-header">
                <span class="fal-flag">🇬🇧</span>
                <div>
                  <div class="fal-name">Fal Approves: ${this.bachelorChoice}</div>
                  <div class="fal-sub">Bachelor Party Locked In! (+$100)</div>
                </div>
              </div>
              <p class="fal-quote">
                "Brilliant, love. Let's get it booked before you sign up for six more Rover walks."
              </p>
              <div class="modal-actions">
                <button class="modal-btn btn-success" id="btn-fal-done">Cheers, Fal!</button>
              </div>
            </div>
          </div>
        `;
        document.getElementById('btn-fal-done').addEventListener('click', () => {
          root.innerHTML = '';
          this.modalOpen = false;
          this.cb.onModalClose();
          this.cb.onToast(`Bachelor Party Locked: ${this.bachelorChoice}!`, '#4ade80');
          this._checkAllComplete();
        });
      }
    };

    render('intro');
  }

  // === MISSION 7: TYLER DURKEE GOLF INVITATION & REALISTIC 3D GOLF SIMULATOR ===
  _openTylerGolfModal() {
    this.modalOpen = true;
    this.cb.onModalOpen();
    this.cb.onLoudTalker('YO TYLER!!');

    const root = document.getElementById('modal-root');
    const render = (stage = 'invite') => {
      const m = this.missions.golf;
      if (stage === 'invite') {
        root.innerHTML = `
          <div class="modal-backdrop">
            <div class="modal-card tyler-card">
              <div class="tyler-header">
                <span class="tyler-badge-icon">⛳</span>
                <div>
                  <div class="tyler-name">Tyler Durkee</div>
                  <div class="tyler-sub">Springfield Country Club • Scratch Golfer &amp; Buddy</div>
                </div>
              </div>
              <p class="tyler-quote">
                ${
                  m.done
                    ? `"Back for a rematch, James?! Grab your clubs—let's run another 3-hole match at Springfield Country Club!"`
                    : `"Yo James! Perfect Virginia sunshine out here—grab a driver and let's play a round of golf! Three real holes, TrackMan launch monitor, and loser buys the Blanton's."`
                }
              </p>
              <div class="tyler-features">
                <span>🏌️ 3 Realistic Holes (Par 3/4/5)</span>
                <span>💨 Live Wind &amp; Magnus Spin</span>
                <span>📊 TrackMan Telemetry</span>
              </div>
              <div class="modal-actions tyler-actions">
                <button class="modal-btn btn-success" id="btn-tyler-play">Tee It Up! ⛳</button>
                ${
                  !m.askedPrice
                    ? `<button class="modal-btn btn-primary" id="btn-tyler-price">Greens Fees $600?!</button>`
                    : ''
                }
                <button class="modal-btn btn-ghost" id="btn-tyler-later">Later</button>
              </div>
            </div>
          </div>
        `;

        document.getElementById('btn-tyler-play').addEventListener('click', () => {
          sound.playPop(760);
          root.innerHTML = '';
          this.modalOpen = false;
          this.cb.onModalClose();
          if (this.cb.onStartGolf) this.cb.onStartGolf();
        });

        const priceBtn = document.getElementById('btn-tyler-price');
        if (priceBtn) {
          priceBtn.addEventListener('click', () => {
            m.askedPrice = true;
            sound.playPop(640);
            this.cb.onLoudTalker('FREE GOLF?! COUNT ME IN!!');
            this.cb.onPortrait('scheming', 3.5);
            render('free');
          });
        }

        document.getElementById('btn-tyler-later').addEventListener('click', () => {
          sound.playPop(480);
          root.innerHTML = '';
          this.modalOpen = false;
          this.cb.onModalClose();
        });
        return;
      }

      if (stage === 'free') {
        root.innerHTML = `
          <div class="modal-backdrop">
            <div class="modal-card tyler-card">
              <div class="tyler-header">
                <span class="tyler-badge-icon">🏌️</span>
                <div>
                  <div class="tyler-name">Tyler Durkee</div>
                  <div class="tyler-sub">Laughing at the First Tee</div>
                </div>
              </div>
              <p class="tyler-quote">
                "Relax James—greens fees are on me! No $600 Mexico City flights here. Let's see if those calf raises actually added any clubhead speed!"
              </p>
              <div class="modal-actions tyler-actions">
                <button class="modal-btn btn-success" id="btn-tyler-go">Let's Play Golf! ⛳</button>
                <button class="modal-btn btn-ghost" id="btn-tyler-close">Later</button>
              </div>
            </div>
          </div>
        `;
        document.getElementById('btn-tyler-go').addEventListener('click', () => {
          sound.playPop(780);
          root.innerHTML = '';
          this.modalOpen = false;
          this.cb.onModalClose();
          if (this.cb.onStartGolf) this.cb.onStartGolf();
        });
        document.getElementById('btn-tyler-close').addEventListener('click', () => {
          root.innerHTML = '';
          this.modalOpen = false;
          this.cb.onModalClose();
        });
      }
    };

    render('invite');
  }

  completeGolfRound(result) {
    if (!result || !result.completed) {
      this.cb.onToast('Returned from Springfield Country Club. Talk to Tyler Durkee anytime to play!', '#94a3b8');
      return;
    }

    const m = this.missions.golf;
    const firstClear = !m.done;
    m.done = true;
    if (m.bestScore === null || result.jamesTotal < m.bestScore) {
      m.bestScore = result.jamesTotal;
      this.golfBestScore = result.jamesTotal;
    }
    if (result.beatTyler) this.beatTylerAtGolf = true;

    const reward = result.beatTyler ? 200 : 140;
    if (firstClear) {
      this._addCash(reward);
      sound.playMissionComplete();
    } else {
      this._addCash(50);
      sound.playChaChing();
    }

    this.cb.onPortrait('victory', 5);
    this.cb.onLoudTalker(result.beatTyler ? 'BEAT TYLER ON THE LINKS!!' : 'WHAT A ROUND TYLER!!');
    this.cb.onToast(
      `Golf Match Complete! James ${result.jamesTotal} vs Tyler ${result.tylerTotal} (+$${firstClear ? reward : 50})`,
      '#4ade80'
    );
    this._checkAllComplete();
  }

  update(dt, elapsed, camry = null) {
    // Animate mission rings
    Object.values(this.rings).forEach((r) => {
      if (!r.group.visible) return;
      const pulse = 1 + Math.sin(elapsed * 4.2) * 0.08;
      r.outer.scale.set(pulse, pulse, 1);
      r.beam.material.opacity = 0.12 + Math.sin(elapsed * 4.2) * 0.06;
    });

    // Spin golden bourbon bottle
    if (this.bourbonBottle) {
      this.bourbonBottle.rotation.y += dt * 2.2;
      this.bourbonBottle.position.y = Math.sin(elapsed * 3.5) * 0.16;
    }

    // Bounce-drop animation on stacked Tupperware containers
    for (const item of this.tupperwareStack) {
      if (item.dropAnim > 0) {
        item.dropAnim = Math.max(0, item.dropAnim - dt * 2.4);
        item.mesh.position.y = item.targetY + item.dropAnim * item.dropAnim * 1.4;
      }
    }

    // Update Bench Press funny proximity prompt
    if (this.benchToastCooldown > 0) this.benchToastCooldown -= dt;
    if (this.player.state === 'foot' && this.benchToastCooldown <= 0) {
      for (const spot of this.world.benchPressSpots) {
        if (this.player.position.distanceTo(spot) < 2.6) {
          this.benchToastCooldown = 3.2;
          sound.playReject();
          this.cb.onToast('No, James. Not chest day.', '#fbbf24');
          this.cb.onPortrait('tired', 2.2);
          break;
        }
      }
    }

    // Update Rover 4-dog leash physics & checkpoints!
    if (this.roverActive && this.dogs.length > 0) {
      this._updateRoverDogs(dt, elapsed, camry);
    }

    // Determine closest contextual mission prompt (only on foot)
    this.activePrompt = null;
    if (this.player.state === 'foot' && !this.modalOpen) {
      const p = this.player.position;
      const m = this.missions;

      if (!m.costco.done && (m.costco.step === 0 || m.costco.step === 2) && p.distanceTo(this.world.spots.costcoBulk) < 3.1) {
        this.activePrompt = {
          label: m.costco.step === 0 ? 'BUY MEAT' : 'BUY SELTZER',
          action: () => this._handleCostcoBuy(),
        };
      } else if (!m.costco.done && (m.costco.step === 1 || m.costco.step === 3) && p.distanceTo(this.world.spots.costcoReturns) < 3.2) {
        this.activePrompt = {
          label: 'RETURN',
          action: () => this._handleCostcoReturn(),
        };
      } else if (!m.tater.done && !m.tater.bottleSpawned && p.distanceTo(this.world.spots.abcLot) < 3.5) {
        this.activePrompt = {
          label: 'MOD DUTY',
          action: () => this._openTaterModal(),
        };
      } else if (!m.tater.done && m.tater.bottleSpawned && p.distanceTo(this.world.spots.abcBottle) < 2.9) {
        this.activePrompt = {
          label: 'GRAB BOTTLE',
          action: () => this._grabGoldenBottle(),
        };
      } else if (!m.calves.done && p.distanceTo(this.world.spots.calfZone) < 3.0) {
        this.activePrompt = {
          label: `REP (${m.calves.reps}/10)`,
          action: () => this._doCalfRep(),
        };
      } else if (!m.mealprep.done && p.distanceTo(this.world.spots.kitchenZone) < 3.0) {
        this.activePrompt = {
          label: `PREP (${m.mealprep.count}/8)`,
          action: () => this._doMealPrep(),
        };
      } else if (!m.bachelor.done && p.distanceTo(this.world.spots.fal) < 3.2) {
        this.activePrompt = {
          label: 'TALK TO FAL',
          action: () => this._openBachelorModal(),
        };
      } else if (!m.rover.done && !m.rover.started && p.distanceTo(this.world.spots.roverStart) < 3.5) {
        this.activePrompt = {
          label: 'START WALK',
          action: () => this._startRoverWalk(),
        };
      } else if (p.distanceTo(this.world.spots.tyler) < 3.6) {
        this.activePrompt = {
          label: m.golf.done ? 'PLAY GOLF ⛳' : 'TALK TO TYLER',
          action: () => this._openTylerGolfModal(),
        };
      }
    }
  }

  _updateRoverDogs(dt, elapsed, camry = null) {
    if (this.roverCalmTimer > 0) this.roverCalmTimer -= dt;
    const p = this.player.position;
    const handPos = new THREE.Vector3(p.x, 1.15, p.z);
    let maxDist = 0;
    const colliders = this.world.colliders;
    const bounds = this.world.bounds;

    const dogBlocked = (x, z, r = 0.42) => {
      if (x < bounds.minX + 1 || x > bounds.maxX - 1 || z < bounds.minZ + 1 || z > bounds.maxZ - 1) {
        return true;
      }
      for (let k = 0; k < colliders.length; k++) {
        const c = colliders[k];
        if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
          return true;
        }
      }
      return false;
    };

    for (let i = 0; i < this.dogs.length; i++) {
      const dog = this.dogs[i];
      dog.pullTimer -= dt;
      dog.barkTimer -= dt;

      if (dog.pullTimer <= 0) {
        dog.pullAngle = Math.random() * Math.PI * 2;
        dog.pullTimer = 1.1 + Math.random() * 1.9;
      }

      if (dog.barkTimer <= 0) {
        dog.barkTimer = 3.2 + Math.random() * 4.0;
        sound.playDogBark(dog.pitch);
      }

      let vx = 0;
      let vz = 0;
      const toPlayerX = p.x - dog.mesh.position.x;
      const toPlayerZ = p.z - dog.mesh.position.z;
      const dist = Math.hypot(toPlayerX, toPlayerZ) || 0.001;

      if (this.roverCalmTimer > 0) {
        const desiredX = p.x + Math.cos(i * 1.57) * 1.8;
        const desiredZ = p.z + Math.sin(i * 1.57) * 1.8;
        vx = (desiredX - dog.mesh.position.x) * 4.2;
        vz = (desiredZ - dog.mesh.position.z) * 4.2;
      } else {
        const chaosSpeed = 5.4;
        vx = Math.cos(dog.pullAngle) * chaosSpeed;
        vz = Math.sin(dog.pullAngle) * chaosSpeed;

        if (dist > 3.2) {
          const pullBack = (dist - 3.2) * 3.8;
          vx += (toPlayerX / dist) * pullBack;
          vz += (toPlayerZ / dist) * pullBack;

          if (this.player.state === 'foot') {
            this.player.externalForce.x -= (toPlayerX / dist) * 1.35 * dt * 12;
            this.player.externalForce.z -= (toPlayerZ / dist) * 1.35 * dt * 12;
          }
        }
      }

      // Axis-separated static world collision (pond, buildings, trees, parked cars!)
      const nextX = dog.mesh.position.x + vx * dt;
      const nextZ = dog.mesh.position.z + vz * dt;
      if (!dogBlocked(nextX, dog.mesh.position.z)) {
        dog.mesh.position.x = nextX;
      } else {
        dog.pullAngle = Math.PI - dog.pullAngle;
      }
      if (!dogBlocked(dog.mesh.position.x, nextZ)) {
        dog.mesh.position.z = nextZ;
      } else {
        dog.pullAngle = -dog.pullAngle;
      }

      // Solid separation from James so dogs don't clip through his legs
      const pdx = dog.mesh.position.x - p.x;
      const pdz = dog.mesh.position.z - p.z;
      const pDist = Math.hypot(pdx, pdz) || 0.001;
      const minPlayerDist = 0.95;
      if (pDist < minPlayerDist) {
        dog.mesh.position.x = p.x + (pdx / pDist) * minPlayerDist;
        dog.mesh.position.z = p.z + (pdz / pDist) * minPlayerDist;
      }

      // Solid separation from NPCs
      for (const npc of this.world.npcs) {
        const ndx = dog.mesh.position.x - npc.group.position.x;
        const ndz = dog.mesh.position.z - npc.group.position.z;
        const nDist = Math.hypot(ndx, ndz) || 0.001;
        const minNpc = 0.92;
        if (nDist < minNpc) {
          dog.mesh.position.x = npc.group.position.x + (ndx / nDist) * minNpc;
          dog.mesh.position.z = npc.group.position.z + (ndz / nDist) * minNpc;
        }
      }

      // Solid separation from the parked Black Camry
      if (camry) {
        const cdx = dog.mesh.position.x - camry.position.x;
        const cdz = dog.mesh.position.z - camry.position.z;
        const cDist = Math.hypot(cdx, cdz) || 0.001;
        const minCar = 2.4;
        if (cDist < minCar) {
          dog.mesh.position.x = camry.position.x + (cdx / cDist) * minCar;
          dog.mesh.position.z = camry.position.z + (cdz / cDist) * minCar;
        }
      }

      // Hard leash clamp so dogs never vanish off-screen
      const newDx = dog.mesh.position.x - p.x;
      const newDz = dog.mesh.position.z - p.z;
      const newDist = Math.hypot(newDx, newDz);
      if (newDist > 5.4) {
        dog.mesh.position.x = p.x + (newDx / newDist) * 5.4;
        dog.mesh.position.z = p.z + (newDz / newDist) * 5.4;
      }
      maxDist = Math.max(maxDist, newDist);

      if (Math.hypot(vx, vz) > 0.3) {
        dog.mesh.rotation.y = Math.atan2(vx, vz);
      }
      dog.mesh.position.y = Math.abs(Math.sin(elapsed * 14 + i * 2)) * 0.14;
      dog.tail.rotation.z = Math.sin(elapsed * 20 + i) * 0.55;
    }

    // Dog-vs-Dog physical separation so the 4 dogs bounce off each other instead of overlapping!
    for (let i = 0; i < this.dogs.length; i++) {
      for (let j = i + 1; j < this.dogs.length; j++) {
        const a = this.dogs[i].mesh.position;
        const b = this.dogs[j].mesh.position;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz) || 0.001;
        const minSep = 0.85;
        if (d < minSep) {
          const push = (minSep - d) * 0.5;
          a.x -= (dx / d) * push;
          a.z -= (dz / d) * push;
          b.x += (dx / d) * push;
          b.z += (dz / d) * push;
        }
      }
    }

    // Update 3D leash geometry after final resolved dog positions
    for (let i = 0; i < this.dogs.length; i++) {
      const dog = this.dogs[i];
      const newDist = Math.hypot(dog.mesh.position.x - p.x, dog.mesh.position.z - p.z);
      const collarPos = new THREE.Vector3(
        dog.mesh.position.x,
        dog.mesh.position.y + 0.52,
        dog.mesh.position.z
      );
      const posAttr = dog.leashGeo.attributes.position;
      posAttr.setXYZ(0, handPos.x, handPos.y, handPos.z);
      posAttr.setXYZ(1, collarPos.x, collarPos.y, collarPos.z);
      posAttr.needsUpdate = true;
      dog.leashMat.color.setHex(newDist > 4.2 ? 0xef4444 : newDist > 3.2 ? 0xf97316 : 0xfef08a);
    }

    // Track scatter chaos (if high, nudge player to YELL)
    if (maxDist > 4.2 && this.roverCalmTimer <= 0) {
      this.roverScatter = Math.min(100, this.roverScatter + dt * 16);
      if (this.roverScatter >= 100) {
        this.roverScatter = 55;
        sound.playDogBark(1.2);
        this.cb.onPortrait('tired', 2.5);
        this.cb.onToast('Dogs scattering! Tap YELL to herd the pack!', '#f87171');
      }
    } else {
      this.roverScatter = Math.max(0, this.roverScatter - dt * 22);
    }

    // Check active trail checkpoint!
    const m = this.missions.rover;
    const cpPos = this.world.spots.roverCheckpoints[m.checkpoint];
    if (cpPos && p.distanceTo(cpPos) < 4.2) {
      m.checkpoint++;
      sound.playPop(780 + m.checkpoint * 90);
      if (m.checkpoint < m.totalCheckpoints) {
        this.cb.onToast(`Lake Accotink Checkpoint ${m.checkpoint}/4! Keep the pack together (tap YELL to herd)!`, '#38bdf8');
        this._syncRingVisibility();
        this.cb.onHUDUpdate();
      } else {
        m.done = true;
        this._clearRoverDogs();
        this._addCash(120);
        sound.playMissionComplete();
        this.cb.onPortrait('victory', 4.5);
        this.cb.onLoudTalker('FIVE STAR ROVER WALKER!!');
        this.cb.onToast('Rover 4-Dog Walk Complete! +$120 (Miraculously no dogs lost!)', '#4ade80');
        this._checkAllComplete();
      }
    }
  }

  reset() {
    this._clearRoverDogs();
    if (this.bourbonBottle) {
      this.scene.remove(this.bourbonBottle);
      this.bourbonBottle = null;
    }
    for (const item of this.tupperwareStack) {
      this.scene.remove(item.mesh);
    }
    this.tupperwareStack = [];
    document.getElementById('modal-root').innerHTML = '';

    this.cash = 0;
    this.costcoProfit = 0;
    this.bachelorChoice = null;
    this.rejectedMexicoCity = false;
    this.golfBestScore = null;
    this.beatTylerAtGolf = false;
    this.modalOpen = false;
    this.allCompleteTriggered = false;
    this.roverScatter = 0;
    this.roverCalmTimer = 0;

    this._initState();
    this._syncRingVisibility();
    this.cb.onHUDUpdate();
  }
}
