import type { PrivacyMode } from '../lib/policy';
import { LANGUAGES, TASKS, type LanguageCode, type TaskId } from '../lib/tasks';
import { Bolt } from './icons';

const MODES: { id: PrivacyMode; label: string; hint: string }[] = [
  { id: 'private', label: 'Private', hint: 'Asks before highly sensitive text uses the cloud, even masked.' },
  { id: 'balanced', label: 'Balanced', hint: 'Sensitive text stays on device; masked cloud when needed.' },
  { id: 'quality', label: 'Quality', hint: 'Prefers the larger cloud model, always masked.' },
];

export function TaskCard(props: {
  taskId: TaskId;
  onTask: (t: TaskId) => void;
  language: LanguageCode;
  onLanguage: (l: LanguageCode) => void;
  mode: PrivacyMode;
  onMode: (m: PrivacyMode) => void;
  busy: boolean;
  disabled: boolean;
  onRun: () => void;
}) {
  const mode = MODES.find((m) => m.id === props.mode)!;
  return (
    <section className="card" aria-labelledby="task-title">
      <div className="card-head">
        <span className="step-no">3</span>
        <h2 className="card-title" id="task-title">What should Kinga do?</h2>
      </div>
      <div className="card-body">
        <div className="tasks" role="group" aria-label="Task">
          {TASKS.map((t) => (
            <button key={t.id} className="task" aria-pressed={props.taskId === t.id} onClick={() => props.onTask(t.id)}>
              <strong>{t.label}</strong>
              <span>{t.description}</span>
            </button>
          ))}
        </div>
        <div className="run-row">
          {props.taskId === 'translate' && (
            <>
              <label htmlFor="lang" className="sr-only">Target language</label>
              <select id="lang" className="input" value={props.language} onChange={(e) => props.onLanguage(e.target.value as LanguageCode)}>
                {LANGUAGES.filter((l) => l.code !== 'en').map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </>
          )}
          <div className="segmented" role="group" aria-label="Privacy mode" title={mode.hint}>
            {MODES.map((m) => (
              <button key={m.id} aria-pressed={props.mode === m.id} onClick={() => props.onMode(m.id)} title={m.hint}>
                {m.label}
              </button>
            ))}
          </div>
          <span className="spacer" />
          <button className="btn primary lg" onClick={props.onRun} disabled={props.busy || props.disabled}>
            <Bolt width={17} height={17} /> {props.busy ? 'Working…' : 'Run privately'}
          </button>
        </div>
        <p className="card-sub" style={{ margin: '10px 0 0' }}>{mode.hint}</p>
      </div>
    </section>
  );
}
