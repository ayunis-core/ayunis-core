import { Injectable } from '@nestjs/common';
import { UserUsageItem } from 'src/domain/usage/domain/user-usage-item.entity';
import type { UserUsageResult } from 'src/domain/usage/application/models/user-usage-result.model';
import {
  UserUsageResponseDto,
  UserUsageDto,
} from 'src/domain/usage/presenters/http/dtos/user-usage-response.dto';

@Injectable()
export class UserUsageResponseDtoMapper {
  toDto(result: UserUsageResult): UserUsageResponseDto {
    return {
      data: result.users.data.map((user) => this.toUserDto(user)),
      pagination: {
        limit: result.users.limit,
        offset: result.users.offset,
        total: result.users.total,
      },
      totalCredits: result.totalCredits,
    };
  }

  private toUserDto(user: UserUsageItem): UserUsageDto {
    return {
      userId: user.userId,
      userName: user.userName,
      userEmail: user.userEmail,
      credits: user.credits,
      requests: user.requests,
      lastActivity: user.lastActivity,
      isActive: user.isActive,
    };
  }
}
