import { readFile } from 'fs/promises';
import path from 'path';
import Link from 'next/link';

// Shows the optimizer's latest result. Run `python main.py` and refresh this page.
export const dynamic = 'force-dynamic';

type Route = {
  id: string; route_date: string; estimated_duration_min: number;
  _plate_number: string; _driver_name?: string; _peak_boxes: number;
  _max_box_capacity: number; _load_pct: number; _km: number;
};
type Stop = {
  id: string; route_id: string; sequence_number: number; stop_type: 'pickup' | 'dropoff';
  planned_arrival_at: string; _tracking_code?: string; _address?: string;
  _boxes: number; _on_board: number; _deadline_at: string;
};
type Plan = {
  routes: Route[];
  route_stops: Stop[];
  unassigned: { order_id: string; tracking_code?: string; reason: string }[];
  summary: { orders_planned: number; orders_unassigned: number; trucks_used: number };
};

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' });

async function loadPlan(): Promise<Plan | null> {
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), 'output', 'plan.json'), 'utf8'));
  } catch {
    return null;
  }
}

export default async function PlanPage() {
  const plan = await loadPlan();
  return (
    <main className="mx-auto max-w-5xl p-6">
      <Link href="/hq" className="text-label text-brand">← Dashboard</Link>
      <h1 className="mt-3 font-display text-title">Truck plan</h1>
      {!plan ? (
        <p className="mt-4 text-muted">No plan yet. Run <code className="font-mono">python main.py</code>, then refresh.</p>
      ) : (
        <>
          <p className="mt-1 text-muted">
            {plan.summary.orders_planned} orders on {plan.summary.trucks_used} trucks, {plan.summary.orders_unassigned} not planned
          </p>
          {plan.routes.map((r) => (
            <section key={r.id} className="mt-6 overflow-x-auto rounded-lg border border-line bg-surface p-4">
              <h2 className="text-heading">{r._plate_number} · {r._driver_name ?? 'No driver'}</h2>
              <p className="text-caption text-muted">
                {r.route_date} · {r.estimated_duration_min} min · {r._km} km · max {r._peak_boxes}/{r._max_box_capacity} boxes ({r._load_pct}%)
              </p>
              <table className="tabular mt-3 w-full text-left">
                <thead className="text-label text-muted">
                  <tr><th>#</th><th>Arrive</th><th>Action</th><th>Order</th><th>Address</th><th>Boxes</th><th>On board</th><th>Deadline</th></tr>
                </thead>
                <tbody>
                  {plan.route_stops
                    .filter((s) => s.route_id === r.id)
                    .sort((a, b) => a.sequence_number - b.sequence_number)
                    .map((s) => (
                      <tr key={s.id} className="border-t border-line">
                        <td className="py-2">{s.sequence_number}</td>
                        <td className="font-mono">{time(s.planned_arrival_at)}</td>
                        <td>{s.stop_type === 'pickup' ? 'Pick up' : 'Drop off'}</td>
                        <td>{s._tracking_code}</td>
                        <td>{s._address ?? '—'}</td>
                        <td>{s._boxes}</td>
                        <td>{s._on_board}</td>
                        <td className="font-mono">{time(s._deadline_at)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </section>
          ))}
          {plan.unassigned.length > 0 && (
            <section className="mt-6 rounded-lg bg-warn-bg p-4 text-warn-fg">
              <h2 className="text-heading">Not planned</h2>
              <ul className="mt-2">
                {plan.unassigned.map((u) => (
                  <li key={u.order_id}>{u.tracking_code ?? u.order_id}: {u.reason.replaceAll('_', ' ')}</li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
