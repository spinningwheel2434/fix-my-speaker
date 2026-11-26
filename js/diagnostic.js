/**
 * Fix My Speaker - Diagnostic Engine & Quick Triage
 * 1. 2-Step Symptom + Device Recommendation Matrix
 * 2. 7-Band Stepped Frequency Clarity Checker
 * 3. Live Microphone Input Level & Loopback Echo Tester
 */

class DiagnosticEngine {
  constructor() {
    this.selectedSymptom = null;
    this.selectedDevice = null;
    this.recommendation = null;

    // Stepped Sweep State
    this.testBands = [
      { freq: 100, label: '100 Hz (Sub-Bass)', desc: 'Tests diaphragm excursion & air suspension seal' },
      { freq: 250, label: '250 Hz (Low Bass)', desc: 'Tests water damping & fluid surface tension resistance' },
      { freq: 500, label: '500 Hz (Low-Mid)', desc: 'Detects chamber water logging & acoustic blockage' },
      { freq: 1000, label: '1 kHz (Midrange)', desc: 'Core vocal intelligibility & acoustic transparency' },
      { freq: 2000, label: '2 kHz (Upper-Mid)', desc: 'Detects voice coil rubbing, buzzes, and rattling' },
      { freq: 4000, label: '4 kHz (Treble)', desc: 'Checks micro-grille lint & dry particle obstructions' },
      { freq: 8000, label: '8 kHz (Highs)', desc: 'Verifies high-frequency crispness & membrane tension' }
    ];
    this.currentStepIndex = 0;
    this.steppedResults = {};

    // Mic Tester State
    this.micStream = null;
    this.micContext = null;
    this.micAnalyser = null;
    this.micData = null;
    this.micAnimId = null;
    this.isRecording = false;
    this.mediaRecorder = null;
    this.audioChunks = [];
  }

  /**
   * Diagnostic Matrix: Recommends mode, cycles, and physical orientation
   */
  evaluateTriage(symptom, device) {
    this.selectedSymptom = symptom;
    this.selectedDevice = device;

    const matrix = {
      water: {
        phone: {
          mode: 'water',
          modeName: 'Water Eject (165 Hz Resonance)',
          cycles: '2–3 cycles of 60 seconds',
          volume: '85% – 100%',
          position: 'Hold smartphone tilted 45° downward with bottom speaker grille facing an absorbent microfiber cloth. Remove protective case and disconnect charging cable.',
          rationale: '165 Hz excites the Helmholtz cavity of micro-speakers, generating cyclic air displacement that breaks water capillary action without tearing the micro-membrane.',
          warning: 'Do not use compressed air or hairdryers. Heat degrades waterproof adhesive seals.'
        },
        earbuds: {
          mode: 'water',
          modeName: 'Water Eject (165 Hz Pulsed)',
          cycles: '3–4 cycles of 45 seconds',
          volume: '75% – 90%',
          position: 'Remove silicone ear tips. Place earbud acoustic nozzle pointing straight down onto a paper towel. Never wear earbuds in ear while running cleaning frequencies!',
          rationale: 'In-ear acoustic drivers have ultra-thin mylar diaphragms. Pulsed low frequencies pump trapped fluid out of the acoustic nozzle canal.',
          warning: 'DANGER: Always take earbuds OUT of your ears before starting high-volume audio cycles.'
        },
        laptop: {
          mode: 'deep',
          modeName: 'Deep Chamber Agitation (100–165 Hz)',
          cycles: '2 cycles of 60 seconds',
          volume: '80% – 95%',
          position: 'Prop laptop open in "tent" mode (inverted V) or lean gently so speaker grilles point downward. Ensure keyboard vents are dry.',
          rationale: 'Laptop speakers use larger acoustic resonance enclosures with dual passive radiators that benefit from deep agitated pulses.',
          warning: 'Immediately disconnect power adapter and peripherals.'
        },
        speaker: {
          mode: 'deep',
          modeName: 'Deep Vibration & Water Eject',
          cycles: '3 cycles of 60 seconds',
          volume: '90% – 100%',
          position: 'Position Bluetooth speaker on its side or face-down so passive radiators and front grille drain naturally onto a towel.',
          rationale: 'Higher Xmax cone displacement expels water trapped behind thick fabric or perforated steel speaker grilles.',
          warning: 'Ensure charging port flap/seal is securely closed if still wet.'
        }
      },
      dust: {
        phone: {
          mode: 'dust',
          modeName: 'Dust & Debris Pulse (200–260 Hz Tremolo)',
          cycles: '2 cycles of 60 seconds',
          volume: '80% – 90%',
          position: 'Hold phone upside down and gently tap edge against palm while sound plays. Use a dry, anti-static soft-bristle brush across the grille afterwards.',
          rationale: 'Rapid square-wave amplitude modulation (tremolo) creates micro-pressure shockwaves that flick static-clinging pocket lint free.',
          warning: 'Never insert needles, pins, or toothpicks into speaker holes.'
        },
        earbuds: {
          mode: 'dust',
          modeName: 'Dust & Cerumen Loosener (200–260 Hz)',
          cycles: '2 cycles of 45 seconds',
          volume: '70% – 85%',
          position: 'Remove ear-tips. Point acoustic port downward while audio is playing. Wipe away loosened dry particles with an alcohol-free microfiber swap.',
          rationale: 'Acoustic agitation dislodges dry earwax flakes and pocket lint trapped in microscopic metal meshes.',
          warning: 'Remove earbuds from ears before playing!'
        },
        laptop: {
          mode: 'dust',
          modeName: 'Dust & Debris Pulse (200–260 Hz)',
          cycles: '2 cycles of 60 seconds',
          volume: '85%',
          position: 'Incline laptop slightly forward. Keep room well-ventilated so dislodged dust clears keyboard speaker perforations.',
          rationale: 'Vibrates keyboard grille mesh to prevent lint from compacting into voice coils.',
          warning: 'Do not use wet liquids or solvents.'
        },
        speaker: {
          mode: 'dust',
          modeName: 'Dust Agitation Mode',
          cycles: '2 cycles of 60 seconds',
          volume: '85% – 95%',
          position: 'Place speaker facing downward and vacuum gently with a low-power handheld vacuum around perimeter after cycling.',
          rationale: 'Dislodges sand, outdoor dust, and dried mud from grill fabric.',
          warning: 'Keep magnetic tools away from speaker drivers.'
        }
      },
      muffled: {
        phone: {
          mode: 'water',
          modeName: 'Water & Muffle Clear Combo',
          cycles: '3 cycles of 60 seconds (alternate Water & Deep modes)',
          volume: '90%',
          position: 'Keep phone vertical with bottom ports down. Allow 15 minutes of resting time between cycles in dry, moving air.',
          rationale: 'Muffled sound usually indicates liquid film clinging via surface tension across the inner hydrophobic acoustic barrier.',
          warning: 'Check if phone receiver (ear speaker) is also muffled.'
        },
        earbuds: {
          mode: 'water',
          modeName: 'Acoustic Port De-clogger',
          cycles: '3 cycles of 45 seconds',
          volume: '80%',
          position: 'Hold nozzle facing downward onto tissue.',
          rationale: 'Moisture and wax form a composite plug that absorbs sound pressure.',
          warning: 'Never submerge earbuds to clean them.'
        },
        laptop: {
          mode: 'deep',
          modeName: 'Chamber Agitation Mode',
          cycles: '2 cycles of 60 seconds',
          volume: '85%',
          position: 'Elevate laptop on a stand to facilitate airflow under chassis.',
          rationale: 'Dries acoustic chamber dampening foam.',
          warning: 'Ensure internal fans are not blocked.'
        },
        speaker: {
          mode: 'deep',
          modeName: 'Deep Bass Sweep & Agitation',
          cycles: '3 cycles of 60 seconds',
          volume: '90%',
          position: 'Tilt speaker 30° toward ground.',
          rationale: 'Agitates fluid droplets resting on internal cone dust-cap.',
          warning: 'Check auxiliary and USB-C ports for moisture.'
        }
      },
      volume: {
        phone: {
          mode: 'manual',
          modeName: 'Mid-Band Acoustic Sweep (440 Hz – 1 kHz)',
          cycles: '1–2 cycles of 60 seconds',
          volume: '85%',
          position: 'Verify device volume limiters in settings (Settings > Sounds > Headphone Safety / Volume Limit).',
          rationale: 'Tests if physical obstruction or software EQ throttling is capping sound output.',
          warning: 'Disable Bluetooth to ensure audio plays directly through internal speakers.'
        },
        earbuds: {
          mode: 'dust',
          modeName: 'Mesh Port Clear',
          cycles: '2 cycles of 45 seconds',
          volume: '80%',
          position: 'Check if acoustic vent is blocked by sebum/lint.',
          rationale: 'Micro-pores in earbud grilles easily choke acoustic passage.',
          warning: 'Check balance sliders in accessibility settings.'
        },
        laptop: {
          mode: 'manual',
          modeName: 'Audio Bandwidth Sweep',
          cycles: '1 cycle of 60 seconds',
          volume: '80%',
          position: 'Inspect speaker grills along keyboard edges or underneath chassis.',
          rationale: 'Pinpoints whether attenuation affects entire spectrum or only treble.',
          warning: 'Check OS sound output device selection.'
        },
        speaker: {
          mode: 'deep',
          modeName: 'Deep Agitation & Battery Check',
          cycles: '2 cycles of 60 seconds',
          volume: '85%',
          position: 'Ensure battery has at least 50% charge (low battery reduces DSP amplifier power).',
          rationale: 'DSP amplifiers throttle output power when voltage dips.',
          warning: 'Verify line-in / Bluetooth connection mode.'
        }
      },
      stereo: {
        phone: {
          mode: 'stereo',
          modeName: 'Left / Right & Receiver Diagnostic',
          cycles: 'Manual diagnostic check',
          volume: '75%',
          position: 'Hold phone horizontally at ear level.',
          rationale: 'Modern smartphones use earpiece (top) and loudspeaker (bottom) as stereo pairs.',
          warning: 'Verify "Mono Audio" is toggled OFF in phone Accessibility settings.'
        },
        earbuds: {
          mode: 'stereo',
          modeName: 'Stereo Balance Verification',
          cycles: 'Manual diagnostic check',
          volume: '60% – 70%',
          position: 'Insert earbuds carefully into ears and run L/R balance test.',
          rationale: 'Identifies which individual earbud nozzle has restricted acoustic throughput.',
          warning: 'Clean both earbuds equally to avoid soundstage skew.'
        },
        laptop: {
          mode: 'stereo',
          modeName: 'Stereo Channel Isolation',
          cycles: 'Manual diagnostic check',
          volume: '70%',
          position: 'Sit directly in front of laptop display.',
          rationale: 'Verifies left/right woofer and tweeter integration.',
          warning: 'Check system sound control panel panning slider.'
        },
        speaker: {
          mode: 'stereo',
          modeName: 'Stereo Pair / Multi-Driver Check',
          cycles: 'Manual diagnostic check',
          volume: '75%',
          position: 'Stand 1 meter in front of speaker.',
          rationale: 'Checks if dual-driver units have an inactive or buzzing channel.',
          warning: 'Check if speaker is configured in "Party / Mono" broadcast mode.'
        }
      }
    };

    const sKey = matrix[symptom] ? symptom : 'water';
    const dKey = matrix[sKey][device] ? device : 'phone';

    this.recommendation = matrix[sKey][dKey];
    return this.recommendation;
  }

  /**
   * STEPPED FREQUENCY TEST LOGIC
   */
  startSteppedTest(onStepChange, onFinish) {
    this.currentStepIndex = 0;
    this.steppedResults = {};
    const steps = this.testBands.map(b => b.freq);

    const prevOnComplete = window.audioEngine.onComplete;
    window.audioEngine.onComplete = () => {
      if (prevOnComplete) prevOnComplete();
      if (onFinish) onFinish(this.steppedResults);
      window.audioEngine.onComplete = prevOnComplete;
    };

    window.audioEngine.runSteppedSweep(steps, 2.5);

    window.audioEngine.onFrequencyStep = (freq, stepNum, totalSteps) => {
      this.currentStepIndex = stepNum - 1;
      const bandInfo = this.testBands[this.currentStepIndex];
      if (onStepChange) onStepChange(bandInfo, stepNum, totalSteps);
    };
  }

  recordStepFeedback(stepIndex, verdict) {
    const band = this.testBands[stepIndex];
    if (band) {
      this.steppedResults[band.freq] = {
        label: band.label,
        verdict: verdict // 'clear', 'muffled', 'distorted'
      };
    }
  }

  computeAcousticScore() {
    const total = this.testBands.length;
    let score = 100;
    const issues = [];

    this.testBands.forEach((band, idx) => {
      const res = this.steppedResults[band.freq];
      if (!res || res.verdict === 'muffled') {
        score -= 12;
        issues.push(`${band.label}: Sound is muffled (potential water or lint blockage).`);
      } else if (res.verdict === 'distorted') {
        score -= 15;
        issues.push(`${band.label}: Rattling or distortion detected (possible diaphragm tear or foreign particle).`);
      }
    });

    return {
      score: Math.max(20, Math.min(100, score)),
      issues: issues,
      results: this.steppedResults
    };
  }

  /**
   * MICROPHONE LIVE TESTER
   */
  async startMicMonitor(onLevelUpdate) {
    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.micContext = new AudioCtx();
      const micSource = this.micContext.createMediaStreamSource(this.micStream);
      this.micAnalyser = this.micContext.createAnalyser();
      this.micAnalyser.fftSize = 256;
      micSource.connect(this.micAnalyser);

      this.micData = new Uint8Array(this.micAnalyser.frequencyBinCount);

      const loop = () => {
        if (!this.micAnalyser) return;
        this.micAnalyser.getByteFrequencyData(this.micData);

        let sum = 0;
        for (let i = 0; i < this.micData.length; i++) {
          sum += this.micData[i];
        }
        const avg = sum / this.micData.length;
        const percent = Math.min(100, Math.round((avg / 128) * 100));

        if (onLevelUpdate) onLevelUpdate(percent);
        this.micAnimId = requestAnimationFrame(loop);
      };
      loop();
      return true;
    } catch (err) {
      console.warn('Microphone access denied or unsupported:', err);
      return false;
    }
  }

  stopMicMonitor() {
    if (this.micAnimId) {
      cancelAnimationFrame(this.micAnimId);
      this.micAnimId = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach(t => t.stop());
      this.micStream = null;
    }
    if (this.micContext && this.micContext.state !== 'closed') {
      this.micContext.close();
      this.micContext = null;
    }
  }

  /**
   * Quick 3-Second Loopback Echo Test
   */
  async recordEcho(onCountdown, onPlayback) {
    try {
      if (!this.micStream) {
        this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      this.audioChunks = [];
      this.mediaRecorder = new MediaRecorder(this.micStream);

      this.mediaRecorder.ondataavailable = e => {
        if (e.data.size > 0) this.audioChunks.push(e.data);
      };

      this.mediaRecorder.onstop = () => {
        const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
        const audioUrl = URL.createObjectURL(audioBlob);
        const player = new Audio(audioUrl);
        player.play();
        if (onPlayback) onPlayback(audioUrl);
      };

      this.mediaRecorder.start();
      let secondsLeft = 3;
      if (onCountdown) onCountdown(secondsLeft);

      const interval = setInterval(() => {
        secondsLeft--;
        if (onCountdown) onCountdown(secondsLeft);
        if (secondsLeft <= 0) {
          clearInterval(interval);
          if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
            this.mediaRecorder.stop();
          }
        }
      }, 1000);
      return true;
    } catch (err) {
      console.error('Echo test recording failed:', err);
      return false;
    }
  }
}

window.diagnosticEngine = new DiagnosticEngine();
