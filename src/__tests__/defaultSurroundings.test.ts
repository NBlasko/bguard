import { parse, parseAsync, parseOrFail, toJSONSchema } from '../';
import { ExceptionContext } from '../core';
import type { RefRead } from '../refTracking';
import { array } from '../asserts/array';
import { lazy } from '../asserts/lazy';
import { number } from '../asserts/number';
import { object } from '../asserts/object';
import { partial } from '../asserts/object/partial';
import { required } from '../asserts/object/required';
import { string } from '../asserts/string';
import { union } from '../asserts/union';

const codes = (result: readonly [{ code: string }[] | null, unknown]) => result[0]?.map((error) => error.code);

/** What a default holds is read by the rules inside it, as if it had been sent. */
describe('a default whose fields have rules about each other', () => {
  const same = (read: (ctx: ExceptionContext) => unknown) => (received: unknown, ctx: ExceptionContext) => {
    if (received !== read(ctx)) ctx.addIssue('the same', received, 'u:mismatch');
  };
  const pair = (read: (ctx: ExceptionContext) => unknown) =>
    object({ password: string(), confirm: string().custom(same(read)) });
  const value = { password: 'x', confirm: 'x' };

  it.each([
    ['ref', (ctx: ExceptionContext) => ctx.ref('password')],
    ['a typed ref', (ctx: ExceptionContext) => ctx.ref((root: { password: string }) => root.password)],
    ['sibling', (ctx: ExceptionContext) => ctx.sibling('password')],
  ])('at the root, through %s', async (_name, read) => {
    const schema = pair(read).default(value);
    expect(parse(schema, undefined)).toEqual([null, value]);
    expect(await parseAsync(schema, undefined)).toEqual([null, value]);
    expect(codes(parse(schema, { password: 'x', confirm: 'y' }))).toEqual(['u:mismatch']);
  });

  it('nested, with ref still reading the rest of the input', () => {
    const inner = pair((ctx) => ctx.sibling('password')).default(value);
    expect(parseOrFail(object({ list: array(object({ inner })) }), { list: [{}] })).toEqual({
      list: [{ inner: value }],
    });

    const absolute = pair((ctx) => ctx.ref('list.0.inner.password')).default(value);
    expect(parse(object({ list: array(object({ inner: absolute })) }), { list: [{}] })[0]).toBeNull();

    const outside = object({ name: string(), inner: pair((ctx) => ctx.ref('name')).default(value) });
    expect(parse(outside, { name: 'x' })[0]).toBeNull();
    expect(codes(parse(outside, { name: 'z' }))).toEqual(['u:mismatch']);
  });

  it('when a default leaves out a field that has a default of its own', () => {
    const inner = pair((ctx) => ctx.sibling('password')).default(value);
    const outer = object({ tag: string(), inner, seen: string().custom(same((ctx) => ctx.ref('tag'))) });
    const schema = outer.default({ tag: 't', seen: 't' } as never);
    expect(parseOrFail(schema, undefined)).toEqual({ tag: 't', seen: 't', inner: value });
  });

  it('inside a union, and for an async rule', async () => {
    const isSame = same((ctx) => ctx.sibling('password'));
    const schema = object({ password: string(), confirm: string().customAsync(async (r, ctx) => isSame(r, ctx)) });
    expect(await parseAsync(union([number(), schema]).default(value), undefined)).toEqual([null, value]);
  });

  it('records the read as before', () => {
    const refReads: RefRead[] = [];
    parse(pair((ctx) => ctx.sibling('password')).default(value), undefined, { refReads });
    expect(refReads).toEqual([{ from: ['confirm'], fromPath: '.confirm', to: 'password', toPath: ['password'] }]);
  });

  it('leaves a null that was sent as it is', () => {
    const seen = jest.fn();
    parse(object({ a: string().nullable(), b: string().custom((_, ctx) => seen(ctx.ref('a'))) }), { a: null, b: 'x' });
    expect(seen).toHaveBeenCalledWith(null);
  });

  it('while another field that reads a defaulted one sees what was sent', () => {
    const seen = jest.fn();
    parse(object({ a: string().default('d'), b: string().custom((_, ctx) => seen(ctx.ref('a'))) }), { b: 'x' });
    expect(seen).toHaveBeenCalledWith(undefined);
  });
});

describe('lazy() over a schema with a default', () => {
  const page = () => lazy<number>('Page', () => number().default(1));

  it('is filled in wherever a value is missing', () => {
    expect(parse(page(), undefined)).toEqual([null, 1]);
    expect(parseOrFail(object({ page: page() }), {})).toEqual({ page: 1 });
    expect(parseOrFail(array(page()), [undefined, 2])).toEqual([1, 2]);
    expect(parseOrFail(object({ page: lazy('Outer', page) }), {})).toEqual({ page: 1 });
    expect(codes(parse(object({ page: page() }), { page: 'x' }))).toEqual(['c:invalidType']);
  });

  it('is not listed as required in JSON Schema', () => {
    const document = toJSONSchema(object({ page: page() }));
    expect(document.required).toBeUndefined();
    expect(document.$defs).toEqual({ Page: { type: 'number', default: 1 } });
  });

  it('gives way to what the lazy itself says', () => {
    expect(parseOrFail(page().default(5), undefined)).toBe(5);
    expect(parseOrFail(object({ page: page().optional() }), {})).toEqual({});
  });

  it('is treated by partial() and required() like a default of its own', () => {
    const source = object({ page: page() });
    expect(parseOrFail(partial(source), {})).toEqual({});
    expect(parseOrFail(required(source), {})).toEqual({ page: 1 });
    expect(codes(parse(required(partial(source)), {}))).toEqual(['c:requiredProperty']);
    expect(parseOrFail(source, {})).toEqual({ page: 1 });
  });

  it('does not make a union optional, as a default of a member never does', () => {
    expect(codes(parse(object({ page: union([page(), string()]) }), {}))).toEqual(['c:requiredProperty']);
  });

  it('ends when lazy schemas only lead to each other', () => {
    const a = lazy('A', () => b);
    const b: ReturnType<typeof lazy> = lazy('B', () => a);
    expect(codes(parse(object({ a }), {}))).toEqual(['c:requiredProperty']);
  });
});
