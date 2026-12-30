import { Injectable } from '@nestjs/common';
import { SURFACE_REGISTRY } from 'src/config/surface-registry';
import { AnonymizationCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/anonymization.capability';
import { ArtifactsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/artifacts.capability';
import { InteractiveArtifactsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/interactive-artifacts.capability';
import { SlideDecksCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/slide-decks.capability';
import { AskUserCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/ask-user.capability';
import { BehaviorCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/behavior.capability';
import { VisualAnswersCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/visual-answers.capability';
import { CodeExecutionCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/code-execution.capability';
import { CustomInstructionsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/custom-instructions.capability';
import { DataHandlingCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/data-handling.capability';
import { DateTimeCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/date-time.capability';
import { EmailCalendarCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/email-calendar.capability';
import { FilesChartsMapCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/files-charts-map.capability';
import { ImageGenerationCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/image-generation.capability';
import { InternetCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/internet.capability';
import { KnowledgeBasesCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/knowledge-bases.capability';
import { RecordingsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/recordings.capability';
import { OparlCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/oparl.capability';
import { LegalReferencesCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/legal-references.capability';
import { McpCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/mcp.capability';
import { McpActivationCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/mcp-activation.capability';
import { RemoteEnvironmentCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/remote-environment.capability';
import { SkillUseCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/skill-use.capability';
import { SkillManagementCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/skill-management.capability';
import { RoutinesCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/routines.capability';
import { AnonymizationExceptionCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/anonymization-exception.capability';
import { ThreadSourcesCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/thread-sources.capability';
import { WorkspaceInstructionsCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/workspace-instructions.capability';
import { ReleaseNoteContextCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/release-note-context.capability';
import { RecordingContextCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/recording-context.capability';
import { NotificationContextCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/notification-context.capability';
import { OnboardingCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/onboarding.capability';
import { FeatureGuideCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/feature-guide.capability';
import { MemoryCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/memory.capability';
import { ChatHistoryCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/chat-history.capability';
import { AdoptionCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/adoption.capability';
import {
  AYUNIS_PREAMBLE,
  DONE_WHEN_MODEL_STOPS,
  eager,
  onDemand,
  type ProfileCapability,
  type RunCompletionPolicy,
  type RunProfile,
} from 'src/domain/runs/application/models/run-profiles/run-profile.model';

type ChatCapabilityName =
  (typeof SURFACE_REGISTRY.web.run.capabilities)[number];

const ON_DEMAND: ReadonlySet<ChatCapabilityName> = new Set([
  'codeExecution',
  'emailCalendar',
  'filesChartsMap',
  'artifacts',
  'interactiveArtifacts',
  'slideDecks',
  'skillManagement',
  'routines',
  'anonymizationException',
  'imageGeneration',
  'recordings',
  'chatHistory',
]);

/** Interactive chat with a user who reads the answers as they stream. */
@Injectable()
export class ChatRunProfile implements RunProfile {
  readonly id = SURFACE_REGISTRY.web.run.profile.id;
  readonly preamble = AYUNIS_PREAMBLE;
  readonly closing = 'You are now ready to assist the user.';
  readonly completionPolicy: RunCompletionPolicy = DONE_WHEN_MODEL_STOPS;
  readonly maxIterations = 50;
  readonly asksForToolConfirmation = true;

  constructor(
    private readonly dateTime: DateTimeCapability,
    private readonly dataHandling: DataHandlingCapability,
    private readonly anonymization: AnonymizationCapability,
    private readonly behavior: BehaviorCapability,
    private readonly visualAnswers: VisualAnswersCapability,
    private readonly legalReferences: LegalReferencesCapability,
    private readonly customInstructions: CustomInstructionsCapability,
    private readonly askUser: AskUserCapability,
    private readonly codeExecution: CodeExecutionCapability,
    private readonly emailCalendar: EmailCalendarCapability,
    private readonly filesChartsMap: FilesChartsMapCapability,
    private readonly artifacts: ArtifactsCapability,
    private readonly interactiveArtifacts: InteractiveArtifactsCapability,
    private readonly slideDecks: SlideDecksCapability,
    private readonly skillUse: SkillUseCapability,
    private readonly skillManagement: SkillManagementCapability,
    private readonly routines: RoutinesCapability,
    private readonly anonymizationException: AnonymizationExceptionCapability,
    private readonly internet: InternetCapability,
    private readonly imageGeneration: ImageGenerationCapability,
    private readonly threadSources: ThreadSourcesCapability,
    private readonly knowledgeBases: KnowledgeBasesCapability,
    private readonly recordings: RecordingsCapability,
    private readonly oparl: OparlCapability,
    private readonly notificationContext: NotificationContextCapability,
    private readonly releaseNoteContext: ReleaseNoteContextCapability,
    private readonly recordingContext: RecordingContextCapability,
    private readonly onboarding: OnboardingCapability,
    private readonly featureGuide: FeatureGuideCapability,
    private readonly workspaceInstructions: WorkspaceInstructionsCapability,
    private readonly adoption: AdoptionCapability,
    private readonly memory: MemoryCapability,
    private readonly chatHistory: ChatHistoryCapability,
    private readonly mcpActivation: McpActivationCapability,
    private readonly remoteEnvironment: RemoteEnvironmentCapability,
    private readonly mcp: McpCapability,
  ) {}

  get capabilities(): readonly ProfileCapability[] {
    return SURFACE_REGISTRY.web.run.capabilities.flatMap((name) =>
      ON_DEMAND.has(name) ? onDemand(this[name]) : eager(this[name]),
    );
  }
}
