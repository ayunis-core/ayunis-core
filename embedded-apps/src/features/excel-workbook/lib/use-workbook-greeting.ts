import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { selectOfficeGreeting } from '@/shared/office/greeting';
import { workbookGreetings } from '@/features/excel-workbook/model/workbook-greetings';

export function useWorkbookGreeting(): string {
  const { i18n } = useTranslation();
  const [greeting] = useState(() =>
    selectOfficeGreeting(workbookGreetings, new Date().getHours()),
  );
  return i18n.language === 'en' ? greeting.en : greeting.de;
}
