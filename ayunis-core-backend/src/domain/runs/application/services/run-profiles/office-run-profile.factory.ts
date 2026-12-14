import { Inject, Injectable } from '@nestjs/common';
import { SURFACE_REGISTRY } from 'src/config/surface-registry';
import type { RunCapability } from 'src/domain/runs/application/models/run-capabilities/run-capability.model';
import {
  COMMON_OFFICE_RUN_CAPABILITIES,
  type CommonOfficeRunCapabilities,
} from './common-office-run-capabilities.provider';
import {
  OfficeRunProfile,
  type OfficeRunProfileSurface,
} from './office-run-profile.service';

type SurfaceCapabilityName<Surface extends OfficeRunProfileSurface> =
  (typeof SURFACE_REGISTRY)[Surface]['run']['capabilities'][number];

type SurfaceCapabilities<Surface extends OfficeRunProfileSurface> = Record<
  Exclude<SurfaceCapabilityName<Surface>, keyof CommonOfficeRunCapabilities>,
  RunCapability
>;

@Injectable()
export class OfficeRunProfileFactory {
  constructor(
    @Inject(COMMON_OFFICE_RUN_CAPABILITIES)
    private readonly commonCapabilities: CommonOfficeRunCapabilities,
  ) {}

  create<Surface extends OfficeRunProfileSurface>(
    surface: Surface,
    surfaceCapabilities: SurfaceCapabilities<Surface>,
  ): OfficeRunProfile {
    const available = new Map<string, RunCapability>(
      Object.entries({ ...this.commonCapabilities, ...surfaceCapabilities }),
    );
    const capabilities = SURFACE_REGISTRY[surface].run.capabilities.map(
      (name) => this.requireCapability(available, name, surface),
    );
    return new OfficeRunProfile(surface, capabilities);
  }

  private requireCapability(
    available: ReadonlyMap<string, RunCapability>,
    name: string,
    surface: OfficeRunProfileSurface,
  ): RunCapability {
    const capability = available.get(name);
    if (!capability) {
      throw new Error(`No ${surface} run capability provider for ${name}`);
    }
    return capability;
  }
}
