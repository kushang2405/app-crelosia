import type { Config } from 'tailwindcss';

/**
 * Brand colours resolve through CSS custom properties so the Appearance
 * settings (primary colour, light/dark theme) can restyle the whole app at
 * runtime. Defaults live in `app/globals.css` under `:root`; the overrides
 * are written by `applySettingsToDocument` in `app/lib/settings.ts`.
 *
 * The `<alpha-value>` placeholder keeps every existing opacity modifier
 * working, e.g. `text-ink/60`, `bg-lilac/40`, `ring-plum/25`.
 */
const v = (name: string) => `rgb(var(${name}) / <alpha-value>)`;

const config: Config = {
  content: ['./app/**/*.{js,ts,jsx,tsx,mdx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        /* Brand — Apple Blue (#007AFF) by default, clinic-customizable */
        plum: v('--c-plum'),
        grape: v('--c-grape'),
        lilac: v('--c-lilac'),
        iris: v('--c-iris'),
        /* Neutrals — Apple system canvas & hairline tokens */
        ink: v('--c-ink'),
        canvas: v('--c-canvas'),
        line: v('--c-line'),
        surface: v('--c-surface'),
        muted: '#86868B',
        /* Apple System Semantics */
        coral: '#FF3B30',
        appleGreen: '#34C759',
        appleOrange: '#FF9500',
        appleTeal: '#30B0C7',
      },
      boxShadow: {
        soft: '0 1px 3px rgba(0, 0, 0, 0.04), 0 12px 32px -8px rgba(0, 0, 0, 0.06)',
        'apple-sm': '0 1px 2px rgba(0, 0, 0, 0.05), 0 2px 8px rgba(0, 0, 0, 0.04)',
        'apple-sheet': '0 24px 60px -12px rgba(0, 0, 0, 0.22), 0 0 0 1px rgba(0, 0, 0, 0.06)',
        lift: '0 8px 20px -6px rgb(var(--c-plum) / 0.34)',
        'lift-sm': '0 4px 12px -4px rgb(var(--c-plum) / 0.24)',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"SF Pro Display"',
          'var(--font-plus-jakarta)',
          'system-ui',
          'sans-serif',
        ],
      },
      transitionTimingFunction: {
        'out-soft': 'cubic-bezier(0.22, 1, 0.36, 1)',
        'apple-spring': 'cubic-bezier(0.175, 0.885, 0.32, 1.1)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(-4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        popIn: {
          '0%': { opacity: '0', transform: 'scale(0.96) translateY(-4px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        materialize: {
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        checkPop: {
          '0%': { transform: 'scale(0.5)', opacity: '0' },
          '70%': { transform: 'scale(1.12)' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
      },
      animation: {
        fadeIn: 'fadeIn 0.18s cubic-bezier(0.22, 1, 0.36, 1)',
        popIn: 'popIn 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
        materialize: 'materialize 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
        checkPop: 'checkPop 0.22s cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
export default config;
