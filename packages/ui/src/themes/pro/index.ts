import './theme.css';
import { THEME_API_VERSION, type ThemePackManifest } from '../types';

export default {
  id: 'pro',
  name: { de: 'Ayunis Core Pro', en: 'Ayunis Core Pro' },
  description: {
    de: 'Ruhig und präzise im macOS-Stil: Fensterflächen, Milchglas-Menüs, Segmented Controls und Ayunis-Lavendel als Akzent.',
    en: 'Calm and precise in a macOS style: window surfaces, frosted menus, segmented controls and Ayunis lavender as the accent.',
  },
  author: 'Ayunis',
  version: '0.1.0',
  apiVersion: THEME_API_VERSION,
  kind: 'styles',
  supportsDarkMode: true,
} satisfies ThemePackManifest;
