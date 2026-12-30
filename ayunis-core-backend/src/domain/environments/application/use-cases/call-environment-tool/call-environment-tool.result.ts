export interface CallEnvironmentToolResult {
  /** The tool ran but reported a failure, such as a refusal by the host. */
  readonly isError: boolean;
  /** Text blocks as they are, any other content block as JSON. */
  readonly text: string;
}
