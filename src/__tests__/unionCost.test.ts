import { parse, parseAsync } from '../';
import { CommonSchema, ExceptionContext } from '../core';
import { array } from '../asserts/array';
import { coerceNumber } from '../asserts/coerce/number';
import { lazy } from '../asserts/lazy';
import { number } from '../asserts/number';
import { object } from '../asserts/object';
import { string } from '../asserts/string';
import { union } from '../asserts/union';
import type { RefRead } from '../refTracking';

type Expr = number | { op: string; of: Expr };

const nest = (depth: number, innermost: unknown): unknown => {
  let value = innermost;
  for (let i = 0; i < depth; i++) value = { op: 'mul', of: value };
  return value;
};

/** An expression schema whose two members share the recursive property, counting the leaves it checks. */
const expression = (transform?: (value: unknown) => Expr) => {
  const visits = jest.fn();
  const self = () => lazy<Expr>('Expr', () => expr);
  const base = union([
    number().custom(visits),
    object({ op: string().equalTo('add'), of: self() }),
    object({ op: string().equalTo('mul'), of: self() }),
  ]);
  const expr: CommonSchema = transform ? base.transformBeforeValidation(transform as never) : base;
  return { expr, visits };
};

/**
 * Members of a union that share a recursive property used to validate everything under it once each, so
 * the work doubled with every level. Counted in calls rather than time, which a busy machine would skew.
 */
describe('the cost of a recursive union', () => {
  it.each([
    ['as it comes', undefined],
    ['with a transform that copies the value', (value: unknown) => (typeof value === 'object' ? { ...value } : value)],
  ])('grows with the depth of the input, not exponentially: %s', (_name, transform) => {
    const { expr, visits } = expression(transform as never);

    expect(parse(expr, nest(40, 7))).toEqual([null, nest(40, 7)]);
    expect(parse(expr, nest(40, 'bad'))[0]!.map((error) => error.code)).toEqual(['c:union']);
    // Twice for the innermost number, once per member that holds it.
    expect(visits.mock.calls.length).toBeLessThanOrEqual(4);
  });
});

describe('the cost of a recursive union with several children', () => {
  const build = (children: (self: () => CommonSchema) => Record<string, CommonSchema>) => {
    const visits = jest.fn();
    const self = () => lazy<unknown>('Expr', () => expr);
    const expr: CommonSchema = union([
      number().custom(visits),
      object({ op: string().equalTo('add'), ...children(self) }),
      object({ op: string().equalTo('mul'), ...children(self) }),
    ]);
    return { expr, visits };
  };
  const grow = (step: (deeper: unknown) => object) => {
    let value: unknown = 1;
    for (let i = 0; i < 30; i++) value = { op: 'mul', ...step(value) };
    return value;
  };
  const small = () => ({ op: 'mul', left: 1, right: 1 });

  it('left and right', () => {
    const { expr, visits } = build((self) => ({ left: self(), right: self() }));

    expect(
      parse(
        expr,
        grow((deeper) => ({ left: deeper, right: small() })),
      )[0],
    ).toBeNull();
    expect(visits.mock.calls.length).toBeLessThan(500);
  });

  it('an array', () => {
    const { expr, visits } = build((self) => ({ of: array(self()) }));

    expect(
      parse(
        expr,
        grow((deeper) => ({ of: [deeper, { op: 'mul', of: [1, 1] }] })),
      )[0],
    ).toBeNull();
    expect(visits.mock.calls.length).toBeLessThan(500);
  });

  it('a copy of the schema behind each reference', () => {
    const { expr, visits } = build(() => ({ of: lazy<unknown>('Expr', () => expr.nullable()) }));

    expect(
      parse(
        expr,
        grow((deeper) => ({ of: deeper })),
      )[0],
    ).toBeNull();
    expect(visits.mock.calls.length).toBeLessThan(500);
  });

  it('a transform on the union that hands an object back as it came', () => {
    const visits = jest.fn();
    const self = () => lazy<unknown>('Expr', () => expr);
    const expr: CommonSchema = union([
      number().custom(visits),
      object({ op: string().equalTo('add'), of: self() }),
      object({ op: string().equalTo('mul'), of: self() }),
    ]).transformBeforeValidation((value: unknown) => (typeof value === 'string' ? value.trim() : value) as never);

    expect(
      parse(
        expr,
        grow((deeper) => ({ of: deeper })),
      )[0],
    ).toBeNull();
    expect(visits.mock.calls.length).toBeLessThan(500);
  });

  it('a coercing member between the recursive ones', () => {
    const visits = jest.fn();
    const self = () => lazy<unknown>('Expr', () => expr);
    const expr: CommonSchema = union([
      object({ op: string().equalTo('add'), of: self() }),
      coerceNumber().custom(visits),
      object({ op: string().equalTo('mul'), of: self() }),
    ]);

    expect(
      parse(
        expr,
        grow((deeper) => ({ of: deeper })),
      )[0],
    ).toBeNull();
    expect(visits.mock.calls.length).toBeLessThan(500);
  });

  it('a coerced property given an object, which the coercion hands back as it came', () => {
    const { expr, visits } = build((self) => ({ n: coerceNumber(), of: self() }));

    expect(
      parse(
        expr,
        grow((deeper) => ({ n: {}, of: deeper })),
      )[0],
    ).not.toBeNull();
    expect(visits.mock.calls.length).toBeLessThan(500);
  });
});

describe('a remembered outcome', () => {
  it('is not used for the same object at another location', () => {
    const inner = union([
      object({
        v: number().custom((received, ctx: ExceptionContext) => {
          if (ctx.path[0] === 1) ctx.addIssue('not here', received, 'u:place');
        }),
      }),
    ]);
    const shared = { v: 1 };

    expect(parse(union([array(inner)]), [shared])).toEqual([null, [shared]]);
    expect(parse(union([array(inner)]), [shared, shared])[0]![0]!.code).toBe('c:union');
  });

  it('is not used for another value at the same location', () => {
    const inner = union([object({ v: number() })]);
    const replaced = object({ a: inner }).transformBeforeValidation(() => ({ a: { v: 2 } }));

    expect(parse(union([object({ a: inner, b: string() }), replaced]), { a: { v: 1 } })).toEqual([
      null,
      { a: { v: 2 } },
    ]);
  });

  it('is not carried from one parse to the next', () => {
    let allowed = false;
    const inner = union([
      object({
        v: number().custom((received, ctx: ExceptionContext) => {
          if (!allowed) ctx.addIssue('allowed', received, 'u:no');
        }),
      }),
    ]);
    const schema = union([object({ a: inner })]);
    const value = { a: { v: 1 } };

    expect(parse(schema, value)[0]).not.toBeNull();
    allowed = true;
    expect(parse(schema, value)).toEqual([null, value]);
  });

  it('still runs the async validations it reached, once, reporting where they belong', async () => {
    const calls = jest.fn();
    const inner = union([
      object({
        v: number().customAsync(async (received, ctx) => {
          calls();
          ctx.addIssue('free', received, 'u:taken');
        }),
      }),
    ]);
    const schema = union([
      object({ a: inner, tag: string().equalTo('x') }),
      object({ a: inner, tag: string().equalTo('y') }),
    ]);
    const [errors] = await parseAsync(schema, { a: { v: 1 }, tag: 'y' });

    expect(errors!.map((error) => [error.pathToError, error.code])).toEqual([['.a.v', 'u:taken']]);
    expect(calls).toHaveBeenCalledTimes(1);
  });

  it("runs the union's own assertions and records reads every time or once, but never not at all", () => {
    const refReads: RefRead[] = [];
    const own = jest.fn();
    const inner = union([
      object({ v: number().custom((_received, ctx: ExceptionContext) => void ctx.ref('tag')) }),
    ]).custom(own);
    const schema = union([
      object({ a: inner, tag: string().equalTo('x') }),
      object({ a: inner, tag: string().equalTo('y') }),
    ]);

    expect(parse(schema, { a: { v: 1 }, tag: 'y' }, { refReads })[0]).toBeNull();
    expect(own).toHaveBeenCalledTimes(2);
    expect(refReads.map((read) => read.to)).toEqual(['tag']);
  });
});
