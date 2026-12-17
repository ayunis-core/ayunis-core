import { getApiTransport } from './transport';

export function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  return getApiTransport().request<T>(url, init);
}
