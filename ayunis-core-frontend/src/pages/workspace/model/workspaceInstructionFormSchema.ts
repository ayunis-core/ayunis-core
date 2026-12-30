import * as z from 'zod';

/** As `UpdateWorkspaceInstructionDto` allows. */
export const WORKSPACE_INSTRUCTION_MAX_LENGTH = 10_000;

export function workspaceInstructionFormSchema(t: (key: string) => string) {
  return z.object({
    instruction: z
      .string()
      .trim()
      .max(
        WORKSPACE_INSTRUCTION_MAX_LENGTH,
        t('context.instructions.validation.instruction.maxLength'),
      ),
  });
}

export type WorkspaceInstructionFormValues = z.infer<
  ReturnType<typeof workspaceInstructionFormSchema>
>;
