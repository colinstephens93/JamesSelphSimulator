// Synthesized Web Audio API sound engine (zero external assets, iOS Safari safe)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.masterGain = null;

    // Continuous Camry engine synth
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineActive = false;

    // Continuous Electric Golf Cart motor hum synth
    this.cartOsc = null;
    this.cartGain = null;
    this.cartActive = false;

    // Subtle outdoor daylight breeze/bird ambience
    this.ambienceStarted = false;
    this.ambienceTimer = null;

    // Tire screech & footstep timing
    this.noiseBuffer = null;
    this.lastScreechTime = 0;
    this.lastStepTime = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.7;
      this.masterGain.connect(this.ctx.destination);
      this._createNoiseBuffer();
      this._startOutdoorAmbience();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _startOutdoorAmbience() {
    if (this.ambienceStarted || !this.ctx || !this.noiseBuffer) return;
    this.ambienceStarted = true;
    // Gentle filtered outdoor Virginia breeze loop
    const breeze = this.ctx.createBufferSource();
    breeze.buffer = this.noiseBuffer;
    breeze.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.85;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.016;
    breeze.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    try { breeze.start(); } catch {}

    // Occasional distant Virginia songbird chirp
    const scheduleBird = () => {
      this.ambienceTimer = setTimeout(() => {
        if (this.ctx && this.ctx.state === 'running' && !this.muted) {
          this._playDistantBird();
        }
        scheduleBird();
      }, 4800 + Math.random() * 6500);
    };
    scheduleBird();
  }

  _playDistantBird() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const base = 2600 + Math.random() * 1100;
    [0, 0.12].forEach((off, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, now + off);
      osc.frequency.exponentialRampToValueAtTime(base * (idx === 0 ? 1.28 : 0.86), now + off + 0.08);
      g.gain.setValueAtTime(0.001, now + off);
      g.gain.linearRampToValueAtTime(0.022, now + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0005, now + off + 0.095);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.11);
    });
  }

  // Crisp subtle footstep sound synced to walking stride
  playFootstep(onGrass = false) {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStepTime < 0.22) return;
    this.lastStepTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = onGrass ? 620 : 980;
    f.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.065);
  }

  // Electric Golf Cart smooth high-tech motor whir
  setCartRunning(running, speedRatio = 0, throttle = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (running && !this.cartActive) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 680;
      filter.Q.value = 1.8;

      this.cartGain = this.ctx.createGain();
      this.cartGain.gain.value = 0.001;

      this.cartOsc = this.ctx.createOscillator();
      this.cartOsc.type = 'triangle';
      this.cartOsc.frequency.value = 210;

      this.cartOsc.connect(filter);
      filter.connect(this.cartGain);
      this.cartGain.connect(this.masterGain);

      this.cartOsc.start(now);
      this.cartActive = true;
    }

    if (this.cartActive) {
      if (!running) {
        this.cartGain.gain.setTargetAtTime(0.0001, now, 0.07);
        const osc = this.cartOsc;
        this.cartActive = false;
        this.cartOsc = null;
        this.cartGain = null;
        setTimeout(() => {
          try { osc.stop(); } catch {}
        }, 220);
      } else {
        const spd = Math.min(1.3, Math.abs(speedRatio));
        const freq = 190 + spd * 390 + Math.abs(throttle) * 45;
        this.cartOsc.frequency.setTargetAtTime(freq, now, 0.05);
        const vol = 0.012 + spd * 0.075 + Math.abs(throttle) * 0.025;
        this.cartGain.gain.setTargetAtTime(vol, now, 0.05);
      }
    }
  }

  // Cheerful Country Club Golf Cart beep-beep horn!
  playCartHorn() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.14].forEach((off) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(740, now + off);
      filter.type = 'lowpass';
      filter.frequency.value = 1800;
      gain.gain.setValueAtTime(0.001, now + off);
      gain.gain.linearRampToValueAtTime(0.14, now + off + 0.015);
      gain.gain.setValueAtTime(0.13, now + off + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + off + 0.11);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.12);
    });
  }

  // NPC startled vocal grunt when bumped
  playNpcFlinch() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.17);
    f.type = 'bandpass';
    f.frequency.value = 920;
    f.Q.value = 3.2;
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.7, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _createNoiseBuffer() {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, sampleRate * 1.0, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  // Camry continuous engine loop
  setEngineRunning(running, speedRatio = 0, throttle = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (running && !this.engineActive) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.001;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 54;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 108;

      this.engineOsc1.connect(filter);
      this.engineOsc2.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc1.start(now);
      this.engineOsc2.start(now);
      this.engineActive = true;
    }

    if (this.engineActive) {
      if (!running) {
        this.engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
        const osc1 = this.engineOsc1;
        const osc2 = this.engineOsc2;
        this.engineActive = false;
        this.engineOsc1 = null;
        this.engineOsc2 = null;
        this.engineGain = null;
        setTimeout(() => {
          try { osc1.stop(); osc2.stop(); } catch {}
        }, 250);
      } else {
        const clamped = Math.min(1.4, Math.abs(speedRatio));
        const baseFreq = 52 + clamped * 68 + Math.abs(throttle) * 18;
        this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
        this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.05);
        const targetVol = 0.07 + clamped * 0.06 + Math.abs(throttle) * 0.03;
        this.engineGain.gain.setTargetAtTime(targetVol, now, 0.06);
      }
    }
  }

  // Generic human-style Loud Talker YELL! (Multi-formant vocal shout + outdoor breath & slapback echo!)
  playLoudTalker() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // Slight natural pitch variation each shout so it feels organic & lively
    const pitchMult = 0.93 + Math.random() * 0.15;
    const dur = 0.44;

    // Vocal cords glottal source (sawtooth + harmonic pulse with natural shout pitch contour)
    const voiceBus = this.ctx.createGain();
    voiceBus.gain.setValueAtTime(0.001, now);
    voiceBus.gain.linearRampToValueAtTime(0.85, now + 0.028); // Sharp shouting attack ("HAAH / HEY!")
    voiceBus.gain.setValueAtTime(0.78, now + 0.18);
    voiceBus.gain.exponentialRampToValueAtTime(0.001, now + dur);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(175 * pitchMult, now);
    osc1.frequency.linearRampToValueAtTime(248 * pitchMult, now + 0.075); // Rising yell peak
    osc1.frequency.exponentialRampToValueAtTime(148 * pitchMult, now + dur);

    // Slight vibrato/roughness modulation for authentic shouting grit
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 28;
    lfoGain.gain.value = 9;
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    osc1.connect(voiceBus);

    // Add initial breathy "H-" aspiration burst at onset of shout
    if (this.noiseBuffer) {
      const breath = this.ctx.createBufferSource();
      breath.buffer = this.noiseBuffer;
      const bGain = this.ctx.createGain();
      bGain.gain.setValueAtTime(0.32, now);
      bGain.gain.exponentialRampToValueAtTime(0.02, now + 0.14);
      breath.connect(bGain);
      bGain.connect(voiceBus);
      breath.start(now);
      breath.stop(now + 0.18);
    }

    // 3 Parallel Human Vocal-Tract Formant Filters ("AAAH / HEY!" open shout vowel)
    const formants = [
      { freq: 760,  q: 4.2, gain: 0.95 }, // F1 open jaw vowel
      { freq: 1320, q: 5.0, gain: 0.72 }, // F2 forward shout resonance
      { freq: 2650, q: 5.5, gain: 0.42 }, // F3 speaker presence/bite
    ];

    const shoutMix = this.ctx.createGain();
    shoutMix.gain.value = 0.72;
    shoutMix.connect(this.masterGain);

    // Subtle outdoor slapback echo for Loud Talker scale!
    const delay = this.ctx.createDelay(0.3);
    delay.delayTime.value = 0.11;
    const echoGain = this.ctx.createGain();
    echoGain.gain.value = 0.24;
    shoutMix.connect(delay);
    delay.connect(echoGain);
    echoGain.connect(this.masterGain);

    formants.forEach(({ freq, q, gain }) => {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq * 0.92, now);
      bp.frequency.linearRampToValueAtTime(freq * 1.06, now + 0.08);
      bp.frequency.linearRampToValueAtTime(freq * 0.88, now + dur);
      bp.Q.value = q;
      const fg = this.ctx.createGain();
      fg.gain.value = gain;
      voiceBus.connect(bp);
      bp.connect(fg);
      fg.connect(shoutMix);
    });

    // Subtle chest-thump sub punch underneath the Loud Talker shockwave
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.28);
    subGain.gain.setValueAtTime(0.36, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    sub.connect(subGain);
    subGain.connect(this.masterGain);

    osc1.start(now);
    lfo.start(now);
    sub.start(now);
    osc1.stop(now + dur + 0.05);
    lfo.stop(now + dur + 0.05);
    sub.stop(now + 0.34);
  }

  // Dual-tone Toyota Camry horn (played with Loud Talker when HONK / YELL while driving!)
  playCarHorn() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Classic dual-tone sedan horn (400 Hz + 500 Hz)
    [400, 500].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.025);
      gain.gain.setValueAtTime(0.17, now + 0.28);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }

  // Parked car alarm chirp-chirp!
  playCarAlarm(delay = 0.12) {
    if (!this.ctx || this.muted) return;
    const start = this.ctx.currentTime + delay;
    [0, 0.14].forEach((offset) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1950, start + offset);
      osc.frequency.linearRampToValueAtTime(2350, start + offset + 0.06);
      gain.gain.setValueAtTime(0.08, start + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, start + offset + 0.08);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start + offset);
      osc.stop(start + offset + 0.09);
    });
  }

  // Costco cha-ching register profit glitch
  playChaChing() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [1174.66, 1567.98, 2093.0]; // D6, G6, C7
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.26, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  // Gym metallic weight clank + calf pump
  playGymClank(repNumber = 1) {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    // Metallic clank (inharmonic pair)
    [420 + repNumber * 28, 690 + repNumber * 35].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.14);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.18);
    });

    // Noise impact
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.09);
    }
  }

  // Dog bark (pitch varies by dog size)
  playDogBark(pitch = 1.0) {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(520 * pitch, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(210 * pitch, now + 0.14);

    filter.type = 'bandpass';
    filter.frequency.value = 900 * pitch;
    filter.Q.value = 2.0;

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  // Tupperware lid snap + kitchen pop
  playMealPrepPop(step = 1) {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const base = 300 + step * 55;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.85, now + 0.09);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  // Car door thud + ignition chirp
  playCarEnterExit(entering) {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(entering ? 130 : 100, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.12);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);

    if (entering) {
      // Quick starter whir
      const starter = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      starter.type = 'sawtooth';
      starter.frequency.setValueAtTime(85, now + 0.08);
      starter.frequency.linearRampToValueAtTime(160, now + 0.28);
      sGain.gain.setValueAtTime(0.12, now + 0.08);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      starter.connect(sGain);
      sGain.connect(this.masterGain);
      starter.start(now + 0.08);
      starter.stop(now + 0.34);
    }
  }

  // Tire drift screech pulse
  playDriftScreech() {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    if (now - this.lastScreechTime < 0.12) return;
    this.lastScreechTime = now;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 7.5;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.15);
  }

  // Bumper bump thud
  playBump() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  // Mission Complete bright fanfare
  playMissionComplete() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const melody = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    melody.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.095;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.42);
    });
  }

  // UI pop / notification chime
  playPop(freq = 680) {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.35, now + 0.07);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // Funny buzzer (e.g., $600 Mexico City flight or bench press rejection)
  playReject() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [180, 140].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + i * 0.12;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  // === Realistic Golf Simulator Audio ===
  playGolfSwing(clubType = 'driver', power = 1.0) {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0.25, Math.min(1.2, power));

    // Aerodynamic clubhead whoosh right before impact
    if (this.noiseBuffer && clubType !== 'putter') {
      const whoosh = this.ctx.createBufferSource();
      whoosh.buffer = this.noiseBuffer;
      const wf = this.ctx.createBiquadFilter();
      wf.type = 'bandpass';
      wf.frequency.setValueAtTime(320, now);
      wf.frequency.exponentialRampToValueAtTime(1400, now + 0.08);
      wf.Q.value = 2.2;
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.001, now);
      wg.gain.linearRampToValueAtTime(0.16 * p, now + 0.05);
      wg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      whoosh.connect(wf);
      wf.connect(wg);
      wg.connect(this.masterGain);
      whoosh.start(now);
      whoosh.stop(now + 0.14);
    }

    if (clubType === 'putter') {
      // Crisp soft putter "tock"
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.045);
      g.gain.setValueAtTime(0.24 * p, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.07);
      return;
    }

    if (clubType === 'driver' || clubType === 'wood') {
      // Signature titanium driver metallic "PING / CRACK"!
      const freqs = clubType === 'driver' ? [2650, 3920, 1480] : [2200, 3300, 1250];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.94, now + 0.22);
        g.gain.setValueAtTime((idx === 0 ? 0.28 : 0.13) * p, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + (idx === 0 ? 0.24 : 0.14));
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.26);
      });
    } else {
      // Forged iron / wedge crisp compression + divot thwack
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1250, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.09);
      g.gain.setValueAtTime(0.28 * p, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    // Impact crack transient
    if (this.noiseBuffer) {
      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const cf = this.ctx.createBiquadFilter();
      cf.type = 'bandpass';
      cf.frequency.value = clubType === 'driver' ? 2400 : 1400;
      cf.Q.value = 1.4;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.32 * p, now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      crack.connect(cf);
      cf.connect(cg);
      cg.connect(this.masterGain);
      crack.start(now);
      crack.stop(now + 0.08);
    }
  }

  playGolfBounce(surface = 'fairway', intensity = 0.6) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.04, Math.min(0.3, intensity * 0.22));
    if (surface === 'sand' && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1100;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol * 1.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(f);
      f.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.18);
      return;
    }
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(surface === 'green' ? 240 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.07);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playWaterSplash() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Kerplunk pitch drop + filtered spray noise
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(1400, now);
      f.frequency.exponentialRampToValueAtTime(480, now + 0.45);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.28, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      src.connect(f);
      f.connect(ng);
      ng.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.5);
    }
  }

  playGolfCupDrop() {
    this.unlock();
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Hollow plastic cup rattle (3 rapid decreasing clacks!)
    const hits = [
      [0.0, 920, 0.22],
      [0.065, 760, 0.18],
      [0.14, 620, 0.12],
    ];
    hits.forEach(([off, freq, vol]) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + off);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + off + 0.05);
      g.gain.setValueAtTime(vol, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.065);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + off);
      osc.stop(now + off + 0.08);
    });
  }
}

export const sound = new SoundEngine();
