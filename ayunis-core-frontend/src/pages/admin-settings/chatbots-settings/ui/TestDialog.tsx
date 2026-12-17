import { useTranslation } from 'react-i18next';
import { Eye } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import { Dialog, DialogTrigger } from '@ayunis/ui/components/dialog';
import { SitePreviewContent } from './ChatPreview';

export function TestDialog({
  open,
  onOpenChange,
}: Readonly<{ open: boolean; onOpenChange: (open: boolean) => void }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" data-testid="bot-test">
          <Eye />
          {t('sitePreview.title')}
        </Button>
      </DialogTrigger>
      <SitePreviewContent />
    </Dialog>
  );
}
