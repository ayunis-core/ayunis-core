import { Controller, Get, Header, HttpStatus, Logger } from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { RateLimit } from 'src/common/decorators/rate-limit.decorator';
import { Roles } from 'src/iam/authorization/application/decorators/roles.decorator';
import { ExportOrgMembersUseCase } from 'src/iam/users/application/use-cases/export-org-members/export-org-members.use-case';
import { UserRole } from 'src/common/context/role.object';

@ApiTags('Users')
@Controller('users')
export class AdminUserExportsController {
  private readonly logger = new Logger(AdminUserExportsController.name);

  constructor(
    private readonly exportOrgMembersUseCase: ExportOrgMembersUseCase,
  ) {}

  @Get('export.csv')
  @Roles(UserRole.ADMIN)
  @RateLimit({ limit: 10, windowMs: 15 * 60 * 1000, keyBy: 'user' })
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiOperation({
    summary: 'Export members and open invitations as CSV',
    description:
      "Every member and every invitation that hasn't been accepted of the admin's organization, one row per email address, with name, email, role, teams and status. Semicolon-delimited.",
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The CSV file',
    content: {
      'text/csv': { schema: { type: 'string', format: 'binary' } },
    },
  })
  @ApiForbiddenResponse({ description: 'The caller is not an org admin' })
  @ApiTooManyRequestsResponse({
    description: 'The administrator has exceeded ten exports per 15 minutes',
  })
  async exportOrgMembers(): Promise<string> {
    this.logger.log('exportOrgMembers');
    return this.exportOrgMembersUseCase.execute();
  }
}
