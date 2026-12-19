import { describe, expect, it } from 'vitest';
import { selectCheckedSlides } from './selectCheckedSlides';

const v1 = [
  { id: 'title', code: 'title v1' },
  { id: 'budget', code: 'budget v1' },
  { id: 'outlook', code: 'outlook v1' },
];

describe('selectCheckedSlides', () => {
  it('checks every slide of a first version', () => {
    const selection = selectCheckedSlides(v1, null, undefined);

    expect(selection.reason).toBe('all');
    expect(selection.slides.map(({ id }) => id)).toEqual([
      'title',
      'budget',
      'outlook',
    ]);
  });

  it('checks only the slide an edit changed, at its position, not the slides it moved', () => {
    const v2 = [
      { id: 'title', code: 'title v1' },
      { id: 'outlook', code: 'outlook v1' },
      { id: 'budget', code: 'budget v2' },
    ];

    const selection = selectCheckedSlides(v2, v1, undefined);

    expect(selection.reason).toBe('changed');
    expect(selection.slides).toEqual([
      { id: 'budget', code: 'budget v2', position: 3 },
    ]);
  });

  it('checks every slide of a version that changed no slide’s code, since it may have rebound the images or data they show', () => {
    const selection = selectCheckedSlides(v1, v1, undefined);

    expect(selection.reason).toBe('unchanged');
    expect(selection.slides.map(({ id }) => id)).toEqual([
      'title',
      'budget',
      'outlook',
    ]);
  });

  it('checks an added slide as changed', () => {
    const v2 = [...v1, { id: 'contact', code: 'contact v1' }];

    const selection = selectCheckedSlides(v2, v1, undefined);

    expect(selection.slides.map(({ id }) => id)).toEqual(['contact']);
  });

  it('checks the requested slides in deck order and names the IDs the version lacks', () => {
    const selection = selectCheckedSlides(v1, v1, ['outlook', 'gone', 'title']);

    expect(selection.reason).toBe('requested');
    expect(selection.slides.map(({ id }) => id)).toEqual(['title', 'outlook']);
    expect(selection.unknownIds).toEqual(['gone']);
  });
});
