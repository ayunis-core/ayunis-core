import { useTranslation } from 'react-i18next';

export function usePaginationLabels() {
  const { t } = useTranslation('common');
  return {
    navigation: t('common.pagination.navigation'),
    previous: t('common.pagination.previous'),
    next: t('common.pagination.next'),
  };
}
