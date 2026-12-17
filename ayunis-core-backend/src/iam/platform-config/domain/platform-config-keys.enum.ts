export enum PlatformConfigKey {
  CREDITS_PER_EURO = 'CREDITS_PER_EURO',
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
  // Fair-use windows: length and EUR amount of the short and the long window.
  COST_WINDOW_SHORT_LENGTH_MS = 'COST_WINDOW_SHORT_LENGTH_MS',
  COST_WINDOW_SHORT_AMOUNT_EUR = 'COST_WINDOW_SHORT_AMOUNT_EUR',
  COST_WINDOW_LONG_LENGTH_MS = 'COST_WINDOW_LONG_LENGTH_MS',
  COST_WINDOW_LONG_AMOUNT_EUR = 'COST_WINDOW_LONG_AMOUNT_EUR',
}
