import type { ExceptionContext, RequiredValidation } from '../../core';
import { _constrain } from '../../helpers/jsonSchemaConstraint';
import { setToDefaultLocale } from '../../translationMap';

const maxLengthErrorMessage = 'The received value length is greater than expected';
const maxLengthErrorKey = 's:maxLength';

/**
 * @description Asserts that the length of a string value is not greater than a specified maximum length.
 * The length is JavaScript's, in UTF-16 units, so most emoji count as two or more.
 * @param {number} expected The maximum allowed length for the string.
 * @returns {RequiredValidation} A validation function that takes a received string and an exception context.
 * @throws {ValidationError} if the length of the received value is greater than the expected length.
 * @example
 * const schema = string().custom(maxLength(10));
 * parseOrFail(schema, 'short');   // Valid
 * parseOrFail(schema, 'this is a very long string'); // Throws an error: 'The received value length is greater than expected'
 *
 * @translation Error Translation Key = 's:maxLength'
 */
export const maxLength = (expected: number): RequiredValidation<string> =>
  _constrain({ maxLength: expected }, (received: string, ctx: ExceptionContext) => {
    if (received.length > expected) ctx.addIssue(expected, received, maxLengthErrorKey);
  });

maxLength.key = maxLengthErrorKey;
maxLength.message = maxLengthErrorMessage;
setToDefaultLocale(maxLength);
