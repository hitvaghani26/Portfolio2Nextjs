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
  private intersectionObserver: IntersectionObserver | null;
  private inView = typeof IntersectionObserver === 'undefined';
  private width = 0;
  private height = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.world = new World(undefined, 0);
    this.renderer = new BlockRenderer(canvas);
    this.resizeObserver = new ResizeObserver(this.resize);
    this.resizeObserver.observe(canvas);
    this.intersectionObserver = typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(this.intersectionChanged);
    this.intersectionObserver?.observe(canvas);
    this.reduced.addEventListener('change', this.schedule);
    document.addEventListener('visibilitychange', this.schedule);
    window.addEventListener('pointermove', this.pointerMove, { passive: true });
    window.addEventListener('pointerout', this.pointerOut, { passive: true });
    window.addEventListener('blur', this.pointerLeave);
    window.addEventListener('scroll', this.pointerLeave, { passive: true });
    this.resize();
  }

  setEnabled(enabled: boolean) { this.enabled = enabled; this.schedule(); }

  private intersectionChanged = (entries: IntersectionObserverEntry[]) => {
    const entry = entries[0];
    if (!entry || entry.isIntersecting === this.inView) return;
    this.inView = entry.isIntersecting;
    this.schedule();
  };

  private resize = () => {
    const box = this.canvas.getBoundingClientRect();
    if (box.width < 1 || box.height < 1 || (box.width === this.width && box.height === this.height)) return;
    this.width = box.width;
    this.height = box.height;
    this.renderer.resize(this.width, this.height);
    this.world.resize(this.width, this.height, this.renderer.cellWidth, this.renderer.cellHeight);
    // Fit the hero's actual size, including mobile and enlarged text.
    this.world.seed();
    this.schedule();
  };

  private schedule = () => {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.accumulator = 0;
    if (this.disposed || !this.width) return;
    this.canvas.dataset.ready = 'true';
    const running = this.enabled && this.inView && !this.reduced.matches && !document.hidden;
    this.canvas.dataset.running = String(running);
    if (!running) {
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
    const box = this.canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    this.world.pointer.x = x;
    this.world.pointer.y = y;
    const inside = x >= 0 && x < box.width && y >= 0 && y < box.height;
    this.world.pointer.active = this.enabled && this.inView && !this.reduced.matches && !document.hidden && inside && event.pointerType !== 'touch';
  };
  private pointerLeave = () => { this.world.pointer.active = false; };
  private pointerOut = (event: PointerEvent) => { if (!event.relatedTarget) this.pointerLeave(); };

  destroy() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.intersectionObserver?.disconnect();
    this.reduced.removeEventListener('change', this.schedule);
    document.removeEventListener('visibilitychange', this.schedule);
    window.removeEventListener('pointermove', this.pointerMove);
    window.removeEventListener('pointerout', this.pointerOut);
    window.removeEventListener('blur', this.pointerLeave);
    window.removeEventListener('scroll', this.pointerLeave);
  }
}
