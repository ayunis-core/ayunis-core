import type { ToolCardRegistration } from '@/conversation/shared/model/tool-cards';

export type ToolCards = ReadonlyMap<string, ToolCardRegistration>;
export const EMPTY_TOOL_CARDS: ToolCards = new Map();
