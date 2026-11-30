import type { User } from 'firebase/auth';
import type { DeviceStatus } from '../lib/ai';
import { isFirebaseConfigured } from '../lib/firebase';
import { Logo } from './icons';

export type View = 'workspace' | 'ledger' | 'about';

const DEVICE_COPY: Record<DeviceStatus, { label: string; tone: string; title: string }> = {
  checking: { label: 'Checking device…', tone: '', title: 'Checking for Chrome built-in AI' },
  available: { label: 'Gemini Nano ready', tone: 'ok', title: 'The on-device model is ready. Sensitive text can stay on this device.' },
  downloadable: { label: 'Enable on-device AI', tone: 'warn', title: 'Click to download Gemini Nano (one time, a few minutes).' },
  downloading: { label: 'Downloading Nano…', tone: 'warn', title: 'Gemini Nano is downloading in the background.' },
  unavailable: { label: 'On-device AI unavailable', tone: 'bad', title: 'This device cannot run Gemini Nano. Kinga will mask data before using the cloud.' },
  unsupported: { label: 'Cloud + masking mode', tone: 'cloud', title: 'This browser has no built-in AI. Use desktop Chrome 139+ for on-device inference.' },
};

export function Header(props: {
  view: View;
  onView: (v: View) => void;
  deviceStatus: DeviceStatus;
  deviceProgress: number | null;
  onEnableDevice: () => void;
  online: boolean;
  user: User | null;
  receiptsCount: number;
}) {
  const d = DEVICE_COPY[props.deviceStatus];
  const canEnable = props.deviceStatus === 'downloadable' || props.deviceStatus === 'downloading';
  return (
    <header className="topbar">
      <div className="container topbar-inner">
        <a className="brand" href="#" onClick={(e) => (e.preventDefault(), props.onView('workspace'))}>
          <Logo className="brand-mark" />
          <span className="brand-name">Kinga</span>
          <span className="brand-tag">Private-by-default AI for sensitive documents</span>
        </a>
        <nav className="nav" aria-label="Main">
          {(
            [
              ['workspace', 'Workspace'],
              ['ledger', `Privacy ledger${props.receiptsCount ? ` · ${props.receiptsCount}` : ''}`],
              ['about', 'How it works'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} aria-current={props.view === id ? 'page' : undefined} onClick={() => props.onView(id)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="spacer" />
        <div className="chips">
          {canEnable ? (
            <button className={`chip ${d.tone}`} title={d.title} onClick={props.onEnableDevice}>
              <span className="dot" />
              <span className="chip-label">
                {props.deviceProgress !== null ? `Nano ${Math.round(props.deviceProgress * 100)}%` : d.label}
              </span>
            </button>
          ) : (
            <span className={`chip ${d.tone}`} title={d.title}>
              <span className="dot" />
              <span className="chip-label">{d.label}</span>
            </span>
          )}
          <span className={`chip ${props.online ? 'cloud' : 'warn'}`} title={props.online ? 'Cloud fallback available' : 'Offline: on-device only'}>
            <span className="dot" />
            <span className="chip-label">{props.online ? 'Online' : 'Offline'}</span>
          </span>
          <span
            className={`chip ${isFirebaseConfigured ? (props.user ? 'ok' : '') : 'bad'}`}
            title={
              isFirebaseConfigured
                ? props.user
                  ? 'Signed in anonymously. Receipts sync to your private Firestore ledger.'
                  : 'Connecting to Firebase…'
                : 'Firebase is not configured'
            }
          >
            <span className="dot" />
            <span className="chip-label">{isFirebaseConfigured ? (props.user ? 'Ledger synced' : 'Firebase') : 'Setup'}</span>
          </span>
        </div>
      </div>
    </header>
  );
}
