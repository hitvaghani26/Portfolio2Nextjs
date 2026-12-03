import type { PondSettings } from './pond-settings';

export const GRAVITY = 9.81;
export const PIXELS_PER_METRE = 500;
export const SURFACE_TENSION_PER_DENSITY = 0.0728 / 1000;
export const radians = (degrees: number) => degrees * Math.PI / 180;

// Smooth saturation of Bernoulli pressure. Cursor motion is a small probe,
// not a boat: even arbitrarily fast movement cannot depress the surface more
// than 3 mm (or 2.5% of depth). Called by the actual GPU source uploader.
export function boundedPressure(speed: number, strength: number, depth: number, fish = false) {
  const cap = GRAVITY * Math.min(fish ? 0.001 : 0.003, depth * (fish ? 0.01 : 0.025));
  if (cap <= 0 || strength <= 0) return 0;
  const dynamic = 0.5 * 0.22 * strength * speed * speed;
  return cap * -Math.expm1(-dynamic / cap);
}

export function waveSpeed(depthMetres: number) {
  return Math.sqrt(GRAVITY * depthMetres);
}

export function dispersionSquared(k: number, depthMetres: number) {
  return (GRAVITY * k + SURFACE_TENSION_PER_DENSITY * k ** 3) * Math.tanh(k * depthMetres);
}

export function inverseStages(width: number, height: number) {
  const result: { axis: number; span: number; first: boolean; final: boolean }[] = [];
  for (let axis = 0; axis < 2; axis++) {
    const length = axis === 0 ? width : height;
    if (length < 2 || (length & (length - 1)) !== 0) throw new Error('FFT dimensions must be powers of two');
    for (let span = 2; span <= length; span *= 2) result.push({ axis, span, first: span === 2, final: axis === 1 && span === length });
  }
  return result;
}

// Real-valued reference for the exact modal propagator used in the shader.
// It also covers overdamped modes, avoiding timestep-dependent instability.
export function advanceMode(height: number, velocity: number, equilibrium: number, omega2: number, damping: number, dt: number) {
  const displacement = height - equilibrium;
  const beta2 = omega2 - damping * damping, beta = Math.sqrt(Math.abs(beta2));
  const c = beta < 1e-5 ? 1 : beta2 >= 0 ? Math.cos(beta * dt) : Math.cosh(beta * dt);
  const s = beta < 1e-5 ? dt : beta2 >= 0 ? Math.sin(beta * dt) / beta : Math.sinh(beta * dt) / beta;
  const decay = Math.exp(-damping * dt);
  return {
    height: equilibrium + decay * (displacement * c + (velocity + damping * displacement) * s),
    velocity: decay * (velocity * c - (omega2 * displacement + damping * velocity) * s),
  };
}

export function waveModes(settings: PondSettings) {
  const depth = settings.depth / 100;
  return [0, 1].map((index) => {
    const wavelength = settings.wavelength * (index === 0 ? 1 : 0.62);
    const direction = radians(settings.waveDirection + (index === 0 ? 0 : 35));
    const k = 2 * Math.PI / wavelength;
    const omega = Math.sqrt(dispersionSquared(k, depth));
    const amplitude = Math.min(settings.ambientStrength / 100, depth * 0.12) * (index === 0 ? 1 : 0.32);
    return [Math.cos(direction) * k, Math.sin(direction) * k, omega, amplitude];
  });
}

export function lightRay(settings: PondSettings) {
  const theta = radians(settings.lightAngle);
  const azimuth = radians(settings.lightDirection);
  return [Math.sin(theta) * Math.cos(azimuth), Math.sin(theta) * Math.sin(azimuth), -Math.cos(theta)];
}

// Snell's law for a downward incident ray and an upward surface normal.
export function refract(incident: number[], normal: number[], ior = 1.333) {
  const eta = 1 / ior;
  const dot = incident.reduce((sum, value, i) => sum + value * normal[i], 0);
  const k = 1 - eta * eta * (1 - dot * dot);
  if (k < 0) return [0, 0, -1];
  return incident.map((value, i) => eta * value - (eta * dot + Math.sqrt(k)) * normal[i]);
}

export function shadowOffset(depthMetres: number, incident: number[], ior = 1.333) {
  const ray = refract(incident, [0, 0, 1], ior);
  return { x: depthMetres * ray[0] / -ray[2], y: depthMetres * ray[1] / -ray[2] };
}

// Laplacian of an elliptical Gaussian pressure footprint. Positive pressure
// depresses the centre; surrounding displaced water forms the outward wake.
export function pressureLaplacian(x: number, y: number, vx: number, vy: number, radius: number) {
  const speed = Math.hypot(vx, vy);
  if (speed === 0) return 0;
  const ux = vx / speed, uy = vy / speed;
  const a = radius * 1.6, b = radius;
  const q = (x * ux + y * uy) / a;
  const r = (-x * uy + y * ux) / b;
  return Math.exp(-0.5 * (q * q + r * r)) * ((q * q - 1) / (a * a) + (r * r - 1) / (b * b));
}
