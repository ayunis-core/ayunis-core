import type { OparlEntityType } from './oparl-entity-type.enum';

/** One of the forms an object can arrive in: listed, or embedded in others. */
export interface OparlObjectForm {
  type: OparlEntityType;
  oparlId: string;
  embedded: boolean;
  oparlModified: string | null;
}

/** One form per type and OParl ID: the listed one, else the latest embedded one. */
export function preferredForms<T extends OparlObjectForm>(
  objects: T[],
): Map<OparlEntityType, T[]> {
  const byType = new Map<OparlEntityType, Map<string, T>>();
  for (const object of objects) {
    const ofType = byType.get(object.type) ?? new Map<string, T>();
    byType.set(object.type, ofType);
    const kept = ofType.get(object.oparlId);
    if (!kept || isPreferred(object, kept)) ofType.set(object.oparlId, object);
  }
  return new Map(
    [...byType].map(([type, ofType]) => [type, [...ofType.values()]]),
  );
}

function isPreferred(object: OparlObjectForm, kept: OparlObjectForm): boolean {
  return (
    kept.embedded &&
    (!object.embedded || modifiedTime(object) > modifiedTime(kept))
  );
}

function modifiedTime(object: OparlObjectForm): number {
  return object.oparlModified ? Date.parse(object.oparlModified) : -Infinity;
}
