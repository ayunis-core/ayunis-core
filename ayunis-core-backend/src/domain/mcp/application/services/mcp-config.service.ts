import { Injectable } from '@nestjs/common';
import { McpCredentialEncryptionPort } from 'src/domain/mcp/application/ports/mcp-credential-encryption.port';
import {
  type MergedConfigValues,
  mergeOrgConfigValues,
} from 'src/domain/mcp/domain/config-value-merge';
import {
  assertRequiredConfigValues,
  type ConfigField,
} from 'src/domain/mcp/domain/value-objects/integration-config-schema';

/**
 * Encrypts the secret config values of schema-configured integrations. Which
 * value wins is decided in `domain/config-value-merge.ts`.
 */
@Injectable()
export class McpConfigService {
  constructor(
    private readonly credentialEncryption: McpCredentialEncryptionPort,
  ) {}

  /**
   * Encrypts values for fields marked as type 'secret'.
   * Non-secret field values are passed through unchanged.
   */
  async encryptSecretFields(
    fields: ConfigField[],
    values: Record<string, string>,
  ): Promise<Record<string, string>> {
    const secretKeys = new Set(
      fields.filter((f) => f.type === 'secret').map((f) => f.key),
    );
    return this.encryptPlaintextSecrets({
      values,
      plaintextSecretKeys: Object.keys(values).filter((key) =>
        secretKeys.has(key),
      ),
    });
  }

  async mergeForUpdate(
    existingValues: Record<string, string>,
    providedValues: Record<string, string>,
    orgFields: ConfigField[],
  ): Promise<Record<string, string>> {
    const merged = mergeOrgConfigValues(
      existingValues,
      providedValues,
      orgFields,
    );
    assertRequiredConfigValues(orgFields, merged.values);
    return this.encryptPlaintextSecrets(merged);
  }

  async encryptPlaintextSecrets({
    values,
    plaintextSecretKeys,
  }: MergedConfigValues): Promise<Record<string, string>> {
    const encrypted = { ...values };
    for (const key of plaintextSecretKeys) {
      encrypted[key] = await this.credentialEncryption.encrypt(values[key]);
    }
    return encrypted;
  }
}
