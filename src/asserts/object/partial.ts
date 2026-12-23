import { WithDefault, WithObject, WithUndefined } from '../../commonTypes';
import { CommonSchema, ObjectShapeSchemaType, WithoutBrand } from '../../core';
import { ctxSymbol } from '../../helpers/constants';
import { ObjectSchema } from './index';
import { _objectFrom, _shapeOf } from './pick';
import { setOwnProperty } from '../../helpers/setOwnProperty';

// Named rather than written inline in both the signature and the cast: the two spellings of the same
// mapped type are not provably identical to the compiler once `~standard` puts a deferred
// `InferType<this>` inside them.
type PartialShape<T extends ObjectShapeSchemaType> = { [K in keyof T]: WithUndefined<WithoutDefault<T[K]>> };

// Without the brand that says the schema fills itself in; every other schema keeps its type as it is.
type WithoutDefault<T> = T extends WithDefault<unknown> ? WithoutBrand<T, 'validation_default'> : T;

function relax(schema: CommonSchema): CommonSchema {
  const relaxed = schema.clone();
  // Removed before `optional()`, which refuses a schema that has one.
  const schemaData = relaxed[ctxSymbol];
  delete schemaData.defaultValue;
  if (schemaData.lazy) schemaData.lazy.withoutDefault = true;
  return relaxed.optional();
}

/**
 * @description Creates a new object schema in which every property is optional.
 *
 * Each property schema is made optional in its own right, so the original schema and the property
 * schemas it holds are unchanged.
 *
 * A property's `default()` is removed: a property left out stays out, as in TypeScript's `Partial`, rather
 * than being filled in. An update validated with the result then changes only what was sent. To keep a
 * default, declare the property again with `extend`.
 *
 * The source's object-level assertions are KEPT: this changes whether a property may be absent, not which properties the result
 * has, so a rule about the source is still a rule about the result. `pick` and `omit` drop theirs, and
 * record why.
 *
 * @template T
 * @param {WithObject<CommonSchema, T>} schema - The object schema to relax.
 * @returns A new object schema with every property optional.
 * @example
 * const userSchema = object({ id: string(), name: string() });
 * const patchSchema = partial(userSchema);
 * parseOrFail(patchSchema, {}); // Validates successfully
 *
 * @instance Of CommonSchema
 */
export function partial<T extends ObjectShapeSchemaType>(
  schema: WithObject<CommonSchema, T>,
): WithObject<ObjectSchema, PartialShape<T>> {
  const shape = _shapeOf(schema, 'partial');
  const relaxed: ObjectShapeSchemaType = {};

  for (const [key, valueSchema] of Object.entries(shape)) {
    setOwnProperty(relaxed, key, relax(valueSchema));
  }

  return _objectFrom(schema, relaxed, true) as unknown as WithObject<ObjectSchema, PartialShape<T>>;
}
