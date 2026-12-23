import { ctxSymbol } from './constants';
import { _resolveLazy } from './resolveLazy';
import type { CommonSchema } from '../core';

/**
 * Whether a schema takes `null` or `undefined`: by its own flag, by that of a member of a union, or by that
 * of the schema behind a `lazy`.
 *
 * A union with a nullable member infers `| null`, but only the union's own flag used to be read, so it
 * rejected a value its type allows. A schema with a `default()` does not take undefined, it replaces it;
 * and a member's default does not make the union optional, so nothing under one counts either.
 *
 * `visited` holds the names of the lazy schemas already followed. A union may reach itself through one
 * without consuming any input, and what it takes is then decided by its other members. By name, because a
 * getter may build a new schema on every call.
 */
export function _admits(
  schema: CommonSchema,
  flag: 'isNullable' | 'isOptional',
  visited: readonly string[] = [],
): boolean {
  const schemaData = schema[ctxSymbol];
  if (flag === 'isOptional' && schemaData.defaultValue !== undefined) return false;
  if (schemaData[flag]) return true;
  if (schemaData.union) return schemaData.union.some((member) => _admits(member, flag, visited));

  const { lazy } = schemaData;
  if (!lazy || visited.includes(lazy.typeName) || (flag === 'isOptional' && lazy.isRequired)) return false;

  return _admits(_resolveLazy(lazy), flag, [...visited, lazy.typeName]);
}

/**
 * Whether the TYPE of a property lets it be left out. As `InferType`, this does not look behind a `lazy`,
 * whose type is the one it was given.
 */
export function _mayBeAbsent(schema: CommonSchema): boolean {
  const schemaData = schema[ctxSymbol];
  if (schemaData.defaultValue !== undefined) return false;

  return Boolean(schemaData.isOptional || schemaData.union?.some(_mayBeAbsent));
}
