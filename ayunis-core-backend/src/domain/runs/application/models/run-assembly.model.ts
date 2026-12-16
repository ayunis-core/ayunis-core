import type { IntegrationWarning } from 'src/domain/runs/domain/run-integration-warning';
import type { RunFairUseNotice } from 'src/domain/runs/domain/run-fair-use-notice';
import type { Hook, Tool as RuntimeTool } from '@ayunis/agent-runtime';
import type { UUID } from 'crypto';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import type { Tool as BackendTool } from 'src/domain/tools/domain/tool.entity';
import type { RuntimeToolIntegrationRegistry } from 'src/domain/runs/application/services/agent-runtime/runtime-tool-integration.registry';

export interface PreparedTools {
  tools: RuntimeTool[];
  backendTools: BackendTool[];
  toolIntegrations: RuntimeToolIntegrationRegistry;
  awaitingClientResultToolNames: ReadonlySet<string>;
}

export interface PreparedRun extends PreparedTools {
  integrationWarnings?: readonly IntegrationWarning[];
  fairUseNotice?: RunFairUseNotice;
  thread: Thread;
  model: LanguageModel;
  orgId: UUID;
  userId: UUID;
  isAnonymous: boolean;
  instructions: string;
  maxIterations: number;
  /** Contributed by the run profile's capabilities. */
  profileHooks: Hook[];
  skillInstructions?: string;
}
