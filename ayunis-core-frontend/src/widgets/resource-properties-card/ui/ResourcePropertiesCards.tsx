import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import * as z from 'zod';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { Button } from '@ayunis/ui/components/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Textarea } from '@ayunis/ui/components/textarea';
import {
  InstructionsField,
  NameField,
  ShortDescriptionField,
} from '@/widgets/entity-form-fields';
import { useSkillTextAssist } from '@/widgets/skill-improve-button';
import { HelpLink } from '@/shared/ui/help-link/HelpLink';
import { showError, showSuccess } from '@/shared/lib/toast';
import extractErrorData from '@/shared/api/extract-error-data';
import { useIsFeatureEnabled } from '@/features/feature-toggles';
import type { SkillPropertiesData } from '@/widgets/resource-properties-card/model/types';
import { skillUpdatePayload } from '@/widgets/resource-properties-card/lib/skill-update-payload';
import { RequiredEnvironmentField } from './RequiredEnvironmentField';

function isEnvironmentRefused(error: unknown): boolean {
  try {
    return extractErrorData(error).code === 'SKILL_ENVIRONMENT_NOT_ACCESSIBLE';
  } catch {
    return false;
  }
}

export function SkillPropertiesCard({
  skill,
  onUpdate,
  disabled = false,
  workspaceId,
}: Readonly<{
  skill: SkillPropertiesData;
  onUpdate: (data: SkillPropertiesData) => Promise<unknown>;
  disabled?: boolean;
  /** Set for a workspace skill, so improving its text checks the workspace. */
  workspaceId?: string;
}>) {
  const { t } = useTranslation('skill');
  const [isSaving, setIsSaving] = useState(false);
  const environmentsEnabled = useIsFeatureEnabled('remoteEnvironmentsEnabled');
  const form = useForm<SkillPropertiesData>({
    resolver: zodResolver(
      z.object({
        name: z
          .string()
          .min(1, t('properties.validation.nameRequired'))
          .max(100),
        shortDescription: z
          .string()
          .min(1, t('properties.validation.shortDescriptionRequired')),
        instructions: z
          .string()
          .min(1, t('properties.validation.instructionsRequired')),
        requiredEnvironmentId: z.string().nullable().optional(),
      }),
    ),
    defaultValues: skill,
  });

  // An owner change can remove the environment on the server; a later save
  // must not send the removed one back.
  const storedEnvironmentId = skill.requiredEnvironmentId;
  useEffect(() => {
    form.resetField('requiredEnvironmentId', {
      defaultValue: storedEnvironmentId,
    });
  }, [form, storedEnvironmentId]);

  const assist = useSkillTextAssist(form, {
    labels: {
      trigger: t('properties.form.shortDescriptionLabel'),
      instructions: t('properties.form.instructionsLabel'),
    },
    canImprove: !disabled,
    workspaceId,
  });

  const submit = async (data: SkillPropertiesData) => {
    setIsSaving(true);
    try {
      const environmentChanged =
        environmentsEnabled &&
        data.requiredEnvironmentId !==
          form.formState.defaultValues?.requiredEnvironmentId;
      await onUpdate(skillUpdatePayload(data, environmentChanged));
      assist.reset(data);
      showSuccess(t('update.success'));
    } catch (error) {
      if (isEnvironmentRefused(error)) {
        form.setError('requiredEnvironmentId', {
          message: t('properties.validation.environmentNotAccessible'),
        });
      } else {
        showError(t('update.error'));
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card data-testid="skill-properties-card">
      <CardHeader>
        <CardTitle>{t('properties.title')}</CardTitle>
        <CardDescription>{t('properties.description')}</CardDescription>
        <CardAction>
          <HelpLink path="skills/name-and-description/" variant="icon" />
        </CardAction>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            onSubmit={(event) => void form.handleSubmit(submit)(event)}
            className="space-y-4"
          >
            <NameField
              control={form.control}
              name="name"
              translationNamespace="skill"
              translationPrefix="properties"
              disabled={disabled}
            />
            <ShortDescriptionField
              control={form.control}
              name="shortDescription"
              translationNamespace="skill"
              translationPrefix="properties"
              disabled={disabled}
              multiline
              {...assist.trigger}
            />
            <InstructionsField
              control={form.control}
              name="instructions"
              translationNamespace="skill"
              translationPrefix="properties"
              disabled={disabled}
              className="min-h-[250px] max-h-[500px]"
              {...assist.instructions}
            />
            {environmentsEnabled && (
              <RequiredEnvironmentField
                control={form.control}
                name="requiredEnvironmentId"
                disabled={disabled}
              />
            )}
            <Button
              type="submit"
              disabled={isSaving || disabled || assist.isBusy}
              data-testid="skill-properties-save"
            >
              {isSaving
                ? t('properties.buttons.saving')
                : t('properties.buttons.save')}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

export interface KnowledgeBasePropertiesData {
  name: string;
  description: string;
}

export function KnowledgeBasePropertiesCard({
  knowledgeBase,
  onUpdate,
  disabled = false,
}: Readonly<{
  knowledgeBase: KnowledgeBasePropertiesData;
  onUpdate: (data: KnowledgeBasePropertiesData) => Promise<unknown>;
  disabled?: boolean;
}>) {
  const { t } = useTranslation('knowledge-bases');
  const [isSaving, setIsSaving] = useState(false);
  const form = useForm<KnowledgeBasePropertiesData>({
    resolver: zodResolver(
      z.object({
        name: z.string().min(1, t('detail.validation.nameRequired')).max(255),
        description: z.string().max(2000),
      }),
    ),
    defaultValues: knowledgeBase,
  });

  const submit = async (data: KnowledgeBasePropertiesData) => {
    setIsSaving(true);
    try {
      await onUpdate(data);
      form.reset(data);
      showSuccess(t('detail.update.success'));
    } catch {
      showError(t('detail.update.error'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card data-testid="knowledge-base-properties-card">
      <CardHeader>
        <CardTitle>{t('detail.properties.title')}</CardTitle>
        <CardDescription>{t('detail.properties.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            onSubmit={(event) => void form.handleSubmit(submit)(event)}
            className="space-y-4"
          >
            <NameField
              control={form.control}
              name="name"
              translationNamespace="knowledge-bases"
              translationPrefix="detail.properties"
              disabled={disabled}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('detail.properties.form.descriptionLabel')}
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder={t(
                        'detail.properties.form.descriptionPlaceholder',
                      )}
                      className="min-h-[80px] max-h-[200px]"
                      disabled={disabled}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    {t('detail.properties.form.descriptionHint')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            {!disabled ? (
              <Button type="submit" disabled={isSaving}>
                {isSaving
                  ? t('detail.properties.buttons.saving')
                  : t('detail.properties.buttons.save')}
              </Button>
            ) : null}
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
