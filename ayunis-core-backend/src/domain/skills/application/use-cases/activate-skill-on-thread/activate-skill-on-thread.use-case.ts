import type { Skill } from 'src/domain/skills/domain/skill';
import { Injectable, Logger } from '@nestjs/common';
import { FindActivatableSkillUseCase } from 'src/domain/skills/application/use-cases/find-activatable-skill/find-activatable-skill.use-case';
import { AddSourceToThreadUseCase } from 'src/domain/threads/application/use-cases/add-source-to-thread/add-source-to-thread.use-case';
import { AddSourceCommand } from 'src/domain/threads/application/use-cases/add-source-to-thread/add-source.command';
import { AddMcpIntegrationToThreadUseCase } from 'src/domain/threads/application/use-cases/add-mcp-integration-to-thread/add-mcp-integration-to-thread.use-case';
import { AddMcpIntegrationToThreadCommand } from 'src/domain/threads/application/use-cases/add-mcp-integration-to-thread/add-mcp-integration-to-thread.command';
import { AddKnowledgeBaseToThreadUseCase } from 'src/domain/threads/application/use-cases/add-knowledge-base-to-thread/add-knowledge-base-to-thread.use-case';
import { AddKnowledgeBaseToThreadCommand } from 'src/domain/threads/application/use-cases/add-knowledge-base-to-thread/add-knowledge-base-to-thread.command';
import { GetSourcesByIdsUseCase } from 'src/domain/sources/application/use-cases/get-sources-by-ids/get-sources-by-ids.use-case';
import { GetSourcesByIdsQuery } from 'src/domain/sources/application/use-cases/get-sources-by-ids/get-sources-by-ids.query';
import { SourceAlreadyAssignedError } from 'src/domain/threads/application/threads.errors';
import { KnowledgeBaseNotFoundError } from 'src/domain/knowledge-bases/application/knowledge-bases.errors';
import { McpIntegrationNotFoundError } from 'src/domain/mcp/application/mcp.errors';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import type { Thread } from 'src/domain/threads/domain/thread.entity';

import type { UUID } from 'crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContextService } from 'src/common/context/services/context.service';
import { SkillUsedEvent } from 'src/domain/skills/application/events/skill-used.event';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedSkillError } from 'src/domain/skills/application/skills.errors';
import { SkillEnvironmentService } from 'src/domain/skills/application/services/skill-environment.service';
import { renderSkillEnvironmentNote } from 'src/domain/skills/application/util/skill-environment-note.util';
import type { ActivateSkillOnThreadCommand } from './activate-skill-on-thread.command';
import type { ActivateSkillOnThreadResult } from './activate-skill-on-thread.result';

@Injectable()
export class ActivateSkillOnThreadUseCase {
  private readonly logger = new Logger(ActivateSkillOnThreadUseCase.name);

  constructor(
    private readonly findActivatableSkill: FindActivatableSkillUseCase,
    private readonly addSourceToThreadUseCase: AddSourceToThreadUseCase,
    private readonly addMcpIntegrationToThreadUseCase: AddMcpIntegrationToThreadUseCase,
    private readonly addKnowledgeBaseToThreadUseCase: AddKnowledgeBaseToThreadUseCase,
    private readonly getSourcesByIdsUseCase: GetSourcesByIdsUseCase,
    private readonly eventEmitter: EventEmitter2,
    private readonly contextService: ContextService,
    private readonly skillEnvironment: SkillEnvironmentService,
  ) {}

  /**
   * Activates a skill on a thread by copying its sources, MCP integrations,
   * and knowledge bases, then returns the skill's instructions for inclusion
   * in the user message. When the skill works with a remote environment the
   * chat doesn't use, the instructions end with a note that leads the model
   * to request it, or says why it can't.
   */
  @HandleUnexpectedErrors(UnexpectedSkillError)
  async execute(
    command: ActivateSkillOnThreadCommand,
  ): Promise<ActivateSkillOnThreadResult> {
    const { skillId, thread } = command;
    this.logger.log(
      {
        skillId,
        threadId: thread.id,
      },
      'Activating skill on thread',
    );

    const skill = await this.findActivatableSkill.execute({ skillId, thread });

    await this.copySourcesToThread(skill, thread);
    await this.copyMcpIntegrationsToThread(skill, thread);
    await this.copyKnowledgeBasesToThread(skill, thread);
    this.emitSkillUsed(skill, thread.userId);

    return {
      instructions: await this.instructionsFor(skill, thread),
      skillName: skill.name,
    };
  }

  private async instructionsFor(skill: Skill, thread: Thread): Promise<string> {
    const requirement = await this.skillEnvironment.requirementOnActivation(
      skill,
      thread,
    );
    if (!requirement) return skill.instructions;
    return `${skill.instructions}\n\n${renderSkillEnvironmentNote(requirement)}`;
  }

  private emitSkillUsed(skill: Skill, userId: UUID): void {
    const orgId = this.contextService.get('orgId');
    if (!orgId) return;

    this.eventEmitter
      .emitAsync(
        SkillUsedEvent.EVENT_NAME,
        new SkillUsedEvent(userId, orgId, skill.id, skill.name),
      )
      .catch((error: unknown) => {
        this.logger.error(
          {
            err: error as Error,
            skillId: skill.id,
          },
          'Failed to emit SkillUsedEvent',
        );
      });
  }

  /**
   * Copies the skill's sources to the thread (skips non-ready sources). One
   * being re-indexed is ready to read and searchable again shortly.
   */
  private async copySourcesToThread(
    skill: Skill,
    thread: Thread,
  ): Promise<void> {
    const allSources = await this.getSourcesByIdsUseCase.execute(
      new GetSourcesByIdsQuery(skill.sourceIds),
    );
    const sources = allSources.filter((source) => {
      if (
        source.status !== SourceStatus.READY &&
        source.status !== SourceStatus.REINDEXING
      ) {
        this.logger.warn(
          {
            sourceId: source.id,
            status: source.status,
            threadId: thread.id,
          },
          'Skipping non-ready source',
        );
        return false;
      }
      return true;
    });
    for (const source of sources) {
      try {
        await this.addSourceToThreadUseCase.execute(
          new AddSourceCommand(thread, source, skill.id),
        );
      } catch (error) {
        if (error instanceof SourceAlreadyAssignedError) {
          this.logger.log(
            {
              sourceId: source.id,
              threadId: thread.id,
            },
            'Source already assigned to thread, skipping',
          );
          continue;
        }
        throw error;
      }
    }
  }

  /**
   * Copies the skill's MCP integrations to the thread one by one, so a stale
   * ref is skipped without dropping the others.
   */
  private async copyMcpIntegrationsToThread(
    skill: Skill,
    thread: Thread,
  ): Promise<void> {
    for (const mcpIntegrationId of skill.mcpIntegrationIds) {
      try {
        await this.addMcpIntegrationToThreadUseCase.execute(
          new AddMcpIntegrationToThreadCommand(thread.id, [mcpIntegrationId]),
        );
      } catch (error) {
        if (error instanceof McpIntegrationNotFoundError) {
          this.logger.warn(
            {
              mcpIntegrationId,
              threadId: thread.id,
            },
            'MCP integration not found, skipping (stale reference)',
          );
          continue;
        }
        throw error;
      }
    }
  }

  /** Copies the skill's knowledge bases to the thread (skips stale refs). */
  private async copyKnowledgeBasesToThread(
    skill: Skill,
    thread: Thread,
  ): Promise<void> {
    for (const knowledgeBaseId of skill.knowledgeBaseIds) {
      try {
        await this.addKnowledgeBaseToThreadUseCase.execute(
          new AddKnowledgeBaseToThreadCommand(
            thread.id,
            knowledgeBaseId,
            skill.id,
          ),
        );
      } catch (error) {
        if (error instanceof KnowledgeBaseNotFoundError) {
          this.logger.warn(
            {
              knowledgeBaseId,
              threadId: thread.id,
            },
            'Knowledge base not found, skipping (stale reference)',
          );
          continue;
        }
        throw error;
      }
    }
  }
}
