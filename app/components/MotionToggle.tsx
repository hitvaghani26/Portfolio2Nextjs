'use client';

import { useEffect } from 'react';
import { setReducedMotion, useMotionPreference } from '../lib/motion-preference';

export default function MotionToggle() {
  const { reduced, systemReduced, ready } = useMotionPreference();

  useEffect(() => {
    document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
  }, [reduced]);

  return (
    <>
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
    </>
  );
}
