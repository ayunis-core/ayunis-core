import { getModeValue } from '@ayunis/chat/model-presentation';
import { z } from 'zod';
import {
  office,
  serviceSkills,
  websiteCollection,
  type Collection,
  type Skill,
} from './resources';

export const designSchema = z.object({
  title: z.string(),
  welcome: z.string(),
  side: z.enum(['left', 'right']),
  label: z.string(),
  placeholder: z.string(),
  logo: z.string(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  font: z.enum(['default', 'website', 'arial', 'georgia']),
  corners: z.enum(['default', 'square', 'round']),
});

export type BotDesign = z.infer<typeof designSchema>;

export interface DraftFields {
  name: string;
  task: string;
  website: string;
}

export const placements = ['island', 'bubble', 'inline'] as const;
export type Placement = (typeof placements)[number];

export interface BotSettings extends DraftFields {
  design: BotDesign;
  collections: Collection[];
  skills: Skill[];
  collect: boolean;
  openQuestions: string[];
  model: string;
  credits: string;
  monthlyMessages: string;
  visitMessages: string;
  limitMessage: string;
  visitLimitMessage: string;
  placement: Placement;
  active: boolean;
}

export interface Chatbot extends Omit<BotSettings, 'design'> {
  design?: BotDesign;
  id: string;
  used: number;
}

export function newChatbot(
  fields: DraftFields,
  id: string = crypto.randomUUID(),
): Chatbot {
  return {
    ...fields,
    id,
    used: 0,
    collections: fields.website ? [websiteCollection(fields.website)] : [],
    skills: [],
    collect: false,
    openQuestions: [],
    model: getModeValue('auto'),
    credits: '',
    monthlyMessages: '',
    visitMessages: '',
    limitMessage: '',
    visitLimitMessage: '',
    placement: 'island',
    active: false,
  };
}

export function statusOf(bot: Chatbot) {
  if (!bot.active) return 'draft';
  return bot.used >= Number(bot.credits) ? 'limitReached' : 'active';
}

export const exampleChatbots: Chatbot[] = [
  {
    ...newChatbot(
      {
        name: 'Bürgerservice Musterstadt',
        task: 'Beantworte Fragen zu Öffnungszeiten, Terminen und Leistungen des Bürgerbüros. Nutze dafür die hinterlegten Quellen.',
        website: 'https://www.musterstadt.de/buergerbuero',
      },
      'service',
    ),
    website: 'https://www.musterstadt.de',
    active: true,
    used: 18420,
    collections: [
      websiteCollection('https://www.musterstadt.de/buergerbuero'),
      office,
    ],
    skills: serviceSkills,
    collect: true,
    openQuestions: [
      'Kann ich meinen Ausweis auch samstags abholen?',
      'Ist das Bürgerbüro barrierefrei zugänglich?',
      'Wo kann ich einen Wohnsitz ummelden?',
    ],
    credits: '50000',
  },
  {
    ...newChatbot(
      {
        name: 'Ortsrecht-Assistent',
        task: 'Hilf bei der Suche nach Satzungen und Verordnungen der Stadt.',
        website: 'https://www.musterstadt.de/ortsrecht',
      },
      'law',
    ),
    active: true,
    used: 2310,
    credits: '10000',
    placement: 'inline',
  },
  newChatbot(
    {
      name: 'Musterstadt erleben',
      task: 'Empfiehl Gästen Ausflugsziele und Veranstaltungen in Musterstadt.',
      website: 'https://www.musterstadt.de/tourismus',
    },
    'tourism',
  ),
];
