import type { OpenAPIObject, PathItemObject } from '@nestjs/swagger';
import { SURFACE_REGISTRY, TOKEN_SURFACES } from 'src/config/surface-registry';

const methods = [
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
] as const;

function referencedSchemas(
  value: unknown,
  found = new Set<string>(),
): Set<string> {
  if (!value || typeof value !== 'object') return found;
  for (const [key, child] of Object.entries(value)) {
    if (key === '$ref' && typeof child === 'string') {
      const prefix = '#/components/schemas/';
      if (child.startsWith(prefix)) found.add(child.slice(prefix.length));
    } else {
      referencedSchemas(child, found);
    }
  }
  return found;
}

function embeddedPath(path: PathItemObject, scopes: ReadonlySet<string>) {
  const selected: PathItemObject = {};
  for (const method of methods) {
    const operation = path[method];
    const scope: unknown = (
      operation as { 'x-surface-scope'?: unknown } | undefined
    )?.['x-surface-scope'];
    const bootstrap = (
      operation as { 'x-embedded-bootstrap'?: boolean } | undefined
    )?.['x-embedded-bootstrap'];
    if (
      bootstrap === true ||
      (typeof scope === 'string' && scopes.has(scope))
    ) {
      selected[method] = operation;
    }
  }
  if (!Object.keys(selected).length) return undefined;
  if (path.parameters) selected.parameters = path.parameters;
  if (path.servers) selected.servers = path.servers;
  return selected;
}

export function createEmbeddedApiDocument(full: OpenAPIObject): OpenAPIObject {
  const document = structuredClone(full);
  const scopes = new Set<string>(
    TOKEN_SURFACES.flatMap((id) => [...SURFACE_REGISTRY[id].scopes]),
  );
  document.paths = {};
  for (const [url, path] of Object.entries(full.paths)) {
    const selected = embeddedPath(path, scopes);
    if (selected) document.paths[url] = structuredClone(selected);
  }
  const schemas = full.components?.schemas ?? {};
  const reachable = referencedSchemas(document.paths);
  for (const name of reachable) referencedSchemas(schemas[name], reachable);
  document.components = {
    ...document.components,
    schemas: Object.fromEntries(
      Object.entries(schemas).filter(([name]) => reachable.has(name)),
    ),
  };
  document.info.title = 'Ayunis Embedded API';
  return document;
}
