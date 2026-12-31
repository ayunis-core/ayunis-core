import { Injectable } from '@nestjs/common';
import type { KnowledgeBase } from 'src/domain/knowledge-bases/domain/knowledge-base';
import type { Source } from 'src/domain/sources/domain/source.entity';
import {
  FileSource,
  TextSource,
  UrlSource,
} from 'src/domain/sources/domain/sources/text-source.entity';
import type { KnowledgeBaseResponseDto } from 'src/domain/knowledge-bases/presenters/http/dtos/knowledge-base-response.dto';
import type { KnowledgeBaseDocumentResponseDto } from 'src/domain/knowledge-bases/presenters/http/dtos/knowledge-base-document-response.dto';

@Injectable()
export class KnowledgeBaseDtoMapper {
  toDto(
    entity: KnowledgeBase,
    context: {
      isActive: boolean;
      documentCount: number;
    },
  ): KnowledgeBaseResponseDto {
    return {
      id: entity.id,
      ...this.toOwner(entity),
      name: entity.name,
      description: entity.description,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      isActive: context.isActive,
      documentCount: context.documentCount,
    };
  }

  private toOwner({
    owner,
  }: KnowledgeBase): Pick<
    KnowledgeBaseResponseDto,
    'ownerType' | 'workspaceId' | 'teamId'
  > {
    switch (owner.type) {
      case 'workspace':
        return { ownerType: 'workspace', workspaceId: owner.workspaceId };
      case 'team':
        return { ownerType: 'team', teamId: owner.teamId };
      case 'personal':
      case 'org':
        return { ownerType: owner.type };
    }
  }

  toDocumentDto(source: Source): KnowledgeBaseDocumentResponseDto {
    const dto: KnowledgeBaseDocumentResponseDto = {
      id: source.id,
      name: source.name,
      type: source.type,
      createdBy: source.createdBy,
      createdAt: source.createdAt.toISOString(),
      updatedAt: source.updatedAt.toISOString(),
      status: source.status,
    };

    if (source.processingError) {
      dto.processingError = source.processingError;
    }
    if (source.processingErrorCode) {
      dto.processingErrorCode = source.processingErrorCode;
    }

    if (source instanceof TextSource) {
      dto.textType = source.textType;
    }

    if (
      source instanceof UrlSource ||
      (source instanceof FileSource && source.url)
    ) {
      dto.url = source.url ?? undefined;
    }
    if (source instanceof FileSource && source.syncedLocationId) {
      dto.syncedLocationId = source.syncedLocationId;
    }

    return dto;
  }
}
