// Multi-touch virtual thumbstick (shared direct-stick walking & driving) + context buttons + keyboard fallback

export class InputController {
  constructor(callbacks) {
    this.cb = callbacks; // { onPrimaryTap, onDriveToggle, onYell, onHonkYell, onChecklistToggle, onCameraToggle, onCameraOrbit, onJump }

    // Normalized stick vector (-1..1, X right, Y down/south)
    this.stick = { x: 0, y: 0 };
    this.keys = new Set();

    // Active touch tracking for floating virtual joystick & camera orbit swipe
    this.joyTouchId = null;
    this.joyOrigin = { x: 0, y: 0 };
    this.joyRadius = 50;
    this.orbitTouchId = null;
    this.orbitLastX = 0;
    this.mouseOrbiting = false;

    this.canvas = document.getElementById('game-canvas');
    this.joyZone = document.getElementById('joystick-zone');
    this.joyBase = document.getElementById('joystick-base');
    this.joyKnob = document.getElementById('joystick-knob');

    this.btnPrimary = document.getElementById('btn-primary');
    this.btnSecondary = document.getElementById('btn-secondary');
    this.btnDrive = document.getElementById('btn-drive');

    this.isDriving = false;

    this._bindJoystick();
    this._bindCameraOrbit();
    this._bindButtons();
    this._bindKeyboard();
  }

  _bindJoystick() {
    const startJoy = (id, clientX, clientY) => {
      if (this.joyTouchId !== null) return;
      this.joyTouchId = id;
      const rect = this.joyZone.getBoundingClientRect();
      const localX = Math.max(54, Math.min(rect.width - 54, clientX - rect.left));
      const localY = Math.max(54, Math.min(rect.height - 54, clientY - rect.top));
      this.joyOrigin = { x: rect.left + localX, y: rect.top + localY };

      this.joyBase.style.left = `${localX}px`;
      this.joyBase.style.top = `${localY}px`;
      this.joyBase.classList.add('active');
      this._updateJoy(clientX, clientY);
    };

    const moveJoy = (id, clientX, clientY) => {
      if (this.joyTouchId !== id) return;
      this._updateJoy(clientX, clientY);
    };

    const endJoy = (id) => {
      if (this.joyTouchId !== id) return;
      this.joyTouchId = null;
      this.stick.x = 0;
      this.stick.y = 0;
      this.joyKnob.style.transform = 'translate(-50%, -50%)';
      this.joyBase.classList.remove('active');
    };

    this.joyZone.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          startJoy(t.identifier, t.clientX, t.clientY);
        }
      },
      { passive: false }
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.joyTouchId) {
            e.preventDefault();
            moveJoy(t.identifier, t.clientX, t.clientY);
          }
        }
      },
      { passive: false }
    );

    const onTouchEnd = (e) => {
      for (const t of e.changedTouches) {
        endJoy(t.identifier);
      }
    };
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });

    // Mouse fallback for dragging the virtual joystick on desktop
    this.joyZone.addEventListener('mousedown', (e) => {
      e.preventDefault();
      startJoy('mouse', e.clientX, e.clientY);
    });
    window.addEventListener('mousemove', (e) => {
      if (this.joyTouchId === 'mouse') moveJoy('mouse', e.clientX, e.clientY);
    });
    window.addEventListener('mouseup', () => {
      if (this.joyTouchId === 'mouse') endJoy('mouse');
    });
  }

  _bindCameraOrbit() {
    this.canvas.addEventListener(
      'touchstart',
      (e) => {
        for (const t of e.changedTouches) {
          if (this.orbitTouchId === null && t.identifier !== this.joyTouchId) {
            this.orbitTouchId = t.identifier;
            this.orbitLastX = t.clientX;
            break;
          }
        }
      },
      { passive: true }
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.orbitTouchId) {
            const dx = t.clientX - this.orbitLastX;
            this.orbitLastX = t.clientX;
            if (this.cb.onCameraOrbit) this.cb.onCameraOrbit(-dx * 0.0075);
          }
        }
      },
      { passive: true }
    );

    const endOrbit = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.orbitTouchId) this.orbitTouchId = null;
      }
    };
    window.addEventListener('touchend', endOrbit, { passive: true });
    window.addEventListener('touchcancel', endOrbit, { passive: true });

    this.canvas.addEventListener('mousedown', (e) => {
      this.mouseOrbiting = true;
      this.orbitLastX = e.clientX;
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.mouseOrbiting) return;
      const dx = e.clientX - this.orbitLastX;
      this.orbitLastX = e.clientX;
      if (this.cb.onCameraOrbit) this.cb.onCameraOrbit(-dx * 0.006);
    });
    window.addEventListener('mouseup', () => {
      this.mouseOrbiting = false;
    });
  }

  _updateJoy(clientX, clientY) {
    const dx = clientX - this.joyOrigin.x;
    const dy = clientY - this.joyOrigin.y;
    const dist = Math.hypot(dx, dy);
    const maxR = this.joyRadius;
    const clamped = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);

    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    this.joyKnob.style.transform = `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px))`;

    const norm = clamped / maxR;
    if (norm < 0.12) {
      this.stick.x = 0;
      this.stick.y = 0;
    } else {
      // Smooth proportional curve from deadzone to full throttle
      const scaled = (norm - 0.12) / 0.88;
      this.stick.x = Math.cos(angle) * scaled;
      this.stick.y = Math.sin(angle) * scaled;
    }
  }

  _bindButtons() {
    const bindTapButton = (el, onDown) => {
      el.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          el.classList.add('pressed');
          onDown();
        },
        { passive: false }
      );
      const release = (e) => {
        if (e) e.stopPropagation();
        el.classList.remove('pressed');
      };
      el.addEventListener('touchend', release, { passive: true });
      el.addEventListener('touchcancel', release, { passive: true });
      el.addEventListener('mousedown', (e) => {
        e.preventDefault();
        el.classList.add('pressed');
        onDown();
      });
      el.addEventListener('mouseup', release);
      el.addEventListener('mouseleave', release);
    };

    // Primary button: HONK / YELL while driving, Context Action on foot
    bindTapButton(this.btnPrimary, () => {
      if (this.isDriving) {
        if (this.cb.onHonkYell) this.cb.onHonkYell();
      } else {
        this.cb.onPrimaryTap();
      }
    });

    // Secondary button: EXIT CAR while driving, YELL on foot
    bindTapButton(this.btnSecondary, () => {
      if (this.isDriving) {
        this.cb.onDriveToggle();
      } else {
        this.cb.onYell();
      }
    });

    // Drive button (visible on foot near Camry)
    bindTapButton(this.btnDrive, () => {
      this.cb.onDriveToggle();
    });
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (!this.keys.has(code)) {
        this.keys.add(code);
        if (code === 'KeyF') {
          this.cb.onDriveToggle();
        } else if (code === 'KeyY' || code === 'KeyQ') {
          if (this.isDriving && this.cb.onHonkYell) {
            this.cb.onHonkYell();
          } else {
            this.cb.onYell();
          }
        } else if (code === 'KeyE') {
          if (this.isDriving && this.cb.onHonkYell) {
            this.cb.onHonkYell();
          } else {
            this.cb.onPrimaryTap();
          }
        } else if (code === 'Space') {
          if (this.isDriving) {
            if (this.cb.onHonkYell) this.cb.onHonkYell();
          } else {
            const acted = this.cb.onPrimaryTap(true);
            if (!acted && this.cb.onJump) this.cb.onJump();
          }
        } else if (code === 'KeyC') {
          if (this.cb.onCameraToggle) this.cb.onCameraToggle();
        } else if (code === 'KeyM') {
          this.cb.onChecklistToggle();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.stick.x = 0;
      this.stick.y = 0;
    });
  }

  updateButtonUI({ isDriving, nearCar, driveLabel = 'DRIVE 🚗', promptLabel }) {
    this.isDriving = isDriving;

    if (isDriving) {
      // Clean 2-button driving layout: HONK / YELL (primary) + EXIT (secondary)
      this.btnPrimary.textContent = 'HONK / YELL 📢';
      this.btnPrimary.className = 'action-btn primary-btn mode-honk';

      this.btnSecondary.textContent = 'EXIT';
      this.btnSecondary.className = 'action-btn secondary-btn mode-exit';

      this.btnDrive.className = 'action-btn drive-btn';
    } else {
      if (promptLabel) {
        this.btnPrimary.textContent = promptLabel;
        this.btnPrimary.className = 'action-btn primary-btn mode-ready';
      } else {
        this.btnPrimary.textContent = 'INTERACT';
        this.btnPrimary.className = 'action-btn primary-btn mode-idle';
      }

      this.btnSecondary.textContent = 'YELL 📢';
      this.btnSecondary.className = 'action-btn secondary-btn mode-yell';

      if (nearCar) {
        this.btnDrive.textContent = driveLabel;
        this.btnDrive.className = 'action-btn drive-btn visible mode-drive';
      } else {
        this.btnDrive.className = 'action-btn drive-btn';
      }
    }
  }

  // Unified directional stick + WASD/Arrow vector { x, y } used for both walking and one-stick Camry driving!
  getMoveInput() {
    let x = this.stick.x;
    let y = this.stick.y;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }
}
