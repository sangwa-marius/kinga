import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { Part } from 'firebase/ai';
import {
  checkDeviceStatus,
  fileToPart,
  prepareDeviceModel,
  runTask,
  scanOnDevice,
  setCloudModel,
  type DeviceScan,
  type DeviceStatus,
} from './lib/ai';
import { DEFAULT_CONFIG, isFirebaseConfigured, loadRemoteConfig, watchUser, type KingaConfig } from './lib/firebase';
import {
  detectWithRules,
  maxSensitivity,
  mergeModelEntities,
  scoreSensitivity,
  type Entity,
  type EntityType,
  type Sensitivity,
} from './lib/pii';
import { decideRoute, estimateTokens, type Decision, type PrivacyMode, type Route } from './lib/policy';
import { mask, unmask, type MaskResult } from './lib/pseudonymize';
import { loadLocalReceipts, recordReceipt, watchReceipts, type Receipt } from './lib/receipts';
import { SAMPLES } from './lib/samples';
import { buildPrompt, getTask, type LanguageCode, type TaskId } from './lib/tasks';
import { Header, type View } from './components/Header';
import { DocumentCard, MAX_IMAGES, type DocImage } from './components/DocumentCard';
import { ScanCard } from './components/ScanCard';
import { TaskCard } from './components/TaskCard';
import { ROUTE_META, RouteCard } from './components/RouteCard';
import { OutputCard, type RunState } from './components/OutputCard';
import { LedgerView } from './components/LedgerView';
import { AboutView } from './components/AboutView';
import { ConsentDialog } from './components/ConsentDialog';
import { Github, Logo } from './components/icons';

const keyOf = (e: Pick<Entity, 'type' | 'text'>) => `${e.type}|${e.text.trim().toLowerCase()}`;

/** Everything the policy decided for the current text, computed in one pure step. */
interface Plan {
  all: Entity[];
  protectedEntities: Entity[];
  sensitivity: Sensitivity;
  masked: MaskResult;
  decision: Decision;
}

export default function App() {
  const [view, setView] = useState<View>('workspace');
  const [config, setConfig] = useState<KingaConfig>(DEFAULT_CONFIG);
  const [mode, setMode] = useState<PrivacyMode>('balanced');
  const [user, setUser] = useState<User | null>(null);
  const [online, setOnline] = useState(navigator.onLine);

  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus>('checking');
  const [deviceProgress, setDeviceProgress] = useState<number | null>(null);
  const devicePrepared = useRef(false);

  const [sampleId, setSampleId] = useState<string | null>(SAMPLES[0].id);
  const [text, setText] = useState(SAMPLES[0].text);
  const [images, setImages] = useState<DocImage[]>([]);
  const hasImages = images.length > 0;

  const [deviceScan, setDeviceScan] = useState<{ forText: string; result: DeviceScan } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [released, setReleased] = useState<Set<string>>(new Set());

  const [taskId, setTaskId] = useState<TaskId>('summarize');
  const [language, setLanguage] = useState<LanguageCode>('fr');
  const [run, setRun] = useState<RunState>({ phase: 'idle' });
  const [consent, setConsent] = useState<Plan | null>(null);

  const [receipts, setReceipts] = useState<Receipt[]>(() => loadLocalReceipts());

  /* ----------------------------- Environment ----------------------------- */
  useEffect(() => {
    checkDeviceStatus().then(setDeviceStatus);
    loadRemoteConfig().then((c) => {
      setConfig(c);
      setMode(c.defaultMode);
      setCloudModel(c.cloudModel);
    });
    const unsub = watchUser(setUser);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      unsub();
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    return watchReceipts(user.uid, (synced) => {
      const local = loadLocalReceipts().filter((r) => !r.synced);
      setReceipts([...local, ...synced].sort((a, b) => b.createdAt - a.createdAt));
    });
  }, [user]);

  const deviceReady = deviceStatus === 'available';

  /** Called from user gestures only (Chrome requires user activation). */
  const ensureDevice = useCallback(async () => {
    if (devicePrepared.current || !isFirebaseConfigured) return;
    if (!['available', 'downloadable', 'downloading'].includes(deviceStatus)) return;
    devicePrepared.current = true;
    try {
      setDeviceProgress(0);
      await prepareDeviceModel((p) => setDeviceProgress(p));
    } catch (err) {
      console.warn('[kinga] On-device model could not be prepared', err);
      devicePrepared.current = false;
    } finally {
      setDeviceProgress(null);
      setDeviceStatus(await checkDeviceStatus());
    }
  }, [deviceStatus]);

  /* ------------------------------- Privacy ------------------------------- */
  const aiFresh = deviceScan && deviceScan.forText === text ? deviceScan.result : null;
  const task = getTask(taskId, language);

  const buildPlan = useCallback(
    (scan: DeviceScan | null, deviceIsReady: boolean): Plan => {
      const rules = detectWithRules(text);
      const all = scan ? mergeModelEntities(text, rules, scan.entities) : rules;
      const prot = all.filter((e) => !released.has(keyOf(e)));
      const base = scoreSensitivity(prot);
      const sensitivity = scan && prot.length > 0 ? maxSensitivity(base, scan.sensitivity) : base;
      const decision = decideRoute({
        mode,
        sensitivity,
        entityCount: prot.length,
        estimatedTokens: estimateTokens(text),
        deviceReady: deviceIsReady,
        online,
        task,
        deviceTokenLimit: config.deviceTokenLimit,
        hasImage: hasImages,
      });
      return { all, protectedEntities: prot, sensitivity, masked: mask(text, prot), decision };
    },
    [text, released, mode, online, task, config.deviceTokenLimit, hasImages],
  );

  const plan = useMemo(() => buildPlan(aiFresh, deviceReady), [buildPlan, aiFresh, deviceReady]);

  const runDeviceScan = useCallback(async (): Promise<DeviceScan | null> => {
    if (!text.trim() || !isFirebaseConfigured) return null;
    await ensureDevice();
    if ((await checkDeviceStatus()) !== 'available') return null;
    setScanning(true);
    setScanError(null);
    try {
      const result = await scanOnDevice(text);
      setDeviceScan({ forText: text, result });
      return result;
    } catch (err) {
      setScanError(err instanceof Error ? err.message : String(err));
      return null;
    } finally {
      setScanning(false);
    }
  }, [text, ensureDevice]);

  // Re-scan automatically (debounced) once the on-device model is ready.
  useEffect(() => {
    if (!deviceReady || !devicePrepared.current || !text.trim() || aiFresh) return;
    const t = setTimeout(runDeviceScan, 900);
    return () => clearTimeout(t);
  }, [text, deviceReady, aiFresh, runDeviceScan]);

  /* --------------------------------- Run --------------------------------- */
  const execute = useCallback(
    async (route: Route, p: Plan) => {
      const { protectedEntities, masked, sensitivity, decision: d } = p;
      const useMask = route === 'masked-cloud' && protectedEntities.length > 0;
      const docText =
        hasImages && !text.trim()
          ? `(The document is in the ${images.length === 1 ? 'attached image' : `${images.length} attached images, in order`}.)`
          : useMask
            ? masked.masked
            : text;
      const prompt = buildPrompt(task, docText, { masked: useMask, language });

      setRun({ phase: 'running', route, decision: d, output: '', wire: useMask ? masked.masked : null });
      try {
        const imageParts: Part[] = await Promise.all(images.map((img) => fileToPart(img.file)));
        const res = await runTask({
          route,
          prompt,
          images: imageParts,
          outputLanguage: taskId === 'translate' ? language : 'en',
          onText: (soFar) =>
            setRun((r) => ({ ...r, output: useMask ? unmask(soFar, masked.vault) : soFar, rawOutput: soFar })),
        });
        const output = useMask ? unmask(res.text, masked.vault) : res.text;
        setRun((r) => ({ ...r, phase: 'done', output, rawOutput: res.text, source: res.source, ms: res.ms }));

        const counts: Partial<Record<EntityType, number>> = {};
        for (const e of protectedEntities) counts[e.type] = (counts[e.type] ?? 0) + 1;
        const receipt = await recordReceipt(user?.uid ?? null, {
          createdAt: Date.now(),
          task: taskId,
          taskLabel: task.label,
          route,
          source: res.source,
          mode,
          sensitivity,
          protectedCounts: counts,
          maskedValues: useMask ? masked.replaced : 0,
          charsIn: text.length,
          ms: res.ms,
          usedImage: hasImages,
        });
        if (!user) setReceipts((list) => [receipt, ...list]);
      } catch (err) {
        setRun((r) => ({ ...r, phase: 'error', error: friendlyError(err, route) }));
      }
    },
    [images, hasImages, text, task, language, taskId, user, mode],
  );

  const onRun = useCallback(async () => {
    setConsent(null);
    await ensureDevice();
    // Make sure the contextual on-device scan is current before deciding where to go.
    const status = await checkDeviceStatus();
    setDeviceStatus(status);
    const isReady = status === 'available';
    const scan = aiFresh ?? (isReady ? await runDeviceScan() : null);
    const p = buildPlan(scan, isReady);
    if (p.decision.route === 'held') {
      setConsent(p);
      return;
    }
    if (p.decision.route === 'unavailable') {
      setRun({ phase: 'error', route: 'unavailable', decision: p.decision, output: '', error: p.decision.reasons.join(' ') });
      return;
    }
    await execute(p.decision.route, p);
  }, [ensureDevice, aiFresh, runDeviceScan, buildPlan, execute]);

  const pickSample = (id: string) => {
    const s = SAMPLES.find((x) => x.id === id);
    if (!s) return;
    setSampleId(id);
    setText(s.text);
    setReleased(new Set());
    setRun({ phase: 'idle' });
    void ensureDevice();
  };

  const toggleEntity = (e: Entity) =>
    setReleased((prev) => {
      const next = new Set(prev);
      const k = keyOf(e);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  return (
    <div className="app">
      <Header
        view={view}
        onView={setView}
        deviceStatus={deviceStatus}
        deviceProgress={deviceProgress}
        onEnableDevice={ensureDevice}
        online={online}
        user={user}
        receiptsCount={receipts.length}
      />
      <main>
        <div className="container">
          {!isFirebaseConfigured && (
            <div className="banner" role="status">
              <span>
                <strong>Setup needed:</strong> privacy scanning works now, but AI tasks need your Firebase web config.
                Copy <code>.env.example</code> to <code>.env</code> and follow the README.
              </span>
            </div>
          )}
          {config.bannerMessage && (
            <div className="banner" role="status">
              <span>{config.bannerMessage}</span>
            </div>
          )}

          {view === 'workspace' && (
            <section className="intro" aria-labelledby="intro-title">
              <div className="intro-copy">
                <span className="eyebrow">
                  <span className="eyebrow-dot" /> Firebase AI Logic · hybrid inference
                </span>
                <h1 id="intro-title">
                  Use AI on sensitive documents <span className="accent">without exposing anyone.</span>
                </h1>
                <p>
                  Kinga finds personal data on your device, masks it, and only then lets cloud Gemini help. Answers are
                  restored locally, and every request leaves a privacy receipt.
                </p>
              </div>
              <dl className="glance" aria-label="Privacy at a glance">
                <div className="glance-item">
                  <dt>Protected</dt>
                  <dd>{plan.protectedEntities.length}</dd>
                </div>
                <div className="glance-item">
                  <dt>Sensitivity</dt>
                  <dd className={`sens-${plan.sensitivity}`}>{plan.sensitivity}</dd>
                </div>
                <div className="glance-item">
                  <dt>Next route</dt>
                  <dd style={{ color: ROUTE_META[plan.decision.route].color }}>{ROUTE_META[plan.decision.route].short}</dd>
                </div>
              </dl>
            </section>
          )}

          {view === 'workspace' && (
            <div className="workspace">
              <div className="col">
                <DocumentCard
                  samples={SAMPLES}
                  sampleId={sampleId}
                  onSample={pickSample}
                  text={text}
                  onText={(t) => {
                    setText(t);
                    setSampleId(null);
                  }}
                  images={images}
                  imageEnabled={config.imageInputEnabled}
                  onAddImages={(files) =>
                    setImages((list) => [
                      ...list,
                      ...files.slice(0, MAX_IMAGES - list.length).map((file) => ({
                        id: crypto.randomUUID(),
                        file,
                        url: URL.createObjectURL(file),
                      })),
                    ])
                  }
                  onRemoveImage={(id) =>
                    setImages((list) => {
                      const gone = list.find((i) => i.id === id);
                      if (gone) URL.revokeObjectURL(gone.url);
                      return list.filter((i) => i.id !== id);
                    })
                  }
                />
                <ScanCard
                  text={text}
                  entities={plan.all}
                  released={released}
                  keyOf={keyOf}
                  onToggle={toggleEntity}
                  sensitivity={plan.sensitivity}
                  aiReason={aiFresh?.reason ?? null}
                  aiUsed={Boolean(aiFresh)}
                  masked={plan.masked.masked}
                  scanning={scanning}
                  scanError={scanError}
                  deviceReady={deviceReady}
                  onDeepScan={runDeviceScan}
                />
              </div>
              <div className="col">
                <TaskCard
                  taskId={taskId}
                  onTask={setTaskId}
                  language={language}
                  onLanguage={setLanguage}
                  mode={mode}
                  onMode={setMode}
                  busy={run.phase === 'running' || scanning}
                  onRun={onRun}
                  disabled={!text.trim() && !hasImages}
                />
                <RouteCard decision={plan.decision} run={run} hasMaskables={plan.protectedEntities.length > 0} />
                <OutputCard run={run} />
              </div>
            </div>
          )}
          {view === 'ledger' && <LedgerView receipts={receipts} synced={Boolean(user)} />}
          {view === 'about' && <AboutView />}
        </div>
      </main>
      <footer className="foot">
        <div className="container foot-inner">
          <div className="foot-brand">
            <Logo className="foot-mark" />
            <span>
              <strong>Kinga</strong> · private-by-default AI, built with Firebase AI Logic hybrid inference.
            </span>
          </div>
          <div className="foot-links">
            <span>Your documents are never stored.</span>
            <a href="https://github.com/sangwa-marius/kinga" target="_blank" rel="noreferrer">
              <Github width={15} height={15} /> Source code
            </a>
          </div>
        </div>
      </footer>
      {consent && (
        <ConsentDialog
          decision={consent.decision}
          imageCount={images.length}
          maskedCount={consent.masked.replaced}
          onCancel={() => setConsent(null)}
          onConfirm={() => {
            const p = consent;
            setConsent(null);
            void execute('masked-cloud', p);
          }}
        />
      )}
    </div>
  );
}

function friendlyError(err: unknown, route: Route): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/not configured/i.test(msg)) return msg;
  if (/API_KEY_INVALID|api key not valid/i.test(msg))
    return 'Firebase rejected the API key. Check the values in your .env file against the Firebase console.';
  if (/app.?check|attestation|403/i.test(msg))
    return 'Firebase App Check rejected the request. Register your App Check debug token or reCAPTCHA key (see README).';
  if (route === 'local' && /on-device|unavailable|not available/i.test(msg))
    return 'The on-device model is not available, so this sensitive request was not sent anywhere. Switch privacy mode or enable Gemini Nano in Chrome.';
  if (/quota|429|resource.?exhausted/i.test(msg)) return 'The cloud model is busy (quota reached). Try again shortly.';
  return msg;
}
