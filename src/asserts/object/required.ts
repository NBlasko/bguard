import { WithObject, WithUnion } from '../../commonTypes';
import { CommonSchema, ObjectShapeSchemaType, WithoutBrand } from '../../core';
import { ctxSymbol } from '../../helpers/constants';
import { ObjectSchema } from './index';
import { _objectFrom, _shapeOf } from './pick';
import { setOwnProperty } from '../../helpers/setOwnProperty';

// Named rather than written inline in both the signature and the cast: the two spellings of the same
// mapped type are not provably identical to the compiler once `~standard` puts a deferred
// `InferType<this>` inside them.
//
// Removing the brand rather than trying to recover the type it wraps, because an intersection cannot
// be taken apart again. What matters to `InferType` is that the result no longer carries the marker.
// A union is required only when none of its members is optional, so they are tightened as well.
type RequiredSchema<T> =
  T extends WithUnion<unknown, infer M extends readonly unknown[]>
    ? WithUnion<WithoutBrand<T, 'validation_undefined' | 'validation_union'>, { [I in keyof M]: RequiredSchema<M[I]> }>
    : WithoutBrand<T, 'validation_undefined'>;

type RequiredShape<T extends ObjectShapeSchemaType> = { [K in keyof T]: RequiredSchema<T[K]> };

function tighten(schema: CommonSchema): CommonSchema {
  // A copy, so the property schema the source holds keeps whatever it had.
  const tightened = schema.clone();
  const schemaData = tightened[ctxSymbol];
  delete schemaData.isOptional;
  // What is behind a lazy schema may be optional too. It is not resolved here, which would defeat the point.
  if (schemaData.lazy) schemaData.lazy.isRequired = true;
  if (schemaData.union) schemaData.union = schemaData.union.map(tighten);
  return tightened;
}

/**
 * @description Creates a new object schema in which every property is required, the counterpart to
 * `partial`.
 *
 * A property that carried a default keeps it, so it may still be omitted — a default is what makes a
 * property supply its own value rather than optional.
 *
 * The source's object-level assertions are KEPT: this changes whether a property may be absent, not which properties the result
 * has, so a rule about the source is still a rule about the result. `pick` and `omit` drop theirs, and
 * record why.
 *
 * @template T
 * @param {WithObject<CommonSchema, T>} schema - The object schema to tighten.
 * @returns A new object schema with every property required.
 * @example
 * const patchSchema = partial(object({ id: string(), name: string() }));
 * const fullSchema = required(patchSchema);
 * parseOrFail(fullSchema, { id: '1', name: 'a' }); // Validates successfully
 * parseOrFail(fullSchema, {}); // Throws a validation error
 *
 * @instance Of CommonSchema
 */
export function required<T extends ObjectShapeSchemaType>(
  schema: WithObject<CommonSchema, T>,
): WithObject<ObjectSchema, RequiredShape<T>> {
  const shape = _shapeOf(schema, 'required');
  const tightened: ObjectShapeSchemaType = {};

  for (const [key, valueSchema] of Object.entries(shape)) {
    setOwnProperty(tightened, key, tighten(valueSchema));
  }

  return _objectFrom(schema, tightened, true) as unknown as WithObject<ObjectSchema, RequiredShape<T>>;
}
