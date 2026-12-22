/**
 * Renders a value as a single-quoted TypeScript string literal.
 *
 * codeGen writes its output to a source file, so a literal containing a quote, a backslash or a
 * line break has to be escaped. Interpolating the raw value produced source that does not parse,
 * for example `'it's'` from `string().equalTo("it's")`.
 */
const escapes: Record<string, string> = {
  '\\': '\\\\',
  "'": "\\'",
  '\n': '\\n',
  '\r': '\\r',
  '\t': '\\t',
  // A JavaScript parser treats these two as line breaks inside a string literal.
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

export function _quoteStringLiteral(value: string): string {
  // The character class lists exactly the keys of `escapes`, so the lookup always resolves.
  return `'${value.replace(/[\\'\n\r\t\u2028\u2029]/g, (char) => escapes[char] as string)}'`;
}

const unescapes = Object.fromEntries(Object.entries(escapes).map(([char, escaped]) => [escaped, char]));

/** The string a literal written by `_quoteStringLiteral` stands for. */
export function _unquoteStringLiteral(literal: string): string {
  // One pass, so the `\\n` of an escaped backslash followed by an n is not read as a line break.
  return literal.slice(1, -1).replace(/\\(?:u2028|u2029|[\\'nrt])/g, (escaped) => unescapes[escaped] as string);
}
