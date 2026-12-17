import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ayunis/ui/components/dialog';
import { Button } from '@ayunis/ui/components/button';
import type { OrgMemberExternalTrainingResponseDto } from '@ayunis/api-client/schemas';
import {
  useIsSavingExternalTraining,
  useMemberExternalTraining,
  useSaveMemberExternalTraining,
} from '@/pages/admin-settings/academy-settings/api/useMemberExternalTraining';
import { AcademyCoverageSummary } from './AcademyCoverageSummary';
import { TrainingDayField } from './TrainingDayField';
import type { ExternalTrainingFormFields } from '@/pages/admin-settings/academy-settings/model/external-training';

export interface ExternalTrainingMember {
  userId: string;
  name: string;
}

interface ExternalTrainingDialogProps {
  /** The member being edited; null keeps the dialog closed. */
  member: ExternalTrainingMember | null;
  onClose: () => void;
}

export function ExternalTrainingDialog({
  member,
  onClose,
}: Readonly<ExternalTrainingDialogProps>) {
  const isSaving = useIsSavingExternalTraining();
  const close = () => {
    if (!isSaving) onClose();
  };

  return (
    <Dialog open={member !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent data-testid="academy-external-training-dialog">
        {/* Keyed, so one member's form and pending save never reach another's. */}
        {member && (
          <ExternalTrainingEditor
            key={member.userId}
            member={member}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface ExternalTrainingEditorProps {
  member: ExternalTrainingMember;
  onClose: () => void;
}

function ExternalTrainingEditor({
  member,
  onClose,
}: Readonly<ExternalTrainingEditorProps>) {
  const { t } = useTranslation('admin-settings-academy');
  const { training, isLoading, isError } = useMemberExternalTraining(
    member.userId,
  );

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {t('externalTraining.title', { name: member.name })}
        </DialogTitle>
        <DialogDescription>
          {t('externalTraining.description')}
        </DialogDescription>
      </DialogHeader>
      {training ? (
        // The form only exists once the recorded day is loaded, so it never
        // starts from an empty date that is not the member's real state.
        <ExternalTrainingForm
          member={member}
          training={training}
          onClose={onClose}
        />
      ) : (
        <>
          <div className="my-4">
            {isLoading && (
              <p className="text-sm text-muted-foreground">
                {t('externalTraining.loading')}
              </p>
            )}
            {isError && (
              <p role="alert" className="text-sm text-destructive">
                {t('externalTraining.error.load')}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('externalTraining.cancel')}
            </Button>
          </DialogFooter>
        </>
      )}
    </>
  );
}

interface ExternalTrainingFormProps extends ExternalTrainingEditorProps {
  training: OrgMemberExternalTrainingResponseDto;
}

function ExternalTrainingForm({
  member,
  training,
  onClose,
}: Readonly<ExternalTrainingFormProps>) {
  const { t } = useTranslation('admin-settings-academy');
  const form = useForm<ExternalTrainingFormFields>({
    defaultValues: { completedOn: training.completedOn ?? '' },
  });
  const { save, isSaving } = useSaveMemberExternalTraining(form);

  const onSubmit = ({ completedOn }: ExternalTrainingFormFields) => {
    if (completedOn === training.completedOn) onClose();
    else save(member.userId, completedOn, onClose);
  };

  return (
    // The server owns the date rules; native checks would hide its field errors.
    <form
      noValidate
      onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
    >
      <div className="my-4 grid max-h-[60vh] gap-4 overflow-y-auto">
        <TrainingDayField form={form} />
        <AcademyCoverageSummary chapters={training.chapters} />
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isSaving}
        >
          {t('externalTraining.cancel')}
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          data-testid="academy-external-training-save"
        >
          {isSaving ? t('externalTraining.saving') : t('externalTraining.save')}
        </Button>
      </DialogFooter>
    </form>
  );
}
