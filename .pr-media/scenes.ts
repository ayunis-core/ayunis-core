import type { Page } from '@playwright/test';
import { delay } from './lib/delay';
import type { PrMediaScene } from './types';

// The e2e LLM mock has no send_email trigger, so the browser answers
// /runs/send-message with a scripted run: a finished send_email call while
// the run keeps streaming — the state in which the widget used to pulse.
async function scriptSendEmailRun(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const realFetch = window.fetch.bind(window);
    const encoder = new TextEncoder();
    window.fetch = async (input, init) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      if (!url.includes('/runs/send-message') || !(init?.body instanceof FormData)) {
        return realFetch(input, init);
      }
      const threadId = String(init.body.get('threadId'));
      const text = String(init.body.get('text') ?? '');
      const now = () => new Date().toISOString();
      const body = new ReadableStream<Uint8Array>({
        async start(controller) {
          const emit = (event: Record<string, unknown>) =>
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ ...event, threadId, timestamp: now() })}\n\n`,
              ),
            );
          emit({ type: 'session', streaming: true });
          emit({
            type: 'message',
            message: {
              id: crypto.randomUUID(),
              threadId,
              createdAt: now(),
              role: 'user',
              content: [{ type: 'text', text }],
            },
          });
          await new Promise((resolve) => setTimeout(resolve, 300));
          emit({
            type: 'message',
            message: {
              id: crypto.randomUUID(),
              threadId,
              createdAt: now(),
              role: 'assistant',
              content: [
                {
                  type: 'tool_use',
                  id: 'pr-media-send-email',
                  name: 'send_email',
                  params: {
                    to: 'buergerbuero@musterstadt.de',
                    subject: 'Kurze Frage zum Angebot Ayunis Core',
                    body: 'Hallo zusammen,\n\nich wollte kurz nachfragen, wie es bei Ihnen mit dem Angebot zu Ayunis Core aussieht.\n\nEine ehrliche Einschätzung hilft mir in beiden Fällen weiter.\n\nViele Grüße\nFlorian',
                  },
                },
              ],
            },
          });
          // The run stays open, so the call stays in progress.
        },
      });
      return new Response(body, {
        status: 200,
        headers: { 'Content-Type': 'text/event-stream' },
      });
    };
  });
}

async function stubMicrophone(page: Page): Promise<void> {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const audio = new AudioContext();
      const destination = audio.createMediaStreamDestination();
      const tone = audio.createOscillator();
      tone.connect(destination);
      tone.start();
      await audio.resume();
      return destination.stream;
    };
  });
}

const scenes: PrMediaScene[] = [
  {
    name: 'send-email-widget-streaming',
    path: '/chat',
    viewports: ['desktop'],
    waitFor: async ({ page, expect }) => {
      await scriptSendEmailRun(page);
      await page.reload();
      await page.getByTestId('input').fill('Schreib eine kurze E-Mail zum Angebot Ayunis Core');
      await page.getByTestId('send').click();
      const step = page.locator(
        '[data-testid="agent-run-tool-step"][data-tool-name="send_email"]',
      );
      await expect(step).toHaveAttribute('data-status', 'in_progress');
      return page.locator('a[href^="mailto:"]');
    },
    demos: [
      {
        name: 'steady-while-streaming',
        action: async () => {
          await delay(4000);
        },
      },
    ],
  },
  {
    name: 'microphone-recording',
    path: '/chat',
    viewports: ['desktop'],
    waitFor: async ({ page, expect }) => {
      await stubMicrophone(page);
      await page.reload();
      const microphone = page.getByTestId('chat-input-microphone');
      await microphone.click();
      await expect(microphone).toHaveAttribute(
        'aria-label',
        /Aufnahme|Recording/,
      );
      return microphone;
    },
    demos: [
      {
        name: 'steady-while-recording',
        action: async () => {
          await delay(4000);
        },
      },
    ],
  },
];

export default scenes;
