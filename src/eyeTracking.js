// Eye tracking integration (refactored) using WebGazer.js
import { SETTINGS } from './config.js';

export class EyeTracker {
  constructor() {
    this.isTracking = false;
    this.isCalibrated = false;
    this.isCalibrating = false;
    this.initialized = false;
    this.initPromise = null;

    // Stability + smoothing
    this.smoothed = null; // {x,y}
    this.samples = [];
    this.locked = null; // stable centroid
    this.lockFallbackStart = null; // timestamp after tracking starts

    // Callbacks
    this.onGaze = null; // (x,y)
    this.onCalibrationStateChange = null; // (bool)
    this.onGazeUpdate = null; // alias for consistency
  }

  async initWebGazer() {
    if (this.initialized) return true;
    if (this.initPromise) return this.initPromise;
    if (typeof webgazer === 'undefined') {
      console.error('WebGazer not loaded');
      return false;
    }
    this.initPromise = (async () => {
      try {
        // Configure without applyKalmanFilter to avoid conflicts
        webgazer.setRegression('ridge');
        webgazer.setTracker('TFFacemesh');
        webgazer.setGazeListener((data, ts) => this._handleRaw(data, ts));
        webgazer.showVideoPreview(true);
        webgazer.showPredictionPoints(true);
        
        await webgazer.begin();
        
        // Give TFFacemesh time to initialize
        console.log('Waiting for TFFacemesh to initialize...');
        await new Promise(resolve => setTimeout(resolve, 2000));
        // Don't pause - keep it running
        this.initialized = true;
        console.log('WebGazer initialized and running');
        return true;
      } catch (e) {
        console.error('WebGazer initialization failed', e);
        return false;
      }
    })();
    return this.initPromise;
  }

  _handleRaw(data, ts) {
    if (!data) {
      // Periodically log when we're waiting for data after calibration
      if (this.isCalibrated && !this._lastNoDataLog || Date.now() - this._lastNoDataLog > 2000) {
        console.warn('No data coming from WebGazer - tracking:', this.isTracking, 'calibrated:', this.isCalibrated);
        this._lastNoDataLog = Date.now();
      }
      return;
    }
    // Only log occasionally to reduce console spam
    if (Math.random() < 0.02) {
      console.log('WebGazer data received:', data.x.toFixed(0), data.y.toFixed(0), 'tracking:', this.isTracking, 'calibrated:', this.isCalibrated);
    }
    const a = SETTINGS.gazeEMA;
    if (!this.smoothed) {
      this.smoothed = { x: data.x, y: data.y };
    } else {
      this.smoothed.x = a * data.x + (1 - a) * this.smoothed.x;
      this.smoothed.y = a * data.y + (1 - a) * this.smoothed.y;
    }
    this.samples.push({ x: this.smoothed.x, y: this.smoothed.y });
    if (this.samples.length > 24) this.samples.shift();
    const lock = this._computeLock();
    if (lock) this.locked = lock;
    // Emit gaze when tracking is active and calibration done
    if (this.isTracking && this.isCalibrated && !this.isCalibrating) {
      // Use locked gaze if available, otherwise smoothed (always emit something)
      const emitPoint = this.locked || this.smoothed;
      console.log('EMIT CHECK - emitPoint exists:', !!emitPoint, 'locked:', !!this.locked, 'smoothed:', !!this.smoothed, 'onGazeUpdate:', !!this.onGazeUpdate, 'onGaze:', !!this.onGaze);
      if (emitPoint) {
        const gx = Math.round(emitPoint.x);
        const gy = Math.round(emitPoint.y);
        console.log('✓ Emitting gaze:', gx, gy);
        // Prefer onGazeUpdate if provided else onGaze
        if (this.onGazeUpdate) {
          this.onGazeUpdate(gx, gy);
        } else if (this.onGaze) {
          this.onGaze(gx, gy);
        } else {
          console.warn('⚠ No callback registered! Cannot emit gaze data.');
        }
      } else {
        console.warn('⚠ emitPoint is null - cannot emit');
      }
    }
  }

  _computeLock() {
    const n = this.samples.length;
    if (n < SETTINGS.lockMinSamples) return null;
    const recent = this.samples.slice(n - SETTINGS.lockMinSamples);
    let cx = 0, cy = 0;
    for (const p of recent) { cx += p.x; cy += p.y; }
    cx /= recent.length; cy /= recent.length;
    let maxd = 0;
    for (const p of recent) {
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d > maxd) maxd = d;
    }
    return maxd <= SETTINGS.lockRadiusPx ? { x: cx, y: cy } : null;
  }

  async start() {
    const ok = await this.initWebGazer();
    if (!ok) return false;
    
    // Wait for video to be ready
    console.log('Waiting for camera...');
    await this._waitForVideo();
    console.log('Camera ready');
    
    return this.calibrate();
  }
  
  async _waitForVideo() {
    return new Promise((resolve) => {
      const checkVideo = () => {
        const video = document.querySelector('video');
        if (video && video.readyState >= 2 && video.videoWidth > 0) {
          console.log('Video dimensions:', video.videoWidth, 'x', video.videoHeight);
          resolve();
        } else {
          console.log('Waiting for video... readyState:', video?.readyState, 'size:', video?.videoWidth);
          setTimeout(checkVideo, 200);
        }
      };
      // Start checking after a brief delay
      setTimeout(checkVideo, 500);
    });
  }

  async calibrate() {
    this.isCalibrating = true;
    this.isTracking = false;
    this.isCalibrated = false;
    this.samples = [];
    this.locked = null;
    webgazer.clearData();
    this.onCalibrationStateChange?.(true);
    const ui = document.getElementById('calibration');
    const progress = document.getElementById('calibrationProgress');
    ui?.classList.remove('hidden');
    const w = window.innerWidth; const h = window.innerHeight; const m = 100;
    this.points = [
      { x: m, y: m }, { x: w/2, y: m }, { x: w - m, y: m },
      { x: m, y: h/2 }, { x: w/2, y: h/2 }, { x: w - m, y: h/2 },
      { x: m, y: h - m }, { x: w/2, y: h - m }, { x: w - m, y: h - m }
    ];
    this.i = 0; this.clicks = 0;
    console.log('Starting calibration sequence, ensuring WebGazer is running...');
    try {
      webgazer.resume();
      webgazer.begin();
    } catch (e) {
      console.error('Error starting WebGazer:', e);
    }
    console.log('WebGazer should be running, showing first point');
    this._nextPoint(progress);
    return true;
  }

  _nextPoint(progress) {
    const existing = document.getElementById('calibration-point');
    existing?.remove();
    if (this.i >= this.points.length) {
      this._finishCalibration();
      return;
    }
    const p = this.points[this.i];
    progress && (progress.textContent = `Point ${this.i + 1} / ${this.points.length} (click 3×)`);
    const dot = document.createElement('div');
    dot.id = 'calibration-point';
    dot.style.cssText = `position:fixed;left:${p.x - 10}px;top:${p.y - 10}px;width:20px;height:20px;border-radius:50%;background:#ff2a2a;z-index:3000;cursor:pointer;box-shadow:0 0 10px rgba(255,42,42,.6);`;
    dot.addEventListener('click', () => {
      this.clicks++;
      webgazer.recordScreenPosition?.(p.x, p.y, 'click');
      dot.style.transform = 'scale(1.3)';
      setTimeout(() => { dot.style.transform = 'scale(1)'; }, 120);
      if (this.clicks >= 3) {
        this.clicks = 0; this.i++; this._nextPoint(progress);
      } else {
        progress && (progress.textContent = `Point ${this.i + 1} / ${this.points.length} (${this.clicks}/3)`);
      }
    });
    document.body.appendChild(dot);
  }

  _finishCalibration() {
    document.getElementById('calibration')?.classList.add('hidden');
    document.getElementById('calibration-point')?.remove();
    this.isCalibrating = false;
    this.isTracking = true;
    this.isCalibrated = true;
    console.log('Calibration complete - setting flags');
    this.onCalibrationStateChange?.(false);
    console.log('Calibration complete - active:', this.isTracking, 'calibrated:', this.isCalibrated);
    
    // Explicitly resume WebGazer and start predictions
    console.log('Resuming WebGazer...');
    try {
      webgazer.resume();
      webgazer.begin(); // Force restart predictions
      console.log('WebGazer resume called successfully');
    } catch (e) {
      console.error('Error resuming WebGazer:', e);
    }
    
    // Reset fallback timer and force immediate gaze emission if we have data
    this.lockFallbackStart = performance.now();
    const g = this.locked || this.smoothed;
    if (g) {
      const gx = Math.round(g.x);
      const gy = Math.round(g.y);
      console.log('Forcing initial gaze update:', gx, gy);
      if (this.onGazeUpdate) this.onGazeUpdate(gx, gy); else if (this.onGaze) this.onGaze(gx, gy);
    } else {
      console.warn('No smoothed gaze data available after calibration');
    }
  }

  stop() {
    if (!this.isTracking) return;
    this.isTracking = false;
    webgazer.pause();
  }

  resume() {
    if (this.isTracking) return;
    if (!this.isCalibrated) return;
    this.isTracking = true;
    webgazer.resume();
  }

  getStatus() {
    return {
      tracking: this.isTracking,
      calibrated: this.isCalibrated,
      calibrating: this.isCalibrating,
      locked: this.locked
    };
  }

  async recalibrate() {
    this.isTracking = false;
    this.smoothed = null;
    this.locked = null;
    this.samples = [];
    await this.calibrate();
  }
}
