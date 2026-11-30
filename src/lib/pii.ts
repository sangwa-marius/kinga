/**
 * Deterministic, dependency-free personal-data detectors.
 *
 * These always run locally, instantly, and offline. They are the safety net
 * that guarantees a baseline of protection even on devices where the
 * on-device model (Gemini Nano) is not available. The on-device model then
 * adds contextual entities (names, addresses, health details) on top.
 */

export type EntityType =
  | 'PERSON'
  | 'EMAIL'
  | 'PHONE'
  | 'NATIONAL_ID'
  | 'CARD'
  | 'IBAN'
  | 'ACCOUNT'
  | 'DATE_OF_BIRTH'
  | 'ADDRESS'
  | 'ORG'
  | 'HEALTH'
  | 'LOCATION'
  | 'IP';

export type EntitySource = 'rule' | 'device-ai';

export interface Entity {
  type: EntityType;
  text: string;
  start: number;
  end: number;
  source: EntitySource;
}

export const ENTITY_LABELS: Record<EntityType, string> = {
  PERSON: 'Person',
  EMAIL: 'Email',
  PHONE: 'Phone',
  NATIONAL_ID: 'National ID',
  CARD: 'Payment card',
  IBAN: 'IBAN',
  ACCOUNT: 'Account no.',
  DATE_OF_BIRTH: 'Date of birth',
  ADDRESS: 'Address',
  ORG: 'Organisation',
  HEALTH: 'Health info',
  LOCATION: 'Location',
  IP: 'IP address',
};

/** Higher number wins when two detections overlap. */
const PRIORITY: Record<EntityType, number> = {
  CARD: 10,
  IBAN: 10,
  NATIONAL_ID: 9,
  EMAIL: 9,
  ACCOUNT: 8,
  PHONE: 7,
  IP: 7,
  DATE_OF_BIRTH: 6,
  HEALTH: 5,
  PERSON: 5,
  ADDRESS: 4,
  ORG: 3,
  LOCATION: 2,
};

/** Luhn checksum used by payment cards. */
export function luhnValid(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (d < 0 || d > 9) return false;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return digits.length > 0 && sum % 10 === 0;
}

const digitsOnly = (s: string) => s.replace(/\D/g, '');

interface Rule {
  type: EntityType;
  re: RegExp;
  /** Which capture group holds the sensitive value (default: whole match). */
  group?: number;
  validate?: (value: string) => boolean;
}

const HONORIFIC = String.raw`(?:Mr|Mrs|Ms|Miss|Dr|Prof|Sr|Fr|Hon|Me)\.?`;
const NAME_WORD = String.raw`[A-Z][a-zà-ÿ'’-]+`;
const FULL_NAME = String.raw`${NAME_WORD}(?:[ \t]+${NAME_WORD}){0,3}`;

const RULES: Rule[] = [
  { type: 'EMAIL', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  {
    type: 'IBAN',
    re: /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,3})?\b/g,
    validate: (v) => v.replace(/\s/g, '').length >= 15,
  },
  {
    // Rwandan national ID: 16 digits, starting with 1 (e.g. 1 1990 8 0012345 0 12).
    type: 'NATIONAL_ID',
    re: /\b1(?:[ -]?\d){15}\b/g,
  },
  {
    // Generic labelled ID numbers (passport, ID, NIN, SSN ...).
    type: 'NATIONAL_ID',
    re: /\b(?:passport|national id|id no\.?|id number|nin|ssn|nida)\s*(?:no\.?|number|#)?\s*[:#]?\s*([A-Z0-9][A-Z0-9 -]{5,20}[A-Z0-9])/gi,
    group: 1,
  },
  {
    type: 'CARD',
    re: /\b(?:\d[ -]?){12,18}\d\b/g,
    validate: (v) => {
      const d = digitsOnly(v);
      return d.length >= 13 && d.length <= 19 && luhnValid(d);
    },
  },
  {
    type: 'ACCOUNT',
    re: /\b(?:account|acct|a\/c|policy|patient|file|case|mrn|employee|staff|member|customer|student)\s*(?:no\.?|number|#|id)\s*[:#]?\s*([A-Z0-9][A-Z0-9/-]{3,24})/gi,
    group: 1,
  },
  {
    type: 'PHONE',
    re: /(?<![\w+])(?:\+\d{1,3}[ .-]?)?(?:\(\d{1,4}\)[ .-]?)?\d{2,4}(?:[ .-]?\d{2,4}){1,4}(?!\w)/g,
    validate: (v) => {
      const d = digitsOnly(v);
      if (d.length < 9 || d.length > 15) return false;
      // Avoid swallowing years and date-like strings.
      if (/^\d{4}[-./]\d{1,2}[-./]\d{1,2}$/.test(v.trim())) return false;
      return v.trim().startsWith('+') || /^0\d/.test(d) || /[ .-]/.test(v);
    },
  },
  {
    type: 'IP',
    re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
  },
  {
    type: 'DATE_OF_BIRTH',
    re: /\b(?:DOB|D\.O\.B\.?|date of birth|born(?: on)?)\s*[:\-]?\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Z][a-z]+\s+\d{4}|[A-Z][a-z]+\s+\d{1,2},?\s+\d{4})/gi,
    group: 1,
  },
  {
    // Rwandan street addresses ("KG 112 St, House 7") and common address fragments.
    type: 'ADDRESS',
    re: /\b(?:(?:KG|KN|KK|NR|RN)\s?\d{1,4}\s?(?:St|Ave|Rd)\b(?:,?\s*(?:House|Plot|Apt|Flat)\s*\d+[A-Z]?)?|P\.?\s?O\.?\s?Box\s+\d+|\d{1,5}\s+[A-Z][a-z]+(?:\s[A-Z][a-z]+)?\s(?:Street|St|Avenue|Ave|Road|Rd|Lane|Drive|Boulevard)\b)/g,
  },
  {
    // Health terms are special-category data under most data-protection laws.
    type: 'HEALTH',
    re: /\b(?:HIV(?:\/AIDS)?|AIDS|tuberculosis|TB|malaria|hepatitis [A-E]|(?:type [12] )?diabetes|diabetic \w+|cancer|tumou?r|hypertension|epilepsy|depression|anxiety disorder|schizophrenia|bipolar|pregnan(?:t|cy)|miscarriage|HbA1c|insulin|chemotherapy|antiretroviral|ARVs?|dialysis|retinopathy|neuropathy|hip operation|surgery)\b/gi,
  },
  {
    // Names introduced by an honorific: "Dr. Aline Uwase", "Mr Jean Bosco".
    type: 'PERSON',
    re: new RegExp(String.raw`\b${HONORIFIC}\s+(${FULL_NAME})`, 'g'),
    group: 1,
  },
  {
    // Names introduced by a label: "Patient: Eric Mugisha", "Dear Grace,".
    type: 'PERSON',
    re: new RegExp(
      String.raw`\b(?:[Nn]ame(?:\s+is)?|I\s+am|I'm|[Cc]alled|[Pp]atient|[Cc]lient|[Ee]mployee|[Tt]enant|[Ss]tudent|[Cc]laimant|[Ff]rom|[Tt]o|[Dd]ear|[Ss]incerely|[Rr]egards|[Ss]igned|[Tt]hank you|[Tt]hanks|[Ff]aithfully|[Bb]est)\s*[:,]?\s+(?:${HONORIFIC}\s+)?(${FULL_NAME})`,
      'g',
    ),
    group: 1,
  },
];

const STOP_NAMES = new Set([
  'Sir', 'Madam', 'Team', 'All', 'Customer', 'Manager', 'Hr', 'HR', 'The', 'This', 'Our', 'Your',
  'Dr', 'Mr', 'Mrs', 'Ms', 'Miss', 'Prof', 'No', 'Number', 'Id', 'ID', 'File', 'Name', 'Date', 'Department',
  'Whom', 'It', 'Legal', 'Health', 'Internal', 'Subject', 'Re',
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
]);

function runRule(text: string, rule: Rule): Entity[] {
  const out: Entity[] = [];
  rule.re.lastIndex = 0;
  for (const m of text.matchAll(rule.re)) {
    const full = m[0];
    const value = rule.group ? m[rule.group] : full;
    if (!value) continue;
    const offset = rule.group ? full.indexOf(value) : 0;
    const start = (m.index ?? 0) + offset;
    const trimmed = value.replace(/[\s.,;:]+$/, '');
    if (!trimmed) continue;
    if (rule.validate && !rule.validate(trimmed)) continue;
    if (rule.type === 'PERSON' && STOP_NAMES.has(trimmed.split(/\s+/)[0])) continue;
    out.push({ type: rule.type, text: trimmed, start, end: start + trimmed.length, source: 'rule' });
  }
  return out;
}

/** Resolve overlapping detections: keep higher priority, then longer span. */
export function resolveOverlaps(entities: Entity[]): Entity[] {
  const ranked = [...entities].sort(
    (a, b) =>
      PRIORITY[b.type] - PRIORITY[a.type] ||
      b.end - b.start - (a.end - a.start) ||
      a.start - b.start,
  );
  const kept: Entity[] = [];
  for (const e of ranked) {
    if (kept.some((k) => e.start < k.end && k.start < e.end)) continue;
    kept.push(e);
  }
  return kept.sort((a, b) => a.start - b.start);
}

/** Run every deterministic detector over the text. */
/**
 * Rwanda's 30 districts plus common Kigali neighbourhoods. A place on its own is
 * not personal data, but next to a person's details it narrows down who they
 * are, so these are only masked when the document already holds personal data.
 */
const RW_PLACES = [
  'Nyarugenge', 'Gasabo', 'Kicukiro', 'Nyanza', 'Gisagara', 'Nyaruguru', 'Huye', 'Nyamagabe', 'Ruhango', 'Muhanga',
  'Kamonyi', 'Karongi', 'Rutsiro', 'Rubavu', 'Nyabihu', 'Ngororero', 'Rusizi', 'Nyamasheke', 'Rulindo', 'Gakenke',
  'Musanze', 'Burera', 'Gicumbi', 'Rwamagana', 'Nyagatare', 'Gatsibo', 'Kayonza', 'Kirehe', 'Ngoma', 'Bugesera',
  'Kimironko', 'Remera', 'Kacyiru', 'Kimihurura', 'Nyamirambo', 'Kanombe', 'Kibagabaga', 'Gikondo', 'Kagugu',
  'Kinyinya', 'Gisozi', 'Kabeza', 'Niboye', 'Kanyinya', 'Rebero', 'Gacuriro', 'Nyarutarama', 'Kiyovu', 'Butare', 'Gisenyi',
];
const RW_PLACE_RE = new RegExp(`(?<![\\w])(?:${RW_PLACES.join('|')})(?![\\w])`, 'g');

export function detectWithRules(text: string): Entity[] {
  const found = RULES.flatMap((r) => runRule(text, r));
  // A detected person's name may appear elsewhere without a label: catch every mention.
  const names = new Set(found.filter((e) => e.type === 'PERSON').map((e) => e.text));
  const mentions = [...names].flatMap((n) => findAll(text, n, 'PERSON', 'rule'));
  const places: Entity[] =
    found.length > 0
      ? [...text.matchAll(RW_PLACE_RE)].map((m) => ({
          type: 'LOCATION' as const,
          text: m[0],
          start: m.index ?? 0,
          end: (m.index ?? 0) + m[0].length,
          source: 'rule' as const,
        }))
      : [];
  return resolveOverlaps([...found, ...mentions, ...places]);
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Find every occurrence of a literal value (word-bounded where sensible). */
export function findAll(text: string, value: string, type: EntityType, source: EntitySource): Entity[] {
  const v = value.trim();
  if (v.length < 2) return [];
  const bounded = /^\w/.test(v) && /\w$/.test(v);
  const re = new RegExp(bounded ? `(?<![\\w])${escapeRe(v)}(?![\\w])` : escapeRe(v), 'g');
  return [...text.matchAll(re)].map((m) => ({
    type,
    text: m[0],
    start: m.index ?? 0,
    end: (m.index ?? 0) + m[0].length,
    source,
  }));
}

/** Merge model-proposed entities (just strings + types) into located spans. */
export function mergeModelEntities(
  text: string,
  base: Entity[],
  proposed: { text: string; type: string }[],
): Entity[] {
  const located: Entity[] = [];
  for (const p of proposed) {
    const type = normaliseType(p.type);
    if (!type || !p.text) continue;
    located.push(...findAll(text, p.text, type, 'device-ai'));
  }
  return resolveOverlaps([...base, ...located]);
}

export function normaliseType(raw: string): EntityType | null {
  const t = raw.toUpperCase().replace(/[^A-Z_]/g, '_');
  const alias: Record<string, EntityType> = {
    NAME: 'PERSON',
    PERSON_NAME: 'PERSON',
    ORGANIZATION: 'ORG',
    ORGANISATION: 'ORG',
    COMPANY: 'ORG',
    MEDICAL: 'HEALTH',
    MEDICAL_CONDITION: 'HEALTH',
    DIAGNOSIS: 'HEALTH',
    PHONE_NUMBER: 'PHONE',
    ID: 'NATIONAL_ID',
    ID_NUMBER: 'NATIONAL_ID',
    DOB: 'DATE_OF_BIRTH',
    PLACE: 'LOCATION',
    CITY: 'LOCATION',
    STREET_ADDRESS: 'ADDRESS',
    ACCOUNT_NUMBER: 'ACCOUNT',
  };
  if (t in ENTITY_LABELS) return t as EntityType;
  return alias[t] ?? null;
}

export type Sensitivity = 'none' | 'low' | 'medium' | 'high';

const WEIGHT: Record<EntityType, number> = {
  CARD: 5,
  IBAN: 5,
  NATIONAL_ID: 5,
  HEALTH: 5,
  ACCOUNT: 3,
  DATE_OF_BIRTH: 3,
  ADDRESS: 3,
  PERSON: 2,
  PHONE: 2,
  EMAIL: 2,
  IP: 2,
  ORG: 1,
  LOCATION: 1,
};

/** A transparent, explainable sensitivity score (no black box). */
export function scoreSensitivity(entities: Entity[]): Sensitivity {
  if (entities.length === 0) return 'none';
  const types = new Set(entities.map((e) => e.type));
  const score = [...types].reduce((s, t) => s + WEIGHT[t], 0);
  if (score >= 7 || types.has('HEALTH') || types.has('NATIONAL_ID') || types.has('CARD')) return 'high';
  if (score >= 3) return 'medium';
  return 'low';
}

export function maxSensitivity(a: Sensitivity, b: Sensitivity): Sensitivity {
  const order: Sensitivity[] = ['none', 'low', 'medium', 'high'];
  return order[Math.max(order.indexOf(a), order.indexOf(b))];
}
