import type { TextTreatment } from './pond-settings';

export interface FishPose {
  x: number; y: number; vx: number; vy: number;
  angle: number; scale: number; opacity: number; sway: number;
}
export interface PondScene {
  textMask: HTMLCanvasElement;
  fishAtlas: HTMLCanvasElement;
  textVersion: number;
  captureScrollY: number;
  scrollY: number;
  fish: FishPose[];
  mouse: { x: number; y: number; vx: number; vy: number; active: boolean };
}

export function createPondScene() {
  const scene: PondScene = {
    textMask: document.createElement('canvas'), fishAtlas: document.createElement('canvas'),
    textVersion: 0, captureScrollY: 0, scrollY: window.scrollY,
    fish: [], mouse: { x: 0, y: 0, vx: 0, vy: 0, active: false },
  };
  scene.textMask.width = scene.textMask.height = 1;
  scene.fishAtlas.width = 256;
  scene.fishAtlas.height = 128;
  return scene;
}

// The texture contains the real headings and body copy, using DOM word ranges and
// computed font metrics. The original HTML stays in the accessibility tree.
// It is rasterized only on layout/visible-text changes, never per frame.
export function createTextMask(scene: PondScene) {
  const originals = new Map<HTMLElement, boolean>();
  let captured: HTMLElement[] = [];
  const ctx = scene.textMask.getContext('2d');
  const range = document.createRange();
  return {
    capture(elements: HTMLElement[], width: number, height: number) {
      if (!ctx) return;
      captured.forEach((element) => { element.classList.toggle('pond-floor-ink', originals.get(element) || false); });
      captured = [];
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      scene.textMask.width = Math.round(width * dpr);
      // Half a viewport of overscan at each edge keeps scrolling copy intact
      // between captures, including paragraphs initially clipped by the viewport.
      scene.textMask.height = Math.round(height * 2 * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, height * dpr * 0.5);
      ctx.textBaseline = 'alphabetic';
      for (const element of elements) {
        const bounds = element.getBoundingClientRect();
        if (bounds.bottom <= -height * 0.5 || bounds.top >= height * 1.5 || bounds.width === 0) continue;
        if (!originals.has(element)) originals.set(element, element.classList.contains('pond-floor-ink'));
        captured.push(element);
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        let node: Node | null;
        while ((node = walker.nextNode())) {
          if (!node.parentElement || !node.textContent?.trim()) continue;
          const text = node.textContent;
          const style = getComputedStyle(node.parentElement);
          ctx.fillStyle = style.color;
          ctx.font = style.fontStyle + ' ' + style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
          ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
          ctx.fontKerning = 'normal';
          for (const word of text.matchAll(/\S+/g)) {
            range.setStart(node, word.index!);
            range.setEnd(node, word.index! + word[0].length);
            const rect = range.getBoundingClientRect();
            if (!rect.width || !rect.height) continue;
            const ink = style.textTransform === 'uppercase' ? word[0].toUpperCase()
              : style.textTransform === 'lowercase' ? word[0].toLowerCase() : word[0];
            const metrics = ctx.measureText(ink);
            const ascent = metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent;
            const descent = metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent;
            const baseline = rect.top + (rect.height - ascent - descent) / 2 + ascent;
            ctx.fillText(ink, rect.left, baseline);
          }
        }
      }
      scene.captureScrollY = window.scrollY;
      scene.textVersion++;
    },
    mode(treatment: TextTreatment, webgl: boolean) {
      for (const element of captured) {
        element.classList.toggle('pond-floor-ink', treatment === 'Submerged' && webgl || originals.get(element) || false);
      }
    },
    dispose() {
      originals.forEach((hadClass, element) => { element.classList.toggle('pond-floor-ink', hadClass); });
    },
  };
}

// Two small tiles: visible fish in the top row, filled shadow silhouettes in
// the bottom row. Both use the exact same body/tail geometry and pose.
export function paintFishAtlas(scene: PondScene) {
  const ctx = scene.fishAtlas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, 256, 128);
  scene.fish.forEach((fish, index) => {
    for (let row = 0; row < 2; row++) {
      ctx.save();
      ctx.translate(index * 128 + 64, row * 64 + 32);
      const s = fish.sway;
      ctx.strokeStyle = '#747c75';
      ctx.lineWidth = 0.9;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const body = new Path2D('M 24 0 C 14 -8 -5 ' + (-8 + s * 0.4) + ' -21 ' + (s * 0.65) + ' C -6 ' + (8 + s * 0.4) + ' 14 8 24 0 Z');
      const fins = new Path2D('M 7 -6 Q 0 -15 -7 -13 L -3 -6 M 7 6 Q 0 15 -7 13 L -3 6');
      ctx.fillStyle = row === 1 ? '#ffffff' : 'rgba(210,217,208,0.28)';
      ctx.fill(body); ctx.fill(fins);
      if (row === 0) { ctx.stroke(body); ctx.globalAlpha = 0.6; ctx.stroke(fins); ctx.globalAlpha = 1; }
      ctx.save();
      ctx.translate(-21, s * 0.65);
      ctx.rotate(s * 3 * Math.PI / 180);
      const tail = new Path2D('M 0 0 Q -7 -2 -14 -9 Q -12 0 -14 9 Q -7 2 0 0');
      ctx.fill(tail);
      if (row === 0) ctx.stroke(tail);
      ctx.restore();
      if (row === 0) {
        ctx.globalAlpha = 0.45;
        ctx.stroke(new Path2D('M 10 -2 Q -2 -1 -13 0 M 15 -4 Q 11 0 15 4'));
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#747c75'; ctx.beginPath(); ctx.arc(18, -2, 0.85, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  });
}
