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
export function _admits(schema: CommonSchema, flag: NullishFlag): boolean {
  // Asked first without following any lazy schema: its getter may name a constant that is still being
  // built, when `default()` is what asks, and need not be called if another member settles the question.
  return _admitsDirectly(schema, flag) || followingLazy(schema, flag, new Set());
}

type NullishFlag = 'isNullable' | 'isOptional';

/** As `_admits`, but by what is known without calling the getter of a `lazy`. */
export function _admitsDirectly(schema: CommonSchema, flag: NullishFlag): boolean {
  const schemaData = schema[ctxSymbol];
  if (flag === 'isOptional' && schemaData.defaultValue !== undefined) return false;

  return Boolean(schemaData[flag] || schemaData.union?.some((member) => _admitsDirectly(member, flag)));
}

function followingLazy(schema: CommonSchema, flag: NullishFlag, visited: Set<string>): boolean {
  const schemaData = schema[ctxSymbol];
  if (flag === 'isOptional' && schemaData.defaultValue !== undefined) return false;
  if (schemaData[flag]) return true;
  if (schemaData.union) return schemaData.union.some((member) => followingLazy(member, flag, visited));

  const { lazy } = schemaData;
  if (!lazy || visited.has(lazy.typeName) || (flag === 'isOptional' && lazy.isRequired)) return false;

  visited.add(lazy.typeName);
  return followingLazy(_resolveLazy(lazy), flag, visited);
}

/**
 * Whether the TYPE of a property lets it be left out. As `InferType`, this does not look behind a `lazy`,
 * whose type is the one it was given.
 */
export const _mayBeAbsent = (schema: CommonSchema): boolean => _admitsDirectly(schema, 'isOptional');

/** Whether a missing value is filled in: by the schema's own default, or by that of the schema behind a `lazy`. */
export function _hasDefault(schema: CommonSchema): boolean {
  const visited = new Set<string>();
  let { defaultValue, isOptional, lazy } = schema[ctxSymbol];

  // An optional schema on the way settles it: a missing value stays missing there.
  while (defaultValue === undefined && !isOptional && lazy && !lazy.withoutDefault && !visited.has(lazy.typeName)) {
    visited.add(lazy.typeName);
    ({ defaultValue, isOptional, lazy } = _resolveLazy(lazy)[ctxSymbol]);
  }

  return defaultValue !== undefined;
}
