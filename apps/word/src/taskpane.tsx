import { mountOfficeAddin } from '@ayunis/office-addin/mount';
import { wordAuthConfig } from '@/config';
import { createWordI18n } from '@/i18n';
import { WordTaskPane } from '@/ui/WordTaskPane';
import '@/taskpane.css';

mountOfficeAddin(
  { ...wordAuthConfig, createI18n: createWordI18n },
  (runtime) => <WordTaskPane runtime={runtime} />,
);
