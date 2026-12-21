import { describe, expect, it } from 'vitest';
import { parseContent } from './content';
import {
  SANDBOX_FRAME_TEST_ID,
  SOURCE_ELEMENT_ID,
  type DeckViewState,
  type SandboxSlide,
} from './protocol';
import { buildSandboxSrcdoc, sandboxWindow } from './srcdoc';

const RUNTIME_URL = 'https://app.example/assets/artifact-sandbox-abc.js';

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html');
}

function policyDirectives(doc: Document): Map<string, string> {
  const content =
    doc
      .querySelector('meta[http-equiv="Content-Security-Policy"]')
      ?.getAttribute('content') ?? '';
  return new Map(
    content.split(';').map((directive) => {
      const [name, ...values] = directive.trim().split(/\s+/);
      return [name, values.join(' ')];
    }),
  );
}

function build(
  content: string | readonly SandboxSlide[],
  viewer?: DeckViewState,
) {
  const wrapper = parse(
    buildSandboxSrcdoc({
      ...(typeof content === 'string'
        ? { source: content }
        : { slides: content, viewer }),
      runtimeUrl: RUNTIME_URL,
      colorScheme: 'light',
      language: 'de',
    }),
  );
  const frame = wrapper.querySelector(
    `iframe[data-testid="${SANDBOX_FRAME_TEST_ID}"]`,
  );
  return {
    wrapper,
    frame,
    sandbox: parse(frame?.getAttribute('srcdoc') ?? ''),
  };
}

describe('buildSandboxSrcdoc', () => {
  it('hands the sandbox the exact source even when it contains </script> or <!--', () => {
    const source =
      'function App() {\n  const tag = "</script><!-- x -->";\n  return <div>{tag}</div>;\n}';
    const island = build(source).sandbox.getElementById(SOURCE_ELEMENT_ID);

    expect(JSON.parse(island?.textContent ?? '')).toBe(source);
  });

  it('hands a deck its slides in order with their IDs, even when the code contains </script>', () => {
    const slides = [
      { id: 'b', code: 'export default () => <p>{"</script>"}</p>;' },
      { id: 'a', code: 'export default () => <p>two</p>;' },
    ];
    const island = build(slides).sandbox.getElementById(SOURCE_ELEMENT_ID);

    expect(parseContent(island?.textContent)).toEqual({
      mode: 'deck',
      slides,
      viewer: null,
    });
  });

  it('starts a deck’s viewer on the slide and in the mode the app shows', () => {
    const slides = [{ id: 'a', code: 'export default () => <p>one</p>;' }];
    const viewer = { slideId: 'a', presenting: true };
    const island = build(slides, viewer).sandbox.getElementById(
      SOURCE_ELEMENT_ID,
    );

    expect(parseContent(island?.textContent)).toEqual({
      mode: 'deck',
      slides,
      viewer,
    });
  });

  it('loads only the app-served runtime and gives the code no network access', () => {
    const { sandbox } = build('function App() { return null; }');
    const directives = policyDirectives(sandbox);

    expect(directives.get('default-src')).toBe("'none'");
    expect(directives.get('script-src')).toBe(
      "https://app.example 'unsafe-inline'",
    );
    expect(directives.get('connect-src')).toBe("'none'");
    expect(directives.get('img-src')).toBe('data: blob:');
    expect(
      [...sandbox.querySelectorAll('script[src]')].map((s) =>
        s.getAttribute('src'),
      ),
    ).toEqual([RUNTIME_URL]);
  });

  it('runs the code in a sandboxed frame whose parent forbids navigating it anywhere', () => {
    const { wrapper, frame } = build('function App() { return null; }');

    expect(frame?.getAttribute('sandbox')).toBe('allow-scripts');
    expect(policyDirectives(wrapper).get('frame-src')).toBe("'none'");
    expect(wrapper.querySelectorAll('script')).toHaveLength(0);
  });
});

/**
 * The preview frame has an opaque origin, so the app sees it as a cross-origin
 * window: `length` is readable, but reading an index with no frame behind it
 * throws a SecurityError (as Chromium does).
 */
function crossOriginPreview(childFrames: readonly Window[]): HTMLIFrameElement {
  const readable: Record<string, unknown> = { length: childFrames.length };
  const contentWindow = new Proxy(readable, {
    get(target, property): unknown {
      if (typeof property !== 'string' || !/^\d+$/.test(property)) {
        return target[String(property)];
      }
      const child = childFrames[Number(property)];
      if (!child) {
        throw new DOMException(
          'Blocked a frame from accessing a cross-origin frame.',
          'SecurityError',
        );
      }
      return child;
    },
  });
  readable.frames = contentWindow;
  return { contentWindow } as unknown as HTMLIFrameElement;
}

describe('sandboxWindow', () => {
  it('returns null instead of throwing when a message arrives before the inner sandbox frame exists', () => {
    expect(sandboxWindow(crossOriginPreview([]))).toBeNull();
  });

  it('returns the inner sandbox frame once it exists', () => {
    const inner = {} as Window;

    expect(sandboxWindow(crossOriginPreview([inner]))).toBe(inner);
  });
});
