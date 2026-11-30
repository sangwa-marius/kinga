import { describe, expect, it } from 'vitest';
import { detectWithRules, luhnValid, mergeModelEntities, scoreSensitivity } from './pii';
import { mask, placeholdersIn, unmask } from './pseudonymize';
import { decideRoute, estimateTokens, type PolicyInput } from './policy';
import { getTask } from './tasks';
import { SAMPLES } from './samples';

const types = (text: string) => detectWithRules(text).map((e) => `${e.type}:${e.text}`);

describe('rule-based detection', () => {
  it('finds emails, Rwandan phones and national IDs', () => {
    const found = types('Call +250 788 123 456 or mail a.b@example.rw. ID: 1 1987 8 0012345 0 21');
    expect(found).toContain('EMAIL:a.b@example.rw');
    expect(found).toContain('PHONE:+250 788 123 456');
    expect(found).toContain('NATIONAL_ID:1 1987 8 0012345 0 21');
  });

  it('validates payment cards with Luhn', () => {
    expect(luhnValid('4111111111111111')).toBe(true);
    expect(luhnValid('4111111111111112')).toBe(false);
    expect(types('Card 4111 1111 1111 1111 expires soon')).toContain('CARD:4111 1111 1111 1111');
    expect(types('Order 4111 1111 1111 1112 shipped').some((t) => t.startsWith('CARD'))).toBe(false);
  });

  it('finds labelled and honorific names and every later mention', () => {
    const text = 'Patient: Eric Mugisha\nDear Dr. Uwase,\nEric Mugisha is 39.';
    const people = detectWithRules(text).filter((e) => e.type === 'PERSON').map((e) => e.text);
    expect(people.filter((p) => p === 'Eric Mugisha')).toHaveLength(2);
    expect(people).toContain('Uwase');
  });

  it('does not mistake titles or labels for names', () => {
    const people = detectWithRules('Referral to: Dr. Aline Uwase\nPatient No: KHC-1\nSincerely,\nDr. Jean Bosco Habimana')
      .filter((e) => e.type === 'PERSON')
      .map((e) => e.text);
    expect(people).toEqual(['Aline Uwase', 'Jean Bosco Habimana']);
  });

  it('finds addresses, employee IDs and sign-off names', () => {
    const found = types('Flat at KG 112 St, House 7, Kimironko. Employee ID: EMP-4471.\nThank you,\nDavid Mukamana');
    expect(found).toEqual(
      expect.arrayContaining(['ADDRESS:KG 112 St, House 7', 'ACCOUNT:EMP-4471', 'PERSON:David Mukamana']),
    );
  });

  it('flags health information as special-category data', () => {
    expect(types('He has type 2 diabetes and is pregnant')).toEqual(
      expect.arrayContaining(['HEALTH:type 2 diabetes', 'HEALTH:pregnant']),
    );
    expect(scoreSensitivity(detectWithRules('He has HIV'))).toBe('high');
  });

  it('does not treat plain years or times as phone numbers', () => {
    expect(types('From 08:00 to 14:00 in 2026 and 2027').some((t) => t.startsWith('PHONE'))).toBe(false);
  });

  it('reports no personal data in the public sample', () => {
    const pub = SAMPLES.find((s) => s.id === 'public')!;
    expect(detectWithRules(pub.text)).toHaveLength(0);
    expect(scoreSensitivity([])).toBe('none');
  });

  it('merges model-proposed entities at every location', () => {
    const text = 'Kimironko is busy. I live in Kimironko.';
    const merged = mergeModelEntities(text, [], [{ text: 'Kimironko', type: 'location' }]);
    expect(merged).toHaveLength(2);
    expect(merged.every((e) => e.type === 'LOCATION' && e.source === 'device-ai')).toBe(true);
  });
});

describe('reversible masking', () => {
  it('round-trips every sample document', () => {
    for (const s of SAMPLES) {
      const entities = detectWithRules(s.text);
      const { masked, vault } = mask(s.text, entities);
      for (const e of entities) expect(masked).not.toContain(e.text);
      expect(unmask(masked, vault)).toBe(s.text);
    }
  });

  it('reuses one placeholder for repeated values', () => {
    const text = 'Eric Mugisha called. Later Eric Mugisha emailed eric@example.com.';
    const entities = mergeModelEntities(text, detectWithRules(text), [{ text: 'Eric Mugisha', type: 'PERSON' }]);
    const { masked, vault } = mask(text, entities);
    expect(placeholdersIn(masked)).toEqual(['[PERSON_1]', '[PERSON_1]', '[EMAIL_1]']);
    expect(Object.keys(vault.map)).toHaveLength(2);
  });

  it('restores placeholders even when the model mangles brackets or case', () => {
    const vault = { map: { '[PERSON_1]': 'Grace', '[DATE_OF_BIRTH_1]': '14/03/1987' } };
    expect(unmask('Hi PERSON_1, born [date_of_birth_1]. Page 2 [ORG_9]', vault)).toBe(
      'Hi Grace, born 14/03/1987. Page 2 [ORG_9]',
    );
  });
});

describe('routing policy', () => {
  const base: PolicyInput = {
    mode: 'balanced',
    sensitivity: 'high',
    entityCount: 4,
    estimatedTokens: 400,
    deviceReady: true,
    online: true,
    task: getTask('summarize'),
    deviceTokenLimit: 6000,
  };

  it('keeps sensitive work on the device when it can', () => {
    expect(decideRoute(base).route).toBe('local');
  });

  it('masks before using the cloud when the device cannot help', () => {
    expect(decideRoute({ ...base, deviceReady: false }).route).toBe('masked-cloud');
    expect(decideRoute({ ...base, estimatedTokens: 20000 }).route).toBe('masked-cloud');
    expect(decideRoute({ ...base, task: getTask('translate', 'rw') }).route).toBe('masked-cloud');
  });

  it('holds highly sensitive text for consent in private mode', () => {
    expect(decideRoute({ ...base, mode: 'private', deviceReady: false }).route).toBe('held');
  });

  it('always holds images that would leave the device', () => {
    expect(decideRoute({ ...base, hasImage: true, deviceReady: false }).route).toBe('held');
    expect(decideRoute({ ...base, hasImage: true, mode: 'quality' }).route).toBe('local');
  });

  it('uses hybrid inference for non-sensitive text', () => {
    expect(decideRoute({ ...base, entityCount: 0, sensitivity: 'none' }).route).toBe('hybrid');
  });

  it('works offline on the device and fails clearly without it', () => {
    expect(decideRoute({ ...base, online: false, estimatedTokens: 20000 }).route).toBe('local');
    expect(decideRoute({ ...base, online: false, deviceReady: false }).route).toBe('unavailable');
  });

  it('estimates tokens', () => {
    expect(estimateTokens('a'.repeat(400))).toBe(100);
  });
});

describe('Rwandan places', () => {
  it('masks districts and neighbourhoods next to personal data', () => {
    const found = types('My name is Grace Ingabire and I work in the Musanze warehouse. I live in Kimironko.');
    expect(found).toContain('LOCATION:Musanze');
    expect(found).toContain('LOCATION:Kimironko');
  });

  it('leaves places alone in text with no personal data', () => {
    expect(detectWithRules('Water will be off in Musanze and Huye on Saturday.')).toEqual([]);
  });

  it('keeps the public sample free of personal data', () => {
    const pub = SAMPLES.find((s) => s.id === 'public')!;
    expect(detectWithRules(pub.text)).toEqual([]);
  });
});

describe('self-introductions', () => {
  it('finds names after "my name is" and "I am", but not ordinary verbs', () => {
    expect(types('My name is Grace Ingabire.')).toContain('PERSON:Grace Ingabire');
    expect(types('Hello, I am Patrick Nkurunziza from HR.')).toContain('PERSON:Patrick Nkurunziza');
    expect(detectWithRules('I am writing to ask about the schedule.')).toEqual([]);
  });
});
