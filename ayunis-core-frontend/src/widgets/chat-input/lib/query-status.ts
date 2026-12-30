import type { WebMenuStatus } from '@/widgets/chat-input/model/web-resource-menus';

export function queryStatus(query: {
  isLoading: boolean;
  error: unknown;
}): WebMenuStatus {
  if (query.isLoading) return 'loading';
  return query.error ? 'error' : 'ready';
}
