import type { Page } from "@playwright/test";

interface WordDocumentFixture {
  readonly body: string;
  readonly selection: { readonly ooxml: string; readonly text: string };
}

interface WordWrite {
  readonly start: number;
  readonly end: number;
  readonly html: string;
  readonly location: string;
}

interface WordWriteState {
  start: number;
  end: number;
  locked: boolean;
  released: number;
  writes: WordWrite[];
}

interface WordStubWindow extends Window {
  wordReadTargets: string[];
  wordWriteState: WordWriteState;
  Office: { context: { document: { url: string; mode: string } } };
}

export async function stubWordDocument(
  page: Page,
  fixture: WordDocumentFixture,
) {
  await page.addInitScript(({ body, selection }) => {
    const targets: string[] = [];
    const state: WordWriteState = {
      start: 5,
      end: selection.text ? 5 + selection.text.length : 5,
      locked: false,
      released: 0,
      writes: [],
    };
    const sync = () => Promise.resolve();
    const read = (target: "body" | "selection", value: string) => {
      targets.push(target);
      return { value };
    };
    const paragraph = {
      text: selection.text,
      load() {
        return this;
      },
    };
    const control = {
      isNullObject: false,
      get cannotEdit() {
        return state.locked;
      },
      load() {
        return this;
      },
    };
    function rangeAt(start: number, end: number) {
      return {
        start,
        end,
        text: selection.text,
        load() {
          return this;
        },
        track() {},
        untrack() {
          state.released++;
        },
        getOoxml: () => read("selection", selection.ooxml),
        getRange: () => rangeAt(end, end),
        compareLocationWith: (target: { start: number; end: number }) => ({
          value:
            target.start === start && target.end === end
              ? "Equal"
              : "Unrelated",
        }),
        paragraphs: { getFirst: () => paragraph },
        parentContentControlOrNullObject: control,
        insertHtml(html: string, location: string) {
          state.writes.push({ start, end, html, location });
        },
        context: { sync },
      };
    }
    const document = { url: "", mode: "readWrite" };
    const context = {
      document: {
        body: { getOoxml: () => read("body", body) },
        getSelection: () => rangeAt(state.start, state.end),
      },
      sync,
    };

    Object.assign(window, {
      wordReadTargets: targets,
      wordWriteState: state,
      Word: {
        RangeLocation: { end: "End" },
        LocationRelation: { equal: "Equal" },
        InsertLocation: { replace: "Replace" },
        run: (
          rangeOrBatch:
            | ReturnType<typeof rangeAt>
            | ((ctx: typeof context) => Promise<unknown>),
          batch?: (ctx: typeof context) => Promise<unknown>,
        ) => {
          const office = (window as unknown as WordStubWindow).Office;
          office.context.document = document;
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

export function wordWriteState(page: Page): Promise<WordWriteState> {
  return page.evaluate(
    () => (window as unknown as WordStubWindow).wordWriteState,
  );
}

export async function setWordWriteTarget(
  page: Page,
  target: Partial<Pick<WordWriteState, "start" | "end" | "locked">>,
): Promise<void> {
  await page.evaluate((next) => {
    Object.assign((window as unknown as WordStubWindow).wordWriteState, next);
  }, target);
}
