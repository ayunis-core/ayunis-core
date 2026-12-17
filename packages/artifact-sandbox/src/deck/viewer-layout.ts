import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { SLIDE_HEIGHT, SLIDE_WIDTH } from '../protocol';

// Thumbnails this far above or below the visible part of the list render
// ahead of the scrolling, as a share of the list's height.
const NEARBY_MARGIN = '100% 0px';
const SCROLL_MARGIN = 8;
// Thumbnails wait until the rail has stopped scrolling for this long.
const SCROLL_PAUSE_MS = 150;

export const THUMBNAIL_CLASS = 'ayunis-deck-thumbnail';

/** Keeps `--slide-scale` on the element at what `scale` computes from it. */
function useScaleVariable<T extends HTMLElement>(
  scale: (element: T) => number,
) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const fit = () =>
      element.style.setProperty('--slide-scale', String(scale(element)));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [scale]);
  return ref;
}

/** The largest scale at which the stage fits the element: letterboxed. */
const letterboxed = (element: HTMLElement) =>
  Math.min(
    element.clientWidth / SLIDE_WIDTH,
    element.clientHeight / SLIDE_HEIGHT,
  );

const thumbnailWidth = (list: HTMLElement) =>
  (list.querySelector(`.${THUMBNAIL_CLASS}`)?.clientWidth ?? 0) / SLIDE_WIDTH;

export function useFitStage() {
  return useScaleVariable<HTMLDivElement>(letterboxed);
}

/** The thumbnails in the list all have the same width. */
export function useFitThumbnails() {
  return useScaleVariable<HTMLOListElement>(thumbnailWidth);
}

/** How far the element is from the visible part of the rail, in pixels. */
function distanceFromView(rail: Element, element: Element): number {
  const view = rail.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  return Math.max(0, box.top - view.bottom, view.top - box.bottom);
}

function closestToView(
  rail: Element,
  elements: ReadonlySet<Element>,
): Element | undefined {
  let closest: Element | undefined;
  let closestDistance = Infinity;
  for (const element of elements) {
    const distance = distanceFromView(rail, element);
    if (distance < closestDistance) {
      closest = element;
      closestDistance = distance;
    }
  }
  return closest;
}

/**
 * Runs a callback in an animation frame once the element has stopped
 * scrolling for a moment. A frame's scroll events fire before its animation
 * frame callbacks, so the check sees the latest scrolling.
 */
function afterScrolling(element: Element) {
  let lastScroll = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  const onScroll = () => {
    lastScroll = performance.now();
  };
  element.addEventListener('scroll', onScroll, { passive: true });
  const run = (callback: () => void) => {
    frame = requestAnimationFrame(() => {
      const sinceScroll = performance.now() - lastScroll;
      if (sinceScroll >= SCROLL_PAUSE_MS) callback();
      else
        timer = setTimeout(() => run(callback), SCROLL_PAUSE_MS - sinceScroll);
    });
  };
  return {
    run,
    stop: () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      element.removeEventListener('scroll', onScroll);
    },
  };
}

/**
 * Adds the thumbnails that came near the rail's visible part one at a time,
 * the closest first, each once the one before has committed, and none while
 * the rail scrolls.
 */
function thumbnailQueue(
  rail: Element,
  attribute: string,
  add: (id: string) => void,
) {
  const pending = new Set<Element>();
  const added = new Set<string>();
  const idle = afterScrolling(rail);
  let waiting = false;
  let committing = false;
  const idOf = (element: Element) => element.getAttribute(attribute) ?? '';
  const addClosest = () => {
    waiting = false;
    const next = closestToView(rail, pending);
    if (!next) return;
    pending.delete(next);
    added.add(idOf(next));
    committing = true;
    add(idOf(next));
  };
  const schedule = () => {
    if (committing || waiting || pending.size === 0) return;
    waiting = true;
    idle.run(addClosest);
  };
  return {
    update: (records: readonly IntersectionObserverEntry[]) => {
      for (const { target, isIntersecting } of records) {
        if (!isIntersecting) pending.delete(target);
        else if (!added.has(idOf(target))) pending.add(target);
      }
      schedule();
    },
    committed: () => {
      committing = false;
      schedule();
    },
    stop: idle.stop,
  };
}

/**
 * The IDs, in `attribute`, of the thumbnails to render: those that came near
 * the visible part of the rail. Each renders in a transition and a task of
 * its own, so no frame waits for a batch of slides, and they wait while the
 * rail scrolls, so scrolling stays smooth. Once rendered, a thumbnail stays,
 * so scrolling back doesn't render it again.
 */
export function useNearbyThumbnails(
  rail: HTMLElement | null,
  attribute: string,
): ReadonlySet<string> {
  const [near, setNear] = useState<ReadonlySet<string>>(() => new Set());
  const committedRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (!rail) return;
    const queue = thumbnailQueue(rail, attribute, (id) =>
      startTransition(() => setNear((previous) => new Set(previous).add(id))),
    );
    committedRef.current = queue.committed;
    const observer = new IntersectionObserver(queue.update, {
      root: rail,
      rootMargin: NEARBY_MARGIN,
    });
    for (const thumbnail of rail.querySelectorAll(`[${attribute}]`)) {
      observer.observe(thumbnail);
    }
    return () => {
      observer.disconnect();
      queue.stop();
      committedRef.current = () => undefined;
    };
  }, [rail, attribute]);
  useEffect(() => committedRef.current(), [near]);
  return near;
}

/**
 * Scrolls the rail, and only the rail, so the current thumbnail shows. A
 * hidden rail (presenting) has no layout to scroll; it catches up when it
 * shows again.
 */
export function useKeepThumbnailInView(
  rail: HTMLElement | null,
  current: number,
  hidden: boolean,
): void {
  useLayoutEffect(() => {
    // Only the rail's own rows: slides in rendered thumbnails have lists too.
    const item =
      rail?.querySelectorAll<HTMLElement>(':scope > ol > li')[current];
    if (!rail || !item || hidden) return;
    const top = item.offsetTop - SCROLL_MARGIN;
    const bottom = item.offsetTop + item.offsetHeight + SCROLL_MARGIN;
    if (top < rail.scrollTop) {
      rail.scrollTop = top;
    } else if (bottom > rail.scrollTop + rail.clientHeight) {
      rail.scrollTop = bottom - rail.clientHeight;
    }
  }, [rail, current, hidden]);
}
