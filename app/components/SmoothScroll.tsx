'use client';

import { ReactLenis } from 'lenis/react';
import { useMotionPreference } from '../lib/motion-preference';

export default function SmoothScroll() {
  const { reduced } = useMotionPreference();
  return reduced ? null : <ReactLenis root />;
}
