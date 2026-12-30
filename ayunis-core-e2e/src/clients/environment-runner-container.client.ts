import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { config } from "../config";

const execFileAsync = promisify(execFile);

/**
 * The environment runner image built from apps/environment-runner (CI builds
 * it in the e2e workflow; locally
 * `docker build -f apps/environment-runner/Dockerfile --target runtime -t environment-runner:e2e .`).
 */
const IMAGE =
  process.env.E2E_ENVIRONMENT_RUNNER_IMAGE ?? "environment-runner:e2e";

/**
 * `host` (CI) shares the Docker host's network, so the runner reaches the
 * backend on localhost and starting it changes no Docker network: in CI,
 * containers on the default bridge made other tests' requests to the backend
 * hang for minutes. Unset (local Docker in a VM, which has no host network
 * of the Mac), it reaches the backend through `host.docker.internal`.
 */
const HOST_NETWORK = process.env.E2E_ENVIRONMENT_RUNNER_NETWORK === "host";
const DOCKER_HOST = "host.docker.internal";

/**
 * Working directory of the fixture environment: `AGENTS.md`, the skill
 * `beschluss-suche`, `beschluesse-2024.md` (the decision on the outdoor pool)
 * and `ansprechpartner` (a contact person with an email address).
 */
export const FIXTURE_WORKSPACE = fileURLToPath(
  new URL("../../fixtures/remote-environment", import.meta.url),
);

/** Host configuration that switches the shell on, files still read-only. */
const SHELL_CONFIG = fileURLToPath(
  new URL("../../fixtures/remote-environment-config/shell.yaml", import.meta.url),
);

async function docker(...args: string[]): Promise<string> {
  const { stdout } = await execFileAsync("docker", args, {
    maxBuffer: 16 * 1024 * 1024,
  });
  return stdout;
}

export interface RunnerContainer {
  readonly name: string;
  logs(): Promise<string>;
  remove(): Promise<void>;
}

export interface RunnerOptions {
  /** Switches the shell on; otherwise the default host configuration keeps it off. */
  readonly shell?: boolean;
}

/**
 * Starts a real environment runner that connects to the backend at `apiURL`
 * with the setup token, with the fixture working directory mounted
 * read-only and the default host configuration: files read-only, shell off.
 */
export async function startRunnerContainer(
  setupToken: string,
  apiURL = config.apiURL,
  options: RunnerOptions = {},
): Promise<RunnerContainer> {
  const name = `ayunis-e2e-environment-${randomUUID().slice(0, 8)}`;
  const port = new URL(apiURL).port;
  const network = HOST_NETWORK
    ? ["--network", "host"]
    : [`--add-host=${DOCKER_HOST}:host-gateway`];
  const host = HOST_NETWORK ? "localhost" : DOCKER_HOST;
  await docker(
    "run",
    "--detach",
    "--name",
    name,
    ...network,
    "--env",
    `AYUNIS_API_URL=http://${host}:${port}/api`,
    "--env",
    `AYUNIS_SETUP_TOKEN=${setupToken}`,
    "--volume",
    `${FIXTURE_WORKSPACE}:/workspace:ro`,
    ...(options.shell
      ? ["--volume", `${SHELL_CONFIG}:/etc/environment-runner/config.yaml:ro`]
      : []),
    IMAGE,
  );
  return {
    name,
    logs: async () => {
      const { stdout, stderr } = await execFileAsync("docker", ["logs", name]);
      return `${stdout}${stderr}`;
    },
    remove: async () => {
      await docker("rm", "--force", name).catch(() => undefined);
    },
  };
}
