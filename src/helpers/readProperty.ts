/**
 * Reads a property of the input, without finding what every object inherits.
 *
 * `{}.constructor` is the `Object` function, so a declared property of that name was never absent: an
 * optional one was reported as having the wrong type. Other inherited properties are still read, since a
 * class instance keeps its getters on the prototype.
 */
export function _readProperty(target: object, key: string): unknown {
  if (key in Object.prototype && isFromRoot(target, key)) return undefined;

  return (target as Record<string, unknown>)[key];
}

/**
 * Whether a property comes from the end of the prototype chain rather than from the object or a class. Told
 * by position, not by comparing with `Object.prototype`, which is another object in another realm.
 */
function isFromRoot(target: object, key: string): boolean {
  let holder: object | null = target;
  while (holder && !Object.prototype.hasOwnProperty.call(holder, key)) holder = Object.getPrototypeOf(holder);

  return holder !== target && (holder === null || Object.getPrototypeOf(holder) === null);
}
