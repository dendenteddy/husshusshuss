'use client';

import 'leaflet/dist/leaflet.css';
import type { LayerGroup, Map as LeafletMap } from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import type { MapRoute } from './RouteMap';

// Satellite tiles from Esri: no API key. Commercial use needs an ArcGIS account.
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services';
const tiles = (name: string) => `${ESRI}/${name}/MapServer/tile/{z}/{y}/{x}`;

const color = (n: number) => `rgb(var(--route-${n}))`;

function pin(text: string, background: string, ink = '#fff', size = 26, ring = '#fff') {
  return `<div style="width:${size}px;height:${size}px;border-radius:999px;background:${background};color:${ink};border:2px solid ${ring};box-shadow:0 2px 6px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;font:700 12px 'IBM Plex Mono',monospace">${text}</div>`;
}

/** A real map with satellite imagery, street names, numbered drop-off pins and route lines. */
export function SatelliteMap({ routes, className = '', title, navToId }: { routes: MapRoute[]; className?: string; title: string; navToId?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const fitted = useRef('');
  const [ready, setReady] = useState(false);

  // Create the map once. Leaflet needs the browser, so it is loaded here.
  useEffect(() => {
    let gone = false;
    import('leaflet').then((L) => {
      if (gone || !box.current) return;
      const m = L.map(box.current, { scrollWheelZoom: false }).setView([35.68, 139.75], 12);
      const satellite = L.layerGroup([
        L.tileLayer(tiles('World_Imagery'), { maxZoom: 19, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' }),
        L.tileLayer(tiles('Reference/World_Transportation'), { maxZoom: 19, opacity: 0.45 }),
        L.tileLayer(tiles('Reference/World_Boundaries_and_Places'), { maxZoom: 19 }),
      ]).addTo(m);
      const streets = L.tileLayer(tiles('World_Street_Map'), { maxZoom: 19, attribution: '© Esri' });
      L.control.layers({ Satellite: satellite, Map: streets }, undefined, { collapsed: false }).addTo(m);
      layer.current = L.layerGroup().addTo(m);
      map.current = m;
      setReady(true);
    });
    return () => {
      gone = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // Redraw pins and lines whenever the routes change.
  useEffect(() => {
    if (!ready) return;
    import('leaflet').then((L) => {
      const m = map.current;
      const group = layer.current;
      if (!m || !group) return;
      group.clearLayers();
      const all: [number, number][] = [];
      const used = new Map<string, number>();

      for (const r of routes) {
        // Drop-offs at the same spot are fanned out slightly so each number stays visible.
        const stops = r.stops
          .map((s, i) => ({ ...s, number: i + 1 }))
          .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
          .map((s) => {
            const key = `${s.lat},${s.lng}`;
            const n = used.get(key) ?? 0;
            used.set(key, n + 1);
            const at: [number, number] = [s.lat!, s.lng!];
            // Pixel offset, so it stays readable at any zoom.
            const shift: [number, number] = n ? [Math.round(20 * Math.cos(n * 2.4)), Math.round(20 * Math.sin(n * 2.4))] : [0, 0];
            return { ...s, at, shift };
          });
        if (!stops.length) continue;
        const start: [number, number] | null = r.start ? [r.start.lat, r.start.lng] : null;
        const line = [...(start ? [start] : []), ...stops.map((s) => s.at)];
        all.push(...line);

        L.polyline(line, { color: '#fff', weight: 7, opacity: navToId ? 0.4 : 0.85 }).addTo(group);
        L.polyline(line, { color: color(r.color), weight: 4, opacity: navToId ? 0.5 : 1 }).addTo(group);

        const target = stops.findIndex((s) => s.id === navToId);
        if (target >= 0) {
          const before = stops.slice(0, target).filter((s) => s.done).pop();
          const from = before?.at ?? start;
          if (from) L.polyline([from, stops[target].at], { color: '#1f4fe0', weight: 8 }).addTo(group);
        }

        if (start) {
          L.marker(start, { icon: L.divIcon({ className: '', html: pin('▲', '#111318', color(r.color), 22, color(r.color)), iconSize: [22, 22] }) })
            .bindTooltip(`${r.label} start`)
            .addTo(group);
        }
        for (const s of stops) {
          const size = s.current ? 32 : 26;
          const html = s.current ? pin(String(s.number), '#c6f24e', '#111318', size, '#111318') : s.done ? pin(String(s.number), '#fff', '#111318', size, color(r.color)) : pin(String(s.number), color(r.color), '#fff', size, s.failed ? '#a61b1b' : '#fff');
          L.marker(s.at, { icon: L.divIcon({ className: '', html, iconSize: [size, size], iconAnchor: [size / 2 - s.shift[0], size / 2 - s.shift[1]] }), zIndexOffset: s.current ? 1000 : 0 })
            .bindTooltip(`${r.label} · stop ${s.number} · ${s.id}`)
            .addTo(group);
        }
      }

      // Zoom to the routes when they change, but don't undo the user's own zooming.
      const key = JSON.stringify(all);
      if (all.length && key !== fitted.current) {
        fitted.current = key;
        m.fitBounds(all, { padding: [32, 32] });
      }
    });
  }, [ready, routes, navToId]);

  return <div ref={box} role="img" aria-label={title} className={`relative z-0 ${className}`} />;
}
