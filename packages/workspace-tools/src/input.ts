import { ToolFailure } from './tool-failure';

/**
 * Input checks matching the tools' JSON schemas, for hosts that pass model
 * input through unvalidated. `null` counts as an omitted optional property.
 */
export class ToolInput {
  private constructor(
    private readonly tool: string,
    private readonly values: Readonly<Record<string, unknown>>,
  ) {}

  static parse(
    tool: string,
    input: unknown,
    allowedKeys: readonly string[],
  ): ToolInput {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw invalid(tool, 'the input must be an object');
    }
    const values = input as Record<string, unknown>;
    const unknownKeys = Object.keys(values).filter(
      (key) => !allowedKeys.includes(key),
    );
    if (unknownKeys.length > 0) {
      throw invalid(tool, `unknown properties: ${unknownKeys.join(', ')}`);
    }
    return new ToolInput(tool, values);
  }

  string(key: string, options: { nonEmpty: boolean }): string {
    return requireString(this.tool, key, this.values[key], options.nonEmpty);
  }

  optionalPositiveInteger(key: string): number | undefined {
    const value = this.values[key];
    if (value === undefined || value === null) return undefined;
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
      throw invalid(this.tool, `${key} must be a positive integer`);
    }
    return value;
  }

  optionalPositiveNumber(key: string): number | undefined {
    const value = this.values[key];
    if (value === undefined || value === null) return undefined;
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      throw invalid(this.tool, `${key} must be a positive number`);
    }
    return value;
  }

  array(key: string): readonly unknown[] {
    const value = this.values[key];
    if (!Array.isArray(value) || value.length === 0) {
      throw invalid(this.tool, `${key} must be a non-empty array`);
    }
    return value;
  }

  nested(key: string, value: unknown, allowedKeys: readonly string[]) {
    return ToolInput.parse(`${this.tool}: ${key}`, value, allowedKeys);
  }
}

function requireString(
  tool: string,
  key: string,
  value: unknown,
  nonEmpty: boolean,
): string {
  if (typeof value !== 'string') {
    throw invalid(tool, `${key} must be a string`);
  }
  if (nonEmpty && value.length === 0) {
    throw invalid(tool, `${key} must not be empty`);
  }
  return value;
}

function invalid(tool: string, reason: string): ToolFailure {
  return new ToolFailure(
    'invalid_input',
    `Invalid input for ${tool}: ${reason}.`,
  );
}
