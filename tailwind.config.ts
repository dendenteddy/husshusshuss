import type { Config } from 'tailwindcss';

// Every value here comes from the TruckTrack design system (tokens.json).
// Spacing is limited to the 4px grid on purpose, so screens stay consistent.
const c = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    spacing: {
      0: '0', px: '1px', 0.5: '2px', 1: '4px', 2: '8px', 3: '12px', 4: '16px', 5: '20px', 6: '24px',
      8: '32px', 10: '40px', 11: '44px', 12: '48px', 14: '56px', 16: '64px', 20: '80px', 24: '96px',
    },
    borderRadius: { none: '0', sm: '6px', md: '10px', lg: '16px', full: '999px' },
    colors: {
      transparent: 'transparent',
      white: '#ffffff',
      paper: c('paper'), surface: c('surface'), sunken: c('surface-sunken'),
      line: c('line'), 'line-strong': c('line-strong'),
      ink: c('ink'), muted: c('muted'),
      brand: c('brand'), 'on-brand': c('on-brand'), 'brand-tint': c('brand-tint'),
      accent: c('accent'), 'on-accent': c('on-accent'), focus: c('focus'),
      'ok-bg': c('status-ok-bg'), 'ok-fg': c('status-ok-fg'),
      'warn-bg': c('status-warn-bg'), 'warn-fg': c('status-warn-fg'),
      'danger-bg': c('status-danger-bg'), 'danger-fg': c('status-danger-fg'),
      'info-bg': c('status-info-bg'), 'info-fg': c('status-info-fg'),
      'route-1': c('route-1'), 'route-2': c('route-2'), 'route-3': c('route-3'), 'route-4': c('route-4'),
    },
    fontFamily: {
      display: ['Archivo', 'IBM Plex Sans JP', 'system-ui', 'sans-serif'],
      sans: ['IBM Plex Sans', 'IBM Plex Sans JP', 'system-ui', 'sans-serif'],
      mono: ['IBM Plex Mono', 'ui-monospace', 'monospace'],
    },
    fontSize: {
      'display-xl': ['56px', { lineHeight: '60px', letterSpacing: '-0.02em', fontWeight: '700' }],
      display: ['40px', { lineHeight: '44px', letterSpacing: '-0.015em', fontWeight: '700' }],
      title: ['28px', { lineHeight: '34px', letterSpacing: '-0.01em', fontWeight: '700' }],
      heading: ['20px', { lineHeight: '28px', fontWeight: '600' }],
      'body-lg': ['17px', { lineHeight: '26px' }],
      body: ['15px', { lineHeight: '22px' }],
      label: ['13px', { lineHeight: '18px', letterSpacing: '0.01em', fontWeight: '600' }],
      caption: ['12px', { lineHeight: '16px' }],
      'data-xl': ['32px', { lineHeight: '36px', fontWeight: '600' }],
      data: ['14px', { lineHeight: '20px', fontWeight: '500' }],
    },
    extend: {
      boxShadow: { sheet: '0 8px 24px rgba(17,19,24,0.12)' },
      minHeight: { touch: '44px', 'touch-driver': '56px' },
      minWidth: { touch: '44px', 'touch-driver': '56px' },
    },
  },
  plugins: [],
};
export default config;
