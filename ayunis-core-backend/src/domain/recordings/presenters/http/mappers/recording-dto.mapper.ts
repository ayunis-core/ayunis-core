import { Injectable } from '@nestjs/common';
import {
  recordingStatusOf,
  type RecordingDetails,
} from 'src/domain/recordings/application/models/recording-details.model';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import type { RecordingSummary } from 'src/domain/recordings/domain/recording-summary.entity';
import { RecordingStatus } from 'src/domain/recordings/domain/recording-status.enum';
import { OrgRecording } from 'src/domain/recordings/domain/org-recording.entity';
import { PersonalRecording } from 'src/domain/recordings/domain/personal-recording.entity';
import type { Recording } from 'src/domain/recordings/domain/recording';
import { TeamRecording } from 'src/domain/recordings/domain/team-recording.entity';
import { RecordingOwnerType } from 'src/domain/recordings/presenters/http/dtos/recording-owner.dto';
import type { RecordingResponseDto } from 'src/domain/recordings/presenters/http/dtos/recording-response.dto';
import {
  RecordingSummaryState,
  type RecordingSummaryStateDto,
} from 'src/domain/recordings/presenters/http/dtos/recording-summary-response.dto';

@Injectable()
export class RecordingDtoMapper {
  toDto({
    recording,
    creatorName,
    audio,
    summaries,
  }: RecordingDetails): RecordingResponseDto {
    const status = recordingStatusOf({ audio, summaries });
    const transcribed =
      status === RecordingStatus.SUMMARIZING ||
      status === RecordingStatus.READY;
    return {
      id: recording.id,
      name: recording.name,
      ...this.toOwner(recording),
      creatorName,
      status,
      ...(status === RecordingStatus.FAILED && {
        failureCode: audio?.failureCode ?? undefined,
      }),
      summaries: transcribed
        ? summaries.map((summary) => this.toSummaryState(summary))
        : [],
      createdAt: recording.createdAt,
      updatedAt: recording.updatedAt,
    };
  }

  toSummaryState(summary: RecordingSummary): RecordingSummaryStateDto {
    const set = { id: summary.id, ...this.toTemplate(summary) };
    switch (summary.status) {
      case RecordingSummaryStatus.READY:
        return {
          ...set,
          status: RecordingSummaryState.READY,
          modelName: summary.modelName ?? undefined,
          generatedAt: summary.generatedAt ?? undefined,
        };
      case RecordingSummaryStatus.FAILED:
        return {
          ...set,
          status: RecordingSummaryState.FAILED,
          failureCode: summary.failure ?? undefined,
        };
      case RecordingSummaryStatus.PENDING:
      case RecordingSummaryStatus.RUNNING:
        return { ...set, status: RecordingSummaryState.SUMMARIZING };
    }
  }

  private toTemplate(
    summary: RecordingSummary,
  ): Pick<
    RecordingSummaryStateDto,
    'builtInTemplate' | 'templateId' | 'templateName'
  > {
    const { template } = summary;
    if (!template) return { builtInTemplate: true };
    return {
      builtInTemplate: false,
      templateId: template.templateId ?? undefined,
      templateName: template.name,
    };
  }

  private toOwner(
    recording: Recording,
  ): Pick<RecordingResponseDto, 'ownerType' | 'workspaceId' | 'teamId'> {
    if (recording instanceof PersonalRecording) {
      return { ownerType: RecordingOwnerType.PERSONAL };
    }
    if (recording instanceof TeamRecording) {
      return { ownerType: RecordingOwnerType.TEAM, teamId: recording.teamId };
    }
    if (recording instanceof OrgRecording) {
      return { ownerType: RecordingOwnerType.ORG };
    }
    return {
      ownerType: RecordingOwnerType.WORKSPACE,
      workspaceId: recording.workspaceId,
    };
  }
}
