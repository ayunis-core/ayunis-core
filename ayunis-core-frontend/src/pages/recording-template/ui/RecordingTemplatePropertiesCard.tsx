import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { Form } from '@ayunis/ui/components/form';
import {
  recordingTemplateContentSchema,
  type RecordingTemplateContent,
} from '@/features/recording-templates';
import { InstructionsField, NameField } from '@/widgets/entity-form-fields';

export function RecordingTemplatePropertiesCard({
  content,
  disabled,
  isSaving,
  onSave,
}: Readonly<{
  content: RecordingTemplateContent;
  disabled: boolean;
  isSaving: boolean;
  onSave: (content: RecordingTemplateContent) => void;
}>) {
  const { t } = useTranslation('recording-templates');
  const form = useForm<RecordingTemplateContent>({
    resolver: zodResolver(recordingTemplateContentSchema(t)),
    defaultValues: content,
  });

  return (
    <Card data-testid="recording-template-properties-card">
      <CardHeader>
        <CardTitle>{t('properties.title')}</CardTitle>
        <CardDescription>{t('properties.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            onSubmit={(event) => void form.handleSubmit(onSave)(event)}
            className="space-y-4"
          >
            <NameField
              control={form.control}
              name="name"
              translationNamespace="recording-templates"
              translationPrefix="properties"
              disabled={disabled}
            />
            <InstructionsField
              control={form.control}
              name="instructions"
              translationNamespace="recording-templates"
              translationPrefix="properties"
              disabled={disabled}
              className="min-h-[250px] max-h-[500px]"
            />
            {disabled ? null : (
              <Button
                type="submit"
                disabled={isSaving}
                data-testid="recording-template-save"
              >
                {isSaving
                  ? t('properties.buttons.saving')
                  : t('properties.buttons.save')}
              </Button>
            )}
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
