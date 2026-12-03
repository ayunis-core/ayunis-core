import type { Page, Request } from '@playwright/test';

function isThreadCreate(request: Request) {
  return (
    request.method() === 'POST' &&
    new URL(request.url()).pathname === '/api/threads'
  );
}

export async function delayThreadCreate(page: Page) {
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/threads', async (route) => {
    if (isThreadCreate(route.request())) await delayed;
    await route.continue();
  });
  return {
    release,
    started: () => page.waitForRequest(isThreadCreate),
    cancelled: () => page.waitForEvent('requestfailed', isThreadCreate),
  };
}
