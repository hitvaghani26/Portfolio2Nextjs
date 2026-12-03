import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

async function moduleAt(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}
const { GRAVITY, boundedPressure, waveSpeed, dispersionSquared, inverseStages, advanceMode, waveModes, lightRay, refract, shadowOffset, pressureLaplacian } = await moduleAt('../app/lib/pond-physics.ts');
const { defaultPondSettings } = await moduleAt('../app/lib/pond-settings.ts');
const close = (a, b, epsilon = 1e-10) => assert.ok(Math.abs(a - b) < epsilon, `${a} differs from ${b}`);

test('cursor energy stays bounded even during fast repeated sweeps', () => {
  for (const depth of [0.02, 0.06, 0.12, 0.18]) {
    let previous = 0;
    for (const speed of [0, 0.05, 0.1, 0.5, 1, 5, 20, 1000]) {
      const pressure = boundedPressure(speed, 3, depth);
      assert.ok(pressure >= previous);
      assert.ok(pressure / GRAVITY <= Math.min(0.003, depth * 0.025) + 1e-12);
      previous = pressure;
    }
    assert.equal(boundedPressure(1000, 0, depth), 0);
    assert.equal(boundedPressure(0, 1, depth), 0);
    assert.ok(boundedPressure(1000, 3, depth, true) < previous);
  }
});

test('quadrupling physical depth doubles shallow-water propagation speed', () => {
  close(waveSpeed(0.08) / waveSpeed(0.02), 2);
});

test('finite-depth dispersion produces different speeds for different wavelengths', () => {
  const long = Math.sqrt(dispersionSquared(2, 0.06)) / 2;
  const short = Math.sqrt(dispersionSquared(40, 0.06)) / 40;
  assert.ok(short < long);
  close(Math.sqrt(dispersionSquared(0.001, 0.06)) / 0.001, waveSpeed(0.06), 1e-7);
});

test('ambient modes satisfy finite-depth dispersion and the small-amplitude limit', () => {
  const settings = { ...defaultPondSettings, depth: 2, ambientStrength: 1.2 };
  const modes = waveModes(settings);
  for (const [kx, ky, omega, amplitude] of modes) {
    const k = Math.hypot(kx, ky);
    close(omega * omega, dispersionSquared(k, settings.depth / 100));
    assert.ok(amplitude <= 0.12 * settings.depth / 100);
  }
  assert.ok(waveModes({ ...settings, ambientStrength: 0 }).every((mode) => mode[3] === 0));
});

test('moving pressure rotates with velocity and depresses the bow footprint', () => {
  const horizontal = pressureLaplacian(0.03, 0.05, 1, 0, 0.08);
  const vertical = pressureLaplacian(-0.05, 0.03, 0, 1, 0.08);
  close(horizontal, vertical);
  assert.ok(pressureLaplacian(0, 0, 1, 0, 0.08) < 0);
  assert.equal(pressureLaplacian(0, 0, 0, 0, 0.08), 0);
});

test('pressure forcing displaces water without adding net volume', () => {
  const radius = 0.08, a = radius * 1.6, b = radius;
  const n = 240, dx = 12 * a / n, dy = 12 * b / n;
  let integral = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    integral += pressureLaplacian(-6 * a + (x + 0.5) * dx, -6 * b + (y + 0.5) * dy, 1, 0, radius) * dx * dy;
  }
  assert.ok(Math.abs(integral) < 0.00001);
});

test('Snell refraction preserves unit length and bends light toward the normal', () => {
  const incident = [Math.sin(Math.PI / 4), 0, -Math.cos(Math.PI / 4)];
  const transmitted = refract(incident, [0, 0, 1]);
  close(Math.hypot(...transmitted), 1);
  close(incident[0], 1.333 * transmitted[0]);
  assert.ok(transmitted[0] < incident[0]);
});

test('shadow offset scales with depth and rotates with light, not fish orientation', () => {
  const ray = lightRay({ ...defaultPondSettings, lightDirection: 0 });
  const shallow = shadowOffset(0.03, ray);
  const deep = shadowOffset(0.06, ray);
  close(deep.x, 2 * shallow.x);
  close(shallow.y, 0);
  const turned = shadowOffset(0.03, lightRay({ ...defaultPondSettings, lightDirection: 90 }));
  close(turned.x, 0); close(turned.y, shallow.x);
  const overhead = shadowOffset(0.06, [0, 0, -1]);
  close(overhead.x, 0); close(overhead.y, 0);
});

test('exact modal evolution is frame-rate independent, including critical and overdamping', () => {
  for (const [omega2, gamma] of [[0.3, 2], [4, 2], [50, 0.4], [10000, 0]]) {
    const expected = advanceMode(0.01, 0.03, -0.002, omega2, gamma, 1);
    for (const fps of [30, 60, 120]) {
      let state = { height: 0.01, velocity: 0.03 };
      for (let i = 0; i < fps; i++) state = advanceMode(state.height, state.velocity, -0.002, omega2, gamma, 1 / fps);
      close(state.height, expected.height, 1e-10);
      close(state.velocity, expected.velocity, 1e-10);
    }
  }
});

test('unforced modal energy is conserved without damping and decreases with damping', () => {
  const omega2 = 90, h = 0.01, v = 0.03;
  const energy = (height, velocity) => (velocity * velocity + omega2 * height * height) / 2;
  const free = advanceMode(h, v, 0, omega2, 0, 0.73);
  close(energy(free.height, free.velocity), energy(h, v));
  const damped = advanceMode(h, v, 0, omega2, 0.4, 0.73);
  assert.ok(energy(damped.height, damped.velocity) < energy(h, v));
});

test('the GPU butterfly stage plan agrees with an independent direct 2D Fourier sum', () => {
  const w = 8, h = 4;
  const coefficients = Array.from({ length: w * h }, (_, i) => [Math.cos(i * 0.7) * 0.001, Math.sin(i * 0.4) * 0.002]);
  let field = coefficients;
  const reverse = (index, length) => {
    let result = 0;
    for (let bits = length; bits > 1; bits /= 2) { result = result * 2 + index % 2; index = Math.floor(index / 2); }
    return result;
  };
  for (const { axis, span, first } of inverseStages(w, h)) {
    const output = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const coordinate = axis === 0 ? x : y, length = axis === 0 ? w : h;
      const half = span / 2, offset = coordinate % half, base = Math.floor(coordinate / span) * span;
      const ia = first ? reverse(base + offset, length) : base + offset;
      const ib = first ? reverse(base + offset + half, length) : base + offset + half;
      const a = axis === 0 ? field[y * w + ia] : field[ia * w + x];
      const b = axis === 0 ? field[y * w + ib] : field[ib * w + x];
      const theta = 2 * Math.PI * offset / span, sign = coordinate % span < half ? 1 : -1;
      output.push([a[0] + sign * (b[0] * Math.cos(theta) - b[1] * Math.sin(theta)), a[1] + sign * (b[0] * Math.sin(theta) + b[1] * Math.cos(theta))]);
    }
    field = output;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let re = 0, im = 0;
    for (let ky = 0; ky < h; ky++) for (let kx = 0; kx < w; kx++) {
      const [a, b] = coefficients[ky * w + kx], theta = 2 * Math.PI * (kx * x / w + ky * y / h);
      re += a * Math.cos(theta) - b * Math.sin(theta);
      im += a * Math.sin(theta) + b * Math.cos(theta);
    }
    close(field[y * w + x][0], re); close(field[y * w + x][1], im);
  }
  assert.throws(() => inverseStages(7, 4));
});
