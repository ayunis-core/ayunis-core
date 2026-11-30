import { createClientToolRegistry } from "@ayunis/chat/surface";
import { createToolCardRegistry } from "@ayunis/chat/tool-cards";
import type { ClientToolDispatch } from "@ayunis/chat/runs";

const clientToolRegistry = createClientToolRegistry<unknown, unknown>({});

export const excelClientTools: ClientToolDispatch<unknown, unknown> = {
  registry: clientToolRegistry,
  invoke: () => Promise.resolve(undefined),
};
export const excelToolCards = createToolCardRegistry({});
