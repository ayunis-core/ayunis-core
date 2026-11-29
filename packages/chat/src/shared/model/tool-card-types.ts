import type { ToolCardRegistration } from './tool-cards';

export type ToolCards = ReadonlyMap<string, ToolCardRegistration>;
export const EMPTY_TOOL_CARDS: ToolCards = new Map();
