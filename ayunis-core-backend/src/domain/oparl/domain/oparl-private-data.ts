import { OparlEntityType } from './oparl-entity-type.enum';
import { OPARL_TYPE_SPECS } from './oparl-type-specs';

/**
 * Removed wherever such an object appears: a person's contact data
 * (AYC-2057), and an organization's address, which for a small body such as
 * an Ortsbeirat is its chair's home (AYC-2066).
 */
const PRIVATE_PROPERTIES = new Map<OparlEntityType, string[]>([
  [OparlEntityType.PERSON, ['email', 'phone', 'location', 'locationObject']],
  [OparlEntityType.ORGANIZATION, ['location', 'locationObject']],
]);
const TYPE_NAMES = new Map<string, OparlEntityType>([
  ['Person', OparlEntityType.PERSON],
  ['Organization', OparlEntityType.ORGANIZATION],
]);
/** Objects and arrays both count as a level; what lies deeper is returned as it is. */
const MAX_DEPTH = 8;

/**
 * A deep copy of an object of the type without persons' contact data and
 * organizations' addresses, also in what it embeds.
 */
export function withoutPrivateData(
  value: unknown,
  type: OparlEntityType,
): unknown {
  return sanitize(value, type, 0);
}

function sanitize(
  value: unknown,
  type: OparlEntityType | null,
  depth: number,
): unknown {
  if (Array.isArray(value))
    return value.map((item) => sanitize(item, type, depth + 1));
  if (typeof value !== 'object' || value === null || depth > MAX_DEPTH)
    return value;
  const removed = privateProperties(value, type);
  const copy: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (removed.includes(key)) continue;
    copy[key] = sanitize(item, embeddedType(type, key), depth + 1);
  }
  return copy;
}

/** By the expected type, or by the object's own `type` where it is embedded somewhere unexpected. */
function privateProperties(
  value: { type?: unknown },
  type: OparlEntityType | null,
): string[] {
  const named =
    typeof value.type === 'string'
      ? TYPE_NAMES.get(value.type.split('/').pop() ?? '')
      : undefined;
  return [
    ...((type && PRIVATE_PROPERTIES.get(type)) ?? []),
    ...((named && PRIVATE_PROPERTIES.get(named)) ?? []),
  ];
}

function embeddedType(
  type: OparlEntityType | null,
  key: string,
): OparlEntityType | null {
  if (!type) return null;
  const spec = OPARL_TYPE_SPECS[type];
  return (
    spec.refs.find((r) => r.source === key)?.target ??
    spec.joins.find((j) => j.source === key)?.target ??
    spec.children.find((c) => c.source === key)?.type ??
    null
  );
}
