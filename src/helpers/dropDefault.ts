import type { CommonSchema } from '../core';
import { ctxSymbol } from './constants';

/**
 * A copy of a schema that no longer fills in a missing value, not even from behind a `lazy`. It is optional
 * when asked to be, which `optional()` would refuse for a schema with a default.
 */
export function _dropDefault(schema: CommonSchema, isOptional?: boolean): CommonSchema {
  const copy = schema.clone();
  const schemaData = copy[ctxSymbol];
  delete schemaData.defaultValue;
  if (isOptional) schemaData.isOptional = true;
  if (schemaData.lazy) schemaData.lazy.withoutDefault = true;

  return copy;
}
