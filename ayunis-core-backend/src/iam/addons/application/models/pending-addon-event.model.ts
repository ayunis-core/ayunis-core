import type { AddonActivatedEvent } from 'src/iam/addons/application/events/addon-activated.event';
import type { AddonDeactivatedEvent } from 'src/iam/addons/application/events/addon-deactivated.event';

export type PendingAddonEvent =
  | { name: typeof AddonActivatedEvent.EVENT_NAME; event: AddonActivatedEvent }
  | {
      name: typeof AddonDeactivatedEvent.EVENT_NAME;
      event: AddonDeactivatedEvent;
    };
