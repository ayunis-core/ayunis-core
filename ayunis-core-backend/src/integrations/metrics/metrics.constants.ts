// Metric names — single source of truth for all Prometheus metric identifiers.
// Use these constants everywhere instead of magic strings.
export const METRICS_PATH = '/metrics';

export const AYUNIS_TOKENS_TOTAL = 'ayunis_tokens_total';
export const AYUNIS_CONSUMPTION_TOTAL = 'ayunis_consumption_total';
export const AYUNIS_RUNS_TOTAL = 'ayunis_runs_total';
export const AYUNIS_RUN_DURATION_SECONDS = 'ayunis_run_duration_seconds';
export const AYUNIS_RUN_TOOL_CALLS_TOTAL = 'ayunis_run_tool_calls_total';
export const AYUNIS_RUN_USAGE_COLLECTIONS_TOTAL =
  'ayunis_run_usage_collections_total';
export const AYUNIS_INFERENCE_DURATION_SECONDS =
  'ayunis_inference_duration_seconds';
export const AYUNIS_INFERENCE_ERRORS_TOTAL = 'ayunis_inference_errors_total';
export const AYUNIS_MESSAGES_TOTAL = 'ayunis_messages_total';
export const AYUNIS_USER_ACTIVITY_TOTAL = 'ayunis_user_activity_total';
export const AYUNIS_THREAD_MESSAGE_COUNT = 'ayunis_thread_message_count';
export const AYUNIS_TOOL_USES_TOTAL = 'ayunis_tool_uses_total';
export const AYUNIS_USER_CREATIONS_TOTAL = 'ayunis_user_creations_total';
export const AYUNIS_MARKETPLACE_INSTALLS_TOTAL =
  'ayunis_marketplace_installs_total';

// Shared label names
//
// NOTE on user_id cardinality: This is a municipal deployment targeting
// hundreds of users, not millions. Including user_id as a Prometheus label
// is acceptable at this scale. If user count grows significantly (10k+),
// revisit this decision — high-cardinality labels degrade Prometheus
// performance. Consider moving per-user metrics to logs or a dedicated
// analytics pipeline instead.
export const LABEL_USER_ID = 'user_id';
export const LABEL_API_KEY_ID = 'api_key_id';
export const LABEL_ORG_ID = 'org_id';
export const LABEL_MODEL = 'model';
export const LABEL_PROVIDER = 'provider';
export const LABEL_DIRECTION = 'direction';
export const LABEL_CATEGORY = 'category';
export const LABEL_KIND = 'kind';
export const LABEL_UNIT = 'unit';
export const LABEL_ROLE = 'role';
export const LABEL_ERROR_TYPE = 'error_type';
export const LABEL_STREAMING = 'streaming';
export const LABEL_EXECUTION_PATH = 'execution_path';
export const LABEL_OUTCOME = 'outcome';
export const LABEL_TOOL_NAME = 'tool_name';
export const LABEL_DEPARTMENT = 'department';
export const LABEL_MARKETPLACE_TYPE = 'marketplace_type';
export const LABEL_MARKETPLACE_SLUG = 'marketplace_slug';
