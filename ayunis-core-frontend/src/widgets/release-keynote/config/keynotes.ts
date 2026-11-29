import type { ReleaseKeynote } from '@/widgets/release-keynote/model/release-keynote';

const ROUTINES_MEDIA = '/release-keynotes/2026-12-routines';

export const RELEASE_KEYNOTES: ReleaseKeynote[] = [
  {
    key: '2026-12-routines',
    publishedAt: '2026-12-01',
    scenes: [
      { id: 'hero', type: 'hero' },
      {
        id: 'schedule',
        type: 'feature',
        media: {
          kind: 'image',
          src: `${ROUTINES_MEDIA}/routines.png`,
        },
      },
      {
        id: 'inbox',
        type: 'split',
        media: {
          kind: 'image',
          src: `${ROUTINES_MEDIA}/routine.png`,
        },
      },
      { id: 'morning', type: 'statement' },
      { id: 'finale', type: 'finale', to: '/routines' },
    ],
  },
];
