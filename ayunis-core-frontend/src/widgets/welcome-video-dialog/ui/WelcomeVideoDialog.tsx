import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ayunis/ui/components/dialog';
import { Button } from '@ayunis/ui/components/button';
import { useQuery } from '@tanstack/react-query';
import { onboardingStageQueryOptions } from '@/features/onboarding-stage';
import { useWelcomeVideo } from '@/widgets/welcome-video-dialog/api/useWelcomeVideo';
import { WELCOME_VIDEO } from '@/widgets/welcome-video-dialog/model/welcome-video';

/**
 * A new user watches the video as part of the new chat's welcome, so the
 * dialog waits until it is known that no welcome is due.
 */
function useWelcomeDue(enabled: boolean) {
  const { data, isPending } = useQuery({
    ...onboardingStageQueryOptions(),
    enabled,
  });
  return isPending || data?.stage === 'welcome';
}

export default function WelcomeVideoDialog() {
  const { t } = useTranslation('welcome-video');
  const navigate = useNavigate();
  const { seen, isLoading, isSaving, markSeen } = useWelcomeVideo();
  const [dismissed, setDismissed] = useState(false);
  const welcomeDue = useWelcomeDue(!isLoading && !seen);
  const open = !isLoading && !seen && !dismissed && !welcomeDue;

  const dismiss = async (): Promise<boolean> => {
    if (isSaving) return false;

    try {
      await markSeen();
      setDismissed(true);
      return true;
    } catch {
      return false;
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      void dismiss();
    }
  };

  const handleGoToChat = async () => {
    if (await dismiss()) {
      void navigate({ to: '/chat' });
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        closeLabel={t('close')}
        showCloseButton={!isSaving}
        aria-busy={isSaving}
      >
        <div
          className="grid max-h-[calc(90vh-2rem)] gap-4 overflow-y-auto"
          data-slot="welcome-video-dialog-body"
        >
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>
              <span className="whitespace-pre-line">{t('description')}</span>
            </DialogDescription>
          </DialogHeader>
          <div className="aspect-video w-full overflow-hidden rounded-lg border bg-muted">
            <video
              src={WELCOME_VIDEO.src}
              title={t('title')}
              aria-label={t('title')}
              className="h-full w-full object-contain"
              controls
              playsInline
              preload="metadata"
            >
              <track default kind="captions" {...WELCOME_VIDEO.captions} />
            </video>
          </div>
          <DialogFooter>
            <Button disabled={isSaving} onClick={() => void handleGoToChat()}>
              {isSaving && <Loader2 className="size-4 animate-spin" />}
              {t('dismiss')}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
