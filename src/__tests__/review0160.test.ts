import { BuildSchemaError, parse, parseOrFail } from '../';
import { ExceptionContext } from '../core';
import { lazy } from '../asserts/lazy';
import { number } from '../asserts/number';
import { object } from '../asserts/object';
import { partial } from '../asserts/object/partial';
import { required } from '../asserts/object/required';
import { string } from '../asserts/string';
import { union } from '../asserts/union';

const codes = (result: readonly [{ code: string }[] | null, unknown]) => result[0]?.map((error) => error.code);
const emptyToMissing = (value: unknown) => (value === '' ? undefined : value) as never;
const value = { password: 'x', confirm: 'x' };
const pair = object({
  password: string(),
  confirm: string().custom((received, ctx) => {
    if (received !== ctx.sibling('password')) ctx.addIssue('the same', received, 'u:mismatch');
  }),
});

describe('what a rule inside a default reads', () => {
  it('is the default even where the input holds something else', () => {
    const inner = pair.transformBeforeValidation(emptyToMissing).default(value);
    expect(parse(object({ inner }), { inner: '' })).toEqual([null, { inner: value }]);
  });

  it('is the default even where the input ends sooner', () => {
    const schema = object({ w: object({ inner: pair.default(value) }) }).transformBeforeValidation(
      () => ({ w: {} }) as never,
    );
    expect(parse(schema, {})).toEqual([null, { w: { inner: value } }]);
  });

  it('is not what another member of a union filled in', () => {
    const needsB = string().custom((received, ctx) => {
      if (ctx.ref('x.k') !== 'b') ctx.addIssue('b', received, 'u:notB');
    });
    const u = union([object({ q: needsB }), number()]).default({ q: 'q' });
    const x = (k: string) => object({ x: object({ u, k: string().equalTo(k) }).default({ k } as never) });
    const expected = [null, { x: { u: { q: 'q' }, k: 'b' } }];
    expect(parse(union([x('b'), number()]), {})).toEqual(expected);
    expect(parse(union([x('a'), x('b')]), {})).toEqual(expected);
  });
});

describe('a default behind a lazy schema', () => {
  const page = number().transformBeforeValidation(emptyToMissing).default(1);

  it('is not reached through an optional lazy in between', () => {
    const schema = object({ p: lazy('O', () => lazy('P', () => number().default(1)).optional()) });
    expect(parseOrFail(schema, {})).toEqual({});
    expect(codes(parse(required(schema), {}))).toEqual(['c:requiredProperty']);
  });

  it('is read by the rules of the lazy itself', () => {
    const schema = lazy('Q', () => pair.default(value)).custom((received: unknown, ctx: ExceptionContext) => {
      if (ctx.ref('password') !== 'x') ctx.addIssue('x', received, 'u:x');
    });
    expect(parse(schema, undefined)).toEqual([null, value]);
  });

  it('does not make undefined a default', () => {
    const missing = undefined as unknown as number;
    expect(() => lazy<number>('P', () => number().default(1)).default(missing)).toThrow(BuildSchemaError);
  });

  it.each([
    ['one', () => lazy('P', () => page)],
    ['two', () => lazy('O', () => lazy('P', () => page))],
  ])('is not used after partial(), through %s', (_name, build) => {
    const source = object({ p: build() });
    expect(parseOrFail(partial(source), { p: '' })).toEqual({ p: undefined });
    expect(parseOrFail(partial(source), { p: 3 })).toEqual({ p: 3 });
    expect(codes(parse(required(partial(source)), { p: '' }))).toEqual(['c:optional']);
    expect(parseOrFail(source, { p: '' })).toEqual({ p: 1 });
  });
});
