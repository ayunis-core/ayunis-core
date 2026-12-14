import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import type * as Timeline from '#/widgets/timeline/index.ts';
import { AgentRunTimeline, useRenderUnits } from '#/widgets/timeline/index.ts';
import { createToolCardRegistry } from '#/shared/model/tool-cards.ts';

type Message = GetThreadResponseDto['messages'][number];

const markdownRenders = vi.hoisted(() => ({
  byText: new Map<string, number>(),
}));

vi.mock('#/widgets/timeline/index.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof Timeline>();
  return { ...actual, AgentRunTimeline: vi.fn(actual.AgentRunTimeline) };
});

vi.mock('#/shared/ui/markdown/index.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  Markdown: ({ children }: { children: string }) => {
    markdownRenders.byText.set(
      children,
      (markdownRenders.byText.get(children) ?? 0) + 1,
    );
    return <p>{children}</p>;
  },
}));

const chatToolCards = createToolCardRegistry({
  bar_chart: { render: () => null, createsArtifact: true },
});
const presentation = { toolCards: chatToolCards };

function message(
  id: string,
  role: 'user' | 'assistant',
  text: string,
): Message {
  return {
    id,
    threadId: 'thread-id',
    role,
    content: [{ type: 'text', text }],
    createdAt: '2026-11-05T10:00:00.000Z',
  } as unknown as Message;
}

function Thread({
  messages,
  isStreaming,
}: Readonly<{ messages: Message[]; isStreaming: boolean }>) {
  const renderUnits = useRenderUnits(messages, {
    isStreaming,
    hasPendingUserTurn: false,
    toolCards: chatToolCards,
  });
  return (
    <>
      {renderUnits.map((unit) =>
        unit.kind === 'agent-run' ? (
          <AgentRunTimeline
            key={unit.key}
            unit={unit}
            presentation={presentation}
            threadId="thread-id"
            onOpenArtifact={onOpenArtifact}
          />
        ) : null,
      )}
    </>
  );
}

const onOpenArtifact = vi.fn();

function chartCall(params: Record<string, unknown>): Message {
  return {
    id: 'a3',
    threadId: 'thread-id',
    role: 'assistant',
    content: [{ type: 'tool_use', id: 'chart-1', name: 'bar_chart', params }],
    createdAt: '2026-11-05T10:00:00.000Z',
  } as unknown as Message;
}

function lastTimelineUnit(runKey: string) {
  return vi
    .mocked(AgentRunTimeline)
    .mock.calls.filter(([props]) => props.unit.key === runKey)
    .at(-1)?.[0].unit;
}

const history = [
  message('u1', 'user', 'Erste Frage'),
  message('a1', 'assistant', 'Erste Antwort'),
  message('u2', 'user', 'Zweite Frage'),
  message('a2', 'assistant', 'Zwischenstand'),
];

describe('shared timeline while an answer streams', () => {
  const burst = 'Ein Absatz mit vielen einzelnen Wörtern. '.repeat(12);

  beforeEach(() => {
    vi.mocked(AgentRunTimeline).mockClear();
    markdownRenders.byText.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('reveals a burst in steps and promptly catches up', () => {
    vi.useFakeTimers();
    const messages = [...history, message('a3', 'assistant', burst)];
    const { container } = render(<Thread isStreaming messages={messages} />);
    const visible = () =>
      container.querySelectorAll('[data-copyable]').item(2).textContent ?? '';

    const first = visible();
    expect(first.length).toBeGreaterThan(0);
    expect(first.length).toBeLessThan(burst.length);
    act(() => {
      vi.advanceTimersByTime(110);
    });
    expect(visible().length).toBeGreaterThan(first.length);
    expect(visible().length).toBeLessThan(burst.length);
    act(() => {
      vi.advanceTimersByTime(450);
    });
    expect(visible().length).toBeLessThan(burst.length);
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(visible()).toBe(burst);
  });

  it('keeps rapid snapshots from forcing an early reveal or delaying the next step', () => {
    vi.useFakeTimers();
    const thread = (text: string) => (
      <Thread
        isStreaming
        messages={[...history, message('a3', 'assistant', text)]}
      />
    );
    const { container, rerender } = render(thread(burst));
    const first = container.textContent;
    act(() => {
      vi.advanceTimersByTime(60);
    });
    rerender(thread(burst + 'Noch mehr Text'));
    expect(container.textContent).toBe(first);
    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(container.textContent?.length).toBeGreaterThan(first?.length ?? 0);
  });

  it('shows the full answer immediately when the run stops', () => {
    vi.useFakeTimers();
    const messages = [...history, message('a3', 'assistant', burst)];
    const { container, rerender } = render(
      <Thread isStreaming messages={messages} />,
    );

    expect(container.textContent).not.toContain(burst);
    rerender(<Thread isStreaming={false} messages={messages} />);
    expect(container.textContent).toContain(burst);
  });

  it('shows incoming text without pacing when reduced motion is requested', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    const messages = [...history, message('a3', 'assistant', burst)];
    const { container } = render(<Thread isStreaming messages={messages} />);

    expect(container.textContent).toContain(burst);
  });

  it('reuses completed text while the streaming run changes', () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <Thread
        isStreaming
        messages={[...history, message('a3', 'assistant', 'Hal')]}
      />,
    );

    rerender(
      <Thread
        isStreaming
        messages={[...history, message('a3', 'assistant', 'Hallo')]}
      />,
    );

    act(() => {
      vi.advanceTimersByTime(110);
    });
    expect(markdownRenders.byText.get('Zwischenstand')).toBe(1);
    expect(markdownRenders.byText.get('Hallo')).toBe(1);
  });

  it('keeps completed runs when the persisted thread replaces the streamed messages', () => {
    const streamed = [...history, message('a3', 'assistant', 'Hallo')];
    const { rerender } = render(<Thread isStreaming messages={streamed} />);

    rerender(
      <Thread isStreaming={false} messages={structuredClone(streamed)} />,
    );

    expect(markdownRenders.byText.get('Erste Antwort')).toBe(1);
    expect(markdownRenders.byText.get('Zwischenstand')).toBe(1);
  });

  it('updates a streamed tool call once its final message carries the params', () => {
    const { rerender } = render(
      <Thread isStreaming messages={[...history, chartCall({})]} />,
    );

    rerender(
      <Thread
        isStreaming
        messages={[...history, chartCall({ title: 'Einwohner' })]}
      />,
    );

    expect(lastTimelineUnit('run-a2')?.blocks.at(-1)).toMatchObject({
      kind: 'rich-tool',
      steps: [{ toolUse: { params: { title: 'Einwohner' } } }],
    });
  });
});
