'use client';

import { useRef, type ReactNode } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { useMotionPreference } from '../lib/motion-preference';

gsap.registerPlugin(ScrollTrigger);

export default function ProjectScroll({ children }: { children: ReactNode }) {
  const { reduced } = useMotionPreference();
  const container = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (reduced) return;
      const media = gsap.matchMedia();
      // Scroll callbacks must stay in this media context. Entering the parent
      // useGSAP context during media setup creates a cycle that breaks cleanup.
      media.add('(min-width: 1024px)', (_mediaContext, contextSafe) => {
      const projectCards = container.current!.querySelectorAll<HTMLElement>('.project-card');
      // A tall card scrolls through its full content before its bottom is pinned.
      const pinStart = (card: HTMLElement) => card.offsetHeight > window.innerHeight ? 'bottom bottom' : 'top top';

      projectCards.forEach((card, index) => {
        if (index < projectCards.length - 1) {
          ScrollTrigger.create({
            trigger: card,
            start: () => pinStart(card),
            endTrigger: projectCards[projectCards.length - 1],
            end: () => pinStart(projectCards[projectCards.length - 1]),
            invalidateOnRefresh: true,
            pin: true,
            pinSpacing: false,
          });
        }

        if (index < projectCards.length - 1) {
          ScrollTrigger.create({
            trigger: projectCards[index + 1],
            start: 'top bottom',
            end: 'top top',
            invalidateOnRefresh: true,
            onUpdate: contextSafe!((self: ScrollTrigger) => {
              const progress = self.progress;
              const scale: number = 1 - progress * 0.1;
              const rotation = (index % 2 === 0 ? 5 : -5) * progress;
              const afterOpacity = progress;
              gsap.set(card, {
                scale,
                rotation,
                '--after-opacity': afterOpacity,
              });
            }) as (self: ScrollTrigger) => void,
          });
        }
      });
      return () => projectCards.forEach(card => {
        const element = card as HTMLElement;
        element.style.removeProperty('transform');
        element.style.removeProperty('--after-opacity');
      });
      });
      return () => media.revert();
    },
    { scope: container, dependencies: [reduced], revertOnUpdate: true }
  );


  return <div className="project-cards relative w-full h-full bg-black overflow-hidden" ref={container}>{children}</div>;
}
