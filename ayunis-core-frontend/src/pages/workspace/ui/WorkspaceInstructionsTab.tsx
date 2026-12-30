import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@ayunis/ui/components/alert';
import { Button } from '@ayunis/ui/components/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Textarea } from '@ayunis/ui/components/textarea';
import { useWorkspaceContextControllerFindContext } from '@ayunis/api-client/endpoints';
import { useUpdateWorkspaceInstruction } from '@/pages/workspace/api/useUpdateWorkspaceInstruction';
import {
  workspaceInstructionFormSchema,
  type WorkspaceInstructionFormValues,
} from '@/pages/workspace/model/workspaceInstructionFormSchema';
import { OnboardingTourTarget, TOUR_TARGET } from '@/widgets/onboarding';

export function WorkspaceInstructionsTab({
  workspaceId,
  canManage,
}: Readonly<{ workspaceId: string; canManage: boolean }>) {
  const { t } = useTranslation('workspace');
  const form = useForm<WorkspaceInstructionFormValues>({
    resolver: zodResolver(workspaceInstructionFormSchema(t)),
    defaultValues: { instruction: '' },
    mode: 'onChange',
  });
  const { isDirty } = form.formState;
  const { updateInstruction, isSavingInstruction } =
    useUpdateWorkspaceInstruction(workspaceId, form, () =>
      form.reset(form.getValues()),
    );
  const {
    data: context,
    isLoading,
    error,
  } = useWorkspaceContextControllerFindContext(workspaceId);
  const hasLoadedInstruction = useRef(false);

  useEffect(() => {
    if (!context || isDirty || hasLoadedInstruction.current) return;
    hasLoadedInstruction.current = true;
    form.reset({ instruction: context.instruction ?? '' });
  }, [context, isDirty, form]);

  if (error || (!isLoading && !context)) return <WorkspaceContextLoadError />;

  return (
    <Form {...form}>
      <form
        className="space-y-3"
        onSubmit={(event) => void form.handleSubmit(updateInstruction)(event)}
      >
        <FormField
          control={form.control}
          name="instruction"
          render={({ field }) => (
            <FormItem>
              <OnboardingTourTarget name={TOUR_TARGET.workspaceInstruction}>
                <FormControl>
                  <Textarea
                    {...field}
                    data-testid="workspace-instruction-input"
                    disabled={isLoading}
                    readOnly={!canManage}
                    placeholder={
                      isLoading
                        ? t('context.addDialog.loading')
                        : t('context.instructions.placeholder')
                    }
                    rows={8}
                  />
                </FormControl>
              </OnboardingTourTarget>
              <FormMessage data-testid="workspace-instruction-error" />
            </FormItem>
          )}
        />
        {canManage ? (
          <div className="flex justify-end">
            <Button
              type="submit"
              data-testid="workspace-instruction-save"
              disabled={isLoading || isSavingInstruction || !isDirty}
            >
              {t('context.instructions.save')}
            </Button>
          </div>
        ) : null}
      </form>
    </Form>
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
