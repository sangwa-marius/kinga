import { ENTITY_LABELS, type EntityType } from '../lib/pii';
import type { Receipt } from '../lib/receipts';
import { ROUTE_META } from './RouteCard';
import { Chip, Cloud } from './icons';

export function LedgerView({ receipts, synced }: { receipts: Receipt[]; synced: boolean }) {
  const total = receipts.length;
  const onDevice = receipts.filter((r) => r.source === 'on_device').length;
  const protectedValues = receipts.reduce(
    (s, r) => s + Object.values(r.protectedCounts ?? {}).reduce((a, b) => a + (b ?? 0), 0),
    0,
  );
  const maskedUploads = receipts.reduce((s, r) => s + (r.maskedValues ?? 0), 0);

  return (
    <div>
      <div className="page-head">
        <h1>Privacy ledger</h1>
        <p>
          A receipt for every AI request: where it ran and what was protected. Receipts hold metadata only, never your text.
          {synced ? ' Synced to your private Firestore space.' : ' Stored on this device.'}
        </p>
      </div>
      <div className="stats">
        <div className="card stat" style={{ '--k': 'var(--ink-3)' } as React.CSSProperties}><div className="num">{total}</div><div className="lbl">AI requests</div></div>
        <div className="card stat" style={{ '--k': 'var(--device)' } as React.CSSProperties}><div className="num">{total ? Math.round((onDevice / total) * 100) : 0}%</div><div className="lbl">Ran fully on device</div></div>
        <div className="card stat" style={{ '--k': 'var(--e-person)' } as React.CSSProperties}><div className="num">{protectedValues}</div><div className="lbl">Personal values protected</div></div>
        <div className="card stat" style={{ '--k': 'var(--cloud)' } as React.CSSProperties}><div className="num">{maskedUploads}</div><div className="lbl">Values masked before upload</div></div>
      </div>
      <section className="card">
        {receipts.length === 0 ? (
          <div className="empty-state">No requests yet. Run a task in the workspace to create your first receipt.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Task</th>
                  <th>Route</th>
                  <th>Ran on</th>
                  <th>Sensitivity</th>
                  <th>Protected</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {receipts.map((r) => (
                  <tr key={r.id}>
                    <td>{new Date(r.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td>
                    <td>{r.taskLabel}{r.usedImage ? ' · photo' : ''}</td>
                    <td>
                      <span className="badge" style={{ '--k': ROUTE_META[r.route]?.color } as React.CSSProperties}>
                        {ROUTE_META[r.route]?.short ?? r.route}
                      </span>
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        {r.source === 'on_device' ? <Chip width={15} /> : <Cloud width={15} />}
                        {r.source === 'on_device' ? 'Device' : 'Cloud'}
                      </span>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{r.sensitivity}</td>
                    <td style={{ whiteSpace: 'normal', minWidth: 180 }}>
                      {Object.entries(r.protectedCounts ?? {})
                        .map(([t, n]) => `${n} ${ENTITY_LABELS[t as EntityType] ?? t}`)
                        .join(', ') || '-'}
                    </td>
                    <td>{(r.ms / 1000).toFixed(1)}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
