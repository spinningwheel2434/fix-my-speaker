/**
 * Fix My Speaker - Core Web Audio API Engine
 * High-performance, low-latency acoustic cleaner and diagnostic generator.
 * Uses real Web Audio API nodes: AudioContext, OscillatorNode, GainNode,
 * AnalyserNode, DynamicsCompressorNode, and StereoPannerNode.
 */

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.analyser = null;
    this.panner = null;

    // Active nodes tracking
    this.activeOscillators = [];
    this.activeGainNodes = [];
    this.activeModulators = [];
    this.timerInterval = null;

    // State
    this.isPlaying = false;
    this.currentMode = null; // 'water', 'dust', 'deep', 'manual', 'stepped'
    this.volume = 0.9;
    this.pan = 0.0;
    this.manualFreq = 165;
    this.manualWaveform = 'sine';
    this.timeRemaining = 0;
    this.totalDuration = 60; // default 60s
    this.sweepAnimId = null;
    this.alternatingInterval = null;
    this.burstInterval = null;

    // Event callbacks
    this.onStateChange = null;
    this.onTimerTick = null;
    this.onComplete = null;
    this.onFrequencyStep = null;
    this.onSweepProgress = null;
    this.onChannelSwitch = null;
  }

  /**
   * Initializes or resumes the AudioContext upon user gesture.
   * Handles iOS / Safari / Chrome autoplay policy constraints.
   */
  async init() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        throw new Error('Web Audio API is not supported in this browser.');
      }
      this.ctx = new AudioContextClass({ latencyHint: 'interactive' });

      // Dynamics Compressor to protect micro-transducers from extreme square wave clipping
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-4, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(20, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(10, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.15, this.ctx.currentTime);

      // Master Gain
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);

      // Stereo Panner (with fallback check)
      if (this.ctx.createStereoPanner) {
        this.panner = this.ctx.createStereoPanner();
        this.panner.pan.setValueAtTime(this.pan, this.ctx.currentTime);
      }

      // Analyser Node for live visualizer
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.85;
      this.analyser.minDecibels = -90;
      this.analyser.maxDecibels = -10;

      // Audio Graph routing:
      // Sources -> MasterGain -> Compressor -> Panner (if available) -> Analyser -> Destination
      if (this.panner) {
        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.panner);
        this.panner.connect(this.analyser);
      } else {
        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.analyser);
      }
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  /**
   * Immediately clears timers and active audio nodes without async delays
   */
  _stopImmediate() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    if (this.sweepAnimId) {
      cancelAnimationFrame(this.sweepAnimId);
      this.sweepAnimId = null;
    }
    if (this.alternatingInterval) {
      clearInterval(this.alternatingInterval);
      this.alternatingInterval = null;
    }
    if (this.burstInterval) {
      clearInterval(this.burstInterval);
      this.burstInterval = null;
    }

    this._cleanupNodes();
    this.isPlaying = false;
    this.currentMode = null;
  }

  /**
   * Stops all active sound generators safely and notifies UI
   */
  stop() {
    this._stopImmediate();
    if (this.onStateChange) this.onStateChange(false, null);
  }

  _cleanupNodes() {
    this.activeOscillators.forEach(osc => {
      try {
        osc.stop();
        osc.disconnect();
      } catch (e) {}
    });
    this.activeOscillators = [];

    this.activeModulators.forEach(mod => {
      try {
        mod.stop();
        mod.disconnect();
      } catch (e) {}
    });
    this.activeModulators = [];

    this.activeGainNodes.forEach(g => {
      try {
        g.disconnect();
      } catch (e) {}
    });
    this.activeGainNodes = [];

    if (this.ctx && this.masterGain) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(this.volume, now);
      } catch (e) {}
    }
  }

  /**
   * Sets master volume (0.0 to 1.0)
   */
  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, parseFloat(val)));
    if (this.masterGain && this.ctx && this.isPlaying) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.linearRampToValueAtTime(this.volume, now + 0.05);
    }
  }

  /**
   * Sets stereo pan (-1.0 to 1.0)
   */
  setPan(val) {
    this.pan = Math.max(-1, Math.min(1, parseFloat(val)));
    if (this.panner && this.ctx) {
      this.panner.pan.setValueAtTime(this.pan, this.ctx.currentTime);
    }
  }

  /**
   * Starts a timer for auto-shutoff
   */
  _startTimer(durationSeconds) {
    if (this.timerInterval) clearInterval(this.timerInterval);
    if (!durationSeconds || durationSeconds <= 0) return;

    this.timeRemaining = durationSeconds;
    this.totalDuration = durationSeconds;
    if (this.onTimerTick) this.onTimerTick(this.timeRemaining, this.totalDuration);

    this.timerInterval = setInterval(() => {
      this.timeRemaining--;
      if (this.onTimerTick) this.onTimerTick(this.timeRemaining, this.totalDuration);

      if (this.timeRemaining <= 0) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
        this.stop();
        if (this.onComplete) this.onComplete();
      }
    }, 1000);
  }

  /**
   * PRESET 1: Water Eject (165 Hz Resonance & Pulsed Sweep)
   * 165 Hz is the calibrated acoustic Helmholtz resonance frequency of standard
   * smartphone speaker sound chambers. Combined with a periodic micro-sweep
   * (140 Hz to 185 Hz) and pulsing envelope, it breaks fluid surface tension
   * and capillary adhesion at the speaker mesh.
   */
  async playWaterEject(duration = 60, intensity = 'standard') {
    await this.init();
    this._stopImmediate();

    this.isPlaying = true;
    this.currentMode = 'water';
    this.setPan(0); // center
    this._startTimer(duration);

    const now = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(this.volume, now);

    let sweepExcursion = 20;
    let pulseRate = 2.2;
    let harmonicVol = 0.25;
    let mainGainLevel = 0.65;

    if (intensity === 'gentle') {
      sweepExcursion = 12;
      pulseRate = 1.8;
      harmonicVol = 0.12;
      mainGainLevel = 0.45;
    } else if (intensity === 'maximum') {
      sweepExcursion = 28;
      pulseRate = 2.8;
      harmonicVol = 0.38;
      mainGainLevel = 0.85;
    }

    // Primary 165Hz Resonant Oscillator
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);

    // Harmonic Overdrive Oscillator (triangle at 330 Hz, gentle volume) to add acoustic punch
    const harmonicOsc = this.ctx.createOscillator();
    harmonicOsc.type = 'triangle';
    harmonicOsc.frequency.setValueAtTime(330, now);

    const harmonicGain = this.ctx.createGain();
    harmonicGain.gain.setValueAtTime(harmonicVol, now);

    // Low-Frequency Oscillator (LFO) for micro-frequency sweep
    const sweepLFO = this.ctx.createOscillator();
    sweepLFO.frequency.setValueAtTime(0.8, now); // 0.8 Hz sweep cycle
    const sweepGain = this.ctx.createGain();
    sweepGain.gain.setValueAtTime(sweepExcursion, now);
    sweepLFO.connect(sweepGain);
    sweepGain.connect(osc.frequency);

    // Pulse Envelope (Tremolo / amplitude pumping to physically pump acoustic cavity)
    const pulseLFO = this.ctx.createOscillator();
    pulseLFO.type = 'sine';
    pulseLFO.frequency.setValueAtTime(pulseRate, now);
    const pulseGain = this.ctx.createGain();
    pulseGain.gain.setValueAtTime(0.4, now);

    const mainGain = this.ctx.createGain();
    mainGain.gain.setValueAtTime(mainGainLevel, now);
    pulseLFO.connect(pulseGain);
    pulseGain.connect(mainGain.gain);

    // Routing
    osc.connect(mainGain);
    harmonicOsc.connect(harmonicGain);
    harmonicGain.connect(mainGain);
    mainGain.connect(this.masterGain);

    // Start nodes
    osc.start(now);
    harmonicOsc.start(now);
    sweepLFO.start(now);
    pulseLFO.start(now);

    this.activeOscillators.push(osc, harmonicOsc);
    this.activeModulators.push(sweepLFO, pulseLFO);
    this.activeGainNodes.push(harmonicGain, sweepGain, pulseGain, mainGain);

    if (this.onStateChange) this.onStateChange(true, 'water');
  }

  /**
   * PRESET 2: Dust & Debris Pulse (200–260 Hz Sweep / Tremolo Modulation)
   * High-rate tremolo square/sawtooth wave modulation that generates rapid
   * air compression and rarefaction shockwaves to flick dry pocket lint, sand,
   * and particulate matter off the protective grille mesh.
   */
  async playDustPulse(duration = 60, speed = 9, range = 'standard') {
    await this.init();
    this._stopImmediate();

    this.isPlaying = true;
    this.currentMode = 'dust';
    this.setPan(0);
    this._startTimer(duration);

    const now = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(this.volume, now);

    let baseFreq = 220;
    let sweepAmt = 30;
    if (range === 'high') {
      baseFreq = 300;
      sweepAmt = 45;
    }

    // Carrier Oscillator: Sawtooth wave for rich odd/even acoustic harmonics
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, now);

    // Frequency Sweep LFO
    const sweepLFO = this.ctx.createOscillator();
    sweepLFO.type = 'sine';
    sweepLFO.frequency.setValueAtTime(1.5, now);
    const sweepGain = this.ctx.createGain();
    sweepGain.gain.setValueAtTime(sweepAmt, now);
    sweepLFO.connect(sweepGain);
    sweepGain.connect(osc.frequency);

    // Tremolo Chopper (Rapid square wave tremolo for mechanical agitation)
    const tremoloLFO = this.ctx.createOscillator();
    tremoloLFO.type = 'square';
    tremoloLFO.frequency.setValueAtTime(parseFloat(speed) || 9, now);
    const tremoloGain = this.ctx.createGain();
    tremoloGain.gain.setValueAtTime(0.5, now);

    const carrierGain = this.ctx.createGain();
    carrierGain.gain.setValueAtTime(0.5, now);
    tremoloLFO.connect(tremoloGain);
    tremoloGain.connect(carrierGain.gain);

    // Routing
    osc.connect(carrierGain);
    carrierGain.connect(this.masterGain);

    // Start nodes
    osc.start(now);
    sweepLFO.start(now);
    tremoloLFO.start(now);

    this.activeOscillators.push(osc);
    this.activeModulators.push(sweepLFO, tremoloLFO);
    this.activeGainNodes.push(sweepGain, tremoloGain, carrierGain);

    if (this.onStateChange) this.onStateChange(true, 'dust');
  }

  /**
   * PRESET 3: Deep Vibration / Chamber Agitation (100–165 Hz Controlled Bursts)
   * High-excursion deep bass bursts (duty cycle) that force maximum
   * cone displacement (Xmax) safely without heating voice coil.
   */
  async playDeepVibration(duration = 60, duty = 'heavy', freq = 130) {
    await this.init();
    this._stopImmediate();

    this.isPlaying = true;
    this.currentMode = 'deep';
    this.setPan(0);
    this._startTimer(duration);

    const now = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(this.volume, now);

    const baseFrequency = parseFloat(freq) || 130;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFrequency, now);

    // Slow frequency pitch glide (+/- 20Hz)
    const pitchLFO = this.ctx.createOscillator();
    pitchLFO.type = 'triangle';
    pitchLFO.frequency.setValueAtTime(0.5, now);
    const pitchGain = this.ctx.createGain();
    pitchGain.gain.setValueAtTime(20, now);
    pitchLFO.connect(pitchGain);
    pitchGain.connect(osc.frequency);

    const gateGain = this.ctx.createGain();

    if (duty === 'continuous') {
      gateGain.gain.setValueAtTime(0.9, now);
      osc.connect(gateGain);
      gateGain.connect(this.masterGain);
      osc.start(now);
      pitchLFO.start(now);

      this.activeOscillators.push(osc);
      this.activeModulators.push(pitchLFO);
      this.activeGainNodes.push(pitchGain, gateGain);
    } else {
      gateGain.gain.setValueAtTime(0, now);

      let burstInterval = 0.5; // heavy default
      let dutyOn = 0.35;
      if (duty === 'rapid') {
        burstInterval = 0.3;
        dutyOn = 0.2;
      }

      const scheduleWindow = 4.0;
      const scheduleBursts = (startTime, durationWindow) => {
        const endTime = startTime + durationWindow;
        let t = startTime;
        while (t < endTime) {
          gateGain.gain.setValueAtTime(0.001, t);
          gateGain.gain.exponentialRampToValueAtTime(1.0, t + 0.02);
          gateGain.gain.setValueAtTime(1.0, t + dutyOn - 0.02);
          gateGain.gain.exponentialRampToValueAtTime(0.001, t + dutyOn);
          gateGain.gain.setValueAtTime(0, t + dutyOn + 0.005);
          t += burstInterval;
        }
      };

      scheduleBursts(now + 0.05, scheduleWindow);

      this.burstInterval = setInterval(() => {
        if (!this.isPlaying || this.currentMode !== 'deep') {
          if (this.burstInterval) {
            clearInterval(this.burstInterval);
            this.burstInterval = null;
          }
          return;
        }
        if (this.ctx) {
          scheduleBursts(this.ctx.currentTime + 0.1, scheduleWindow);
        }
      }, (scheduleWindow - 0.8) * 1000);

      osc.connect(gateGain);
      gateGain.connect(this.masterGain);

      osc.start(now);
      pitchLFO.start(now);

      this.activeOscillators.push(osc);
      this.activeModulators.push(pitchLFO);
      this.activeGainNodes.push(pitchGain, gateGain);
    }

    if (this.onStateChange) this.onStateChange(true, 'deep');
  }

  /**
   * PRESET 4: Manual Sweep & Waveform Lab
   * Allows full custom frequency selection (20 Hz - 20,000 Hz) and waveform choice.
   */
  async playManual(freq = 165, waveform = 'sine') {
    await this.init();
    this._stopImmediate();

    this.isPlaying = true;
    this.currentMode = 'manual';
    this.manualFreq = freq;
    this.manualWaveform = waveform;

    const now = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(this.volume, now);

    const osc = this.ctx.createOscillator();
    osc.type = waveform;
    osc.frequency.setValueAtTime(freq, now);

    const manualGain = this.ctx.createGain();
    manualGain.gain.setValueAtTime(0.9, now);

    osc.connect(manualGain);
    manualGain.connect(this.masterGain);

    osc.start(now);

    this.activeOscillators.push(osc);
    this.activeGainNodes.push(manualGain);

    if (this.onStateChange) this.onStateChange(true, 'manual');
  }

  /**
   * Updates frequency live during manual mode
   */
  updateManualFrequency(freq) {
    this.manualFreq = parseFloat(freq);
    if (this.isPlaying && this.currentMode === 'manual' && this.activeOscillators.length > 0) {
      const osc = this.activeOscillators[0];
      const now = this.ctx.currentTime;
      osc.frequency.cancelScheduledValues(now);
      osc.frequency.setTargetAtTime(this.manualFreq, now, 0.015);
    }
  }

  /**
   * Updates waveform live during manual mode
   */
  updateManualWaveform(waveform) {
    this.manualWaveform = waveform;
    if (this.isPlaying && this.currentMode === 'manual' && this.activeOscillators.length > 0) {
      const osc = this.activeOscillators[0];
      osc.type = waveform;
    }
  }

  /**
   * PRESET 5: Stereo Diagnostic Test & Stepped Frequency Sweep
   */
  async playStereoTest(channel = 'center', freq = 440) {
    await this.init();
    this._stopImmediate();

    this.isPlaying = true;
    this.currentMode = 'stereo';

    // Channel pan: 'left' -> -1, 'right' -> +1, 'center' -> 0
    let panVal = 0;
    if (channel === 'left') panVal = -1;
    if (channel === 'right') panVal = 1;
    this.setPan(panVal);

    const now = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(this.volume, now);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const testGain = this.ctx.createGain();
    testGain.gain.setValueAtTime(0.85, now);

    osc.connect(testGain);
    testGain.connect(this.masterGain);

    osc.start(now);
    this.activeOscillators.push(osc);
    this.activeGainNodes.push(testGain);

    if (this.onStateChange) this.onStateChange(true, 'stereo');
  }

  /**
   * Smooth Automated Continuous Frequency Sweep (e.g. 20 Hz -> 20,000 Hz)
   */
  async runContinuousSweep(startFreq = 20, endFreq = 20000, duration = 10, onProgress) {
    await this.init();
    this._stopImmediate();

    this.isPlaying = true;
    this.currentMode = 'sweep';
    this.setPan(0);
    this._startTimer(duration);

    const now = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(this.volume, now);

    const safeStart = Math.max(20, startFreq);
    const safeEnd = Math.min(22000, endFreq);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(safeStart, now);
    osc.frequency.exponentialRampToValueAtTime(safeEnd, now + duration);

    const sweepGain = this.ctx.createGain();
    sweepGain.gain.setValueAtTime(0.001, now);
    sweepGain.gain.linearRampToValueAtTime(0.85, now + 0.1);
    sweepGain.gain.setValueAtTime(0.85, now + duration - 0.1);
    sweepGain.gain.linearRampToValueAtTime(0.001, now + duration);

    osc.connect(sweepGain);
    sweepGain.connect(this.masterGain);

    osc.start(now);
    this.activeOscillators.push(osc);
    this.activeGainNodes.push(sweepGain);

    const startTime = performance.now();
    const updateProgress = () => {
      if (!this.isPlaying || this.currentMode !== 'sweep') return;
      const elapsed = (performance.now() - startTime) / 1000;
      const progress = Math.min(1, elapsed / duration);
      const currentHz = Math.round(safeStart * Math.pow(safeEnd / safeStart, progress));

      if (onProgress) onProgress(currentHz, progress * 100);
      if (this.onSweepProgress) this.onSweepProgress(currentHz, progress * 100);

      if (progress < 1) {
        this.sweepAnimId = requestAnimationFrame(updateProgress);
      }
    };
    this.sweepAnimId = requestAnimationFrame(updateProgress);

    if (this.onStateChange) this.onStateChange(true, 'sweep');
  }

  /**
   * Automated Alternating Stereo Sound Test (Left 2.5s -> Right 2.5s loop)
   */
  async runAlternatingStereoTest(durationPerSide = 2.5, onChannelChange) {
    await this.init();
    this._stopImmediate();

    this.isPlaying = true;
    this.currentMode = 'alternating-stereo';

    let currentSide = 'left';
    this.setPan(-1);
    if (onChannelChange) onChannelChange('left');
    if (this.onChannelSwitch) this.onChannelSwitch('left');

    const now = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(this.volume, now);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);

    const altGain = this.ctx.createGain();
    altGain.gain.setValueAtTime(0.85, now);

    osc.connect(altGain);
    altGain.connect(this.masterGain);
    osc.start(now);

    this.activeOscillators.push(osc);
    this.activeGainNodes.push(altGain);

    this.alternatingInterval = setInterval(() => {
      if (!this.isPlaying || this.currentMode !== 'alternating-stereo') {
        clearInterval(this.alternatingInterval);
        return;
      }
      currentSide = currentSide === 'left' ? 'right' : 'left';
      const panVal = currentSide === 'left' ? -1 : 1;
      this.setPan(panVal);

      if (this.activeOscillators.length > 0 && this.ctx) {
        const curOsc = this.activeOscillators[0];
        const t = this.ctx.currentTime;
        const newFreq = currentSide === 'left' ? 440 : 554.37;
        curOsc.frequency.setValueAtTime(newFreq, t);
      }

      if (onChannelChange) onChannelChange(currentSide);
      if (this.onChannelSwitch) this.onChannelSwitch(currentSide);
    }, durationPerSide * 1000);

    if (this.onStateChange) this.onStateChange(true, 'alternating-stereo');
  }

  /**
   * Plays a single test frequency band for rapid instant diagnostics
   */
  async playSingleBand(freq = 1000, duration = 2.5) {
    await this.init();
    this._stopImmediate();

    this.isPlaying = true;
    this.currentMode = 'single-band';
    this.setPan(0);
    this._startTimer(duration);

    const now = this.ctx.currentTime;
    this.masterGain.gain.setValueAtTime(this.volume, now);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const bandGain = this.ctx.createGain();
    bandGain.gain.setValueAtTime(0.001, now);
    bandGain.gain.linearRampToValueAtTime(0.85, now + 0.08);
    bandGain.gain.setValueAtTime(0.85, now + duration - 0.08);
    bandGain.gain.linearRampToValueAtTime(0.001, now + duration);

    osc.connect(bandGain);
    bandGain.connect(this.masterGain);

    osc.start(now);
    this.activeOscillators.push(osc);
    this.activeGainNodes.push(bandGain);

    if (this.onStateChange) this.onStateChange(true, 'single-band');
  }

  /**
   * Runs an automated stepped frequency sweep (e.g. 100Hz -> 8000Hz)
   */
  async runSteppedSweep(steps = [100, 250, 500, 1000, 2000, 4000, 8000], stepDuration = 2.0) {
    await this.init();
    this._stopImmediate();

    this.isPlaying = true;
    this.currentMode = 'stepped';
    this.setPan(0);

    let currentStepIndex = 0;
    const playStep = () => {
      if (!this.isPlaying || currentStepIndex >= steps.length) {
        this.stop();
        if (this.onComplete) this.onComplete();
        return;
      }

      this._cleanupNodes();
      const freq = steps[currentStepIndex];
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const stepGain = this.ctx.createGain();
      // gentle fade in & fade out for each step
      stepGain.gain.setValueAtTime(0.001, now);
      stepGain.gain.exponentialRampToValueAtTime(0.85, now + 0.1);
      stepGain.gain.setValueAtTime(0.85, now + stepDuration - 0.1);
      stepGain.gain.exponentialRampToValueAtTime(0.001, now + stepDuration);

      osc.connect(stepGain);
      stepGain.connect(this.masterGain);

      osc.start(now);
      this.activeOscillators.push(osc);
      this.activeGainNodes.push(stepGain);

      if (this.onFrequencyStep) {
        this.onFrequencyStep(freq, currentStepIndex + 1, steps.length);
      }

      currentStepIndex++;
      this.timerInterval = setTimeout(playStep, stepDuration * 1000);
    };

    playStep();
    if (this.onStateChange) this.onStateChange(true, 'stepped');
  }
}

// Global singleton instance
window.audioEngine = new AudioEngine();
