import { PiiCategory } from 'src/common/anonymization/domain/pii-category.enum';
import type { Category } from 'src/common/clients/ayunis-inference/generated/ayunisInference.schemas';

const CATEGORY_TO_PII_CATEGORY: Record<Category, PiiCategory> = {
  person_name: PiiCategory.PERSON_NAME,
  organization: PiiCategory.ORGANIZATION,
  location: PiiCategory.LOCATION,
  email_address: PiiCategory.EMAIL_ADDRESS,
  phone_number: PiiCategory.PHONE_NUMBER,
  url_or_ip: PiiCategory.URL_OR_IP,
  date_time: PiiCategory.DATE_TIME,
  financial_account: PiiCategory.FINANCIAL_ACCOUNT,
  government_id: PiiCategory.GOVERNMENT_ID,
  nationality_religion_politics: PiiCategory.NATIONALITY_RELIGION_POLITICS,
  other: PiiCategory.OTHER,
};

/**
 * A category the contract adds later falls back to OTHER: it is still
 * anonymized, and only exemptable when an org explicitly whitelists OTHER.
 */
export function mapAyunisCategory(category: string): PiiCategory {
  return isAyunisCategory(category)
    ? CATEGORY_TO_PII_CATEGORY[category]
    : PiiCategory.OTHER;
}

export function isAyunisCategory(value: string): value is Category {
  return Object.hasOwn(CATEGORY_TO_PII_CATEGORY, value);
}
