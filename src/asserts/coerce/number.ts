import { _timeOf } from '../../helpers/intrinsics';
import { number } from '../number/index';

/**
 * A coercing transform must never throw: it runs before validation, and throwing would replace a clear
 * validation error with an unexplained failure. Anything it cannot convert is passed through unchanged
 * so that validation reports the type problem itself.
 *
 * `null` is never coerced, so `nullable()` still decides whether it is allowed rather than it becoming
 * the string `'null'` or the number `0`.
 *
 * The return type is inferred rather than written out. Naming it flattened the schema to
 * `CommonSchema`, which silently dropped the methods only the concrete classes define — `equalTo`,
 * `oneOfValues`, `onlyTrue`, `onlyFalse`.
 */
/**
 * @description Coerces the received value to a number before validating it. Anything that is not
 * already a number is passed through `Number`.
 *
 * A value `Number` cannot read becomes `NaN`, which `number()` rejects, so `'abc'` fails validation
 * rather than passing as a number. An empty or whitespace-only string is treated the same way, rather
 * than becoming the `0` that `Number('')` returns.
 *
 * Only strings, booleans, bigints and Dates are converted. Arrays, objects, functions and symbols are
 * passed through and rejected by type: `Number([])` is `0` and `Number([5])` is `5`, neither of which is
 * a number someone sent.
 *
 * The declared input type is `unknown`, because anything may be passed. Name a narrower one when you know
 * what the source gives, such as a form control: `coerceNumber<string | number>()`. That changes
 * `InferInput` and nothing else; validation treats every value the same either way.
 *
 * @template In The declared input type, `unknown` unless given.
 * @returns A number schema that accepts `In` as its input type.
 * @example
 * parseOrFail(coerceNumber(), '42'); // 42
 * parseOrFail(coerceNumber<string | number>(), '42'); // 42, and InferInput is string | number
 */
export const coerceNumber = <In = unknown>() =>
  number().transformBeforeValidation<In>((received: unknown) => {
    if (received === null || typeof received === 'number') return received as number;
    // `Number('')` and `Number('  ')` are 0, so an empty form field used to arrive as a real zero. A
    // string with nothing in it holds no number, and becomes NaN like any other unreadable string.
    if (typeof received === 'string') return received.trim() === '' ? NaN : Number(received);
    // A boolean is 0 or 1, a bigint its value.
    if (typeof received === 'boolean' || typeof received === 'bigint') return Number(received);
    // A Date its timestamp, read from the engine: `instanceof` missed a Date from another realm, and
    // `Number()` on an object built from Date.prototype threw.
    const time = _timeOf(received);
    if (time !== undefined) return time;
    // Anything else passes through for number() to reject by type. `Number` read `[]` and `['']` as 0 and
    // `[5]` as 5, and threw on a Symbol, which a coercion must never do.
    return received as number;
  });
