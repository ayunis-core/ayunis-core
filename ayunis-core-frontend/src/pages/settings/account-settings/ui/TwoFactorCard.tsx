import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@ayunis/ui/components/dialog';
import { Input } from '@ayunis/ui/components/input';
import {
  MfaEnrollmentPanel,
  RecoveryCodesPanel,
} from '@/widgets/mfa-enrollment';
import { useMfa } from '@/pages/settings/account-settings/api/useMfa';
import { SettingsFieldRow } from '@/pages/settings/settings-layout';

const DISABLE_ERROR_ID = 'two-factor-disable-error';

export function TwoFactorCard() {
  const { t } = useTranslation('settings');
  const mfa = useMfa();
  const [enableOpen, setEnableOpen] = useState(false);
  const [disableOpen, setDisableOpen] = useState(false);

  const enabled = mfa.status?.enabled ?? false;

  const openEnable = () => {
    mfa.resetEnrollmentState();
    mfa.startSetup();
    setEnableOpen(true);
  };

  const closeEnable = () => {
    setEnableOpen(false);
    mfa.resetEnrollmentState();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {t('account.mfa.title')}
          {enabled && (
            <Badge variant="secondary">{t('account.mfa.enabledBadge')}</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {mfa.isLoadingStatus && (
          <SettingsFieldRow>
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-9 w-24 shrink-0" />
          </SettingsFieldRow>
        )}
        {mfa.isStatusError && (
          <p className="text-sm text-destructive">
            {t('account.mfa.error.statusFailed')}
          </p>
        )}
        {!mfa.isLoadingStatus && !mfa.isStatusError && (
          <SettingsFieldRow>
            <div className="min-w-0 text-sm text-muted-foreground">
              {enabled
                ? t('account.mfa.enabledDescription', {
                    count: mfa.status?.recoveryCodesRemaining ?? 0,
                  })
                : t('account.mfa.disabledDescription')}
            </div>
            {enabled ? (
              <Button
                variant="outline"
                className="w-full shrink-0 sm:w-auto"
                onClick={() => setDisableOpen(true)}
              >
                {t('account.mfa.disableButton')}
              </Button>
            ) : (
              <Button
                className="w-full shrink-0 sm:w-auto"
                onClick={openEnable}
              >
                {t('account.mfa.enableButton')}
              </Button>
            )}
          </SettingsFieldRow>
        )}
      </CardContent>

      <Dialog
        open={enableOpen}
        onOpenChange={(open) => {
          // Block dismissal on the recovery-codes step — they are shown once.
          if (!open && mfa.recoveryCodes) return;
          if (!open) closeEnable();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('account.mfa.enableDialogTitle')}</DialogTitle>
            <DialogDescription>
              {mfa.recoveryCodes
                ? t('account.mfa.recoveryCodesDescription')
                : t('account.mfa.enableDialogDescription')}
            </DialogDescription>
          </DialogHeader>
          {mfa.recoveryCodes ? (
            <RecoveryCodesPanel
              codes={mfa.recoveryCodes}
              continueLabel={t('account.mfa.done')}
              onContinue={closeEnable}
            />
          ) : (
            mfa.setup && (
              <MfaEnrollmentPanel
                qrCodeDataUri={mfa.setup.qrCodeDataUri}
                secret={mfa.setup.secret}
                onConfirm={mfa.confirm}
                isConfirming={mfa.isConfirming}
                errorMessage={mfa.errorMessage}
              />
            )
          )}
        </DialogContent>
      </Dialog>

      <DisableDialog
        open={disableOpen}
        onOpenChange={setDisableOpen}
        onDisable={(code) => mfa.disable(code, () => setDisableOpen(false))}
        isDisabling={mfa.isDisabling}
        errorMessage={mfa.errorMessage}
      />
    </Card>
  );
}

function DisableDialog({
  open,
  onOpenChange,
  onDisable,
  isDisabling,
  errorMessage,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDisable: (code: string) => void;
  isDisabling: boolean;
  errorMessage: string | null;
}>) {
  const { t } = useTranslation('settings');
  const [code, setCode] = useState('');

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setCode('');
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('account.mfa.disableDialogTitle')}</DialogTitle>
          <DialogDescription>
            {t('account.mfa.disableDialogDescription')}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim().length >= 6 && !isDisabling) onDisable(code);
          }}
        >
          <Input
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={t('account.mfa.codePlaceholder')}
            aria-label={t('account.mfa.codeLabel')}
            aria-invalid={!!errorMessage}
            aria-describedby={errorMessage ? DISABLE_ERROR_ID : undefined}
            className="font-mono"
          />
          {errorMessage && (
            <p
              id={DISABLE_ERROR_ID}
              role="alert"
              className="text-sm text-destructive"
            >
              {errorMessage}
            </p>
          )}
          <Button
            type="submit"
            variant="destructive"
            className="w-full"
            disabled={code.trim().length < 6 || isDisabling}
          >
            {isDisabling
              ? t('account.mfa.disabling')
              : t('account.mfa.disableConfirm')}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
