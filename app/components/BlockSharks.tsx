'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { SharkEngine } from '../lib/ascii-sharks/engine';

export default function BlockSharks() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SharkEngine | null>(null);
  const [paused, setPaused] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!canvasRef.current) return;
    // Decorative failure must never prevent the portfolio from loading.
    let engine: SharkEngine;
    try { engine = new SharkEngine(canvasRef.current); }
    catch { return; }
    engineRef.current = engine;
    return () => { engine.destroy(); engineRef.current = null; };
  }, []);

  useEffect(() => { engineRef.current?.setEnabled(!paused); }, [paused]);
  useEffect(() => {
    engineRef.current?.refreshContent();
    const timer = window.setTimeout(() => engineRef.current?.refreshContent(), 350);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  return (
    <div data-shark-layer>
      <canvas ref={canvasRef} className="block-sharks" aria-hidden="true" />
      <button
        type="button"
        className="shark-toggle"
        aria-label={paused ? 'Resume shark animation' : 'Pause shark animation'}
        aria-pressed={paused}
        onClick={() => setPaused(value => !value)}
      >
        <span aria-hidden="true">{paused ? '▷' : 'Ⅱ'}</span>
        {paused ? 'Resume motion' : 'Pause motion'}
      </button>
    </div>
  );
}
