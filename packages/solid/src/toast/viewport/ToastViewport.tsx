import { createEffect, createMemo, omit, untrack, For, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { addEventListener } from '../../base-utils/addEventListener';
import { mergeCleanups } from '../../base-utils/mergeCleanups';
import { ownerDocument, ownerWindow } from '../../base-utils/owner';
import { activeElement, contains, getTarget } from '../../base-utils/shadowDom';
import { FocusGuard } from '../../utils/popups/focus/FocusGuard';
import type { BaseUIComponentProps, HTMLProps } from '../../internals/types';
import { useToastProviderContext } from '../provider/ToastProviderContext';
import { useRenderElement } from '../../internals/useRenderElement';
import { isFocusVisible } from '../utils/focusVisible';
import { visuallyHidden } from '../../solid-utils/visuallyHidden';
import { useTimeout } from '../../solid-utils/timers';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import { createTextAnchor } from '../../solid-utils/textAnchor';
import * as ToastViewportCssVars from './ToastViewportCssVars';

/**
 * A container viewport for toasts.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastViewport(componentProps: ToastViewport.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'children',
    'ref',
  );

  const store = useToastProviderContext();
  const windowFocusTimeout = useTimeout();

  let markedReadyForMouseLeave = false;
  let touchActive = false;

  const isEmpty = store.useState('isEmpty');
  const toasts = store.useState('toasts');
  const focused = store.useState('focused');
  const expanded = store.useState('expanded');
  const prevFocusElement = store.useState('prevFocusElement');
  const viewportElement = store.useState('viewport');

  const hasTransitioningToasts = createMemo(() =>
    toasts().some((toast) => toast.transitionStatus === 'ending'),
  );
  const highPriorityToasts = createMemo(() =>
    toasts().filter((toast) => toast.priority === 'high'),
  );

  createEffect(
    // Solid port note: the viewport element is tracked as well, since the portal node can attach
    // after this effect first runs.
    () => ({ empty: isEmpty(), viewport: viewportElement() }),
    ({ empty, viewport }) => {
      // Window focus is tracked even while empty, so toasts added in the background start paused.
      // `isEmpty` only toggles the F6 and touch listeners.
      if (!viewport) {
        return undefined;
      }

      const win = ownerWindow(viewport);
      const doc = ownerDocument(viewport);

      // Listen globally for F6 so we can force-focus the viewport.
      function handleGlobalKeyDown(event: KeyboardEvent) {
        // Skip presses another viewport already handled.
        if (event.key !== 'F6' || event.defaultPrevented) {
          return;
        }

        event.preventDefault();
        // Set the restore target before focusing: consumer focus handlers may close the toasts.
        store.set('prevFocusElement', activeElement(doc) as HTMLElement | null);
        // `handleFocus` pauses only on visible focus, which script focus doesn't get everywhere.
        // TODO(types): the local TS lib's `FocusOptions` lacks `focusVisible`.
        const focusOptions: FocusOptions & { focusVisible?: boolean | undefined } = {
          preventScroll: true,
          focusVisible: true,
        };
        viewport?.focus(focusOptions);
      }

      function handleWindowBlur(event: FocusEvent) {
        if (getTarget(event) !== win) {
          return;
        }

        windowFocusTimeout.clear();
        store.set('isWindowFocused', false);
        store.pauseTimers();
      }

      function handleWindowFocus(event: FocusEvent) {
        if (event.relatedTarget) {
          return;
        }

        // This capture listener also sees element focus, e.g. a click on a toast while nothing
        // had focus. Wait for `handleFocus` so keyboard focus inside the viewport keeps the pause,
        // and resume after the flag flips so toasts added in between start running too.
        windowFocusTimeout.start(0, () => {
          store.set('isWindowFocused', true);
          if (!store.select('expanded')) {
            store.resumeTimers();
          }
        });
      }

      return mergeCleanups(
        addEventListener(win, 'blur', handleWindowBlur, true),
        addEventListener(win, 'focus', handleWindowFocus, true),
        !empty && addEventListener(win, 'keydown', handleGlobalKeyDown),
        !empty && addEventListener(doc, 'pointerdown', store.handleDocumentPointerDown, true),
      );
    },
  );

  function handleFocusGuard(event: FocusEvent) {
    // If we're coming off the container, move to the first toast that can hold
    // focus, skipping toasts that are animating out or inert because they're limited.
    const firstFocusableToast =
      event.relatedTarget === store.state.viewport
        ? store.state.toasts.find((toast) => toast.transitionStatus !== 'ending' && !toast.limited)
        : undefined;

    if (firstFocusableToast) {
      firstFocusableToast.ref?.current?.focus();
    } else {
      store.restoreFocusToPrevElement();
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented) {
      return;
    }

    const isF6 = event.key === 'F6';
    if (isF6) {
      // Keep F6 pressed inside the viewport away from the global F6 listeners (including this
      // one's), which would pull focus back to the viewport. Without a return target, leave the
      // default action to the browser.
      event.stopPropagation();
    }

    if (
      (isF6 ||
        (event.key === 'Tab' && event.shiftKey && getTarget(event) === store.state.viewport)) &&
      store.state.prevFocusElement &&
      store.restoreFocusToPrevElement()
    ) {
      // Cancel only if focus moved: a hidden or disabled return target leaves the
      // browser free to move focus. `handleBlur` resumes the timers.
      event.preventDefault();
    }
  }

  function flushMouseLeave() {
    const hasEndingToasts = store.state.toasts.some((toast) => toast.transitionStatus === 'ending');

    if (hasEndingToasts || touchActive || !markedReadyForMouseLeave) {
      return;
    }

    // Apply any mouseleave that was deferred until transitions finished.
    store.set('hovering', false);
    if (!store.select('expandedOrOutOfFocus')) {
      store.resumeTimers();
    }
    markedReadyForMouseLeave = false;
  }

  createEffect(
    () => hasTransitioningToasts(),
    () => {
      flushMouseLeave();
    },
  );

  function handleDocumentMouseOver(event: MouseEvent) {
    if (
      store.state.hovering &&
      !contains(store.state.viewport, getTarget(event) as Element | null)
    ) {
      handleMouseLeave();
    }
  }

  createEffect(
    () => ({ expanded: expanded(), viewport: viewportElement() }),
    (current) => {
      if (!current.expanded || !current.viewport) {
        return undefined;
      }

      // When the toast under the pointer is removed, the browser sends no `mouseout` from the
      // viewport, so `onMouseLeave` never fires. The next `mouseover` outside the viewport is the
      // only sign that the pointer has left.
      return addEventListener(
        ownerDocument(current.viewport),
        'mouseover',
        handleDocumentMouseOver,
        true,
      );
    },
  );

  function handleMouseEnter() {
    store.pauseTimers();
    store.set('hovering', true);
    markedReadyForMouseLeave = false;
  }

  function handleMouseLeave() {
    // Defer to `flushMouseLeave`: while toasts are transitioning out or a touch gesture is active
    // it records the intent and collapses later; otherwise it collapses immediately.
    markedReadyForMouseLeave = true;
    flushMouseLeave();
  }

  function handlePointerDown(event: PointerEvent) {
    if (event.pointerType === 'touch') {
      touchActive = true;
    }
  }

  function handlePointerEnd(event: PointerEvent) {
    if (event.pointerType !== 'touch') {
      return;
    }

    touchActive = false;
    flushMouseLeave();
  }

  function handleFocus() {
    if (untrack(focused)) {
      return;
    }

    // Only set focused when the active element is focus-visible.
    // This prevents the viewport from staying expanded when clicking inside without
    // keyboard navigation.
    const activeEl = activeElement(ownerDocument(store.state.viewport));
    if (contains(store.state.viewport, activeEl) && isFocusVisible(activeEl)) {
      store.set('focused', true);
      store.pauseTimers();
    }
  }

  function handleBlur(event: FocusEvent) {
    if (
      !untrack(focused) ||
      contains(store.state.viewport, event.relatedTarget as HTMLElement | null)
    ) {
      return;
    }

    store.set('focused', false);
    if (!store.select('expandedOrOutOfFocus')) {
      store.resumeTimers();
    }
  }

  const defaultProps: HTMLProps = {
    tabindex: -1,
    role: 'region',
    'aria-live': 'polite',
    'aria-atomic': 'false',
    'aria-relevant': 'additions text',
    'aria-label': 'Notifications',
    onMouseEnter: handleMouseEnter,
    onMouseMove: handleMouseEnter,
    onMouseLeave: handleMouseLeave,
    // Solid's `onFocus`/`onBlur` attach the native non-bubbling events; these
    // handlers rely on catching descendant focus changes, so use focusin/focusout.
    onFocusIn: handleFocus,
    onFocusOut: handleBlur,
    onKeyDown: handleKeyDown,
    onClick: handleFocus,
    onPointerDown: handlePointerDown,
    onPointerUp: handlePointerEnd,
    onPointerCancel: handlePointerEnd,
    get style(): JSX.CSSProperties {
      const frontmostHeight = toasts()[0]?.height;
      return {
        [ToastViewportCssVars.frontmostHeight]: frontmostHeight
          ? `${frontmostHeight}px`
          : undefined,
      };
    },
  };

  const state: ToastViewportState = {
    get expanded() {
      return expanded();
    },
  };

  const showFocusGuards = () => !isEmpty() && prevFocusElement() !== null;

  // Solid port note: both inner guards toggle in the same update, and Solid's array reconciliation
  // replaces (detaches and re-inserts) a lone node sitting between two changed nodes. A toast that
  // already holds focus (e.g. moved there by a consumer `onFocus` during F6) would then lose it.
  // Identity-stable empty text nodes around the children keep them in place while the guards
  // toggle.
  const childrenStartAnchor = createTextAnchor();
  const childrenEndAnchor = createTextAnchor();

  const element = useRenderElement('div', componentProps, {
    ref: [componentProps.ref, store.setViewport],
    state,
    props: [
      defaultProps,
      elementProps,
      {
        // The getter is invoked exactly once by the engine's stable-children
        // path, so `componentProps.children` is resolved a single time here;
        // each array item then gets its own isolating memo, keeping the focus
        // guards' reactivity from re-creating the user's children.
        get children() {
          return [
            () => (
              <Show when={showFocusGuards()}>
                <FocusGuard onFocus={handleFocusGuard} />
              </Show>
            ),
            childrenStartAnchor,
            componentProps.children,
            childrenEndAnchor,
            () => (
              <Show when={showFocusGuards()}>
                <FocusGuard onFocus={handleFocusGuard} />
              </Show>
            ),
          ] as unknown as JSX.Element;
        },
      },
    ],
  });

  return (
    <IsolateChildren>
      <Show when={showFocusGuards()}>
        <FocusGuard onFocus={handleFocusGuard} />
      </Show>
      {element}
      <Show when={!focused() && highPriorityToasts().length > 0}>
        <div style={visuallyHidden}>
          <For each={highPriorityToasts()} keyed={(toast) => toast.id}>
            {(toast) => (
              <div role="alert" aria-atomic="true">
                <div>{toast().title}</div>
                <div>{toast().description}</div>
              </div>
            )}
          </For>
        </div>
      </Show>
    </IsolateChildren>
  );
}

export interface ToastViewportState {
  /**
   * Whether toasts are expanded in the viewport.
   */
  expanded: boolean;
}

export interface ToastViewportProps extends BaseUIComponentProps<'div', ToastViewportState> {}

export namespace ToastViewport {
  export type State = ToastViewportState;
  export type Props = ToastViewportProps;
}
