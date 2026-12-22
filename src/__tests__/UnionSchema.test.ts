import Ajv2020 from 'ajv/dist/2020';
import { expectEqualTypes, hasErrors } from '../../jest/setup';
import { parse, parseOrFail, codeGen, BuildSchemaError, setLocale, toJSONSchema } from '../';
import { InferInput, InferType } from '../InferType';
import { CommonSchema, ExceptionContext, RequiredValidation } from '../core';
import { array } from '../asserts/array';
import { boolean } from '../asserts/boolean';
import { oneOfTypes } from '../asserts/mix';
import { number } from '../asserts/number';
import { object } from '../asserts/object';
import { string } from '../asserts/string';
import { required } from '../asserts/object/required';
import { union } from '../asserts/union';
import { email } from '../asserts/string/email';
import { min } from '../asserts/number/min';

const messagesOf = (result: ReturnType<typeof parse>) => (result[0] ?? []).map((e) => e.message);

describe('union', () => {
  describe('construction', () => {
    it('rejects an empty member list', () => {
      expect(() => union([] as unknown as [CommonSchema])).toThrow(BuildSchemaError);
      expect(() => union([] as unknown as [CommonSchema])).toThrow('Missing schemas in union method');
    });

    it('rejects a value that is not an array of schemas', () => {
      expect(() => union(string() as unknown as [CommonSchema])).toThrow('Missing schemas in union method');
    });

    it('names the offending index when a member is not a schema', () => {
      expect(() => union([string(), 'nope'] as unknown as [CommonSchema])).toThrow(
        "Invalid schema in union method at index '1'",
      );
    });

    it('does not alias the array it was given', () => {
      const members: [CommonSchema, CommonSchema] = [string(), number()];
      const schema = union(members);

      members.push(boolean());

      // Mutating the caller's array must not extend the schema.
      expect(hasErrors(parse(schema, true))).toBe(true);
    });
  });

  describe('validation', () => {
    const schema = union([string().custom(email()), number().custom(min(0))]);

    it('accepts a value matching the first member', () => {
      expect(parseOrFail(schema, 'a@b.com')).toBe('a@b.com');
    });

    it('accepts a value matching a later member', () => {
      expect(parseOrFail(schema, 42)).toBe(42);
    });

    it('rejects a value of the right type that fails its member assertions', () => {
      expect(messagesOf(parse(schema, 'not-an-email'))).toEqual([
        'The received value does not match any of the expected types',
      ]);
      expect(messagesOf(parse(schema, -1))).toEqual(['The received value does not match any of the expected types']);
    });

    it('rejects a value matching no member at all', () => {
      expect(hasErrors(parse(schema, true))).toBe(true);
    });

    it('reports a single error rather than one per member', () => {
      // Members are tried against a throwaway context, so a member that does not match must not
      // leave its own errors behind.
      expect(parse(schema, true, { getAllErrors: true })[0]).toHaveLength(1);
    });

    it('throws from parseOrFail', () => {
      expect(() => parseOrFail(schema, true)).toThrow('The received value does not match any of the expected types');
    });

    it('honours a setLocale override for the union message', () => {
      setLocale('unionLng', { 'c:union': 'Nijedan član ne odgovara' });

      expect(parse(schema, true, { lng: 'unionLng' })[0]![0]!.message).toBe('Nijedan član ne odgovara');
    });
  });

  describe('member ordering', () => {
    it('returns the parsed value of the member that matched', () => {
      // The second member transforms, so which member won is observable in the result.
      const schema = union([number(), string().transformBeforeValidation((val: unknown) => `${val as string}!`)]);

      expect(parseOrFail(schema, 7)).toBe(7);
      expect(parseOrFail(schema, 'hi')).toBe('hi!');
    });

    it('lets a coercing member match anything, so its position decides the outcome', () => {
      // A transform runs before the member's own validation, so a member that coerces will accept
      // every value and nothing after it is ever reached. Worth knowing when ordering members.
      const coercingFirst = union([string().transformBeforeValidation((val: unknown) => `${val as string}`), number()]);
      const coercingLast = union([number(), string().transformBeforeValidation((val: unknown) => `${val as string}`)]);

      expect(parseOrFail(coercingFirst, 7)).toBe('7');
      expect(parseOrFail(coercingLast, 7)).toBe(7);
    });

    it('takes the first matching member when members overlap', () => {
      const schema = union([string().equalTo('a'), string()]);

      expectEqualTypes<'a' | string, InferType<typeof schema>>(true);
      expect(parseOrFail(schema, 'a')).toBe('a');
      expect(parseOrFail(schema, 'b')).toBe('b');
    });
  });

  describe('structural discrimination', () => {
    const schema = union([
      object({ kind: string().equalTo('circle'), radius: number() }),
      object({ kind: string().equalTo('square'), side: number() }),
    ]);

    it('picks the member whose shape matches', () => {
      expect(parseOrFail(schema, { kind: 'circle', radius: 2 })).toEqual({ kind: 'circle', radius: 2 });
      expect(parseOrFail(schema, { kind: 'square', side: 3 })).toEqual({ kind: 'square', side: 3 });
    });

    it('rejects a shape belonging to no member', () => {
      expect(hasErrors(parse(schema, { kind: 'circle', side: 3 }))).toBe(true);
      expect(hasErrors(parse(schema, { kind: 'triangle' }))).toBe(true);
    });
  });

  describe('chaining', () => {
    it('supports nullable and optional', () => {
      const nullableSchema = union([string(), number()]).nullable();
      const optionalSchema = union([string(), number()]).optional();

      expect(parseOrFail(nullableSchema, null)).toBeNull();
      expect(hasErrors(parse(nullableSchema, undefined))).toBe(true);
      expect(parseOrFail(optionalSchema, undefined)).toBeUndefined();
      expect(hasErrors(parse(optionalSchema, null))).toBe(true);
    });

    it('supports a default', () => {
      const schema = union([string(), number()]).default(5);

      expect(parseOrFail(schema, undefined)).toBe(5);
      expect(parseOrFail(schema, 'x')).toBe('x');
    });

    it('runs its own asserts, which see the value before any member is tried', () => {
      const seen: unknown[] = [];
      const recordSeen = (): RequiredValidation<unknown> => (received: unknown, ctx: ExceptionContext) => {
        seen.push(received);
        if (received === 'forbidden') ctx.addIssue('anything else', received, 'value is forbidden');
      };

      const schema = union([string(), number()]).custom(recordSeen());

      expect(parseOrFail(schema, 'ok')).toBe('ok');
      expect(seen).toEqual(['ok']);
      expect(parse(schema, 'forbidden')[0]![0]!.message).toBe('value is forbidden');
    });

    it('stays immutable', () => {
      const base = union([string(), number()]);
      const nullable = base.nullable();

      expect(hasErrors(parse(base, null))).toBe(true);
      expect(parseOrFail(nullable, null)).toBeNull();
    });
  });

  describe('a member that is nullable or optional', () => {
    const nullable = union([number(), string().nullable()]);
    const optional = union([number(), string().optional()]);

    it('lets the union take what its type says it takes', () => {
      expectEqualTypes<string | number | null, InferType<typeof nullable>>(true);
      expectEqualTypes<string | number | undefined, InferType<typeof optional>>(true);
      expect(parse(nullable, null)).toEqual([null, null]);
      expect(parse(optional, undefined)).toEqual([null, undefined]);
      expect(parse(union([number(), nullable]), null)).toEqual([null, null]);
      expect(parse(union([number(), optional]), undefined)).toEqual([null, undefined]);
    });

    it('does not let the other one through', () => {
      expect(parse(nullable, undefined)[0]![0]!.code).toBe('c:optional');
      expect(parse(optional, null)[0]![0]!.code).toBe('c:nullable');
    });

    it('makes a property that may be missing, in validation and in JSON Schema', () => {
      const schema = object({ a: optional, b: nullable });
      const document = toJSONSchema(schema, { dialect: null });

      expect(parse(schema, { b: null })).toEqual([null, { b: null }]);
      expect(parse(schema, { a: 1 })[0]![0]!.code).toBe('c:requiredProperty');
      expect(document.required).toEqual(['b']);
      expect(new Ajv2020().compile(document)({ b: null })).toBe(true);
    });

    it('applies the transform of the member that takes null, and no assertion of the union', () => {
      const seen = jest.fn();
      const schema = union([
        number(),
        string()
          .nullable()
          .transformBeforeValidation((received: string | null) => received ?? 'none'),
      ]).custom(seen);

      expect(parse(schema, null)).toEqual([null, 'none']);
      expect(seen).not.toHaveBeenCalled();
    });

    it('gives null to no member that does not take it', () => {
      const trimmed = string().transformBeforeValidation((received: string) => received.trim());
      const asText = string().transformBeforeValidation((received: unknown) => `${received as string}`);

      expect(parse(union([trimmed, number().nullable()]), null)).toEqual([null, null]);
      expect(parse(union([asText, number().nullable()]), null)).toEqual([null, null]);
    });

    it('makes the key optional in the inferred and generated types too', () => {
      const schema = object({ a: optional, b: nullable, c: union([number(), optional]) });
      type Expected = { a?: string | number | undefined; b: string | number | null; c?: string | number | undefined };

      expectEqualTypes<Expected, InferType<typeof schema>>(true);
      expectEqualTypes<Expected, InferInput<typeof schema>>(true);
      expect(codeGen(schema)).toBe(
        '{\n  a?: number | string | undefined;\n  b: number | string | null;\n  c?: number | number | string | undefined;\n};',
      );
    });

    it('is made required by required(), without changing the source', () => {
      const source = object({ a: optional, b: union([number(), optional]) });
      const schema = required(source);

      expectEqualTypes<{ a: string | number; b: string | number }, InferType<typeof schema>>(true);
      expect(parse(schema, { b: 1 })[0]![0]!.code).toBe('c:requiredProperty');
      expect(parse(schema, { a: 1 })[0]![0]!.code).toBe('c:requiredProperty');
      expect(toJSONSchema(schema).required).toEqual(['a', 'b']);
      expect(parse(source, {})).toEqual([null, {}]);
    });

    it('is not made optional by an optional schema under a member default', () => {
      const inner = union([string().optional(), number()]).default(3);
      const schema = object({ a: union([inner, number()]) });

      expect(parse(schema, {})[0]![0]!.code).toBe('c:requiredProperty');
      expect(toJSONSchema(schema).required).toEqual(['a']);
      expect(codeGen(schema)).toMatch(/^{\n {2}a: /);
      // @ts-expect-error the key is required
      const input: InferInput<typeof schema> = {};
      expect(input).toEqual({});
    });

    it('does not claim to take undefined because of a member default', () => {
      const inner = union([string().optional(), number()]).default(3);
      const outer = union([inner, number()]);
      const plain = union([number().default(3), string()]);

      expectEqualTypes<string | number, InferType<typeof outer>>(true);
      expectEqualTypes<string | number, InferInput<typeof outer>>(true);
      expectEqualTypes<string | number, InferInput<typeof plain>>(true);
      expectEqualTypes<string | number | undefined, InferInput<typeof inner>>(true);
      expect(codeGen(outer)).toBe('string | number | number;');
      expect(parse(outer, undefined)[0]![0]!.code).toBe('c:optional');
      expect(parse(plain, undefined)[0]![0]!.code).toBe('c:optional');
    });

    it('replaces an undefined that a member transform produced with the default', () => {
      const blank = string()
        .optional()
        .transformBeforeValidation((received: string) => (received === '' ? undefined : received) as string);
      const members = union([blank, number()]);

      expect(parse(members, '')).toEqual([null, undefined]);
      expect(parse(members.default(5), '')).toEqual([null, 5]);
      expect(parse(members.default(5), 'a')).toEqual([null, 'a']);
      expect(() => members.default('')).toThrow(BuildSchemaError);
    });

    it('generates never for a member that required() leaves accepting nothing', () => {
      const nothing = oneOfTypes(['undefined']);

      expect(codeGen(required(object({ a: union([number(), nothing]), b: nothing })))).toBe(
        '{\n  a: number | never;\n  b: never;\n};',
      );
    });

    it('still lets the union have its own default, which cannot be undefined', () => {
      const schema = object({ a: optional.default(5) });

      expect(parse(schema, {})).toEqual([null, { a: 5 }]);
      expect(codeGen(schema)).toBe('{\n  a: number | string;\n};');
      expectEqualTypes<{ a: number | string }, InferType<typeof schema>>(true);
      const input: InferInput<typeof schema> = {};
      const output: InferType<typeof schema> = parseOrFail(schema, input);
      expect('a' in output).toBe(true);
      expect(() => optional.default(undefined)).toThrow(BuildSchemaError);
    });
  });

  describe('nesting', () => {
    it('works inside an array', () => {
      const schema = array(union([string(), number()]));

      expectEqualTypes<(string | number)[], InferType<typeof schema>>(true);
      expect(parseOrFail(schema, ['a', 1])).toEqual(['a', 1]);
      expect(parse(schema, ['a', true])[0]![0]!.pathToError).toBe('[1]');
    });

    it('works as an object property', () => {
      const schema = object({ value: union([string(), number()]) });

      expectEqualTypes<{ value: string | number }, InferType<typeof schema>>(true);
      expect(parseOrFail(schema, { value: 1 })).toEqual({ value: 1 });
      expect(parse(schema, { value: true })[0]![0]!.pathToError).toBe('.value');
    });

    it('works nested in another union', () => {
      const schema = union([union([string(), number()]), boolean()]);

      expectEqualTypes<string | number | boolean, InferType<typeof schema>>(true);
      expect(parseOrFail(schema, 'a')).toBe('a');
      expect(parseOrFail(schema, true)).toBe(true);
      expect(hasErrors(parse(schema, {}))).toBe(true);
    });
  });

  describe('inferred types', () => {
    it('infers the union of its members', () => {
      const schema = union([string(), number()]);
      expectEqualTypes<string | number, InferType<typeof schema>>(true);
      expectEqualTypes<string, InferType<typeof schema>>(false);
      expect(parseOrFail(schema, 'a')).toBe('a');
      expect(parseOrFail(schema, 1)).toBe(1);
    });

    it('infers literal members', () => {
      const schema = union([string().equalTo('a'), number().equalTo(1)]);
      expectEqualTypes<'a' | 1, InferType<typeof schema>>(true);
      expect(parseOrFail(schema, 'a')).toBe('a');
      expect(hasErrors(parse(schema, 'b'))).toBe(true);
    });

    it('infers object members', () => {
      const schema = union([object({ a: string() }), object({ b: number() })]);
      expectEqualTypes<{ a: string } | { b: number }, InferType<typeof schema>>(true);
      expect(parseOrFail(schema, { b: 1 })).toEqual({ b: 1 });
    });
  });

  describe('codeGen', () => {
    it('joins members with a pipe', () => {
      expect(codeGen(union([string(), number()]))).toBe('string | number;');
    });

    it('parenthesises a union inside an array', () => {
      expect(codeGen(array(union([string(), number()])))).toBe('(string | number)[];');
    });

    it('generates literal members', () => {
      expect(codeGen(union([string().equalTo('a'), number().equalTo(1)]))).toBe(`'a' | 1;`);
    });

    it('appends null and undefined from the union itself', () => {
      expect(codeGen(union([string(), number()]).nullable())).toBe('string | number | null;');
      expect(codeGen(union([string(), number()]).optional())).toBe('string | number | undefined;');
    });

    it('generates object members', () => {
      expect(codeGen(union([object({ a: string() }), object({ b: number() })]))).toBe(
        '{\n  a: string;\n} | {\n  b: number;\n};',
      );
    });
  });
});
