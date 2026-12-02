import './theme.css';
import { THEME_API_VERSION, type ThemePackManifest } from '../types';

export default {
  id: 'win311',
  name: { de: 'Windows 3.11', en: 'Windows 3.11' },
  description: {
    de: 'Graue 3D-Knöpfe, navyblaue Titelleisten und eckige Fenster.',
    en: 'Grey 3D buttons, navy title bars and square windows.',
  },
  author: 'Ayunis',
  version: '0.1.0',
  apiVersion: THEME_API_VERSION,
  kind: 'styles',
  supportsDarkMode: false,
} satisfies ThemePackManifest;
