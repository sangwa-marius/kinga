/** The things a user can ask Kinga to do with a document. */

export type TaskId = 'summarize' | 'actions' | 'reply' | 'simplify' | 'translate';

export interface TaskSpec {
  id: TaskId;
  label: string;
  description: string;
  /** Some tasks are noticeably better on a large cloud model. */
  needsCloud?: boolean;
}

export const LANGUAGES = [
  { code: 'en', label: 'English', onDevice: true },
  { code: 'fr', label: 'French', onDevice: false },
  { code: 'sw', label: 'Kiswahili', onDevice: false },
  { code: 'rw', label: 'Kinyarwanda', onDevice: false },
  { code: 'es', label: 'Spanish', onDevice: true },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]['code'];

export const TASKS: TaskSpec[] = [
  { id: 'summarize', label: 'Summarize', description: 'Key points in five bullets' },
  { id: 'actions', label: 'Action items', description: 'Who must do what, by when' },
  { id: 'reply', label: 'Draft reply', description: 'A clear, professional response' },
  { id: 'simplify', label: 'Plain language', description: 'Explain it simply' },
  { id: 'translate', label: 'Translate', description: 'Into another language' },
];

export function getTask(id: TaskId, language: LanguageCode = 'en'): TaskSpec {
  const base = TASKS.find((t) => t.id === id) ?? TASKS[0];
  if (id === 'translate') {
    const lang = LANGUAGES.find((l) => l.code === language) ?? LANGUAGES[0];
    return { ...base, label: `Translate to ${lang.label}`, needsCloud: !lang.onDevice };
  }
  return base;
}

const PLACEHOLDER_RULE =
  'Some values were replaced with placeholders such as [PERSON_1] or [PHONE_2] to protect privacy. ' +
  'Keep every placeholder exactly as written, including the square brackets. Never guess what they stand for.';

export function buildPrompt(task: TaskSpec, text: string, opts: { masked: boolean; language?: LanguageCode }): string {
  const lang = LANGUAGES.find((l) => l.code === opts.language)?.label ?? 'English';
  const instruction: Record<TaskId, string> = {
    summarize:
      'Summarize the document below in at most five short bullet points. Lead with the single most important fact. Use "- " for bullets.',
    actions:
      'List every action item in the document below as "- [Owner] action (deadline)". Use "Unassigned" or "No deadline" when unknown. If there are none, say so.',
    reply:
      'Write a concise, warm and professional reply to the document below, from the perspective of its recipient. Keep it under 160 words. Do not invent facts.',
    simplify:
      'Rewrite the document below in plain language that a 12-year-old could understand. Keep all important facts, numbers and dates. Use short sentences.',
    translate: `Translate the document below into ${lang}. Preserve meaning, tone and formatting. Output only the translation.`,
  };
  return [
    instruction[task.id],
    opts.masked ? PLACEHOLDER_RULE : '',
    '--- DOCUMENT ---',
    text,
    '--- END ---',
  ]
    .filter(Boolean)
    .join('\n\n');
}
