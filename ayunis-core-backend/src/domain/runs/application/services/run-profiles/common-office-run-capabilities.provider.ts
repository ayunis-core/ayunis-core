import type { FactoryProvider, Type } from '@nestjs/common';
import type { RunCapability } from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import { AnonymizationCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/anonymization.capability';
import { BehaviorCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/behavior.capability';
import { ChatHistoryCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/chat-history.capability';
import { CustomInstructionsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/custom-instructions.capability';
import { DataHandlingCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/data-handling.capability';
import { DateTimeCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/date-time.capability';
import { InternetCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/internet.capability';
import { KnowledgeBasesCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/knowledge-bases.capability';
import { LegalReferencesCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/legal-references.capability';
import { McpCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/mcp.capability';
import { NotificationContextCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/notification-context.capability';
import { PlainFormattingCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/plain-formatting.capability';
import { ReplyLanguageCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/reply-language.capability';
import { OparlCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/oparl.capability';
import { RecordingsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/recordings.capability';
import { ReleaseNoteContextCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/release-note-context.capability';
import { ThreadSourcesCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/thread-sources.capability';
import { WorkspaceInstructionsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/workspace-instructions.capability';

const COMMON_CAPABILITY_ENTRIES = [
  ['dateTime', DateTimeCapability],
  ['dataHandling', DataHandlingCapability],
  ['anonymization', AnonymizationCapability],
  ['behavior', BehaviorCapability],
  ['plainFormatting', PlainFormattingCapability],
  ['replyLanguage', ReplyLanguageCapability],
  ['legalReferences', LegalReferencesCapability],
  ['customInstructions', CustomInstructionsCapability],
  ['internet', InternetCapability],
  ['threadSources', ThreadSourcesCapability],
  ['knowledgeBases', KnowledgeBasesCapability],
  ['recordings', RecordingsCapability],
  ['oparl', OparlCapability],
  ['notificationContext', NotificationContextCapability],
  ['releaseNoteContext', ReleaseNoteContextCapability],
  ['workspaceInstructions', WorkspaceInstructionsCapability],
  ['chatHistory', ChatHistoryCapability],
  ['mcp', McpCapability],
] as const satisfies readonly (readonly [string, Type<RunCapability>])[];

type CommonCapabilityName = (typeof COMMON_CAPABILITY_ENTRIES)[number][0];
export type CommonOfficeRunCapabilities = Readonly<
  Record<CommonCapabilityName, RunCapability>
>;

export const COMMON_OFFICE_RUN_CAPABILITIES = Symbol(
  'ayunis:common-office-run-capabilities',
);

export const commonOfficeRunCapabilitiesProvider: FactoryProvider<CommonOfficeRunCapabilities> =
  {
    provide: COMMON_OFFICE_RUN_CAPABILITIES,
    inject: COMMON_CAPABILITY_ENTRIES.map(([, capability]) => capability),
    useFactory: (...capabilities: RunCapability[]) =>
      Object.fromEntries(
        COMMON_CAPABILITY_ENTRIES.map(([name], index) => [
          name,
          capabilities[index],
        ]),
      ) as unknown as CommonOfficeRunCapabilities,
  };
