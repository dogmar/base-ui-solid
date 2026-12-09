# Porting guide: `@base-ui/react` → `@base-ui/solid` (SolidJS 2.0)

This package is a port of `packages/react` to **SolidJS 2.0** (`solid-js@^2.0.4`)
with an **identical public API surface** wherever Solid's model allows it. Ports are
mechanical: every file in `packages/solid/src` mirrors its counterpart in
`packages/react/src` (same directory, same file name, same exported names, same
JSDoc), with the framework-specific parts translated using the rules below.

Read `node_modules/solid-js/CHEATSHEET.md` before porting — Solid 2.0 differs from
both React and Solid 1.x. The rules below are the project-specific decisions.

## Deciding what to automate

For a new port, run ESLint on the Solid files with `--fix` and inspect the diff against the
React files. Two repository rules catch common mistakes in both components and test fixtures:

- `base-ui-solid/no-element-render` recognizes JSX literals passed to `render` on imports
  from the public Solid package or a relative component barrel. For an empty, attribute-free
  common HTML tag it rewrites, for example, `render={<button />}` to `render="button"`.
  With attributes, children, comments, or a custom element it reports the site for review.
  Move ordinary attributes onto the part when their order and precedence are equivalent.
  Check handlers, refs, spreads, and children against the upstream behavior before merging
  them. Use a callback forwarding the supplied props when the element needs composition.
- `base-ui-solid/no-setup-props-destructure` reports direct object destructuring of the
  `componentProps` parameter at the top of a capitalized function declaration. Choose an
  accessor for a value that must update, a getter for a forwarded prop, or an explicit
  snapshot for initialization. The rule leaves the choice to the porter.

For lifecycle code, decide from the dependency and verify the observable behavior:

| When the upstream code depends on…                        | Solid translation                                                                                    | Regression check                                                                                          |
| :-------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------- |
| A shared ref that may already point to a replacement      | Release the captured old element with `clearRef` (rule 53).                                          | Assign A, assign B, dispose A, and assert the ref still points to B. Then dispose B and assert it clears. |
| DOM text, layout, or an attached element                  | Track the element and run the read after insertion (rules 15 and 51).                                | Start open or filtered before registration. Check the first visible result. For layout, use Chromium.     |
| A descendant reading context during construction          | Create the JSX under the provider. Preserve lazy children when updating fixture props (rule 57).     | Supply different outer and inner values. Check the one observed on mount and after a prop update.         |
| A write read by another handler before the reactive flush | Track the pending value synchronously where upstream does, and use a signal for rendering (rule 47). | Queue an update and supersede it in the same task. Assert the final rendered value.                       |
| Hydration of a part with mount effects                    | Keep primitive creation order consistent across server and client (rule 56).                         | Inspect server-generated HTML, hydrate it, then interact with the hydrated node.                          |

A syntax match alone cannot decide whether a focus listener should capture, a read should
track, or a child should retain its DOM identity. Keep the upstream interaction and assertions
as the acceptance test for those decisions.

## Upstream syncs

Follow the `solid-upstream-sync` skill (`.agents/skills/solid-upstream-sync/SKILL.md`) for every
sync, re-port or new port. Its checks:

- `pnpm audit:react-children --range <from>..<to>` lists the React components in the upstream range
  whose `children` handling needs `children()` in Solid (advisory; see rules 32 and 32a).
- `pnpm lint:children` checks the Solid code for the same problems and must pass (CI runs it). For
  a false positive, put `// solid-port-ignore <rule> -- <reason>` on the line before the reported
  code; the reason is required and an unused directive is reported.
- `pnpm test:tools` tests the lint rules and the audit script.

## Ground rules

1. **Components run once.** Never destructure `componentProps`. Use
   `omit(componentProps, ...keys)` (from `solid-js`) for `elementProps`, and read
   everything else as `componentProps.foo` (lazily) or wrap in accessors:
   `const disabled = () => componentProps.disabled ?? false;`.
2. **Defaults belong at the read site**, not in destructuring:
   React `const { disabled = false } = props` → Solid `const disabled = () => props.disabled ?? false`.
3. **Drop `'use client'`** directives and `React.forwardRef`. Components are plain
   functions taking `componentProps` only; the user's ref arrives as
   `componentProps.ref` (callback, `{ current }` object, or array of either — see
   `solid-utils/refs.ts`). Pass it into `useRenderElement`'s `ref` array where the
   React version passed `forwardedRef`.
4. **Keep names.** Hooks keep their `useXxx` names even though they are not React
   hooks. Public exports, props, data-attributes, namespaces
   (`export namespace Foo { export type Props = ... }`) stay identical to React.

## State and props objects

5. **Component `state` objects use getters** so reads are reactive at merge time:
   ```ts
   const state: Toggle.State = {
     get disabled() {
       return disabled();
     },
     get pressed() {
       return pressed();
     },
   };
   ```
   The object identity is stable; `useRenderElement` tracks the getter reads.
6. **Internal prop objects (`rootProps` etc.) use getters for reactive values**:
   ```ts
   const rootProps = {
     role: 'switch',
     get 'aria-checked'() { return checked() ? 'true' : 'false'; },
     onClick(event: MouseEvent) { ... },
   };
   ```
7. **`useRenderElement` works like the React version**, but `enabled` may be an
   accessor, `state` should use getters, and refs accept any `RefInput` shape.
   `props` entries keep React semantics including props-getter functions
   (`getButtonProps`) receiving the merged-so-far props.

## Attributes and events (Solid JSX semantics)

8. **`aria-*` values must be strings.** Solid renders boolean attribute values as
   presence/absence (`true` → `""`, `false` → removed). Convert:
   `'aria-pressed': pressed` → `get 'aria-pressed'() { return pressed() ? 'true' : 'false' }`.
   For "present only when true" attributes React wrote as `value || undefined`
   (e.g. `'aria-required': required || undefined`), `required ? 'true' : undefined`.
9. **Attribute names are lowercase** in internal prop objects: `tabIndex` →
   `tabindex`, `readOnly` → `readonly`, `htmlFor` → `for`. Event handlers stay
   camelCase (`onClick`, `onKeyDown`). `className` in internal objects → `class`.
10. **Events are native DOM events.** `React.MouseEvent` → `MouseEvent`,
    `event.nativeEvent` → `event`. `BaseUIEvent`/`preventBaseUIHandler` semantics
    are preserved by `merge-props` (it mutates the native event object).
    There is no React #9023 workaround needed; delete comments referencing it and
    the corresponding `event.nativeEvent.defaultPrevented` checks become
    `event.defaultPrevented` where still meaningful.
    10a. **Focus events don't bubble like React's.** React's `onFocus`/`onBlur`
    use `focusin`/`focusout` semantics (they fire for focus changes on
    descendants). Solid's `onFocus`/`onBlur` attach the native non-bubbling
    events. When the React handler relies on catching descendant focus
    (a root/wrapper element listening for focus inside), port it to
    `onFocusIn`/`onFocusOut`; when it only cares about the element itself,
    keep `onFocus`/`onBlur`.
11. **`style` values** may be objects (hyphenated keys per Solid's `JSX.CSSProperties`)
    or strings. React camelCase style objects must be translated to hyphenated keys
    (`clipPath` → `'clip-path'`). Pure style constants from `@base-ui/utils`
    (e.g. `visuallyHidden`) are React-flavored: re-create hyphenated copies in
    `packages/solid/src/solid-utils/` when needed rather than importing those.

## Hooks and effects

12. `React.useState` → `createSignal(..., { ownedWrite: true })` (the option allows
    writes from effects/owned scopes, which ported code does).
13. `useControlled` (from `@base-ui/utils`) → `useControlled` from
    `../solid-utils/useControlled`: `controlled` becomes an accessor
    (`controlled: () => componentProps.checked`), `default` is read once. Returns
    `[accessor, setter]`.
14. `React.useRef` for DOM elements → `createRef<T>()` from `solid-utils/refs`
    (keeps `.current` reads working) or a plain `let` variable.
    `useMergedRefs` → `useMergedRefs` from `solid-utils/refs` (not reactive, no hook rules).
    14a. **Never call `onCleanup` inside a ref callback** — Solid applies refs in an
    unowned phase, so the cleanup silently never registers (unmount teardown is
    lost: stale registrations, leaked registry entries). Capture cleanup
    functions in component-scope variables and release them from a
    component-body `onCleanup` instead.
    14b. **Never create a memo or effect inside a ref callback, even indirectly.**
    Solid 2.0 throws `PRIMITIVE_IN_EFFECT_CALLBACK` (and halts reactivity) when
    one is created there. A prop passed a conditional expression
    (`foo={cond() ? a : b}`) compiles to a getter that may create a memo when
    read, so a ref callback must not read such props directly: resolve the prop
    through a component-body `createMemo` and read that (untracked) in the
    callback — see `beforeContentFocusGuardRef` in `FloatingFocusManager`.
    14c. **Keep list registration separate from DOM ref attachment.** CompositeList writes its
    ordered elements and labels into caller-supplied arrays. Track which ref objects the caller
    supplies in an effect. When they change, clear the old refs and populate the replacements,
    even when every item stayed mounted. Keyboard handlers read the current arrays at event time.
    Publish a map change only when the item map changes.
15. Choose an effect by the phase its work requires, not just the React hook's name.
    `createRenderEffect(compute, apply)` suits store synchronization needed by descendants.
    Use `createEffect(compute, apply)` for work requiring mounted DOM, including measuring a
    newly revealed popup, registering an item's rendered text, and deciding whether an empty
    state should instantiate its children. React layout effects run after DOM mutation;
    Solid render effects can run before it. Both Solid effects take two arguments; return
    cleanup from the apply function. See rules 51–52 for reactive ref sources and setup reads.
16. `useTimeout`/`useAnimationFrame`/`useInterval` → same names from
    `../solid-utils/timers` (class instances with `onCleanup` wired).
17. `useStableCallback(fn)` → delete the wrapper; plain functions are already stable.
    `React.useCallback(fn, deps)` / `React.useMemo(obj, deps)` → plain function /
    object-with-getters (or `createMemo` when a cached computation is genuinely needed).
18. `useId`/`useBaseUiId` → `useBaseUiId(() => componentProps.id)` from
    `../internals/useBaseUiId`; returns an accessor.
19. `useValueChanged(value, cb)` → `useValueChanged(() => value(), cb)` from
    `../internals/useValueChanged`.
20. `useTransitionStatus(open, ...)` → `useTransitionStatus(() => open(), ...)`;
    `mounted` and `transitionStatus` come back as accessors.

20a. **Register/release effects need an idempotence guard.** The React pattern
"effect writes a registration signal its compute tracks, cleanup releases
it" oscillates in Solid 2.0 (`createRenderEffect` can re-run its apply
phase with an unchanged computed value). Guard with a last-synced check
and release in `onCleanup` instead of a per-apply cleanup — see
`utils/useRegisteredLabelId.ts`.
20b. **In tests, cascaded updates (effect → signal write → effect) may need a
second `flush()`** or a `waitFor`: one `flush()` does not always drain
writes queued by the effects it runs.
20c. **A subtree mounts before any effect callback in the same flush.** When
a signal write mounts children (a `<Show>` turning true, a portal
opening), they are created during the flush's compute phase, before
`createEffect`/`createRenderEffect` apply functions run. State an effect
would write in response arrives after the children have done their
setup-time reads. When children read that state once at setup, write it
synchronously with the change that mounts them instead: a
`store.subscribe` listener runs inside the write (see
`useTriggerDataForwarding`, which forwards a trigger's payload, parent and
floating node ids that way).

## Contexts

21. React `createContext<T | undefined>(undefined)` + optional read →
    `createOptionalContext<T>()` + `useOptionalContext(Ctx)` from
    `solid-utils/optionalContext`. (Solid 2.0's default-less contexts throw when
    read without a provider; the helper preserves the `undefined` behavior and
    keeps Base UI's custom error messages for required contexts.)
22. Context **values carry accessors** for reactive fields
    (`value: Accessor<string[]>`), functions stay plain. Providing:
    `<FooContext value={contextValue}>{...}</FooContext>` — the context object is
    its own provider in Solid 2.0 (no `.Provider`).
23. `JSX.Element` children flow through as-is; `React.ReactNode` → `JSX.Element`.

## Render output

24. A React component returning wrapped JSX (`<Ctx.Provider>{element}</Ctx.Provider>`)
    becomes a Solid component returning
    `<FooContext value={ctx}>{useRenderElement(...)}</FooContext>`.
25. Conditional rendering with reactive conditions must go through JSX
    (`<Show>`, or the `enabled` accessor of `useRenderElement`) — never early
    `return null` based on a reactive read.
26. `render` prop has three tiers, all feeding the same props merge. A tag name (`render="a"`)
    replaces the default element: attributes, handlers and the ref apply to it, and defaults
    tied to the default element (`type="button"`, `alt=""`) follow the rendered tag. A component
    reference (`render={A}`) and a function `(props, state) => JSX` are both called **once**,
    untracked, through `createComponent`, like a component body; spreading `{...props}` keeps
    everything reactive. A read of `state` at the function's top level is a one-time read: branch
    in reactive positions (`<Show>`, JSX expressions). There is no element form
    (`render={<hr />}`): it relied on `React.cloneElement`, which Solid lacks. Do not port checks
    that rely on element introspection.
    26a. `useRenderElement` resolves an element's props in one lazy memo: state attributes, then
    the `props` entries folded with `mergePropsN`'s rules (without reading `children`), then
    class, style and tag defaults. A function entry (a props getter such as `getButtonProps`)
    receives a plain copy of the props merged so far, which it may mutate and return. Event
    handlers are replaced by stable dispatchers that call the current handler, so a props update
    re-runs the memo without re-attaching listeners. A style object is copied in the memo so its
    getters are tracked. The element is created once inside a memo that tracks only `enabled`
    and `render`, so the engine's output never needs wrapping to stay stable.
    26b. An object you hand to Solid's `merge`/`spread` whose keys can change must answer
    `$PROXY in obj` (see `createElementPropsView` in `internals/useRenderElement.tsx`). Solid
    treats any other object as having a fixed key set, and a merge over one caches its key
    table: attributes that appear later are never applied.

## Types

27. `BaseUIComponentProps<'div', State>` exists with the same name/shape in
    `internals/types.ts` (Solid JSX based). `HTMLProps`, `NativeButtonProps`,
    `NonNativeButtonProps`, `Orientation` etc. are all there.
    27a. **Prop objects carry Base UI handlers in, plain JSX attributes out.**
    `mergeProps` adds `preventBaseUIHandler` before handlers run, so the props
    `useRenderElement` takes may hold handlers typed
    `(event: BaseUIEvent<E>) => void`; the merged result (`HTMLProps`) is what
    gets spread, typed as plain JSX attributes. Annotate an internal prop
    object so literal attribute values (`role: 'checkbox'`) don't widen to
    `string`: `HTMLProps` when its handlers take plain events,
    `BaseUIElementProps<'span'>` when one takes a `BaseUIEvent`. A props
    getter in `props` receives the merged-so-far `HTMLProps`, whose handlers
    may be functions or bound `[handler, data]` tuples: forward to them with
    `callEventHandler` (`solid-utils/callEventHandler`), never by calling
    them directly. `data-*` keys are typed by Solid's JSX, so write computed
    keys from string constants without `as string`
    (`[ACTIVE_COMPOSITE_ITEM]: ''`).
28. `React.CSSProperties` → `JSX.CSSProperties | string` (alias `StyleValue`).
    `import type { JSX } from '@solidjs/web'` (NOT from `solid-js`).
29. Solid's JSX types boolean attributes as `boolean | ""` (e.g. `disabled`).
    When a component reads such a prop, redeclare it as `boolean | undefined`
    in the component's Props interface (matching the React surface) — most
    Base UI prop interfaces already redeclare `disabled` with JSDoc anyway.

## Framework-free helpers (`src/base-utils`)

The Solid package does NOT depend on `@base-ui/utils` (a React package with
React peer dependencies). The framework-free modules it needs are vendored in
`src/base-utils/` under their original names: `owner`, `empty`,
`addEventListener`, `platform`, `clamp`, `warn`, `error`, `mergeCleanups`,
`formatNumber`, `shadowDom`, `areArraysEqual`, `isElementDisabled`,
`generateId`, `stringifyLocale`, `mergeObjects`, `getDefaultFormSubmitter`,
`fastObjectShallowCompare`, plus hook-free `useTimeout`/`useAnimationFrame`/
`useInterval` (the `Timeout`/`AnimationFrame`/`Interval` classes) and the
`InteractionType` type (`useEnhancedClickHandler`). Import them with relative
paths (`../base-utils/<name>`); never import from `@base-ui/utils` — React
hook modules (`useControlled`, `useMergedRefs`, `useId`, `useIsoLayoutEffect`,
`useStableCallback`, ...) have Solid equivalents in `solid-utils`/`internals`.
If a port needs another pure module from `packages/utils/src`, vendor it into
`src/base-utils/` first.

## Testing

- Tests live next to sources (`Foo.test.tsx`), use Vitest globals +
  `@solidjs/testing-library` + `@testing-library/user-event` +
  `@testing-library/jest-dom` matchers.
- After a signal write, call `flush()` (from `solid-js`) before asserting.
- Port the intent of the React test file; skip tests that exercise React-only
  mechanics (cloneElement merging, SSR/hydration, `React.lazy`).
- Run: `pnpm vitest run src/<component>` and `pnpm exec tsc -p tsconfig.json`
  from `packages/solid` (prefix commands with
  `npm_config_verify_deps_before_run=false` in restricted environments).

## Popup ports (tooltip/popover/dialog/menu/select family)

30. Build popup stores as `class XStore extends Store<...>` from
    `solid-utils/store.ts` (its `useState` returns createMemo'd accessors —
    selector-level memoization is load-bearing) and create them via
    `usePopupRootStore`; reuse the ported `utils/popups/popupStoreUtils.ts`
    helpers (`useOpenStateTransitions`, `usePopupInteractionProps`,
    `useTriggerRegistration`, ...).
31. A Root that renders no element of its own renders its provider children directly, and a
    part returns its `useRenderElement` result as is: each is a memo that creates its element
    once, so re-resolving the surrounding insertion point re-reads cached values. Wrap only
    plain function children (thunks that build JSX on every call) in a memo of their own, or
    write them as JSX: `useRenderElement` reads children through Solid's `children()`, which
    reads the getter once and resolves the result in a memo of its own, so a reactive child
    re-resolves without re-creating its siblings. A part that throws while mounting must fail
    `<Portal>`'s content memo, because an error thrown lazily inside its insertion leaves the
    markers uninserted and `<Portal>`'s cleanup throws `NotFoundError` (Solid 2.0.4, #19).
    `FloatingPortal` and `FloatingPortalLite` resolve their children with `children()` inside
    the portal branch. `portalConformanceTests` covers this. An
    upstream canary in `FloatingPortal.test.tsx` fails once a Solid upgrade fixes the bug.
    `FloatingPortal` still wraps its focus guards and portal in `IsolateChildren`, the one
    remaining use: without it, focusing a click-opened filterable submenu's input hangs the
    page (`MenuFilterRoot` tests).
32. Render a root's interactions component under the same condition as upstream (while the
    popup is open, mounted, or handle-backed), not always-mounted behind `enabled` flags: a
    closed root then sets up no interaction effects, as in React. Match the upstream lifetime of
    each portal container too: a closed portal renders nothing unless kept mounted. For example,
    Dialog mounts its portal when open or kept mounted. An empty sibling portal created before a modal
    opens can inherit `aria-hidden` and hide a second dialog when it opens later. Use
    `FloatingPortalLite` for portal parts; never wrap `FloatingPortal`
    directly in an element-less context provider (its focus-guard section
    livelocks the provider's children resolution). Put the portal's context provider inside
    `FloatingPortal`, as `MenuPortal` and `PopoverPortal` do; `TooltipPortal` and
    `PreviewCardPortal` keep theirs outside `FloatingPortalLite`.
    32b. With a native render tag, the enabled element branch owns its children. Call
    `useRenderElement` inside any provider those children need (rule 24). A custom render
    function can capture its forwarded `props.children` during setup and insert them later.
    Each insertion inherits its target's context. When the target unmounts, its children
    release their effects and registrations. Within a mounted target, each function child
    has its own memo so toggling one sibling preserves another sibling's DOM identity and focus.
33. Any derived props object synced into a store (e.g.
    `mergeProps(hookA.reference, hookB.reference)`) must go through
    `createMemo` for identity stability, or effects reading and writing the
    store oscillate.
    32a. **Read `props.children` at most once per code path.** The compiled
    children getter instantiates the subtree on every access; an extra read
    (e.g. type-checking the value and then re-reading) leaves a discarded
    copy whose effects stay alive and fight the rendered copy over store
    state. Capture it in a local (`const children = untrack(() => props.children)`)
    and use only that local. When the content is inspected (`== null`, `isRenderableNode`), read
    from more than one place, or read inside a memo that re-runs (a label keyed on the selected
    value), resolve it once with Solid's `children(() => props.children)` and read the accessor
    instead: it builds the nodes once and keeps them. When the prop may also be a render function, read
    it once in a memo instead (`Select.Value`): `children()` calls a function that declares no
    parameters as a thunk. A single pass-through (`{props.children}` once in JSX) needs neither.
    `pnpm lint:children` (`solid-port/resolve-children`) reports the cases above, including a
    local helper that reads children and is called from two places or inside a computation.
    33a. Render dynamic lists of store-backed components with `<For keyed>`
    (e.g. `<For each={manager.toasts} keyed={(t) => t.id}>`), never raw
    `array.map()` in JSX: mapping re-creates every item on any store write,
    and an item whose init effect writes back to the store then loops
    unboundedly.
34. Debugging an un-interruptible vitest hang: it's a synchronous reactive
    loop. Monkeypatch `document.createElement` with a counter+throw in a
    scratch test to find the churning effect's stack.
35. A cached JSX element (e.g. a portal node resolved once and moved between
    containers) runs its `ref` only on first realization. Never write `null`
    into a signal that only that ref can restore (React can, because remounting
    re-runs the ref): on a container change, keep the stale element signal and
    let the same element be re-inserted. See `useFloatingPortalNode`.

## Exemplars

Study these before porting anything:

- `src/separator/Separator.tsx` — minimal component, render/class/style handling.
- `src/toggle/Toggle.tsx` — interactive: `useControlled`, `useButton`, event
  details, state attributes, group context.
- `src/internals/useRenderElement.tsx`, `src/merge-props/mergeProps.ts` — the engine.

## Known divergences from the upstream mirror

Part files mirror `packages/react/src` (paths, names, JSDoc, the order of their behavior code).
These planned differences don't, so an upstream sync should expect hunks there not to apply:

| Divergence                                       | Files                                                                                                                                                                          | Why                                                                                                                                           |
| :----------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------- |
| `nativeButton` inferred from a `render` tag      | the 29 parts that read `nativeButton`, via `utils/resolveNativeButton.ts`                                                                                                      | `render="a"` already says the element is not a button, so the flag isn't required                                                             |
| Overloaded wrapper exports                       | `*/index.parts.ts` and the single-part `index.ts` files                                                                                                                        | adds the `render="tag"` signature that re-types attributes for the tag (`internals/polymorphic.ts`) while keeping the `Part.Props` namespaces |
| `IsolateChildren`/`createStableChildren` removed | the popup, provider and trigger parts that wrapped their output                                                                                                                | Solid-only additions; the engine reads children with Solid's `children()` (rule 31), so these files moved back toward upstream                |
| No `render` element form                         | `internals/useRenderElement.tsx`, the toast label parts                                                                                                                        | depended on `React.cloneElement` (rule 26)                                                                                                    |
| Filtered-out items kept alive                    | the Menu item parts, `select/filter-root/SelectFilterItem.tsx`, `select/item/SelectItem.tsx`, `select/root/SelectRoot.tsx`, `internals/composite/list/useCompositeListItem.ts` | Solid children can't be read without rendering them, so a hidden item stays alive outside the list to keep its text current (rule 57)         |

## New-popup-system ports (v1.9 re-port wave)

36. **Solid's `Store` is invariant in `State`.** Private function-typed properties
    (`writeTrackedState`, `listeners`) force strict contravariance, unlike React's
    method-declared `ReactStore`, which is bivariant. A shared constraint meant to
    accept every popup store (e.g. `PopupRootStore` in `utils/popups/popupRoot.tsx`)
    must therefore use `Store<any, …>` in the state slot — a
    `Store<Readonly<PopupStoreState<unknown>>, …>` bound is unsatisfiable by any
    store with a richer state shape, and the failed bound silently collapses the
    call site's generic inference to the constraint itself. Precision comes back
    through per-call-site `StoreT` inference.
37. **`actionsRef` props drop React's `| null`.** React spells the prop
    `React.RefObject<Actions | null>` because its ref type demands it; the Solid
    `RefObject<T>` already types `current` as `T | null`, and the new popup infra
    (`PopupRootProps`) takes `RefObject<Actions>`. Writing `RefObject<Actions | null>`
    makes the Root's props fail the `usePopupRoot` constraint (invariant generic),
    with the same silent inference collapse as rule 36.
38. **Store-backed selector overrides must type their parameter at the base state.**
    A component store that overrides a shared selector (e.g. Dialog's
    `positionerElement: (state) => state.popupElement`) must declare the parameter as
    `PopupStoreState<unknown>`, not the component's richer `State<…>`: the selectors
    object is compared property-wise (strict contravariance), so a richer parameter
    makes the whole store fail `typeof popupStoreSelectors`-bound helpers such as
    `usePopupInteractionProps`.
39. **`Store`'s private generic-typed fields are deliberately type-erased** (`selectors`,
    `writeTrackedState`, `listeners` hold `any`-based types). Private properties still take part
    in structural assignability between two instantiations of the same class, so generic
    parameters in contravariant/invariant private positions would make every concrete store
    (`MenuStore` etc.) unassignable to base-shaped store types. With the erasure in place, a
    store's selector overrides may keep the component's rich state parameter
    (`(state: State<unknown>) => …`), matching the React source — rule 38's base-state
    workaround is no longer required for selectors (the public API stays strictly typed).
40. **`usePopupPositioner` returns `renderElement()`, not the element.** The element's children
    resolve under the owner active when the element is created (rule 32b), so a Positioner that
    provides a context its subtree consumes (arrow, popup) must call `renderElement()` lexically
    inside its provider JSX, exactly once. The React version returns the element directly.
41. **Interaction-hook handlers must re-check `enabled()` lazily when the event can arrive from
    deferred work.** Flipping `enabled` off removes the handlers from the DOM only on a later
    flush, while React re-renders without them before any queued focus moves run. A handler that
    opens or closes a popup (e.g. `useFocus`'s focus-in) therefore no-ops when `enabled()` is
    false at event time, or a return-focus after an outside press re-opens a menubar menu whose
    `hasSubmenuOpen` already flipped.
42. **DOM connectivity checks that React makes in a passive-effect cleanup belong in the deferred
    callback in Solid.** React's `useEffect` cleanup runs after the unmounting DOM is detached;
    Solid's cleanup runs before. `FloatingFocusManager` resolves its return-focus element inside
    its `queueMicrotask` for this reason — resolving it in the cleanup would prefer a
    still-connected item of the closing popup over the trigger, and the deferred `focus()` would
    then no-op on a disconnected node.
43. **Events emitted on close must carry values captured while the popup was open.** A close and
    its unmount can land in the same flush, so a live `store.select(...)` read at effect time can
    pass through mounted-gated selectors that have already collapsed (e.g. `popupParentNodeId`
    resolving the trigger's parent only while `mounted`). React never sees this because its emit
    effect captures render-phase values from the commit where `mounted` was still true. See the
    `nodeOpenChange` emit in `MenuPositioner`, which remembers the open session's parent node id.
44. **Never pass a user-supplied value as `createSignal`'s initial value unwrapped.** Solid 2.0
    treats a function initial value as a compute function (a writable memo) and stores its
    _result_, so a function-typed default (e.g. `<Tabs.Root defaultValue={fn}>`) is called instead
    of stored. React's `useState` has the same trap and upstream guards it with
    `setValue(() => value)`; in Solid the initial value needs the guard too. `useControlled`
    wraps a function default in a constant compute (`() => defaultProp`); do the same in any
    hand-rolled signal seeded from arbitrary user data, and keep committing such values through
    the updater form.
45. **Don't toggle nodes on both sides of a lone child in one update.** When one insertion point
    renders `[a, child, b]` and `a` and `b` change in the same flush (e.g. two conditional focus
    guards around the children), Solid's array reconciliation `replaceChild`s the lone `child`
    out and re-inserts it. The node keeps its identity, but a focused descendant silently loses
    focus (no `focusout`) — React's keyed reconciliation never moves it. Keep identity-stable
    anchors (e.g. empty text nodes created once) around such children, as `ToastViewport` does,
    or render the toggling nodes at separate insertion points.
46. **Ported tests must fire the events the Solid handlers listen to.** `fireEvent.focus`/`fireEvent.blur`
    dispatch only `focus`/`blur`, which React's `onFocus`/`onBlur` also hear (it listens to
    `focusin`/`focusout`). The Solid interaction hooks follow rule 10a and attach `onFocusIn`/
    `onFocusOut`, so a React test ported verbatim never reaches them and a "stays closed" assertion
    passes vacuously. Fire `fireEvent.focusIn`/`fireEvent.focusOut` alongside (or use
    `element.focus()`/`user` events, which dispatch both), and break the behavior to confirm the test
    can fail.
47. **Signal writes are invisible to synchronous reads until the next flush.** An event handler
    that writes a signal and expects a later handler in the same task to read the new value (e.g.
    `compositionstart` buffering text that the following `input` handler checks) reads the stale
    value: React's `useState` closure has the same lag but re-renders between events, Solid 2.0
    does not. Mirror such handler-to-handler state in a plain `let` and keep the signal only for
    rendering (see `composing` in `OTPFieldInput`).
48. **React's conditional prop spread (`...(cond && { tabIndex: -1 })`) is not a getter returning
    `undefined`.** `mergeProps` copies an own key whose value is `undefined`, so a
    `get tabindex() { return cond() ? -1 : undefined }` on an early props object silently erases a
    value an earlier object (e.g. `CompositeItem`'s roving `tabindex`) set. Use a props-getter
    entry that only assigns the key when the condition holds (see the disabled-group `tabindex` in
    `RadioRoot`). Likewise, never `{ ...state, disabled }` a getter-based state object: spreading
    evaluates the getters once; override through `Object.getOwnPropertyDescriptors` instead
    (see `SliderThumb`).
49. **A context "reset" provider must provide `null`, never `undefined`.** Solid 2.0's
    `useContext` throws `ContextNotFoundError` when the resolved value is `undefined`, even under
    a real provider, so React's `<Ctx.Provider value={null}>` resets (which shadow an enclosing
    provider, e.g. `MenuFilterProviderContext` below the root that consumed it, or
    `FilterDropdownGroupContext` inside a nested list) become `createOptionalContext<T | null>()`
    with `value={null}`, and the reader maps `null` back with `?? undefined`.
50. **Host props that React merges into a child's component props go through a separate internal
    prop.** React wrappers do `mergeProps(hostProps, props)` and render the plain part with the
    result; in Solid that snapshot evaluates the consumer's getters (and `children`) once. Give the
    plain part an internal prop (`filterProps`, `hostProps`, `internalProps`) and merge it inside
    its `useRenderElement` props list with a props-getter entry
    (`(merged) => mergeProps(merged, componentProps.filterProps ?? EMPTY_OBJECT)`) at the position
    React's merge implies (just before `elementProps`, so consumer handlers still run first). A
    value React forces over the consumer's (e.g. `role="dialog"`) goes in a getter entry after
    `elementProps`.
51. **A render effect can't wait for a ref by reading `.current`.** `createRenderEffect` runs
    during render, before `useRenderElement` attaches the element's ref. An effect with a source
    that doesn't track the element (`() => null`, or unrelated state) that reads `someRef.current`
    and returns early when it is `null` runs once, finds nothing, and never runs again: a
    `ResizeObserver` is never created, a store is never subscribed. Make the element a tracked
    source instead: read the store's element state (`store.useState('popupElement')`) or keep it in
    a signal set by the ref (`ref: [elementRef, setElement]`), and take the element from the
    effect's source value. `createEffect` runs after mount, so reading a ref there is fine; so is
    deferring the read to a microtask as `SliderThumb` does.
52. **Under Solid 2.0.4, setup can't read a store memo, and a ref can't see its parent.** Two
    behaviors the 2.0.0 RC didn't have:
    - Reading a memo whose source has a pending write marks the computation that read it to
      re-derive when the write lands, even through `untrack`. During component setup that
      computation is the component itself (dev builds and tests wrap every component in a memo),
      so the whole component is rebuilt, and the old instance's `onCleanup` runs after the new one
      set up. A root that writes its store during setup and then does
      `untrack(store.useState('parent'))` gets rebuilt this way; a context menu then lost its
      `actionsRef` and never opened. For a one-time setup read, use the store's synchronous
      `store.state.key` (or `store.select(...)`), never `untrack(memo)`.
      The same applies inside any memo. `useRenderElement`'s element memo reads the resolved props
      when it attaches the element's refs; with `untrack` there, a filterable Menu mounted open
      (whose Root writes its store during setup) ran that memo three times and created its items
      three times. Where the value is a store key, read `store.state` as above. Otherwise, a read
      that must not make the running computation re-run goes through `runWithOwner(null, ...)`
      (`readUnobserved` in `useRenderElement`), which leaves Solid no reader to re-run.
    - A ref attaches when its element is created, before it is inserted into its parent. A memo
      that finds one registered element by searching another's DOM (`positioner.querySelector`)
      runs while the two are still detached and never re-runs: an initially open menu focused its
      positioner instead of its popup. Pass the registered element instead of finding it in the
      DOM (see `getFloatingFocusElement(positioner, popupElement)`).

53. **Cleanup must release only the element it owns.** During a replacement, the new scope can
    assign a shared ref before the old scope cleans up. Use `clearRef(ref, oldElement)` from
    `solid-utils/refs` instead of unconditionally assigning `null`. Pass the shared ref object
    itself to helpers accepting `RefInput`; separate callback wrappers that assign the same
    `.current` hide that shared ownership. For custom JSX components, use
    `{...{ ref: sharedRef }}` to avoid Solid compiling a member-expression `ref={sharedRef}`
    into an assignment to that expression. `FocusGuard` and Menu/Popover trigger guards are
    examples. Test switching ownership while both old and new elements participate in the flush.
54. **Native focus capture must precede native focus handlers.** Solid's `onFocus` runs on
    `focus`, before `focusin`. A portal restoring tab stops before its focus guards must listen
    for capture-phase `focus`/`blur`, not `focusin`/`focusout`. This is separate from interaction
    handlers deliberately using the bubbling events in rule 46. Test tabbing both directions
    across portal boundaries in Chromium.
55. **Memoize the effective condition that controls DOM identity.** An accessor for `enabled`
    or `render` can invalidate when its inputs change even if its result stays equal. Read it
    through `createMemo` before the computation that creates the element. Preserve the node
    across state/style updates, and test that a ref captured before an update still points at
    the connected element afterward. Do not memoize away actual tag or component changes.
56. **Server rendering must preserve the client owner sequence without performing mount work.**
    Keep reactive primitive creation in the same order on server and client. Guard mount-only
    side effects inside their callbacks instead of conditionally omitting the primitive.
    Label registration must not write mounted label state on the server. Verify with actual
    server-generated HTML and hydration, not a client-only render called an SSR test.
    For focus regressions, focus the server-rendered control before hydration and assert that
    the same node still has focus afterward. Run registration that reads client state and
    focus detection that needs attached refs in a post-render effect. A render effect can
    cause Solid to replay the computation that created the control during hydration.
57. **Translate test fixtures with the same ownership rules as library components.** Keep JSX
    factories inside their required providers; do not construct a trigger or submenu in a local
    JSX variable before its root exists. Use reactive JSX branches instead of an early return
    reading a signal, and `For` where upstream keys preserve item identity. A mechanical import
    or syntax conversion is only a first pass. Copy the React test title and enclosing suite
    names exactly, including capitalization and parameter placeholders. When a Solid test has
    a different title, compare its setup and assertions before renaming it. Give additional
    Solid-specific cases their own descriptive names. Preserve upstream assertions, check their
    starting state, and record exact named omissions for React-only protocols. React matches a
    filtered-out item against its unrendered `children`; Solid children are rendered nodes, so
    a filterable Menu or Select item is created once with `renderFilterDropdownItem` and kept
    alive outside the document while the query hides it. Its text stays current, so the
    upstream tests for text that changes while an item is hidden apply unchanged. A detached
    item is out of the composite list (`CompositeListItemAttachedContext`): it has no index and
    registers no Select value.
58. **Take back what a part publishes to something that outlives it.** In React, a detached
    element holds little beyond its fiber. In Solid, it holds its listeners, and through them
    its owner's reactive graph and the rest of its subtree. A value that an unmounting part left
    on a root store, a root context or module scope can therefore keep a closed popup and all of
    its items alive. Clear such a value in `onCleanup` when it's still the part's own: the
    positioning context in `useBaseUIFloating`, and the Combobox dismiss button refs in
    `ComboboxInternalDismissButton.tsx`, which React clears by calling the ref with `null`. A
    closure kept past its use holds what its scope holds: `enqueueFocus` reads its target
    through a request that it empties once the frame runs or is cancelled. Release the reference
    that reaches the disposed graph rather than emptying everything inside it: a closed Menu's
    `CompositeListModel` still holds its last item snapshot, but nothing reaches the model once
    the positioning context is released. Test the release with a `WeakRef` and `collectGarbage`
    from `#test-utils` in Chromium, where jsdom's selector cache doesn't keep queried elements
    alive (see `positionerConformanceTests.tsx`).
