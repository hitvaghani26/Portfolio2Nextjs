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

test('four sharks retain finite, connected spines through hunting, obstacles and mobile resize', () => {
  const world = new World(undefined, 48);
  for (const [width, height] of [[1280, 720], [390, 844]]) {
    world.resize(width, height, 7, 7);
    world.seed();
    world.obstacles = [{ left: width * 0.15, right: width * 0.85, top: height * 0.3, bottom: height * 0.65 }];
    world.pointer = { x: width / 2, y: height / 2, active: true };
    for (let step = 0; step < 1800; step++) {
      world.step(1 / 60);
      world.events.length = 0;
      assert.equal(world.sharks.length, 4);
      assert.equal(world.fish.length, 48);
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

test('renderer paints only grayscale squares, clears text zones, and caps pixel density', () => {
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
  renderer.render(world, [{ left: 200, top: 200, right: 800, bottom: 500 }]);
  assert.equal(canvas.width, 1920);
  assert.ok(squares.length > 100);
  for (const square of squares) {
    assert.equal(square.w, square.h);
    const rgb = square.color.match(/^rgb\((\d+),(\d+),(\d+)\)$/);
    assert.ok(rgb);
    assert.equal(rgb[1], rgb[2]);
    assert.equal(rgb[2], rgb[3]);
  }
  assert.deepEqual(cleared.at(-1), [200, 200, 600, 300]);
  delete globalThis.window;
});
