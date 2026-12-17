import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from '@ayunis/ui/components/alert-dialog';

export function DiscardSetup({
  open,
  onOpenChange,
  onDiscard,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDiscard: () => void;
}>) {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('setup.confirm')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('setup.discardHint')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('setup.resume')}</AlertDialogCancel>
          <AlertDialogAction onClick={onDiscard}>
            {t('discard')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
