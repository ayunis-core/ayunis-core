import { describe, expect, it } from 'vitest';
import type { SandboxDataset } from '@ayunis/artifact-sandbox/srcdoc';
import type { JsxCheckRender } from '@/widgets/jsx-artifact-renderer/model/jsxCheck';
import { describeJsxCheck } from './describeJsxCheck';

const RENDERED: JsxCheckRender = {
  rendered: true,
  errors: [],
  unavailableReads: [],
  screenshot: null,
};

const WAITING_TIMES: SandboxDataset = {
  name: 'wartezeiten',
  status: 'available',
  columns: ['Standort', 'Minuten'],
  rows: [['Mitte', 12]],
};

function describeFor(
  render: Partial<JsxCheckRender>,
  datasets: readonly SandboxDataset[] | null = [WAITING_TIMES],
) {
  return describeJsxCheck(
    {
      title: 'Wartezeiten',
      versionNumber: 2,
      datasets,
      screenshotFailed: false,
    },
    { ...RENDERED, ...render },
  );
}

describe('describeJsxCheck', () => {
  it("gives the model the error with the artifact's own stack frames, not the runtime's", () => {
    const result = describeFor({
      rendered: false,
      errors: [
        "Cannot read properties of undefined (reading 'map')\n" +
          "TypeError: Cannot read properties of undefined (reading 'map')\n" +
          '    at App (<anonymous>:14:22)\n' +
          '    at Hs (http://app.example/assets/artifact-sandbox-abc.js:9:4012)',
      ],
    });

    expect(result).toContain(
      "- TypeError: Cannot read properties of undefined (reading 'map')\n  at App (<anonymous>:14:22)",
    );
    expect(result).not.toContain('artifact-sandbox-abc.js');
    expect(result.match(/reading 'map'/g)).toHaveLength(1);
  });

  it('tells a dataset the code reads but never bound apart from a bound one whose link is gone', () => {
    const result = describeFor({ unavailableReads: ['umsatz', 'haushalt'] }, [
      WAITING_TIMES,
      { name: 'haushalt', status: 'unavailable', columns: null, rows: null },
    ]);

    expect(result).toContain(
      'The code reads dataset "umsatz" with useData, but this version has no dataset of that name. Bound: "wartezeiten", "haushalt".',
    );
    expect(result).toContain('Dataset "haushalt" is unavailable');
    expect(result).not.toContain('dataset "haushalt" with useData');
  });

  it('blames data that failed to load on loading, not on unbound names in the code', () => {
    const result = describeFor({ unavailableReads: ['wartezeiten'] }, null);

    expect(result).toContain("The artifact's data could not be loaded");
    expect(result).not.toContain('has no dataset of that name');
  });

  it('reports no problems for a version that rendered with all its data', () => {
    const result = describeFor({});

    expect(result).toContain('No problems found.');
    expect(result).not.toContain('Problems:');
  });
});
