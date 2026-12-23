import type { CommonSchema, FilledIn, UnionOutcome } from '../core';

/**
 * How many times unions may be validated anew at ONE location of the input before the parse is abandoned,
 * unless the `maxUnionAttempts` parse option says otherwise.
 *
 * What is remembered does not help when a transform inside the recursion builds a new value, or a lazy
 * getter a new schema: the work then doubles with every level. Per location rather than per parse, so a
 * long array never comes near it, however many unions its elements hold. High enough for wide unions nested
 * in each other, where the count is the product of their members.
 */
export const defaultMaxUnionAttempts = 10_000;

/**
 * What unions came to at one location of the input, and at the locations under it.
 *
 * Members of a union that share a recursive property would each validate everything under it, so without
 * this the work doubled with every level: 311 bytes of input took four seconds. A tree that follows the
 * input, so finding a location's outcomes costs one lookup per descent.
 *
 * Relies on transforms returning a new value rather than changing the one they received, which is what
 * `transformBeforeValidation` asks for: the same object is taken to have the same contents.
 */
export class UnionMemo {
  /** Names of the lazy members being tried with null here, so a union that reaches itself is left out. */
  readonly tryingNull = new Set<string>();
  private attempts = 0;
  private outcomes?: Map<CommonSchema, UnionOutcome>;
  private children?: Map<PropertyKey, UnionMemo>;

  /** The memo of a property or an index of this location. */
  at(segment: PropertyKey): UnionMemo {
    this.children ??= new Map();
    let child = this.children.get(segment);
    if (!child) this.children.set(segment, (child = new UnionMemo()));
    return child;
  }

  /**
   * Counts a union validated at this location for real rather than from memory, and says whether that is
   * still within the limit.
   */
  spend(limit: number): boolean {
    return ++this.attempts <= limit;
  }

  /** The outcome of a union for the same value, by identity, as it was before the union's transforms. */
  recall(schema: CommonSchema, received: unknown, filledIn?: FilledIn): UnionOutcome | undefined {
    const known = this.outcomes?.get(schema);
    return known && known.received === received && known.filledIn === filledIn ? known : undefined;
  }

  remember(schema: CommonSchema, outcome: UnionOutcome): void {
    this.outcomes ??= new Map();
    this.outcomes.set(schema, outcome);
  }
}
