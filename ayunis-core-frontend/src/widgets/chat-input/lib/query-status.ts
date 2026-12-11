import type { ChatMenuStatus } from '@/shared/config/chat-config';

export function queryStatus(query: {
  isLoading: boolean;
  error: unknown;
}): ChatMenuStatus {
  if (query.isLoading) return 'loading';
  return query.error ? 'error' : 'ready';
}
