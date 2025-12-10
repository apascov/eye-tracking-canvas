// Canvas rendering engine with optimized pixel state management

import { getColorAtPosition } from './color.js';
import { SETTINGS, currentColorMode, setColorMode } from './config.js';

export class CanvasEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    // Set canvas to window size
    this.resize();
    
    // Pixel state storage (Float32Array for performance)
    this.width = canvas.width;
    this.height = canvas.height;
    this.pixelCount = this.width * this.height;
    
    // Store t value for each pixel (position in color cycle)
    this.tValues = new Float32Array(this.pixelCount);
    
    // Image data for efficient pixel manipulation
    this.imageData = this.ctx.createImageData(this.width, this.height);
    
    // Active flag gates updates during calibration / pause
    this.active = true;

    // Background image support
    this.backgroundImage = null;
    this.backgroundMode = SETTINGS.backgroundMode;

    // Optional gaze indicator element
    this.gazeIndicator = null;
    if (SETTINGS.showGazeIndicator) {
      this.gazeIndicator = document.createElement('div');
      this.gazeIndicator.style.cssText = 'position:fixed;width:20px;height:20px;border:3px solid rgba(0,255,150,0.8);border-radius:50%;pointer-events:none;z-index:9999;display:none;box-shadow:0 0 10px rgba(0,255,150,0.5);transition:left 0.1s ease-out,top 0.1s ease-out';
      document.body.appendChild(this.gazeIndicator);
    }

    // Initialize to white
    this.initializeCanvas();
    
    // Bind resize handler
    window.addEventListener('resize', () => this.resize());
  }
  
  /**
   * Initialize canvas to white (t = 0)
   */
  initializeCanvas() {
    if (this.backgroundMode === 'image' && this.backgroundImage) {
      // Draw background image
      this.ctx.drawImage(this.backgroundImage, 0, 0, this.width, this.height);
      // Get image data for manipulation
      this.imageData = this.ctx.getImageData(0, 0, this.width, this.height);
    } else {
      // Fill with white
      for (let i = 0; i < this.imageData.data.length; i += 4) {
        this.imageData.data[i] = 255;     // R
        this.imageData.data[i + 1] = 255; // G
        this.imageData.data[i + 2] = 255; // B
        this.imageData.data[i + 3] = 255; // A
      }
      this.ctx.putImageData(this.imageData, 0, 0);
    }
  }
  
  /**
   * Resize canvas to window size
   */
  resize() {
    const oldWidth = this.width;
    const oldHeight = this.height;
    const oldTValues = this.tValues;
    
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.width = this.canvas.width;
    this.height = this.canvas.height;
    this.pixelCount = this.width * this.height;
    
    // Create new t values array
    const newTValues = new Float32Array(this.pixelCount);
    
    // Copy old values if they exist (with scaling)
    if (oldTValues && oldWidth && oldHeight) {
      const scaleX = oldWidth / this.width;
      const scaleY = oldHeight / this.height;
      
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          const oldX = Math.floor(x * scaleX);
          const oldY = Math.floor(y * scaleY);
          const oldIndex = oldY * oldWidth + oldX;
          const newIndex = y * this.width + x;
          
          if (oldIndex < oldTValues.length) {
            newTValues[newIndex] = oldTValues[oldIndex];
          }
        }
      }
    }
    
    this.tValues = newTValues;
    this.imageData = this.ctx.createImageData(this.width, this.height);
    this.render();
  }
  
  /**
   * Enable / disable updates
   */
  setActive(flag) {
    this.active = !!flag;
    if (this.gazeIndicator) {
      this.gazeIndicator.style.display = flag ? 'block' : 'none';
    }
  }

  /**
   * Switch color mode and force full re-render
   */
  setColorMode(modeName) {
    setColorMode(modeName);
    this.render();
  }

  /**
   * Update pixels around gaze point (only if active)
   */
  updateGaze(x, y) {
    if (!this.active) return;
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    if (this.gazeIndicator) {
      this.gazeIndicator.style.display = 'block';
      this.gazeIndicator.style.left = (x - 10) + 'px';
      this.gazeIndicator.style.top = (y - 10) + 'px';
    }
    
    const radius = SETTINGS.gazeRadius;
    const radiusSq = radius * radius;
    const resolution = SETTINGS.updateResolution;
    
    // Update pixels in circular region around gaze
    const minX = Math.max(0, Math.floor(x - radius));
    const maxX = Math.min(this.width - 1, Math.floor(x + radius));
    const minY = Math.max(0, Math.floor(y - radius));
    const maxY = Math.min(this.height - 1, Math.floor(y + radius));
    
    for (let py = minY; py <= maxY; py += resolution) {
      for (let px = minX; px <= maxX; px += resolution) {
        const dx = px - x;
        const dy = py - y;
        const distSq = dx * dx + dy * dy;
        
        if (distSq <= radiusSq) {
          const index = py * this.width + px;
          
          // Increase t value (with falloff based on distance)
          const falloff = 1.0 - (distSq / radiusSq);
          this.tValues[index] += SETTINGS.driftRate * falloff;
          
          // Wrap around [0, 1)
          if (this.tValues[index] >= 1.0) {
            this.tValues[index] -= 1.0;
          }
          
          // Update surrounding pixels if using resolution > 1
          if (resolution > 1) {
            for (let oy = 0; oy < resolution && py + oy < this.height; oy++) {
              for (let ox = 0; ox < resolution && px + ox < this.width; ox++) {
                const fillIndex = (py + oy) * this.width + (px + ox);
                this.tValues[fillIndex] = this.tValues[index];
              }
            }
          }
        }
      }
    }
  }
  
  /**
   * Render all pixels based on current t values
   */
  render() {
    const colorPoints = currentColorMode.points;
    const space = SETTINGS.interpolationSpace;
    
    // Update image data
    for (let i = 0; i < this.pixelCount; i++) {
      const t = this.tValues[i];
      const rgb = getColorAtPosition(t, colorPoints, space);
      
      const dataIndex = i * 4;
      this.imageData.data[dataIndex] = rgb.r;
      this.imageData.data[dataIndex + 1] = rgb.g;
      this.imageData.data[dataIndex + 2] = rgb.b;
      this.imageData.data[dataIndex + 3] = 255;
    }
    
    // Draw to canvas
    this.ctx.putImageData(this.imageData, 0, 0);
  }
  
  /**
   * Optimized render that only updates dirty regions
   * (called when gaze is active)
   */
  renderDirty(x, y) {
    if (!this.active) return;
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    
    const radius = SETTINGS.gazeRadius + 5; // Slightly larger for visual smoothness
    const colorPoints = currentColorMode.points;
    const space = SETTINGS.interpolationSpace;
    
    const minX = Math.max(0, Math.floor(x - radius));
    const maxX = Math.min(this.width - 1, Math.floor(x + radius));
    const minY = Math.max(0, Math.floor(y - radius));
    const maxY = Math.min(this.height - 1, Math.floor(y + radius));
    
    // Update only the dirty region
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const i = py * this.width + px;
        const t = this.tValues[i];
        const rgb = getColorAtPosition(t, colorPoints, space);
        
        const dataIndex = i * 4;
        this.imageData.data[dataIndex] = rgb.r;
        this.imageData.data[dataIndex + 1] = rgb.g;
        this.imageData.data[dataIndex + 2] = rgb.b;
        this.imageData.data[dataIndex + 3] = 255;
      }
    }
    
    // Put only dirty region
    const dirtyImageData = this.ctx.createImageData(maxX - minX + 1, maxY - minY + 1);
    let destIndex = 0;
    
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const srcIndex = (py * this.width + px) * 4;
        dirtyImageData.data[destIndex++] = this.imageData.data[srcIndex];
        dirtyImageData.data[destIndex++] = this.imageData.data[srcIndex + 1];
        dirtyImageData.data[destIndex++] = this.imageData.data[srcIndex + 2];
        dirtyImageData.data[destIndex++] = this.imageData.data[srcIndex + 3];
      }
    }
    
    this.ctx.putImageData(dirtyImageData, minX, minY);
  }
  
  /**
   * Reset canvas to initial state
   */
  reset() {
    this.tValues.fill(0);
    this.initializeCanvas();
    if (this.gazeIndicator) this.gazeIndicator.style.display = 'none';
  }
}
