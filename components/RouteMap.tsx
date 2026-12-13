import { DEPOT } from '@/lib/data';
import { SatelliteMap } from './SatelliteMap';

export type MapRoute = {
  color: 1 | 2 | 3 | 4;
  label: string;
  stops: { id: string; x: number; y: number; lat?: number; lng?: number; done: boolean; current?: boolean; failed?: boolean }[];
  /** Where the truck starts, when real coordinates are known. */
  start?: { lat: number; lng: number };
};

/** Highlight the way from the driver's position to one stop; the rest of the route fades. */
export type MapNav = { from: { x: number; y: number }; toId: string };

/**
 * Schematic map drawn in SVG from the demo coordinates (0–100).
 * Swap for a real map (Google Maps, Mapbox, MapLibre) when you connect geocoding.
 */
export function RouteMap({ routes, className = '', title = 'Route map', nav }: { routes: MapRoute[]; className?: string; title?: string; nav?: MapNav }) {
  const target = nav ? routes.flatMap((r) => r.stops).find((s) => s.id === nav.toId) : undefined;
  // Follow the streets: across first, then up or down.
  const navPath = nav && target ? `M${nav.from.x} ${nav.from.y} L${target.x} ${nav.from.y} L${target.x} ${target.y}` : '';

  // Real coordinates (from the model's data) get the satellite map; demo data keeps the drawn one.
  if (routes.some((r) => r.stops.some((s) => typeof s.lat === 'number'))) {
    return <SatelliteMap routes={routes} className={className} title={title} navToId={nav?.toId} />;
  }

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" role="img" aria-label={title} className={`block bg-sunken ${className}`}>
      {/* streets */}
      <g stroke="rgb(var(--line))" strokeWidth="1.6" fill="none" strokeLinecap="round">
        <path d="M0 30 H100 M0 64 H100 M22 0 V100 M70 0 V100 M0 88 L40 52 L100 40" />
      </g>
      <g stroke="rgb(var(--line))" strokeWidth="0.7" fill="none">
        <path d="M0 14 H100 M0 46 H100 M0 78 H100 M10 0 V100 M38 0 V100 M54 0 V100 M86 0 V100" />
      </g>
      {routes.map((r) => {
        const pts = [{ x: DEPOT.x, y: DEPOT.y }, ...r.stops];
        const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
        return (
          <g key={r.label}>
            <path
              d={d}
              fill="none"
              stroke={`rgb(var(--route-${r.color}))`}
              strokeWidth={navPath ? 0.8 : 1.4}
              strokeDasharray={navPath ? '1 2' : undefined}
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity={navPath ? 0.5 : 0.9}
            />
            {navPath && r.stops.some((s) => s.id === nav?.toId) && (
              <>
                <path d={navPath} fill="none" stroke="rgb(var(--brand))" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
                {target && <circle cx={target.x} cy={target.y} r="5.2" fill="none" stroke="rgb(var(--brand))" strokeWidth="0.9" />}
              </>
            )}
            {r.stops.map((s, i) => (
              <g key={s.id}>
                <circle
                  cx={s.x}
                  cy={s.y}
                  r={s.current ? 3.6 : 2.8}
                  fill={s.current ? 'rgb(var(--accent))' : s.done ? 'rgb(var(--surface))' : `rgb(var(--route-${r.color}))`}
                  stroke={s.current ? 'rgb(var(--on-accent))' : s.failed ? 'rgb(var(--status-danger-fg))' : `rgb(var(--route-${r.color}))`}
                  strokeWidth={s.current ? 0.6 : 0.8}
                />
                <text x={s.x} y={s.y + 1.1} textAnchor="middle" fontSize="3" fontWeight="700" fontFamily="IBM Plex Mono, monospace" fill={s.current ? 'rgb(var(--on-accent))' : s.done ? 'rgb(var(--ink))' : 'rgb(var(--on-brand))'}>
                  {i + 1}
                </text>
              </g>
            ))}
          </g>
        );
      })}
      {/* depot */}
      <rect x={DEPOT.x - 3} y={DEPOT.y - 3} width="6" height="6" rx="1.5" fill="rgb(var(--ink))" />
      <text x={DEPOT.x} y={DEPOT.y + 8} textAnchor="middle" fontSize="2.8" fontWeight="600" fill="rgb(var(--ink))" fontFamily="IBM Plex Sans, sans-serif">
        Depot
      </text>
      {/* driver's position (last finished stop, or the depot) */}
      {navPath && nav && <circle cx={nav.from.x} cy={nav.from.y} r="2.4" fill="rgb(var(--brand))" stroke="rgb(var(--surface))" strokeWidth="1" />}
    </svg>
  );
}
