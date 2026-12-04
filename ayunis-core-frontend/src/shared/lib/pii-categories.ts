import { PiiCategory } from '@ayunis/api-client';

/**
 * Fixed display order of all PII categories, shared by the org admin and
 * super admin anonymization screens.
 */
export const PII_CATEGORIES: PiiCategory[] = [
  PiiCategory.person_name,
  PiiCategory.organization,
  PiiCategory.location,
  PiiCategory.email_address,
  PiiCategory.phone_number,
  PiiCategory.url_or_ip,
  PiiCategory.date_time,
  PiiCategory.financial_account,
  PiiCategory.government_id,
  PiiCategory.nationality_religion_politics,
  PiiCategory.other,
];

/**
 * Categories the detection engine no longer produces. They stay in
 * PII_CATEGORIES so an organization's saved exceptions for them survive a save
 * of the settings form, but are not shown.
 */
const HIDDEN_PII_CATEGORIES = new Set<PiiCategory>([
  PiiCategory.organization,
  PiiCategory.nationality_religion_politics,
]);

export const DISPLAYED_PII_CATEGORIES = PII_CATEGORIES.filter(
  (category) => !HIDDEN_PII_CATEGORIES.has(category),
);
