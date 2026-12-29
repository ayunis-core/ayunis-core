import { z } from 'zod';

/** The image's command user and the group it shares with the runner user. */
const IMAGE_COMMAND_USER = { uid: 10002, gid: 10000 } as const;
/**
 * The image's user for stdio MCP servers of plugins. Its group may enter the
 * state directory to reach the plugins' data; the command user's group may not.
 */
const IMAGE_PLUGIN_USER = { uid: 10003, gid: 10003 } as const;
/** The command user's home in the image; `environment.set` can override it. */
export const IMAGE_COMMAND_HOME = '/home/command';

const ENV_NAME = /^[A-Za-z_]\w*$/;
const envNameSchema = z
  .string()
  .regex(ENV_NAME, 'Environment variable names use letters, digits and "_"');

/**
 * Variables that carry the runner's own settings or credentials (a proxy URL
 * may contain a password). Commands must never inherit them.
 */
const RUNNER_VARIABLE = /^(AYUNIS_|ENVIRONMENT_RUNNER_|NODE_)/i;
const PROXY_VARIABLE = /^(HTTP|HTTPS|ALL|NO)_PROXY$/i;

const inheritableNameSchema = envNameSchema.refine(
  (name) => !RUNNER_VARIABLE.test(name) && !PROXY_VARIABLE.test(name),
  {
    error: (issue) =>
      `${String(issue.input)} belongs to the runner's own settings and is never passed on to commands. Set a value under shell.environment.set if commands need one.`,
  },
);

const commandPatternSchema = z
  .string()
  .min(1)
  .refine(isValidPattern, {
    error: (issue) =>
      `${String(issue.input)} is not a valid regular expression`,
  });

function isValidPattern(source: string): boolean {
  try {
    new RegExp(source);
    return true;
  } catch {
    return false;
  }
}

const userIdSchema = z
  .number()
  .int()
  .min(0)
  .max(2 ** 32 - 2);

const shellSchema = z.strictObject({
  enabled: z.boolean().default(false),
  /** Regular expressions; when any are set, a command must match one. */
  allowedCommands: z.array(commandPatternSchema).default([]),
  /** Regular expressions; a matching command is refused before it runs. */
  forbiddenCommands: z.array(commandPatternSchema).default([]),
  /** Upper limit for every command, also when the AI sets no timeout. */
  maxTimeoutSeconds: z.number().positive().max(86_400).default(300),
  commandUser: z
    .strictObject({ uid: userIdSchema, gid: userIdSchema })
    .default(IMAGE_COMMAND_USER),
  environment: z
    .strictObject({
      inherit: z.array(inheritableNameSchema).default(['LANG', 'LC_ALL', 'TZ']),
      set: z.record(envNameSchema, z.string()).default({}),
    })
    .prefault({}),
});

/**
 * The host's YAML configuration. Unknown keys are rejected so a typo can't
 * silently leave a limit unset. Defaults are the safe choice: files
 * read-only, shell off.
 */
export const configFileSchema = z.strictObject({
  workingDirectory: z.string().min(1).default('/workspace'),
  files: z.enum(['read-only', 'read-write']).default('read-only'),
  shell: shellSchema.prefault({}),
  /** Absolute paths of Agent Plugin directories. */
  plugins: z.array(z.string().min(1)).default([]),
  /** The OS user that runs the plugins' stdio MCP servers. */
  pluginUser: z
    .strictObject({ uid: userIdSchema, gid: userIdSchema })
    .default(IMAGE_PLUGIN_USER),
});
