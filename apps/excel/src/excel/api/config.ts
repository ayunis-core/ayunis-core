import type { SessionHandoffRequestDtoClient } from "@ayunis/api-client/schemas";

export const paneApiBaseUrl = import.meta.env.PROD
  ? "/api"
  : (import.meta.env.VITE_API_BASE_URL ?? "/api");

export const EXCEL_CLIENT = "excel" satisfies SessionHandoffRequestDtoClient;
export const EXCEL_LOGIN_PATH = "/excel/login";
export const EXCEL_REFRESH_TOKEN_KEY = "ayunis.excel.refreshToken";
