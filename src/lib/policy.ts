import type { Sensitivity } from './pii';
import type { TaskSpec } from './tasks';

/**
 * The routing policy: the heart of Kinga.
 *
 * Instead of using hybrid inference only as a fallback, Kinga treats the
 * device/cloud boundary as a *privacy boundary*. Every request is routed by an
 * explainable policy that looks at what is in the text, what the task needs,
 * and what the device can do.
 */

export type PrivacyMode = 'private' | 'balanced' | 'quality';

export type Route =
  /** Sensitive text processed raw, entirely on this device (ONLY_ON_DEVICE). */
  | 'local'
  /** Nothing sensitive: prefer the free on-device model, cloud fallback is fine (PREFER_ON_DEVICE). */
  | 'hybrid'
  /** Sensitive values replaced by placeholders, then cloud (PREFER_IN_CLOUD), restored locally. */
  | 'masked-cloud'
  /** Would need the cloud while strict privacy is on: wait for explicit consent. */
  | 'held'
  /** Offline and no on-device model. */
  | 'unavailable';

export interface PolicyInput {
  mode: PrivacyMode;
  sensitivity: Sensitivity;
  entityCount: number;
  estimatedTokens: number;
  deviceReady: boolean;
  online: boolean;
  task: TaskSpec;
  deviceTokenLimit: number;
  /** Image inputs cannot be masked, so they are treated as maximally sensitive. */
  hasImage?: boolean;
}

export interface Decision {
  route: Route;
  reasons: string[];
}

export const estimateTokens = (text: string) => Math.ceil(text.length / 4);

export function decideRoute(p: PolicyInput): Decision {
  const reasons: string[] = [];
  const sensitive = p.entityCount > 0 || p.hasImage === true;
  const fitsOnDevice = p.estimatedTokens <= p.deviceTokenLimit;
  const needsCloud = p.task.needsCloud === true;
  const wantsCloud = p.mode === 'quality' && !sensitive;

  if (!p.online && !p.deviceReady) {
    return {
      route: 'unavailable',
      reasons: [
        'You are offline and the on-device model (Gemini Nano) is not ready in this browser. The privacy scan still works offline; enable on-device AI to run tasks without a connection.',
      ],
    };
  }

  if (!fitsOnDevice) reasons.push(`Long text (~${p.estimatedTokens.toLocaleString()} tokens) exceeds the on-device budget.`);
  if (needsCloud) reasons.push(`"${p.task.label}" needs a larger cloud model.`);
  if (!p.deviceReady) reasons.push('On-device model is not available in this browser.');

  // 1. Non-sensitive content: be fast and free, but never block.
  if (!sensitive) {
    reasons.unshift('No personal data detected.');
    if (!p.online) return { route: 'local', reasons: [...reasons, 'Offline: running on this device.'] };
    if (wantsCloud || needsCloud || !fitsOnDevice || !p.deviceReady) {
      return { route: 'masked-cloud', reasons: [...reasons, 'Sending to the cloud (there is nothing to mask).'] };
    }
    return { route: 'hybrid', reasons: [...reasons, 'Preferring the free, private on-device model with cloud fallback.'] };
  }

  reasons.unshift(
    p.hasImage
      ? 'An image cannot be masked, so it is treated as fully sensitive.'
      : `${p.entityCount} personal-data item${p.entityCount === 1 ? '' : 's'} detected (${p.sensitivity} sensitivity).`,
  );

  // 2. Sensitive content that the device can handle: it never leaves.
  const deviceCanDoIt = p.deviceReady && fitsOnDevice && !needsCloud;
  if (deviceCanDoIt && p.mode !== 'quality') {
    return { route: 'local', reasons: [...reasons, 'Processed raw on this device. Nothing is uploaded.'] };
  }
  if (deviceCanDoIt && p.mode === 'quality' && p.hasImage) {
    return { route: 'local', reasons: [...reasons, 'Images are always processed on this device.'] };
  }

  if (!p.online) {
    if (p.deviceReady) {
      return { route: 'local', reasons: [...reasons, 'Offline: running on this device with reduced context.'] };
    }
    return { route: 'unavailable', reasons };
  }

  // 3. The cloud is needed. Strict mode or unmaskable input asks first.
  if (p.hasImage || (p.mode === 'private' && p.sensitivity === 'high')) {
    return {
      route: 'held',
      reasons: [
        ...reasons,
        p.hasImage
          ? 'Sending the image to the cloud needs your explicit consent.'
          : 'Private mode: highly sensitive text needs your consent before masked cloud processing.',
      ],
    };
  }

  return {
    route: 'masked-cloud',
    reasons: [...reasons, 'Personal data is replaced with placeholders before upload and restored on this device.'],
  };
}
