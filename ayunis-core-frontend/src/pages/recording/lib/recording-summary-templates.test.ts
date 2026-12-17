import { describe, expect, it } from 'vitest';
import type {
  RecordingSummaryStateDto,
  RecordingTemplateResponseDto,
} from '@ayunis/api-client/schemas';
import { hasMinutesFromTemplate } from './recording-summary-templates';

const builtIn: RecordingTemplateResponseDto = {
  id: '00000000-0000-0000-0000-000000000000',
  ownerType: 'builtIn',
  name: 'Standard minutes',
  instructions: 'Sections.',
};
const council: RecordingTemplateResponseDto = {
  id: 'council',
  ownerType: 'team',
  teamId: 'council-team',
  name: 'Ratsprotokoll',
  instructions: 'Tagesordnung.',
};

const set = (
  fields: Partial<RecordingSummaryStateDto>,
): RecordingSummaryStateDto => ({
  id: crypto.randomUUID(),
  builtInTemplate: false,
  status: 'ready',
  ...fields,
});

describe('hasMinutesFromTemplate', () => {
  it('blocks the built-in template only while built-in minutes exist', () => {
    const custom = set({ templateId: council.id, templateName: council.name });

    expect(hasMinutesFromTemplate(builtIn, [custom])).toBe(false);
    expect(
      hasMinutesFromTemplate(builtIn, [custom, set({ builtInTemplate: true })]),
    ).toBe(true);
  });

  it('blocks a stored template only while minutes from it exist, not from another or a deleted template', () => {
    expect(
      hasMinutesFromTemplate(council, [
        set({ builtInTemplate: true }),
        set({ templateId: 'zoning', templateName: 'Bauausschuss' }),
        set({ templateName: council.name }),
      ]),
    ).toBe(false);
    expect(
      hasMinutesFromTemplate(council, [set({ templateId: council.id })]),
    ).toBe(true);
  });
});
