'use client';

import { useId } from 'react';

/** Standalone Concept 3 Hex Shield Pulse squircle icon tile. */
export function CrelosiaIcon({ className = 'w-12 h-12' }: { className?: string }) {
  const gradId = useId();
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      fill="none"
      className={className}
      aria-label="Crelosia"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgb(var(--c-plum, 76 29 149))" />
          <stop offset="100%" stopColor="rgb(var(--c-iris, 124 58 237))" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="92" height="92" rx="24" fill={`url(#${gradId})`} />
      <path
        d="M 69 32 L 50 21 L 25 35.5 L 25 64.5 L 50 79 L 69 68"
        stroke="#FFFFFF"
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 39 50 L 46.5 50 L 51 39 L 57 61 L 61.5 50 L 75 50"
        stroke="#F17F65"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Transparent Concept 3 Hex Shield Pulse mark. */
export function CrelosiaMark({ className = 'w-11 h-11' }: { className?: string }) {
  const gradId = useId();
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="20" y1="15" x2="80" y2="85" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="rgb(var(--c-plum, 76 29 149))" />
          <stop offset="100%" stopColor="rgb(var(--c-iris, 124 58 237))" />
        </linearGradient>
      </defs>
      <path
        d="M 69 31 L 50 20 L 24 35 L 24 65 L 50 80 L 69 69"
        stroke={`url(#${gradId})`}
        strokeWidth="11.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 38 50 L 46 50 L 51 38 L 57 62 L 62 50 L 76 50"
        stroke="#F17F65"
        strokeWidth="6.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Horizontal Concept 3 lockup with the Crelosia wordmark. */
export function CrelosiaWordmark({ className = '' }: { className?: string }) {
  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <CrelosiaMark className="w-12 h-12 shrink-0" />
      <div className="leading-none text-left">
        <div className="text-[28px] font-extrabold tracking-tight text-ink">Crelosia</div>
        <div className="text-[10px] font-semibold tracking-[0.18em] text-ink/55 uppercase mt-1">
          Clinic Platform
        </div>
      </div>
    </div>
  );
}
