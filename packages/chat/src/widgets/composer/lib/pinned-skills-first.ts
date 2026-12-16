/** Keeps the given order within the pinned and the unpinned skills. */
export function pinnedSkillsFirst<Skill extends { readonly isPinned: boolean }>(
  skills: readonly Skill[],
): Skill[] {
  return [
    ...skills.filter(({ isPinned }) => isPinned),
    ...skills.filter(({ isPinned }) => !isPinned),
  ];
}
