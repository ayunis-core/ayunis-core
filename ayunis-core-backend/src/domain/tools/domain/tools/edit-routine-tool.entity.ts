import type { JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { CONFIRMED_IN_CARD } from 'src/domain/tools/domain/tools/confirmed-in-card';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { RoutineInternetAccess } from 'src/domain/routines/domain/routine-internet-access';
import {
  assertValidRoutineInternetParams,
  routineAllowedDomainsParameter,
  routineInternetAccessParameter,
} from './routine-internet-params';
import {
  assertValidRoutineScheduleParams,
  routineScheduleParameter,
  type RoutineScheduleParams,
} from './routine-schedule-params';

function buildParameters(routineSummaries: Map<string, string>): JSONSchema {
  const routineIdProperty: Record<string, unknown> = {
    type: 'string' as const,
    description: `The ID of the routine to edit. The user's routines: ${[
      ...routineSummaries,
    ]
      .map(([id, summary]) => `${id} = ${summary}`)
      .join('; ')}`,
  };
  if (routineSummaries.size > 0) {
    routineIdProperty.enum = [...routineSummaries.keys()];
  }

  return {
    type: 'object' as const,
    properties: {
      routine_id: routineIdProperty,
      name: {
        type: 'string' as const,
        description:
          'The updated name of the routine. Pass an empty string if unchanged.',
      },
      prompt: {
        type: 'string' as const,
        description:
          'The updated task the routine carries out on every run, as self-contained instructions. Pass an empty string if unchanged.',
      },
      schedule: {
        ...routineScheduleParameter,
        description: `${routineScheduleParameter.description} Replaces the whole schedule, so give all of it; omit it if unchanged.`,
      },
      internet_access: {
        ...routineInternetAccessParameter,
        description: `${routineInternetAccessParameter.description} Omit it if unchanged.`,
      },
      allowed_domains: {
        ...routineAllowedDomainsParameter,
        description: `${routineAllowedDomainsParameter.description} Replaces the routine's list; omit it if unchanged.`,
      },
      change_summary: {
        type: 'string' as const,
        description:
          'A brief summary of what was changed and why, shown to the user for review',
      },
    },
    required: ['routine_id', 'name', 'prompt', 'change_summary'],
    additionalProperties: false,
  } as const satisfies JSONSchema;
}

interface EditRoutineToolParameters {
  routine_id: string;
  name: string;
  prompt: string;
  schedule?: RoutineScheduleParams;
  internet_access?: RoutineInternetAccess;
  allowed_domains?: string[];
  change_summary: string;
}

export class EditRoutineTool extends Tool {
  /** @param routineSummaries Routine ID → a one-line summary for the model. */
  constructor(routineSummaries = new Map<string, string>()) {
    super({
      name: ToolType.EDIT_ROUTINE,
      description:
        "Display a routine edit widget. Use this when the user asks you to change one of their routines, such as its task, its schedule or its internet access, or when a routine's results show that its task should be adjusted. Provide the routine_id and the updated fields. For text fields that are not changing, pass an empty string. Include a brief change_summary describing what was modified. The user reviews and confirms the update." +
        ` ${CONFIRMED_IN_CARD}`,
      parameters: buildParameters(routineSummaries),
      type: ToolType.EDIT_ROUTINE,
    });
  }

  /**
   * Without `allowed_domains` the routine keeps its stored list, which only
   * the save can check against an `allowlist` mode.
   */
  validateParams(params: Record<string, unknown>): EditRoutineToolParameters {
    const validated = validateToolParams<EditRoutineToolParameters>(
      this.parameters,
      params,
    );
    if (validated.schedule) {
      assertValidRoutineScheduleParams(validated.schedule);
    }
    if (validated.allowed_domains) {
      assertValidRoutineInternetParams(
        validated.internet_access ?? RoutineInternetAccess.OFF,
        validated.allowed_domains,
      );
    }
    return validated;
  }

  get returnsPii(): boolean {
    return false;
  }
}
