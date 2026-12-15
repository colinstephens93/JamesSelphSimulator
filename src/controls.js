// Multi-touch virtual thumbstick + context buttons + desktop keyboard fallback

export class InputController {
  constructor(callbacks) {
    this.cb = callbacks; // { onPrimaryTap, onDriveToggle, onYell, onChecklistToggle, onCameraToggle, onCameraOrbit, onJump }

    // Normalized stick vector (-1..1, X right, Y down/south)
    this.stick = { x: 0, y: 0 };
    this.keys = new Set();

    // Hold states for driving buttons
    this.touchGas = false;
    this.touchBrake = false;

    // Active touch tracking for floating virtual joystick & camera orbit swipe
    this.joyTouchId = null;
    this.joyOrigin = { x: 0, y: 0 };
    this.joyRadius = 52;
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

  _bindCameraOrbit() {
    // Swipe/drag directly on the 3D canvas to smoothly orbit camera around James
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

    // Desktop mouse-drag orbit on canvas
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

  _bindJoystick() {
    const startJoy = (id, clientX, clientY) => {
      if (this.joyTouchId !== null) return;
      this.joyTouchId = id;
      const rect = this.joyZone.getBoundingClientRect();
      // Place floating base right where thumb landed (clamped inside zone)
      const localX = Math.max(58, Math.min(rect.width - 58, clientX - rect.left));
      const localY = Math.max(58, Math.min(rect.height - 58, clientY - rect.top));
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

    // Deadzone 12%
    const norm = clamped / maxR;
    if (norm < 0.12) {
      this.stick.x = 0;
      this.stick.y = 0;
    } else {
      this.stick.x = Math.cos(angle) * norm;
      this.stick.y = Math.sin(angle) * norm;
    }
  }

  _bindButtons() {
    const bindHoldButton = (el, onDown, onUp) => {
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
        if (onUp) onUp();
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

    // Primary button: GAS when driving, Contextual Action (INTERACT / REP / PREP / RETURN) on foot
    bindHoldButton(
      this.btnPrimary,
      () => {
        if (this.isDriving) {
          this.touchGas = true;
        } else {
          this.cb.onPrimaryTap();
        }
      },
      () => {
        this.touchGas = false;
      }
    );

    // Secondary button: BRAKE / REV when driving, YELL (Loud Talker) on foot
    bindHoldButton(
      this.btnSecondary,
      () => {
        if (this.isDriving) {
          this.touchBrake = true;
        } else {
          this.cb.onYell();
        }
      },
      () => {
        this.touchBrake = false;
      }
    );

    // Drive / Exit Camry button
    bindHoldButton(
      this.btnDrive,
      () => {
        this.cb.onDriveToggle();
      },
      null
    );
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
          this.cb.onYell();
        } else if (code === 'KeyE') {
          this.cb.onPrimaryTap();
        } else if (code === 'Space' && !this.isDriving) {
          const acted = this.cb.onPrimaryTap(true);
          if (!acted && this.cb.onJump) this.cb.onJump();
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
      this.touchGas = false;
      this.touchBrake = false;
      this.stick.x = 0;
      this.stick.y = 0;
    });
  }

  updateButtonUI({ isDriving, nearCar, promptLabel }) {
    this.isDriving = isDriving;

    if (isDriving) {
      this.btnPrimary.textContent = 'GAS';
      this.btnPrimary.className = 'action-btn primary-btn mode-gas';

      this.btnSecondary.textContent = 'BRAKE / REV';
      this.btnSecondary.className = 'action-btn secondary-btn mode-brake';

      this.btnDrive.textContent = 'EXIT';
      this.btnDrive.className = 'action-btn drive-btn visible mode-exit';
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
        this.btnDrive.textContent = 'DRIVE 🚗';
        this.btnDrive.className = 'action-btn drive-btn visible mode-drive';
      } else {
        this.btnDrive.className = 'action-btn drive-btn';
      }
    }
  }

  // Returns normalized walk vector { x, y }
  getFootInput() {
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

  // Returns { throttle, brake, steer, handbrake }
  getDriveInput() {
    let steer = this.stick.x;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;
    steer = Math.max(-1, Math.min(1, steer));

    const kbGas = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const kbBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const kbHandbrake = this.keys.has('Space');

    // Allow pushing virtual stick forward slightly as gentle gas too if player prefers 1-thumb steering + GAS button!
    const throttle = this.touchGas || kbGas ? 1 : 0;
    const brake = this.touchBrake || kbBrake;
    const handbrake = kbHandbrake || (this.touchBrake && Math.abs(steer) > 0.35);

    return { throttle, brake, steer, handbrake };
  }
}
