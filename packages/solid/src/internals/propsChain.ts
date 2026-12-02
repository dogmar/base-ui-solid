import { $PROXY, createMemo, type Accessor } from 'solid-js';
import {
  isEventHandler,
  mergeEventHandlers,
  mergeSolidClasses,
  mergeStyles,
  wrapEventHandler,
} from '../merge-props/mergeProps';
import type { HTMLProps } from './types';

type PropsObject = Record<string, any>;
type PropsEntry = PropsObject | ((props: HTMLProps) => PropsObject) | undefined;

export interface PropsChain {
  /** The keys the merged props would have, minus `children`. Tracked. */
  keys(): Set<string>;
  /** Whether the merged props would have `key`. Tracked. */
  has(key: string): boolean;
  /** The merged value of `key`. Tracked. */
  get(key: string): any;
  /** The rightmost object entry that provides `children`, if any. */
  childrenEntry: PropsObject | undefined;
}

/**
 * A lazy equivalent of `mergePropsN(entries)`: each key resolves on read, by folding the entries
 * with the same rules (`class`/`className` joined, `style` merged, event handlers chained, other
 * keys overwritten). Nothing is merged eagerly, so a change re-reads only what the reader asks for.
 *
 * A function entry receives the props merged so far and returns the next merged object. Each one
 * runs in its own memo over a lazy view of the entries to its left, so it re-runs only when one of
 * those keys changes; it receives a plain copy, which it may mutate and return.
 *
 * `children` never takes part: reading it while merging would re-create the child subtree.
 * `childrenEntry` names the entry to read it from instead.
 */
export function createPropsChain(input: PropsEntry | PropsEntry[] | undefined): PropsChain {
  const entries: PropsEntry[] = Array.isArray(input) ? input : [input];

  // Filled in order: a function entry's memo may evaluate immediately and read the outputs of
  // the function entries to its left.
  const outputs: Array<Accessor<PropsObject | undefined> | undefined> = [];
  entries.forEach((entry, index) => {
    if (typeof entry !== 'function') {
      outputs.push(undefined);
      return;
    }
    // The first entry receives empty props, as in `mergePropsN`. Later ones receive a fresh copy
    // of the props merged so far, which they may mutate and return, as with the eager merge.
    const view = index === 0 ? undefined : createPrefixView(index);
    outputs.push(createMemo(() => entry((view ? { ...view } : EMPTY_PROPS) as HTMLProps)));
  });

  function lastFunctionIndex(end: number) {
    for (let i = end - 1; i >= 0; i -= 1) {
      if (typeof entries[i] === 'function') {
        return i;
      }
    }
    return -1;
  }

  function keysUpTo(end: number) {
    const keys = new Set<string>();
    const base = lastFunctionIndex(end);
    let start = 0;

    if (base >= 0) {
      const output = outputs[base]!();
      if (output) {
        // eslint-disable-next-line guard-for-in
        for (const key in output) {
          keys.add(key);
        }
      }
      start = base + 1;
    }

    for (let i = start; i < end; i += 1) {
      const entry = entries[i];
      if (entry && typeof entry !== 'function') {
        // eslint-disable-next-line guard-for-in
        for (const key in entry) {
          keys.add(key === 'className' ? 'class' : key);
        }
      }
    }

    keys.delete('children');
    return keys;
  }

  function getUpTo(end: number, key: string) {
    if (key === 'children') {
      return undefined;
    }

    const base = lastFunctionIndex(end);
    let value: any;
    let start = 0;

    if (base >= 0) {
      // A function entry's output replaces everything to its left, unwrapped.
      const output = outputs[base]!();
      value = output?.[key];
      start = base + 1;
    } else if (end > 0) {
      // The first object entry is copied: `className` folds into `class` and handlers are
      // wrapped so they can call `preventBaseUIHandler`.
      const first = entries[0] as PropsObject | undefined;
      start = 1;
      if (first) {
        if (key === 'class') {
          value = first.class;
          if ('className' in first) {
            value = mergeSolidClasses(value, first.className);
          }
        } else if (key !== 'className' && key in first) {
          const firstValue = first[key];
          value = isEventHandler(key, firstValue) ? wrapEventHandler(firstValue) : firstValue;
        }
      }
    }

    for (let i = start; i < end; i += 1) {
      const entry = entries[i] as PropsObject | undefined;
      if (!entry) {
        continue;
      }

      if (key === 'class') {
        // `class` and `className` both fold into `class`, in the entry's key order.
        // eslint-disable-next-line guard-for-in
        for (const entryKey in entry) {
          if (entryKey === 'class' || entryKey === 'className') {
            value = mergeSolidClasses(value, entry[entryKey]);
          }
        }
      } else if (key === 'style') {
        if ('style' in entry) {
          value = mergeStyles(value, entry.style);
        }
      } else if (key !== 'className' && key in entry) {
        const entryValue = entry[key];
        value = isEventHandler(key, entryValue)
          ? mergeEventHandlers(value, entryValue)
          : entryValue;
      }
    }

    return value;
  }

  function createPrefixView(end: number): PropsObject {
    return createView({
      keys: () => keysUpTo(end),
      get: (key) => getUpTo(end, key),
    });
  }

  let childrenEntry: PropsObject | undefined;
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i];
    if (entry && typeof entry !== 'function' && 'children' in entry) {
      childrenEntry = entry;
      break;
    }
  }

  return {
    keys: () => keysUpTo(entries.length),
    has: (key) => keysUpTo(entries.length).has(key),
    get: (key) => getUpTo(entries.length, key),
    childrenEntry,
  };
}

const EMPTY_PROPS = {};

/**
 * A read-only object view over a key set and a getter, usable with object spread, `in`,
 * `for...in` and Solid's `merge`/`spread`. Key and value reads are both tracked.
 */
export function createView(source: {
  keys: () => Set<string>;
  get: (key: string) => any;
}): PropsObject {
  return new Proxy(
    {},
    {
      get(_target, key) {
        return typeof key === 'string' ? source.get(key) : undefined;
      },
      has(_target, key) {
        // Answering `$PROXY` makes Solid's `merge`/`spread` treat the view as a live proxy and
        // walk its keys on every run. A plain object is assumed to have a fixed key set, and a
        // merge over one caches its key table, so attributes added later would never apply.
        if (key === $PROXY) {
          return true;
        }
        return typeof key === 'string' && source.keys().has(key);
      },
      ownKeys() {
        return [...source.keys()];
      },
      getOwnPropertyDescriptor(_target, key) {
        if (typeof key !== 'string' || !source.keys().has(key)) {
          return undefined;
        }
        return {
          configurable: true,
          enumerable: true,
          get: () => source.get(key),
        };
      },
    },
  );
}
