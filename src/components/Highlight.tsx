import { Fragment } from 'react';
import { ENTITY_LABELS, type Entity, type EntityType } from '../lib/pii';

export const ENTITY_COLOR: Record<EntityType, string> = {
  PERSON: 'var(--e-person)',
  EMAIL: 'var(--e-contact)',
  PHONE: 'var(--e-contact)',
  IP: 'var(--e-contact)',
  NATIONAL_ID: 'var(--e-id)',
  CARD: 'var(--e-id)',
  IBAN: 'var(--e-id)',
  ACCOUNT: 'var(--e-id)',
  DATE_OF_BIRTH: 'var(--e-id)',
  HEALTH: 'var(--e-health)',
  ADDRESS: 'var(--e-place)',
  LOCATION: 'var(--e-place)',
  ORG: 'var(--e-other)',
};

/** Original text with each detected value highlighted by category. */
export function HighlightedText({ text, entities }: { text: string; entities: Entity[] }) {
  const parts: React.ReactNode[] = [];
  let cursor = 0;
  entities.forEach((e, i) => {
    if (e.start < cursor) return;
    parts.push(<Fragment key={`t${i}`}>{text.slice(cursor, e.start)}</Fragment>);
    parts.push(
      <mark
        key={`e${i}`}
        className="hl"
        style={{ '--c': ENTITY_COLOR[e.type] } as React.CSSProperties}
        title={`${ENTITY_LABELS[e.type]} · found by ${e.source === 'rule' ? 'local rules' : 'Gemini Nano'}`}
      >
        {text.slice(e.start, e.end)}
      </mark>,
    );
    cursor = e.end;
  });
  parts.push(<Fragment key="tail">{text.slice(cursor)}</Fragment>);
  return <>{parts}</>;
}

/** Masked text with placeholders rendered as tokens: exactly what the cloud sees. */
export function MaskedText({ text }: { text: string }) {
  const pieces = text.split(/(\[[A-Z_]+_\d+\])/g);
  return (
    <>
      {pieces.map((p, i) =>
        /^\[[A-Z_]+_\d+\]$/.test(p) ? (
          <mark key={i} className="ph">
            {p}
          </mark>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}
