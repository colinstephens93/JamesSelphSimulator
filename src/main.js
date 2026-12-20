import * as THREE from 'three';
import { PhysicsWorld } from './physics.js';
import { SpringfieldWorld } from './world.js';
import { Player } from './player.js';
import { Camry } from './car.js';
import { GolfCart } from './golfcart.js';
import { MissionManager } from './missions.js';
import { InputController } from './controls.js';
import { sound } from './audio.js';
import { assets, createDaylightEnvironment } from './assets.js';
import { GolfSimulator } from './golf.js';

// === LocalStorage Persistence (Personal Best & Camera Preference) ===
const STORAGE_KEY = 'james_selph_sim_stats_v1';
function loadSavedStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { bestTime: null, bestRank: null, runsCompleted: 0, camMode: 'chase' };
}
function saveStats(stats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {}
}
const savedStats = loadSavedStats();

// === Crisp SVG Reaction Portrait Fallbacks (automatically overridden if /portraits/{state}.jpg exists!) ===
function buildFallbackSVG(state) {
  const configs = {
    idle: {
      bg: '#1e3a8a',
      browL: 'M18 27 L29 27',
      browR: 'M35 27 L46 27',
      mouth: 'M25 46 Q32 50 39 46',
      extra: '',
    },
    scheming: {
      bg: '#7c2d12',
      browL: 'M18 28 L29 25',
      browR: 'M35 23 L46 27',
      mouth: 'M24 46 Q33 52 42 43',
      extra: '<text x="48" y="20" font-size="13">💰</text>',
    },
    tired: {
      bg: '#334155',
      browL: 'M18 25 L29 28',
      browR: 'M35 28 L46 25',
      mouth: 'M25 49 Q32 45 39 49',
      extra: '<path d="M47 22 Q51 28 47 32 Q43 28 47 22 Z" fill="#38bdf8"/>',
    },
    victory: {
      bg: '#14532d',
      browL: 'M18 25 L29 24',
      browR: 'M35 24 L46 25',
      mouth: 'M22 44 Q32 55 42 44 Z',
      extra:
        '<rect x="17" y="29" width="13" height="7" rx="2" fill="#0f172a"/><rect x="34" y="29" width="13" height="7" rx="2" fill="#0f172a"/><line x1="30" y1="32" x2="34" y2="32" stroke="#0f172a" stroke-width="2"/>',
    },
  };
  const c = configs[state] || configs.idle;
  const mouthFill = state === 'victory' ? '#ffffff' : 'none';

  return `
    <svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
      <rect width="64" height="64" fill="${c.bg}"/>
      <path d="M6 64 Q12 51 32 51 Q52 51 58 64 Z" fill="#881337"/>
      <rect x="26" y="45" width="12" height="10" fill="#e5b189"/>
      <rect x="16" y="16" width="32" height="34" rx="10" fill="#f1c29b"/>
      <path d="M15 24 Q16 10 32 10 Q48 10 49 24 Q42 18 32 19 Q22 18 15 24 Z" fill="#231b16"/>
      <path d="M16 35 Q16 52 32 53 Q48 52 48 35 L45 38 Q44 45 32 45 Q20 45 19 38 Z" fill="#1f1713"/>
      <circle cx="24" cy="33" r="2.3" fill="#111827"/>
      <circle cx="40" cy="33" r="2.3" fill="#111827"/>
      <path d="${c.browL}" stroke="#1f1713" stroke-width="2.5" stroke-linecap="round"/>
      <path d="${c.browR}" stroke="#1f1713" stroke-width="2.5" stroke-linecap="round"/>
      <path d="${c.mouth}" stroke="#ffffff" stroke-width="2.2" fill="${mouthFill}" stroke-linecap="round"/>
      ${c.extra}
    </svg>
  `;
}

class PortraitManager {
  constructor() {
    this.container = document.getElementById('portrait-content');
    this.badge = document.getElementById('portrait-badge');
    this.customPhotos = {};
    this.currentState = null;
    this.revertTimer = 0;

    ['idle', 'scheming', 'tired', 'victory'].forEach((state) => {
      const img = new Image();
      img.onload = () => {
        this.customPhotos[state] = `./portraits/${state}.jpg`;
        if (this.currentState === state) this._render(state);
      };
      img.src = `./portraits/${state}.jpg`;
    });

    this.setState('idle', 0);
  }

  setState(state, duration = 0) {
    this.revertTimer = duration;
    if (this.currentState !== state) {
      this.currentState = state;
      this._render(state);
    }
  }

  _render(state) {
    this.badge.textContent = state.toUpperCase();
    if (this.customPhotos[state]) {
      this.container.innerHTML = `<img src="${this.customPhotos[state]}" alt="James ${state}"/>`;
    } else {
      this.container.innerHTML = buildFallbackSVG(state);
    }
  }

  update(dt) {
    if (this.revertTimer > 0 && this.revertTimer < 900) {
      this.revertTimer -= dt;
      if (this.revertTimer <= 0 && this.currentState !== 'idle') {
        this.setState('idle', 0);
      }
    }
  }
}

// === Toast Manager ===
const toastContainer = document.getElementById('toast-container');
function showToast(text, accentColor = '#facc15') {
  const el = document.createElement('div');
  el.className = 'toast-msg';
  el.style.borderLeftColor = accentColor;
  el.textContent = text;
  toastContainer.appendChild(el);
  while (toastContainer.children.length > 2) {
    toastContainer.removeChild(toastContainer.firstChild);
  }
  setTimeout(() => {
    if (el.parentNode) el.parentNode.removeChild(el);
  }, 3400);
}

// === High-Poly PBR Simulator Three.js Setup (PCFSoft Shadows + IBL Reflections) ===
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const envMap = createDaylightEnvironment(renderer);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0xc7e6fb, 95, 225);
scene.environment = envMap;

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.35, 310);

// Realistic Virginia Daylight Rig with Crisp Following PCF Soft Shadows
const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x3b6e26, 0.82);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff9e6, 2.15);
sunLight.position.set(54, 86, 44);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 12;
sunLight.shadow.camera.far = 220;
const shadowExtent = 58;
sunLight.shadow.camera.left = -shadowExtent;
sunLight.shadow.camera.right = shadowExtent;
sunLight.shadow.camera.top = shadowExtent;
sunLight.shadow.camera.bottom = -shadowExtent;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.025;
scene.add(sunLight);
scene.add(sunLight.target);

// Cool sky back-rim fill light for lifelike character & vehicle silhouette separation!
const rimLight = new THREE.DirectionalLight(0xc7e6ff, 0.52);
rimLight.position.set(-48, 34, -42);
scene.add(rimLight);

// === HUD DOM References ===
const titleScreen = document.getElementById('title-screen');
const btnStartGame = document.getElementById('btn-start-game');
const titlePbBadge = document.getElementById('title-pb-badge');
const hudRoot = document.getElementById('hud');
const hudCash = document.getElementById('hud-cash');
const hudTimer = document.getElementById('hud-timer');
const checklistCard = document.getElementById('checklist-card');
const checklistItems = document.getElementById('checklist-items');
const checklistPillLabel = document.getElementById('checklist-pill-label');
const checklistChevron = document.getElementById('checklist-chevron');
const zoneLabel = document.getElementById('zone-label');
const roverBarWrap = document.getElementById('rover-bar-wrap');
const roverBarFill = document.getElementById('rover-bar-fill');
const speedoPill = document.getElementById('speedo-pill');
const speedoMph = document.getElementById('speedo-mph');
const speedoTag = document.getElementById('speedo-tag');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

if (savedStats.bestTime !== null) {
  titlePbBadge.style.display = 'inline-block';
  titlePbBadge.textContent = `🏆 Personal Best: ${formatTime(savedStats.bestTime)} (Rank ${savedStats.bestRank || 'A'})`;
}

// Show loading state on Start Button while Blender GLB assets stream in (~150ms)
btnStartGame.disabled = true;
btnStartGame.textContent = 'LOADING 3D MODELS...';

async function bootstrapSimulator() {
  await assets.preloadAll(renderer);

  btnStartGame.disabled = false;
  btnStartGame.textContent = 'START GAME ▶';

  let camShake = 0;
  function addShake(amount) {
    camShake = Math.min(0.55, Math.max(camShake, amount));
  }

  const physics = new PhysicsWorld();
  const world = new SpringfieldWorld(scene, physics);
  const player = new Player(scene);
  const camry = new Camry(scene, physics, (impact) => {
    addShake(Math.min(0.42, 0.14 + impact * 0.032));
  });

  // 3 Fully Driveable High-Poly Electric Golf Carts (2 at Springfield Golf Club + 1 loaner near Home Base!)
  const onCartBump = (impact) => addShake(Math.min(0.32, 0.1 + impact * 0.025));
  const golfCarts = [
    new GolfCart(scene, physics, 73.5, 11.5, -Math.PI * 0.42, onCartBump),
    new GolfCart(scene, physics, 73.5, 15.8, -Math.PI * 0.52, onCartBump),
    new GolfCart(scene, physics, -3.8, 45.2, Math.PI, onCartBump),
  ];
  const vehicles = [camry, ...golfCarts];
  let activeVehicle = null;

  function findNearestVehicle(maxDist = 4.8) {
    let best = null;
    let bestD = maxDist;
    for (const v of vehicles) {
      const d = player.position.distanceTo(v.position);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  const portrait = new PortraitManager();

  // 3D golden ground compass arrow
  const navArrow = new THREE.Group();
  const arrowCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 1.08, 12),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.4, emissive: 0xb45309, emissiveIntensity: 0.4 })
  );
  arrowCone.rotation.x = Math.PI / 2;
  arrowCone.position.set(0, 0.48, 2.55);
  navArrow.add(arrowCone);
  scene.add(navArrow);

  // Tall semi-transparent vertical sky beacon beam
  const waypointBeacon = new THREE.Group();
  const beaconOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 1.85, 38, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beaconOuter.position.y = 19;
  const beaconCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.42, 38, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  beaconCore.position.y = 19;
  waypointBeacon.add(beaconOuter, beaconCore);
  waypointBeacon.visible = false;
  scene.add(waypointBeacon);

  let onTitleScreen = true;
  let runSeconds = 0;
  let timerRunning = false;
  let trackedMissionId = null;

  function triggerLoudTalker(customLine = null, withHorn = false) {
    if (withHorn) {
      if (activeVehicle && activeVehicle.vehicleType === 'cart') {
        sound.playCartHorn();
      } else {
        sound.playCarHorn();
      }
    }
    sound.playLoudTalker();
    const origin =
      player.state === 'driving' && activeVehicle
        ? new THREE.Vector3(activeVehicle.position.x, activeVehicle.position.y + 1.8, activeVehicle.position.z)
        : null;
    const burstPos = player.triggerLoudTalker(customLine, origin);
    world.onLoudTalker(burstPos, camry);
    for (const gc of golfCarts) {
      if (!gc.isOccupied && gc.position.distanceTo(burstPos) < 24) gc.flashAlarm();
    }
    physics.applyRadialShockwave(burstPos, 18, 36);
    addShake(0.36);
  }

  // Camera state
  let camMode = savedStats.camMode || 'chase';
  let orbitYaw = 0;
  let smoothCarCamYaw = Math.PI;

  function toggleCameraMode() {
    camMode = camMode === 'chase' ? 'iso' : 'chase';
    savedStats.camMode = camMode;
    saveStats(savedStats);
    if (camMode === 'iso') orbitYaw = 0;
    sound.playPop(camMode === 'chase' ? 760 : 580);
    showToast(
      camMode === 'chase' ? '📷 Dynamic Chase Camera (Drag to Orbit)' : '📷 Classic Isometric Camera',
      '#38bdf8'
    );
  }
  document.getElementById('btn-cam').addEventListener('click', toggleCameraMode);

  // === Realistic 3D Golf Simulator Sub-Engine ===
  let golfSim = null;

  const missions = new MissionManager(scene, world, player, {
    onToast: showToast,
    onPortrait: (state, dur) => portrait.setState(state, dur),
    onHUDUpdate: updateHUD,
    onLoudTalker: (line) => triggerLoudTalker(line, false),
    onShake: (amt) => addShake(amt),
    onModalOpen: () => {
      sound.setEngineRunning(false);
      sound.setCartRunning(false);
    },
    onModalClose: () => {},
    onStartGolf: () => {
      sound.setEngineRunning(false);
      sound.setCartRunning(false);
      hudRoot.classList.add('hud-hidden');
      golfSim.start();
    },
    onAllComplete: () => {
      timerRunning = false;
      showReportCard();
    },
  });

  golfSim = new GolfSimulator(renderer, envMap, {
    onToast: showToast,
    onExit: (result) => {
      hudRoot.classList.remove('hud-hidden');
      checkOrientationAndResize();
      missions.completeGolfRound(result);
    },
  });

  function setChecklistCollapsed(collapsed) {
    checklistCard.classList.toggle('collapsed', collapsed);
    checklistChevron.textContent = collapsed ? '▼' : '▲';
  }

  function toggleChecklist() {
    const willCollapse = !checklistCard.classList.contains('collapsed');
    setChecklistCollapsed(willCollapse);
  }

  const isMobileViewport =
    window.innerWidth <= 960 ||
    window.innerHeight <= 520 ||
    window.matchMedia('(pointer: coarse)').matches;
  setChecklistCollapsed(isMobileViewport);

  function updateHUD() {
    const doneCount = missions.getCompletedCount();
    hudCash.textContent = `$${missions.cash}`;
    checklistPillLabel.textContent = `MISSIONS ${doneCount}/7`;

    const items = missions.getChecklistData();
    if (trackedMissionId) {
      const found = items.find((i) => i.id === trackedMissionId);
      if (!found || found.done) trackedMissionId = null;
    }

    checklistItems.innerHTML = items
      .map((item) => {
        const isTracked = !item.done && trackedMissionId === item.id;
        const icon = item.done ? '✅' : isTracked ? '🎯' : '▫️';
        return `
        <li class="checklist-item ${item.done ? 'done' : ''} ${isTracked ? 'tracked' : ''}" data-mission-id="${item.id}">
          <span>${icon} ${item.title}</span>
          <span class="checklist-pill">${item.progress}</span>
        </li>
      `;
      })
      .join('');
  }

  checklistItems.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-mission-id]');
    if (!li || li.classList.contains('done')) return;
    const id = li.dataset.missionId;
    sound.unlock();
    sound.playPop(780);
    if (trackedMissionId === id) {
      trackedMissionId = null;
      showToast('Waypoint auto-tracking nearest mission', '#94a3b8');
    } else {
      trackedMissionId = id;
      const target = missions.getActiveTargets().find((t) => t.id === id);
      showToast(`🎯 Tracking: ${target ? target.title : id} — follow the sky beam!`, '#facc15');
      if (window.innerWidth <= 960 || window.innerHeight <= 520) {
        setChecklistCollapsed(true);
      }
    }
    updateHUD();
  });

  document.getElementById('checklist-toggle').addEventListener('click', toggleChecklist);

  function startGameFromTitle() {
    if (!onTitleScreen) return;
    sound.unlock();
    sound.playPop(740);
    onTitleScreen = false;
    timerRunning = true;

    titleScreen.classList.add('fade-out');
    hudRoot.classList.remove('hud-hidden');
    setTimeout(() => {
      titleScreen.style.display = 'none';
    }, 460);

    camera.position.set(player.position.x - 3.5, player.position.y + 8.5, player.position.z + 9.2);
    checkOrientationAndResize();
    showToast('Head east to Springfield Golf Club to meet Tyler Durkee, or hop in your Camry!', '#4ade80');
  }

  btnStartGame.addEventListener('click', startGameFromTitle);

  const btnMute = document.getElementById('btn-mute');
  btnMute.addEventListener('click', () => {
    sound.unlock();
    const muted = sound.toggleMute();
    btnMute.textContent = muted ? '🔇' : '🔊';
  });

  const unlockOnce = () => {
    sound.unlock();
    window.removeEventListener('touchstart', unlockOnce);
    window.removeEventListener('mousedown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('touchstart', unlockOnce, { passive: true });
  window.addEventListener('mousedown', unlockOnce);
  window.addEventListener('keydown', unlockOnce);

  // === Input Controller (Disabled cleanly while inside 3D Golf Simulator!) ===
  const controls = new InputController({
    onPrimaryTap: (silentIfEmpty = false) => {
      if (onTitleScreen || golfSim.active) return false;
      sound.unlock();
      const acted = missions.triggerPrimaryAction();
      if (!acted && !silentIfEmpty && player.state === 'foot') {
        showToast('Step into a glowing ring to interact!', '#94a3b8');
      }
      return acted;
    },
    onJump: () => {
      if (onTitleScreen || golfSim.active || missions.modalOpen) return;
      sound.unlock();
      if (player.jump()) {
        sound.playPop(440);
      }
    },
    onCameraToggle: () => {
      if (!onTitleScreen && !golfSim.active) toggleCameraMode();
    },
    onCameraOrbit: (deltaYaw) => {
      if (onTitleScreen || golfSim.active || missions.modalOpen) return;
      if (camMode === 'chase' && player.state === 'foot') {
        orbitYaw += deltaYaw;
      }
    },
    onDriveToggle: () => {
      if (onTitleScreen || golfSim.active || missions.modalOpen) return;
      sound.unlock();

      if (player.state === 'driving' && activeVehicle) {
        const veh = activeVehicle;
        const exitPos = veh.getExitPosition(world.colliders, world.bounds);
        player.position.copy(exitPos);
        player.yaw = veh.yaw;
        orbitYaw = veh.yaw + Math.PI;
        player.setDriving(false);
        veh.setOccupied(false);
        activeVehicle = null;
        sound.playCarEnterExit(false);
        showToast(`Hopped out of the ${veh.displayName}`, '#cbd5e1');
      } else {
        const nearestVeh = findNearestVehicle(4.8);
        if (!nearestVeh) return;
        if (missions.roverActive) {
          sound.playReject();
          showToast('Can\'t cram 4 Rover dogs in right now! Finish the Lake loop on foot!', '#fbbf24');
          return;
        }
        if (player.carryType) {
          sound.playReject();
          showToast('Return your Costco haul 15 feet away first!', '#fbbf24');
          return;
        }
        activeVehicle = nearestVeh;
        player.setDriving(true);
        nearestVeh.setOccupied(true);
        smoothCarCamYaw = nearestVeh.yaw;
        sound.playCarEnterExit(true);
        showToast(
          nearestVeh.vehicleType === 'cart'
            ? '⛳ Springfield Golf Cart — Electric turf cruise! Press E to honk!'
            : 'Black Toyota Camry — Push joystick in any direction to drive!',
          nearestVeh.vehicleType === 'cart' ? '#4ade80' : '#38bdf8'
        );
      }
    },
    onYell: () => {
      if (onTitleScreen || golfSim.active || missions.modalOpen) return;
      sound.unlock();
      triggerLoudTalker(null, false);
      missions.onPlayerYell();
    },
    onHonkYell: () => {
      if (onTitleScreen || golfSim.active || missions.modalOpen) return;
      sound.unlock();
      triggerLoudTalker('MOVE IT!!', true);
    },
    onChecklistToggle: () => {
      if (!onTitleScreen && !golfSim.active) toggleChecklist();
    },
  });

  // === Orientation Guard ===
  const rotateOverlay = document.getElementById('rotate-overlay');
  let dismissedPortrait = false;
  document.getElementById('btn-dismiss-rotate').addEventListener('click', () => {
    dismissedPortrait = true;
    rotateOverlay.classList.remove('show');
  });

  function checkOrientationAndResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (golfSim) golfSim.onResize();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);

    const isPortrait = h > w * 1.05;
    if (!onTitleScreen && isPortrait && !dismissedPortrait) {
      rotateOverlay.classList.add('show');
    } else {
      rotateOverlay.classList.remove('show');
      if (!isPortrait) dismissedPortrait = false;
    }
  }

  window.addEventListener('resize', checkOrientationAndResize);
  window.addEventListener('orientationchange', () => setTimeout(checkOrientationAndResize, 120));
  checkOrientationAndResize();

  // === Mini-Map Drawing (Expanded for East Springfield Golf Club!) ===
  function drawMinimap(activePos, activeYaw, targets) {
    const ctx = minimapCtx;
    const W = minimapCanvas.width;
    const H = minimapCanvas.height;

    const toX = (wx) => ((wx + 74) / 174) * W;
    const toY = (wz) => ((wz + 74) / 148) * H;

    ctx.fillStyle = '#365314';
    ctx.fillRect(0, 0, W, H);

    // Golf Club fairway highlight on east side
    ctx.fillStyle = '#15803d';
    ctx.fillRect(toX(60), toY(-24), toX(96) - toX(60), toY(24) - toY(-24));

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4.5;
    ctx.strokeRect(toX(-54), toY(-38), toX(54) - toX(-54), toY(38) - toY(-38));

    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.ellipse(toX(0), toY(0), 10, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const lm of world.landmarks) {
      ctx.fillStyle = lm.color;
      ctx.fillRect(toX(lm.x) - 3, toY(lm.z) - 3, 6, 6);
    }

    const pulse = 2.8 + Math.sin(performance.now() * 0.008) * 1.2;
    for (const t of targets) {
      const isTracked = trackedMissionId === t.id;
      ctx.fillStyle = isTracked ? '#ffffff' : '#facc15';
      ctx.beginPath();
      ctx.arc(toX(t.pos.x), toY(t.pos.z), isTracked ? pulse + 1.4 : pulse, 0, Math.PI * 2);
      ctx.fill();
      if (isTracked) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.fillRect(toX(camry.position.x) - 2.8, toY(camry.position.z) - 2.8, 5.6, 5.6);
    ctx.strokeRect(toX(camry.position.x) - 2.8, toY(camry.position.z) - 2.8, 5.6, 5.6);

    // Driveable Golf Cart markers on mini-map
    for (const gc of golfCarts) {
      ctx.fillStyle = '#10b981';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.0;
      ctx.fillRect(toX(gc.position.x) - 2.2, toY(gc.position.z) - 2.2, 4.4, 4.4);
      ctx.strokeRect(toX(gc.position.x) - 2.2, toY(gc.position.z) - 2.2, 4.4, 4.4);
    }

    const px = toX(activePos.x);
    const py = toY(activePos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-activeYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.5, 4);
    ctx.lineTo(-3.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // === End-of-Run Group-Chat Report Card ===
  function showReportCard() {
    const rank = runSeconds < 195 ? 'S' : runSeconds < 300 ? 'A' : 'B';
    const isNewPB = savedStats.bestTime === null || runSeconds < savedStats.bestTime;
    savedStats.runsCompleted = (savedStats.runsCompleted || 0) + 1;
    if (isNewPB) {
      savedStats.bestTime = runSeconds;
      savedStats.bestRank = rank;
    }
    saveStats(savedStats);

    const calfPct = player.getCalfPercent();
    const titles = [
      'Supreme Tater Moderator of Springfield',
      'Kirkland Arbitrage Grandmaster',
      'Springfield Country Club Club Champion',
      'Loudest Camry Owner in Fairfax County',
    ];
    const satiricalTitle =
      missions.beatTylerAtGolf
        ? titles[2]
        : rank === 'S'
          ? titles[0]
          : titles[Math.floor(Math.random() * titles.length)];

    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card report-card">
          <div class="report-top">
            <div>
              <div class="report-kicker">💬 iMessage Group Chat • ${isNewPB ? '🏆 NEW PERSONAL BEST!' : `PB: ${formatTime(savedStats.bestTime)}`}</div>
              <div class="report-title">${satiricalTitle}</div>
            </div>
            <div class="report-rank">${rank}</div>
          </div>

          <div class="report-grid">
            <div class="report-stat">
              <div class="report-stat-label">Total Time</div>
              <div class="report-stat-val">⏱️ ${formatTime(runSeconds)}</div>
            </div>
            <div class="report-stat">
              <div class="report-stat-label">Final Calf Size</div>
              <div class="report-stat-val">🦵 ${calfPct}% (Certified Diamonds)</div>
            </div>
            <div class="report-stat">
              <div class="report-stat-label">Golf vs Tyler Durkee</div>
              <div class="report-stat-val">⛳ ${missions.golfBestScore ? `${missions.golfBestScore} Strokes` : 'Completed'} ${missions.beatTylerAtGolf ? '(WIN!)' : ''}</div>
            </div>
            <div class="report-stat">
              <div class="report-stat-label">Costco Arbitrage Profit</div>
              <div class="report-stat-val" style="color:#4ade80;">+$${missions.costcoProfit} Glitch Profit</div>
            </div>
            <div class="report-stat">
              <div class="report-stat-label">Bachelor Party Locked</div>
              <div class="report-stat-val">🎉 ${missions.bachelorChoice || 'Deep Creek, MD'}</div>
            </div>
            <div class="report-stat">
              <div class="report-stat-label">Total Cash Stacked</div>
              <div class="report-stat-val">💵 $${missions.cash}</div>
            </div>
          </div>

          <div class="report-footer">
            <div class="report-note">
              Tyler Durkee says: "Rematch on the back nine whenever you're ready, James!"
            </div>
            <button id="btn-play-again" class="modal-btn btn-success" style="flex:0 0 auto; padding:10px 18px;">
              Play Again 🔄
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-play-again').addEventListener('click', () => {
      sound.playPop(720);
      resetGame();
    });
  }

  function resetGame() {
    physics.resetProps();
    player.reset();
    activeVehicle = null;
    for (const v of vehicles) v.reset();
    missions.reset();
    portrait.setState('idle', 0);
    orbitYaw = 0;
    smoothCarCamYaw = Math.PI;
    trackedMissionId = null;
    runSeconds = 0;
    timerRunning = true;
    updateHUD();
    showToast('Welcome back to Springfield, VA! Hop in the Black Camry or go play golf with Tyler Durkee!', '#facc15');
  }

  function updateZoneBanner(pos) {
    let closest = world.landmarks[0];
    let bestDist = Infinity;
    for (const lm of world.landmarks) {
      const d = Math.hypot(pos.x - lm.x, pos.z - lm.z);
      if (d < bestDist) {
        bestDist = d;
        closest = lm;
      }
    }
    zoneLabel.textContent = bestDist < 28 ? closest.name : 'SPRINGFIELD, VA';
  }

  updateHUD();

  // === Main 60 FPS Game Loop ===
  const clock = new THREE.Clock();
  const camTarget = new THREE.Vector3();
  const camDesired = new THREE.Vector3();
  let elapsed = 0;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    // If Realistic 3D Golf Simulator is active, run & render its dedicated scene!
    if (golfSim.active) {
      if (timerRunning) {
        runSeconds += dt;
        hudTimer.textContent = formatTime(runSeconds);
      }
      golfSim.update(dt);
      return;
    }

    if (onTitleScreen) {
      world.update(dt, elapsed);
      const orbitR = 62;
      camera.position.set(
        10 + Math.cos(elapsed * 0.16) * orbitR,
        28,
        Math.sin(elapsed * 0.16) * orbitR
      );
      camera.lookAt(10, 2, 0);
      renderer.render(scene, camera);
      return;
    }

    if (timerRunning && !missions.modalOpen) {
      runSeconds += dt;
      hudTimer.textContent = formatTime(runSeconds);
    }

    if (!missions.modalOpen) {
      const moveInput = controls.getMoveInput();
      if (player.state === 'foot') {
        const moveRefYaw = camMode === 'chase' ? orbitYaw : 0;
        player.update(
          dt,
          moveInput,
          world.colliders,
          world.bounds,
          moveRefYaw,
          physics,
          world.npcs,
          vehicles,
          world.ramps,
          world.walkableDecks
        );
        for (const v of vehicles) v.applyControls(dt, { x: 0, y: 0 }, 0);
        physics.step(dt);
        for (const v of vehicles) v.syncAfterPhysics(dt);
      } else if (activeVehicle) {
        const driveRefYaw = camMode === 'chase' ? smoothCarCamYaw + Math.PI : 0;
        for (const v of vehicles) {
          if (v === activeVehicle) {
            v.applyControls(dt, moveInput, driveRefYaw);
          } else {
            v.applyControls(dt, { x: 0, y: 0 }, 0);
          }
        }
        physics.step(dt);
        for (const v of vehicles) v.syncAfterPhysics(dt);
        player.position.copy(activeVehicle.position);
        player.update(dt, { x: 0, y: 0 }, world.colliders, world.bounds);
      }
    } else {
      physics.step(dt);
      for (const v of vehicles) v.syncAfterPhysics(dt);
      player.update(dt, { x: 0, y: 0 }, world.colliders, world.bounds);
    }

    const activePos = player.state === 'driving' && activeVehicle ? activeVehicle.position : player.position;
    const activeYaw = player.state === 'driving' && activeVehicle ? activeVehicle.yaw : player.yaw;

    world.update(dt, elapsed, activePos);
    missions.update(dt, elapsed, vehicles);
    portrait.update(dt);

    // Keep sun shadow frustum centered on active player/vehicle for razor-sharp shadows everywhere!
    sunLight.position.set(activePos.x + 42, 74, activePos.z + 34);
    sunLight.target.position.set(activePos.x, 0, activePos.z);
    sunLight.target.updateMatrixWorld();

    if (missions.roverActive) {
      roverBarWrap.style.display = 'flex';
      roverBarFill.style.width = `${Math.round(missions.roverScatter)}%`;
    } else {
      roverBarWrap.style.display = 'none';
    }

    if (player.state === 'driving' && activeVehicle && !missions.modalOpen) {
      speedoPill.style.display = 'flex';
      const mph = Math.round(Math.abs(activeVehicle.speed) * 2.237);
      speedoMph.textContent = mph;
      if (activeVehicle.airTime > 0.12) {
        speedoTag.textContent = '🚀 AIRTIME!';
        speedoTag.style.color = '#facc15';
      } else if (activeVehicle.isDrifting) {
        speedoTag.textContent = '💨 DRIFT!';
        speedoTag.style.color = '#38bdf8';
      } else if (activeVehicle.vehicleType === 'cart') {
        speedoTag.textContent = '⛳ CART';
        speedoTag.style.color = '#4ade80';
      } else {
        speedoTag.textContent = '';
      }
    } else {
      speedoPill.style.display = 'none';
    }

    const nearestVeh = player.state === 'foot' ? findNearestVehicle(4.8) : null;
    controls.updateButtonUI({
      isDriving: player.state === 'driving',
      nearCar: Boolean(nearestVeh),
      driveLabel: nearestVeh ? nearestVeh.driveButtonLabel : 'DRIVE 🚗',
      promptLabel: missions.activePrompt ? missions.activePrompt.label : null,
    });

    const targets = missions.getActiveTargets();
    if (targets.length > 0) {
      let activeTarget = trackedMissionId
        ? targets.find((t) => t.id === trackedMissionId)
        : null;

      if (!activeTarget) {
        let bestD = Infinity;
        for (const t of targets) {
          const d = activePos.distanceTo(t.pos);
          if (d < bestD) {
            bestD = d;
            activeTarget = t;
          }
        }
      }

      const distToTarget = activePos.distanceTo(activeTarget.pos);

      waypointBeacon.visible = true;
      waypointBeacon.position.set(activeTarget.pos.x, 0, activeTarget.pos.z);
      const beaconColor = new THREE.Color(trackedMissionId ? activeTarget.color : '#facc15');
      beaconOuter.material.color.copy(beaconColor);
      const pulse = 1 + Math.sin(elapsed * 4.2) * 0.14;
      beaconOuter.scale.set(pulse, 1, pulse);
      beaconOuter.material.opacity = trackedMissionId
        ? 0.24 + Math.sin(elapsed * 5) * 0.08
        : 0.14 + Math.sin(elapsed * 4) * 0.04;

      if (distToTarget > 3.5) {
        navArrow.visible = true;
        navArrow.position.set(activePos.x, 0.1, activePos.z);
        navArrow.rotation.y = Math.atan2(activeTarget.pos.x - activePos.x, activeTarget.pos.z - activePos.z);
        arrowCone.position.z = (player.state === 'driving' ? 3.5 : 2.2) + Math.sin(elapsed * 6) * 0.18;
      } else {
        navArrow.visible = false;
      }
    } else {
      navArrow.visible = false;
      waypointBeacon.visible = false;
    }

    const isDriving = player.state === 'driving' && Boolean(activeVehicle);
    if (camMode === 'chase') {
      if (isDriving) {
        const vehSpeed = activeVehicle.speed;
        const vehYaw = activeVehicle.yaw;
        if (Math.abs(vehSpeed) > 1.6) {
          let diff = vehYaw - smoothCarCamYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          smoothCarCamYaw += diff * Math.min(1, dt * 2.6);
        }

        const isCart = activeVehicle.vehicleType === 'cart';
        const distBack = (isCart ? 8.8 : 11.0) + Math.min(2.6, Math.abs(vehSpeed) * 0.08);
        const heightUp = (isCart ? 4.8 : 5.8) + Math.min(1.4, Math.abs(vehSpeed) * 0.04);
        camDesired.set(
          activePos.x - Math.sin(smoothCarCamYaw) * distBack,
          Math.max(2.5, activePos.y + heightUp),
          activePos.z - Math.cos(smoothCarCamYaw) * distBack
        );
        camTarget.set(
          activePos.x + Math.sin(smoothCarCamYaw) * 3.5,
          activePos.y + 1.35,
          activePos.z + Math.cos(smoothCarCamYaw) * 3.5
        );

        const targetFov = 52 + Math.min(10, Math.abs(vehSpeed) * 0.34);
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
        camera.updateProjectionMatrix();
      } else {
        const dist = 10.6;
        const heightUp = 7.4;
        camDesired.set(
          activePos.x + Math.sin(orbitYaw) * dist,
          activePos.y + heightUp,
          activePos.z + Math.cos(orbitYaw) * dist
        );
        camTarget.set(activePos.x, activePos.y + 1.5, activePos.z);

        if (Math.abs(camera.fov - 52) > 0.05) {
          camera.fov += (52 - camera.fov) * Math.min(1, dt * 6);
          camera.updateProjectionMatrix();
        }
      }
    } else {
      const offsetY = isDriving ? 15.0 : 10.5;
      const offsetZ = isDriving ? 17.0 : 12.2;
      camDesired.set(activePos.x, activePos.y + offsetY, activePos.z + offsetZ);
      camTarget.set(activePos.x, activePos.y + 1.2, activePos.z - 1.2);
      if (Math.abs(camera.fov - 52) > 0.05) {
        camera.fov += (52 - camera.fov) * Math.min(1, dt * 6);
        camera.updateProjectionMatrix();
      }
    }

    // Prevent camera from clipping behind the Home Base / Gym / Costco / ABC outer walls!
    if (camDesired.z > 54.5 && camDesired.x > -34 && camDesired.x < -5) {
      camDesired.z = 54.5;
      camDesired.y = Math.max(camDesired.y, 8.8);
    }
    if (camDesired.z > 64.5 && camDesired.x > 20 && camDesired.x < 46) {
      camDesired.z = 64.5;
      camDesired.y = Math.max(camDesired.y, 9.5);
    }

    camera.position.lerp(camDesired, Math.min(1, dt * (isDriving ? 8.0 : 6.8)));

    if (camShake > 0) {
      camShake = Math.max(0, camShake - dt * 1.4);
      camera.position.x += (Math.random() - 0.5) * camShake * 1.4;
      camera.position.y += (Math.random() - 0.5) * camShake * 1.1;
    }

    camera.lookAt(camTarget);

    updateZoneBanner(activePos);
    drawMinimap(activePos, activeYaw, targets);

    renderer.render(scene, camera);
  }

  // Expose debug helper on window for quick inspection/testing if needed
  window.__SIM__ = { world, player, camry, golfCarts, vehicles, missions, golfSim, startGameFromTitle };

  animate();
}

bootstrapSimulator();
