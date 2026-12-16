import { useTranslation } from 'react-i18next';
import { Input } from '@ayunis/ui/components/input';
import { Label } from '@ayunis/ui/components/label';
import { Textarea } from '@ayunis/ui/components/textarea';
import { cn } from '@ayunis/ui/lib/cn';

/** The name and instructions of a minutes template, as a chat card edits them. */
export function RecordingTemplateCardFields({
  idPrefix,
  name,
  onNameChange,
  instructions,
  onInstructionsChange,
  disabled,
  isStreaming,
}: Readonly<{
  idPrefix: string;
  name: string;
  onNameChange: (name: string) => void;
  instructions: string;
  onInstructionsChange: (instructions: string) => void;
  disabled: boolean;
  isStreaming: boolean;
}>) {
  const { t } = useTranslation('recording-templates');
  const pulse = isStreaming && 'animate-pulse';

  return (
    <>
      <div className="w-full space-y-2">
        <Label htmlFor={`${idPrefix}-name`} className={cn(pulse)}>
          {t('createDialog.form.nameLabel')}
        </Label>
        <Input
          id={`${idPrefix}-name`}
          className={cn('w-full', pulse)}
          placeholder={t('createDialog.form.namePlaceholder')}
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          disabled={disabled}
        />
      </div>
      <div className="w-full space-y-2">
        <Label htmlFor={`${idPrefix}-instructions`} className={cn(pulse)}>
          {t('createDialog.form.instructionsLabel')}
        </Label>
        <Textarea
          id={`${idPrefix}-instructions`}
          className={cn('h-40', pulse)}
          placeholder={t('createDialog.form.instructionsPlaceholder')}
          value={instructions}
          onChange={(event) => onInstructionsChange(event.target.value)}
          disabled={disabled}
        />
      </div>
    </>
  );
}
