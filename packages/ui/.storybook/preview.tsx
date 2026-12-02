// Before the packs, so pack tokens win over the default `.dark` tokens.
import './storybook.css';

import { useEffect, type ReactNode } from 'react';
import type { Decorator, Preview } from '@storybook/react-vite';
import { themePacks } from '../src/themes';

interface ThemeOption {
  value: string;
  title: string;
  classes: string[];
}

// Ayunis Core in light and dark, then every registered pack. Packs that
// follow light/dark get both variants.
const THEME_OPTIONS: ThemeOption[] = [
  { value: 'core', title: 'Ayunis Core (hell)', classes: ['theme-core'] },
  {
    value: 'core-dark',
    title: 'Ayunis Core (dunkel)',
    classes: ['theme-core', 'dark'],
  },
  ...themePacks.flatMap((pack) =>
    pack.supportsDarkMode
      ? [
          {
            value: pack.id,
            title: `${pack.name.de} (hell)`,
            classes: [pack.className],
          },
          {
            value: `${pack.id}-dark`,
            title: `${pack.name.de} (dunkel)`,
            classes: [pack.className, 'dark'],
          },
        ]
      : [{ value: pack.id, title: pack.name.de, classes: [pack.className] }],
  ),
];

const ALL_THEME_CLASSES = [
  ...new Set(THEME_OPTIONS.flatMap((option) => option.classes)),
];

// Dialogs, menus and tooltips render in a portal under <body>, outside the
// story wrapper, so the theme classes go on <html> as well.
function ThemeFrame({
  classes,
  padded,
  children,
}: Readonly<{ classes: string[]; padded: boolean; children: ReactNode }>) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove(...ALL_THEME_CLASSES);
    root.classList.add(...classes);
  }, [classes]);

  return (
    <div
      className={`${classes.join(' ')} bg-background text-foreground min-h-screen${padded ? ' p-6' : ''}`}
    >
      {children}
    </div>
  );
}

const withTheme: Decorator = (Story, context) => {
  const option =
    THEME_OPTIONS.find(({ value }) => value === context.globals.theme) ??
    THEME_OPTIONS[0];
  return (
    <ThemeFrame
      classes={option.classes}
      padded={context.parameters.layout !== 'fullscreen'}
    >
      <Story />
    </ThemeFrame>
  );
};

const preview: Preview = {
  decorators: [withTheme],
  globalTypes: {
    theme: {
      description: 'Theme',
      toolbar: {
        title: 'Theme',
        icon: 'paintbrush',
        items: THEME_OPTIONS.map(({ value, title }) => ({ value, title })),
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'core',
  },
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default preview;
