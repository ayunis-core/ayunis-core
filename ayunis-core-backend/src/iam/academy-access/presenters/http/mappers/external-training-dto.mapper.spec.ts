import { randomUUID } from 'crypto';
import { CalendarDay } from 'src/common/types/calendar-day';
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
});
