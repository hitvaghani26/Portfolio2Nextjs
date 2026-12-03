import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../app/lib/pond-motion.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { createFish, moveFish } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const noPointer = { x: -1000, y: -1000, active: false };

function simulate(width, height, fps, seconds, obstacles = []) {
  const fish = createFish(width, height);
  for (let frame = 1; frame <= fps * seconds; frame++) {
    fish.forEach((item, index) => moveFish(item, fish[1 - index], obstacles, noPointer, width, height, frame / fps, 1 / fps));
    for (const item of fish) {
      assert.ok(Number.isFinite(item.x + item.y + item.angle));
      assert.ok(item.x >= 0 && item.x <= width && item.y >= 0 && item.y <= height);
      assert.ok(item.opacity >= 0 && item.opacity <= 0.6);
    }
  }
  return fish;
}

test('fish remain finite and on screen during five minutes of desktop and mobile swimming', () => {
  for (const [w, h] of [[320, 568], [390, 844], [1280, 720], [1920, 1080]]) {
    simulate(w, h, 60, 300, [{ left: w * 0.2, right: w * 0.8, top: h * 0.3, bottom: h * 0.6 }]);
  }
});

test('swimming speed stays consistent at 30, 60, and 120 Hz', () => {
  const reference = simulate(1920, 1080, 60, 8);
  for (const fps of [30, 120]) {
    const result = simulate(1920, 1080, fps, 8);
    result.forEach((fish, i) => assert.ok(Math.hypot(fish.x - reference[i].x, fish.y - reference[i].y) < 2));
  }
});

test('nearby cursor causes a gentle reaction with a cooldown', () => {
  const fish = createFish(1280, 720);
  const pointer = { x: fish[0].x, y: fish[0].y, active: true };
  const angle = fish[0].angle;
  moveFish(fish[0], fish[1], [], pointer, 1280, 720, 1 / 60, 1 / 60);
  assert.ok(fish[0].flick > 0.9);
  assert.ok(fish[0].cooldown > 3);
  assert.ok(Math.abs(fish[0].angle - angle) <= 0.8 / 60 + 1e-9);
  const flick = fish[0].flick;
  moveFish(fish[0], fish[1], [], pointer, 1280, 720, 2 / 60, 1 / 60);
  assert.ok(fish[0].flick < flick, 'hover must not restart the reaction every frame');
});

test('fish fade softly when scrolling puts text over them', () => {
  const fish = createFish(1280, 720);
  fish[0].opacity = 0.6;
  const rect = { left: 0, right: 1280, top: 0, bottom: 720 };
  for (let frame = 1; frame <= 90; frame++) {
    moveFish(fish[0], fish[1], [rect], noPointer, 1280, 720, frame / 60, 1 / 60);
  }
  assert.ok(fish[0].opacity < 0.1);
});
