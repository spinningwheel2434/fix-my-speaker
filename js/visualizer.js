/**
 * Fix My Speaker - Real-Time Canvas Audio Visualizer
 * Dual-mode visualization: Time-domain Oscilloscope & Frequency Spectrum Bars
 * with physical acoustic displacement pressure rings.
 */

class AudioVisualizer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.animationId = null;
    this.mode = 'combined'; // 'combined', 'waveform', 'bars'

    // Buffers for AnalyserNode data
    this.timeData = null;
    this.freqData = null;

    // Visual styles matching brand: #245B78 (Ocean Blue) and accents
    this.primaryColor = '#245B78';
    this.accentColor = '#4FACFE';
    this.highlightColor = '#00F2FE';
    this.glowColor = 'rgba(79, 172, 254, 0.4)';
    this.softWhite = '#F0F6F8';

    this.pulsePhase = 0;
    this.initCanvasSize();
    window.addEventListener('resize', () => this.initCanvasSize());
  }

  initCanvasSize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.width = rect.width || 600;
    this.height = rect.height || 180;
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.ctx.scale(dpr, dpr);
    this.drawIdle();
  }

  start() {
    if (this.animationId) cancelAnimationFrame(this.animationId);

    const analyser = window.audioEngine?.analyser;
    if (analyser) {
      this.timeData = new Uint8Array(analyser.fftSize);
      this.freqData = new Uint8Array(analyser.frequencyBinCount);
    }

    const render = () => {
      this.renderFrame();
      this.animationId = requestAnimationFrame(render);
    };
    render();
  }

  stop() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this.drawIdle();
  }

  drawIdle() {
    if (!this.ctx) return;
    this.ctx.clearRect(0, 0, this.width, this.height);

    // Subtle baseline
    this.ctx.strokeStyle = 'rgba(36, 91, 120, 0.15)';
    this.ctx.lineWidth = 1.5;
    this.ctx.setLineDash([6, 6]);
    this.ctx.beginPath();
    this.ctx.moveTo(0, this.height / 2);
    this.ctx.lineTo(this.width, this.height / 2);
    this.ctx.stroke();
    this.ctx.setLineDash([]);

    // Soft text hint
    this.ctx.fillStyle = 'rgba(36, 91, 120, 0.45)';
    this.ctx.font = '500 13px system-ui, -apple-system, sans-serif';
    this.ctx.textAlign = 'center';
    this.ctx.fillText('Acoustic Resonance Visualizer • Ready to Eject', this.width / 2, this.height / 2 + 5);
  }

  renderFrame() {
    const analyser = window.audioEngine?.analyser;
    if (!analyser || !this.ctx) return;

    if (!this.timeData || this.timeData.length !== analyser.fftSize) {
      this.timeData = new Uint8Array(analyser.fftSize);
    }
    if (!this.freqData || this.freqData.length !== analyser.frequencyBinCount) {
      this.freqData = new Uint8Array(analyser.frequencyBinCount);
    }

    analyser.getByteTimeDomainData(this.timeData);
    analyser.getByteFrequencyData(this.freqData);

    this.ctx.clearRect(0, 0, this.width, this.height);

    // Calculate overall RMS/energy
    let sum = 0;
    for (let i = 0; i < this.freqData.length; i++) {
      sum += this.freqData[i];
    }
    const avgEnergy = sum / this.freqData.length;
    this.pulsePhase += 0.05 + (avgEnergy / 255) * 0.1;

    // Draw Frequency Bars in background (soft bars)
    this.drawFrequencyBars(avgEnergy);

    // Draw Acoustic Waveform in foreground
    this.drawWaveform();

    // Draw Dynamic Sound Chamber Pressure Indicator if energy is high
    if (avgEnergy > 10) {
      this.drawPressurePills(avgEnergy);
    }
  }

  drawFrequencyBars(avgEnergy) {
    const numBars = 36;
    const barSpacing = 4;
    const totalSpacing = (numBars - 1) * barSpacing;
    const barWidth = (this.width - 40 - totalSpacing) / numBars;
    const startX = 20;

    const step = Math.floor(this.freqData.length / numBars / 2); // focus on low-to-mid audible range

    for (let i = 0; i < numBars; i++) {
      const val = this.freqData[i * step] || 0;
      const percent = val / 255;
      const barHeight = Math.max(3, percent * (this.height * 0.7));
      const x = startX + i * (barWidth + barSpacing);
      const y = this.height - barHeight - 10;

      // Gradient color based on intensity
      const grad = this.ctx.createLinearGradient(0, y, 0, this.height);
      grad.addColorStop(0, '#00F2FE');
      grad.addColorStop(0.5, '#4FACFE');
      grad.addColorStop(1, 'rgba(36, 91, 120, 0.15)');

      this.ctx.fillStyle = grad;
      this.ctx.beginPath();
      if (this.ctx.roundRect) {
        this.ctx.roundRect(x, y, barWidth, barHeight, [3, 3, 0, 0]);
      } else {
        this.ctx.rect(x, y, barWidth, barHeight);
      }
      this.ctx.fill();
    }
  }

  drawWaveform() {
    this.ctx.save();
    this.ctx.lineWidth = 2.8;
    this.ctx.strokeStyle = '#00F2FE';
    this.ctx.shadowColor = '#00B4D8';
    this.ctx.shadowBlur = 14;

    this.ctx.beginPath();
    const sliceWidth = this.width / this.timeData.length;
    let x = 0;

    for (let i = 0; i < this.timeData.length; i++) {
      const v = this.timeData[i] / 128.0; // [0, 2]
      const y = (v * this.height) / 2;

      if (i === 0) {
        this.ctx.moveTo(x, y);
      } else {
        this.ctx.lineTo(x, y);
      }
      x += sliceWidth;
    }

    this.ctx.stroke();
    this.ctx.restore();
  }

  drawPressurePills(energy) {
    const intensity = Math.min(100, Math.round((energy / 120) * 100));
    this.ctx.fillStyle = '#48CAE4';
    this.ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    this.ctx.textAlign = 'right';
    this.ctx.fillText(`Acoustic Thrust: ${intensity}% SPL`, this.width - 20, 24);
  }
}

window.AudioVisualizer = AudioVisualizer;
