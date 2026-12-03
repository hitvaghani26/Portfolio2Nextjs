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
        aria-label={systemReduced ? 'Animations paused by your device settings' : reduced && ready ? 'Resume animations' : 'Pause animations'}
        aria-describedby="motion-description"
        disabled={!ready || systemReduced}
        onClick={() => setReducedMotion(!reduced)}
      >
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          {reduced && ready ? <path d="m9 5 11 7-11 7V5Z" /> : <><path d="M9 5v14" /><path d="M15 5v14" /></>}
        </svg>
        <span>{systemReduced ? 'Motion paused' : reduced && ready ? 'Resume motion' : 'Pause motion'}</span>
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
