import { z } from 'zod';

export const MANIFEST_LIMITS = {
  maxTools: 500,
  maxSkills: 500,
  maxInvalidItems: 500,
  maxWarnings: 500,
  maxInstructionsLength: 200_000,
  maxToolDescriptionLength: 20_000,
  maxSkillDescriptionLength: 1_024,
  maxPathLength: 4_096,
  maxReasonLength: 2_000,
} as const;

/** MCP tool name rules: 1–128 characters of letters, digits, `_`, `-`, `.`. */
export const toolNameSchema = z
  .string()
  .regex(
    /^[A-Za-z0-9_.-]{1,128}$/,
    'Tool names have 1–128 letters, digits, "_", "-" or "."',
  );

/**
 * Agent Skills name rules: 1–64 lowercase letters, digits and single hyphens,
 * not starting or ending with a hyphen.
 */
export const skillNameSchema = z
  .string()
  .max(64)
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    'Skill names use lowercase letters, digits and single hyphens',
  );

const pathSchema = z.string().min(1).max(MANIFEST_LIMITS.maxPathLength);

export const manifestToolSchema = z.object({
  name: toolNameSchema,
  title: z.string().min(1).max(200).optional(),
  description: z
    .string()
    .max(MANIFEST_LIMITS.maxToolDescriptionLength)
    .optional(),
});

export const manifestSkillSchema = z.object({
  name: skillNameSchema,
  description: z.string().min(1).max(MANIFEST_LIMITS.maxSkillDescriptionLength),
  /** Path of the skill's `SKILL.md` as the environment's `read` tool sees it. */
  path: pathSchema,
});

/** A plugin or skill the runner skipped, shown to admins with the reason. */
export const manifestInvalidItemSchema = z.object({
  kind: z.enum(['plugin', 'skill']),
  name: z.string().min(1).max(200).optional(),
  path: pathSchema,
  reason: z.string().min(1).max(MANIFEST_LIMITS.maxReasonLength),
});

/**
 * Something the runner loaded but only partly used, shown to admins: for
 * example hooks of an Agent Plugin, which the runner doesn't support.
 */
export const manifestWarningSchema = z.object({
  /** Name of the plugin the warning is about. */
  name: z.string().min(1).max(200).optional(),
  path: pathSchema,
  message: z.string().min(1).max(MANIFEST_LIMITS.maxReasonLength),
});

export const manifestCapabilitiesSchema = z.object({
  files: z.enum(['read-only', 'read-write']),
  shell: z.boolean(),
});

function hasUniqueNames(items: readonly { name: string }[]): boolean {
  return new Set(items.map((item) => item.name)).size === items.length;
}

/** What the host offers; Core can only restrict it further. */
export const environmentManifestSchema = z.object({
  capabilities: manifestCapabilitiesSchema,
  tools: z
    .array(manifestToolSchema)
    .max(MANIFEST_LIMITS.maxTools)
    .refine(hasUniqueNames, 'Tool names must be unique'),
  /** `AGENTS.md` of the working directory, or null when there is none. */
  instructions: z
    .string()
    .max(MANIFEST_LIMITS.maxInstructionsLength)
    .nullable(),
  skills: z
    .array(manifestSkillSchema)
    .max(MANIFEST_LIMITS.maxSkills)
    .refine(hasUniqueNames, 'Skill names must be unique'),
  invalidItems: z
    .array(manifestInvalidItemSchema)
    .max(MANIFEST_LIMITS.maxInvalidItems),
  /** Added after protocol version 1 shipped; older runners leave it out. */
  warnings: z
    .array(manifestWarningSchema)
    .max(MANIFEST_LIMITS.maxWarnings)
    .optional(),
});

export type ManifestTool = z.infer<typeof manifestToolSchema>;
export type ManifestSkill = z.infer<typeof manifestSkillSchema>;
export type ManifestInvalidItem = z.infer<typeof manifestInvalidItemSchema>;
export type ManifestWarning = z.infer<typeof manifestWarningSchema>;
export type ManifestCapabilities = z.infer<typeof manifestCapabilitiesSchema>;
export type EnvironmentManifest = z.infer<typeof environmentManifestSchema>;
