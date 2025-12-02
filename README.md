# Eye-Driven Chromatic Drift  
Interactive Web Artwork for "Present Perfect" (March Exhibition)

## Concept
The webpage begins as a blank white field. A camera-based gaze tracker detects where the viewer is looking. Wherever the gaze rests, that region of the canvas undergoes **extremely slow, continuous colour drift**.

## ✅ Implementation Complete

### How to Run
1. Open `index.html` in a modern web browser (Chrome/Edge recommended for WebGazer.js)
2. Click "Start Tracking" and complete the calibration (click each red dot 3 times)
3. Your gaze will now create slow color transitions wherever you look
4. Press "M" or click the button to switch between Original and Chromatic color modes

### Keyboard Shortcuts
- **T** - Toggle eye tracking on/off
- **M** - Switch color modes (Original ↔ Chromatic)
- **C** - Recalibrate eye tracking
- **R** - Reset canvas to white

### Dependencies
- **WebGazer.js** - Loaded from CDN for camera-based eye tracking
- No build tools required - runs directly in browser

Each pixel cycles through a closed loop:

white → black → red → green → blue → orange → white → …

Importantly, the transitions are **not discrete**. Every segment is a full gradient, for example:

white → light-grey → grey → dark-grey → black.

Then:

black → deep-red → saturated red → orange-red → red-tinted → true red.

And so on through the entire continuous colour space. The artwork becomes a sedimentation of collective attention, where colour records time spent looking, not movement itself.

## Technical Overview
### Colour Transition Engine (Continuous)
Each pixel stores:
- `t`: a continuous value in `[0, 1)` representing position along the global colour cycle  
- `speed`: added increment when the gaze hits this pixel, extremely small  
- Color at any time is computed by interpolating between colour anchors using linear interpolation (Lerp) in RGB or smooth interpolation in Lab/HSV for nicer gradients.

The global palette is defined as a loop:

```js
const COLOR_POINTS = [
  "#ffffff", // white
  "#000000", // black
  "#ff0000", // red
  "#00ff00", // green
  "#0000ff", // blue
  "#ff8800", // orange
];

The pixel's t moves forward slowly. For example:

t = 0.0 → white

t = 0.1 → early greyish tone

t = 0.2 → darker grey

t = 0.3 → nearly black

…

then smoothly into red, green, blue, orange, and looping back.

Adjustable Parameters (For Tuning Speed)

Put these at the top of config.js:

Adjustable Parameters (For Tuning Speed)

Put these at the top of config.js:

export const SETTINGS = {
  gazeRadius: 20,          // px influenced around gaze point
  driftRate: 0.00002,      // how fast t increases per frame when gazed at
  idleDecay: 0.0,          // optional: revert when not seen (0 keeps it permanent)
  interpolationSpace: "LAB" // allows smoother perceptual gradients if using color.js
};

To make transitions slower or faster, you only adjust driftRate.
This gives you absolute control over how “patient” the artwork feels.

How the System Updates Colours

Eye tracker sends coordinates (x, y).

For all pixels in a radius around (x, y):

Increase their t value by driftRate.

Wrap t back into [0, 1) when looping around the cycle.

Convert t into the correct anchor segment and interpolate colours.

Draw pixel.

This produces extremely slow continuous shifts. Colour changes become visible only after several seconds or even minutes, depending on the chosen constants.

File Structure

project/
  index.html
  style.css
  src/
    main.js
    eyeTracking.js
    canvasEngine.js
    color.js (Lerp/interpolation helpers)
    config.js
  README.md
