import * as THREE from 'three';
import { PhysicsWorld } from './physics.js';
import { SpringfieldWorld } from './world.js';
import { Player } from './player.js';
import { Camry } from './car.js';
import { MissionManager } from './missions.js';
import { InputController } from './controls.js';
import { sound } from './audio.js';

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
      <!-- Maroon athletic t-shirt shoulders -->
      <path d="M6 64 Q12 51 32 51 Q52 51 58 64 Z" fill="#881337"/>
      <!-- Neck -->
      <rect x="26" y="45" width="12" height="10" fill="#e5b189"/>
      <!-- Head -->
      <rect x="16" y="16" width="32" height="34" rx="10" fill="#f1c29b"/>
      <!-- Short dark hair -->
      <path d="M15 24 Q16 10 32 10 Q48 10 49 24 Q42 18 32 19 Q22 18 15 24 Z" fill="#231b16"/>
      <!-- Full trimmed dark beard -->
      <path d="M16 35 Q16 52 32 53 Q48 52 48 35 L45 38 Q44 45 32 45 Q20 45 19 38 Z" fill="#1f1713"/>
      <!-- Eyes -->
      <circle cx="24" cy="33" r="2.3" fill="#111827"/>
      <circle cx="40" cy="33" r="2.3" fill="#111827"/>
      <!-- Brows -->
      <path d="${c.browL}" stroke="#1f1713" stroke-width="2.5" stroke-linecap="round"/>
      <path d="${c.browR}" stroke="#1f1713" stroke-width="2.5" stroke-linecap="round"/>
      <!-- Mouth -->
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

    // Probe optional local custom portraits in /portraits/*.jpg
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

// === Core Three.js Setup (Locked 60 FPS iPhone Safari Friendly) ===
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7dd3fc); // Bright sunny Virginia sky
scene.fog = new THREE.Fog(0xbae6fd, 75, 175);

const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.5, 240);

// Lightweight bright daylight rig (no heavy dynamic shadow pass — crisp blob shadows instead!)
const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x4d7c0f, 1.0);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
sunLight.position.set(42, 72, 34);
scene.add(sunLight);

// === Build Cannon Physics, World, Entities & Mission Waypoint Arrow ===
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
const portrait = new PortraitManager();

// 3D golden ground compass arrow orbiting James/Camry toward active/tracked mission
const navArrow = new THREE.Group();
const arrowCone = new THREE.Mesh(
  new THREE.ConeGeometry(0.46, 1.08, 4),
  new THREE.MeshBasicMaterial({ color: 0xfacc15 })
);
arrowCone.rotation.x = Math.PI / 2;
arrowCone.position.set(0, 0.48, 2.55);
navArrow.add(arrowCone);
scene.add(navArrow);

// Tall semi-transparent vertical sky beacon beam illuminating the tracked mission landmark!
const waypointBeacon = new THREE.Group();
const beaconOuter = new THREE.Mesh(
  new THREE.CylinderGeometry(0.75, 1.85, 38, 14, 1, true),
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
  new THREE.CylinderGeometry(0.24, 0.42, 38, 10, 1, true),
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

// Title Screen & Timer State
let onTitleScreen = true;
let runSeconds = 0;
let timerRunning = false;
let trackedMissionId = null;

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function triggerLoudTalker(customLine = null, withHorn = false) {
  if (withHorn) sound.playCarHorn();
  sound.playLoudTalker();
  const origin = player.state === 'driving'
    ? new THREE.Vector3(camry.position.x, camry.position.y + 1.8, camry.position.z)
    : null;
  const burstPos = player.triggerLoudTalker(customLine, origin);
  world.onLoudTalker(burstPos, camry);
  physics.applyRadialShockwave(burstPos, 18, 36);
  addShake(0.36);
}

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

if (savedStats.bestTime !== null) {
  titlePbBadge.style.display = 'inline-block';
  titlePbBadge.textContent = `🏆 Personal Best: ${formatTime(savedStats.bestTime)} (Rank ${savedStats.bestRank || 'A'})`;
}

// Camera state ('chase' behind car + orbitable on foot | 'iso' classic fixed north)
let camMode = savedStats.camMode || 'chase';
let orbitYaw = 0; // 0 looks north (-Z), positive rotates counter-clockwise
let smoothCarCamYaw = Math.PI; // Matches Camry initial facing (north)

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

const missions = new MissionManager(scene, world, player, {
  onToast: showToast,
  onPortrait: (state, dur) => portrait.setState(state, dur),
  onHUDUpdate: updateHUD,
  onLoudTalker: (line) => triggerLoudTalker(line, false),
  onShake: (amt) => addShake(amt),
  onModalOpen: () => {
    sound.setEngineRunning(false);
  },
  onModalClose: () => {},
  onAllComplete: () => {
    timerRunning = false;
    showReportCard();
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

// Start MISSIONS collapsed into compact pill on mobile viewports so mini-map & street view stay clear!
const isMobileViewport =
  window.innerWidth <= 960 ||
  window.innerHeight <= 520 ||
  window.matchMedia('(pointer: coarse)').matches;
setChecklistCollapsed(isMobileViewport);

function updateHUD() {
  const doneCount = missions.getCompletedCount();
  hudCash.textContent = `$${missions.cash}`;
  checklistPillLabel.textContent = `MISSIONS ${doneCount}/6`;

  const items = missions.getChecklistData();
  // Clear tracked mission if it was just completed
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

// Tap any incomplete mission in the checklist to track it with arrow + vertical sky beacon!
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

// === Title Screen START GAME button (direct iOS Safari AudioContext unlock!) ===
function startGameFromTitle() {
  if (!onTitleScreen) return;
  sound.unlock(); // Directly inside user tap gesture for iPhone Safari Web Audio!
  sound.playPop(740);
  onTitleScreen = false;
  timerRunning = true;

  titleScreen.classList.add('fade-out');
  hudRoot.classList.remove('hud-hidden');
  setTimeout(() => {
    titleScreen.style.display = 'none';
  }, 460);

  // Snap camera smoothly near James on start
  camera.position.set(player.position.x, player.position.y + 10.5, player.position.z + 13.5);
  checkOrientationAndResize();
  showToast('Tap DRIVE near your Black Camry or tap MISSIONS to track a landmark!', '#facc15');
}

btnStartGame.addEventListener('click', startGameFromTitle);

// Audio mute toggle
const btnMute = document.getElementById('btn-mute');
btnMute.addEventListener('click', () => {
  sound.unlock();
  const muted = sound.toggleMute();
  btnMute.textContent = muted ? '🔇' : '🔊';
});

// Unlock Web Audio on very first touch/click/key anywhere (iOS Safari requirement)
const unlockOnce = () => {
  sound.unlock();
  window.removeEventListener('touchstart', unlockOnce);
  window.removeEventListener('mousedown', unlockOnce);
  window.removeEventListener('keydown', unlockOnce);
};
window.addEventListener('touchstart', unlockOnce, { passive: true });
window.addEventListener('mousedown', unlockOnce);
window.addEventListener('keydown', unlockOnce);

// === Input Controller ===
const controls = new InputController({
  onPrimaryTap: (silentIfEmpty = false) => {
    if (onTitleScreen) return false;
    sound.unlock();
    const acted = missions.triggerPrimaryAction();
    if (!acted && !silentIfEmpty && player.state === 'foot') {
      showToast('Step into a glowing yellow ring to interact!', '#94a3b8');
    }
    return acted;
  },
  onJump: () => {
    if (onTitleScreen) return;
    sound.unlock();
    if (missions.modalOpen) return;
    if (player.jump()) {
      sound.playPop(440);
    }
  },
  onCameraToggle: () => {
    if (!onTitleScreen) toggleCameraMode();
  },
  onCameraOrbit: (deltaYaw) => {
    if (onTitleScreen || missions.modalOpen) return;
    if (camMode === 'chase' && player.state === 'foot') {
      orbitYaw += deltaYaw;
    }
  },
  onDriveToggle: () => {
    if (onTitleScreen) return;
    sound.unlock();
    if (missions.modalOpen) return;

    if (player.state === 'driving') {
      const exitPos = camry.getExitPosition(world.colliders, world.bounds);
      player.position.copy(exitPos);
      player.yaw = camry.yaw;
      orbitYaw = camry.yaw + Math.PI;
      player.setDriving(false);
      camry.setOccupied(false);
      sound.playCarEnterExit(false);
      showToast('Hopped out of the Black Camry', '#cbd5e1');
    } else if (player.position.distanceTo(camry.position) < 4.8) {
      if (missions.roverActive) {
        sound.playReject();
        showToast('Can\'t cram 4 Rover dogs into the Camry! Finish the Lake loop on foot!', '#fbbf24');
        return;
      }
      if (player.carryType) {
        sound.playReject();
        showToast('Return your Costco haul 15 feet away first!', '#fbbf24');
        return;
      }
      player.setDriving(true);
      camry.setOccupied(true);
      smoothCarCamYaw = camry.yaw;
      sound.playCarEnterExit(true);
      showToast('Black Toyota Camry — Push joystick in any direction to drive!', '#38bdf8');
    }
  },
  onYell: () => {
    if (onTitleScreen || missions.modalOpen) return;
    sound.unlock();
    triggerLoudTalker(null, false);
    missions.onPlayerYell();
  },
  onHonkYell: () => {
    if (onTitleScreen || missions.modalOpen) return;
    sound.unlock();
    triggerLoudTalker('MOVE IT!!', true);
  },
  onChecklistToggle: () => {
    if (!onTitleScreen) toggleChecklist();
  },
});

// === Orientation Guard (Non-intrusive, stays hidden while Title Screen is open) ===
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

// === Mini-Map Drawing (Lightweight 2D Canvas) ===
function drawMinimap(activePos, activeYaw, targets) {
  const ctx = minimapCtx;
  const W = minimapCanvas.width;
  const H = minimapCanvas.height;

  // Map world X (-74..74) and Z (-74..74) to canvas
  const toX = (wx) => ((wx + 74) / 148) * W;
  const toY = (wz) => ((wz + 74) / 148) * H;

  // Background grass
  ctx.fillStyle = '#365314';
  ctx.fillRect(0, 0, W, H);

  // Paved loop roads
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 5;
  ctx.strokeRect(toX(-54), toY(-38), toX(54) - toX(-54), toY(38) - toY(-38));

  // Lake Accotink pond
  ctx.fillStyle = '#06b6d4';
  ctx.beginPath();
  ctx.ellipse(toX(0), toY(0), 12, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Landmarks
  for (const lm of world.landmarks) {
    ctx.fillStyle = lm.color;
    ctx.fillRect(toX(lm.x) - 3, toY(lm.z) - 3, 6, 6);
  }

  // Active incomplete mission target pulses (tracked target highlighted brighter!)
  const pulse = 3 + Math.sin(performance.now() * 0.008) * 1.4;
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

  // Black Camry marker (white outline box)
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.fillRect(toX(camry.position.x) - 3, toY(camry.position.z) - 3, 6, 6);
  ctx.strokeRect(toX(camry.position.x) - 3, toY(camry.position.z) - 3, 6, 6);

  // Player directional chevron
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
  const rank = runSeconds < 135 ? 'S' : runSeconds < 210 ? 'A' : 'B';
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
    'The Diamond Calves of Northern Virginia',
    'Loudest Camry Owner in Fairfax County',
  ];
  const satiricalTitle =
    rank === 'S'
      ? titles[0]
      : missions.rejectedMexicoCity
        ? titles[3]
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
          <div class="report-stat">
            <div class="report-stat-label">Loud Talker Blasts</div>
            <div class="report-stat-val">📢 ${player.yellCount} Car Alarms Triggered</div>
          </div>
        </div>

        <div class="report-footer">
          <div class="report-note">
            ${
              missions.rejectedMexicoCity
                ? 'Bonus: Loudly rejected $600 Mexico City flights.'
                : 'Fal says: "Brilliant, love. Now put the Blanton\'s away."'
            }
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
  camry.reset();
  missions.reset();
  portrait.setState('idle', 0);
  orbitYaw = 0;
  smoothCarCamYaw = Math.PI;
  trackedMissionId = null;
  runSeconds = 0;
  timerRunning = true;
  updateHUD();
  showToast('Welcome back to Springfield, VA! Hop in the Black Camry or explore!', '#facc15');
}

// === Determine Current Zone Name ===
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

// === Initial HUD Sync ===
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

  // Background scenic orbit while on the Title Screen (zero loading delay on START!)
  if (onTitleScreen) {
    world.update(dt, elapsed);
    const orbitR = 54;
    camera.position.set(
      Math.cos(elapsed * 0.16) * orbitR,
      26,
      Math.sin(elapsed * 0.16) * orbitR
    );
    camera.lookAt(0, 2, 0);
    renderer.render(scene, camera);
    return;
  }

  if (timerRunning && !missions.modalOpen) {
    runSeconds += dt;
    hudTimer.textContent = formatTime(runSeconds);
  }

  // Update Cannon Physics + Player & One-Stick Camry
  if (!missions.modalOpen) {
    const moveInput = controls.getMoveInput();
    if (player.state === 'foot') {
      const moveRefYaw = camMode === 'chase' ? orbitYaw : 0;
      player.update(dt, moveInput, world.colliders, world.bounds, moveRefYaw, physics);
      camry.applyControls(dt, { x: 0, y: 0 }, 0);
      physics.step(dt);
      camry.syncAfterPhysics(dt);
    } else {
      const driveRefYaw = camMode === 'chase' ? smoothCarCamYaw + Math.PI : 0;
      camry.applyControls(dt, moveInput, driveRefYaw);
      physics.step(dt);
      camry.syncAfterPhysics(dt);
      player.position.copy(camry.position);
      player.update(dt, { x: 0, y: 0 }, world.colliders, world.bounds);
    }
  } else {
    // Still animate Loud Talker shockwaves & physics settling behind open modals!
    physics.step(dt);
    camry.syncAfterPhysics(dt);
    player.update(dt, { x: 0, y: 0 }, world.colliders, world.bounds);
  }

  world.update(dt, elapsed);
  missions.update(dt, elapsed);
  portrait.update(dt);

  if (missions.roverActive) {
    roverBarWrap.style.display = 'flex';
    roverBarFill.style.width = `${Math.round(missions.roverScatter)}%`;
  } else {
    roverBarWrap.style.display = 'none';
  }

  // Live Speedometer & Drift/Airtime indicator while driving Camry
  if (player.state === 'driving' && !missions.modalOpen) {
    speedoPill.style.display = 'flex';
    const mph = Math.round(Math.abs(camry.speed) * 2.237);
    speedoMph.textContent = mph;
    if (camry.airTime > 0.12) {
      speedoTag.textContent = '🚀 AIRTIME!';
      speedoTag.style.color = '#facc15';
    } else if (camry.isDrifting) {
      speedoTag.textContent = '💨 DRIFT!';
      speedoTag.style.color = '#38bdf8';
    } else {
      speedoTag.textContent = '';
    }
  } else {
    speedoPill.style.display = 'none';
  }

  // Sync contextual mobile buttons
  const nearCar = player.state === 'foot' && player.position.distanceTo(camry.position) < 4.8;
  controls.updateButtonUI({
    isDriving: player.state === 'driving',
    nearCar,
    promptLabel: missions.activePrompt ? missions.activePrompt.label : null,
  });

  // Update 3D Waypoint Arrow & Vertical Sky Beacon Beam (honors Tap-to-Track mission!)
  const activePos = player.state === 'driving' ? camry.position : player.position;
  const activeYaw = player.state === 'driving' ? camry.yaw : player.yaw;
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

    // Tall pulsing vertical beacon beam above active/tracked landmark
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

  // Dynamic Chase Camera (behind Camry / orbitable on foot) OR Classic Isometric Cam
  const isDriving = player.state === 'driving';
  if (camMode === 'chase') {
    if (isDriving) {
      // Gently swing chase cam behind the Camry when cruising so 1-stick U-turns never fight the camera!
      if (Math.abs(camry.speed) > 1.8) {
        let diff = camry.yaw - smoothCarCamYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        smoothCarCamYaw += diff * Math.min(1, dt * 2.4);
      }

      const distBack = 11.4 + Math.min(2.6, Math.abs(camry.speed) * 0.08);
      const heightUp = 6.2 + Math.min(1.4, Math.abs(camry.speed) * 0.04);
      camDesired.set(
        activePos.x - Math.sin(smoothCarCamYaw) * distBack,
        Math.max(2.5, activePos.y + heightUp),
        activePos.z - Math.cos(smoothCarCamYaw) * distBack
      );
      camTarget.set(
        activePos.x + Math.sin(smoothCarCamYaw) * 3.8,
        activePos.y + 1.35,
        activePos.z + Math.cos(smoothCarCamYaw) * 3.8
      );

      // Subtle dynamic FOV widen at high speed
      const targetFov = 54 + Math.min(10, Math.abs(camry.speed) * 0.34);
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    } else {
      // 3rd-person orbit camera around James on foot
      const dist = 12.6;
      const heightUp = 9.4;
      camDesired.set(
        activePos.x + Math.sin(orbitYaw) * dist,
        activePos.y + heightUp,
        activePos.z + Math.cos(orbitYaw) * dist
      );
      camTarget.set(activePos.x, activePos.y + 1.5, activePos.z);

      if (Math.abs(camera.fov - 54) > 0.05) {
        camera.fov += (54 - camera.fov) * Math.min(1, dt * 6);
        camera.updateProjectionMatrix();
      }
    }
  } else {
    // Classic fixed north-facing suburban sandbox view
    const offsetY = isDriving ? 15.5 : 11.2;
    const offsetZ = isDriving ? 17.5 : 13.0;
    camDesired.set(activePos.x, activePos.y + offsetY, activePos.z + offsetZ);
    camTarget.set(activePos.x, activePos.y + 1.2, activePos.z - 1.2);
    if (Math.abs(camera.fov - 54) > 0.05) {
      camera.fov += (54 - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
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

animate();
