import { useEffect, useRef } from 'react';
import type { Decision } from '../lib/policy';
import { Cloud } from './icons';

export function ConsentDialog(props: {
  decision: Decision;
  imageCount: number;
  maskedCount: number;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancelRef = useRef(props.onCancel);
  onCancelRef.current = props.onCancel;
  // Focus once on open; listen for Escape without re-subscribing on every render.
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancelRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="scrim" role="presentation" onClick={props.onCancel}>
      <div className="card dialog" role="dialog" aria-modal="true" aria-labelledby="consent-title" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-icon"><Cloud /></div>
        <h2 id="consent-title">Send to the cloud?</h2>
        <p>{props.decision.reasons[props.decision.reasons.length - 1]}</p>
        <p>
          {props.imageCount > 0
            ? `Photos cannot be masked. ${props.imageCount === 1 ? 'The photo' : `All ${props.imageCount} photos`} will be sent to Gemini in the cloud through Firebase AI Logic.`
            : `${props.maskedCount} personal value${props.maskedCount === 1 ? '' : 's'} will be replaced with placeholders first and restored on this device afterwards.`}
        </p>
        <p className="card-sub">Nothing is stored by Kinga. Only a metadata receipt is added to your ledger.</p>
        <div className="actions">
          <button ref={cancelRef} className="btn" onClick={props.onCancel}>
            Keep it on this device
          </button>
          <button className="btn primary" onClick={props.onConfirm}>
            {props.imageCount > 1 ? `Send ${props.imageCount} photos` : props.imageCount === 1 ? 'Send photo' : 'Send masked text'}
          </button>
        </div>
      </div>
    </div>
  );
}
