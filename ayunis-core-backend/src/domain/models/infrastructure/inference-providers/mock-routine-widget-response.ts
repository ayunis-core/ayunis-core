import { randomUUID } from 'crypto';
import type { ProviderChunk, ProviderRequest } from '@ayunis/inference';
import { mockLoadToolsFirst } from './mock-load-tools-response';

const CREATE_ROUTINE_PROMPT = 'E2E create routine: ';
const EDIT_ROUTINE_PROMPT = 'E2E edit routine: ';
const WIDGETS = ['create_routine', 'edit_routine'];

/**
 * Proposes a routine named after the create trigger, or an edit of the
 * routine whose ID follows the edit trigger, when the run offers the widget.
 * Without the widget the default reply follows, so a test can tell a user
 * who may not manage routines apart. Once the user confirmed the widget, its
 * result continues the run, which the default reply answers like a model
 * would, instead of proposing the routine again. A `load_tools` result
 * before it does not count, so the widget follows the load.
 */
export function mockRoutineWidgetResponse(
  request: ProviderRequest,
  userText: string,
): AsyncIterable<ProviderChunk> | null {
  if (answersWidget(request)) return null;
  const offered = new Set(request.tools.map((tool) => tool.name));
  if (userText.startsWith(CREATE_ROUTINE_PROMPT)) {
    const loading = mockLoadToolsFirst(request, 'create_routine');
    if (loading) return loading;
    if (!offered.has('create_routine')) return null;
    return toolCallResponse('create_routine', {
      name: userText.slice(CREATE_ROUTINE_PROMPT.length),
      prompt:
        'Prüfe das heutige Amtsblatt auf neue Bekanntmachungen zur Grundsteuer.',
      schedule: { frequency: 'weekly', time: '06:45', weekdays: [1, 4] },
      internet_access: 'allowlist',
      allowed_domains: ['nrw.de'],
    });
  }
  if (userText.startsWith(EDIT_ROUTINE_PROMPT)) {
    const loading = mockLoadToolsFirst(request, 'edit_routine');
    if (loading) return loading;
    if (!offered.has('edit_routine')) return null;
    return toolCallResponse('edit_routine', {
      routine_id: userText.slice(EDIT_ROUTINE_PROMPT.length),
      name: '',
      prompt: '',
      schedule: { frequency: 'monthly', time: '08:15', month_day: 'last' },
      change_summary: 'Später ausführen',
    });
  }
  return null;
}

function answersWidget(request: ProviderRequest): boolean {
  const last = request.messages.at(-1);
  return (
    last?.role === 'tool_result' &&
    last.content.some(
      (part) =>
        part.type === 'tool_result' &&
        WIDGETS.some((name) => part.toolCallId.startsWith(callIdPrefix(name))),
    )
  );
}

function callIdPrefix(name: string): string {
  return `mock-${name}-`;
}

async function* toolCallResponse(
  name: string,
  args: Record<string, unknown>,
): AsyncIterable<ProviderChunk> {
  await new Promise((resolve) => setTimeout(resolve, 40));
  yield {
    toolCallDeltas: [
      {
        index: 0,
        // Unique like a provider's, since a routine remembers the call it was created from.
        id: `${callIdPrefix(name)}${randomUUID()}`,
        name,
        argumentsDelta: JSON.stringify(args),
      },
    ],
    finishReason: 'tool_calls',
    usage: { inputTokens: 0, outputTokens: 0 },
  };
}
