import { resolveComponent } from '../component';
import type { EvaluatedModule } from '../evaluate';
import { describeError } from '../messages';
import type { SandboxSlide } from '../protocol';
import { compileSlides } from './compile-slides';
import type { DeckSlide } from './slide-stage';

/** Runs the slides' factories, all from one script; see `evaluateModules`. */
export type EvaluateFactories = (
  factories: readonly string[],
) => Promise<(EvaluatedModule | Error)[]>;

function toDeckSlide(
  id: string,
  evaluated: EvaluatedModule | Error | undefined,
): DeckSlide {
  try {
    if (evaluated === undefined) throw new Error('The slide was not run.');
    if (evaluated instanceof Error) throw evaluated;
    return {
      id,
      component: resolveComponent(evaluated.exports, evaluated.app),
    };
  } catch (error) {
    return { id, error: describeError(error) };
  }
}

/**
 * Compiles every slide on its own and runs those that compiled. A slide that
 * fails gets its error; the others are unaffected, unless the one script
 * that runs them fails as a whole.
 */
export async function loadDeck(
  slides: readonly SandboxSlide[],
  evaluate: EvaluateFactories,
): Promise<DeckSlide[]> {
  const compiled = compileSlides(slides);
  const runnable = compiled.flatMap((slide) =>
    'factory' in slide ? [slide] : [],
  );
  let evaluated: (EvaluatedModule | Error)[] = [];
  if (runnable.length > 0) {
    try {
      evaluated = await evaluate(runnable.map((slide) => slide.factory));
    } catch (error) {
      evaluated = runnable.map(() =>
        error instanceof Error ? error : new Error(String(error)),
      );
    }
  }
  let next = 0;
  return compiled.map((slide) =>
    'error' in slide
      ? { id: slide.id, error: describeError(slide.error) }
      : toDeckSlide(slide.id, evaluated[next++]),
  );
}
