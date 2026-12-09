import {
  $PROXY,
  children as resolveSolidChildren,
  createComponent,
  createMemo,
  isHydrating,
  onCleanup,
  runWithOwner,
  untrack,
} from 'solid-js';
import type { Accessor } from 'solid-js';
import {
  dynamic,
  insert,
  isServer,
  MathMLElements,
  Namespaces,
  spread,
  SVGElements,
} from '@solidjs/web';
import type { JSX } from '@solidjs/web';
import { warn } from '../base-utils/warn';
import { EMPTY_OBJECT } from '../base-utils/empty';
import type { BaseUIComponentProps, ComponentRenderFn, HTMLProps, WithBaseUIEvent } from './types';
import type { StateAttributesMapping } from './getStateAttributesProps';
import { resolveClassName } from '../utils/resolveClassName';
import { resolveStyle } from '../utils/resolveStyle';
import {
  isEventHandler,
  mergeEventHandlers,
  mergeSolidClasses,
  mergeStyles,
  wrapEventHandler,
} from '../merge-props/mergeProps';
import { applyRef, clearRef } from '../solid-utils/refs';
import type { Ref, RefInput } from '../solid-utils/refs';
import { createForwardedChildren } from '../solid-utils/forwardedChildren';

type IntrinsicTagName = keyof JSX.IntrinsicElements;
type PropsObject = Record<string, any>;
type PropsEntry = PropsObject | ((props: HTMLProps) => PropsObject) | undefined;

const STATIC = { static: true };

/** One resolution of the element props: what the element receives, plus the raw values behind it. */
interface ResolvedProps {
  /** The props applied to the element: handlers are replaced by stable dispatchers. */
  element: PropsObject;
  /** The merged handlers, keyed like `element`, called by the dispatchers. */
  handlers: PropsObject;
  /** The `ref` from the `props` entries, if any. */
  ref: Ref<any> | undefined;
}

/**
 * Renders a Base UI element. Solid port of the React `useRenderElement`.
 *
 * Runs once per component instance and returns reactive JSX. The element's props resolve in one
 * memo with the same rules as `mergePropsN` (state `data-*` attributes first, then the `props`
 * entries), which the element's spread reads. A change re-resolves them and the spread applies
 * only what differs: the element is never re-created, `children` is read once, and handlers keep a
 * stable identity. Prop objects passed via `params.props` should use getters for reactive values.
 *
 * Solid port note: Solid's spread collects every key in one computation, so resolving the props
 * together costs nothing in reactivity and avoids per-key memos and proxies on every mount.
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

  const resolvedRender = createMemo(() => componentProps.render);

  // The element actually rendered: a `render` tag string replaces the default one.
  const renderedTag = () => {
    const renderProp = resolvedRender();
    if (typeof renderProp === 'string') {
      return renderProp;
    }
    return typeof element === 'function' ? element() : element;
  };

  // Read through accessors, so a caller passing `props` or `stateAttributesMapping` through a
  // getter (as `useRender` callers may) keeps them live. Lazy, so a disabled part does no work.
  const resolved = createMemo(
    (): ResolvedProps => {
      if (process.env.NODE_ENV !== 'production' && params.state != null && params.state !== state) {
        warn(
          'A component replaced the `state` object it passes to `useRenderElement`.',
          'The state object must be created once per component and keep the same identity,',
          'with getters for reactive values; the replacement is ignored.',
        );
      }

      // State `data-*` attributes first, then the props, as in `{ ...stateProps, ...props }`.
      const merged = getStateAttributes(state, params.stateAttributesMapping);
      const entries = mergeEntries(params.props);
      let hasStyle = false;
      // eslint-disable-next-line guard-for-in
      for (const key in entries) {
        merged[key] = entries[key];
        if (key === 'style') {
          hasStyle = true;
        }
      }

      const className = resolveClassName(componentProps.className, state);
      if (className !== undefined) {
        merged.class = mergeSolidClasses(merged.class, className);
      }
      if (componentProps.class !== undefined) {
        merged.class = mergeSolidClasses(merged.class, componentProps.class);
      }

      const style = resolveStyle(componentProps.style, state);
      if (style !== undefined || hasStyle) {
        // Solid removes the entire style attribute for a nullish value. An empty object
        // removes only previously declared properties and preserves imperative ref styles.
        const mergedStyle =
          (style === undefined ? merged.style : mergeStyles(merged.style, style)) ??
          (hasStyle ? EMPTY_OBJECT : undefined);
        // A style object is copied here so its getters are read, and tracked, by this memo, and
        // Solid's `style()` diff sees a new object rather than comparing the caller's to itself.
        merged.style =
          mergedStyle != null && typeof mergedStyle === 'object' ? { ...mergedStyle } : mergedStyle;
      }

      const tag = renderedTag();
      if (tag === 'button' && merged.type === undefined) {
        merged.type = 'button';
      } else if (tag === 'img' && merged.alt === undefined) {
        merged.alt = '';
      }

      const ref = merged.ref;
      delete merged.ref;

      // Handlers get a stable identity that resolves the current props when the event fires, so
      // delegated events skip the write when the props re-resolve.
      let handlers: PropsObject | undefined;
      // eslint-disable-next-line guard-for-in
      for (const key in merged) {
        const value = merged[key];
        if (value !== undefined && isEventHandler(key, value)) {
          handlers ??= {};
          handlers[key] = value;
          merged[key] = getDispatcher(key);
        }
      }

      return { element: merged, handlers: handlers ?? EMPTY_OBJECT, ref };
    },
    { lazy: true },
  );

  let dispatchers: Map<string, (...args: unknown[]) => unknown> | undefined;
  function getDispatcher(key: string) {
    dispatchers ??= new Map();
    let dispatcher = dispatchers.get(key);
    if (!dispatcher) {
      dispatcher = function dispatch(this: unknown, ...args: unknown[]) {
        const handler = untrack(resolved).handlers[key];
        // Keep `this` (the element, for DOM listeners), as when the handler is attached directly.
        return typeof handler === 'function' ? handler.apply(this, args) : undefined;
      };
      dispatchers.set(key, dispatcher);
    }
    return dispatcher;
  }

  // Only the enabled state, render override, or default tag can replace the rendered element.
  return createMemo(() => {
    if (!enabled()) {
      return null;
    }

    const renderProp = resolvedRender();

    // Siblings keep their identity during prop updates. Their owners are disposed
    // together when the containing element is disabled or replaced.
    const hasChildren = untrack(() => getChildrenEntry(params.props) !== undefined);
    const readChildren = () => getChildrenEntry(params.props)?.children;
    // Solid's `children()` reads the getter in one memo and resolves the result in another, so a
    // reactive child re-resolves without re-creating its siblings.
    const resolveChildren =
      typeof renderProp === 'function'
        ? createForwardedChildren
        : (read: () => JSX.Element) => resolveSolidChildren(read) as Accessor<JSX.Element>;
    const children = hasChildren ? resolveChildren(readChildren) : undefined;

    const tag = renderedTag();
    // A render branch can disappear while its component remains mounted. Release only
    // the refs attached by this branch, even if its replacement has already mounted.
    let elementRef: RenderedElementType | null = null;
    let refs: RefInput<RenderedElementType> | undefined;
    function composedRef(el: RenderedElementType | null) {
      if (el === null) {
        clearRef(refs, elementRef);
      } else {
        refs = readUnobserved(() => [
          resolved().ref as Ref<RenderedElementType> | undefined,
          params.ref,
          componentProps.ref,
        ]);
        applyRef(refs, el);
      }
      elementRef = el;
    }
    void onCleanup(() => clearRef(refs, elementRef));

    const renderProps = createElementPropsView(
      () => resolved().element,
      composedRef,
      hasChildren ? () => (typeof renderProp === 'function' ? children : children?.()) : undefined,
    );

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
        if (isServer || isHydrating()) {
          // A static `dynamic` is `<Dynamic component={tag} />` without its memos, and it renders
          // on the server and claims the server's element while hydrating.
          return createComponent(
            dynamic(() => tag as IntrinsicTagName, STATIC),
            renderProps,
          );
        }
        // What `dynamic` does on the client, spreading the resolved props directly rather than
        // through the view: `spread` would otherwise walk the view's keys and copy every value.
        // The ref is its own source so `spread` applies it before the attributes, as it does for
        // a `ref` prop.
        const elementNode = createElementNode(tag, untrack(resolved).element);
        spread(elementNode, [() => resolved().element, { ref: composedRef }], true);
        if (hasChildren) {
          insert(elementNode, children!);
        }
        return elementNode;
      }

      // Unreachable, but the typings on `useRenderElement` need to be reworked
      // to annotate it correctly.
      throw new Error('Base UI: Render element or function are not defined.');
    });
  }) as unknown as JSX.Element;
}

/**
 * Reads `read` with no running computation, for values the element memo needs once but must not
 * re-run for: the refs to attach. A ref is attached once per element, and a changed ref has never
 * re-created the element.
 *
 * Solid port note: `untrack` is not enough here. It stops tracking but keeps the memo as the
 * reader, and Solid 2 re-runs a reader that read a value derived from a write it hasn't flushed
 * yet. A popup that mounts open writes its store during setup, so its content's element memo
 * would run again, re-creating its children (PORTING.md rule 52).
 */
function readUnobserved<T>(read: () => T): T {
  return runWithOwner(null, () => untrack(read));
}

const EMPTY_ATTRIBUTES: Record<string, string> = {};

/** Creates the element for `tag` as Solid's `dynamic` does, honoring `xmlns` and `is` props. */
function createElementNode(tag: string, props: PropsObject): Element {
  const { xmlns, is } = props;
  if (xmlns) {
    return document.createElementNS(xmlns, tag, { is });
  }
  if (SVGElements.has(tag)) {
    return document.createElementNS(Namespaces.svg, tag);
  }
  if (MathMLElements.has(tag)) {
    return document.createElementNS(Namespaces.mathml, tag);
  }
  return document.createElement(tag, { is });
}

/**
 * The `data-*` attributes derived from `state`, in a fresh object the caller owns. Later state
 * keys win, as with `Object.assign`.
 */
function getStateAttributes<State extends Record<string, any>>(
  state: State,
  mapping: StateAttributesMapping<State> | undefined,
): PropsObject {
  const attributes: PropsObject = {};
  // eslint-disable-next-line guard-for-in
  for (const key in state) {
    const value = state[key];
    let record: Record<string, string>;
    if (mapping?.hasOwnProperty(key)) {
      record = mapping[key]!(value) ?? EMPTY_ATTRIBUTES;
    } else if (value === true) {
      attributes[`data-${key.toLowerCase()}`] = '';
      continue;
    } else if (value) {
      attributes[`data-${key.toLowerCase()}`] = value.toString();
      continue;
    } else {
      continue;
    }
    // eslint-disable-next-line guard-for-in
    for (const attribute in record) {
      attributes[attribute] = record[attribute];
    }
  }
  return attributes;
}

/**
 * `mergePropsN(entries)` without `children`: reading it while merging would re-create the child
 * subtree, so `getChildrenEntry` names the entry to read it from instead. The result is a fresh
 * object the caller owns.
 */
function mergeEntries(input: PropsEntry | PropsEntry[] | undefined): PropsObject {
  const list = Array.isArray(input) ? input : [input];
  let merged: PropsObject = {};
  // Whether `merged` is our own copy. A function entry's output may be an object it keeps, so it
  // is copied before a later entry writes into it.
  let owned = true;

  for (let i = 0; i < list.length; i += 1) {
    const entry = list[i];
    if (!entry) {
      continue;
    }
    if (typeof entry === 'function') {
      // A function entry receives the props merged so far (empty for the first) and its output
      // replaces them, unwrapped.
      merged = entry((i === 0 ? {} : merged) as HTMLProps) ?? {};
      owned = false;
      continue;
    }
    if (!owned) {
      merged = copyWithoutChildren(merged);
      owned = true;
    }
    if (i === 0) {
      // The first object entry is copied: `className` folds into `class` and handlers are
      // wrapped so they can call `preventBaseUIHandler`.
      for (const key in entry) {
        if (key === 'children' || key === 'className') {
          continue;
        }
        const value = entry[key];
        merged[key] = isEventHandler(key, value) ? wrapEventHandler(value) : value;
      }
      if ('className' in entry) {
        merged.class = mergeSolidClasses(merged.class, entry.className);
      }
      continue;
    }
    // eslint-disable-next-line guard-for-in
    for (const key in entry) {
      switch (key) {
        case 'children':
          break;
        case 'style':
          merged.style = mergeStyles(merged.style, entry.style);
          break;
        case 'class':
        case 'className':
          // `class` and `className` both fold into `class`, in the entry's key order.
          merged.class = mergeSolidClasses(merged.class, entry[key]);
          break;
        default: {
          const value = entry[key];
          merged[key] = isEventHandler(key, value) ? mergeEventHandlers(merged[key], value) : value;
        }
      }
    }
  }

  return owned ? merged : copyWithoutChildren(merged);
}

function copyWithoutChildren(props: PropsObject): PropsObject {
  const copy: PropsObject = {};

  for (const key in props) {
    if (key !== 'children') {
      copy[key] = props[key];
    }
  }
  return copy;
}

/** The rightmost object entry of `props` that provides `children`, if any. */
function getChildrenEntry(input: PropsEntry | PropsEntry[] | undefined): PropsObject | undefined {
  const list = Array.isArray(input) ? input : [input];
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const entry = list[i];
    if (entry && typeof entry !== 'function' && 'children' in entry) {
      return entry;
    }
  }
  return undefined;
}

/**
 * The props the element or render function receives: a read-only view over the resolved props,
 * plus `ref` and `children`. Usable with object spread, `in`, `for...in` and Solid's
 * `merge`/`spread`; key and value reads are both tracked.
 */
function createElementPropsView(
  read: () => PropsObject,
  ref: (el: any) => void,
  readChildren: (() => unknown) | undefined,
): PropsObject {
  function has(key: string) {
    return key === 'ref' || (key === 'children' ? readChildren !== undefined : key in read());
  }
  function get(key: string) {
    if (key === 'ref') {
      return ref;
    }
    if (key === 'children') {
      return readChildren?.();
    }
    return read()[key];
  }
  return new Proxy(
    {},
    {
      get(_target, key) {
        return typeof key === 'string' ? get(key) : undefined;
      },
      has(_target, key) {
        // Answering `$PROXY` makes Solid's `merge`/`spread` treat the view as a live proxy and
        // walk its keys on every run. A plain object is assumed to have a fixed key set, and a
        // merge over one caches its key table, so attributes added later would never apply.
        if (key === $PROXY) {
          return true;
        }
        return typeof key === 'string' && has(key);
      },
      ownKeys() {
        const keys = Object.keys(read());
        keys.push('ref');
        if (readChildren !== undefined) {
          keys.push('children');
        }
        return keys;
      },
      getOwnPropertyDescriptor(_target, key) {
        if (typeof key !== 'string' || !has(key)) {
          return undefined;
        }
        return { configurable: true, enumerable: true, get: () => get(key) };
      },
    },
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
