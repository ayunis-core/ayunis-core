import { useTranslation } from 'react-i18next';
import { Inbox } from 'lucide-react';
import { NoSelectionHint } from '@/shared/ui/sub-menu';

export default function InboxNoSelection() {
  const { t } = useTranslation('inbox');
  return <NoSelectionHint icon={Inbox} text={t('detail.noSelection')} />;
}
