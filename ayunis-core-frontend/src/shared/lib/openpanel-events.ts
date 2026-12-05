import {
  trackOpenPanelEvent as trackEvent,
  type OpenPanelEventArgs,
  type OpenPanelEventName,
} from '@ayunis/analytics/openpanel';
import { openPanel } from './openpanel';

export {
  chatOutcomeContext,
  threadInteractionContext,
  type ChatProductiveOutcome,
  type OpenPanelGlobalProperties,
  type SurfaceTools,
} from '@ayunis/analytics/openpanel';

/** Sends a catalogue event from the web app; see `@ayunis/analytics/openpanel`. */
export function trackOpenPanelEvent<Name extends OpenPanelEventName>(
  name: Name,
  ...properties: OpenPanelEventArgs<Name>
): void {
  trackEvent(openPanel, name, ...properties);
}
