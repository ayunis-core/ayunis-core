import {
  deckKeyAction,
  isTypingTarget,
  type DeckNavigation,
  type SandboxSlide,
} from '@ayunis/artifact-sandbox/srcdoc';
import { useRef, useState, type KeyboardEvent } from 'react';
import {
  currentSlideIndex,
  navigationTarget,
  type ChosenSlide,
} from '@/widgets/deck-viewer/lib/deckNavigation';
import { usePresentation } from '@/widgets/deck-viewer/lib/usePresentation';

/**
 * Which slide the deck viewer shows, and whether it presents it. The chosen
 * slide outlives a version switch: each version shows it where it still
 * exists. Navigation comes from the viewer's controls, from keys pressed
 * in the app (`onKeyDown`) and from the sandbox's `deck-navigate`.
 */
export function useDeckView(slides: readonly SandboxSlide[] | null) {
  const [chosen, setChosen] = useState<ChosenSlide | null>(null);
  const current = slides ? currentSlideIndex(slides, chosen) : 0;
  const presentationRef = useRef<HTMLDivElement>(null);
  const presentation = usePresentation(presentationRef);

  const navigate = (request: DeckNavigation) => {
    if ('exit' in request) {
      presentation.stop();
      return;
    }
    if (!slides) return;
    // Steps count from the latest choice, so quick keys aren't lost.
    setChosen((previous) => {
      const target = navigationTarget(
        slides,
        currentSlideIndex(slides, previous),
        request,
      );
      if (target === null) return previous;
      return { id: slides[target].id, position: target };
    });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (isTypingTarget(event.target)) return;
    const action = deckKeyAction(event.key, presentation.presenting);
    if (!action) return;
    event.preventDefault();
    navigate(action);
  };

  return {
    current,
    currentSlideId: slides?.at(current)?.id,
    presenting: presentation.presenting,
    startPresenting: presentation.start,
    presentationRef,
    navigate,
    onKeyDown,
  };
}
