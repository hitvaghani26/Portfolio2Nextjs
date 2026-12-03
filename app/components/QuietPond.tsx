'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { gsap } from 'gsap';
import { createFish, moveFish, type Obstacle } from '../lib/pond-motion';
import { createTextMask, createPondScene, paintFishAtlas, type FishPose } from '../lib/pond-scene';
import { defaultPondSettings, normalizePondSettings, pondRanges, type PondSettings } from '../lib/pond-settings';
import type { PondWater } from '../lib/pond-water';

const preferenceKey = 'portfolio-pond-motion';
const preferenceEvent = 'pond-motion-change';
// New units/model get a new key: old dimensionless settings remain untouched.
const settingsKey = 'portfolio-pond-optics-v3';
let sessionPreference: boolean | undefined;
function getMotion() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'reduced';
  try { return (sessionPreference ?? localStorage.getItem(preferenceKey) !== 'off') ? 'on' : 'off'; }
  catch { return sessionPreference === false ? 'off' : 'on'; }
}
function subscribeMotion(callback: () => void) {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const storage = () => { sessionPreference = undefined; callback(); };
  media.addEventListener('change', callback);
  window.addEventListener(preferenceEvent, callback);
  window.addEventListener('storage', storage);
  return () => {
    media.removeEventListener('change', callback);
    window.removeEventListener(preferenceEvent, callback);
    window.removeEventListener('storage', storage);
  };
}
const serverMotion = () => 'pending';

export default function QuietPond() {
  const motion = useSyncExternalStore(subscribeMotion, getMotion, serverMotion);
  const pathname = usePathname();
  const stageRef = useRef<HTMLDivElement>(null);
  const waterRef = useRef<HTMLCanvasElement>(null);
  const fallbackRef = useRef<HTMLCanvasElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const settingsRef = useRef<PondSettings>({ ...defaultPondSettings });

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    const settings = settingsRef.current;
    try {
      const saved = localStorage.getItem(settingsKey);
      if (saved) Object.assign(settings, normalizePondSettings(JSON.parse(saved)));
      else {
        const previous = normalizePondSettings(JSON.parse(localStorage.getItem('portfolio-pond-spectral-v2') || 'null'));
        // Start the researched optical treatment with calm dynamics. Preserve
        // the user's fish appearance and light direction from the prior model.
        Object.assign(settings, defaultPondSettings, {
          fishSpeed: previous.fishSpeed, fishVisibility: previous.fishVisibility,
          fishShadow: previous.fishShadow, lightDirection: previous.lightDirection,
        });
        localStorage.setItem(settingsKey, JSON.stringify(settings));
      }
    }
    catch { /* Live controls work without browser storage. */ }
    void import('lil-gui').then(({ default: GUI }) => {
      if (cancelled) return;
      const gui = new GUI({ container: panel, title: 'Pond controls', width: 256 });
      const dynamics = gui.addFolder('Water dynamics');
      const lighting = gui.addFolder('Light & depth');
      const swimming = gui.addFolder('Fish');
      const slider = (folder: typeof gui, key: keyof typeof pondRanges, label: string, step: number) => {
        const [min, max] = pondRanges[key];
        folder.add(settings, key, min, max, step).name(label);
      };
      slider(dynamics, 'rippleRadius', 'Cursor width (px)', 1);
      slider(dynamics, 'cursorForce', 'Cursor pressure', 0.05);
      slider(dynamics, 'waveSpeed', 'Time scale', 0.05);
      slider(dynamics, 'damping', 'Damping (1/s)', 0.05);
      slider(dynamics, 'ambientStrength', 'Swell height (cm)', 0.05);
      slider(dynamics, 'wavelength', 'Wavelength (m)', 0.05);
      slider(dynamics, 'waveDirection', 'Swell direction (°)', 1);
      lighting.add(settings, 'textTreatment', { 'On pond floor': 'Submerged', 'Floating on water': 'Shadow', 'Original': 'Off' }).name('Text position');
      slider(lighting, 'refractionAmount', 'Refraction amount', 0.1);
      slider(lighting, 'surfaceGloss', 'Surface glints', 0.05);
      slider(lighting, 'depth', 'Depth (cm)', 0.5);
      slider(lighting, 'refraction', 'Refraction (IOR)', 0.001);
      slider(lighting, 'lightDirection', 'Light bearing (°)', 1);
      slider(lighting, 'lightAngle', 'Light tilt (°)', 1);
      slider(lighting, 'lightSpread', 'Light spread (°)', 0.25);
      slider(lighting, 'caustics', 'Light focusing', 0.05);
      slider(lighting, 'waveStrength', 'Light contrast', 0.05);
      slider(lighting, 'shadowOpacity', 'Floating text shadow', 0.01);
      slider(swimming, 'fishSpeed', 'Swim speed', 0.05);
      slider(swimming, 'fishVisibility', 'Fish visibility', 0.05);
      slider(swimming, 'fishWake', 'Wake pressure', 0.05);
      slider(swimming, 'fishShadow', 'Fish shadow', 0.01);
      swimming.close();
      const save = () => {
        try { localStorage.setItem(settingsKey, JSON.stringify(settings)); } catch { /* Optional persistence. */ }
      };
      const preset = (values: Partial<PondSettings>) => {
        Object.assign(settings, defaultPondSettings, values);
        gui.controllersRecursive().forEach((controller) => controller.updateDisplay());
        save();
      };
      const presets = {
        'Clear shallow water': () => preset({}),
        'Still water': () => preset({ cursorForce: 0, fishWake: 0, ambientStrength: 0.2 }),
        'Reset settings': () => preset({}),
      };
      const looks = gui.addFolder('Presets');
      looks.add(presets, 'Clear shallow water');
      looks.add(presets, 'Still water');
      looks.add(presets, 'Reset settings');
      looks.close();
      gui.onFinishChange(save);
      gui.close();
      dispose = () => gui.destroy();
    });
    return () => { cancelled = true; dispose?.(); };
  }, []);

  useEffect(() => {
    if (motion !== 'on') return;
    const stage = stageRef.current, canvas = waterRef.current, fallback = fallbackRef.current;
    if (!stage || !canvas || !fallback) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    async function start() {
      const { createWater, createFallbackWater } = await import('../lib/pond-water');
      if (cancelled || !stage || !canvas || !fallback) return;
      const settings = settingsRef.current;
      const scene = createPondScene();
      const textMask = createTextMask(scene);
      let water: PondWater;
      try { water = createWater(canvas, settings, scene); }
      catch { water = createFallbackWater(fallback, settings, scene); }
      canvas.hidden = !water.optical; fallback.hidden = water.optical;
      stage.dataset.renderer = water.optical ? 'webgl' : 'canvas';
      let width = window.innerWidth, height = window.innerHeight;
      let compact = width < 700 || window.matchMedia('(pointer: coarse)').matches;
      let fish = createFish(width, height);
      const tailPhase = [0, Math.PI];
      const poses: FishPose[] = fish.map((item) => ({ x: item.x, y: item.y, vx: 0, vy: 0, angle: item.angle, scale: 1, opacity: 0, sway: 0 }));
      scene.fish = poses;
      let obstacles: Obstacle[] = [];
      let elements: Element[] = [];
      let textElements: HTMLElement[] = [];
      let visibleText: HTMLElement[] = [];
      let dirty = true, captureNeeded = true, lastMeasure = -1, elapsed = 0, fishTime = 0;
      let suspended = document.hidden;
      let targetVx = 0, targetVy = 0, lastPointerTime = -1;
      const findElements = () => {
        elements = Array.from(document.querySelectorAll('main h1, main h2, main h3, main p, main a, main button, main input, main textarea, main img, main video, .project-visual, nav, .pond-panel, .pond-toggle'));
        // The floor is a flat plane. Pinned, rotating project cards retain
        // their native text; projecting their 3D transforms as flat ink is wrong.
        textElements = Array.from(document.querySelectorAll<HTMLElement>('main h1, main h2, main h3, main p, main dt, main dd, main figcaption, .case-study-body li'))
          .filter((element) => !element.closest('.project-card, .project-visual, nav, button, a, [aria-hidden="true"]'));
      };
      const measure = () => {
        obstacles = elements.map((element) => {
          const rect = element.getBoundingClientRect();
          return { left: rect.left - 10, top: rect.top - 8, right: rect.right + 10, bottom: rect.bottom + 8, visible: rect.width > 0 && rect.height > 0 };
        }).filter((rect) => rect.visible && rect.bottom > 0 && rect.top < height && rect.right > 0 && rect.left < width);
        const next = textElements.filter((element) => { const rect = element.getBoundingClientRect(); return rect.bottom > -height * 0.5 && rect.top < height * 1.5; });
        if (next.length !== visibleText.length || next.some((element, i) => element !== visibleText[i])) captureNeeded = true;
        visibleText = next;
        dirty = false;
      };
      const resize = () => {
        const oldWidth = width, oldHeight = height;
        width = window.innerWidth; height = window.innerHeight;
        compact = width < 700 || window.matchMedia('(pointer: coarse)').matches;
        fish.forEach((item) => { item.x *= width / oldWidth; item.y *= height / oldHeight; });
        water.resize(width, height, compact);
        dirty = true; captureNeeded = true;
      };
      const leave = () => {
        scene.mouse.active = false; targetVx = 0; targetVy = 0; scene.mouse.vx = 0; scene.mouse.vy = 0; lastPointerTime = -1;
      };
      const onPointer = (event: PointerEvent) => {
        if (event.pointerType === 'touch') return;
        if (event.target instanceof Element && event.target.closest('.pond-panel, .pond-toggle')) { leave(); return; }
        const now = performance.now() / 1000;
        const gap = now - lastPointerTime;
        if (scene.mouse.active && gap > 0 && gap < 0.18) {
          targetVx = (event.clientX - scene.mouse.x) / Math.max(0.001, gap);
          targetVy = (event.clientY - scene.mouse.y) / Math.max(0.001, gap);
          const scale = Math.min(1, 1200 / Math.max(1, Math.hypot(targetVx, targetVy)));
          targetVx *= scale; targetVy *= scale;
        } else { targetVx = 0; targetVy = 0; }
        scene.mouse.x = event.clientX; scene.mouse.y = event.clientY;
        scene.mouse.active = true; lastPointerTime = now;
      };
      const onScroll = () => { dirty = true; };
      const visibility = () => {
        suspended = document.hidden;
        if (suspended) { gsap.ticker.remove(tick); leave(); }
        else { dirty = true; gsap.ticker.add(tick); }
      };
      const contextLost = (event: Event) => {
        event.preventDefault(); water.dispose();
        water = createFallbackWater(fallback, settings, scene);
        water.resize(width, height, compact);
        canvas.hidden = true; fallback.hidden = false; stage.dataset.renderer = 'canvas';
        textMask.mode(settings.textTreatment, false);
      };
      const tick = (_time: number, delta: number) => {
        if (suspended) return;
        const dt = Math.min(delta / 1000, 0.05);
        if (dt <= 0) return;
        elapsed += dt; fishTime += dt * settings.fishSpeed;
        scene.scrollY = window.scrollY;
        if (dirty && elapsed - lastMeasure > 0.15) { measure(); lastMeasure = elapsed; }
        if (Math.abs(scene.scrollY - scene.captureScrollY) > height * 0.3) captureNeeded = true;
        if (captureNeeded) { textMask.capture(visibleText, width, height); captureNeeded = false; }
        // Exact exponential response gives the same velocity estimate at
        // 30/60/120 Hz. No distance-thresholded circles or guessed headings.
        if (performance.now() / 1000 - lastPointerTime > 0.08) { targetVx = 0; targetVy = 0; }
        const blend = 1 - Math.exp(-dt / 0.1);
        scene.mouse.vx += (targetVx - scene.mouse.vx) * blend;
        scene.mouse.vy += (targetVy - scene.mouse.vy) * blend;
        fish.forEach((item, index) => {
          const oldX = item.x, oldY = item.y;
          moveFish(item, fish[1 - index], obstacles, scene.mouse, width, height, fishTime, dt * settings.fishSpeed);
          const pose = poses[index];
          pose.x = item.x; pose.y = item.y; pose.vx = (item.x - oldX) / dt; pose.vy = (item.y - oldY) / dt;
          pose.angle = item.angle; pose.scale = compact ? 0.75 : index === 0 ? 1 : 0.87;
          pose.opacity = item.opacity * settings.fishVisibility / 0.6;
          const amplitude = 2.2 + item.flick * 4;
          const tipExcursion = amplitude * 0.65 + 14 * Math.sin(amplitude * 3 * Math.PI / 180);
          // Swimming gait: Strouhal number St = f*(peak-to-peak tail motion)/U.
          const frequency = 0.3 * Math.hypot(pose.vx, pose.vy) / (2 * tipExcursion);
          tailPhase[index] += 2 * Math.PI * frequency * dt;
          pose.sway = Math.sin(tailPhase[index]) * amplitude;
        });
        paintFishAtlas(scene);
        stage.dataset.textMode = settings.textTreatment;
        water.update(dt);
        textMask.mode(settings.textTreatment, water.optical);
      };
      findElements(); resize(); measure();
      const observer = new ResizeObserver(onScroll);
      observer.observe(document.body);
      if (panelRef.current) observer.observe(panelRef.current);
      void document.fonts.ready.then(() => { if (!cancelled) { captureNeeded = true; dirty = true; } });
      window.addEventListener('resize', resize);
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('pointermove', onPointer, { passive: true });
      document.documentElement.addEventListener('pointerleave', leave);
      window.addEventListener('blur', leave);
      document.addEventListener('visibilitychange', visibility);
      canvas.addEventListener('webglcontextlost', contextLost);
      if (!suspended) gsap.ticker.add(tick);
      stage.dataset.ready = 'true';
      cleanup = () => {
        gsap.ticker.remove(tick); observer.disconnect();
        window.removeEventListener('resize', resize); window.removeEventListener('scroll', onScroll);
        window.removeEventListener('pointermove', onPointer); window.removeEventListener('blur', leave);
        document.documentElement.removeEventListener('pointerleave', leave);
        document.removeEventListener('visibilitychange', visibility); canvas.removeEventListener('webglcontextlost', contextLost);
        water.dispose(); textMask.dispose(); fish = []; stage.dataset.ready = 'false';
      };
    }
    void start();
    return () => { cancelled = true; cleanup?.(); };
  }, [motion, pathname]);

  const toggle = () => {
    sessionPreference = motion !== 'on';
    try { localStorage.setItem(preferenceKey, sessionPreference ? 'on' : 'off'); } catch { /* Session preference still works. */ }
    window.dispatchEvent(new Event(preferenceEvent));
  };
  return (
    <>
      <div ref={panelRef} className="pond-panel" aria-label="Pond appearance controls" />
      <div ref={stageRef} className="quiet-pond" data-running={motion === 'on'} aria-hidden="true">
        <canvas ref={waterRef} className="pond-water" />
        <canvas ref={fallbackRef} className="pond-water" hidden />
      </div>
      {motion !== 'pending' && (
        <button type="button" className="pond-toggle" onClick={toggle} disabled={motion === 'reduced'}
          aria-label={motion === 'on' ? 'Pause fish and water animation' : motion === 'reduced' ? 'Animation disabled by your reduced motion preference' : 'Resume fish and water animation'}
          aria-pressed={motion === 'on'} title={motion === 'reduced' ? 'Respects your device’s reduced motion setting' : undefined}>
          <svg width="18" height="14" viewBox="0 0 18 14" fill="none" aria-hidden="true">
            <path d="M1 3Q3 1 5 3T9 3T13 3T17 3M1 7Q3 5 5 7T9 7T13 7T17 7M4 11Q6 9 8 11T12 11T16 11" stroke="currentColor" strokeWidth="0.8" strokeLinecap="round" />
          </svg>
          <span>{motion === 'on' ? 'Water on' : 'Water off'}</span>
        </button>
      )}
    </>
  );
}
