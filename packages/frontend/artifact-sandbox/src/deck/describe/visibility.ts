/** False for an element that isn't rendered or is fully transparent, with all it contains. */
export function isRendered(element: Element): boolean {
  return element.checkVisibility({ opacityProperty: true });
}

/** Whether the element paints itself: `visibility: hidden` hides only what doesn't override it. */
export function isPainted(element: Element): boolean {
  return element.checkVisibility({
    opacityProperty: true,
    visibilityProperty: true,
  });
}
