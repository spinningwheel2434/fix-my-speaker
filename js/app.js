/**
 * Fix My Speaker - Main Application Controller
 * Connects Web Audio Engine, Visualizer, Diagnostics, and Interactive UI
 */

document.addEventListener('DOMContentLoaded', () => {
  const engine = window.audioEngine;
  const visualizer = new window.AudioVisualizer('visualizerCanvas');
  const diagnostic = window.diagnosticEngine;

  // DOM Elements - Primary Controls
  const mainPlayBtn = document.getElementById('mainPlayBtn');
  const mainBtnText = document.getElementById('mainBtnText');
  const mainBtnSub = document.getElementById('mainBtnSub');
  const timerDisplay = document.getElementById('timerDisplay');
  const durationSelect = document.getElementById('durationSelect');
  const volumeSlider = document.getElementById('volumeSlider');
  const volumeValue = document.getElementById('volumeValue');
  const modeTabs = document.querySelectorAll('.mode-tab');
  const activeModeBadge = document.getElementById('activeModeBadge');
  const livePulseRing = document.getElementById('livePulseRing');

  // Manual Lab Elements
  const manualControls = document.getElementById('manualControls');
  const freqSlider = document.getElementById('freqSlider');
  const freqNumber = document.getElementById('freqNumber');
  const waveButtons = document.querySelectorAll('.wave-btn');
  const freqChips = document.querySelectorAll('.freq-chip');

  // Stereo Test Elements
  const stereoControls = document.getElementById('stereoControls');
  const panButtons = document.querySelectorAll('.pan-btn');
  const steppedTestBtn = document.getElementById('startSteppedTestBtn');
  const steppedWizard = document.getElementById('steppedWizard');
  const stepStatusText = document.getElementById('stepStatusText');
  const stepFeedbackBtns = document.getElementById('stepFeedbackBtns');
  const steppedResultCard = document.getElementById('steppedResultCard');

  // 2-Step Diagnostic Elements
  const symptomPills = document.querySelectorAll('.symptom-pill');
  const devicePills = document.querySelectorAll('.device-pill');
  const diagResult = document.getElementById('diagResult');
  const applyDiagBtn = document.getElementById('applyDiagBtn');

  // Mic Tester Elements
  const micToggleBtn = document.getElementById('micToggleBtn');
  const micMeterFill = document.getElementById('micMeterFill');
  const micDbText = document.getElementById('micDbText');
  const echoTestBtn = document.getElementById('echoTestBtn');
  const echoStatus = document.getElementById('echoStatus');

  // State Tracking
  let currentSelectedMode = 'water'; // 'water', 'dust', 'deep', 'manual', 'stereo'
  let currentWaveform = 'sine';
  let selectedSymptom = 'water';
  let selectedDevice = 'phone';
  let micActive = false;

  // Sub-panel parameters state
  let waterIntensity = 'standard';
  let dustSpeed = 9;
  let dustRange = 'standard';
  let deepDuty = 'heavy';
  let deepFreq = 130;
  let currentStereoChannel = 'center';
  let sweepStartFreq = 20;
  let sweepEndFreq = 20000;
  let sweepDuration = 10;

  // Sub-panel DOM Elements
  const waterControls = document.getElementById('waterControls');
  const dustControls = document.getElementById('dustControls');
  const deepControls = document.getElementById('deepControls');
  const waterPanelTrigger = document.getElementById('waterPanelTrigger');
  const dustPanelTrigger = document.getElementById('dustPanelTrigger');
  const deepPanelTrigger = document.getElementById('deepPanelTrigger');
  const manualPanelTrigger = document.getElementById('manualPanelTrigger');

  // Sweep DOM Elements
  const startSweepBtn = document.getElementById('startSweepBtn');
  const sweepProgressBar = document.getElementById('sweepProgressBar');
  const sweepFreqReadout = document.getElementById('sweepFreqReadout');
  const sweepPercentReadout = document.getElementById('sweepPercentReadout');

  // Stereo DOM Elements
  const alternatingTestBtn = document.getElementById('alternatingTestBtn');
  const leftSpeakerCard = document.getElementById('leftSpeakerCard');
  const rightSpeakerCard = document.getElementById('rightSpeakerCard');
  const centerSpeakerCard = document.getElementById('centerSpeakerCard');
  const leftSpeakerBadge = document.getElementById('leftSpeakerBadge');
  const rightSpeakerBadge = document.getElementById('rightSpeakerBadge');
  const centerSpeakerBadge = document.getElementById('centerSpeakerBadge');
  const bandStatusDisplay = document.getElementById('bandStatusDisplay');
  const bandButtons = document.querySelectorAll('.band-btn');

  // Helper to switch visible sub-panel
  function showActiveSubPanel(mode) {
    if (waterControls) waterControls.style.display = mode === 'water' ? 'block' : 'none';
    if (dustControls) dustControls.style.display = mode === 'dust' ? 'block' : 'none';
    if (deepControls) deepControls.style.display = mode === 'deep' ? 'block' : 'none';
    if (manualControls) manualControls.style.display = mode === 'manual' ? 'block' : 'none';
    if (stereoControls) stereoControls.style.display = mode === 'stereo' ? 'block' : 'none';
  }

  // 1. Initialize Audio Engine Callbacks
  engine.onStateChange = (isPlaying, mode) => {
    if (isPlaying) {
      mainPlayBtn.classList.add('playing');
      mainBtnText.textContent = 'STOP CLEANING';
      mainBtnSub.textContent = `Acoustic cycle active • Emitting sound`;
      livePulseRing.classList.add('active');
      visualizer.start();

      // Sync inline panel triggers
      if (waterPanelTrigger) waterPanelTrigger.innerHTML = mode === 'water' ? '<span>⏹ Stop Water Ejection</span>' : '<span>💧 Start Water Ejection (165 Hz)</span>';
      if (dustPanelTrigger) dustPanelTrigger.innerHTML = mode === 'dust' ? '<span>⏹ Stop Dust Agitation</span>' : '<span>🌪️ Start Dust & Lint Agitation</span>';
      if (deepPanelTrigger) deepPanelTrigger.innerHTML = mode === 'deep' ? '<span>⏹ Stop Deep Bursts</span>' : '<span>🔊 Start Deep Agitation Bursts</span>';
      if (manualPanelTrigger) manualPanelTrigger.innerHTML = mode === 'manual' ? '<span>⏹ Stop Manual Tone</span>' : '<span>▶ Play Manual Tone</span>';
      if (startSweepBtn) startSweepBtn.innerHTML = mode === 'sweep' ? '<span>⏹ Stop Frequency Sweep</span>' : '<span>🚀 Start Continuous Frequency Sweep</span>';
      if (alternatingTestBtn) alternatingTestBtn.innerHTML = mode === 'alternating-stereo' ? '<span>⏹ Stop Alternating Test</span>' : '<span>🔄 Start Alternating L ➔ R Sound Test</span>';
    } else {
      mainPlayBtn.classList.remove('playing');
      mainBtnText.textContent = 'START CLEANING';
      mainBtnSub.textContent = 'Click to activate acoustic frequency';
      livePulseRing.classList.remove('active');
      visualizer.stop();

      // Reset inline panel triggers
      if (waterPanelTrigger) waterPanelTrigger.innerHTML = '<span>💧 Start Water Ejection (165 Hz)</span>';
      if (dustPanelTrigger) dustPanelTrigger.innerHTML = '<span>🌪️ Start Dust & Lint Agitation</span>';
      if (deepPanelTrigger) deepPanelTrigger.innerHTML = '<span>🔊 Start Deep Agitation Bursts</span>';
      if (manualPanelTrigger) manualPanelTrigger.innerHTML = '<span>▶ Play Manual Tone</span>';
      if (startSweepBtn) startSweepBtn.innerHTML = '<span>🚀 Start Continuous Frequency Sweep</span>';
      if (alternatingTestBtn) alternatingTestBtn.innerHTML = '<span>🔄 Start Alternating L ➔ R Sound Test</span>';

      // Reset speaker card indicators if alternating stopped
      resetSpeakerVisuals();
    }
  };

  engine.onSweepProgress = (currentHz, percent) => {
    if (sweepProgressBar) sweepProgressBar.style.width = `${percent}%`;
    if (sweepFreqReadout) sweepFreqReadout.textContent = `Gliding: ${currentHz.toLocaleString()} Hz`;
    if (sweepPercentReadout) sweepPercentReadout.textContent = `${Math.round(percent)}%`;
  };

  engine.onChannelSwitch = (channel) => {
    updateSpeakerVisualState(channel);
  };

  engine.onTimerTick = (remaining, total) => {
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    timerDisplay.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  engine.onComplete = () => {
    showToast('Acoustic ejection cycle completed! Pat dry speaker grille and check audio clarity.');
    if (sweepProgressBar) sweepProgressBar.style.width = '100%';
    if (sweepFreqReadout) sweepFreqReadout.textContent = 'Sweep Complete (Passed)';
  };

  // 2. Unified Play / Stop Controller
  async function togglePlayMode(mode) {
    if (engine.isPlaying) {
      // If currently playing the requested mode, toggle off
      if (engine.currentMode === mode || (mode === 'water' && engine.currentMode === 'water')) {
        engine.stop();
        return;
      }
      // If switching to a different mode while playing, stop existing cleanly
      engine.stop();
    }

    // Switch tab visuals if target mode is different
    if (currentSelectedMode !== mode) {
      const targetTab = document.querySelector(`.mode-tab[data-mode="${mode}"]`);
      if (targetTab) {
        modeTabs.forEach(t => t.classList.remove('active'));
        targetTab.classList.add('active');
        currentSelectedMode = mode;
        activeModeBadge.textContent = targetTab.querySelector('.tab-title').textContent;
        showActiveSubPanel(mode);
      }
    }

    const duration = parseInt(durationSelect.value, 10);

    try {
      if (mode === 'water') {
        await engine.playWaterEject(duration, waterIntensity);
      } else if (mode === 'dust') {
        await engine.playDustPulse(duration, dustSpeed, dustRange);
      } else if (mode === 'deep') {
        await engine.playDeepVibration(duration, deepDuty, deepFreq);
      } else if (mode === 'manual') {
        const freq = parseFloat(freqSlider.value);
        await engine.playManual(freq, currentWaveform);
      } else if (mode === 'stereo') {
        await engine.playStereoTest(currentStereoChannel, 440);
        updateSpeakerVisualState(currentStereoChannel);
      }
    } catch (err) {
      console.error('Audio playback initiation error:', err);
      alert('Could not start Web Audio API. Please ensure your browser permits audio.');
    }
  }

  // Main Play / Stop Button Handler
  mainPlayBtn.addEventListener('click', () => {
    togglePlayMode(currentSelectedMode);
  });

  // 3. Preset Mode Tabs Switching
  modeTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      modeTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const mode = tab.dataset.mode;
      currentSelectedMode = mode;
      activeModeBadge.textContent = tab.querySelector('.tab-title').textContent;

      // Show/hide dedicated sub-panels
      showActiveSubPanel(mode);

      // If already playing, seamlessly switch mode
      if (engine.isPlaying) {
        togglePlayMode(mode);
      }
    });
  });

  // Initialize correct active sub-panel on page load
  showActiveSubPanel(currentSelectedMode);

  // 3A. Tool 1: Water Sub-panel Controls
  const waterIntensityBtns = document.querySelectorAll('#waterIntensityGroup .pill-btn');
  waterIntensityBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      waterIntensityBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      waterIntensity = btn.dataset.intensity;
      if (engine.isPlaying && currentSelectedMode === 'water') {
        const duration = parseInt(durationSelect.value, 10);
        engine.playWaterEject(duration, waterIntensity);
      }
    });
  });

  const waterDurationBtns = document.querySelectorAll('#waterDurationGroup .pill-btn');
  waterDurationBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      waterDurationBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      durationSelect.value = btn.dataset.duration;
    });
  });

  if (waterPanelTrigger) {
    waterPanelTrigger.addEventListener('click', () => togglePlayMode('water'));
  }

  // 3B. Tool 2: Dust Sub-panel Controls
  const dustSpeedBtns = document.querySelectorAll('#dustSpeedGroup .pill-btn');
  dustSpeedBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      dustSpeedBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      dustSpeed = parseInt(btn.dataset.speed, 10);
      if (engine.isPlaying && currentSelectedMode === 'dust') {
        const duration = parseInt(durationSelect.value, 10);
        engine.playDustPulse(duration, dustSpeed, dustRange);
      }
    });
  });

  const dustRangeBtns = document.querySelectorAll('#dustRangeGroup .pill-btn');
  dustRangeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      dustRangeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      dustRange = btn.dataset.range;
      if (engine.isPlaying && currentSelectedMode === 'dust') {
        const duration = parseInt(durationSelect.value, 10);
        engine.playDustPulse(duration, dustSpeed, dustRange);
      }
    });
  });

  if (dustPanelTrigger) {
    dustPanelTrigger.addEventListener('click', () => togglePlayMode('dust'));
  }

  // 3C. Tool 3: Deep Vibration Sub-panel Controls
  const deepDutyBtns = document.querySelectorAll('#deepDutyGroup .pill-btn');
  deepDutyBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      deepDutyBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      deepDuty = btn.dataset.duty;
      if (engine.isPlaying && currentSelectedMode === 'deep') {
        const duration = parseInt(durationSelect.value, 10);
        engine.playDeepVibration(duration, deepDuty, deepFreq);
      }
    });
  });

  const deepFreqBtns = document.querySelectorAll('#deepFreqGroup .pill-btn');
  deepFreqBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      deepFreqBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      deepFreq = parseInt(btn.dataset.freq, 10);
      if (engine.isPlaying && currentSelectedMode === 'deep') {
        const duration = parseInt(durationSelect.value, 10);
        engine.playDeepVibration(duration, deepDuty, deepFreq);
      }
    });
  });

  if (deepPanelTrigger) {
    deepPanelTrigger.addEventListener('click', () => togglePlayMode('deep'));
  }

  // 4. Volume Control
  volumeSlider.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    engine.setVolume(val);
    volumeValue.textContent = `${Math.round(val * 100)}%`;
  });

  // 5. Tool 4: Manual Mode Frequency Slider, Steppers, & Sweep Generator
  if (freqSlider && freqNumber) {
    const syncFreq = (val) => {
      const clampedVal = Math.max(20, Math.min(20000, parseFloat(val) || 20));
      freqSlider.value = clampedVal;
      freqNumber.value = clampedVal;
      engine.updateManualFrequency(clampedVal);
    };

    freqSlider.addEventListener('input', (e) => syncFreq(e.target.value));
    freqNumber.addEventListener('input', (e) => syncFreq(e.target.value));

    // Stepper buttons (-10Hz, -1Hz, +1Hz, +10Hz)
    document.querySelectorAll('.stepper-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const step = parseInt(btn.dataset.step, 10);
        const currentVal = parseFloat(freqSlider.value);
        syncFreq(currentVal + step);
      });
    });

    waveButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        waveButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentWaveform = btn.dataset.wave;
        engine.updateManualWaveform(currentWaveform);
      });
    });

    freqChips.forEach(chip => {
      chip.addEventListener('click', () => {
        syncFreq(chip.dataset.freq);
      });
    });

    if (manualPanelTrigger) {
      manualPanelTrigger.addEventListener('click', () => togglePlayMode('manual'));
    }

    // Sweep Range and Duration selectors
    const sweepRangeBtns = document.querySelectorAll('#sweepRangeGroup .pill-btn');
    sweepRangeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        sweepRangeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        sweepStartFreq = parseFloat(btn.dataset.start);
        sweepEndFreq = parseFloat(btn.dataset.end);
      });
    });

    const sweepDurationBtns = document.querySelectorAll('#sweepDurationGroup .pill-btn');
    sweepDurationBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        sweepDurationBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        sweepDuration = parseFloat(btn.dataset.duration);
      });
    });

    // Start / Stop Automated Continuous Frequency Sweep
    if (startSweepBtn) {
      startSweepBtn.addEventListener('click', async () => {
        if (engine.isPlaying && engine.currentMode === 'sweep') {
          engine.stop();
          return;
        }
        try {
          if (sweepProgressBar) sweepProgressBar.style.width = '0%';
          if (sweepFreqReadout) sweepFreqReadout.textContent = `Starting at ${sweepStartFreq} Hz...`;
          await engine.runContinuousSweep(sweepStartFreq, sweepEndFreq, sweepDuration);
        } catch (e) {
          console.error(e);
        }
      });
    }
  }

  // 6. Tool 5: Stereo Panning Controls, Alternating Test, and 7-Band Matrix
  function resetSpeakerVisuals() {
    if (leftSpeakerCard) leftSpeakerCard.classList.remove('active-playing');
    if (rightSpeakerCard) rightSpeakerCard.classList.remove('active-playing');
    if (centerSpeakerCard) centerSpeakerCard.classList.remove('active-playing');
    if (leftSpeakerBadge) leftSpeakerBadge.textContent = 'Idle';
    if (rightSpeakerBadge) rightSpeakerBadge.textContent = 'Idle';
    if (centerSpeakerBadge) centerSpeakerBadge.textContent = 'Center';
  }

  function updateSpeakerVisualState(channel) {
    resetSpeakerVisuals();
    if (channel === 'left') {
      if (leftSpeakerCard) leftSpeakerCard.classList.add('active-playing');
      if (leftSpeakerBadge) leftSpeakerBadge.textContent = '🔊 Emitting Left';
    } else if (channel === 'right') {
      if (rightSpeakerCard) rightSpeakerCard.classList.add('active-playing');
      if (rightSpeakerBadge) rightSpeakerBadge.textContent = '🔊 Emitting Right';
    } else {
      if (centerSpeakerCard) centerSpeakerCard.classList.add('active-playing');
      if (centerSpeakerBadge) centerSpeakerBadge.textContent = '🔊 Emitting Both';
    }
  }

  // Pan Buttons on visual speaker cards
  document.querySelectorAll('.pan-channel-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      document.querySelectorAll('.pan-channel-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentStereoChannel = btn.dataset.channel;

      try {
        await engine.playStereoTest(currentStereoChannel, 440);
        updateSpeakerVisualState(currentStereoChannel);
      } catch (e) {
        console.error(e);
      }
    });
  });

  // Automated Alternating L ➔ R Sound Test
  if (alternatingTestBtn) {
    alternatingTestBtn.addEventListener('click', async () => {
      if (engine.isPlaying && engine.currentMode === 'alternating-stereo') {
        engine.stop();
        return;
      }
      try {
        await engine.runAlternatingStereoTest(2.5, (channel) => {
          updateSpeakerVisualState(channel);
        });
      } catch (e) {
        console.error(e);
      }
    });
  }

  // Instant 7-Band Matrix
  bandButtons.forEach(btn => {
    btn.addEventListener('click', async () => {
      const freq = parseFloat(btn.dataset.freq);
      bandButtons.forEach(b => b.classList.remove('active-testing'));
      btn.classList.add('active-testing');

      if (bandStatusDisplay) {
        bandStatusDisplay.innerHTML = `<strong>Playing ${freq} Hz Tone:</strong> Listen carefully for rattling, buzzing, or muffled dampening.`;
      }

      try {
        await engine.playSingleBand(freq, 2.5);
        setTimeout(() => {
          btn.classList.remove('active-testing');
          if (bandStatusDisplay && !engine.isPlaying) {
            bandStatusDisplay.textContent = `Completed ${freq} Hz test. Click another band or launch guided wizard below.`;
          }
        }, 2600);
      } catch (e) {
        console.error(e);
      }
    });
  });

  // 7. Stepped Sweep Wizard
  if (steppedTestBtn) {
    steppedTestBtn.addEventListener('click', () => {
      steppedWizard.style.display = 'block';
      steppedResultCard.style.display = 'none';

      diagnostic.startSteppedTest(
        (bandInfo, stepNum, total) => {
          stepStatusText.innerHTML = `<strong>Step ${stepNum} of ${total}:</strong> Playing <span class="highlight-freq">${bandInfo.label}</span>. ${bandInfo.desc}`;
          stepFeedbackBtns.dataset.currentStep = stepNum - 1;
        },
        (results) => {
          steppedWizard.style.display = 'none';
          const scoreData = diagnostic.computeAcousticScore();
          renderAcousticScoreCard(scoreData);
        }
      );
    });

    // Feedback grading buttons
    document.querySelectorAll('.step-fb-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const stepIdx = parseInt(stepFeedbackBtns.dataset.currentStep || '0', 10);
        const verdict = btn.dataset.verdict;
        diagnostic.recordStepFeedback(stepIdx, verdict);
        showToast(`Logged '${verdict}' for current frequency band.`);
      });
    });
  }

  function renderAcousticScoreCard(data) {
    steppedResultCard.style.display = 'block';
    const scoreVal = document.getElementById('acousticScoreVal');
    const issuesList = document.getElementById('acousticIssuesList');

    scoreVal.textContent = `${data.score}/100`;
    scoreVal.style.color = data.score >= 80 ? '#10B981' : (data.score >= 50 ? '#F59E0B' : '#EF4444');

    issuesList.innerHTML = '';
    if (data.issues.length === 0) {
      const li = document.createElement('li');
      li.textContent = 'All 7 acoustic frequency bands passed with clear resonance and no rattles!';
      issuesList.appendChild(li);
    } else {
      data.issues.forEach(txt => {
        const li = document.createElement('li');
        li.textContent = txt;
        issuesList.appendChild(li);
      });
    }
  }

  // 8. 2-Step Quick Diagnostic Triage
  function updateDiagnosticUI() {
    const rec = diagnostic.evaluateTriage(selectedSymptom, selectedDevice);

    document.getElementById('recModeName').textContent = rec.modeName;
    document.getElementById('recCycles').textContent = rec.cycles;
    document.getElementById('recVolume').textContent = rec.volume;
    document.getElementById('recPosition').textContent = rec.position;
    document.getElementById('recRationale').textContent = rec.rationale;
    document.getElementById('recWarning').textContent = rec.warning;

    diagResult.style.display = 'block';
  }

  symptomPills.forEach(pill => {
    pill.addEventListener('click', () => {
      symptomPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      selectedSymptom = pill.dataset.symptom;
      updateDiagnosticUI();
    });
  });

  devicePills.forEach(pill => {
    pill.addEventListener('click', () => {
      devicePills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      selectedDevice = pill.dataset.device;
      updateDiagnosticUI();
    });
  });

  // Apply Diagnostic Recommendation
  if (applyDiagBtn) {
    applyDiagBtn.addEventListener('click', () => {
      const rec = diagnostic.recommendation || diagnostic.evaluateTriage(selectedSymptom, selectedDevice);

      // Select corresponding tab
      const targetTab = document.querySelector(`.mode-tab[data-mode="${rec.mode}"]`);
      if (targetTab) targetTab.click();

      // Scroll to engine
      document.getElementById('cleaner-engine').scrollIntoView({ behavior: 'smooth' });

      // Trigger engine automatically
      setTimeout(() => {
        if (!engine.isPlaying) mainPlayBtn.click();
      }, 500);

      showToast(`Selected ${rec.modeName}. Follow orientation instructions below!`);
    });
  }

  // Initial diagnostic run
  updateDiagnosticUI();

  // 9. Microphone Live Tester
  if (micToggleBtn) {
    micToggleBtn.addEventListener('click', async () => {
      if (!micActive) {
        const ok = await diagnostic.startMicMonitor((level) => {
          micMeterFill.style.width = `${level}%`;
          micDbText.textContent = `${level}% Level`;
        });
        if (ok) {
          micActive = true;
          micToggleBtn.textContent = 'Stop Microphone Monitor';
          micToggleBtn.classList.add('active-mic');
        } else {
          alert('Could not access microphone. Please grant permission in browser address bar.');
        }
      } else {
        diagnostic.stopMicMonitor();
        micActive = false;
        micMeterFill.style.width = '0%';
        micDbText.textContent = '0% Level';
        micToggleBtn.textContent = 'Start Live Microphone Test';
        micToggleBtn.classList.remove('active-mic');
      }
    });
  }

  if (echoTestBtn) {
    echoTestBtn.addEventListener('click', async () => {
      echoStatus.textContent = 'Preparing echo recorder...';
      const ok = await diagnostic.recordEcho(
        (countdown) => {
          if (countdown > 0) {
            echoStatus.textContent = `🎙️ Speak into microphone now! (${countdown}s)`;
          } else {
            echoStatus.textContent = '🔊 Playing back recording now...';
          }
        },
        (audioUrl) => {
          echoStatus.textContent = '✅ Playback finished! Did your voice sound clear or muffled?';
        }
      );
      if (!ok) {
        echoStatus.textContent = '⚠️ Microphone permission is required for loopback test.';
      }
    });
  }

  // 10. FAQ Accordions (Accessible with keyboard and ARIA)
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(item => {
    const trigger = item.querySelector('.faq-question');
    const content = item.querySelector('.faq-answer');

    trigger.addEventListener('click', () => {
      const isOpen = item.classList.contains('open');

      // Close all other accordions for clean UX
      faqItems.forEach(other => {
        if (other !== item) {
          other.classList.remove('open');
          other.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
          other.querySelector('.faq-answer').style.maxHeight = null;
        }
      });

      if (isOpen) {
        item.classList.remove('open');
        trigger.setAttribute('aria-expanded', 'false');
        content.style.maxHeight = null;
      } else {
        item.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
        content.style.maxHeight = content.scrollHeight + 'px';
      }
    });
  });

  // 11. Mobile Navigation Hamburger Menu
  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const navLinks = document.getElementById('navLinks');
  if (mobileMenuBtn && navLinks) {
    const closeMobileNav = () => {
      navLinks.classList.remove('nav-open');
      mobileMenuBtn.setAttribute('aria-expanded', 'false');
    };

    mobileMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const expanded = mobileMenuBtn.getAttribute('aria-expanded') === 'true';
      mobileMenuBtn.setAttribute('aria-expanded', !expanded);
      navLinks.classList.toggle('nav-open');
    });

    // Close on link click
    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', closeMobileNav);
    });

    // Close on clicking outside
    document.addEventListener('click', (e) => {
      if (navLinks.classList.contains('nav-open') && !navLinks.contains(e.target) && !mobileMenuBtn.contains(e.target)) {
        closeMobileNav();
      }
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navLinks.classList.contains('nav-open')) {
        closeMobileNav();
      }
    });
  }

  // 12. Toast Notification Helper
  function showToast(msg) {
    let toast = document.getElementById('appToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'appToast';
      toast.className = 'app-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3500);
  }
});
