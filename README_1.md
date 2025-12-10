# Gaze-Based Canvas Color Transformer

An interactive art installation for browser environments that tracks user gaze using a webcam and slowly transforms the canvas colors based on where the user looks. This project uses MediaPipe's Iris tracking with TensorFlow.js to achieve real-time, calibration-free eye tracking.

## Overview

This project creates a blank HTML5 canvas. As the user looks at specific regions on the screen, those areas change color **very gradually**, progressing through a specific color path:

```
white → grey → black → red → green → blue → orange
```

The system uses the webcam to infer gaze position with MediaPipe FaceMesh/Iris via TensorFlow.js, and applies a controlled transition effect based on gaze dwell time.

## Key Features

* Real-time webcam gaze tracking using **MediaPipe FaceMesh + Iris**
* No user-specific calibration required
* Fully browser-based (runs in modern versions of Chrome, Firefox, Safari, Edge)
* Adjustable speed of color change via a single configuration parameter
* Designed for both laptop screens and exhibition setups

---

## How It Works

1. **Webcam Feed**: The user grants access to their webcam.
2. **Face + Iris Detection**: MediaPipe detects facial landmarks and iris position.
3. **Gaze Estimation**: Iris center and eye corners are used to estimate screen gaze point.
4. **Heatmap Layer**: The canvas tracks gaze hit locations and accumulates 'gaze time' per pixel.
5. **Color Transition**: Pixels gradually shift along a color sequence based on cumulative attention.

---

## Setup Instructions

### 1. Install Dependencies

You can use a bundler (like Vite/Webpack) or plain HTML+JS. Here is a minimal HTML setup:

```html
<script src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-core"></script>
<script src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-converter"></script>
<script src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-backend-webgl"></script>
<script src="https://cdn.jsdelivr.net/npm/@tensorflow-models/face-landmarks-detection"></script>
```

### 2. Initialize the Model

```js
import * as tf from '@tensorflow/tfjs-core';
import * as faceLandmarksDetection from '@tensorflow-models/face-landmarks-detection';

await tf.setBackend('webgl');
await tf.ready();

const model = await faceLandmarksDetection.load(
  faceLandmarksDetection.SupportedPackages.mediapipeFacemesh,
  {
    maxFaces: 1,
    refineLandmarks: true, // Required for iris detection
  }
);
```

### 3. Capture Webcam Input

```js
const video = document.createElement('video');
navigator.mediaDevices.getUserMedia({ video: true }).then(stream => {
  video.srcObject = stream;
  video.play();
});
```

### 4. Estimate Gaze

```js
async function detectGaze() {
  const predictions = await model.estimateFaces({ input: video });

  if (predictions.length > 0) {
    const keypoints = predictions[0].scaledMesh;
    const leftIris = keypoints[468];
    const rightIris = keypoints[473];

    // Custom logic to infer gaze direction from iris positions
    const [x, y] = mapToScreen(leftIris, rightIris); // You define this mapping
    updateCanvas(x, y);
  }

  requestAnimationFrame(detectGaze);
}
```

---

## Configuration

### Change Color Transition Speed

```js
const COLOR_SPEED = 0.001; // lower = slower transition
```

This value controls how fast each pixel shifts through the color sequence when observed. You can experiment to find the most expressive speed for your installation.

---

## Exhibition Setup Notes

* Place users at a fixed, clearly marked spot in front of a webcam (50–80 cm distance).
* Use consistent, even lighting to improve eye tracking accuracy.
* Screen/camera geometry can be pre-measured for more accurate gaze-to-canvas mapping.

---

## Resources

* [MediaPipe FaceMesh Docs](https://google.github.io/mediapipe/solutions/face_mesh)
* [TensorFlow.js Model API](https://github.com/tensorflow/tfjs-models/tree/master/face-landmarks-detection)
* [Iris Landmark Overview](https://blog.tensorflow.org/2020/11/iris-landmark-tracking-in-browser-with-MediaPipe-and-TensorFlowJS.html)

---

## License

MIT. Feel free to use and adapt for your exhibitions, interactive media, or experiments.

---

## Authors

Developed by [Your Name] for "The Presentists" March 2026 exhibition.
