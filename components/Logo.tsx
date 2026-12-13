export function Mark({ size = 32, ink = false }: { size?: number; ink?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      {!ink && <rect width="48" height="48" rx="12" fill="#1F4FE0" />}
      <g transform="translate(6 0) skewX(-14)" fill={ink ? 'currentColor' : '#FFFFFF'}>
        <rect x="15" y="12" width="22" height="6.5" rx="1.5" />
        <rect x="23" y="12" width="6.5" height="24" rx="1.5" />
      </g>
      <rect x="8" y="21" width="8" height="4" rx="2" fill={ink ? 'currentColor' : '#C6F24E'} />
      <rect x="5" y="28" width="11" height="4" rx="2" fill={ink ? 'currentColor' : '#C6F24E'} />
    </svg>
  );
}

/** Lockup: mark + upright wordmark in Archivo Bold. */
export function Logo({ size = 32, label }: { size?: number; label?: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Mark size={size} />
      <span className="font-display font-bold tracking-[-0.02em]" style={{ fontSize: size * 0.62 }}>
        TruckTrack
      </span>
      {label && <span className="ml-1 rounded-full bg-sunken px-2 py-0.5 text-label text-muted">{label}</span>}
    </span>
  );
}
