import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { AddonType } from 'src/iam/addons/domain/value-objects/addon-type.enum';
import { IsAddonActiveUseCase } from 'src/iam/addons/application/use-cases/is-addon-active/is-addon-active.use-case';
import { IsAddonActiveQuery } from 'src/iam/addons/application/use-cases/is-addon-active/is-addon-active.query';
import { GetAcademyCompletionUseCase } from 'src/domain/academy/application/use-cases/get-academy-completion/get-academy-completion.use-case';
import { GetAcademyCompletionQuery } from 'src/domain/academy/application/use-cases/get-academy-completion/get-academy-completion.query';
import type { AcademyAccessEvaluation } from 'src/iam/academy-access/domain/org-academy-access-settings.entity';
import { UnexpectedAcademyAccessError } from 'src/iam/academy-access/application/academy-access.errors';
import { GetOrgAcademyAccessSettingsUseCase } from 'src/iam/academy-access/application/use-cases/get-org-academy-access-settings/get-org-academy-access-settings.use-case';
import { GetOrgAcademyAccessSettingsQuery } from 'src/iam/academy-access/application/use-cases/get-org-academy-access-settings/get-org-academy-access-settings.query';
import { EvaluateAcademyAccessQuery } from './evaluate-academy-access.query';

@Injectable()
export class EvaluateAcademyAccessUseCase {
  private readonly logger = new Logger(EvaluateAcademyAccessUseCase.name);

  constructor(
    private readonly getOrgSettingsUseCase: GetOrgAcademyAccessSettingsUseCase,
    private readonly isAddonActiveUseCase: IsAddonActiveUseCase,
    private readonly getAcademyCompletionUseCase: GetAcademyCompletionUseCase,
  ) {}

  /**
   * Runs on every gated request, so the checks are ordered cheapest-first and
   * short-circuit: an unrestricted org — the default — costs a single indexed
   * lookup and never touches the add-on or completion tables.
   */
  @HandleUnexpectedErrors(UnexpectedAcademyAccessError)
  async execute(
    query: EvaluateAcademyAccessQuery,
  ): Promise<AcademyAccessEvaluation> {
    const settings = await this.getOrgSettingsUseCase.execute(
      new GetOrgAcademyAccessSettingsQuery(query.orgId),
    );
    if (!settings.requiresCertificate()) {
      return settings.ungated();
    }

    const addonActive = await this.isAddonActiveUseCase.execute(
      new IsAddonActiveQuery(query.orgId, AddonType.AYUNIS_CORE_ACADEMY),
    );
    if (!settings.isGated(addonActive)) {
      this.logger.warn(
        {
          orgId: query.orgId,
          mode: settings.mode,
        },
        'Academy gate configured but add-on inactive',
      );
      return settings.ungated();
    }

    const completion = await this.getAcademyCompletionUseCase.execute(
      new GetAcademyCompletionQuery({ userId: query.userId }),
    );
    return settings.evaluateCompletion(completion, new Date());
  }
}
