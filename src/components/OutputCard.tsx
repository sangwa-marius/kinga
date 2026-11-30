import { useState } from 'react';
import type { Decision, Route } from '../lib/policy';
import { MaskedText } from './Highlight';
import { Markdown } from './Markdown';
import { Chip, Cloud, Copy, Shield } from './icons';

export interface RunState {
  phase: 'idle' | 'running' | 'done' | 'error';
  route?: Route;
  decision?: Decision;
  output?: string;
  /** Model output before placeholders were restored (only for masked runs). */
  rawOutput?: string;
  /** Exactly what was uploaded, when masking was used. */
  wire?: string | null;
  source?: 'on_device' | 'in_cloud';
  ms?: number;
  error?: string;
}

export function OutputCard({ run }: { run: RunState }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!run.output) return;
    try {
      await navigator.clipboard.writeText(run.output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be denied (insecure context or permissions); fail quietly.
    }
  };
  const onDevice = run.source === 'on_device';

  return (
    <section className="card" aria-labelledby="out-title">
      <div className="card-head">
        <h2 className="card-title" id="out-title">Result</h2>
        <div className="out-meta">
          {run.phase === 'done' && run.source && (
            <span className="badge" style={{ '--k': onDevice ? 'var(--device)' : 'var(--cloud)' } as React.CSSProperties}>
              {onDevice ? <Chip /> : <Cloud />}
              {onDevice ? 'Gemini Nano · on device' : 'Gemini · cloud'}
            </span>
          )}
          {run.phase === 'done' && run.ms !== undefined && <span className="card-sub">{(run.ms / 1000).toFixed(1)}s</span>}
          {run.output && run.phase === 'done' && (
            <button className="btn ghost sm" onClick={copy}>
              <Copy width={14} height={14} /> {copied ? 'Copied' : 'Copy'}
            </button>
          )}
        </div>
      </div>
      <div className="card-body" aria-live="polite">
        {run.phase === 'error' && <div className="error">{run.error}</div>}
        {run.phase === 'idle' && (
          <div className="output-empty">
            <span className="output-empty-icon"><Shield /></span>
            <p>
              Pick a task and press <strong>Run privately</strong>.
              <br />
              Kinga chooses the most private route that can do the job.
            </p>
          </div>
        )}
        {(run.phase === 'running' || run.phase === 'done') && (
          <div className={`output ${run.phase === 'running' ? 'caret' : ''}`}>
            {run.output ? <Markdown text={run.output} /> : run.phase === 'running' ? <p className="muted">Thinking…</p> : <p className="muted">(empty response)</p>}
          </div>
        )}
        {run.wire && (run.phase === 'done' || run.phase === 'running') && (
          <details className="wire">
            <summary>Show exactly what was sent to the cloud and what came back</summary>
            <p className="card-sub">Sent (masked):</p>
            <pre><MaskedText text={run.wire} /></pre>
            {run.rawOutput && (
              <>
                <p className="card-sub">Received, before restoring on your device:</p>
                <pre><MaskedText text={run.rawOutput} /></pre>
              </>
            )}
          </details>
        )}
      </div>
    </section>
  );
}
