import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@ayunis/ui/components/alert';
import { Button } from '@ayunis/ui/components/button';
import { Textarea } from '@ayunis/ui/components/textarea';
import { useWorkspaceContextControllerFindContext } from '@ayunis/api-client/endpoints';
import { useWorkspaceContextActions } from '@/pages/workspace/api/useWorkspaceContextActions';
import { OnboardingTourTarget, TOUR_TARGET } from '@/widgets/onboarding';

export function WorkspaceInstructionsTab({
  workspaceId,
  canManage,
}: Readonly<{ workspaceId: string; canManage: boolean }>) {
  const { t } = useTranslation('workspace');
  const { updateInstruction, isSavingInstruction } =
    useWorkspaceContextActions(workspaceId);
  const {
    data: context,
    isLoading,
    error,
  } = useWorkspaceContextControllerFindContext(workspaceId);
  const [value, setValue] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const hasLoadedInstruction = useRef(false);

  useEffect(() => {
    if (!context || isDirty || hasLoadedInstruction.current) return;
    hasLoadedInstruction.current = true;
    setValue(context.instruction ?? '');
  }, [context, isDirty]);

  if (error || (!isLoading && !context)) return <WorkspaceContextLoadError />;

  return (
    <section className="space-y-3">
      <OnboardingTourTarget name={TOUR_TARGET.workspaceInstruction}>
        <Textarea
          value={value}
          data-testid="workspace-instruction-input"
          aria-label={t('context.instructions.title')}
          disabled={isLoading}
          readOnly={!canManage}
          onChange={(event) => {
            setValue(event.target.value);
            setIsDirty(true);
          }}
          placeholder={
            isLoading
              ? t('context.addDialog.loading')
              : t('context.instructions.placeholder')
          }
          rows={8}
        />
      </OnboardingTourTarget>
      {canManage ? (
        <div className="flex justify-end">
          <Button
            data-testid="workspace-instruction-save"
            disabled={isLoading || isSavingInstruction || !isDirty}
            onClick={() => {
              const instruction = value.trim() || null;
              void updateInstruction(instruction).then(() => {
                setIsDirty(false);
              });
            }}
          >
            {t('context.instructions.save')}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function WorkspaceContextLoadError() {
  const { t } = useTranslation('workspace');

  return (
    <Alert variant="warning">
      <AlertTitle>{t('context.loadError.title')}</AlertTitle>
      <AlertDescription>{t('context.loadError.description')}</AlertDescription>
    </Alert>
  );
}
