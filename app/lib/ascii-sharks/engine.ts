import { BlockRenderer } from './renderer';
import { World } from './world';

const STEP = 1 / 60;

/** A transparent, pointer-pass-through decoration; no text capture or water. */
export class SharkEngine {
  private world: World;
  private renderer: BlockRenderer;
  private raf = 0;
  private last = 0;
  private accumulator = 0;
  private disposed = false;
  private enabled = false;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)');
  private resizeObserver: ResizeObserver;
  private width = 0;
  private height = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.world = new World(undefined, 48);
    this.renderer = new BlockRenderer(canvas);
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(canvas);
    this.reduced.addEventListener('change', this.schedule);
    document.addEventListener('visibilitychange', this.schedule);
    window.addEventListener('pointermove', this.pointerMove, { passive: true });
    window.addEventListener('pointerout', this.pointerOut, { passive: true });
    window.addEventListener('blur', this.pointerLeave);
    this.resize();
  }

  setEnabled(enabled: boolean) { this.enabled = enabled; this.schedule(); }

  private resize = () => {
    const box = this.canvas.getBoundingClientRect();
    if (box.width < 1 || box.height < 1 || (box.width === this.width && box.height === this.height)) return;
    this.width = box.width;
    this.height = box.height;
    this.renderer.resize(this.width, this.height);
    this.world.resize(this.width, this.height, this.renderer.cellWidth, this.renderer.cellHeight);
    // Reseed on a real viewport resize so spine sizes and orbits fit mobile.
    this.world.seed();
    this.schedule();
  };

  private schedule = () => {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.accumulator = 0;
    if (this.disposed || !this.width) return;
    this.canvas.dataset.ready = 'true';
    this.canvas.dataset.running = String(this.enabled && !this.reduced.matches && !document.hidden);
    if (!this.enabled || this.reduced.matches || document.hidden) {
      this.pointerLeave();
      this.renderer.clear();
      return;
    }
    this.renderer.render(this.world);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  };

  private frame = (now: number) => {
    this.accumulator += Math.min(0.08, (now - this.last) / 1000);
    this.last = now;
    let steps = 0;
    while (this.accumulator >= STEP && steps < 4) {
      this.world.step(STEP);
      this.accumulator -= STEP;
      steps++;
    }
    if (steps === 4) this.accumulator = 0;
    // The scene deliberately has no splashes, trails, or water lighting.
    this.world.events.length = 0;
    this.renderer.render(this.world);
    this.raf = requestAnimationFrame(this.frame);
  };

  private pointerMove = (event: PointerEvent) => {
    this.world.pointer.x = event.clientX;
    this.world.pointer.y = event.clientY;
    this.world.pointer.active = this.enabled && !this.reduced.matches && event.pointerType !== 'touch';
  };
  private pointerLeave = () => { this.world.pointer.active = false; };
  private pointerOut = (event: PointerEvent) => { if (!event.relatedTarget) this.pointerLeave(); };

  destroy() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.reduced.removeEventListener('change', this.schedule);
    document.removeEventListener('visibilitychange', this.schedule);
    window.removeEventListener('pointermove', this.pointerMove);
    window.removeEventListener('pointerout', this.pointerOut);
    window.removeEventListener('blur', this.pointerLeave);
  }
}
