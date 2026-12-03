import { createComponent, createMemo, onCleanup, untrack } from 'solid-js';
import type { Accessor } from 'solid-js';
import { Dynamic } from '@solidjs/web';
import type { JSX } from '@solidjs/web';
import { warn } from '../base-utils/warn';
import { EMPTY_OBJECT } from '../base-utils/empty';
import type { BaseUIComponentProps, ComponentRenderFn, HTMLProps, WithBaseUIEvent } from './types';
import type { StateAttributesMapping } from './getStateAttributesProps';
import { resolveClassName } from '../utils/resolveClassName';
import { resolveStyle } from '../utils/resolveStyle';
import { isEventHandler, mergeSolidClasses, mergeStyles } from '../merge-props/mergeProps';
import { applyRef, clearRef } from '../solid-utils/refs';
import type { Ref, RefInput } from '../solid-utils/refs';
import { createPropsChain, createView } from './propsChain';
import { createStableChildren } from '../solid-utils/stableChildren';

type IntrinsicTagName = keyof JSX.IntrinsicElements;

const EMPTY_ATTRIBUTES: Record<string, string> = {};

/**
 * Renders a Base UI element. Solid port of the React `useRenderElement`.
 *
 * Runs once per component instance and returns reactive JSX. Nothing is merged eagerly: the
 * element's props are a lazy view in which each key resolves on read, so a change re-reads only
 * the keys that depend on it, the element is never re-created, and `children` is read once.
 * Prop objects passed via `params.props` should use getters for reactive values.
 *
 * @param element The default HTML element to render. The `render` prop can name another tag or
 *   take over rendering with a function.
 * @param componentProps The component's own props; `render`, `className`, `class` and `style` are used here.
 * @param params Additional parameters for rendering the element.
 */
export function useRenderElement<
  State extends Record<string, any>,
  RenderedElementType extends Element,
  TagName extends IntrinsicTagName | undefined,
>(
  element: TagName | Accessor<TagName>,
  componentProps: UseRenderElementComponentProps<State>,
  params: UseRenderElementParameters<State, RenderedElementType, TagName> = {},
): JSX.Element {
  const state = (params.state ?? (EMPTY_OBJECT as State)) as State;
  const enabled = createMemo(() => {
    const enabledParam = params.enabled;
    if (typeof enabledParam === 'function') {
      return enabledParam();
    }
    return enabledParam !== false;
  });

  const stateAttributes = createStateAttributes(
    state,
    () => params.stateAttributesMapping,
    () => {
      if (process.env.NODE_ENV !== 'production' && params.state != null && params.state !== state) {
        warn(
          'A component replaced the `state` object it passes to `useRenderElement`.',
          'The state object must be created once per component and keep the same identity,',
          'with getters for reactive values; the replacement is ignored.',
        );
      }
    },
  );
  // Read through accessors, so a caller passing `props` or `stateAttributesMapping` through a
  // getter (as `useRender` callers may) keeps them live.
  const chain = createPropsChain(() => params.props);

  // Resolved once per change, however many keys read them.
  const resolvedClassName = createMemo(() => resolveClassName(componentProps.className, state), {
    lazy: true,
  });
  const resolvedStyle = createMemo(() => resolveStyle(componentProps.style, state), {
    lazy: true,
  });

  const resolvedRender = createMemo(() => componentProps.render);

  // The element actually rendered: a `render` tag string replaces the default one.
  const renderedTag = () => {
    const renderProp = resolvedRender();
    if (typeof renderProp === 'string') {
      return renderProp;
    }
    return typeof element === 'function' ? element() : element;
  };

  // State `data-*` attributes first, then the props chain, as in `{ ...stateProps, ...props }`.
  function getMerged(key: string) {
    return chain.has(key) ? chain.get(key) : stateAttributes.get(key);
  }

  function resolveElementProp(key: string) {
    switch (key) {
      case 'class': {
        let value = getMerged('class');
        const className = resolvedClassName();
        if (className !== undefined) {
          value = mergeSolidClasses(value, className);
        }
        if (componentProps.class !== undefined) {
          value = mergeSolidClasses(value, componentProps.class);
        }
        return value;
      }
      case 'style': {
        const style = resolvedStyle();
        const value = getMerged('style');
        // Solid removes the entire style attribute for a nullish value. An empty object
        // removes only previously declared properties and preserves imperative ref styles.
        return (
          (style === undefined ? value : mergeStyles(value, style)) ??
          (chain.has('style') ? EMPTY_OBJECT : undefined)
        );
      }
      case 'type': {
        const value = getMerged('type');
        return renderedTag() === 'button' && value === undefined ? 'button' : value;
      }
      case 'alt': {
        const value = getMerged('alt');
        return renderedTag() === 'img' && value === undefined ? '' : value;
      }
      default: {
        const value = getMerged(key);
        // Handlers get a stable identity that resolves the current chain when the event fires.
        // Delegated events then skip the write when the spread re-runs; Solid re-attaches
        // non-delegated listeners on every spread run regardless (it compares against its own
        // wrapper), so this does not stop that churn.
        return isEventHandler(key, value) && value !== undefined ? getDispatcher(key) : value;
      }
    }
  }

  // Memoized: the spread, `in` checks and every handler lookup consult the key set.
  const elementPropKeys = createMemo(
    () => {
      const keys = new Set([...stateAttributes.keys(), ...chain.keys()]);
      keys.delete('ref');
      if (resolvedClassName() !== undefined || componentProps.class !== undefined) {
        keys.add('class');
      }
      if (resolvedStyle() !== undefined) {
        keys.add('style');
      }
      if (renderedTag() === 'button') {
        keys.add('type');
      }
      if (renderedTag() === 'img') {
        keys.add('alt');
      }
      return keys;
    },
    { lazy: true },
  );

  const dispatchers = new Map<string, (...args: unknown[]) => unknown>();
  function getDispatcher(key: string) {
    let dispatcher = dispatchers.get(key);
    if (!dispatcher) {
      dispatcher = function dispatch(this: unknown, ...args: unknown[]) {
        const handler = untrack(() => getMerged(key));
        // Keep `this` (the element, for DOM listeners), as when the handler is attached directly.
        return typeof handler === 'function' ? handler.apply(this, args) : undefined;
      };
      dispatchers.set(key, dispatcher);
    }
    return dispatcher;
  }

  // Read once, under this component's owner, with each top-level function child in its own memo.
  // Solid resolves an array of function children in one computation and re-invokes all of them
  // when any one changes, so without per-child memos a toggling sibling (a focus guard) would
  // re-create the others or re-insert their nodes, losing focus. The memos also make a render
  // function that reads `props.children` twice get the same nodes.
  const resolvedChildren = untrack(() => chain.childrenEntry() !== undefined)
    ? createStableChildren(() => chain.childrenEntry()?.children)
    : undefined;

  // Only the enabled state, render override, or default tag can replace the rendered element.
  return createMemo(() => {
    if (!enabled()) {
      return null;
    }

    const renderProp = resolvedRender();

    const tag = renderedTag();
    // A render branch can disappear while its component remains mounted. Release only
    // the refs attached by this branch, even if its replacement has already mounted.
    let elementRef: RenderedElementType | null = null;
    let refs: RefInput<RenderedElementType> | undefined;
    function composedRef(el: RenderedElementType | null) {
      if (el === null) {
        clearRef(refs, elementRef);
      } else {
        refs = untrack(() => [
          chain.get('ref') as Ref<RenderedElementType> | undefined,
          params.ref,
          componentProps.ref,
        ]);
        applyRef(refs, el);
      }
      elementRef = el;
    }
    void onCleanup(() => clearRef(refs, elementRef));

    // A composed component can introduce a context provider of its own. Resolve
    // forwarded children at the point it reads them, inside that provider.
    let forwardedChildren: typeof resolvedChildren;
    const renderProps = createView({
      keys: () => {
        const keys = new Set(elementPropKeys());
        keys.add('ref');
        if (resolvedChildren) {
          keys.add('children');
        }
        return keys;
      },
      get: (key) => {
        if (key === 'ref') {
          return composedRef;
        }
        if (key === 'children') {
          if (typeof renderProp === 'function' && resolvedChildren) {
            if (!forwardedChildren) {
              forwardedChildren = createStableChildren(() => chain.childrenEntry()?.children);
              void onCleanup(() => {
                forwardedChildren = undefined;
              });
            }
            return forwardedChildren();
          }
          return resolvedChildren?.();
        }
        return resolveElementProp(key);
      },
    });

    return untrack(() => {
      if (typeof renderProp === 'function') {
        // A render function and a component reference share one path: called once, untracked,
        // with its own owner, like a component. The second argument is the state, for functions
        // that declare it.
        const render = renderProp as ComponentRenderFn<any, State>;
        return createComponent((props: Record<string, any>) => render(props, state), renderProps);
      }

      if (
        process.env.NODE_ENV !== 'production' &&
        renderProp != null &&
        typeof renderProp !== 'string'
      ) {
        // TODO: fix mui/no-guarded-throw
        // eslint-disable-next-line mui/no-guarded-throw
        throw new Error(
          [
            'Base UI: The `render` prop was provided an invalid value.',
            'It accepts a tag name (`render="a"`), a component, or a function that takes props and',
            'state and returns the element to render. Elements (`render={<a />}`) are not',
            'supported: use `render="a"`, or `render={(props) => <a {...props} />}`.',
            'https://base-ui.com/r/invalid-render-prop',
          ].join('\n'),
        );
      }

      if (typeof tag === 'string') {
        // `component` comes after the spread so `Dynamic` finds it without asking `renderProps`
        // for its keys inside its own memo, which would re-create the element on key changes.
        return <Dynamic {...renderProps} component={tag as IntrinsicTagName} />;
      }

      // Unreachable, but the typings on `useRenderElement` need to be reworked
      // to annotate it correctly.
      throw new Error('Base UI: Render element or function are not defined.');
    });
  }) as unknown as JSX.Element;
}

/**
 * The `data-*` attributes derived from `state`, one memo per state key, so a state change
 * recomputes only that key's attributes.
 */
function createStateAttributes<State extends Record<string, any>>(
  state: State,
  readMapping: () => StateAttributesMapping<State> | undefined,
  onCompute: () => void,
) {
  const records: Array<Accessor<Record<string, string>>> = [];

  /* eslint-disable-next-line guard-for-in */
  for (const key in state) {
    records.push(
      createMemo(
        () => {
          onCompute();
          const value = state[key];
          const mapping = readMapping();

          if (mapping?.hasOwnProperty(key)) {
            return mapping[key]!(value) ?? EMPTY_ATTRIBUTES;
          }
          if (value === true) {
            return { [`data-${key.toLowerCase()}`]: '' };
          }
          if (value) {
            return { [`data-${key.toLowerCase()}`]: value.toString() };
          }
          return EMPTY_ATTRIBUTES;
        },
        // Evaluated on first read, so a part rendered with `enabled: false` does no work.
        { lazy: true },
      ),
    );
  }

  return {
    keys() {
      const keys = new Set<string>();
      for (const record of records) {
        for (const key of Object.keys(record())) {
          keys.add(key);
        }
      }
      return keys;
    },
    get(key: string) {
      // Later state keys win, as with `Object.assign`.
      for (let i = records.length - 1; i >= 0; i -= 1) {
        const record = records[i]();
        if (key in record) {
          return record[key];
        }
      }
      return undefined;
    },
  };
}

/**
 * An object entry of `params.props`. Besides `BaseUIEvent` handlers, its
 * `children` may be an accessor: the engine reads it once through `children()`,
 * keeping the rendered children reactive.
 */
type ElementPropsInput<TagName> = (TagName extends keyof JSX.IntrinsicElements
  ? Omit<WithBaseUIEvent<JSX.IntrinsicElements[TagName]>, 'children'>
  : Omit<WithBaseUIEvent<JSX.HTMLAttributes<any>>, 'children'>) & {
  children?: JSX.Element | Accessor<JSX.Element> | undefined;
} & Record<string, any>;

export type UseRenderElementParameters<State, RenderedElementType extends Element, TagName> = {
  /**
   * If `false` (or an accessor returning `false`), rendering is skipped and
   * `null` is produced. Reactive: pass an accessor to toggle at runtime.
   * @default true
   */
  enabled?: boolean | Accessor<boolean> | undefined;
  /**
   * The ref(s) to apply to the rendered element.
   */
  ref?: RefInput<RenderedElementType> | undefined;
  /**
   * The state of the component. Use getters for reactive values.
   */
  state?: State | undefined;
  /**
   * Intrinsic props to be spread on the rendered element.
   * Use getters inside these objects for reactive values.
   * Their event handlers may take a `BaseUIEvent`; a function entry receives the
   * props merged so far.
   */
  props?:
    | ElementPropsInput<TagName>
    | Array<
        ElementPropsInput<TagName> | undefined | ((props: HTMLProps) => ElementPropsInput<TagName>)
      >
    | undefined;
  /**
   * A mapping of state to `data-*` attributes.
   */
  stateAttributesMapping?: StateAttributesMapping<State> | undefined;
};

export interface UseRenderElementComponentProps<State> {
  /**
   * The class name to apply to the rendered element.
   * Can be a string or a function that accepts the state and returns a string.
   */
  className?: string | ((state: State) => string | undefined) | undefined;
  /**
   * Solid-native class value merged after `className`.
   */
  class?: JSX.ClassValue | undefined;
  /**
   * Overrides the default element: a tag name to render instead, or a function (or component)
   * that receives the props to spread and the state, and returns the element.
   */
  render?: undefined | IntrinsicTagName | ComponentRenderFn<HTMLProps, State>;
  /**
   * The style to apply to the rendered element.
   * Can be a style object/string or a function that accepts the state and returns one.
   */
  style?:
    | JSX.CSSProperties
    | string
    | ((state: State) => JSX.CSSProperties | string | undefined)
    | undefined;
  /**
   * A ref to the rendered element.
   */
  ref?: RefInput<any> | undefined;
}

export type { BaseUIComponentProps };
