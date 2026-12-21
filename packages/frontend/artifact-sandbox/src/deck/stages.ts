export const SLIDE_STAGE_TEST_ID = 'slide-stage';
export const SLIDE_ERROR_TEST_ID = 'slide-error';

/** Each slide's stage in deck order, by the slide's ID. */
export function slideStages(): Map<string, HTMLElement> {
  const stages = new Map<string, HTMLElement>();
  for (const section of document.querySelectorAll('[data-slide-id]')) {
    const stage = section.querySelector<HTMLElement>(
      `[data-testid="${SLIDE_STAGE_TEST_ID}"]`,
    );
    const id = section.getAttribute('data-slide-id');
    if (stage && id !== null) stages.set(id, stage);
  }
  return stages;
}
