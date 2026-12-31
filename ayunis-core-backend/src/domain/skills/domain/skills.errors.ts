import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum SkillErrorCode {
  SKILL_NOT_FOUND = 'SKILL_NOT_FOUND',
  SKILL_INVALID_INPUT = 'SKILL_INVALID_INPUT',
  SKILL_OWNER_CHANGE_NOT_ALLOWED = 'SKILL_OWNER_CHANGE_NOT_ALLOWED',
  DUPLICATE_SKILL_NAME = 'DUPLICATE_SKILL_NAME',
  SOURCE_ALREADY_ASSIGNED = 'SOURCE_ALREADY_ASSIGNED',
  SOURCE_LIMIT_EXCEEDED = 'SOURCE_LIMIT_EXCEEDED',
  MCP_INTEGRATION_NOT_FOUND = 'MCP_INTEGRATION_NOT_FOUND',
  MCP_INTEGRATION_ALREADY_ASSIGNED = 'MCP_INTEGRATION_ALREADY_ASSIGNED',
  MCP_INTEGRATION_DISABLED = 'MCP_INTEGRATION_DISABLED',
  MCP_INTEGRATION_WRONG_ORGANIZATION = 'MCP_INTEGRATION_WRONG_ORGANIZATION',
  MCP_INTEGRATION_NOT_ASSIGNED = 'MCP_INTEGRATION_NOT_ASSIGNED',
  KNOWLEDGE_BASE_NOT_FOUND = 'KNOWLEDGE_BASE_NOT_FOUND',
  KNOWLEDGE_BASE_ALREADY_ASSIGNED = 'KNOWLEDGE_BASE_ALREADY_ASSIGNED',
  KNOWLEDGE_BASE_NOT_ASSIGNED = 'KNOWLEDGE_BASE_NOT_ASSIGNED',
  SKILL_ENVIRONMENT_NOT_ACCESSIBLE = 'SKILL_ENVIRONMENT_NOT_ACCESSIBLE',
  MISSING_FILE = 'MISSING_FILE',
  UNSUPPORTED_FILE_TYPE = 'UNSUPPORTED_FILE_TYPE',
  MARKETPLACE_INSTALL_FAILED = 'MARKETPLACE_INSTALL_FAILED',
  SKILL_NOT_ACTIVE = 'SKILL_NOT_ACTIVE',
  SKILL_NAME_RESOLUTION_FAILED = 'SKILL_NAME_RESOLUTION_FAILED',
  SKILL_TEXT_IMPROVEMENT_FAILED = 'SKILL_TEXT_IMPROVEMENT_FAILED',
  SKILL_TEXT_IMPROVEMENT_UNAVAILABLE = 'SKILL_TEXT_IMPROVEMENT_UNAVAILABLE',
  UNEXPECTED_SKILL_ERROR = 'UNEXPECTED_SKILL_ERROR',
}

export abstract class SkillError extends ApplicationError {
  constructor(
    message: string,
    code: SkillErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class SkillNotActiveError extends SkillError {
  constructor(skillId: string, metadata?: ErrorMetadata) {
    super(
      `Skill with ID ${skillId} is not active and cannot be pinned`,
      SkillErrorCode.SKILL_NOT_ACTIVE,
      400,
      metadata,
    );
  }
}

export class SkillSourceAlreadyAssignedError extends SkillError {
  constructor(sourceId: string, metadata?: ErrorMetadata) {
    super(
      `Source with ID ${sourceId} is already assigned to this skill`,
      SkillErrorCode.SOURCE_ALREADY_ASSIGNED,
      409,
      metadata,
    );
  }
}

export class SkillSourceLimitExceededError extends SkillError {
  constructor(limit: number, metadata?: ErrorMetadata) {
    super(
      `Cannot add more than ${limit} sources to a skill`,
      SkillErrorCode.SOURCE_LIMIT_EXCEEDED,
      409,
      { limit, ...metadata },
    );
  }
}

export class SkillMcpIntegrationAlreadyAssignedError extends SkillError {
  constructor(integrationId: string, metadata?: ErrorMetadata) {
    super(
      `MCP integration with ID ${integrationId} is already assigned to this skill`,
      SkillErrorCode.MCP_INTEGRATION_ALREADY_ASSIGNED,
      409,
      metadata,
    );
  }
}

export class SkillMcpIntegrationNotAssignedError extends SkillError {
  constructor(integrationId: string, metadata?: ErrorMetadata) {
    super(
      `MCP integration with ID ${integrationId} is not assigned to this skill`,
      SkillErrorCode.MCP_INTEGRATION_NOT_ASSIGNED,
      404,
      metadata,
    );
  }
}

export class SkillKnowledgeBaseAlreadyAssignedError extends SkillError {
  constructor(knowledgeBaseId: string, metadata?: ErrorMetadata) {
    super(
      `Knowledge base with ID ${knowledgeBaseId} is already assigned to this skill`,
      SkillErrorCode.KNOWLEDGE_BASE_ALREADY_ASSIGNED,
      409,
      metadata,
    );
  }
}

export class SkillKnowledgeBaseNotAssignedError extends SkillError {
  constructor(knowledgeBaseId: string, metadata?: ErrorMetadata) {
    super(
      `Knowledge base with ID ${knowledgeBaseId} is not assigned to this skill`,
      SkillErrorCode.KNOWLEDGE_BASE_NOT_ASSIGNED,
      404,
      metadata,
    );
  }
}

export class DuplicateSkillNameError extends SkillError {
  constructor(name: string, metadata?: ErrorMetadata) {
    super(
      `A skill with the name "${name}" already exists`,
      SkillErrorCode.DUPLICATE_SKILL_NAME,
      409,
      metadata,
    );
  }
}
