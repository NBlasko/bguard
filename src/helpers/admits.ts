import { ctxSymbol } from './constants';
import type { CommonSchema } from '../core';

/**
 * Whether a schema takes `null` or `undefined`, by its own flag or, for a union, by that of a member.
 *
 * A union with a nullable member infers `| null`, but only the union's own flag used to be read, so it
 * rejected a value its type allows. A member's `default()` does not count: it says what that member would
 * supply, not that the union may be left out.
 */
export function _admits(schema: CommonSchema, flag: 'isNullable' | 'isOptional'): boolean {
  const schemaData = schema[ctxSymbol];
  return Boolean(schemaData[flag] || schemaData.union?.some((member) => _admits(member, flag)));
}
