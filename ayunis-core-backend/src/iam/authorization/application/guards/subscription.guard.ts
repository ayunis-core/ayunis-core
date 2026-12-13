import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import type { UUID } from 'crypto';
import { ActiveUser } from 'src/iam/authentication/domain/active-user.entity';
import type { ApiKeyPrincipal } from 'src/iam/authentication/application/strategies/api-key.strategy';
import { HasActiveSubscriptionUseCase } from 'src/iam/subscriptions/application/use-cases/has-active-subscription/has-active-subscription.use-case';
import { HasActiveSubscriptionQuery } from 'src/iam/subscriptions/application/use-cases/has-active-subscription/has-active-subscription.query';
import { GetTrialStandingUseCase } from 'src/iam/trials/application/use-cases/get-trial-standing/get-trial-standing.use-case';
import { GetTrialStandingQuery } from 'src/iam/trials/application/use-cases/get-trial-standing/get-trial-standing.query';
import { ApplicationError } from 'src/common/errors/base.error';
import { SubscriptionRequiredError } from 'src/iam/authorization/application/authorization.errors';
import { IS_PUBLIC_KEY } from 'src/common/guards/public.guard';
import {
  REQUIRE_SUBSCRIPTION_KEY,
  RequireSubscriptionOptions,
} from 'src/iam/authorization/application/decorators/subscription.decorator';

interface RequestWithPrincipal extends Request {
  user: ActiveUser | ApiKeyPrincipal;
}

interface GuardPrincipal {
  orgId: UUID;
  userId?: UUID;
  apiKeyId?: UUID;
}

@Injectable()
export class SubscriptionGuard implements CanActivate {
  private readonly logger = new Logger(SubscriptionGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly hasActiveSubscriptionUseCase: HasActiveSubscriptionUseCase,
    private readonly getTrialStandingUseCase: GetTrialStandingUseCase,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const options = this.reflector.getAllAndOverride<
      RequireSubscriptionOptions | undefined
    >(REQUIRE_SUBSCRIPTION_KEY, [context.getHandler(), context.getClass()]);

    if (!options) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithPrincipal>();

    const principal = this.resolvePrincipal(request);
    if (!principal) {
      // On @Public() routes the global JwtAuthGuard skips, so the global
      // SubscriptionGuard binding runs before any controller-level auth (e.g.
      // AuthGuard('api-key')) populates `request.user`. Defer in that case —
      // the controller is expected to bind SubscriptionGuard locally AFTER
      // its auth guard so this re-runs with a principal in place.
      const isPublic = this.reflector.getAllAndOverride<boolean>(
        IS_PUBLIC_KEY,
        [context.getHandler(), context.getClass()],
      );
      if (isPublic) {
        return true;
      }
      this.logger.warn(
        'No principal found on request when checking subscription',
      );
      return false;
    }

    this.logger.debug(
      {
        orgId: principal.orgId,
        userId: principal.userId,
        apiKeyId: principal.apiKeyId,
        requiredType: options.type,
      },
      'Checking subscription for organization',
    );

    return this.evaluateSubscriptionAccess(principal, options);
  }

  private async evaluateSubscriptionAccess(
    principal: GuardPrincipal,
    options: RequireSubscriptionOptions,
  ): Promise<boolean> {
    try {
      const { hasActiveSubscription } =
        await this.hasActiveSubscriptionUseCase.execute(
          new HasActiveSubscriptionQuery(principal.orgId, options.type),
        );

      if (hasActiveSubscription) {
        this.logger.debug(
          {
            orgId: principal.orgId,
            requiredType: options.type,
          },
          'Access granted: active subscription found',
        );

        return true;
      }

      const grantedByTrial = await this.evaluateTrialAccess(principal);
      if (grantedByTrial) {
        return true;
      }

      throw new SubscriptionRequiredError(options.type);
    } catch (error) {
      // Denials (SubscriptionRequiredError) and other domain errors are normal
      // outcomes: let them surface so ApplicationErrorFilter renders a coded
      // 403. Only truly unexpected failures fall through to the error log.
      if (error instanceof ApplicationError) {
        throw error;
      }

      this.logger.error(
        {
          err: error as Error,
          orgId: principal.orgId,
        },
        'Error checking subscription/trial',
      );

      return false;
    }
  }

  private async evaluateTrialAccess(
    principal: GuardPrincipal,
  ): Promise<boolean> {
    this.logger.debug(
      {
        orgId: principal.orgId,
      },
      'No matching subscription, checking trial credits',
    );

    const standing = await this.getTrialStandingUseCase.execute(
      new GetTrialStandingQuery(principal.orgId),
    );

    if (!standing) {
      this.logger.warn(
        {
          orgId: principal.orgId,
        },
        'Access denied: no trial found',
      );

      return false;
    }

    const trialCredits = {
      orgId: principal.orgId,
      creditAllowance: standing.trial.creditAllowance,
      creditsUsed: standing.creditsUsed,
      creditsRemaining: standing.creditsRemaining,
      endedBySubscription: standing.endedBySubscription,
    };

    if (!standing.exhausted) {
      this.logger.debug(
        trialCredits,
        'Access granted: trial has credits remaining',
      );

      return true;
    }

    this.logger.warn(trialCredits, 'Access denied: trial exhausted');

    return false;
  }

  private resolvePrincipal(
    request: RequestWithPrincipal,
  ): GuardPrincipal | null {
    const user = request.user as unknown;
    if (!user || typeof user !== 'object') {
      return null;
    }
    if ('apiKeyId' in user) {
      const apiKeyPrincipal = user as ApiKeyPrincipal;
      return {
        orgId: apiKeyPrincipal.orgId,
        apiKeyId: apiKeyPrincipal.apiKeyId,
      };
    }
    if ('orgId' in user && 'id' in user) {
      const activeUser = user as ActiveUser;
      return {
        orgId: activeUser.orgId,
        userId: activeUser.id,
      };
    }
    return null;
  }
}
