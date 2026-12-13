import type { Model } from 'src/domain/models/domain/model.entity';
import type { PermittedModel } from 'src/domain/models/domain/permitted-model.entity';

export interface ManageableModel {
  readonly model: Model;
  readonly permittedModel?: PermittedModel;
  /** False when the model is archived or its provider isn't configured. */
  readonly isAvailable: boolean;
}
