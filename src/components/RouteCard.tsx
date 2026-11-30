import type { Decision, Route } from '../lib/policy';
import type { RunState } from './OutputCard';
import { Chip, Cloud, Mask, Offline, Pause, Restore, Scan } from './icons';

export const ROUTE_META: Record<Route, { label: string; color: string; short: string }> = {
  local: { label: 'Stays on this device', short: 'On device', color: 'var(--device)' },
  hybrid: { label: 'On device first, cloud fallback', short: 'Hybrid', color: 'var(--device)' },
  'masked-cloud': { label: 'Masked on device, then cloud', short: 'Masked cloud', color: 'var(--cloud)' },
  held: { label: 'Waiting for your consent', short: 'Held', color: 'var(--held)' },
  unavailable: { label: 'Cannot run right now', short: 'Unavailable', color: 'var(--danger)' },
};

export function RouteCard({ decision, run, hasMaskables }: { decision: Decision; run: RunState; hasMaskables: boolean }) {
  const route = run.phase === 'running' || run.phase === 'done' ? (run.route ?? decision.route) : decision.route;
  const meta = ROUTE_META[route];
  const masks = route === 'masked-cloud' && hasMaskables;
  const cloudGen = route === 'masked-cloud' || (route === 'hybrid' && run.phase === 'done' && run.source === 'in_cloud');
  const busy = run.phase === 'running';
  const done = run.phase === 'done';
  const blocked = route === 'held' || route === 'unavailable';

  const hops = [
    { name: 'Scan', where: 'This device', icon: <Scan />, k: 'var(--device)', active: true },
    { name: 'Mask', where: masks ? 'Placeholders' : 'Not needed', icon: <Mask />, k: 'var(--device)', active: masks, skipped: !masks },
    {
      name: 'Generate',
      where: blocked ? meta.short : cloudGen ? 'Cloud (Gemini)' : 'Gemini Nano',
      icon: blocked ? (route === 'held' ? <Pause /> : <Offline />) : cloudGen ? <Cloud /> : <Chip />,
      k: blocked ? meta.color : cloudGen ? 'var(--cloud)' : 'var(--device)',
      active: !blocked,
      busy,
    },
    { name: 'Restore', where: masks ? 'This device' : 'Not needed', icon: <Restore />, k: 'var(--device)', active: masks, skipped: !masks },
  ];

  return (
    <section className="card" aria-labelledby="route-title">
      <div className="card-head">
        <h2 className="card-title" id="route-title">Privacy route</h2>
        <span className="card-sub">Decided per request by Kinga's policy</span>
      </div>
      <div className="card-body">
        <div className="route">
          {hops.map((h) => (
            <div
              key={h.name}
              className={`hop ${h.active ? 'active' : ''} ${h.skipped ? 'skipped' : ''} ${h.busy && h.active ? 'busy' : ''}`}
              style={{ '--k': h.k } as React.CSSProperties}
            >
              <div className="hop-icon">{h.icon}</div>
              <div className="hop-name">{h.name}</div>
              <div className="hop-where">{h.where}</div>
            </div>
          ))}
        </div>
        <div className="route-verdict" style={{ '--k': meta.color } as React.CSSProperties}>
          <strong>{done && run.source ? (run.source === 'on_device' ? 'Ran on this device' : 'Ran in the cloud') : meta.label}</strong>
          {done && route === 'masked-cloud' && hasMaskables && (
            <span className="card-sub">· real values never left your device</span>
          )}
        </div>
        <ul className="reasons">
          {(run.phase === 'done' || run.phase === 'running' ? (run.decision ?? decision) : decision).reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
