import Ajv2020 from 'ajv/dist/2020';
import {
  clearLocales,
  codeGen,
  flattenErrors,
  parse,
  parseAsync,
  parseOrFail,
  setLocale,
  toJSONSchema,
  treeifyErrors,
} from '../';
import type { ExceptionContext, RequiredValidation } from '../core';
import { array } from '../asserts/array';
import { coerceNumber } from '../asserts/coerce/number';
import { date } from '../asserts/date';
import { dateMax } from '../asserts/date/dateMax';
import { dateMin } from '../asserts/date/dateMin';
import { intersection } from '../asserts/intersection';
import { lazy } from '../asserts/lazy';
import { oneOfTypes } from '../asserts/mix';
import { number } from '../asserts/number';
import { object } from '../asserts/object';
import { extend } from '../asserts/object/extend';
import { omit } from '../asserts/object/omit';
import { partial } from '../asserts/object/partial';
import { pick } from '../asserts/object/pick';
import { required } from '../asserts/object/required';
import { record } from '../asserts/record';
import { string } from '../asserts/string';
import { contains } from '../asserts/string/contains';
import { regExp } from '../asserts/string/regExp';
import { union } from '../asserts/union';

const all = { getAllErrors: true };
const located = (errors: { pathToError: string; code: string }[] | null) =>
  errors?.map((error) => [error.pathToError, error.code]);
const refuse = (received: unknown, ctx: ExceptionContext) => ctx.addIssue('nothing', received, 'u:refused');
const refuseAsync = async (received: unknown, ctx: ExceptionContext) => refuse(received, ctx);

describe('a value of the wrong type', () => {
  const schema = object({ a: string().custom(contains('x')), b: number() });

  it('is reported beside the other issues instead of replacing them all', async () => {
    const expected = [
      ['.a', 'c:invalidType'],
      ['.b', 'c:invalidType'],
    ];

    expect(located(parse(schema, { a: 5, b: 'q' }, all)[0])).toEqual(expected);
    expect(located((await parseAsync(schema, { a: 5, b: 'q' }, all))[0])).toEqual(expected);
    expect(schema['~standard'].validate({ a: 5, b: 'q' })).toMatchObject({
      issues: [{ path: ['a'] }, { path: ['b'] }],
    });
  });

  it('does not reach the assertions of a date', () => {
    const due = date().custom((received, ctx) => {
      if (received.getTime() > 0) refuse(received, ctx);
    });

    expect(located(parse(due, {}, all)[0])).toEqual([['', 'c:date']]);
    expect(located(parse(due, new Date(1), all)[0])).toEqual([['', 'u:refused']]);
  });
});

describe('a date bound outside date()', () => {
  it.each([dateMin('2024-01-01'), dateMax('2024-01-01')])(
    'leaves a value that is not a Date to the schema',
    (bound) => {
      const schema = oneOfTypes(['object']).custom(bound as RequiredValidation<unknown>);

      expect(parse(schema, { a: 1 })).toEqual([null, { a: 1 }]);
    },
  );
});

describe('grouping errors whose keys come from the payload', () => {
  const schema = record(string(), record(string(), number()));
  const errorsOf = (json: string) => parse(schema, JSON.parse(json), all)[0]!;

  afterEach(() => {
    delete (Object.prototype as Record<string, unknown>).properties;
  });

  it('treeifyErrors does not write to Object.prototype', () => {
    const tree = treeifyErrors(errorsOf('{"__proto__": {"x": "bad"}}'));

    expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'properties')).toBe(false);
    const node = Object.getOwnPropertyDescriptor(tree.properties, '__proto__')!.value;
    expect(node.properties.x.errors).toEqual(['Invalid type of data']);
  });

  it('takes a key that names something every object inherits', () => {
    expect(flattenErrors(errorsOf('{"constructor": 3}')).fieldErrors).toEqual({
      constructor: ['Expected an object but received a different type'],
    });
    expect(treeifyErrors(errorsOf('{"toString": 3}')).properties!.toString).toEqual({
      errors: ['Expected an object but received a different type'],
    });
    expect(Object.keys(flattenErrors(errorsOf('{"__proto__": 3}')).fieldErrors)).toEqual(['__proto__']);
  });
});

describe('assertions on a lazy schema', () => {
  it('run, sync and async, once the schema behind it has passed', async () => {
    const seen = jest.fn();
    const base = lazy<string>('Name', () => string());

    expect(located(parse(base.custom(refuse), 'a')[0])).toEqual([['', 'u:refused']]);
    expect(located(parse(base.custom(refuse), 'a', all)[0])).toEqual([['', 'u:refused']]);
    expect(located((await parseAsync(base.customAsync(refuseAsync), 'a'))[0])).toEqual([['', 'u:refused']]);
    expect(located(parse(base.custom(seen), 5, all)[0])).toEqual([['', 'c:invalidType']]);
    expect(seen).not.toHaveBeenCalled();
  });

  it('are not handed a missing value', () => {
    const seen = jest.fn();
    const empty = lazy<string>('Name', () =>
      string()
        .nullable()
        .transformBeforeValidation(() => null),
    );
    const absent = lazy<string>('Name', () =>
      string()
        .optional()
        .transformBeforeValidation(() => undefined),
    );

    expect(parse(empty.custom(seen), 'a')).toEqual([null, null]);
    expect(parse(absent.custom(seen), 'a')).toEqual([null, undefined]);
    expect(seen).not.toHaveBeenCalled();
  });
});

describe('async validations on an object schema', () => {
  const source = object({ a: string() }).customAsync(refuseAsync);

  it.each([
    ['extend', extend(source, { b: string().optional() })],
    ['partial', partial(source)],
    ['required', required(source)],
    ['intersection', intersection([source, object({ b: string().optional() })])],
  ])('survive %s, as synchronous ones do', async (_name, schema) => {
    expect(located((await parseAsync(schema, { a: 'x' }))[0])).toEqual([['', 'u:refused']]);
  });

  it('are left behind by pick and omit, as synchronous ones are', async () => {
    expect(await parseAsync(pick(source, ['a']), { a: 'x' })).toEqual([null, { a: 'x' }]);
    expect(await parseAsync(omit(source, ['a']), {})).toEqual([null, {}]);
  });
});

describe('checking a default', () => {
  it('leaves the transforms out, as using it does', () => {
    const length = number().transformBeforeValidation((received: string) => received.length);

    expect(parseOrFail(length.default(5), undefined)).toBe(5);
    expect(parseOrFail(length.default(5), 'abc')).toBe(3);
    expect(() => coerceNumber().default('5' as unknown as number)).toThrow('Invalid type of data');
  });

  it('allows async validations, which run when the default is used', async () => {
    const free = string().customAsync(async () => {});

    expect(await parseAsync(free.default('a'), undefined)).toEqual([null, 'a']);
    const refused = string().customAsync(refuseAsync).default('a');
    expect(located((await parseAsync(refused, undefined))[0])).toEqual([['', 'u:refused']]);
  });
});

describe('generated output', () => {
  it('quotes a property name that is not an identifier', () => {
    const schema = object({ 'my-key': string(), "it's": string(), '1a': string(), $ok_1: string(), šifra: string() });

    expect(codeGen(schema)).toBe(
      "{\n  'my-key': string;\n  'it\\'s': string;\n  '1a': string;\n  $ok_1: string;\n  šifra: string;\n};",
    );
  });

  it.each(['a\nb', 'a\\nb', "it's", "\\'", '\\', '\t\r\u2028\u2029', 'u2028', '\\u2028'])(
    'gives a literal back exactly: %j',
    (value) => {
      expect(toJSONSchema(string().equalTo(value), { dialect: null })).toEqual({ const: value });
      expect(toJSONSchema(string().oneOfValues([value]), { dialect: null })).toEqual({ enum: [value] });
    },
  );

  it('names the one key a record allows', () => {
    expect(toJSONSchema(record(string().equalTo('a'), number()), { dialect: null })).toEqual({
      type: 'object',
      properties: { a: { type: 'number' } },
      additionalProperties: false,
    });
  });

  it('leaves out a pattern that does not compile in Unicode mode', () => {
    const schema = string().custom(regExp(/^\d\-\d$/));

    expect(toJSONSchema(schema, { dialect: null })).toEqual({ type: 'string' });
    expect(() => new Ajv2020().compile(toJSONSchema(schema))).not.toThrow();
    expect(parseOrFail(schema, '1-2')).toBe('1-2');
  });
});

describe('a schema does not share state with what it was built from', () => {
  it('copies the shape and the type list', () => {
    const shape: Record<string, ReturnType<typeof string>> = { a: string() };
    const types: ('string' | 'number')[] = ['string'];
    const shaped = object(shape);
    const typed = oneOfTypes(types);
    shape.b = string();
    types.push('number');

    expect(parse(shaped, { a: 'x' })).toEqual([null, { a: 'x' }]);
    expect(located(parse(typed, 3)[0])).toEqual([['', 'c:invalidType']]);
  });

  it('keeps a property named __proto__ through the object utilities', () => {
    const own = () => object(Object.fromEntries([['__proto__', string()]]));
    const other = object({ a: string() });

    for (const schema of [
      partial(own()),
      required(own()),
      pick(own(), ['__proto__']),
      omit(extend(own(), { a: string() }), ['a']),
      intersection([own(), other]),
    ]) {
      expect(Object.keys(toJSONSchema(schema).properties as object)).toContain('__proto__');
    }
  });
});

describe('a message that shows the received value', () => {
  afterEach(() => clearLocales());

  it('survives a value that cannot be converted to text', () => {
    setLocale('shown', { 'c:union': 'got {{r}}' });
    const message = (value: unknown) => parse(union([array(string())]), value, { lng: 'shown' })[0]![0]!.message;

    expect(message(JSON.parse('{"toString": 1, "valueOf": 1}'))).toBe('got [object Object]');
    expect(message(Symbol('a'))).toBe('got Symbol(a)');
    expect(message(5)).toBe('got 5');
  });
});
