import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { AssembleToolUseCase } from 'src/domain/tools/application/use-cases/assemble-tool/assemble-tool.use-case';
import { SendNotificationOrigin } from 'src/domain/tools/domain/tools/send-notification-tool.entity';
import {
  ThreadOriginKind,
  type ThreadOrigin,
} from 'src/domain/threads/domain/thread-origin';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';
import { assembleTools } from 'src/domain/runs/application/util/run-capabilities/assemble-tools.util';
import { routineOf } from 'src/domain/runs/application/util/run-capabilities/routine-of.util';
import type { RunCapabilityContext } from 'src/domain/runs/application/models/run-capabilities/run-capability-context.model';
import type {
  CapabilityContribution,
  RunCapability,
} from 'src/domain/runs/application/models/run-capabilities/run-capability.model';

/** `send_notification`, a routine run's way to reach its owner's inbox. */
@Injectable()
export class NotificationsCapability implements RunCapability {
  readonly id = 'notifications';
  readonly description = "Send a notification to the routine owner's inbox.";

  constructor(private readonly assembleToolUseCase: AssembleToolUseCase) {}

  async contribute(
    context: RunCapabilityContext,
  ): Promise<CapabilityContribution> {
    routineOf(context);
    const tools = await assembleTools(
      this.assembleToolUseCase,
      [ToolType.SEND_NOTIFICATION],
      new SendNotificationOrigin(routineIdOf(context.thread.origin)),
    );
    return { tools };
  }
}

function routineIdOf(origin: ThreadOrigin): UUID | null {
  return origin.kind === ThreadOriginKind.ROUTINE ? origin.routineId : null;
}
