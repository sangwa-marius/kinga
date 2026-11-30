import { useState } from 'react';
import { ENTITY_LABELS, type Entity, type Sensitivity } from '../lib/pii';
import { ENTITY_COLOR, HighlightedText, MaskedText } from './Highlight';
import { Scan } from './icons';

const SENS: Record<Sensitivity, { pct: number; color: string; text: string }> = {
  none: { pct: 4, color: 'var(--device)', text: 'No personal data found.' },
  low: { pct: 30, color: 'var(--device)', text: 'A little personal data.' },
  medium: { pct: 62, color: 'var(--held)', text: 'Contains identifying personal data.' },
  high: { pct: 100, color: 'var(--danger)', text: 'Contains special-category or financial/ID data.' },
};

export function ScanCard(props: {
  text: string;
  entities: Entity[];
  released: Set<string>;
  keyOf: (e: Entity) => string;
  onToggle: (e: Entity) => void;
  sensitivity: Sensitivity;
  aiReason: string | null;
  aiUsed: boolean;
  masked: string;
  scanning: boolean;
  scanError: string | null;
  deviceReady: boolean;
  onDeepScan: () => void;
}) {
  const [view, setView] = useState<'original' | 'cloud'>('original');
  const s = SENS[props.sensitivity];

  // One chip per distinct value.
  const unique = new Map<string, Entity>();
  for (const e of props.entities) if (!unique.has(props.keyOf(e))) unique.set(props.keyOf(e), e);
  const protectedEntities = props.entities.filter((e) => !props.released.has(props.keyOf(e)));

  return (
    <section className="card" aria-labelledby="scan-title">
      <div className="card-head">
        <span className="step-no">2</span>
        <h2 className="card-title" id="scan-title">Privacy scan</h2>
        <span className="card-sub">{props.aiUsed ? 'Rules + Gemini Nano, on this device' : 'Local rules, on this device'}</span>
        <span className="spacer" />
        <button
          className="btn sm"
          onClick={props.onDeepScan}
          disabled={!props.deviceReady || props.scanning}
          title={props.deviceReady ? 'Find names, places and health details with Gemini Nano' : 'Needs Gemini Nano in Chrome'}
        >
          <Scan width={15} height={15} /> {props.scanning ? 'Scanning…' : props.aiUsed ? 'Re-scan' : 'Deep scan'}
        </button>
      </div>
      <div className="card-body">
        <div className="sens">
          <div className="sens-meter" aria-hidden="true">
            <span style={{ width: `${s.pct}%`, background: s.color }} />
          </div>
          <span className="sens-label" style={{ color: s.color }}>{props.sensitivity}</span>
        </div>
        <p className="sens-reason">
          {props.aiReason || s.text}{' '}
          {protectedEntities.length > 0 && `${protectedEntities.length} value${protectedEntities.length === 1 ? '' : 's'} protected.`}
        </p>
        {props.scanError && <p className="sens-reason" style={{ color: 'var(--danger)' }}>On-device scan failed: {props.scanError}</p>}

        {unique.size > 0 && (
          <div className="entities" role="group" aria-label="Detected personal data. Click to stop protecting a value.">
            {[...unique.values()].map((e) => {
              const on = !props.released.has(props.keyOf(e));
              return (
                <button
                  key={props.keyOf(e)}
                  className="entity"
                  aria-pressed={on}
                  style={{ '--c': ENTITY_COLOR[e.type] } as React.CSSProperties}
                  onClick={() => props.onToggle(e)}
                  title={on ? 'Protected. Click to allow this value to be shared.' : 'Not protected. Click to protect.'}
                >
                  <span className="etype">{ENTITY_LABELS[e.type]}</span>
                  <span className="evalue">{e.text}</span>
                  {e.source === 'device-ai' && <span className="esrc">Nano</span>}
                </button>
              );
            })}
          </div>
        )}

        <div className="preview-head">
          <div className="segmented" role="group" aria-label="Preview">
            <button aria-pressed={view === 'original'} onClick={() => setView('original')}>Original</button>
            <button aria-pressed={view === 'cloud'} onClick={() => setView('cloud')}>What the cloud would see</button>
          </div>
          <span className="hint">
            {view === 'original' ? 'Highlighted values never leave unmasked.' : 'Placeholders are restored on your device.'}
          </span>
        </div>
        <div className="preview" aria-live="polite">
          {props.text ? (
            view === 'original' ? (
              <HighlightedText text={props.text} entities={protectedEntities} />
            ) : (
              <MaskedText text={props.masked} />
            )
          ) : (
            <span style={{ color: 'var(--ink-3)' }}>Nothing to scan yet.</span>
          )}
        </div>
      </div>
    </section>
  );
}
