import type { FactoryProvider } from '@nestjs/common';
import { ExcelAddInCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/excel-add-in.capability';
import { OutlookAddInCapability } from 'src/domain/runs/application/services/run-capabilities/capabilities/outlook-add-in.capability';
import { OfficeRunProfileFactory } from './office-run-profile.factory';
import type { OfficeRunProfile } from './office-run-profile.service';

export const OFFICE_RUN_PROFILES = Symbol('ayunis:office-run-profiles');

export const officeRunProfilesProvider: FactoryProvider<
  readonly OfficeRunProfile[]
> = {
  provide: OFFICE_RUN_PROFILES,
  inject: [
    OfficeRunProfileFactory,
    OutlookAddInCapability,
    ExcelAddInCapability,
  ],
  useFactory: (
    factory: OfficeRunProfileFactory,
    outlookAddIn: OutlookAddInCapability,
    excelAddIn: ExcelAddInCapability,
  ) => [
    factory.create('outlook', { outlookAddIn }),
    factory.create('excel', { excelAddIn }),
  ],
};
