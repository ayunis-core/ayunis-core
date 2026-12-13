import { ApiProperty } from '@nestjs/swagger';
import { ThreadOriginKind } from 'src/domain/threads/domain/thread-origin';
import { OnboardingStage } from 'src/iam/onboarding/domain/value-objects/onboarding-stage.enum';
import { GuideFeature } from 'src/domain/threads/domain/guide-feature.enum';

export class ChatThreadOriginResponseDto {
  @ApiProperty({ enum: [ThreadOriginKind.CHAT] })
  kind: ThreadOriginKind.CHAT;
}

export class RoutineThreadOriginResponseDto {
  @ApiProperty({ enum: [ThreadOriginKind.ROUTINE] })
  kind: ThreadOriginKind.ROUTINE;

  @ApiProperty({
    type: String,
    description:
      'The routine whose run created this thread; null once the routine is deleted',
    format: 'uuid',
    nullable: true,
  })
  routineId: string | null;
}

export class NotificationThreadOriginResponseDto {
  @ApiProperty({ enum: [ThreadOriginKind.NOTIFICATION] })
  kind: ThreadOriginKind.NOTIFICATION;

  @ApiProperty({
    type: String,
    description:
      'The notification this chat was started about; null once the notification is deleted',
    format: 'uuid',
    nullable: true,
  })
  notificationId: string | null;
}

export class ReleaseNoteThreadOriginResponseDto {
  @ApiProperty({ enum: [ThreadOriginKind.RELEASE_NOTE] })
  kind: ThreadOriginKind.RELEASE_NOTE;

  @ApiProperty({
    type: String,
    description:
      'The release note this chat was started about; null once the release note is deleted',
    format: 'uuid',
    nullable: true,
  })
  releaseNoteId: string | null;
}

export class OnboardingThreadOriginResponseDto {
  @ApiProperty({ enum: [ThreadOriginKind.ONBOARDING] })
  kind: ThreadOriginKind.ONBOARDING;

  @ApiProperty({
    description: 'The onboarding stage this chat walks the user through',
    enum: OnboardingStage,
    enumName: 'OnboardingStage',
  })
  stage: OnboardingStage;
}

export class FeatureGuideThreadOriginResponseDto {
  @ApiProperty({ enum: [ThreadOriginKind.FEATURE_GUIDE] })
  kind: ThreadOriginKind.FEATURE_GUIDE;

  @ApiProperty({
    description: 'The feature this chat explains to the user',
    enum: GuideFeature,
    enumName: 'GuideFeature',
  })
  feature: GuideFeature;
}

export class RecordingThreadOriginResponseDto {
  @ApiProperty({ enum: [ThreadOriginKind.RECORDING] })
  kind: ThreadOriginKind.RECORDING;

  @ApiProperty({
    type: String,
    description:
      'The recording this chat was started about; null once the recording is deleted',
    format: 'uuid',
    nullable: true,
  })
  recordingId: string | null;
}

export type ThreadOriginResponseDto =
  | ChatThreadOriginResponseDto
  | RoutineThreadOriginResponseDto
  | NotificationThreadOriginResponseDto
  | ReleaseNoteThreadOriginResponseDto
  | OnboardingThreadOriginResponseDto
  | FeatureGuideThreadOriginResponseDto
  | RecordingThreadOriginResponseDto;
