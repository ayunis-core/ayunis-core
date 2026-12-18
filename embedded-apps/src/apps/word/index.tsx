import { officeConfig } from './office';
import { defineApp } from '@/bootstrap/define-app';
import { createOfficeAddinRuntime } from '@/shared/office/runtime';
import { WordTaskPane } from './ui/WordTaskPane';
import './taskpane.css';

export default defineApp({
  id: 'word',
  auth: () => createOfficeAddinRuntime(officeConfig),
  render: (runtime) => <WordTaskPane runtime={runtime} />,
});
