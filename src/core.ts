import { _admits, _admitsDirectly, _hasDefault } from './helpers/admits';
import { isValidDateInner } from './helpers/isValidDateInner';
import { _cloneValue } from './helpers/cloneValue';
import { _timeOf } from './helpers/intrinsics';
import {
  BaseType,
  FirstInput,
  MetaContext,
  TransformCallback,
  TranslationErrorMap,
  ValidationErrorData,
  WithArray,
  WithBGuardType,
  WithDefault,
  WithInput,
  WithNull,
  WithObject,
  WithRecord,
  WithTuple,
  WithUndefined,
} from './commonTypes';
import { type InferInput, type InferType } from './InferType';
import { BuildSchemaError, ValidationError } from './exceptions';
import { getTranslationByLocale } from './translationMap';
import { ctxSymbol } from './helpers/constants';
import { pickPath } from './helpers/pickPath';
import { setOwnProperty } from './helpers/setOwnProperty';
import { _dropDefault } from './helpers/dropDefault';
import { _readProperty } from './helpers/readProperty';
import { _resolveLazy } from './helpers/resolveLazy';
import { defaultMaxUnionAttempts, UnionMemo } from './helpers/unionMemo';
import type { BguardStandardIssue, BguardStandardProps, BguardStandardResult } from './standardSchema';
import type { RefRead } from './refTracking';

// A placeholder holds no braces. This used to be `{{(.*?)}}`, which from every `{{` scanned the rest of
// the message for a closing `}}`: quadratic in the length, two seconds for a 120,000-character message
// made of `{{a` repeated (CodeQL: polynomial regular expression). A message is usually the library's or
// the application's own text, but it is also whatever key a custom assertion passes.
const replacePlaceholdersRegex = /{{([^{}]*)}}/g;

function replacePlaceholders(template: string, replacements: Record<string, unknown>): string {
  return template.replace(replacePlaceholdersRegex, (_, key: string) =>
    // An own-property check: `in` also found `constructor` and `toString` on the prototype, so a message
    // containing `{{constructor}}` had the source of the Object function spliced into it.
    Object.prototype.hasOwnProperty.call(replacements, key) ? textOf(replacements[key]) : `{{${key}}}`,
  );
}

/**
 * A value as message text, whatever it is. Converting `{"toString": 1, "valueOf": 1}` or an object with
 * no prototype throws, so a payload could turn a validation error into 'Something unexpected happened'.
 */
function textOf(value: unknown): string {
  try {
    return String(value);
  } catch {
    return Object.prototype.toString.call(value);
  }
}

/**
 * How deeply a parse will descend before reporting `'c:maxDepth'` instead of going further.
 *
 * Validation recurses, so the depth of the *input* decides how much JavaScript stack a parse uses.
 * Without a limit the ceiling was the runtime's: input nested past roughly 900 levels exhausted the
 * stack, and the `RangeError` was caught by the parse functions and reported as the generic
 * 'Something unexpected happened' — an error naming neither the cause nor the location.
 *
 * 512 is chosen to sit above anything data plausibly does and below where the stack gives out. Real
 * payloads nest in the tens; a recursive schema over a comment tree or an AST reaches low hundreds at
 * the extreme. Raise it with the `maxDepth` parse option if your data genuinely goes further, or lower
 * it to bound the work a hostile payload can ask for.
 */
export const defaultMaxDepth = 512;

/** Shared by the parse functions, so an invalid limit is rejected the same way by each. */
function resolveMaxDepth(maxDepth?: number): number {
  if (maxDepth === undefined) return defaultMaxDepth;
  if (!Number.isInteger(maxDepth) || maxDepth < 1) throw new BuildSchemaError('maxDepth must be a positive integer');

  return maxDepth;
}

function resolveMaxUnionAttempts(maxUnionAttempts?: number): number {
  if (maxUnionAttempts === undefined) return defaultMaxUnionAttempts;
  if (!Number.isInteger(maxUnionAttempts) || maxUnionAttempts < 1)
    throw new BuildSchemaError('maxUnionAttempts must be a positive integer');

  return maxUnionAttempts;
}

/** Carried by the context while `default()` checks its value, which has nothing around it yet. */
interface DefaultCheck {
  /** Whether the rule being run asked `ref` or `sibling` for a value outside the default. */
  readOutside: boolean;
}

/** A default that stands in for a missing value, so the rules inside it can read what it holds. */
export interface FilledIn {
  path: readonly PropertyKey[];
  value: unknown;
  /** The default this one was filled in under, if any. */
  outer?: FilledIn;
}

/** Ends such a rule, which `runOnDefault` then ignores. */
function leaveRule(check: DefaultCheck): never {
  check.readOutside = true;
  throw new Error('A default is checked before there is another field to read');
}

/** The errors of a union member being tried. They are never reported, so they are only counted. */
class AttemptErrors extends Array<ValidationErrorData> {}

/** Thrown to leave a union member, and never leaves `tryMembers`. One instance, so no stack is built. */
const memberFailed = new Error('A union member did not match');

/**
 * Leaves a union member that already has an issue. Done by the walk rather than by `addIssue`, which custom
 * rules call: one that catches errors, or is async, would get hold of a throw that is not meant for it.
 */
function leaveIfFailed({ errors }: ExceptionContext) {
  if (errors instanceof AttemptErrors && errors.length) throw memberFailed;
}

export class ExceptionContext {
  constructor(
    public readonly initialReceived: unknown,
    public readonly t: TranslationErrorMap,
    public readonly pathToError: string,
    public readonly errors?: ValidationErrorData[],
    public readonly meta?: MetaContext,
    /** The same location as `pathToError`, as keys. A string path cannot be taken apart again
     * reliably, because a key may itself contain a dot or a bracket. */
    public readonly path: readonly PropertyKey[] = [],
    /** Where async validations are collected. Absent during a synchronous parse, which is how one
     * is detected and reported rather than silently skipped. */
    public readonly pending?: PendingValidation[],
    /** Where `ref` reads are recorded, when a caller asked for them. Absent by default, so a parse
     * that does not want the dependency graph pays nothing for it. See `refTracking.ts`. */
    public readonly refReads?: RefRead[],
    /** The depth this parse stops at. Carried on the context because `path.length` is the depth, so
     * the limit belongs next to the thing it is compared against. */
    public readonly maxDepth: number = defaultMaxDepth,
    /** What the unions at this location and under it came to, while inside a union. See `UnionMemo`. */
    public readonly unionMemo?: UnionMemo,
    /** Set while `default()` checks its value. See `checkDefault`. */
    public readonly defaultCheck?: DefaultCheck,
    /** How often unions may be tried at one location. See `defaultMaxUnionAttempts`. */
    public readonly maxUnionAttempts: number = defaultMaxUnionAttempts,
    /** The defaults this location lies in. See `ref`. */
    public readonly filledIn?: FilledIn,
  ) {}

  /**
   * The same location, reporting into a different errors list.
   *
   * A union tries each member against a throwaway list so a member that does not match is not fatal.
   * An async validation reached inside the winning member is awaited long after that decision, so it
   * has to be re-pointed at the real list or its issues would be collected where nobody reads them.
   */
  withErrors(errors?: ValidationErrorData[]) {
    return this.derive(errors, this.unionMemo, this.pending, this.meta, this.filledIn);
  }

  /** The same location, inside a default that was just put there. */
  withDefault(value: unknown) {
    const filledIn = { path: this.path, value, outer: this.filledIn };
    return this.derive(this.errors, this.unionMemo, this.pending, this.meta, filledIn);
  }

  /** The same location, for trying a member of a union. See `tryMembers`. */
  forMember(errors: ValidationErrorData[], unionMemo: UnionMemo, pending?: PendingValidation[], meta?: MetaContext) {
    return this.derive(errors, unionMemo, pending, meta, this.filledIn);
  }

  private derive(
    errors: ValidationErrorData[] | undefined,
    unionMemo: UnionMemo | undefined,
    pending: PendingValidation[] | undefined,
    meta: MetaContext | undefined,
    filledIn: FilledIn | undefined,
  ) {
    return new ExceptionContext(
      this.initialReceived,
      this.t,
      this.pathToError,
      errors,
      meta,
      this.path,
      pending,
      this.refReads,
      this.maxDepth,
      unionMemo,
      this.defaultCheck,
      this.maxUnionAttempts,
      filledIn,
    );
  }

  /**
   * Records async validations to be awaited once the walk is over.
   *
   * Throws during a synchronous parse rather than dropping them: a validation that never runs is worse
   * than a clear instruction to use parseAsync.
   */
  enqueueAsync(validations: AsyncRequiredValidation[], received: unknown) {
    if (!this.pending) throw new BuildSchemaError('Schema has an async validation. Use parseAsync or parseOrFailAsync');

    this.pending.push({ validations, received, ctx: this });
  }

  /**
   * Descends into a property or an index, deriving both forms of the location from the same key so
   * they cannot disagree.
   */
  createChild(pathSegment: PropertyKey, childMeta?: MetaContext) {
    const childPathToError =
      typeof pathSegment === 'number'
        ? `${this.pathToError}[${pathSegment}]`
        : `${this.pathToError}.${String(pathSegment)}`;

    return new ExceptionContext(
      this.initialReceived,
      this.t,
      childPathToError,
      this.errors,
      childMeta,
      [...this.path, pathSegment],
      this.pending,
      this.refReads,
      this.maxDepth,
      this.unionMemo?.at(pathSegment),
      this.defaultCheck,
      this.maxUnionAttempts,
      this.filledIn,
    );
  }

  /**
   * Another property of the value being validated, for a rule about two fields.
   *
   * Two ways to say which one. **Prefer the callback**: it is checked by the compiler, and it hands
   * back the property's own type instead of `unknown`.
   *
   * ```ts
   * type Signup = InferType<typeof signupSchema>;
   *
   * const signupSchema = object({
   *   password: string(),
   *   confirm: string().custom((received, ctx) => {
   *     // string — no cast, and `pasword` would not compile
   *     if (received !== ctx.ref((root: Signup) => root.password)) {
   *       ctx.addIssue('the same password', received, 'u:mismatch');
   *     }
   *   }),
   * });
   * ```
   *
   * The type is written on the callback's parameter rather than as `ref<Signup>(…)`, because
   * TypeScript takes explicit type arguments all or none: supplying the root would mean supplying the
   * result too, and the result is the thing worth inferring. Annotating the parameter infers both.
   *
   * `InferType<typeof signupSchema>` inside the schema's own definition is not circular — a type
   * alias is hoisted, and the callback's return type takes no part in inferring the object's shape.
   * Verified against `tsc`, including nested properties and array elements.
   *
   * The string form stays, unchanged, for a path only known at runtime:
   *
   * ```ts
   * ctx.ref('home.city'); // unknown
   * ```
   *
   * Both forms read the value the parse STARTED with, before any `transformBeforeValidation`, so a
   * cross-property comparison means the same thing however the value is later reshaped. The exception is a
   * rule inside a `default()` that was used: it reads what the default holds, as if that had been sent.
   */
  public ref(path: string): unknown;
  public ref<T, V>(pick: (root: T) => V): V;
  public ref<T, V>(pathOrPick: string | ((root: T) => V)): unknown {
    if (this.defaultCheck) leaveRule(this.defaultCheck);

    const segments = typeof pathOrPick === 'string' ? pathOrPick.split('.') : pickPath(pathOrPick);

    return this.readAbsolute(segments);
  }

  /**
   * A property beside this one — same parent, without naming the way back to it.
   *
   * `ref` is absolute, which is fine at the top of an object and awkward inside an array: a rule on
   * `contacts[i].value` that wants its own row's `kind` has to rebuild the path from the index,
   * `ctx.ref('contacts.' + ctx.path[1] + '.kind')`. That reads an internal, interpolates it, and
   * nothing checks it.
   *
   * ```ts
   * const contactSchema = object({
   *   contacts: array(
   *     object({
   *       kind: string(),
   *       value: string().custom((received, ctx) => {
   *         // this row's `kind`, whatever index the row is at
   *         if (ctx.sibling((row: Contact) => row.kind) === 'email' && !received.includes('@')) {
   *           ctx.addIssue('an email address', received, 'u:not-email');
   *         }
   *       }),
   *     }),
   *   ),
   * });
   * ```
   *
   * Both forms of `ref` are available here too, and mean the same things: the callback is checked by
   * the compiler and returns the property's own type, the string is for a name known only at runtime
   * and splits on dots — so `ctx.sibling('address.city')` reaches a sibling's child.
   *
   * **The dependency graph does not care which was used.** A sibling read records the ABSOLUTE path
   * it resolved to, so a read from `contacts[0].value` of `kind` says `contacts.0.kind`, exactly as
   * the rebuilt `ref` would have. There is a test comparing the two, entry for entry.
   *
   * A rule on the ROOT object has no parent and no siblings, so asking there throws a
   * `BuildSchemaError`. That is a mistake in the rule rather than a condition of the data, and the
   * alternative — `undefined`, and a comparison that quietly passes or quietly fails — is the very
   * failure the typed callback exists to remove.
   */
  public sibling(name: string): unknown;
  public sibling<T, V>(pick: (parent: T) => V): V;
  public sibling<T, V>(nameOrPick: string | ((parent: T) => V)): unknown {
    if (this.path.length === 0) {
      if (this.defaultCheck) leaveRule(this.defaultCheck);

      throw new BuildSchemaError('ctx.sibling is not available on the root, which has no parent. Use ctx.ref');
    }

    const segments = typeof nameOrPick === 'string' ? nameOrPick.split('.') : pickPath(nameOrPick);
    // The parent's location, as strings. A JavaScript array indexes by string, so an index carries
    // over unchanged and the recorded path is identical to the equivalent absolute `ref`.
    const parent = this.path.slice(0, -1).map(String);

    return this.readAbsolute([...parent, ...segments]);
  }

  /**
   * Records the read, then walks it. Shared by `ref` and `sibling` so they cannot drift.
   *
   * Recorded BEFORE the walk, not after, so a read is known even when the path runs past the end of
   * the data: `confirm` depends on `password` whether or not `password` is present yet, and an absent
   * value is exactly when a form is being filled in.
   *
   * `to` is the dotted string either way, so a consumer reading the dependency graph does not have to
   * care which form the rule was written in.
   */
  private readAbsolute(segments: string[]): unknown {
    this.refReads?.push({
      from: this.path,
      fromPath: this.pathToError,
      to: segments.join('.'),
      toPath: segments,
    });

    // Under a default that was used, its contents stand in for whatever the input has there. The innermost
    // one that the path leads into comes first in the chain.
    let filled = this.filledIn;
    while (filled && !filled.path.every((key, index) => String(key) === segments[index])) filled = filled.outer;

    let ref: unknown = filled ? filled.value : this.initialReceived;

    for (const el of segments.slice(filled?.path.length)) {
      // A path that runs past the end of the data yields undefined. Indexing straight into it threw
      // a TypeError, which parseOrFail turned into a bare 'Something unexpected happened' with no
      // indication of which assert or which path was at fault.
      if (ref === null || ref === undefined) return undefined;
      ref = _readProperty(ref, el);
    }

    return ref;
  }

  public addIssue(expectedValue: unknown, received: unknown, messageKey: string): never | void {
    if (this.errors instanceof AttemptErrors) {
      this.errors.length++;
      return;
    }

    // An issue is handed to the caller, and from Standard Schema to whatever library asked. The expected
    // value is often the schema's own state — the type list of `number()`, the array given to
    // `oneOfValues`, the Date given to `dateMax` — and so was `meta`. Changing them on an issue changed
    // the schema: pushing `'string'` onto a `number()` issue's `expected` made it accept strings.
    const expected = snapshot(expectedValue);
    const meta = this.meta && { ...this.meta };
    const rawMessage = this.t[messageKey] ?? messageKey;
    const message = replacePlaceholders(rawMessage, { e: expected, r: received, p: this.pathToError });

    if (this.errors) {
      this.errors.push({
        expected,
        received,
        pathToError: this.pathToError,
        path: this.path,
        code: messageKey,
        message,
        meta,
      });

      return;
    }

    throw new ValidationError(expected, received, this.pathToError, message, meta, this.path, messageKey);
  }
}

/**
 * A validation function run against an already type-checked value.
 *
 * `T` is the value the assert knows how to inspect, and it is what stops a string assert from
 * being attached to a number schema: `custom` asks for `RequiredValidation<AssertInput<this>>`,
 * and function parameters are compared contravariantly under `strictFunctionTypes`.
 *
 * An assert that genuinely accepts anything should declare `RequiredValidation<unknown>`, which
 * stays assignable to every schema. The default of `any` is deliberate, so that custom asserts
 * written against the previous signature keep compiling.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type RequiredValidation<T = any> = (received: T, ctx: ExceptionContext) => void;

/**
 * A validation that has to wait for something — a database lookup, an HTTP call.
 *
 * Registered with `customAsync` and run by `parseAsync`. Asserts only add issues, they never change the
 * value, so the value the synchronous walk produced is already final by the time these run.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AsyncRequiredValidation<T = any> = (received: T, ctx: ExceptionContext) => Promise<void>;

/** An async validation that has been reached, waiting to be awaited once the walk is over. */
interface PendingValidation {
  validations: AsyncRequiredValidation[];
  received: unknown;
  ctx: ExceptionContext;
}

/**
 * The runtime value a schema hands to its asserts. Nullish is stripped, because `innerCheck`
 * returns before running asserts when the value is `null` or `undefined`.
 */
export type AssertInput<T> =
  T extends WithBGuardType<unknown, infer Y>
    ? NonNullable<Y>
    : T extends WithArray<unknown, unknown>
      ? unknown[]
      : T extends WithTuple<unknown, unknown>
        ? unknown[]
        : T extends WithObject<unknown, unknown>
          ? Record<string, unknown>
          : T extends WithRecord<unknown, unknown, unknown>
            ? Record<string, unknown>
            : unknown;

/**
 * Runs one rule on a value given to `default()`. A rule about another field cannot be judged for a default
 * that is still on its own, so whatever it does after asking for one is ignored, including what it makes of
 * the throw. It runs when the default is used, like any other rule.
 */
function runOnDefault(rule: RequiredValidation, received: unknown, exCtx: ExceptionContext, check: DefaultCheck) {
  const issues: ValidationErrorData[] = [];
  check.readOutside = false;

  try {
    rule(received, exCtx.withErrors(issues));
  } catch (e) {
    if (!check.readOutside && !issues.length) throw e;
  }

  if (!check.readOutside) issues.forEach((issue) => exCtx.addIssue(issue.expected, issue.received, issue.code));
}

/**
 * Runs a schema's own assertions. The async ones are only enqueued: they are awaited after the walk,
 * so a slow check never holds up the structural validation around it.
 */
function runValidations(schemaData: ValidatorContext, receivedValue: unknown, exCtx: ExceptionContext) {
  schemaData.requiredValidations.forEach((requiredValidation) => {
    if (exCtx.defaultCheck) runOnDefault(requiredValidation, receivedValue, exCtx, exCtx.defaultCheck);
    else requiredValidation(receivedValue, exCtx);
    leaveIfFailed(exCtx);
  });

  if (schemaData.asyncValidations?.length) exCtx.enqueueAsync(schemaData.asyncValidations, receivedValue);
}

/** What trying the members of a union came to. */
interface MembersOutcome {
  matched: boolean;
  value?: unknown;
  /** The async validations the winning member reached. */
  pending: PendingValidation[];
}

/** An outcome with the value it was reached for, as it was before the union's own transforms. */
export interface UnionOutcome extends MembersOutcome {
  received: unknown;
  /** The default it lies in: the rules inside may read that, so the outcome holds only there. */
  filledIn?: FilledIn;
}

/** Tries the members in order; the first that reports nothing wins. */
function tryMembers(
  members: CommonSchema[],
  receivedValue: unknown,
  exCtx: ExceptionContext,
  meta?: MetaContext,
): MembersOutcome {
  // Started by the outermost union, whatever it was given, since a transform may build an object from
  // text. Nothing is visited twice outside a union. See `UnionMemo`.
  const memo = exCtx.unionMemo ?? new UnionMemo();

  // The members in order, except while `default()` checks a null: a lazy member may then name a constant that
  // is still being built, so those that take null themselves go first. Only the verdict is used there.
  const candidates =
    receivedValue === null && exCtx.defaultCheck
      ? new Set([...members.filter((member) => _admitsDirectly(member, 'isNullable')), ...members])
      : members;

  for (const memberSchema of candidates) {
    const lazyName = receivedValue === null ? memberSchema[ctxSymbol].lazy?.typeName : undefined;
    if (lazyName !== undefined && memo.tryingNull.has(lazyName)) continue;
    // Only a member that takes null is given one: the transforms of the others were written for a value.
    if (receivedValue === null && !_admits(memberSchema, 'isNullable')) continue;

    // Given up at the first issue, see `leaveIfFailed`. Going on would validate what is under a member whose
    // discriminator has already failed, and in a recursive union every member did so at every level.
    const attemptErrors = new AttemptErrors();
    // Async validations reached inside a member are collected separately and only kept if that member
    // wins. Sharing the outer list would let a rejected member's validations run and report issues.
    const pending: PendingValidation[] = [];
    // Each member is tried against a context that collects instead of throwing, so a member that
    // does not match is not fatal. Only a member that produces nothing wins.
    //
    // `refReads` is NOT held back like the errors and the pending validations are. A read is a fact about
    // what ran, and a member that loses still read what it read — so recording it keeps the graph on
    // the safe side, where a dependency is known rather than missed. See `refTracking.ts`.
    const attemptCtx = exCtx.forMember(attemptErrors, memo, exCtx.pending && pending, meta);

    if (lazyName !== undefined) memo.tryingNull.add(lazyName);
    try {
      const value = innerCheck(memberSchema, receivedValue, attemptCtx);
      if (attemptErrors.length === 0) return { matched: true, value, pending };
    } catch (e) {
      if (e !== memberFailed) throw e;
    } finally {
      if (lazyName !== undefined) memo.tryingNull.delete(lazyName);
    }
  }

  return { matched: false, pending: [] };
}

function innerCheck(schema: CommonSchema, receivedValue: unknown, exCtx: ExceptionContext): unknown {
  leaveIfFailed(exCtx);
  const schemaData = schema[ctxSymbol];
  const untransformed = receivedValue;

  // Nothing to transform when the value is absent. Running the list anyway turned `undefined` into
  // whatever the callback made of it, so an optional string with a `val + ''` transform parsed to
  // the string 'undefined'.
  if (receivedValue !== undefined) {
    schemaData.transformListBefore?.forEach((transformCallback) => {
      receivedValue = transformCallback(receivedValue);
    });
  }

  if (receivedValue === undefined) {
    // Passed on when it is the schema behind a lazy one that has the default.
    const isFilledBehind = schemaData.defaultValue === undefined && _hasDefault(schema);
    if (schemaData.defaultValue === undefined && !isFilledBehind) {
      if (!_admits(schema, 'isOptional')) exCtx.addIssue('Required', receivedValue, 'c:optional');
      return receivedValue;
    }

    // Carry on with the default as the received value rather than returning it. Returning it handed
    // every parse the same array or object, so mutating one result changed what later parses gave
    // back. Validation rebuilds the containers a schema declares, but not a Date, nor anything under a
    // schema that does not walk it, so the default is copied here; see `_cloneValue`.
    if (!isFilledBehind) {
      receivedValue = _cloneValue(schemaData.defaultValue);
      exCtx = exCtx.withDefault(receivedValue);
    }
  }

  // Checked here, AFTER absence has been dealt with, and that placement is the whole subtlety. An
  // object schema walks its declared shape, so validating `{ next?: … }` calls innerCheck for `next`
  // whether or not the input has it. Checking depth at the top of the function therefore reported data
  // nested exactly to the limit as being one level past it: the culprit was a property the payload did
  // not contain. Only a value that is actually there can be too deep.
  //
  // `path.length` IS the depth. Every descent into a property, an index or a record key adds exactly one
  // segment, and the recursions that add none — a lazy schema resolving, a union trying a member —
  // consume no input either, so they must not spend depth. The check needs no counter of its own and
  // cannot disagree with the path a reported issue carries.
  if (exCtx.path.length > exCtx.maxDepth) {
    // Reported rather than thrown, so it behaves like any other finding: it carries the path where the
    // input got too deep, and `getAllErrors` collects it alongside the rest.
    exCtx.addIssue(exCtx.maxDepth, exCtx.path.length, 'c:maxDepth');

    // Returned unvalidated. Descending further is exactly what the limit exists to prevent.
    return receivedValue;
  }

  // A null that only a member of a union takes goes on to the members, so the one that takes it also
  // applies its transforms, as it would on its own.
  if (receivedValue === null && (schemaData.isNullable || !_admits(schema, 'isNullable'))) {
    if (!schemaData.isNullable) exCtx.addIssue('Not null', receivedValue, 'c:nullable');
    return receivedValue;
  }

  if (schemaData.date) {
    if (!isValidDateInner(receivedValue)) {
      exCtx.addIssue('Date', receivedValue, 'c:date');
      return receivedValue;
    }
  }

  const typeOfVal = typeof receivedValue;

  if (schemaData.type.length) {
    if (!schemaData.type.includes(typeOfVal)) {
      exCtx.addIssue(schemaData.type, typeOfVal, 'c:invalidType');
      // Reported and then abandoned, as for a container of the wrong type. The assertions are written for
      // the declared type: `contains` called `includes` on a number, threw, and every issue collected so
      // far was replaced by a single 'Something unexpected happened'.
      return receivedValue;
    }
    // NaN is a number by typeof, and every comparison against it is false, so it slipped past
    // min, max, positive and negative alike.
    if (typeOfVal === 'number' && Number.isNaN(receivedValue)) exCtx.addIssue('number', receivedValue, 'c:nan');
    // ±Infinity is rejected too. JSON cannot carry it, so it never arrives in a payload honestly, and a
    // value that passes `number()` is expected to be usable in arithmetic. `oneOfTypes(['number'])` and
    // `coerceNumber()` (for `'Infinity'`) share this check.
    else if (typeOfVal === 'number' && !Number.isFinite(receivedValue))
      exCtx.addIssue('finite number', receivedValue, 'c:infinity');
  }

  if (schemaData.lazy) {
    const resolved = schemaData.lazy.withoutDefault
      ? (schemaData.lazy.relaxed ??= _dropDefault(_resolveLazy(schemaData.lazy), schemaData.isOptional))
      : _resolveLazy(schemaData.lazy);
    const errorsBefore = exCtx.errors?.length;
    const parsedLazy = innerCheck(resolved, receivedValue, exCtx);

    // The lazy schema's own assertions, which used to be skipped without a word. They run after the
    // schema behind it, and only if that one passed: until then the value is not known to be of the type
    // they are written for.
    if (parsedLazy !== undefined && parsedLazy !== null && exCtx.errors?.length === errorsBefore)
      // Given nothing, the value is the default behind this schema, which its rules may read as well.
      runValidations(schemaData, parsedLazy, receivedValue === undefined ? exCtx.withDefault(parsedLazy) : exCtx);

    return parsedLazy;
  }

  if (schemaData.tuple) {
    if (!Array.isArray(receivedValue)) return exCtx.addIssue('Array', receivedValue, 'c:array');

    runValidations(schemaData, receivedValue, exCtx);

    if (receivedValue.length !== schemaData.tuple.length) {
      // Reported and then abandoned: walking the declared positions as well would add a "required"
      // error for every position the value does not reach, which says nothing further.
      exCtx.addIssue(schemaData.tuple.length, receivedValue.length, 'c:tupleLength');
      return receivedValue;
    }

    const parsedTuple: unknown[] = [];

    for (let i = 0; i < schemaData.tuple.length; i++) {
      const positionSchema = schemaData.tuple[i] as CommonSchema;
      parsedTuple.push(
        innerCheck(
          positionSchema,
          receivedValue[i],
          exCtx.createChild(i, positionSchema[ctxSymbol].meta ?? schemaData.meta),
        ),
      );
    }

    return parsedTuple;
  }

  if (schemaData.union) {
    // The union's own asserts see the value whichever member ends up matching, so they are declared
    // over `unknown` and run before any member is tried. Not for null, which no assertion is given.
    if (receivedValue !== null) runValidations(schemaData, receivedValue, exCtx);

    let outcome = exCtx.unionMemo?.recall(schema, untransformed, exCtx.filledIn);
    if (!outcome) {
      // Thrown even when errors are collected: inside a union an issue only means that a member did not
      // match, and the parse would go on to the next one. Nothing short of leaving bounds the work.
      if (exCtx.unionMemo?.spend(exCtx.maxUnionAttempts) === false)
        exCtx.withErrors(undefined).addIssue(exCtx.maxUnionAttempts, receivedValue, 'c:unionAttempts');

      outcome = {
        received: untransformed,
        filledIn: exCtx.filledIn,
        ...tryMembers(schemaData.union, receivedValue, exCtx, schemaData.meta),
      };
      // A union may fail for null only because a member that leads back to it was left out.
      const partial = !outcome.matched && exCtx.unionMemo?.tryingNull.size;
      if (typeof receivedValue === 'object' && !partial) exCtx.unionMemo?.remember(schema, outcome);
    }

    if (!outcome.matched) {
      exCtx.addIssue('One of the union members', receivedValue, 'c:union');
      return receivedValue;
    }

    // A member's transform may turn a value into undefined, which the union's default replaces as it does
    // one that came in. Asked only of a value, so the default itself cannot bring this back.
    if (outcome.value === undefined && untransformed !== undefined && schemaData.defaultValue !== undefined)
      return innerCheck(schema, undefined, exCtx);

    for (const entry of outcome.pending) exCtx.pending?.push({ ...entry, ctx: entry.ctx.withErrors(exCtx.errors) });

    return outcome.value;
  }

  if (schemaData.record) {
    if (typeOfVal !== 'object' || Array.isArray(receivedValue)) {
      if (Array.isArray(receivedValue)) {
        exCtx.addIssue('Object', receivedValue, 'c:objectTypeAsArray');
      } else {
        exCtx.addIssue('Object', receivedValue, 'c:objectType');
      }

      return receivedValue;
    }

    runValidations(schemaData, receivedValue, exCtx);

    const { key: keySchema, value: valueSchema } = schemaData.record;
    const parsedRecord: Record<string, unknown> = {};

    for (const [receivedKey, receivedRecordValue] of Object.entries(receivedValue as Record<string, unknown>)) {
      const childCtx = exCtx.createChild(receivedKey, schemaData.meta);

      // Keys are validated too, which is what makes a restricted key type meaningful.
      innerCheck(keySchema, receivedKey, childCtx);

      // The key comes from the data, so a plain assignment let `__proto__` set the prototype of the
      // object being returned instead of storing anything under it: the key vanished from the output
      // and `parsed.isAdmin` answered from a payload-supplied prototype.
      setOwnProperty(parsedRecord, receivedKey, innerCheck(valueSchema, receivedRecordValue, childCtx));
    }

    return parsedRecord;
  }

  if (schemaData.array) {
    if (!Array.isArray(receivedValue)) return exCtx.addIssue('Array', receivedValue, 'c:array');

    runValidations(schemaData, receivedValue, exCtx);

    const schema = schemaData.array;
    const parsedReceivedValue: unknown[] = [];
    // Indexed rather than forEach, which skips holes: a sparse array used to come back shorter than
    // it went in, with no error to say so. A hole now reaches innerCheck as undefined and is
    // reported unless the element schema is optional.
    for (let i = 0; i < receivedValue.length; i++) {
      const parsedElement = innerCheck(
        schema,
        receivedValue[i],
        // The element's own metadata wins; the array's is inherited when it has none.
        exCtx.createChild(i, schema[ctxSymbol].meta ?? schemaData.meta),
      );
      parsedReceivedValue.push(parsedElement);
    }

    return parsedReceivedValue;
  }

  if (schemaData.object) {
    if (typeOfVal !== 'object' || Array.isArray(receivedValue)) {
      // Reported and then abandoned. When errors are collected rather than thrown, walking the
      // shape of a non-object went on to invent one "unrecognized property" per string index and
      // one "missing property" per declared key, so a single wrong type produced seven errors.
      if (Array.isArray(receivedValue)) {
        exCtx.addIssue('Object', receivedValue, 'c:objectTypeAsArray');
      } else {
        exCtx.addIssue('Object', receivedValue, 'c:objectType');
      }

      return receivedValue;
    }

    runValidations(schemaData, receivedValue, exCtx);

    const shapeSchema = schemaData.object;
    const parsedReceivedValue: Record<string, unknown> = {};
    // Null was handled above and the type guard just ruled out arrays and non-objects.
    const receivedObject = receivedValue as Record<string, unknown>;

    if (!schemaData.allowUnrecognizedObjectProps) {
      for (const keyPerReceivedValue of Object.keys(receivedObject)) {
        // An own-property check, not an undefined check: `constructor`, `toString` and `__proto__`
        // all resolve on Object.prototype, so a plain lookup accepted them as declared properties
        // and then dropped them from the output. Spelled out rather than via Object.hasOwn, which
        // would add a runtime floor the package does not otherwise require.
        if (!Object.prototype.hasOwnProperty.call(shapeSchema, keyPerReceivedValue))
          exCtx.addIssue('Unrecognized property', keyPerReceivedValue, 'c:unrecognizedProperty');
      }
    }

    for (const [keyOfSchema, valueOfSchema] of Object.entries(shapeSchema)) {
      const valueSchemaData = valueOfSchema[ctxSymbol];
      const receivedObjectValuePropery = _readProperty(receivedObject, keyOfSchema);
      if (
        receivedObjectValuePropery === undefined &&
        !_admits(valueOfSchema, 'isOptional') &&
        // A property with a default is not missing: innerCheck substitutes the value below. The
        // check used to run first and reject it, so default() could never apply to a property.
        !_hasDefault(valueOfSchema)
      ) {
        // Reported at the property's own path, not the container's. Reporting it on the container
        // gave every missing property the same empty path, so neither an error list nor a Standard
        // Schema consumer could tell which field was missing — or tell two of them apart.
        exCtx
          .createChild(keyOfSchema, valueSchemaData.meta ?? schemaData.meta)
          .addIssue('Required', receivedObjectValuePropery, 'c:requiredProperty');

        // Stop here, or innerCheck reports the same missing value again as 'c:optional'.
        continue;
      }

      const parsedReceivedObjectValuePropery = innerCheck(
        valueOfSchema,
        receivedObjectValuePropery,
        exCtx.createChild(keyOfSchema, valueSchemaData.meta ?? schemaData.meta),
      );

      // Only carried over when there is something to carry. Assigning unconditionally gave an absent
      // optional property a present key holding undefined, so `Object.keys` and `in` reported a field
      // nobody sent — invisible through JSON.stringify, which drops such keys. A property the input
      // did hold is kept even when its value is undefined, and one with a default has a value by now.
      if (
        parsedReceivedObjectValuePropery !== undefined ||
        Object.prototype.hasOwnProperty.call(receivedObject, keyOfSchema)
      ) {
        // A declared key, but `object({ __proto__: … })` is legal, and assigning it would set the
        // output's prototype rather than the property the shape asked for.
        setOwnProperty(parsedReceivedValue, keyOfSchema, parsedReceivedObjectValuePropery);
      }
    }

    return parsedReceivedValue;
  }

  runValidations(schemaData, receivedValue, exCtx);

  return receivedValue;
}

export type ObjectShapeSchemaType = Record<string, CommonSchema>;

/**
 * A schema type with some of its brands taken off.
 *
 * `Omit` alone leaves something that is no longer a `CommonSchema`, since a mapped type drops protected
 * members, so the result could not be given to another object utility.
 */
export type WithoutBrand<T, Brand extends string> = CommonSchema & Omit<T, Brand | keyof CommonSchema>;

export interface RecordSchemaType {
  key: CommonSchema;
  value: CommonSchema;
}

export interface LazySchemaType {
  /** The name codeGen emits at the recursion point, instead of descending forever. */
  typeName: string;
  getSchema: () => CommonSchema;
  /** Filled on first use, so the thunk runs once however many values are validated. */
  resolved?: CommonSchema;
  /** Set by `required()`: the property has to be there even if the schema behind this one is optional. */
  isRequired?: boolean;
  /** Set by `partial()`: a default behind this one is not used. */
  withoutDefault?: boolean;
  /** The schema behind this one without its default, made when `withoutDefault` first needs it. */
  relaxed?: CommonSchema;
}

export interface ValidatorContext {
  type: BaseType[];
  isNullable?: boolean;
  isOptional?: boolean;
  requiredValidations: RequiredValidation[];
  asyncValidations?: AsyncRequiredValidation[];
  array?: CommonSchema;
  object?: ObjectShapeSchemaType;
  union?: CommonSchema[];
  record?: RecordSchemaType;
  tuple?: CommonSchema[];
  lazy?: LazySchemaType;
  allowUnrecognizedObjectProps?: boolean;
  strictType?: boolean;
  strictTypeValue?: unknown;
  date?: boolean;
  defaultValue?: unknown;
  meta?: MetaContext;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  transformListBefore?: TransformCallback<any, any>[];
}

/**
 * Copies a context so a derived schema can be changed without touching the one it came from.
 *
 * Child schemas in `array` and `object` are shared by reference rather than copied. That is safe
 * because schemas are immutable: refining a child produces a new instance instead of altering the
 * shared one. Only the containers themselves are re-allocated, so adding a key to a derived
 * object schema cannot be seen by the original.
 */
function cloneValidatorContext(ctx: ValidatorContext): ValidatorContext {
  const next: ValidatorContext = {
    ...ctx,
    type: [...ctx.type],
    requiredValidations: [...ctx.requiredValidations],
  };

  if (ctx.asyncValidations) next.asyncValidations = [...ctx.asyncValidations];
  if (ctx.object) next.object = { ...ctx.object };
  if (ctx.union) next.union = [...ctx.union];
  if (ctx.record) next.record = { ...ctx.record };
  if (ctx.tuple) next.tuple = [...ctx.tuple];
  if (ctx.lazy) next.lazy = { ...ctx.lazy, relaxed: undefined };
  if (ctx.transformListBefore) next.transformListBefore = [...ctx.transformListBefore];
  if (ctx.meta) next.meta = { ...ctx.meta };

  return next;
}

export class CommonSchema {
  [ctxSymbol]: ValidatorContext;
  constructor(ctx: ValidatorContext) {
    this[ctxSymbol] = ctx;
  }

  /**
   * The Standard Schema v1 interface, which lets a bguard schema be used by any library that accepts
   * a validator without either side knowing about the other.
   *
   * A getter rather than a stored property, so it costs nothing until something asks for it and is
   * not copied by `clone`. `types` is declared but deliberately never assigned: the spec defines it
   * as type-only. Input and output are reported separately, so a consumer generating a form asks for
   * what the schema takes rather than what it returns.
   */
  public get '~standard'(): BguardStandardProps<InferInput<this>, InferType<this>> {
    return {
      version: 1,
      vendor: 'bguard',
      // An arrow function, so `this` is the schema however the property is destructured or passed on.
      validate: (value: unknown) => {
        // The spec allows either a result or a promise of one, decided per call. A schema with async
        // validations returns a promise; everything else stays synchronous, so a consumer that never
        // awaits keeps working.
        if (hasAsyncValidation(this)) return parseAsync(this, value, { getAllErrors: true }).then(toStandardResult);

        return toStandardResult(parse(this, value, { getAllErrors: true }));
      },
    };
  }

  /**
   * Returns a copy of this schema that carries its own context.
   *
   * Every refining method goes through this, so a schema can be shared between properties and
   * reused as a base without one use leaking into another. Construction is deliberately bypassed:
   * the subclass constructors validate their arguments and take extra parameters, and neither
   * applies when deriving from an already-valid schema.
   *
   * Public because deriving a schema is a reasonable thing to do from outside as well — the object
   * utilities need it to rebuild a property schema without touching the one they were handed.
   */
  public clone(): this {
    const next = Object.assign(Object.create(Object.getPrototypeOf(this) as object), this) as this;
    next[ctxSymbol] = cloneValidatorContext(this[ctxSymbol]);
    return next;
  }

  /**
   * @param validators - One or more custom validation functions.
   * @returns {this} A new schema instance with the added custom validation.
   */
  public custom(...validators: RequiredValidation<AssertInput<this>>[]): this {
    this.defaultValueCheck();
    const next = this.clone();
    next[ctxSymbol].requiredValidations.push(...validators);
    return next;
  }

  /**
   * Adds validations that have to wait for something, such as a database lookup.
   *
   * These run only under `parseAsync` or `parseOrFailAsync`; a synchronous parse reports a
   * `BuildSchemaError` rather than skipping them. They are awaited after the structural walk is
   * complete, all together, so several slow checks across a schema cost one round of waiting.
   *
   * @param validators - One or more async validation functions.
   * @returns {this} A new schema instance with the added validations.
   * @example
   * const schema = string().customAsync(async (received, ctx) => {
   *   if (await isTaken(received)) ctx.addIssue('an unused name', received, 'name is taken');
   * });
   */
  public customAsync(...validators: AsyncRequiredValidation<AssertInput<this>>[]): this {
    this.defaultValueCheck();
    const next = this.clone();
    next[ctxSymbol].asyncValidations = [...(next[ctxSymbol].asyncValidations ?? []), ...validators];
    return next;
  }

  /**
   * Marks the schema as nullable, allowing the value to be `null`.
   *
   * @returns {WithNull<this>} A new schema instance marked as nullable.
   */
  public nullable(): WithNull<this> {
    this.defaultValueCheck();
    const next = this.clone();
    next[ctxSymbol].isNullable = true;
    return next as WithNull<this>;
  }

  /**
   * Marks the schema as optional, allowing the value to be `undefined`.
   *
   * @returns {WithUndefined<this>} A new schema instance marked as optional.
   */
  public optional(): WithUndefined<this> {
    this.defaultValueCheck();
    const next = this.clone();
    next[ctxSymbol].isOptional = true;
    return next as WithUndefined<this>;
  }

  /**
   * Marks the schema as optional, allowing the value to be `undefined`.
   *
   * @returns {this} The schema instance. This method should be used as a last one because it does the check of previous methods and
   */
  public default(defaultValue: InferType<this>): WithDefault<this> {
    const ctx = this[ctxSymbol];
    if (ctx.isOptional) {
      throw new BuildSchemaError(`Cannot call method 'default' after method 'optional'`);
    }

    let checked: unknown;
    try {
      checked = checkDefault(this, defaultValue);
    } catch (e) {
      throw new BuildSchemaError((e as Error).message);
    }
    // Reached by a union with an optional member, or a lazy schema with a default behind it; anything else has
    // rejected undefined above. A default that is undefined, or that a member turns into it, supplies nothing.
    if (defaultValue === undefined || checked === undefined)
      throw new BuildSchemaError('Default value cannot be undefined');

    const next = this.clone();
    // Copied, so changing the value passed in afterwards — at any depth — does not change the schema.
    next[ctxSymbol].defaultValue = _cloneValue(defaultValue);
    return next as WithDefault<this>;
  }

  /**
   * Applies a transformation to the input value before any validation occurs.
   * The transformation should return a value of the same type as the inferred type of the schema,
   * ensuring that the overall type is not altered.
   *
   * Return a new value rather than changing the received one. The received value is the caller's, a union
   * may hand it to another member afterwards, and what a union made of it is remembered during a parse.
   *
   * @template In - The type of the input value before transformation (defaults to `unknown`).
   * @param {TransformCallback<In, InferType<this>>} cb - The callback function that performs the transformation.
   * @returns {this} A new schema with the applied transformation.
   *
   * @example
   * const schema = string()
   *   .nullable()
   *   .transformBeforeValidation((val) => val + '') // Ensure the value is a string
   *   .transformBeforeValidation((val: string) => (val === '' ? null : val)); // Convert empty strings to null
   *
   * // Parse 'test' will pass as 'test' is a valid string longer than 3 characters.
   * parseOrFail(schema, 'test');
   *
   * // Parsing '' will be transformed to null and will pass due to .nullable().
   * parseOrFail(schema, '');
   */
  public transformBeforeValidation<In>(
    cb: TransformCallback<In, InferType<this>>,
  ): WithInput<this, FirstInput<this, In>> {
    const next = this.clone();
    const ctx = next[ctxSymbol];
    if (ctx.transformListBefore) {
      ctx.transformListBefore.push(cb);
    } else {
      ctx.transformListBefore = [cb];
    }

    // The callback's parameter type becomes the schema's input type, which is what lets a coercing
    // schema say that it accepts more than it produces. Only the first callback's does: see FirstInput.
    return next as WithInput<this, FirstInput<this, In>>;
  }

  /**
   * Assigns a unique identifier to the schema.
   * This ID can be used to track or map validation errors back to specific fields
   * in a form or other structures.
   *
   * @param {string} value - The unique identifier for the schema.
   * @returns {this} A new schema with the assigned ID.
   *
   * @example
   * const schema = string().id('username');
   */
  public id(value: string): this {
    return this.meta('id', value);
  }

  /**
   * Provides a description for the schema, offering additional context or information.
   * The description can be used when displaying validation errors or for documentation purposes.
   *
   * @param {string} value - The description for the schema.
   * @returns {this} A new schema with the added description.
   *
   * @example
   * const schema = string().description('The username of the account holder.');
   */
  public description(value: string): this {
    return this.meta('description', value);
  }

  private meta(key: string, value: string): this {
    const next = this.clone();
    const ctx = next[ctxSymbol];
    ctx.meta = { ...ctx.meta, [key]: value };
    return next;
  }

  protected defaultValueCheck() {
    if (this[ctxSymbol].defaultValue !== undefined) {
      throw new BuildSchemaError('Default value must be the last method called in schema');
    }
  }
}

/**
 * Parses and validates a value against the provided schema, returning a type-safe result.
 *
 * This function will throw a `ValidationError` if the value does not conform to the schema.
 * The inferred TypeScript type of the returned value will match the structure defined by the schema.
 *
 * @template T
 * @param {T} schema - The schema to validate the received value against. This schema dictates the expected structure and type of the value.
 * @param {unknown} receivedValue - The value to be validated and parsed according to the schema.
 * @param {ParseOptions} options - Options
 * @param {ParseOptions.lng} options.lng -  Set language keyword to map Error message
 * @returns {InferType<T>} The validated value, with its TypeScript type inferred from the schema.
 *
 * @throws {ValidationError} If the received value does not match the schema, a `ValidationError` will be thrown.
 * @throws {Error} If an unexpected error occurs during validation, an error will be thrown with a generic message.
 *
 * @example
 * const schema = object({
 *   name: string(),
 *   age: number(),
 * });
 *
 * const result = parseOrFail(schema, { name: 'Alice', age: 30 });
 * // result will be inferred as { name: string; age: number }
 *
 * parseOrFail(schema, { name: 'Alice', age: '30' });
 * // Throws ValidationError because 'age' should be a number, not a string.
 */
export function parseOrFail<T extends CommonSchema>(
  schema: T,
  receivedValue: unknown,
  options?: ParseOptions,
): InferType<T> {
  try {
    const ctx = new ExceptionContext(
      receivedValue,
      getTranslationByLocale(options?.lng),
      '',
      undefined,
      schema[ctxSymbol].meta,
      // Two positional skips to reach `refReads`: the root `path`, left to the constructor's own
      // default rather than repeating `[]` here, and `pending`, which a synchronous parse has none of.
      undefined,
      undefined,
      options?.refReads,
      resolveMaxDepth(options?.maxDepth),
      undefined,
      undefined,
      resolveMaxUnionAttempts(options?.maxUnionAttempts),
    );
    return innerCheck(schema, receivedValue, ctx) as InferType<T>;
  } catch (e) {
    if (e instanceof ValidationError) throw e;
    // A BuildSchemaError means the schema itself is wrong, which is a programming error rather than
    // a validation failure. Some are only discoverable during validation, such as a lazy getter
    // returning something that is not a schema, and disguising them loses the reason entirely.
    if (e instanceof BuildSchemaError) throw e;

    // Anything else came from a custom assert, which can throw whatever it likes.
    throw new Error('Something unexpected happened');
  }
}

/**
 * Checks a default the way a parse will use it: without the schema's own transforms, which are not run on
 * a default because it is already the final value. Running them here rejected a good default whose
 * transform expected the raw input, and let a bad one through when the transform happened to repair it.
 *
 * Async validations cannot be awaited while a schema is being built, so they are collected and dropped;
 * they run on the default when it is used. So does a rule that reads `ctx.ref`, or `ctx.sibling` of the
 * schema's own neighbours, since there is nothing around the default to read yet.
 */
function checkDefault(schema: CommonSchema, defaultValue: unknown): unknown {
  const untransformed = schema.clone();
  delete untransformed[ctxSymbol].transformListBefore;
  const { meta } = schema[ctxSymbol];

  return innerCheck(
    untransformed,
    defaultValue,
    new ExceptionContext(
      defaultValue,
      getTranslationByLocale(),
      '',
      undefined,
      meta,
      [],
      [],
      undefined,
      undefined,
      undefined,
      { readOutside: false },
    ),
  );
}

interface ParseOptions {
  /**
   * Set language keyword to map error messages.
   * @default 'default'
   * @example 'sr' or 'Serbia' or any string to identify language
   */
  lng?: string;
  /**
   * An array to record every `ctx.ref` read into, which is how a cross-field dependency becomes
   * visible: a `custom` on `confirm` that reads `password` appends one entry saying so.
   *
   * Passed in rather than returned, so the four parse functions keep the signatures they have — and
   * so the SAME array can be handed to many parses. The graph then accumulates: a rule that returns
   * early on an empty value reveals its read the first time it gets far enough, and never unlearns
   * it. Absent by default, and nothing is recorded without it.
   *
   * @example
   * const refReads: RefRead[] = [];
   * parse(signupSchema, values, { refReads });
   * readsAffectedBy(refReads, 'password'); // the fields whose rules read it
   */
  refReads?: RefRead[];
  /**
   * How many levels of nesting to descend before reporting `'c:maxDepth'` and stopping.
   *
   * Validation recurses, so the depth of the input decides how much stack a parse uses. Left alone,
   * the limit is 512 — above anything data plausibly does, below where the JavaScript stack gives out.
   * Lower it to bound the work an untrusted payload can ask for; raise it if your own data genuinely
   * nests further, keeping in mind that a high enough value puts the runtime's stack back in charge.
   *
   * Must be a positive integer; anything else is a `BuildSchemaError`.
   *
   * @default 512
   * @example
   * parse(commentTree, untrustedPayload, { maxDepth: 20 });
   */
  maxDepth?: number;
  /**
   * How many times unions may be tried at one place in the input before the parse is abandoned with
   * `'c:unionAttempts'`.
   *
   * Reached by a recursive union whose results cannot be remembered, because a transform inside the
   * recursion builds a new value or a `lazy` getter a new schema. Lower it to bound that work for untrusted
   * input; raise it for very wide unions nested several levels deep.
   *
   * Must be a positive integer; anything else is a `BuildSchemaError`.
   *
   * @default 10000
   */
  maxUnionAttempts?: number;
}

interface ParseAllOptions extends ParseOptions {
  /**
   * If true, collects all validation errors and returns them.
   * If false or undefined, returns the first validation error it can find and stops looking,
   * which provides a small runtime optimization.
   *
   * Declared only where it is honoured. `parseOrFail` throws on the first error by definition, and it
   * used to accept this flag and ignore it.
   * @default undefined
   */
  getAllErrors?: boolean;
}

/**
 * Parses and validates a value against the provided schema, returning a type-safe parsedValue.
 *
 * This function will throw a `ValidationError` if the value does not conform to the schema.
 * The inferred TypeScript type of the returned value will match the structure defined by the schema.
 *
 * @template T
 * @param {T} schema - The schema to validate the received value against. This schema dictates the expected structure and type of the value.
 * @param {unknown} receivedValue - The value to be validated and parsed according to the schema.
 * @param {ParseOptions} options - Options
 * @param {ParseOptions.lng} options.lng -  Set language keyword to map Error messages
 * @param {ParseOptions.lng} options.getAllErrors - If `false` or `undefined` - returns the first validation error it can find and stops looking, which provides a small runtime optimization.
 * @returns {[undefined, InferType<T>]} A tuple of [undefined, InferType<T>] if parsing is successful.
 * @returns {[ValidationErrorData[], undefined]} A tuple of [ValidationErrorData[], undefined]] if errors occur.
 *
 * @example
 * const schema = object({
 *   name: string(),
 *   age: number(),
 * });
 *
 * const [errors, parsedValue]  = parse(schema, { name: 'Alice', age: 30 });
 * // parsedValue will be inferred as { name: string; age: number }
 *
 *
 *  const [errors, parsedValue] = parse(schema, { name: 'Alice', age: '30' });
 * // First element in array "errors" will have an error because 'age' should be a number, not a string.
 * // Array 'errors' returns only one element.
 *
 *
 *  const [errors, parsedValue] = parse(schema, { name: true, age: '30' }, { getAllErrors: true});
 * // Returns array "errors" with multiple errors because 'age' should be a number and 'name' a string.
 * // With provided options { getAllErrors: true}, we can expecte more than one error in 'errors' array.
 *
 *
 *  const [errors, parsedValue] = parse(schema, { name: true, age: '30' }, { lng: 'SR'});
 * // First element in array "errors" will have an error because 'age' should be a number, not a string.
 * // With provided options { lng: 'SR'}, errors will be translated to a language mapped with keyword 'SR'
 */
export function parse<T extends CommonSchema>(
  schema: T,
  receivedValue: unknown,
  options?: ParseAllOptions,
): [ValidationErrorData[], null] | [null, InferType<T>] {
  const errors: ValidationErrorData[] | undefined = options?.getAllErrors ? [] : undefined;

  try {
    const ctx = new ExceptionContext(
      receivedValue,
      getTranslationByLocale(options?.lng),
      '',
      errors,
      schema[ctxSymbol].meta,
      // Two positional skips to reach `refReads`: the root `path`, left to the constructor's own
      // default rather than repeating `[]` here, and `pending`, which a synchronous parse has none of.
      undefined,
      undefined,
      options?.refReads,
      resolveMaxDepth(options?.maxDepth),
      undefined,
      undefined,
      resolveMaxUnionAttempts(options?.maxUnionAttempts),
    );

    const parsedValue = innerCheck(schema, receivedValue, ctx) as InferType<T>;

    if (errors?.length) return [errors, null];

    return [null, parsedValue];
  } catch (e) {
    // What was collected before the throw is still true, so it is reported along with it.
    return [[...(errors ?? []), errorFromThrown(e)], null];
  }
}

/**
 * A copy of the mutable values asserts report as `expected`, so an issue does not share them with the
 * schema. Arrays and Dates are what the built-in asserts pass; anything else is returned as it is.
 */
function snapshot(value: unknown): unknown {
  if (Array.isArray(value)) return [...value];
  const time = _timeOf(value);
  return time === undefined ? value : new Date(time);
}

/**
 * Awaits the collected async validations and merges whatever they report.
 *
 * They are awaited together rather than in sequence, so several slow checks across one schema cost one
 * round of waiting. Each keeps the context it was reached with, so an issue lands on the right path.
 */
/**
 * Shapes a parse result the way Standard Schema expects it, keeping what a consumer needs to translate
 * or branch on an issue. `received` is dropped: see `BguardStandardIssue`.
 */
function toStandardResult<T>(result: [ValidationErrorData[], null] | [null, T]): BguardStandardResult<T> {
  const [errors, parsedValue] = result;

  if (errors)
    return {
      issues: errors.map((error): BguardStandardIssue => {
        const issue = {
          message: error.message,
          path: error.path,
          code: error.code,
          expected: error.expected,
          pathToError: error.pathToError,
        };
        return error.meta ? { ...issue, meta: error.meta } : issue;
      }),
    };

  return { value: parsedValue as T };
}

/**
 * Whether anything in the schema needs awaiting, which decides whether `~standard.validate` hands back
 * a promise. Walks the whole tree, since an async validation may sit at any depth.
 *
 * A lazy schema is only followed once it has been resolved. Following it here would force the thunk
 * merely because someone asked for the interface, and could recurse forever on a self-referential
 * schema — so a schema whose async validation hides behind an unresolved lazy is validated
 * synchronously and reports the BuildSchemaError that explains it.
 */
function hasAsyncValidation(schema: CommonSchema, seen = new Set<CommonSchema>()): boolean {
  if (seen.has(schema)) return false;
  seen.add(schema);

  const schemaData = schema[ctxSymbol];
  if (schemaData.asyncValidations?.length) return true;

  const children: CommonSchema[] = [
    ...(schemaData.object ? Object.values(schemaData.object) : []),
    ...(schemaData.union ?? []),
    ...(schemaData.tuple ?? []),
    ...(schemaData.array ? [schemaData.array] : []),
    ...(schemaData.record ? [schemaData.record.key, schemaData.record.value] : []),
    ...(schemaData.lazy?.resolved ? [schemaData.lazy.resolved] : []),
  ];

  return children.some((child) => hasAsyncValidation(child, seen));
}

/** What a custom assert throwing something unrecognised is reported as, shared by both parse forms. */
function unexpectedError(): ValidationErrorData {
  return {
    message: 'Something unexpected happened',
    expected: '',
    received: '',
    pathToError: '',
    path: [],
    code: '',
    meta: undefined,
  };
}

/** What ended a parse early, as an error to report. A mistake in the schema itself is thrown on instead. */
function errorFromThrown(e: unknown): ValidationErrorData {
  if (e instanceof BuildSchemaError) throw e;
  if (e instanceof ValidationError) {
    delete e.stack;
    return e;
  }

  // Anything else came from a custom assert, which can throw whatever it likes.
  return unexpectedError();
}

async function settlePending(pending: PendingValidation[]) {
  // All are waited for even when one rejects, or the issues of those still running would be lost.
  const settled = await Promise.allSettled(
    pending.flatMap(({ validations, received, ctx }) => validations.map((validation) => validation(received, ctx))),
  );

  const reasons = settled.flatMap((result) => (result.status === 'rejected' ? [result.reason as unknown] : []));
  // A mistake in the schema itself first: anything else would be reported in its place.
  if (reasons.length) throw reasons.find((reason) => reason instanceof BuildSchemaError) ?? reasons[0];
}

/**
 * The asynchronous counterpart of {@link parse}, for schemas carrying `customAsync` validations.
 *
 * The structure is validated synchronously first and the async validations run afterwards, all
 * together. That means their issues come after the synchronous ones in the returned array, and that an
 * async validation is never reached for a value the synchronous pass already rejected structurally.
 *
 * @example
 * const [errors, value] = await parseAsync(schema, received, { getAllErrors: true });
 */
export async function parseAsync<T extends CommonSchema>(
  schema: T,
  receivedValue: unknown,
  options?: ParseAllOptions,
): Promise<[ValidationErrorData[], null] | [null, InferType<T>]> {
  const errors: ValidationErrorData[] = [];
  const pending: PendingValidation[] = [];

  try {
    const ctx = new ExceptionContext(
      receivedValue,
      getTranslationByLocale(options?.lng),
      '',
      // Always collecting: a throw partway through would leave the pending validations unawaited.
      errors,
      schema[ctxSymbol].meta,
      [],
      pending,
      options?.refReads,
      resolveMaxDepth(options?.maxDepth),
      undefined,
      undefined,
      resolveMaxUnionAttempts(options?.maxUnionAttempts),
    );

    const parsedValue = innerCheck(schema, receivedValue, ctx) as InferType<T>;
    await settlePending(pending);

    if (errors.length) {
      if (!options?.getAllErrors) return [[errors[0] as ValidationErrorData], null];
      return [errors, null];
    }

    return [null, parsedValue];
  } catch (e) {
    const all = [...errors, errorFromThrown(e)];
    return [options?.getAllErrors ? all : all.slice(0, 1), null];
  }
}

/**
 * The asynchronous counterpart of {@link parseOrFail}.
 *
 * Unlike the synchronous version it cannot stop at the first error, because the async validations have
 * to be awaited before anything can be reported. It throws the first error found, in the same order
 * `parseAsync` reports them.
 */
export async function parseOrFailAsync<T extends CommonSchema>(
  schema: T,
  receivedValue: unknown,
  options?: ParseOptions,
): Promise<InferType<T>> {
  const [errors, parsedValue] = await parseAsync(schema, receivedValue, options);

  if (errors) {
    const [first] = errors;
    throw new ValidationError(
      first!.expected,
      first!.received,
      first!.pathToError,
      first!.message,
      first!.meta,
      first!.path,
      first!.code,
    );
  }

  return parsedValue as InferType<T>;
}
