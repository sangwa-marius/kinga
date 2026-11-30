import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
  type GenerativeModel,
  type Part,
} from 'firebase/ai';
import { getServices } from './firebase';
import type { Route } from './policy';
import { normaliseType, type Sensitivity } from './pii';

/**
 * Firebase AI Logic hybrid inference.
 *
 * Kinga creates one GenerativeModel per inference mode and picks the mode per
 * request from the privacy policy:
 *   - ONLY_ON_DEVICE   → sensitive text and images (never uploaded) and the privacy scan
 *   - PREFER_ON_DEVICE → non-sensitive text (fast and free locally, cloud fallback)
 *   - PREFER_IN_CLOUD  → masked text that needs a larger model (on-device fallback offline)
 */

export type DeviceStatus = 'checking' | 'unsupported' | 'unavailable' | 'downloadable' | 'downloading' | 'available';

interface PromptApi {
  availability(options?: object): Promise<'unavailable' | 'downloadable' | 'downloading' | 'available'>;
}

const promptApi = (): PromptApi | undefined => (globalThis as { LanguageModel?: PromptApi }).LanguageModel;

/** Ask Chrome's Prompt API whether Gemini Nano can run here. */
export async function checkDeviceStatus(): Promise<DeviceStatus> {
  const api = promptApi();
  if (!api) return 'unsupported';
  try {
    return await api.availability({
      expectedInputs: [{ type: 'text', languages: ['en'] }],
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
    });
  } catch {
    return 'unavailable';
  }
}

const SYSTEM = 'You are Kinga, a careful, concise assistant that helps people handle sensitive documents.';

type ModelKey = 'scan' | 'local' | 'local-image' | 'hybrid' | 'cloud';
const cache = new Map<string, GenerativeModel>();
let cloudModelName = 'gemini-3.5-flash-lite';

export function setCloudModel(name: string) {
  if (name && name !== cloudModelName) {
    cloudModelName = name;
    cache.clear();
  }
}

const SCAN_SCHEMA = {
  type: 'object',
  properties: {
    entities: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          type: {
            type: 'string',
            enum: ['PERSON', 'ADDRESS', 'LOCATION', 'ORG', 'HEALTH', 'DATE_OF_BIRTH', 'ACCOUNT', 'NATIONAL_ID', 'PHONE', 'EMAIL'],
          },
        },
        required: ['text', 'type'],
      },
    },
    sensitivity: { type: 'string', enum: ['none', 'low', 'medium', 'high'] },
    reason: { type: 'string' },
  },
  required: ['entities', 'sensitivity', 'reason'],
};

function model(key: ModelKey, outputLanguage = 'en'): GenerativeModel {
  const cacheKey = `${key}:${outputLanguage}:${cloudModelName}`;
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  const s = getServices();
  if (!s) throw new NotConfiguredError();
  const ai = getAI(s.app, { backend: new GoogleAIBackend() });

  const mode = {
    scan: InferenceMode.ONLY_ON_DEVICE,
    local: InferenceMode.ONLY_ON_DEVICE,
    'local-image': InferenceMode.ONLY_ON_DEVICE,
    hybrid: InferenceMode.PREFER_ON_DEVICE,
    cloud: InferenceMode.PREFER_IN_CLOUD,
  }[key];

  const m = getGenerativeModel(ai, {
    mode,
    inCloudParams: {
      model: cloudModelName,
      systemInstruction: SYSTEM,
      generationConfig: { temperature: 0.3 },
    },
    onDeviceParams: {
      createOptions: {
        expectedInputs: [
          { type: 'text', languages: ['en'] },
          ...(key === 'local-image' ? [{ type: 'image' as const }] : []),
        ],
        expectedOutputs: [{ type: 'text', languages: [outputLanguage] }],
        initialPrompts: [{ role: 'system', content: [{ type: 'text', value: SYSTEM }] }],
      },
      ...(key === 'scan' ? { promptOptions: { responseConstraint: SCAN_SCHEMA } } : {}),
    },
  });
  cache.set(cacheKey, m);
  return m;
}

export class NotConfiguredError extends Error {
  constructor() {
    super('Firebase is not configured. Add your Firebase web config to .env (see README).');
  }
}

/**
 * Must be called from a user gesture. Starts (or confirms) the Gemini Nano
 * download and reports progress in the range 0..1.
 */
export async function prepareDeviceModel(onProgress?: (p: number) => void): Promise<void> {
  await model('hybrid').initializeDeviceModel(onProgress);
  // Warm up the scanner and local models so their sessions are ready too.
  await Promise.allSettled([model('scan').initializeDeviceModel(), model('local').initializeDeviceModel()]);
}

export interface DeviceScan {
  entities: { text: string; type: string }[];
  sensitivity: Sensitivity;
  reason: string;
}

/**
 * Contextual personal-data scan, ONLY on the device. The raw text is never
 * sent to the cloud for scanning: if Nano is unavailable the caller falls back
 * to the deterministic rules.
 */
export async function scanOnDevice(text: string): Promise<DeviceScan> {
  const prompt = [
    'Find every piece of personal or sensitive information in the document below:',
    "people's names, street addresses, neighbourhoods or towns tied to a person, organisations tied to a person,",
    'health conditions, treatments or pregnancy, dates of birth, account, ID, phone and email values.',
    'Return each value exactly as it appears in the text. Then rate overall sensitivity and give a one-sentence reason.',
    'Respond only with JSON.',
    '--- DOCUMENT ---',
    text.slice(0, 16000),
    '--- END ---',
  ].join('\n');
  const result = await model('scan').generateContent(prompt);
  return parseScan(result.response.text());
}

export function parseScan(raw: string): DeviceScan {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The on-device model did not return a valid scan result.');
  let data: Partial<DeviceScan>;
  try {
    data = JSON.parse(raw.slice(start, end + 1)) as Partial<DeviceScan>;
  } catch {
    throw new Error('The on-device model returned malformed JSON. Local rules still protect this text.');
  }
  const sensitivity = (['none', 'low', 'medium', 'high'] as const).includes(data.sensitivity as Sensitivity)
    ? (data.sensitivity as Sensitivity)
    : 'medium';
  return {
    entities: (data.entities ?? []).filter(
      (e): e is { text: string; type: string } =>
        typeof e?.text === 'string' && typeof e?.type === 'string' && normaliseType(e.type) !== null,
    ),
    sensitivity,
    reason: typeof data.reason === 'string' ? data.reason : '',
  };
}

export interface RunResult {
  text: string;
  source: 'on_device' | 'in_cloud';
  ms: number;
}

const ROUTE_MODEL: Record<Exclude<Route, 'held' | 'unavailable'>, ModelKey> = {
  local: 'local',
  hybrid: 'hybrid',
  'masked-cloud': 'cloud',
};

/** Stream a task through the model chosen by the privacy policy. */
export async function runTask(opts: {
  route: Route;
  prompt: string;
  outputLanguage?: string;
  images?: Part[];
  onText: (soFar: string) => void;
}): Promise<RunResult> {
  if (opts.route === 'held' || opts.route === 'unavailable') throw new Error(`Route "${opts.route}" cannot run.`);
  const hasImages = (opts.images?.length ?? 0) > 0;
  const key: ModelKey = hasImages ? (opts.route === 'local' ? 'local-image' : 'cloud') : ROUTE_MODEL[opts.route];
  const lang = opts.outputLanguage && ['en', 'es', 'ja'].includes(opts.outputLanguage) ? opts.outputLanguage : 'en';
  const started = performance.now();
  const request: string | (string | Part)[] = hasImages ? [opts.prompt, ...(opts.images ?? [])] : opts.prompt;
  const result = await model(key, key === 'cloud' ? 'en' : lang).generateContentStream(request);
  let text = '';
  for await (const chunk of result.stream) {
    text += chunk.text();
    opts.onText(text);
  }
  const final = await result.response;
  return {
    text: text || final.text(),
    source: final.inferenceSource === InferenceSource.ON_DEVICE ? 'on_device' : 'in_cloud',
    ms: Math.round(performance.now() - started),
  };
}

/** Convert an image File into an inline-data Part (JPEG/PNG work on-device). */
export async function fileToPart(file: File): Promise<Part> {
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onloadend = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.readAsDataURL(file);
  });
  return { type: 'inlineData', inlineData: { data, mimeType: file.type } };
}
