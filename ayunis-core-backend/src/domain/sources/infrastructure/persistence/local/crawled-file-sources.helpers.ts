import type { EntityManager } from 'typeorm';
import type { FileSource } from 'src/domain/sources/domain/sources/text-source.entity';
import { FileSourceDetailsRecord } from './schema/text-source-details.record';
import { TextSourceRecord } from './schema/source.record';

export async function insertCrawledFileSources(
  manager: EntityManager,
  files: FileSource[],
): Promise<void> {
  await manager.getRepository(TextSourceRecord).insert(
    files.map((file) => ({
      id: file.id,
      name: file.name,
      createdBy: file.createdBy,
      status: file.status,
      processingStartedAt: file.processingStartedAt,
      knowledgeBaseId: file.knowledgeBaseId,
      textType: file.textType,
      fileType: file.fileType,
      url: file.url,
      syncedLocationId: file.syncedLocationId,
    })),
  );
  await manager.getRepository(FileSourceDetailsRecord).insert(
    files.map((file) => ({
      id: file.id,
      fileType: file.fileType,
      source: { id: file.id },
      text: '',
    })),
  );
}
