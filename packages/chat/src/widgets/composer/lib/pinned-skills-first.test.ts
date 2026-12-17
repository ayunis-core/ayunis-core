import { describe, expect, it } from 'vitest';
import { pinnedSkillsFirst } from './pinned-skills-first';

describe('pinnedSkillsFirst', () => {
  it('lists pinned skills before unpinned ones without reordering either group', () => {
    const skills = [
      { id: 'antrag', isPinned: false },
      { id: 'bescheid', isPinned: true },
      { id: 'protokoll', isPinned: false },
      { id: 'satzung', isPinned: true },
    ];

    expect(pinnedSkillsFirst(skills).map(({ id }) => id)).toEqual([
      'bescheid',
      'satzung',
      'antrag',
      'protokoll',
    ]);
  });
});
