import type { UUID } from 'crypto';
import type { JSONSchema } from 'json-schema-to-ts';
import { validateToolParams } from 'src/common/validators/tool-params.validator';
import { Tool } from 'src/domain/tools/domain/tool.entity';
import { ToolType } from 'src/domain/tools/domain/value-objects/tool-type.enum';

export interface ActivatableMcpIntegration {
  /** The name the catalog lists the integration by. */
  readonly key: string;
  readonly id: UUID;
}

interface ActivateMcpToolParameters {
  integrations: string[];
}

function buildParameters(keys: string[]): JSONSchema {
  return {
    type: 'object' as const,
    properties: {
      integrations: {
        type: 'array' as const,
        description:
          'The names of the integrations to activate, exactly as listed in <available_integrations>.',
        items: { type: 'string' as const, enum: keys },
        minItems: 1,
      },
    },
    required: ['integrations'],
    additionalProperties: false,
  } as const satisfies JSONSchema;
}

export class ActivateMcpTool extends Tool {
  /** Catalog key → integration id of the integrations the run could activate. */
  constructor(public readonly integrationIdsByKey: ReadonlyMap<string, UUID>) {
    super({
      name: ToolType.ACTIVATE_MCP,
      description:
        'Activate integrations listed in <available_integrations> for this chat. Their tools become available once this call has returned and stay available for the rest of this chat.',
      parameters: buildParameters([...integrationIdsByKey.keys()]),
      type: ToolType.ACTIVATE_MCP,
    });
  }

  /**
   * Rejects keys the run cannot activate (unknown, unusable or already
   * active) with the keys it can, so the model can correct the call.
   */
  validateParams(params: Record<string, unknown>): ActivateMcpToolParameters {
    const requested = params.integrations;
    if (Array.isArray(requested)) {
      const invalid = requested.filter(
        (key) => typeof key !== 'string' || !this.integrationIdsByKey.has(key),
      );
      if (invalid.length > 0) {
        const valid =
          this.integrationIdsByKey.size > 0
            ? [...this.integrationIdsByKey.keys()].join(', ')
            : 'none, every integration is active';
        throw new Error(
          `These integrations cannot be activated: ${invalid.map(String).join(', ')}. Valid integrations: ${valid}.`,
        );
      }
    }
    return validateToolParams<ActivateMcpToolParameters>(
      this.parameters,
      params,
    );
  }

  /** The requested integrations, each once, in request order. */
  integrationsFor(
    params: ActivateMcpToolParameters,
  ): ActivatableMcpIntegration[] {
    return [...new Set(params.integrations)].flatMap((key) => {
      const id = this.integrationIdsByKey.get(key);
      return id ? [{ key, id }] : [];
    });
  }

  get returnsPii(): boolean {
    return false;
  }
}
