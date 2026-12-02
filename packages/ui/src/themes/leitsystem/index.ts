import './theme.css';
import { THEME_API_VERSION, type ThemePackManifest } from '../types';

export default {
  id: 'leitsystem',
  name: { de: 'Leitsystem', en: 'Wayfinding' },
  description: {
    de: 'Wie die Schilder im Rathaus: DIN-Schrift, Verkehrsblau, Signalgelb und Pfeile, die zeigen, wo es weitergeht.',
    en: 'Like the signs in a town hall: DIN lettering, traffic blue, signal yellow and arrows that show the way.',
  },
  author: 'Ayunis',
  version: '0.1.0',
  apiVersion: THEME_API_VERSION,
  kind: 'styles',
  supportsDarkMode: false,
} satisfies ThemePackManifest;
