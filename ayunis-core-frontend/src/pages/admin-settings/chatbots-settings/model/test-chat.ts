import type { TFunction } from 'i18next';
import type { BotSettings, DraftFields } from './chatbots';

function sampleTopic({ name, task }: DraftFields) {
  const subject = name + ' ' + task;
  if (/bürgerbüro|bürgerservice|citizens[’' ]*office/i.test(subject))
    return 'service';
  if (/satzung|verordnung|ortsrecht|bylaw|ordinance/i.test(subject))
    return 'law';
  if (/ausflug|ausflüg|touris|sehenswürdigkeit|sights/i.test(subject))
    return 'tourism';
  return 'default';
}

const topics = {
  service: ['hours', 'appointment', 'location'],
  law: ['law', 'fees'],
  tourism: ['tourism', 'events'],
  default: [],
} as const;

type Topic = (typeof topics)[keyof typeof topics][number];
const sites = {
  'https://www.musterstadt.de/buergerbuero': topics.service,
  'https://www.musterstadt.de/ortsrecht': topics.law,
  'https://www.musterstadt.de/tourismus': topics.tourism,
};

export function sourceFor(
  settings: Pick<BotSettings, 'collections'>,
  key: Topic,
) {
  for (const collection of settings.collections) {
    if (!collection.active) continue;
    for (const doc of collection.documents) {
      if (
        collection.id === 'office' &&
        doc.name === 'Öffnungszeiten und Ansprechpartner.docx' &&
        key === 'hours'
      )
        return doc.name;
      if (
        doc.url &&
        Object.entries(sites).some(
          ([url, keys]) =>
            url === doc.url && keys.some((topic) => topic === key),
        )
      )
        return doc.url;
    }
  }
}

const keywords: Record<Topic, RegExp> = {
  hours: /öffnungszeit|geöffnet|offen|opening|open/i,
  appointment: /termin|appointment/i,
  location: /\bwo\b|adresse|anfahrt|where|address/i,
  law: /satzung|verordnung|ortsrecht|bylaw|ordinance/i,
  fees: /gebühr|kosten|fee|cost/i,
  tourism: /erleben|ausflug|sehenswürdig|sights|things to do/i,
  events: /markt|veranstaltung|market|event/i,
};

export function previewReply(
  settings: BotSettings,
  question: string,
  t: TFunction<'admin-settings-chatbots'>,
) {
  const asked = question.trim();
  const candidates = topics[sampleTopic(settings)];
  const key =
    candidates.find((topic) => t(`examples.${topic}.question`) === asked) ??
    candidates.find((topic) => keywords[topic].test(asked));
  if (!key) return { answer: t('test.previewOnly') };
  const source = sourceFor(settings, key);
  if (!source) return { answer: t('test.fallback') };
  return { answer: t(`examples.${key}.answer`), source };
}
