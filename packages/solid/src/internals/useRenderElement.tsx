import { createMemo, onCleanup, untrack, type Accessor } from 'solid-js';
import { Dynamic, insert, spread, type JSX } from '@solidjs/web';
import { warn } from '../base-utils/warn';
import { EMPTY_OBJECT } from '../base-utils/empty';
import type { BaseUIComponentProps, ComponentRenderFn, HTMLProps, WithBaseUIEvent } from './types';
import type { StateAttributesMapping } from './getStateAttributesProps';
import { resolveClassName } from '../utils/resolveClassName';
import { resolveStyle } from '../utils/resolveStyle';
import { isEventHandler, mergeSolidClasses, mergeStyles } from '../merge-props/mergeProps';
import { applyRef, type Ref, type RefInput } from '../solid-utils/refs';
import { createPropsChain, createView } from './propsChain';
import { createStableChildren } from '../solid-utils/stableChildren';

type IntrinsicTagName = keyof JSX.IntrinsicElements;

/**
 * Renders a Base UI element. Solid port of the React `useRenderElement`.
 *
 * Runs once per component instance and returns reactive JSX. Nothing is merged eagerly: the
 * element's props are a lazy view in which each key resolves on read, so a change re-reads only
 * the keys that depend on it, the element is never re-created, and `children` is read once.
 * Prop objects passed via `params.props` should use getters for reactive values.
 *
 * @param element The default HTML element to render. Can be overridden by the `render` prop.
 * @param componentProps The component's own props; `render`, `className`, `class` and `style` are used here.
 * @param params Additional parameters for rendering the element.
 */
export function useRenderElement<
  State extends Record<string, any>,
  RenderedElementType extends Element,
  TagName extends IntrinsicTagName | undefined,
>(
  element: TagName,
  componentProps: UseRenderElementComponentProps<State>,
  params: UseRenderElementParameters<State, RenderedElementType, TagName> = {},
): JSX.Element {
  const state = (params.state ?? (EMPTY_OBJECT as State)) as State;
  const enabled = () => {
    const enabledParam = params.enabled;
    if (typeof enabledParam === 'function') {
      return enabledParam();
    }
    return enabledParam !== false;
  };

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
        return style === undefined ? value : mergeStyles(value, style);
      }
      case 'type': {
        const value = getMerged('type');
        return element === 'button' && value === undefined ? 'button' : value;
      }
      case 'alt': {
        const value = getMerged('alt');
        return element === 'img' && value === undefined ? '' : value;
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
      if (element === 'button') {
        keys.add('type');
      }
      if (element === 'img') {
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

  const composedRef = (el: RenderedElementType | null) => {
    // The ref present in the merged props (from internal prop objects).
    const innerRef = untrack(() => chain.get('ref')) as Ref<RenderedElementType> | undefined;
    applyRef(innerRef, el);
    applyRef(params.ref, el);
    applyRef(componentProps.ref, el);
  };

  onCleanup(() => {
    composedRef(null);
  });

  // Read once, under this component's owner, with each top-level function child in its own memo.
  // Solid resolves an array of function children in one computation and re-invokes all of them
  // when any one changes, so without per-child memos a toggling sibling (a focus guard) would
  // re-create the others or re-insert their nodes, losing focus. The memos also make a render
  // function that reads `props.children` twice get the same nodes.
  const resolvedChildren = untrack(() => chain.childrenEntry() !== undefined)
    ? createStableChildren(() => chain.childrenEntry()?.children)
    : undefined;

  // The props a render function (or the default element) spreads: the element props plus the
  // composed ref and the children.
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
        return resolvedChildren?.();
      }
      return resolveElementProp(key);
    },
  });

  // Tracks only `enabled` and the `render` prop; everything else updates through the spread, so
  // the element is created once.
  return createMemo(() => {
    if (!enabled()) {
      return null;
    }

    const renderProp = componentProps.render;

    return untrack(() => {
      if (renderProp) {
        return evaluateRenderProp(renderProp, renderProps, state, composedRef, resolvedChildren);
      }

      if (typeof element === 'string') {
        // `component` comes after the spread so `Dynamic` finds it without asking `renderProps`
        // for its keys inside its own memo, which would re-create the element on key changes.
        return <Dynamic {...renderProps} component={element as IntrinsicTagName} />;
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

const EMPTY_ATTRIBUTES: Record<string, string> = {};

function evaluateRenderProp<State>(
  render: NonNullable<UseRenderElementComponentProps<State>['render']>,
  renderProps: Record<string, any>,
  state: State,
  composedRef: (el: any) => void,
  resolvedChildren: Accessor<JSX.Element> | undefined,
): JSX.Element {
  if (typeof render === 'function') {
    if (process.env.NODE_ENV !== 'production') {
      warnIfRenderPropLooksLikeComponent(render as { name: string });
    }
    return (render as ComponentRenderFn<any, State>)(renderProps, state);
  }

  if (typeof Element !== 'undefined' && render instanceof Element) {
    // A plain DOM element created by JSX: spread the merged props onto it,
    // preserving any class it already carries.
    const initialClass = render.getAttribute('class') ?? undefined;
    const elementProps = new Proxy(renderProps, {
      get(target, key) {
        const value = Reflect.get(target, key);
        if (key === 'class') {
          return mergeSolidClasses(initialClass, value);
        }
        return value;
      },
    });
    spread(render, elementProps, true);
    // Mirror React's cloneElement semantics: the component's children replace
    // the render element's own children when provided.
    if (resolvedChildren !== undefined) {
      render.textContent = '';
      insert(render, resolvedChildren);
    }
    composedRef(render);
    return render as unknown as JSX.Element;
  }

  if (process.env.NODE_ENV !== 'production') {
    // TODO: fix mui/no-guarded-throw
    // eslint-disable-next-line mui/no-guarded-throw
    throw new Error(
      [
        'Base UI: The `render` prop was provided an invalid value.',
        'Provide a function that takes props and state and returns the element to render,',
        'or a plain DOM element created with JSX.',
        'https://base-ui.com/r/invalid-render-prop',
      ].join('\n'),
    );
  }

  return render as JSX.Element;
}

const COMPONENT_IDENTIFIER_PATTERN = /^[A-Z][A-Za-z0-9$]*$/;
const LOWERCASE_CHARACTER_PATTERN = /[a-z]/;

function warnIfRenderPropLooksLikeComponent(renderFn: { name: string }) {
  const functionName = renderFn.name;
  if (functionName.length === 0) {
    return;
  }

  if (!COMPONENT_IDENTIFIER_PATTERN.test(functionName)) {
    return;
  }

  if (!LOWERCASE_CHARACTER_PATTERN.test(functionName)) {
    return;
  }

  warn(
    `The \`render\` prop received a function named \`${functionName}\` that starts with an uppercase letter.`,
    'This usually means a component was passed directly as `render={Component}`.',
    'Base UI calls `render` as a plain function once, with the props to spread as the first argument.',
    'If this is an intentional render callback, rename it to start with a lowercase letter.',
    'Use `render={(props) => <Component {...props} />}` instead.',
    'https://base-ui.com/r/invalid-render-prop',
  );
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
   * The render prop (function or DOM element) to override the default element.
   */
  render?: undefined | JSX.Element | ComponentRenderFn<HTMLProps, State>;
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
