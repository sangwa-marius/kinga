import { describe, expect, it } from 'vitest';
import { parseScan } from './ai';

describe('on-device scan parsing', () => {
  it('reads JSON wrapped in extra text and drops unknown types', () => {
    const scan = parseScan(
      'Sure! {"entities":[{"text":"Eric","type":"name"},{"text":"x","type":"COLOUR"}],"sensitivity":"high","reason":"Health data."}',
    );
    expect(scan.entities).toEqual([{ text: 'Eric', type: 'name' }]);
    expect(scan.sensitivity).toBe('high');
    expect(scan.reason).toBe('Health data.');
  });

  it('defaults an unknown sensitivity to medium', () => {
    expect(parseScan('{"entities":[],"sensitivity":"extreme","reason":""}').sensitivity).toBe('medium');
  });

  it('throws a clear error when there is no JSON', () => {
    expect(() => parseScan('I cannot help with that.')).toThrow(/valid scan result/);
    expect(() => parseScan('{"entities": [oops}')).toThrow(/malformed JSON/);
  });
});
