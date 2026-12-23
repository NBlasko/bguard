import { BuildSchemaError, parse, parseAsync, parseOrFail } from '../';
import { CommonSchema, ExceptionContext } from '../core';
import { lazy } from '../asserts/lazy';
import { number } from '../asserts/number';
import { object } from '../asserts/object';
import { string } from '../asserts/string';
import { union } from '../asserts/union';

describe('a property a class declares under a name that Object.prototype has too', () => {
  it('is read', () => {
    class Point {
      get valueOf() {
        return 'v';
      }
    }
    class Derived extends Point {}
    const schema = object({ valueOf: string() });
    expect(parse(schema, new Point())[0]).toBeNull();
    expect(parse(schema, new Derived())[0]).toBeNull();
    expect(parse(schema, {})[0]![0]!.code).toBe('c:requiredProperty');
  });

  it('is absent from an object that has no prototype', () => {
    expect(parse(object({ toString: string().optional() }), Object.create(null))[0]).toBeNull();
  });
});

describe('a mistake in the schema found by an async rule', () => {
  it('is thrown even if another rule rejected as well', async () => {
    const rejecting = (error: Error) => string().customAsync(() => Promise.reject(error));
    const schema = object({ a: rejecting(new Error('x')), b: rejecting(new BuildSchemaError('wrong schema')) });
    await expect(parseAsync(schema, { a: '', b: '' }, { getAllErrors: true })).rejects.toThrow('wrong schema');
  });
});

describe('a default checked against a rule about another field', () => {
  const issue = (received: unknown, ctx: ExceptionContext) => ctx.addIssue('x', received, 'u:x');

  it('ignores what the rule makes of the value not being there', () => {
    const reports = string().custom((received, ctx) => {
      try {
        ctx.ref('other');
      } catch {
        issue(received, ctx);
      }
    });
    const rethrows = string().custom((_, ctx) => {
      try {
        ctx.sibling('other');
      } catch {
        throw new Error('wrapped');
      }
    });
    expect(() => reports.default('q')).not.toThrow();
    expect(() => rethrows.default('q')).not.toThrow();
  });

  it('still reports the issues of the rules that read nothing', () => {
    const reading = (_: unknown, ctx: ExceptionContext) => void ctx.ref('other');
    expect(() => string().custom(reading, issue).default('q')).toThrow('u:x');
    expect(() => union([string().custom(issue), string().custom(reading)]).default('q')).not.toThrow();
    expect(() => union([string().custom(issue), number()]).default('q')).toThrow(BuildSchemaError);
  });
});

describe('null in a union', () => {
  const mark = string()
    .nullable()
    .transformBeforeValidation((v: string | null) => v ?? 'none');

  it('goes to the first member that takes it, lazy or not', () => {
    expect(parseOrFail(union([lazy('L', () => mark), string().nullable()]), null)).toBe('none');
    expect(parseOrFail(union([string().nullable(), lazy('L', () => mark)]), null)).toBeNull();
  });

  it('does not go round a union that reaches itself, even through a new schema every time', () => {
    const fresh = (): CommonSchema => union([lazy('U', fresh), mark]);
    expect(parse(fresh(), null, { maxUnionAttempts: 5 })).toEqual([null, 'none']);
  });

  it('what a union came to while going round is not taken for its answer', () => {
    const odd = string()
      .nullable()
      .transformBeforeValidation(() => 5 as never);
    // `b` cannot match while `a` is being tried, but does once it is tried on its own.
    const b: CommonSchema = union([lazy('A', () => a), odd]);
    const a: CommonSchema = union([lazy('B', () => b), object({ x: number() }).nullable()]);
    expect(parse(union([object({ y: a }), object({ y: b, z: number() })]), { y: null, z: 1 })).toEqual([
      null,
      { y: null, z: 1 },
    ]);
  });
});
