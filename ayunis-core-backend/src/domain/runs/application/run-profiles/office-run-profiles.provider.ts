import type { FactoryProvider } from '@nestjs/common';
import { OutlookAddInCapability } from 'src/domain/runs/application/run-capabilities/capabilities/outlook-add-in.capability';
import { OfficeRunProfileFactory } from './office-run-profile.factory';
import type { OfficeRunProfile } from './office-run-profile';

export const OFFICE_RUN_PROFILES = Symbol('ayunis:office-run-profiles');

export const officeRunProfilesProvider: FactoryProvider<
  readonly OfficeRunProfile[]
> = {
  provide: OFFICE_RUN_PROFILES,
  inject: [OfficeRunProfileFactory, OutlookAddInCapability],
  useFactory: (
    factory: OfficeRunProfileFactory,
    outlookAddIn: OutlookAddInCapability,
  ) => [
    factory.create('outlook', { outlookAddIn }),
    factory.create('excel', {}),
  ],
};
