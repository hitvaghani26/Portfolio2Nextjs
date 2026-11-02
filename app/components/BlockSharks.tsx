'use client';

import { useEffect, useRef } from 'react';
import { SharkEngine } from '../lib/ascii-sharks/engine';
import { setReducedMotion, useMotionPreference } from '../lib/motion-preference';

export default function BlockSharks() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SharkEngine | null>(null);
  const { reduced, systemReduced, ready } = useMotionPreference();

  useEffect(() => {
    if (!canvasRef.current) return;
    // Decorative failure must never prevent the portfolio from loading.
    let engine: SharkEngine;
    try { engine = new SharkEngine(canvasRef.current); }
    catch { return; }
    engineRef.current = engine;
    return () => { engine.destroy(); engineRef.current = null; };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
    engineRef.current?.setEnabled(!reduced);
  }, [reduced]);

  return (
    <div data-shark-layer>
      <canvas ref={canvasRef} className="block-sharks" aria-hidden="true" data-motion={reduced ? 'reduced' : 'full'} />
      <button
        type="button"
        className="shark-toggle"
        aria-describedby="motion-description"
        disabled={!ready || systemReduced}
        onClick={() => setReducedMotion(!reduced)}
      >
        <span aria-hidden="true">{reduced ? '▷' : 'Ⅱ'}</span>
        {systemReduced ? 'Animations paused' : reduced && ready ? 'Resume animations' : 'Pause animations'}
      </button>
      <span id="motion-description" className="sr-only">
        {systemReduced
          ? 'Your device’s reduced-motion setting is enabled. Decorative animations and smooth scrolling are off.'
          : 'Pauses decorative animations, smooth scrolling, and project-card movement. Your choice is saved on this device.'}
      </span>
      <span className="sr-only" role="status">
        {ready ? reduced ? 'Animations paused. Reduced motion is on.' : 'Animations enabled.' : ''}
      </span>
    </div>
  );
}
