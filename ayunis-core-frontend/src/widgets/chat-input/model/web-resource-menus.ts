import type { ChatResourceSummary } from '@ayunis/chat/engine';

export type WebMenuStatus = 'loading' | 'error' | 'ready';

export interface WebKnowledgeBases {
  readonly items: readonly ChatResourceSummary[];
  readonly status: WebMenuStatus;
  readonly attached: readonly ChatResourceSummary[];
  readonly attach: (knowledgeBase: ChatResourceSummary) => void;
  readonly detach: (knowledgeBaseId: string) => void;
  readonly create: () => void;
}

export interface WebIntegrationSummary extends ChatResourceSummary {
  readonly logoUrl?: string | null;
}

export interface WebIntegrationItem extends WebIntegrationSummary {
  readonly userAuthorized?: boolean;
}

export interface WebIntegrations {
  readonly items: readonly WebIntegrationItem[];
  readonly status: WebMenuStatus;
  readonly attached: readonly WebIntegrationSummary[];
  readonly attach: (integration: WebIntegrationSummary) => void;
  readonly detach: (integrationId: string) => void;
}

/** The skill the message runs with, removable from the composer. */
export interface WebSelectedSkill {
  readonly id: string;
  readonly name: string;
  readonly clear: () => void;
}
