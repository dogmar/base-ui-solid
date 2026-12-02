import type { Store } from '../solid-utils/store';

type OptionalIdKey<State> = {
  [Key in keyof State]: State[Key] extends string | undefined
    ? undefined extends State[Key]
      ? Key
      : never
    : never;
}[keyof State];

/**
 * Returns a stable setter for an optional id in a store, which also accepts an updater function.
 */
export function useStoreIdSetter<State extends object, Key extends OptionalIdKey<State>>(
  store: Store<State, any, any>,
  key: Key,
): (action: string | undefined | ((prev: string | undefined) => string | undefined)) => void {
  return (action) => {
    const id =
      typeof action === 'function' ? action(store.state[key] as string | undefined) : action;
    store.set(key, id as State[Key]);
  };
}
