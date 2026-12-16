import type { IntegrationWarning } from 'src/domain/runs/domain/run-integration-warning';
import type { Hook, Tool as RuntimeTool } from '@ayunis/agent-runtime';
import type { UUID } from 'crypto';
import type { LanguageModel } from 'src/domain/models/domain/models/language.model';
import type { Thread } from 'src/domain/threads/domain/thread.entity';
import type { Tool as BackendTool } from 'src/domain/tools/domain/tool.entity';
import type { ToolResultImages } from 'src/domain/runs/application/models/tool-result-images.model';
import type { RuntimeToolIntegrationRegistry } from 'src/domain/runs/application/services/agent-runtime/runtime-tool-integration.registry';

export interface PreparedTools {
  tools: RuntimeTool[];
  backendTools: BackendTool[];
  toolIntegrations: RuntimeToolIntegrationRegistry;
  awaitingClientResultToolNames: ReadonlySet<string>;
}

export interface PreparedRun extends PreparedTools {
  integrationWarnings?: readonly IntegrationWarning[];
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
  /** Set once the input is seeded; never stored with the thread. */
  toolResultImages?: ToolResultImages | null;
}
