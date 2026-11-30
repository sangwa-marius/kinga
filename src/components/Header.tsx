import type { User } from 'firebase/auth';
import type { DeviceStatus } from '../lib/ai';
import { isFirebaseConfigured } from '../lib/firebase';
import { useTheme } from '../lib/theme';
import { Chip, Cloud, Database, Logo, Monitor, Moon, Offline, Sun, Wifi } from './icons';

export type View = 'workspace' | 'ledger' | 'about';

const DEVICE_COPY: Record<DeviceStatus, { label: string; tone: string; title: string }> = {
  checking: { label: 'Checking device…', tone: '', title: 'Checking for Chrome built-in AI' },
  available: { label: 'Gemini Nano ready', tone: 'ok', title: 'The on-device model is ready. Sensitive text can stay on this device.' },
  downloadable: { label: 'Enable on-device AI', tone: 'warn', title: 'Click to download Gemini Nano (one time, a few minutes).' },
  downloading: { label: 'Downloading Nano…', tone: 'warn', title: 'Gemini Nano is downloading in the background.' },
  unavailable: { label: 'Masked-cloud mode', tone: 'cloud', title: 'Gemini Nano is not available on this device, so Kinga masks personal data before using the cloud.' },
  unsupported: { label: 'Masked-cloud mode', tone: 'cloud', title: 'This browser has no built-in AI, so Kinga masks personal data before using the cloud. Use desktop Chrome 139+ for on-device inference.' },
};

const THEME_COPY = {
  system: { icon: <Monitor />, label: 'Theme: system' },
  light: { icon: <Sun />, label: 'Theme: light' },
  dark: { icon: <Moon />, label: 'Theme: dark' },
} as const;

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
  const [theme, cycleTheme] = useTheme();
  const d = DEVICE_COPY[props.deviceStatus];
  const canEnable = props.deviceStatus === 'downloadable' || props.deviceStatus === 'downloading';
  const deviceIcon = props.deviceStatus === 'available' || canEnable ? <Chip /> : <Cloud />;
  const fb = isFirebaseConfigured
    ? props.user
      ? { tone: 'ok', label: 'Ledger synced', title: 'Signed in anonymously. Receipts sync to your private Firestore ledger.' }
      : { tone: '', label: 'Connecting…', title: 'Connecting to Firebase…' }
    : { tone: 'bad', label: 'Setup needed', title: 'Firebase is not configured' };

  return (
    <header className="topbar">
      <div className="container topbar-inner">
        <a className="brand" href="/" onClick={(e) => (e.preventDefault(), props.onView('workspace'))} aria-label="Kinga home">
          <Logo className="brand-mark" />
          <span className="brand-name">Kinga</span>
        </a>
        <nav className="nav" aria-label="Main">
          {(
            [
              ['workspace', 'Workspace', null],
              ['ledger', 'Privacy ledger', props.receiptsCount || null],
              ['about', 'How it works', null],
            ] as const
          ).map(([id, label, count]) => (
            <button key={id} aria-current={props.view === id ? 'page' : undefined} onClick={() => props.onView(id)}>
              {label}
              {count !== null && <span className="nav-count">{count}</span>}
            </button>
          ))}
        </nav>
        <div className="spacer" />
        <div className="status" role="status" aria-label="Status">
          {canEnable ? (
            <button className={`chip ${d.tone}`} title={d.title} onClick={props.onEnableDevice}>
              {deviceIcon}
              <span className="chip-label">
                {props.deviceProgress !== null ? `Nano ${Math.round(props.deviceProgress * 100)}%` : d.label}
              </span>
            </button>
          ) : (
            <span className={`chip ${d.tone}`} title={d.title}>
              {deviceIcon}
              <span className="chip-label">{d.label}</span>
            </span>
          )}
          <span
            className={`chip ${props.online ? 'ok' : 'warn'}`}
            title={props.online ? 'Online: masked cloud processing is available' : 'Offline: on-device only'}
          >
            {props.online ? <Wifi /> : <Offline />}
            <span className="chip-label">{props.online ? 'Online' : 'Offline'}</span>
          </span>
          <span className={`chip ${fb.tone}`} title={fb.title}>
            <Database />
            <span className="chip-label">{fb.label}</span>
          </span>
        </div>
        <button className="icon-btn" onClick={cycleTheme} title={`${THEME_COPY[theme].label} (click to change)`} aria-label={THEME_COPY[theme].label}>
          {THEME_COPY[theme].icon}
        </button>
      </div>
    </header>
  );
}
