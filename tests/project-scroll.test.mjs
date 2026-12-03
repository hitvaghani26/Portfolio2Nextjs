import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { gsap } from 'gsap';
import ts from 'typescript';

const requireNative = createRequire(import.meta.url);
const source = readFileSync(new URL('../app/components/ProjectScroll.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });

// Use the installed GSAP core and its real Context.add/getTweens/revert behavior.
// ScrollTrigger may synchronously call onUpdate during media setup/refresh; that
// timing used to register the parent context as a child of its own media context.
function mount({ reduced = false } = {}) {
  const contexts = [];
  const triggers = [];
  const cards = Array.from({ length: 5 }, (_, index) => ({
    offsetHeight: index === 0 ? 900 : 700,
    scale: 1, rotation: 0, '--after-opacity': 0,
    style: { removeProperty() {} },
  }));
  const container = { querySelectorAll: () => cards };
  let root;
  const mockGsap = {
    ...gsap,
    registerPlugin() {},
    matchMedia() {
      const mediaContexts = [];
      return {
        add(_query, callback) {
          const context = gsap.context(callback);
          mediaContexts.push(context);
          contexts.push(context);
        },
        revert() { mediaContexts.forEach(context => context.revert()); },
      };
    },
  };
  const compiledModule = { exports: {} };
  const require = name => {
    if (name === 'react') return { useRef: () => ({ current: container }) };
    if (name === 'gsap') return { gsap: mockGsap };
    if (name === 'gsap/ScrollTrigger') return { ScrollTrigger: {
      create(options) {
        triggers.push(options);
        options.onUpdate?.({ progress: 0.5 });
      },
    } };
    if (name === '@gsap/react') return { useGSAP(callback, options) {
      root = gsap.context(() => {}, options.scope);
      contexts.push(root);
      root.add(callback, options.scope);
    } };
    if (name === '../lib/motion-preference') return { useMotionPreference: () => ({ reduced }) };
    return requireNative(name);
  };
  new Function('require', 'module', 'exports', 'window', outputText)(require, compiledModule, compiledModule.exports, { innerHeight: 720 });
  compiledModule.exports.default({ children: null });
  return {
    root, contexts, triggers, cards,
    dispose() {
      contexts.forEach(context => context.clear());
      gsap.globalTimeline.clear();
      gsap.ticker.sleep();
    },
  };
}

test('cleanup remains safe when a scroll update runs during nested media setup', () => {
  const fixture = mount();
  try {
    assert.equal(fixture.triggers.length, 8);
    assert.doesNotThrow(() => fixture.root.getTweens());
    assert.doesNotThrow(() => fixture.root.revert());
  } finally { fixture.dispose(); }
});

test('media callbacks own their tweens and retain the existing card motion', () => {
  const fixture = mount();
  try {
    const mediaContext = fixture.contexts[1];
    assert.ok(!mediaContext.data.includes(fixture.root));
    assert.equal(mediaContext.getTweens().length, 4);
    assert.equal(fixture.cards[0].scale, 0.95);
    assert.equal(fixture.cards[0].rotation, 2.5);
    assert.equal(fixture.cards[1].rotation, -2.5);
    assert.equal(fixture.cards[0]['--after-opacity'], 0.5);
    assert.equal(fixture.triggers[0].start(), 'bottom bottom');
    assert.equal(fixture.triggers[2].start(), 'top top');
    fixture.root.revert();
    assert.equal(fixture.cards[0].scale, 1);
    assert.equal(fixture.cards[0].rotation, 0);
  } finally { fixture.dispose(); }
});

test('paused motion creates no project ScrollTriggers', () => {
  const fixture = mount({ reduced: true });
  try {
    assert.equal(fixture.triggers.length, 0);
    assert.doesNotThrow(() => fixture.root.revert());
  } finally { fixture.dispose(); }
});

test('repeated project mounting and cleanup does not build recursive contexts', () => {
  for (let i = 0; i < 4; i++) {
    const fixture = mount();
    try { assert.doesNotThrow(() => fixture.root.revert()); }
    finally { fixture.dispose(); }
  }
});
