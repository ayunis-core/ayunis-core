import { afterEach, assertType, describe, expect, it, vi } from 'vitest';
import type { OpenPanel } from '@openpanel/web';
import {
  createOpenPanel,
  sanitizeOpenPanelReferrer,
  trackOpenPanelEvent,
} from './client';

type TrackOnly = Pick<OpenPanel, 'track'>;

function fakeClient(track: TrackOnly['track']): OpenPanel {
  return { track } as OpenPanel;
}

describe(trackOpenPanelEvent.name, () => {
  it('sends a catalogue event with its properties', () => {
    const track = vi.fn().mockResolvedValue(undefined);
    const client = fakeClient(track);

    trackOpenPanelEvent(client, 'onboarding_chat_started', {
      stage: 'profile',
    });
    trackOpenPanelEvent(client, 'workspace_created');

    expect(track.mock.calls).toEqual([
      ['onboarding_chat_started', { stage: 'profile' }],
      ['workspace_created', undefined],
    ]);
  });

  it('does not surface a rejected send to the tracked action', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    const client = fakeClient(
      vi.fn().mockRejectedValue(new Error('network down')),
    );

    expect(() =>
      trackOpenPanelEvent(client, 'onboarding_hidden_changed', {
        hidden: true,
      }),
    ).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 0));

    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });

  it('does not surface a throwing SDK call to the tracked action', () => {
    const client = fakeClient(() => {
      throw new Error('sdk bug');
    });

    expect(() =>
      trackOpenPanelEvent(client, 'onboarding_hidden_changed', {
        hidden: false,
      }),
    ).not.toThrow();
  });

  it('accepts only catalogue events with their exact properties', () => {
    const client = null;
    assertType(
      // @ts-expect-error -- not a catalogue event
      trackOpenPanelEvent(client, 'chat_renamed', { title: 'Haushalt' }),
    );
    assertType(
      trackOpenPanelEvent(client, 'chat_started', {
        has_skill: false,
        // @ts-expect-error -- free text is not a catalogue property
        title: 'Haushalt',
      }),
    );
    assertType(
      trackOpenPanelEvent(client, 'onboarding_chat_started', {
        // @ts-expect-error -- not a value of the property's enum
        stage: 'x',
      }),
    );
    assertType(
      trackOpenPanelEvent(client, 'productive_outcome', {
        outcome_type: 'summary_copied',
        output_type: 'recording_summary',
        origin: 'recording',
        // @ts-expect-error -- a recording summary is not used inside a chat
        workspace_context: true,
      }),
    );
    assertType(
      // @ts-expect-error -- without its origin the outcome is not attributed to recordings
      trackOpenPanelEvent(client, 'productive_outcome', {
        outcome_type: 'summary_edited',
        output_type: 'recording_summary',
      }),
    );
    assertType(
      trackOpenPanelEvent(client, 'productive_outcome', {
        outcome_type: 'artifact_exported',
        output_type: 'document',
        // @ts-expect-error -- a spreadsheet format, not a document format
        format: 'csv',
      }),
    );
    assertType(
      trackOpenPanelEvent(client, 'productive_outcome', {
        outcome_type: 'email_reply_opened',
        output_type: 'email',
        // @ts-expect-error -- who a reply goes to, never their addresses
        recipients: 'anna@gemeinde-a.de',
      }),
    );
  });
});

describe(createOpenPanel.name, () => {
  const setup = {
    apiUrl: 'https://analytics.test',
    clientId: 'client',
    production: false,
    surface: 'outlook',
  } as const;

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not create a client for a deployment without OpenPanel', () => {
    expect(createOpenPanel({ ...setup, apiUrl: undefined })).toBeNull();
    expect(createOpenPanel({ ...setup, clientId: '' })).toBeNull();
  });

  it('marks every event with the surface it was sent from', () => {
    const client = createOpenPanel(setup);

    trackOpenPanelEvent(client, 'workspace_created');

    expect(client?.queue).toMatchObject([
      {
        type: 'track',
        payload: {
          name: 'workspace_created',
          properties: { surface: 'outlook' },
        },
      },
    ]);
  });

  it('sends nothing outside production', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const client = createOpenPanel(setup);

    trackOpenPanelEvent(client, 'workspace_created');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

it('keeps only the referrer origin', () => {
  expect(
    sanitizeOpenPanelReferrer(
      'https://example.com/private/report?token=secret#section',
    ),
  ).toBe('https://example.com');
  expect(sanitizeOpenPanelReferrer('not a URL')).toBe('');
});
