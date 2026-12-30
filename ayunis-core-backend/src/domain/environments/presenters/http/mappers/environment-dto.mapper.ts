import type { EnvironmentManifestSnapshot } from 'src/domain/environments/domain/environment.entity';
import type { EnvironmentWithSetupToken } from 'src/domain/environments/application/models/environment-with-setup-token.model';
import type { EnvironmentWithStatus } from 'src/domain/environments/application/models/environment-with-status.model';
import type { AccessibleEnvironmentResponseDto } from 'src/domain/environments/presenters/http/dtos/accessible-environment-response.dto';
import type {
  EnvironmentResponseDto,
  EnvironmentWithSetupTokenResponseDto,
} from 'src/domain/environments/presenters/http/dtos/environment-response.dto';
import {
  EnvironmentFileAccess,
  EnvironmentInvalidItemKind,
  type EnvironmentManifestDto,
} from 'src/domain/environments/presenters/http/dtos/environment-manifest.dto';

export function toEnvironmentResponseDto(
  { environment, online }: EnvironmentWithStatus,
  now: Date = new Date(),
): EnvironmentResponseDto {
  return {
    id: environment.id,
    name: environment.name,
    description: environment.description,
    descriptionFromInstructions: environment.descriptionFromInstructions(),
    instructions: environment.instructions,
    assignments: {
      organization: environment.assignments.organization,
      teamIds: [...environment.assignments.teamIds],
    },
    confirmations: {
      fileChanges: environment.confirmations.fileChanges,
      commands: environment.confirmations.commands,
      pluginTools: [...environment.confirmations.pluginTools],
    },
    setupTokenStatus: environment.setupTokenStatus(now),
    setupTokenExpiresAt: environment.setupTokenExpiresAt?.toISOString() ?? null,
    lastSeenAt: environment.lastSeenAt?.toISOString() ?? null,
    online,
    hasCredential: environment.hasCredential,
    manifest: environment.manifest
      ? toEnvironmentManifestDto(environment.manifest)
      : null,
    createdAt: environment.createdAt.toISOString(),
    updatedAt: environment.updatedAt.toISOString(),
  };
}

export function toAccessibleEnvironmentResponseDto({
  environment,
  online,
}: EnvironmentWithStatus): AccessibleEnvironmentResponseDto {
  return {
    id: environment.id,
    name: environment.name,
    online,
    offers: environment.offers(),
  };
}

export function toEnvironmentWithSetupTokenResponseDto({
  setupToken,
  ...status
}: EnvironmentWithSetupToken): EnvironmentWithSetupTokenResponseDto {
  return { environment: toEnvironmentResponseDto(status), setupToken };
}

function toEnvironmentManifestDto(
  manifest: EnvironmentManifestSnapshot,
): EnvironmentManifestDto {
  return {
    capabilities: {
      files:
        manifest.capabilities.files === 'read-write'
          ? EnvironmentFileAccess.READ_WRITE
          : EnvironmentFileAccess.READ_ONLY,
      shell: manifest.capabilities.shell,
    },
    tools: manifest.tools.map(({ name, title, description }) => ({
      name,
      title,
      description,
    })),
    instructions: manifest.instructions,
    skills: manifest.skills.map(({ name, description }) => ({
      name,
      description,
    })),
    invalidItems: manifest.invalidItems.map(({ kind, name, path, reason }) => ({
      kind:
        kind === 'plugin'
          ? EnvironmentInvalidItemKind.PLUGIN
          : EnvironmentInvalidItemKind.SKILL,
      name,
      path,
      reason,
    })),
    warnings: (manifest.warnings ?? []).map(({ name, path, message }) => ({
      name,
      path,
      message,
    })),
  };
}
