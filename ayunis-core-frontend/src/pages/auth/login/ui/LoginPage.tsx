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
import { Input } from '@ayunis/ui/components/input';
import { PasswordInput } from '@ayunis/ui/components/password-input';
import OnboardingLayout from '@/layouts/onboarding-layout';
import { useLogin } from '@/pages/auth/login/api/useLogin';
import { useTranslation } from 'react-i18next';
import { Link } from '@tanstack/react-router';
import { useRedirectNotification } from '@/features/useRedirectNotification';
import {
  beginSso,
  forgetRememberedSsoOrgId,
  getRememberedSsoOrgId,
  useDiscoverSso,
} from '@/features/sso';
import { useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { LoginFormFields } from '@/pages/auth/login/model/login-form';
import { showError } from '@/shared/lib/toast';
import extractErrorData from '@/shared/api/extract-error-data';

export function LoginPage({
  redirect,
  emailVerified,
  showRegisterLink = true,
}: Readonly<{
  redirect?: string;
  emailVerified?: boolean;
  showRegisterLink?: boolean;
}>) {
  const { form, onSubmit, isLoading } = useLogin({ redirect });
  const { discover, isPending: isDiscovering } = useDiscoverSso();
  const { t } = useTranslation('auth');
  const [showMethods, setShowMethods] = useState(false);
  const [ssoOrgId, setSsoOrgId] = useState<string | null>(null);
  const [localPasswordLoginEnabled, setLocalPasswordLoginEnabled] =
    useState(true);
  const [rememberedSsoOrgId, setRememberedSsoOrgId] = useState(
    getRememberedSsoOrgId,
  );
  const showRememberedSso = rememberedSsoOrgId !== null;

  useRedirectNotification({
    show: emailVerified ?? false,
    text: t('login.emailVerified'),
  });

  useRedirectNotification({
    show: !!redirect,
    text: t('login.redirect'),
  });

  async function continueWithEmail() {
    if (isDiscovering) return;
    if (!(await form.trigger('email'))) return;
    try {
      const result = await discover(form.getValues('email'));
      setSsoOrgId(result.available ? (result.orgId ?? null) : null);
      setLocalPasswordLoginEnabled(
        !result.available || result.localPasswordLoginEnabled !== false,
      );
    } catch (error) {
      setSsoOrgId(null);
      setLocalPasswordLoginEnabled(true);
      try {
        const { code } = extractErrorData(error);
        showError(
          t(
            code === 'SERVICE_UNAVAILABLE'
              ? 'serviceUnavailable'
              : 'login.ssoDiscoveryFailed',
          ),
        );
      } catch {
        showError(t('login.ssoDiscoveryFailed'));
      }
    }
    setShowMethods(true);
  }

  function changeEmail() {
    form.resetField('password');
    setShowMethods(false);
    setSsoOrgId(null);
    setLocalPasswordLoginEnabled(true);
  }

  function useAnotherAccount() {
    forgetRememberedSsoOrgId();
    setRememberedSsoOrgId(null);
  }

  return (
    <OnboardingLayout
      title={t('login.title')}
      description={t(
        showRememberedSso
          ? 'login.rememberedSsoDescription'
          : 'login.description',
      )}
      footer={
        showRegisterLink && (
          <>
            {t('login.noAccount')}{' '}
            <Link to="/register" className="font-medium text-primary underline">
              {t('login.createAccount')}
            </Link>
          </>
        )
      }
    >
      {showRememberedSso ? (
        <RememberedSsoLogin
          orgId={rememberedSsoOrgId}
          redirect={redirect}
          onUseAnotherAccount={useAnotherAccount}
        />
      ) : (
        <Form {...form}>
          <form
            onSubmit={(e) => {
              if (!showMethods) {
                e.preventDefault();
                void continueWithEmail();
                return;
              }
              if (!localPasswordLoginEnabled && ssoOrgId) {
                e.preventDefault();
                beginSso(ssoOrgId, redirect);
                return;
              }
              void form.handleSubmit(onSubmit)(e);
            }}
            className="space-y-4"
          >
            <EmailField
              form={form}
              readOnly={showMethods}
              disabled={isDiscovering}
            />
            {showMethods ? (
              <LoginMethods
                form={form}
                ssoOrgId={ssoOrgId}
                localPasswordLoginEnabled={localPasswordLoginEnabled}
                redirect={redirect}
                isLoading={isLoading}
                onChangeEmail={changeEmail}
              />
            ) : (
              <Button
                type="button"
                className="w-full"
                disabled={isDiscovering}
                onClick={() => void continueWithEmail()}
                data-testid="login-continue"
              >
                {isDiscovering ? t('login.checkingEmail') : t('login.continue')}
              </Button>
            )}
          </form>
        </Form>
      )}
    </OnboardingLayout>
  );
}

function RememberedSsoLogin({
  orgId,
  redirect,
  onUseAnotherAccount,
}: Readonly<{
  orgId: string;
  redirect?: string;
  onUseAnotherAccount: () => void;
}>) {
  const { t } = useTranslation('auth');
  return (
    <div className="space-y-2">
      <Button
        type="button"
        className="w-full"
        onClick={() => beginSso(orgId, redirect)}
        data-testid="login-remembered-sso"
      >
        {t('login.signInWithSso')}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="w-full"
        onClick={onUseAnotherAccount}
        data-testid="login-use-another-account"
      >
        {t('login.useAnotherAccount')}
      </Button>
    </div>
  );
}

function EmailField({
  form,
  readOnly,
  disabled,
}: Readonly<{
  form: UseFormReturn<LoginFormFields>;
  readOnly: boolean;
  disabled: boolean;
}>) {
  const { t } = useTranslation('auth');
  return (
    <FormField
      control={form.control}
      name="email"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('login.email')}</FormLabel>
          <FormControl>
            <Input
              placeholder={t('login.emailPlaceholder')}
              type="email"
              autoComplete="username"
              autoFocus
              data-testid="email"
              className={readOnly ? 'bg-muted' : undefined}
              readOnly={readOnly}
              disabled={disabled}
              {...field}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

interface LoginMethodsProps {
  form: UseFormReturn<LoginFormFields>;
  ssoOrgId: string | null;
  localPasswordLoginEnabled: boolean;
  redirect?: string;
  isLoading: boolean;
  onChangeEmail: () => void;
}

function LoginMethods({
  form,
  ssoOrgId,
  localPasswordLoginEnabled,
  redirect,
  isLoading,
  onChangeEmail,
}: Readonly<LoginMethodsProps>) {
  const { t } = useTranslation('auth');
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        onClick={onChangeEmail}
        disabled={isLoading}
      >
        {t('login.changeEmail')}
      </Button>
      {ssoOrgId && (
        <>
          <Button
            type="button"
            className="w-full"
            disabled={isLoading}
            onClick={() => beginSso(ssoOrgId, redirect)}
            data-testid="login-sso"
          >
            {t('login.signInWithSso')}
          </Button>
          {localPasswordLoginEnabled && (
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              {t('login.orUsePassword')}
              <span className="h-px flex-1 bg-border" />
            </div>
          )}
        </>
      )}
      {localPasswordLoginEnabled && (
        <>
          <PasswordField form={form} redirect={redirect} />
          <Button
            type="submit"
            className="w-full"
            disabled={isLoading}
            data-testid="submit"
          >
            {isLoading ? t('login.signingIn') : t('login.signInButton')}
          </Button>
        </>
      )}
    </>
  );
}

function PasswordField({
  form,
  redirect,
}: Readonly<{ form: UseFormReturn<LoginFormFields>; redirect?: string }>) {
  const { t } = useTranslation('auth');
  return (
    <FormField
      control={form.control}
      name="password"
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('login.password')}</FormLabel>
          <FormControl>
            <PasswordInput
              placeholder={t('login.passwordPlaceholder')}
              autoComplete="current-password"
              autoFocus
              data-testid="password"
              {...field}
            />
          </FormControl>
          <FormDescription>
            <Link
              to="/password/forgot"
              search={{ redirect }}
              className="text-sm text-muted-foreground"
              data-testid="login-forgot-password"
            >
              {t('login.forgotPassword')}
            </Link>
          </FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
