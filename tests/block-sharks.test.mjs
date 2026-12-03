import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import ts from 'typescript';

// Compile the actual source in memory without generating test output folders.
const cache = new Map();
function load(name) {
  if (cache.has(name)) return cache.get(name);
  const source = readFileSync(new URL(`../app/lib/ascii-sharks/${name}.ts`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  const require = path => load(path.replace('./', ''));
  new Function('require', 'module', 'exports', outputText)(require, module, module.exports);
  cache.set(name, module.exports);
  return module.exports;
}

const { World } = load('world');
const { BlockRenderer } = load('renderer');

test('two small sharks retain connected spines without spawning extra fish on desktop and mobile', () => {
  const world = new World(undefined, 0);
  for (const [width, height] of [[1280, 720], [390, 844]]) {
    world.resize(width, height, 7, 7);
    world.seed();
    world.obstacles = [{ left: width * 0.15, right: width * 0.85, top: height * 0.3, bottom: height * 0.65 }];
    world.pointer = { x: width / 2, y: height / 2, active: true };
    for (let step = 0; step < 1800; step++) {
      world.step(1 / 60);
      world.events.length = 0;
      assert.equal(world.sharks.length, 2);
      assert.equal(world.fish.length, 0);
      for (const shark of world.sharks) {
        assert.ok(Number.isFinite(shark.heading + shark.speed));
        for (let i = 0; i < shark.nodes.length; i += 2) {
          assert.ok(Number.isFinite(shark.nodes[i] + shark.nodes[i + 1]));
          if (i > 0) {
            const gap = Math.hypot(shark.nodes[i] - shark.nodes[i - 2], shark.nodes[i + 1] - shark.nodes[i - 1]);
            assert.ok(Math.abs(gap - shark.length / 19) < 0.01);
          }
        }
      }
    }
  }
});

test('background renderer paints grayscale squares without cutting holes and caps pixel density', () => {
  globalThis.window = { devicePixelRatio: 3 };
  const squares = [], cleared = [];
  const ctx = {
    fillStyle: '',
    setTransform() {},
    clearRect(...args) { cleared.push(args); },
    fillRect(x, y, w, h) { squares.push({ x, y, w, h, color: this.fillStyle }); },
    fillText() { assert.fail('ASCII glyphs must never be painted'); },
  };
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  const renderer = new BlockRenderer(canvas);
  renderer.resize(1280, 720);
  const world = new World(undefined, 48);
  world.resize(1280, 720, renderer.cellWidth, renderer.cellHeight);
  renderer.render(world);
  assert.equal(canvas.width, 1920);
  assert.ok(squares.length > 100);
  for (const square of squares) {
    assert.equal(square.w, square.h);
    const rgb = square.color.match(/^rgb\((\d+),(\d+),(\d+)\)$/);
    assert.ok(rgb);
    assert.equal(rgb[1], rgb[2]);
    assert.equal(rgb[2], rgb[3]);
  }
  assert.deepEqual(cleared, [[0, 0, 1280, 720]]);
  renderer.clear();
  assert.deepEqual(cleared.at(-1), [0, 0, 1280, 720]);
  delete globalThis.window;
});

test('engine stays inside hero coordinates, pauses offscreen and respects motion settings', () => {
  const frames = new Map();
  let nextId = 0;
  const media = Object.assign(new EventTarget(), { matches: false });
  globalThis.window = Object.assign(new EventTarget(), { devicePixelRatio: 1 });
  globalThis.document = Object.assign(new EventTarget(), { hidden: false });
  globalThis.matchMedia = () => media;
  let disconnected = false;
  let intersectionDisconnected = false;
  let intersectionChanged;
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() { disconnected = true; }
  };
  globalThis.IntersectionObserver = class {
    constructor(callback) { intersectionChanged = callback; }
    observe() {}
    disconnect() { intersectionDisconnected = true; }
  };
  globalThis.requestAnimationFrame = callback => {
    frames.set(++nextId, callback);
    return nextId;
  };
  globalThis.cancelAnimationFrame = id => frames.delete(id);
  const ctx = { setTransform() {}, clearRect() {}, fillRect() {} };
  const bounds = { width: 1280, height: 720, left: 120, top: 80 };
  const canvas = {
    dataset: {}, getContext: () => ctx,
    getBoundingClientRect: () => bounds,
  };
  const { SharkEngine } = load('engine');
  const engine = new SharkEngine(canvas);
  assert.equal(canvas.dataset.running, 'false');
  assert.equal(frames.size, 0);
  engine.setEnabled(true);
  assert.equal(canvas.dataset.running, 'false');
  assert.equal(frames.size, 0);
  intersectionChanged([{ isIntersecting: true }]);
  assert.equal(canvas.dataset.running, 'true');
  assert.equal(frames.size, 1);
  const movePointer = (clientX, clientY, pointerType = 'mouse') => window.dispatchEvent(Object.assign(new Event('pointermove'), { clientX, clientY, pointerType }));
  movePointer(150, 100);
  assert.deepEqual(engine.world.pointer, { x: 30, y: 20, active: true });
  movePointer(150, 900);
  assert.equal(engine.world.pointer.active, false);
  movePointer(150, 100, 'touch');
  assert.equal(engine.world.pointer.active, false);
  bounds.top = -200;
  movePointer(150, 100);
  assert.deepEqual(engine.world.pointer, { x: 30, y: 300, active: true });
  window.dispatchEvent(new Event('scroll'));
  assert.equal(engine.world.pointer.active, false);
  intersectionChanged([{ isIntersecting: false }]);
  assert.equal(canvas.dataset.running, 'false');
  assert.equal(frames.size, 0);
  movePointer(150, 100);
  assert.equal(engine.world.pointer.active, false);
  intersectionChanged([{ isIntersecting: true }]);
  assert.equal(frames.size, 1);
  engine.setEnabled(false);
  assert.equal(canvas.dataset.running, 'false');
  assert.equal(frames.size, 0);
  engine.setEnabled(true);
  document.hidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(frames.size, 0);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(frames.size, 1);
  media.matches = true;
  media.dispatchEvent(new Event('change'));
  assert.equal(canvas.dataset.running, 'false');
  assert.equal(frames.size, 0);
  engine.destroy();
  assert.equal(disconnected, true);
  assert.equal(intersectionDisconnected, true);
  media.matches = false;
  media.dispatchEvent(new Event('change'));
  assert.equal(frames.size, 0);
  for (const key of ['window', 'document', 'matchMedia', 'ResizeObserver', 'IntersectionObserver', 'requestAnimationFrame', 'cancelAnimationFrame']) delete globalThis[key];
});

test('motion preference defaults still on server, persists, respects device settings and works without storage', () => {
  const media = Object.assign(new EventTarget(), { matches: false });
  const values = new Map();
  globalThis.window = Object.assign(new EventTarget(), { matchMedia: () => media });
  globalThis.document = { documentElement: { dataset: {} } };
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  let serverState;
  const source = readFileSync(new URL('../app/lib/motion-preference.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const module = { exports: {} };
  const react = { useSyncExternalStore(_subscribe, snapshot, serverSnapshot) { serverState = serverSnapshot(); return snapshot(); } };
  new Function('require', 'module', 'exports', outputText)(() => react, module, module.exports);
  const { useMotionPreference, setReducedMotion } = module.exports;
  assert.equal(useMotionPreference().reduced, false);
  assert.equal(serverState, 'pending');
  setReducedMotion(true);
  assert.equal(useMotionPreference().reduced, true);
  assert.equal(values.get('portfolio-reduce-motion'), 'true');
  assert.equal(document.documentElement.dataset.motion, 'reduced');
  // A preference changed in another tab must override the session fallback.
  values.set('portfolio-reduce-motion', 'false');
  assert.equal(useMotionPreference().reduced, false);
  media.matches = true;
  assert.equal(useMotionPreference().systemReduced, true);
  setReducedMotion(false);
  assert.equal(useMotionPreference().reduced, true);
  media.matches = false;
  localStorage.getItem = () => { throw new Error('Storage disabled'); };
  localStorage.setItem = () => { throw new Error('Storage disabled'); };
  setReducedMotion(true);
  assert.equal(useMotionPreference().reduced, true);
  setReducedMotion(false);
  assert.equal(useMotionPreference().reduced, false);
  for (const key of ['window', 'document', 'localStorage']) delete globalThis[key];
});
