import type { ExceptionContext, RequiredValidation } from '../../core';
import { _constrain } from '../../helpers/jsonSchemaConstraint';
import { setToDefaultLocale } from '../../translationMap';

const minLengthErrorMessage = 'The received value length is less than expected';
const minLengthErrorKey = 's:minLength';

/**
 * @description Asserts that the length of a string value is not less than a specified minimum length.
 * The length is JavaScript's, in UTF-16 units, so most emoji count as two or more.
 * @param {number} expected The minimum required length for the string.
 * @returns {RequiredValidation} A validation function that takes a received string and an exception context.
 * @throws {ValidationError} if the length of the received value is less than the expected length.
 * @example
 * const schema = string().custom(minLength(5));
 * parseOrFail(schema, 'short');    // Throws an error: 'The received value length is less than expected'
 * parseOrFail(schema, 'adequate'); // Valid
 *
 * @translation Error Translation Key = 's:minLength'
 */
export const minLength = (expected: number): RequiredValidation<string> =>
  _constrain({ minLength: expected }, (received: string, ctx: ExceptionContext) => {
    if (received.length < expected) ctx.addIssue(expected, received, minLengthErrorKey);
  });

minLength.key = minLengthErrorKey;
minLength.message = minLengthErrorMessage;
setToDefaultLocale(minLength);
