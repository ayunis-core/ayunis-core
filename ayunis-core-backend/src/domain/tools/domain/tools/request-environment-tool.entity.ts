import type { UUID } from 'crypto';
import type { JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

interface RequestEnvironmentToolParameters {
  name: string;
}

export interface RequestableEnvironment {
  /** The catalog key the call names, see {@link requestableEnvironmentKey}. */
  readonly key: string;
  readonly name: string;
  readonly id: UUID;
}

const ID_SUFFIX_LENGTH = 8;
const KEY_PATTERN = /^(.*) \(([0-9a-f]{8})\)$/;

/**
 * How the catalog and the call name an environment: its name followed by the
 * first characters of its id. A call waits for confirmation with this key
 * only, so the id part keeps it bound to the environment it was made for: if
 * that one is renamed and another takes its name, the key no longer resolves.
 */
export function requestableEnvironmentKey(name: string, id: UUID): string {
  return `${name} (${id.slice(0, ID_SUFFIX_LENGTH)})`;
}

function nameOfKey(key: string): string {
  return KEY_PATTERN.exec(key)?.[1] ?? key;
}

function buildParameters(names: string[]): JSONSchema {
  return {
    type: 'object' as const,
    properties: {
      name: {
        type: 'string' as const,
        description:
          'The environment, exactly as its name is listed in <available_environments>.',
        enum: names,
      },
    },
    required: ['name'],
    additionalProperties: false,
  } as const satisfies JSONSchema;
}

/**
 * Asks the user to let this chat use one of the remote environments the run
 * offers. Every call waits for the user's confirmation.
 */
export class RequestEnvironmentTool extends Tool {
  /** Catalog key → id of the environments the run offers. */
  constructor(public readonly environmentIdsByKey: ReadonlyMap<string, UUID>) {
    super({
      name: ToolType.REQUEST_ENVIRONMENT,
      description:
        'Ask the user to let this chat use a remote environment listed in <available_environments>. The user confirms or declines; once confirmed, the environment stays attached to this chat.',
      parameters: buildParameters([...environmentIdsByKey.keys()]),
      type: ToolType.REQUEST_ENVIRONMENT,
    });
  }

  /** Rejects keys the run does not offer, listing those it does. */
  validateParams(
    params: Record<string, unknown>,
  ): RequestEnvironmentToolParameters {
    const requested = params.name;
    if (
      typeof requested === 'string' &&
      !this.environmentIdsByKey.has(requested)
    ) {
      throw new Error(
        `The environment "${requested}" cannot be requested. Valid environments: ${[...this.environmentIdsByKey.keys()].join(', ')}.`,
      );
    }
    return validateToolParams<RequestEnvironmentToolParameters>(
      this.parameters,
      params,
    );
  }

  environmentFor(
    params: RequestEnvironmentToolParameters,
  ): RequestableEnvironment {
    const id = this.environmentIdsByKey.get(params.name);
    if (!id) {
      throw new Error(`The environment "${params.name}" cannot be requested.`);
    }
    return { key: params.name, name: nameOfKey(params.name), id };
  }

  get returnsPii(): boolean {
    return false;
  }
}
