import { parse } from 'acorn';
import { compileModule } from '../compile';
import { moduleFactory } from '../evaluate';
import type { SandboxSlide } from '../protocol';

export type CompiledSlide =
  | { readonly id: string; readonly factory: string }
  | { readonly id: string; readonly error: Error };

function lineOf(error: unknown): number | undefined {
  const loc = (error as { loc?: { line?: unknown } }).loc;
  return typeof loc?.line === 'number' ? loc.line : undefined;
}

/**
 * Sucrase only parses as far as its transforms need, so code it accepts can
 * still be invalid for the browser, such as a `const` declared twice. All
 * slides run from one script, where that would stop every slide, so each
 * factory is parsed here with the browser's rules first.
 */
function checkSyntax(factory: string): void {
  try {
    parse(`(${factory})`, { ecmaVersion: 'latest', sourceType: 'script' });
  } catch (error) {
    const line = lineOf(error);
    const message = error instanceof Error ? error.message : String(error);
    // The factory's first line is its own; the slide's code starts below.
    throw new SyntaxError(
      line === undefined
        ? message
        : message.replace(/ \(\d+:\d+\)$/, ` (line ${line - 1})`),
      { cause: error },
    );
  }
}

/** Compiles each slide on its own, so a syntax error breaks only its slide. */
export function compileSlides(
  slides: readonly SandboxSlide[],
): CompiledSlide[] {
  return slides.map(({ id, code }) => {
    try {
      const factory = moduleFactory(compileModule(code));
      checkSyntax(factory);
      return { id, factory };
    } catch (error) {
      return {
        id,
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  });
}
