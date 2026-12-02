import './theme.css';
import { THEME_API_VERSION, type ThemePackManifest } from '../types';

export default {
  id: 'win2000',
  name: { de: 'Windows 2000', en: 'Windows 2000' },
  description: {
    de: 'Klassisches Grau, Tahoma und Titelleisten mit Farbverlauf.',
    en: 'Classic grey, Tahoma and gradient title bars.',
  },
  author: 'Ayunis',
  version: '0.1.0',
  apiVersion: THEME_API_VERSION,
  kind: 'styles',
  supportsDarkMode: false,
} satisfies ThemePackManifest;
