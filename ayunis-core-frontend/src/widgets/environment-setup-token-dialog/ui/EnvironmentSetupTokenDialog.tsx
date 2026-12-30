import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ayunis/ui/components/dialog';
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@ayunis/ui/components/alert';
import { Button } from '@ayunis/ui/components/button';
import config from '@/shared/config';
import {
  buildInstallCommand,
  resolveApiUrl,
  WORKING_DIRECTORY_PLACEHOLDER,
} from '@/widgets/environment-setup-token-dialog/lib/install-command';
import { CopyField } from './CopyField';

export interface IssuedSetupToken {
  environmentId: string;
  setupToken: string;
}

interface EnvironmentSetupTokenDialogProps {
  /** Open while set; the token is shown only here. */
  issued: IssuedSetupToken | null;
  onClose: () => void;
}

function SetupTokenFields({ issued }: Readonly<{ issued: IssuedSetupToken }>) {
  const { t } = useTranslation('admin-settings-environments');
  const installCommand = buildInstallCommand({
    apiUrl: resolveApiUrl(config.api.baseUrl, window.location.origin),
    environmentId: issued.environmentId,
    setupToken: issued.setupToken,
  });

  return (
    <div className="grid min-w-0 gap-4 py-2">
      <Alert variant="warning">
        <AlertTriangle />
        <AlertTitle>{t('setupToken.warningTitle')}</AlertTitle>
        <AlertDescription>{t('setupToken.warning')}</AlertDescription>
      </Alert>
      <CopyField
        id="environment-install-command"
        label={t('setupToken.commandLabel')}
        value={installCommand}
        testId="environment-install-command"
      />
      <CopyField
        id="environment-setup-token"
        label={t('setupToken.tokenLabel')}
        value={issued.setupToken}
        testId="environment-setup-token"
      />
    </div>
  );
}

export function EnvironmentSetupTokenDialog({
  issued,
  onClose,
}: Readonly<EnvironmentSetupTokenDialogProps>) {
  const { t } = useTranslation('admin-settings-environments');

  return (
    <Dialog open={issued !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="sm:max-w-[680px]"
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
        data-testid="environment-setup-token-dialog"
      >
        <DialogHeader>
          <DialogTitle>{t('setupToken.title')}</DialogTitle>
          <DialogDescription>
            {t('setupToken.description', {
              placeholder: WORKING_DIRECTORY_PLACEHOLDER,
            })}
          </DialogDescription>
        </DialogHeader>
        {issued && <SetupTokenFields issued={issued} />}
        <DialogFooter>
          <Button
            type="button"
            onClick={onClose}
            data-testid="environment-setup-token-done"
          >
            {t('setupToken.done')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
