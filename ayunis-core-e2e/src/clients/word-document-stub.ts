import type { Page } from "@playwright/test";

interface WordDocumentFixture {
  readonly body: string;
  readonly selection: { readonly ooxml: string; readonly text: string };
}

interface WordStubWindow extends Window {
  wordReadTargets: string[];
  Office: { context: { document: { url: string } } };
}

export async function stubWordDocument(
  page: Page,
  fixture: WordDocumentFixture,
) {
  await page.addInitScript(({ body, selection }) => {
    const targets: string[] = [];
    const sync = () => Promise.resolve();
    const read = (target: "body" | "selection", value: string) => {
      targets.push(target);
      return { value };
    };
    const range = {
      text: selection.text,
      load() {
        return this;
      },
      track() {},
      untrack() {},
      getOoxml: () => read("selection", selection.ooxml),
      context: { sync },
    };
    const context = {
      document: {
        body: { getOoxml: () => read("body", body) },
        getSelection: () => range,
      },
      sync,
    };

    Object.assign(window, {
      wordReadTargets: targets,
      Word: {
        run: (
          rangeOrBatch:
            typeof range | ((ctx: typeof context) => Promise<unknown>),
          batch?: (ctx: typeof context) => Promise<unknown>,
        ) => {
          const office = (window as unknown as WordStubWindow).Office;
          office.context.document = { url: "" };
          return typeof rangeOrBatch === "function"
            ? rangeOrBatch(context)
            : batch?.(context);
        },
      },
    });
  }, fixture);
}

export function wordReadTargets(page: Page): Promise<string[]> {
  return page.evaluate(
    () => (window as unknown as WordStubWindow).wordReadTargets,
  );
}
