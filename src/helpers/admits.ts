import { ctxSymbol } from './constants';
import type { CommonSchema } from '../core';

/**
 * Whether a schema takes `null` or `undefined`, by its own flag or, for a union, by that of a member.
 *
 * A union with a nullable member infers `| null`, but only the union's own flag used to be read, so it
 * rejected a value its type allows. A schema with a `default()` does not take undefined, it replaces it;
 * and a member's default does not make the union optional, so nothing under one counts either.
 */
export function _admits(schema: CommonSchema, flag: 'isNullable' | 'isOptional'): boolean {
  const schemaData = schema[ctxSymbol];
  if (flag === 'isOptional' && schemaData.defaultValue !== undefined) return false;
  return Boolean(schemaData[flag] || schemaData.union?.some((member) => _admits(member, flag)));
}
