/**
 * Reads a property of the input, without finding what every object inherits.
 *
 * `{}.constructor` is the `Object` function, so a declared property of that name was never absent: an
 * optional one was reported as having the wrong type. Other inherited properties are still read, since a
 * class instance keeps its getters on the prototype.
 */
export function _readProperty(target: object, key: string): unknown {
  if (key in Object.prototype && !Object.prototype.hasOwnProperty.call(target, key)) return undefined;

  return (target as Record<string, unknown>)[key];
}
