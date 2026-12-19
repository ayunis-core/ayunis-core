import { describe, expect, it } from 'vitest';
import { buildSandboxSrcdoc } from './buildSandboxSrcdoc';

function readEmbeddedSource(srcdoc: string): unknown {
  const doc = new DOMParser().parseFromString(srcdoc, 'text/html');
  const island = doc.getElementById('__jsx-source');
  return JSON.parse(island?.textContent ?? '');
}

describe('buildSandboxSrcdoc', () => {
  it('hands the sandbox the exact source even when it contains </script> or <!--', () => {
    const source =
      'function App() {\n  const tag = "</script><!-- x -->";\n  return <div>{tag}</div>;\n}';

    expect(readEmbeddedSource(buildSandboxSrcdoc(source))).toBe(source);
  });
});
