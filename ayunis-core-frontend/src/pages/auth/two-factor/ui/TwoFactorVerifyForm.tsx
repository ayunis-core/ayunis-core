import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { Input } from '@ayunis/ui/components/input';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@ayunis/ui/components/input-otp';
import { useVerifyMfa } from '@/pages/auth/two-factor/api/useVerifyMfa';

const ERROR_ID = 'two-factor-error';

export function TwoFactorVerifyForm({
  redirect,
}: Readonly<{ redirect?: string }>) {
  const { t } = useTranslation('auth');
  const { verify, isLoading, errorMessage } = useVerifyMfa({ redirect });
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [code, setCode] = useState('');

  const canSubmit = useRecoveryCode
    ? code.trim().length >= 6 && !isLoading
    : code.length === 6 && !isLoading;

  const toggleMode = () => {
    setUseRecoveryCode((current) => !current);
    setCode('');
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) verify(code);
      }}
    >
      {useRecoveryCode ? (
        <Input
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={t('twoFactor.verify.recoveryCodePlaceholder')}
          aria-label={t('twoFactor.verify.recoveryCodeLabel')}
          aria-invalid={!!errorMessage}
          aria-describedby={errorMessage ? ERROR_ID : undefined}
          className="font-mono"
          data-testid="two-factor-recovery-code"
        />
      ) : (
        <div className="flex justify-center">
          <InputOTP
            autoFocus
            maxLength={6}
            value={code}
            onChange={setCode}
            aria-label={t('twoFactor.verify.codeLabel')}
            aria-invalid={!!errorMessage}
            aria-describedby={errorMessage ? ERROR_ID : undefined}
          >
            <InputOTPGroup>
              {[0, 1, 2, 3, 4, 5].map((index) => (
                <InputOTPSlot key={index} index={index} />
              ))}
            </InputOTPGroup>
          </InputOTP>
        </div>
      )}
      {errorMessage && (
        <p
          id={ERROR_ID}
          role="alert"
          className="text-center text-sm text-destructive"
        >
          {errorMessage}
        </p>
      )}
      <Button
        type="submit"
        className="w-full"
        disabled={!canSubmit}
        data-testid="two-factor-submit"
      >
        {isLoading
          ? t('twoFactor.verify.verifying')
          : t('twoFactor.verify.submit')}
      </Button>
      <Button
        type="button"
        variant="link"
        className="w-full"
        onClick={toggleMode}
        data-testid="two-factor-toggle-recovery-code"
      >
        {useRecoveryCode
          ? t('twoFactor.verify.useAuthenticator')
          : t('twoFactor.verify.useRecoveryCode')}
      </Button>
    </form>
  );
}
