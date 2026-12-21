import { act, createElement, useEffect, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ParentChannel } from '../messages';
import { mountComponent } from '../mount';
import { SandboxMessageType, type SandboxDataset } from '../protocol';
import { listenForData } from './listen';
import { createDatasetStore } from './store';
import { useData } from './use-data';

const APP_ORIGIN = 'https://app.example';

const VISITS: SandboxDataset = {
  name: 'visits',
  status: 'available',
  columns: ['site', 'visits'],
  rows: [
    ['Mitte', 1240],
    ['Nord', null],
  ],
};

function channel(): ParentChannel {
  return {
    appOrigin: APP_ORIGIN,
    reportError: vi.fn(),
    postError: vi.fn(),
    reportReady: vi.fn(),
    reportPng: vi.fn(),
    reportLayout: vi.fn(),
    reportDescription: vi.fn(),
    navigate: vi.fn(),
    requestData: vi.fn(),
  };
}

function postFromApp(datasets: unknown, origin = APP_ORIGIN): void {
  window.dispatchEvent(
    new MessageEvent('message', {
      origin,
      data: { type: SandboxMessageType.Data, datasets },
    }),
  );
}

describe('the dataset store', () => {
  it('hands the component rows keyed by column name once the app delivers them', () => {
    const store = createDatasetStore();
    store.receive([VISITS]);

    expect(store.getSnapshot().get('visits')).toEqual({
      status: 'ready',
      columns: ['site', 'visits'],
      rows: [
        { site: 'Mitte', visits: 1240 },
        { site: 'Nord', visits: null },
      ],
    });
  });

  it('reports a name the app did not deliver as unavailable instead of loading forever', () => {
    const store = createDatasetStore();
    expect(store.getSnapshot().get('budget').status).toBe('loading');

    store.receive([VISITS]);

    expect(store.getSnapshot().get('budget')).toEqual({
      status: 'unavailable',
      columns: [],
      rows: [],
    });
  });

  it('reports a dataset the viewer cannot read as unavailable, with empty rows', () => {
    const store = createDatasetStore();
    store.receive([
      { name: 'budget', status: 'unavailable', columns: null, rows: null },
    ]);

    expect(store.getSnapshot().get('budget')).toEqual({
      status: 'unavailable',
      columns: [],
      rows: [],
    });
  });
});

describe('listenForData', () => {
  it('asks the app for data that was sent before the sandbox listened', () => {
    const parent = channel();
    listenForData(parent, createDatasetStore());

    expect(parent.requestData).toHaveBeenCalledOnce();
  });

  it('takes data only from the app origin', () => {
    const store = createDatasetStore();
    listenForData(channel(), store);

    postFromApp([VISITS], 'https://evil.example');
    expect(store.getSnapshot().loaded).toBe(false);

    postFromApp([VISITS]);
    expect(store.getSnapshot().get('visits').status).toBe('ready');
  });
});

describe('mountComponent', () => {
  it('reports ready only once the component has rendered with its data', async () => {
    const store = createDatasetStore();
    const onReady = vi.fn();
    const container = document.createElement('div');
    const Rows = () =>
      createElement('p', null, `${useData('visits').rows.length} rows`);

    await act(async () => {
      mountComponent(container, Rows, { store, onReady });
      await Promise.resolve();
    });
    expect(onReady).not.toHaveBeenCalled();

    await act(async () => {
      store.receive([VISITS]);
      await Promise.resolve();
    });
    expect(onReady).toHaveBeenCalledOnce();
    expect(container.textContent).toBe('2 rows');
  });

  it('names the datasets the component read without rows by the time it reports ready, so a check can tell the model', async () => {
    const store = createDatasetStore();
    let unavailableAtReady: string[] = [];
    const Dashboard = () => {
      const visits = useData('visits');
      const budget = useData('budget');
      return createElement('p', null, visits.status + budget.status);
    };

    await act(async () => {
      mountComponent(document.createElement('div'), Dashboard, {
        store,
        onReady: () => {
          unavailableAtReady = store.unavailableReads();
        },
      });
      await Promise.resolve();
    });
    await act(async () => {
      store.receive([VISITS]);
      await Promise.resolve();
    });

    expect(unavailableAtReady).toEqual(['budget']);
  });

  it('renders code and effects that assume rows with their data once it arrives, instead of failing on the empty rows', async () => {
    const store = createDatasetStore();
    const container = document.createElement('div');
    const FirstSite = () => {
      const { rows } = useData('first-site');
      const [site] = useState(rows[0].site);
      const [label, setLabel] = useState('');
      useEffect(() => setLabel(`${rows[0].site}:`), [rows]);
      return createElement('p', null, `${label}${String(site)}`);
    };

    await act(async () => {
      mountComponent(container, FirstSite, { store, onReady: vi.fn() });
      await Promise.resolve();
    });
    await act(async () => {
      store.receive([{ ...VISITS, name: 'first-site' }]);
      await Promise.resolve();
    });

    expect(container.textContent).toBe('Mitte:Mitte');
  });

  it('still lets an error escape once the component renders with its data', async () => {
    const store = createDatasetStore();
    const container = document.createElement('div');
    const Broken = () => {
      throw new Error('broken with data');
    };

    await act(async () => {
      mountComponent(container, Broken, { store, onReady: vi.fn() });
      await Promise.resolve();
    });

    // Under act, React rethrows what the browser reports to window.onerror.
    await expect(
      act(async () => {
        store.receive([VISITS]);
        await Promise.resolve();
      }),
    ).rejects.toThrow('broken with data');
  });
});
