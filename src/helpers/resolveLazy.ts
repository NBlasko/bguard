import type { CommonSchema, LazySchemaType } from '../core';
import { BuildSchemaError } from '../exceptions';
import { ctxSymbol } from './constants';

/**
 * The schema behind a `lazy`. Resolved on first use rather than at construction, which is what lets a
 * schema refer to itself, and cached so the getter runs once.
 */
export function _resolveLazy(lazy: LazySchemaType): CommonSchema {
  lazy.resolved ??= lazy.getSchema();
  if (!lazy.resolved?.[ctxSymbol]) throw new BuildSchemaError('Invalid schema returned from lazy method');

  return lazy.resolved;
}
