/**
 * Deep structural equality helper that ignores volatile timestamp keys (e.g. `updatedAt`)
 * so no-op state updates never trigger redundant React renders, storage writes, or cloud syncs.
 */
export function deepEqualIgnoringKeys(
  a: unknown,
  b: unknown,
  ignoredKeys: ReadonlySet<string> = new Set(['updatedAt'])
): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (typeof a !== 'object') return false;

  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqualIgnoringKeys(a[i], b[i], ignoredKeys)) return false;
    }
    return true;
  }

  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const keysA = Object.keys(objA).filter((k) => !ignoredKeys.has(k));
  const keysB = Object.keys(objB).filter((k) => !ignoredKeys.has(k));

  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(objB, key)) return false;
    if (!deepEqualIgnoringKeys(objA[key], objB[key], ignoredKeys)) return false;
  }
  return true;
}
