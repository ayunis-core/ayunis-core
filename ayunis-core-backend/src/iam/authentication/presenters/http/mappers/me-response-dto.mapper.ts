import { Injectable } from '@nestjs/common';
import { getTokenSurfaceScopes } from 'src/config/surface-registry';
import type { SurfaceScope } from 'src/config/surface-scope';
import { ActiveUser } from 'src/iam/authentication/domain/active-user.entity';
import { MeResponseDto } from 'src/iam/authentication/presenters/http/dtos/auth-response.dto';
import { GetFeatureTogglesQuery } from 'src/iam/feature-flags/application/use-cases/get-feature-toggles/get-feature-toggles.query';
import { GetFeatureTogglesUseCase } from 'src/iam/feature-flags/application/use-cases/get-feature-toggles/get-feature-toggles.use-case';

@Injectable()
export class MeResponseDtoMapper {
  constructor(
    private readonly getFeatureTogglesUseCase: GetFeatureTogglesUseCase,
  ) {}

  async toDto(user: ActiveUser): Promise<MeResponseDto> {
    return {
      id: user.id,
      orgId: user.orgId,
      email: user.email,
      role: user.role,
      systemRole: user.systemRole,
      name: user.name,
      scopes: await this.scopesOf(user),
    };
  }

  private async scopesOf(user: ActiveUser): Promise<readonly SurfaceScope[]> {
    if (!user.client) return [];
    const flags = await this.getFeatureTogglesUseCase.execute(
      new GetFeatureTogglesQuery(user.orgId),
    );
    return getTokenSurfaceScopes(user.client, flags);
  }
}
