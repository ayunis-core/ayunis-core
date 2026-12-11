import type { ReactNode } from 'react';
import type { MeResponseDto } from '@/shared/api/schemas';
import { Button } from '@ayunis/ui/components/button';
import brandFullLight from '@/shared/office/brand-full-light.svg';
import {
  useOfficeAddinAuth,
  type OfficeAddinPaneError,
} from '@/features/office-sign-in/model/auth';
import type { OfficeAddinSession } from '@/shared/office/session';
import type { OfficeAddinRuntime } from '@/shared/office/runtime';
import type { OfficeSignInOptions } from '@/shared/office/sign-in-dialog';
import { officeAddinSessionKey } from '@/shared/office/session';

export type OfficeAddinAuthCopy = {
  loading: string;
  description: string;
  signIn: string;
  signingIn: string;
  switchAccount: string;
  dialogClosed: string;
  errors: Record<OfficeAddinPaneError, string>;
};

export type RenderOfficeAddinSession = (
  user: MeResponseDto,
  session: OfficeAddinSession,
  sessionKey: string,
) => ReactNode;

export function OfficeAddinAuthShell({
  runtime,
  copy,
  testIdPrefix,
  children,
}: Readonly<{
  runtime: OfficeAddinRuntime;
  copy: OfficeAddinAuthCopy;
  testIdPrefix: string;
  children: RenderOfficeAddinSession;
}>) {
  const { state, signIn } = useOfficeAddinAuth(
    runtime.session,
    runtime.officeAvailable,
    runtime.openSignInDialog,
  );
  if (state.status === 'signedIn') {
    const key = officeAddinSessionKey(state.user, runtime.session);
    return (
      <div
        key={key}
        className="h-full"
        data-testid={`${testIdPrefix}-signed-in`}
      >
        {children(state.user, runtime.session, key)}
      </div>
    );
  }
  return (
    <main className="flex min-h-full flex-col items-center gap-6 px-6 py-10 text-center">
      <img src={brandFullLight} alt="Ayunis Core" className="h-9" />
      {state.status === 'loading' && (
        <p className="text-sm text-muted-foreground">{copy.loading}</p>
      )}
      {(state.status === 'signedOut' || state.status === 'signingIn') && (
        <SignedOut
          signingIn={state.status === 'signingIn'}
          error={state.status === 'signedOut' ? state.error : undefined}
          dialogClosed={state.status === 'signedOut' && state.dialogClosed}
          onSignIn={signIn}
          copy={copy}
          testIdPrefix={testIdPrefix}
        />
      )}
    </main>
  );
}

function SignedOut({
  signingIn,
  error,
  dialogClosed,
  onSignIn,
  copy,
  testIdPrefix,
}: Readonly<{
  signingIn: boolean;
  error?: OfficeAddinPaneError;
  dialogClosed?: boolean;
  onSignIn: (options?: OfficeSignInOptions) => void;
  copy: OfficeAddinAuthCopy;
  testIdPrefix: string;
}>) {
  return (
    <div
      className="flex max-w-xs flex-col items-center gap-4"
      data-testid={`${testIdPrefix}-signed-out`}
    >
      <p className="text-sm text-muted-foreground">{copy.description}</p>
      <SignedOutStatus
        error={error}
        dialogClosed={dialogClosed}
        copy={copy}
        testIdPrefix={testIdPrefix}
      />
      <SignInActions
        signingIn={signingIn}
        onSignIn={onSignIn}
        copy={copy}
        testIdPrefix={testIdPrefix}
      />
    </div>
  );
}

function SignedOutStatus({
  error,
  dialogClosed,
  copy,
  testIdPrefix,
}: Readonly<{
  error?: OfficeAddinPaneError;
  dialogClosed?: boolean;
  copy: OfficeAddinAuthCopy;
  testIdPrefix: string;
}>) {
  return (
    <>
      {error && (
        <p
          className="text-sm text-destructive"
          role="alert"
          data-testid={`${testIdPrefix}-error`}
        >
          {copy.errors[error]}
        </p>
      )}
      {dialogClosed && (
        <p
          className="text-sm text-muted-foreground"
          data-testid={`${testIdPrefix}-dialog-closed`}
        >
          {copy.dialogClosed}
        </p>
      )}
    </>
  );
}

function SignInActions({
  signingIn,
  onSignIn,
  copy,
  testIdPrefix,
}: Readonly<{
  signingIn: boolean;
  onSignIn: (options?: OfficeSignInOptions) => void;
  copy: OfficeAddinAuthCopy;
  testIdPrefix: string;
}>) {
  return (
    <>
      <Button
        className="w-full"
        disabled={signingIn}
        onClick={() => onSignIn()}
        data-testid={`${testIdPrefix}-sign-in`}
      >
        {signingIn ? copy.signingIn : copy.signIn}
      </Button>
      <Button
        variant="link"
        size="sm"
        disabled={signingIn}
        onClick={() => onSignIn({ promptLogin: true })}
        data-testid={`${testIdPrefix}-switch-account`}
      >
        {copy.switchAccount}
      </Button>
    </>
  );
}
