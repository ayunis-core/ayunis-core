import { ApiProperty } from '@nestjs/swagger';
import type { UUID } from 'crypto';
import type { CalendarDay } from 'src/common/types/calendar-day';
import { IsCalendarDay } from 'src/common/validators/is-calendar-day.validator';

export class OrgMemberAcademyChapterResponseDto {
  @ApiProperty({ type: 'string', format: 'uuid' })
  chapterId: UUID;

  @ApiProperty({ type: 'string' })
  title: string;

  @ApiProperty({
    description:
      'The member holds a currently valid confirmation of this chapter, earned in the Academy',
  })
  confirmedInAcademy: boolean;
}

export class OrgMemberExternalTrainingResponseDto {
  @ApiProperty({
    type: 'string',
    format: 'date',
    nullable: true,
    example: '2026-03-15',
    description:
      'Calendar day (UTC) the member completed a training outside the Academy, or null if none is recorded',
  })
  completedOn: CalendarDay | null;

  @ApiProperty({
    type: [OrgMemberAcademyChapterResponseDto],
    description:
      'Every Academy chapter, in Academy order. An external training never marks a chapter; this is what the member did in the Academy itself.',
  })
  chapters: OrgMemberAcademyChapterResponseDto[];
}

export class SetOrgMemberExternalTrainingDto {
  @ApiProperty({
    type: 'string',
    format: 'date',
    example: '2026-03-15',
    description:
      'Calendar day (UTC) the member completed the external training',
  })
  @IsCalendarDay()
  completedOn: CalendarDay;
}
