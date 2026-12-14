import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { UUID } from 'crypto';

import { IS_PUBLIC_KEY } from 'src/common/guards/public.guard';
import { getClientIp } from 'src/common/util/ip.util';
import { buildAccessDeniedAuditContext } from 'src/common/util/access-denied-audit.util';
import { isIpInCidrs } from 'src/iam/ip-allowlist/domain/cidr.util';
import { IpAllowlistRepository } from 'src/iam/ip-allowlist/application/ports/ip-allowlist.repository.port';
import { IpNotAllowedError } from 'src/iam/ip-allowlist/application/ip-allowlist.errors';
import { IpAllowlistCachePort } from 'src/iam/ip-allowlist/application/ports/ip-allowlist-cache.port';
import type { ActiveUser } from 'src/iam/authentication/domain/active-user.entity';

interface CacheEntry {
  cidrs: string[] | null;
  expiresAt: number;
}

const CACHE_TTL_MS = 60_000;

@Injectable()
export class IpAllowlistGuard
  extends IpAllowlistCachePort
  implements CanActivate
{
  private readonly logger = new Logger(IpAllowlistGuard.name);

  private readonly cache = new Map<UUID, CacheEntry>();

  constructor(
    private readonly reflector: Reflector,
    private readonly repository: IpAllowlistRepository,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const user = request.user as ActiveUser | undefined;

    if (!user) {
      return true;
    }

    return this.canActivateRequest(request, user);
  }

  async canActivateRequest(
    request: Request,
    user: ActiveUser,
  ): Promise<boolean> {
    const orgId = user.orgId;
    const cidrs = await this.getCidrs(orgId);

    if (!cidrs || cidrs.length === 0) {
      return true;
    }

    const clientIp = getClientIp(request);

    if (!clientIp) {
      this.logger.warn(
        buildAccessDeniedAuditContext(request, user),
        'Access denied: client IP could not be determined',
      );
      throw new IpNotAllowedError();
    }

    if (isIpInCidrs(clientIp, cidrs)) {
      return true;
    }

    this.logger.warn(
      buildAccessDeniedAuditContext(request, user),
      'Access denied: client IP not in allowlist',
    );
    throw new IpNotAllowedError();
  }

  invalidateCache(orgId: UUID): void {
    this.cache.delete(orgId);
  }

  private async getCidrs(orgId: UUID): Promise<string[] | null> {
    const now = Date.now();
    const cached = this.cache.get(orgId);

    if (cached && cached.expiresAt > now) {
      return cached.cidrs;
    }

    try {
      const entity = await this.repository.findByOrgId(orgId);
      const cidrs = entity?.cidrs ?? null;

      this.cache.set(orgId, { cidrs, expiresAt: now + CACHE_TTL_MS });

      return cidrs;
    } catch (error: unknown) {
      this.logger.warn(
        { err: error as Error, orgId },
        'Failed to fetch IP allowlist, failing open',
      );
      return null;
    }
  }
}
