export const ENVIRONMENT_RUNNER_IMAGE =
  'ghcr.io/ayunis-core/environment-runner:latest';

export const WORKING_DIRECTORY_PLACEHOLDER = '/path/to/working-directory';

/** The absolute URL of Core's API, which the runner connects to. */
export function resolveApiUrl(apiBaseUrl: string, origin: string): string {
  const url = new URL(apiBaseUrl, origin).href;
  return url.endsWith('/') ? url.slice(0, -1) : url;
}

/**
 * One container and state volume per environment, named after it, so several
 * environments can run on the same host.
 */
export function buildInstallCommand({
  apiUrl,
  environmentId,
  setupToken,
}: {
  apiUrl: string;
  environmentId: string;
  setupToken: string;
}): string {
  const name = `ayunis-environment-${environmentId.slice(0, 8)}`;
  return [
    `docker run -d --name ${name} --restart unless-stopped`,
    `  -e AYUNIS_API_URL=${apiUrl}`,
    `  -e AYUNIS_SETUP_TOKEN=${setupToken}`,
    `  -v ${name}:/var/lib/environment-runner`,
    `  -v ${WORKING_DIRECTORY_PLACEHOLDER}:/workspace`,
    `  ${ENVIRONMENT_RUNNER_IMAGE}`,
  ].join(' \\\n');
}
