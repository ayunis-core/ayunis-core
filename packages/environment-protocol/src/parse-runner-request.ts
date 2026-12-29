import type { z } from 'zod';

import { RUNNER_ERROR_STATUS, type RunnerErrorResponse } from './errors';
import {
  isSupportedProtocolVersion,
  SUPPORTED_ENVIRONMENT_PROTOCOL_VERSIONS,
  unsupportedProtocolVersionMessage,
} from './version';

export type RunnerRequestParseResult<T> =
  | { success: true; data: T }
  | { success: false; status: number; error: RunnerErrorResponse };

/**
 * Parses a runner request body for Core. A request that names an unsupported
 * protocol version is rejected for that reason before anything else is
 * validated, because a body of another version may legitimately have a
 * different shape.
 */
export function parseRunnerRequest<T>(
  schema: z.ZodType<T>,
  body: unknown,
): RunnerRequestParseResult<T> {
  const version = readProtocolVersion(body);
  if (version !== undefined && !isSupportedProtocolVersion(version)) {
    return {
      success: false,
      status: RUNNER_ERROR_STATUS.unsupported_protocol_version,
      error: {
        code: 'unsupported_protocol_version',
        message: unsupportedProtocolVersionMessage(version),
        supportedProtocolVersions: [...SUPPORTED_ENVIRONMENT_PROTOCOL_VERSIONS],
      },
    };
  }
  const result = schema.safeParse(body);
  if (result.success) return { success: true, data: result.data };
  return {
    success: false,
    status: RUNNER_ERROR_STATUS.invalid_request,
    error: { code: 'invalid_request', message: describeIssues(result.error) },
  };
}

function readProtocolVersion(body: unknown): number | undefined {
  if (typeof body !== 'object' || body === null) return undefined;
  const version = (body as { protocolVersion?: unknown }).protocolVersion;
  return typeof version === 'number' && Number.isInteger(version)
    ? version
    : undefined;
}

const MAX_REPORTED_ISSUES = 10;

function describeIssues(error: z.ZodError): string {
  const { issues } = error;
  const described = issues
    .slice(0, MAX_REPORTED_ISSUES)
    .map((issue) =>
      issue.path.length > 0
        ? `${issue.path.join('.')}: ${issue.message}`
        : issue.message,
    )
    .join('; ');
  const omitted = issues.length - MAX_REPORTED_ISSUES;
  return omitted > 0 ? `${described}; and ${omitted} more` : described;
}
