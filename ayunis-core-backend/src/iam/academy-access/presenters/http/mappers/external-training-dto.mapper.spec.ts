import { randomUUID } from 'crypto';
import { CalendarDay } from 'src/common/types/calendar-day';
import { ExternalTrainingImportOutcome } from 'src/iam/academy-access/application/use-cases/import-org-external-training/import-org-external-training.use-case';
import { ExternalTrainingDtoMapper } from './external-training-dto.mapper';

describe('ExternalTrainingDtoMapper', () => {
  const mapper = new ExternalTrainingDtoMapper();
  const chapters = [
    { chapterId: randomUUID(), title: 'Basics', confirmedInAcademy: true },
    { chapterId: randomUUID(), title: 'Use', confirmedInAcademy: false },
  ];

  it('answers the recorded day as `YYYY-MM-DD` beside the chapters in their order', () => {
    const dto = mapper.toDto({
      completedOn: CalendarDay.parse('2026-11-20'),
      chapters,
    });

    expect(JSON.parse(JSON.stringify(dto))).toEqual({
      completedOn: '2026-11-20',
      chapters,
    });
  });

  it('answers null for a member without a recorded training', () => {
    expect(
      mapper.toDto({ completedOn: null, chapters }).completedOn,
    ).toBeNull();
  });

  it('answers one import result per row, in the order given', () => {
    const results = [
      {
        email: 'b@example.com',
        outcome: ExternalTrainingImportOutcome.IMPORTED,
      },
      {
        email: 'a@example.com',
        outcome: ExternalTrainingImportOutcome.NOT_FOUND,
      },
    ];

    expect(mapper.importResultsToDto(results)).toEqual({ results });
  });
});
