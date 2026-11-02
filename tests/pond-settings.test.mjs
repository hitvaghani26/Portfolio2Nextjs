import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../app/lib/pond-settings.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { defaultPondSettings, normalizePondSettings } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('corrupt saved settings cannot put invalid values into the simulation', () => {
  const settings = normalizePondSettings({ depth: Infinity, damping: 500, waveSpeed: -10, fishSpeed: NaN, textTreatment: 'invalid', extra: 'ignored' });
  assert.equal(settings.depth, defaultPondSettings.depth);
  assert.equal(settings.damping, 2);
  assert.equal(settings.waveSpeed, 0.25);
  assert.equal(settings.fishSpeed, defaultPondSettings.fishSpeed);
  assert.equal(settings.textTreatment, 'Submerged');
  assert.equal('extra' in settings, false);
});

test('valid adjustments survive serialization and preserve the chosen text treatment', () => {
  const chosen = { ...defaultPondSettings, depth: 6.5, textTreatment: 'Submerged', fishWake: 1.2 };
  assert.deepEqual(normalizePondSettings(JSON.parse(JSON.stringify(chosen))), chosen);
  assert.deepEqual(normalizePondSettings(null), defaultPondSettings);
});

test('depth, damping and refractive index stay inside the physical control ranges', () => {
  const settings = normalizePondSettings({ depth: -1, refraction: 0, damping: -5 });
  assert.equal(settings.depth, 2);
  assert.equal(settings.refraction, 1);
  assert.equal(settings.damping, 0.1);
});
