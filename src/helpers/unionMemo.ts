import type { CommonSchema, UnionOutcome } from '../core';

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
  private outcomes?: Map<CommonSchema, UnionOutcome>;
  private children?: Map<PropertyKey, UnionMemo>;

  /** The memo of a property or an index of this location. */
  at(segment: PropertyKey): UnionMemo {
    this.children ??= new Map();
    let child = this.children.get(segment);
    if (!child) this.children.set(segment, (child = new UnionMemo()));
    return child;
  }

  /** The outcome of a union for the same value, by identity, as it was before the union's transforms. */
  recall(schema: CommonSchema, received: unknown): UnionOutcome | undefined {
    const known = this.outcomes?.get(schema);
    return known?.received === received ? known : undefined;
  }

  remember(schema: CommonSchema, outcome: UnionOutcome): void {
    this.outcomes ??= new Map();
    this.outcomes.set(schema, outcome);
  }
}
