'use client';

import { useEffect, useRef } from 'react';
import { SharkEngine } from '../lib/ascii-sharks/engine';
import { useMotionPreference } from '../lib/motion-preference';

export default function BlockSharks() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SharkEngine | null>(null);
  const { reduced } = useMotionPreference();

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
    engineRef.current?.setEnabled(!reduced);
  }, [reduced]);

  return (
    <canvas ref={canvasRef} className="block-sharks" aria-hidden="true" data-shark-layer data-motion={reduced ? 'reduced' : 'full'} />
  );
}
