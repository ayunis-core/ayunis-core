import { Injectable } from '@nestjs/common';
import { escapeXml } from 'src/domain/runs/application/util/xml-escape.util';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import {
  PromptSlot,
  type CapabilityContribution,
  type RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

@Injectable()
export class WorkspaceInstructionsCapability implements RunCapability {
  readonly id = 'workspace_instructions';
  readonly description = "The instructions of this chat's project.";

  contribute(context: RunCapabilityContext): CapabilityContribution {
    const instruction = context.workspaceContext?.instruction;
    if (!instruction) return {};
    return {
      sections: [
        {
          slot: PromptSlot.RESOURCES,
          content: `<workspace_instructions>\nThese instructions apply to every chat in this workspace.\n\n${escapeXml(instruction)}\n</workspace_instructions>`,
        },
      ],
    };
  }
}
