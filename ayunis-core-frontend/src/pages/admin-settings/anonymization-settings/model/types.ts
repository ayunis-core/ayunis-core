import type { PiiCategory } from '@ayunis/api-client';

export {
  DISPLAYED_PII_CATEGORIES,
  PII_CATEGORIES,
} from '@/shared/lib/pii-categories';

export interface CategoryRowState {
  enabled: boolean;
  pattern: string;
}

export type RowsState = Record<PiiCategory, CategoryRowState>;
