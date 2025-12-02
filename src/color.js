// Color interpolation utilities for smooth transitions

/**
 * Converts hex color to RGB
 */
export function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}

/**
 * Converts RGB to hex
 */
export function rgbToHex(r, g, b) {
  return "#" + [r, g, b].map(x => {
    const hex = Math.round(x).toString(16);
    return hex.length === 1 ? "0" + hex : hex;
  }).join("");
}

/**
 * Convert RGB to LAB color space
 */
export function rgbToLab(r, g, b) {
  // Normalize RGB to 0-1
  r = r / 255;
  g = g / 255;
  b = b / 255;

  // Convert to linear RGB
  r = r > 0.04045 ? Math.pow((r + 0.055) / 1.055, 2.4) : r / 12.92;
  g = g > 0.04045 ? Math.pow((g + 0.055) / 1.055, 2.4) : g / 12.92;
  b = b > 0.04045 ? Math.pow((b + 0.055) / 1.055, 2.4) : b / 12.92;

  // Convert to XYZ
  let x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) * 100;
  let y = (r * 0.2126729 + g * 0.7151522 + b * 0.0721750) * 100;
  let z = (r * 0.0193339 + g * 0.1191920 + b * 0.9503041) * 100;

  // Normalize for D65 illuminant
  x = x / 95.047;
  y = y / 100.000;
  z = z / 108.883;

  // Convert to LAB
  x = x > 0.008856 ? Math.pow(x, 1/3) : (7.787 * x) + 16/116;
  y = y > 0.008856 ? Math.pow(y, 1/3) : (7.787 * y) + 16/116;
  z = z > 0.008856 ? Math.pow(z, 1/3) : (7.787 * z) + 16/116;

  return {
    l: (116 * y) - 16,
    a: 500 * (x - y),
    b: 200 * (y - z)
  };
}

/**
 * Convert LAB to RGB
 */
export function labToRgb(l, a, b) {
  // Convert LAB to XYZ
  let y = (l + 16) / 116;
  let x = a / 500 + y;
  let z = y - b / 200;

  x = 0.95047 * ((x * x * x > 0.008856) ? x * x * x : (x - 16/116) / 7.787);
  y = 1.00000 * ((y * y * y > 0.008856) ? y * y * y : (y - 16/116) / 7.787);
  z = 1.08883 * ((z * z * z > 0.008856) ? z * z * z : (z - 16/116) / 7.787);

  // Convert XYZ to RGB
  let r = x *  3.2404542 + y * -1.5371385 + z * -0.4985314;
  let g = x * -0.9692660 + y *  1.8760108 + z *  0.0415560;
  let b2 = x *  0.0556434 + y * -0.2040259 + z *  1.0572252;

  // Convert to sRGB
  r = r > 0.0031308 ? 1.055 * Math.pow(r, 1/2.4) - 0.055 : 12.92 * r;
  g = g > 0.0031308 ? 1.055 * Math.pow(g, 1/2.4) - 0.055 : 12.92 * g;
  b2 = b2 > 0.0031308 ? 1.055 * Math.pow(b2, 1/2.4) - 0.055 : 12.92 * b2;

  return {
    r: Math.max(0, Math.min(255, r * 255)),
    g: Math.max(0, Math.min(255, g * 255)),
    b: Math.max(0, Math.min(255, b2 * 255))
  };
}

/**
 * Linear interpolation between two values
 */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Interpolate between two colors in RGB space
 */
export function lerpRGB(color1, color2, t) {
  const c1 = hexToRgb(color1);
  const c2 = hexToRgb(color2);
  
  return {
    r: lerp(c1.r, c2.r, t),
    g: lerp(c1.g, c2.g, t),
    b: lerp(c1.b, c2.b, t)
  };
}

/**
 * Interpolate between two colors in LAB space (perceptually uniform)
 */
export function lerpLAB(color1, color2, t) {
  const c1 = hexToRgb(color1);
  const c2 = hexToRgb(color2);
  
  const lab1 = rgbToLab(c1.r, c1.g, c1.b);
  const lab2 = rgbToLab(c2.r, c2.g, c2.b);
  
  const labMix = {
    l: lerp(lab1.l, lab2.l, t),
    a: lerp(lab1.a, lab2.a, t),
    b: lerp(lab1.b, lab2.b, t)
  };
  
  return labToRgb(labMix.l, labMix.a, labMix.b);
}

/**
 * Get color at position t along the color cycle
 * @param {number} t - Position in cycle [0, 1)
 * @param {Array<string>} colorPoints - Array of hex color strings
 * @param {string} space - "RGB" or "LAB"
 */
export function getColorAtPosition(t, colorPoints, space = "LAB") {
  // Ensure t wraps around
  t = t % 1;
  if (t < 0) t += 1;
  
  const numSegments = colorPoints.length;
  const segmentSize = 1.0 / numSegments;
  
  // Find which segment we're in
  const segmentIndex = Math.floor(t / segmentSize);
  const localT = (t % segmentSize) / segmentSize;
  
  // Get colors for this segment
  const color1 = colorPoints[segmentIndex];
  const color2 = colorPoints[(segmentIndex + 1) % numSegments];
  
  // Interpolate
  const rgb = space === "LAB" 
    ? lerpLAB(color1, color2, localT)
    : lerpRGB(color1, color2, localT);
  
  return rgb;
}

/**
 * Get color as hex string
 */
export function getColorHex(t, colorPoints, space = "LAB") {
  const rgb = getColorAtPosition(t, colorPoints, space);
  return rgbToHex(rgb.r, rgb.g, rgb.b);
}

/**
 * Smooth step function for easing
 */
export function smoothstep(t) {
  return t * t * (3 - 2 * t);
}
