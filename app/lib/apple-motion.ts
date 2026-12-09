'use client';

import { useReducedMotion, type Transition } from 'motion/react';

/**
 * Apple Fluid Design motion presets & gesture math,
 * translated from WWDC Designing Fluid Interfaces.
 */

export const APPLE_SPRINGS = {
  /** Critically damped default (damping 1.0, response ~0.35s) — no overshoot. */
  ui: { type: 'spring', bounce: 0, duration: 0.35 } satisfies Transition,
  /** Fast spring for segmented indicators, switches, and anchored menus. */
  snappy: { type: 'spring', bounce: 0, duration: 0.26 } satisfies Transition,
  /** Momentum-carrying sheet / drawer release spring (damping ~0.8, response ~0.32s). */
  sheet: { type: 'spring', bounce: 0.16, duration: 0.34 } satisfies Transition,
  /** Gentle opacity-only fallback for prefers-reduced-motion: reduce. */
  reduced: { duration: 0.16, ease: 'easeOut' } satisfies Transition,
};

/**
 * Exponential-decay momentum projection from Apple's Designing Fluid Interfaces.
 * decelerationRate ~0.998 for scroll/drawer inertia, ~0.99 for snappier throws.
 */
export function projectVelocity(initialVelocityPxPerSec: number, decelerationRate = 0.995): number {
  return ((initialVelocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

/**
 * Progressive rubber-band resistance past a boundary so edges feel soft, not frozen.
 */
export function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  if (!dimension) return 0;
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

export function useAppleReducedMotion(): boolean {
  return Boolean(useReducedMotion());
}
