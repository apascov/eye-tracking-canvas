// Main application orchestrator

import { CanvasEngine } from './canvasEngine.js';
import { EyeTracker } from './eyeTracking.js';
import { currentColorMode } from './config.js';



class App {
  constructor() {
    this.canvas = document.getElementById('mainCanvas');
    this.toggleModeBtn = document.getElementById('toggleMode');
    this.toggleTrackingBtn = document.getElementById('toggleTracking');
    this.statusDiv = document.getElementById('status');

    this.canvasEngine = new CanvasEngine(this.canvas);
    this.eyeTracker = new EyeTracker();

    this.currentMode = 'original';
    this.lastGazeX = null;
    this.lastGazeY = null;

    this._wireCallbacks();
    this._bindUI();
    this._startLoop();
  }
  
  /**
   * Setup UI event handlers
   */
  _wireCallbacks() {
    const gazeHandler = (x, y) => {
      this.lastGazeX = x;
      this.lastGazeY = y;
      console.log('Gaze update:', x, y, 'active:', this.canvasEngine.active);
      this.canvasEngine.updateGaze(x, y);
      this.canvasEngine.renderDirty(x, y);
    };
    // Support both alias properties from eye tracker
    this.eyeTracker.onGaze = gazeHandler;
    this.eyeTracker.onGazeUpdate = gazeHandler;
    this.eyeTracker.onCalibrationStateChange = (calibrating) => {
      this.canvasEngine.setActive(!calibrating && this.eyeTracker.isTracking);
      this._updateStatus();
      if (!calibrating) {
        // Brief status flash when calibration ends
        this.statusDiv.style.display = 'block';
        setTimeout(() => { this.statusDiv.style.display = 'none'; }, 1200);
      }
    };
  }

  _bindUI() {
    this.toggleModeBtn.addEventListener('click', () => this._toggleColorMode());
    this.toggleTrackingBtn.addEventListener('click', async () => {
      await this._toggleTracking();
    });
    document.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'm') this._toggleColorMode();
      else if (k === 't') this._toggleTracking();
      else if (k === 'c') this._recalibrate();
      else if (k === 'r') this._resetCanvas();
    });
  }
  
  /**
   * Toggle between color modes
   */
  _toggleColorMode() {
    this.currentMode = this.currentMode === 'original' ? 'chromatic' : 'original';
    this.canvasEngine.setColorMode(this.currentMode);
    const modeName = this.currentMode === 'original' ? 'Chromatic' : 'Original';
    this.toggleModeBtn.textContent = `Switch to ${modeName} Mode`;
    this._updateStatus();
  }
  
  /**
   * Toggle eye tracking on/off
   */
  async _toggleTracking() {
    const { tracking, calibrated } = this.eyeTracker.getStatus();
    if (!tracking) {
      if (!calibrated) {
        await this.eyeTracker.start();
      } else {
        this.eyeTracker.resume();
      }
    } else {
      this.eyeTracker.stop();
      this.canvasEngine.setActive(false);
    }
    this._updateStatus();
  }
  
  /**
   * Run calibration sequence
   */
  async _recalibrate() {
    this.canvasEngine.setActive(false);
    if (this.canvasEngine.gazeIndicator) {
      this.canvasEngine.gazeIndicator.style.display = 'none';
    }
    this.statusDiv.textContent = 'Recalibrating... Look at each dot carefully!';
    this.statusDiv.style.display = 'block';
    await this.eyeTracker.recalibrate();
  }
  
  /**
   * Reset canvas to initial state
   */
  _resetCanvas() {
    this.canvasEngine.reset();
  }
  
  /**
   * Update status display
   */
  _updateStatus() {
    const { tracking, calibrated, calibrating } = this.eyeTracker.getStatus();
    const trackingText = tracking ? (calibrating ? 'CALIBRATING' : 'ON') : (calibrated ? 'PAUSED' : 'OFF');
    this.statusDiv.textContent = `Tracking: ${trackingText} | Mode: ${currentColorMode.name}`;
    this.toggleTrackingBtn.textContent = tracking ? 'Pause Tracking' : (calibrated ? 'Resume Tracking' : 'Start Tracking');
  }
  
  /**
   * Main animation loop
   */
  _startLoop() {
    const tick = () => {
      // Fallback: if no direct gaze callback updates occurred (e.g., pause -> resume)
      if (this.eyeTracker.isTracking && !this.eyeTracker.isCalibrating && this.lastGazeX !== null) {
        // Optionally could add idle decay here
      }
      requestAnimationFrame(tick);
    };
    tick();
  }
}

// Wait for both DOM and WebGazer to load
function initApp() {
  if (typeof webgazer === 'undefined') {
    console.error('WebGazer failed to load. Please refresh the page.');
    document.getElementById('status').textContent = 'Error: WebGazer failed to load. Please refresh.';
    return;
  }
  new App();
}

// Initialize app when both DOM and WebGazer are ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    // Give WebGazer a moment to load from CDN
    setTimeout(initApp, 500);
  });
} else {
  setTimeout(initApp, 500);
}
