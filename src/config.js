// Configuration for Eye-Driven Chromatic Drift

export const SETTINGS = {
  // Gaze influence area
  gazeRadius: 25,

  // Color drift speed (t increment per frame at center)
  driftRate: 0.01,

  // Idle behavior (not used yet, placeholder for decay logic)
  idleDecay: 0.0,

  // Color interpolation space
  interpolationSpace: "LAB",

  // Performance trade-off (1 = full resolution)
  updateResolution: 2,

  // Raw gaze smoothing (EMA alpha for pre-lock smoothing)
  gazeEMA: 0.7,

  // Lock logic: stability window (samples + radius)
  lockRadiusPx: 90,
  lockMinSamples: 5,

  // Fallback: if no stable lock after this delay, use smoothed gaze directly
  fallbackLockDelayMs: 2500,

  // Optional debug visual indicator of applied gaze
  showGazeIndicator: true,

  // Background image settings
  backgroundMode: 'white',  // 'white' or 'image'
  currentImage: null,       // Path to current background image

  // Ignore stale predictions (disabled - timestamp check was too aggressive)
  // maxPredictionAgeMs: 120,

  // Whether to attempt Kalman filter (ignored if API missing)
  applyKalmanFilter: true
};

// Color mode: ORIGINAL
export const COLOR_MODE_ORIGINAL = {
  name: "Original",
  points: [
    "#FFFFFF", // white
    "#000000", // black
    "#FF0000", // red
    "#00FF00", // green
    "#0000FF", // blue
    "#FF8800", // orange
  ]
};

// Color mode: CHROMATIC (avoiding white/black extremes)
export const COLOR_MODE_CHROMATIC = {
  name: "Chromatic",
  points: [
    "#FF0000", // red
    "#FF00FF", // magenta
    "#0000FF", // blue
    "#00FFFF", // cyan
    "#00FF00", // green
    "#FFFF00", // yellow
    "#FF8800", // orange
  ]
};

export const COLOR_MODES = {
  original: COLOR_MODE_ORIGINAL,
  chromatic: COLOR_MODE_CHROMATIC
};

// Current active mode (will be switched at runtime)
export let currentColorMode = COLOR_MODE_ORIGINAL;

export function setColorMode(modeName) {
  currentColorMode = COLOR_MODES[modeName];
  return currentColorMode;
}
