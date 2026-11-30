import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  type AppCheck,
} from 'firebase/app-check';
import { getAuth, onAuthStateChanged, signInAnonymously, type Auth, type User } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import {
  activate,
  fetchAndActivate,
  getRemoteConfig,
  getValue,
  type RemoteConfig,
} from 'firebase/remote-config';
import type { PrivacyMode } from './policy';

/**
 * Firebase bootstrap: App (config from env), App Check (required by
 * Firebase AI Logic), anonymous Authentication, Firestore and Remote Config.
 */

const env = import.meta.env;

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);

export interface Services {
  app: FirebaseApp;
  appCheck: AppCheck | null;
  auth: Auth;
  db: Firestore;
  remoteConfig: RemoteConfig;
}

let services: Services | null = null;

declare global {
  // eslint-disable-next-line no-var
  var FIREBASE_APPCHECK_DEBUG_TOKEN: boolean | string | undefined;
}

export function getServices(): Services | null {
  if (!isFirebaseConfigured) return null;
  if (services) return services;

  const app = initializeApp(firebaseConfig);

  // App Check protects the Gemini API from abuse. Debug tokens are used for
  // local development (and are accepted for hackathon judging).
  // In development the debug provider is used only when no site key is set
  // (or a debug token is given explicitly); otherwise reCAPTCHA attests localhost.
  const debugToken = env.VITE_APPCHECK_DEBUG_TOKEN;
  const enterpriseKey = env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY;
  const hasSiteKey = Boolean(enterpriseKey || env.VITE_RECAPTCHA_SITE_KEY);
  if (debugToken || (env.DEV && !hasSiteKey)) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken || true;
  }
  let appCheck: AppCheck | null = null;
  const v3Key = env.VITE_RECAPTCHA_SITE_KEY;
  const provider = enterpriseKey
    ? new ReCaptchaEnterpriseProvider(enterpriseKey)
    : v3Key
      ? new ReCaptchaV3Provider(v3Key)
      : // The debug provider still needs a provider instance; the key is unused in debug mode.
        new ReCaptchaV3Provider('debug-mode-placeholder');
  try {
    appCheck = initializeAppCheck(app, { provider, isTokenAutoRefreshEnabled: true });
  } catch (err) {
    console.warn('[kinga] App Check failed to initialise', err);
  }

  const remoteConfig = getRemoteConfig(app);
  remoteConfig.settings.minimumFetchIntervalMillis = env.DEV ? 60_000 : 3_600_000;
  remoteConfig.defaultConfig = REMOTE_DEFAULTS;

  services = { app, appCheck, auth: getAuth(app), db: getFirestore(app), remoteConfig };
  return services;
}

/* ----------------------------- Remote Config ----------------------------- */

export interface KingaConfig {
  cloudModel: string;
  deviceTokenLimit: number;
  defaultMode: PrivacyMode;
  imageInputEnabled: boolean;
  bannerMessage: string;
}

const REMOTE_DEFAULTS = {
  cloud_model: 'gemini-3.5-flash-lite',
  device_token_limit: 6000,
  default_privacy_mode: 'balanced',
  image_input_enabled: true,
  banner_message: '',
};

export const DEFAULT_CONFIG: KingaConfig = {
  cloudModel: REMOTE_DEFAULTS.cloud_model,
  deviceTokenLimit: REMOTE_DEFAULTS.device_token_limit,
  defaultMode: 'balanced',
  imageInputEnabled: true,
  bannerMessage: '',
};

/** Fetch tunable policy values so routing can be adjusted without a redeploy. */
export async function loadRemoteConfig(): Promise<KingaConfig> {
  const s = getServices();
  if (!s) return DEFAULT_CONFIG;
  try {
    // Offline, the cached (or default) values are used; fetching would only fail.
    if (navigator.onLine) await fetchAndActivate(s.remoteConfig);
    else await activate(s.remoteConfig);
  } catch (err) {
    console.warn('[kinga] Remote Config fetch failed, using defaults', err);
  }
  const mode = getValue(s.remoteConfig, 'default_privacy_mode').asString();
  return {
    cloudModel: getValue(s.remoteConfig, 'cloud_model').asString() || DEFAULT_CONFIG.cloudModel,
    deviceTokenLimit: getValue(s.remoteConfig, 'device_token_limit').asNumber() || DEFAULT_CONFIG.deviceTokenLimit,
    defaultMode: (['private', 'balanced', 'quality'] as const).includes(mode as PrivacyMode)
      ? (mode as PrivacyMode)
      : 'balanced',
    imageInputEnabled: getValue(s.remoteConfig, 'image_input_enabled').asBoolean(),
    bannerMessage: getValue(s.remoteConfig, 'banner_message').asString(),
  };
}

/* ------------------------------ Authentication ---------------------------- */

/** Anonymous sign-in gives each browser a private, rules-protected ledger. */
export function watchUser(cb: (user: User | null) => void): () => void {
  const s = getServices();
  if (!s) {
    cb(null);
    return () => {};
  }
  const auth = s.auth;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let attempt = 0;
  let pending = false;
  // On a slow first visit the App Check (reCAPTCHA) token can take longer than
  // Auth's request timeout, so a failed sign-in is retried with backoff and
  // again whenever the browser comes back online.
  const signIn = () => {
    clearTimeout(timer);
    if (auth.currentUser || pending || !navigator.onLine) return;
    pending = true;
    signInAnonymously(auth)
      .catch((err) => {
        console.warn('[kinga] Anonymous sign-in failed, retrying', err);
        cb(null);
        attempt += 1;
        timer = setTimeout(signIn, Math.min(2000 * 2 ** attempt, 30_000));
      })
      .finally(() => {
        pending = false;
      });
  };
  const unsub = onAuthStateChanged(auth, (user) => {
    if (user) cb(user);
    else signIn();
  });
  window.addEventListener('online', signIn);
  return () => {
    unsub();
    clearTimeout(timer);
    window.removeEventListener('online', signIn);
  };
}
