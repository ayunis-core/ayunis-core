import type { TFunction } from 'i18next';
import { getModeValue } from '@ayunis/chat/model-presentation';
import {
  newChatbot,
  placements,
  type Chatbot,
  type Placement,
} from './chatbots';
import { serviceSkills } from './resources';
import { defaultDesign } from './settings';

type Translate = TFunction<'admin-settings-chatbots'>;

export const topics = ['service', 'law', 'tourism'] as const;
export type Topic = (typeof topics)[number];
export const tones = ['friendly', 'formal', 'warm'] as const;
export type Tone = (typeof tones)[number];
export const limits = [5000, 10000, 25000];
export const sampleSite = 'www.musterstadt.de';
export const siteColor = '#0A4A7F';

const samples: Record<Topic, { names: string[]; skills: string[] }> = {
  service: {
    names: [
      'Bürgerservice Musterstadt',
      'Frag Musterstadt',
      'Digitales Bürgerbüro',
    ],
    skills: ['simple', 'appointment'],
  },
  law: {
    names: ['Ortsrecht-Assistent', 'Satzungen fragen', 'Ortsrecht Musterstadt'],
    skills: ['legal'],
  },
  tourism: {
    names: [
      'Musterstadt erleben',
      'Ausflugstipps Musterstadt',
      'Tourist-Info digital',
    ],
    skills: ['simple'],
  },
};
const custom = {
  names: [
    'Frag Musterstadt',
    'Assistent Musterstadt',
    'Digitaler Bürgerservice',
  ],
  skills: ['simple', 'legal'],
};

export const sampleOf = (topic?: Topic) => (topic ? samples[topic] : custom);

export const steps = [
  'hello',
  'purpose',
  'name',
  'site',
  'where',
  'tone',
  'knowledge',
  'skills',
  'model',
  'design',
  'limit',
  'summary',
] as const;
export type StepId = (typeof steps)[number];
export const sayOnly: readonly StepId[] = ['hello', 'knowledge'];
export interface Answers {
  purpose: string;
  topic?: Topic;
  name: string;
  site: string;
  where: Placement;
  tone: string;
  toneKey?: Tone;
  skills: string[];
  model: string;
  modelName: string;
  design: 'site' | 'standard';
  limit: number;
}

export const firstAnswers: Answers = {
  purpose: '',
  name: '',
  site: sampleSite,
  where: 'island',
  tone: '',
  toneKey: 'friendly',
  skills: [],
  model: getModeValue('auto'),
  modelName: 'Auto',
  design: 'standard',
  limit: 10000,
};

export function hostOf(text: string) {
  const host = text
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0];
  return host || sampleSite;
}

export function limitOf(text: string) {
  const value = Number(text.replace(/\D/g, ''));
  return value > 0 ? value : undefined;
}

export const skillNames = (ids: string[]) =>
  serviceSkills.filter(({ id }) => ids.includes(id)).map(({ name }) => name);

export function instructionsOf(answers: Answers, t: Translate) {
  const task = answers.topic
    ? t(`setup.${answers.topic}.task`)
    : t('wizard.customTask', { purpose: answers.purpose });
  const tone = answers.toneKey
    ? t(`wizard.tone.${answers.toneKey}.rule`)
    : t('wizard.tone.customRule', { tone: answers.tone });
  return `${task} ${tone} ${t('wizard.closing')}`;
}

export function siteDesign(answers: Answers, t: Translate) {
  return {
    ...defaultDesign(t),
    title: answers.name,
    ...(answers.design === 'site'
      ? { color: siteColor, font: 'website' as const }
      : {}),
  };
}

export function draftOf(answers: Answers, t: Translate): Chatbot {
  return {
    ...newChatbot({
      name: answers.name,
      task: instructionsOf(answers, t),
      website: `https://${answers.site}`,
    }),
    placement: answers.where,
    model: answers.model,
    credits: String(answers.limit),
    skills: serviceSkills.filter(({ id }) => answers.skills.includes(id)),
    design: answers.design === 'site' ? siteDesign(answers, t) : undefined,
  };
}

const leads: Partial<
  Record<StepId, (answers: Answers, t: Translate) => string>
> = {
  purpose: (a, t) =>
    a.topic ? t(`wizard.ack.${a.topic}`) : t('wizard.ack.custom'),
  name: (a, t) => t('wizard.lead.name', { name: a.name }),
  site: (a, t) => t('wizard.lead.site', { site: a.site }),
  where: (a, t) => t(`wizard.lead.where.${a.where}`),
  tone: (_, t) => t('wizard.lead.tone'),
  skills: (a, t) =>
    a.skills.length
      ? t('wizard.lead.skills', { count: a.skills.length })
      : t('wizard.lead.noSkills'),
  model: (a, t) =>
    a.model === firstAnswers.model
      ? t('wizard.lead.auto')
      : t('wizard.lead.model', { model: a.modelName }),
  design: (a, t) => t(`wizard.lead.design.${a.design}`, { site: a.site }),
  limit: (a, t) =>
    t('wizard.lead.limit', { limit: a.limit.toLocaleString(t('locale')) }),
};

export const leadAfter = (step: StepId, answers: Answers, t: Translate) =>
  leads[step]?.(answers, t);

export interface Choice {
  label: string;
  patch: Partial<Answers>;
}

type ModelChoice = { value: string; label: string };

export function choicesOf(
  step: StepId,
  answers: Answers,
  models: ModelChoice[],
  t: Translate,
): Choice[] {
  const credits = (limit: number) =>
    t('wizard.credits', { limit: limit.toLocaleString(t('locale')) });
  const options: Partial<Record<StepId, () => Choice[]>> = {
    purpose: () =>
      topics.map((topic) => {
        const label = t(`setup.${topic}.title`);
        return { label, patch: { topic, purpose: label } };
      }),
    name: () =>
      sampleOf(answers.topic).names.map((name) => ({
        label: name,
        patch: { name },
      })),
    site: () => [{ label: sampleSite, patch: { site: sampleSite } }],
    where: () =>
      placements.map((where) => ({ label: t(where), patch: { where } })),
    tone: () =>
      tones.map((toneKey) => {
        const label = t(`wizard.tone.${toneKey}.label`);
        return { label, patch: { toneKey, tone: label } };
      }),
    skills: () =>
      serviceSkills.map(({ id, name }) => ({
        label: name,
        patch: { skills: [id] },
      })),
    model: () =>
      models.map(({ value, label }) => ({
        label: value === firstAnswers.model ? t('wizard.auto') : label,
        patch: { model: value, modelName: label },
      })),
    design: () =>
      (['site', 'standard'] as const).map((design) => ({
        label: t(`wizard.design.${design}.title`, { site: answers.site }),
        patch: { design },
      })),
    limit: () =>
      limits.map((limit) => ({ label: credits(limit), patch: { limit } })),
  };
  return options[step]?.() ?? [];
}

function typedChoice(
  step: StepId,
  text: string,
  t: Translate,
): Choice | undefined {
  const limit = limitOf(text);
  const typed: Partial<Record<StepId, Choice | undefined>> = {
    purpose: { label: text, patch: { purpose: text, topic: undefined } },
    name: { label: text, patch: { name: text } },
    site: { label: hostOf(text), patch: { site: hostOf(text) } },
    tone: { label: text, patch: { tone: text, toneKey: undefined } },
    limit: limit
      ? {
          label: t('wizard.credits', {
            limit: limit.toLocaleString(t('locale')),
          }),
          patch: { limit },
        }
      : undefined,
  };
  return step in typed ? typed[step] : { label: text, patch: {} };
}

export interface Reply {
  selected: readonly string[];
  text: string;
}

export function patchOf(
  step: StepId,
  { selected, text }: Reply,
  choices: Choice[],
  t: Translate,
): Partial<Answers> | undefined {
  const picked = choices.filter(({ label }) => selected.includes(label));
  if (step === 'skills') {
    return { skills: picked.flatMap(({ patch }) => patch.skills ?? []) };
  }
  if (picked.length) return picked[0].patch;
  return text.trim() ? typedChoice(step, text.trim(), t)?.patch : undefined;
}
