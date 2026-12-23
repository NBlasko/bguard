import { expectEqualTypes } from '../../jest/setup';
import { BuildSchemaError, codeGen, parse, parseAsync, parseOrFail, toJSONSchema, ValidationError } from '../';
import { CommonSchema, ExceptionContext } from '../core';
import { InferInput, InferType } from '../InferType';
import { defaultMaxUnionAttempts } from '../helpers/unionMemo';
import { array } from '../asserts/array';
import { lazy } from '../asserts/lazy';
import { number } from '../asserts/number';
import { min } from '../asserts/number/min';
import { object } from '../asserts/object';
import { extend } from '../asserts/object/extend';
import { partial } from '../asserts/object/partial';
import { required } from '../asserts/object/required';
import { string } from '../asserts/string';
import { minLength } from '../asserts/string/minLength';
import { union } from '../asserts/union';

const codes = (result: readonly [{ code: string }[] | null, unknown]) => result[0]?.map((error) => error.code);

describe('partial() of a property with a default', () => {
  const source = object({ page: number().custom(min(1)).default(1), q: string() });
  const relaxed = partial(source);

  it('leaves out what was left out', () => {
    const value = parseOrFail(relaxed, {});
    expect(Object.keys(value)).toEqual([]);
    expect(parseOrFail(relaxed, { page: 3 })).toEqual({ page: 3 });
    expect(codes(parse(relaxed, { page: 0 }))).toEqual(['n:min']);
  });

  it('says so in the types and in JSON Schema', () => {
    expectEqualTypes<InferType<typeof relaxed>, { page?: number | undefined; q?: string | undefined }>(true);
    expectEqualTypes<InferInput<typeof relaxed>, { page?: number | undefined; q?: string | undefined }>(true);
    expect(toJSONSchema(relaxed, { dialect: null }).properties).toEqual({
      page: { type: 'number', minimum: 1 },
      q: { type: 'string' },
    });
  });

  it('does not change the source', () => {
    expect(parseOrFail(source, { q: 'a' })).toEqual({ page: 1, q: 'a' });
  });

  it('can be made required again, or given a default again', () => {
    expect(codes(parse(required(relaxed), { q: 'a' }))).toEqual(['c:requiredProperty']);
    expect(parseOrFail(extend(relaxed, { page: number().default(9) }), {})).toEqual({ page: 9 });
  });
});

describe('default() with a rule about another field', () => {
  const sameAs = (other: string) => (received: unknown, ctx: ExceptionContext) => {
    if (received !== ctx.sibling(other)) ctx.addIssue('the same', received, 'u:mismatch');
  };

  it('builds with ctx.sibling, and applies the rule when the default is used', () => {
    const schema = object({ a: string(), b: string().custom(sameAs('a')).default('x') });
    expect(parseOrFail(schema, { a: 'x' })).toEqual({ a: 'x', b: 'x' });
    expect(codes(parse(schema, { a: 'y' }))).toEqual(['u:mismatch']);
  });

  it('builds with ctx.ref, which used to read from the default itself', () => {
    const rule = (received: unknown, ctx: ExceptionContext) => {
      if (received !== ctx.ref('a')) ctx.addIssue('the same', received, 'u:mismatch');
    };
    const schema = object({ a: string(), b: union([string().custom(rule), number()]).default('x') });
    expect(parseOrFail(schema, { a: 'x' })).toEqual({ a: 'x', b: 'x' });
    expect(codes(parse(schema, { a: 'y' }))).toEqual(['c:union']);
  });

  it('still checks the other rules, and siblings inside the default', () => {
    expect(() => string().custom(sameAs('a'), minLength(3)).default('x')).toThrow(BuildSchemaError);

    const pair = object({ a: string(), b: string().custom(sameAs('a')) });
    expect(() => pair.default({ a: 'x', b: 'y' })).toThrow(BuildSchemaError);
    expect(() => pair.default({ a: 'x', b: 'x' })).not.toThrow();
  });

  it('still reports a rule that throws', () => {
    const broken = string().custom(() => {
      throw new Error('broken rule');
    });
    expect(() => broken.default('x')).toThrow('broken rule');
  });
});

describe('lazy() takes null and undefined when the schema behind it does', () => {
  const maybe = () => string().nullable().optional();

  it('on its own, in an object and in a union', () => {
    expect(parse(lazy('X', maybe), null)).toEqual([null, null]);
    expect(parse(lazy('X', maybe), undefined)).toEqual([null, undefined]);
    expect(Object.keys(parseOrFail(object({ a: lazy('X', maybe) }), {}))).toEqual([]);
    expect(parseOrFail(union([number(), lazy('X', maybe)]), null)).toBeNull();
  });

  it('and not otherwise', () => {
    expect(codes(parse(lazy('X', string), null))).toEqual(['c:nullable']);
    expect(codes(parse(object({ a: lazy('X', string) }), {}))).toEqual(['c:requiredProperty']);
  });

  it('in JSON Schema, while codeGen follows the type it was given', () => {
    const schema = object({ a: lazy('X', maybe), b: lazy('Y', string) });
    expect(toJSONSchema(schema).required).toEqual(['b']);
    expect(codeGen(schema)).toBe('{\n  a: X;\n  b: Y;\n};');
  });

  it('unless required() said the property has to be there', () => {
    const source = object({ a: lazy('X', maybe) });
    const tightened = required(source);
    expect(codes(parse(tightened, {}))).toEqual(['c:requiredProperty']);
    expect(parseOrFail(tightened, { a: null })).toEqual({ a: null });
    expect(toJSONSchema(tightened).required).toEqual(['a']);
    expect(parseOrFail(source, {})).toEqual({});
    expect(parseOrFail(partial(tightened), {})).toEqual({});
  });

  it('when a union reaches itself, even through a getter that builds a new schema every time', () => {
    const build = (last: CommonSchema): CommonSchema => union([lazy('N', () => build(last)), last]);
    expect(codes(parse(object({ a: build(string()) }), {}))).toEqual(['c:requiredProperty']);
    expect(parseOrFail(object({ a: build(string().optional()) }), {})).toEqual({});
  });
});

describe('a recursive union that cannot be remembered', () => {
  const nest = (depth: number, innermost: unknown) => {
    let value = innermost;
    for (let i = 0; i < depth; i++) value = { op: 'mul', of: value };
    return value;
  };
  const copyOf = (v: unknown) => {
    const { op, of } = v as { op: string; of: unknown };
    return { op, of: typeof of === 'object' ? { ...of } : of } as never;
  };
  const members = (of: () => CommonSchema, change: (v: unknown) => never = (v) => v as never) =>
    union([
      number(),
      object({ of: of(), op: string().equalTo('add') }).transformBeforeValidation(change),
      object({ of: of(), op: string().equalTo('mul') }).transformBeforeValidation(change),
    ]);
  const fresh = (): CommonSchema => members(() => lazy('Expr', fresh));
  const copying: CommonSchema = members(
    () => lazy('Expr', () => copying),
    (v) => (typeof v === 'object' ? copyOf(v) : (v as never)),
  );

  it.each([
    ['a getter that builds a new schema', fresh],
    ['a transform that builds a new value', () => copying],
  ])('is abandoned rather than left to run: %s', async (_name, schema) => {
    const [errors] = parse(schema(), nest(60, 1), { getAllErrors: true });
    const last = errors!.at(-1)!;
    expect(last.code).toBe('c:unionAttempts');
    expect(last.expected).toBe(defaultMaxUnionAttempts);
    expect(last.path.length).toBeGreaterThan(5);

    expect(() => parseOrFail(schema(), nest(60, 1))).toThrow(ValidationError);
    expect(codes(await parseAsync(schema(), nest(60, 1)))).toEqual(['c:unionAttempts']);
  });

  it('does not limit how much data there is', () => {
    const row = object({ v: union([number(), object({ n: union([number(), string()]) })]) });
    const rows = Array.from({ length: defaultMaxUnionAttempts + 5 }, () => ({ v: { n: 'a' } }));
    expect(parse(union([string(), array(row)]), rows)[0]).toBeNull();
  });
});

describe('a property named like one that every object inherits', () => {
  it.each(['constructor', 'toString', '__proto__'])('is absent unless the input has it: %s', (key) => {
    const shape = Object.fromEntries([[key, string().optional()]]);
    expect(Object.keys(parseOrFail(object(shape), {}))).toEqual([]);
    expect(codes(parse(object(Object.fromEntries([[key, string()]])), {}))).toEqual(['c:requiredProperty']);

    const input = JSON.parse(`{"${key}":"v"}`);
    expect(Object.entries(parseOrFail(object(shape), input))).toEqual([[key, 'v']]);
  });

  it('is not found by ctx.sibling either', () => {
    const seen = jest.fn();
    parse(object({ a: string().custom((_, ctx) => seen(ctx.sibling('constructor'))) }), { a: 'x' });
    expect(seen).toHaveBeenCalledWith(undefined);
  });

  it('and a getter of a class instance is still read', () => {
    class User {
      get name() {
        return 'Ana';
      }
    }
    expect(parseOrFail(object({ name: string() }), new User())).toEqual({ name: 'Ana' });
  });
});

describe('two lazy schemas with one name', () => {
  it('are refused when they differ, since one definition cannot describe both', () => {
    const schema = object({ a: lazy('X', string), b: lazy('X', number) });
    expect(() => toJSONSchema(schema)).toThrow("Two different lazy schemas are both named 'X'");
  });

  it('are fine when they come to the same thing', () => {
    const shared = string();
    const schema = object({
      a: lazy('X', string),
      b: lazy('X', string),
      c: lazy('Y', () => shared),
      d: lazy('Y', () => shared),
    });
    expect(toJSONSchema(schema).$defs).toEqual({ X: { type: 'string' }, Y: { type: 'string' } });
  });
});

describe('a rule that throws', () => {
  const broken = () => {
    throw new Error('oops');
  };
  const unexpected = 'Something unexpected happened';
  const messages = (result: readonly [{ message: string }[] | null, unknown]) => result[0]?.map((e) => e.message);

  it('does not hide what was already found', async () => {
    const schema = object({ a: string(), b: string().custom(broken) });
    const input = { a: 1, b: 'x' };
    const wrongType = 'Invalid type of data';
    expect(messages(parse(schema, input, { getAllErrors: true }))).toEqual([wrongType, unexpected]);
    expect(messages(await parseAsync(schema, input, { getAllErrors: true }))).toEqual([wrongType, unexpected]);
    expect(messages(await parseAsync(schema, input))).toEqual([wrongType]);
    expect(messages(parse(schema, { a: 'x', b: 'x' }))).toEqual([unexpected]);
  });

  it('does not lose the issues of async rules that are still running', async () => {
    const slow = async (received: string, ctx: ExceptionContext) => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      ctx.addIssue('free', received, 'u:taken');
    };
    const schema = object({ a: string().customAsync(async () => broken()), b: string().customAsync(slow) });
    const result = await parseAsync(schema, { a: 'x', b: 'x' }, { getAllErrors: true });
    expect(messages(result)).toEqual(['u:taken', unexpected]);
  });
});
