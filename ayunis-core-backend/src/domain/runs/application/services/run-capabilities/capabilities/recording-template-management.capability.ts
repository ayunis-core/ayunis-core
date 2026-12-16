import { Injectable } from '@nestjs/common';
import { FindManageableRecordingTemplatesUseCase } from 'src/domain/recording-templates/application/use-cases/find-manageable-recording-templates/find-manageable-recording-templates.use-case';
import { OrgRecordingTemplate } from 'src/domain/recording-templates/domain/org-recording-template.entity';
import { PersonalRecordingTemplate } from 'src/domain/recording-templates/domain/personal-recording-template.entity';
import type { RecordingTemplate } from 'src/domain/recording-templates/domain/recording-template';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import { assembleTools } from 'src/domain/runs/application/util/run-capabilities/assemble-tools.util';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import type {
  CapabilityContribution,
  RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

/**
 * The create/edit minutes template cards, offered only to users the template
 * endpoints would let save them. `edit_recording_template` lists the
 * templates the user may change with their current instructions. The tools
 * load on demand, so the instructions are in the prompt only once the user
 * works on templates.
 */
@Injectable()
export class RecordingTemplateManagementCapability implements RunCapability {
  readonly id = 'recording_template_management';
  readonly description =
    'Create and edit minutes templates: the instructions meeting minutes are written from (sections, tone, length). Load it when the user wants their meeting minutes written a certain way, or wants a template created or changed (Vorlage, Protokollvorlage, Protokoll anpassen).';

  constructor(
    private readonly assembleToolUseCase: AssembleToolUseCase,
    private readonly findManageableRecordingTemplatesUseCase: FindManageableRecordingTemplatesUseCase,
  ) {}

  async contribute(
    context: RunCapabilityContext,
  ): Promise<CapabilityContribution> {
    if (!context.model.canUseTools) return {};
    const templates =
      await this.findManageableRecordingTemplatesUseCase.execute();
    if (!templates) return {};
    const tools = await assembleTools(this.assembleToolUseCase, [
      ToolType.CREATE_RECORDING_TEMPLATE,
    ]);
    if (templates.length > 0) {
      const summaries = new Map(templates.map((t) => [t.id, summarize(t)]));
      tools.push(
        ...(await assembleTools(
          this.assembleToolUseCase,
          [ToolType.EDIT_RECORDING_TEMPLATE],
          summaries,
        )),
      );
    }
    return { tools };
  }
}

/** With the current instructions, which the model needs to change them. */
function summarize(template: RecordingTemplate): string {
  return `${JSON.stringify(template.name)} (${ownerOf(template)}), current instructions: ${JSON.stringify(template.instructions)}`;
}

function ownerOf(template: RecordingTemplate): string {
  if (template instanceof PersonalRecordingTemplate) return 'personal';
  if (template instanceof OrgRecordingTemplate) return 'organisation';
  return 'team';
}
