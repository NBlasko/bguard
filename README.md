# bguard

**bguard** is a powerful, flexible, and type-safe validation library for TypeScript. It allows developers to define validation schemas for their data structures and ensures that data conforms to the expected types and constraints.

![Coveralls branch](https://img.shields.io/coverallsCoverage/github/NBlasko/bguard) ![npm](https://img.shields.io/npm/dt/bguard) ![Known Vulnerabilities](https://snyk.io/test/github/NBlasko/bguard/badge.svg)

Table of contents

 * [Features](#h3_features)
 * [Installation](#h3_installation)
 * [Usage](#h3_usage)
    * [Defining a Schema](#h4_usage_defining_a_schema)
    * [Inferring TypeScript Types](#h4_usage_inferring_typescript_types)
    * [Generating TypeScript Types with `codeGen`](#h4_usage_generating_typescript_types_with_codegen)
    * [Generating Named TypeScript Types with `codeGenWithName`](#h4_usage_generating_typescript_types_with_codegenwithname)
    * [Summary:](#h4_usage_summary)
 * [Validating Data](#h3_validating_data)
    * [`parse` Method](#h4_validating_data_parse)
    * [`parseOrFail` Method](#h4_validating_data_parseorfail)
 * [Chaining Methods](#h3_chaining_methods)
    * [nullable()](#h4_chaining_nullable)
    * [optional()](#h4_chaining_optional)
    * [id(value: string)](#h4_chaining_id)
    * [description(value: string)](#h4_chaining_description)
 * [Composing Schemas](#h3_union_and_record)
    * [union(schemas)](#h4_union)
    * [record(keySchema, valueSchema)](#h4_record)
    * [tuple(schemas)](#h4_tuple)
    * [intersection(schemas)](#h4_intersection)
    * [lazy(typeName, getSchema)](#h4_lazy)
 * [Standard Schema](#h3_standard_schema)
 * [Error Shape](#h3_error_shape)
 * [Deriving Object Schemas](#h3_object_utilities)
 * [Formatting Errors](#h3_formatting_errors)
 * [Coercion](#h3_coercion)
    * [Naming the input type](#h4_coerce_input_type)
 * [InferInput and InferOutput](#h3_infer_input)
 * [Async Validation](#h3_async)
 * [JSON Schema](#h3_json_schema)
 * [Literals](#h3_literals)
 * [Custom (Library Built-in) Assertions](#h3_custom_builtin_assertions)
 * [Create Custom Assertions](#h3_create_custom_assertions)
 * [Typed Cross-Field References](#h3_typed_ref)
 * [Reaching a Sibling](#h3_sibling)
 * [Cross-Field Dependencies](#h3_ref_tracking)
 * [Translation](#translation)
    * [Using Translations](#h4_using_translation)
    * [Common and Custom Translations](#common_and_custom_translations)

 * [Built-in Custom Assert Documentation](#builtin_custom_assert_documentation) 

     * [string](#assertdir_string)
          * [equalTo](#assert_string_method_equalto)
          * [oneOfValues](#assert_string_method_oneofvalues)
          * [atLeastOneDigit](#assert_atleastonedigit_string)
          * [atLeastOneLowerChar](#assert_atleastonelowerchar_string)
          * [atLeastOneSpecialChar](#assert_atleastonespecialchar_string)
          * [atLeastOneUpperChar](#assert_atleastoneupperchar_string)
          * [contains](#assert_contains_string)
          * [email](#assert_email_string)
          * [endsWith](#assert_endswith_string)
          * [isAlpha](#assert_isalpha_string)
          * [isAlphaNumeric](#assert_isalphanumeric_string)
          * [isCreditCard](#assert_iscreditcard_string)
          * [isHexColor](#assert_ishexcolor_string)
          * [isJson](#assert_isjson_string)
          * [isNumeric](#assert_isnumeric_string)
          * [isPhoneNumber](#assert_isphonenumber_string)
          * [isValidDate](#assert_isvaliddate_string)
          * [isValidDateTime](#assert_isvaliddatetime_string)
          * [isValidTime](#assert_isvalidtime_string)
          * [lowerCase](#assert_lowercase_string)
          * [maxLength](#assert_maxlength_string)
          * [minLength](#assert_minlength_string)
          * [regExp](#assert_regexp_string)
          * [startsWith](#assert_startswith_string)
          * [upperCase](#assert_uppercase_string)
          * [uuid](#assert_uuid_string)
          * [uuidV1](#assert_uuidv1_string)
          * [uuidV2](#assert_uuidv2_string)
          * [uuidV3](#assert_uuidv3_string)
          * [uuidV4](#assert_uuidv4_string)
          * [uuidV5](#assert_uuidv5_string)
          * [validUrl](#assert_validurl_string)
     * [number](#assertdir_number)
          * [equalTo](#assert_number_method_equalto)
          * [oneOfValues](#assert_number_method_oneofvalues)
          * [integer](#assert_integer_number)
          * [max](#assert_max_number)
          * [maxExcluded](#assert_maxexcluded_number)
          * [min](#assert_min_number)
          * [minExcluded](#assert_minexcluded_number)
          * [negative](#assert_negative_number)
          * [positive](#assert_positive_number)
     * [array](#assertdir_array)
          * [maxArrayLength](#assert_maxarraylength_array)
          * [minArrayLength](#assert_minarraylength_array)
     * [bigint](#assertdir_bigint)
          * [equalTo](#assert_bigint_method_equalto)
          * [oneOfValues](#assert_bigint_method_oneofvalues)
          * [bigintMax](#assert_bigintmax_bigint)
          * [bigintMaxExcluded](#assert_bigintmaxexcluded_bigint)
          * [bigintMin](#assert_bigintmin_bigint)
          * [bigintMinExcluded](#assert_bigintminexcluded_bigint)
     * [date](#assertdir_date)
          * [dateMax](#assert_datemax_date)
          * [dateMin](#assert_datemin_date)
     * [mix](#assertdir_mix)
          * [equalTo](#assert_equalto_mix)
          * [oneOfValues](#assert_oneofvalues_mix)
     * [object](#assertdir_object)
          * [allowUnrecognized](#assert_object_method_allowunrecognized)
          * [extend](#assert_extend_object)
          * [maxKeys](#assert_maxkeys_object)
          * [minKeys](#assert_minkeys_object)
          * [omit](#assert_omit_object)
          * [partial](#assert_partial_object)
          * [pick](#assert_pick_object)
          * [required](#assert_required_object)

### <a id="h3_features"> Features </a>

- **Type Inference**: Automatically infer TypeScript types from your validation schemas.
- **Custom Assertions**: Add custom validation logic for your schemas.
- **Chaining Methods**: Easily chain methods for complex validations.
- **Nested Validation**: Supports complex data structures, including arrays and objects.
- **Optional and Nullable Support**: Fine-grained control over optional and nullable fields.
- **Small Bundle Size**: Each assertion is in its own file, minimizing your final bundle size.
- **Lightweight**: No dependencies and optimized for performance.

### <a id="h3_installation"> Installation </a>

```bash
npm install bguard
```

### <a id="h3_usage"> Usage </a>

Here’s a basic example of how to use `bguard` to define and validate a schema.

#### <a id="h4_usage_defining_a_schema"> Defining a Schema </a>

Let's define a schema for a Student object:

```typeScript

import { InferType } from 'bguard';
import { object } from 'bguard/object';
import { array } from 'bguard/array';
import { number } from 'bguard/number';
import { string } from 'bguard/string';
import { boolean } from 'bguard/boolean';
import { email } from 'bguard/string/email';
import { min } from 'bguard/number/min';
import { max } from 'bguard/number/max';

// Example: Student Schema
const studentSchema = object({
  email: string().optional().custom(email()),
  age: number().custom(min(18), max(120)),
  address: string().nullable(),
  classes: array(
    object({
      name: string(),
      mandatory: boolean(),
      rooms: array(number()),
    }).optional()
  ),
  verified: boolean().optional(),
});

```

#### <a id="h4_usage_inferring_typescript_types"> Inferring TypeScript Types </a>

Using the InferType utility, you can infer the TypeScript type of the schema:

```typescript
type StudentSchema = InferType<typeof studentSchema>;
```

This will generate the following type:

```typeScript

type StudentSchema = {
  age: number;
  address: string | null;
  classes: ({
    name: string;
    mandatory: boolean;
    rooms: number[];
  } | undefined)[];
  email?: string | undefined;
  verified?: boolean | undefined;
}

```

#### <a id="h4_usage_generating_typescript_types_with_codegen"> Generating TypeScript Types with `codeGen` </a>

If you prefer to generate TypeScript types as a string, you can use the `codeGen` function:

```typeScript
import { codeGen } from 'bguard/codeGen';
```

The `codeGen` function takes a schema and returns a string representing the inferred TypeScript type. This string can be written to a file or used in other ways where a static type definition is needed.

Example

```typeScript
const typeString = codeGen(studentSchema);
console.log(typeString);
```

This would output a string:

```typeScript
{
  email?: string | undefined;
  age: number;
  address: string | null;
  classes: ({
      name: string;
      mandatory: boolean;
      rooms: number[];
    } | undefined)[];
  verified?: boolean | undefined;
}
```

> **Notice:** The returned string does not include a type name or the `=` symbol. You would need to add these manually if you want a complete type definition.

#### <a id="h4_usage_generating_typescript_types_with_codegenwithname"> Generating Named TypeScript Types with `codeGenWithName` </a>

For convenience, if you want to generate a complete type definition including a name, use the `codeGenWithName` function:

```typeScript
import { codeGenWithName } from 'bguard/codeGen';
```

This function takes two parameters: the name of the type and the schema.

Example:

```typeScript
const namedTypeString = codeGenWithName('StudentSchema', studentSchema);
console.log(namedTypeString);
```

This would output a string:

```typeScript
type StudentSchema = {
  email?: string | undefined;
  age: number;
  address: string | null;
  classes: ({
      name: string;
      mandatory: boolean;
      rooms: number[];
    } | undefined)[];
  verified?: boolean | undefined;
}
```
#### <a id="h4_usage_summary"> Summary: </a>

`codeGen(schema: CommonSchema): string` - Generates a string of the TypeScript type based on the schema. You need to manually add a type name and assignment if needed.

`codeGenWithName(typeName: string, schema: CommonSchema): string` - Generates a complete TypeScript type definition string, including the type keyword and type name.

### <a id="h3_validating_data"> Validating Data </a>

This library provides two methods to parse data against schemas: `parse` and `parseOrFail`. These methods help in validating the data and obtaining structured errors if any issues are found during validation.

Let's use above mentioned `studentSchema` and:

```typescript
// example of valid received data
const validStudentData = {
  age: 21,
  address: '123 Main St',
  classes: [
    {
      name: 'Math 101',
      mandatory: true,
      rooms: [101, 102],
    },
  ],
  email: 'student@example.com',
};

// example of invalid received data with multiple errors
const invalidStudentData = {
  age: -5,
  address: undefined,
  classes: [
    {
      name: true,
      mandatory: 'true',
      rooms: null,
    },
  ],
  email: 'invalid-example',
};
```

#### <a id="h4_validating_data_parse"> `parse` Method </a>

The `parse` method validates the data and returns a tuple containing errors and the parsed value. This method allows you to choose whether to collect all errors or stop at the first error using an options flag.

**Syntax:**

```typescript
import { parse } from 'bguard';
// import other dependencies

const [errors, parsedValue] = parse(studentSchema, validStudentData, { getAllErrors: true });
```

Returns:

- If validation succeeds: `[undefined, parsedValue]`
- If there are validation errors: `[ValidationErrorData[], undefined]`

Options:

- `lng`: Specifies the language for error messages. Default is `'default'`.
- `getAllErrors`: If `true`, collects all validation errors. If `false` or `undefined`, stops at the first error. Turning off `getAllErrors` provides a runtime optimization, as it stops validation at the first error, avoiding unnecessary checks for the remaining received value.

#### <a id="h4_validating_data_parseorfail"> `parseOrFail` Method </a>

The `parseOrFail` method validates the data and throws an error on the first validation failure. It is useful when you want to halt processing immediately upon encountering an error.

**Syntax:**

```typeScript
import { parseOrFail, ValidationError } from 'bguard';
// import other dependencies

try {
  // Attempt to parse and validate the studentData using the studentSchema
  const validatedData = parseOrFail(studentSchema, validStudentData);
  // If the data is valid, validatedData will contain the parsed value with inferred TypeScript types
} catch (error) {
  // If the data does not conform to the schema, a ValidationError will be thrown
  if (error instanceof ValidationError) {
    console.error(error.message); // The first validation error message
    console.error(error.pathToError); // Where in the received value it happened
    console.error(error.meta?.id); // The id() of the schema that failed, if it has one
  }
}
```

Throws:

- `ValidationError`: If any validation rule fails, this error is thrown with details of the first encountered error.

Options:

- `lng`: Specifies the language for error messages. Default is `'default'`.

Explanation

- **`parse` Method**: Returns a tuple of `[errors, value]`. Exactly one of the two is present and the other is `null`:

  - on success: `[null, parsedValue]`
  - on failure: `[errors, null]`

  So the first element is what you branch on:

```typeScript
const [errors, parsedValue] = parse(schema, receivedValue);

if (errors) {
  // errors is ValidationErrorData[], parsedValue is null
  return errors;
}

// parsedValue is typed as InferType<typeof schema> here
```

  Do not test the second element to decide whether validation passed: a schema may legitimately parse
  to `null`, for example `string().nullable()`. Set `getAllErrors` to collect every error instead of
  stopping at the first.

- **`parseOrFail` Method**: This method throws a `ValidationError` when the first validation rule fails, making it suitable for scenarios where early termination of validation is desired.

- **Options**: Both methods accept options for language settings and error collection, enhancing flexibility in handling validation processes.

### <a id="h3_chaining_methods"> Chaining Methods </a>

Schemas are immutable. Every method below returns a new schema rather than changing the one it was
called on, so a schema can be defined once and reused with different refinements:

```typeScript
const name = string().custom(minLength(2));

const schema = object({
  firstName: name,                          // required
  middleName: name.optional(),              // optional, firstName is unaffected
  lastName: name.custom(maxLength(50)),     // extra rule, only here
});
```

This also means a refinement has no effect unless you keep its result:

```typeScript
const schema = string();
schema.custom(minLength(5));          // returns a new schema, which is then discarded

const schema = string().custom(minLength(5));   // keep the result instead
```

#### <a id="h4_chaining_nullable"> nullable() </a>

Allows the value to be `null`.

Example:

```typeScript
const nullableSchema = string().nullable().optional();
// This schema allows string or null values.
```

#### <a id="h4_chaining_optional"> optional() </a>
Allows the value to be `undefined`.

_Example_:

```typeScript
const optionalSchema = string().nullable().optional();
// This schema allows string or undefined values.
```

#### <a id="h4_chaining_default"> default(value: InferType<this>)</a>
Sets a default value if the received value is `undefined`. The default value must match the inferred type of the schema, ensuring compatibility.


> **Notice:** You cannot chain `default()` and `optional()` together, as they are contradictory. The `optional()` method allows the value to be `undefined`, while the `default()` method assigns a value if `undefined`. Attempting to chain both will throw a `BuildSchemaError` with the message: `"Cannot call method 'default' after method 'optional'"`.


> **Notice:** Additionally, `default()` must be the last method in the chain because it validates during schema build time that the default value is compatible with the rest of the schema. For example, if the schema is `number()`, the default value cannot be a `string`.


A rule that reads `ctx.ref`, or `ctx.sibling` beside the schema itself, is skipped by that check, because
the default has nothing around it yet. It runs when the default is used, so a default that breaks such a
rule is reported by the parse instead. There, a rule inside the default reads what the default holds, as if
that had been sent.

A default also applies to a property of an object schema, so the property may be omitted from the
received value:

```typeScript
const schema = object({ page: number().default(1), query: string() });

parseOrFail(schema, { query: 'shoes' }); // { page: 1, query: 'shoes' }
parseOrFail(schema, { page: 3, query: 'shoes' }); // { page: 3, query: 'shoes' }
```

Each parse receives its own copy of an object or array default, so mutating one result cannot affect
a later one.

_Example_:

```typeScript
const schemaWithDefault = string().nullable().default('defaultString'); 
// This schema allows null values and sets 'defaultString' if the value is undefined.

const optionalSchema = string().nullable().optional();
// This schema allows both null and undefined values, but it does not provide a default value.
```
#### <a id="h4_chaining_id"> id(value: string) </a> 

Assigns a unique identifier to the schema, useful for tracking or mapping validation errors. The `id` can be accessed via `err.meta?.id` in case of a validation error.

#### <a id="h4_chaining_description"> description(value: string) </a> 

Provides a description for the schema, which can be used to give more context about the validation error. The `description` can be accessed via `err.meta?.description` in case of a validation error.

_Example_:

```typeScript
const addressSchema = string()
  .id('address')
  .description('Users address');
// This schema validates that string and assigns an ID and description for better error handling.

try {
  parseOrFail(addressSchema, undefined);
} catch (e) {
  const err = e as ValidationError;
  console.log(err.message);  // Output: 'The required value is missing'
  console.log(err.pathToError);  // Output: ''
  console.log(err.meta?.id);  // Output:  'address'
  console.log(err.meta?.description);  // Output: 'Users address'
}
```
#### <a id="h4_chaining_transformbeforevalidation"> transformBeforeValidation\<In\>(cb: TransformCallback<In, InferType\<Schema>\>) </a>

This method allows you to apply a transformation to the input value before any validation occurs. The transformation is applied before the schema's other methods (like `nullable`, `custom`, etc.). The callback function can receive an input of type `unknown` by default, but you can specify the type if you know it, such as `string`. The return value of the callback must be of the same type as the inferred type of the schema, ensuring that the overall type does not change.

<b>Order of Execution</b>: 
First, transformations specified using transformBeforeValidation are applied.
Then, the schema checks for null or undefined based on methods like `nullable` or `optional`.
Finally, the `custom` validations and type checks are performed.

This method is particularly useful for normalizing or preparing data before validation, such as trimming whitespace, converting empty strings to null, or handling other preprocessing needs.

> **Notice:** Like default, `transformBeforeValidation` should be placed at the end of the chain. This ensures that the transformation is correctly applied after all other type checks are resolved, preserving the expected type.

> **Notice:** Return a new value; do not change the received one. It is the caller's, and inside a `union` a value changed in place may be judged by its old contents. Write `(o) => ({ ...o, n: Number(o.n) })`, not `(o) => { o.n = Number(o.n); return o; }`.

_Example_:

```typescript
const stringOrNullSchema = string()
  .nullable()
  .custom(minLength(3))
  .transformBeforeValidation((val) => val + '') // First, transform value to a string
  .transformBeforeValidation((val: string) => (val === '' ? null : val)); // Second, convert empty strings to null

// Parsing 'test' will pass as 'test' is a valid string longer than 3 characters.
parseOrFail(stringOrNullSchema, 'test');

// Parsing '' will be transformed to null and will pass due to .nullable().
parseOrFail(stringOrNullSchema, '');
```

### <a id="h3_union_and_record"> Composing Schemas </a>

#### <a id="h4_union"> union(schemas) </a>

Accepts a value matching any one of several schemas. Members are tried in order and the first that
validates cleanly wins, so its parsed value is the result.

Unlike `oneOfTypes`, which only compares `typeof`, each member is a full schema. Members carry their
own assertions and structure, which is what makes discriminating by shape possible.

```typeScript
import { union } from 'bguard/union';
import { object } from 'bguard/object';
import { string } from 'bguard/string';
import { number } from 'bguard/number';

const shapeSchema = union([
  object({ kind: string().equalTo('circle'), radius: number() }),
  object({ kind: string().equalTo('square'), side: number() }),
]);

// InferType: { kind: 'circle'; radius: number } | { kind: 'square'; side: number }
```

> **Notice:** A member whose `transformBeforeValidation` coerces the value will match everything, so
> nothing after it is ever reached. Order members from most to least specific.

A union takes `null` when a member is `nullable()`, and may be left out when a member is `optional()`, as
its inferred type says. A member's `default()` does not make the union optional; put the default on the
union.

#### <a id="h4_record"> record(keySchema, valueSchema) </a>

Validates an object whose keys are not known in advance. Every key is checked against `keySchema` and
every value against `valueSchema`.

```typeScript
import { record } from 'bguard/record';
import { string } from 'bguard/string';
import { number } from 'bguard/number';

const countsSchema = record(string(), number());
// InferType: Record<string, number>

const labelsSchema = record(string().oneOfValues(['en', 'sr']), string());
// InferType: Partial<Record<'en' | 'sr', string>>
```

A restricted key type infers as `Partial`, because validation checks the keys that are present rather
than requiring the whole set. Claiming `Record<'en' | 'sr', string>` would say both keys are always
there, which validation does not guarantee.

#### <a id="h4_tuple"> tuple(schemas) </a>

A fixed-length array where each position has its own schema. Unlike `array`, which applies one schema
to every element, the inferred type keeps the positions distinct.

```typeScript
import { tuple } from 'bguard/tuple';
import { string } from 'bguard/string';
import { number } from 'bguard/number';
import { boolean } from 'bguard/boolean';

const pointSchema = tuple([number(), number()]);
// InferType: [number, number]

const entrySchema = tuple([string(), boolean().optional()]);
// InferType: [string, boolean | undefined]
```

> **Notice:** `optional()` on a position describes the value at that position, not whether the
> position exists. The length must still match exactly.

#### <a id="h4_intersection"> intersection(schemas) </a>

Combines object schemas into one that requires all of them. The shapes are merged when the schema is
built, so the result is an ordinary object schema — a key declared by any member is recognised.

```typeScript
import { intersection } from 'bguard/intersection';
import { object } from 'bguard/object';
import { string } from 'bguard/string';

const withId = object({ id: string() });
const withTimestamps = object({ createdAt: string(), updatedAt: string() });

const entitySchema = intersection([withId, withTimestamps]);
// InferType: { id: string; createdAt: string; updatedAt: string }
```

Members must be object schemas, and a key may not be declared twice. Two members declaring the same
key would mean `A & B` for that property in the type while only one schema could run during
validation, so it throws a `BuildSchemaError` rather than resolving it one way silently. Member-level
`nullable()` and `optional()` are rejected for the same reason.

#### <a id="h4_lazy"> lazy(typeName, getSchema) </a>

Defers building a schema until it is first used, which is what allows a schema to refer to itself.

```typeScript
import { lazy } from 'bguard/lazy';
import { object } from 'bguard/object';
import { array } from 'bguard/array';
import { string } from 'bguard/string';
import type { CommonSchema } from 'bguard/core';

interface Category {
  name: string;
  children: Category[];
}

const categorySchema: CommonSchema = object({
  name: string(),
  children: array(lazy<Category>('Category', () => categorySchema)),
});

// codeGen: { name: string; children: Category[]; }
```

The inferred type is the one you supply, because TypeScript cannot infer a type through a
self-reference. A `lazy` takes `null` or `undefined` when the schema behind it does, so `nullable()` and
`optional()` need not be repeated on it, and a `default()` behind it fills in a missing value.

`typeName` is what `codeGen` emits at the recursion point — without it, code generation would descend into the schema again and never finish, which is why it is required. Give each
schema its own name: `toJSONSchema` throws a `BuildSchemaError` when two different ones share one.

> **Notice:** Recursive *schemas* are supported; cyclic *values* are not. Validation follows the data,
> so a value containing a cycle recurses until the call stack is exhausted.

> **Notice:** In a recursive `union`, declare the property that tells the members apart first. A member is
> given up at its first error, so the recursive part is then validated only by the member that matches.

> **Notice:** Have the getter return the same schema every time, as above, not build a new one. Inside a
> recursive `union`, a schema built anew on every call is validated anew too, and the work doubles with every
> level of the input. The same happens when a transform inside the recursion builds a new value for the
> recursive part, even a shallow copy. The parse is abandoned with a `'c:unionAttempts'` error once unions
> have been tried 10,000 times at one place in the input. That bounds the
> attempts, not what each one costs: with much data under the union, a parse may still take many seconds. For
> untrusted input avoid such a schema, or set a low `maxUnionAttempts` parse option.

### <a id="h3_standard_schema"> Standard Schema </a>

Every bguard schema implements [Standard Schema](https://github.com/standard-schema/standard-schema) v1,
so it can be handed to any library that accepts a validator — tRPC, TanStack Form and Router, Hono,
oRPC, React Hook Form — without either side knowing about the other.

```typeScript
import { object, string, number } from 'bguard';

const schema = object({ name: string(), age: number() });

const result = schema['~standard'].validate({ name: 'a', age: 3 });
// { value: { name: 'a', age: 3 } }

const failed = schema['~standard'].validate({ name: 'a', age: 'x' });
// { issues: [{ message: 'Invalid type of data', path: ['age'], code: 'c:invalidType', expected: ['number'], pathToError: '.age' }] }
```

`validate` collects every issue rather than stopping at the first, since a consumer rendering a form
needs them all at once. Issue paths are arrays of keys, with numbers for array and tuple positions.

Beyond the `message` and `path` the spec requires, each issue carries what `parse` reports about the
failure: the `code` (such as `s:minLength`, stable across languages, so a form can translate or branch
on it), the `expected` value, the dotted `pathToError`, and `meta` when the schema has an `id` or
`description`. The type is `BguardStandardIssue`. The `received` value is deliberately left out, since
it may be a password and Standard Schema issues are often logged or sent back to a client; `parse`
still reports it. That only covers what bguard adds: a custom rule decides what goes into `expected` and
into its message (where `{{r}}` is the received value), so a rule comparing against another field should
report a description of it rather than its value — see the password example in
[Create Custom Assertions](#h3_create_custom_assertions).

`validate` takes only a value, so it cannot be given an `lng`. Its messages follow the language set
with [`setDefaultLanguage`](#h4_using_translation).

### <a id="h3_error_shape"> Error Shape </a>

Each validation error carries:

| Field | Meaning |
| --- | --- |
| `message` | The translated, human-readable message. |
| `code` | The translation key of the failure, for example `'s:minLength'`. Stable across locales, so this is what to branch on. |
| `pathToError` | The location as a string, for display: `'.users[1].mail'`. |
| `path` | The same location as keys: `['users', 1, 'mail']`. A string path cannot be taken apart again reliably, because a key may itself contain a dot. |
| `expected` / `received` | What the assertion wanted and what it got. |
| `meta` | The `id()` and `description()` of the schema that failed, if it has any. |

### <a id="h3_object_utilities"> Deriving Object Schemas </a>

Schemas are immutable, so these return a new schema and leave the source alone.

```typeScript
import { pick } from 'bguard/object/pick';
import { omit } from 'bguard/object/omit';
import { partial } from 'bguard/object/partial';
import { extend } from 'bguard/object/extend';
import { required } from 'bguard/object/required';
import { object } from 'bguard/object';
import { string } from 'bguard/string';
import { number } from 'bguard/number';

const userSchema = object({ id: string(), name: string(), secret: string() });

pick(userSchema, ['id', 'name']);   // { id: string; name: string }
omit(userSchema, ['secret']);       // { id: string; name: string }
partial(userSchema);                // { id?: string; name?: string; secret?: string }
extend(userSchema, { age: number() });  // adds age
required(partial(userSchema));      // back to all required
```

`partial` removes the `default()` of a property. A property left out stays out, as in TypeScript's
`Partial`, so an update validated with the result changes only what was sent. To keep a default, declare
the property again: `extend(partial(schema), { page: number().default(1) })`.

`extend` replaces a property that is already declared, which is the difference from `intersection`:
`intersection` rejects a duplicate key because it has no basis for choosing, while `extend` is an
explicit instruction to override.

Each of these carries over the source's `allowUnrecognized`, `id` and `description`. The assertions
attached to the OBJECT — `object({…}).custom(rule)`, as opposed to those on each property, which are
always kept — depend on whether the utility changes **which properties exist**:

| | object assertions |
| --- | --- |
| `partial` · `required` · `extend` | kept — the property set the rule was written about is still there |
| `pick` · `omit` | dropped — the rule may be about a property the result has not got |

The reason, measured. `object({ email, phone }).custom(oneOfThemIsPresent)` narrowed with
`pick(schema, ['email'])` reported "one contact method" for `{ email: '' }` — a failure naming a
`phone` field that the picked schema does not declare, on a value satisfying everything it does.

A rule that only reads properties you kept is dropped along with the rest, because nothing can tell
the two apart: an object `custom` receives the whole value and reads it directly, so which properties
it touches is not knowable. Re-attach the ones that still apply:

```typeScript
// import other dependencies
const publicSchema = pick(userSchema, ['id', 'name']).custom(maxKeys(2));
```

### <a id="h3_formatting_errors"> Formatting Errors </a>

Two helpers turn the errors array into the shapes a form usually wants. Both work off `path`.

```typeScript
import { flattenErrors, treeifyErrors, parse, object, string } from 'bguard';

const userSchema = object({ email: string(), address: object({ street: string() }) });
const received: unknown = { email: 1 };

const [errors] = parse(userSchema, received, { getAllErrors: true });

if (errors) {
  const { formErrors, fieldErrors } = flattenErrors(errors);
  // formErrors: messages belonging to no single field
  // fieldErrors: { email: ['...'], password: ['...'] }

  const tree = treeifyErrors(errors);
  // tree.properties?.address?.properties?.street?.errors
}
```

`flattenErrors` attributes a failure to its top-level field, so a form bound to `address` still sees a
message that came from `address.street`. `treeifyErrors` keeps the full structure instead.

### <a id="h3_coercion"> Coercion </a>

For input that does not arrive already typed — query strings, form data, environment variables.

```typeScript
import { coerceNumber } from 'bguard/coerce/number';
import { coerceBoolean } from 'bguard/coerce/boolean';
import { object } from 'bguard/object';
import { parseOrFail } from 'bguard';

const querySchema = object({
  page: coerceNumber().default(1),
  limit: coerceNumber(),
  active: coerceBoolean(),
});

parseOrFail(querySchema, { limit: '20', active: 'true' });
// { page: 1, limit: 20, active: true }
```

`coerceString`, `coerceNumber`, `coerceBoolean`, `coerceBigInt` and `coerceDate` convert the value
before validating it. Each lives in its own module — `bguard/coerce/number` and so on — like every other
assertion in the package.

They are also gathered on a `coerce` object for when several read better together:

```typeScript
import { coerce } from 'bguard/coerce';
import { object } from 'bguard/object';

object({ page: coerce.number(), q: coerce.string() });
```

> **Notice:** that object references all five, so a bundler has to keep all five wherever it is used.
> Reaching for `coerce.number()` alone still pulls in the string, boolean, bigint and date schemas —
> measured at 2033 bytes against 87 for importing `coerceNumber` from its own module. Import the one you
> need when bundle size matters.

Anything a helper cannot convert is left alone, so validation reports the type problem rather than the conversion silently
succeeding: `coerceNumber()` on `'abc'` fails, because `Number('abc')` is `NaN` and `number()` rejects
that.

What counts as convertible is deliberately narrow, because the JavaScript conversions turn almost
anything into a value:

- `coerceNumber()` and `coerceBigInt()` convert strings, booleans, bigints/numbers and Dates. An empty or
  whitespace-only string is rejected rather than read as `0`, which is what `Number('')` returns — an
  empty form field is not a zero. So are arrays and objects: `Number([])` is `0` and `Number([5])` is `5`.
- `coerceString()` converts finite numbers, booleans and bigints (boxed ones too), and turns a Date into
  its ISO form (`2021-01-01T00:00:00.000Z`) rather than the local, time-zone-dependent text
  `String(date)` gives. Every other object is rejected — `String` makes them `'[object Object]'`, `''`
  or source code — and so are NaN and ±Infinity. Convert a URL or a Decimal yourself, with
  `transformBeforeValidation`.
- `coerceDate()` converts strings and numbers (a timestamp in milliseconds). A numeric date naming a day
  that does not exist, such as `2021-02-30` or `02/30/2021`, is rejected rather than rolled over into
  March 2nd as `new Date` does. A boolean is rejected too; `new Date(true)` is 1 ms after the epoch.
- No helper throws. A value its conversion cannot handle — a symbol, a bigint for `new Date`, an object
  with no prototype for `String` — is passed through and rejected by type.

`null` is never coerced, so `nullable()` still decides whether it is allowed instead of it becoming the
string `'null'` or the number `0`.

> **Notice:** `coerceBoolean()` only converts what unambiguously means a boolean — the strings
> `'true'` and `'false'` in any case, and the numbers `1` and `0`. Everything else is rejected. This is
> deliberately narrower than passing the value through `Boolean`, which would accept every input and
> read `'false'` as `true`.

#### <a id="h4_coerce_input_type"> Naming the input type </a>

A coercing schema declares its input as `unknown`, since it takes anything. A form library that reads the
input type then cannot tell what the field holds. `coerceNumber` and `coerceDate` take the input type as a
type argument, for when you know what the source gives:

```typeScript
import { coerceNumber } from 'bguard/coerce/number';
import { coerceDate } from 'bguard/coerce/date';
import { object } from 'bguard/object';
import type { InferType, InferInput } from 'bguard/InferType';

const orderSchema = object({
  size: coerceNumber<string | number>(),
  delivery: coerceDate<string | Date>(),
});

type OrderInput = InferInput<typeof orderSchema>; // { size: string | number; delivery: string | Date }
type Order = InferType<typeof orderSchema>;       // { size: number; delivery: Date }
```

Only the declared type changes. Validation and `toJSONSchema` are the same with or without it, and
`'abc'` is still rejected.

### <a id="h3_infer_input"> InferInput and InferOutput </a>

`InferType` is the type a schema *produces*, which is what `parse` returns. `InferInput` is the type it
*accepts*. The two differ wherever a schema converts or supplies something:

```typeScript
import { coerceNumber } from 'bguard/coerce/number';
import { object } from 'bguard/object';
import { string } from 'bguard/string';
import type { InferType, InferInput } from 'bguard/InferType';

const schema = object({ page: coerceNumber().default(1), q: string() });

type Output = InferType<typeof schema>;   // { page: number; q: string }
type Input = InferInput<typeof schema>;   // { q: string; page?: unknown }
```

A default makes a property optional on the input and present on the output. A coercing schema accepts
`unknown`, or the [input type you name](#h4_coerce_input_type), and yields its target type. Everywhere
else the two coincide, so `InferType` needs no thought unless you are generating something from the input side — a form, or a client. `InferOutput` is
available as a name for symmetry and is the same type as `InferType`.

Both are reported through Standard Schema, so a consumer asks for what the schema takes rather than
what it returns.

### <a id="h3_async"> Async Validation </a>

For a check that has to wait — a uniqueness lookup, an HTTP call — use `customAsync` and one of the
async entry points.

```typeScript
import { object, string, parseAsync } from 'bguard';
import type { ExceptionContext } from 'bguard/core';

declare function isNameTaken(name: string): Promise<boolean>;

const signupSchema = object({
  name: string().customAsync(async (received: string, ctx: ExceptionContext) => {
    if (await isNameTaken(received)) ctx.addIssue('an unused name', received, 'u:taken');
  }),
});

async function handleSignup(received: unknown) {
  const [errors, value] = await parseAsync(signupSchema, received, { getAllErrors: true });

  if (errors) return errors;
  return value;
}
```

`parseAsync` and `parseOrFailAsync` mirror `parse` and `parseOrFail`. The structure is validated
synchronously first and the async validations are collected as they are reached, then awaited **all
together** — so several slow checks across one schema cost one round of waiting rather than one each.

A synchronous `parse` of a schema carrying an async validation throws a `BuildSchemaError` naming the
async entry points, rather than skipping the validation. A validation that never runs is worse than a
clear instruction.

Standard Schema handles this on its own: `~standard.validate` returns a promise for a schema that needs
awaiting and stays synchronous for one that does not. The spec allows either, chosen per call, so a
consumer that never awaits keeps working for every other schema.

> **Notice:** Because the async validations are awaited after the walk, their issues come after the
> synchronous ones. `parseOrFailAsync` therefore cannot stop at the first error the way `parseOrFail`
> does; it throws the first one found once everything has been awaited.

### <a id="h3_json_schema"> JSON Schema </a>

`toJSONSchema` renders a schema as a JSON Schema document, for OpenAPI, form generators and LLM tool
definitions.

```typeScript
import { object, string, number, toJSONSchema } from 'bguard';
import { minLength } from 'bguard/string/minLength';

const userSchema = object({ name: string().custom(minLength(2)), age: number().optional() });

toJSONSchema(userSchema, { dialect: null });
// {
//   type: 'object',
//   properties: { name: { type: 'string', minLength: 2 }, age: { type: 'number' } },
//   required: ['name'],
//   additionalProperties: false,
// }
```

Represented: types, object properties and which are required, arrays, tuples, records, unions, literals
and enums, nullability, defaults, `description()`, and recursive schemas through `$defs` and `$ref`.
Assertions that map onto a keyword are included — string lengths, patterns and formats (`regExp`,
`email`, `validUrl`, `uuid`, the date and time assertions, `isNumeric`, `isHexColor`, `isPhoneNumber`),
numeric bounds, `integer` (as `type: 'integer'`), array lengths, and `minKeys`/`maxKeys`. When an
assertion sets a keyword that is already there — from another assertion, or from the schema's own
structure, like a tuple's `minItems` — the new one goes into `allOf`, so the document requires both, as
bguard does. `isAlpha` and `isAlphaNumeric` are left out: their patterns need Unicode property escapes
(`\p{L}`), which not every validator compiles.

Assertions with no JSON Schema counterpart are **left out rather than approximated**. `contains('x')`
has no keyword, so it does not appear; a value the document accepts may still be rejected by bguard.
The document is a faithful description of what it can express, not a complete one.

`bigint` raises a `BuildSchemaError`, since it is not representable in JSON at all and emitting
`integer` would be a lie. A `date()` becomes `{ type: 'string', format: 'date-time' }`.

That is also what `string().custom(isValidDateTime())` gives. Pass `vendorKeywords: true` to tell them
apart: every `date()`, `coerceDate()` included, then carries `'x-bguard-type': 'date'` and a string does
not. It is off by default because `ajv` in its default strict mode refuses a document with a keyword it
does not know; `ajv.addKeyword('x-bguard-type')` makes it accept this one.

Pass `dialect: null` to leave out `$schema`, which is what you want when embedding the result in an
OpenAPI `components.schemas` entry.

Where the two cannot agree exactly, bguard is the stricter side: a value bguard accepts passes the
generated document too, with one exception. `minLength` counts as JavaScript's `length` does, in UTF-16
units, and JSON Schema counts characters. `'😀'` has a `length` of 2, so it passes `minLength(2)` but not
the document. For `maxLength` the difference goes the other way, and bguard is again the stricter side.

`isValidDateTime` rejects leap seconds and a lowercase `t`/`z`, which
`format: 'date-time'` allows. `isValidTime` is emitted as a `pattern`, because JSON Schema's
`format: 'time'` requires an offset that `isValidTime` rejects. A `regExp` with an `i`, `m`, `s`, `y` or
`v` flag is left out, since a `pattern` cannot carry flags. `validUrl` takes only `http`/`https` (or the
protocol you name), hostnames and IPv6 hosts, and no userinfo, where `format: 'uri'` takes any URI.
`email` uses the same pattern as `format: 'email'`.

> **Verified against a real validator, in the test suite:** every assertion that maps onto a keyword is
> checked against `ajv` with `ajv-formats` on thousands of mostly invalid inputs — out-of-range dates and
> times, and random strings over the characters each format is picky about — and no value bguard accepts
> may fail the generated document. `isValidDate` and `email` agree with their formats in both directions.

### <a id="h3_literals"> Literals </a>

- <b>String Literals</b>:
  `string().equalTo('myStringValue')` will infer <b>'myStringValue'</b> as the type.
  `string().oneOfValues(['foo', 'bar'])` will infer <b>'foo' | 'bar'</b> as the type.

- <b>Number Literals</b>:
  `number().equalTo(42)` will infer <b>42</b> as the type.
  `number().oneOfValues([3, 5])` will infer <b>3 | 5</b> as the type.

- <b>Boolean Literals</b>:
  `boolean().onlyTrue()` will infer <b>true</b> as the type.
  `boolean().onlyFalse()` will infer <b>false</b> as the type.

### <a id="h3_custom_builtin_assertions"> Custom (Library Built-in) Assertions </a>

The `custom` method allows you to extend the validation schema with additional asserts. These asserts can either be user-defined or selected from the comprehensive set provided by the library. This flexibility ensures that you can tailor validations to meet specific requirements beyond the standard methods available.
All built-in asserts are documented in the [Built-in Custom Assert Documentation](#builtin_custom_assert_documentation) section.

Example

```typeScript
import { number } from 'bguard/number';
import { min } from 'bguard/number/min';
import { max } from 'bguard/number/max';

const ageSchema = number().custom(min(18), max(120));
```

Library built-in assertions are imported from specific paths for better tree-shaking and smaller bundle sizes.

### <a id="h3_create_custom_assertions"> Create Custom Assertions </a>

An assertion is a function that receives the value and an `ExceptionContext`, and reports a problem
with `ctx.addIssue`. Giving it a translation key and a default message is what lets it take part in
everything the built-in ones do: translations, `setDefaultLanguage`, the `code` on every issue, and
Standard Schema. Four steps:

**1. Write the check.** A factory returns the validation, so the assertion can take arguments.
`ctx.addIssue(expected, received, key)` reports the failure. Under `getAllErrors` it is collected and
validation carries on; otherwise it stops the parse.

**2. Give it a key and a default message, and register them.** The key identifies the failure in every
language and is what an issue's `code` holds. Use a prefix of your own (`app:`, the name of your
project): `s:`, `n:`, `o:`, `c:` and the other short ones belong to bguard. `setToDefaultLocale`
registers the default message once, when the module is first imported.

**3. Translate it** like any built-in message, with `setLocale`. A locale only needs the keys it
translates; the rest fall back to the default messages.

**4. Use it** with `.custom(...)`, and pick the language per parse with `lng`, or once for everything
with `setDefaultLanguage` — which is also what validation through Standard Schema follows.

```typeScript
import { parse, setDefaultLanguage, setLocale, setToDefaultLocale, string } from 'bguard';
import type { ExceptionContext, RequiredValidation } from 'bguard/core';

// 1. The check
const evenLengthKey = 'app:evenLength';

export const evenLength = (): RequiredValidation<string> => (received: string, ctx: ExceptionContext) => {
  if (received.length % 2 !== 0) ctx.addIssue('an even length', received.length, evenLengthKey);
};

// 2. Key and default message, registered once
evenLength.key = evenLengthKey;
evenLength.message = 'The value has {{r}} characters, but {{e}} is required';
setToDefaultLocale(evenLength);

// 3. A translation
setLocale('sr', { 'app:evenLength': 'Tekst ima {{r}} znakova, a potreban je paran broj' });

// 4. Use
const code = string().custom(evenLength());

parse(code, 'abc');
// [[{ code: 'app:evenLength', message: 'The value has 3 characters, but an even length is required', … }], null]

parse(code, 'abc', { lng: 'sr' });
// message: 'Tekst ima 3 znakova, a potreban je paran broj'

setDefaultLanguage('sr');
code['~standard'].validate('abc');
// { issues: [{ code: 'app:evenLength', message: 'Tekst ima 3 znakova, a potreban je paran broj', … }] }
```

What goes into a message:

- `{{e}}` is the first argument of `addIssue`, `{{r}}` the second, and `{{p}}` the path to the value,
  such as `.user.name`. Any other `{{name}}` is left as it is.
- `{{r}}` puts the received value into the message. Leave it out for anything that may be secret, and
  pass a description rather than the value as `expected` when comparing against another field: issues
  are often logged or returned to the client. Above, the length is reported, not the text.
- For a one-off rule in a single-language app, the message itself can serve as the key:
  `ctx.addIssue('an even length', received, 'The length must be even')` reports that text as both the
  `code` and the `message`. It cannot be translated later without changing the call, so prefer a key for
  anything reused.

An assertion that has to wait for something, such as a database lookup, is registered with
`customAsync` instead and runs under `parseAsync`; see [Async Validation](#h3_async).

 - Using `ctx.ref` to Reference Other Properties: The `ctx.ref` method allows you to reference other properties in the input object during validation. It takes either a property-access callback — which is type-checked and returns the property's own type, see [Typed Cross-Field References](#h3_typed_ref) — or a string, with each level of nesting separated by a dot (.). However, it's important to note that `ctx.ref` retrieves the <b>original</b> value from the object before any transformations (e.g., `transformBeforeValidation`). This ensures that validations based on cross-property references work consistently, regardless of any transformations applied before validation.
 ```typescript
const loginSchema = object({
  password: string().custom(minLength(8)),
  confirmPassword: string().custom((received, ctx) => {
    if (received !== ctx.ref('password')) {
      // Describe what was expected rather than reporting the password itself: an issue may be logged
      // or sent back to the client.
      ctx.addIssue('the same password', received, 'Not equal to password');
    }
  })
});

```

- Key Points for Developers:

  1. Give every custom assertion a unique key with a prefix of your own; the short prefixes (`s:`, `n:`,
     `b:`, `o:`, `c:` and similar) are reserved for bguard's built-in assertions.
  2. `setToDefaultLocale` throws on a key that is already registered, which is what catches two
     assertions sharing one.
  3. For a nested object `{ foo: { bar: 'baz' } }`, `ctx.ref('foo.bar')` reaches `'baz'` — or, type-checked,
     `ctx.ref((root: Root) => root.foo.bar)`.

### <a id="h3_typed_ref"> Typed Cross-Field References </a>

`ctx.ref` takes a property-access callback as well as a string. Prefer the callback: it is checked
by the compiler, and it hands back the property's own type instead of `unknown`.

```typeScript
import { object, parse, type InferType } from 'bguard';
import { string } from 'bguard/string';
import type { ExceptionContext } from 'bguard/core';

type Signup = InferType<typeof signupSchema>;

const signupSchema = object({
  password: string(),
  confirm: string().custom((received: string, ctx: ExceptionContext) => {
    // `string`, with no cast — and `root.pasword` would not compile
    if (received !== ctx.ref((root: Signup) => root.password)) {
      ctx.addIssue('the same password', received, 'u:mismatch');
    }
  }),
});

parse(signupSchema, { password: 'secret', confirm: 'secret' });
```

Two things the string form cannot give you:

- **A typo is a compile error.** `ctx.ref('pasword')` is a perfectly good string, so it yields
  `undefined` for ever and the comparison against it quietly succeeds or quietly fails — the shape of
  bug that survives a review, because the line reads correctly.
- **The result carries the property's type.** `ctx.ref('age')` is `unknown` and every use needs a
  cast; `ctx.ref((root: Signup) => root.age)` is `number`.

Nested properties, array elements and `length` all work: `root.home.city`, `root.rows[0]`,
`root.rows.length`.

**A key that contains a dot is reachable only this way.** `ctx.ref('user.name')` splits into two
segments and finds nothing; `ctx.ref((root) => root['user.name'])` records the property as the single
key it is.

#### Why the type goes on the parameter

`ctx.ref<Signup>(root => root.password)` does **not** compile. TypeScript takes explicit type
arguments all or none, so supplying the root would mean supplying the result too — and the result is
the thing worth inferring. Annotating the callback's parameter infers both.

`InferType<typeof signupSchema>` inside the schema's own definition is not circular: a type alias is
hoisted, and the callback's return type takes no part in inferring the object's shape.

#### What the callback may do

Read properties, and nothing else. It is not called with your data — it is called with a recorder
that notes each key and returns itself, so the walk *is* the path. A comparison inside it compares a
recorder, arithmetic on it is `NaN`, and a callback that reads two properties produces a path that is
neither. Calling something mid-path — `root.rows.filter(…)` — throws, deliberately: a loud failure on
misuse beats a quietly wrong answer.

The string form stays for a path only known at runtime, and both forms read the value the parse
started with, before any `transformBeforeValidation`.

### <a id="h3_sibling"> Reaching a Sibling </a>

`ctx.ref` is absolute. That is fine at the top of an object and awkward inside an array: a rule on
`contacts[i].value` that wants its own row's `kind` has to rebuild the path from the index.

```typeScript
// import other dependencies
// Before: reads an internal, interpolates it, and nothing checks it
ctx.ref('contacts.' + ctx.path[1] + '.kind');
```

`ctx.sibling` asks the parent instead, so the index never appears:

```typeScript
import { object, parseOrFail } from 'bguard';
import { array } from 'bguard/array';
import { string } from 'bguard/string';
import type { ExceptionContext } from 'bguard/core';

interface Contact {
  kind: string;
  value: string;
}

const contactSchema = object({
  contacts: array(
    object({
      kind: string(),
      value: string().custom((received: string, ctx: ExceptionContext) => {
        // this row's `kind`, whatever index the row is at
        if (ctx.sibling((row: Contact) => row.kind) === 'email' && !received.includes('@')) {
          ctx.addIssue('an email address', received, 'u:not-email');
        }
      }),
    }),
  ),
});

parseOrFail(contactSchema, { contacts: [{ kind: 'email', value: 'a@b.c' }] });
```

Both forms of `ref` work here too and mean the same things: the callback is type-checked and returns
the property's own type, the string is for a name known only at runtime and splits on dots — so
`ctx.sibling('address.city')` reaches a sibling's child.

**The dependency graph does not care which you used.** A sibling read records the *absolute* path it
resolved to, so a read from `contacts[0].value` of `kind` appears as `contacts.0.kind` — exactly what
the rebuilt `ref` records, entry for entry.

Two things worth knowing:

- **An array item's parent is the array**, so a sibling there is another index. Consistent rather than
  special-cased, and occasionally what a rule wants.
- **A rule on the root object throws**, because the root has no parent. That is a mistake in the rule
  rather than a condition of the data, and returning `undefined` would give a comparison that quietly
  passes or quietly fails — the failure the typed callback exists to remove.

### <a id="h3_ref_tracking"> Cross-Field Dependencies </a>

`ctx.ref` says that one field's rule reads another. Recording those reads is what makes the
*dependency* visible — that `confirm` depends on `password`, and not the other way round.

A form needs this to avoid a choice between two bad options: re-run the whole schema on every
keystroke, or leave a stale message under a field whose rule reads a value that just moved.

Pass an array and the reads land in it. Nothing is recorded without one, so a parse that does not
ask for this does exactly the work it did before.

```typeScript
import { object, parse, readsAffectedBy } from 'bguard';
import type { RefRead } from 'bguard';
import { string } from 'bguard/string';
import type { ExceptionContext } from 'bguard/core';

const signupSchema = object({
  password: string(),
  confirm: string().custom((received: string, ctx: ExceptionContext) => {
    if (received !== ctx.ref('password')) ctx.addIssue('a match', received, 'u:mismatch');
  }),
});

const refReads: RefRead[] = [];
parse(signupSchema, { password: 'secret', confirm: 'secret' }, { refReads });

// The user edited `password`. Whose rules have to be asked again?
readsAffectedBy(refReads, 'password').map((read) => read.fromPath); // ['.confirm']
readsAffectedBy(refReads, 'confirm'); // [] — nothing reads it, so nothing else is stale
```

Each entry carries both locations in both forms:

| Field | Meaning |
| --- | --- |
| `from` | Where the rule that called `ref` was running, as keys: `['confirm']`. Empty at the root. |
| `fromPath` | The same location as a string, matching `pathToError`: `'.confirm'`. |
| `to` | The path passed to `ref`, unchanged: `'password'`. |
| `toPath` | `to` as segments, split the way `ref` walked it: `['password']`. |

`fromPath` and `to` are **not the same convention** — one is leading-dot and bracketed, the other is
what you wrote in the call. Compare locations by segments and keep the strings for messages.

That is not only tidiness: `to` is joined with dots, so for a key that itself contains one it reads as
two segments. `toPath` is exact, which is why both are recorded.

Three things worth knowing:

- **A read is only recorded from a validation that actually ran.** A rule that returns early on an
  empty value has read nothing yet. That is why the same array can be handed to many parses: the
  graph fills in as rules get far enough to matter, and never unlearns an edge.
- **`readsAffectedBy` counts a parent and a child as related in both directions.** Replacing
  `address` can change `address.city`, and editing `address.city` changes what reading `address`
  yields. Being too eager revalidates a field that did not need it; being too narrow leaves a wrong
  message on screen.
- **A union member that loses still records its read.** Its errors are discarded, its read is not —
  a known dependency is safer than a missed one.

### <a id="translation"> Translation </a>

Bguard provides default translations for error messages, but you can customize them as needed. Each potential error has an `errorKey` and `errorMessage`.

Example:

Consider the schema:

```typeScript
const testSchema = object({ foo: number().custom(min(5)) });
```

The `min` function has:

```typeScript
const minErrorMessage = 'The received value is less than expected'; // Default error message
const minErrorKey = 'n:min'; // Error key
```

If you want to change the error message for `min`, you can do so by importing the `setLocale` function and setting your custom message:

```typeScript
import { setLocale } from 'bguard/translationMap';

setLocale('SR', {
  'n:min': 'The received value {{r}} found on path {{p}} is less than expected value {{e}}',
  // ... continue adding other translations
});
```

With this setup, in the translation namespace 'SR', if the received value is 4, you'll get an error message like:

`'The received value 4 found on path .foo is less than expected value 5'`

- `{{r}}` - Replaced with the received value.
- `{{p}}` - Replaced with the path to the error.
- `{{e}}` - Replaced with the expected value.

> **Notice:** Do not overwrite the 'default' namespace. If a translation is missing, it will fall back to the 'default' translation.

#### <a id="h4_using_translation"> Using Translations </a>

To apply the new translation, both `parse` and `parseOrFail` functions accept a lng property in the options object provided as the third parameter:

```typeScript
parseOrFail(testSchema, { foo: 4 }, { lng: 'SR' });
// or
parse(testSchema, { foo: 4 }, { lng: 'SR' });
```

To use a language everywhere, without passing `lng` to each parse, set it once with
`setDefaultLanguage`. It also applies to validation through [Standard Schema](#h3_standard_schema),
which has no way to receive an `lng` — so a form library calling the schema that way shows translated
messages too:

```typeScript
import { parse, setDefaultLanguage, setLocale, string } from 'bguard';
import { minLength } from 'bguard/string/minLength';

setLocale('SR', { 's:minLength': 'Tekst mora imati bar {{e}} znakova' });
setDefaultLanguage('SR');

const schema = string().custom(minLength(3));
parse(schema, 'ab'); // message: 'Tekst mora imati bar 3 znakova'
parse(schema, 'ab', { lng: 'default' }); // an lng passed to parse still wins
schema['~standard'].validate('ab'); // message: 'Tekst mora imati bar 3 znakova'
```

The locale has to be registered with `setLocale` first; an unknown name throws a `BuildSchemaError`
rather than silently leaving every message in English. `setDefaultLanguage('default')` restores the
built-in messages, and `clearLocales()` does too. The setting is process-wide, so a server answering
each request in its own language should keep passing `lng` instead.

#### <a id="common_and_custom_translations"> Common and Custom Translations </a>

We have two sets of translations: common errors and specific assertions.

<b>Common Error Translations</b>:

```
'c:optional': 'The required value is missing',
'c:nullable': 'Value should not be null',
'c:array': 'Expected an array but received a different type',
'c:objectType': 'Expected an object but received a different type',
'c:objectTypeAsArray': 'Expected an object but received an array. Invalid type of data',
'c:unrecognizedProperty': 'This property is not allowed in the object',
'c:requiredProperty': 'Missing required property in the object',
'c:invalidType': 'Invalid type of data',
'c:isBoolean': 'The received value is not {{e}}',
'c:date': 'The received value is not a valid instance of Date',
'c:nan': 'The received number is not a valid number',
'c:infinity': 'The received number is not finite',
'c:union': 'The received value does not match any of the expected types',
'c:unionAttempts': 'The received value takes too many attempts to match against a union',
'c:maxDepth': 'The received value is nested deeper than the {{e}} levels allowed',
'c:tupleLength': 'The received tuple has {{r}} entries but {{e}} were expected',
```

<b>Custom Assertion Translations</b>:

For custom assertions, each key and message are located in separate files for better code splitting. There are multiple ways to identify a key:

<b>1.</b> Key Construction:
Keys are constructed as `'{typeId}:{functionName}'`, where `typeId` represents:

- c - common
- n - numbers
- s - strings
- b - boolean
- a - array
- o - object
- sy - symbol
- f - function
- bi - bigint
- m - mixed
- dt - date

Each `typeId` maps to the folder from which custom assertions are retrieved (except 'common', as explained above).

Example:

```typeScript
import { maxLength } from 'bguard/string/maxLength';
```

The function located in `'bguard/string/maxLength'` will have the key `'s:maxLength'`.

<b>2.</b> Assertion Function Properties:

Each assert function has two additional properties: `key` and `message`.

```typeScript
import { maxLength } from 'bguard/string/maxLength';

console.log(maxLength.key); // Output: 's:maxLength'
console.log(maxLength.message); // Output: 'The received value length is greater than expected'
```

> **Notice:** Do not directly change these values.

<b>3.</b> IDE Support:
Each key and message will be visible in text editors that support JSDoc IntelliSense.
### <a id="builtin_custom_assert_documentation"> Built-in Custom Assert Documentation </a> 

#### <a id="assertdir_string"> string </a>
   
 <b>Prerequisites</b>
   
```typescript
import { string } from 'bguard/string';
```
   
* _Description_ Creates a new schema for validating string values.
* _Example_
```typescript
 const schema = string();
 parseOrFail(schema, 'hello'); // Validates successfully
 parseOrFail(schema, 123); // Throws a validation error
```

##### <a id="assert_string_method_equalto"> equalTo </a>
 * _Description_ Restricts the schema to exactly match the specified value and infers the literal value as the TypeScript type.
* _Param_ expectedValue - The value that the schema must exactly match.
* _Example_
```typescript
 string().equalTo('hello'); // Infers the type 'hello'
```

##### <a id="assert_string_method_oneofvalues"> oneOfValues </a>
 * _Description_ Restricts the schema to match one of the specified values and infers the union of those values as the TypeScript type.
* _Param_ expectedValues - An array of values that the schema can match.
* _Example_
```typescript
 string().oneOfValues(['foo', 'bar']); // Infers the type 'foo' | 'bar'
```

Reads the once-only flag without setting it. The flag belongs on the schema that `custom`
 returns, not on the one it was derived from.
   
        
##### <a id="assert_atleastonedigit_string"> atLeastOneDigit </a>
        
```typescript
import { atLeastOneDigit } from 'bguard/string/atLeastOneDigit';
```
        
* _Description_ Asserts that a string value contains at least one digit.
* _Throws_ {ValidationError} if the received value does not contain at least one digit.
* _Example_
```typescript
 const schema = string().custom(atLeastOneDigit());
 parseOrFail(schema, 'abc123'); // Valid
 parseOrFail(schema, 'abcdef'); // Throws an error: 'The received value does not contain at least one digit'
```
* _See_ Error Translation Key = 's:atLeastOneDigit'
        
        
##### <a id="assert_atleastonelowerchar_string"> atLeastOneLowerChar </a>
        
```typescript
import { atLeastOneLowerChar } from 'bguard/string/atLeastOneLowerChar';
```
        
* _Description_ Asserts that a string value contains at least one lowercase character.
* _Throws_ {ValidationError} if the received value does not contain at least one lowercase character.
* _Example_
```typescript
 const schema = string().custom(atLeastOneLowerChar());
 parseOrFail(schema, 'abcDEF'); // Valid
 parseOrFail(schema, 'ABCDEF'); // Throws an error: 'The received value does not contain at least one lowercase character'
```
* _See_ Error Translation Key = 's:atLeastOneLowerChar'
        
        
##### <a id="assert_atleastonespecialchar_string"> atLeastOneSpecialChar </a>
        
```typescript
import { atLeastOneSpecialChar } from 'bguard/string/atLeastOneSpecialChar';
```
        
* _Description_ Asserts that a string value contains at least one special character.
* _Param_ {string} [allowedSpecialChars=*] The string containing allowed special characters. Defaults to '*@$!#%&()^~{}'.
* _Throws_ {ValidationError} if the received value does not contain at least one of the allowed special characters.
* _Example_
```typescript
 const schema = string().custom(atLeastOneSpecialChar()); // Default special characters
 parseOrFail(schema, 'abc!def'); // Valid
 parseOrFail(schema, 'abcdef');  // Throws an error: 'The received value does not contain at least one special character'

 const customSchema = string().custom(atLeastOneSpecialChar('@$')); // Custom special characters
 parseOrFail(customSchema, 'abc@def'); // Valid
 parseOrFail(customSchema, 'abcdef');  // Throws an error: 'The received value does not contain at least one special character'
```
* _See_ Error Translation Key = 's:atLeastOneSpecialChar'
        
        
##### <a id="assert_atleastoneupperchar_string"> atLeastOneUpperChar </a>
        
```typescript
import { atLeastOneUpperChar } from 'bguard/string/atLeastOneUpperChar';
```
        
* _Description_ Asserts that a string value contains at least one uppercase character.
* _Throws_ {ValidationError} if the received value does not contain at least one uppercase character.
* _Example_
```typescript
 const schema = string().custom(atLeastOneUpperChar());
 parseOrFail(schema, 'abcDEF'); // Valid
 parseOrFail(schema, 'abcdef'); // Throws an error: 'The received value does not contain at least one uppercase character'
```
* _See_ Error Translation Key = 's:atLeastOneUpperChar'
        
        
##### <a id="assert_contains_string"> contains </a>
        
```typescript
import { contains } from 'bguard/string/contains';
```
        
* _Description_ Asserts that a string value contains a specified substring.
* _Param_ {string} substring The substring that must be present in the string value.
* _Throws_ {ValidationError} if the received value does not contain the required substring.
* _Example_
```typescript
 const schema = string().custom(contains('foo'));
 parseOrFail(schema, 'foobar'); // Valid
 parseOrFail(schema, 'bar'); // Throws an error: 'The received value does not contain the required substring'
```
* _See_ Error Translation Key = 's:contains'
        
        
##### <a id="assert_email_string"> email </a>
        
```typescript
import { email } from 'bguard/string/email';
```
        
* _Description_ Asserts that a string value matches the email pattern, the same one JSON Schema's
 `format: 'email'` uses. ASCII only: letters, digits and ``!#$%&'*+/=?^_`{|}~-`` in the local part,
 separated by single dots, then `@` and a domain of at least two hostname labels. Non-ASCII addresses
 such as `ünï@test.org` are rejected; use `regExp` for a different rule.
* _Throws_ {ValidationError} if the received value does not match the email pattern.
* _Example_
```typescript
 const schema = string().custom(email());
 parseOrFail(schema, 'example@example.com'); // Valid
 parseOrFail(schema, 'invalid-email');      // Throws an error: 'The received value does not match the required email pattern'
```
* _See_ - Error Translation Key = 's:email'
        
        
##### <a id="assert_endswith_string"> endsWith </a>
        
```typescript
import { endsWith } from 'bguard/string/endsWith';
```
        
* _Description_ Asserts that a string value ends with a specified substring.
* _Param_ {string} substring The substring that the string value must end with.
* _Throws_ {ValidationError} if the received value does not end with the required substring.
* _Example_
```typescript
 const schema = string().custom(endsWith('bar'));
 parseOrFail(schema, 'foobar'); // Valid
 parseOrFail(schema, 'foofoo'); // Throws an error: 'The received value does not end with the required substring'
```
* _See_ Error Translation Key = 's:endsWith'
        
        
##### <a id="assert_isalpha_string"> isAlpha </a>
        
```typescript
import { isAlpha } from 'bguard/string/isAlpha';
```
        
* _Description_ Asserts that a string is made of letters only, in any script: `Đorđe`, `Ђорђе` and
 `Zoë` pass, while digits, spaces, hyphens and punctuation do not. Combining accents after a letter and
 the zero-width joiners some scripts use between letters are allowed. The empty string is rejected.
* _Throws_ {ValidationError} if the received string contains anything other than letters.
* _Example_
```typescript
 const schema = string().custom(isAlpha());
 parseOrFail(schema, 'Đorđe');    // Valid
 parseOrFail(schema, 'Ana Marija'); // Throws an error: 'The received value must contain only letters'
 parseOrFail(schema, 'R2D2');     // Throws an error: 'The received value must contain only letters'
```
* _See_ Error Translation Key = 's:isAlpha'
        
        
##### <a id="assert_isalphanumeric_string"> isAlphaNumeric </a>
        
```typescript
import { isAlphaNumeric } from 'bguard/string/isAlphaNumeric';
```
        
* _Description_ Asserts that a string is made of letters and digits only. Letters may be in any script,
 as in `isAlpha`; spaces, hyphens, underscores and punctuation are rejected, and so is the empty string.
* _Throws_ {ValidationError} if the received string contains anything other than letters and digits.
* _Example_
```typescript
 const schema = string().custom(isAlphaNumeric());
 parseOrFail(schema, 'Šifra2024'); // Valid
 parseOrFail(schema, 'user_name'); // Throws an error: 'The received value must contain only letters and digits'
```
* _See_ Error Translation Key = 's:isAlphaNumeric'
        
        
##### <a id="assert_iscreditcard_string"> isCreditCard </a>
        
```typescript
import { isCreditCard } from 'bguard/string/isCreditCard';
```
        
* _Description_ Asserts that a string is a plausible payment card number: 12 to 19 digits, optionally
 grouped by spaces or hyphens, not all zeros, whose last digit is the correct Luhn check digit. This catches typos; it
 does not say that the card exists, nor which network issued it. The value is returned as received, with
 its separators.
* _Throws_ {ValidationError} if the received string is not a valid card number.
* _Example_
```typescript
 const schema = string().custom(isCreditCard());
 parseOrFail(schema, '4111 1111 1111 1111'); // Valid
 parseOrFail(schema, '4111 1111 1111 1112'); // Throws an error: the check digit is wrong
```
* _See_ Error Translation Key = 's:isCreditCard'
        
        
##### <a id="assert_ishexcolor_string"> isHexColor </a>
        
```typescript
import { isHexColor } from 'bguard/string/isHexColor';
```
        
* _Description_ Asserts that a string is a hexadecimal color as CSS writes it: `#` followed by 3, 4, 6 or
 8 hex digits (`#fff`, `#ffff`, `#ffffff`, `#ffffff80`), in either case. The `#` is required.
* _Throws_ {ValidationError} if the received string is not a hexadecimal color.
* _Example_
```typescript
 const schema = string().custom(isHexColor());
 parseOrFail(schema, '#1E90FF'); // Valid
 parseOrFail(schema, '1E90FF');  // Throws an error: 'The received value is not a hexadecimal color'
 parseOrFail(schema, '#12345');  // Throws an error: 'The received value is not a hexadecimal color'
```
* _See_ Error Translation Key = 's:isHexColor'
        
        
##### <a id="assert_isjson_string"> isJson </a>
        
```typescript
import { isJson } from 'bguard/string/isJson';
```
        
* _Description_ Asserts that a string is valid JSON text, as `JSON.parse` reads it. Any JSON value counts,
 including `'42'`, `'"text"'`, `'true'` and `'null'`, not only objects and arrays. The value is returned
 as the string it was; parse it yourself, or in a `transformBeforeValidation`, if you need the data.
* _Throws_ {ValidationError} if the received string is not valid JSON.
* _Example_
```typescript
 const schema = string().custom(isJson());
 parseOrFail(schema, '{"a":[1,2]}'); // Valid
 parseOrFail(schema, "{'a':1}");     // Throws an error: 'The received value is not valid JSON'
```
* _See_ Error Translation Key = 's:isJson'
        
        
##### <a id="assert_isnumeric_string"> isNumeric </a>
        
```typescript
import { isNumeric } from 'bguard/string/isNumeric';
```
        
* _Description_ Asserts that a string is a plain decimal number: an optional `+` or `-`, ASCII digits and
 an optional fraction after a `.`. Exponents (`1e5`), whitespace, thousands separators, `Infinity` and
 the empty string are rejected. For digits only, use `regExp(/^\d+$/)`.
* _Throws_ {ValidationError} if the received string is not a plain decimal number.
* _Example_
```typescript
 const schema = string().custom(isNumeric());
 parseOrFail(schema, '-12.5'); // Valid
 parseOrFail(schema, '1e5');   // Throws an error: 'The received value is not a numeric string'
 parseOrFail(schema, '1,000'); // Throws an error: 'The received value is not a numeric string'
```
* _See_ Error Translation Key = 's:isNumeric'
        
        
##### <a id="assert_isphonenumber_string"> isPhoneNumber </a>
        
```typescript
import { isPhoneNumber } from 'bguard/string/isPhoneNumber';
```
        
* _Description_ Asserts that a string is a phone number in the international E.164 format: a `+`, the
 country code, and the subscriber number, with no spaces or punctuation and at most 15 digits
 (`+381641234567`). This checks the format only, not that the number exists or fits its country's
 numbering plan, which needs per-country metadata such as libphonenumber's. Strip spaces, dashes and
 brackets before validating, for example with `transformBeforeValidation`.
* _Throws_ {ValidationError} if the received string is not in E.164 format.
* _Example_
```typescript
 const schema = string().custom(isPhoneNumber());
 parseOrFail(schema, '+381641234567'); // Valid
 parseOrFail(schema, '064 123 4567');  // Throws an error: no country code, and spaces
 parseOrFail(schema, '+0641234567');   // Throws an error: a country code never starts with 0
```
* _See_ Error Translation Key = 's:isPhoneNumber'
        
        
##### <a id="assert_isvaliddate_string"> isValidDate </a>
        
```typescript
import { isValidDate } from 'bguard/string/isValidDate';
```
        
* _Description_ Asserts that a string is a valid date in the format YYYY-MM-DD (RFC 3339 `full-date`).
 Any four-digit year is accepted, and the day has to exist: `2021-02-29` and `2020-04-31` are rejected.
* _Throws_ {ValidationError} if the received string is not a valid date.
* _Example_
```typescript
 const schema = string().custom(isValidDate());
 parseOrFail(schema, "2020-01-01"); // Valid
 parseOrFail(schema, "2020-1-1");   // Throws an error: 'The received value is not a valid date'
 parseOrFail(schema, "2020-01-32"); // Throws an error: 'The received value is not a valid date'
 parseOrFail(schema, "2021-02-29"); // Throws an error: 2021 is not a leap year
```
* _See_ Error Translation Key = 's:isValidDate'
        
        
##### <a id="assert_isvaliddatetime_string"> isValidDateTime </a>
        
```typescript
import { isValidDateTime } from 'bguard/string/isValidDateTime';
```
        
* _Description_ Asserts that a string value is a valid ISO 8601 datetime string.
* _Param_ {DateTimeOptions} options Options to control the validation:
 - `offset`: If `true`, allows timezone offsets in the datetime string.
 - `precision`: Specify the exact number of fractional second digits allowed (e.g., 3 for milliseconds).
   `0` forbids a fraction. Anything but a non-negative integer throws a `BuildSchemaError`.

 Every part is range-checked and the day has to exist, so `2021-02-29T00:00:00Z` and
 `2020-01-01T24:00:00Z` are rejected. Leap seconds are rejected too, since a Date cannot hold one.
* _Throws_ {ValidationError} if the received value is not a valid datetime string according to the options.
* _Example_
```typescript
 const schema = string().custom(isValidDateTime());
 parseOrFail(schema, "2024-01-01T00:00:00Z"); // Valid
 parseOrFail(schema, "2024-01-01T00:00:00.123Z"); // Valid
 parseOrFail(schema, "2024-01-01T00:00:00+03:00"); // Invalid (no offsets allowed)

 const schemaWithOffset = string().custom(isValidDateTime({ offset: true }));
 parseOrFail(schemaWithOffset, "2024-01-01T00:00:00+04:00"); // Valid

 const schemaWithPrecision = string().custom(isValidDateTime({ precision: 3 }));
 parseOrFail(schemaWithPrecision, "2024-01-01T00:00:00.123Z"); // Valid
 parseOrFail(schemaWithPrecision, "2024-01-01T00:00:00.123456Z"); // Invalid
```
* _See_ Error Translation Key = 's:isValidDateTime'
        
        
##### <a id="assert_isvalidtime_string"> isValidTime </a>
        
```typescript
import { isValidTime } from 'bguard/string/isValidTime';
```
        
* _Description_ Asserts that a string is a valid time in the format HH:mm:ss, with optional fractional seconds.
* _Param_ {IsValidTimeOptions} options Optional settings to configure the validation.
 - `precision`: the exact number of fractional second digits required. `0` forbids a fraction. Anything
   but a non-negative integer throws a `BuildSchemaError`.
* _Throws_ {ValidationError} if the received string is not a valid time.
* _Example_
```typescript
 const schema = string().custom(isValidTime());
 parseOrFail(schema, "00:00:00"); // Valid
 parseOrFail(schema, "23:59:59.9999999"); // Valid
 parseOrFail(schema, "00:00:00.256Z");   // Throws an error: 'The received value is not a valid time'

 const schemaWithPrecision = string().custom(isValidTime({ precision: 3 }));
 parseOrFail(schemaWithPrecision, "00:00:00.256"); // Valid
 parseOrFail(schemaWithPrecision, "00:00:00");    // Throws an error: 'The received value is not a valid time'
```
* _See_ Error Translation Key = 's:isValidTime'
        
        
##### <a id="assert_lowercase_string"> lowerCase </a>
        
```typescript
import { lowerCase } from 'bguard/string/lowerCase';
```
        
* _Description_ Asserts that a string value is in lowercase.
* _Throws_ {ValidationError} if the received value is not in lowercase.
* _Example_
```typescript
 const schema = string().custom(lowerCase());
 parseOrFail(schema, 'valid');   // Valid
 parseOrFail(schema, 'Invalid'); // Throws an error: 'The received value is not in lowercase'
```
* _See_ Error Translation Key = 's:lowerCase'
        
        
##### <a id="assert_maxlength_string"> maxLength </a>
        
```typescript
import { maxLength } from 'bguard/string/maxLength';
```
        
* _Description_ Asserts that the length of a string value is not greater than a specified maximum length.
 The length is JavaScript's, in UTF-16 units, so most emoji count as two or more.
* _Param_ {number} expected The maximum allowed length for the string.
* _Throws_ {ValidationError} if the length of the received value is greater than the expected length.
* _Example_
```typescript
 const schema = string().custom(maxLength(10));
 parseOrFail(schema, 'short');   // Valid
 parseOrFail(schema, 'this is a very long string'); // Throws an error: 'The received value length is greater than expected'
```
* _See_ Error Translation Key = 's:maxLength'
        
        
##### <a id="assert_minlength_string"> minLength </a>
        
```typescript
import { minLength } from 'bguard/string/minLength';
```
        
* _Description_ Asserts that the length of a string value is not less than a specified minimum length.
 The length is JavaScript's, in UTF-16 units, so most emoji count as two or more.
* _Param_ {number} expected The minimum required length for the string.
* _Throws_ {ValidationError} if the length of the received value is less than the expected length.
* _Example_
```typescript
 const schema = string().custom(minLength(5));
 parseOrFail(schema, 'short');    // Throws an error: 'The received value length is less than expected'
 parseOrFail(schema, 'adequate'); // Valid
```
* _See_ Error Translation Key = 's:minLength'
        
        
##### <a id="assert_regexp_string"> regExp </a>
        
```typescript
import { regExp } from 'bguard/string/regExp';
```
        
* _Description_ Asserts that a string value matches a specified regular expression pattern.
* _Param_ {RegExp} expected The regular expression pattern that the string value should match. A `g` or
 `y` flag does not make validation stateful: every value is tested from the start of the string.
* _Throws_ {ValidationError} if the received value does not match the expected pattern.
* _Example_
```typescript
 const schema = string().custom(regExp(/^[A-Za-z0-9]+$/)); // Validates against alphanumeric pattern
 parseOrFail(schema, 'valid123');   // Valid
 parseOrFail(schema, 'invalid!@#'); // Throws an error: 'The received value does not match the required text pattern'
```
* _See_ Error Translation Key = 's:regExp'
        
        
##### <a id="assert_startswith_string"> startsWith </a>
        
```typescript
import { startsWith } from 'bguard/string/startsWith';
```
        
* _Description_ Asserts that a string value starts with a specified substring.
* _Param_ {string} substring The substring that the string value must start with.
* _Throws_ {ValidationError} if the received value does not start with the required substring.
* _Example_
```typescript
 const schema = string().custom(startsWith('foo'));
 parseOrFail(schema, 'foobar'); // Valid
 parseOrFail(schema, 'barfoo'); // Throws an error: 'The received value does not start with the required substring'
```
* _See_ Error Translation Key = 's:startsWith'
        
        
##### <a id="assert_uppercase_string"> upperCase </a>
        
```typescript
import { upperCase } from 'bguard/string/upperCase';
```
        
* _Description_ Asserts that a string value is entirely in uppercase.
* _Throws_ {ValidationError} if the received value is not in uppercase.
* _Example_
```typescript
 const schema = string().custom(upperCase());
 parseOrFail(schema, 'VALID');    // Valid
 parseOrFail(schema, 'INVALID');  // Throws an error: 'The received value is not in uppercase'
 parseOrFail(schema, 'Valid');    // Throws an error: 'The received value is not in uppercase'
```
* _See_ Error Translation Key = 's:upperCase'
        
        
##### <a id="assert_uuid_string"> uuid </a>
        
```typescript
import { uuid } from 'bguard/string/uuid';
```
        
* _Description_ Asserts that a string value matches the UUID format.
* _Throws_ {ValidationError} if the received value is not a valid UUID.
* _Example_
```typescript
 const schema = string().custom(uuid());
 parseOrFail(schema, '123e4567-e89b-12d3-a456-426614174000'); // Valid
 parseOrFail(schema, 'invalid-uuid'); // Throws an error: 'The received value is not a valid UUID'
```
* _See_ Error Translation Key = 's:uuid'
        
        
##### <a id="assert_uuidv1_string"> uuidV1 </a>
        
```typescript
import { uuidV1 } from 'bguard/string/uuidV1';
```
        
* _Description_ Asserts that a string value matches the UUID v1 format.
* _Throws_ {ValidationError} if the received value is not a valid UUID v1.
* _Example_
```typescript
 const schema = string().custom(uuidV1());
 parseOrFail(schema, '550e8400-e29b-11d4-a716-446655440000'); // Valid
 parseOrFail(schema, '550e8400-e29b-21d4-a716-446655440000'); // Throws an error: 'The received value is not a valid UUID v1'
 parseOrFail(schema, 'invalid-uuid'); // Throws an error: 'The received value is not a valid UUID v1'
```
* _See_ Error Translation Key = 's:uuidV1'
        
        
##### <a id="assert_uuidv2_string"> uuidV2 </a>
        
```typescript
import { uuidV2 } from 'bguard/string/uuidV2';
```
        
* _Description_ Asserts that a string value matches the UUID v2 format.
* _Throws_ {ValidationError} if the received value is not a valid UUID v2.
* _Example_
```typescript
 const schema = string().custom(uuidV2());
 parseOrFail(schema, '550e8400-e29b-21d4-a716-446655440000'); // Valid
 parseOrFail(schema, '550e8400-e29b-31d4-d716-446655440000'); // Throws an error: 'The received value is not a valid UUID v2'
 parseOrFail(schema, 'invalid-uuid'); // Throws an error: 'The received value is not a valid UUID v2'
```
* _See_ Error Translation Key = 's:uuidV2'
        
        
##### <a id="assert_uuidv3_string"> uuidV3 </a>
        
```typescript
import { uuidV3 } from 'bguard/string/uuidV3';
```
        
* _Description_ Asserts that a string value matches the UUID v3 format.
* _Throws_ {ValidationError} if the received value is not a valid UUID v3.
* _Example_
```typescript
 const schema = string().custom(uuidV3());
 parseOrFail(schema, '550e8400-e29b-38d1-a456-426614174000'); // Valid
 parseOrFail(schema, '550e8400-e29b-28d1-a456-426614174000'); // Throws an error: 'The received value is not a valid UUID v3'
 parseOrFail(schema, 'invalid-uuid'); // Throws an error: 'The received value is not a valid UUID v3'
```
* _See_ Error Translation Key = 's:uuidV3'
        
        
##### <a id="assert_uuidv4_string"> uuidV4 </a>
        
```typescript
import { uuidV4 } from 'bguard/string/uuidV4';
```
        
* _Description_ Asserts that a string value matches the UUID v4 format.
* _Throws_ {ValidationError} if the received value is not a valid UUID v4.
* _Example_
```typescript
 const schema = string().custom(uuidV4());
 parseOrFail(schema, '123e4567-e89b-42d3-a456-426614174000'); // Valid
 parseOrFail(schema, '123e4567-e89b-12d3-a456-426614174000'); // Throws an error: 'The received value is not a valid UUID v4'
 parseOrFail(schema, '123e4567-e89b-a2d3-a456-426614174000'); // Throws an error: 'The received value is not a valid UUID v4'
 parseOrFail(schema, '123e4567-e89b-42d3-c456-426614174000'); // Throws an error: 'The received value is not a valid UUID v4'
 parseOrFail(schema, 'invalid-uuid'); // Throws an error: 'The received value is not a valid UUID v4'
```
* _See_ Error Translation Key = 's:uuidV4'
        
        
##### <a id="assert_uuidv5_string"> uuidV5 </a>
        
```typescript
import { uuidV5 } from 'bguard/string/uuidV5';
```
        
* _Description_ Asserts that a string value matches the UUID v5 format.
* _Throws_ {ValidationError} if the received value is not a valid UUID v5.
* _Example_
```typescript
 const schema = string().custom(uuidV5());
 parseOrFail(schema, '550e8400-e29b-51d4-a716-446655440000'); // Valid
 parseOrFail(schema, '550e8400-e29b-41d4-a716-446655440000'); // Throws an error: 'The received value is not a valid UUID v5'
 parseOrFail(schema, 'invalid-uuid'); // Throws an error: 'The received value is not a valid UUID v5'
```
* _See_ Error Translation Key = 's:uuidV5'
        
        
##### <a id="assert_validurl_string"> validUrl </a>
        
```typescript
import { validUrl } from 'bguard/string/validUrl';
```
        
* _Description_ Asserts that the string value is a valid URL with optional protocol validation.
 The host is a hostname or a bracketed IPv6 address, and the path, query and fragment may only contain
 characters RFC 3986 allows (non-ASCII text has to be percent-encoded). Userinfo such as
 `http://user@host.test/` is rejected.
* _Param_ {string} [protocol] The protocol that the URL must start with (e.g., 'http'). If not provided, any URL starting with 'http://' or 'https://' is considered valid.
* _Throws_ {ValidationError} if the received value does not match the expected URL pattern.
* _Example_
```typescript
 const schema = string().custom(validUrl()); // Validates any URL starting with 'http://' or 'https://'
 parseOrFail(schema, 'http://example.com'); // Valid
 parseOrFail(schema, 'https://example.com'); // Valid
 parseOrFail(schema, 'ftp://example.com');   // Throws an error
 parseOrFail(schema, 'http:example.com');    // Throws an error
 parseOrFail(schema, 'http://[::1]:8080/');  // Valid
 parseOrFail(schema, 'http://example.com/ü'); // Throws an error: encode it as /%C3%BC
```
* _See_ Error Translation Key = 's:validUrl'
        
#### <a id="assertdir_number"> number </a>
   
 <b>Prerequisites</b>
   
```typescript
import { number } from 'bguard/number';
```
   
* _Description_ Creates a new schema for validating number values.
* _Example_
```typescript
 const schema = number();
 parseOrFail(schema, 42); // Validates successfully
 parseOrFail(schema, '42'); // Throws a validation error
```

##### <a id="assert_number_method_equalto"> equalTo </a>
 * _Description_ Restricts the schema to exactly match the specified value and infers the literal value as the TypeScript type.
* _Param_ expectedValue - The value that the schema must exactly match.
* _Example_
```typescript
 number().equalTo(42); // Infers the type 42
```

##### <a id="assert_number_method_oneofvalues"> oneOfValues </a>
 * _Description_ Restricts the schema to match one of the specified values and infers the union of those values as the TypeScript type.
* _Param_ expectedValues - An array of values that the schema can match.
* _Example_
```typescript
 number().oneOfValues([5, 7]); // Infers the type 5 | 7
```
   
        
##### <a id="assert_integer_number"> integer </a>
        
```typescript
import { integer } from 'bguard/number/integer';
```
        
* _Description_ Asserts that a number is an integer: it has no fractional part. `5` and `5.0` pass, `5.5`
 does not. Integers beyond `Number.MAX_SAFE_INTEGER` pass as well, though they cannot all be told apart;
 add `max(Number.MAX_SAFE_INTEGER)` if that matters. In JSON Schema this becomes `type: 'integer'`.
* _Throws_ {ValidationError} if the received number has a fractional part.
* _Example_
```typescript
 const schema = number().custom(integer());
 parseOrFail(schema, 42);  // Valid
 parseOrFail(schema, 4.2); // Throws an error: 'The received value is not an integer'
```
* _See_ Error Translation Key = 'n:integer'
        
        
##### <a id="assert_max_number"> max </a>
        
```typescript
import { max } from 'bguard/number/max';
```
        
* _Description_ Asserts that a number value does not exceed a specified maximum value.
* _Param_ {number} expected The maximum allowable value.
* _Throws_ {ValidationError} if the received value exceeds the expected maximum value.
* _Example_
```typescript
 const schema = number().custom(max(100));
 parseOrFail(schema, 99);  // Valid
 parseOrFail(schema, 100); // Valid
 parseOrFail(schema, 101); // Throws an error: 'The received value is greater than expected'
```
* _See_ Error Translation Key = 'n:max'
        
        
##### <a id="assert_maxexcluded_number"> maxExcluded </a>
        
```typescript
import { maxExcluded } from 'bguard/number/maxExcluded';
```
        
* _Description_ - Asserts that a number value is strictly less than a specified maximum value (i.e., the maximum value is excluded).
* _Param_ {number} expected - The maximum allowable value, which is excluded.
* _Throws_ {ValidationError} if the received value is greater than or equal to the expected maximum value.
* _Example_
```typescript
 const schema = number().custom(maxExcluded(100));
 parseOrFail(schema, 99);  // Valid
 parseOrFail(schema, 100); // Throws an error: 'The received value is greater than or equal to expected'
 parseOrFail(schema, 101); // Throws an error: 'The received value is greater than or equal to expected'
```
* _See_ Error Translation Key = 'n:maxExcluded'
        
        
##### <a id="assert_min_number"> min </a>
        
```typescript
import { min } from 'bguard/number/min';
```
        
* _Description_ Asserts that a number value is not less than a specified minimum value.
* _Param_ {number} expected The minimum allowable value.
* _Throws_ {ValidationError} if the received value is less than the expected minimum value.
* _Example_
```typescript
 const schema = number().custom(min(10));
 parseOrFail(schema, 11);  // Valid
 parseOrFail(schema, 10);  // Valid
 parseOrFail(schema, 9);   // Throws an error: 'The received value is less than expected'
```
* _See_ Error Translation Key = 'n:min'
        
        
##### <a id="assert_minexcluded_number"> minExcluded </a>
        
```typescript
import { minExcluded } from 'bguard/number/minExcluded';
```
        
* _Description_ Asserts that a number value is strictly greater than a specified minimum value (i.e., the minimum value is excluded).
* _Param_ {number} expected The minimum allowable value, which is excluded.
* _Throws_ {ValidationError} if the received value is less than or equal to the expected minimum value.
* _Example_
```typescript
 const schema = number().custom(minExcluded(10));
 parseOrFail(schema, 11);  // Valid
 parseOrFail(schema, 10); // Throws an error: 'The received value is less than or equal to expected'
 parseOrFail(schema, 9);  // Throws an error: 'The received value is less than or equal to expected'
```
* _See_ Error Translation Key = 'n:minExcluded'
        
        
##### <a id="assert_negative_number"> negative </a>
        
```typescript
import { negative } from 'bguard/number/negative';
```
        
* _Description_ Asserts that a number value is negative (less than zero).
* _Throws_ {ValidationError} if the received value is not negative.
* _Example_
```typescript
 const schema = number().custom(negative());
 parseOrFail(schema, -10); // Valid
 parseOrFail(schema, 0);  // Throws an error: 'The received value is not a negative number'
 parseOrFail(schema, 5);  // Throws an error: 'The received value is not a negative number'
```
* _See_ - Error Translation Key = 'n:negative'
        
        
##### <a id="assert_positive_number"> positive </a>
        
```typescript
import { positive } from 'bguard/number/positive';
```
        
* _Description_ Asserts that a number value is positive (greater than zero).
* _Throws_ {ValidationError} if the received value is not positive.
* _Example_
```typescript
 const schema = number().custom(positive());
 parseOrFail(schema, 10);  // Valid
 parseOrFail(schema, 0);  // Throws an error: 'The received value is not a positive number'
 parseOrFail(schema, -5); // Throws an error: 'The received value is not a positive number'
```
* _See_ Error Translation Key = 'n:positive'
        
#### <a id="assertdir_array"> array </a>
   
 <b>Prerequisites</b>
   
```typescript
import { array } from 'bguard/array';
```
   
* _Description_ Creates a new schema for validating arrays where each element must match the specified schema.
 
* _Param_ {T} arraySchema - The schema that each element of the array must match.
* _Example_
```typescript
 const schema = array(string());
 parseOrFail(schema, ['hello', 'world']); // Validates successfully
 parseOrFail(schema, ['hello', 123]); // Throws a validation error
```
   
        
##### <a id="assert_maxarraylength_array"> maxArrayLength </a>
        
```typescript
import { maxArrayLength } from 'bguard/array/maxArrayLength';
```
        
* _Description_ Asserts that the length of an array is not greater than a specified maximum length.
* _Param_ {number} expected The maximum allowed length for the array.
* _Throws_ {ValidationError} if the length of the received value is greater than the expected length.
* _Example_
```typescript
 const schema = array(string()).custom(maxArrayLength(3));
 parseOrFail(schema, ['adequate', 'array']);   // Valid
 parseOrFail(schema, ['adequate', 'array', 'length']);   // Valid
 parseOrFail(schema, ['adequate', 'array', 'length', 'test']); // Throws an error: 'The received value length is greater than expected'
```
* _See_ Error Translation Key = 'a:maxArrayLength'
        
        
##### <a id="assert_minarraylength_array"> minArrayLength </a>
        
```typescript
import { minArrayLength } from 'bguard/array/minArrayLength';
```
        
* _Description_ Asserts that the length of na array is not less than a specified minimum length.
* _Param_ {number} expected The minimum required length for the array.
* _Throws_ {ValidationError} if the length of the received value is less than the expected length.
* _Example_
```typescript
 const schema = array(string()).custom(minArrayLength(3));
 parseOrFail(schema, ['short', 'array']);    // Throws an error: 'The received value length is less than expected'
 parseOrFail(schema, ['adequate', 'array', 'length']); // Valid
 parseOrFail(schema, ['adequate', 'array', 'length', 'test']); // Valid
```
* _See_ Error Translation Key = 'a:minArrayLength'
        
#### <a id="assertdir_bigint"> bigint </a>
   
 <b>Prerequisites</b>
   
```typescript
import { bigint } from 'bguard/bigint';
```
   
* _Description_ - Creates a new schema for validating bigint values.
* _Example_
```typescript
 const schema = bigint();
 parseOrFail(schema, 42n); // Validates successfully
 parseOrFail(schema, 42); // Throws a validation error
 parseOrFail(schema, '42'); // Throws a validation error
```

##### <a id="assert_bigint_method_equalto"> equalTo </a>
 * _Description_ Restricts the schema to exactly match the specified value and infers the literal value as the TypeScript type.
* _Param_ expectedValue - The value that the schema must exactly match.
* _Example_
```typescript
 bigint().equalTo(42n); // Infers the type 42n
```

##### <a id="assert_bigint_method_oneofvalues"> oneOfValues </a>
 * _Description_ Restricts the schema to match one of the specified values and infers the union of those values as the TypeScript type.
* _Param_ expectedValues - An array of values that the schema can match.
* _Example_
```typescript
 bigint().oneOfValues([5n, 7n]); // Infers the type 5n | 7n
```

Reads the once-only flag without setting it. The flag belongs on the schema that `custom`
 returns, not on the one it was derived from.
   
        
##### <a id="assert_bigintmax_bigint"> bigintMax </a>
        
```typescript
import { bigintMax } from 'bguard/bigint/bigintMax';
```
        
* _Description_ Asserts that a bigint value does not exceed a specified maximum value.
* _Param_ {bigint} expected The maximum allowable value.
* _Throws_ {ValidationError} if the received value exceeds the expected maximum value.
* _Example_
```typescript
 const schema = bigint().custom(bigintMax(100n));
 parseOrFail(schema, 99n);  // Valid
 parseOrFail(schema, 100n); // Valid
 parseOrFail(schema, 101n); // Throws an error: 'The received value is greater than expected'
```
* _See_ Error Translation Key = 'bi:max'
        
        
##### <a id="assert_bigintmaxexcluded_bigint"> bigintMaxExcluded </a>
        
```typescript
import { bigintMaxExcluded } from 'bguard/bigint/bigintMaxExcluded';
```
        
* _Description_ - Asserts that a bigint value is strictly less than a specified maximum value (i.e., the maximum value is excluded).
* _Param_ {bigint} expected - The maximum allowable value, which is excluded.
* _Throws_ {ValidationError} if the received value is greater than or equal to the expected maximum value.
* _Example_
```typescript
 const schema = bigint().custom(bigintMaxExcluded(100n));
 parseOrFail(schema, 99n);  // Valid
 parseOrFail(schema, 100n); // Throws an error: 'The received value is greater than or equal to expected'
 parseOrFail(schema, 101n); // Throws an error: 'The received value is greater than or equal to expected'
```
* _See_ Error Translation Key = 'bi:maxExcluded'
        
        
##### <a id="assert_bigintmin_bigint"> bigintMin </a>
        
```typescript
import { bigintMin } from 'bguard/bigint/bigintMin';
```
        
* _Description_ Asserts that a bigint value is not less than a specified minimum value.
* _Param_ {bigint} expected The minimum allowable value.
* _Throws_ {ValidationError} if the received value is less than the expected minimum value.
* _Example_
```typescript
 const schema = bigint().custom(bigintMin(10n));
 parseOrFail(schema, 11n);  // Valid
 parseOrFail(schema, 10n);  // Valid
 parseOrFail(schema, 9n);   // Throws an error: 'The received value is less than expected'
```
* _See_ Error Translation Key = 'bi:min'
        
        
##### <a id="assert_bigintminexcluded_bigint"> bigintMinExcluded </a>
        
```typescript
import { bigintMinExcluded } from 'bguard/bigint/bigintMinExcluded';
```
        
* _Description_ Asserts that a bigint value is strictly greater than a specified minimum value (i.e., the minimum value is excluded).
* _Param_ {bigint} expected The minimum allowable value, which is excluded.
* _Throws_ {ValidationError} if the received value is less than or equal to the expected minimum value.
* _Example_
```typescript
 const schema = bigint().custom(bigintMinExcluded(10n));
 parseOrFail(schema, 11n);  // Valid
 parseOrFail(schema, 10n); // Throws an error: 'The received value is less than or equal to expected'
 parseOrFail(schema, 9n);  // Throws an error: 'The received value is less than or equal to expected'
```
* _See_ Error Translation Key = 'bi:minExcluded'
        
#### <a id="assertdir_date"> date </a>
   
 <b>Prerequisites</b>
   
```typescript
import { date } from 'bguard/date';
```
   
* _Description_ Creates a new schema for validating date values.
* _Example_
```typescript
 const schema = date();
 parseOrFail(schema, true); // Validates successfully
 parseOrFail(schema, 'true'); // Throws a validation error
```
   
        
##### <a id="assert_datemax_date"> dateMax </a>
        
```typescript
import { dateMax } from 'bguard/date/dateMax';
```
        
* _Description_ Asserts that a date value is not greater than a specified maximum value.
* _Param_ {Date | string} expected The maximum allowable value.
* _Throws_ {ValidationError} if the received value is greater than the expected maximum value.
* _Example_
```typescript
 const schema = date().custom(dateMax('2024-12-31'));
 parseOrFail(schema, new Date('2024-12-30'));  // Valid
 parseOrFail(schema, new Date('2024-12-31'));  // Valid
 parseOrFail(schema, new Date('2025-01-01'));  // Throws an error: 'The received value is greater than expected'
```
* _See_ Error Translation Key = 'dt:max'
        
        
##### <a id="assert_datemin_date"> dateMin </a>
        
```typescript
import { dateMin } from 'bguard/date/dateMin';
```
        
* _Description_ Asserts that a number value is not less than a specified minimum value.
* _Param_ {Date | string} expected The minimum allowable value.
* _Throws_ {ValidationError} if the received value is less than the expected minimum value.
* _Example_
```typescript
 const schema = date().custom(dateMin('2023-01-01'));
 parseOrFail(schema, new Date('2023-01-02'));  // Valid
 parseOrFail(schema, new Date('2023-01-01'));  // Valid
 parseOrFail(schema, new Date('2022-12-31'));  // Throws an error: 'The received value is less than expected'
```
* _See_ Error Translation Key = 'dt:min'
        
#### <a id="assertdir_mix"> mix </a>
   
 <b>Prerequisites</b>
   
```typescript
import { oneOfTypes } from 'bguard/mix';
```
   
Listing `'undefined'` infers `| undefined`, so the schema has to accept a missing value as well,
 and an object property holding it has to be optional. Both follow from the `WithUndefined` brand
 plus `isOptional` on the context.

* _Description_ Creates a new schema for validating values that can match any one of the specified primitive types.
 
* _Param_ {T} valueTypes - An array of primitive types that the value can match.
* _Example_
```typescript
 const schema = oneOfTypes(['string', 'number']);
 parseOrFail(schema, 'hello'); // Validates successfully
 parseOrFail(schema, 42); // Validates successfully
 parseOrFail(schema, true); // Throws a validation error
```
   
        
##### <a id="assert_equalto_mix"> equalTo </a>
        
```typescript
import { equalTo } from 'bguard/mix/equalTo';
```
        
* _Description_ Creates a custom assertion that checks if a value is equal to the expected value.
* > **Notice:** It has already been implemented in the number, bigint and string schema. There is no need to use it as a custom assert.
* _Param_ {unknown} expected The value that the received value is expected to match.
* _Throws_ {ValidationError} If the received value does not match the expected value.
* _Example_
```typescript
 const schema = number().custom(equalTo(5)); // Define a schema with a custom assertion
 parseOrFail(schema, 5); // Valid
 parseOrFail(schema, 3); // Throws an error: 'The received value is not equal to expected'
```
* _See_ Error Translation Key = 'm:equalTo'
        
        
##### <a id="assert_oneofvalues_mix"> oneOfValues </a>
        
```typescript
import { oneOfValues } from 'bguard/mix/oneOfValues';
```
        
* _Description_ Creates a custom assertion that checks if a value is equal to the one of expected values.
* > **Notice:** It has already been implemented in the number, bigint and string schema. There is no need to use it as a custom assert.
* _Param_ {unknown} expected The value that the received value is expected to match.
* _Throws_ {ValidationError} If the received value does not match at least one of the expected values.
* _Example_
```typescript
 const schema = number().custom(oneOfValues([5, 4])); // Define a schema with a custom assertion
 parseOrFail(schema, 5); // Valid
 parseOrFail(schema, 4); // Valid
 parseOrFail(schema, 3); // Throws an error: 'The received value is not equal to expected'
```
* _See_ Error Translation Key = 'm:oneOfValues'
        
#### <a id="assertdir_object"> object </a>
   
 <b>Prerequisites</b>
   
```typescript
import { object } from 'bguard/object';
```
   
##### <a id="assert_object_method_allowunrecognized"> allowUnrecognized </a>
 * _Description_ Allows unrecognized properties in the validated object.
 When this method is called, the validation will not fail
 if the received object contains properties not specified
 in the validation schema.
* _Example_
```typescript
  const userSchema = object({
    name: string(),
    age: number(),
  }).allowUnrecognized();

 parseOrFail(userSchema, ({ name: 'John', age: 30, extra: 'value' }););
 //  No error thrown
```

* _Description_ Creates a new schema for validating objects where each property must match the specified schema.
 
* _Param_ {T} shapeSchema - The schema that each property of the object must match.
* _Example_
```typescript
 const schema = object({
   name: string(),
   age: number()
 });
 parseOrFail(schema, { name: 'John', age: 30 }); // Validates successfully
 parseOrFail(schema, { name: 'John', age: '30' }); // Throws a validation error
```
   
        
##### <a id="assert_extend_object"> extend </a>
        
```typescript
import { extend } from 'bguard/object/extend';
```
        
* _Description_ Creates a new object schema with extra properties added.

 A property already declared is replaced by the one given here, which is what distinguishes `extend`
 from `intersection`: `intersection` rejects a duplicate key because it has no basis for choosing,
 while `extend` is an explicit instruction to override.

 The source's object-level assertions are KEPT: this changes which properties are declared only by ADDING to them, not which properties the result
 has, so a rule about the source is still a rule about the result. `pick` and `omit` drop theirs, and
 record why.

 
 @template U
* _Param_ {WithObject<CommonSchema, T>} schema - The object schema to build on.
 @param {U} shapeSchema - The properties to add or replace.
* _Example_
```typescript
 const baseSchema = object({ id: string() });
 const timestamped = extend(baseSchema, { createdAt: string() });
 parseOrFail(timestamped, { id: '1', createdAt: 'now' }); // Validates successfully
```
        
        
##### <a id="assert_maxkeys_object"> maxKeys </a>
        
```typescript
import { maxKeys } from 'bguard/object/maxKeys';
```
        
* _Description_ Ensures that the object has no more than the specified number of keys.
* _Param_ {number} expected - The maximum number of keys allowed in the object: a non-negative integer,
 or `Infinity` for no limit. Anything else throws a `BuildSchemaError`. A key whose value is `undefined`
 is not counted, as in `minKeys`.
* _Throws_ {ValidationError} if the number of the received keys is greater than the expected value.
* _Example_
```typescript
 const schema = object({
   name: string(),
   email: string(),
 })
   .allowUnrecognized()
   .custom(maxKeys(2));

 // This will pass
 parseOrFail(schema, { name: 'John', email: 'john@example.com' });

 // This will throw an error because there are 3 keys
 parseOrFail(schema, { name: 'John', email: 'john@example.com', address: '123 Main St' });
```
* _See_ Error Translation Key = 'o:maxKeys'
        
        
##### <a id="assert_minkeys_object"> minKeys </a>
        
```typescript
import { minKeys } from 'bguard/object/minKeys';
```
        
* _Description_ Ensures that the object has at least the specified number of keys. The counterpart of
 `maxKeys`, and most useful on an object whose properties are all optional, or on a `record`: "send at
 least one of these". A key whose value is `undefined` is not counted, since it sends nothing: form
 libraries and object spreads often fill absent fields with `undefined`, and `{ email: undefined }`
 would otherwise satisfy `minKeys(1)`. JSON cannot carry `undefined`, so this matches `minProperties`.
 It counts the keys that were sent: a property whose `default()` would fill it in does not count,
 which is also how a JSON Schema validator reads `minProperties`.
* _Param_ {number} expected - The minimum number of keys the object must have: a non-negative integer,
 or a `BuildSchemaError` is thrown.
* _Throws_ {ValidationError} if the number of the received keys is less than the expected value.
* _Example_
```typescript
 const schema = object({
   email: string().optional(),
   phone: string().optional(),
 }).custom(minKeys(1));

 parseOrFail(schema, { email: 'a@b.co' }); // Valid
 parseOrFail(schema, {});                  // Throws an error: at least one key is required
```
* _See_ Error Translation Key = 'o:minKeys'
        
        
##### <a id="assert_omit_object"> omit </a>
        
```typescript
import { omit } from 'bguard/object/omit';
```
        
* _Description_ Creates a new object schema without the named properties.

 The original is untouched.

 **The source's OBJECT-level assertions are dropped**, for the reason `pick` records: this changes
 which properties exist, so a rule about the source's shape may be about one that is now gone.
 Re-attach any that still apply — `omit(userSchema, ['secret']).custom(rule)`.

 
 @template K
* _Param_ {WithObject<CommonSchema, T>} schema - The object schema to narrow.
 @param {readonly K[]} keys - The properties to drop.
* _Example_
```typescript
 const userSchema = object({ id: string(), name: string(), secret: string() });
 const publicSchema = omit(userSchema, ['secret']);
 parseOrFail(publicSchema, { id: '1', name: 'a' }); // Validates successfully
```
        
        
##### <a id="assert_partial_object"> partial </a>
        
```typescript
import { partial } from 'bguard/object/partial';
```
        
* _Description_ Creates a new object schema in which every property is optional.

 Each property schema is made optional in its own right, so the original schema and the property
 schemas it holds are unchanged.

 A property's `default()` is removed: a property left out stays out, as in TypeScript's `Partial`, rather
 than being filled in. An update validated with the result then changes only what was sent. To keep a
 default, declare the property again with `extend`.

 The source's object-level assertions are KEPT: this changes whether a property may be absent, not which properties the result
 has, so a rule about the source is still a rule about the result. `pick` and `omit` drop theirs, and
 record why.

 
* _Param_ {WithObject<CommonSchema, T>} schema - The object schema to relax.
* _Example_
```typescript
 const userSchema = object({ id: string(), name: string() });
 const patchSchema = partial(userSchema);
 parseOrFail(patchSchema, {}); // Validates successfully
```
        
        
##### <a id="assert_pick_object"> pick </a>
        
```typescript
import { pick } from 'bguard/object/pick';
```
        
* _Description_ Creates a new object schema keeping only the named properties.

 The original is untouched, and the properties keep the schemas they had, including their assertions
 and metadata.

 **The source's OBJECT-level assertions are dropped** — those added with
 `object({…}).custom(rule)`, not the ones on each property, which are kept. A rule written about
 the source's shape may be about a property this result does not have, and it would run anyway:
 measured, `pick(object({ email, phone }).custom(oneOfThem), ['email'])` reported "one contact
 method" for `{ email: '' }`, naming a `phone` field the picked schema does not declare.

 A rule that only reads properties you kept is still meaningful, and it is dropped along with the
 rest, because nothing can tell the two apart — an object `custom` receives the whole value and
 reads it directly. Re-attach it: `pick(userSchema, ['id', 'name']).custom(rule)`.

 
 @template K
* _Param_ {WithObject<CommonSchema, T>} schema - The object schema to narrow.
 @param {readonly K[]} keys - The properties to keep.
* _Example_
```typescript
 const userSchema = object({ id: string(), name: string(), secret: string() });
 const publicSchema = pick(userSchema, ['id', 'name']);
 parseOrFail(publicSchema, { id: '1', name: 'a' }); // Validates successfully
```

Reads the shape of a schema that must be an object schema. Shared by the object utilities.

Builds a new object schema from a shape, carrying over the source's own settings.

 `keepAssertions` decides the one setting where the utilities genuinely differ: the assertions
 attached to the OBJECT — `object({…}).custom(rule)` — as opposed to those on its properties.

 **Which properties exist** is the question. `pick` and `omit` change it, so a rule written about
 the source's shape may be about a property the result does not have; it ran anyway, against a
 value that could not satisfy it. Measured on a two-field schema with a "one of these is required"
 rule: `pick(schema, ['email'])` reported that failure for `{ email: '' }`, naming a `phone` field
 the picked schema does not declare.

 `partial`, `required` and `extend` leave the property SET intact — the first two change whether a
 property may be absent, the third adds — so a rule about the source is still a rule about the
 result, and dropping it would quietly remove a check.

 Passed explicitly at every call site rather than defaulted, because the answer is the thing that
 differs and a default is a thing to forget.

 `allowUnrecognizedObjectProps` and `meta` always carry: they describe the object itself rather
 than any property of it.
        
        
##### <a id="assert_required_object"> required </a>
        
```typescript
import { required } from 'bguard/object/required';
```
        
* _Description_ Creates a new object schema in which every property is required, the counterpart to
 `partial`.

 A property that carried a default keeps it, so it may still be omitted — a default is what makes a
 property supply its own value rather than optional.

 The source's object-level assertions are KEPT: this changes whether a property may be absent, not which properties the result
 has, so a rule about the source is still a rule about the result. `pick` and `omit` drop theirs, and
 record why.

 
* _Param_ {WithObject<CommonSchema, T>} schema - The object schema to tighten.
* _Example_
```typescript
 const patchSchema = partial(object({ id: string(), name: string() }));
 const fullSchema = required(patchSchema);
 parseOrFail(fullSchema, { id: '1', name: 'a' }); // Validates successfully
 parseOrFail(fullSchema, {}); // Throws a validation error
```
        
### Contributing
Contributions are welcome! Please open an issue or submit a pull request for any bugs or feature requests.