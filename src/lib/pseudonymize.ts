import type { Entity, EntityType } from './pii';

/**
 * Reversible pseudonymisation.
 *
 * Every distinct sensitive value is replaced by a stable placeholder such as
 * [PERSON_1]. The placeholder → value vault never leaves the device; the cloud
 * model only ever sees placeholders, and the real values are restored locally
 * once the answer comes back.
 */

export interface Vault {
  /** placeholder (e.g. "[PERSON_1]") → original text */
  map: Record<string, string>;
}

export interface MaskResult {
  masked: string;
  vault: Vault;
  /** How many spans were replaced. */
  replaced: number;
}

const normalise = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

export function mask(text: string, entities: Entity[]): MaskResult {
  const counters: Partial<Record<EntityType, number>> = {};
  const byValue = new Map<string, string>(); // type|normalised value → placeholder
  const map: Record<string, string> = {};

  const ordered = [...entities].sort((a, b) => a.start - b.start);
  let out = '';
  let cursor = 0;
  let replaced = 0;

  for (const e of ordered) {
    if (e.start < cursor) continue; // defensive: skip overlaps
    const key = `${e.type}|${normalise(e.text)}`;
    let placeholder = byValue.get(key);
    if (!placeholder) {
      const n = (counters[e.type] = (counters[e.type] ?? 0) + 1);
      placeholder = `[${e.type}_${n}]`;
      byValue.set(key, placeholder);
      map[placeholder] = text.slice(e.start, e.end);
    }
    out += text.slice(cursor, e.start) + placeholder;
    cursor = e.end;
    replaced++;
  }
  out += text.slice(cursor);
  return { masked: out, vault: { map }, replaced };
}

/**
 * Restore original values into model output. Models sometimes drop the
 * brackets or change spacing/case, so we match those variants too, but only
 * for placeholders that actually exist in the vault.
 */
export function unmask(output: string, vault: Vault): string {
  const keys = Object.keys(vault.map);
  if (keys.length === 0) return output;
  const re = /\[\s*([A-Za-z]+(?:_[A-Za-z]+)*)[ _-](\d+)\s*\]|\b([A-Za-z]+(?:_[A-Za-z]+)*)_(\d+)\b/g;
  return output.replace(re, (match, t1?: string, n1?: string, t2?: string, n2?: string) => {
    const key = `[${(t1 ?? t2 ?? '').toUpperCase()}_${n1 ?? n2}]`;
    return key in vault.map ? vault.map[key] : match;
  });
}

/** Placeholders still present in text (useful for diagnostics/tests). */
export function placeholdersIn(text: string): string[] {
  return [...text.matchAll(/\[[A-Z_]+_\d+\]/g)].map((m) => m[0]);
}
