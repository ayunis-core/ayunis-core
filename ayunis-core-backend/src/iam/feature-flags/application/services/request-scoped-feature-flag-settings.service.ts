import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { ContextService } from 'src/common/context/services/context.service';
import { FeatureFlagSettingsRepository } from 'src/iam/feature-flags/application/ports/feature-flag-settings.repository.port';
import type { FeatureFlagSettings } from 'src/iam/feature-flags/domain/feature-flag-settings';

type Loads = Map<UUID, Promise<FeatureFlagSettings>>;

/**
 * Reads an org's settings once per request or job and keeps them in its CLS
 * context, so the guard and the handler share one query while a change still
 * applies from the next request on, on every instance. Outside a context
 * every call reads them.
 */
@Injectable()
export class RequestScopedFeatureFlagSettingsService {
  private readonly contexts = new WeakMap<object, Loads>();

  constructor(
    private readonly contextService: ContextService,
    private readonly repository: FeatureFlagSettingsRepository,
  ) {}

  load(orgId: UUID): Promise<FeatureFlagSettings> {
    const loads = this.loadsOfContext();
    if (!loads) return this.repository.findForOrg(orgId);
    const pending = loads.get(orgId);
    if (pending) return pending;

    const load = this.repository.findForOrg(orgId).catch((error: unknown) => {
      loads.delete(orgId);
      throw error;
    });
    loads.set(orgId, load);
    return load;
  }

  private loadsOfContext(): Loads | null {
    if (!this.contextService.isActive()) return null;
    const store = this.contextService.get();
    const loads: Loads =
      this.contexts.get(store) ?? new Map<UUID, Promise<FeatureFlagSettings>>();
    this.contexts.set(store, loads);
    return loads;
  }
}
