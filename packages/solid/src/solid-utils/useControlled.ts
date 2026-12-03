import { createSignal, createEffect, untrack } from 'solid-js';
import type { Accessor } from 'solid-js';
import { error } from '../base-utils/error';

export interface UseControlledProps<T = unknown> {
  /**
   * Accessor for the component value when it's controlled.
   */
  controlled: Accessor<T | undefined>;
  /**
   * The default value when uncontrolled, and the fallback if a controlled value later becomes `undefined`.
   * Read once during initialization.
   */
  default: T | undefined;
  /**
   * The component name displayed in warnings.
   */
  name: string;
  /**
   * The name of the state variable displayed in warnings.
   */
  state?: string | undefined;
}

export type ControlledSetter<T> = (next: T | ((prev: T) => T)) => void;

/**
 * Solid port of `useControlled` from `@base-ui/utils`.
 *
 * The controlled/uncontrolled mode is fixed on the first read, matching the
 * React implementation. Returns a reactive accessor for the current value and
 * a setter that only takes effect in uncontrolled mode.
 *
 * The setter treats function arguments as updaters (React `setState`
 * semantics). When the stored value may itself be a function (arbitrary
 * user-supplied values), always commit via the updater form:
 * `setValue(() => newValue)`.
 */
export function useControlled<T = unknown>(
  props: Omit<UseControlledProps<T>, 'default'> & { default: T },
): [Accessor<T>, ControlledSetter<T>];
export function useControlled<T = unknown>(
  props: UseControlledProps<T>,
): [Accessor<T | undefined>, ControlledSetter<T | undefined>];
export function useControlled<T = unknown>(
  props: UseControlledProps<T>,
): [Accessor<T | undefined>, ControlledSetter<T | undefined>] {
  const { controlled, name, state = 'value' } = props;
  const defaultProp = untrack(() => props.default);
  const isControlled = untrack(controlled) !== undefined;
  // `createSignal` treats a function initial value as a compute function (a writable
  // memo). Some components accept arbitrary user values (e.g. a Tabs value can be a
  // function), so wrap a function default in a constant compute that returns it as-is.
  const [valueState, setValue] = createSignal<T | undefined>(
    (typeof defaultProp === 'function' ? () => defaultProp : defaultProp) as
      Exclude<T, Function> | undefined,
    { ownedWrite: true },
  );

  const value: Accessor<T | undefined> = () => {
    if (isControlled) {
      const controlledValue = controlled();
      return controlledValue !== undefined ? controlledValue : untrack(valueState);
    }
    return valueState();
  };

  if (process.env.NODE_ENV !== 'production') {
    createEffect(
      () => props.default,
      (next) => {
        if (
          !isControlled &&
          !Object.is(defaultProp, next) &&
          serializeToDevModeString(defaultProp) !== serializeToDevModeString(next)
        ) {
          error(
            `A component is changing the default ${state} state of an uncontrolled ${name} after being initialized. ` +
              `To suppress this warning opt to use a controlled ${name}.`,
          );
        }
      },
      { defer: true },
    );
    createEffect(
      () => controlled(),
      (controlledValue) => {
        if (isControlled !== (controlledValue !== undefined)) {
          error(
            [
              `A component is changing the ${
                isControlled ? '' : 'un'
              }controlled ${state} state of ${name} to be ${isControlled ? 'un' : ''}controlled.`,
              'Elements should not switch from uncontrolled to controlled (or vice versa).',
              `Decide between using a controlled or uncontrolled ${name} ` +
                'element for the lifetime of the component.',
              "The nature of the state is determined during the first render. It's considered controlled if the value is not `undefined`.",
            ].join('\n'),
          );
        }
      },
      { defer: true },
    );
  }

  const setValueIfUncontrolled: ControlledSetter<T | undefined> = (next) => {
    if (!isControlled) {
      setValue((prev) =>
        typeof next === 'function'
          ? (next as (previous: T | undefined) => T | undefined)(prev)
          : next,
      );
    }
  };

  return [value, setValueIfUncontrolled];
}

function serializeToDevModeString(input: unknown) {
  let nextId = 0;
  const seen = new WeakMap<object, number>();

  try {
    const result = JSON.stringify(input, function replacer(key, value) {
      if (key === '_owner' && this != null && typeof this === 'object' && '$$typeof' in this) {
        return undefined;
      }

      if (typeof value === 'bigint') {
        return `__bigint__:${value}`;
      }

      if (value !== null && typeof value === 'object') {
        const id = seen.get(value);
        if (id !== undefined) {
          return `__object__:${id}`;
        }

        seen.set(value, nextId);
        nextId += 1;
      }

      return value;
    });

    return result ?? `__top__:${typeof input}`;
  } catch {
    return '__unserializable__';
  }
}
