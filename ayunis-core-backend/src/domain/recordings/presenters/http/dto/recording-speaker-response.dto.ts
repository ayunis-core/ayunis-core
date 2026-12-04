import { ApiProperty } from '@nestjs/swagger';

export class RecordingSpeakerDto {
  @ApiProperty({
    description:
      'Speakers numbered in order of first appearance, as in the transcript turns',
    example: 1,
  })
  number: number;

  @ApiProperty({
    description:
      "The speaker label the transcription provider assigned (the turns' speakerId)",
    example: 'speaker_0',
  })
  label: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'The name a manager gave the speaker or the AI suggested for it; null shows "Speaker N"',
    example: 'Daniel Benner',
  })
  name: string | null;

  @ApiProperty({
    description:
      "Whether the name is the AI's suggestion from the transcript that no person has saved yet; false for a name a person saved and for an unnamed speaker",
    example: false,
  })
  suggested: boolean;
}

export class RecordingSpeakersResponseDto {
  @ApiProperty({
    type: [RecordingSpeakerDto],
    description: 'Every labelled speaker of the transcript, by number',
  })
  speakers: RecordingSpeakerDto[];
}
