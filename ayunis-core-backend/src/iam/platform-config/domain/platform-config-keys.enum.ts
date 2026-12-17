export enum PlatformConfigKey {
  CREDITS_PER_EURO = 'CREDITS_PER_EURO',
  // ZERO-tier rows are persisted alongside the configurable tiers so the
  // super-admin UI can round-trip values like any other tier. They are
  // never *read* by the runtime fair-use check — `tierToFairUseQuotaType`
  // returns `null` for ZERO and the quota call is skipped — so these
  // values are effectively informational. Storing them keeps the UI
  // exhaustive over `ModelTier` without special-casing ZERO.
  FAIR_USE_ZERO_LIMIT = 'FAIR_USE_ZERO_LIMIT',
  FAIR_USE_ZERO_WINDOW_MS = 'FAIR_USE_ZERO_WINDOW_MS',
  FAIR_USE_LOW_LIMIT = 'FAIR_USE_LOW_LIMIT',
  FAIR_USE_LOW_WINDOW_MS = 'FAIR_USE_LOW_WINDOW_MS',
  FAIR_USE_MEDIUM_LIMIT = 'FAIR_USE_MEDIUM_LIMIT',
  FAIR_USE_MEDIUM_WINDOW_MS = 'FAIR_USE_MEDIUM_WINDOW_MS',
  FAIR_USE_HIGH_LIMIT = 'FAIR_USE_HIGH_LIMIT',
  FAIR_USE_HIGH_WINDOW_MS = 'FAIR_USE_HIGH_WINDOW_MS',
  FAIR_USE_IMAGES_LIMIT = 'FAIR_USE_IMAGES_LIMIT',
  FAIR_USE_IMAGES_WINDOW_MS = 'FAIR_USE_IMAGES_WINDOW_MS',
  FAIR_USE_RECORDINGS_LIMIT = 'FAIR_USE_RECORDINGS_LIMIT',
  FAIR_USE_RECORDINGS_WINDOW_MS = 'FAIR_USE_RECORDINGS_WINDOW_MS',
  // Persistent app-wide alert banner controlled by super admins. ENABLED is
  // stored as the string 'true' | 'false'; MESSAGE holds the banner text.
  APP_ALERT_ENABLED = 'APP_ALERT_ENABLED',
  APP_ALERT_MESSAGE = 'APP_ALERT_MESSAGE',
  ACADEMY_MINIMUM_MODULE_SECONDS = 'ACADEMY_MINIMUM_MODULE_SECONDS',
  // ID of the catalog embedding model that embeds the OParl mirror's chunks.
  OPARL_EMBEDDING_MODEL_ID = 'OPARL_EMBEDDING_MODEL_ID',
  // Stored as the string 'true' | 'false'; unset means off.
  ADVENT_CALENDAR_ENABLED = 'ADVENT_CALENDAR_ENABLED',
  // Prices of consumption outside the model catalog; unset means no price.
  TRANSCRIPTION_EUR_PER_MINUTE = 'TRANSCRIPTION_EUR_PER_MINUTE',
  OCR_EUR_PER_PAGE = 'OCR_EUR_PER_PAGE',
  // Cost-based fair-use windows. Deliberately not prefixed FAIR_USE_ so that
  // removing the legacy FAIR_USE_* message-count rows can't match them.
  COST_WINDOW_SHORT_LENGTH_MS = 'COST_WINDOW_SHORT_LENGTH_MS',
  COST_WINDOW_SHORT_AMOUNT_EUR = 'COST_WINDOW_SHORT_AMOUNT_EUR',
  COST_WINDOW_LONG_LENGTH_MS = 'COST_WINDOW_LONG_LENGTH_MS',
  COST_WINDOW_LONG_AMOUNT_EUR = 'COST_WINDOW_LONG_AMOUNT_EUR',
}
