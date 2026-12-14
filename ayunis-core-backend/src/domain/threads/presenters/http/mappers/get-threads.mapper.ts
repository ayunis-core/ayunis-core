import { Injectable } from '@nestjs/common';
import { toThreadOriginDto } from './thread-origin.mapper';
import { Thread } from 'src/domain/threads/domain/thread.entity';
import { GetThreadsResponseDtoItem } from 'src/domain/threads/presenters/http/dtos/get-threads-response-item.dto';
import { GetThreadsResponseDto } from 'src/domain/threads/presenters/http/dtos/get-threads-response.dto';
import { Paginated } from 'src/common/pagination/paginated.entity';

@Injectable()
export class GetThreadsDtoMapper {
  toDto(thread: Thread): GetThreadsResponseDtoItem {
    return {
      id: thread.id,
      title: thread.title,
      createdAt: thread.createdAt.toISOString(),
      updatedAt: thread.updatedAt.toISOString(),
      isAnonymous: thread.isAnonymous,
      mode: thread.mode,
      workspaceId: thread.workspaceId ?? null,
      origin: toThreadOriginDto(thread.origin),
    };
  }

  toDtoArray(threads: Thread[]): GetThreadsResponseDtoItem[] {
    return threads.map((thread) => this.toDto(thread));
  }

  toPaginatedDto(paginated: Paginated<Thread>): GetThreadsResponseDto {
    return {
      data: paginated.data.map((thread) => this.toDto(thread)),
      pagination: {
        limit: paginated.limit,
        offset: paginated.offset,
        total: paginated.total,
      },
    };
  }
}
