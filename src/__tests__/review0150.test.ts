import { BuildSchemaError, parse, parseOrFail, toJSONSchema } from '../';
import { CommonSchema, ExceptionContext } from '../core';
import type { RefRead } from '../refTracking';
import { date } from '../asserts/date';
import { lazy } from '../asserts/lazy';
import { number } from '../asserts/number';
import { object } from '../asserts/object';
import { string } from '../asserts/string';
import { union } from '../asserts/union';

const wide = (members: number, discriminatorFirst = true): CommonSchema => {
  const expr: CommonSchema = union([
    number(),
    ...Array.from({ length: members }, (_, i) =>
      object(
        discriminatorFirst
          ? { op: string().equalTo(`op${i}`), of: lazy('Expr', () => expr) }
          : { of: lazy('Expr', () => expr), op: string().equalTo(`op${i}`) },
      ).transformBeforeValidation((v: unknown) => {
        const { op, of } = Object(v) as { op: string; of: unknown };
        return { op, of: typeof of === 'object' ? { ...of } : of } as never;
      }),
    ),
  ] as unknown as [CommonSchema, CommonSchema]);
  return expr;
};
const last = (members: number, depth: number): unknown =>
  depth ? { op: `op${members - 1}`, of: last(members, depth - 1) } : 1;

describe('the limit on union attempts', () => {
  it('leaves room for shallow data in a wide union', () => {
    expect(parse(wide(32), last(32, 3))[0]).toBeNull();
    expect(parse(wide(32, false), last(32, 2))[0]).toBeNull();
  });

  it('is not needed when the discriminator comes first, however deep the data', () => {
    expect(parse(wide(32), last(32, 100), { maxUnionAttempts: 2 })[0]).toBeNull();
  });

  it('a member whose rule catches what addIssue throws has still failed', () => {
    const swallowing = string().custom((received, ctx) => {
      try {
        ctx.addIssue('x', received, 'u:x');
      } catch {
        // as a careless rule might
      }
    });
    expect(parse(union([swallowing, number()]), 'a')[0]![0]!.code).toBe('c:union');
  });

  it('can be set per parse', () => {
    expect(parse(wide(5, false), last(5, 3), { maxUnionAttempts: 5 })[0]![0]).toMatchObject({
      code: 'c:unionAttempts',
      expected: 5,
    });
    expect(() => parse(number(), 1, { maxUnionAttempts: 0 })).toThrow('maxUnionAttempts must be a positive integer');
    expect(() => parse(number(), 1, { maxUnionAttempts: 1.5 })).toThrow(BuildSchemaError);
  });

  it('applies when the recursion runs over a string', () => {
    const visits = jest.fn();
    const strip = (v: unknown) => {
      visits();
      return (typeof v === 'string' && v.startsWith('(') ? { of: v.slice(1) } : v) as never;
    };
    const node: CommonSchema = union([
      string().equalTo('1'),
      object({ of: lazy('N', () => node), a: string() }).transformBeforeValidation(strip),
      object({ of: lazy('N', () => node) }).transformBeforeValidation(strip),
    ]);
    expect(parse(node, '((1')[0]).toBeNull();
    expect(parse(node, '('.repeat(17) + '1')[0]![0]!.code).toBe('c:unionAttempts');
    expect(visits.mock.calls.length).toBeLessThan(100_000);
  });
});

describe('giving up on a union member', () => {
  it('comes to the same with refReads as without', () => {
    const refReads: RefRead[] = [];
    expect(parse(wide(32), last(32, 3), { refReads })).toEqual(parse(wide(32), last(32, 3)));
  });

  it('does not run the rules after the one that failed', () => {
    const later = jest.fn();
    const first = (received: string, ctx: ExceptionContext) => ctx.addIssue('x', received, 'u:x');
    expect(parse(union([string().custom(first, later), string()]), 'a')).toEqual([null, 'a']);
    expect(later).not.toHaveBeenCalled();
  });

  it('is not seen by a custom rule: addIssue does not throw there', async () => {
    const wrapping = string().custom((received, ctx) => {
      try {
        ctx.addIssue('x', received, 'u:x');
      } catch {
        throw new Error('wrapped');
      }
    });
    expect(parse(union([object({ a: wrapping }), object({ a: string() })]), { a: 'q' })).toEqual([null, { a: 'q' }]);

    const settled: Promise<string>[] = [];
    const asyncRule = (wait: boolean) => (received: string, ctx: ExceptionContext) => {
      const run = async () => {
        if (wait) await Promise.resolve();
        ctx.addIssue('x', received, 'u:x');
        return 'done';
      };
      settled.push(run());
    };
    parse(union([string().custom(asyncRule(true)), number()]), 'a');
    parse(union([string().custom(asyncRule(false)), number()]), 'a');
    expect(await Promise.all(settled)).toEqual(['done', 'done']);
  });
});

describe('null and a lazy member of a union', () => {
  it('does not resolve the lazy while a plain member takes the value', () => {
    const build = (value: object, plain: CommonSchema) => {
      const node: CommonSchema = object({ next: union([lazy('Node', () => node), plain]) }).default(value as never);
      return node;
    };
    expect(parseOrFail(build({ next: null }, string().nullable()), undefined)).toEqual({ next: null });
    expect(parseOrFail(build({}, string().optional()), undefined)).toEqual({});
  });

  it('is decided once per lazy schema, however many ways lead to it', () => {
    const visits = jest.fn();
    let layer: CommonSchema = string();
    for (let i = 0; i < 16; i++) {
      const previous = layer;
      const get = () => {
        visits();
        return union([previous, number()]);
      };
      layer = union([lazy(`A${i}`, get), lazy(`B${i}`, get)]);
    }
    const { some } = Array.prototype;
    const walked = jest.spyOn(Array.prototype, 'some').mockImplementation(some);
    const result = parse(layer, null);
    const steps = walked.mock.calls.length;
    walked.mockRestore();
    expect(result[0]![0]!.code).toBe('c:nullable');
    expect(steps).toBeLessThan(1000);
  });

  it('is taken by the plain member of a union that reaches itself', () => {
    const u: CommonSchema = union([lazy('U', () => u), string().nullable()]);
    expect(parse(u, null)).toEqual([null, null]);
  });

  it('goes to the lazy member when the plain one turns it down', () => {
    const plain = string()
      .nullable()
      .transformBeforeValidation(() => 5 as never);
    expect(parse(union([plain, lazy('X', () => number().nullable())]), null)).toEqual([null, null]);
  });
});

describe('lazy schemas sharing a getter', () => {
  it('are one definition even if the getter returns something different every time', () => {
    let day = 0;
    const make = () => object({ at: date().default(new Date(++day)) });
    expect(Object.keys(toJSONSchema(object({ a: lazy('X', make), b: lazy('X', make) })).$defs!)).toEqual(['X']);
  });
});
