import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { websiteFormSchema } from '@/widgets/knowledge-base-synced-locations/model/websiteFormSchema';
import type { TFunction } from 'i18next';
import { collectionSchema, skillSchema } from './resources';
import { defaultColor } from './appearance';
import {
  placements,
  designSchema,
  type BotDesign,
  type Chatbot,
  type BotSettings,
} from './chatbots';

export function useDraftSchema() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { t: tKnowledge } = useTranslation('knowledge-bases');
  const invalid = tKnowledge(
    'detail.syncedLocations.website.validation.url.isUrl',
  );
  const source = z
    .string()
    .trim()
    .regex(/^\S*$/, invalid)
    .pipe(z.literal('').or(websiteFormSchema(tKnowledge).shape.url));
  return z.object({
    name: z.string().trim().min(1, t('requiredName')),
    task: z.string().trim().min(1, t('requiredTask')),
    website: source,
  });
}

export function useSettingsSchema() {
  const { t } = useTranslation('admin-settings-chatbots');
  const draft = useDraftSchema();
  const limit = z
    .string()
    .trim()
    .refine((value) => !value || isValidLimit(value), t('invalidLimit'));
  return draft
    .extend({
      design: designSchema,
      collect: z.boolean(),
      openQuestions: z.array(z.string()),
      collections: z.array(collectionSchema),
      skills: z.array(skillSchema),
      credits: limit,
      monthlyMessages: limit,
      visitMessages: limit,
      limitMessage: z.string(),
      visitLimitMessage: z.string(),
      model: z.string().min(1),
      website: draft.shape.website.refine(
        (value) =>
          !value || (value.startsWith('https://') && !value.includes('*')),
        t('invalidWebsite'),
      ),
      placement: z.enum(placements),
      active: z.boolean(),
    })
    .superRefine((fields, ctx) => {
      if (!fields.active) return;
      if (!fields.credits)
        ctx.addIssue({
          code: 'custom',
          path: ['credits'],
          message: t('requiredLimit'),
        });
      if (!fields.website)
        ctx.addIssue({
          code: 'custom',
          path: ['website'],
          message: t('requiredWebsite'),
        });
    });
}

export function settingsOf(
  { id: _id, used: _used, design, ...settings }: Chatbot,
  t: TFunction<'admin-settings-chatbots'>,
): BotSettings {
  return {
    ...settings,
    design: design ?? defaultDesign(t),
  };
}

export function defaultDesign(
  t: TFunction<'admin-settings-chatbots'>,
): BotDesign {
  return {
    title: '',
    welcome: t('design.defaultWelcome'),
    label: t('design.defaultLabel'),
    placeholder: t('design.defaultPlaceholder'),
    side: 'right',
    logo: '',
    color: defaultColor,
    font: 'default',
    corners: 'default',
  };
}

export function isValidLimit(value: string) {
  return (
    /^\d+$/.test(value) &&
    Number.isSafeInteger(Number(value)) &&
    Number(value) > 0
  );
}

export const setupSteps = [
  'limit',
  'website',
  'knowledge',
  'design',
  'test',
  'embed',
] as const;
export type SetupStep = (typeof setupSteps)[number];
export const requiredSteps: readonly SetupStep[] = ['limit', 'website'];
export const optionalSteps: readonly SetupStep[] = [
  'knowledge',
  'design',
  'test',
];

export interface SetupState {
  fields: Pick<BotSettings, 'collections' | 'credits' | 'website' | 'design'>;
  standardDesign: BotDesign;
  tested: boolean;
  embedded: boolean;
}

export function openSetupSteps({
  fields,
  standardDesign,
  tested,
  embedded,
}: SetupState): SetupStep[] {
  const done: Record<SetupStep, boolean> = {
    limit: isValidLimit(fields.credits.trim()),
    website: fields.website.trim().length > 0,
    knowledge: fields.collections.some((collection) => collection.active),
    design: JSON.stringify(fields.design) !== JSON.stringify(standardDesign),
    test: tested,
    embed: embedded,
  };
  return setupSteps.filter((step) => !done[step]);
}
