import { OpenPanel } from '@openpanel/web';
import type {
  OpenPanelEventArgs,
  OpenPanelEventName,
  OpenPanelEvents,
  OpenPanelGlobalProperties,
  OpenPanelSurface,
} from './catalogue';

export interface OpenPanelSetup {
  readonly apiUrl: string | undefined;
  readonly clientId: string | undefined;
  /** Outside production the client exists but sends nothing. */
  readonly production: boolean;
  readonly surface: OpenPanelSurface;
  /** Sends clicks on elements with a `data-track` attribute. */
  readonly trackAttributes?: boolean;
}

/** `null` unless the deployment configured OpenPanel. */
export function createOpenPanel({
  apiUrl,
  clientId,
  production,
  surface,
  trackAttributes = false,
}: OpenPanelSetup): OpenPanel | null {
  if (!apiUrl || !clientId) return null;
  const client = new OpenPanel({
    apiUrl,
    clientId,
    disabled: !production,
    trackAttributes,
    trackOutgoingLinks: false,
    trackScreenViews: false,
  });
  client.setGlobalProperties({
    __referrer: sanitizeOpenPanelReferrer(document.referrer),
    surface,
  } satisfies Pick<OpenPanelGlobalProperties, 'surface'> & {
    __referrer: string;
  });
  return client;
}

/** Only the referring site, never its path or query. */
export function sanitizeOpenPanelReferrer(referrer: string): string {
  try {
    return new URL(referrer).origin;
  } catch {
    return '';
  }
}

/**
 * Fire-and-forget: a missing client, a throwing SDK call or a rejected send
 * never reaches the caller, so tracking cannot break the tracked action.
 */
export function trackOpenPanelEvent<Name extends OpenPanelEventName>(
  client: OpenPanel | null,
  name: Name,
  ...[properties]: OpenPanelEventArgs<Name>
): void {
  if (!client) return;
  sendOpenPanelEvent(client, name, properties).catch(() => undefined);
}

async function sendOpenPanelEvent(
  client: OpenPanel,
  name: OpenPanelEventName,
  properties: OpenPanelEvents[OpenPanelEventName],
): Promise<void> {
  await client.track(name, properties);
}
