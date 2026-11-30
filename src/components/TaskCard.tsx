import type { ReactNode } from 'react';
import type { PrivacyMode } from '../lib/policy';
import { LANGUAGES, TASKS, type LanguageCode, type TaskId } from '../lib/tasks';
import { Bolt, CheckList, Globe, ListIcon, Reply, Sparkle } from './icons';

const MODES: { id: PrivacyMode; label: string; hint: string }[] = [
  { id: 'private', label: 'Private', hint: 'Asks before highly sensitive text uses the cloud, even masked.' },
  { id: 'balanced', label: 'Balanced', hint: 'Sensitive text stays on device; masked cloud only when needed.' },
  { id: 'quality', label: 'Quality', hint: 'Prefers the larger cloud model, always on masked text.' },
];

const TASK_ICON: Record<TaskId, ReactNode> = {
  summarize: <ListIcon />,
  actions: <CheckList />,
  reply: <Reply />,
  simplify: <Sparkle />,
  translate: <Globe />,
};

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
              <span className="task-icon">{TASK_ICON[t.id]}</span>
              <span className="task-text">
                <strong>{t.label}</strong>
                <span>{t.description}</span>
              </span>
            </button>
          ))}
        </div>

        {props.taskId === 'translate' && (
          <div className="field-row">
            <label htmlFor="lang" className="field-label">Translate into</label>
            <select id="lang" className="input" value={props.language} onChange={(e) => props.onLanguage(e.target.value as LanguageCode)}>
              {LANGUAGES.filter((l) => l.code !== 'en').map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="field-row">
          <span className="field-label" id="mode-label">Privacy mode</span>
          <div className="segmented" role="group" aria-labelledby="mode-label">
            {MODES.map((m) => (
              <button key={m.id} aria-pressed={props.mode === m.id} onClick={() => props.onMode(m.id)} title={m.hint}>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="run-row">
          <p className="run-hint">{mode.hint}</p>
          <button className="btn primary lg run-btn" onClick={props.onRun} disabled={props.busy || props.disabled}>
            {props.busy ? <span className="spinner" aria-hidden="true" /> : <Bolt width={17} height={17} />}
            {props.busy ? 'Working…' : 'Run privately'}
          </button>
        </div>
      </div>
    </section>
  );
}
